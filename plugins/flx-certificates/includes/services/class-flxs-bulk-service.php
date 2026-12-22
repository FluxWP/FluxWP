<?php
/**
 * Bulk send: certificate links to their holders, or a text to people or to a pasted list.
 *
 * A send is a batch. The recipients are fixed when it starts and queued a part at a time (step()). A step that
 * breaks off goes on where it stopped: the position is stored after every recipient, and a message that is
 * already in the batch is not added again. The browser drives the steps; WP-Cron finishes what it leaves.
 *
 * @package flx-certificates
 */

defined( 'ABSPATH' ) || exit;

/**
 * Bulk send.
 *
 * @phpstan-type FlxsBulkSpec array{mode:string,channel:string,provider:int,subject:string,body:string,name:string,certificates:list<int>,people:list<int>,template:int,list:string}
 * @phpstan-type FlxsBulkTarget array{kind:string,id:int,name:string,to:string}
 * @phpstan-type FlxsBulkItem array{recipient:string,recipient_name:string,person_id:int,certificate_id:int,subject:string,body:string}
 * @phpstan-type FlxsBulkSkip array{who:string,why:string}
 * @phpstan-type FlxsBulkProgress array{batchId:int,queued:int,skipped:int,total:int,left:int,busy:bool}
 */
final class FLXS_Bulk_Service {

	/** Recipients one step handles at most, and the seconds it may take. */
	public const STEP         = 100;
	public const STEP_SECONDS = 10;

	/** Cron hook that finishes a batch its browser left. */
	public const HOOK = 'flxs_bulk_continue';

	/** Option with the position of an unfinished batch: "done/total". */
	private const AT = 'flxs_bulk_at_';

	/**
	 * A send as REST and GraphQL describe it.
	 *
	 * @param array<mixed> $in mode, channel, provider_id, subject, body, name, certificate_ids, person_ids, template_id, list.
	 * @return FlxsBulkSpec
	 */
	public static function spec( array $in ): array {
		$ids  = static function ( mixed $v ): array {
			$out = array();
			foreach ( FLXS_Val::arr( $v ) as $id ) {
				if ( FLXS_Val::int( $id ) > 0 ) {
					$out[] = FLXS_Val::int( $id );
				}
			}
			return array_values( array_unique( $out ) );
		};
		$mode = FLXS_Val::str( $in['mode'] ?? '' );
		return array(
			'mode'         => in_array( $mode, array( 'certificates', 'people', 'list' ), true ) ? $mode : 'certificates',
			'channel'      => FLXS_Val::str( $in['channel'] ?? '' ),
			'provider'     => FLXS_Val::int( $in['provider_id'] ?? 0 ),
			'subject'      => FLXS_Val::str( $in['subject'] ?? '' ),
			'body'         => FLXS_Val::str( $in['body'] ?? '' ),
			'name'         => FLXS_Val::str( $in['name'] ?? '' ),
			'certificates' => $ids( $in['certificate_ids'] ?? array() ),
			'people'       => $ids( $in['person_ids'] ?? array() ),
			'template'     => FLXS_Val::int( $in['template_id'] ?? 0 ),
			'list'         => FLXS_Val::str( $in['list'] ?? '' ),
		);
	}

	/**
	 * The connection a send uses.
	 *
	 * @param FlxsBulkSpec $spec Send.
	 * @return array{id:int,name:string,delay:float}|WP_Error
	 */
	private static function provider( array $spec ): array|WP_Error {
		if ( ! isset( flxs_channels()[ $spec['channel'] ] ) ) {
			return new WP_Error( 'flxs_channel', 'Kanal seçin.', array( 'field' => 'channel' ) );
		}
		$p = flxs_resolve_provider( $spec['channel'], $spec['provider'] );
		if ( ! is_array( $p ) ) {
			return new WP_Error( 'flxs_no_provider', FLXS_Val::str( flxs_channels()[ $spec['channel'] ] ) . ' için aktif sağlayıcı yok.', array( 'field' => 'channel' ) );
		}
		$delay = FLXS_Val::arr( $p['config'] ?? array() )['delay'] ?? 0;
		return array(
			'id'    => FLXS_Val::int( $p['id'] ?? 0 ),
			'name'  => FLXS_Val::str( $p['name'] ?? '' ),
			'delay' => is_numeric( $delay ) ? (float) $delay : 0.0,
		);
	}

