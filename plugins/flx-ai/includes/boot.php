<?php
/**
 * What has to be in place on every request: hooks that always fire and the small functions behind them.
 * The files named below hold the rest and load when they are needed (tools/lazy).
 *
 * @package flx-ai
 */

defined( 'ABSPATH' ) || exit;

/* ---------- includes/app.php ---------- */

add_action(
	'plugins_loaded',
	function () {
		if ( ! function_exists( 'flxapp_manifest_file' ) ) {
			return;
		}
		add_filter(
			'flxapp_manifest',
			function ( $m ) {
				$loaded   = flxapp_manifest_file(
					FLXAI_DIR . 'app/manifest.json',
					'flx-ai',
					array(
						'version' => FLXAI_VERSION,
						'caps'    => array( 'view' => 'manage_options' ),
					)
				);
				$m['ai'] = flxai_app_texts( $loaded, 'flx-ai' );
				return $m;
			}
		);
	},
	20
);

/* ---------- includes/dock.php ---------- */

/** Bu istekte sohbet gösterilsin mi? */
function flxai_dock_enabled() {
	static $on = null;
	if ( null !== $on ) {
		return $on;
	}
	$on = false;
	if ( ! is_user_logged_in() || wp_doing_ajax() || wp_doing_cron() || ( defined( 'REST_REQUEST' ) && REST_REQUEST ) || ( defined( 'IFRAME_REQUEST' ) && IFRAME_REQUEST ) ) {
		return $on;
	}
	if ( is_admin() ? ! flxai_setting( 'chat_admin', 1 ) : ! flxai_setting( 'chat_front', 1 ) ) {
		return $on;
	}
	if ( ! is_admin() && ( is_embed() || is_customize_preview() || isset( $_GET['elementor-preview'] ) ) ) { // phpcs:ignore
		return $on;
	}
	$on = flxai_can_chat() && flxai_source_enabled( 'flx-ai' );
	$on = (bool) apply_filters( 'flxai_dock_enabled', $on );
	return $on;
}

/** Sağa yanaşık panelin sayfayı itmesi: ilk boyamadan önce uygulanır. */
function flxai_dock_head() {
	if ( ! flxai_dock_enabled() ) {
		return;
	}
	$sel = (array) apply_filters( 'flxai_dock_push_selectors', array( '#wpadminbar', '#flxa-bottom', '#flxc-app', '#flxg-app', '.flx-cookie' ) );
	$sel = implode( ',', array_map( function ( $s ) {
		return 'html.flxai-docked ' . $s;
	}, array_filter( array_map( 'trim', $sel ) ) ) );
	echo "<style id=\"flxai-dock-css\">@media (min-width:1024px){html.flxai-docked body{margin-right:var(--flxai-w,420px)!important;width:auto!important;min-width:0!important;max-width:none!important;transition:margin-right .2s}html.flxai-docked #wpadminbar{left:0!important;width:auto!important}"
		. ( '' !== $sel ? wp_strip_all_tags( $sel ) . '{right:var(--flxai-w,420px)!important}' : '' )
		. "}</style>\n";
	echo "<script id=\"flxai-dock-js\">(function(){try{var u=JSON.parse(localStorage.getItem('flxai-ui')||'{}');if(u.open&&u.mode==='dock'&&innerWidth>=1024){var w=Math.max(340,Math.min(u.w||420,960,innerWidth-480));var h=document.documentElement;h.classList.add('flxai-docked');h.style.setProperty('--flxai-w',w+'px');}}catch(e){}})();</script>\n";
}

add_action( 'wp_head', 'flxai_dock_head', 1 );
/**
 * Sayfa geçişinde panel yeniden belirmesin: önceki sayfanın panel görüntüsü (sessionStorage, aynı sekme)
 * gövdenin başında, ilk boyamadan önce çizilir. chat.js yüklenince aynı kabı devralır, sunucudan tazeler.
 * "expect" bağlantısı, destekleyen tarayıcıda ilk boyamayı bu satıra kadar bekletir.
 */
function flxai_dock_expect() {
	if ( flxai_dock_enabled() ) {
		echo '<link rel="expect" href="#flxai-early" blocking="render">' . "\n";
	}
}

