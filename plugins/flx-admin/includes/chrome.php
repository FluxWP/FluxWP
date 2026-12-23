<?php
/**
 * Panel kabuğu: stiller, tema sınıfı, sol menü başı/sonu, mobil alt bar, komut paleti, üst çubuk düğmeleri,
 * WhatsApp / Görevler ekranlarındaki geçiş düğmesi.
 */
defined( 'ABSPATH' ) || exit;

add_action( 'admin_enqueue_scripts', 'flxa_enqueue', 5 );
add_action( 'admin_head', 'flxa_head', 1 );
add_filter( 'admin_body_class', 'flxa_body_class', 99 );
add_action( 'adminmenu', 'flxa_sidebar_blocks' );
add_action( 'admin_footer', 'flxa_footer' );
add_action( 'admin_bar_menu', 'flxa_admin_bar', 999 );
add_action( 'admin_bar_menu', 'flxa_admin_bar_core_palette', 56 ); // Right after wp_admin_bar_command_palette_menu().
add_filter( 'admin_footer_text', 'flxa_footer_text', 99 );
add_action( 'wp_ajax_flxa_mode', 'flxa_ajax_mode' );
add_filter( 'admin_viewport_meta', 'flxa_viewport', 99 );
add_action( 'admin_xml_ns', 'flxa_hold_paint', 0 );

/**
 * Mobil görünüm: yakınlaştırma kapalı (panel uygulama gibi davranır), viewport-fit=cover ile
 * iPhone alt çizgi / çentik alanı env(safe-area-inset-*) ile doldurulur (alt bar boşluğu her ekranda aynı).
 */
function flxa_viewport( $v ) {
	if ( ! flxa_enabled() ) {
		return $v;
	}
	return 'width=device-width,initial-scale=1.0,maximum-scale=1.0,user-scalable=no,viewport-fit=cover';
}

/**
 * Sayfa geçişinde beyaz ekran olmasın: panel sayfasının HTML'i sunucuda tamamlanınca tek seferde gönderilir.
 * Tarayıcı yeni sayfa gelene kadar eskisini (menüler, üst çubuk, ilerleme çubuğu) gösterir; yarım gelen
 * sayfanın boş içerik alanı hiç çizilmez. admin_xml_ns doctype'tan hemen sonra çalışır; dışa aktarma gibi
 * load-* kancalarında biten istekler etkilenmez. İlerlemeyi satır satır basan ekranlar (güncelleme, içe
 * aktarma) hariç; filtre flxa_hold_paint.
 */
function flxa_hold_paint() {
	global $pagenow;
	if ( ! flxa_enabled() || 'GET' !== ( $_SERVER['REQUEST_METHOD'] ?? '' ) || wp_doing_ajax() ) {
		return;
	}
	$on = ! in_array( $pagenow, array( 'update.php', 'update-core.php', 'import.php' ), true ) && ! isset( $_GET['import'] );
	// Let the browser discover modulepreload links while PHP prepares the screen's initial data.
	if ( function_exists( 'flx_admin_screen_current' ) && '' !== flx_admin_screen_current() ) {
		$on = false;
	}
	if ( apply_filters( 'flxa_hold_paint', $on ) ) {
		ob_start();
	}
}

/** Bu istekte kabuk açık mı (uygulama ekranlarında yalnız geçiş düğmesi). */
function flxa_shell_on() {
	return flxa_enabled() && ( '' === flxa_app_screen() || flxa_app_rail() ) && ! wp_doing_ajax() && ! defined( 'IFRAME_REQUEST' );
}

/**
 * WordPress'in kabuksuz iframe ekranları (eklenti/tema/çeviri güncelleme çıktısı, eklenti "Ayrıntılar" penceresi).
 * Menü yok; yalnız tema rengi (açık/koyu) ve yazı tipi uygulanır (assets/css/iframe.css).
 */
function flxa_iframe_on() {
	return flxa_enabled() && defined( 'IFRAME_REQUEST' ) && ! wp_doing_ajax() && '' === flxa_app_screen();
}

/** WhatsApp / Görevler ekranında menü ikon şeridine daralır, uygulama hemen sağında açılır (geniş ekran). */
function flxa_app_rail() {
	return flxa_enabled() && '' !== flxa_app_screen() && (bool) flxa_setting( 'app_rail' );
}

