<?php
/**
 * Giriş düğmeleri: WordPress giriş ekranı, WooCommerce giriş/kayıt formları, [flx_login] kısa kodu ve
 * flx-login/buttons bloğu. Düğmeler sıradan bağlantıdır; sayfa önbelleğe alınsa da çalışır.
 *
 * @package FLX_Login
 */

defined( 'ABSPATH' ) || exit;

final class FLXLG_Front {

	/** Sağlayıcı simgesi (markaların kendi çizimi). */
	public static function icon( string $p ): string {
		if ( 'google' === $p ) {
			return '<svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true" focusable="false"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.8 6C12.3 13.6 17.6 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 7l7.4 5.7c4.3-4 6.9-9.9 6.9-17.2z"/><path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.3.8-4.7l-7.8-6C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.8-6z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.2-8.5 2.2-6.4 0-11.7-4.1-13.6-9.8l-7.8 6C6.6 42.6 14.6 48 24 48z"/></svg>';
		}
		if ( 'apple' === $p ) {
			return '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="currentColor" d="M16.4 12.7c0-2.4 2-3.6 2.1-3.7-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.8-1.6 0-3.1.9-4 2.4-1.7 2.9-.4 7.3 1.2 9.7.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.2-.8s1.9.8 3.2.8c1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8-.1 0-2.6-1-2.6-3.8zM14 5.6c.7-.8 1.1-1.9 1-3.1-1 0-2.2.7-2.9 1.5-.6.7-1.2 1.9-1 3 1.1.1 2.2-.6 2.9-1.4z"/></svg>';
		}
		return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>';
	}

	/** Bulunulan sayfa (hata buraya döner). Giriş penceresi çerçevesinin işareti taşınmaz. */
	private static function here(): string {
		$uri = esc_url_raw( (string) wp_unslash( $_SERVER['REQUEST_URI'] ?? '/' ) );
		$h   = wp_parse_url( home_url() );
		return remove_query_arg( array( 'flx_auth', 'flxlg_error', 'flxlg_done' ), ( $h['scheme'] ?? 'https' ) . '://' . ( $h['host'] ?? '' ) . ( isset( $h['port'] ) ? ':' . $h['port'] : '' ) . $uri );
	}

	/**
	 * Düğmeler.
	 *
	 * @param array<string,mixed> $a providers (liste), redirect, from, or (ayraç göster), auto (kendiliğinden yerleştirildi).
	 */
	public static function buttons( array $a = array() ): string {
		$all  = array( 'google', 'apple', 'email' );
		$want = isset( $a['providers'] ) ? array_intersect( (array) $a['providers'], $all ) : $all;
		$from = isset( $a['from'] ) ? (string) $a['from'] : self::here();
		$args = array_filter(
			array(
				'redirect_to' => (string) ( $a['redirect'] ?? '' ),
				'from'        => $from,
			)
		);
		$html = '';
		foreach ( $want as $p ) {
			$on = 'email' === $p ? FLXLG_Code::on() : ! empty( FLXLG_Providers::info( (string) $p )['enabled'] );
			if ( 'google' === $p && ! empty( $a['auto'] ) && flxlg_sitekit_google() ) {
				$on = false; // Bu formda Site Kit'in Google düğmesi zaten var.
			}
			/**
			 * @param bool                $on Düğme görünsün mü.
			 * @param string              $p  google | apple | email.
			 * @param array<string,mixed> $a  Yer bilgisi.
			 */
			if ( ! apply_filters( 'flxlg_show_button', $on, $p, $a ) ) {
				continue;
			}
			$text  = array(
				'google' => __( 'Google ile devam et', 'flx-login' ),
				'apple'  => __( 'Apple ile devam et', 'flx-login' ),
				'email'  => __( 'E-posta kodu ile devam et', 'flx-login' ),
			);
			$url   = 'email' === $p ? flxlg_page_url( 'flxlg_code', $args ) : flxlg_url( $p, 'start', $args );
			$html .= '<a class="flxlg-btn is-' . esc_attr( $p ) . '" href="' . esc_url( $url ) . '" target="_top" rel="nofollow">' . self::icon( $p ) . '<span>' . esc_html( $text[ $p ] ) . '</span></a>';
		}
		if ( '' === $html ) {
			return '';
		}
		wp_enqueue_style( 'flxlg-front', FLXLG_URL . 'assets/front.css', array(), FLXLG_VERSION );
		$or  = empty( $a['or'] ) ? '' : '<div class="flxlg-or"><span>' . esc_html__( 'veya', 'flx-login' ) . '</span></div>';
		$msg = empty( $a['quiet'] ) ? FLXLG_Flow::message() : '';
		return '<div class="flxlg' . ( $or ? ' wc-social-login' : '' ) . '">' . $or . ( '' !== $msg ? '<p class="flxlg-error" role="alert">' . esc_html( $msg ) . '</p>' : '' ) . $html . '</div>';
	}

