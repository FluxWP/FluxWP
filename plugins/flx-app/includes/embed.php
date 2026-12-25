<?php
/**
 * Uygulama içi web görünümü (masaüstü ve mobil): uygulama portlanmamış ekranı gömülü web görünümünde açar.
 * Uygulamanın kendi menüsü ve üst çubuğu olduğu için panelin menüsü, üst çubuğu, alt barı, altlığı ve
 * sayfa yükleme çubuğu gizlenir; ön yüzde yönetim çubuğu gösterilmez. Sayfa tüm alanı kullanır.
 *
 * Gömülü görünüm şunlardan biriyle açılır:
 *   - user agent'ta "FLXApp/<sürüm> (mobile|desktop; <marka>; ios|android|macos|windows)"
 *   - oturum devri (POST /flxapp/v1/session, `embed` varsayılan true) sonrası oturum çerezi `flxapp_embed`
 *   - adres parametresi `?flxapp_embed=1` (çerezi de yazar); `?flxapp_embed=0` kapatır
 * Tema: `flxapp_mode=dark|light` çerezi Flux Admin koyu/açık temasını seçer (uygulamanın tema modu).
 * Köprü: sayfa uygulamaya yalnız `{type: title|route|toast|counts|close|dialog, …}` mesajları gönderir (route: `path` + `url`)
 * (ReactNativeWebView, Tauri `flxapp` kanalı ya da `window.parent`); uygulama JS enjekte etmez. Mobil 1.0.2+ `dialog`
 * sorusuna `{type: flxapp:dialog}` ile cevap verir: sitenin onay/uyarı pencereleri telefonun kendi penceresiyle açılır.
 *
 * @flx-lazy admin_body_class, admin_head, login_head, enqueue_block_editor_assets, admin_footer
 */

defined( 'ABSPATH' ) || exit;

function flxapp_set_embed_cookie__lazy( $on ) {
	if ( headers_sent() ) {
		return;
	}
	$path = defined( 'COOKIEPATH' ) && COOKIEPATH ? COOKIEPATH : '/';
	setcookie( FLXAPP_EMBED_COOKIE, $on ? '1' : '', $on ? 0 : time() - YEAR_IN_SECONDS, $path, defined( 'COOKIE_DOMAIN' ) ? (string) COOKIE_DOMAIN : '', is_ssl(), true );
	$_COOKIE[ FLXAPP_EMBED_COOKIE ] = $on ? '1' : '';
}

/** Gömülü görünümün platformu (CSS sınıfı için): mobile | desktop. UA'da yoksa mobile. */
function flxapp_embed_platform__lazy() {
	$a = flxapp_embed_agent();
	return $a && 'desktop' === $a['platform'] ? 'desktop' : 'mobile';
}

