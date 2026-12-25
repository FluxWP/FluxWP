<?php
/**
 * Certificate records: list, create, update, status, referrer, event, delete, send, files.
 *
 * @package flx-certificates
 */

defined( 'ABSPATH' ) || exit;

require_once dirname( __DIR__ ) . '/certificates.php';
require_once dirname( __DIR__ ) . '/events.php';
require_once dirname( __DIR__ ) . '/people.php';
require_once dirname( __DIR__ ) . '/queue.php';
require_once dirname( __DIR__ ) . '/rest.php';
require_once dirname( __DIR__ ) . '/templates.php';

/**
 * Certificate reads and writes shared by REST, admin-post and GraphQL.
 */
final class FLXS_Certificate_Service {

	/**
	 * REST GET /certificates. The array is the response the app already receives.
	 *
	 * @return array{items:array<int,array<string,mixed>>,total:int,pages:int}
	 */
	public static function list_rest( WP_REST_Request $r ): array {
		$per = min( 100, max( 1, FLXS_Val::abs( $r->get_param( 'per_page' ) ? $r->get_param( 'per_page' ) : 25 ) ) );
		$q   = flxs_query_certificates(
			array(
				'search'   => sanitize_text_field( FLXS_Val::str($r->get_param( 's' )) ),
				'status'   => sanitize_key( FLXS_Val::str($r->get_param( 'status' )) ),
				'page'     => max( 1, FLXS_Val::abs( $r->get_param( 'page' ) ) ),
				'per_page' => $per,
				'scope'    => true,
				'orderby'  => 'created_at',
			)
		);
		$items = array();
		foreach ( $q['items'] as $row ) {
			$js     = flxs_certificate_for_js( $row );
			$person = FLXS_Val::row( $js['person'] ?? array() );
			$js['name']         = FLXS_Val::str( $row['person_name'] ?? ( $person['name'] ?? '' ) );
			$js['email']        = FLXS_Val::str( $row['person_email'] ?? ( $person['email'] ?? '' ) );
			$js['phone']        = FLXS_Val::str( $person['phone_label'] ?? '' );
			$js['template']     = FLXS_Val::str(( $row['template_name'] ?? '' ));
			$js['date_label']   = flxs_date( $row['created_at'] );
			$js['status_label'] = 'revoked' === $row['status'] ? __( 'Cancelled', 'flx-certificates' ) : __( 'Valid', 'flx-certificates' );
			$items[]            = $js;
		}
		return array(
			'items' => $items,
			'total' => FLXS_Val::int($q['total']),
			'pages' => flxs_rest_pages( $q['total'], $per ),
		);
	}

	/**
	 * REST GET /certificates/{id}.
	 *
	 * @return array<string,mixed>|WP_REST_Response
	 */
	public static function get_rest( WP_REST_Request $r ) {
		$cert = flxs_get_certificate( FLXS_Val::int($r['id']) );
		if ( ! flxs_can_see_certificate( $cert ) ) {
			return FLXS_Records::rest_response( 'Sertifika bulunamadı.', 404 );
		}
		return flxs_certificate_for_js( $cert );
	}

