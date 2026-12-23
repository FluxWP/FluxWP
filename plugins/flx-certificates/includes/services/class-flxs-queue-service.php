<?php
/**
 * The send queue: messages with their state, retry and cancel, and one step of the sender.
 *
 * @package flx-certificates
 */

defined( 'ABSPATH' ) || exit;

require_once dirname( __DIR__ ) . '/certificates.php';
require_once dirname( __DIR__ ) . '/providers.php';
require_once dirname( __DIR__ ) . '/queue.php';

/**
 * Send queue.
 *
 * @phpstan-type FlxsQueueFilter array{status:string,channel:string,batch:int,certificate:int,search:string}
 */
final class FLXS_Queue_Service {

	/** Seconds one step may send for. The sender keeps 5 of them for the last answer. */
	public const STEP_SECONDS = 15;

	/**
	 * Messages the viewer may see, newest first.
	 *
	 * @param FlxsQueueFilter $f Filter.
	 * @return array{total:int,items:list<array<string,mixed>>}
	 */
	public static function page( array $f, int $offset, int $limit ): array {
		$q     = flxs_query_messages(
			array(
				'status'         => $f['status'],
				'channel'        => $f['channel'],
				'batch_id'       => $f['batch'],
				'certificate_id' => $f['certificate'],
				'search'         => $f['search'],
				'scope'          => true,
				'per_page'       => max( 1, $limit ),
				'page'           => intdiv( max( 0, $offset ), max( 1, $limit ) ) + 1,
			)
		);
		$items = array();
		foreach ( FLXS_Val::arr( $q['items'] ) as $row ) {
			$items[] = self::row( FLXS_Val::row( $row ) );
		}
		return array(
			'total' => FLXS_Val::int( $q['total'] ),
			'items' => $items,
		);
	}

	/**
	 * A message row with the names the page shows.
	 *
	 * @param array<string,mixed> $m Row.
	 * @return array<string,mixed>
	 */
	public static function row( array $m ): array {
		$channel  = FLXS_Val::str( $m['channel'] );
		$provider = FLXS_Val::int( $m['provider_id'] ) > 0 ? flxs_get_provider( FLXS_Val::int( $m['provider_id'] ) ) : null;
		$response = json_decode( FLXS_Val::str( $m['response'] ), true );
		$pretty   = null === $response ? false : wp_json_encode( $response, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES );
		return array(
			'id'            => FLXS_Val::int( $m['id'] ),
			'channel'       => $channel,
			'status'        => FLXS_Val::str( $m['status'] ),
			'recipientName' => FLXS_Val::str( $m['recipient_name'] ),
			'recipient'     => 'email' === $channel ? FLXS_Val::str( $m['recipient'] ) : flxs_format_phone( FLXS_Val::str( $m['recipient'] ) ),
			'providerName'  => $provider ? FLXS_Val::str( $provider['name'] ) : ( 'email' === $channel ? 'wp_mail' : '?' ),
			'subject'       => FLXS_Val::str( $m['subject'] ),
			'body'          => FLXS_Val::str( $m['body'] ),
			'attempts'      => FLXS_Val::int( $m['attempts'] ),
			'lastError'     => FLXS_Val::str( $m['last_error'] ),
			'response'      => is_string( $pretty ) ? $pretty : null,
			'externalId'    => FLXS_Val::str( $m['external_id'] ),
			'source'        => FLXS_Val::str( $m['source'] ),
			'createdByName' => flxs_user_label( $m['created_by'] ),
			'certificateId' => FLXS_Val::int( $m['certificate_id'] ),
			'sentAt'        => FLXS_Val::str( $m['sent_at'] ),
			'scheduledAt'   => FLXS_Val::str( $m['scheduled_at'] ),
			'createdAt'     => FLXS_Val::str( $m['created_at'] ),
			'updatedAt'     => FLXS_Val::str( $m['updated_at'] ),
		);
	}

	/**
	 * Counts per state, of one batch or of everything the viewer sees.
	 *
	 * @return array{total:int,queued:int,processing:int,sent:int,failed:int,cancelled:int}
	 */
	public static function counts( int $batch = 0 ): array {
		$c = flxs_queue_counts( $batch, true );
		return array(
			'total'      => $c['total'] ?? 0,
			'queued'     => $c['queued'] ?? 0,
			'processing' => $c['processing'] ?? 0,
			'sent'       => $c['sent'] ?? 0,
			'failed'     => $c['failed'] ?? 0,
			'cancelled'  => $c['cancelled'] ?? 0,
		);
	}

