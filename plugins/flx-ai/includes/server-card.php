<?php
/**
 * MCP Server Card: /.well-known/mcp/server-card.json (SEP-1649; SEP-2127 adı server-cards.json da verilir).
 * Ajanlar sitenin MCP sunucusunu bu kartla bulur: ad, sürüm, uç adresi, taşıma, yetenekler, kimlik doğrulama.
 * Kart araç listesi içermez (araçlar bağlanınca tools/list ile gelir). MCP kapalıysa kart yoktur (404).
 *
 * @flx-lazy update_option_flxai_settings
 * @package flx-ai
 */

defined( 'ABSPATH' ) || exit;

/** Ters alan adı biçiminde sunucu kimliği: fluxwp.com → com.fluxwp/wordpress. */
function flxai_server_card_name() {
	$host = strtolower( (string) wp_parse_url( home_url(), PHP_URL_HOST ) );
	$host = preg_replace( '/^www\./', '', $host );
	$path = trim( (string) wp_parse_url( home_url(), PHP_URL_PATH ), '/' );
	$name = implode( '.', array_reverse( explode( '.', $host ) ) ) . '/' . ( '' !== $path ? sanitize_title( $path ) : 'wordpress' );
	return (string) apply_filters( 'flx_mcp_server_card_name', $name );
}

/** Kartın içeriği. */
function flxai_server_card__lazy() {
	$url   = flxai_mcp_url();
	$site  = wp_strip_all_tags( html_entity_decode( get_bloginfo( 'name' ), ENT_QUOTES ) );
	$desc  = wp_strip_all_tags( html_entity_decode( get_bloginfo( 'description' ), ENT_QUOTES ) );
	$oauth = function_exists( 'flxai_oauth_enabled' ) && flxai_oauth_enabled();
	/* translators: %s: site name */
	$fallback = sprintf( __( 'MCP server of %s: read and manage the site content and the tools of its FluxWP plugins.', 'flx-ai' ), $site );
	$caps     = array(
		'tools'     => array( 'listChanged' => false ),
		'prompts'   => array( 'listChanged' => false ),
		'resources' => array( 'listChanged' => false ),
	);
	$auth     = array(
		'required' => true,
		'schemes'  => $oauth ? array( 'oauth2', 'bearer' ) : array( 'bearer' ),
	);
	if ( $oauth ) {
		$rel                      = substr( (string) wp_parse_url( $url, PHP_URL_PATH ), strlen( flxai_home_path() ) );
		$auth['resourceMetadata'] = home_url( '/.well-known/oauth-protected-resource' . $rel );
	}
	$card = array(
		// SEP-2127 / MCP registry alanları.
		'name'                      => flxai_server_card_name(),
		'title'                     => $site,
		'description'               => '' !== $desc ? $desc : $fallback,
		'version'                   => FLXAI_VERSION,
		'websiteUrl'                => home_url( '/' ),
		'remotes'                   => array(
			array(
				'type' => 'streamable-http',
				'url'  => $url,
			),
		),
		'supportedProtocolVersions' => FLXAI_MCP_PROTOCOLS,
		// SEP-1649 alanları.
		'protocolVersion'           => FLXAI_MCP_PROTOCOLS[0],
		'serverInfo'                => array(
			'name'    => 'fluxwp',
			'title'   => $site . ' (WordPress)',
			'version' => FLXAI_VERSION,
		),
		'transport'                 => array(
			'type'     => 'streamable-http',
			'endpoint' => $url,
		),
		'capabilities'              => $caps,
		'authentication'            => $auth,
		'documentationUrl'          => 'https://fluxwp.com/plugins/flux-ai/',
	);
	$icon = get_site_icon_url( 512 );
	if ( $icon ) {
		$card['icons']   = array(
			array(
				'src'   => $icon,
				'sizes' => '512x512',
			),
		);
		$card['iconUrl'] = $icon;
	}
	return (array) apply_filters( 'flx_mcp_server_card', $card );
}

/* MCP aç/kapa değişince kart adreslerinin önbelleği temizlenir (önceden önbelleğe girmiş 404 ya da eski kart kalmasın). */
add_action(
	'update_option_flxai_settings',
	function ( $old, $new ) {
		if ( ! empty( ( (array) $old )['mcp_enabled'] ) === ! empty( ( (array) $new )['mcp_enabled'] ) ) {
			return;
		}
		foreach ( flxai_server_card_paths() as $path ) {
			do_action( 'litespeed_purge_url', home_url( '/' . $path ) );
		}
		do_action( 'litespeed_purge_url', home_url( '/' ) );
	},
	10,
	2
);
