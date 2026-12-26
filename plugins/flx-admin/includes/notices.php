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
 *
 * @flx-lazy admin_body_class, in_admin_header, wp_ajax_flxa_ntc_mute, network_admin_notices, user_admin_notices, admin_notices, all_admin_notices, admin_bar_menu, wp_after_admin_bar_render, admin_menu, wp_ajax_flxa_ntc_sync, wp_ajax_flxa_ntc_dismiss, flx_notify, flx_notify_clear
 * @flx-lazy-order 5
 */
defined( 'ABSPATH' ) || exit;

/** Bu istekte uyarılar zile toplanır mı. */
function flxa_notices_on__lazy() {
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
		do_action( 'flx_lazy_load', $hook );
		if ( empty( $wp_filter[ $hook ] ) || ! ( $wp_filter[ $hook ] instanceof WP_Hook ) ) {
			continue;
		}
		foreach ( $wp_filter[ $hook ]->callbacks as $prio => $list ) {
			foreach ( $list as $key => $item ) {
				$fn = $item['function'] ?? null;
				if ( in_array( $fn, array( 'flxa_notices_open', 'flxa_notices_close', 'flxa_notices_close_again' ), true ) || ! is_callable( $fn ) ) {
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
function flxa_notices_muted__lazy( $user_id = 0 ) {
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

add_action( 'all_admin_notices', 'flxa_notices_close', PHP_INT_MAX );
add_action( 'network_admin_notices', 'flxa_notices_close_again', PHP_INT_MAX );
add_action( 'user_admin_notices', 'flxa_notices_close_again', PHP_INT_MAX );
add_action( 'admin_notices', 'flxa_notices_close_again', PHP_INT_MAX );

/*
 * 3.1.2: some plugins run do_action( 'admin_notices' ) once more on their own; those notices used to land on the page,
 * next to the same ones in the bell. A later run is captured by itself (open at its start, close at its end) and a
 * notice the bell already has is dropped.
 */
function flxa_notices_open__lazy() {
	if ( ! flxa_notices_on() || ! empty( $GLOBALS['flxa_ntc_open'] ) ) {
		return;
	}
	$GLOBALS['flxa_ntc_open'] = true;
	ob_start();
}

/** End of a later run of a notice hook. The first one ends with all_admin_notices. */
function flxa_notices_close_again() {
	if ( ! empty( $GLOBALS['flxa_ntc_done'] ) ) {
		flxa_notices_close();
	}
}

function flxa_notices_close() {
	if ( empty( $GLOBALS['flxa_ntc_open'] ) ) {
		return;
	}
	$GLOBALS['flxa_ntc_open'] = false;
	$html                     = (string) ob_get_clean();
	if ( ! empty( $GLOBALS['flxa_ntc_done'] ) && '' === trim( (string) preg_replace( '/<!--.*?-->/s', '', $html ) ) ) {
		return;
	}
	$GLOBALS['flxa_ntc_done'] = true;
	echo '<template id="flxa-ntc-src">' . $html . '</template>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- other plugins' own escaped notice output, moved as is.
	// Hemen dağıtılır (ilk boyamadan önce): uyarılar zil listesine, diğer çıktı yerine. <!--flxa-src:slug|ad--> işaretleri kaynağı verir.
	$js = <<<'JS'
(function(d){
var t=d.getElementById("flxa-ntc-src"),l=d.getElementById("flxa-ntc-list");
if(!t||!t.content)return;
var S="div.notice,div.error,div.updated,div.update-nag",F="input:not([type=hidden]),select,textarea";
function live(s){var n=d.createElement("script");for(var i=0;i<s.attributes.length;i++)n.setAttribute(s.attributes[i].name,s.attributes[i].value);n.text=s.text;return n;}
function fix(n){if(n.nodeType!==1)return n;if(n.tagName==="SCRIPT")return live(n);var ss=n.querySelectorAll("script");for(var i=0;i<ss.length;i++)ss[i].parentNode.replaceChild(live(ss[i]),ss[i]);return n;}
function hid(n){return n.hidden||/(^|\s)hidden(\s|$)/.test(n.className||"")||/display\s*:\s*none/i.test(n.getAttribute("style")||"");}
function isN(n){if(n.nodeType!==1||n.tagName==="SCRIPT"||n.tagName==="STYLE"||hid(n)||!(n.textContent||"").trim())return false;if(n.matches(S))return true;return !!n.querySelector(S)&&!n.querySelector(F);}
var p=t.parentNode,c=+d.documentElement.getAttribute("data-flxa-ntc")||0,src="",nm="",had={};
function tx(n){return (n.textContent||"").replace(/\s+/g," ").trim();}
if(l)Array.prototype.slice.call(l.children).forEach(function(n){had[tx(n)]=1;});
Array.prototype.slice.call(t.content.childNodes).forEach(function(k){
 if(k.nodeType===8){var m=/^flxa-src:([a-z0-9_-]*)(?:\|(.*))?$/.exec(k.data);if(m){src=m[1];nm=m[2]||"";}return;}
 if(l&&isN(k)){if(had[tx(k)])return;had[tx(k)]=1;k.classList.add("inline","flxa-ntc");if(src){k.setAttribute("data-flxa-src",src);k.setAttribute("data-flxa-src-name",nm);}l.appendChild(fix(k));c++;}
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
			<button type="button" class="flxa-ntc-act flxa-ntc-set" data-flxa-ntc-settings title="<?php esc_attr_e( 'Notification settings', 'flx-admin' ); ?>" aria-label="<?php esc_attr_e( 'Notification settings', 'flx-admin' ); ?>" hidden><?php echo flxa_icon( 'gear', 16 ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></button>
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

/* ---------- Kalıcı bildirimler: sayfadan bağımsız birikme ---------- */

/*
 * WordPress'in sayfadan bağımsız bir bildirim sistemi yoktur: admin_notices her istekte, o sayfayı açan kod ne
 * basarsa odur. Zil bu yüzden gördüğü uyarıları kullanıcı başına saklar (user meta flxa_ntc_store):
 * - Bir sayfada görülen uyarı başka sayfaya geçince zilde kalır (sayfa adı + "sayfaya git" bağlantısıyla).
 * - Uyarı, görüldüğü sayfa tekrar açıldığında artık basılmıyorsa (eklenti sorunu çözüldü) zilden düşer;
 *   14 gün hiç görülmezse de düşer. X ile kapatılan uyarı silinir.
 * - Başarı uyarıları ("Kaydedildi") tek seferliktir, saklanmaz.
 * İstek başına ek AJAX yoktur: tarayıcı yalnız bu sayfanın uyarı kümesi kayıttakinden farklıysa eşitler.
 *
 * Eklentiler uyarı basmak yerine doğrudan zile bildirim ekleyebilir (sayfadan bağımsız, tüm yöneticilere):
 *   do_action( 'flx_notify', array( 'id' => 'flx-mail-wa-down', 'title' => '…', 'message' => '…',
 *       'type' => 'error|warning|info|success', 'url' => admin_url( '…' ), 'source' => 'flx-mail',
 *       'source_name' => 'Flux Mail', 'cap' => 'manage_options', 'users' => array() ) );
 *   do_action( 'flx_notify_clear', 'flx-mail-wa-down' );   // sorun çözülünce
 * Aynı id ile yeniden çağrı bildirimi günceller; içerik değişirse kapatmış kullanıcıya yeniden görünür.
 */

const FLXA_NTC_KEEP = 14 * DAY_IN_SECONDS;

/** Saklanan sayfa uyarıları (id => kayıt). */
function flxa_notices_store( $user_id = 0 ) {
	$s = get_user_meta( $user_id ? $user_id : get_current_user_id(), 'flxa_ntc_store', true );
	return is_array( $s ) ? $s : array();
}

function flxa_notices_store_save( array $s ) {
	$now = time();
	$s   = array_filter(
		$s,
		static function ( $r ) use ( $now ) {
			return is_array( $r ) && ! empty( $r['p'] ) && $now - (int) ( $r['l'] ?? 0 ) < FLXA_NTC_KEEP;
		}
	);
	uasort(
		$s,
		static function ( $a, $b ) {
			return (int) $b['l'] <=> (int) $a['l'];
		}
	);
	update_user_meta( get_current_user_id(), 'flxa_ntc_store', array_slice( $s, 0, 50, true ) );
}

/** Bu isteğin sayfası: anahtar (ekran id), wp-admin'e göre adres, başlık. */
function flxa_notices_here() {
	$scr = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
	$uri = isset( $_SERVER['REQUEST_URI'] ) ? (string) wp_unslash( $_SERVER['REQUEST_URI'] ) : ''; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- reduced to a wp-admin relative path below.
	$uri = remove_query_arg( array( '_wpnonce', 'message', 'updated', 'settings-updated', 'activate', 'deactivate', 'error' ), $uri );
	$title = function_exists( 'get_admin_page_title' ) ? wp_strip_all_tags( (string) get_admin_page_title() ) : '';
	return array(
		'k' => $scr ? sanitize_key( $scr->id ) : '',
		'u' => flxa_notices_rel( $uri ),
		't' => html_entity_decode( $title, ENT_QUOTES, 'UTF-8' ),
	);
}

/** Bir adresi wp-admin'e göre göreli yapar (ör. "admin.php?page=x"); wp-admin dışıysa boş. */
function flxa_notices_rel( $u ) {
	$u    = (string) $u;
	$path = (string) wp_parse_url( admin_url( '/' ), PHP_URL_PATH );
	$p    = strpos( $u, $path );
	if ( false === $p ) {
		return '';
	}
	$rel = ltrim( substr( $u, $p + strlen( $path ) ), '/' );
	return preg_match( '~^[a-z0-9_.-]*\.php(\?[^#<>"\'\s]*)?$~i', $rel ) ? $rel : '';
}

/** Tarayıcıya gidecek kayıtlar: sayfa uyarıları + flx_notify bildirimleri (kapatılmamış, gizlenmemiş). */
function flxa_notices_boot__lazy() {
	$here  = flxa_notices_here();
	$items = array();
	foreach ( flxa_notices_store() as $id => $r ) {
		$pg = (array) ( $r['p'] ?? array() );
		$at = $pg[ $here['k'] ] ?? reset( $pg );
		$items[] = array(
			'id'   => (string) $id,
			'src'  => (string) ( $r['s'] ?? '' ),
			'name' => (string) ( $r['n'] ?? '' ),
			'type' => (string) ( $r['t'] ?? 'info' ),
			'html' => (string) ( $r['h'] ?? '' ),
			'on'   => array_keys( $pg ),
			'url'  => is_array( $at ) && '' !== ( $at['u'] ?? '' ) ? admin_url( $at['u'] ) : '',
			'page' => is_array( $at ) ? (string) ( $at['t'] ?? '' ) : '',
			'last' => (int) ( $r['l'] ?? 0 ),
		);
	}
	foreach ( flxa_notify_for_user() as $id => $r ) {
		$items[] = array(
			'id'   => 'app-' . $id,
			'app'  => $id,
			'src'  => (string) $r['source'],
			'name' => (string) $r['source_name'],
			'type' => (string) $r['type'],
			'html' => flxa_notify_html( $r ),
			'on'   => array(),
			'url'  => (string) $r['url'],
			'page' => '',
			'last' => (int) $r['t'],
		);
	}
	return array(
		'here'  => $here,
		'items' => $items,
	);
}

/** Bu sayfanın uyarılarını kayda eşitler (admin-ajax flxa_ntc_sync: k, u, t, items JSON). */
add_action(
	'wp_ajax_flxa_ntc_sync',
	static function () {
		check_ajax_referer( 'flxa', 'nonce' );
		$k = sanitize_key( wp_unslash( $_POST['k'] ?? '' ) );
		if ( '' === $k ) {
			wp_send_json_error( null, 400 );
		}
		$u    = flxa_notices_rel( admin_url( sanitize_text_field( wp_unslash( $_POST['u'] ?? '' ) ) ) );
		$t    = mb_substr( sanitize_text_field( wp_unslash( $_POST['t'] ?? '' ) ), 0, 80 );
		$raw  = json_decode( (string) wp_unslash( $_POST['items'] ?? '[]' ), true ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- each field is sanitized below.
		$live = array();
		foreach ( array_slice( is_array( $raw ) ? $raw : array(), 0, 30 ) as $it ) {
			$id = is_array( $it ) ? preg_replace( '/[^a-z0-9]/', '', strtolower( (string) ( $it['id'] ?? '' ) ) ) : '';
			if ( '' === $id || strlen( $id ) > 16 ) {
				continue;
			}
			$type = (string) ( $it['type'] ?? 'info' );
			$live[ $id ] = array(
				's' => sanitize_key( (string) ( $it['src'] ?? '' ) ),
				'n' => mb_substr( sanitize_text_field( (string) ( $it['name'] ?? '' ) ), 0, 80 ),
				't' => in_array( $type, array( 'error', 'warning', 'info' ), true ) ? $type : 'info',
				'h' => mb_substr( wp_kses_post( (string) ( $it['html'] ?? '' ) ), 0, 4000 ),
			);
		}
		$s   = flxa_notices_store();
		$now = time();
		// Bu sayfada kayıtlı olup artık basılmayan uyarı bu sayfadan düşer.
		foreach ( $s as $id => $r ) {
			if ( isset( $r['p'][ $k ] ) && ! isset( $live[ $id ] ) ) {
				unset( $s[ $id ]['p'][ $k ] );
			}
		}
		foreach ( $live as $id => $r ) {
			$old      = $s[ $id ] ?? array();
			$s[ $id ] = $r + array(
				'f' => (int) ( $old['f'] ?? $now ),
				'l' => $now,
				'p' => (array) ( $old['p'] ?? array() ),
			);
			$s[ $id ]['l']       = $now;
			$s[ $id ]['p'][ $k ] = array(
				'u' => $u,
				't' => $t,
			);
		}
		flxa_notices_store_save( $s );
		wp_send_json_success();
	}
);

/** Zilden kapat (admin-ajax flxa_ntc_dismiss: id; "app-<id>" flx_notify bildirimidir). */
add_action(
	'wp_ajax_flxa_ntc_dismiss',
	static function () {
		check_ajax_referer( 'flxa', 'nonce' );
		$id = sanitize_key( wp_unslash( $_POST['id'] ?? '' ) );
		if ( 0 === strpos( $id, 'app-' ) ) {
			$app = substr( $id, 4 );
			$all = flxa_notify_all();
			if ( isset( $all[ $app ] ) ) {
				$off         = get_user_meta( get_current_user_id(), 'flxa_ntc_off', true );
				$off         = is_array( $off ) ? $off : array();
				$off[ $app ] = (int) $all[ $app ]['t'];
				update_user_meta( get_current_user_id(), 'flxa_ntc_off', array_slice( $off, -200, null, true ) );
			}
		} else {
			$s = flxa_notices_store();
			unset( $s[ $id ] );
			flxa_notices_store_save( $s );
		}
		wp_send_json_success();
	}
);

/* ---------- flx_notify: eklentilerin doğrudan zile bildirim eklemesi ---------- */

/** Tüm flx_notify bildirimleri (id => kayıt). */
function flxa_notify_all() {
	$a = get_option( 'flxa_ntc_app', array() );
	return is_array( $a ) ? $a : array();
}

/**
 * Bildirim ekler ya da günceller.
 *
 * @param array<string,mixed> $a id, title, message, type (error|warning|info|success), url, source, source_name, cap, users.
 * @return string Bildirim id'si ('' geçersizse).
 */
function flxa_notify( array $a ) {
	$id = sanitize_key( (string) ( $a['id'] ?? '' ) );
	$ms = trim( wp_kses_post( (string) ( $a['message'] ?? '' ) ) );
	$ti = sanitize_text_field( (string) ( $a['title'] ?? '' ) );
	if ( '' === $ms && '' === $ti ) {
		return '';
	}
	if ( '' === $id ) {
		$id = substr( md5( $ti . '|' . $ms ), 0, 12 );
	}
	$type = (string) ( $a['type'] ?? 'info' );
	$r    = array(
		'title'       => mb_substr( $ti, 0, 120 ),
		'message'     => mb_substr( $ms, 0, 2000 ),
		'type'        => in_array( $type, array( 'error', 'warning', 'info', 'success' ), true ) ? $type : 'info',
		'url'         => esc_url_raw( (string) ( $a['url'] ?? '' ) ),
		'source'      => sanitize_key( (string) ( $a['source'] ?? '' ) ),
		'source_name' => mb_substr( sanitize_text_field( (string) ( $a['source_name'] ?? '' ) ), 0, 80 ),
		'cap'         => sanitize_key( (string) ( $a['cap'] ?? 'manage_options' ) ),
		'users'       => array_values( array_filter( array_map( 'absint', (array) ( $a['users'] ?? array() ) ) ) ),
	);
	$all = flxa_notify_all();
	$old = $all[ $id ] ?? null;
	$same = is_array( $old ) && array_diff_key( $old, array( 't' => 1 ) ) == $r; // phpcs:ignore Universal.Operators.StrictComparisons -- array equality.
	if ( $same ) {
		return $id; // Değişmedi: yazma yok, kapatanlara yeniden çıkmaz.
	}
	$r['t'] = time();
	unset( $all[ $id ] );
	$all[ $id ] = $r;
	update_option( 'flxa_ntc_app', array_slice( $all, -100, null, true ), false );
	return $id;
}
add_action(
	'flx_notify',
	static function ( $a ) {
		flxa_notify( is_array( $a ) ? $a : array() );
	}
);

/** Bildirimi kaldırır (sorun çözüldü). */
function flxa_notify_clear( $id ) {
	$id  = sanitize_key( (string) $id );
	$all = flxa_notify_all();
	if ( isset( $all[ $id ] ) ) {
		unset( $all[ $id ] );
		update_option( 'flxa_ntc_app', $all, false );
	}
}
add_action( 'flx_notify_clear', 'flxa_notify_clear' );

/** Bu kullanıcının görmesi gereken flx_notify bildirimleri. */
function flxa_notify_for_user() {
	$uid = get_current_user_id();
	$off = get_user_meta( $uid, 'flxa_ntc_off', true );
	$off = is_array( $off ) ? $off : array();
	$out = array();
	foreach ( flxa_notify_all() as $id => $r ) {
		if ( ! is_array( $r ) || ( isset( $off[ $id ] ) && (int) $off[ $id ] >= (int) $r['t'] ) ) {
			continue;
		}
		if ( ! empty( $r['users'] ) ? ! in_array( $uid, (array) $r['users'], true ) : ! current_user_can( '' !== $r['cap'] ? $r['cap'] : 'manage_options' ) ) {
			continue;
		}
		$out[ $id ] = $r;
	}
	return array_reverse( $out, true );
}

/** flx_notify kaydının kart içeriği (WordPress uyarısı biçiminde). */
function flxa_notify_html( array $r ) {
	$h = '';
	if ( '' !== $r['title'] ) {
		$h .= '<p><strong>' . esc_html( $r['title'] ) . '</strong></p>';
	}
	if ( '' !== $r['message'] ) {
		$h .= wpautop( $r['message'] );
	}
	return $h;
}
