<?php
/**
 * FluxWP brand module: the options every request reads are read together (1.12.0).
 *
 * WordPress loads the autoloaded options with one query. Every other option, and every option that does not
 * exist, costs a query of its own the first time a request asks for it. With many packages active that is 50 to
 * 190 small queries on every page, admin screen and API call. This file remembers which options the requests of
 * one kind (public page, login, admin, admin-ajax, REST, GraphQL) always ask for and loads them with one query as soon as
 * the first FluxWP package loads.
 *
 * Nothing changes for the code that reads them: the values go into WordPress' own options cache through
 * wp_prime_option_caches(). Only names are remembered, in the autoloaded option `flx_boot_options`.
 *
 * Finding the names: a few requests of each kind are watched, and the names that all of them (but one) asked for
 * are kept. The list is checked again every week, after an update and when the active plugins or the theme change.
 * Left out, because their value has to be read at the moment it is used: options written during a watched request,
 * locks, queues and cursors, the time a job last ran, and transients that only mark something.
 *
 * Switch off with define( 'FLX_BOOT_OPTIONS', false ). Deleting `flx_boot_options` and `flx_boot_sample` is safe.
 *
 * @package flx-brand
 */

defined( 'ABSPATH' ) || exit;

/**
 * Kind of this request: front, login, admin, ajax, rest or graphql.
 *
 * @return string '' when it is not handled (cron, command line, XML-RPC, multisite, setup).
 */
function flx_boot_options_kind() {
	if ( ( defined( 'FLX_BOOT_OPTIONS' ) && ! FLX_BOOT_OPTIONS ) || ! function_exists( 'wp_prime_option_caches' ) || is_multisite() || wp_installing() ) {
		return '';
	}
	foreach ( array( 'DOING_CRON', 'WP_CLI', 'XMLRPC_REQUEST' ) as $flag ) {
		if ( defined( $flag ) && constant( $flag ) ) {
			return '';
		}
	}
	if ( in_array( PHP_SAPI, array( 'cli', 'phpdbg' ), true ) && ! defined( 'FLX_BOOT_OPTIONS' ) ) {
		return '';
	}
	if ( wp_doing_ajax() ) {
		return 'ajax';
	}
	if ( is_admin() ) {
		return 'admin';
	}
	$path = isset( $_SERVER['REQUEST_URI'] ) ? strtok( (string) wp_unslash( $_SERVER['REQUEST_URI'] ), '?' ) : ''; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- compared only.
	// Two kinds: a GraphQL request builds only the packages it needs, REST loads the routes of all of them.
	// phpcs:disable WordPress.Security.NonceVerification.Recommended -- compared only.
	if ( isset( $_GET['graphql'] ) || preg_match( '#/graphql/?$#', (string) $path ) ) {
		return 'graphql';
	}
	if ( isset( $_GET['rest_route'] ) || preg_match( '#/wp-json(/|$)#', (string) $path ) ) {
		return 'rest';
	}
	// phpcs:enable
	return 'wp-login.php' === basename( (string) $path ) ? 'login' : 'front';
}

/** What the list depends on: the active plugins and the theme. */
function flx_boot_options_signature() {
	return md5( implode( ',', array_map( 'strval', array_filter( (array) get_option( 'active_plugins' ), 'is_scalar' ) ) ) . '|' . (string) get_option( 'stylesheet' ) );
}

/**
 * Loads the remembered options of this kind of request, and watches the request when the list is missing or old.
 */
function flx_boot_options_load() {
	$kind = flx_boot_options_kind();
	if ( '' === $kind ) {
		return;
	}
	$state = get_option( 'flx_boot_options' );
	$list  = is_array( $state ) && isset( $state[ $kind ] ) && is_array( $state[ $kind ] ) ? $state[ $kind ] : array();
	$names = isset( $list['names'] ) && is_string( $list['names'] ) ? $list['names'] : null;
	if ( null !== $names && '' !== $names ) {
		wp_prime_option_caches( explode( "\n", $names ) );
	}
	$sig = flx_boot_options_signature();
	if ( null !== $names && isset( $list['sig'], $list['until'] ) && $sig === $list['sig'] && time() < (int) $list['until'] ) {
		return;
	}
	// A list that is only old keeps working: a third of the requests is enough to check it.
	if ( null !== $names && mt_rand( 1, 3 ) > 1 ) { // phpcs:ignore WordPress.WP.AlternativeFunctions.rand_mt_rand -- wp_rand() is not loaded yet.
		return;
	}
	flx_boot_options_watch( $kind, $sig );
}

/**
 * Notes the options this request asks for and writes, and hands them over when it ends.
 *
 * @param string $kind Kind of request.
 * @param string $sig  Signature.
 */
