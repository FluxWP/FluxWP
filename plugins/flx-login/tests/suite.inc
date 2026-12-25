<?php
/**
 * Flux Login test paketi; çalıştırma: tests/login-test.php
 *
 * Google ve Apple yereldir: anahtarlar burada üretilir, `pre_http_request` her isteği karşılar; bilinmeyen adrese
 * giden istek testi düşürür.
 *
 * @package FLX_Login
 */

// phpcs:ignoreFile
require __DIR__ . '/lib.inc';
require_once ABSPATH . 'wp-admin/includes/user.php';

const T_GOOGLE = '123456789012-test0abc.apps.googleusercontent.com';
const T_APPLE  = 'com.ornek.web';
const T_NONCE  = 'n0nce-0123456789abcdef';

foreach ( array( 'flxlg_endpoints', 'flxlg_redirect_uri' ) as $h ) {
	remove_all_filters( $h ); // Tarayıcı testinin sahte sağlayıcısı bu sitede bağlı olabilir.
}
$rsa   = t_rsa( 'k1' );
$other = t_rsa( 'k1' ); // Aynı kid, başka anahtar.
$ec    = openssl_pkey_new( array( 'private_key_type' => OPENSSL_KEYTYPE_EC, 'curve_name' => 'prime256v1' ) );
openssl_pkey_export( $ec, $p8 );

$GLOBALS['t_jwks']  = array( $rsa['jwk'] );
$GLOBALS['t_token'] = array( 200, array() );
$reply              = static fn( $code, $body ) => array( 'headers' => array(), 'body' => wp_json_encode( $body ), 'response' => array( 'code' => $code, 'message' => '' ), 'cookies' => array(), 'filename' => null );
add_filter(
	'pre_http_request',
	static function ( $pre, $args, $url ) use ( $reply ) {
		$GLOBALS['t_http'][] = array( $url, $args['body'] ?? array() );
		if ( false !== strpos( $url, '/oauth2/v3/certs' ) || false !== strpos( $url, '/auth/keys' ) ) {
			return null === $GLOBALS['t_jwks'] ? new WP_Error( 'http', 'kapalı' ) : $reply( 200, array( 'keys' => $GLOBALS['t_jwks'] ) );
		}
		if ( preg_match( '#^https://(oauth2\.googleapis\.com|appleid\.apple\.com/auth)/token$#', $url ) ) {
			return $reply( $GLOBALS['t_token'][0], $GLOBALS['t_token'][1] );
		}
		if ( 'https://appleid.apple.com/auth/revoke' === $url ) {
			return $reply( $GLOBALS['t_revoke'] ?? 200, array() );
		}
		++$GLOBALS['t_fail'];
		echo "  FAIL dışarı istek: $url\n";
		return new WP_Error( 'http', 'test' );
	},
	1,
	3
);
$mails = array();
add_filter( 'pre_wp_mail', static function ( $r, $a ) use ( &$mails ) { $mails[] = $a; return true; }, 1, 2 );

$keep = array();
foreach ( array( 'flxlg_settings', 'flxlg_secrets', 'flxlg_status', 'flxlg_jwks_google', 'flxlg_jwks_apple', 'users_can_register', 'default_role' ) as $o ) {
	$keep[ $o ] = get_option( $o );
}
$set = static function ( array $s ) {
	update_option( 'flxlg_settings', $s + array( 'google_on' => 1, 'google_client_id' => T_GOOGLE, 'apple_on' => 1, 'apple_client_id' => T_APPLE, 'register' => 'always' ) );
};
delete_option( 'flxlg_secrets' );
delete_option( 'flxlg_jwks_google' );
delete_option( 'flxlg_jwks_apple' );
$set( array() );
t_reset_rates();
$v    = static fn( string $jwt, array $a = array(), string $p = 'google' ) => flxlg_verify_id_token( $p, $jwt, $a + array( 'nonce' => T_NONCE ) );
$made = array();
register_shutdown_function(
	static function () use ( $keep, &$made ) {
		foreach ( $made as $u ) {
			wp_delete_user( $u instanceof WP_User ? $u->ID : (int) $u );
		}
		foreach ( $keep as $o => $val ) {
			false === $val ? delete_option( $o ) : update_option( $o, $val );
		}
	}
);

