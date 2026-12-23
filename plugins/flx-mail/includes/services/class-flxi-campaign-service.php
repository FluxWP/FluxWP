<?php
/**
 * Sends to one person or a list, and their queue: the Send and Queue screens, GraphQL and REST use this class.
 * Creating is safe to repeat: one request id makes one campaign.
 *
 * @package flx-mail
 */

defined( 'ABSPATH' ) || exit;

require_once dirname( __DIR__ ) . '/campaign-control.php';
require_once dirname( __DIR__ ) . '/campaign-engagement.php';
require_once dirname( __DIR__ ) . '/campaigns.php';
require_once dirname( __DIR__ ) . '/limits.php';
require_once dirname( __DIR__ ) . '/netgsm-jobs.php';
require_once dirname( __DIR__ ) . '/optout.php';
require_once dirname( __DIR__ ) . '/queue-status.php';
require_once dirname( __DIR__ ) . '/rest.php';
require_once dirname( __DIR__ ) . '/wa-guard.php';
require_once dirname( __DIR__ ) . '/whatsapp.php';

/**
 * Flux Mail campaigns.
 *
 * @phpstan-type FlxiCampaignNode array{databaseId: int, name: string, channel: string, channelLabel: string, status: string, statusLabel: string, total: int, sent: int, failed: int, skipped: int, createdAt: string, paused: bool, canPause: bool, canResume: bool, wait: string|null}
 * @phpstan-type FlxiQueueRow array{databaseId: int, recipient: string, name: string, channel: string, channelLabel: string, status: string, statusLabel: string, attempts: int, jobId: string|null, error: string|null, at: string, batch: string|null}
 * @phpstan-type FlxiBatch array{token: string, jobId: string|null, checkedAt: int|null, error: string|null, canReport: bool, canCancel: bool}
 */
class FLXI_Campaign_Service {

	/** States of a campaign (FlxMailCampaignStatus). */
	private const CAMPAIGN = array( 'queued', 'running', 'paused', 'done', 'cancelled', 'reporting', 'review' );
	/** States of a queue row (FlxMailQueueStatus). */
	private const ROW = array( 'queued', 'processing', 'paused', 'submitted', 'delivered', 'sent', 'failed', 'skipped', 'cancelled', 'unknown' );

	/* ------------------------------------------------------------------ */
	/* Campaigns                                                           */
	/* ------------------------------------------------------------------ */

	/**
	 * The latest sends.
	 *
	 * @return array{items: list<FlxiCampaignNode>, total: int}
	 */
	public static function page( int $offset, int $limit ): array {
		/** @var wpdb $wpdb */
		global $wpdb;
		$t = flxi_table( 'campaigns' );
		return array(
			'items' => array_map( array( self::class, 'node' ), flxi_rows( $wpdb->get_results( $wpdb->prepare( "SELECT * FROM $t ORDER BY id DESC LIMIT %d OFFSET %d", $limit, $offset ), ARRAY_A ) ) ), // phpcs:ignore WordPress.DB.PreparedSQL -- @phpstan-ignore argument.type
			'total' => (int) $wpdb->get_var( "SELECT COUNT(*) FROM $t" ), // phpcs:ignore WordPress.DB.PreparedSQL
		);
	}

	/** @return FlxiCampaignNode|null */
	public static function one( int $id ): ?array {
		$c = $id > 0 ? flxi_arr( flxi_get_campaign( $id ) ) : array();
		return $c ? self::node( $c ) : null;
	}