add_action( 'wp_head', 'flxai_dock_expect', 2 );
function flxai_dock_early() {
	static $done = false;
	if ( $done || ! flxai_dock_enabled() ) {
		return;
	}
	$done = true;
	// Önceki sayfanın görüntüsündeki tema sınıfı eskimiş olabilir (tema bu arada değişti): <head>'de belirlenmiş olan güncel tema uygulanır.
	$light = function_exists( 'flx_ayar' ) && 'off' === flx_ayar( 'dark_mode' );
	$dark  = is_admin()
		? "de.classList.contains('flxa-dark')"
		: "de.hasAttribute('data-flxfw-theme')?de.classList.contains('flxfw-dark'):" . ( $light ? 'false' : "!!(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches)" );
	echo "<script id=\"flxai-early\">(function(){try{var de=document.documentElement;var s=JSON.parse(sessionStorage.getItem('flxai-snap')||'null');if(!s||!s.html||!s.css||document.getElementById('flxai-host')||!document.body.attachShadow)return;var h=document.createElement('div');h.id='flxai-host';h.className=s.cls||'';h.classList.toggle('dark',{$dark});h.setAttribute('data-nosnippet','');h.setAttribute('data-early','1');document.body.appendChild(h);var r=h.attachShadow({mode:'open'}),st=document.createElement('style');st.textContent=s.css;r.appendChild(st);var w=document.createElement('div');w.innerHTML=s.html;r.appendChild(w);var b=w.querySelector('.body');if(b)b.scrollTop=s.scroll||0;}catch(e){}})();</script>\n";
}

add_action( 'wp_body_open', 'flxai_dock_early', 0 );
function flxai_dock_enqueue() {
	if ( ! flxai_dock_enabled() ) {
		return;
	}
	// The Chat page is its own React screen; the floating chat would be a second copy of it.
	if ( function_exists( 'flxai_flux_view' ) && 'chat' === flxai_flux_view() ) {
		return;
	}
	flxai_chat_assets( false );
}

add_action( 'wp_enqueue_scripts', 'flxai_dock_enqueue', 99 );

/* ---------- includes/mcp.php ---------- */

/**
 * Flux SEO 1.4.x ve öncesi kendi MCP sunucusunu taşıyordu. O sürüm kuruluysa sunucuyu o çalıştırır
 * (aynı REST adresi iki kez kaydedilmesin); Flux AI yalnız uyarı gösterir.
 */
function flxai_mcp_legacy() {
	return function_exists( 'flxseo_mcp_handle' );
}

/**
 * Kısa adresin yolu (varsayılan "mcp"). Sitede aynı adlı sayfa varsa filtreyle değiştirilir ya da '' ile kapatılır.
 */
function flxai_mcp_short_path() {
	static $path = null;
	if ( null === $path || ! did_action( 'plugins_loaded' ) ) {
		$path = trim( (string) apply_filters( 'flx_mcp_short_path', 'mcp' ), '/' );
		$path = preg_match( '#^[A-Za-z0-9_\-/]{1,60}$#', $path ) ? $path : '';
	}
	return $path;
}