	/**
	 * Recipients of a send, as far as the viewer may see them.
	 *
	 * @param FlxsBulkSpec $spec Send.
	 * @return array{targets:list<FlxsBulkTarget>,skipped:list<FlxsBulkSkip>}
	 */
	private static function targets( array $spec ): array {
		global $wpdb;
		/** @var wpdb $wpdb */
		$targets = array();
		$skipped = array();
		$certs   = flxs_table( 'certificates' );
		$scope   = static fn( string $alias ): string => flxs_scoped() ? ' AND ' . flxs_scope_sql( $alias ) : '';
		// phpcs:disable WordPress.DB.PreparedSQL.InterpolatedNotPrepared, WordPress.DB.PreparedSQL.NotPrepared -- table names, integers and prepared conditions.
		if ( 'certificates' === $spec['mode'] ) {
			$ids = $spec['certificates'];
			if ( ! $ids && $spec['template'] > 0 ) {
				$ids = $wpdb->get_col( $wpdb->prepare( "SELECT id FROM %i WHERE template_id = %d AND status = 'active'", $certs, $spec['template'] ) . $scope( '' ) );
			} elseif ( $ids && flxs_scoped() ) {
				$seen = array_map( static fn( $id ): int => FLXS_Val::int( $id ), $wpdb->get_col( "SELECT id FROM {$certs} WHERE id IN (" . implode( ',', $ids ) . ')' . $scope( '' ) ) );
				$ids  = array_values( array_intersect( $ids, $seen ) );
			}
			foreach ( $ids as $id ) {
				$targets[] = self::target( 'certificate', FLXS_Val::int( $id ) );
			}
		} elseif ( 'people' === $spec['mode'] ) {
			$people = flxs_table( 'people' );
			$own    = flxs_people_scope_sql( 'p' );
			$own    = '' !== $own ? ' AND ' . $own : '';
			if ( $spec['people'] ) {
				$sql = "SELECT p.id FROM {$people} p WHERE p.id IN (" . implode( ',', $spec['people'] ) . "){$own}";
			} elseif ( $spec['template'] > 0 ) {
				$sql = $wpdb->prepare( "SELECT DISTINCT p.id FROM %i p INNER JOIN %i c ON c.person_id = p.id WHERE c.template_id = %d AND c.status = 'active'", $people, $certs, $spec['template'] ) . $scope( 'c' ) . $own;
			} else {
				$sql = "SELECT p.id FROM {$people} p WHERE " . flxs_people_mine_sql( 'p' ) . "{$own} ORDER BY p.id";
			}
			foreach ( $wpdb->get_col( $sql ) as $id ) {
				$targets[] = self::target( 'person', FLXS_Val::int( $id ) );
			}
		} else {
			foreach ( preg_split( '/\r?\n/', $spec['list'] ) ?: array() as $line ) {
				$line = trim( $line );
				if ( '' === $line ) {
					continue;
				}
				$name = '';
				$to   = '';
				foreach ( preg_split( '/[;,\t]/', $line ) ?: array() as $part ) {
					$part = trim( $part );
					if ( 'email' === $spec['channel'] ? is_email( $part ) : '' !== flxs_normalize_phone( $part ) ) {
						$to = $part;
					} elseif ( '' !== $part ) {
						$name = $part;
					}
				}
				if ( '' === $to ) {
					$skipped[] = array(
						'who' => $line,
						'why' => 'unreadable',
					);
				} else {
					$targets[] = self::target( 'line', 0, $name, $to );
				}
			}
		}
		// phpcs:enable WordPress.DB.PreparedSQL.InterpolatedNotPrepared, WordPress.DB.PreparedSQL.NotPrepared
		return array(
			'targets' => $targets,
			'skipped' => $skipped,
		);
	}

	/** @return FlxsBulkTarget */
	private static function target( string $kind, int $id, string $name = '', string $to = '' ): array {
		return array(
			'kind' => $kind,
			'id'   => $id,
			'name' => $name,
			'to'   => $to,
		);
	}