echo "Belirteç denetimi\n";
$good = $v( t_jwt( t_google(), $rsa ) );
t_ok( ! is_wp_error( $good ) && '1000000001' === $good['sub'] && 'ayse.test@gmail.com' === $good['email'] && true === $good['email_verified'] && true === $good['authoritative'] && false === $good['private_relay'] && 'Ayşe' === $good['first'] && 'Örnek' === $good['last'], 'geçerli Google belirteci', $good );
t_err( 'signature', $v( t_jwt( t_google(), $other ) ), 'başka anahtarla imzalı' );
$jwt = t_jwt( t_google(), $rsa );
$p   = explode( '.', $jwt );
t_err( 'signature', $v( $p[0] . '.' . t_b64( wp_json_encode( t_google( array( 'sub' => '999' ) ) ) ) . '.' . $p[2] ), 'içeriği değiştirilmiş' );
t_err( 'token', $v( t_b64( '{"alg":"none","kid":"k1"}' ) . '.' . $p[1] . '.' . t_b64( 'x' ) ), 'alg none' );
$hs = t_b64( wp_json_encode( array( 'alg' => 'HS256', 'kid' => 'k1' ) ) ) . '.' . $p[1];
t_err( 'token', $v( $hs . '.' . t_b64( hash_hmac( 'sha256', $hs, FLXLG_Jwt::rsa_pem( $rsa['jwk'] ), true ) ) ), 'ortak anahtarla HS256 (algoritma karıştırma)' );
t_err( 'token', $v( t_jwt( t_google(), $rsa, array( 'crit' => array( 'exp' ) ) ) ), 'bilinmeyen crit başlığı' );
t_err( 'token', $v( 'bozuk' ), 'JWT olmayan metin' );
t_err( 'token', $v( str_repeat( 'a', 9000 ) ), 'çok uzun metin' );
t_err( 'nonce', $v( t_jwt( t_google( array( 'nonce' => 'baska-nonce-0123456' ) ), $rsa ) ), 'nonce farklı' );
t_err( 'nonce', $v( t_jwt( t_google( array( 'nonce' => null ) ), $rsa ) ), 'nonce yok' );
t_err( 'nonce', flxlg_verify_id_token( 'google', $jwt, array() ), 'çağıran nonce vermedi: reddedilir' );
t_err( 'audience', $v( t_jwt( t_google( array( 'aud' => 'baska.apps.googleusercontent.com' ) ), $rsa ) ), 'başka istemci (aud)' );
t_err( 'audience', $v( t_jwt( t_google( array( 'azp' => 'baska.apps.googleusercontent.com' ) ), $rsa ) ), 'başka istemci (azp)' );
t_err( 'audience', $v( t_jwt( t_google( array( 'aud' => array( T_GOOGLE, 'x' ) ) ), $rsa ) ), 'birden çok aud' );
t_err( 'issuer', $v( t_jwt( t_google( array( 'iss' => 'https://accounts.google.com.kotu.test' ) ), $rsa ) ), 'başka veren (iss)' );
t_err( 'issuer', $v( t_jwt( t_google(), $rsa ), array( 'audience' => T_GOOGLE ), 'apple' ), 'Google belirteci Apple yerine' );
t_err( 'expired', $v( t_jwt( t_google( array( 'exp' => time() - 1 ) ), $rsa ) ), 'süresi dolmuş' );
t_err( 'expired', $v( t_jwt( t_google( array( 'iat' => time() - 700 ) ), $rsa ) ), '10 dakikadan eski' );
t_err( 'expired', $v( t_jwt( t_google( array( 'iat' => time() + 300 ) ), $rsa ) ), 'gelecekte verilmiş' );
t_err( 'expired', $v( t_jwt( t_google( array( 'exp' => (string) ( time() + 99 ) ) ), $rsa ) ), 'exp sayı değil' );
t_err( 'expired', $v( $jwt, array( 'now' => time() + 7200 ) ), '`now` ile ileri saat' );
t_err( 'subject', $v( t_jwt( t_google( array( 'sub' => "1' OR 1" ) ), $rsa ) ), 'bozuk sub' );
$weak            = t_rsa( 'zayif', 1024 );
$GLOBALS['t_jwks'] = array( $rsa['jwk'], $weak['jwk'] );
update_option( 'flxlg_jwks_google', array() );
t_err( 'signature', $v( t_jwt( t_google(), $weak ) ), '1024 bit anahtar' );
$r = $v( t_jwt( t_google( array( 'email' => 'ali@sirket.test' ) ), $rsa ) );
t_ok( true === $r['email_verified'] && false === $r['authoritative'], 'Gmail / Workspace dışı adres: doğrulanmış ama sahibi Google değil', $r );
$r = $v( t_jwt( t_google( array( 'email' => 'ali@sirket.test', 'hd' => 'sirket.test' ) ), $rsa ) );
t_ok( true === $r['authoritative'], 'Workspace adresi (hd)' );
$r = $v( t_jwt( t_google( array( 'email_verified' => false ) ), $rsa ) );
t_ok( false === $r['email_verified'] && false === $r['authoritative'], 'doğrulanmamış Gmail' );
$r = $v( t_jwt( t_google( array( 'given_name' => '<b>x</b>' ) ), $rsa ) );
t_ok( '' === $r['first'], 'addaki HTML atılır' );
$r = $v( t_jwt( t_apple( array( 'email' => 'abc@privaterelay.appleid.com', 'is_private_email' => 'true' ) ), $rsa ), array( 'user' => '{"name":{"firstName":"Can","lastName":"Elma"}}' ), 'apple' );
t_ok( ! is_wp_error( $r ) && $r['private_relay'] && $r['authoritative'] && 'Can' === $r['first'], 'Apple: gizli adres, ad belirteç dışından', $r );
$r = $v( t_jwt( t_apple( array( 'aud' => 'com.ornek.ios' ) ), $rsa ), array(), 'apple' );
t_err( 'audience', $r, 'uygulama kimliği listede yokken' );
add_filter( 'flxlg_audiences', $aud = static fn( $l, $p ) => 'apple' === $p ? array_merge( $l, array( 'com.ornek.ios' ) ) : $l, 10, 2 );
t_ok( ! is_wp_error( $v( t_jwt( t_apple( array( 'aud' => 'com.ornek.ios' ) ), $rsa ), array(), 'apple' ) ), 'flxlg_audiences ile kabul edilir' );
t_err( 'audience', $v( t_jwt( t_apple( array( 'aud' => 'com.ornek.ios' ) ), $rsa ), array( 'audience' => T_APPLE ), 'apple' ), 'web akışı yalnız kendi istemcisini kabul eder' );
remove_filter( 'flxlg_audiences', $aud );

echo "İmza anahtarları\n";
$GLOBALS['t_http'] = array();
$v( $jwt );
$v( $jwt );
t_ok( ! $GLOBALS['t_http'], 'önbellekten okunur' );
$old = array( 'keys' => array( $rsa['jwk'] ), 'at' => time() - 2 * DAY_IN_SECONDS, 'tried' => 0 );
$GLOBALS['t_jwks'] = null;
update_option( 'flxlg_jwks_google', $old );
t_ok( ! is_wp_error( $v( $jwt ) ), 'sağlayıcı kapalıyken 2 günlük anahtar kullanılır' );
$GLOBALS['t_http'] = array();
$v( $jwt );
t_ok( ! $GLOBALS['t_http'], 'kapalı sağlayıcı her girişte yeniden sorulmaz' );
update_option( 'flxlg_jwks_google', array( 'at' => time() - 8 * DAY_IN_SECONDS ) + $old );
t_err( 'unavailable', $v( $jwt ), '8 günlük anahtar kullanılmaz' );
delete_option( 'flxlg_jwks_google' );
t_err( 'unavailable', $v( $jwt ), 'hiç anahtar yoksa doğrulamasız geçmez' );
$new               = t_rsa( 'k2' );
$GLOBALS['t_jwks'] = array( $new['jwk'] );
update_option( 'flxlg_jwks_google', array( 'at' => time(), 'tried' => time() - 90 ) + $old );
t_ok( ! is_wp_error( $v( t_jwt( t_google(), $new ) ) ), 'anahtar değişince yenisi alınır' );
$GLOBALS['t_http'] = array();
t_err( 'signature', $v( t_jwt( t_google(), t_rsa( 'uydurma' ) ) ), 'uydurma kid' );
t_ok( ! $GLOBALS['t_http'], 'uydurma kid dakikada birden çok istek açtırmaz' );
$GLOBALS['t_jwks'] = array( $rsa['jwk'] );
delete_option( 'flxlg_jwks_google' );