/**
 * Apps (Chat, Tasks, Studio…) and panel screens can open in the same document: the menu is the same, app mode only
 * turns it into a rail (assets/js/admin.js). Without the rail an app page has no panel shell at all and loads as a page.
 */
function flxa_inline_apps(): bool {
	return flxa_shell_on() && flxa_setting( 'app_rail' ) && flxa_navigator();
}

/** Whether Flux screens open in place from this page (Flux GraphQL): a Flux screen, or WordPress's own dashboard, lists and settings. */
function flxa_navigator(): bool {
	if ( function_exists( 'flx_admin_screen_navigator' ) ) {
		return flx_admin_screen_navigator();
	}
	return function_exists( 'flx_admin_screen_current' ) && '' !== flx_admin_screen_current();
}

/** Page body class of the inbox: its stylesheet is scoped to it and has to be there before the inbox opens in place. */
function flxa_inline_chat(): bool {
	return function_exists( 'flxc_screen_enqueue' ) && flxa_inline_apps() && current_user_can( 'flxc_use' )
		&& '' !== flxa_app_screen_of( 'flx-chat' ) && flx_admin_screen_usable( 'flx-chat' );
}

/** The panel has its own search button and Ctrl+K: WordPress's button would come and go in the top bar from page to page. */
function flxa_admin_bar_core_palette( WP_Admin_Bar $bar ): void {
	if ( flxa_shell_on() && flxa_setting( 'palette' ) ) {
		$bar->remove_node( 'command-palette' );
	}
}

/** Scripts that only add commands to WordPress's own palette (filter `flxa_core_palette_scripts`). */
function flxa_dequeue_palette_commands(): void {
	foreach ( (array) apply_filters( 'flxa_core_palette_scripts', array( 'wc-admin-command-palette', 'wc-admin-command-palette-analytics' ) ) as $handle ) {
		wp_dequeue_script( (string) $handle );
	}
}

function flxa_enqueue() {
	if ( ! flxa_enabled() ) {
		return;
	}
	$inline = flxa_inline_apps();
	if ( flxa_inline_chat() && 'flx-chat' !== flx_admin_screen_current() ) {
		flxc_screen_enqueue();
	}
	if ( '' !== flxa_app_screen() || $inline ) {
		if ( flxa_setting( 'app_switcher' ) && count( flxa_apps() ) > 1 ) {
			wp_enqueue_style( 'flxa-switch', FLXA_URL . 'assets/css/switch.css', array(), FLXA_VERSION );
			wp_enqueue_script( 'flxa-switch', FLXA_URL . 'assets/js/switch.js', array(), FLXA_VERSION, true );
			wp_localize_script( 'flxa-switch', 'FLXA_SWITCH', flxa_switch_boot( $inline ) );
		}
		if ( ! $inline && ! flxa_app_rail() ) {
			return;
		}
	}
	if ( flxa_iframe_on() ) {
		wp_enqueue_style( 'flxa-tokens', FLXA_URL . 'assets/css/tokens.css', array(), FLXA_VERSION );
		wp_enqueue_style( 'flxa-iframe', FLXA_URL . 'assets/css/iframe.css', array( 'common', 'flxa-tokens' ), FLXA_VERSION );
		return;
	}
	if ( ! flxa_shell_on() ) {
		return;
	}
	// Since WP 6.9, the second Ctrl+K palette also brings the block editor into non-editor pages.
	// Skip only core's automatic enqueue. Other plugins can still request the registered dependencies.
	if ( flxa_setting( 'palette' ) && flxa_navigator() && function_exists( 'wp_enqueue_command_palette_assets' ) ) {
		$page = flx_admin_screen_current();
		if ( ( '' === flxa_app_screen() || $inline ) && ! apply_filters( 'flxa_use_core_command_palette', false, $page ) ) {
			remove_action( 'admin_enqueue_scripts', 'wp_enqueue_command_palette_assets' );
			// WooCommerce's commands for that palette: without it they do nothing, but bring the block editor along too.
			add_action( 'admin_enqueue_scripts', 'flxa_dequeue_palette_commands', PHP_INT_MAX );
		}
	}
	wp_enqueue_style( 'flxa-tokens', FLXA_URL . 'assets/css/tokens.css', array(), FLXA_VERSION );
	wp_enqueue_style( 'flxa-admin', FLXA_URL . 'assets/css/admin.css', array( 'common', 'admin-menu', 'dashboard', 'flxa-tokens' ), FLXA_VERSION );
	wp_enqueue_script( 'flxa-admin', FLXA_URL . 'assets/js/admin.js', array( 'heartbeat' ), FLXA_VERSION, true );
	$boot = flxa_boot();
	if ( $inline ) {
		// The panel's own menu state, for leaving an app that was opened directly.
		$boot['appRail'] = array(
			'folded' => 'f' === get_user_setting( 'mfold' ),
			'auto'   => ! get_user_setting( 'unfold' ),
		);
	}
	wp_localize_script( 'flxa-admin', 'FLXA', $boot );
	/* Date inputs: the shared FluxWP date picker (flx-brand date/, loaded on every admin page by flx_date_enqueue). */
}