function flx_boot_options_watch( $kind, $sig ) {
	$asked   = array();
	$written = array();
	add_filter(
		'pre_option',
		static function ( $pre, $name ) use ( &$asked ) {
			if ( false === $pre && is_string( $name ) && '' !== $name ) {
				$asked[ $name ] = 1;
			}
			return $pre;
		},
		PHP_INT_MAX,
		2
	);
	$note = static function ( $name ) use ( &$written ) {
		if ( is_string( $name ) ) {
			$written[ $name ] = 1;
		}
	};
	add_action( 'added_option', $note );
	add_action( 'updated_option', $note );
	add_action( 'deleted_option', $note );
	add_action(
		'shutdown',
		static function () use ( &$asked, &$written, $kind, $sig ) {
			flx_boot_options_learn( $kind, $sig, $asked, $written );
		},
		PHP_INT_MAX
	);
}

/**
 * Adds one watched request to the sample; after six of them the list is written.
 *
 * @param string            $kind    Kind of request.
 * @param string            $sig     Signature.
 * @param array<string,int> $asked   Names the request asked for.
 * @param array<string,int> $written Names the request wrote.
 */
function flx_boot_options_learn( $kind, $sig, $asked, $written ) {
	$need   = 6;
	$sample = get_option( 'flx_boot_sample' );
	$sample = is_array( $sample ) ? $sample : array();
	$one    = isset( $sample[ $kind ]['sig'], $sample[ $kind ]['n'], $sample[ $kind ]['names'], $sample[ $kind ]['skip'] ) && $sig === $sample[ $kind ]['sig']
		? $sample[ $kind ]
		: array(
			'sig'   => $sig,
			'n'     => 0,
			'names' => array(),
			'skip'  => array(),
		);
	++$one['n'];
	$auto = wp_load_alloptions();
	foreach ( $asked as $name => $x ) {
		if ( ! isset( $auto[ $name ] ) && 'flx_boot_sample' !== $name && 'flx_boot_options' !== $name ) {
			$one['names'][ $name ] = isset( $one['names'][ $name ] ) ? $one['names'][ $name ] + 1 : 1;
		}
	}
	$one['skip'] += $written;
	foreach ( $one['names'] as $name => $count ) {
		if ( $count < $one['n'] - 1 ) {
			unset( $one['names'][ $name ] );
		}
	}
	if ( $one['n'] < $need ) {
		$sample[ $kind ] = $one;
		update_option( 'flx_boot_sample', $sample, false );
		return;
	}

	$names = array();
	foreach ( array_keys( array_diff_key( $one['names'], $one['skip'] ) ) as $name ) {
		if ( flx_boot_options_static( (string) $name ) ) {
			$names[] = (string) $name;
		}
	}
	sort( $names, SORT_STRING );
	$state          = get_option( 'flx_boot_options' );
	$state          = is_array( $state ) ? $state : array();
	$state[ $kind ] = array(
		'sig'   => $sig,
		'until' => time() + WEEK_IN_SECONDS,
		'names' => implode( "\n", array_slice( $names, 0, 400 ) ),
	);
	update_option( 'flx_boot_options', $state, true );
	unset( $sample[ $kind ] );
	if ( $sample ) {
		update_option( 'flx_boot_sample', $sample, false );
	} else {
		delete_option( 'flx_boot_sample' );
	}
}

/**
 * Whether an option may be read at the start of a request instead of at the moment it is used.
 *
 * @param string $name Option name.
 */
function flx_boot_options_static( $name ) {
	if ( '' === $name || strlen( $name ) > 191 || preg_match( '/[\r\n]|lock|_lk(_|$)|mutex|lease|queue|cursor|running|heartbeat|tick(_|$)|_next|doing_cron|nonce/i', $name ) ) {
		return false;
	}
	$value  = wp_cache_get( $name, 'options' ); // Already read by this request; false = it does not exist.
	$expiry = 0 === strpos( $name, '_transient_timeout_' ) || 0 === strpos( $name, '_site_transient_timeout_' );
	if ( $expiry || 0 === strpos( $name, '_transient_' ) || 0 === strpos( $name, '_site_transient_' ) ) {
		// Only cached data, never a "done" mark: those decide whether something runs.
		$data = wp_cache_get( str_replace( '_transient_timeout_', '_transient_', $name ), 'options' );
		if ( ! is_array( $data ) && ! is_object( $data ) && ( ! is_string( $data ) || is_numeric( $data ) || strlen( $data ) < 3 ) ) {
			return false;
		}
	}
	if ( ! $expiry && is_numeric( $value ) && abs( (float) $value - time() ) < YEAR_IN_SECONDS ) {
		return false; // The time of a job.
	}
	// phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.serialize_serialize -- size only.
	return strlen( is_scalar( $value ) || null === $value ? (string) $value : serialize( $value ) ) <= 65536;
}

/** An update can bring new options: the lists stay in use and are checked again by the next requests. */
function flx_boot_options_recheck() {
	$state = get_option( 'flx_boot_options' );
	if ( is_array( $state ) && $state ) {
		foreach ( $state as $kind => $list ) {
			if ( is_array( $list ) ) {
				$state[ $kind ]['until'] = 0;
			}
		}
		update_option( 'flx_boot_options', $state, true );
	}
}
add_action( 'upgrader_process_complete', 'flx_boot_options_recheck', 99, 0 );
