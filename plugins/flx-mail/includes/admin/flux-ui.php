<?php
/**
 * The Communication pages are one React screen (packages/modules/src/mail, assets/flux/ via
 * tools/fluxapp/embed-sync.sh flx-mail) on the Flux GraphQL shell (flx_admin_screen). The page carries the
 * answers of its first queries, so it opens at once. Without Flux GraphQL the page says so.
 *
 * @package flx-mail
 */

defined( 'ABSPATH' ) || exit;

/**
 * The shell pages and the route each one starts on.
 *
 * @return array<string,string> Page slug => route.
 */
function flxi_screen_pages(): array {
	$pages = array(
		'flxi'             => 'templates',
		'flxi-gonder'      => 'send',
		'flxi-kuyruk'      => 'queue',
		'flxi-kayitlar'    => 'logs',
		'flxi-kara-liste'  => 'blocklist',
		'flxi-baglantilar' => 'connections',
		'flxi-ayarlar'     => 'settings',
	);
	if ( ! flxi_system_moved() ) {
		$pages['flxi-sistem'] = 'system';
	}
	return $pages;
}

/** The current admin page slug. */
function flxi_current_page(): string {
	return isset( $_GET['page'] ) ? sanitize_key( wp_unslash( $_GET['page'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification.Recommended
}

/** Registers the pages on the shell (before the menu). */
function flxi_register_screens(): void {
	if ( ! function_exists( 'flx_admin_screen' ) ) {
		return;
	}
	foreach ( flxi_screen_pages() as $page => $route ) {
		flx_admin_screen(
			$page,
			array(
				'module'       => 'flxi-mail',
				'assets_dir'   => FLXI_DIR . 'assets/flux/',
				'assets_url'   => FLXI_URL . 'assets/flux/',
				'version'      => FLXI_VERSION,
				'enabled'      => '__return_true',
				'options'      => 'flxi_screen_options',
				'start'        => $route,
				'container_id' => 'flxi-app',
				'needs'        => 'templates' === $route ? array( 'wp.editor.initialize' ) : array(),
				'late'         => true, // The editor is in one template's form: the screen opens without waiting for it.
				'preload'      => static function ( array $query ) use ( $route ): array {
					// A menu target uses its own tab. Direct links keep their filters and template key.
					$items = $query ? flxi_screen_preload( $query ) : flxi_preload_for( $route );
					return array_merge( array( array( 'FlxViewer' ) ), $items );
				},
				'enqueue'      => 'flxi_screen_enqueue',
			)
		);
	}
}
add_action( 'admin_menu', 'flxi_register_screens', 5 );

/** Registers the Mailbox, a menu page and screen of its own (packages/modules/src/mailbox). */
function flxi_register_mailbox_screen(): void {
	if ( ! function_exists( 'flx_admin_screen' ) ) {
		return;
	}
	flx_admin_screen(
		'flxi-posta',
		array(
			'module'       => 'flxi-mailbox',
			'assets_dir'   => FLXI_DIR . 'assets/flux/',
			'assets_url'   => FLXI_URL . 'assets/flux/',
			'version'      => FLXI_VERSION,
			'enabled'      => '__return_true',
			'options'      => static fn(): array => array_merge( flxi_screen_base_options(), array( 'startPage' => flxi_mailbox_start() ) ),
			'start'        => 'inbox',
			'container_id' => 'flxi-mailbox',
			'preload'      => static fn( array $query ): array => array_merge( array( array( 'FlxViewer' ) ), flxi_mailbox_preload( $query ? flxi_mailbox_start() : 'inbox' ) ),
		)
	);
}
add_action( 'admin_menu', 'flxi_register_mailbox_screen', 5 );

/**
 * The route the Mailbox starts on. Old links keep working: id (an email), taslak (a draft), view=layouts and
 * compose=1&to=… (a new email).
 */
function flxi_mailbox_start(): string {
	// phpcs:disable WordPress.Security.NonceVerification.Recommended
	$id    = isset( $_GET['id'] ) ? absint( wp_unslash( $_GET['id'] ) ) : 0;
	$draft = isset( $_GET['taslak'] ) ? absint( wp_unslash( $_GET['taslak'] ) ) : 0;
	$view  = isset( $_GET['view'] ) ? sanitize_key( wp_unslash( $_GET['view'] ) ) : '';
	if ( $draft > 0 ) {
		return 'drafts/' . $draft;
	}
	if ( $id > 0 ) {
		return 'inbox/' . $id;
	}
	if ( ! empty( $_GET['compose'] ) ) {
		$to = isset( $_GET['to'] ) ? sanitize_text_field( wp_unslash( $_GET['to'] ) ) : '';
		return 'compose' . ( '' !== $to ? '?' . http_build_query( array( 'to' => $to ) ) : '' );
	}
	// phpcs:enable WordPress.Security.NonceVerification.Recommended
	return 'layouts' === $view ? 'layouts' : 'inbox';
}

/**
 * First queries of a Mailbox route, with the variables the screen sends.
 *
 * @param string $start Route: inbox, inbox/12, drafts/5, layouts, compose?to=….
 * @return list<array{0:string,1:array<string,mixed>}>
 */
function flxi_mailbox_preload( string $start ): array {
	$out  = array( array( 'FlxMailMailboxStatus', array() ) );
	$path = explode( '/', explode( '?', $start, 2 )[0], 2 );
	$id   = absint( $path[1] ?? 0 );
	if ( 'layouts' === $path[0] ) {
		$out[] = array( 'FlxMailLayouts', array( 'first' => 50 ) );
	} elseif ( 'drafts' === $path[0] ) {
		$out[] = array( 'FlxMailDrafts', array( 'status' => 'DRAFT', 'first' => 40 ) );
		$out[] = array( 'FlxMailLayouts', array( 'first' => 50 ) );
	} else {
		$out[] = array( 'FlxMailMailbox', array( 'folder' => 'INBOX', 'first' => 40 ) );
		if ( $id > 0 ) {
			$out[] = array( 'FlxMailMailboxMessage', array( 'id' => $id ) );
		}
	}
	return $out;
}

/** The email editor (Emails) is the WordPress editor. */
function flxi_screen_enqueue(): void {
	if ( 'flxi' === flxi_current_page() && function_exists( 'wp_enqueue_editor' ) ) {
		wp_enqueue_editor();
	}
}

/** The route the current page starts on (template key, log filters). */
function flxi_flux_start(): string {
	// phpcs:disable WordPress.Security.NonceVerification.Recommended
	$start = flxi_screen_pages()[ flxi_current_page() ] ?? 'templates';
	$key   = isset( $_GET['key'] ) ? sanitize_text_field( wp_unslash( $_GET['key'] ) ) : '';
	if ( '' !== $key && 'templates' === $start ) {
		return 'edit:' . $key;
	}
	if ( 'queue' === $start || 'send' === $start ) {
		$camp = isset( $_GET['campaign'] ) ? absint( wp_unslash( $_GET['campaign'] ) ) : 0;
		return $camp > 0 ? $start . '?campaign=' . $camp : $start;
	}
	if ( 'logs' === $start ) {
		$q_args = array();
		$st     = isset( $_GET['status'] ) ? sanitize_key( wp_unslash( $_GET['status'] ) ) : '';
		$tpl    = isset( $_GET['template'] ) ? sanitize_text_field( wp_unslash( $_GET['template'] ) ) : '';
		$camp   = isset( $_GET['campaign'] ) ? absint( wp_unslash( $_GET['campaign'] ) ) : 0;
		$find   = isset( $_GET['s'] ) ? sanitize_text_field( wp_unslash( $_GET['s'] ) ) : '';
		if ( '' !== $st ) {
			$q_args['status'] = $st;
		}
		if ( '' !== $tpl ) {
			$q_args['template'] = $tpl;
		}
		if ( $camp > 0 ) {
			$q_args['campaign'] = (string) $camp;
		}
		if ( '' !== $find ) {
			$q_args['s'] = $find;
		}
		if ( $q_args ) {
			return 'logs?' . http_build_query( $q_args );
		}
	}
	if ( 'blocklist' === $start ) {
		$q_args = array();
		foreach ( array( 'type' => array( 'block', 'optout' ), 'channel' => array( 'email', 'whatsapp', 'sms' ) ) as $k => $allowed ) {
			$v = isset( $_GET[ $k ] ) ? sanitize_key( wp_unslash( $_GET[ $k ] ) ) : '';
			if ( in_array( $v, $allowed, true ) ) {
				$q_args[ $k ] = $v;
			}
		}
		$v = isset( $_GET['s'] ) ? sanitize_text_field( wp_unslash( $_GET['s'] ) ) : '';
		if ( '' !== $v ) {
			$q_args['s'] = $v;
		}
		if ( $q_args ) {
			return 'blocklist?' . http_build_query( $q_args );
		}
	}
	if ( 'connections' === $start ) {
		// Old links (system check, Flux Chat line health) keep working: edit=ID|new, type, copy, wa_connect, wa_number, wac_setup.
		$q_args = array();
		foreach ( array( 'edit', 'type', 'copy', 'wa_connect', 'wa_number', 'wac_setup' ) as $k ) {
			$v = isset( $_GET[ $k ] ) ? sanitize_key( wp_unslash( $_GET[ $k ] ) ) : '';
			if ( '' !== $v ) {
				$q_args[ $k ] = $v;
			}
		}
		if ( $q_args ) {
			return 'connections?' . http_build_query( $q_args );
		}
	}
	// phpcs:enable WordPress.Security.NonceVerification.Recommended
	return $start;
}

/**
 * Mount options of the Communication pages besides what the shell adds.
 *
 * @param string $page Page slug.
 * @return array<string,mixed>
 */
function flxi_screen_options( $page = '' ): array {
	unset( $page );
	return array_merge( array( 'startPage' => flxi_flux_start() ), flxi_screen_base_options() );
}

/** @return array<string,mixed> Colors and icon of both screens. */
function flxi_screen_base_options(): array {
	$accent = function_exists( 'flxa_accent' ) ? (string) flxa_accent() : '#2c7a64';
	return array(
		'colors'  => array(
			'primary'         => $accent,
			'primaryContrast' => function_exists( 'flxa_on_color' ) ? (string) flxa_on_color( $accent ) : '#ffffff',
		),
		'appIcon' => FLXI_URL . 'assets/icon.svg',
	);
}

/**
 * The first queries of the start route, with the variables the screen sends (same store key).
 *
 * @param mixed $query Query arguments of the page (unused: the start route comes from the address).
 * @return list<array{0:string,1:array<string,mixed>}>
 */
function flxi_screen_preload( $query = array() ): array {
	unset( $query );
	return flxi_preload_for( flxi_flux_start() );
}

/**
 * @param string $start Start route (templates, edit:key, logs?status=failed, settings …).
 * @return list<array{0:string,1:array<string,mixed>}>
 */
function flxi_preload_for( string $start ): array {
	if ( 0 === strpos( $start, 'edit:' ) ) {
		return array( array( 'FlxMailTemplate', array( 'key' => substr( $start, 5 ) ) ) );
	}
	$path = explode( '?', $start, 2 );
	$q    = array();
	parse_str( $path[1] ?? '', $q );
	switch ( $path[0] ) {
		case 'templates':
			return array( array( 'FlxMailTemplates', array( 'first' => 50 ) ) );
		case 'logs':
			$vars = array( 'first' => 20 );
			foreach ( array( 'status', 'template' ) as $k ) {
				if ( isset( $q[ $k ] ) && is_string( $q[ $k ] ) && '' !== $q[ $k ] ) {
					$vars[ $k ] = $q[ $k ];
				}
			}
			if ( isset( $q['campaign'] ) && is_string( $q['campaign'] ) && absint( $q['campaign'] ) ) {
				$vars['campaign'] = absint( $q['campaign'] );
			}
			if ( isset( $q['s'] ) && is_string( $q['s'] ) && '' !== $q['s'] ) {
				$vars['search'] = $q['s'];
			}
			return array( array( 'FlxMailLogs', $vars ) );
		case 'send':
			return array( array( 'FlxMailSendForm', array() ), array( 'FlxMailCampaigns', array( 'first' => 20 ) ) );
		case 'queue':
			$vars = array( 'first' => 50 );
			if ( isset( $q['campaign'] ) && is_string( $q['campaign'] ) && absint( $q['campaign'] ) ) {
				$vars['campaign'] = absint( $q['campaign'] );
			}
			return array( array( 'FlxMailCampaignNames', array( 'first' => 30 ) ), array( 'FlxMailQueue', $vars ) );
		case 'blocklist':
			$vars = array( 'first' => 20 );
			foreach ( array( 'type', 'channel' ) as $k ) {
				if ( isset( $q[ $k ] ) && is_string( $q[ $k ] ) && '' !== $q[ $k ] ) {
					$vars[ $k ] = strtoupper( $q[ $k ] );
				}
			}
			if ( isset( $q['s'] ) && is_string( $q['s'] ) && '' !== $q['s'] ) {
				$vars['search'] = $q['s'];
			}
			return array( array( 'FlxMailBlocklist', $vars ) );
		case 'settings':
			return array( array( 'FlxMailSettings', array() ) );
		case 'connections':
			return array( array( 'FlxMailConnections', array() ) );
		case 'system':
			return array( array( 'FlxMailSystemChecks', array() ) );
	}
	return array();
}

/** The menu callback: the shell prints the screen. */
function flxi_screen_page(): void {
	if ( ! flxi_can_manage() ) {
		wp_die( esc_html__( 'You do not have permission.', 'flx-mail' ), '', array( 'response' => 403 ) );
	}
	if ( ! function_exists( 'flx_admin_screen_page' ) ) {
		echo '<div class="wrap"><div class="notice notice-error"><p>' . esc_html__( 'Error', 'flx-mail' ) . ': Flux GraphQL</p></div></div>';
		return;
	}
	flx_admin_screen_page();
}

add_filter(
	'flxapp_modules',
	static function ( $m ) {
		$m              = is_array( $m ) ? $m : array();
		$m['flxi-mail'] = array(
			'title'   => __( 'Communication', 'flx-mail' ),
			'cap'     => 'flxi_manage',
			'menu'    => 'flxi',
			'url'     => admin_url( 'admin.php?page=flxi' ),
			'api'     => home_url( '/graphql' ),
			'icon'    => 'mail',
			'version' => FLXI_VERSION,
		);
		$m['flxi-mailbox'] = array(
			'title'   => __( 'Mailbox', 'flx-mail' ),
			'cap'     => 'flxi_manage',
			'menu'    => 'flxi-posta',
			'url'     => admin_url( 'admin.php?page=flxi-posta' ),
			'api'     => home_url( '/graphql' ),
			'icon'    => 'inbox',
			'version' => FLXI_VERSION,
		);
		return $m;
	}
);