/** Uygulamanın tema modu: dark | light | ''. */
function flxapp_embed_mode() {
	$m = sanitize_key( wp_unslash( $_COOKIE['flxapp_mode'] ?? '' ) ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
	return in_array( $m, array( 'dark', 'light' ), true ) ? $m : '';
}

add_filter(
	'admin_body_class',
	function ( $c ) {
		if ( ! flxapp_is_embed() ) {
			return $c;
		}
		$c .= ' flxapp-embed flxapp-embed-' . flxapp_embed_platform();
		return 'dark' === flxapp_embed_mode() ? $c . ' flx-dark' : $c;
	}
);

// Flux Admin'in alt çubuğu uygulamada gizli: ona yer ayıran kurallar (sohbet yüksekliği, kaydet çubukları) çalışmasın.
add_filter( 'admin_body_class', fn( $c ) => flxapp_is_embed() ? str_replace( ' flxa-has-bottom', '', $c ) : $c, 999 );

/**
 * Sayfanın altını kapatan uygulama çubuğunun yüksekliği (px). Mobil 1.0.4+ sayfayı sekme çubuğunun üstünde bitirir (0);
 * daha eski iOS sürümlerinde sayfa sekme çubuğunun altına uzanır: alttaki sabit parçalar (AI düğmesi, alttan açılan
 * menüler, kaydet çubukları) `--flxapp-bottom` kadar yukarı alınır.
 */
function flxapp_embed_bottom() {
	$a = flxapp_embed_agent();
	if ( ! $a || 'mobile' !== $a['platform'] || 'ios' !== $a['os'] ) {
		return 0;
	}
	return version_compare( $a['version'], '1.0.4', '<' ) ? 49 : 0;
}

function flxapp_embed_css() {
	// Seçiciler Flux Admin uygulama modu kurallarından (html body.flxa-appmode …) güçlü olsun diye sınıf iki kez yazılır.
	$b = 'html body.flxapp-embed.flxapp-embed';
	return 'html.wp-toolbar{padding-top:0!important}'
		. ':root{--flxapp-bottom:' . (int) flxapp_embed_bottom() . 'px}'
		. $b . '{--flxa-app-w:0px;--flxa-side-w:0px;--flxa-rail-w:0px;--wp-admin--admin-bar--height:0px}'
		. implode( ',', array_map( fn( $x ) => "$b $x", array( '#wpadminbar', '#adminmenumain', '#adminmenuback', '#adminmenuwrap', '#wpfooter', '#flxa-bottom', '.flxa-resizer', '.flxa-sw', '#screen-meta-links', '#flxa-progress' ) ) ) . '{display:none!important}'
		. "$b #wpcontent{margin-left:0!important}$b #wpbody-content{padding-bottom:24px!important}"
		. "$b #flxg-app,$b #flxc-app,$b #flxst-app{top:0!important;left:0!important;right:0!important;bottom:0!important;width:auto!important;height:auto!important}"
		// Masaüstü: yönetim menüsü gizli olunca içerik kenara yapışmasın; sayfa boşlukları. Tam ekran uygulamalar (kilit sınıfları) ve blok editörü kendi düzenini korur.
		. "html:not(.flx-screen-full):not(.flxg-lock):not(.flxsm-lock):not(.flxst-lock) body.flxapp-embed-desktop.flxapp-embed-desktop:not(.block-editor-page) #wpcontent{box-sizing:border-box;padding-left:clamp(12px,3vw,28px)!important;padding-right:clamp(12px,3vw,28px)!important}"
		. "html:not(.flx-screen-full):not(.flxg-lock):not(.flxsm-lock):not(.flxst-lock) body.flxapp-embed-desktop.flxapp-embed-desktop:not(.block-editor-page) .wrap{margin:16px 0 0!important;max-width:100%}"
		. "$b #wpbody-content{min-width:0;max-width:100%;overflow-x:clip}"
		// Mobil: çentik/ana çubuk boşlukları, tam genişlik, bildirim yığınları dar.
		. "html body.flxapp-embed-mobile #wpcontent{padding-left:max(10px,env(safe-area-inset-left))!important;padding-right:max(10px,env(safe-area-inset-right))!important}"
		. "html body.flxapp-embed-mobile #wpbody-content{padding-bottom:calc(24px + var(--flxapp-bottom) + env(safe-area-inset-bottom))!important}"
		. "html body.flxapp-embed-mobile .wrap{margin:8px 0 0!important}"
		// Mobil: başlığı uygulamanın kendi üst çubuğu gösterir (köprü ekranın H1'ini iletir); sayfada paket ikonu, başlık
		// ve alt başlık tekrar edilmez. Geri tuşu ve eylem düğmeleri kalır; ikisi de yoksa başlık satırı hiç yer kaplamaz.
		. "html body.flxapp-embed-mobile .flx-page__head>.flx-page__icon,html body.flxapp-embed-mobile .flx-page__head>.flx-page__title{display:none!important}"
		. "html body.flxapp-embed-mobile .flx-page__head:not(:has(>.flx-page__backbtn,>.flx-page__actions)){display:none!important}"
		. "html body.flxapp-embed-mobile .flx-page__head:has(>.flx-page__backbtn){justify-content:space-between}"
		// Gizlenen başlık bölüm ızgarasının ilk satırını boşaltır; panel oraya, sekmelerin üstüne kaymasın.
		. 'html body.flxapp-embed-mobile .flx-sections[data-heading]>.flx-sections__panel{grid-row:4}'
		. "$b .notice,$b div.updated,$b div.error{margin:6px 0!important;padding:4px 10px!important}$b .notice p{margin:4px 0!important}"
		. "$b .notice:nth-of-type(n+3){display:none!important}"
		// Blok editörü: üst çubuk yok, tam ekran.
		. "$b.block-editor-page .interface-interface-skeleton{top:0!important;left:0!important}$b.block-editor-page .edit-post-fullscreen-mode-close{display:none!important}";
}

add_action(
	'admin_head',
	function () {
		if ( ! flxapp_is_embed() ) {
			return;
		}
		echo '<style id="flxapp-embed">' . flxapp_embed_css() . '</style>' . "\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		$mode = flxapp_embed_mode();
		if ( '' !== $mode ) {
			// Flux Admin'in tema anahtarı (FLXA_APPLY_MODE) varsa uygulamanın modunu uygula.
			echo '<script>(function(m){var h=document.documentElement;if(window.FLXA_APPLY_MODE){window.FLXA_APPLY_MODE(m);}else{h.classList.toggle("flxa-dark",m==="dark");}})(' . wp_json_encode( $mode ) . ');</script>' . "\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		}
	},
	99
);

/* Giriş sayfası uygulamada (oturum düştü ya da sınırlı mod): site bağlantıları ve dil seçici yok. */
add_action(
	'login_head',
	function () {
		if ( ! flxapp_is_embed() ) {
			return;
		}
		add_filter( 'login_display_language_dropdown', '__return_false' );
		echo '<style id="flxapp-embed-login">#backtoblog,#nav,.privacy-policy-page-link,.language-switcher{display:none!important}body.login{padding-top:env(safe-area-inset-top)}</style>' . "\n";
	}
);

/* Blok editörü uygulamada tam ekran açılır. */
add_action(
	'enqueue_block_editor_assets',
	function () {
		if ( ! flxapp_is_embed() ) {
			return;
		}
		wp_add_inline_script( 'wp-edit-post', 'wp.domReady(function(){try{var p=wp.data.dispatch("core/preferences");p&&p.set("core/edit-post","fullscreenMode",true);}catch(e){}});' );
	}
);

/**
 * Uygulama sitenin pencerelerini (onay, uyarı, metin isteme, bildirim) telefonun kendi pencereleriyle açabiliyor mu:
 * Flux App mobil 1.0.2+ (UA). Eski sürümler cevap vermez, sayfa kendi penceresini kullanır.
 */
function flxapp_embed_native__lazy() {
	$a = flxapp_embed_agent();
	return $a && 'mobile' === $a['platform'] && version_compare( $a['version'], '1.0.2', '>=' );
}

add_action( 'admin_head', 'flxapp_embed_native_script', 1 );
add_action( 'login_head', 'flxapp_embed_native_script', 1 );

add_action( 'admin_footer', 'flxapp_embed_bridge', 99 );
