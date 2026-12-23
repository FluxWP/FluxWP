<?php
/**
 * What has to be in place on every request: hooks that always fire and the small functions behind them.
 * The files named below hold the rest and load when they are needed (tools/lazy).
 *
 * @package flx-certificates
 */

defined( 'ABSPATH' ) || exit;

/* ---------- includes/app-manifest.php ---------- */

add_action(
	'plugins_loaded',
	function () {
		if ( ! defined( 'FLXAPP_VERSION' ) ) {
			return;
		}
		add_filter( 'flxapp_manifest', 'flxs_app_manifest', 10, 2 );
	},
	20
);

/**
 * @param array   $m
 * @param WP_User $user
 */
function flxs_app_manifest( $m, $user ) {
	unset( $user );
	$m['flxs'] = flxs_app_manifest_def();
	return $m;
}

/* ---------- includes/events-shared.php ---------- */

add_action(
	'admin_init',
	static function () {
		if ( isset( $_GET['page'] ) && 'flxs-etkinlikler' === $_GET['page'] && function_exists( 'flxcrm_events_url' ) && ! wp_doing_ajax() ) { // phpcs:ignore WordPress.Security.NonceVerification
			$args = array();
			foreach ( array( 'edit', 'add', 'tab' ) as $k ) {
				if ( isset( $_GET[ $k ] ) ) { // phpcs:ignore WordPress.Security.NonceVerification
					$args[ $k ] = sanitize_key( wp_unslash( $_GET[ $k ] ) ); // phpcs:ignore WordPress.Security.NonceVerification
				}
			}
			wp_safe_redirect( flxcrm_events_url( $args ) );
			exit;
		}
	}
);

add_action( 'after_setup_theme', 'flxs_events_upgrade', 2 );
function flxs_events_upgrade() {
	if ( ! function_exists( 'flx_events_ready' ) || get_option( 'flxs_events_shared' ) ) {
		return;
	}
	flx_events_ready();
	flxs_migrate_events();
}

/* ---------- includes/events.php ---------- */

/* Kurulu sitelerde açık etkinliklerin sitede yayınlanmış sayfası olsun: bir kez bağla/oluştur/yayınla (v1.1.4) */
add_action(
	'init',
	function () {
		if ( (int) get_option( 'flxs_ev_post_migration', 0 ) >= 2 || ! post_type_exists( 'etkinlik' ) ) {
			return;
		}
		update_option( 'flxs_ev_post_migration', 2 );
		foreach ( flxs_get_events() as $e ) {
			flxs_event_ensure_post( (int) $e['id'], 'open' === $e['status'] );
		}
	},
	99
);

/** Takipli konum yönlendirmesinin yolu: /konum/{etkinlik tarihi | id} (filtre flxs_location_slug) */
function flxs_location_slug() {
	$slug = sanitize_title( (string) apply_filters( 'flxs_location_slug', 'konum' ) );
	return $slug ? $slug : 'konum';
}

/* ---------- includes/people-shared.php ---------- */

add_filter(
	'flx_people_columns',
	static function ( $cols ) {
		$cols['created_by'] = 'bigint(20) unsigned NOT NULL DEFAULT 0';
		return $cols;
	}
);

add_action( 'after_setup_theme', 'flxs_people_upgrade', 2 ); // after flx-brand core (0) and Flux CRM's move (1)
function flxs_people_upgrade() {
	if ( ! function_exists( 'flx_people_ready' ) || get_option( 'flxs_people_shared' ) ) {
		return;
	}
	flx_people_ready();
	flxs_migrate_people();
}

/* ---------- includes/providers.php ---------- */

add_action( 'admin_init', 'flxs_sync_flxi_providers' );

/* ---------- includes/public.php ---------- */

add_action( 'init', 'flxs_register_rewrites' );
add_filter(
	'query_vars',
	function ( $v ) {
		$v[] = 'flxs_kod';
		$v[] = 'flxs_pdf';
		$v[] = 'flxs_konum';
		return $v;
	}
);

function flxs_register_rewrites() {
	$slug = preg_quote( flxs_slug(), '#' );
	add_rewrite_rule( '^' . $slug . '/([A-Za-z0-9]{6,40})/pdf/?$', 'index.php?flxs_kod=$matches[1]&flxs_pdf=1', 'top' );
	add_rewrite_rule( '^' . $slug . '/([A-Za-z0-9]{6,40})/?$', 'index.php?flxs_kod=$matches[1]', 'top' );
	$loc = preg_quote( flxs_location_slug(), '#' );
	add_rewrite_rule( '^' . $loc . '/([0-9]{1,10}|[0-9]{4}-[0-9]{2}-[0-9]{2})/?$', 'index.php?flxs_konum=$matches[1]', 'top' );
}

add_action( 'template_redirect', 'flxs_template_redirect', 1 );
add_shortcode( 'flx_sertifika_sorgula', 'flxs_lookup_shortcode' );

/* ---------- includes/queue.php ---------- */

FLX_Background_Pool::register( 'flxs_run_queue', 'flx-certificates' );

/* ---------- includes/render.php ---------- */

FLX_Background_Pool::register( 'flxs_render_files', 'flx-certificates' );

/* ---------- includes/site.php ---------- */

function flxs_site_defaults() {
	$t = flxs_site_default_texts();
	return array(
		'home_section' => 1,
		'title'        => $t['title'],
		'subtitle'     => $t['subtitle'],
		'donate_url'   => '/bagis/',
		'site_base'    => 0,
	);
}