echo "Giriş adresi\n";
$url = flxlg_authorize_url( 'google', array( 'state' => str_repeat( 's', 20 ), 'nonce' => str_repeat( 'n', 20 ) ) );
parse_str( (string) wp_parse_url( $url, PHP_URL_QUERY ), $q );
t_ok( 'id_token' === $q['response_type'] && 'form_post' === $q['response_mode'] && T_GOOGLE === $q['client_id'] && flxlg_url( 'google' ) === $q['redirect_uri'], 'gizli anahtar yokken id_token + form_post', $q );
flxlg_secret_set( 'google_secret', 'GOCSPX-gizli-deger-123' );
parse_str( (string) wp_parse_url( flxlg_authorize_url( 'google', array( 'state' => str_repeat( 's', 20 ), 'nonce' => str_repeat( 'n', 20 ), 'code_challenge' => 'abc' ) ), PHP_URL_QUERY ), $q );
t_ok( 'code' === $q['response_type'] && ! isset( $q['response_mode'] ) && 'S256' === $q['code_challenge_method'], 'gizli anahtar varken kod + PKCE' );
parse_str( (string) wp_parse_url( flxlg_authorize_url( 'google', array( 'state' => str_repeat( 's', 20 ), 'nonce' => str_repeat( 'n', 20 ), 'response_type' => 'id_token', 'response_mode' => '', 'redirect_uri' => 'https://rotalingo.com/baglanti.html' ) ), PHP_URL_QUERY ), $q );
t_ok( 'id_token' === $q['response_type'] && ! isset( $q['response_mode'] ) && 'https://rotalingo.com/baglanti.html' === $q['redirect_uri'], 'çağıran akışı ve dönüş adresini seçebilir' );
t_err( 'state', flxlg_authorize_url( 'google', array() ), 'state ve nonce zorunlu' );
$raw = wp_json_encode( array( get_option( 'flxlg_secrets' ), flxlg_provider( 'google' ), FLXLG_Settings_Service::view() ) );
t_ok( false === strpos( $raw, 'gizli-deger' ) && true === flxlg_provider( 'google' )['has_secret'], 'gizli anahtar şifreli saklanır, hiçbir okumada dönmez' );

echo "Bağlama politikası\n";
$claims = static fn( array $o = array() ) => $o + array( 'sub' => '2000', 'email' => 'x@gmail.com', 'email_verified' => true, 'authoritative' => true, 'private_relay' => false, 'first' => 'A', 'last' => 'B' );
$made[] = $u = t_user( 'uye1@gmail.com' );
$r      = FLXLG_Accounts::resolve( 'google', $claims( array( 'email' => 'uye1@gmail.com' ) ) );
t_ok( 'link' === $r['do'] && $u->ID === $r['user']->ID, 'Gmail eşleşmesi: kendiliğinden bağlanır' );
$r = FLXLG_Accounts::resolve( 'google', $claims( array( 'email' => 'uye1@gmail.com', 'authoritative' => false ) ) );
t_ok( 'password' === $r['do'], 'sahibi Google olmayan adres: parola istenir' );
add_filter( 'flxlg_link_policy', $f = static fn() => 'auto' );
$r = FLXLG_Accounts::resolve( 'google', $claims( array( 'email' => 'uye1@gmail.com', 'authoritative' => false ) ) );
t_ok( 'password' === $r['do'], 'filtre `auto` dese de gevşetemez' );
$made[] = $boss = t_user( 'mudur@gmail.com', 'administrator' );
$made[] = $ed   = t_user( 'yazar@gmail.com', 'editor' );
t_ok( 'password' === FLXLG_Accounts::resolve( 'google', $claims( array( 'email' => 'mudur@gmail.com' ) ) )['do'] && 'password' === FLXLG_Accounts::resolve( 'google', $claims( array( 'email' => 'yazar@gmail.com' ) ) )['do'], 'yönetici ve editör: filtreyle bile kendiliğinden bağlanmaz' );
remove_filter( 'flxlg_link_policy', $f );
$made[] = $cap = t_user( 'ozel@gmail.com' );
$cap->add_cap( 'flxrl_manage_members' );
t_ok( 'password' === FLXLG_Accounts::resolve( 'google', $claims( array( 'email' => 'ozel@gmail.com' ) ) )['do'], 'tek bir ek yetki de yönetim sayılır' );
add_filter( 'flxlg_link_policy', $f = static fn() => 'deny' );
t_err( 'refused', FLXLG_Accounts::resolve( 'google', $claims( array( 'email' => 'uye1@gmail.com' ) ) ), 'filtre sıkılaştırabilir (deny)' );
remove_filter( 'flxlg_link_policy', $f );
t_err( 'no_email', FLXLG_Accounts::resolve( 'google', $claims( array( 'email_verified' => false ) ) ), 'doğrulanmamış adres' );
t_ok( 'register' === FLXLG_Accounts::resolve( 'google', $claims() )['do'], 'hesap yok: kayıt' );
$set( array( 'register' => 'never' ) );
t_err( 'no_account', FLXLG_Accounts::resolve( 'google', $claims() ), 'kayıt kapalı' );
$set( array( 'register' => 'site' ) );
update_option( 'users_can_register', 0 );
$shop = class_exists( 'WooCommerce' ) && 'yes' === get_option( 'woocommerce_enable_myaccount_registration' );
t_ok( $shop === FLXLG_Accounts::can_register( 'google', $claims() ), 'kayıt sitenin ayarını izler' );
$set( array() );
update_option( 'default_role', 'editor' );
t_ok( ! in_array( FLXLG_Accounts::role(), array( 'editor', 'administrator' ), true ), 'varsayılan rol yetkiliyse yeni üye o rolü almaz' );
update_option( 'default_role', 'subscriber' );

