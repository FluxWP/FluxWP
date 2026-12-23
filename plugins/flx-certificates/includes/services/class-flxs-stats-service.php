<?php
/**
 * Dashboard figures (flxs_stats(), stats.php) with the names GraphQL uses, and the dashboard's filter choices.
 *
 * @package flx-certificates
 */

defined( 'ABSPATH' ) || exit;

require_once dirname( __DIR__ ) . '/events.php';
require_once dirname( __DIR__ ) . '/stats.php';

/**
 * Dashboard reads.
 *
 * @phpstan-type FlxsStatsPoint array{key:string,saplings:int,certificates:int}
 * @phpstan-type FlxsStatsShare array{id:int,name:string,saplings:int,certificates:int}
 */
final class FLXS_Stats_Service {

	/**
	 * Figures of a period.
	 *
	 * @param string $from     First day (Y-m-d, site time zone) or 'all'.
	 * @param string $to       Last day.
	 * @param ?int   $referrer Referring user; 0 for certificates without one, null for all.
	 * @param int    $template Template; 0 for all.
	 * @param ?int   $event    Event; 0 for certificates without one, null for all.
	 * @return array<string,mixed>
	 */
	public static function stats( string $from, string $to, ?int $referrer, int $template, ?int $event ): array {
		$s      = flxs_stats(
			array(
				'from'  => $from,
				'to'    => $to,
				'ref'   => $referrer ?? '',
				'tpl'   => max( 0, $template ),
				'event' => $event ?? '',
			)
		);
		$totals = FLXS_Val::row( $s['totals'] );
		$prev   = FLXS_Val::row( $s['prev'] );
		$top    = array();
		foreach ( FLXS_Val::arr( $s['top'] ) as $raw ) {
			$row   = FLXS_Val::row( $raw );
			$top[] = array(
				'id'           => FLXS_Val::int( $row['id'] ),
				'name'         => FLXS_Val::str( $row['name'] ),
				'phone'        => FLXS_Val::str( $row['phone'] ),
				'saplings'     => FLXS_Val::int( $row['fidan'] ),
				'certificates' => FLXS_Val::int( $row['certs'] ),
			);
		}
		$weekdays = array();
		foreach ( FLXS_Val::arr( $s['weekday'] ) as $i => $raw ) {
			$weekdays[] = self::point( $raw, (string) ( FLXS_Val::int( $i ) + 1 ) );
		}
		$event_row = is_array( $s['event'] ) ? self::event( $s['event'] ) : null;
		return array(
			'from'              => FLXS_Val::str( $s['from'] ),
			'to'                => FLXS_Val::str( $s['to'] ),
			'days'              => FLXS_Val::int( $s['days'] ),
			'unit'              => FLXS_Val::str( $s['unit'] ),
			'saplings'          => FLXS_Val::int( $totals['fidan'] ),
			'certificates'      => FLXS_Val::int( $totals['certs'] ),
			'people'            => FLXS_Val::int( $totals['people'] ),
			'newPeople'         => FLXS_Val::int( $totals['new_people'] ),
			'revoked'           => FLXS_Val::int( $totals['revoked'] ),
			'busiest'           => is_array( $totals['max_day'] ) ? self::point( $totals['max_day'] ) : null,
			'previousSaplings'  => FLXS_Val::int( $prev['fidan'] ),
			'previousCertificates' => FLXS_Val::int( $prev['certs'] ),
			'allSaplings'       => FLXS_Val::int( $s['all_fidan'] ),
			'series'            => array_map( static fn( $r ): array => self::point( $r ), array_values( FLXS_Val::arr( $s['series'] ) ) ),
			'weekdays'          => $weekdays,
			'byReferrer'        => self::shares( $s['by_ref'] ),
			'byTemplate'        => self::shares( $s['by_tpl'] ),
			'byEvent'           => self::shares( $s['by_event'] ),
			'event'             => $event_row,
			'top'               => $top,
			'deliveries'        => array_values( FLXS_Val::arr( $s['messages'] ) ),
		);
	}

	/**
	 * @param mixed $raw Row of flxs_stats().
	 * @return FlxsStatsPoint
	 */
	private static function point( mixed $raw, string $key = '' ): array {
		$row = FLXS_Val::row( $raw );
		return array(
			'key'          => '' !== $key ? $key : FLXS_Val::str( $row['key'] ?? '' ),
			'saplings'     => FLXS_Val::int( $row['fidan'] ?? 0 ),
			'certificates' => FLXS_Val::int( $row['certs'] ?? 0 ),
		);
	}

	/**
	 * @param mixed $rows Rows of flxs_stats().
	 * @return list<FlxsStatsShare>
	 */
	private static function shares( mixed $rows ): array {
		$out = array();
		foreach ( FLXS_Val::arr( $rows ) as $raw ) {
			$row   = FLXS_Val::row( $raw );
			$out[] = array(
				'id'           => FLXS_Val::int( $row['id'] ),
				'name'         => FLXS_Val::str( $row['name'] ),
				'saplings'     => FLXS_Val::int( $row['fidan'] ),
				'certificates' => FLXS_Val::int( $row['certs'] ),
			);
		}
		return $out;
	}

	/**
	 * @param array<mixed> $e Event as flxs_events_for_js() gives it.
	 * @return array{id:int,name:string,status:string,target:int}
	 */
	private static function event( array $e ): array {
		return array(
			'id'     => FLXS_Val::int( $e['id'] ?? 0 ),
			'name'   => FLXS_Val::str( $e['name'] ?? '' ),
			'status' => 'open' === ( $e['status'] ?? '' ) ? 'open' : 'closed',
			'target' => FLXS_Val::int( $e['target'] ?? 0 ),
		);
	}

	/**
	 * Filter choices of the dashboard.
	 *
	 * @return array{ownOnly:bool,events:list<array{id:int,name:string,status:string,target:int}>,templates:list<array{id:int,name:string}>}
	 */
	public static function choices(): array {
		global $wpdb;
		/** @var wpdb $wpdb */
		$templates = array();
		foreach ( FLXS_Val::arr( $wpdb->get_results( 'SELECT id, name FROM ' . flxs_table( 'templates' ) . ' ORDER BY name', ARRAY_A ) ) as $raw ) {
			$row         = FLXS_Val::row( $raw );
			$templates[] = array(
				'id'   => FLXS_Val::int( $row['id'] ),
				'name' => FLXS_Val::str( $row['name'] ),
			);
		}
		return array(
			'ownOnly'   => flxs_dashboard_own_only(),
			'events'    => array_map( static fn( array $e ): array => self::event( $e ), flxs_events_for_js() ),
			'templates' => $templates,
		);
	}
}