	/**
	 * REST POST /certificates and /certificates/{id}.
	 *
	 * @return array<string,mixed>|WP_REST_Response
	 */
	public static function save_rest( WP_REST_Request $r ) {
		$id     = FLXS_Val::int($r['id']);
		$p      = FLXS_Val::row( $r->get_param( 'person' ) );
		$values = FLXS_Val::row( $r->get_param( 'values' ) );
		if ( $id ) {
			$cert = flxs_get_certificate( $id );
			if ( ! $cert || ! flxs_user_can_edit_certificate( $cert ) ) {
				return FLXS_Records::rest_response( 'Bu sertifikayı düzenleme yetkiniz yok.', 403 );
			}
		}
		$name      = FLXS_Val::str( $p['name'] ?? ( $values['ad_soyad'] ?? '' ) );
		$person_id = FLXS_Val::int(( $p['id'] ?? 0 ));
		if ( $person_id && ! flxs_can_see_person( $person_id ) ) {
			return FLXS_Records::rest_response( __( 'Person not found.', 'flx-certificates' ), 404 );
		}
		$up = FLXS_Val::mix( flxs_upsert_person( $name, $p['phone'] ?? '', $p['email'] ?? '', $person_id ) );
		if ( is_wp_error( $up ) || ! is_array( $up ) ) {
			return FLXS_Records::rest_response( is_wp_error( $up ) ? $up : __( 'The person could not be saved.', 'flx-certificates' ) );
		}
		$holder = FLXS_Val::row( $up['person'] ?? null );
		$values['ad_soyad'] = trim( sanitize_text_field( $name ) );
		$ref = $r->has_param( 'ref_user' ) ? FLXS_Val::int($r->get_param( 'ref_user' )) : null;
		$evt = $r->has_param( 'event' ) ? FLXS_Val::int($r->get_param( 'event' )) : null;
		$current = $id ? flxs_get_certificate( $id ) : null;
		if ( $evt && ! flxs_valid_event( $evt ) && ( ! $id || ( is_array( $current ) ? FLXS_Val::int( $current['event_id'] ?? 0 ) : 0 ) !== $evt ) ) {
			return FLXS_Records::rest_response( 'Seçilen etkinlik kapatılmış. Açık bir etkinlik seçin.' );
		}
		if ( $id ) {
			$cert = flxs_update_certificate( $id, FLXS_Val::int( $holder['id'] ), $values, $ref );
		} else {
			$issued = FLXS_Val::str($r->get_param( 'issued' ));
			if ( '' !== $issued ) {
				if ( ! flxs_can_manage() ) {
					return FLXS_Records::rest_response( 'Geçmiş tarihli sertifikayı yalnızca yönetici oluşturabilir.', 403 );
				}
				if ( ! preg_match( '/^\d{4}-\d{2}-\d{2}$/', $issued ) || $issued > wp_date( 'Y-m-d' ) || $issued < '2015-01-01' ) {
					return FLXS_Records::rest_response( 'Geçmiş tarih geçersiz.' );
				}
			}
			$cert = flxs_create_certificate( FLXS_Val::int( $r->get_param( 'template_id' ) ), FLXS_Val::int( $holder['id'] ), $values, FLXS_Val::int( $ref ), $issued );
		}
		if ( is_wp_error( $cert ) || ! is_array( $cert ) ) {
			return FLXS_Records::rest_response( is_wp_error( $cert ) ? $cert : __( 'The certificate could not be saved.', 'flx-certificates' ) );
		}
		$cert = FLXS_Val::row( $cert );
		if ( null !== $evt && FLXS_Val::int( $cert['event_id'] ) !== $evt ) {
			flxs_set_certificate_event( $cert['id'], $evt );
			$fresh = flxs_get_certificate( $cert['id'] );
			if ( is_array( $fresh ) ) {
				$cert = $fresh;
			}
		}
		self::changed( $cert );
		return array(
			'ok'          => true,
			'certificate' => flxs_certificate_for_js( $cert ),
			'person'      => flxs_person_public( $holder ),
			'notes'       => $up['notes'],
		);
	}

	/**
	 * REST POST /certificates/{id}/status.
	 *
	 * @return array{ok:bool,status:string}|WP_REST_Response
	 */
	public static function status_rest( WP_REST_Request $r ) {
		$cert = flxs_get_certificate( FLXS_Val::int($r['id']) );
		if ( ! $cert || ! flxs_user_can_edit_certificate( $cert ) ) {
			return FLXS_Records::rest_response( 'Yetki yok.', 403 );
		}
		$status = 'revoked' === $r->get_param( 'status' ) ? 'revoked' : 'active';
		flxs_set_certificate_status( $cert['id'], $status );
		self::changed( flxs_get_certificate( $cert['id'] ) ?? $cert );
		return array( 'ok' => true, 'status' => $status );
	}

	/**
	 * REST POST /certificates/{id}/ref.
	 *
	 * @return array{ok:bool,ref_user_id:int,ref_user:string}|WP_REST_Response
	 */
	public static function ref_rest( WP_REST_Request $r ) {
		$cert = flxs_get_certificate( FLXS_Val::int($r['id']) );
		if ( ! $cert || ! flxs_user_can_edit_certificate( $cert ) ) {
			return FLXS_Records::rest_response( 'Yetki yok.', 403 );
		}
		$ref = flxs_valid_ref_user( FLXS_Val::int($r->get_param( 'ref_user' )) );
		flxs_set_certificate_ref( $cert['id'], $ref );
		self::changed( $cert );
		return array( 'ok' => true, 'ref_user_id' => $ref, 'ref_user' => flxs_ref_label( $ref ) );
	}