	/**
	 * The message of one recipient; null when the record is gone.
	 *
	 * @param FlxsBulkTarget $target  Recipient.
	 * @param string         $channel Channel.
	 * @param string         $subject Subject.
	 * @param string         $body    Text.
	 * @return FlxsBulkItem|FlxsBulkSkip|null
	 */
	private static function message( array $target, string $channel, string $subject, string $body ): ?array {
		global $wpdb;
		/** @var wpdb $wpdb */
		if ( 'certificate' === $target['kind'] ) {
			$cert = flxs_get_certificate( $target['id'] );
			if ( ! $cert ) {
				return null;
			}
			$number = FLXS_Val::str( $cert['number'] );
			if ( 'revoked' === $cert['status'] ) {
				return array( 'who' => $number, 'why' => 'revoked' );
			}
			$m = flxs_build_certificate_message( $cert, $channel, array( 'subject' => $subject, 'body' => $body ) );
			if ( is_wp_error( $m ) ) {
				return array( 'who' => $number, 'why' => $m->get_error_message() );
			}
			return self::item( $m );
		}
		$person = null;
		if ( 'person' === $target['kind'] ) {
			$person = flxs_get_person( $target['id'] );
			if ( ! $person ) {
				return null;
			}
		} else {
			$person = 'email' === $channel ? flxs_find_person_by_email( $target['to'] ) : flxs_find_person_by_phone( $target['to'] );
			if ( ! $person || ! flxs_can_see_person( $person['id'] ) ) {
				$person = array(
					'id'    => 0,
					'name'  => $target['name'],
					'phone' => flxs_normalize_phone( $target['to'] ),
					'email' => strtolower( $target['to'] ),
				);
			}
		}
		$id   = FLXS_Val::int( $person['id'] );
		$name = FLXS_Val::str( $person['name'] );
		$to   = FLXS_Val::str( 'email' === $channel ? $person['email'] : $person['phone'] );
		if ( '' === $to ) {
			return array(
				'who' => '' !== $name ? $name : '#' . $id,
				'why' => 'email' === $channel ? 'no_email' : 'no_phone',
			);
		}
		$parts = preg_split( '/\s+/u', trim( $name ) ) ?: array();
		$vars  = array(
			'ad_soyad' => $name,
			'ad'       => flxs_first_name( $name ),
			'soyad'    => count( $parts ) > 1 ? end( $parts ) : '',
			'site'     => get_bloginfo( 'name' ),
			'kurum'    => flxs_setting( 'org_name' ),
			'link'     => '',
			'buton'    => '',
		);
		$last  = null;
		if ( $id > 0 ) {
			$last = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM %i WHERE person_id = %d AND status = 'active'", flxs_table( 'certificates' ), $id ) . ( flxs_scoped() ? ' AND ' . flxs_scope_sql( '' ) : '' ) . ' ORDER BY id DESC LIMIT 1', ARRAY_A ); // phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared -- prepared, plus a prepared condition.
		}
		if ( is_array( $last ) ) {
			$vars['link']         = flxs_certificate_url( $last );
			$vars['sertifika']    = FLXS_Val::str( $last['title'] );
			$vars['sertifika_no'] = FLXS_Val::str( $last['number'] );
			$vars['tarih']        = flxs_date( $last['created_at'], 'd.m.Y' );
			$vars['buton']        = 'email' === $channel ? '{buton}' : $vars['link'];
		}
		return self::item(
			array(
				'recipient'      => $to,
				'recipient_name' => $name,
				'person_id'      => $id,
				'certificate_id' => is_array( $last ) ? $last['id'] : 0,
				'subject'        => trim( flxs_fill( $subject, $vars ) ),
				'body'           => trim( flxs_fill( $body, $vars ) ),
			)
		);
	}

	/**
	 * @param array<mixed> $m Message.
	 * @return FlxsBulkItem
	 */
	private static function item( array $m ): array {
		return array(
			'recipient'      => FLXS_Val::str( $m['recipient'] ?? '' ),
			'recipient_name' => FLXS_Val::str( $m['recipient_name'] ?? '' ),
			'person_id'      => FLXS_Val::int( $m['person_id'] ?? 0 ),
			'certificate_id' => FLXS_Val::int( $m['certificate_id'] ?? 0 ),
			'subject'        => FLXS_Val::str( $m['subject'] ?? '' ),
			'body'           => FLXS_Val::str( $m['body'] ?? '' ),
		);
	}

