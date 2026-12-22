<?php
defined( 'ABSPATH' ) || exit;

require_once FLXC_DIR . 'includes/studio-strings.php';
require_once FLXC_DIR . 'includes/mp-strings.php';

/** 1.17.0: ortak model seçici (ayarlar ve asistan stüdyosu). */
function flxc_register_model_picker() {
	if ( wp_script_is( 'flxc-mp', 'registered' ) ) {
		return;
	}
	wp_register_style( 'flxc-mp', FLXC_URL . 'assets/css/model-picker.css', array(), FLXC_VERSION );
	wp_register_script( 'flxc-mp', FLXC_URL . 'assets/js/model-picker.js', array(), FLXC_VERSION, true );
	wp_localize_script(
		'flxc-mp',
		'FLXC_MP',
		array(
			'rest'  => trailingslashit( rest_url( 'flx-chat/v1' ) ),
			'nonce' => wp_create_nonce( 'wp_rest' ),
			'i18n'  => flxc_mp_strings(),
		)
	);
}

add_action( 'admin_menu', 'flxc_admin_menu' );
function flxc_admin_menu() {
	$count = flxc_can_use() ? flxc_unread_total() : 0;
	$badge = $count ? ' <span class="awaiting-mod count-' . (int) $count . '"><span class="pending-count">' . (int) number_format_i18n( $count ) . '</span></span>' : '';
	add_menu_page(
		__( 'Call Center', 'flx-chat' ),
		__( 'Call Center', 'flx-chat' ) . $badge,
		'flxc_use',
		'flx-chat',
		'flxc_render_app',
		'none', // renkli logo admin_head'deki CSS ile çizilir (WordPress menü ikonunu tek renge boyar)
		3
	);
	add_submenu_page( 'flx-chat', __( 'Chats', 'flx-chat' ), __( 'Chats', 'flx-chat' ), 'flxc_use', 'flx-chat', 'flxc_render_app' );
	add_submenu_page( 'flx-chat', __( 'AI assistant', 'flx-chat' ), __( 'AI assistant', 'flx-chat' ), 'flxc_manage', 'flx-chat-asistan', 'flxc_render_studio' );
	add_submenu_page( 'flx-chat', __( 'Call Center Settings', 'flx-chat' ), __( 'Settings', 'flx-chat' ), 'flxc_manage', 'flx-chat-ayarlar', 'flxc_render_app' );
}

/* Yöneticide flxc_use yetkisi olmasa da menüyü görsün (eklenti etkinleştirilmeden önceki roller için). */
add_filter(
	'user_has_cap',
	function ( $all ) {
		if ( ! empty( $all['manage_options'] ) ) {
			$all['flxc_use']    = true;
			$all['flxc_manage'] = true;
		}
		return $all;
	}
);

add_filter(
	'admin_body_class',
	function ( $c ) {
		return flxc_is_app_screen() ? $c . ' flxc-page' : $c;
	}
);

function flxc_is_app_screen() {
	return is_admin() && isset( $_GET['page'] ) && 'flx-chat' === $_GET['page']; // phpcs:ignore
}

/**
 * 1.53.0: the Chats page is the React screen (packages/modules/src/whatsapp, assets/flux/ via
 * tools/fluxapp/embed-sync.sh flx-chat) on the Flux GraphQL screen shell, full height beside the WordPress
 * menu (the WordPress menu and admin bar stay). The classic interface (app.js) is gone. Without Flux GraphQL the page says so.
 */
add_action(
	'admin_menu',
	static function () {
		if ( ! function_exists( 'flx_admin_screen' ) ) {
			return;
		}
		flx_admin_screen(
			'flx-chat',
			array(
				'module'       => 'flxc-inbox',
				'assets_dir'   => FLXC_DIR . 'assets/flux/',
				'assets_url'   => FLXC_URL . 'assets/flux/',
				'version'      => FLXC_VERSION,
				'options'      => 'flxc_screen_options',
				'container_id' => 'flxc-flux',
				'body_class'   => 'flxc-page',
				'enqueue'      => 'flxc_screen_enqueue',
				// 1.70.0: the inbox (connection state, replies, labels) and the first page of the list are
				// printed into the page, so the screen opens full instead of empty for a moment. The
				// variables match the screen's own list query (gql-engine.ts listVars, filter "all").
				'preload'      => array(
					array( 'FlxChatInbox' ),
					array( 'FlxChatList', array( 'filter' => 'ALL', 'first' => 50 ) ),
				),
			)
		);
	},
	5
);

