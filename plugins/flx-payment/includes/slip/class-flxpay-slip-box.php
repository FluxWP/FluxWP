<?php
/**
 * 3.1.0: a receipt (FLXPAY_Slip) in the panel: open it, send it again, add the official document. The box is on the
 * WooCommerce order screen (Flux Donate shows it on the donation page too) and any package prints it with html().
 *
 * REST flxpay/v1/slips/{id}: POST /send {kind}, POST /doc (file "doc", "tell"), DELETE /doc. Each answers with the box
 * drawn again.
 *
 * @package FLX_POS
 */

defined( 'ABSPATH' ) || exit;

final class FLXPAY_Slip_Box {

	/** @param array<string,string> $slip Receipt. */
	public static function can( array $slip ): bool {
		$ok = FLXPAY_Ledger::can_manage() || ( 'order' === $slip['source'] && current_user_can( 'edit_shop_orders' ) );
		return (bool) apply_filters( 'flxpay_slip_can', $ok, $slip );
	}

	public static function meta_box(): void {
		if ( FLXPAY_Slip::on() ) {
			add_meta_box( 'flxpay-slip', __( 'Makbuz', 'flx-payment' ), array( __CLASS__, 'order_box' ), function_exists( 'wc_get_page_screen_id' ) ? wc_get_page_screen_id( 'shop-order' ) : 'shop_order', 'side', 'default' );
		}
	}

	public static function order_box( $post_or_order ): void {
		$order = $post_or_order instanceof WC_Order ? $post_or_order : wc_get_order( $post_or_order->ID );
		if ( ! $order instanceof WC_Order || ! $order->is_paid() ) {
			echo '<p class="description">' . esc_html__( 'Makbuz, ödeme alınınca hazır olur.', 'flx-payment' ) . '</p>';
			return;
		}
		$slip = FLXPAY_Slip::of( 'order', $order->get_id() );
		echo $slip ? self::html( $slip ) : ''; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped in html()
	}

	/** @param array<string,string> $slip Receipt. */
	public static function html( array $slip, string $message = '', bool $bad = false ): string {
		if ( ! self::can( $slip ) ) {
			return '';
		}
		wp_enqueue_script( 'flxpay-slip', FLXPOS_URL . 'assets/slip.js', array( 'wp-api-fetch' ), FLXPOS_VERSION, true );
		$s    = FLXPAY_Slip::subject( $slip['source'], (int) $slip['source_id'] );
		$doc  = FLXPAY_Slip::doc( $slip );
		$can  = $s && ( '' !== (string) ( $s['contact']['phone'] ?? '' ) || '' !== (string) ( $s['contact']['email'] ?? '' ) );
		$btn  = static fn( string $label, string $do, string $more = '' ): string => '<button type="button" class="button flxb-btn flxb-btn--sm" data-flxpay-slip="' . esc_attr( $do ) . '"' . $more . '>' . esc_html( $label ) . '</button> ';
		$link = static fn( string $label, string $url ): string => '<a class="button flxb-btn flxb-btn--sm" href="' . esc_url( $url ) . '" target="_blank" rel="noopener">' . esc_html( $label ) . '</a> ';
		$when = static fn( string $at ): string => '<br><span class="description">' . esc_html( '' !== $at ? sprintf( /* translators: %s: date and time */ __( 'Gönderildi: %s', 'flx-payment' ), flx_date( $at . ' UTC', 'datetime' ) ) : __( 'Henüz gönderilmedi.', 'flx-payment' ) ) . '</span>';

		$h  = '<div class="flxpay-slipbox" data-id="' . (int) $slip['id'] . '" data-failed="' . esc_attr__( 'İşlem yapılamadı. Lütfen yeniden deneyin.', 'flx-payment' ) . '">';
		$h .= '<p style="margin:0 0 10px"><strong>' . esc_html( $slip['number'] ) . '</strong>' . $when( $slip['sent_at'] ) . '</p>';
		$h .= '<p style="display:flex;flex-wrap:wrap;gap:6px;margin:0 0 16px">' . $link( __( 'Görüntüle', 'flx-payment' ), FLXPAY_Slip::url( $slip ) ) . ( $can ? $btn( __( 'Gönder', 'flx-payment' ), 'send' ) : '' ) . $btn( __( 'Linki kopyala', 'flx-payment' ), 'copy', ' data-url="' . esc_attr( FLXPAY_Slip::url( $slip ) ) . '" data-done="' . esc_attr__( 'Kopyalandı', 'flx-payment' ) . '"' ) . '</p>';
		$h .= '<p style="margin:0 0 10px"><strong>' . esc_html__( 'Resmî belge', 'flx-payment' ) . '</strong>';
		if ( $doc ) {
			$h .= '<br><a href="' . esc_url( FLXPAY_Slip::url( $slip, 'doc' ) ) . '" target="_blank" rel="noopener">' . esc_html( $doc['name'] ) . '</a>' . $when( $slip['doc_sent_at'] ) . '</p><p style="display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px">' . ( $can ? $btn( __( 'Gönder', 'flx-payment' ), 'send-doc' ) : '' ) . $btn( __( 'Kaldır', 'flx-payment' ), 'remove', ' data-ask="' . esc_attr__( 'Resmî belge kaldırılsın mı?', 'flx-payment' ) . '"' ) . '</p>';
		} else {
			$h .= '<br><span class="description">' . esc_html__( 'Dışarıda kesilen resmî makbuz ya da fatura. Ödeyen, makbuz sayfasından indirir.', 'flx-payment' ) . '</span></p><p style="margin:0 0 10px">' . $btn( __( 'Belge yükle', 'flx-payment' ), 'add' ) . '</p>';
		}
		return $h . '<p role="status" aria-live="polite" class="flxpay-slipbox__say"' . ( $bad ? ' style="color:#b32d2e"' : '' ) . '>' . esc_html( $message ) . '</p></div>';
	}

