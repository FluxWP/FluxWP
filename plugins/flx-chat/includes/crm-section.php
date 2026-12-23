<?php
/**
 * Flux CRM kişi kartı: "WhatsApp messages" bölümü ve bağlantı başına "Kişileri CRM'e aktar" anahtarı.
 *
 * Mesajlar CRM'e kopyalanmaz (tek kaynak Flux Chat): kişi kartı açılınca numaraya göre buradan okunur ve kartın
 * içinde gösterilir, WhatsApp'a yönlendirilmez. Sohbet görme kuralları (temsilci kısıtı) aynen uygulanır.
 *
 * @package FLX_CHAT
 */

defined( 'ABSPATH' ) || exit;

/** Kartta gösterilen son mesaj sayısı. */
const FLXC_CRM_MESSAGES = 40;

/**
 * Bu bağlantı sohbet kişilerini Flux CRM'e aktarıyor mu? Varsayılan: hayır.
 * Flux Mail'deki WhatsApp bağlantısının "Kişileri CRM'e aktar" anahtarı; kendi bilgisini giren ya da Certificates
 * hattı için `flxc_conn_crm_import` filtresi.
 *
 * @param string $conn_id Bağlantı kimliği (sohbetin `conn` alanı).
 */
function flxc_conn_crm_import( $conn_id ) {
	$on   = false;
	$conn = flxc_get_connection( (string) $conn_id );
	if ( $conn && 'flxi' === $conn['source'] && flxc_flxi_on() && function_exists( 'flxi_wa_crm_import' ) ) {
		$on = (bool) flxi_wa_crm_import( (int) $conn['provider_id'] );
	}
	return (bool) apply_filters( 'flxc_conn_crm_import', $on, (string) $conn_id );
}

/** ts saniye ya da milisaniye olabilir. */
function flxc_crm_ts( $m ) {
	$ts = (int) ( $m['ts'] ?? 0 );
	if ( $ts > 9999999999 ) {
		$ts = (int) ( $ts / 1000 );
	}
	return $ts > 0 ? $ts : (int) strtotime( (string) ( $m['created_at'] ?? '' ) . ' UTC' );
}

/**
 * Bir numaranın son WhatsApp mesajları (tüm bağlantılar, gruplar hariç, yeniden eskiye).
 *
 * @param string $phone Rakamlar (başında + yok).
 * @return array{total: int, rows: array[]}
 */
function flxc_crm_messages_for_phone( $phone, $limit = FLXC_CRM_MESSAGES ) {
	global $wpdb;
	$phone = preg_replace( '/\D+/', '', (string) $phone );
	if ( '' === $phone ) {
		return array( 'total' => 0, 'rows' => array() );
	}
	$ct    = flxc_table( 'chats' );
	$mt    = flxc_table( 'messages' );
	$chats = (array) $wpdb->get_results( $wpdb->prepare( "SELECT * FROM $ct WHERE phone = %s AND jid NOT LIKE %s", $phone, '%@g.us' ), ARRAY_A ); // phpcs:ignore WordPress.DB
	$ids   = array();
	foreach ( $chats as $c ) {
		if ( flxc_user_can_see_chat( $c ) ) {
			$ids[] = (int) $c['id'];
		}
	}
	if ( ! $ids ) {
		return array( 'total' => 0, 'rows' => array() );
	}
	$in    = implode( ',', array_fill( 0, count( $ids ), '%d' ) );
	$total = (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM $mt WHERE chat_id IN ($in) AND direction IN ('in','out')", $ids ) ); // phpcs:ignore WordPress.DB
	$rows  = (array) $wpdb->get_results( $wpdb->prepare( "SELECT * FROM $mt WHERE chat_id IN ($in) AND direction IN ('in','out') ORDER BY ts DESC, id DESC LIMIT %d", array_merge( $ids, array( (int) $limit ) ) ), ARRAY_A ); // phpcs:ignore WordPress.DB
	return array( 'total' => $total, 'rows' => $rows );
}

/** CRM kişi kartına bölümü ekler (Flux CRM etkinse). */
function flxc_crm_register_section() {
	if ( ! function_exists( 'flxcrm_register_person_section' ) ) {
		return;
	}
	flxcrm_register_person_section(
		array(
			'id'        => 'flxc_whatsapp_messages',
			'package'   => 'flx-chat',
			'title'     => __( 'WhatsApp messages', 'flx-chat' ),
			'placement' => 'main',
			'cap'       => static function () {
				return flxc_can_use();
			},
			'resolve'   => static function ( $contact ) {
				$phone = (string) ( $contact->phone ?? '' );
				$r     = flxc_crm_messages_for_phone( $phone );
				if ( ! $r['rows'] ) {
					return null;
				}
				$rows = array();
				foreach ( $r['rows'] as $m ) {
					$ts     = flxc_crm_ts( $m );
					$rows[] = array(
						'cells' => array(
							$ts ? wp_date( 'j M Y H:i', $ts ) : '',
							'in' === $m['direction'] ? __( 'Contact', 'flx-chat' ) : __( 'Us', 'flx-chat' ),
							flxc_preview_text( $m ),
						),
					);
				}
				$blocks = array(
					array(
						'kind'    => 'table',
						'columns' => array( __( 'Time', 'flx-chat' ), __( 'From', 'flx-chat' ), __( 'Message', 'flx-chat' ) ),
						'rows'    => $rows,
					),
				);
				if ( $r['total'] > count( $rows ) ) {
					/* translators: 1: shown messages, 2: all messages */
					$blocks[] = array( 'kind' => 'note', 'text' => sprintf( __( 'The latest %1$d of %2$d messages. Read from Flux Chat; nothing is copied to CRM.', 'flx-chat' ), count( $rows ), $r['total'] ) );
				} else {
					$blocks[] = array( 'kind' => 'note', 'text' => __( 'Read from Flux Chat; nothing is copied to CRM.', 'flx-chat' ) );
				}
				return $blocks;
			},
		)
	);
}
add_action( 'init', 'flxc_crm_register_section', 1 ); // Its title is translated: not before init.
