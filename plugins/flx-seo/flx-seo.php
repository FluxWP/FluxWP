<?php
/**
 * Plugin Name: Flux SEO
 * Description: Meta başlık/açıklama, canonical, Open Graph, schema (Organization, WebSite, Breadcrumb, Article), sitemap ayarları, favicon ve SEO kontrolü. Yapay zekâ asistanları için içerik ve SEO araçları (MCP sunucusu Flux AI'da).
 * Version: 1.19.0
 * Author: FluxWP
 * Requires at least: 6.5
 * Requires PHP: 8.1
 * Requires Plugins: flx-graphql
 * License: GPL-2.0-or-later
 * Text Domain: flx-seo
 *
 * @package flx-seo
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/languages/locale-loader.php'; // Native locale fallback; no Flux Lang dependency.
require_once __DIR__ . '/includes/flx-brand/loader.php'; // FluxWP signature (tools/brand).

define( 'FLXSEO_VERSION', '1.19.0' );

define( 'FLXSEO_FILE', __FILE__ );
define( 'FLXSEO_DIR', plugin_dir_path( __FILE__ ) );
define( 'FLXSEO_URL', plugin_dir_url( __FILE__ ) );

require_once __DIR__ . '/includes/flx-autoload.php'; // Classes and lazy files load when they are first used (tools/lazy).
require FLXSEO_DIR . 'includes/ayarlar.php';
require FLXSEO_DIR . 'includes/meta.php';
require FLXSEO_DIR . 'includes/anahtar.php';
require FLXSEO_DIR . 'includes/favicon.php';
require FLXSEO_DIR . 'includes/onbellek.php';
require_once FLXSEO_DIR . 'includes/boot.php'; // What every request needs.

/*
 * GraphQL (Flux GraphQL): schema only inside a GraphQL request; the persisted operations the SEO screen sends.
 * Without Flux GraphQL (0.2.0+) the schema is left out and the admin screen says it cannot open.
 */
add_action(
	'flx_gql_register',
	static function () {
		if ( ! function_exists( 'flx_gql_all_caps' ) ) {
			return;
		}
		require_once FLXSEO_DIR . 'includes/graphql/schema.php';
	}
);
add_filter(
	'flx_gql_persisted_manifests',
	static function ( $m ) {
		$m            = is_array( $m ) ? $m : array();
		$m['flx-seo'] = FLXSEO_DIR . 'graphql/persisted-queries.json';
		return $m;
	}
);

/*
 * Çeviri: kaynak metinler Türkçe; site/kullanıcı dili İngilizce olduğunda languages/ içindeki çeviri kullanılır.
 * en_GB, en_AU gibi diğer İngilizce yerel ayarları en_US çevirisine düşer.
 */
add_action(
	'init',
	function () {
		load_plugin_textdomain( 'flx-seo', false, dirname( plugin_basename( FLXSEO_FILE ) ) . '/languages' );
	},
	1
);
add_filter(
	'load_textdomain_mofile',
	function ( $mofile, $domain ) {
		if ( 'flx-seo' === $domain && ! is_readable( $mofile ) && ! is_readable( str_replace( '.mo', '.l10n.php', $mofile ) ) && preg_match( '/-en_[A-Z]{2}\.mo$/', $mofile ) ) {
			return FLXSEO_DIR . 'languages/flx-seo-en_US.mo';
		}
		return $mofile;
	},
	10,
	2
);

/**
 * Başka bir SEO eklentisi (Yoast, Rank Math, AIOSEO, SEOPress) etkinse meta/schema çıktısı kapanır;
 * favicon, SEO kontrolü ve MCP çalışmaya devam eder.
 * @return bool
 */
function flxseo_other_seo_plugin() {
	return defined( 'WPSEO_VERSION' ) || defined( 'RANK_MATH_VERSION' ) || defined( 'AIOSEO_VERSION' ) || defined( 'SEOPRESS_VERSION' ) || defined( 'THE_SEO_FRAMEWORK_VERSION' );
}

function flxseo_output_enabled() {
	return ! flxseo_other_seo_plugin() && (bool) flxseo_opt( 'enabled' );
}

/**
 * SEO alanı olan içerik türleri.
 */
function flxseo_post_types() {
	$types = get_post_types( array( 'public' => true ), 'names' );
	unset( $types['attachment'] );
	return array_values( $types );
}

register_activation_hook(
	__FILE__,
	function () {
		if ( false === get_option( 'flxseo' ) ) {
			add_option( 'flxseo', flxseo_defaults() );
		}
	}
);

register_deactivation_hook(
	__FILE__,
	function () {
		flxseo_cache_htaccess( true );
		delete_option( 'flxseo_cache_rules' );
	}
);
