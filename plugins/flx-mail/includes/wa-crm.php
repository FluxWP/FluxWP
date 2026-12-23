<?php
/**
 * WhatsApp bağlantısı → CRM kişi aktarımı anahtarı.
 *
 * Her WhatsApp bağlantısında "Kişileri CRM'e aktar" kutusu vardır (varsayılan KAPALI). Kapalıyken bu numaranın
 * sohbet kişileri ve rehberi Flux CRM'e kişi olarak girmez; CRM kişileri bağıştan, sertifikadan, formdan ve
 * asistan kaydından oluşur. Mesajlar hiçbir durumda CRM'e kopyalanmaz: kişi kartı mesajları Flux Chat'ten okur.
 * Anahtarı okuyan: Flux Chat (flxc_conn_crm_import) ve Flux CRM Chat kaynağı.
 *
 * @flx-lazy flxi_connection_types
 * @flx-lazy-order 26
 * @package flx-mail
 */

defined( 'ABSPATH' ) || exit;

add_filter(
	'flxi_connection_types',
	function ( $types ) {
		foreach ( array( 'evolution', 'flxwpapi', 'openwa', 'gowa', 'wacloud' ) as $k ) {
			if ( empty( $types[ $k ]['fields'] ) ) {
				continue;
			}
			$types[ $k ]['fields'][] = array(
				'key'   => 'crm_heading',
				'type'  => 'heading',
				'label' => __( 'CRM contacts', 'flx-mail' ),
				'help'  => __( 'Off by default. When on, people who write to this number become Flux CRM contacts. Leave it off for test or personal phones: contacts still appear in CRM from donations, certificates, forms and the assistant. Messages are never copied to CRM.', 'flx-mail' ),
			);
			$types[ $k ]['fields'][] = array(
				'key'     => 'crm_import',
				'label'   => __( 'Import contacts to CRM', 'flx-mail' ),
				'type'    => 'checkbox',
				'default' => 0,
			);
		}
		return $types;
	},
	30
);

/** Bu WhatsApp bağlantısı sohbet kişilerini CRM'e aktarıyor mu? */
function flxi_wa_crm_import__lazy( $conn_id ) {
	$c = flxi_get_connection( (int) $conn_id );
	return $c && 'whatsapp' === $c['channel'] && ! empty( $c['config']['crm_import'] );
}