	/**
	 * Provider and recipients of a send, or what is wrong with it.
	 *
	 * @param FlxsBulkSpec $spec Send.
	 * @return array{provider:array{id:int,name:string,delay:float},targets:list<FlxsBulkTarget>,skipped:list<FlxsBulkSkip>}|WP_Error
	 */
	private static function plan( array $spec ): array|WP_Error {
		$provider = self::provider( $spec );
		if ( is_wp_error( $provider ) ) {
			return $provider;
		}
		if ( 'certificates' !== $spec['mode'] && '' === trim( $spec['body'] ) ) {
			return new WP_Error( 'flxs_body', 'Mesaj metni boş.', array( 'field' => 'body' ) );
		}
		return array( 'provider' => $provider ) + self::targets( $spec );
	}

	/**
	 * What a send would do: how many messages, three of them, and who is left out.
	 *
	 * @param FlxsBulkSpec $spec Send.
	 * @return array{count:int,skipped:list<FlxsBulkSkip>,samples:list<FlxsBulkItem>,provider:string,duration:int}|WP_Error
	 */
	public static function preview( array $spec ): array|WP_Error {
		$plan = self::plan( $spec );
		if ( is_wp_error( $plan ) ) {
			return $plan;
		}
		$count   = 0;
		$samples = array();
		$skipped = $plan['skipped'];
		$twice   = array();
		$seen    = array();
		foreach ( $plan['targets'] as $target ) {
			$m = self::message( $target, $spec['channel'], $spec['subject'], $spec['body'] );
			if ( null === $m ) {
				continue;
			}
			if ( isset( $m['why'] ) ) {
				$skipped[] = $m;
				continue;
			}
			// The same text goes to the same address once.
			$key = strtolower( $m['recipient'] ) . '|' . md5( $m['body'] );
			if ( isset( $seen[ $key ] ) ) {
				$twice[] = array( 'who' => $m['recipient_name'], 'why' => 'duplicate' );
				continue;
			}
			$seen[ $key ] = true;
			++$count;
			if ( count( $samples ) < 3 ) {
				$samples[] = $m;
			}
		}
		$delay = $plan['provider']['delay'];
		return array(
			'count'    => $count,
			'skipped'  => array_merge( $skipped, $twice ),
			'samples'  => $samples,
			'provider' => $plan['provider']['name'],
			'duration' => $delay > 0 ? (int) ceil( $count * $delay ) : 0,
		);
	}

	/**
	 * Starts a send and queues its first part. The same request id gives the same batch, so a repeated call
	 * (a double click, a lost answer) goes on with it.
	 *
	 * @param FlxsBulkSpec $spec    Send.
	 * @param string       $request Id the client made for this send.
	 * @return FlxsBulkProgress|WP_Error
	 */
	public static function start( array $spec, string $request ): array|WP_Error {
		$key   = 'flxs_bulk_req_' . md5( get_current_user_id() . '|' . $request );
		$batch = FLXS_Val::int( get_transient( $key ) );
		if ( '' !== $request && $batch > 0 ) {
			return self::step( $batch );
		}
		$lock = flx_background_lock( $key, 120 );
		if ( ! is_string( $lock ) ) {
			return FLXS_Records::error( 'flxs_busy', __( 'This send is already being prepared.', 'flx-certificates' ), 'CONFLICT' );
		}
		try {
			$batch = self::create( $spec );
			if ( is_wp_error( $batch ) ) {
				return $batch;
			}
			set_transient( $key, $batch, DAY_IN_SECONDS );
		} finally {
			flx_background_unlock( $key, $lock );
		}
		return self::step( $batch );
	}

	/**
	 * Stores the batch with its fixed recipients.
	 *
	 * @param FlxsBulkSpec $spec Send.
	 * @return int|WP_Error Batch number.
	 */
	private static function create( array $spec ): int|WP_Error {
		$plan = self::plan( $spec );
		if ( is_wp_error( $plan ) ) {
			return $plan;
		}
		if ( ! $plan['targets'] ) {
			return new WP_Error( 'flxs_empty', 'Gönderilecek alıcı yok.' . ( $plan['skipped'] ? ' Atlanan: ' . count( $plan['skipped'] ) : '' ) );
		}
		$channel = FLXS_Val::str( flxs_channels()[ $spec['channel'] ] );
		/* translators: 1: channel, 2: date */
		$name  = '' !== $spec['name'] ? $spec['name'] : sprintf( __( '%1$s bulk send · %2$s', 'flx-certificates' ), $channel, wp_date( 'd.m.Y H:i' ) );
		$batch = flxs_create_batch(
			$name,
			$spec['channel'],
			$spec['mode'],
			array(
				'provider' => $plan['provider']['name'],
				'skipped'  => $plan['skipped'],
				'job'      => array(
					'provider_id' => $plan['provider']['id'],
					'subject'     => $spec['subject'],
					'body'        => $spec['body'],
					'targets'     => $plan['targets'],
				),
			)
		);
		if ( $batch < 1 ) {
			return FLXS_Records::error( 'flxs_db', __( 'The bulk send could not be saved.', 'flx-certificates' ), 'INTERNAL' );
		}
		update_option( self::AT . $batch, '0/' . count( $plan['targets'] ), false );
		return $batch;
	}

