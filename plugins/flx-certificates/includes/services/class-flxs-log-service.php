<?php
/**
 * The audit log: the list the Logs page shows and the CSV download of the same filters.
 *
 * @package flx-certificates
 */

defined( 'ABSPATH' ) || exit;

require_once dirname( __DIR__ ) . '/certificates.php';
require_once dirname( __DIR__ ) . '/log.php';

/**
 * Audit log reads.
 *
 * @phpstan-type FlxsLogFilter array{action:string,user:int,type:string,object:int,from:string,to:string,s:string}
 * @phpstan-type FlxsLogRow array{id:int,at:string,user:string,action:string,actionLabel:string,objectType:string,objectId:int,message:string,context:?string,ip:string,certificateUrl:?string,recipient:?string}
 */
final class FLXS_Log_Service {

	/**
	 * Filters as the list and the CSV address name them.
	 *
	 * @param array<mixed> $in Raw values: action|act, user, type, object, from, to, s.
	 * @return FlxsLogFilter
	 */
	public static function filter( array $in ): array {
		$day = static function ( mixed $v ): string {
			$v = FLXS_Val::str( $v );
			return 1 === preg_match( '/^\d{4}-\d{2}-\d{2}$/', $v ) ? $v : '';
		};
		return array(
			'action' => sanitize_key( FLXS_Val::str( $in['action'] ?? $in['act'] ?? '' ) ),
			'user'   => FLXS_Val::int( $in['user'] ?? 0 ),
			'type'   => sanitize_key( FLXS_Val::str( $in['type'] ?? '' ) ),
			'object' => FLXS_Val::int( $in['object'] ?? 0 ),
			'from'   => $day( $in['from'] ?? '' ),
			'to'     => $day( $in['to'] ?? '' ),
			's'      => sanitize_text_field( FLXS_Val::str( $in['s'] ?? '' ) ),
		);
	}

	/**
	 * WHERE clause of a filter, prepared.
	 *
	 * @param FlxsLogFilter $f Filter.
	 */
	private static function where( array $f ): string {
		global $wpdb;
		/** @var wpdb $wpdb */
		$where = array( '1=1' );
		if ( '' !== $f['action'] ) {
			$where[] = $wpdb->prepare( 'action = %s', $f['action'] );
		}
		if ( $f['user'] > 0 ) {
			$where[] = $wpdb->prepare( 'user_id = %d', $f['user'] );
		}
		if ( '' !== $f['type'] ) {
			$where[] = $wpdb->prepare( 'object_type = %s', $f['type'] );
		}
		if ( $f['object'] > 0 ) {
			$where[] = $wpdb->prepare( 'object_id = %d', $f['object'] );
		}
		if ( '' !== $f['from'] ) {
			$where[] = $wpdb->prepare( 'created_at >= %s', get_gmt_from_date( $f['from'] . ' 00:00:00' ) );
		}
		if ( '' !== $f['to'] ) {
			$where[] = $wpdb->prepare( 'created_at <= %s', get_gmt_from_date( $f['to'] . ' 23:59:59' ) );
		}
		if ( '' !== $f['s'] ) {
			$like    = '%' . $wpdb->esc_like( $f['s'] ) . '%';
			$where[] = $wpdb->prepare( '(message LIKE %s OR context LIKE %s)', $like, $like );
		}
		return implode( ' AND ', $where );
	}

