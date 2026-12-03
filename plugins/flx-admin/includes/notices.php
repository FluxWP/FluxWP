<?php
/**
 * Bildirim merkezi: sayfanın üstüne basılan yönetim uyarıları (admin_notices) sayfada değil, üst çubuktaki zil
 * simgesinin açtığı pencerede durur. Sayfa artık "önce uyarılar, sonra ekran" diye parça parça çizilmez.
 *
 * - admin_notices / all_admin_notices çıktısı <template> içine alınır (tarayıcı çizmez, WordPress'in common.js'i
 *   uyarıları başlığın altına taşımaz). Hemen ardından basılan küçük betik uyarı olan öğeleri zil penceresinin
 *   listesine, uyarı olmayanları (düğme, gizli kutu, betik) eski yerine koyar; betikler yeniden çalıştırılır.
 *   Uyarılar gerçek DOM'da kalır: içlerindeki bağlantı, form ve "kapat" düğmeleri çalışır.
 * - Zil rozeti görülmemiş uyarı sayısını gösterir (hata varsa kırmızı). Pencere kaydırılır; "Sayfada aç" bildirimler
 *   sayfasını (admin.php?page=flxa-notices), dişli bildirim ayarlarını (Flux App tarayıcı bildirimi + türler) açar.
 * - Başarı uyarıları ("Ayarlar kaydedildi") ayrıca kısa bir toast olarak da görünür.
 *
 * Filtreler: `flxa_notice_center` (bool, varsayılan true), `flxa_notice_settings_url` (dişlinin gideceği adres
 * Flux App penceresi yoksa).
 */
defined( 'ABSPATH' ) || exit;

/** Bu istekte uyarılar zile toplanır mı. */
function flxa_notices_on() {
	static $on = null;
	if ( null === $on ) {
		$on = flxa_shell_on() && is_admin_bar_showing() && (bool) apply_filters( 'flxa_notice_center', true );
	}
	return $on;
}

add_filter(
	'admin_body_class',
	static function ( $c ) {
		return flxa_notices_on() ? $c . ' flxa-ntc-on' : $c;
	},
	100
);

/** Bildirimler sayfasının adresi. */
function flxa_notices_url() {
	return admin_url( 'admin.php?page=flxa-notices' );
}

<<<<<<< HEAD
/* ---------- Kaynak: her uyarının hangi eklentiden geldiği (eklenti bazlı gizleme için) ---------- */

/** Uyarı kancaları. */
function flxa_notices_hooks() {
	return array( 'network_admin_notices', 'user_admin_notices', 'admin_notices', 'all_admin_notices' );
}

/**
 * Bir geri çağrının kaynağı: array( slug, ad ). Eklenti klasörü, mu-plugin, tema ya da WordPress.
 *
 * @param mixed $cb Callback.
 * @return array{0:string,1:string}
 */
function flxa_notices_source( $cb ) {
	try {
		if ( is_string( $cb ) && false !== strpos( $cb, '::' ) ) {
			$cb = explode( '::', $cb, 2 );
		}
		if ( is_array( $cb ) && 2 === count( $cb ) ) {
			$ref = new ReflectionMethod( $cb[0], (string) $cb[1] );
		} elseif ( $cb instanceof Closure || is_string( $cb ) ) {
			$ref = new ReflectionFunction( $cb );
		} elseif ( is_object( $cb ) && method_exists( $cb, '__invoke' ) ) {
			$ref = new ReflectionMethod( $cb, '__invoke' );
		} else {
			return array( '', '' );
		}
		$file = wp_normalize_path( (string) $ref->getFileName() );
	} catch ( \Throwable $e ) {
		return array( '', '' );
	}
	static $names = null;
	$plug = wp_normalize_path( WP_PLUGIN_DIR ) . '/';
	if ( 0 === strpos( $file, $plug ) ) {
		$dir = strtok( substr( $file, strlen( $plug ) ), '/' );
		if ( null === $names ) {
			$names = array();
			if ( ! function_exists( 'get_plugins' ) ) {
				require_once ABSPATH . 'wp-admin/includes/plugin.php';
			}
			foreach ( get_plugins() as $f => $d ) {
				$names[ dirname( $f ) ] = (string) ( $d['Name'] ?? '' );
			}
		}
		return array( sanitize_key( (string) $dir ), '' !== ( $names[ $dir ] ?? '' ) ? $names[ $dir ] : (string) $dir );
	}
	if ( defined( 'WPMU_PLUGIN_DIR' ) && 0 === strpos( $file, wp_normalize_path( WPMU_PLUGIN_DIR ) . '/' ) ) {
		return array( 'mu-plugins', __( 'Must-use plugins', 'flx-admin' ) );
	}
	if ( 0 === strpos( $file, wp_normalize_path( get_theme_root() ) . '/' ) ) {
		return array( 'theme', __( 'Theme', 'flx-admin' ) );
	}
	return array( 'wordpress', 'WordPress' );
}