echo "Bağlantılar\n";
t_ok( true === flxlg_link( $u->ID, 'google', '3000', 'Uye1@gmail.com' ) && $u->ID === flxlg_find_user( 'google', '3000' )->ID && 'uye1@gmail.com' === flxlg_links( $u->ID )['google']['email'], 'bağla, bul, listele' );
t_ok( true === flxlg_link( $u->ID, 'google', '3000' ), 'aynı bağlantı yeniden: sorun değil' );
t_err( 'taken', flxlg_link( $boss->ID, 'google', '3000' ), 'aynı kimlik iki hesaba bağlanmaz' );
t_err( 'other_identity', flxlg_link( $u->ID, 'google', '3001' ), 'hesaba ikinci Google bağlanmaz' );
t_err( 'other_identity', FLXLG_Accounts::resolve( 'google', $claims( array( 'sub' => '3009', 'email' => 'uye1@gmail.com' ) ) ), 'başka Google kimliği aynı e-postayla giremez' );
t_err( 'link', flxlg_link( 999999999, 'google', '3002' ), 'olmayan kullanıcı' );
t_err( 'link', flxlg_link( $u->ID, 'facebook', '3002' ), 'bilinmeyen sağlayıcı' );
t_ok( true === flxlg_unlink( $u->ID, 'google' ) && null === flxlg_find_user( 'google', '3000' ), 'parolası olan hesapta kaldırılır' );
t_err( 'not_linked', flxlg_unlink( $u->ID, 'google' ), 'bağlı olmayanı kaldırma' );
$n      = FLXLG_Accounts::create( 'google', $claims( array( 'sub' => '4000', 'email' => 'yeni.uye@gmail.com' ) ) );
$made[] = $n;
t_ok( $n instanceof WP_User && 'A' === $n->first_name && $n->ID === flxlg_find_user( 'google', '4000' )->ID && ! user_can( $n, 'edit_posts' ), 'yeni hesap açılır ve bağlanır', $n );
t_err( 'last_method', flxlg_unlink( $n->ID, 'google' ), 'son giriş yolu kaldırılamaz' );
flxlg_link( $n->ID, 'apple', 'apple.4000' );
t_ok( true === flxlg_unlink( $n->ID, 'google' ), 'Apple da bağlıyken Google kaldırılır' );
t_err( 'last_method', flxlg_unlink( $n->ID, 'apple' ), 'kalan son yol yine korunur' );
$set( array( 'google_on' => 0 ) );
flxlg_link( $n->ID, 'google', '4001' );
t_err( 'last_method', flxlg_unlink( $n->ID, 'apple' ), 'kapalı sağlayıcı giriş yolu sayılmaz' );
$set( array() );
wp_set_password( 'Yeni-Parola-9', $n->ID );
t_ok( true === flxlg_unlink( $n->ID, 'apple' ), 'parola belirleyince kaldırılabilir' );
t_err( 'register', FLXLG_Accounts::create( 'google', $claims( array( 'sub' => '4009', 'email' => 'yeni.uye@gmail.com' ) ) ), 'var olan e-postaya ikinci hesap açılmaz' );
$before = count_users()['total_users'];
flxlg_link( $u->ID, 'google', '4100' );
t_err( 'taken', FLXLG_Accounts::create( 'google', $claims( array( 'sub' => '4100', 'email' => 'yarim@gmail.com' ) ) ), 'kimlik o sırada başkasına bağlandı' );
t_ok( count_users()['total_users'] === $before, 'yarım hesap kalmaz' );
$mails = array();
$s1    = WP_Session_Tokens::get_instance( $cap->ID );
$s1->create( time() + 999 );
$made[] = $old1 = t_user( 'eski@gmail.com' );
$s1     = WP_Session_Tokens::get_instance( $old1->ID );
$s1->create( time() + 999 );
FLXLG_Accounts::auto_link( $old1, 'google', $claims( array( 'sub' => '4200', 'email' => 'eski@gmail.com' ) ) );
t_ok( ! $s1->get_all() && 1 === count( $mails ), 'adresi hiç doğrulanmamış hesap bağlanınca açık oturumlar kapanır, sahibine yazılır', count( $mails ) );

$made[] = $pre = t_user( 'onceden@gmail.com' ); // Hesabı başkası önceden açmış: kendi parolası, kendi Apple'ı, uygulama parolası.
wp_set_password( 'Saldirgan-Parola-1', $pre->ID );
flxlg_link( $pre->ID, 'apple', 'saldirgan.apple', 'baska@icloud.com' );
WP_Application_Passwords::create_new_application_password( $pre->ID, array( 'name' => 'x' ) );
t_ok( true === FLXLG_Accounts::auto_link( $pre, 'google', $claims( array( 'sub' => '4300', 'email' => 'onceden@gmail.com' ) ) ), 'gerçek sahibi Google ile bağlanır' );
$now = get_userdata( $pre->ID );
t_ok( ! wp_check_password( 'Saldirgan-Parola-1', $now->user_pass, $pre->ID ), 'önceden konan parola artık çalışmaz' );
t_ok( array( 'google' ) === array_keys( flxlg_links( $pre->ID ) ) && ! flxlg_find_user( 'apple', 'saldirgan.apple' ), 'önceden bağlanan kimlik kalkar' );
t_ok( ! WP_Application_Passwords::get_user_application_passwords( $pre->ID ), 'uygulama parolaları silinir' );
t_err( 'last_method', flxlg_unlink( $pre->ID, 'google' ), 'devralınan hesabın parolası yok sayılır' );
wp_set_password( 'Sahibinin-Parolasi-2', $pre->ID );
t_ok( true === FLXLG_Accounts::auto_link( get_userdata( $pre->ID ), 'apple', $claims( array( 'sub' => 'sahibi.apple', 'email' => 'onceden@gmail.com' ) ) ) && wp_check_password( 'Sahibinin-Parolasi-2', get_userdata( $pre->ID )->user_pass, $pre->ID ), 'adresi kanıtlanmış hesabın parolası korunur' );
$made[] = $kod = t_user( 'kod.yolu@example.test' );
wp_set_password( 'Saldirgan-Parola-3', $kod->ID );
t_ok( FLXLG_Accounts::claim( get_userdata( $kod->ID ) ) && ! wp_check_password( 'Saldirgan-Parola-3', get_userdata( $kod->ID )->user_pass, $kod->ID ), 'e-posta koduyla ilk girişte de devralınır' );
$made[] = $rst = t_user( 'sifirlayan@example.test' );
reset_password( $rst, 'Sifirlanan-Parola-4' );
t_ok( ! FLXLG_Accounts::claim( get_userdata( $rst->ID ) ), 'parolasını e-postayla sıfırlayan kişinin adresi kanıtlanmıştır' );
t_ok( ! FLXLG_Accounts::claim( get_userdata( 1 ) ), 'yönetim hesabına dokunulmaz' );

