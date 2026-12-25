<?php
/**
 * Başka eklentilerin kullandığı işlevler. Belge: docs/flx-login/API.md
 *
 * @package FLX_Login
 */

defined( 'ABSPATH' ) || exit;

/**
 * Sağlayıcının durumu. Gizli değer dönmez.
 *
 * @param string $provider google | apple.
 * @return array<string,mixed> id, label, enabled, configured, client_id, audiences, redirect_uri, flow (code|id_token), has_secret. Bilinmeyen sağlayıcı: boş dizi.
 */
function flxlg_provider( string $provider ): array {
	return FLXLG_Providers::info( $provider );
}

/**
 * Sağlayıcının giriş sayfası adresi.
 *
 * @param string              $provider google | apple.
 * @param array<string,mixed> $args     state ve nonce zorunlu. İsteğe bağlı: redirect_uri, client_id, response_type, response_mode, scope, prompt, login_hint, code_challenge.
 * @return string|WP_Error
 */
function flxlg_authorize_url( string $provider, array $args ) {
	return FLXLG_Providers::authorize_url( $provider, $args );
}

/**
 * Kimlik belirtecini doğrular: RS256 imza, iss, aud, azp, exp, iat, nonce.
 *
 * @param string              $provider google | apple.
 * @param string              $jwt      id_token.
 * @param array<string,mixed> $args     nonce (zorunlu), audience (string|array), now, user (Apple'ın "user" alanı).
 * @return array<string,mixed>|WP_Error sub, email, email_verified, authoritative, private_relay, first, last.
 */
function flxlg_verify_id_token( string $provider, string $jwt, array $args ) {
	return FLXLG_Providers::verify( $provider, $jwt, $args );
}

/** Bu kimliğe bağlı kullanıcı. */
function flxlg_find_user( string $provider, string $sub ): ?WP_User {
	return FLXLG_Identities::find_user( $provider, $sub );
}

/**
 * Kimliği hesaba bağlar. Yetki denetimi çağıranındır.
 *
 * @return true|WP_Error
 */
function flxlg_link( int $user_id, string $provider, string $sub, string $email = '' ) {
	return FLXLG_Identities::link( $user_id, $provider, $sub, $email );
}

/**
 * Bağlantıyı kaldırır; hesaba girmenin son yoluysa reddeder.
 *
 * @return true|WP_Error
 */
function flxlg_unlink( int $user_id, string $provider ) {
	return FLXLG_Identities::unlink( $user_id, $provider );
}

/**
 * Hesabın bağlantıları.
 *
 * @return array<string,array{email:string,created:int,last_used:int}>
 */
function flxlg_links( int $user_id ): array {
	return FLXLG_Identities::links( $user_id );
}

/**
 * Sağlayıcıdaki izni geri alır (Apple yenileme belirteci saklıysa). Saklı belirteç yoksa yapacak iş yoktur: true.
 *
 * @return true|WP_Error
 */
function flxlg_revoke( int $user_id, string $provider ) {
	return FLXLG_Identities::revoke( $user_id, $provider );
}