function flxa_boot() {
	$apps = array();
	foreach ( flxa_apps() as $id => $a ) {
		$apps[] = array(
			'id'    => $id,
			'label' => $a['label'],
			'url'   => $a['url'],
			'badge' => $a['badge_key'],
			'icon'  => flxa_icon( $a['icon'], 18 ),
		);
	}
	return array(
		'ajax'     => admin_url( 'admin-ajax.php' ),
		'rest'     => esc_url_raw( rest_url() ),
		'nonce'    => wp_create_nonce( 'flxa' ),
		'rnonce'   => wp_create_nonce( 'wp_rest' ),
		'mode'     => flxa_user_mode(),
		'apps'     => $apps,
		'counts'   => flxa_counts(),
		'palette'  => (bool) flxa_setting( 'palette' ),
		'pwa'      => (bool) flxa_setting( 'pwa' ) && flxa_pwa_possible(),
		'sw'       => flxa_pwa_sw_url(),
		'scope'    => wp_parse_url( admin_url(), PHP_URL_PATH ),
		'newPost'  => current_user_can( 'edit_posts' ) ? admin_url( 'post-new.php' ) : '',
		'newPage'  => current_user_can( 'edit_pages' ) ? admin_url( 'post-new.php?post_type=page' ) : '',
		'canSearch'=> current_user_can( 'edit_posts' ),
		'menu'     => array(
			'groups'  => (array) flxa_menu_state( 'groups' ),
			'ids'     => (array) flxa_menu_state( 'ids' ),
			'pins'    => (array) flxa_menu_state( 'pins' ),
			'away'    => (array) flxa_menu_state( 'away' ),
			'home'    => (array) flxa_menu_state( 'home' ),
			'subAway' => flxa_user_list( 'flxa_sub_away' ),
			'subKeep' => flxa_user_list( 'flxa_sub_keep' ),
			'editUrl' => current_user_can( 'manage_options' ) ? flxa_settings_url( 'menu' ) : '',
		),
		'task'     => flxa_task_available(),
		'icons'    => array(
			'search'   => flxa_icon( 'search', 18 ),
			'more'     => flxa_icon( 'more', 18 ),
			'chevron'  => flxa_icon( 'chevron', 16 ),
			'external' => flxa_icon( 'external', 16 ),
			'plus'     => flxa_icon( 'plus', 18 ),
			'moon'     => flxa_icon( 'moon', 18 ),
			'sun'      => flxa_icon( 'sun', 18 ),
			'auto'     => flxa_icon( 'auto', 18 ),
			'file'     => flxa_icon( 'file', 18 ),
			'grid'     => flxa_icon( 'grid', 18 ),
			'pin'      => flxa_icon( 'pin', 16 ),
			'up'       => flxa_icon( 'up', 16 ),
			'down'     => flxa_icon( 'down', 16 ),
			'inbox'    => flxa_icon( 'inbox', 16 ),
			'menu'     => flxa_icon( 'menu', 16 ),
			'x'        => flxa_icon( 'x', 16 ),
			'check'    => flxa_icon( 'check', 18 ),
		),
		'i18n'     => array(
			'search'      => __( 'Search or type a command…', 'flx-admin' ),
			'noResults'   => __( 'No results', 'flx-admin' ),
			'pages'       => __( 'Pages', 'flx-admin' ),
			'apps'        => __( 'Apps', 'flx-admin' ),
			'actions'     => __( 'Actions', 'flx-admin' ),
			'content'     => __( 'Content', 'flx-admin' ),
			'newPost'     => __( 'New post', 'flx-admin' ),
			'newPage'     => __( 'New page', 'flx-admin' ),
			'modeAuto'    => __( 'Theme: auto (follows device)', 'flx-admin' ),
			'modeLight'   => __( 'Theme: light', 'flx-admin' ),
			'modeDark'    => __( 'Theme: dark', 'flx-admin' ),
			'foldMenu'    => __( 'Collapse menu', 'flx-admin' ),
			'expandMenu'  => __( 'Expand menu', 'flx-admin' ),
			'subToggle'   => __( 'Toggle submenu', 'flx-admin' ),
			'close'       => __( 'Close', 'flx-admin' ),
			'hint'        => __( '↑↓ select · Enter open · Esc close', 'flx-admin' ),
			'installIOS'  => __( 'Tap the Share button and choose "Add to Home Screen".', 'flx-admin' ),
			'installed'   => __( 'App installed.', 'flx-admin' ),
			'offline'     => __( 'No connection. Changes may not be saved.', 'flx-admin' ),
			'online'      => __( 'Connection is back.', 'flx-admin' ),
			'pin'         => __( 'Pin to top', 'flx-admin' ),
			'unpin'       => __( 'Unpin', 'flx-admin' ),
			'away'        => __( 'Move to Other', 'flx-admin' ),
			'back'        => __( 'Put back', 'flx-admin' ),
			'moveUp'      => __( 'Move up', 'flx-admin' ),
			'moveDown'    => __( 'Move down', 'flx-admin' ),
			'newTab'      => __( 'Open in new tab', 'flx-admin' ),
			'editMenu'    => __( 'Edit role menus', 'flx-admin' ),
			'pinned'      => __( 'Pinned', 'flx-admin' ),
			'other'       => __( 'Other', 'flx-admin' ),
			'groupToggle' => __( 'Expand/collapse group', 'flx-admin' ),
			'resize'      => __( 'Drag to resize (double-click: default)', 'flx-admin' ),
			'more'        => __( 'More', 'flx-admin' ),
			'saved'       => __( 'Saved.', 'flx-admin' ),
			'error'       => __( 'Couldn\'t save. Please try again.', 'flx-admin' ),
			'hintPin'     => __( 'Tip: right-click a menu item to pin it.', 'flx-admin' ),
			'newTask'     => __( 'New task', 'flx-admin' ),
			'taskTitle'   => __( 'Task name', 'flx-admin' ),
			'taskList'    => __( 'List', 'flx-admin' ),
			'taskDue'     => __( 'Due date', 'flx-admin' ),
			'taskPrio'    => __( 'Priority', 'flx-admin' ),
			'taskMine'    => __( 'Assign to me', 'flx-admin' ),
			'create'      => __( 'Create', 'flx-admin' ),
			'cancel'      => __( 'Cancel', 'flx-admin' ),
			'taskDone'    => __( 'Task created.', 'flx-admin' ),
			'open'        => __( 'Open', 'flx-admin' ),
			'noPrio'      => __( 'None', 'flx-admin' ),
		),
		'weekStart' => (int) get_option( 'start_of_week', 1 ),
		'ntc'       => array(
			'muted'    => (object) ( function_exists( 'flxa_notices_muted' ) ? flxa_notices_muted() : array() ),
			'store'    => function_exists( 'flxa_notices_boot' ) && function_exists( 'flxa_notices_on' ) && flxa_notices_on() ? flxa_notices_boot() : null,
			'settings' => esc_url_raw( (string) apply_filters( 'flxa_notice_settings_url', '' ) ),
			'i18n'     => array(
				/* translators: %s: plugin name */
				'mute'      => __( 'Hide notifications from %s', 'flx-admin' ),
				/* translators: %s: plugin name */
				'unmute'    => __( 'Show notifications from %s again', 'flx-admin' ),
				/* translators: %d: number of hidden notifications */
				'hiddenN'   => __( '%d hidden', 'flx-admin' ),
				'showHidden'=> __( 'Show hidden', 'flx-admin' ),
				'dismiss'   => __( 'Close this notification', 'flx-admin' ),
				'hideHidden'=> __( 'Hide them again', 'flx-admin' ),
				/* translators: %s: admin page title */
				'seenOn'    => __( 'Seen on: %s', 'flx-admin' ),
				'goPage'    => __( 'Go to page', 'flx-admin' ),
				'new1'      => __( 'New notification', 'flx-admin' ),
				/* translators: %d: number of new notifications */
				'newN'      => __( '%d new notifications', 'flx-admin' ),
				/* translators: %d: number of further notifications */
				'moreN'     => __( '+%d more', 'flx-admin' ),
				'otherPage' => __( 'From another page', 'flx-admin' ),
				/* translators: %s: plugin name */
				'muted'     => __( 'Notifications from %s are hidden.', 'flx-admin' ),
			),
		),
	);
}

