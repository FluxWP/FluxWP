<?php
/**
 * Blocklist: two kinds of entries in one list.
 *  - block: the Flux Chat blocklist, nothing is sent on any channel.
 *  - optout: the person replied STOP, only promotional messages stop on that channel. Information messages
 *    and chats they start go on.
 * The Blocklist screen, GraphQL and other callers use this one class.
 *
 * @package flx-mail
 */

defined( 'ABSPATH' ) || exit;

require_once dirname( __DIR__ ) . '/optout.php';
require_once dirname( __DIR__ ) . '/templates.php';

/**
 * Flux Mail blocklist.
 *
 * @phpstan-type FlxiBlockEntry array{type: string, id: int, phone: string, email: string, channel: string, time: int, how: string, keyword: string, reason: string, said: string, log_id: int, chat_id: int, user_id: int}
 * @phpstan-type FlxiBlockSent array{logId: int, text: string, at: int|null, campaignId: int, campaign: string|null, source: string}
 * @phpstan-type FlxiBlockNode array{id: string, databaseId: int, kind: string, channel: string|null, channelLabel: string, recipient: string, address: string, email: string|null, name: string, personUrl: string|null, chatUrl: string|null, chatId: int|null, at: int, how: string, reason: string, said: string|null, lastSent: FlxiBlockSent|null, person: object|null}
 */
class FLXI_Blocklist_Service {

	/** Rows read from each table at most. */
	private const LIMIT = 2000;

	/** Can the Flux Chat blocklist be read and written (Flux Chat 1.7.0+)? */
	public static function chat_ready(): bool {
		/** @var wpdb $wpdb */
		global $wpdb;
		static $ok = null;
		if ( null === $ok ) {
			$ok = function_exists( 'flxc_table' ) && function_exists( 'flxc_block_remove' )
				&& flxi_str( flxc_table( 'blocklist' ) ) === $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', flxi_str( flxc_table( 'blocklist' ) ) ) );
		}
		return (bool) $ok;
	}

	/**
	 * Every matching entry, newest first.
	 *
	 * @param string $type    block, optout or '' for both.
	 * @param string $channel email, whatsapp, sms or ''.
	 * @param string $search  Phone, email, reason or what the person wrote.
	 * @return list<FlxiBlockEntry>
	 */
	public static function entries( string $type = '', string $channel = '', string $search = '' ): array {
		/** @var wpdb $wpdb */
		global $wpdb;
		$search = trim( $search );
		$like   = '';
		if ( '' !== $search ) {
			$digits = preg_match( '/^[\d\s+()-]+$/', $search ) ? (string) preg_replace( '/\D+/', '', $search ) : $search;
			$like   = '%' . $wpdb->esc_like( $digits ) . '%';
		}
		$out = array();
		if ( 'block' !== $type ) {
			$sql = 'SELECT * FROM ' . flxi_table( 'optouts' ) . ' WHERE 1=1';
			$prm = array();
			if ( '' !== $channel ) {
				$sql  .= ' AND channel = %s';
				$prm[] = $channel;
			}
			if ( '' !== $like ) {
				$sql .= ' AND (recipient LIKE %s OR message LIKE %s OR note LIKE %s)';
				array_push( $prm, $like, $like, $like );
			}
			foreach ( self::read( $sql, $prm ) as $r ) {
				$ch     = flxi_str( $r['channel'] ?? '' );
				$to     = flxi_str( $r['recipient'] ?? '' );
				$source = flxi_str( $r['source'] ?? '' );
				$out[]  = array(
					'type'    => 'optout',
					'id'      => flxi_int( $r['id'] ?? 0 ),
					'phone'   => 'email' === $ch ? '' : $to,
					'email'   => 'email' === $ch ? $to : '',
					'channel' => $ch,
					'time'    => (int) strtotime( flxi_str( $r['created_at'] ?? '' ) . ' UTC' ),
					'how'     => 'inbound' === $source ? 'reply' : ( 'admin' === $source ? 'staff' : $source ),
					'keyword' => flxi_str( $r['keyword'] ?? '' ),
					'reason'  => flxi_str( $r['note'] ?? '' ),
					'said'    => flxi_str( $r['message'] ?? '' ),
					'log_id'  => flxi_int( $r['log_id'] ?? 0 ),
					'chat_id' => flxi_int( $r['chat_id'] ?? 0 ),
					'user_id' => flxi_int( $r['user_id'] ?? 0 ),
				);
			}
		}
		if ( 'optout' !== $type && self::chat_ready() ) {
			$sql = 'SELECT * FROM ' . flxi_str( flxc_table( 'blocklist' ) ) . ' WHERE 1=1';
			$prm = array();
			if ( '' !== $like ) {
				$sql .= ' AND (phone LIKE %s OR email LIKE %s OR reason LIKE %s)';
				array_push( $prm, $like, $like, $like );
			}
			foreach ( self::read( $sql, $prm ) as $r ) {
				$out[] = array(
					'type'    => 'block',
					'id'      => flxi_int( $r['id'] ?? 0 ),
					'phone'   => flxi_str( $r['phone'] ?? '' ),
					'email'   => flxi_str( $r['email'] ?? '' ),
					'channel' => '',
					'time'    => flxi_int( $r['created_at'] ?? 0 ),
					'how'     => 'bot' === flxi_str( $r['source'] ?? '' ) ? 'assistant' : 'staff',
					'keyword' => '',
					'reason'  => flxi_str( $r['reason'] ?? '' ),
					'said'    => '',
					'log_id'  => 0,
					'chat_id' => flxi_int( $r['chat_id'] ?? 0 ),
					'user_id' => flxi_int( $r['user_id'] ?? 0 ),
				);
			}
		}
		usort( $out, static fn( array $a, array $b ): int => $b['time'] <=> $a['time'] );
		$filtered = apply_filters( 'flxi_blocklist_entries', $out, array( 'type' => $type, 'channel' => $channel, 's' => $search ) );
		return array_map( array( self::class, 'entry' ), flxi_rows( $filtered ) );
	}