	/**
	 * State of the queue.
	 *
	 * @return array{counts:array{total:int,queued:int,processing:int,sent:int,failed:int,cancelled:int},batches:list<array<string,mixed>>,runner:string,scheduled:bool,adding:int,dueIn:?int}
	 */
	public static function state( int $batch = 0 ): array {
		$open    = FLXS_Bulk_Service::unfinished();
		$batches = array();
		foreach ( $batch > 0 ? array() : flxs_recent_batches( 4 ) as $b ) {
			$counts    = FLXS_Val::row( $b['counts'] );
			$batches[] = array(
				'id'            => FLXS_Val::int( $b['id'] ),
				'name'          => FLXS_Val::str( $b['name'] ),
				'channel'       => FLXS_Val::str( $b['channel'] ),
				'total'         => FLXS_Val::int( $counts['total'] ),
				'done'          => FLXS_Val::int( $counts['sent'] ) + FLXS_Val::int( $counts['failed'] ) + FLXS_Val::int( $counts['cancelled'] ),
				'sent'          => FLXS_Val::int( $counts['sent'] ),
				'failed'        => FLXS_Val::int( $counts['failed'] ),
				'left'          => $open[ FLXS_Val::int( $b['id'] ) ] ?? 0,
				'createdByName' => flxs_user_label( $b['created_by'] ),
				'createdAt'     => FLXS_Val::str( $b['created_at'] ),
			);
		}
		return array(
			'counts'    => self::counts( $batch ),
			'batches'   => $batches,
			'runner'    => flxs_queue_runner_name(),
			'scheduled' => (bool) wp_next_scheduled( 'flxs_queue_tick' ) || function_exists( 'as_schedule_single_action' ),
			'adding'    => $batch > 0 ? ( $open[ $batch ] ?? 0 ) : (int) array_sum( $open ),
			'dueIn'     => self::due_in(),
		);
	}

	/** Seconds until the next message is due; 0 when one is due now, null when nothing waits. */
	private static function due_in(): ?int {
		global $wpdb;
		/** @var wpdb $wpdb */
		$next = FLXS_Val::str( $wpdb->get_var( 'SELECT MIN(scheduled_at) FROM ' . flxs_table( 'messages' ) . " WHERE status = 'queued'" ) );
		return '' === $next ? null : max( 0, (int) strtotime( $next . ' UTC' ) - time() );
	}

	/**
	 * Sends what is due, within the time of one step. The queue lock keeps two steps apart.
	 * A bulk send that broke off gets its next recipients first; that step sends nothing.
	 *
	 * @return array{processed:int,sent:int,failed:int,deferred:bool,added:int,adding:int,counts:array{total:int,queued:int,processing:int,sent:int,failed:int,cancelled:int},dueIn:?int}
	 */
	public static function step( int $batch = 0 ): array {
		$open  = FLXS_Bulk_Service::unfinished();
		$added = 0;
		if ( $open ) {
			$id    = (int) array_key_first( $open );
			$bulk  = FLXS_Bulk_Service::step( $id );
			$added = is_wp_error( $bulk ) ? 0 : max( 0, $open[ $id ] - $bulk['left'] );
			$open  = FLXS_Bulk_Service::unfinished();
		}
		$r = $added > 0 ? array() : flxs_run_queue( self::STEP_SECONDS );
		return array(
			'processed' => FLXS_Val::int( $r['processed'] ?? 0 ),
			'sent'      => FLXS_Val::int( $r['sent'] ?? 0 ),
			'failed'    => FLXS_Val::int( $r['failed'] ?? 0 ),
			'deferred'  => ! empty( $r['deferred'] ) || ! empty( $r['locked'] ),
			'added'     => $added,
			'adding'    => (int) array_sum( $open ),
			'counts'    => self::counts( $batch ),
			'dueIn'     => self::due_in(),
		);
	}

	/**
	 * A message the viewer may act on.
	 *
	 * @return array<string,mixed>|WP_Error
	 */
	private static function find( int $id ): array|WP_Error {
		$m = $id > 0 ? flxs_get_message( $id ) : null;
		if ( $m && flxs_scoped() && FLXS_Val::int( $m['created_by'] ) !== get_current_user_id() ) {
			$cert = FLXS_Val::int( $m['certificate_id'] ) > 0 ? flxs_get_certificate( $m['certificate_id'] ) : null;
			$m    = flxs_can_see_certificate( $cert ) ? $m : null;
		}
		return $m ? FLXS_Val::row( $m ) : FLXS_Records::error( 'flxs_404', __( 'Message not found.', 'flx-certificates' ), 'NOT_FOUND', '', 404 );
	}

	/**
	 * Puts a failed or cancelled message back in the queue.
	 *
	 * @return array<string,mixed>|WP_Error The message after the change.
	 */
	public static function retry( int $id ): array|WP_Error {
		$m = self::find( $id );
		if ( is_wp_error( $m ) ) {
			return $m;
		}
		if ( ! flxs_retry_message( $id ) ) {
			return FLXS_Records::error( 'flxs_state', __( 'Only a failed or cancelled message can be sent again.', 'flx-certificates' ), 'CONFLICT' );
		}
		flxs_kick_queue();
		return self::row( FLXS_Val::row( flxs_get_message( $id ) ) );
	}

	/**
	 * Cancels a message that is still waiting.
	 *
	 * @return array<string,mixed>|WP_Error The message after the change.
	 */
	public static function cancel( int $id ): array|WP_Error {
		$m = self::find( $id );
		if ( is_wp_error( $m ) ) {
			return $m;
		}
		if ( ! flxs_cancel_message( $id ) ) {
			return FLXS_Records::error( 'flxs_state', __( 'Only a waiting message can be cancelled.', 'flx-certificates' ), 'CONFLICT' );
		}
		return self::row( FLXS_Val::row( flxs_get_message( $id ) ) );
	}
}