	public static function routes(): void {
		$slip = static fn( WP_REST_Request $r ): ?array => FLXPAY_Slip::get( (int) $r['id'] );
		$can  = static function ( WP_REST_Request $r ) use ( $slip ): bool {
			$s = is_user_logged_in() ? $slip( $r ) : null;
			return $s && self::can( $s );
		};
		$draw = static function ( WP_REST_Request $r, string $message, bool $bad = false ) use ( $slip ): WP_REST_Response {
			return new WP_REST_Response( array( 'ok' => ! $bad, 'html' => self::html( (array) $slip( $r ), $message, $bad ) ) );
		};
		register_rest_route(
			'flxpay/v1',
			'/slips/(?P<id>\d+)/send',
			array(
				'methods'             => 'POST',
				'permission_callback' => $can,
				'args'                => array( 'kind' => array( 'type' => 'string', 'enum' => array( 'slip', 'doc' ), 'default' => 'slip' ) ),
				'callback'            => static function ( WP_REST_Request $r ) use ( $slip, $draw ) {
					list( $text, $bad ) = self::result( FLXPAY_Slip::send( (array) $slip( $r ), (string) $r['kind'] ) );
					return $draw( $r, $text, $bad );
				},
			)
		);
		register_rest_route(
			'flxpay/v1',
			'/slips/(?P<id>\d+)/doc',
			array(
				array(
					'methods'             => 'POST',
					'permission_callback' => $can,
					'callback'            => static function ( WP_REST_Request $r ) use ( $slip, $draw ) {
						$files = $r->get_file_params();
						$res   = FLXPAY_Slip::add_doc( (array) $slip( $r ), is_array( $files['doc'] ?? null ) ? $files['doc'] : array() );
						return is_wp_error( $res ) ? $draw( $r, $res->get_error_message(), true ) : $draw( $r, __( 'Belge eklendi.', 'flx-payment' ) );
					},
				),
				array(
					'methods'             => 'DELETE',
					'permission_callback' => $can,
					'callback'            => static function ( WP_REST_Request $r ) use ( $slip, $draw ) {
						FLXPAY_Slip::remove_doc( (array) $slip( $r ) );
						return $draw( $r, __( 'Belge kaldırıldı.', 'flx-payment' ) );
					},
				),
			)
		);
	}

	/**
	 * @param array{sent:list<string>,failed:list<string>} $r FLXPAY_Slip::send().
	 * @return array{0:string,1:bool} Text, is it an error.
	 */
	private static function result( array $r ): array {
		$out = array();
		if ( $r['sent'] ) {
			$out[] = sprintf( /* translators: %s: channels */ __( 'Gönderildi: %s', 'flx-payment' ), implode( ', ', $r['sent'] ) );
		}
		if ( $r['failed'] ) {
			$out[] = sprintf( /* translators: %s: channels */ __( 'Gönderilemedi: %s', 'flx-payment' ), implode( ', ', $r['failed'] ) );
		}
		return array( $out ? implode( ' · ', $out ) : __( 'Gönderilmedi: ayarlarda kanal seçili değil ya da kişinin o kanal için iletişim bilgisi yok.', 'flx-payment' ), ! $r['sent'] );
	}
}