	/**
	 * REST POST /certificates/{id}/send.
	 *
	 * @return array{ok:bool,results:array<string,array<string,mixed>>}|WP_REST_Response
	 */
	public static function send_rest( WP_REST_Request $r ) {
		$cert = flxs_get_certificate( FLXS_Val::int($r['id']) );
		if ( ! flxs_can_see_certificate( $cert ) ) {
			return FLXS_Records::rest_response( 'Sertifika bulunamadı.', 404 );
		}
		$channels  = array_values( array_map( static fn ( $v ): string => sanitize_key( FLXS_Val::str( $v ) ), (array) $r->get_param( 'channels' ) ) );
		$providers = array_map( static fn ( $v ): int => FLXS_Val::int( $v ), (array) $r->get_param( 'providers' ) );
		$res       = flxs_send_certificate( $cert, $channels, $providers, FLXS_Val::str($r->get_param( 'source' )) === 'create' ? 'create' : 'manual' );
		$out       = array();
		foreach ( $res as $ch => $v ) {
			$out[ $ch ] = is_wp_error( $v ) ? array( 'ok' => false, 'message' => $v->get_error_message() ) : array( 'ok' => true, 'message_id' => $v );
		}
		flxs_kick_queue();
		return array( 'ok' => true, 'results' => $out );
	}

	/**
	 * A certificate the current user may see, or an error.
	 *
	 * @return array<string,mixed>|WP_Error
	 */
	public static function visible( int $id ) {
		$cert = flxs_get_certificate( $id );
		if ( ! $cert || ! flxs_can_see_certificate( $cert ) ) {
			return FLXS_Records::error( 'flxs_404', __( 'Certificate not found.', 'flx-certificates' ), 'NOT_FOUND', '', 404 );
		}
		return $cert;
	}

	/**
	 * @return array<string,mixed>|WP_Error
	 */
	public static function editable( int $id ) {
		$cert = self::visible( $id );
		if ( is_wp_error( $cert ) ) {
			return $cert;
		}
		if ( ! flxs_user_can_edit_certificate( $cert ) ) {
			return FLXS_Records::error( 'flxs_forbidden', __( 'You cannot edit this certificate.', 'flx-certificates' ), 'FORBIDDEN', '', 403 );
		}
		return $cert;
	}

	/**
	 * GraphQL list. Offset is the cursor offset; per_page is the page size (the caller asks for one extra).
	 *
	 * @param array<string,mixed> $filter Filter.
	 * @return array{items:array<int,array<string,mixed>>,total:int}
	 */
	public static function query( array $filter, int $offset, int $limit ): array {
		$args = array(
			'search'      => sanitize_text_field( FLXS_Val::str(( $filter['search'] ?? '' )) ),
			'status'      => sanitize_key( FLXS_Val::str(( $filter['status'] ?? '' )) ),
			'template_id' => FLXS_Val::int(( $filter['template_id'] ?? 0 )),
			'created_by'  => flxs_scoped() ? 0 : FLXS_Val::int(( $filter['created_by'] ?? 0 )),
			'person_id'   => FLXS_Val::int(( $filter['person_id'] ?? 0 )),
			'ref_user_id' => array_key_exists( 'ref_user_id', $filter ) && null !== $filter['ref_user_id'] ? (string) FLXS_Val::int( $filter['ref_user_id'] ) : '',
			'event_id'    => array_key_exists( 'event_id', $filter ) && null !== $filter['event_id'] ? (string) FLXS_Val::int( $filter['event_id'] ) : '',
			'per_page'    => $limit,
			'offset'      => $offset,
			'scope'       => true,
			'orderby'     => 'id',
			'order'       => 'DESC',
		);
		return flxs_query_certificates( $args );
	}

	/**
	 * @param array<int,int> $ids Ids.
	 * @return array<int,array<string,array<string,int>>>
	 */
	public static function deliveries( array $ids ): array {
		global $wpdb;
		/** @var wpdb $wpdb */
		$ids = array_values( array_filter( array_map( static fn ( $v ): int => FLXS_Val::int( $v ), $ids ) ) );
		if ( ! $ids ) {
			return array();
		}
		$rows = $wpdb->get_results( 'SELECT certificate_id, channel, status, COUNT(*) n FROM ' . flxs_table( 'messages' ) . ' WHERE certificate_id IN (' . implode( ',', $ids ) . ') GROUP BY certificate_id, channel, status', ARRAY_A ); // phpcs:ignore WordPress.DB.PreparedSQL
		$out  = array();
		foreach ( (array) $rows as $r ) {
			$out[ FLXS_Val::int($r['certificate_id']) ][ FLXS_Val::str($r['channel']) ][ FLXS_Val::str($r['status']) ] = FLXS_Val::int($r['n']);
		}
		return $out;
	}