echo "Oturum izni\n";
t_ok( true === FLXLG_Accounts::allowed( $u, 'google', 'web' ), 'olağan üye' );
add_filter( 'wp_authenticate_user', $f = static fn( $x ) => new WP_Error( 'kapali', 'Hesap duraklatıldı.' ) );
t_err( 'refused', FLXLG_Accounts::allowed( $u, 'google', 'web' ), 'duraklatılmış hesap (wp_authenticate_user)' );
remove_filter( 'wp_authenticate_user', $f );
if ( function_exists( 'flxr_set_user_active' ) ) {
	wp_set_current_user( 1 );
	flxr_set_user_active( $u->ID, false );
	t_err( 'refused', FLXLG_Accounts::allowed( $u, 'google', 'web' ), 'Flux Admin\'de pasif yapılan üye' );
	flxr_set_user_active( $u->ID, true );
	wp_set_current_user( 0 );
}
$login = 0;
add_action( 'wp_login', static function () use ( &$login ) { ++$login; } );
add_filter( 'flxlg_session_allowed', $f = static fn() => false );
t_err( 'refused', FLXLG_Accounts::sign_in( $u, 'google' ), 'flxlg_session_allowed = false' );
t_ok( 0 === $login && ! WP_Session_Tokens::get_instance( $u->ID )->get_all(), 'reddedilen girişte çerez ve wp_login yok' );
remove_filter( 'flxlg_session_allowed', $f );
add_filter( 'send_auth_cookies', '__return_false' );
t_ok( true === FLXLG_Accounts::sign_in( $u, 'google' ) && 1 === $login && flxlg_links( $u->ID )['google']['last_used'] > 0, 'giriş: çerez, wp_login, son kullanım' );
add_filter( 'flxapp_otp_second_step', '__return_true' );
t_err( 'second_step', FLXLG_Accounts::allowed( $u, 'google', 'app' ), 'iki adımlı doğrulaması olan üye uygulama belirteci alamaz' );
t_ok( true === FLXLG_Accounts::allowed( $u, 'google', 'web' ), 'tarayıcıda ikinci adım oturumun kendisinde bekler' );
remove_filter( 'flxapp_otp_second_step', '__return_true' );
add_filter( 'attach_session_information', $f = static fn( $i ) => $i + array( 'flx2fa' => 'wait' ) );
FLXLG_Accounts::sign_in( $u, 'google' );
$rows = WP_Session_Tokens::get_instance( $u->ID )->get_all();
t_ok( 'wait' === ( end( $rows )['flx2fa'] ?? '' ), 'iki adımlı doğrulamanın oturum işareti sosyal girişte de yazılır' );
remove_filter( 'attach_session_information', $f );
add_filter( 'login_redirect', $f = static fn() => site_url( 'wp-login.php?action=flxr_2fa' ), 1000 );
t_ok( false !== strpos( FLXLG_Accounts::destination( $u, home_url( '/uye/' ) ), 'action=flxr_2fa' ), 'login_redirect kişiyi ikinci adıma götürür' );
remove_filter( 'login_redirect', $f, 1000 );
t_ok( false === strpos( FLXLG_Accounts::destination( $u, 'https://kotu.test/' ), 'kotu.test' ), 'başka siteye yönlendirme yok' );

echo "Parola ile bağlama\n";
t_reset_rates();
$made[] = $pw = t_user( 'parolali@sirket.test' );
$d      = array( 'user' => $pw->ID, 'provider' => 'google', 'claims' => $claims( array( 'sub' => '5000', 'email' => 'parolali@sirket.test', 'authoritative' => false ) ) );
t_err( 'password', FLXLG_Pages::with_password( $d, 'yanlis' ), 'yanlış parola' );
t_err( 'password', FLXLG_Pages::with_password( $d, '' ), 'boş parola' );
t_ok( null === flxlg_find_user( 'google', '5000' ), 'yanlış parolayla bağlanmaz' );
$r = FLXLG_Pages::with_password( $d, 'Dogru-Parola-1' );
t_ok( $r instanceof WP_User && $pw->ID === flxlg_find_user( 'google', '5000' )->ID, 'doğru parola: bağlanır' );
for ( $i = 0; $i < 5; $i++ ) {
	$r = FLXLG_Pages::with_password( $d, 'yanlis' );
}
t_err( 'rate', $r, 'parola denemesi sınırlı' );
$r = FLXLG_Pages::with_consent( array( 'provider' => 'google', 'claims' => $claims( array( 'sub' => '5100', 'email' => 'onaysiz@gmail.com' ) ) ), false );
t_err( 'consent', $r, 'onaysız hesap açılmaz' );
t_ok( ! email_exists( 'onaysiz@gmail.com' ), 'onaysız kayıt iz bırakmaz' );

