<?php
/**
 * Görünüm ayarları (Ayarlar › Yönetim teması › Görünüm): renkler (açık + koyu), yazı tipi, yazı boyutu,
 * köşe yuvarlaklığı, yoğunluk. Hepsi CSS değişkeni olarak <head>'e yazılır; admin.css bu değişkenleri kullanır.
 * Ayrıca hızlı geçiş: menü bağlantılarına önden yükleme (Speculation Rules) ve yumuşak sayfa geçişi.
 */
defined( 'ABSPATH' ) || exit;

add_action( 'admin_footer', 'flxa_fast_nav', 99 );
add_action( 'admin_enqueue_scripts', 'flxa_page_change_styles', PHP_INT_MAX );
add_action( 'admin_head', 'flxa_hold_render', 1 );
add_action( 'admin_print_footer_scripts', 'flxa_hold_render_end', PHP_INT_MAX );

function flxa_theme_defaults() {
	return array(
		'radius'      => 'medium',  // none | small | medium | large
		'font'        => 'figtree', // figtree | system | custom
		'font_custom' => '',
		'font_size'   => 13,        // 13 | 14 | 15
		'density'     => 'comfortable', // comfortable | compact
		'page_width'  => 'normal',  // narrow | normal | wide | full: ekranların ortak en fazla genişliği
		'light'       => array( 'bg' => '', 'side' => '', 'surface' => '', 'text' => '' ),
		'dark'        => array( 'bg' => '', 'side' => '', 'surface' => '', 'text' => '' ),
	);
}

/**
 * Renk alanlarının varsayılanları (ayar ekranında gösterilir; boş = varsayılan).
 *
 * @return array{light: array{bg: string, side: string, surface: string, text: string}, dark: array{bg: string, side: string, surface: string, text: string}}
 */
function flxa_theme_color_defaults() {
	return array(
		'light' => array( 'bg' => '#F3F2EF', 'side' => '#FFFFFF', 'surface' => '#FFFFFF', 'text' => '#16181D' ),
		'dark'  => array( 'bg' => '#101114', 'side' => '#14161A', 'surface' => '#191B20', 'text' => '#E8E8EA' ),
	);
}

/**
 * @return array<string, mixed>
 */
function flxa_theme() {
	$t = flxa_setting( 'theme' );
	$t = is_array( $t ) ? $t : array();
	$d = flxa_theme_defaults();
	$o = wp_parse_args( $t, $d );
	foreach ( array( 'light', 'dark' ) as $m ) {
		$o[ $m ] = wp_parse_args( is_array( $o[ $m ] ) ? $o[ $m ] : array(), $d[ $m ] );
	}
	return $o;
}

/**
 * @param array<string, mixed> $in Raw theme values.
 * @return array<string, mixed>
 */
function flxa_theme_sanitize( array $in ) {
	$d = flxa_theme_defaults();
	$o = array(
		'radius'      => in_array( $in['radius'] ?? '', array( 'none', 'small', 'medium', 'large' ), true ) ? $in['radius'] : $d['radius'],
		'font'        => in_array( $in['font'] ?? '', array( 'figtree', 'system', 'custom' ), true ) ? $in['font'] : $d['font'],
		'font_custom' => trim( preg_replace( '/[^A-Za-z0-9 ,"\'\-]/', '', (string) ( $in['font_custom'] ?? '' ) ) ),
		'font_size'   => in_array( (int) ( $in['font_size'] ?? 0 ), array( 13, 14, 15 ), true ) ? (int) $in['font_size'] : $d['font_size'],
		'density'     => in_array( $in['density'] ?? '', array( 'comfortable', 'compact' ), true ) ? $in['density'] : $d['density'],
		'page_width'  => in_array( $in['page_width'] ?? '', array_keys( flxa_page_widths() ), true ) ? $in['page_width'] : $d['page_width'],
	);
	foreach ( array( 'light', 'dark' ) as $m ) {
		$o[ $m ] = array();
		foreach ( array_keys( $d[ $m ] ) as $k ) {
			$c            = sanitize_hex_color( (string) ( $in[ $m ][ $k ] ?? '' ) );
			$def          = flxa_theme_color_defaults()[ $m ][ $k ];
			$o[ $m ][ $k ] = $c && strtolower( $c ) !== strtolower( $def ) ? $c : '';
		}
	}
	$o['font_custom'] = mb_substr( $o['font_custom'], 0, 120 );
	return $o;
}