/** İsteğin site köküne göre yolu, baştaki ve sondaki / olmadan (ör. "mcp", ".well-known/oauth-protected-resource/mcp"). */
function flxai_request_rel_path() {
	$uri  = (string) wp_parse_url( (string) wp_unslash( $_SERVER['REQUEST_URI'] ?? '' ), PHP_URL_PATH ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
	$base = flxai_home_path();
	if ( '' !== $base && 0 === strpos( $uri, $base . '/' ) ) {
		$uri = substr( $uri, strlen( $base ) );
	}
	return trim( rawurldecode( $uri ), '/' );
}

/*
 * site.com/mcp → REST sunucusu. Yeniden yazma kuralı yok (flush gerekmez): istek WordPress'e ulaştığında
 * rest_route verilir, WordPress isteği REST olarak işler. Kimlik aranmadan önce (plugins_loaded) ayarlanır.
 */
add_action(
	'plugins_loaded',
	function () {
		if ( flxai_mcp_legacy() || ! flxai_mcp_is_short_request() ) {
			return;
		}
		$_GET['rest_route']     = '/flx-mcp/v1/mcp';
		$_REQUEST['rest_route'] = '/flx-mcp/v1/mcp';
	},
	0
);

/* .well-known (OAuth keşfi): Flux App'ten önce (init 0) yanıt verir; Flux App kendi uçları için devam eder. */
add_action(
	'init',
	function () {
		$rel = flxai_request_rel_path();
		if ( 0 !== strpos( $rel, '.well-known/oauth-' ) || ! function_exists( 'flxai_oauth_owns' ) ) {
			return;
		}
		$rest = substr( $rel, strlen( '.well-known/' ) );
		if ( ! flxai_oauth_owns( $rest ) ) {
			return;
		}
		header( 'Access-Control-Allow-Origin: *' );
		header( 'Access-Control-Allow-Headers: Authorization, Content-Type, MCP-Protocol-Version' );
		if ( 'OPTIONS' === ( $_SERVER['REQUEST_METHOD'] ?? '' ) ) {
			exit;
		}
		nocache_headers();
		header( 'Content-Type: application/json; charset=utf-8' );
		$data = 0 === strpos( $rest, 'oauth-authorization-server' )
			? flxai_oauth_metadata()
			: flxai_oauth_resource_metadata( (string) substr( $rest, strlen( 'oauth-protected-resource' ) ) );
		echo wp_json_encode( $data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE );
		exit;
	},
	0
);

add_action(
	'plugins_loaded',
	function () {
		if ( flxai_mcp_legacy() ) {
			return;
		}
		if ( ! function_exists( 'flxseo_mcp_tools' ) ) {
			/** @deprecated Flux AI 0.7.0: flxai_mcp_tools(). */
			function flxseo_mcp_tools() {
				return flxai_mcp_tools();
			}
		}
		if ( ! function_exists( 'flxseo_mcp_call' ) ) {
			/** @deprecated Flux AI 0.7.0: flxai_mcp_call(). */
			function flxseo_mcp_call( $name, $args ) {
				return flxai_mcp_call( $name, $args );
			}
		}
		if ( ! function_exists( 'flxseo_mcp_url' ) ) {
			/** @deprecated Flux AI 0.7.0: flxai_mcp_url(). */
			function flxseo_mcp_url() {
				return flxai_mcp_url();
			}
		}
	},
	1
);

/* ---------- includes/oauth.php ---------- */

add_action(
	'wp_loaded',
	function () {
		if ( ! flxai_oauth_is_authorize_request() ) {
			return;
		}
		flxai_oauth_authorize();
	}
);

function flxai_oauth_is_authorize_request() {
	if ( 'authorize' === ( $_GET['flxai_oauth'] ?? '' ) ) { // phpcs:ignore WordPress.Security.NonceVerification
		return true;
	}
	$short = flxai_mcp_short_path();
	return '' !== $short && $short . '/authorize' === flxai_request_rel_path();
}

/* ---------- includes/preview.php ---------- */

/** İstekteki önizleme imzası geçerliyse içerik kimliği, değilse 0. */
function flxai_preview_request_id() {
	static $id = null;
	if ( null !== $id ) {
		return $id;
	}
	$id  = 0;
	$tok = isset( $_GET['flxai_pv'] ) ? sanitize_text_field( wp_unslash( $_GET['flxai_pv'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
	if ( '' === $tok || false === strpos( $tok, '.' ) ) {
		return $id;
	}
	list( $exp, $sig ) = explode( '.', $tok, 2 );
	$pid = isset( $_GET['page_id'] ) ? (int) $_GET['page_id'] : (int) ( $_GET['p'] ?? 0 ); // phpcs:ignore WordPress.Security.NonceVerification
	if ( $pid && (int) $exp >= time() && hash_equals( flxai_preview_sig( $pid, (int) $exp ), $sig ) ) {
		$id = $pid;
	}
	return $id;
}

/* Ana sorgu taslağı bulursa bellekte "yayımlanmış" gibi gösterilir (veritabanı değişmez). */
add_filter(
	'posts_results',
	function ( $posts, $q ) {
		$pid = flxai_preview_request_id();
		if ( ! $pid || ! $q->is_main_query() || 1 !== count( $posts ) || (int) $posts[0]->ID !== $pid ) {
			return $posts;
		}
		if ( in_array( $posts[0]->post_status, array( 'draft', 'pending', 'future', 'auto-draft' ), true ) ) {
			$posts[0]->post_status = 'publish';
			add_filter( 'wp_robots', 'wp_robots_no_robots' );
			nocache_headers();
			header( 'X-LiteSpeed-Cache-Control: no-cache' );
		}
		return $posts;
	},
	10,
	2
);

/* Taslağın durumu sorgudan önce "publish" değilse WP_Query bulmaz: önizlemede durum koşulu genişler. */
add_action(
	'pre_get_posts',
	function ( $q ) {
		if ( flxai_preview_request_id() && $q->is_main_query() ) {
			$q->set( 'post_status', array( 'publish', 'draft', 'pending', 'future' ) );
		}
	}
);

/* ---------- includes/server-card.php ---------- */

/** Kart yolları (site köküne göre). */
function flxai_server_card_paths() {
	$paths = array( '.well-known/mcp/server-card.json', '.well-known/mcp/server-cards.json', '.well-known/mcp.json' );
	if ( '' !== flxai_mcp_short_path() ) {
		$paths[] = flxai_mcp_short_path() . '/server-card';
	}
	return $paths;
}

/* Kart, Flux App ve diğer .well-known yanıtlarından önce (init 0) verilir. */
add_action(
	'init',
	function () {
		if ( ! in_array( flxai_request_rel_path(), flxai_server_card_paths(), true ) || flxai_mcp_legacy() ) {
			return;
		}
		if ( ! flxai_mcp_enabled() ) {
			// MCP kapalıyken 404 sayfa önbelleğine girmesin: MCP açılınca kart hemen görünsün (LiteSpeed 404'ü saatlerce veriyordu).
			if ( ! defined( 'DONOTCACHEPAGE' ) ) {
				define( 'DONOTCACHEPAGE', true );
			}
			do_action( 'litespeed_control_set_nocache', 'flx-ai server card: MCP off' );
			header( 'X-LiteSpeed-Cache-Control: no-cache' );
			return;
		}
		header( 'Access-Control-Allow-Origin: *' );
		header( 'Access-Control-Allow-Methods: GET, OPTIONS' );
		if ( 'OPTIONS' === ( $_SERVER['REQUEST_METHOD'] ?? '' ) ) {
			exit;
		}
		status_header( 200 );
		header( 'Content-Type: application/json; charset=utf-8' );
		header( 'Cache-Control: public, max-age=3600' );
		header( 'X-Robots-Tag: noindex' );
		echo wp_json_encode( flxai_server_card(), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT );
		exit;
	},
	0
);

/* Ana sayfadan da duyurulur: <link rel="mcp-server-card">. */
add_action(
	'wp_head',
	function () {
		if ( flxai_mcp_enabled() && ! flxai_mcp_legacy() && ( is_front_page() || is_home() ) ) {
			echo '<link rel="mcp-server-card" type="application/json" href="' . esc_url( home_url( '/.well-known/mcp/server-card.json' ) ) . '">' . "\n";
		}
	},
	3
);

/* ---------- includes/tasks.php ---------- */

/** Zamanı gelen görevleri sırayla çalıştırır; süre biterse kalanlar sonraki tetiklemeye kalır. */
function flxai_tasks_tick() {
	global $wpdb;
	update_option( 'flxai_tasks_tick', time(), false );
	if ( ! flxai_setting( 'tasks_enabled', 1 ) ) {
		return;
	}
	$t0  = microtime( true );
	$ids = $wpdb->get_col( $wpdb->prepare( 'SELECT id FROM ' . flxai_table( 'tasks' ) . " WHERE status = 'active' AND ( last_state = 'running' OR ( next_run > 0 AND next_run <= %d ) ) ORDER BY next_run ASC LIMIT 20", time() ) ); // phpcs:ignore
	$did = false;
	foreach ( (array) $ids as $id ) {
		// Bir sohbet adımı ~45 sn sürebilir: ikinci görev yalnız ilk görev hızlı bittiyse aynı istekte başlar.
		if ( $did && ( microtime( true ) - $t0 ) > 10 ) {
			flxai_tasks_spawn( true );
			break;
		}
		$s   = flxai_task_run( (int) $id );
		$did = $did || in_array( $s, array( 'ok', 'approval', 'running', 'error' ), true );
	}
}

/* WP-Cron: 5 dakikada bir (Docker worker'da gerçek cron, paylaşımlı sunucuda istek gelince). */
add_filter(
	'cron_schedules',
	function ( $s ) {
		$s['flxai_5min'] = array(
			'interval' => 5 * MINUTE_IN_SECONDS,
			'display'  => 'Flux AI (5 min)',
		);
		return $s;
	}
);

add_action(
	'init',
	function () {
		if ( ! wp_next_scheduled( 'flxai_tasks_tick' ) ) {
			wp_schedule_event( time() + MINUTE_IN_SECONDS, 'flxai_5min', 'flxai_tasks_tick' );
		}
	},
	20
);

/* Cron gelmese de: zamanı geçmiş görev varsa herhangi bir sayfa isteği bittikten sonra loopback ile tetiklenir. */
add_action(
	'shutdown',
	function () {
		$next = (int) get_option( 'flxai_tasks_next', 0 );
		if ( ! $next || $next > time() || wp_doing_cron() || ( wp_doing_ajax() && 'flxai_tasks_run' === ( $_REQUEST['action'] ?? '' ) ) ) { // phpcs:ignore
			return;
		}
		if ( ! flxai_setting( 'tasks_enabled', 1 ) ) {
			return;
		}
		flxai_tasks_spawn();
	}
);