echo "E-posta kodu\n";
t_reset_rates();
$set( array( 'code_on' => 1 ) );
$_COOKIE['flxlg_b'] = str_repeat( 'a', 64 );
$mails              = array();
$code               = static function () use ( &$mails ) {
	$m = end( $mails );
	return $m && preg_match( '/\b(\d{6})\b/', wp_strip_all_tags( $m['message'] ) . ' ' . $m['subject'], $x ) ? $x[1] : '';
};
t_ok( true === FLXLG_Code::start( 'uye1@gmail.com' ) && '' !== $code(), 'kod gider', $mails );
$c = $code();
t_err( 'code', FLXLG_Code::verify( 'uye1@gmail.com', '000000' === $c ? '000001' : '000000' ), 'yanlış kod' );
$_COOKIE['flxlg_b'] = str_repeat( 'b', 64 );
t_err( 'code', FLXLG_Code::verify( 'uye1@gmail.com', $c ), 'başka tarayıcıda çalışmaz' );
$_COOKIE['flxlg_b'] = str_repeat( 'a', 64 );
$r = FLXLG_Code::verify( 'uye1@gmail.com', $c );
t_ok( ! is_wp_error( $r ) && 'uye1@gmail.com' === $r['email'], 'doğru kod', $r );
t_err( 'code', FLXLG_Code::verify( 'uye1@gmail.com', $c ), 'aynı kod ikinci kez çalışmaz' );
$mails = array();
t_ok( true === FLXLG_Code::start( 'mudur@gmail.com' ) && ! $mails, 'yöneticiye kod gitmez, yanıt aynı' );
t_ok( true === FLXLG_Code::start( 'ozel@gmail.com' ) && ! $mails, 'tek bir yönetim yetkisi olana da gitmez' );
$set( array( 'code_on' => 1, 'register' => 'never' ) );
t_ok( true === FLXLG_Code::start( 'olmayan@gmail.com' ) && ! $mails, 'olmayan hesaba kod gitmez, yanıt aynı' );
t_reset_rates();
FLXLG_Code::start( 'uye1@gmail.com' );
$c = $code();
for ( $i = 0; $i < 5; $i++ ) {
	FLXLG_Code::verify( 'uye1@gmail.com', '000000' === $c ? '000001' : '000000' );
}
FLXLG_Code::start( 'uye1@gmail.com' );
t_err( 'rate', FLXLG_Code::verify( 'uye1@gmail.com', $code() ), '5 yanlıştan sonra yeni kod da çalışmaz' );
$set( array() );
t_err( 'code_off', FLXLG_Code::start( 'uye1@gmail.com' ), 'kapalıyken' );