	/**
	 * One page for flxMailBlocklist. Only the rows of the page read their context.
	 *
	 * @return array{items: list<FlxiBlockNode>, total: int}
	 */
	public static function page( string $type, string $channel, string $search, int $offset, int $limit ): array {
		$all = self::entries( $type, $channel, $search );
		return array(
			'items' => array_map( array( self::class, 'node' ), array_slice( $all, $offset, $limit ) ),
			'total' => count( $all ),
		);
	}

	/**
	 * Blocks a phone on every channel (Flux Chat blocklist).
	 *
	 * @return true|WP_Error
	 */
	public static function block_add( string $phone, string $note = '' ) {
		$to = flxi_str( flxi_optout_key( 'whatsapp', sanitize_text_field( $phone ) ) );
		if ( '' === $to ) {
			return self::bad_phone();
		}
		if ( ! self::chat_ready() || ! function_exists( 'flxc_block_add' ) ) {
			return new WP_Error( 'flxi_no_chat', __( 'Full blocks are kept by Flux Chat. Install it to block people on all channels from here and from chats.', 'flx-mail' ), array( 'graphql_code' => 'INVALID_INPUT', 'status' => 400 ) );
		}
		$r = flxc_block_add( $to, '', self::note( $note ), 'agent' );
		self::changed();
		return is_wp_error( $r ) ? $r : true;
	}

	/**
	 * Stops promotional messages to a phone on one channel.
	 *
	 * @return bool|WP_Error False: the person was already on the list.
	 */
	public static function optout_add( string $channel, string $phone, string $note = '' ) {
		$phone = sanitize_text_field( $phone );
		if ( ! in_array( $channel, array( 'whatsapp', 'sms' ), true ) || '' === flxi_str( flxi_optout_key( $channel, $phone ) ) ) {
			return self::bad_phone();
		}
		$added = (bool) flxi_optout_add( $channel, $phone, '', 'admin', array( 'note' => self::note( $note ) ) );
		self::changed();
		return $added;
	}

	/** Removes a full block. False: it was already gone. */
	public static function block_remove( int $id ): bool {
		$ok = $id > 0 && self::chat_ready() && flxc_block_remove( $id );
		self::changed();
		return $ok;
	}

	/** Removes an opt-out of one channel. False: it was already gone. */
	public static function optout_remove( string $channel, string $recipient ): bool {
		$ok = (bool) flxi_optout_remove( $channel, sanitize_text_field( $recipient ), 'admin' );
		self::changed();
		return $ok;
	}