	/**
	 * @param array<string,mixed> $c Campaign row; data as JSON or decoded.
	 * @return FlxiCampaignNode
	 */
	private static function node( array $c ): array {
		$data    = is_string( $c['data'] ?? null ) ? flxi_arr( json_decode( $c['data'], true ) ) : flxi_arr( $c['data'] ?? array() );
		$channel = self::channel( flxi_str( $c['channel'] ?? '' ) );
		$status  = flxi_str( $c['status'] ?? '' );
		$status  = in_array( $status, self::CAMPAIGN, true ) ? $status : 'review';
		$stopped = ! empty( $data['stopped'] );
		$paused  = ! empty( $data['paused'] );
		return array(
			'databaseId'   => flxi_int( $c['id'] ?? 0 ),
			'name'         => flxi_str( $c['name'] ?? '' ),
			'channel'      => $channel,
			'channelLabel' => self::channel_label( $channel ),
			'status'       => $status,
			'statusLabel'  => self::label( $status ),
			'total'        => flxi_int( $c['total'] ?? 0 ),
			'sent'         => flxi_int( $c['sent'] ?? 0 ),
			'failed'       => flxi_int( $c['failed'] ?? 0 ),
			'skipped'      => flxi_int( $c['skipped'] ?? 0 ),
			'createdAt'    => flxi_str( $c['created_at'] ?? '' ),
			'paused'       => $paused,
			'canPause'     => ! $stopped && ! $paused && in_array( $status, array( 'queued', 'running' ), true ),
			'canResume'    => ! $stopped && $paused,
			'wait'         => in_array( $status, array( 'queued', 'running' ), true ) ? self::wait( $data ) : null,
		);
	}

	/**
	 * Why a send waits: "Quiet hours · continues at 09:04".
	 *
	 * @param array<mixed> $data Campaign data.
	 */
	private static function wait( array $data ): ?string {
		$until = flxi_int( $data['wait_until'] ?? 0 );
		$label = flxi_str( flxi_wa_guard_reason_label( flxi_str( $data['wait_reason'] ?? '' ) ) );
		if ( $until <= time() + 30 || '' === $label ) {
			return null;
		}
		$when = flxi_str( flx_date( $until, 'time' ) ) . ( $until - time() > 12 * HOUR_IN_SECONDS ? ', ' . flxi_str( flx_date( $until, 'short' ) ) : '' );
		/* translators: 1: reason, 2: time */
		return sprintf( __( '%1$s · continues at %2$s', 'flx-mail' ), $label, $when );
	}

	/** Estimated finish (Unix), null when nothing is left or the send is paused. */
	public static function eta( int $id ): ?int {
		$eta = flxi_int( flxi_campaign_eta( $id ) );
		return $eta > 0 ? $eta : null;
	}

	/**
	 * How many people got it, read it, replied and opted out. Null: the channel cannot tell.
	 *
	 * @return array{delivered: int|null, read: int|null, replied: int|null, optout: int|null}|null
	 */
	public static function engagement( int $id ): ?array {
		$e = flxi_arr( flxi_campaign_engagement( $id ) );
		if ( empty( $e['sent'] ) ) {
			return null;
		}
		$n = static fn( string $k ): ?int => isset( $e[ $k ] ) ? flxi_int( $e[ $k ] ) : null;
		return array( 'delivered' => $n( 'delivered' ), 'read' => $n( 'read' ), 'replied' => $n( 'replied' ), 'optout' => $n( 'optout' ) );
	}

	/** Stops the messages that are still in the queue. */
	public static function stop( int $id ): ?WP_Error {
		if ( ! self::one( $id ) ) {
			return self::missing();
		}
		flxi_cancel_campaign( $id );
		self::changed();
		return null;
	}

	/** Holds the queued messages until resume(). */
	public static function pause( int $id ): ?WP_Error {
		return self::toggle( $id, static fn(): bool => (bool) flxi_pause_campaign( $id ) );
	}

	/** Sends the held messages from where it stopped. */
	public static function resume( int $id ): ?WP_Error {
		return self::toggle( $id, static fn(): bool => (bool) flxi_resume_campaign( $id ) );
	}

