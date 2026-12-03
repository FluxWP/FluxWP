<?php
/**
 * WhatsApp bağlantısı → "kendi numarasına yazılanlara cevap ver (test)" anahtarı.
 *
 * Kapalıyken (varsayılan) kendine yazılan mesaj, telefondan yazılan giden mesaj sayılır ve asistan cevap vermez.
 * Açıkken Flux Chat bu mesajı gelen mesaj gibi işler: kendi numaranla asistanı, kaydı ve diğer akışları tek telefonla
 * dene. Asistanın kendi cevabı tekrar işlenmez (Flux Chat döngü korumalı). Anahtarı okuyan: Flux Chat (flxc_conn_self_chat).
 * Cloud API'de kendine mesaj olmadığı için yalnız QR ile bağlanan türlerde görünür.
 *
 * @package flx-mail
 */

defined( 'ABSPATH' ) || exit;

add_filter(
	'flxi_connection_types',
	function ( $types ) {
		foreach ( array( 'evolution', 'flxwpapi', 'openwa', 'gowa' ) as $k ) {
			if ( empty( $types[ $k ]['fields'] ) ) {
				continue;
			}
			$types[ $k ]['fields'][] = array(
				'key'   => 'self_chat_heading',
				'type'  => 'heading',
				'label' => __( 'Test', 'flx-mail' ),
				'help'  => __( 'Off by default. When on, messages you write to your own number (WhatsApp "Message yourself") are handled like incoming messages, so you can try the assistant, registration and other flows with one phone. The assistant never answers its own replies. Turn it off on a live number.', 'flx-mail' ),
			);
			$types[ $k ]['fields'][] = array(
				'key'     => 'self_chat',
				'label'   => __( 'Reply to messages written to my own number (test)', 'flx-mail' ),
				'type'    => 'checkbox',
				'default' => 0,
			);
		}
		return $types;
	},
	31
);

/** Bu WhatsApp bağlantısında kendine yazma testi açık mı? */
function flxi_wa_self_chat( $conn_id ) {
	$c = flxi_get_connection( (int) $conn_id );
	return $c && 'whatsapp' === $c['channel'] && ! empty( $c['config']['self_chat'] );
}