/**
 * Uyarı kancalarındaki her geri çağrıyı, çıktısının önüne kaynak işareti (<!--flxa-src:slug|ad-->) basan bir
 * sarmalayıcıyla değiştirir. Anahtarlar aynı kalır: remove_action() / has_action() çalışmaya devam eder.
 */
function flxa_notices_tag_sources() {
	global $wp_filter;
	if ( ! flxa_notices_on() ) {
		return;
	}
	foreach ( flxa_notices_hooks() as $hook ) {
		if ( empty( $wp_filter[ $hook ] ) || ! ( $wp_filter[ $hook ] instanceof WP_Hook ) ) {
			continue;
		}
		foreach ( $wp_filter[ $hook ]->callbacks as $prio => $list ) {
			foreach ( $list as $key => $item ) {
				$fn = $item['function'] ?? null;
				if ( in_array( $fn, array( 'flxa_notices_open', 'flxa_notices_close' ), true ) || ! is_callable( $fn ) ) {
					continue;
				}
				list( $slug, $name ) = flxa_notices_source( $fn );
				if ( '' === $slug ) {
					continue;
				}
				$mark = '<!--flxa-src:' . $slug . '|' . str_replace( array( '--', '|' ), array( '- -', '/' ), wp_strip_all_tags( $name ) ) . '-->';
				$wp_filter[ $hook ]->callbacks[ $prio ][ $key ]['function'] = static function ( ...$args ) use ( $fn, $mark ) {
					echo $mark; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- an HTML comment with a sanitized slug and stripped name.
					$r = call_user_func_array( $fn, $args );
					echo '<!--flxa-src:-->'; // Ends the source: output of an untagged callback is not credited to this one.
					return $r;
				};
			}
		}
	}
}
add_action( 'in_admin_header', 'flxa_notices_tag_sources', PHP_INT_MAX );

/** Bu kullanıcının gizlediği kaynaklar (slug => ad). */
function flxa_notices_muted( $user_id = 0 ) {
	$m = get_user_meta( $user_id ? $user_id : get_current_user_id(), 'flxa_ntc_muted', true );
	return is_array( $m ) ? $m : array();
}

/** Kaynağı gizle / göster (admin-ajax flxa_ntc_mute: src, name, on). */
add_action(
	'wp_ajax_flxa_ntc_mute',
	static function () {
		check_ajax_referer( 'flxa', 'nonce' );
		$src = sanitize_key( wp_unslash( $_POST['src'] ?? '' ) );
		if ( '' === $src ) {
			wp_send_json_error( null, 400 );
		}
		$m = flxa_notices_muted();
		if ( ! empty( $_POST['on'] ) ) {
			$m[ $src ] = mb_substr( sanitize_text_field( wp_unslash( $_POST['name'] ?? $src ) ), 0, 80 );
		} else {
			unset( $m[ $src ] );
		}
		update_user_meta( get_current_user_id(), 'flxa_ntc_muted', array_slice( $m, -100, null, true ) );
		wp_send_json_success( array( 'muted' => (object) $m ) );
	}
);

=======
>>>>>>> 5953abe6e5de38a142260e93c9c5d92f4adf10ee
/* Yakalama: core önce network_/user_/admin_notices, sonra all_admin_notices çalıştırır. */
foreach ( array( 'network_admin_notices', 'user_admin_notices', 'admin_notices' ) as $flxa_hook ) {
	add_action( $flxa_hook, 'flxa_notices_open', PHP_INT_MIN );
}
unset( $flxa_hook );
add_action( 'all_admin_notices', 'flxa_notices_close', PHP_INT_MAX );