/* 1.93.0: the other pages of the menu are React screens too (packages/modules/src/chat-admin). */
add_action(
	'admin_menu',
	static function () {
		flxc_admin_screen( 'flx-chat-ayarlar', 'flxc-settings', array( array( 'FlxChatSettings' ) ) );
		flxc_admin_screen( 'flx-chat-raporlar', 'flxc-reports', array( array( 'FlxChatReports' ) ) );
	},
	21
);

/**
 * Registers a page of the call center on the Flux screen shell; ?tab= opens a tab.
 *
 * @param string $page    Menu slug.
 * @param string $module  Screen id.
 * @param array  $preload First queries: [ name, variables ].
 */
function flxc_admin_screen( $page, $module, array $preload ) {
	if ( ! function_exists( 'flx_admin_screen' ) ) {
		return;
	}
	flx_admin_screen(
		$page,
		array(
			'module'      => $module,
			'assets_dir'  => FLXC_DIR . 'assets/flux/',
			'assets_url'  => FLXC_URL . 'assets/flux/',
			'version'     => FLXC_VERSION,
			'options'     => 'flxc_admin_screen_options',
			'start_param' => 'tab',
			'preload'     => $preload,
		)
	);
}

/**
 * Mount options of the settings, reports and assistant screens.
 *
 * @return array<string,mixed>
 */
function flxc_admin_screen_options() {
	return array( 'appIcon' => FLXC_URL . 'assets/icon.svg' );
}

/** The screen fills the content area below the admin bar, as the classic app did. */
function flxc_screen_enqueue() {
	wp_register_style( 'flxc-screen', false, array(), FLXC_VERSION );
	wp_enqueue_style( 'flxc-screen' );
	wp_add_inline_style( 'flxc-screen', 'body.flxc-page #wpcontent{padding-left:0}body.flxc-page #wpbody-content{padding-bottom:0}body.flxc-page #wpfooter{display:none}body.flxc-page .flx-screen-wrap{margin:0;max-width:none}body.flxc-page #flxc-flux{height:calc(100vh - var(--wp-admin--admin-bar--height,32px));min-height:480px}@media screen and (min-width:783px){body.flxc-page:not(.flxa-appmode) #flxc-flux{position:relative}body.flxc-page:not(.flxa-appmode) #flxc-flux #flxc-app{position:absolute;inset:0;z-index:1}}' );
}

/**
 * Mount options besides what the shell adds.
 *
 * @return array<string,mixed>
 */
function flxc_screen_options() {
	$accent = sanitize_hex_color( (string) flxc_setting( 'accent' ) );
	$accent = $accent ? $accent : '#00a884';
	return array(
		'colors'  => array(
			'primary'         => $accent,
			'primaryContrast' => function_exists( 'flxa_on_color' ) ? (string) flxa_on_color( $accent ) : '#ffffff',
		),
		'appIcon' => FLXC_URL . 'assets/icon.svg',
	);
}

/* WP emoji betiği dinamik mesajlardaki emojileri <img>'ye çeviriyor, bazı ağlarda kırık simge çıkıyordu. Uygulamada sistem emojisi kullanılır. */
add_action(
	'admin_init',
	function () {
		$page = isset( $_GET['page'] ) ? (string) $_GET['page'] : ''; // phpcs:ignore
		if ( 0 === strpos( $page, 'flx-chat' ) ) {
			remove_action( 'admin_print_scripts', 'print_emoji_detection_script' );
			remove_action( 'admin_print_styles', 'print_emoji_styles' );
			remove_action( 'admin_enqueue_scripts', 'wp_enqueue_emoji_styles' );
		}
	}
);

/* The Chats page: the shell prints the React screen. */
function flxc_render_app() {
	if ( function_exists( 'flx_admin_screen_page' ) ) {
		flx_admin_screen_page();
		return;
	}
	echo '<div class="wrap"><div class="notice notice-error"><p>' . esc_html__( 'Error', 'flx-chat' ) . ': Flux GraphQL</p></div></div>';
}