	/** wp-login.php: form alanlarından sonra basılır, küçük betik formun altına alır (betiksiz de kullanılabilir). */
	public static function wp_login(): void {
		if ( ! flxlg_settings( 'on_wp_login' ) ) {
			return;
		}
		$to   = isset( $_REQUEST['redirect_to'] ) && is_string( $_REQUEST['redirect_to'] ) ? esc_url_raw( wp_unslash( $_REQUEST['redirect_to'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
		$html = self::buttons(
			array(
				'redirect' => $to,
				'from'     => '',
				'or'       => true,
				'auto'     => 'wp-login',
				'quiet'    => true, // Hata WordPress'in kendi hata kutusunda.
			)
		);
		if ( '' !== $html ) {
			echo $html . '<script>(function(b){document.addEventListener("DOMContentLoaded",function(){var f=b&&b.closest("form");if(f){f.appendChild(b);}});})(document.currentScript.previousElementSibling);</script>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- buttons() kaçışı yapar.
		}
	}

	/** WooCommerce giriş ve kayıt formu. */
	public static function woocommerce(): void {
		if ( ! flxlg_settings( 'on_woocommerce' ) || is_user_logged_in() ) {
			return;
		}
		$to = function_exists( 'flx_donus_hedefi' ) ? (string) flx_donus_hedefi() : '';
		echo self::buttons( // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- buttons() kaçışı yapar.
			array(
				'redirect' => '' !== $to ? $to : self::here(),
				'or'       => true,
				'auto'     => 'woocommerce',
				'quiet'    => 'woocommerce_register_form_end' === current_action(), // İki form yan yana: hata bir kez.
			)
		);
	}

	/** WordPress giriş ekranındaki hata kutusu. */
	public static function login_errors( $errors ) {
		$m = FLXLG_Flow::message();
		if ( '' !== $m && $errors instanceof WP_Error ) {
			$errors->add( 'flxlg', esc_html( $m ) );
		}
		return $errors;
	}

	/**
	 * [flx_login providers="google,apple,email" redirect="/uye/"]: giriş yapmış kişiye bir şey basmaz.
	 *
	 * @param mixed $atts Öznitelikler.
	 */
	public static function shortcode( $atts ): string {
		$a = shortcode_atts(
			array(
				'providers' => 'google,apple,email',
				'redirect'  => '',
			),
			is_array( $atts ) ? $atts : array(),
			'flx_login'
		);
		if ( is_user_logged_in() ) {
			return '';
		}
		$to = trim( (string) $a['redirect'] );
		return self::buttons(
			array(
				'providers' => flxlg_lines( $a['providers'] ),
				'redirect'  => '' === $to ? self::here() : ( 0 === strpos( $to, '/' ) ? home_url( $to ) : $to ),
			)
		);
	}

	public static function register_block(): void {
		/** @var array<string,mixed> $args WordPress sayı ister, tür tanımı metin yazar. */
		$args = array( 'api_version' => 3 );
		register_block_type(
			'flx-login/buttons',
			$args + array(
				'title'           => __( 'Giriş düğmeleri', 'flx-login' ),
				'description'     => __( 'Google, Apple ve e-posta koduyla giriş. Giriş yapmış ziyaretçiye görünmez.', 'flx-login' ),
				'category'        => 'widgets',
				'icon'            => 'lock',
				'attributes'      => array(
					'providers' => array(
						'type'    => 'string',
						'default' => 'google,apple,email',
						'label'   => __( 'Yöntemler', 'flx-login' ),
					),
					'redirect'  => array(
						'type'    => 'string',
						'default' => '',
						'label'   => __( 'Girişten sonra gidilecek adres', 'flx-login' ),
					),
				),
				'supports'        => array(
					'autoRegister' => true, // WordPress 7.0+: editörde betiksiz görünür.
					'html'         => false,
					'align'        => true,
					'spacing'      => array(
						'margin'  => true,
						'padding' => true,
					),
				),
				'render_callback' => static function ( $attr ) {
					$attr = is_array( $attr ) ? $attr : array();
					if ( defined( 'REST_REQUEST' ) && REST_REQUEST && current_user_can( 'edit_posts' ) ) {
						$html = self::buttons( array( 'providers' => flxlg_lines( $attr['providers'] ?? '' ) ) ); // Editör önizlemesi.
						$html = '' !== $html ? $html : '<p>' . esc_html__( 'Henüz açık bir giriş yöntemi yok. Flux Login ayarlarından açın.', 'flx-login' ) . '</p>';
					} else {
						$html = self::shortcode( $attr );
					}
					return '' === $html ? '' : '<div ' . get_block_wrapper_attributes() . '>' . $html . '</div>';
				},
			)
		);
	}
}