/**
 * Ekran genişliği seçenekleri: tüm FluxWP ekranlarının ana panelinin en fazla genişliği (--flx-page-max). Panel ortada
 * durur; pencere daraldıkça önce iki yandaki boşluk azalır, sonra panel daralır (Flux GraphQL ekran kabuğu).
 *
 * @return array<string, string>
 */
function flxa_page_widths() {
	return array(
		'narrow' => '1440px',
		'normal' => '1680px',
		'wide'   => '1920px',
		'full'   => '100%',
	);
}

/** <head>'deki değişkenler. */
function flxa_tokens_css() {
	$t     = flxa_theme();
	$radii = array(
		'none'   => array( 4, 4, 3 ),
		'small'  => array( 8, 6, 5 ),
		'medium' => array( 14, 10, 8 ),
		'large'  => array( 20, 14, 10 ),
	);
	$r     = $radii[ $t['radius'] ] ?? $radii['medium'];
	$font  = '';
	if ( 'system' === $t['font'] ) {
		$font = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen-Sans, Ubuntu, Cantarell, "Helvetica Neue", sans-serif';
	} elseif ( 'custom' === $t['font'] && '' !== $t['font_custom'] ) {
		$font = $t['font_custom'] . ', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
	}
	$vars = array(
		'--flxa-radius'  => $r[0] . 'px',
		'--flxa-r'       => $r[1] . 'px',
		'--flxa-r-sm'    => $r[2] . 'px',
		'--flxa-fs'      => (int) $t['font_size'] . 'px',
		'--flxa-item-h'  => 'compact' === $t['density'] ? '32px' : '38px',
		'--flxa-item-py' => 'compact' === $t['density'] ? '5px' : '8px',
		'--flx-page-max' => flxa_page_widths()[ $t['page_width'] ] ?? '1680px',
	);
	if ( '' !== $font ) {
		$vars['--flxa-font'] = $font;
	}
	$map = array(
		'bg'      => '--flxa-bg',
		'side'    => '--flxa-side',
		'surface' => '--flxa-surface',
		'text'    => '--flxa-text',
	);
	$css = 'html.flxa-html{';
	foreach ( $vars as $k => $v ) {
		$css .= $k . ':' . $v . ';';
	}
	foreach ( $map as $k => $var ) {
		if ( '' !== $t['light'][ $k ] ) {
			$css .= $var . ':' . $t['light'][ $k ] . ';';
		}
	}
	$css .= '}';
	$dark = '';
	foreach ( $map as $k => $var ) {
		if ( '' !== $t['dark'][ $k ] ) {
			$dark .= $var . ':' . $t['dark'][ $k ] . ';';
		}
	}
	if ( '' !== $dark ) {
		$css .= 'html.flxa-html.flxa-dark{' . $dark . '}';
	}
	return wp_strip_all_tags( $css );
}

/**
 * From one page of the panel to the next only the content changes: the side menu and the top bar are the same. The
 * browser keeps the old page on screen until the new one has its menu in its final state (assets/js/admin.js arranges
 * it at the end of the page), so there is no half-built frame in between. Only on the way from another page of
 * wp-admin: a first visit has nothing to keep and paints as soon as it can.
 */
function flxa_page_change_styles(): void {
	if ( flxa_shell_on() ) {
		wp_dequeue_style( 'wp-view-transitions-admin' ); // Ours is in assets/css/admin.css.
	}
}

function flxa_hold_render(): void {
	if ( flxa_hold_render_on() ) {
		echo '<link rel="expect" href="#flxa-page-end" blocking="render">' . "\n";
	}
}

function flxa_hold_render_end(): void {
	if ( flxa_hold_render_on() ) {
		echo '<div id="flxa-page-end" hidden></div>' . "\n";
	}
}

