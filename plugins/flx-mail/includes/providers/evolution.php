<?php
/**
 * WhatsApp · Evolution API (self-hosted). Flux Certificates'daki sağlayıcıyla aynı istekler.
 *
 * @flx-lazy flxi_connection_types
 * @flx-lazy-order 14
 * @package flx-mail
 */

defined( 'ABSPATH' ) || exit;

add_filter(
	'flxi_connection_types',
	function ( $types ) {
		$types['evolution'] = array(
			'label'   => __( 'WhatsApp · Evolution API', 'flx-mail' ),
			'channel' => 'whatsapp',
			'help'    => __( 'The Evolution API on your own server. The address is e.g. https://wa.yourdomain.com; the API key is the global AUTHENTICATION_API_KEY. The address and key are tested on save; then "Connect" creates the number on the server or links an existing one.', 'flx-mail' ),
			'fields'  => array(
				array( 'key' => 'base_url', 'label' => __( 'API address', 'flx-mail' ), 'type' => 'url', 'required' => true, 'placeholder' => 'https://wa.ornek.com' ),
				array( 'key' => 'api_key', 'label' => __( 'API key (apikey)', 'flx-mail' ), 'type' => 'password', 'required' => true ),
				array( 'key' => 'instance', 'label' => __( 'Instance name', 'flx-mail' ), 'type' => 'text', 'help' => __( 'Optional. Leave it empty: on "Connect" you pick an account on the server or a new one is created.', 'flx-mail' ) ),
				array( 'key' => 'sync_all', 'label' => __( 'Add every account on the server here and keep them in sync', 'flx-mail' ), 'type' => 'checkbox', 'default' => 1, 'help' => __( 'New numbers opened on the server appear here by themselves. Turn it off if this server is shared with other sites.', 'flx-mail' ) ),
				array( 'key' => 'version', 'label' => __( 'API version', 'flx-mail' ), 'type' => 'select', 'default' => 'v2', 'options' => array( 'v2' => 'v2', 'v1' => 'v1' ) ),
				array( 'key' => 'link_preview', 'label' => __( 'Show link preview', 'flx-mail' ), 'type' => 'checkbox', 'default' => 1 ),
				array( 'key' => 'delay', 'label' => __( 'Delay between messages in bulk send (sec)', 'flx-mail' ), 'type' => 'number', 'default' => 4, 'help' => __( 'To avoid the number being blocked, messages are sent at intervals in bulk sends.', 'flx-mail' ) ),
				array( 'key' => 'typing', 'label' => __( '"Typing…" duration (ms)', 'flx-mail' ), 'type' => 'number', 'default' => 1200 ),
			),
			'send'    => 'flxi_evolution_send',
			'test'    => 'flxi_evolution_test',
			'evo'     => true,
		);
		// Flux WPAPI: Evolution v2 uçlarını konuşan hafif köprü (Hostinger Node uygulaması). Aynı istekler, v1 yok.
		$types['flxwpapi'] = array(
			'label'   => __( 'WhatsApp · Flux WPAPI', 'flx-mail' ),
			'channel' => 'whatsapp',
			'help'    => __( 'The Flux WPAPI bridge installed as a Node.js app on Hostinger. The address is e.g. https://wa.example.com; the API key is the bridge panel\'s general API key. Then "Connect" creates the number on the server or links an existing one.', 'flx-mail' ),
			'fields'  => array_values(
				array_filter(
					$types['evolution']['fields'],
					function ( $f ) {
						return 'version' !== $f['key'];
					}
				)
			),
			'send'    => 'flxi_evolution_send',
			'test'    => 'flxi_evolution_test',
			'evo'     => true,
		);
		// OpenWA (MIT, rmyndharis/OpenWA) önündeki flx-openwa köprüsü: aynı Evolution v2 uçları (docker-wordpress images/openwa).
		$types['openwa'] = array(
			'label'   => __( 'WhatsApp · OpenWA', 'flx-mail' ),
			'channel' => 'whatsapp',
			'help'    => __( 'The flx-openwa bridge of the OpenWA stack (docker-wordpress, Coolify). The address is the bridge domain, e.g. https://wa.example.com; the API key is SERVICE_PASSWORD_64_FLXOPENWA in Coolify. Then "Connect" creates the number on the server or links an existing one.', 'flx-mail' ),
			'fields'  => $types['flxwpapi']['fields'],
			'send'    => 'flxi_evolution_send',
			'test'    => 'flxi_evolution_test',
			'evo'     => true,
		);
		// GOWA (MIT, go-whatsapp-web-multidevice, whatsmeow) önündeki aynı köprü (docker-wordpress images/gowa).
		$types['gowa'] = array(
			'label'   => __( 'WhatsApp · GOWA', 'flx-mail' ),
			'channel' => 'whatsapp',
			'help'    => __( 'The Flux WhatsApp bridge of the GOWA stack (docker-wordpress, Coolify). The address is the bridge domain, e.g. https://wa.example.com; the API key is SERVICE_PASSWORD_64_FLXGOWA in Coolify. Then "Connect" creates the number on the server or links an existing one.', 'flx-mail' ),
			'fields'  => $types['flxwpapi']['fields'],
			'send'    => 'flxi_evolution_send',
			'test'    => 'flxi_evolution_test',
			'evo'     => true,
		);
		return $types;
	}
);

