<?php
/**
 * WhatsApp clean-up: removes what the old WhatsApp sync left in CRM. Contacts whose only trace is a WhatsApp chat
 * (no donation, certificate, order, form, site account, tag, note or consent) and the copied chat messages on the
 * timeline. Chat messages stay in Flux Chat; nothing is deleted there. A preview comes first; the caller confirms.
 *
 * @package FLX_CRM
 */

defined( 'ABSPATH' ) || exit;

final class FLXCRM_Cleanup_Service {

	/** Contacts one run deletes (the screen repeats until none are left). */
	public const RUN_MAX = 200;

	/** Message rows one DELETE removes. */
	private const EVENT_CHUNK = 2000;

	/** Event types that belong to a WhatsApp-only contact. */
	private const CHAT_EVENT_TYPES = array( 'created', 'chat_started', 'message_in', 'message_out' );

	/**
	 * Ids of contacts that exist only because of a WhatsApp chat.
	 *
	 * @param int $limit Most ids to return (0 = all).
	 * @return list<int>
	 */
	public static function candidate_ids( int $limit = 0 ): array {
		global $wpdb;
		/** @var wpdb $wpdb */
		$c    = FLXCRM_Val::str( flxcrm_table( 'contacts' ) );
		$l    = FLXCRM_Val::str( flxcrm_table( 'links' ) );
		$e    = FLXCRM_Val::str( flxcrm_table( 'events' ) );
		$ct   = FLXCRM_Val::str( flxcrm_table( 'contact_tags' ) );
		$role = sanitize_key( FLXCRM_Val::str( flxcrm_setting( 'role_chat' ) ) );
		$roles = array( '' );
		if ( '' !== $role ) {
			$roles[] = flxcrm_pack_roles( array( $role ) );
		}
		$types = self::CHAT_EVENT_TYPES;
		$sql   = "SELECT c.id FROM $c c WHERE c.source = 'chat' AND c.user_id = 0 AND c.email = '' AND ( c.note IS NULL OR c.note = '' )"
			. ' AND c.consent_email = 0 AND c.consent_sms = 0 AND c.consent_whatsapp = 0 AND c.consent_ads = 0'
			. ' AND c.roles IN (' . implode( ',', array_fill( 0, count( $roles ), '%s' ) ) . ')'
			. " AND NOT EXISTS ( SELECT 1 FROM $l l WHERE l.contact_id = c.id AND l.source <> 'chat' )"
			. " AND NOT EXISTS ( SELECT 1 FROM $ct t WHERE t.contact_id = c.id )"
			. " AND NOT EXISTS ( SELECT 1 FROM $e v WHERE v.contact_id = c.id AND ( v.source <> 'chat' OR v.type NOT IN (" . implode( ',', array_fill( 0, count( $types ), '%s' ) ) . ') ) )'
			. ' ORDER BY c.id';
		$args = array_merge( $roles, $types );
		if ( $limit > 0 ) {
			$sql   .= ' LIMIT %d';
			$args[] = $limit;
		}
		$ids = array();
		foreach ( (array) $wpdb->get_col( $wpdb->prepare( $sql, $args ) ) as $id ) { // phpcs:ignore WordPress.DB
			$id = FLXCRM_Val::int( $id );
			// Another package may still hold records of the person (certificates, donations…).
			if ( $id > 0 && ( ! function_exists( 'flx_person_in_use' ) || ! flx_person_in_use( $id ) ) ) {
				$ids[] = $id;
			}
		}
		return $ids;
	}

	/** Copied chat messages on the timeline. */
	public static function message_event_count(): int {
		global $wpdb;
		/** @var wpdb $wpdb */
		return FLXCRM_Val::int( $wpdb->get_var( 'SELECT COUNT(*) FROM ' . FLXCRM_Val::str( flxcrm_table( 'events' ) ) . " WHERE source = 'chat' AND type IN ('message_in','message_out')" ) ); // phpcs:ignore WordPress.DB
	}

	/**
	 * What a clean-up would remove.
	 *
	 * @return array{contacts: int, messageEvents: int, names: list<string>}
	 */
	public static function preview(): array {
		$ids   = self::candidate_ids();
		$names = array();
		foreach ( array_slice( $ids, 0, 8 ) as $id ) {
			$row = FLXCRM_Contacts::get( $id );
			if ( $row ) {
				$name    = trim( FLXCRM_Val::str( $row['name'] ) );
				$phone   = FLXCRM_Val::str( $row['phone'] );
				$names[] = '' !== $name ? $name . ( '' !== $phone ? ' · +' . $phone : '' ) : ( '' !== $phone ? '+' . $phone : '#' . $id );
			}
		}
		return array(
			'contacts'      => count( $ids ),
			'messageEvents' => self::message_event_count(),
			'names'         => $names,
		);
	}

	/**
	 * Deletes one batch. The screen calls again while `left` is above zero.
	 *
	 * @param bool $contacts      Delete the WhatsApp-only contacts.
	 * @param bool $message_events Delete the copied chat messages from the timeline.
	 * @return array{contactsDeleted: int, eventsDeleted: int, left: int}
	 */
	public static function run( bool $contacts, bool $message_events ): array {
		global $wpdb;
		/** @var wpdb $wpdb */
		$deleted = 0;
		$events  = 0;
		if ( $contacts ) {
			foreach ( self::candidate_ids( self::RUN_MAX ) as $id ) {
				if ( true === FLXCRM_Contact_Service::delete( $id ) ) {
					++$deleted;
				}
			}
		}
		if ( $message_events ) {
			$t = FLXCRM_Val::str( flxcrm_table( 'events' ) );
			$n = $wpdb->query( $wpdb->prepare( "DELETE FROM $t WHERE source = 'chat' AND type IN ('message_in','message_out') LIMIT %d", self::EVENT_CHUNK ) ); // phpcs:ignore WordPress.DB
			$events = is_int( $n ) ? $n : 0;
		}
		if ( $deleted || $events ) {
			FLXCRM_Contact_Service::changed();
			do_action( 'flxcrm_chat_cleanup', $deleted, $events );
		}
		return array(
			'contactsDeleted' => $deleted,
			'eventsDeleted'   => $events,
			'left'            => ( $contacts ? count( self::candidate_ids( 1 ) ) : 0 ) + ( $message_events ? min( 1, self::message_event_count() ) : 0 ),
		);
	}
}