	/**
	 * A page row: the entry with the name, links, what the person wrote and the last message before it.
	 *
	 * @param FlxiBlockEntry $e Entry.
	 * @return FlxiBlockNode
	 */
	private static function node( array $e ): array {
		/** @var wpdb $wpdb */
		global $wpdb;
		$who    = array_filter( array( 'phone' => $e['phone'], 'email' => $e['email'] ) );
		$name   = '';
		$person = null;
		// Contact card: Flux CRM, then the shared people table.
		if ( $who && function_exists( 'flxcrm_contact_for' ) ) {
			$cid = flxi_int( flxcrm_contact_for( $who ) );
			if ( $cid ) {
				$person = function_exists( 'flxcrm_contact_url' ) ? flxi_str( flxcrm_contact_url( $cid ) ) : '';
				$c      = class_exists( 'FLXCRM_Contacts' ) ? flxi_arr( FLXCRM_Contacts::get( $cid ) ) : array();
				$name   = flxi_str( $c['name'] ?? '' );
			}
		}
		if ( '' === $name && $who && function_exists( 'flx_person_find' ) && function_exists( 'flx_people_ready' ) && flx_people_ready() ) {
			$name = flxi_str( flxi_arr( flx_person_get( flxi_int( flx_person_find( $who ) ) ) )['name'] ?? '' );
		}
		// The chat on the entry, else the last one of the phone.
		$chat = array();
		$said = $e['said'];
		if ( function_exists( 'flxc_get_chat' ) && function_exists( 'flxc_table' ) ) {
			if ( $e['chat_id'] ) {
				$chat = flxi_arr( flxc_get_chat( $e['chat_id'] ) );
			} elseif ( '' !== $e['phone'] ) {
				$chat = flxi_arr( $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . flxi_str( flxc_table( 'chats' ) ) . ' WHERE phone = %s ORDER BY id DESC LIMIT 1', $e['phone'] ), ARRAY_A ) ); // phpcs:ignore WordPress.DB.PreparedSQL -- @phpstan-ignore argument.type
			}
		}
		$chat_id = flxi_int( $chat['id'] ?? 0 );
		if ( $chat_id ) {
			if ( '' === $name ) {
				$name = flxi_str( $chat['name'] ?? '' );
				$name = '' !== $name ? $name : flxi_str( $chat['push_name'] ?? '' );
			}
			// A full block: the message the person wrote right before it ("do not write to me again").
			if ( '' === $said && $e['time'] ) {
				$said = flxi_str( $wpdb->get_var( $wpdb->prepare( 'SELECT body FROM ' . flxi_str( flxc_table( 'messages' ) ) . " WHERE chat_id = %d AND direction = 'in' AND type = 'text' AND ts <= %d ORDER BY ts DESC LIMIT 1", $chat_id, ( $e['time'] + 5 ) * 1000 ) ) ); // phpcs:ignore WordPress.DB.PreparedSQL -- @phpstan-ignore argument.type
			}
		}
		$to       = '' !== $e['phone'] ? $e['phone'] : $e['email'];
		$channels = flxi_arr( flxi_channels() );
		$said     = trim( $said );
		return array(
			'id'           => $e['type'] . ':' . $e['id'],
			'databaseId'   => $e['id'],
			'kind'         => $e['type'],
			'channel'      => '' !== $e['channel'] ? $e['channel'] : null,
			'channelLabel' => 'block' === $e['type'] ? __( 'All channels', 'flx-mail' ) : flxi_str( $channels[ $e['channel'] ] ?? $e['channel'] ),
			'recipient'    => $to,
			'address'      => '' !== $e['phone'] ? '+' . ltrim( $e['phone'], '+' ) : $e['email'],
			'email'        => 'block' === $e['type'] && '' !== $e['phone'] && '' !== $e['email'] ? $e['email'] : null,
			'name'         => $name,
			'personUrl'    => $person ? $person : null,
			'chatUrl'      => $chat_id ? add_query_arg( array( 'page' => 'flx-chat', 'chat' => $chat_id ), admin_url( 'admin.php' ) ) : null,
			'chatId'       => $chat_id ? $chat_id : null,
			'at'           => $e['time'],
			'how'          => self::how( $e ),
			'reason'       => $e['reason'],
			'said'         => '' !== $said ? mb_strimwidth( $said, 0, 160, '…' ) : null,
			'lastSent'     => self::last_sent( $e ),
			'person'       => FLXI_Log_Service::person( array( 'recipient' => $e['email'] ) ),
		);
	}

	/**
	 * The last message Flux Mail sent before the entry.
	 *
	 * @param FlxiBlockEntry $e Entry.
	 * @return FlxiBlockSent|null
	 */
	private static function last_sent( array $e ): ?array {
		/** @var wpdb $wpdb */
		global $wpdb;
		if ( $e['log_id'] ) {
			$row = flxi_arr( $wpdb->get_row( $wpdb->prepare( 'SELECT id, created_at, body, subject, campaign_id, source FROM ' . flxi_table( 'log' ) . ' WHERE id = %d', $e['log_id'] ), ARRAY_A ) ); // phpcs:ignore WordPress.DB.PreparedSQL -- @phpstan-ignore argument.type
		} else {
			$ch  = '' !== $e['channel'] ? $e['channel'] : ( '' !== $e['phone'] ? 'whatsapp' : 'email' );
			$to  = 'email' === $ch ? $e['email'] : $e['phone'];
			$row = '' !== $to ? flxi_arr( flxi_last_sent_to( $ch, $to, gmdate( 'Y-m-d H:i:s', $e['time'] + 5 ) ) ) : array();
		}
		if ( ! $row ) {
			return null;
		}
		$text = trim( flxi_str( $row['subject'] ?? '' ) );
		$text = '' !== $text ? $text : trim( wp_strip_all_tags( flxi_str( $row['body'] ?? '' ) ) );
		$text = (string) preg_replace( '/(^|\s)[_*~]+|[_*~]+(?=\s|$)/u', '$1', $text ); // WhatsApp marks.
		$cid  = flxi_int( $row['campaign_id'] ?? 0 );
		$camp = $cid ? flxi_str( $wpdb->get_var( $wpdb->prepare( 'SELECT name FROM ' . flxi_table( 'campaigns' ) . ' WHERE id = %d', $cid ) ) ) : ''; // phpcs:ignore WordPress.DB.PreparedSQL -- @phpstan-ignore argument.type
		$ts   = strtotime( flxi_str( $row['created_at'] ?? '' ) . ' UTC' );
		$src  = flxi_str( $row['source'] ?? '' );
		return array(
			'logId'      => flxi_int( $row['id'] ?? 0 ),
			'text'       => mb_strimwidth( (string) preg_replace( '/\s+/u', ' ', $text ), 0, 110, '…' ),
			'at'         => $ts ? $ts : null,
			'campaignId' => $cid,
			'campaign'   => '' !== $camp ? $camp : null,
			'source'     => '' !== $src ? flxi_str( flxi_source_label( $src ) ) : '',
		);
	}

	/**
	 * How the entry was made, for display.
	 *
	 * @param FlxiBlockEntry $e Entry.
	 */
	private static function how( array $e ): string {
		if ( 'reply' === $e['how'] ) {
			/* translators: %s: the word the person wrote (STOP) */
			return '' !== $e['keyword'] ? sprintf( __( 'Replied "%s"', 'flx-mail' ), mb_strtoupper( $e['keyword'] ) ) : __( 'Replied', 'flx-mail' );
		}
		if ( 'assistant' === $e['how'] ) {
			return __( 'AI assistant', 'flx-mail' );
		}
		if ( 'staff' === $e['how'] ) {
			$u = $e['user_id'] ? get_userdata( $e['user_id'] ) : false;
			/* translators: %s: user name */
			return $u ? sprintf( __( 'Added by %s', 'flx-mail' ), $u->display_name ) : __( 'Added by staff', 'flx-mail' );
		}
		return flxi_str( flxi_source_label( $e['how'] ) );
	}

	/**
	 * An entry from the filter, with every key present.
	 *
	 * @param array<string,mixed> $r Row.
	 * @return FlxiBlockEntry
	 */
	private static function entry( array $r ): array {
		return array(
			'type'    => 'block' === ( $r['type'] ?? '' ) ? 'block' : 'optout',
			'id'      => flxi_int( $r['id'] ?? 0 ),
			'phone'   => flxi_str( $r['phone'] ?? '' ),
			'email'   => flxi_str( $r['email'] ?? '' ),
			'channel' => flxi_str( $r['channel'] ?? '' ),
			'time'    => flxi_int( $r['time'] ?? 0 ),
			'how'     => flxi_str( $r['how'] ?? '' ),
			'keyword' => flxi_str( $r['keyword'] ?? '' ),
			'reason'  => flxi_str( $r['reason'] ?? '' ),
			'said'    => flxi_str( $r['said'] ?? '' ),
			'log_id'  => flxi_int( $r['log_id'] ?? 0 ),
			'chat_id' => flxi_int( $r['chat_id'] ?? 0 ),
			'user_id' => flxi_int( $r['user_id'] ?? 0 ),
		);
	}

	/**
	 * @param string       $sql Query without ORDER and LIMIT.
	 * @param list<string> $prm Values.
	 * @return list<array<string,mixed>>
	 */
	private static function read( string $sql, array $prm ): array {
		/** @var wpdb $wpdb */
		global $wpdb;
		$sql .= ' ORDER BY id DESC LIMIT ' . self::LIMIT;
		return flxi_rows( $wpdb->get_results( $prm ? $wpdb->prepare( $sql, $prm ) : $sql, ARRAY_A ) ); // phpcs:ignore WordPress.DB.PreparedSQL -- @phpstan-ignore argument.type
	}

	private static function note( string $note ): string {
		return mb_substr( sanitize_text_field( $note ), 0, 250 );
	}

	private static function bad_phone(): WP_Error {
		return new WP_Error( 'flxi_phone', __( 'Enter a valid phone number.', 'flx-mail' ), array( 'graphql_code' => 'INVALID_INPUT', 'status' => 400, 'field' => 'phone' ) );
	}

	/** Cached answers with these rows are old now. */
	private static function changed(): void {
		if ( function_exists( 'flx_gql_purge' ) ) {
			flx_gql_purge( array( 'flx-mail:blocklist', 'flx-mail:settings' ) );
		}
	}
}