	/**
	 * Raw rows, newest first.
	 *
	 * @param FlxsLogFilter $f Filter.
	 * @return array{total:int,items:list<array<string,mixed>>}
	 */
	public static function query( array $f, int $offset, int $limit ): array {
		global $wpdb;
		/** @var wpdb $wpdb */
		$table = flxs_table( 'logs' );
		$where = self::where( $f );
		$items = array();
		// phpcs:disable WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- the clause is prepared in where().
		foreach ( FLXS_Val::arr( $wpdb->get_results( "SELECT * FROM {$table} WHERE {$where} ORDER BY id DESC LIMIT " . max( 1, $limit ) . ' OFFSET ' . max( 0, $offset ), ARRAY_A ) ) as $row ) {
			$items[] = FLXS_Val::row( $row );
		}
		$total = FLXS_Val::int( $wpdb->get_var( "SELECT COUNT(*) FROM {$table} WHERE {$where}" ) );
		// phpcs:enable WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		return array(
			'total' => $total,
			'items' => $items,
		);
	}

	/**
	 * Rows as the page shows them.
	 *
	 * @param FlxsLogFilter $f Filter.
	 * @return array{total:int,items:list<FlxsLogRow>}
	 */
	public static function page( array $f, int $offset, int $limit ): array {
		$q      = self::query( $f, $offset, $limit );
		$labels = flxs_log_actions();
		$ids    = array();
		foreach ( $q['items'] as $row ) {
			if ( 'certificate' === $row['object_type'] && FLXS_Val::int( $row['object_id'] ) > 0 ) {
				$ids[] = FLXS_Val::int( $row['object_id'] );
			}
		}
		$urls  = self::certificate_urls( $ids );
		$items = array();
		foreach ( $q['items'] as $row ) {
			$action  = FLXS_Val::str( $row['action'] );
			$type    = FLXS_Val::str( $row['object_type'] );
			$object  = FLXS_Val::int( $row['object_id'] );
			$context = json_decode( FLXS_Val::str( $row['context'] ), true );
			$pretty  = is_array( $context ) && $context ? wp_json_encode( $context, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES ) : false;
			$items[] = array(
				'id'             => FLXS_Val::int( $row['id'] ),
				'at'             => FLXS_Val::str( $row['created_at'] ),
				'user'           => flxs_user_label( $row['user_id'] ),
				'action'         => $action,
				'actionLabel'    => $labels[ $action ] ?? $action,
				'objectType'     => $type,
				'objectId'       => $object,
				'message'        => FLXS_Val::str( $row['message'] ),
				'context'        => is_string( $pretty ) ? $pretty : null,
				'ip'             => FLXS_Val::str( $row['ip'] ),
				'certificateUrl' => 'certificate' === $type ? ( $urls[ $object ] ?? null ) : null,
				'recipient'      => 'message' === $type ? FLXS_Val::str( FLXS_Val::arr( $context )['recipient'] ?? '' ) : null,
			);
		}
		return array(
			'total' => $q['total'],
			'items' => $items,
		);
	}

	/**
	 * Page addresses of the certificates that still exist.
	 *
	 * @param list<int> $ids Certificate ids.
	 * @return array<int,string>
	 */
	private static function certificate_urls( array $ids ): array {
		global $wpdb;
		/** @var wpdb $wpdb */
		if ( ! $ids ) {
			return array();
		}
		$out = array();
		$in  = implode( ',', array_unique( $ids ) );
		foreach ( FLXS_Val::arr( $wpdb->get_results( 'SELECT id, code FROM ' . flxs_table( 'certificates' ) . " WHERE id IN ({$in})", ARRAY_A ) ) as $raw ) { // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- integers.
			$row                                 = FLXS_Val::row( $raw );
			$out[ FLXS_Val::int( $row['id'] ) ] = flxs_certificate_url( $row );
		}
		return $out;
	}

	/**
	 * Signed CSV address of the same filters. The file itself is streamed by admin-post.
	 *
	 * @param FlxsLogFilter $f Filter.
	 */
	public static function csv_url( array $f ): string {
		$args = array(
			'action'   => 'flxs_logs_csv',
			'_wpnonce' => wp_create_nonce( 'flxs_logs_csv' ),
			'act'      => $f['action'],
			'user'     => $f['user'] > 0 ? (string) $f['user'] : '',
			'type'     => $f['type'],
			'object'   => $f['object'] > 0 ? (string) $f['object'] : '',
			'from'     => $f['from'],
			'to'       => $f['to'],
			's'        => $f['s'],
		);
		return esc_url_raw( add_query_arg( urlencode_deep( array_filter( $args, static fn( string $v ): bool => '' !== $v ) ), admin_url( 'admin-post.php' ) ) );
	}

	/**
	 * CSV lines of every row that matches, read in blocks.
	 *
	 * @param FlxsLogFilter $f Filter.
	 * @return Generator<int,list<string>>
	 */
	public static function csv_rows( array $f ): Generator {
		$labels = flxs_log_actions();
		$offset = 0;
		do {
			$items = self::query( $f, $offset, 500 )['items'];
			foreach ( $items as $row ) {
				$action = FLXS_Val::str( $row['action'] );
				yield array(
					flxs_date( $row['created_at'], 'Y-m-d H:i:s' ),
					flxs_user_label( $row['user_id'] ),
					$labels[ $action ] ?? $action,
					FLXS_Val::str( $row['object_type'] ),
					FLXS_Val::str( $row['object_id'] ),
					FLXS_Val::str( $row['message'] ),
					FLXS_Val::str( $row['context'] ),
					FLXS_Val::str( $row['ip'] ),
				);
			}
			$offset += 500;
		} while ( 500 === count( $items ) );
	}
}