function flxa_notices_open() {
	if ( ! flxa_notices_on() || ! empty( $GLOBALS['flxa_ntc_open'] ) || ! empty( $GLOBALS['flxa_ntc_done'] ) ) {
		return;
	}
	$GLOBALS['flxa_ntc_open'] = true;
	ob_start();
}

function flxa_notices_close() {
	if ( empty( $GLOBALS['flxa_ntc_open'] ) ) {
		return;
	}
	$GLOBALS['flxa_ntc_open'] = false;
	$GLOBALS['flxa_ntc_done'] = true;
	$html                     = (string) ob_get_clean();
	echo '<template id="flxa-ntc-src">' . $html . '</template>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- other plugins' own escaped notice output, moved as is.
<<<<<<< HEAD
	// Hemen dağıtılır (ilk boyamadan önce): uyarılar zil listesine, diğer çıktı yerine. <!--flxa-src:slug|ad--> işaretleri kaynağı verir.
=======
	// Hemen dağıtılır (ilk boyamadan önce): uyarılar zil listesine, diğer çıktı yerine.
>>>>>>> 5953abe6e5de38a142260e93c9c5d92f4adf10ee
	$js = <<<'JS'
(function(d){
var t=d.getElementById("flxa-ntc-src"),l=d.getElementById("flxa-ntc-list");
if(!t||!t.content)return;
var S="div.notice,div.error,div.updated,div.update-nag",F="input:not([type=hidden]),select,textarea";
function live(s){var n=d.createElement("script");for(var i=0;i<s.attributes.length;i++)n.setAttribute(s.attributes[i].name,s.attributes[i].value);n.text=s.text;return n;}
function fix(n){if(n.nodeType!==1)return n;if(n.tagName==="SCRIPT")return live(n);var ss=n.querySelectorAll("script");for(var i=0;i<ss.length;i++)ss[i].parentNode.replaceChild(live(ss[i]),ss[i]);return n;}
function hid(n){return n.hidden||/(^|\s)hidden(\s|$)/.test(n.className||"")||/display\s*:\s*none/i.test(n.getAttribute("style")||"");}
function isN(n){if(n.nodeType!==1||n.tagName==="SCRIPT"||n.tagName==="STYLE"||hid(n)||!(n.textContent||"").trim())return false;if(n.matches(S))return true;return !!n.querySelector(S)&&!n.querySelector(F);}
<<<<<<< HEAD
var p=t.parentNode,c=0,src="",nm="";
Array.prototype.slice.call(t.content.childNodes).forEach(function(k){
 if(k.nodeType===8){var m=/^flxa-src:([a-z0-9_-]*)(?:\|(.*))?$/.exec(k.data);if(m){src=m[1];nm=m[2]||"";}return;}
 if(l&&isN(k)){k.classList.add("inline","flxa-ntc");if(src){k.setAttribute("data-flxa-src",src);k.setAttribute("data-flxa-src-name",nm);}l.appendChild(fix(k));c++;}
=======
var p=t.parentNode,c=0;
Array.prototype.slice.call(t.content.childNodes).forEach(function(k){
 if(l&&isN(k)){k.classList.add("inline","flxa-ntc");l.appendChild(fix(k));c++;}
>>>>>>> 5953abe6e5de38a142260e93c9c5d92f4adf10ee
 else if(k.nodeType===1||(k.nodeType===3&&k.textContent.trim())){p.insertBefore(fix(k),t);}
});
p.removeChild(t);d.documentElement.setAttribute("data-flxa-ntc",String(c));
})(document);
JS;
	echo '<script id="flxa-ntc-split">' . $js . '</script>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- static script.
}

/** Zil + pencere (üst çubuğun hemen ardından, uyarılardan önce basılır: liste yerini hazır bulur). */
add_action(
	'admin_bar_menu',
	static function ( $bar ) {
		if ( ! is_admin() || ! flxa_notices_on() ) {
			return;
		}
		$bar->add_node(
			array(
				'id'     => 'flxa-notices',
				'parent' => 'top-secondary',
				'title'  => flxa_icon( 'bell', 18 ) . '<b class="flxa-badge flxa-ntc-badge" hidden></b><span class="screen-reader-text">' . esc_html__( 'Notifications', 'flx-admin' ) . '</span>',
				'href'   => flxa_notices_url(),
				'meta'   => array(
					'class' => 'flxa-ab-btn flxa-ntc-btn',
					'title' => __( 'Notifications', 'flx-admin' ),
				),
			)
		);
	},
	1000
);

add_action(
	'wp_after_admin_bar_render',
	static function () {
		if ( ! is_admin() || ! flxa_notices_on() ) {
			return;
		}
		$page = flxa_notices_page_is();
		?>
<div id="flxa-ntc" class="flxa-ntc-pop" role="dialog" aria-modal="false" aria-labelledby="flxa-ntc-t" hidden>
	<div class="flxa-ntc-head">
		<strong id="flxa-ntc-t"><?php esc_html_e( 'Notifications', 'flx-admin' ); ?></strong>
		<span class="flxa-ntc-acts">
			<?php if ( ! $page ) : ?>
			<a class="flxa-ntc-act" href="<?php echo esc_url( flxa_notices_url() ); ?>" title="<?php esc_attr_e( 'Open on a page', 'flx-admin' ); ?>"><?php echo flxa_icon( 'external', 16 ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><span><?php esc_html_e( 'Open on page', 'flx-admin' ); ?></span></a>
			<?php endif; ?>
<<<<<<< HEAD
			<button type="button" class="flxa-ntc-act flxa-ntc-set" data-flxa-ntc-settings title="<?php esc_attr_e( 'Notification settings', 'flx-admin' ); ?>" aria-label="<?php esc_attr_e( 'Notification settings', 'flx-admin' ); ?>" hidden><?php echo flxa_icon( 'gear', 16 ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></button>
=======
			<button type="button" class="flxa-ntc-act flxa-ntc-set" data-flxa-ntc-settings data-url="<?php echo esc_url( (string) apply_filters( 'flxa_notice_settings_url', '' ) ); ?>" title="<?php esc_attr_e( 'Notification settings', 'flx-admin' ); ?>" aria-label="<?php esc_attr_e( 'Notification settings', 'flx-admin' ); ?>" hidden><?php echo flxa_icon( 'gear', 16 ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></button>
>>>>>>> 5953abe6e5de38a142260e93c9c5d92f4adf10ee
			<button type="button" class="flxa-ntc-act" data-flxa-ntc-close aria-label="<?php esc_attr_e( 'Close', 'flx-admin' ); ?>"><?php echo flxa_icon( 'x', 16 ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></button>
		</span>
	</div>
	<div id="flxa-ntc-list" class="flxa-ntc-list"></div>
	<p class="flxa-ntc-empty"><?php esc_html_e( 'No notifications right now.', 'flx-admin' ); ?></p>
</div>
		<?php
	}
);

/* Bildirimler sayfası: menüde yok, zilden "Sayfada aç" ile gelinir. Liste zil penceresinin listesidir (aynı öğeler). */
add_action(
	'admin_menu',
	static function () {
		add_submenu_page( '', __( 'Notifications', 'flx-admin' ), __( 'Notifications', 'flx-admin' ), 'read', 'flxa-notices', 'flxa_notices_page' );
	}
);

/** Bu istek bildirimler sayfası mı. */
function flxa_notices_page_is() {
	return is_admin() && isset( $_GET['page'] ) && 'flxa-notices' === $_GET['page']; // phpcs:ignore WordPress.Security.NonceVerification
}

function flxa_notices_page() {
	?>
	<div class="wrap flxa-ntc-wrap">
		<h1><?php esc_html_e( 'Notifications', 'flx-admin' ); ?></h1>
		<p class="description"><?php esc_html_e( 'Warnings and messages of the site and its plugins. They also open from the bell at the top right.', 'flx-admin' ); ?></p>
		<div id="flxa-ntc-page" class="flxa-ntc-page" data-empty="<?php esc_attr_e( 'No notifications right now.', 'flx-admin' ); ?>"></div>
	</div>
	<?php
}