	/** @param Closure(): bool $do Action. */
	private static function toggle( int $id, Closure $do ): ?WP_Error {
		if ( ! self::one( $id ) ) {
			return self::missing();
		}
		$ok = $do();
		self::changed();
		return $ok ? null : self::unavailable();
	}

	/* ------------------------------------------------------------------ */
	/* Queue                                                               */
	/* ------------------------------------------------------------------ */

	/**
	 * Messages by state, for one campaign or the whole queue.
	 *
	 * @return list<array{status: string, label: string, count: int}>
	 */
	public static function counts( int $campaign ): array {
		/** @var wpdb $wpdb */
		global $wpdb;
		$by = array();
		$t  = flxi_table( 'queue' );
		foreach ( flxi_rows( $wpdb->get_results( "SELECT status, COUNT(*) n FROM $t" . self::where( $campaign ) . ' GROUP BY status', ARRAY_A ) ) as $r ) { // phpcs:ignore WordPress.DB.PreparedSQL
			$s        = self::row_status( flxi_str( $r['status'] ?? '' ) );
			$by[ $s ] = ( $by[ $s ] ?? 0 ) + flxi_int( $r['n'] ?? 0 );
		}
		$out = array();
		foreach ( self::ROW as $s ) {
			if ( isset( $by[ $s ] ) ) {
				$out[] = array( 'status' => $s, 'label' => self::label( $s ), 'count' => $by[ $s ] );
			}
		}
		return $out;
	}

	/**
	 * Queue rows, newest first.
	 *
	 * @return array{items: list<FlxiQueueRow>, total: int}
	 */
	public static function rows( int $campaign, int $offset, int $limit ): array {
		/** @var wpdb $wpdb */
		global $wpdb;
		$t     = flxi_table( 'queue' );
		$where = self::where( $campaign );
		$items = array();
		foreach ( flxi_rows( $wpdb->get_results( $wpdb->prepare( "SELECT id, recipient, name, channel, status, attempts, error, vars, scheduled_at, sent_at FROM $t$where ORDER BY id DESC LIMIT %d OFFSET %d", $limit, $offset ), ARRAY_A ) ) as $r ) { // phpcs:ignore WordPress.DB.PreparedSQL -- @phpstan-ignore argument.type
			$job     = flxi_arr( flxi_arr( json_decode( flxi_str( $r['vars'] ?? '' ), true ) )['netgsm'] ?? array() );
			$status  = self::row_status( flxi_str( $r['status'] ?? '' ) );
			$channel = self::channel( flxi_str( $r['channel'] ?? '' ) );
			$sent    = flxi_str( $r['sent_at'] ?? '' );
			$items[] = array(
				'databaseId'   => flxi_int( $r['id'] ?? 0 ),
				'recipient'    => flxi_str( $r['recipient'] ?? '' ),
				'name'         => flxi_str( $r['name'] ?? '' ),
				'channel'      => $channel,
				'channelLabel' => self::channel_label( $channel ),
				'status'       => $status,
				'statusLabel'  => self::label( $status ),
				'attempts'     => flxi_int( $r['attempts'] ?? 0 ),
				'jobId'        => self::text( $job['jobid'] ?? '' ),
				'error'        => self::text( $r['error'] ?? '' ),
				'at'           => '' !== $sent ? $sent : flxi_str( $r['scheduled_at'] ?? '' ),
				'batch'        => self::text( $job['batch'] ?? '' ),
			);
		}
		return array( 'items' => $items, 'total' => (int) $wpdb->get_var( "SELECT COUNT(*) FROM $t$where" ) ); // phpcs:ignore WordPress.DB.PreparedSQL
	}