	/**
	 * The batch row with its decoded job.
	 *
	 * @return array{row:array<string,mixed>,meta:array<mixed>}|null
	 */
	private static function batch( int $id, bool $any = false ): ?array {
		global $wpdb;
		/** @var wpdb $wpdb */
		$row = $id > 0 ? $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM %i WHERE id = %d', flxs_table( 'batches' ), $id ), ARRAY_A ) : null;
		if ( ! is_array( $row ) ) {
			return null;
		}
		$row = FLXS_Val::row( $row );
		if ( ! $any && flxs_scoped() && FLXS_Val::int( $row['created_by'] ) !== get_current_user_id() ) {
			return null;
		}
		return array(
			'row'  => $row,
			'meta' => FLXS_Val::arr( json_decode( FLXS_Val::str( $row['meta'] ), true ) ),
		);
	}

	/**
	 * Position of a batch: recipients handled and all recipients; null when it is complete.
	 *
	 * @return array{0:int,1:int}|null
	 */
	private static function position( int $batch ): ?array {
		$at = explode( '/', FLXS_Val::str( get_option( self::AT . $batch, '' ) ) );
		return isset( $at[1] ) ? array( (int) $at[0], (int) $at[1] ) : null;
	}

	/**
	 * Queues the next recipients of a batch.
	 *
	 * @return FlxsBulkProgress|WP_Error
	 */
	public static function step( int $batch ): array|WP_Error {
		$b = self::batch( $batch );
		if ( null === $b ) {
			return FLXS_Records::error( 'flxs_404', __( 'Bulk send not found.', 'flx-certificates' ), 'NOT_FOUND', '', 404 );
		}
		if ( null === self::position( $batch ) ) {
			return self::progress( $batch, count( FLXS_Val::arr( $b['meta']['skipped'] ?? array() ) ), false );
		}
		$name = 'certificate-bulk-' . $batch;
		$lock = flx_background_lock( $name, 120 );
		if ( ! is_string( $lock ) ) {
			return self::progress( $batch, count( FLXS_Val::arr( $b['meta']['skipped'] ?? array() ) ), true );
		}
		$viewer = get_current_user_id();
		try {
			// The messages belong to who started the send, whoever goes on with it.
			wp_set_current_user( FLXS_Val::int( $b['row']['created_by'] ) );
			wp_cache_delete( self::AT . $batch, 'options' );
			$fresh = self::batch( $batch );
			return self::run( $batch, null === $fresh ? $b : $fresh );
		} finally {
			wp_set_current_user( $viewer );
			flx_background_unlock( $name, $lock );
		}
	}

