<?php
/**
 * Belirteçler: erişim (flxat_), yenileme (flxar_) ve kişisel API anahtarı (flxak_).
 * Veritabanında yalnız sha256 özeti ve son 4 karakter (hint) durur.
 * REST isteklerinde `Authorization: Bearer <belirteç>` (ya da `X-FluxWP-Token`) kullanıcıyı belirler.
 *
 * @flx-lazy delete_user, after_password_reset, rest_authentication_errors, graphql_response_status_code, graphql_authentication_errors
 */

defined( 'ABSPATH' ) || exit;

const FLXAPP_PREFIX = array(
	'access'  => 'flxat_',
	'refresh' => 'flxar_',
	'key'     => 'flxak_',
);

/**
 * Yeni belirteç kaydeder, düz metni döndürür (yalnız bu anda görünür).
 *
 * @param string $kind access|refresh|key
 * @param array  $a    user_id, client_id, app_id, grant_id, name, scope, ttl (sn; 0 = süresiz)
 * @return string
 */
function flxapp_issue__lazy( $kind, array $a ) {
	global $wpdb;
	$token = flxapp_random( FLXAPP_PREFIX[ $kind ] );
	$now   = time();
	$ttl   = (int) ( $a['ttl'] ?? 0 );
	$wpdb->insert( // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery
		flxapp_table(),
		array(
			'kind'      => $kind,
			'hash'      => flxapp_hash( $token ),
			'hint'      => substr( $token, -4 ),
			'user_id'   => (int) $a['user_id'],
			'client_id' => substr( (string) ( $a['client_id'] ?? '' ), 0, 100 ),
			'app_id'    => substr( (string) ( $a['app_id'] ?? '' ), 0, 100 ),
			'grant_id'  => (string) ( $a['grant_id'] ?? '' ),
			'name'      => substr( (string) ( $a['name'] ?? '' ), 0, 190 ),
			'scope'     => substr( (string) ( $a['scope'] ?? '' ), 0, 190 ),
			'created'   => $now,
			'expires'   => $ttl > 0 ? $now + $ttl : 0,
		)
	);
	return $token;
}

/** Belirteç kaydını bulur (iptal/süre kontrolü yapmadan). */
function flxapp_find__lazy( $token ) {
	global $wpdb;
	if ( ! is_string( $token ) || strlen( $token ) < 20 || strlen( $token ) > 200 ) {
		return null;
	}
	$t = flxapp_table();
	return $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$t} WHERE hash = %s", flxapp_hash( $token ) ), ARRAY_A ); // phpcs:ignore WordPress.DB
}

function flxapp_is_live__lazy( $row ) {
	return $row && ! (int) $row['revoked'] && ( ! (int) $row['expires'] || (int) $row['expires'] > time() );
}

