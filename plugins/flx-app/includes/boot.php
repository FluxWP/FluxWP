<?php
/**
 * What has to be in place on every request: hooks that always fire and the small functions behind them.
 * The files named below hold the rest and load when they are needed (tools/lazy).
 *
 * @package flx-app
 */

defined( 'ABSPATH' ) || exit;

/* ---------- includes/bootstrap.php ---------- */

foreach ( array( 'update_option_flxapp_settings', 'update_option_flxapp_app', 'update_option_flx_profile', 'activated_plugin', 'deactivated_plugin', 'switch_theme', 'update_option_blogname', 'update_option_site_icon' ) as $flxapp_hook ) {
	add_action( $flxapp_hook, 'flxapp_bootstrap_flush' );
}

/* ---------- includes/embed.php ---------- */

const FLXAPP_EMBED_COOKIE = 'flxapp_embed';
/** UA'daki uygulama bilgisi: { version, platform: mobile|desktop|'', brand, os } ya da null. */
function flxapp_embed_agent() {
	$ua = isset( $_SERVER['HTTP_USER_AGENT'] ) ? (string) $_SERVER['HTTP_USER_AGENT'] : ''; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
	if ( ! preg_match( '#FLXApp/([0-9][0-9A-Za-z.\-]*)(?:\s*\(([^)]*)\))?#', $ua, $m ) ) {
		return null;
	}
	$parts = array_map( 'trim', explode( ';', (string) ( $m[2] ?? '' ) ) );
	$pf    = in_array( $parts[0], array( 'mobile', 'desktop' ), true ) ? $parts[0] : '';
	return array(
		'version'  => $m[1],
		'platform' => $pf,
		'brand'    => sanitize_key( $parts[1] ?? '' ),
		'os'       => sanitize_key( $parts[2] ?? '' ),
	);
}

function flxapp_is_embed() {
	static $on = null;
	if ( null !== $on ) {
		return $on;
	}
	$q = isset( $_GET['flxapp_embed'] ) ? sanitize_key( wp_unslash( $_GET['flxapp_embed'] ) ) : null; // phpcs:ignore WordPress.Security.NonceVerification
	if ( null !== $q ) {
		flxapp_set_embed_cookie( '1' === $q );
		$on = '1' === $q;
		return $on;
	}
	$on = null !== flxapp_embed_agent() || '1' === ( $_COOKIE[ FLXAPP_EMBED_COOKIE ] ?? '' );
	return $on;
}