	/**
	 * Netgsm packets of the given rows.
	 *
	 * @param list<FlxiQueueRow> $rows Rows of the page.
	 * @return list<FlxiBatch>
	 */
	public static function batches( array $rows ): array {
		$out = array();
		foreach ( array_unique( array_filter( array_column( $rows, 'batch' ) ) ) as $token ) {
			$b = flxi_arr( flxi_netgsm_batch( $token ) );
			if ( ! $b ) {
				continue;
			}
			$waiting = flxi_int( flxi_arr( flxi_netgsm_counts( $b ) )['submitted'] ?? 0 ) > 0;
			$job     = self::text( $b['jobid'] ?? '' );
			$checked = flxi_int( $b['last_checked'] ?? 0 );
			$out[]   = array(
				'token'     => $token,
				'jobId'     => $job,
				'checkedAt' => $checked ? $checked : null,
				'error'     => self::text( $b['last_error'] ?? '' ),
				'canReport' => null !== $job && $waiting,
				'canCancel' => $waiting && flxi_int( $b['send_at'] ?? 0 ) > time() + 10,
			);
		}
		return $out;
	}

	/**
	 * Background events of a campaign (or of Flux Mail). No message text or secrets are stored in them.
	 *
	 * @return list<array{at: int, event: string, detail: string}>
	 */
	public static function events( int $campaign ): array {
		$out = array();
		foreach ( flxi_rows( flx_background_events( 50, $campaign, 'flx-mail' ) ) as $e ) {
			$parts = array();
			foreach ( flxi_arr( $e['context'] ?? array() ) as $k => $v ) {
				$parts[] = $k . '=' . ( is_scalar( $v ) ? (string) $v : '' );
			}
			$out[] = array( 'at' => flxi_int( $e['time'] ?? 0 ), 'event' => flxi_str( $e['event'] ?? '' ), 'detail' => implode( ' · ', $parts ) );
		}
		return $out;
	}

	/** Is the background worker of the server running? */
	public static function worker(): bool {
		return (bool) flx_background_worker_active();
	}

	/**
	 * Sends one slice of the queue (about 15 seconds). An open Queue page calls it where no worker runs.
	 *
	 * @return array{processed: int, sent: int, failed: int, left: int, deferred: bool, pausedUntil: int|null, pausedText: string|null}
	 */
	public static function run(): array {
		$stats = flxi_arr( flxi_run_queue( 15 ) );
		if ( ! self::worker() ) {
			flxi_netgsm_poll();
		}
		$until = flxi_int( get_option( 'flxi_quota_paused' ) );
		$until = $until > time() ? $until : null;
		self::changed();
		return array(
			'processed'   => flxi_int( $stats['processed'] ?? 0 ),
			'sent'        => flxi_int( $stats['sent'] ?? 0 ),
			'failed'      => flxi_int( $stats['failed'] ?? 0 ),
			'left'        => flxi_int( $stats['left'] ?? 0 ),
			'deferred'    => ! empty( $stats['deferred'] ),
			'pausedUntil' => $until,
			/* translators: %s: time */
			'pausedText'  => $until ? sprintf( __( 'The mailbox\'s daily sending limit has been reached. Sending will resume automatically around %s.', 'flx-mail' ), flxi_str( flx_date( $until, 'time' ) ) . ', ' . flxi_str( flx_date( $until, 'short' ) ) ) : null,
		);
	}

	/** Asks Netgsm to cancel a future scheduled packet. */
	public static function netgsm_cancel( string $token ): ?WP_Error {
		if ( ! self::is_token( $token ) ) {
			return self::no_batch();
		}
		$r = flxi_netgsm_cancel( $token );
		self::changed();
		return is_wp_error( $r ) ? $r : null;
	}

	/** Asks for the delivery report of a packet; it is read in the background. */
	public static function netgsm_report( string $token ): ?WP_Error {
		if ( ! self::is_token( $token ) ) {
			return self::no_batch();
		}
		return flxi_netgsm_queue_report( $token ) ? null : self::unavailable();
	}

	/* ------------------------------------------------------------------ */
	/* Send screen                                                         */
	/* ------------------------------------------------------------------ */