function flxa_hold_render_on(): bool {
	$from = isset( $_SERVER['HTTP_REFERER'] ) && is_string( $_SERVER['HTTP_REFERER'] ) ? sanitize_url( wp_unslash( $_SERVER['HTTP_REFERER'] ) ) : '';
	return flxa_shell_on() && 0 === strpos( $from, admin_url() );
}

/**
 * Hızlı geçiş (Chrome, Edge): menüde üzerinde durulan WordPress sayfası önden hazırlanır, tıklayınca hemen açılır.
 *
 * - Flux ekranları burada yok: onları gezgin aynı sayfada açar ve kendisi hazırlar (Flux GraphQL, assets/js/screens.js).
 * - WordPress'in listeleme ve ayar sayfaları: imleç kısa süre üzerinde durunca (moderate). Yalnız imleçli cihazlarda;
 *   telefonda tarayıcı ekrandaki bütün bağlantıları hazırlardı.
 * - Başka eklentilerin menüdeki sayfaları: imleç üzerinde durunca yalnız HTML'si alınır (prefetch), betikleri çalışmaz.
 * - Diğer bağlantılar: yalnız basılınca (conservative).
 * - İşlem bağlantıları (nonce, action, silme, çıkış) hariç.
 */
function flxa_fast_nav() {
	if ( ! flxa_shell_on() || ! flxa_setting( 'fast_nav' ) ) {
		return;
	}
	if ( wp_script_is( 'flx-screens', 'enqueued' ) && version_compare( FLXGQL_VERSION, '0.11.0', '<' ) ) {
		return; // That navigator does not mark the links it opens itself; the browser would load them a second time.
	}
	$admin = (string) wp_parse_url( admin_url(), PHP_URL_PATH );
	$safe  = array(
		array( 'not' => array( 'href_matches' => '*admin-ajax.php*' ) ),
		array( 'not' => array( 'href_matches' => '*admin-post.php*' ) ),
		// What is in the query needs the "\\?" in the pattern: without it only the path is compared.
		array( 'not' => array( 'href_matches' => '/*\\?*nonce=*' ) ),
		array( 'not' => array( 'href_matches' => '/*\\?*action=*' ) ),
		array( 'not' => array( 'href_matches' => '/*\\?*logout*' ) ),
		array( 'not' => array( 'href_matches' => '/*\\?*download*' ) ),
		array( 'not' => array( 'selector_matches' => '[target], [download], .submitdelete, .delete a, .trash a, [data-flx-screen]' ) ),
	);
	$rule  = static function ( string $eagerness, array ...$where ) use ( $safe ): array {
		return array(
			array(
				'where'     => array( 'and' => array_merge( $where, $safe ) ),
				'eagerness' => $eagerness,
			),
		);
	};
	$press = (string) wp_json_encode( array( 'prerender' => $rule( 'conservative', array( 'href_matches' => $admin . '*' ) ) ) );
	echo '<script type="speculationrules">' . $press . '</script>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- JSON with escaped slashes.
	$pages = array( 'index.php', 'edit.php', 'edit-comments.php', 'edit-tags.php', 'upload.php', 'plugins.php', 'themes.php', 'users.php', 'profile.php', 'tools.php', 'options-general.php', 'options-writing.php', 'options-reading.php', 'options-discussion.php', 'options-media.php', 'options-permalink.php' );
	$menu  = array( 'selector_matches' => '#adminmenu a' );
	$query = array( 'href_matches' => '/*\\?*page=*' ); // A page a plugin has registered.
	$hover = (string) wp_json_encode(
		array(
			'prerender' => $rule( 'moderate', $menu, array( 'or' => array_map( static fn ( string $p ): array => array( 'href_matches' => $admin . $p . '\\?*' ), $pages ) ), array( 'not' => $query ) ),
			'prefetch'  => $rule( 'moderate', $menu, array( 'href_matches' => $admin . '*' ), $query ),
		)
	);
	echo '<script>if(window.matchMedia&&matchMedia("(hover:hover)").matches&&!(navigator.connection&&navigator.connection.saveData)){var s=document.createElement("script");s.type="speculationrules";s.textContent=' . wp_json_encode( $hover, JSON_HEX_TAG | JSON_HEX_AMP ) . ';document.body.appendChild(s)}</script>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- JSON, < and & hex-escaped.
}