	/**
	 * Creates or updates a certificate from GraphQL input.
	 *
	 * @param array<string,mixed> $in Input.
	 * @return array{certificate:array<string,mixed>,person:array<string,mixed>,notes:string[]}|WP_Error
	 */
	public static function save( array $in ) {
		$id     = FLXS_Val::int(( $in['id'] ?? 0 ));
		$person = is_array( $in['person'] ?? null ) ? $in['person'] : array();
		$values = FLXS_Val::row( is_array( $in['values'] ?? null ) ? $in['values'] : array() );
		if ( $id ) {
			$existing = self::editable( $id );
			if ( is_wp_error( $existing ) ) {
				return $existing;
			}
		}
		$name      = FLXS_Val::str(( $person['name'] ?? ( $values['ad_soyad'] ?? '' ) ));
		$person_id = FLXS_Val::int(( $person['id'] ?? 0 ));
		if ( $person_id && ! FLXS_Person_Service::can_see( $person_id ) ) {
			return FLXS_Records::error( 'flxs_404', __( 'Person not found.', 'flx-certificates' ), 'NOT_FOUND', 'personId', 404 );
		}
		$phone = FLXS_Val::str(( $person['phone'] ?? '' ));
		$email = FLXS_Val::str(( $person['email'] ?? '' ));
		if ( ! $person_id ) {
			// A phone or e-mail that already belongs to someone outside the viewer's scope is not linked or written to.
			$clash = FLXS_Person_Service::outside_match( $phone, $email );
			if ( $clash instanceof WP_Error ) {
				return $clash;
			}
		}
		$up = FLXS_Val::mix( flxs_upsert_person( $name, $phone, $email, $person_id ) );
		if ( is_wp_error( $up ) || ! is_array( $up ) ) {
			return is_wp_error( $up ) ? FLXS_Records::classify( $up ) : FLXS_Records::error( 'flxs_person_db', __( 'The person could not be saved.', 'flx-certificates' ), 'INTERNAL' );
		}
		$holder = FLXS_Val::row( $up['person'] ?? null );
		$values['ad_soyad'] = trim( sanitize_text_field( $name ) );
		$ref = array_key_exists( 'ref_user', $in ) ? FLXS_Val::int($in['ref_user']) : null;
		$evt = array_key_exists( 'event', $in ) ? FLXS_Val::int($in['event']) : null;
		$current = $id ? flxs_get_certificate( $id ) : null;
		if ( $evt && ! flxs_valid_event( $evt ) && ( ! $id || ( is_array( $current ) ? FLXS_Val::int( $current['event_id'] ?? 0 ) : 0 ) !== $evt ) ) {
			return FLXS_Records::error( 'flxs_event', __( 'That event is closed. Choose an open event.', 'flx-certificates' ), 'INVALID_INPUT', 'eventId' );
		}
		if ( $id ) {
			$cert = flxs_update_certificate( $id, FLXS_Val::int( $holder['id'] ), $values, $ref );
		} else {
			$issued = trim( FLXS_Val::str(( $in['issued'] ?? '' )) );
			if ( '' !== $issued ) {
				if ( ! flxs_can_manage() ) {
					return FLXS_Records::error( 'flxs_forbidden', __( 'Only a manager can backdate a certificate.', 'flx-certificates' ), 'FORBIDDEN', 'issued', 403 );
				}
				if ( ! preg_match( '/^\d{4}-\d{2}-\d{2}$/', $issued ) || $issued > wp_date( 'Y-m-d' ) || $issued < '2015-01-01' ) {
					return FLXS_Records::error( 'flxs_date', __( 'That issue date is not valid.', 'flx-certificates' ), 'INVALID_INPUT', 'issued' );
				}
			}
			$cert = flxs_create_certificate( FLXS_Val::int( $in['template_id'] ?? 0 ), FLXS_Val::int( $holder['id'] ), $values, FLXS_Val::int( $ref ), $issued );
		}
		if ( is_wp_error( $cert ) ) {
			return FLXS_Records::classify( $cert );
		}
		if ( ! is_array( $cert ) ) {
			return FLXS_Records::error( 'flxs_db', __( 'The certificate could not be saved.', 'flx-certificates' ), 'INTERNAL' );
		}
		$cert = FLXS_Val::row( $cert );
		if ( null !== $evt && FLXS_Val::int( $cert['event_id'] ) !== $evt ) {
			flxs_set_certificate_event( $cert['id'], $evt );
			$fresh = flxs_get_certificate( $cert['id'] );
			if ( is_array( $fresh ) ) {
				$cert = $fresh;
			}
		}
		if ( ! empty( $in['template_id'] ) ) {
			update_user_meta( get_current_user_id(), 'flxs_last_template', FLXS_Val::int($in['template_id']) );
		}
		self::changed( $cert );
		FLXS_Records::purge( array( FLXS_Records::TAG_PEOPLE, 'flx-certificates:person:' . FLXS_Val::int( $holder['id'] ) ) );
		$notes = array();
		foreach ( FLXS_Val::arr( $up['notes'] ?? array() ) as $note ) {
			$notes[] = FLXS_Records::note( FLXS_Val::str( $note ) );
		}
		return array(
			'certificate' => $cert,
			'person'      => $holder,
			'notes'       => $notes,
		);
	}

