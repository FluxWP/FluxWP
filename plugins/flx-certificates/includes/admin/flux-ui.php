<?php
/**
 * The Certificates pages are one React screen (packages/modules/src/certificates, assets/flux/ via
 * tools/fluxapp/embed-sync.sh flx-certificates) on the Flux GraphQL shell (flx_admin_screen). Each menu page
 * starts on its own route and preloads the first queries of that route; between the pages the screen stays
 * mounted (sectionNavigation.ts). Without Flux GraphQL the page says so.
 *
 * @package flx-certificates
 */

defined( 'ABSPATH' ) || exit;

/**
 * Pages that are still PHP (islands): page slug => classic callback.
 *
 * @return array<string,callable-string>
 */
function flxs_island_pages(): array {
	return array_intersect_key(
		array(
			'flxs-sablonlar' => 'flxs_page_templates',
		),
		FLXS_Shell_Service::pages()
	);
}

/** Is the page being printed an island (its classic content goes into the screen)? */
function flxs_is_island(): bool {
	return ! empty( $GLOBALS['flxs_island'] );
}

/** Registers the pages on the shell (before the menu). */
function flxs_register_screens(): void {
	if ( ! function_exists( 'flx_admin_screen' ) ) {
		return;
	}
	foreach ( FLXS_Shell_Service::pages() as $page => $route ) {
		flx_admin_screen(
			$page,
			array(
				'module'       => 'flxs-certificates',
				'assets_dir'   => FLXS_DIR . 'assets/flux/',
				'assets_url'   => FLXS_URL . 'assets/flux/',
				'version'      => FLXS_VERSION,
				'enabled'      => '__return_true',
				'options'      => 'flxs_screen_options',
				'start'        => $route,
				'container_id' => 'flxs-app',
				'preload'      => static fn( $query ): array => flxs_preload_for( flxs_flux_start( $page, is_array( $query ) ? $query : array() ) ),
			)
		);
	}
}
add_action( 'admin_menu', 'flxs_register_screens', 5 );

/**
 * The start path of a page: its route plus what the address asks for. Old deep links (?page=flxs-kuyruk&cert=5,
 * ?page=flxs-kisiler&person=3, …) become the path the screen writes in the hash (queue?cert=5, person/3).
 *
 * @param string              $page  Page slug.
 * @param array<mixed,mixed>  $query Query arguments of the page.
 */
function flxs_flux_start( string $page, array $query ): string {
	$route = FLXS_Shell_Service::PAGES[ $page ][0] ?? 'records';
	$get   = static function ( string $key ) use ( $query ): string {
		$value = $query[ $key ] ?? '';
		return is_scalar( $value ) ? sanitize_text_field( (string) $value ) : '';
	};
	// Address argument => filter in the path.
	$filters = array(
		'flxs'             => array( 'person', 's', 'status', 'event', 'ref', 'template', 'by' ),
		'flxs-dashboard'   => array( 'event' ),
		'flxs-etkinlikler' => array( 'tab' ),
		'flxs-kuyruk'      => array( 's', 'channel', 'batch', 'cert', 'status' ),
		'flxs-toplu'       => array( 'ids', 'people', 'channel' ),
		'flxs-kayitlar'    => array( 'act', 'user', 'type', 'object', 'from', 'to', 's' ),
	);
	if ( 'flxs-yeni' === $page && absint( $get( 'id' ) ) ) {
		return 'new/' . absint( $get( 'id' ) );
	}
	if ( 'flxs-kisiler' === $page && absint( $get( 'person' ) ) ) {
		return 'person/' . absint( $get( 'person' ) );
	}
	if ( 'flxs-kisiler' === $page && '' !== $get( 'add' ) ) {
		return 'people/add';
	}
	if ( 'flxs-etkinlikler' === $page && absint( $get( 'edit' ) ) ) {
		return 'events/' . absint( $get( 'edit' ) );
	}
	if ( 'flxs-etkinlikler' === $page && '' !== $get( 'add' ) ) {
		return 'events/new';
	}
	if ( 'flxs-sablonlar' === $page && absint( $get( 'edit' ) ) ) {
		return 'templates/' . absint( $get( 'edit' ) );
	}
	if ( 'flxs-sablonlar' === $page && '' !== $get( 'new' ) ) {
		return 'templates/new';
	}
	$keep = array();
	foreach ( $filters[ $page ] ?? array() as $key ) {
		if ( '' !== $get( $key ) ) {
			$keep[ $key ] = $get( $key );
		}
	}
	return $route . ( $keep ? '?' . http_build_query( $keep, '', '&', PHP_QUERY_RFC3986 ) : '' );
}

/**
 * Mount options besides what the shell adds.
 *
 * @param mixed $page Page slug.
 * @return array<string,mixed>
 */
