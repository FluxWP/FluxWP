<?php
/**
 * Flux Cloud AI credits: a site connected to a FluxWP account (Flux Setup › FluxWP account) can use Flux AI
 * without its own key. Requests go in the OpenRouter format to the account's proxy (Flux Cloud
 * /wp-json/flx-cloud/v1/ai/chat/completions) with the site's Flux Cloud access token; the account's AI credits pay.
 *
 * Setting cloud_ai: auto (own key when there is one, else Flux Cloud), always (Flux Cloud even with own keys),
 * off (only own keys). Contract: wp-extras plugins/flx-cloud/docs/API.md (3b).
 *
 * @flx-lazy
 * @package FLX_AI
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/helpers.php';
require_once __DIR__ . '/models.php';

/** Site is connected to a FluxWP account (Flux Setup 1.6+). */
function flxai_cloud_connected() {
	return class_exists( 'FLXK_Cloud' ) && FLXK_Cloud::connected();
}

/** The FluxWP account connection ended on fluxwp.com and did not come back by itself (Flux Setup 1.7.9+). */
function flxai_cloud_lost() {
	return class_exists( 'FLXK_Cloud' ) && method_exists( 'FLXK_Cloud', 'lost' ) && FLXK_Cloud::lost(); // @phpstan-ignore function.alreadyNarrowedType (older Flux Setup has no lost())
}

function flxai_cloud_mode__lazy() {
	$m = (string) flxai_setting( 'cloud_ai', 'auto' );
	return in_array( $m, array( 'auto', 'always', 'off' ), true ) ? $m : 'auto';
}

/**
 * Credits as Flux Cloud last reported them (account summary `ai`, refreshed from GET /ai/usage at most every
 * 5 minutes, and from the numbers each AI answer brings). Null when the site is not connected or Flux Cloud
 * has no AI credits (older Flux Cloud).
 *
 * @return array|null
 */
function flxai_cloud_status__lazy( $fresh = false ) {
	if ( ! flxai_cloud_connected() ) {
		return null;
	}
	$c = $fresh ? false : get_transient( 'flxai_cloud_ai' );
	if ( ! is_array( $c ) ) {
		$sum = (array) FLXK_Cloud::summary();
		$c   = is_array( $sum['ai'] ?? null ) ? $sum['ai'] : null;
		$tok = FLXK_Cloud::access_token();
		if ( ! is_wp_error( $tok ) ) {
			$base = $c && ! empty( $c['base'] ) ? (string) $c['base'] : FLXK_Cloud::url() . '/wp-json/flx-cloud/v1/ai';
			$r    = wp_remote_get(
				untrailingslashit( $base ) . '/usage',
				array(
					'timeout' => 8,
					'headers' => array(
						'Accept'        => 'application/json',
						'Authorization' => 'Bearer ' . $tok,
					),
				)
			);
			if ( ! is_wp_error( $r ) && 200 === (int) wp_remote_retrieve_response_code( $r ) ) {
				$j = json_decode( (string) wp_remote_retrieve_body( $r ), true );
				if ( is_array( $j ) && isset( $j['on'] ) ) {
					$c = $j;
				}
			}
		}
		if ( is_array( $c ) && isset( $c['on'] ) ) {
			update_option( 'flxai_cloud_ai_last', $c, false );
			set_transient( 'flxai_cloud_ai', $c, 5 * MINUTE_IN_SECONDS );
		} else {
			// Flux Cloud could not be reached: keep the last good answer instead of calling the site "not ready".
			$last = get_option( 'flxai_cloud_ai_last' );
			$c    = is_array( $last ) && isset( $last['on'] ) ? $last : array( 'on' => false, 'unreachable' => true );
			set_transient( 'flxai_cloud_ai', $c, MINUTE_IN_SECONDS );
		}
	}
	return $c;
}

/**
 * Where the Flux Cloud AI credits stand, for notices: state is none (not connected or turned off here),
 * ready, empty (connected, no credits left), off (Flux Cloud has AI turned off for this site or account),
 * unreachable (Flux Cloud did not answer and nothing is remembered) or lost (the FluxWP account connection ended
 * and did not come back by itself: `reconnect_url` leads to "Sign in with FluxWP").
 *
 * @return array{state:string,message:string,buy_url:string,reconnect_url:string}
 */