function flxi_evolution_request__lazy( $config, $path, $body = null, $method = 'POST' ) {
	$url  = untrailingslashit( (string) $config['base_url'] ) . $path;
	$args = array(
		'headers' => array( 'Content-Type' => 'application/json', 'apikey' => (string) $config['api_key'] ),
		'timeout' => 30,
	);
	if ( null !== $body ) {
		$args['body'] = flxi_json( $body );
	}
	return flxi_http( $method, $url, $args );
}

function flxi_evolution_send( $config, $msg, $conn = array() ) {
	$phone = flxi_wa_number( $msg['recipient'] ); // grup kimliği (…@g.us) olduğu gibi gider
	if ( ! $phone ) {
		/* translators: %s: telefon */
		return array( 'ok' => false, 'error' => sprintf( __( 'Invalid phone: %s', 'flx-mail' ), $msg['recipient'] ), 'retry' => false );
	}
	if ( '' === (string) ( $config['instance'] ?? '' ) ) {
		return array( 'ok' => false, 'error' => __( 'No WhatsApp account is linked to this connection yet. Press "Connect" under Connections.', 'flx-mail' ), 'retry' => false );
	}
	$instance = rawurlencode( (string) $config['instance'] );
	$v1       = 'v1' === ( $config['version'] ?? 'v2' );
	$preview  = ! empty( $config['link_preview'] );
	$typing   = function_exists( 'flxi_wa_typing_ms' ) ? flxi_wa_typing_ms( $config, $msg['body'] ) : max( 0, (int) ( $config['typing'] ?? 0 ) );
	$mtype    = ! empty( $msg['media'] ) ? flxi_media_kind( $msg['media'], $msg['file_name'] ?? '' ) : '';

	// Resim / video: tek mesaj, metin altyazı olur. Belge (PDF): önce metin, sonra dosya (eski davranış).
	if ( in_array( $mtype, array( 'image', 'video' ), true ) ) {
		$item = array(
			'mediatype' => $mtype,
			'mimetype'  => flxi_media_mime( $msg['media'], $msg['file_name'] ?? '', $mtype ),
			'caption'   => (string) $msg['body'],
			'media'     => (string) $msg['media'],
			'fileName'  => ! empty( $msg['file_name'] ) ? $msg['file_name'] : basename( (string) wp_parse_url( $msg['media'], PHP_URL_PATH ) ),
		);
		$body = $v1 ? array( 'number' => $phone, 'mediaMessage' => $item, 'options' => array( 'delay' => $typing, 'presence' => 'composing' ) ) : array_merge( array( 'number' => $phone, 'delay' => $typing ), $item );
		$r    = flxi_evolution_request( $config, '/message/sendMedia/' . $instance, $body );
		$json = is_array( $r['json'] ) ? $r['json'] : array();
		if ( ! $r['ok'] ) {
			$detail = $r['error'] ? $r['error'] : (string) ( is_array( $json['response']['message'] ?? null ) ? wp_json_encode( $json['response']['message'], JSON_UNESCAPED_UNICODE ) : ( $json['response']['message'] ?? ( $json['message'] ?? '' ) ) );
			if ( false !== strpos( $detail, '"exists":false' ) ) {
				$detail = __( 'This number does not have WhatsApp.', 'flx-mail' );
			}
			return array( 'ok' => false, 'error' => 'Evolution HTTP ' . $r['code'] . ( $detail ? ': ' . mb_substr( $detail, 0, 300 ) : '' ), 'retry' => $r['code'] >= 500 || in_array( $r['code'], array( 0, 404, 429 ), true ), 'response' => array( 'http' => $r['code'], 'body' => $json ? $json : $r['body'] ) );
		}
		return array( 'ok' => true, 'external_id' => (string) ( $json['key']['id'] ?? '' ), 'response' => array( 'http' => $r['code'], 'body' => $json ) );
	}

	if ( $v1 ) {
		$body = array(
			'number'      => $phone,
			'options'     => array( 'delay' => $typing, 'presence' => 'composing', 'linkPreview' => $preview ),
			'textMessage' => array( 'text' => (string) $msg['body'] ),
		);
	} else {
		$body = array(
			'number'      => $phone,
			'text'        => (string) $msg['body'],
			'delay'       => $typing,
			'linkPreview' => $preview,
		);
	}
	$r    = flxi_evolution_request( $config, '/message/sendText/' . $instance, $body );
	$json = is_array( $r['json'] ) ? $r['json'] : array();
	$resp = array( 'http' => $r['code'], 'body' => $json ? $json : $r['body'] );

	if ( ! $r['ok'] ) {
		if ( $r['error'] ) {
			return array( 'ok' => false, 'error' => __( 'Connection error:', 'flx-mail' ) . ' ' . $r['error'], 'retry' => true, 'response' => $resp );
		}
		$detail = '';
		if ( isset( $json['response']['message'] ) ) {
			$detail = is_array( $json['response']['message'] ) ? wp_json_encode( $json['response']['message'], JSON_UNESCAPED_UNICODE ) : $json['response']['message'];
		} elseif ( isset( $json['message'] ) ) {
			$detail = is_array( $json['message'] ) ? wp_json_encode( $json['message'], JSON_UNESCAPED_UNICODE ) : $json['message'];
		}
		if ( false !== strpos( (string) $detail, '"exists":false' ) ) {
			$detail = __( 'This number does not have WhatsApp.', 'flx-mail' );
		}
		$retry = $r['code'] >= 500 || in_array( $r['code'], array( 404, 429 ), true );
		return array( 'ok' => false, 'error' => 'Evolution HTTP ' . $r['code'] . ( $detail ? ': ' . mb_substr( (string) $detail, 0, 300 ) : '' ), 'retry' => $retry, 'response' => $resp );
	}
	$external = (string) ( $json['key']['id'] ?? '' );

	if ( ! empty( $msg['media'] ) ) {
		$media = array(
			'number'    => $phone,
			'mediatype' => 'document',
			'mimetype'  => flxi_media_mime( $msg['media'], $msg['file_name'] ?? '', 'document' ),
			'media'     => $msg['media'],
			'fileName'  => $msg['file_name'] ? $msg['file_name'] : basename( (string) wp_parse_url( $msg['media'], PHP_URL_PATH ) ),
			'caption'   => '',
		);
		$body2       = $v1 ? array( 'number' => $phone, 'mediaMessage' => array_diff_key( $media, array( 'number' => 1 ) ) ) : $media;
		$r2          = flxi_evolution_request( $config, '/message/sendMedia/' . $instance, $body2 );
		$resp['pdf'] = array( 'http' => $r2['code'], 'ok' => $r2['ok'] );
	}
	return array( 'ok' => true, 'external_id' => $external, 'response' => $resp );
}

