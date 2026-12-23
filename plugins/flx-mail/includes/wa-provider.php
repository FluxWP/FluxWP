<?php
/**
 * Ortak sağlayıcı ayarları (1.31.0): Evolution, Flux WPAPI, OpenWA ve GOWA için aynı panel. Instance ayarları
 * (/settings), webhook (/webhook) ve geçmiş sohbetleri aktarma. Sağlayıcı desteklemediği alanı panel pasif gösterir.
 *
 * @flx-lazy rest_api_init
 * @flx-lazy-order 19
 * @package flx-mail
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/providers/evolution.php';
require_once __DIR__ . '/whatsapp.php';

/** Evolution /settings alanları: anahtar => tür. */
function flxi_wa_provider_fields() {
	return array(
		'rejectCall'      => 'bool',
		'msgCall'         => 'text',
		'groupsIgnore'    => 'bool',
		'alwaysOnline'    => 'bool',
		'readMessages'    => 'bool',
		'readStatus'      => 'bool',
		'syncFullHistory' => 'bool',
	);
}

/** Webhook olayları (Evolution v2). */
function flxi_wa_provider_events() {
	return array(
		'APPLICATION_STARTUP', 'CALL', 'CHATS_DELETE', 'CHATS_SET', 'CHATS_UPDATE', 'CHATS_UPSERT', 'CONNECTION_UPDATE', 'CONTACTS_SET', 'CONTACTS_UPDATE', 'CONTACTS_UPSERT',
		'GROUP_PARTICIPANTS_UPDATE', 'GROUP_UPDATE', 'GROUPS_UPSERT', 'LABELS_ASSOCIATION', 'LABELS_EDIT', 'LOGOUT_INSTANCE', 'MESSAGES_DELETE', 'MESSAGES_SET', 'MESSAGES_UPDATE',
		'MESSAGES_UPSERT', 'PRESENCE_UPDATE', 'QRCODE_UPDATED', 'REMOVE_INSTANCE', 'SEND_MESSAGE', 'TYPEBOT_CHANGE_STATUS', 'TYPEBOT_START',
	);
}

/** Yanıt gövdesinden düz diziyi çıkarır ({settings:{…}} ya da {webhook:{…}} sarmalı olabilir). */
function flxi_wa_provider_unwrap( $json, $key ) {
	$j = is_array( $json ) ? $json : array();
	if ( isset( $j[ $key ] ) && is_array( $j[ $key ] ) ) {
		$j = $j[ $key ];
	}
	return $j;
}

/**
 * Panelin verisi: instance ayarları, webhook ve yapılabilecek işlemler.
 *
 * @return array|WP_Error
 */
function flxi_wa_provider_get( $id ) {
	$c = flxi_wa_conn( $id );
	if ( is_wp_error( $c ) ) {
		return $c;
	}
	if ( '' === (string) ( $c['config']['instance'] ?? '' ) ) {
		return new WP_Error( 'flxi_wa', __( 'Link a WhatsApp account first (press "Connect").', 'flx-mail' ), array( 'status' => 400 ) );
	}
	$inst = flxi_wa_inst( $c );
	$out  = array(
		'type'      => $c['type'],
		'instance'  => (string) $c['config']['instance'],
		'settings'  => null,
		'applied'   => null,
		'webhook'   => null,
		'events'    => flxi_wa_provider_events(),
		'canImport' => function_exists( 'flxc_import_history' ),
	);
	$r = flxi_evolution_request( $c['config'], '/settings/find/' . $inst, null, 'GET' );
	if ( $r['ok'] && is_array( $r['json'] ) ) {
		$j = flxi_wa_provider_unwrap( $r['json'], 'settings' );
		$s = array();
		foreach ( flxi_wa_provider_fields() as $k => $t ) {
			$s[ $k ] = 'bool' === $t ? ! empty( $j[ $k ] ) : (string) ( $j[ $k ] ?? '' );
		}
		$out['settings'] = $s;
		if ( isset( $r['json']['applied'] ) && is_array( $r['json']['applied'] ) ) {
			$out['applied'] = array_values( array_map( 'strval', $r['json']['applied'] ) ); // köprü: yalnız bunlar uygulanır
		}
	}
	$w = flxi_evolution_request( $c['config'], '/webhook/find/' . $inst, null, 'GET' );
	if ( $w['ok'] && is_array( $w['json'] ) ) {
		$j              = flxi_wa_provider_unwrap( $w['json'], 'webhook' );
		$out['webhook'] = array(
			'enabled'         => ! empty( $j['enabled'] ),
			'url'             => (string) ( $j['url'] ?? '' ),
			'webhookByEvents' => ! empty( $j['webhookByEvents'] ),
			'webhookBase64'   => ! empty( $j['webhookBase64'] ),
			'events'          => array_values( array_intersect( flxi_wa_provider_events(), array_map( 'strtoupper', (array) ( $j['events'] ?? array() ) ) ) ),
		);
	}
	return $out;
}