/* Uygulama ekranında tarayıcı çubuğu rengi ve ana ekrana ekleme. */
add_action(
	'admin_head',
	function () {
		if ( ! flxc_is_app_screen() ) {
			return;
		}
		echo '<meta name="theme-color" content="#f0f2f5" media="(prefers-color-scheme: light)">' . "\n";
		echo '<meta name="theme-color" content="#202c33" media="(prefers-color-scheme: dark)">' . "\n";
		echo '<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes">' . "\n";
		echo '<meta name="apple-mobile-web-app-title" content="' . esc_attr__( 'Call Center', 'flx-chat' ) . '">' . "\n";
	}
);

/* Viewport: wp-admin mobilde zaten width=device-width verir; iOS çentik alanı için viewport-fit ekle. */
add_filter(
	'admin_viewport_meta',
	function ( $v ) {
		return flxc_is_app_screen() ? 'width=device-width,initial-scale=1.0,viewport-fit=cover' : $v;
	}
);

/* Eklentiler listesinde kısa yollar. */
add_filter(
	'plugin_action_links_' . plugin_basename( FLXC_FILE ),
	function ( $links ) {
		array_unshift( $links, '<a href="' . esc_url( admin_url( 'admin.php?page=flx-chat-ayarlar' ) ) . '">' . esc_html__( 'Settings', 'flx-chat' ) . '</a>' );
		array_unshift( $links, '<a href="' . esc_url( admin_url( 'admin.php?page=flx-chat' ) ) . '">' . esc_html__( 'Chats', 'flx-chat' ) . '</a>' );
		return $links;
	}
);

/* Ortak FluxWP logosu (assets/icon.svg) menüde renkli görünsün. */
add_action(
	'admin_head',
	function () {
		$url = esc_url( FLXC_URL . 'assets/icon.svg?v=' . FLXC_VERSION );
		echo '<style>#toplevel_page_flx-chat .wp-menu-image{background:url(' . $url . ') center/20px 20px no-repeat}#toplevel_page_flx-chat .wp-menu-image:before{content:none}</style>'; // phpcs:ignore WordPress.Security.EscapeOutput
	}
);

/* AI asistan: asistanın sohbetleri, talimat sürümleri, belgeler, düzenleyici ve test sohbeti. */
function flxc_render_studio() {
	if ( ! flxc_can_manage() ) {
		wp_die( esc_html__( 'You do not have permission to access this page.', 'flx-chat' ) );
	}
	?>
	<div class="wrap flxbs">
		<header class="flxbs-head">
			<div>
				<h1><?php esc_html_e( 'AI assistant', 'flx-chat' ); ?></h1>
				<p><?php esc_html_e( 'Monitor the chats the assistant handles, edit its instructions and documents, and test changes before publishing them.', 'flx-chat' ); ?></p>
			</div>
			<a class="flxbs-btn" href="<?php echo esc_url( admin_url( 'admin.php?page=flx-chat-ayarlar&tab=ai' ) ); ?>"><?php esc_html_e( 'Assistant settings', 'flx-chat' ); ?> →</a>
		</header>
		<div id="flxbs-app"><noscript><?php esc_html_e( 'This page requires JavaScript.', 'flx-chat' ); ?></noscript></div>
	</div>
	<?php
}

add_action(
	'admin_enqueue_scripts',
	function () {
		if ( ! isset( $_GET['page'] ) || 'flx-chat-asistan' !== $_GET['page'] ) { // phpcs:ignore
			return;
		}
		flxc_register_model_picker();
		wp_enqueue_style( 'flxc-studio', FLXC_URL . 'assets/css/studio.css', array( 'flxc-mp' ), FLXC_VERSION );
		wp_enqueue_script( 'flxc-bench', FLXC_URL . 'assets/js/bench.js', array( 'flxc-mp' ), FLXC_VERSION, true );
		wp_enqueue_script( 'flxc-studio', FLXC_URL . 'assets/js/studio.js', array( 'flxc-bench' ), FLXC_VERSION, true );
		wp_localize_script(
			'flxc-studio',
			'FLXC_STUDIO',
			array(
				'rest'        => trailingslashit( rest_url( 'flx-chat/v1' ) ),
				'nonce'       => wp_create_nonce( 'wp_rest' ),
				'locale'      => str_replace( '_', '-', get_user_locale() ),
				'settingsUrl' => admin_url( 'admin.php?page=flx-chat-ayarlar' ),
				'i18n'        => flxc_studio_strings(),
			)
		);
	}
);