	/**
	 * @return array<string,mixed>|WP_Error
	 */
	public static function set_status( int $id, string $status ) {
		$cert = self::editable( $id );
		if ( is_wp_error( $cert ) ) {
			return $cert;
		}
		$status = 'revoked' === $status ? 'revoked' : 'active';
		flxs_set_certificate_status( $id, $status );
		$fresh = flxs_get_certificate( $id );
		self::changed( $fresh ? $fresh : $cert );
		return $fresh ? $fresh : $cert;
	}

	/**
	 * @return array<string,mixed>|WP_Error
	 */
	public static function set_referrer( int $id, int $user ) {
		$cert = self::editable( $id );
		if ( is_wp_error( $cert ) ) {
			return $cert;
		}
		flxs_set_certificate_ref( $id, flxs_valid_ref_user( $user ) );
		$fresh = flxs_get_certificate( $id );
		self::changed( $fresh ? $fresh : $cert );
		return $fresh ? $fresh : $cert;
	}

	/**
	 * @return array<string,mixed>|WP_Error
	 */
	public static function set_event( int $id, int $event ) {
		$cert = self::editable( $id );
		if ( is_wp_error( $cert ) ) {
			return $cert;
		}
		if ( $event && ! flxs_valid_event( $event ) && FLXS_Val::int(( $cert['event_id'] ?? 0 )) !== $event ) {
			return FLXS_Records::error( 'flxs_event', __( 'That event is closed. Choose an open event.', 'flx-certificates' ), 'INVALID_INPUT', 'eventId' );
		}
		flxs_set_certificate_event( $id, $event );
		$fresh = flxs_get_certificate( $id );
		self::changed( $fresh ? $fresh : $cert );
		return $fresh ? $fresh : $cert;
	}

	/**
	 * @return true|WP_Error
	 */
	public static function delete( int $id ) {
		if ( ! flxs_can_manage() ) {
			return FLXS_Records::error( 'flxs_forbidden', __( 'Only a manager can delete a certificate.', 'flx-certificates' ), 'FORBIDDEN', '', 403 );
		}
		$cert = self::editable( $id );
		if ( is_wp_error( $cert ) ) {
			return $cert;
		}
		flxs_delete_certificate( $id );
		self::changed( $cert );
		return true;
	}

	/**
	 * Removes a certificate and every trace of its holder: files, messages, log entries, and the person when nothing
	 * else uses them. For packages that erase their member's data; the caller checks the right to do so.
	 * delete() keeps a log entry instead, so that staff see what was removed; erase() also clears one that was deleted before.
	 */
	public static function erase( int $id ): bool {
		global $wpdb;
		/** @var wpdb $wpdb */
		$cert = flxs_get_certificate( $id );
		if ( $cert ) {
			$person = FLXS_Val::int( $cert['person_id'] );
		} else {
			$entry = $wpdb->get_var( $wpdb->prepare( 'SELECT context FROM ' . flxs_table( 'logs' ) . " WHERE action = 'certificate_created' AND object_type = 'certificate' AND object_id = %d", $id ) ); // phpcs:ignore WordPress.DB.PreparedSQL
			if ( null === $entry ) {
				return false;
			}
			$person = FLXS_Val::int( flxs_decode( $entry )['person_id'] ?? 0 );
		}
		$messages = array_map( static fn ( $v ): int => FLXS_Val::int( $v ), $wpdb->get_col( $wpdb->prepare( 'SELECT id FROM ' . flxs_table( 'messages' ) . ' WHERE certificate_id = %d', $id ) ) ); // phpcs:ignore WordPress.DB.PreparedSQL
		if ( $cert ) {
			flxs_delete_certificate( $id );
		}
		wp_clear_scheduled_hook( 'flxs_render_files', array( $id ) );
		$wpdb->delete( flxs_table( 'messages' ), array( 'certificate_id' => $id ) );
		$traces = array( 'certificate' => array( $id ), 'message' => $messages );
		if ( $person && ! $wpdb->get_var( $wpdb->prepare( 'SELECT id FROM ' . flxs_table( 'certificates' ) . ' WHERE person_id = %d LIMIT 1', $person ) ) ) { // phpcs:ignore WordPress.DB.PreparedSQL
			flxs_delete_person( $person );
			$traces['person'] = array( $person );
			FLXS_Records::purge( array( FLXS_Records::TAG_PEOPLE, 'flx-certificates:person:' . $person ) );
		}
		foreach ( array_filter( $traces ) as $type => $ids ) {
			$wpdb->query( $wpdb->prepare( 'DELETE FROM ' . flxs_table( 'logs' ) . ' WHERE object_type = %s AND object_id IN (' . implode( ',', $ids ) . ')', $type ) ); // phpcs:ignore WordPress.DB.PreparedSQL
		}
		return true;
	}

