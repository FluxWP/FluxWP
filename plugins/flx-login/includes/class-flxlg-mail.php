<?php
/**
 * E-postalar: giriş kodu ve "hesabınıza bağlandı" bildirimi. Flux Mail varsa onun şablonlarıyla, yoksa wp_mail().
 * Şablon kaydı: includes/mail-types.php
 *
 * @package FLX_Login
 */

defined( 'ABSPATH' ) || exit;

final class FLXLG_Mail {

	/** @param array<string,string> $vars Değişkenler. */
	private static function send( string $to, string $key, array $vars ): bool {
		require_once __DIR__ . '/mail-types.php';
		$vars['kurum'] = wp_specialchars_decode( get_bloginfo( 'name' ), ENT_QUOTES );
		if ( function_exists( 'flxi_send_email' ) ) {
			return (bool) flxi_send_email(
				array(
					'to'       => $to,
					'template' => 'flx-login/' . $key,
					'vars'     => $vars,
				)
			);
		}
		$d    = flxlg_mail_types( array() )[ 'flx-login/' . $key ]['defaults'];
		$raw  = array();
		$html = array();
		foreach ( $vars as $k => $v ) {
			$raw[ '{' . $k . '}' ]  = $v;
			$html[ '{' . $k . '}' ] = esc_html( $v );
		}
		$body = '<div style="font:16px/1.5 -apple-system,Segoe UI,Roboto,sans-serif;max-width:480px"><h2 style="font-size:20px">' . strtr( esc_html( $d['heading'] ), $html ) . '</h2>' . strtr( $d['body'], $html );
		if ( ! empty( $d['button_text'] ) && ! empty( $vars['link'] ) ) {
			$body .= '<p><a href="' . esc_url( $vars['link'] ) . '">' . esc_html( $d['button_text'] ) . '</a></p>';
		}
		return wp_mail( $to, strtr( $d['subject'], $raw ), $body . '</div>', array( 'Content-Type: text/html; charset=UTF-8' ) );
	}

	public static function code( string $to, string $code ): bool {
		return self::send( $to, 'code', array( 'kod' => $code ) );
	}

	/**
	 * Hesaba yeni bir giriş yolu eklendi.
	 *
	 * @param bool $warn Hesabın adresi daha önce doğrulanmamıştı: parolayı yenilemesini öner.
	 */
	public static function linked( WP_User $user, string $provider, bool $warn ): void {
		if ( is_email( $user->user_email ) ) {
			self::send(
				$user->user_email,
				$warn ? 'linked-check' : 'linked',
				array(
					'ad'      => $user->first_name ? $user->first_name : $user->display_name,
					'yontem' => flxlg_label( $provider ),
					'link'    => wp_lostpassword_url(),
				)
			);
		}
	}
}