function flxapp_revoke_id__lazy( $id ) {
	global $wpdb;
	$wpdb->update( flxapp_table(), array( 'revoked' => 1 ), array( 'id' => (int) $id ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery
}

/** Bir oturumun (grant) tüm erişim ve yenileme belirteçlerini iptal eder. */
function flxapp_revoke_grant__lazy( $grant_id ) {
	global $wpdb;
	if ( '' === (string) $grant_id ) {
		return;
	}
	$wpdb->update( flxapp_table(), array( 'revoked' => 1 ), array( 'grant_id' => (string) $grant_id ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery
	/** Oturum kapandı (cihaz kaydı ve push belirteci de silinir). */
	do_action( 'flxapp_grant_revoked', (string) $grant_id );
}

/** Kullanıcı silinince ya da parolası değişince tüm belirteçleri iptal. */
function flxapp_revoke_user__lazy( $user_id ) {
	global $wpdb;
	$wpdb->update( flxapp_table(), array( 'revoked' => 1 ), array( 'user_id' => (int) $user_id ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery
	do_action( 'flxapp_user_revoked', (int) $user_id );
}
add_action( 'delete_user', 'flxapp_revoke_user' );
add_action(
	'after_password_reset',
	function ( $user ) {
		flxapp_revoke_user( $user->ID );
	}
);

/** Süresi geçmiş/iptal kayıtları ara sıra temizler (cron'a güvenmeden, istek başına küçük olasılıkla). */
function flxapp_gc__lazy() {
	global $wpdb;
	$t   = flxapp_table();
	$old = time() - 30 * DAY_IN_SECONDS;
	$wpdb->query( $wpdb->prepare( "DELETE FROM {$t} WHERE ( revoked = 1 AND created < %d ) OR ( expires > 0 AND expires < %d ) LIMIT 500", $old, $old ) ); // phpcs:ignore WordPress.DB
}

/** İstekteki belirteç (Bearer ya da X-FluxWP-Token). Yalnız bizim öneklerimiz. */
function flxapp_request_token__lazy() {
	$auth = (string) wp_unslash( $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '' ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
	if ( '' === $auth && function_exists( 'getallheaders' ) ) {
		foreach ( (array) getallheaders() as $k => $v ) {
			if ( 'authorization' === strtolower( $k ) ) {
				$auth = (string) $v;
			}
		}
	}
	$token = 0 === stripos( $auth, 'Bearer ' ) ? trim( substr( $auth, 7 ) ) : trim( (string) wp_unslash( $_SERVER['HTTP_X_FLUXWP_TOKEN'] ?? $_SERVER['HTTP_X_FLX_TOKEN'] ?? '' ) ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
	if ( 0 === strpos( $token, FLXAPP_PREFIX['access'] ) || 0 === strpos( $token, FLXAPP_PREFIX['key'] ) ) {
		return preg_replace( '/[^A-Za-z0-9_\-]/', '', $token );
	}
	return '';
}

/**
 * Bu istekte kullanılan belirteç kaydı (yoksa null). REST yanıtları ve /me için.
 */
/** @return array<string, mixed>|null */
function flxapp_current_token__lazy( $set = null ) {
	static $row = null;
	if ( null !== $set ) {
		$row = $set;
	}
	return $row;
}

/*
 * Belirteçle gelen REST isteği çerez nonce'u istemez. Çerez de geçerliyse WordPress (rest_cookie_check_errors,
 * öncelik 100) nonce yok diye kullanıcıyı sıfırlar; bu yüzden belirteçle doğrulanan istekte true döneriz.
 * Belirteç verilmiş ama geçersizse 401 dön ki istemci yenilemeyi denesin (sessizce anonim olmasın).
 */
add_filter(
	'rest_authentication_errors',
	function ( $result ) {
		if ( null !== $result && true !== $result ) {
			return $result;
		}
		if ( '' === flxapp_request_token() ) {
			return $result;
		}
		if ( ! flxapp_current_token() ) {
			return new WP_Error( 'flxapp_invalid_token', __( 'The token is invalid or expired.', 'flx-app' ), array( 'status' => 401 ) );
		}
		return true;
	},
	50
);

/** Kullanıcının kişisel API anahtarları ve oturumları (yönetim ekranı için). */
/** @return list<array<string, mixed>> */
function flxapp_user_tokens( $user_id = 0, $kinds = array( 'key', 'refresh' ) ) {
	global $wpdb;
	$t    = flxapp_table();
	$in   = implode( ',', array_fill( 0, count( $kinds ), '%s' ) );
	$args = $kinds;
	$sql  = "SELECT * FROM {$t} WHERE kind IN ({$in}) AND revoked = 0 AND ( expires = 0 OR expires > %d )";
	$args[] = time();
	if ( $user_id ) {
		$sql   .= ' AND user_id = %d';
		$args[] = (int) $user_id;
	}
	$sql .= ' ORDER BY id DESC LIMIT 500';
	return (array) $wpdb->get_results( $wpdb->prepare( $sql, $args ), ARRAY_A ); // phpcs:ignore WordPress.DB
}

/** Bir grant'ın son kullanım zamanı (erişim belirteçleri dahil). */
/** @return int */
function flxapp_grant_last_used( $grant_id ) {
	global $wpdb;
	$t = flxapp_table();
	return (int) $wpdb->get_var( $wpdb->prepare( "SELECT MAX(last_used) FROM {$t} WHERE grant_id = %s", $grant_id ) ); // phpcs:ignore WordPress.DB
}

/*
 * GraphQL'de de geçersiz/süresi dolmuş belirteç sessizce anonim olmaz: HTTP 401 döner, istemci yenilemeyi dener
 * (REST'teki `flxapp_invalid_token` ile aynı). `flx` kapsamı olmayan belirteç (yalnız `mcp`) GraphQL'e giremez: 403.
 */
add_filter(
	'graphql_response_status_code',
	function ( $status ) {
		if ( ! empty( $GLOBALS['flxapp_graphql_scope_denied'] ) ) {
			return 403;
		}
		if ( '' !== flxapp_request_token() && ! flxapp_current_token() ) {
			return 401;
		}
		return $status;
	}
);

/*
 * WPGraphQL, Authorization başlığı olmayan oturumlu isteği çerez sayıp nonce ister, yoksa konuğa düşürür.
 * Belirteçle kimliği biz doğruladık (başlık `X-FluxWP-Token` de olabilir): kimlik korunur.
 */
add_filter(
	'graphql_authentication_errors',
	function ( $result ) {
		return flxapp_current_token() ? false : $result;
	}
);