	/**
	 * GraphQL bulk. Send-to-queue for staff without flxs_bulk; managers get the classic bulk address.
	 *
	 * @param int[] $ids Ids.
	 * @return array{updated:int,queued:int,redirect:string}|WP_Error
	 */
	public static function bulk( array $ids, string $action, int $event, int $ref ): array|WP_Error {
		$ids = array_values( array_filter( array_map( static fn ( $v ): int => FLXS_Val::int( $v ), $ids ) ) );
		if ( ! $ids ) {
			return FLXS_Records::error( 'flxs_none', __( 'No certificates selected.', 'flx-certificates' ), 'INVALID_INPUT', 'ids' );
		}
		if ( 0 === strpos( $action, 'send_' ) ) {
			$ch = sanitize_key( substr( $action, 5 ) );
			if ( ! isset( flxs_channels()[ $ch ] ) ) {
				return FLXS_Records::error( 'flxs_channel', __( 'That channel is not valid.', 'flx-certificates' ), 'INVALID_INPUT', 'action' );
			}
			if ( flxs_can_bulk() ) {
				return array(
					'updated'  => 0,
					'queued'   => 0,
					'redirect' => admin_url( 'admin.php?page=flxs-toplu&ids=' . rawurlencode( implode( ',', $ids ) ) . '&channel=' . rawurlencode( $ch ) ),
				);
			}
			$n = 0;
			foreach ( array_slice( $ids, 0, 20 ) as $id ) {
				$c = flxs_get_certificate( $id );
				if ( $c && flxs_user_can_edit_certificate( $c ) && flxs_can_see_certificate( $c ) ) {
					$r = flxs_send_certificate( $c, array( $ch ) );
					$n += is_wp_error( $r[ $ch ] ?? null ) ? 0 : 1;
				}
			}
			flxs_kick_queue();
			return array( 'updated' => 0, 'queued' => $n, 'redirect' => admin_url( 'admin.php?page=flxs-kuyruk' ) );
		}
		$n = 0;
		foreach ( $ids as $id ) {
			if ( 'delete' === $action ) {
				$r = self::delete( $id );
			} elseif ( 'revoke' === $action ) {
				$r = self::set_status( $id, 'revoked' );
			} elseif ( 'restore' === $action ) {
				$r = self::set_status( $id, 'active' );
			} elseif ( 'event' === $action ) {
				$r = self::set_event( $id, $event );
			} elseif ( 'ref' === $action ) {
				$r = self::set_referrer( $id, $ref );
			} else {
				return FLXS_Records::error( 'flxs_action', __( 'That action is not valid.', 'flx-certificates' ), 'INVALID_INPUT', 'action' );
			}
			if ( ! is_wp_error( $r ) ) {
				++$n;
			}
		}
		return array( 'updated' => $n, 'queued' => 0, 'redirect' => '' );
	}

	/**
	 * Queues the certificate to its holder. The certificate must be visible.
	 *
	 * @param string[]           $channels  Channels.
	 * @param array<string,int>  $providers Connection per channel; a missing channel uses its default.
	 * @return array{results:list<array{channel:string,ok:bool,message:string}>}|WP_Error
	 */
	public static function send( int $id, array $channels, array $providers = array(), string $source = 'manual' ) {
		$cert = self::visible( $id );
		if ( is_wp_error( $cert ) ) {
			return $cert;
		}
		if ( 'active' !== ( $cert['status'] ?? '' ) ) {
			return FLXS_Records::error( 'flxs_revoked', __( 'A revoked certificate cannot be sent.', 'flx-certificates' ), 'CONFLICT', 'id' );
		}
		$channels = array_values( array_filter( array_map( static fn ( $v ): string => sanitize_key( FLXS_Val::str( $v ) ), $channels ) ) );
		foreach ( $channels as $ch ) {
			if ( ! isset( flxs_channels()[ $ch ] ) ) {
				return FLXS_Records::error( 'flxs_channel', __( 'That channel is not valid.', 'flx-certificates' ), 'INVALID_INPUT', 'channels' );
			}
		}
		if ( ! $channels ) {
			return FLXS_Records::error( 'flxs_channel', __( 'Choose a channel.', 'flx-certificates' ), 'INVALID_INPUT', 'channels' );
		}
		$res = flxs_send_certificate( $cert, $channels, array_intersect_key( $providers, array_flip( $channels ) ), 'create' === $source ? 'create' : 'manual' );
		flxs_kick_queue();
		$out = array();
		foreach ( $res as $ch => $v ) {
			$out[] = array(
				'channel' => FLXS_Val::str($ch),
				'ok'      => ! is_wp_error( $v ),
				'message' => is_wp_error( $v ) ? FLXS_Records::message( $v ) : '',
			);
		}
		return array( 'results' => $out );
	}