/**
 * @param array $in settings (alan => değer), webhook (enabled, url, webhookByEvents, webhookBase64, events)
 * @return array|WP_Error Kaydedilmiş güncel panel verisi.
 */
function flxi_wa_provider_save( $id, array $in ) {
	$c = flxi_wa_conn( $id );
	if ( is_wp_error( $c ) ) {
		return $c;
	}
	$inst = flxi_wa_inst( $c );
	if ( isset( $in['settings'] ) && is_array( $in['settings'] ) ) {
		$body = array();
		foreach ( flxi_wa_provider_fields() as $k => $t ) {
			if ( ! array_key_exists( $k, $in['settings'] ) ) {
				continue;
			}
			$body[ $k ] = 'bool' === $t ? (bool) $in['settings'][ $k ] : sanitize_text_field( (string) $in['settings'][ $k ] );
		}
		if ( $body ) {
			$r = flxi_evolution_request( $c['config'], '/settings/set/' . $inst, $body );
			if ( ! $r['ok'] ) {
				return new WP_Error( 'flxi_wa', flxi_wa_error( $r ), array( 'status' => 400 ) );
			}
		}
	}
	if ( isset( $in['webhook'] ) && is_array( $in['webhook'] ) ) {
		$w   = $in['webhook'];
		$url = esc_url_raw( trim( (string) ( $w['url'] ?? '' ) ) );
		if ( ! empty( $w['enabled'] ) && '' === $url ) {
			return new WP_Error( 'flxi_wa', __( 'Enter the webhook URL or turn the webhook off.', 'flx-mail' ), array( 'status' => 400 ) );
		}
		$r = flxi_evolution_request(
			$c['config'],
			'/webhook/set/' . $inst,
			array(
				'webhook' => array(
					'enabled'         => ! empty( $w['enabled'] ),
					'url'             => $url,
					'webhookByEvents' => ! empty( $w['webhookByEvents'] ),
					'webhookBase64'   => ! empty( $w['webhookBase64'] ),
					'events'          => array_values( array_intersect( flxi_wa_provider_events(), array_map( 'strtoupper', array_map( 'strval', (array) ( $w['events'] ?? array() ) ) ) ) ),
				),
			)
		);
		if ( ! $r['ok'] ) {
			return new WP_Error( 'flxi_wa', flxi_wa_error( $r ), array( 'status' => 400 ) );
		}
	}
	return flxi_wa_provider_get( $id );
}

/** Bağlandıktan sonra son sohbetleri içe alır (Flux Chat). */
function flxi_wa_provider_import( $id, $chats = 50 ) {
	$c = flxi_wa_conn( $id );
	if ( is_wp_error( $c ) ) {
		return $c;
	}
	if ( ! function_exists( 'flxc_import_history' ) ) {
		return new WP_Error( 'flxi_wa', __( 'Importing past chats needs Flux Chat.', 'flx-mail' ), array( 'status' => 400 ) );
	}
	if ( function_exists( 'set_time_limit' ) ) {
		@set_time_limit( 300 ); // phpcs:ignore
	}
	$r = flxc_import_history( (int) $c['id'], min( 200, max( 1, (int) $chats ) ), 30 );
	if ( is_wp_error( $r ) ) {
		return new WP_Error( 'flxi_wa', $r->get_error_message(), array( 'status' => 400 ) );
	}
	return array( 'ok' => true ) + (array) $r;
}

add_action(
	'rest_api_init',
	function () {
		$perm = function () {
			return flxi_can_manage();
		};
		register_rest_route(
			'flxi/v1',
			'/wa/(?P<id>\d+)/provider',
			array(
				array(
					'methods'             => 'GET',
					'callback'            => function ( WP_REST_Request $r ) {
						return flxi_wa_provider_get( (int) $r['id'] );
					},
					'permission_callback' => $perm,
				),
				array(
					'methods'             => 'POST',
					'callback'            => function ( WP_REST_Request $r ) {
						return flxi_wa_provider_save( (int) $r['id'], (array) $r->get_json_params() );
					},
					'permission_callback' => $perm,
				),
			)
		);
		register_rest_route(
			'flxi/v1',
			'/wa/(?P<id>\d+)/import',
			array(
				'methods'             => 'POST',
				'callback'            => function ( WP_REST_Request $r ) {
					return flxi_wa_provider_import( (int) $r['id'], (int) ( $r['chats'] ? $r['chats'] : 50 ) );
				},
				'permission_callback' => $perm,
			)
		);
	}
);