	/**
	 * @param array{row:array<string,mixed>,meta:array<mixed>} $b Batch.
	 * @return FlxsBulkProgress
	 */
	private static function run( int $batch, array $b ): array {
		global $wpdb;
		/** @var wpdb $wpdb */
		$at      = self::position( $batch );
		$job     = FLXS_Val::arr( $b['meta']['job'] ?? array() );
		$targets = array_values( FLXS_Val::arr( $job['targets'] ?? array() ) );
		$channel = FLXS_Val::str( $b['row']['channel'] );
		$skipped = array_values( FLXS_Val::arr( $b['meta']['skipped'] ?? array() ) );
		$from    = $at[0] ?? 0;
		$total   = count( $targets );
		if ( null === $at || ! $job ) {
			return self::progress( $batch, count( $skipped ), false );
		}
		// If this step breaks off, cron goes on with the rest.
		flx_background_schedule( self::HOOK, array( $batch ), 150 );
		$start = microtime( true );
		$end   = min( $total, $from + self::STEP );
		for ( $i = $from; $i < $end && microtime( true ) - $start < self::STEP_SECONDS; $i++ ) {
			$raw = FLXS_Val::arr( $targets[ $i ] );
			$m   = self::message( self::target( FLXS_Val::str( $raw['kind'] ?? '' ), FLXS_Val::int( $raw['id'] ?? 0 ), FLXS_Val::str( $raw['name'] ?? '' ), FLXS_Val::str( $raw['to'] ?? '' ) ), $channel, FLXS_Val::str( $job['subject'] ?? '' ), FLXS_Val::str( $job['body'] ?? '' ) );
			if ( null !== $m && isset( $m['why'] ) ) {
				$skipped[] = $m;
			} elseif ( null !== $m ) {
				// The same text goes to the same address once; also after a step that broke off before it noted its position.
				$known = $wpdb->get_row( $wpdb->prepare( 'SELECT id, certificate_id, person_id FROM %i WHERE batch_id = %d AND LOWER(recipient) = %s AND body = %s LIMIT 1', flxs_table( 'messages' ), $batch, strtolower( $m['recipient'] ), $m['body'] ), ARRAY_A );
				if ( is_array( $known ) ) {
					$again = $i === $from && FLXS_Val::int( $known['certificate_id'] ) === $m['certificate_id'] && FLXS_Val::int( $known['person_id'] ) === $m['person_id'];
					if ( ! $again ) {
						$skipped[] = array( 'who' => $m['recipient_name'], 'why' => 'duplicate' );
					}
				} else {
					$r = flxs_enqueue(
						$m + array(
							'channel'     => $channel,
							'provider_id' => FLXS_Val::int( $job['provider_id'] ?? 0 ),
							'batch_id'    => $batch,
							'source'      => 'bulk',
						)
					);
					if ( is_wp_error( $r ) ) {
						$skipped[] = array( 'who' => $m['recipient_name'], 'why' => $r->get_error_message() );
					}
				}
			}
			update_option( self::AT . $batch, ( $i + 1 ) . '/' . $total, false );
		}
		$meta = array( 'skipped' => $skipped ) + $b['meta'];
		if ( $i >= $total ) {
			unset( $meta['job'] ); // The addresses are in the messages now.
		}
		$queued = self::queued( $batch );
		$wpdb->update(
			flxs_table( 'batches' ),
			array(
				'total' => $queued,
				'meta'  => (string) wp_json_encode( $meta, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES ),
			),
			array( 'id' => $batch )
		);
		if ( $i >= $total ) {
			delete_option( self::AT . $batch );
			flx_background_unschedule( self::HOOK, array( $batch ) );
			/* translators: 1: name of the bulk send, 2: number of recipients, 3: connection */
			$line = sprintf( __( '%1$s · %2$d recipients · %3$s', 'flx-certificates' ), FLXS_Val::str( $b['row']['name'] ), $queued, FLXS_Val::str( $b['meta']['provider'] ?? '' ) );
			flxs_log( 'batch_created', 'batch', $batch, $line, array( 'mode' => $b['row']['source'], 'channel' => $channel, 'skipped' => count( $skipped ) ) );
		}
		if ( $queued > 0 ) {
			flxs_kick_queue();
		}
		FLXS_Records::purge( array( FLXS_Records::TAG_QUEUE ) );
		return self::progress( $batch, count( $skipped ), false );
	}