function flxai_cloud_state__lazy() {
	$out = array(
		'state'         => 'none',
		'message'       => '',
		'buy_url'       => '',
		'reconnect_url' => '',
	);
	if ( 'off' === flxai_cloud_mode() ) {
		return $out;
	}
	if ( flxai_cloud_lost() ) {
		$out['state']         = 'lost';
		$out['message']       = __( 'The Flux Cloud connection of this site ended, so AI credits cannot be used. Sign in with FluxWP again.', 'flx-ai' );
		$out['reconnect_url'] = FLXK_Cloud::reconnect_url();
		return $out;
	}
	if ( ! flxai_cloud_connected() ) {
		return $out;
	}
	$c = flxai_cloud_status();
	if ( ! is_array( $c ) ) {
		return $out;
	}
	$out['buy_url'] = (string) ( $c['buy_url'] ?? '' );
	if ( empty( $c['on'] ) || empty( $c['base'] ) ) {
		$out['state']   = ! empty( $c['unreachable'] ) ? 'unreachable' : 'off';
		$out['message'] = 'unreachable' === $out['state']
			? __( 'Flux Cloud could not be reached; its AI credits cannot be used for now.', 'flx-ai' )
			: __( 'AI is turned off for this site in your Flux Cloud account.', 'flx-ai' );
		return $out;
	}
	$unlimited = ! empty( $c['unlimited'] ) || ( isset( $c['left'] ) && (int) $c['left'] < 0 );
	if ( ! $unlimited && isset( $c['left'] ) && (int) $c['left'] <= 0 ) {
		$out['state']   = 'empty';
		$out['message'] = __( 'Your Flux Cloud AI credits have run out. They renew with your plan, or you can buy more.', 'flx-ai' );
		return $out;
	}
	$out['state'] = 'ready';
	return $out;
}

/** Flux Cloud can serve requests now (connected, turned on there, not off here). */
function flxai_cloud_ready__lazy() {
	if ( 'off' === flxai_cloud_mode() ) {
		return false;
	}
	$c = flxai_cloud_status();
	return is_array( $c ) && ! empty( $c['on'] ) && ! empty( $c['base'] );
}

/** Requests for this provider (anthropic|openrouter) go through Flux Cloud. */
function flxai_cloud_for__lazy( $provider ) {
	if ( ! flxai_cloud_ready() ) {
		return false;
	}
	return 'always' === flxai_cloud_mode() || '' === flxai_provider_key( $provider );
}

/** Anthropic model id → OpenRouter id (claude-haiku-4-5 → anthropic/claude-haiku-4.5). */
function flxai_cloud_model_id( $provider, $id ) {
	$id = (string) $id;
	if ( 'anthropic' === $provider && false === strpos( $id, '/' ) ) {
		$id = preg_replace( '/-(\d+)-(\d+)(-\d{8})?$/', '-$1.$2', $id );
		$id = preg_replace( '/-\d{8}$/', '', (string) $id );
		$id = 'anthropic/' . $id;
	}
	return (string) apply_filters( 'flxai_cloud_model_id', $id, $provider );
}

/**
 * The model runs on Flux Cloud credits and the account's plan does not include it (plan with basic models only).
 * Uses the patterns Flux Cloud sends (`basic`, fnmatch on OpenRouter ids).
 */
function flxai_cloud_model_locked( $model ) {
	$p = flxai_parse_model( (string) $model );
	if ( ! flxai_cloud_for( $p['provider'] ) ) {
		return false;
	}
	$c = flxai_cloud_status();
	if ( ! is_array( $c ) || 'basic' !== (string) ( $c['models'] ?? '' ) ) {
		return false;
	}
	$id = strtolower( flxai_cloud_model_id( $p['provider'], $p['id'] ) );
	foreach ( (array) ( $c['basic'] ?? array() ) as $pat ) {
		if ( is_string( $pat ) && '' !== $pat && fnmatch( strtolower( $pat ), $id ) ) {
			return false;
		}
	}
	return true;
}

/** Keeps the numbers an answer brings (flx_cloud: credits, left, used, monthly). */
function flxai_cloud_note( $nums ) {
	if ( ! is_array( $nums ) ) {
		return;
	}
	$c = get_transient( 'flxai_cloud_ai' );
	if ( is_array( $c ) ) {
		foreach ( array( 'left', 'used', 'monthly' ) as $k ) {
			if ( isset( $nums[ $k ] ) ) {
				$c[ $k ] = (int) $nums[ $k ];
			}
		}
		$c['site_used'] = (int) ( $c['site_used'] ?? 0 ) + (int) ( $nums['credits'] ?? 0 );
		set_transient( 'flxai_cloud_ai', $c, 5 * MINUTE_IN_SECONDS );
	}
}

/**
 * Connection for an OpenRouter-format request: own key, or Flux Cloud (base + access token).
 *
 * @return array{base:string,key:string,cloud:bool}|WP_Error
 */
function flxai_openrouter_conn( $provider = 'openrouter', $force = false ) {
	if ( ! flxai_cloud_for( $provider ) ) {
		return array(
			'base'  => flxai_openrouter_base(),
			'key'   => (string) flxai_setting( 'key_openrouter' ),
			'cloud' => false,
		);
	}
	$tok = FLXK_Cloud::access_token( $force );
	if ( is_wp_error( $tok ) ) {
		$lost = 'flxk_cloud_lost' === $tok->get_error_code();
		/* translators: %s: error */
		return new WP_Error( 'flxai_cloud', $lost ? $tok->get_error_message() : sprintf( __( 'Flux Cloud session could not be renewed: %s', 'flx-ai' ), $tok->get_error_message() ), $lost ? array( 'reconnect_url' => FLXK_Cloud::reconnect_url() ) : null );
	}
	return array(
		'base'  => untrailingslashit( (string) flxai_cloud_status()['base'] ),
		'key'   => (string) $tok,
		'cloud' => true,
	);
}