function flxs_screen_options( $page = '' ): array {
	$page    = is_string( $page ) ? $page : 'flxs';
	$current = isset( $_GET['page'] ) ? sanitize_key( wp_unslash( $_GET['page'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	$accent  = function_exists( 'flxa_accent' ) ? (string) flxa_accent() : '#2c7a64';
	return array(
		'startPage' => flxs_flux_start( $page, $current === $page ? wp_unslash( $_GET ) : array() ), // phpcs:ignore WordPress.Security.NonceVerification.Recommended
		'colors'    => array(
			'primary'         => $accent,
			'primaryContrast' => function_exists( 'flxa_on_color' ) ? (string) flxa_on_color( $accent ) : '#ffffff',
		),
		'appIcon'   => FLXS_URL . 'assets/icon.svg',
	);
}

/**
 * The first queries of a start path, with the variables the screen sends (same store key).
 *
 * @param string $start Start path (records, person/3, queue?cert=5, …).
 * @return list<array{0:string,1:array<string,mixed>}>
 */
function flxs_preload_for( string $start ): array {
	$out   = array( array( 'FlxCertificateShell', array() ) );
	$parts = explode( '?', $start, 2 );
	$path  = explode( '/', $parts[0] );
	$id    = absint( $path[1] ?? 0 );
	$q     = array();
	parse_str( $parts[1] ?? '', $q );
	$str = static fn( string $key ): string => isset( $q[ $key ] ) && is_scalar( $q[ $key ] ) ? (string) $q[ $key ] : '';
	switch ( $path[0] ) {
		case 'records':
			if ( ! array_diff_key( $q, array( 'person' => 1 ) ) ) {
				$out[] = array(
					'FlxCertificateRecords',
					array(
						'first'  => 20,
						'after'  => null,
						// The client keys an empty filter as {}.
						'filter' => absint( $str( 'person' ) ) ? array( 'personId' => absint( $str( 'person' ) ) ) : (object) array(),
					),
				);
			}
			break;
		case 'new':
			$out[] = array( 'FlxCertificateCreateConfig', array( 'certificateId' => $id ? $id : null ) );
			break;
		case 'people':
			if ( ! isset( $path[1] ) ) {
				$out[] = array(
					'FlxCertificateDirectory',
					array(
						'search' => '',
						'first'  => 30,
						'after'  => null,
					),
				);
			}
			break;
		case 'person':
			$out[] = array( 'FlxCertificatePerson', array( 'id' => $id ) );
			$out[] = array( 'FlxCertificatePersonMessages', array( 'personId' => $id ) );
			break;
		case 'dashboard':
			$event = $str( 'event' );
			$out[] = array( 'FlxCertificateStatsMeta', array() );
			$out[] = array(
				'FlxCertificateStats',
				array(
					// The last 30 days, or everything for an event (Dashboard.tsx starts the same way).
					'from'       => '' === $event ? wp_date( 'Y-m-d', time() - 29 * DAY_IN_SECONDS ) : '',
					'to'         => wp_date( 'Y-m-d' ),
					'referrerId' => null,
					'templateId' => null,
					'eventId'    => '' === $event ? null : absint( $event ),
				),
			);
			break;
		case 'queue':
			$enum   = static fn( string $value, array $known ): string => in_array( $value, $known, true ) ? strtoupper( $value ) : '';
			$batch  = absint( $str( 'batch' ) );
			$filter = array_filter(
				array(
					'status'        => $enum( $str( 'status' ), array( 'queued', 'processing', 'sent', 'failed', 'cancelled' ) ),
					'channel'       => $enum( $str( 'channel' ), array( 'email', 'sms', 'whatsapp' ) ),
					'batchId'       => $batch,
					'certificateId' => absint( $str( 'cert' ) ),
					'search'        => $str( 's' ),
				)
			);
			$out[]  = array(
				'FlxCertificateMessages',
				array(
					'first'   => 20,
					'after'   => null,
					'filter'  => $filter ? $filter : (object) array(),
					'batchId' => $batch ? $batch : null,
				),
			);
			break;
		case 'events':
			if ( isset( $path[1] ) ) {
				$out[] = array( 'FlxCertificateEvent', array( 'id' => $id ) );
				break;
			}
			$out[] = array(
				'FlxCertificateEvents',
				array(
					'status' => 'arsiv' === $str( 'tab' ) ? 'CLOSED' : 'OPEN',
					'first'  => 20,
					'after'  => null,
				),
			);
			$out[] = array( 'FlxCertificateSite', array() );
			break;
		case 'bulk':
			$out[] = array( 'FlxCertificateBulkMeta', array() );
			break;
		case 'settings':
			$out[] = array( 'FlxCertificateSettings', array() );
			break;
		case 'system':
			$out[] = array( 'FlxCertificateSystem', array() );
			break;
		case 'logs':
			$filter = array_filter(
				array(
					'action'     => sanitize_key( $str( 'act' ) ),
					'userId'     => absint( $str( 'user' ) ),
					'objectType' => sanitize_key( $str( 'type' ) ),
					'objectId'   => absint( $str( 'object' ) ),
					'from'       => $str( 'from' ),
					'to'         => $str( 'to' ),
					'search'     => $str( 's' ),
				)
			);
			$out[]  = array(
				'FlxCertificateLogs',
				array(
					'first'  => 50,
					'after'  => null,
					'filter' => $filter ? $filter : (object) array(),
				),
			);
			break;
	}
	return $out;
}

/** The menu callback of every Certificates page: the shell prints the screen (and the open island). */
function flxs_screen_page(): void {
	if ( ! function_exists( 'flx_admin_screen_page' ) ) {
		echo '<div class="wrap"><div class="notice notice-error"><p>' . esc_html__( 'Something went wrong.', 'flx-certificates' ) . ' (Flux GraphQL)</p></div></div>';
		return;
	}
	$page    = isset( $_GET['page'] ) ? sanitize_key( wp_unslash( $_GET['page'] ) ) : 'flxs'; // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	$islands = flxs_island_pages();
	$html    = '';
	if ( isset( $islands[ $page ] ) ) {
		$GLOBALS['flxs_island'] = true;
		ob_start();
		call_user_func( $islands[ $page ] );
		$html = trim( (string) ob_get_clean() );
		unset( $GLOBALS['flxs_island'] );
	}
	flx_admin_screen_page();
	echo '<div id="flxs-islands" hidden>';
	if ( '' !== $html ) {
		echo '<div class="flxs-wrap flxs-island" data-flxs-island="' . esc_attr( FLXS_Shell_Service::PAGES[ $page ][0] ) . '">' . $html . '</div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- the page's own escaped output
	}
	echo '</div>';
}