	/**
	 * Everything the Send form needs besides what the person types. No secret is in it.
	 *
	 * @return array{channels: list<array{channel: string, label: string, connected: bool}>, sources: list<array{key: string, label: string}>, connections: list<array<string,mixed>>, senderInfo: string, senderNoreply: string, siteName: string, siteUrl: string, optoutWhatsapp: string, optoutSms: string, now: int, utcOffset: int, timezone: string}
	 */
	public static function form(): array {
		$connections = array();
		$has         = array( 'email' => true );
		foreach ( array( 'whatsapp', 'sms' ) as $ch ) {
			foreach ( flxi_rows( flxi_list_connections( $ch, true ) ) as $c ) {
				$cfg           = flxi_arr( $c['config'] ?? array() );
				$id            = flxi_int( $c['id'] ?? 0 );
				$state         = 'whatsapp' === $ch ? flxi_arr( flxi_wa_cached_state( $id ) ) : array();
				$has[ $ch ]    = true;
				$connections[] = array(
					'databaseId' => $id,
					'channel'    => $ch,
					'name'       => flxi_str( $c['name'] ?? '' ),
					'type'       => flxi_str( $c['type'] ?? '' ),
					'isDefault'  => ! empty( $c['is_default'] ),
					'header'     => 'sms' === $ch ? flxi_str( $cfg['header'] ?? '' ) : '',
					'turkish'    => 'sms' !== $ch || ! array_key_exists( 'encoding', $cfg ) || '' !== flxi_str( $cfg['encoding'] ),
					'iys'        => 'sms' === $ch && ! in_array( flxi_str( $cfg['iysfilter'] ?? '0' ), array( '', '0' ), true ),
					'state'      => flxi_str( $state['state'] ?? '' ),
					'number'     => flxi_str( $state['me'] ?? '' ),
					'profile'    => flxi_str( $state['name'] ?? '' ),
				);
			}
		}
		$channels = array();
		foreach ( flxi_arr( flxi_channels() ) as $ch => $label ) {
			$channels[] = array( 'channel' => (string) $ch, 'label' => flxi_str( $label ), 'connected' => ! empty( $has[ $ch ] ) );
		}
		$sources = array();
		foreach ( flxi_arr( flxi_recipient_sources() ) as $key => $label ) {
			$sources[] = array( 'key' => (string) $key, 'label' => flxi_str( $label ) );
		}
		$offset = (int) wp_date( 'Z' );
		return array(
			'channels'       => $channels,
			'sources'        => $sources,
			'connections'    => $connections,
			'senderInfo'     => flxi_str( flxi_setting( 'from_email' ) ),
			'senderNoreply'  => flxi_str( flxi_setting( 'noreply_email' ) ),
			'siteName'       => wp_specialchars_decode( flxi_str( get_bloginfo( 'name' ) ), ENT_QUOTES ),
			'siteUrl'        => home_url( '/' ),
			'optoutWhatsapp' => flxi_str( flxi_optout_footer( 'whatsapp' ) ),
			'optoutSms'      => flxi_str( flxi_optout_footer( 'sms' ) ),
			'now'            => time(),
			'utcOffset'      => $offset,
			'timezone'       => self::timezone( $offset ),
		);
	}

	/** "Europe/Istanbul, UTC+3" or only "UTC+0". */
	private static function timezone( int $offset ): string {
		$abs  = abs( $offset );
		$min  = intdiv( $abs % HOUR_IN_SECONDS, MINUTE_IN_SECONDS );
		$utc  = 'UTC' . ( $offset < 0 ? '-' : '+' ) . intdiv( $abs, HOUR_IN_SECONDS ) . ( $min ? ':' . str_pad( (string) $min, 2, '0', STR_PAD_LEFT ) : '' );
		$name = flxi_str( get_option( 'timezone_string' ) );
		return '' !== $name ? $name . ', ' . $utc : $utc;
	}