	private static function queued( int $batch ): int {
		global $wpdb;
		/** @var wpdb $wpdb */
		return FLXS_Val::int( $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM %i WHERE batch_id = %d', flxs_table( 'messages' ), $batch ) ) );
	}

	/** @return FlxsBulkProgress */
	private static function progress( int $batch, int $skipped, bool $busy ): array {
		$at     = self::position( $batch );
		$queued = self::queued( $batch );
		return array(
			'batchId' => $batch,
			'queued'  => $queued,
			'skipped' => $skipped,
			'total'   => $at[1] ?? $queued + $skipped,
			'left'    => $at ? max( 0, $at[1] - $at[0] ) : 0,
			'busy'    => $busy,
		);
	}

	/**
	 * Recipients that unfinished batches still have to queue.
	 *
	 * @return array<int,int> Batch => recipients left. Scoped viewers see their own.
	 */
	public static function unfinished(): array {
		global $wpdb;
		/** @var wpdb $wpdb */
		$out = array();
		foreach ( $wpdb->get_col( $wpdb->prepare( 'SELECT option_name FROM %i WHERE option_name LIKE %s ORDER BY option_id', $wpdb->options, $wpdb->esc_like( self::AT ) . '%' ) ) as $option ) {
			$id = (int) substr( FLXS_Val::str( $option ), strlen( self::AT ) );
			$at = self::position( $id );
			if ( $at && null !== self::batch( $id ) ) {
				$out[ $id ] = max( 0, $at[1] - $at[0] );
			}
		}
		return $out;
	}

	/** Goes on with a batch its browser left (cron). */
	public static function resume( mixed $batch = 0 ): void {
		$id = FLXS_Val::int( $batch );
		$b  = self::batch( $id, true );
		if ( null === $b ) {
			return;
		}
		wp_set_current_user( FLXS_Val::int( $b['row']['created_by'] ) );
		$left = 0;
		$stop = microtime( true ) + 20;
		do {
			$r = self::step( $id );
			if ( is_wp_error( $r ) || $r['busy'] ) {
				return;
			}
			$left = $r['left'];
		} while ( $left > 0 && microtime( true ) < $stop );
		if ( $left > 0 ) {
			flx_background_schedule( self::HOOK, array( $id ), 5 );
		}
	}

	/**
	 * Why a recipient is left out, in words.
	 *
	 * @param array<mixed> $skip Entry.
	 */
	public static function reason( array $skip ): string {
		$why = FLXS_Val::str( $skip['why'] ?? '' );
		return match ( $why ) {
			'revoked'    => __( 'revoked', 'flx-certificates' ),
			'unreadable' => __( 'the address could not be read', 'flx-certificates' ),
			'no_email'   => __( 'no e-mail address', 'flx-certificates' ),
			'no_phone'   => __( 'no phone number', 'flx-certificates' ),
			'duplicate'  => __( 'repeated recipient', 'flx-certificates' ),
			default      => FLXS_Records::message( new WP_Error( 'flxs', $why ) ),
		};
	}

	/**
	 * The classic answer of REST /bulk: everything in one call, texts as the app knows them.
	 *
	 * @param FlxsBulkSpec $spec Send.
	 * @return array<string,mixed>|WP_Error
	 */
	public static function classic( array $spec, bool $dry ): array|WP_Error {
		$texts = static function ( array $list ): array {
			$tr  = array( 'revoked' => 'iptal edilmiş', 'unreadable' => 'adres okunamadı', 'no_email' => 'e-posta yok', 'no_phone' => 'telefon yok', 'duplicate' => 'tekrar eden alıcı' );
			$out = array();
			foreach ( $list as $raw ) {
				$s     = FLXS_Val::arr( $raw );
				$why   = FLXS_Val::str( $s['why'] ?? '' );
				$out[] = FLXS_Val::str( $s['who'] ?? '' ) . ': ' . ( $tr[ $why ] ?? $why );
			}
			return $out;
		};
		if ( $dry ) {
			$preview = self::preview( $spec );
			return is_wp_error( $preview ) ? $preview : array( 'skipped' => $texts( $preview['skipped'] ) ) + $preview;
		}
		$batch = self::create( $spec );
		if ( is_wp_error( $batch ) ) {
			return $batch;
		}
		do {
			$r = self::step( $batch );
			if ( is_wp_error( $r ) ) {
				return $r;
			}
		} while ( $r['left'] > 0 && ! $r['busy'] );
		$done    = self::batch( $batch );
		$skipped = $texts( FLXS_Val::arr( $done['meta']['skipped'] ?? array() ) );
		if ( ! $r['queued'] ) {
			global $wpdb;
			/** @var wpdb $wpdb */
			$wpdb->delete( flxs_table( 'batches' ), array( 'id' => $batch ) );
			return new WP_Error( 'flxs_empty', 'Gönderilecek alıcı yok.' . ( $skipped ? ' Atlanan: ' . count( $skipped ) : '' ) );
		}
		return array(
			'batch_id' => $batch,
			'queued'   => $r['queued'],
			'skipped'  => $skipped,
		);
	}
}
add_action( FLXS_Bulk_Service::HOOK, array( 'FLXS_Bulk_Service', 'resume' ) );