function flxa_switch_boot( bool $inline = false ) {
	$apps = array();
	foreach ( flxa_apps() as $id => $a ) {
		$apps[] = array(
			'id'     => $id,
			'label'  => $a['label'],
			'url'    => $a['url'],
			'icon'   => flxa_icon( $a['icon'], 20 ),
			'active' => flxa_app_screen() === $id,
		);
	}
	return array(
		'apps'   => $apps,
		'label'  => __( 'Switch app', 'flx-admin' ),
		'inline' => $inline,
	);
}

/** Tema sınıfı <head>'de, sayfa çizilmeden önce (yanıp sönme olmasın). */
function flxa_head() {
	if ( ! flxa_shell_on() && ! flxa_iframe_on() ) {
		return;
	}
	$mode   = flxa_user_mode();
	$accent = flxa_accent();
	$off    = flxa_dark_excluded( flxa_screen_tokens() );
	?>
<script>(function(d,w){var m=<?php echo wp_json_encode( $mode ); ?>,o=<?php echo $off ? 'true' : 'false'; ?>,h=d.documentElement,q=w.matchMedia&&w.matchMedia('(prefers-color-scheme: dark)');function a(){var k=!o&&(m==='dark'||(m==='auto'&&q&&q.matches)),z=m==='dark'||(m==='auto'&&q&&q.matches);h.classList.toggle('flxa-dark',k);try{localStorage.setItem('flxg-theme',m);localStorage.setItem('flxc_theme',m);}catch(e){}var g=d.getElementById('flxg-app'),c=d.getElementById('flxc-app');if(g){g.dataset.theme=z?'dark':'light';h.classList.toggle('flxg-dark',z);}if(c){c.setAttribute('data-theme',m);h.classList.toggle('flxc-dark-doc',z);}}h.classList.add('flxa-html');a();if(h.classList.contains('flxa-dark')){h.classList.add('flxa-dg');var u=function(){h.classList.remove('flxa-dg')};d.addEventListener('DOMContentLoaded',u);setTimeout(u,4000);}try{var sw=+localStorage.getItem('flxa-side-w');if(sw>=200&&sw<=420)h.style.setProperty('--flxa-side-w',sw+'px');}catch(e){}if(q&&q.addEventListener){q.addEventListener('change',function(){m=w.FLXA_MODE||m;a();});}w.FLXA_APPLY_MODE=function(n){m=n;w.FLXA_MODE=n;a();};w.FLXA_DARK_OFF=o;})(document,window);</script>
<style id="flxa-vars">html.flxa-dg #wpbody-content{visibility:hidden}html.flxa-dg-now #wpbody *{transition:none!important}:root{--flxa-accent:<?php echo esc_html( $accent ); ?>}html.flxa-dark{--flxa-accent:<?php echo esc_html( flxa_accent_dark() ); ?>}html.flxa-html:root{--flxa-on-accent:<?php echo esc_html( flxa_on_color( $accent ) ); ?>}html.flxa-html.flxa-dark:root{--flxa-on-accent:<?php echo esc_html( flxa_on_color( flxa_accent_dark() ) ); ?>}<?php echo flxa_tokens_css(); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><?php echo flxa_menu_inline_css(); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></style>
	<?php
}