/* Parametre/çerez kararı çıktı başlamadan verilsin. */
add_action(
	'init',
	function () {
		if ( isset( $_GET['flxapp_embed'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification
			flxapp_is_embed();
		}
	},
	0
);

/* Ön yüz (Hesabım, bağış sayfası vb.) uygulamada açılınca yönetim çubuğu yok. */
add_filter(
	'show_admin_bar',
	function ( $show ) {
		return flxapp_is_embed() && flxapp_opt( 'embed_front' ) ? false : $show;
	},
	99
);

add_filter(
	'body_class',
	function ( $c ) {
		if ( flxapp_is_embed() ) {
			$c[] = 'flxapp-embed';
			$c[] = 'flxapp-embed-' . flxapp_embed_platform();
		}
		return $c;
	}
);

/** Yerel pencere köprüsü (assets/embed-native.js): sayfanın başında, pencereler açılmadan önce. */
function flxapp_embed_native_script() {
	if ( ! flxapp_is_embed() || ! flxapp_embed_native() ) {
		return;
	}
	$js = (string) file_get_contents( FLXAPP_DIR . 'assets/embed-native.js' ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
	// Uygulamanın bildiği pencere türleri: mobil 1.0.5+ aranabilir seçiciyi (Select) kendi listesiyle açar.
	$a    = flxapp_embed_agent();
	$caps = array( 'select' => $a && version_compare( $a['version'], '1.0.5', '>=' ) );
	echo '<script id="flxapp-native">window.FLXAppCaps=' . wp_json_encode( $caps ) . ';' . $js . '</script>' . "\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
}

add_action( 'wp_head', 'flxapp_embed_native_script', 1 );
/** Köprü betiği: başlık, adres ve başarı bildirimini uygulamaya iletir (yalnız beyaz listeli türler). */
function flxapp_embed_bridge() {
	if ( ! flxapp_is_embed() ) {
		return;
	}
	$js = '(function(w,d){function s(m){m.v=1;var j=JSON.stringify(m);try{if(w.ReactNativeWebView){w.ReactNativeWebView.postMessage(j);}else if(w.__TAURI_INTERNALS__&&w.__TAURI_INTERNALS__.invoke){w.__TAURI_INTERNALS__.invoke("plugin:event|emit",{event:"flxapp://bridge",payload:m});}else if(w.parent&&w.parent!==w){w.parent.postMessage(m,"*");}}catch(e){}}'
		// Başlık: ekranın kendi başlığı (ortak ekran kabuğunun H1'i: kayıt adı, alt sayfa) yoksa sekme başlığı. Ekran
		// içinde sayfa değişince (React) H1 de değişir: gövde değişiklikleri seyrek (250 ms) yoklanır.
		. 'var t="",q=0;function title(){q=0;var h=d.querySelector(".flx-page__title h1"),n=((h&&h.textContent)||"").replace(/\s+/g," ").trim()||(d.title||"").split(/ [‹|\u2039\u2014-] /)[0].trim();if(n&&n!==t){t=n.slice(0,120);s({type:"title",title:t});}}'
		. 's({type:"route",path:w.location.pathname+w.location.search,url:w.location.href});title();if(w.MutationObserver){var el=d.querySelector("title");if(el){new MutationObserver(title).observe(el,{childList:true});}if(d.body){new MutationObserver(function(){if(!q){q=setTimeout(title,250);}}).observe(d.body,{childList:true,subtree:true,characterData:true});}}'
		. 'var ok=d.querySelector(".notice-success p, #message.updated p");if(ok){s({type:"toast",text:ok.textContent.trim().slice(0,200),tone:"success"});}'
		. 'w.FLXAppBridge={send:function(type,data){if(["title","route","toast","close","counts"].indexOf(type)>-1){var m=data||{};m.type=type;s(m);}}};'
		. '})(window,document);';
	echo '<script id="flxapp-bridge">' . $js . '</script>' . "\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
}

add_action( 'wp_footer', 'flxapp_embed_bridge', 99 );

/* ---------- includes/oauth.php ---------- */

const FLXAPP_SCOPES = array( 'flx', 'mcp', 'offline_access' );
add_action(
	'init',
	function () {
		$uri  = (string) wp_parse_url( (string) wp_unslash( $_SERVER['REQUEST_URI'] ?? '' ), PHP_URL_PATH ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
		$base = untrailingslashit( (string) wp_parse_url( home_url(), PHP_URL_PATH ) );
		if ( '' === $uri || 0 !== strpos( $uri, $base . '/.well-known/oauth-' ) ) {
			return;
		}
		$rest = substr( $uri, strlen( $base . '/.well-known/' ) );
		if ( 'OPTIONS' === ( $_SERVER['REQUEST_METHOD'] ?? '' ) ) {
			header( 'Access-Control-Allow-Origin: *' );
			header( 'Access-Control-Allow-Headers: Authorization, Content-Type, MCP-Protocol-Version' );
			exit;
		}
		if ( 0 === strpos( $rest, 'oauth-authorization-server' ) ) {
			flxapp_json_exit( flxapp_metadata() );
		}
		if ( 0 === strpos( $rest, 'oauth-protected-resource' ) ) {
			$path     = (string) substr( $rest, strlen( 'oauth-protected-resource' ) );
			$resource = '' !== $path && '/' !== $path ? flxapp_issuer() . '/' . ltrim( $path, '/' ) : rest_url( 'flx-mcp/v1/mcp' );
			flxapp_json_exit(
				array(
					'resource'                 => esc_url_raw( $resource ),
					'authorization_servers'    => array( flxapp_issuer() ),
					'bearer_methods_supported' => array( 'header' ),
					'scopes_supported'         => FLXAPP_SCOPES,
					'resource_name'            => get_bloginfo( 'name' ),
				)
			);
		}
	},
	1
);

/* ---------- includes/open.php ---------- */

/** [flxapp_open label="Open in app"]: a button for pages, posts and widgets. */
add_shortcode(
	'flxapp_open',
	function ( $atts ) {
		$a = shortcode_atts( array( 'label' => __( 'Open in app', 'flx-app' ) ), $atts, 'flxapp_open' );
		return '<a class="flxapp-open wp-element-button" href="' . esc_url( flxapp_open_url() ) . '">' . esc_html( $a['label'] ) . '</a>';
	}
);

/* ---------- includes/tokens.php ---------- */

function flxapp_is_rest_request() {
	$uri = (string) wp_unslash( $_SERVER['REQUEST_URI'] ?? '' ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
	return false !== strpos( $uri, '/' . rest_get_url_prefix() . '/' ) || isset( $_GET['rest_route'] ) || flxapp_is_graphql_request(); // phpcs:ignore WordPress.Security.NonceVerification
}

/**
 * GraphQL isteği (Flux GraphQL, `/graphql`). Belirteç ve `X-Flux-Locale` GraphQL'de de REST'teki gibi çalışır:
 * uygulama aynı başlıklarla hem REST hem GraphQL'e gider.
 */
function flxapp_is_graphql_request() {
	return function_exists( 'is_graphql_http_request' ) && is_graphql_http_request();
}

/*
 * Belirteç gelmişse kullanıcıyı yalnız belirteç belirler. İstek aynı zamanda oturum çerezi taşısa da
 * (uygulamanın web görünümü çerez bırakabilir) çerezdeki kullanıcı yok sayılır: geçerli belirteç kendi
 * kullanıcısını açar, geçersiz ya da süresi dolmuş belirteç çerezle kurtarılmaz (0 döner, aşağıda 401).
 * Başka öneklerdeki Bearer (başka eklentilerin JWT'si vb.) bize gelmez, dokunulmaz.
 */
add_filter(
	'determine_current_user',
	function ( $user_id ) {
		if ( ! flxapp_is_rest_request() ) {
			return $user_id;
		}
		$token = flxapp_request_token();
		if ( '' === $token ) {
			return $user_id;
		}
		$row = flxapp_find( $token );
		if ( ! flxapp_is_live( $row ) || 'refresh' === $row['kind'] ) {
			return 0;
		}
		$user = get_userdata( (int) $row['user_id'] );
		if ( ! $user ) {
			return 0;
		}
		// GraphQL reaches everything REST does: like the `flx` REST routes it needs the `flx` scope (an `mcp` only token does not).
		if ( flxapp_is_graphql_request() ) {
			$have = flxapp_token_scopes( $row );
			if ( null !== $have && ! in_array( 'flx', $have, true ) ) {
				$GLOBALS['flxapp_graphql_scope_denied'] = true;
				return 0;
			}
		}
		flxapp_current_token( $row );
		if ( time() - (int) $row['last_used'] > 300 ) {
			global $wpdb;
			$wpdb->update( flxapp_table(), array( 'last_used' => time(), 'last_ip' => flxapp_ip() ), array( 'id' => (int) $row['id'] ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery
			if ( 1 === wp_rand( 1, 50 ) ) {
				flxapp_gc();
			}
		}
		return (int) $user->ID;
	},
	20
);

/* ---------- includes/usage.php ---------- */

const FLXAPP_USAGE_HOOK   = 'flxapp_usage_cleanup';
add_action( FLXAPP_USAGE_HOOK, 'flxapp_usage_cleanup' );

/* ---------- includes/webpush.php ---------- */

add_action(
	'init',
	static function () {
		if ( ! isset( $_GET['flxapp-sw'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification
			return;
		}
		nocache_headers();
		header( 'Content-Type: application/javascript; charset=utf-8' );
		header( 'Service-Worker-Allowed: /' );
		header( 'X-LiteSpeed-Cache-Control: no-cache' );
		header( 'X-Content-Type-Options: nosniff' );
		echo flxapp_webpush_sw(); // phpcs:ignore WordPress.Security.EscapeOutput
		exit;
	},
	0
);

/** Yönetim çubuğunda "Bildirimler": bu tarayıcıyı Web Push'a abone eder ya da çıkarır. Tarayıcı desteklemiyorsa görünmez. */
function flxapp_webpush_bar_visible(): bool {
	return is_user_logged_in() && is_admin_bar_showing() && null !== flxapp_webpush_client_config()
		&& (bool) apply_filters( 'flxapp_webpush_show', current_user_can( 'edit_posts' ) );
}

/** Düğme JS ile açılır (desteklemeyen tarayıcıda gizli kalır). */
function flxapp_webpush_assets(): void {
	if ( ! flxapp_webpush_bar_visible() ) {
		return;
	}
	$cfg = flxapp_webpush_client_config();
	$dep = array();
	if ( function_exists( 'flx_dialog_enqueue' ) && function_exists( 'flx_field_enqueue' ) ) {
		flx_dialog_enqueue();
		flx_field_enqueue();
		$dep = array( 'flx-dialog', 'flx-field' );
	}
	wp_enqueue_style( 'flxapp-webpush', FLXAPP_URL . 'assets/css/webpush.css', $dep, FLXAPP_VERSION );
	wp_enqueue_script( 'flxapp-webpush', FLXAPP_URL . 'assets/js/webpush.js', $dep, FLXAPP_VERSION, true );
	$prefs = flxapp_prefs_out( get_current_user_id() );
	wp_localize_script(
		'flxapp-webpush',
		'flxappWebPush',
		$cfg + array(
			'scope'  => (string) ( wp_parse_url( home_url( '/' ), PHP_URL_PATH ) ?: '/' ),
			'nonce'  => wp_create_nonce( 'wp_rest' ),
			'prefs'  => rest_url( 'flxapp/v1/prefs' ),
			'events' => $prefs['events'],
			'i18n'   => array(
				'off'         => __( 'Notifications', 'flx-app' ),
				'on'          => __( 'Notifications on', 'flx-app' ),
				'blocked'     => __( 'Notifications blocked', 'flx-app' ),
				'turnOn'      => __( 'Get notifications in this browser, also when the site is closed.', 'flx-app' ),
				'turnOff'     => __( 'Stop notifications in this browser.', 'flx-app' ),
				'blockedHelp' => __( 'Notifications are blocked for this site in the browser settings.', 'flx-app' ),
				'failed'      => __( 'Notifications could not be turned on', 'flx-app' ),
				'title'       => __( 'Notifications', 'flx-app' ),
				'thisBrowser' => __( 'This browser', 'flx-app' ),
				'types'       => __( 'Notification types', 'flx-app' ),
				'typesHelp'   => __( 'Applies to all your devices, also the mobile app.', 'flx-app' ),
				'noTypes'     => __( 'No notification types are available yet.', 'flx-app' ),
				'saveFailed'  => __( 'Could not save, try again.', 'flx-app' ),
				'close'       => __( 'Close', 'flx-app' ),
			),
		)
	);
	wp_add_inline_style( 'admin-bar', '#wp-admin-bar-flxapp-webpush[hidden]{display:none!important}#wp-admin-bar-flxapp-webpush .ab-icon:before{top:2px}#wp-admin-bar-flxapp-webpush.flxapp-wp-on .ab-icon:before{color:#72aee6}@media screen and (max-width:782px){#wp-admin-bar-flxapp-webpush{display:block}#wp-admin-bar-flxapp-webpush .ab-label{display:none}}' );
}

add_action( 'wp_enqueue_scripts', 'flxapp_webpush_assets' );
