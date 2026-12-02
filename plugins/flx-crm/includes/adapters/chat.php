<?php
/**
 * Flux Chat (WhatsApp) → kişi. Kişi yalnız "Kişileri CRM'e aktar" açık bağlantıdan açılır (Flux Mail › Bağlantılar,
 * varsayılan kapalı); bağış, sertifika, form ya da asistan kaydından gelen kişiler zaten kendi kaynağından oluşur.
 * Mesajlar CRM'e kopyalanmaz: kişi kartındaki "WhatsApp messages" bölümü numaraya göre Flux Chat'ten okur
 * (includes/chat-messages.php). Gruplar atlanır.
 *
 * @package FLX_CRM
 */

defined( 'ABSPATH' ) || exit;

final class FLXCRM_Adapter_Chat {

	const KEY = 'chat';

	public static function enabled() {
		return (bool) flxcrm_setting( 'src_chat' ) && function_exists( 'flxc_table' );
	}

	public static function label() {
		return 'Flux Chat';
	}

	public static function init() {
		if ( ! self::enabled() ) {
			return;
		}
		add_action( 'flxc_chat_created', array( __CLASS__, 'on_chat' ), 20, 1 );
	}

	private static function is_group( $chat ) {
		return '@g.us' === substr( (string) ( $chat['jid'] ?? '' ), -5 );
	}

	/** Bu sohbetin bağlantısı kişileri CRM'e aktarıyor mu? (Varsayılan: hayır.) */
	public static function import_on( $chat ) {
		$conn = (string) ( ( (array) $chat )['conn'] ?? '' );
		$on   = '' !== $conn && function_exists( 'flxc_conn_crm_import' ) && flxc_conn_crm_import( $conn );
		return (bool) apply_filters( 'flxcrm_chat_import', $on, $conn, (array) $chat );
	}

	/** Sohbet satırından kişi. Yalnız aktarım açıksa oluşturulur; kapalıyken var olan kişi bulunur. */
	public static function contact_for( $chat, $create = true ) {
		$chat = (array) $chat;
		if ( self::is_group( $chat ) || empty( $chat['id'] ) ) {
			return 0;
		}
		$phone  = flxcrm_phone( $chat['phone'] ?? '' );
		$link   = array( self::KEY, 'chat:' . (int) $chat['id'] );
		$create = $create && self::import_on( $chat );
		if ( ! $create ) {
			return FLXCRM_Contacts::find( array( 'link' => $link, 'phone' => $phone ) );
		}
		$name = '' !== trim( (string) ( $chat['name'] ?? '' ) ) ? $chat['name'] : ( $chat['push_name'] ?? '' );
		$role = (string) flxcrm_setting( 'role_chat' );
		return FLXCRM_Contacts::upsert(
			array(
				'name'   => $name,
				'phone'  => $phone,
				'roles'  => '' !== $role ? array( $role ) : array(),
				'source' => self::KEY,
				'link'   => $link,
				'at'     => $chat['created_at'] ?? '',
			)
		);
	}

	public static function on_chat( $row ) {
		try {
			if ( ! self::import_on( $row ) ) {
				return;
			}
			$cid = self::contact_for( $row );
			if ( $cid ) {
				FLXCRM_Events::add(
					$cid,
					'chat_started',
					array(
						'source' => self::KEY,
						'uniq'   => 'chat:started:' . (int) $row['id'],
						'title'  => __( 'WhatsApp chat opened', 'flx-crm' ),
						'url'    => 'admin.php?page=flx-chat&chat=' . (int) $row['id'],
						'at'     => $row['created_at'] ?? flxcrm_now(),
					)
				);
			}
		} catch ( \Throwable $e ) {
			error_log( 'flx-crm chat: ' . $e->getMessage() ); // phpcs:ignore WordPress.PHP.DevelopmentFunctions
		}
	}

	/** Aktarımı açık bağlantıların kimlikleri (geçmiş içe alma için). */
	private static function import_conns() {
		$out = array();
		foreach ( function_exists( 'flxc_connections' ) ? array_keys( flxc_connections() ) : array() as $id ) {
			if ( self::import_on( array( 'conn' => (string) $id ) ) ) {
				$out[] = (string) $id;
			}
		}
		return $out;
	}

	/** Geçmiş sohbetler: yalnız aktarımı açık bağlantılar; kişi kartı ve "sohbet açıldı". */
	public static function backfill( $page, $per ) {
		global $wpdb;
		$conns = self::import_conns();
		if ( ! $conns ) {
			return array( 'done' => true, 'scanned' => 0, 'total' => 0 );
		}
		$t     = flxc_table( 'chats' );
		$in    = implode( ',', array_fill( 0, count( $conns ), '%s' ) );
		$total = (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM $t WHERE jid NOT LIKE %s AND conn IN ($in)", array_merge( array( '%@g.us' ), $conns ) ) ); // phpcs:ignore WordPress.DB
		$rows  = $wpdb->get_results( $wpdb->prepare( "SELECT * FROM $t WHERE jid NOT LIKE %s AND conn IN ($in) ORDER BY id LIMIT %d OFFSET %d", array_merge( array( '%@g.us' ), $conns, array( $per, ( $page - 1 ) * $per ) ) ), ARRAY_A ); // phpcs:ignore WordPress.DB
		foreach ( (array) $rows as $r ) {
			self::on_chat( $r );
		}
		return array( 'done' => count( (array) $rows ) < $per, 'scanned' => min( $total, $page * $per ), 'total' => $total );
	}
}