echo "Uygulama (REST)\n";
t_reset_rates();
$ver = str_repeat( 'v', 50 );
$chl = t_b64( hash( 'sha256', $ver, true ) );
$go  = static function ( array $over = array(), array $body = array() ) use ( $ver, $chl, $rsa ) {
	$s = t_rest( '/flx-login/v1/start', array( 'provider' => 'google', 'challenge' => $chl ) );
	return array( $s, t_rest( '/flx-login/v1/exchange', $body + array( 'provider' => 'google', 'state' => $s['state'] ?? '', 'verifier' => $ver, 'id_token' => t_jwt( t_google( $over + array( 'nonce' => $s['nonce'] ?? '' ) ), $rsa ) ) ) );
};
flxlg_unlink( $u->ID, 'google' );
flxlg_link( $u->ID, 'google', '6000' );
$app = array( 'client_id' => 'fluxwp-app' );
list( $s, $r ) = $go( array( 'sub' => '6000' ), $app );
t_ok( 200 === $r['http'] && 'signed_in' === $r['status'] && ! empty( $r['grant'] ), 'start → exchange: izin döner', $r );
$grant = $r['grant'] ?? '';
$again = t_rest( '/flx-login/v1/exchange', array( 'provider' => 'google', 'state' => $s['state'], 'verifier' => $ver, 'id_token' => t_jwt( t_google( array( 'sub' => '6000', 'nonce' => $s['nonce'] ) ), $rsa ) ) );
t_ok( 'flxlg_state' === ( $again['code'] ?? '' ), 'aynı istek ikinci kez kullanılamaz (yeniden oynatma)', $again );
list( , $r ) = $go( array( 'sub' => '6000' ), array( 'verifier' => str_repeat( 'x', 50 ) ) );
t_ok( 'flxlg_state' === ( $r['code'] ?? '' ), 'başka verifier' );
list( , $r ) = $go( array( 'sub' => '6000', 'nonce' => T_NONCE ) );
t_ok( 'flxlg_nonce' === ( $r['code'] ?? '' ), 'başka isteğin nonce değeri' );
list( , $r ) = $go( array( 'sub' => '6100', 'email' => 'mudur@gmail.com' ) );
t_ok( ! empty( $r['ticket'] ) && empty( $r['grant'] ), 'yönetici e-postası: parola istenir', $r );
$t = $r['ticket'];
$r = t_rest( '/flx-login/v1/complete', array( 'ticket' => $t, 'verifier' => str_repeat( 'x', 50 ), 'password' => 'Dogru-Parola-1' ) );
t_ok( 'flxlg_state' === ( $r['code'] ?? '' ), 'bilet başka cihazda çalışmaz' );
$r = t_rest( '/flx-login/v1/complete', array( 'ticket' => $t, 'verifier' => $ver, 'password' => 'yanlis' ) );
t_ok( 'flxlg_password' === ( $r['code'] ?? '' ), 'yanlış parola' );
$r = t_rest( '/flx-login/v1/complete', array( 'ticket' => $t, 'verifier' => $ver, 'password' => 'Dogru-Parola-1' ) );
t_ok( ! empty( $r['grant'] ), 'doğru parola: izin', $r );
list( , $r ) = $go( array( 'sub' => '6200', 'email' => 'uygulama.yeni@gmail.com' ) );
t_ok( ! empty( $r['ticket'] ) && ! email_exists( 'uygulama.yeni@gmail.com' ), 'yeni hesap önce onay ister' );
$r2 = t_rest( '/flx-login/v1/complete', array( 'ticket' => $r['ticket'], 'verifier' => $ver ) );
t_ok( 'flxlg_consent' === ( $r2['code'] ?? '' ), 'onaysız tamamlanmaz', $r2 );
$r2     = t_rest( '/flx-login/v1/complete', array( 'ticket' => $r['ticket'], 'verifier' => $ver, 'consent' => true ) );
$made[] = (int) email_exists( 'uygulama.yeni@gmail.com' );
t_ok( ! empty( $r2['grant'] ) && email_exists( 'uygulama.yeni@gmail.com' ), 'onayla hesap açılır', $r2 );
$_SERVER['HTTP_ORIGIN'] = 'https://kotu.test';
list( , $r ) = $go( array( 'sub' => '6000' ), array( 'session' => 'cookie' ) );
t_ok( 'flxlg_origin' === ( $r['code'] ?? '' ), 'başka site çerez oturumu açtıramaz', $r );
unset( $_SERVER['HTTP_ORIGIN'] );
if ( function_exists( 'flxapp_opt' ) ) {
	$client = array_keys( flxapp_clients() )[0] ?? '';
	list( , $r ) = $go( array( 'sub' => '6000' ), array( 'client_id' => $client ) );
	$tok = static fn( array $b ) => t_rest( '/flxapp/v1/oauth/token', $b );
	$bad = $tok( array( 'client_id' => $client, 'grant_type' => FLXLG_Rest::GRANT_TYPE, 'grant' => 'uydurma' ) );
	t_ok( 400 === $bad['http'] && 'invalid_grant' === $bad['error'], 'Flux App: uydurma izin', $bad );
	$ok = $tok( array( 'client_id' => $client, 'grant_type' => FLXLG_Rest::GRANT_TYPE, 'grant' => $r['grant'] ) );
	t_ok( 200 === $ok['http'] && ! empty( $ok['access_token'] ) && ! empty( $ok['refresh_token'] ), 'Flux App: izin → normal belirteç çifti', $ok );
	$row = flxapp_find( (string) ( $ok['access_token'] ?? '' ) );
	t_ok( $row && (int) $row['user_id'] === $u->ID, 'belirteç doğru kişinin' );
	$bad = $tok( array( 'client_id' => $client, 'grant_type' => FLXLG_Rest::GRANT_TYPE, 'grant' => $r['grant'] ) );
	t_ok( 'invalid_grant' === $bad['error'], 'izin tek kullanımlık' );
	list( , $r ) = $go( array( 'sub' => '6000' ), array( 'client_id' => 'baska-istemci' ) );
	$bad = $tok( array( 'client_id' => $client, 'grant_type' => FLXLG_Rest::GRANT_TYPE, 'grant' => $r['grant'] ) );
	t_ok( 'invalid_grant' === $bad['error'], 'başka istemci için alınan izin' );
	t_ok( 'unsupported_grant_type' === $tok( array( 'client_id' => $client, 'grant_type' => 'baska' ) )['error'], 'bilinmeyen grant_type eskisi gibi reddedilir' );
	list( , $r ) = $go( array( 'sub' => '6000' ), array( 'client_id' => $client ) );
	add_filter( 'flxapp_otp_second_step', '__return_true' );
	t_ok( 'invalid_grant' === $tok( array( 'client_id' => $client, 'grant_type' => FLXLG_Rest::GRANT_TYPE, 'grant' => $r['grant'] ) )['error'], 'izin alındıktan sonra iki adım açıldıysa belirteç yok' );
	$mails = array();
	t_rest( '/flxapp/v1/otp/start', array( 'login' => 'uye1@gmail.com', 'client_id' => $client ) );
	t_ok( ! $mails, 'Flux App: iki adımlı hesaba giriş kodu gitmez' );
	remove_filter( 'flxapp_otp_second_step', '__return_true' );
	t_rest( '/flxapp/v1/otp/start', array( 'login' => 'uye1@gmail.com', 'client_id' => $client ) );
	t_ok( 1 === count( $mails ), 'Flux App: olağan hesaba kod gider (değişmedi)', count( $mails ) );
}

echo "Apple anahtarı ve iptal\n";
$r = FLXLG_Settings_Service::update( array( 'appleP8' => 'bozuk' ) );
t_ok( is_wp_error( $r ) && 'appleP8' === $r->get_error_data()['field'], 'bozuk .p8 kaydedilmez' );
$r = FLXLG_Settings_Service::update( array( 'appleP8' => $p8, 'appleTeamId' => 'ABCDE12345', 'appleKeyId' => 'KEY1234567' ) );
t_ok( ! is_wp_error( $r ) && $r['apple']['secret_set'] && false === strpos( wp_json_encode( $r ), 'PRIVATE KEY' ), '.p8 kaydedilir, geri okunmaz', $r );
$GLOBALS['t_token'] = array( 200, array( 'id_token' => 'x', 'refresh_token' => 'r3fresh' ) );
$GLOBALS['t_http']  = array();
$x                  = FLXLG_Providers::exchange( 'apple', array( 'code' => 'c', 'client_id' => 'com.ornek.ios' ) );
$body               = end( $GLOBALS['t_http'] )[1];
$j                  = FLXLG_Jwt::parse( $body['client_secret'] );
t_ok( 'r3fresh' === $x['refresh_token'] && 'com.ornek.ios' === $j['claims']['sub'] && 'ABCDE12345' === $j['claims']['iss'] && 'ES256' === $j['header']['alg'], 'kod değişimi, istemci parolası JWT', $j );
$rs  = $j['signature'];
$int = static function ( $b ) { $b = ltrim( $b, "\0" ); $b = ord( $b[0] ) > 127 ? "\0$b" : $b; return "\x02" . chr( strlen( $b ) ) . $b; };
$der = $int( substr( $rs, 0, 32 ) ) . $int( substr( $rs, 32 ) );
t_ok( 64 === strlen( $rs ) && 1 === openssl_verify( $j['signed'], "\x30" . chr( strlen( $der ) ) . $der, openssl_pkey_get_details( $ec )['key'], OPENSSL_ALGO_SHA256 ), 'ES256 imzası ortak anahtarla doğrulanır' );
$made[] = $a = t_user( 'elma2@ornek.test' );
flxlg_link( $a->ID, 'apple', 'apple.7000' );
t_ok( true === flxlg_revoke( $a->ID, 'apple' ), 'saklı belirteç yoksa iptal edilecek bir şey yok' );
FLXLG_Identities::keep_refresh( $a->ID, 'apple', 'r3fresh', 'com.ornek.ios' );
global $wpdb;
t_ok( false === strpos( (string) $wpdb->get_var( $wpdb->prepare( 'SELECT refresh FROM ' . FLXLG_Identities::table() . ' WHERE user_id = %d', $a->ID ) ), 'r3fresh' ), 'yenileme belirteci şifreli' );
$GLOBALS['t_revoke'] = 400;
t_err( 'revoke', flxlg_revoke( $a->ID, 'apple' ), 'Apple reddederse hata döner' );
$GLOBALS['t_revoke'] = 200;
$GLOBALS['t_http']   = array();
wp_delete_user( $a->ID );
$last = end( $GLOBALS['t_http'] );
t_ok( $last && 'https://appleid.apple.com/auth/revoke' === $last[0] && 'r3fresh' === $last[1]['token'] && 'com.ornek.ios' === $last[1]['client_id'] && null === flxlg_find_user( 'apple', 'apple.7000' ), 'hesap silinince Apple izni geri alınır, bağlantı gider', $last );