	/**
	 * Queues the certificate to someone other than the holder: the body of POST /certificates/{id}/message.
	 * REST and GraphQL both come here, so the checks, the sanitising and the side effects are one.
	 * Errors keep the classic code and sentence (Turkish); `status` is the HTTP code REST answers with.
	 * Nothing is remembered in the directory and nothing is kicked unless the message was queued.
	 *
	 * @return array{message_id:int}|WP_Error
	 */
	public static function forward( int $id, string $channel, string $to, string $name, string $body, string $subject, int $provider, bool $remember ) {
		$cert = flxs_get_certificate( $id );
		if ( ! flxs_can_see_certificate( $cert ) || ! is_array( $cert ) ) {
			return new WP_Error( 'flxs_404', 'Sertifika bulunamadı.', array( 'status' => 404 ) );
		}
		$ch = sanitize_key( $channel );
		if ( ! isset( flxs_channels()[ $ch ] ) ) {
			return new WP_Error( 'flxs_channel', 'Kanal geçersiz.', array( 'status' => 400 ) );
		}
		$to   = trim( $to );
		$name = sanitize_text_field( $name );
		if ( '' === $to ) {
			return new WP_Error( 'flxs_to', 'email' === $ch ? 'E-posta adresi girin.' : 'Telefon numarası girin.', array( 'status' => 400 ) );
		}
		$ov  = array(
			'to'      => $to,
			'to_name' => $name,
			'body'    => sanitize_textarea_field( $body ),
			'subject' => sanitize_text_field( $subject ),
		);
		$res = flxs_send_certificate( $cert, array( $ch ), array( $ch => $provider ), 'forward', 0, array( $ch => $ov ) );
		$v   = $res[ $ch ] ?? new WP_Error( 'flxs', 'Gönderilemedi.' );
		if ( is_wp_error( $v ) ) {
			return $v;
		}
		if ( $remember ) {
			flxs_save_recipient( $name, 'email' === $ch ? '' : $to, 'email' === $ch ? $to : '' );
		}
		flxs_kick_queue();
		return array( 'message_id' => FLXS_Val::int( $v ) );
	}

	/**
	 * REST POST /certificates/{id}/message.
	 *
	 * @return array{ok:bool,message_id:int}|WP_REST_Response
	 */
	public static function send_to_rest( WP_REST_Request $r ) {
		$res = self::forward(
			FLXS_Val::abs( $r['id'] ),
			FLXS_Val::str( $r->get_param( 'channel' ) ),
			FLXS_Val::str( $r->get_param( 'to' ) ),
			FLXS_Val::str( $r->get_param( 'name' ) ),
			FLXS_Val::str( $r->get_param( 'body' ) ),
			FLXS_Val::str( $r->get_param( 'subject' ) ),
			FLXS_Val::int( $r->get_param( 'provider' ) ),
			(bool) $r->get_param( 'save' )
		);
		if ( is_wp_error( $res ) ) {
			$data   = $res->get_error_data();
			$status = is_array( $data ) ? FLXS_Val::int(( $data['status'] ?? 400 )) : 400;
			return FLXS_Records::rest_response( $res, $status > 0 ? $status : 400 );
		}
		return array( 'ok' => true, 'message_id' => $res['message_id'] );
	}

	/**
	 * Stores PDF / JPEG uploaded through the kit.
	 *
	 * @param array<string,string> $uploads Type => upload id.
	 * @return array<string,mixed>|WP_Error
	 */
	public static function attach( int $id, array $uploads, int $w, int $h ) {
		$cert = self::editable( $id );
		if ( is_wp_error( $cert ) ) {
			return $cert;
		}
		if ( ! function_exists( 'flx_gql_upload_take' ) ) {
			return FLXS_Records::error( 'flxs_upload', __( 'File upload is not available.', 'flx-certificates' ), 'INTERNAL' );
		}
		$saved = array();
		foreach ( array( 'pdf', 'image', 'og' ) as $type ) {
			$uid = trim( FLXS_Val::str(( $uploads[ $type ] ?? '' )) );
			if ( '' === $uid ) {
				continue;
			}
			$file = flx_gql_upload_take( $uid, 'flx-certificates/file' );
			if ( is_wp_error( $file ) ) {
				return FLXS_Records::classify( $file );
			}
			$res = flxs_store_certificate_file( $cert, $type, FLXS_Val::str(( $file['path'] ?? '' )), $w, $h );
			if ( is_wp_error( $res ) ) {
				return FLXS_Records::classify( $res );
			}
			$saved[] = $type;
			$fresh   = flxs_get_certificate( $id );
			if ( is_array( $fresh ) ) {
				$cert = $fresh;
			}
		}
		if ( ! $saved ) {
			return FLXS_Records::error( 'flxs_file', __( 'No file was uploaded.', 'flx-certificates' ), 'INVALID_INPUT', 'uploadId' );
		}
		self::changed( $cert );
		return $cert;
	}

