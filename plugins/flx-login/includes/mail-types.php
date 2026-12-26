<?php
/**
 * E-posta şablonları (Flux Mail › E-postalar). Flux Mail yoksa aynı metinler wp_mail() ile gider.
 *
 * @flx-lazy flxi_email_types
 * @package FLX_Login
 */

defined( 'ABSPATH' ) || exit;

add_filter( 'flxi_email_types', 'flxlg_mail_types' );

/**
 * @param mixed $types Şablonlar.
 * @return array<string,mixed>
 */
function flxlg_mail_types( $types ) {
	$types                    = is_array( $types ) ? $types : array();
	$types['flx-login/code'] = array(
		'label'       => __( 'Giriş kodu', 'flx-login' ),
		'group'       => 'Flux Login',
		'description' => __( 'Kişi e-posta koduyla giriş istediğinde gider.', 'flx-login' ),
		'recipient'   => 'user',
		'vars'        => array( 'kod' => __( 'Altı haneli kod', 'flx-login' ) ),
		'sample'      => array( 'kod' => '123456' ),
		'can_disable' => false,
		'defaults'    => array(
			'subject' => __( '{kurum} giriş kodunuz: {kod}', 'flx-login' ),
			'heading' => __( 'Giriş kodunuz', 'flx-login' ),
			'body'    => '<p style="font-size:32px;letter-spacing:8px;font-weight:700">{kod}</p><p>' . __( 'Kod 10 dakika geçerli. Bu isteği siz yapmadıysanız e-postayı yok sayın ve kodu kimseyle paylaşmayın.', 'flx-login' ) . '</p>',
			'sender'  => 'noreply',
			'enabled' => 1,
		),
	);
	$linked                          = array(
		'label'       => __( 'Yeni giriş yöntemi bağlandı', 'flx-login' ),
		'group'       => 'Flux Login',
		'description' => __( 'Hesaba Google ya da Apple bağlanınca hesap sahibine gider.', 'flx-login' ),
		'recipient'   => 'user',
		'vars'        => array(
			'ad'      => __( 'Ad', 'flx-login' ),
			'yontem' => __( 'Giriş yöntemi', 'flx-login' ),
			'link'    => __( 'Parola belirleme bağlantısı', 'flx-login' ),
		),
		'sample'      => array(
			'ad'      => 'Ayşe',
			'yontem' => 'Google',
			'link'    => home_url( '/' ),
		),
		'can_disable' => true,
		'defaults'    => array(
			'subject'     => __( '{yontem} hesabınız {kurum} üyeliğinize bağlandı', 'flx-login' ),
			'heading'     => __( 'Yeni giriş yöntemi', 'flx-login' ),
			'body'        => '<p>' . __( 'Merhaba {ad},', 'flx-login' ) . '</p><p>' . __( 'Artık üyeliğinize {yontem} ile de girebilirsiniz. Bunu siz yapmadıysanız parolanızı hemen yenileyin.', 'flx-login' ) . '</p>',
			'button_text' => __( 'Parolayı yenile', 'flx-login' ),
			'button_url'  => '{link}',
			'sender'      => 'noreply',
			'enabled'     => 1,
		),
	);
	$types['flx-login/linked']       = $linked;
	$check                           = $linked;
	$check['label']                  = __( 'Yeni giriş yöntemi bağlandı (doğrulanmamış adres)', 'flx-login' );
	$check['description']            = __( 'E-postası hiç doğrulanmamış bir üyeliğe sahibi Google, Apple ya da e-posta koduyla ilk kez girince gider; eski parola ve açık oturumlar kapatılır.', 'flx-login' );
	$check['defaults']['body']       = '<p>' . __( 'Merhaba {ad},', 'flx-login' ) . '</p><p>' . __( 'Üyeliğinize {yontem} ile girebilirsiniz. Bu e-posta adresi daha önce doğrulanmamıştı, bu yüzden güvenliğiniz için eski parolayı ve açık oturumları kapattık. Parolayla da girmek isterseniz yeni bir parola belirleyin.', 'flx-login' ) . '</p>';
	$types['flx-login/linked-check'] = $check;
	return $types;
}
