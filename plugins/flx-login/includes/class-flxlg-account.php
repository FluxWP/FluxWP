<?php
/**
 * "Bağlı hesaplar": yönetim profili, WooCommerce Hesabım ve [flx_linked_accounts] kısa kodu.
 *
 * @package FLX_Login
 */

defined( 'ABSPATH' ) || exit;

final class FLXLG_Account {

	/** Gösterilecek bir şey var mı: açık sağlayıcı ya da eski bağlantı. */
	private static function rows( int $user_id ): array {
		$links = FLXLG_Identities::links( $user_id );
		$out   = array();
		foreach ( FLXLG_Providers::ALL as $p ) {
			$on = ! empty( FLXLG_Providers::info( $p )['enabled'] );
			if ( $on || isset( $links[ $p ] ) ) {
				$out[ $p ] = array(
					'on'   => $on,
					'link' => $links[ $p ] ?? null,
				);
			}
		}
		return $out;
	}

	/**
	 * Liste. Başkasının profilinde yalnız okunur.
	 */
	public static function render( WP_User $user, string $from ): string {
		$rows = self::rows( $user->ID );
		if ( ! $rows ) {
			return '';
		}
		wp_enqueue_style( 'flxlg-front', FLXLG_URL . 'assets/front.css', array(), FLXLG_VERSION );
		$own  = get_current_user_id() === $user->ID;
		$msg  = $own ? FLXLG_Flow::message() : '';
		$done = $own && isset( $_GET['flxlg_done'] ) && is_string( $_GET['flxlg_done'] ) ? sanitize_key( $_GET['flxlg_done'] ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
		$html = '';
		if ( '' !== $msg ) {
			$html .= '<p class="flxlg-error" role="alert">' . esc_html( $msg ) . '</p>';
		} elseif ( in_array( $done, array( 'linked', 'unlinked' ), true ) ) {
			$html .= '<p class="flxlg-ok" role="status">' . esc_html( 'linked' === $done ? __( 'Hesap bağlandı.', 'flx-login' ) : __( 'Bağlantı kaldırıldı.', 'flx-login' ) ) . '</p>';
		}
		$html .= '<ul class="flxlg-links">';
		foreach ( $rows as $p => $r ) {
			$l = $r['link'];
			if ( $l ) {
				$when = function_exists( 'flx_date' ) ? flx_date( $l['created'] ) : wp_date( (string) get_option( 'date_format' ), $l['created'] );
				/* translators: %s: date */
				$note = ( '' !== $l['email'] ? $l['email'] . ' · ' : '' ) . sprintf( __( '%s tarihinde bağlandı', 'flx-login' ), $when );
			} else {
				$note = __( 'Bağlı değil', 'flx-login' );
			}
			$html .= '<li><span class="flxlg-links__ic">' . FLXLG_Front::icon( $p ) . '</span><span class="flxlg-links__txt"><strong>' . esc_html( flxlg_label( $p ) ) . '</strong><small>' . esc_html( $note ) . '</small></span>';
			if ( $own && $l && ! FLXLG_Identities::other_way_in( $user->ID, $p ) ) {
				$html .= '<span class="flxlg-links__hint">' . esc_html__( 'Tek giriş yolu. Kaldırmak için önce parola belirleyin.', 'flx-login' ) . '</span>';
			} elseif ( $own && ( $l || $r['on'] ) ) {
				$step  = $l ? 'unlink' : 'link';
				$url   = flxlg_url(
					$p,
					$step,
					array(
						'_wpnonce' => wp_create_nonce( 'flxlg_' . $step . '_' . $p ),
						'from'     => $from,
					)
				);
				$html .= '<a class="button flxlg-links__btn" rel="nofollow" href="' . esc_url( $url ) . '">' . esc_html( $l ? __( 'Bağlantıyı kaldır', 'flx-login' ) : __( 'Bağla', 'flx-login' ) ) . '</a>';
			}
			$html .= '</li>';
		}
		return $html . '</ul>';
	}

	/** wp-admin profili (Flux Admin'de "Güvenlik" sekmesine girer). */
	public static function profile( $user ): void {
		if ( ! $user instanceof WP_User ) {
			return;
		}
		$html = self::render( $user, admin_url( 'profile.php' ) );
		if ( '' !== $html ) {
			echo '<h2 id="flxlg-accounts" data-flxa-tab="security">' . esc_html__( 'Bağlı hesaplar', 'flx-login' ) . '</h2><div class="flxlg-pf">' . $html . '</div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- render() kaçışı yapar.
		}
	}

	/** WooCommerce › Hesap bilgileri, formun altında. */
	public static function woocommerce(): void {
		$html = self::render( wp_get_current_user(), function_exists( 'wc_get_account_endpoint_url' ) ? (string) wc_get_account_endpoint_url( 'edit-account' ) : home_url( '/' ) );
		if ( '' !== $html ) {
			echo '<section class="flxlg-wc"><h3>' . esc_html__( 'Bağlı hesaplar', 'flx-login' ) . '</h3>' . $html . '</section>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- render() kaçışı yapar.
		}
	}

	public static function shortcode(): string {
		if ( ! is_user_logged_in() ) {
			return '';
		}
		do_action( 'litespeed_control_set_nocache', 'flx-login' );
		$p = get_permalink();
		return self::render( wp_get_current_user(), $p ? $p : home_url( '/' ) );
	}
}