	/**
	 * @param array<string,mixed>|null $cert Certificate row.
	 */
	public static function changed( $cert ): void {
		if ( ! is_array( $cert ) ) {
			FLXS_Records::purge( array( FLXS_Records::TAG_LIST ) );
			return;
		}
		FLXS_Records::purge( FLXS_Records::certificate_tags( FLXS_Val::int($cert['id']), FLXS_Val::str(( $cert['code'] ?? '' )) ) );
	}

	/**
	 * Filter choices for the records screen. Counts follow the viewer's scope.
	 *
	 * @return array<string,mixed>
	 */
	public static function meta(): array {
		$tpls = array();
		foreach ( flxs_list_templates() as $t ) {
			$tpls[] = array(
				'id'     => FLXS_Val::int($t['id']),
				'name'   => FLXS_Val::str($t['name']),
				'active' => 'active' === ( $t['status'] ?? '' ),
			);
		}
		$evn    = self::event_counts();
		$refn   = self::ref_counts();
		$events = array();
		foreach ( flxs_get_events() as $e ) {
			$events[] = array(
				'id'     => FLXS_Val::int($e['id']),
				'name'   => FLXS_Val::str($e['name']),
				'status' => 'closed' === ( $e['status'] ?? '' ) ? 'CLOSED' : 'OPEN',
				'count'  => FLXS_Val::int( $evn[ FLXS_Val::int( $e['id'] ) ] ?? 0 ),
			);
		}
		$users = array();
		foreach ( flxs_users_with_cap() as $u ) {
			if ( ! is_object( $u ) || ! isset( $u->ID ) ) {
				continue; // get_users() with 'fields' gives plain objects.
			}
			$users[] = array(
				'id'    => FLXS_Val::int( $u->ID ),
				'name'  => FLXS_Val::str( $u->display_name ?? '' ),
				'count' => FLXS_Val::int( $refn[ FLXS_Val::int( $u->ID ) ] ?? 0 ),
			);
		}
		return array(
			'templates'      => $tpls,
			'events'         => $events,
			'referrers'      => $users,
			'noEventCount'   => FLXS_Val::int(( $evn[0] ?? 0 )),
			'noReferrerCount' => FLXS_Val::int(( $refn[0] ?? 0 )),
			'canManage'      => flxs_can_manage(),
			'canBulk'        => flxs_can_bulk(),
			'scoped'         => flxs_scoped(),
			'me'             => get_current_user_id(),
		);
	}

	/**
	 * @return array<int,int>
	 */
	private static function event_counts(): array {
		global $wpdb;
		/** @var wpdb $wpdb */
		$out   = array();
		$where = flxs_scoped() ? ' WHERE ' . flxs_scope_sql( '' ) : '';
		foreach ( (array) $wpdb->get_results( 'SELECT event_id, COUNT(*) n FROM ' . flxs_table( 'certificates' ) . $where . ' GROUP BY event_id', ARRAY_A ) as $r ) { // phpcs:ignore WordPress.DB.PreparedSQL
			$out[ FLXS_Val::int($r['event_id']) ] = FLXS_Val::int($r['n']);
		}
		return $out;
	}

	/**
	 * @return array<int,int>
	 */
	private static function ref_counts(): array {
		global $wpdb;
		/** @var wpdb $wpdb */
		$out   = array();
		$where = flxs_scoped() ? ' WHERE ' . flxs_scope_sql( '' ) : '';
		foreach ( (array) $wpdb->get_results( 'SELECT ref_user_id, COUNT(*) n FROM ' . flxs_table( 'certificates' ) . $where . ' GROUP BY ref_user_id', ARRAY_A ) as $r ) { // phpcs:ignore WordPress.DB.PreparedSQL
			$out[ FLXS_Val::int($r['ref_user_id']) ] = FLXS_Val::int($r['n']);
		}
		return $out;
	}
}