echo "Ayarlar\n";
$GLOBALS['t_http'] = array();
FLXLG_Settings_Service::view();
require_once FLXLG_DIR . 'includes/system-checks.php';
flxlg_system_checks( array() );
t_ok( ! $GLOBALS['t_http'], 'ayar ekranı ve sistem kontrolü dış istek açmaz' );
$r = FLXLG_Settings_Service::update( array( 'googleClientId' => 'yanlis' ) );
t_ok( is_wp_error( $r ) && T_GOOGLE === flxlg_settings( 'google_client_id' ), 'geçersiz istemci kimliği: hiçbir şey yazılmaz' );
$r = FLXLG_Settings_Service::update( array( 'appleClientId' => '' ) );
t_ok( is_wp_error( $r ), 'açık sağlayıcının kimliği boşaltılamaz' );
FLXLG_Settings_Service::update( array( 'googleSecret' => '' ) );
t_ok( 'GOCSPX-gizli-deger-123' === flxlg_secret( 'google_secret' ), 'boş gizli alan eskisini korur' );
$GLOBALS['t_token'] = array( 400, array( 'error' => 'invalid_grant' ) );
$r                  = FLXLG_Settings_Service::test( 'google' );
t_ok( $GLOBALS['t_http'] && true === end( $r['rows'] )['ok'], 'deneme: invalid_grant = bilgiler kabul edildi', $r );
$GLOBALS['t_token'] = array( 401, array( 'error' => 'invalid_client' ) );
$r                  = FLXLG_Settings_Service::test( 'google' );
t_ok( false === $r['ok'] && false === end( $r['rows'] )['ok'], 'deneme: invalid_client = reddedildi' );
FLXLG_Settings_Service::update( array( 'googleSecret' => '__clear__' ) );
t_ok( '' === flxlg_secret( 'google_secret' ) && 'id_token' === flxlg_provider( 'google' )['flow'], 'gizli anahtar silinir, akış id_token olur' );
$e = apply_filters( 'flxcl_google_login_existing', array() );
t_ok( 'flx-login' === $e['source'] && T_GOOGLE === $e['client_id'], 'Flux Cloud Google girişini görür' );
$e = apply_filters( 'flxcl_google_login_existing', array( 'source' => 'sitekit', 'client_id' => 'x' ) );
t_ok( 'sitekit' === $e['source'], 'Site Kit bulunduysa o kalır' );

$_GET['flxlg_error'] = ( time() + 60 ) . '.' . t_b64( 'Sahte uyarı' ) . '.' . str_repeat( 'a', 32 );
t_ok( '' === FLXLG_Flow::message(), 'adresten sayfaya yazı yazdırılamaz' );
unset( $_GET['flxlg_error'] );

echo "Düğmeler\n";
$h = FLXLG_Front::buttons( array( 'redirect' => home_url( '/x/' ), 'from' => home_url( '/y/' ), 'auto' => 'woocommerce', 'or' => true ) );
t_ok( false !== strpos( $h, 'is-google' ) && false !== strpos( $h, 'is-apple' ) && false === strpos( $h, 'is-email' ), 'açık yöntemler basılır' );
define( 'GOOGLESITEKIT_VERSION', 'test' );
$sk = array( get_option( 'googlesitekit_active_modules' ), get_option( 'googlesitekit_sign-in-with-google_settings' ) );
update_option( 'googlesitekit_active_modules', array( 'sign-in-with-google' ) );
update_option( 'googlesitekit_sign-in-with-google_settings', array( 'clientID' => 'x' ) );
$h = FLXLG_Front::buttons( array( 'auto' => 'woocommerce' ) );
t_ok( false === strpos( $h, 'is-google' ) && false !== strpos( $h, 'is-apple' ), 'Site Kit etkinken formda ikinci Google düğmesi yok' );
t_ok( false !== strpos( do_shortcode( '[flx_login]' ), 'is-google' ), 'kısa kod yine gösterir' );
false === $sk[0] ? delete_option( 'googlesitekit_active_modules' ) : update_option( 'googlesitekit_active_modules', $sk[0] );
false === $sk[1] ? delete_option( 'googlesitekit_sign-in-with-google_settings' ) : update_option( 'googlesitekit_sign-in-with-google_settings', $sk[1] );
t_reset_rates();

printf( "\n%d geçti, %d kaldı\n", $GLOBALS['t_ok'], $GLOBALS['t_fail'] );
exit( $GLOBALS['t_fail'] ? 1 : 0 );