/**
 * Sunucu adresi ve API anahtarını dener (kayıtta). Genel anahtar instance listesini okur; instance token'ı
 * yalnız kendi instance'ının durumunu okur, o da kabul edilir.
 *
 * @return true|WP_Error
 */
function flxi_evolution_check_server__lazy( $config ) {
	$r = flxi_evolution_request( $config, '/instance/fetchInstances', null, 'GET' );
	if ( $r['ok'] ) {
		return true;
	}
	$inst = (string) ( $config['instance'] ?? '' );
	if ( in_array( $r['code'], array( 401, 403 ), true ) && '' !== $inst ) {
		$r2 = flxi_evolution_request( $config, '/instance/connectionState/' . rawurlencode( $inst ), null, 'GET' );
		if ( $r2['ok'] || 404 === $r2['code'] ) {
			return true;
		}
	}
	if ( in_array( $r['code'], array( 401, 403 ), true ) && '' === $inst ) {
		return new WP_Error( 'flxi_wa', __( 'API key was not accepted. Without an instance name, enter the server\'s global API key.', 'flx-mail' ) );
	}
	return new WP_Error( 'flxi_wa', function_exists( 'flxi_wa_error' ) ? flxi_wa_error( $r ) : 'HTTP ' . $r['code'] );
}

function flxi_evolution_test( $config, $to, $conn ) {
	if ( '' === (string) ( $config['instance'] ?? '' ) ) {
		$ok = flxi_evolution_check_server( $config );
		return is_wp_error( $ok ) ? array( 'ok' => false, 'error' => $ok->get_error_message() ) : array( 'ok' => false, 'error' => __( 'The server and key work, but no account is linked yet. Press "Connect".', 'flx-mail' ) );
	}
	$r     = flxi_evolution_request( $config, '/instance/connectionState/' . rawurlencode( (string) $config['instance'] ), null, 'GET' );
	$j     = is_array( $r['json'] ) ? $r['json'] : array();
	$state = $j['instance']['state'] ?? ( $j['state'] ?? '' );
	if ( ! $r['ok'] ) {
		return array( 'ok' => false, 'error' => $r['error'] ? $r['error'] : 'HTTP ' . $r['code'] . ' ' . mb_substr( $r['body'], 0, 200 ), 'response' => $j );
	}
	if ( 'open' !== $state ) {
		/* translators: %s: bağlantı durumu */
		return array( 'ok' => false, 'error' => sprintf( __( 'Number not connected (status: %s). Scan the QR with "Connect".', 'flx-mail' ), $state ? $state : '?' ), 'response' => $j );
	}
	if ( $to ) {
		/* translators: %s: site adı */
		return flxi_evolution_send( $config, array( 'recipient' => $to, 'body' => sprintf( __( 'Test message · %s 🌱', 'flx-mail' ), get_bloginfo( 'name' ) ), 'media' => '', 'file_name' => '' ), $conn );
	}
	return array( 'ok' => true, 'response' => $j );
}