	/**
	 * Who a send would go to: how many, the first five, and why people of a list were left out.
	 *
	 * @param list<string> $sources Source keys.
	 * @return array{count: int, sample: list<array{to: string, name: string}>, why: list<string>, quotaNote: string|null}
	 */
	public static function recipients( array $sources, string $manual, string $channel, string $sender = 'info' ): array {
		$channel = self::channel( $channel );
		$report  = array();
		$list    = flxi_rows( flxi_collect_recipients( array_map( 'sanitize_text_field', $sources ), $manual, $channel, $report ) );
		$count   = count( $list );
		$note    = null;
		if ( 'email' === $channel && $count ) {
			$days = flxi_int( flxi_quota_days_for( $count, 'noreply' === $sender ? 'noreply' : 'info' ) );
			if ( $days ) {
				/* translators: 1: daily limit, 2: days */
				$note = sprintf( _n( 'Because of the daily limit of %1$s, sending all will take about %2$s day.', 'Because of the daily limit of %1$s, sending all will take about %2$s days.', $days, 'flx-mail' ), number_format_i18n( flxi_int( flxi_arr( flxi_limits() )['daily'] ?? 0 ) ), number_format_i18n( $days ) );
			}
		}
		$sample = array();
		foreach ( array_slice( $list, 0, 5 ) as $r ) {
			$sample[] = array( 'to' => flxi_str( $r['to'] ?? '' ), 'name' => flxi_str( $r['name'] ?? '' ) );
		}
		$why = array();
		foreach ( flxi_arr( flxi_recipient_report_lines( flxi_arr( $report ), $channel ) ) as $line ) {
			$why[] = flxi_str( $line );
		}
		return array( 'count' => $count, 'sample' => $sample, 'why' => $why, 'quotaNote' => $note );
	}

	/**
	 * Creates a send and starts it. The same request id never makes a second one, so a double click, a retry
	 * after a lost answer or two open tabs cannot send twice.
	 *
	 * @param array<string,mixed> $in         sources, manual, channel, name, send_at, subject, heading, body, button_text, button_url, sender, text, connection_id, unsubscribe, marketing, media.
	 * @param string              $request_id Made once by the form.
	 * @return array{campaign: FlxiCampaignNode|null, message: string, repeated: bool}|WP_Error
	 */
	public static function create( array $in, string $request_id ) {
		if ( ! preg_match( '/^[A-Za-z0-9-]{16,64}$/', $request_id ) ) {
			return new WP_Error( 'flxi_request', __( 'The form is out of date. Reload the page and try again.', 'flx-mail' ), array( 'status' => 400, 'field' => 'requestId' ) );
		}
		$key  = 'flxi_send_' . md5( get_current_user_id() . '|' . $request_id );
		$busy = new WP_Error( 'flxi_busy', __( 'This send was already started. Check the queue before sending again.', 'flx-mail' ), array( 'status' => 409 ) );
		$lock = flx_background_lock( $key, 300 );
		if ( ! $lock ) {
			return $busy;
		}
		try {
			$before = get_transient( $key );
			if ( is_numeric( $before ) && (int) $before > 0 ) {
				return array( 'campaign' => self::one( (int) $before ), 'message' => __( 'This send was already started.', 'flx-mail' ), 'repeated' => true );
			}
			if ( false !== $before ) {
				return $busy; // An earlier try stopped half way: its messages may be in the queue.
			}
			$channel = self::channel( flxi_str( $in['channel'] ?? '' ) );
			$sources = array();
			foreach ( flxi_arr( $in['sources'] ?? array() ) as $s ) {
				$sources[] = sanitize_text_field( flxi_str( $s ) );
			}
			$list = flxi_collect_recipients( $sources, flxi_str( $in['manual'] ?? '' ), $channel );
			$many = count( $list );
			$data = array(
				'channel'     => $channel,
				'unsubscribe' => ! empty( $in['unsubscribe'] ) && $many > 1,
				'kind'        => 'email' === $channel || ! empty( $in['marketing'] ) ? 'marketing' : 'info',
				'media'       => 'whatsapp' === $channel ? esc_url_raw( flxi_str( $in['media'] ?? '' ) ) : '',
			);
			foreach ( array( 'name', 'subject', 'heading', 'body', 'button_text', 'button_url', 'text' ) as $k ) {
				$data[ $k ] = flxi_str( $in[ $k ] ?? '' );
			}
			$data['send_at']       = sanitize_text_field( flxi_str( $in['send_at'] ?? '' ) );
			$data['sender']        = 'noreply' === flxi_str( $in['sender'] ?? '' ) ? 'noreply' : 'info';
			$data['connection_id'] = flxi_int( $in['connection_id'] ?? 0 );
			set_transient( $key, 'started', DAY_IN_SECONDS );
			$id = flxi_create_campaign( $data, $list );
			if ( is_wp_error( $id ) ) {
				delete_transient( $key );
				$fields = array( 'flxi_empty' => 'manual', 'flxi_subject' => 'subject', 'flxi_text' => 'text', 'flxi_conn' => 'connectionId', 'flxi_schedule' => 'sendAt' );
				return new WP_Error( $id->get_error_code(), $id->get_error_message(), array( 'status' => 400, 'field' => $fields[ $id->get_error_code() ] ?? '' ) );
			}
			set_transient( $key, (int) $id, DAY_IN_SECONDS );
		} finally {
			flx_background_unlock( $key, $lock );
		}
		if ( 1 === $many ) {
			flxi_run_queue( 15 ); // One person: send now.
		}
		self::changed();
		return array(
			'campaign' => self::one( (int) $id ),
			/* translators: %s: number of recipients */
			'message'  => sprintf( __( 'Sending started for %s recipients.', 'flx-mail' ), number_format_i18n( $many ) ),
			'repeated' => false,
		);
	}