function flxa_body_class( $c ) {
	if ( flxa_iframe_on() ) {
		return $c . ' flxa-iframe';
	}
	if ( ! flxa_shell_on() ) {
		return $c;
	}
	$c .= ' flxa flxa-mode-' . flxa_user_mode();
	if ( flxa_app_rail() ) {
		$c .= ' flxa-appmode folded';
	}
	if ( flxa_setting( 'bottom_bar' ) ) {
		$c .= ' flxa-has-bottom';
	}
	if ( flxa_dark_excluded( $c . ' ' . flxa_screen_tokens() ) ) {
		$c .= ' flxa-no-dark';
	}
	return $c;
}

/** Sol menünün başı (marka, uygulama sekmeleri, arama) ve sonu (kullanıcı, menüyü düzenle). `adminmenu` <ul> içinde çalışır. */
function flxa_sidebar_blocks() {
	if ( ! flxa_shell_on() ) {
		return;
	}
	$user = wp_get_current_user();
	?>
	<li class="flxa-side-head" aria-hidden="false">
		<a class="flxa-brand" href="<?php echo esc_url( admin_url() ); ?>">
			<img class="flxa-brand-logo" src="<?php echo esc_url( flxa_logo_url( 96 ) ); ?>" alt="" width="36" height="36" fetchpriority="high" decoding="sync">
			<span class="flxa-brand-text"><strong><?php echo esc_html( flxa_brand() ); ?></strong><small><?php echo esc_html( flxa_subtitle() ); ?></small></span>
		</a>
		<button type="button" class="flxa-fold-btn" data-flxa-fold aria-controls="adminmenu" aria-expanded="true" title="<?php esc_attr_e( 'Collapse / expand menu ([)', 'flx-admin' ); ?>" aria-label="<?php esc_attr_e( 'Collapse / expand menu', 'flx-admin' ); ?>"><?php echo flxa_icon( 'sidebar', 18 ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></button>
		<?php if ( flxa_setting( 'palette' ) ) : ?>
		<button type="button" class="flxa-search" data-flxa-palette>
			<?php echo flxa_icon( 'search', 16 ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
			<span><?php esc_html_e( 'Search or command…', 'flx-admin' ); ?></span>
			<kbd>Ctrl K</kbd>
		</button>
		<?php endif; ?>
	</li>
	<?php if ( current_user_can( 'manage_options' ) ) : ?>
	<li class="flxa-side-edit">
		<a class="flxa-side-link" href="<?php echo esc_url( flxa_settings_url( 'menu' ) ); ?>" title="<?php esc_attr_e( 'Edit menu', 'flx-admin' ); ?>"><?php echo flxa_icon( 'menu', 16 ); // phpcs:ignore ?><span><?php esc_html_e( 'Edit menu', 'flx-admin' ); ?></span></a>
	</li>
	<?php endif; ?>
	<li class="flxa-side-foot">
		<div class="flxa-user">
			<a class="flxa-user-link" href="<?php echo esc_url( admin_url( 'profile.php' ) ); ?>">
				<?php echo get_avatar( $user->ID, 64, '', '', array( 'class' => 'flxa-avatar', 'decoding' => 'sync', 'fetchpriority' => 'high' ) ); ?>
				<span class="flxa-user-text"><strong><?php echo esc_html( $user->display_name ); ?></strong><small><?php echo esc_html( flxa_user_role_label( $user ) ); ?></small></span>
			</a>
			<a class="flxa-icon-btn flxa-logout-btn" href="<?php echo esc_url( wp_logout_url() ); ?>" title="<?php esc_attr_e( 'Log out', 'flx-admin' ); ?>" aria-label="<?php esc_attr_e( 'Log out', 'flx-admin' ); ?>"><?php echo flxa_icon( 'logout', 17 ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></a>
		</div>
	</li>
	<?php
	flxa_menu_early_paint();
}

/**
 * Menü çizilir çizilmez (ilk boyamadan önce) kapalı grupları gizler ve menünün kaydırma yerini geri koyar;
 * sayfa geçişinde sol menü zıplamaz, yerinde kalır.
 */
function flxa_menu_early_paint() {
	$g = array();
	foreach ( (array) flxa_menu_state( 'groups' ) as $id => $row ) {
		$g[ $id ] = array( (string) ( $row['key'] ?? '' ), empty( $row['collapsed'] ) ? 0 : 1, '' !== (string) ( $row['label'] ?? '' ) ? 1 : 0, (string) ( $row['icon'] ?? '' ) );
	}
	/*
	 * İlk boyamadan önce menünün son hâli: grup kartları, kutucuklar, kapalı gruplar, ok ve sayılar.
	 * admin.js sonra yüklendiğinde aynı sınıfları bulur; sayfa geçişinde menü bir an çıplak görünmez.
	 */
	?>
	<script>(function(d){var G=<?php echo wp_json_encode( (object) $g ); ?>,CH=<?php echo wp_json_encode( flxa_icon( 'chevron', 16 ) ); ?>,c={};try{c=JSON.parse(localStorage.getItem('flxa-gc')||'null')||{};}catch(e){}
	var O={};try{O=JSON.parse(sessionStorage.getItem('flxa-go')||'{}')||{};}catch(e){}
	var F=innerWidth>782&&(d.body.classList.contains('folded')||(d.body.classList.contains('auto-fold')&&innerWidth<=960));
	function cur(n){return n.classList.contains('current')||n.classList.contains('wp-has-current-submenu');}
	function sp(cl,h){var x=d.createElement('span');x.className=cl;x.innerHTML=h;return x;}
	Object.keys(G).forEach(function(id){var s=d.getElementById(id);if(!s)return;var k=G[id][0],cl=k in c?!!c[k]:!!G[id][1]&&!O[k],it=[],hc=false,n=s.nextElementSibling;
		while(n&&!n.classList.contains('flxa-group')&&!n.classList.contains('flxa-side-foot')&&!n.classList.contains('flxa-side-edit')&&n.id!=='collapse-menu'){if(n.classList.contains('menu-top')){if(cur(n)){hc=true;if(c[k]!==2)cl=false;}it.push(n);}n=n.nextElementSibling;}
		if(G[id][2]&&!s.querySelector('.flxa-gchev')){s.classList.add('flxa-gh');s.appendChild(sp('flxa-gcount',''));s.appendChild(sp('flxa-gchev',CH));s.appendChild(sp('flxa-gmore',G[id][3]));}
		s.classList.toggle('has-current',hc);
		if(k==='pinned'){s.classList.add('flxa-gpins');it.forEach(function(li){li.classList.add('flxa-pin');if(cur(li)&&li.querySelector('.wp-submenu li:not(.wp-submenu-head)'))li.classList.add('flxa-pin-wide');});}
		if(cl){s.classList.add('is-closed');var q=s.querySelector('.flxa-gcount');if(q)q.textContent=String(it.length);it.forEach(function(li){li.classList.add('flxa-gc-hide');});return;}
		for(var i=it.length-1;i>=0;i--){if(!it[i].classList.contains('flxa-noweb')){it[i].classList.add('flxa-glast');break;}}
	});
	try{var ss=JSON.parse(localStorage.getItem('flxa-subshut')||'null')||{};Object.keys(ss).forEach(function(id){var li=d.getElementById(id);if(li&&li.classList.contains('wp-has-current-submenu'))li.classList.add('flxa-sub-shut');});}catch(e){}
	try{d.documentElement.classList.toggle('flxa-app-open',localStorage.getItem('flxa-app-open')==='1');}catch(e){}
	if(d.documentElement.classList.contains('flxa-app-open')&&d.body.classList.contains('flxa-appmode'))d.body.classList.remove('folded','auto-fold');
	try{var w=d.getElementById('adminmenuwrap'),y=+sessionStorage.getItem('flxa-ms');if(w&&y>0&&innerWidth>782)w.scrollTop=y;}catch(e){}})(document);</script>
	<?php
}

function flxa_user_role_label( $user ) {
	$roles = flxa_roles();
	foreach ( (array) $user->roles as $r ) {
		if ( isset( $roles[ $r ] ) ) {
			return $roles[ $r ];
		}
	}
	return '';
}

/** Alt bar, perde, komut paleti kökü. */
function flxa_footer() {
	if ( ! flxa_shell_on() ) {
		return;
	}
	$counts = flxa_counts();
	echo '<div id="flxa-scrim" aria-hidden="true"></div>';
	if ( flxa_setting( 'bottom_bar' ) ) {
		$items = flxa_bottom_items();
		echo '<nav id="flxa-bottom" aria-label="' . esc_attr__( 'Submenu', 'flx-admin' ) . '">';
		foreach ( $items as $it ) {
			$cur = flxa_is_current_slug( $it['slug'] );
			$n   = $it['badge'] ? (int) ( $counts[ $it['badge'] ] ?? 0 ) : 0;
			echo '<a href="' . esc_url( $it['url'] ) . '" class="flxa-tab' . ( $cur ? ' is-current' : '' ) . '"' . ( $cur ? ' aria-current="page"' : '' ) . '>';
			echo '<span class="flxa-tab-ico">' . flxa_icon( $it['icon'], 22 ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			if ( $it['badge'] ) {
				echo '<b class="flxa-badge" data-flxa-count="' . esc_attr( $it['badge'] ) . '"' . ( $n ? '' : ' hidden' ) . '>' . esc_html( number_format_i18n( $n ) ) . '</b>';
			}
			echo '</span><span class="flxa-tab-label">' . esc_html( $it['label'] ) . '</span></a>';
		}
		echo '<button type="button" class="flxa-tab" data-flxa-drawer><span class="flxa-tab-ico">' . flxa_icon( 'more', 22 ) . '</span><span class="flxa-tab-label">' . esc_html__( 'More', 'flx-admin' ) . '</span></button>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		echo '</nav>';
	}
	echo '<div id="flxa-toast" role="status" aria-live="polite" hidden></div>';
}

function flxa_admin_bar( $bar ) {
	if ( ! is_admin() || ! flxa_shell_on() ) {
		return;
	}
	$bar->remove_node( 'wp-logo' );
	if ( flxa_setting( 'palette' ) ) {
		$bar->add_node(
			array(
				'id'     => 'flxa-search',
				'parent' => 'top-secondary',
				'title'  => flxa_icon( 'search', 18 ) . '<span class="screen-reader-text">' . esc_html__( 'Search', 'flx-admin' ) . '</span>',
				'href'   => '#',
				'meta'   => array( 'class' => 'flxa-ab-btn', 'title' => __( 'Search (Ctrl+K)', 'flx-admin' ) ),
			)
		);
	}
	$mode = flxa_user_mode();
	$bar->add_node(
		array(
			'id'     => 'flxa-mode',
			'parent' => 'top-secondary',
			'title'  => flxa_icon( 'auto' === $mode ? 'auto' : ( 'dark' === $mode ? 'moon' : 'sun' ), 18 ) . '<span class="screen-reader-text">' . esc_html__( 'Theme', 'flx-admin' ) . '</span>',
			'href'   => '#',
			'meta'   => array( 'class' => 'flxa-ab-btn flxa-mode-pop', 'title' => __( 'Theme: click for light / dark', 'flx-admin' ) ),
		)
	);
	// Açık seçim: tıklama yalnız açık ↔ koyu yapar, "Sistem" buradan seçilir.
	$opts = array(
		'light' => array( 'sun', __( 'Light', 'flx-admin' ) ),
		'dark'  => array( 'moon', __( 'Dark', 'flx-admin' ) ),
		'auto'  => array( 'auto', __( 'System (follow device)', 'flx-admin' ) ),
	);
	foreach ( $opts as $k => $o ) {
		$bar->add_node(
			array(
				'id'     => 'flxa-mode-' . $k,
				'parent' => 'flxa-mode',
				'title'  => flxa_icon( $o[0], 16 ) . '<span class="flxa-mode-l">' . esc_html( $o[1] ) . '</span>' . flxa_icon( 'tick', 16 ),
				'href'   => '#',
				'meta'   => array( 'class' => 'flxa-mode-opt' . ( $k === $mode ? ' is-on' : '' ) ),
			)
		);
	}
}

function flxa_footer_text( $t ) {
	if ( ! flxa_shell_on() ) {
		return $t;
	}
	return esc_html( flxa_brand() ) . ' · ' . esc_html__( 'Flux Admin', 'flx-admin' );
}

/** Tema tercihini kaydeder (tek istek, yalnız tıklayınca). */
function flxa_ajax_mode() {
	check_ajax_referer( 'flxa', 'nonce' );
	$r = FLXA_User_Service::set_mode( sanitize_key( wp_unslash( $_POST['mode'] ?? '' ) ) );
	if ( is_wp_error( $r ) ) {
		wp_send_json_error( null, 400 );
	}
	wp_send_json_success( array( 'mode' => $r ) );
}