function flxs_site_opt( $key ) {
	$o = wp_parse_args( (array) get_option( 'flxs_site', array() ), flxs_site_defaults() );
	return $o[ $key ] ?? null;
}

add_action(
	'wp_enqueue_scripts',
	function () {
		wp_register_style( 'flxs-site', FLXS_URL . 'assets/css/site.css', array(), FLXS_VERSION );
		wp_register_script( 'flxs-site', FLXS_URL . 'assets/js/site.js', array(), FLXS_VERSION, true );
		wp_localize_script(
			'flxs-site',
			'FLXS_SITE',
			array(
				'locale'   => str_replace( '_', '-', determine_locale() ),
				'mapTitle' => __( 'Event location', 'flx-certificates' ),
			)
		);
		if ( is_front_page() || is_singular( 'etkinlik' ) || is_post_type_archive( 'etkinlik' ) ) {
			wp_enqueue_style( 'flxs-site' );
			wp_enqueue_script( 'flxs-site' );
		}
	}
);

add_filter( 'the_content', 'flxs_event_content_panel', 5 );
function flxs_event_content_panel( $content ) {
	static $busy = false;
	if ( $busy || ! is_singular( 'etkinlik' ) || ! in_the_loop() || ! is_main_query() || get_queried_object_id() !== get_the_ID() ) {
		return $content;
	}
	$e = flxs_event_by_post( get_the_ID() );
	if ( ! $e ) {
		return $content;
	}
	$busy = true;
	$html = flxs_event_panel_html( $e );
	$busy = false;
	return $html . $content;
}

add_filter( 'render_block', 'flxs_inject_home_section', 10, 2 );
function flxs_inject_home_section( $html, $block ) {
	static $done = false;
	if ( $done || is_admin() || ! is_front_page() || ! flxs_site_opt( 'home_section' ) ) {
		return $html;
	}
	$cls = (string) ( $block['attrs']['className'] ?? '' );
	if ( 'core/group' !== ( $block['blockName'] ?? '' ) || ! preg_match( '/(^|\s)flx-stats(\s|$)/', $cls ) ) {
		return $html;
	}
	$done = true;
	return $html . flxs_events_section_html();
}

add_shortcode( 'flxs_etkinlikler', 'flxs_events_section_html' );
add_shortcode(
	'flxs_etkinlik',
	function ( $atts ) {
		$a = shortcode_atts( array( 'id' => 0 ), $atts );
		$e = (int) $a['id'] ? flxs_get_event( (int) $a['id'] ) : ( is_singular( 'etkinlik' ) ? flxs_event_by_post( get_the_ID() ) : null );
		return $e ? flxs_event_panel_html( $e ) : '';
	}
);

add_shortcode(
	'flxs_fidan_sayaci',
	function ( $atts ) {
		$a = shortcode_atts( array( 'etkinlik' => '', 'ek' => 0 ), $atts );
		if ( '' !== (string) $a['etkinlik'] ) {
			$e = flxs_get_event( (int) $a['etkinlik'] );
			$n = $e ? flxs_event_fidan( $e )['fidan'] : 0;
		} else {
			$n = (int) flxs_site_opt( 'site_base' );
			foreach ( flxs_event_totals() as $t ) {
				$n += (int) $t['fidan'];
			}
			foreach ( flxs_get_events() as $e ) {
				$n += (int) $e['base_count'];
			}
		}
		return esc_html( flxs_n( $n + (int) $a['ek'] ) );
	}
);

/* Etkinlik arşiv/kart listelerinde (tema sorgu blokları) başlığın altına küçük fidan rozeti */
add_filter( 'render_block_core/post-title', 'flxs_event_title_badge', 10, 3 );
function flxs_event_title_badge( $html, $block, $instance ) {
	if ( is_admin() || is_singular() || empty( $instance->context['postId'] ) || 'etkinlik' !== get_post_type( $instance->context['postId'] ) ) {
		return $html;
	}
	$e = flxs_event_by_post( (int) $instance->context['postId'] );
	if ( ! $e ) {
		return $html;
	}
	flxs_site_assets();
	$f = flxs_event_fidan( $e );
	return $html . '<p class="flxs-ev-badge">' . flxs_ico( 'tree' ) . ' <b>' . flxs_n( $f['fidan'] ) . '</b> ' . esc_html( flxs_fidan_word( $f['fidan'], 'closed' === $e['status'] ) ) . '</p>';
}

/* ---------- includes/system-checks.php ---------- */

if ( ! function_exists( 'flx_system_checks_run' ) ) {
	/** Tüm FluxWP kontrollerini toplar ve biçimini düzeltir. */
	function flx_system_checks_run() {
		$out = array();
		foreach ( (array) apply_filters( 'flx_system_checks', array() ) as $c ) {
			if ( ! is_array( $c ) || empty( $c['label'] ) ) {
				continue;
			}
			$c = wp_parse_args( $c, array( 'id' => '', 'source' => '', 'group' => '', 'label' => '', 'status' => 'info', 'message' => '', 'action_url' => '', 'action_label' => '' ) );
			if ( ! in_array( $c['status'], array( 'ok', 'warning', 'error', 'info' ), true ) ) {
				$c['status'] = 'info';
			}
			$out[] = $c;
		}
		return $out;
	}
}