	/* ------------------------------------------------------------------ */
	/* Helpers                                                             */
	/* ------------------------------------------------------------------ */

	/** State name for display. */
	public static function label( string $status ): string {
		return flxi_str( flxi_arr( flxi_queue_labels() )[ $status ] ?? $status );
	}

	private static function channel( string $channel ): string {
		return in_array( $channel, array( 'whatsapp', 'sms' ), true ) ? $channel : 'email';
	}

	private static function channel_label( string $channel ): string {
		return flxi_str( flxi_arr( flxi_channels() )[ $channel ] ?? $channel );
	}

	private static function row_status( string $status ): string {
		return in_array( $status, self::ROW, true ) ? $status : 'unknown';
	}

	/** @param mixed $v Value. */
	private static function text( $v ): ?string {
		$v = flxi_str( $v );
		return '' !== $v ? $v : null;
	}

	private static function where( int $campaign ): string {
		return $campaign > 0 ? ' WHERE campaign_id = ' . $campaign : '';
	}

	private static function is_token( string $token ): bool {
		return 1 === preg_match( '/^[a-f0-9-]{36}$/', $token );
	}

	private static function missing(): WP_Error {
		return new WP_Error( 'flxi_not_found', __( 'Campaign not found.', 'flx-mail' ), array( 'status' => 404 ) );
	}

	private static function no_batch(): WP_Error {
		return new WP_Error( 'flxi_batch', __( 'Batch not found.', 'flx-mail' ), array( 'status' => 404 ) );
	}

	private static function unavailable(): WP_Error {
		return new WP_Error( 'flxi_action', __( 'Action unavailable.', 'flx-mail' ), array( 'status' => 409 ) );
	}

	/** Cached answers with these rows are old now. */
	private static function changed(): void {
		if ( function_exists( 'flx_gql_purge' ) ) {
			flx_gql_purge( array( 'flx-mail:queue', 'flx-mail:log' ) );
		}
	}
}
