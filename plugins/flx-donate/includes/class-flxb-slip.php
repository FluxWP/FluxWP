<?php
/**
 * 3.4.0: donations on Flux Payment's receipt (FLXPAY_Slip, "makbuz"): the titles, the names a gift is made for and the
 * company's tax details. The number, the page, the PDF, sending and the settings are Flux Payment's (3.1.0+).
 *
 * The donations of a WooCommerce order share the order's receipt; a donation without an order has its own.
 *
 * GPL v2 or later.
 *
 * @package FLX_Bagis
 */

defined( 'ABSPATH' ) || exit;

final class FLXB_Slip {

	public static function on(): bool {
		return class_exists( 'FLXPAY_Slip' ) && FLXPAY_Slip::on();
	}

	/**
	 * Receipt of a donation; null while it is unpaid or receipts are off.
	 *
	 * @param array<string,mixed> $d Donation.
	 * @return array<string,string>|null
	 */
	public static function of( array $d ): ?array {
		if ( ! self::on() || ! in_array( $d['status'] ?? '', FLXB_Donations::PAID, true ) ) {
			return null;
		}
		$order = (int) ( $d['wc_order_id'] ?? 0 );
		return $order && function_exists( 'wc_get_order' ) && wc_get_order( $order ) ? FLXPAY_Slip::of( 'order', $order ) : FLXPAY_Slip::of( 'donation', (int) $d['id'] );
	}

	/** @param array<string,mixed> $d Donation. */
	public static function url( array $d ): string {
		$slip = self::of( $d );
		return $slip ? FLXPAY_Slip::url( $slip ) : '';
	}

	/** Buttons on the thank-you card and the payment link of a paid order. */
	public static function buttons( WC_Order $order ): string {
		$url = self::on() ? FLXPAY_Slip::order_url( $order ) : '';
		if ( '' === $url ) {
			return '';
		}
		$doc = FLXPAY_Slip::order_url( $order, 'doc' );
		return '<a class="flxwb-btn flxwb-btn--primary" href="' . esc_url( $url ) . '" target="_blank" rel="noopener">' . esc_html__( 'Donation receipt', 'flx-donate' ) . '</a>'
			. ( '' !== $doc ? '<a class="flxwb-btn" href="' . esc_url( $doc ) . '" target="_blank" rel="noopener">' . esc_html__( 'Official document', 'flx-donate' ) . '</a>' : '' );
	}

	/** @return array<string,string> */
	private static function words(): array {
		return array(
			'kind'      => 'donation',
			'title'     => __( 'Donation receipt', 'flx-donate' ),
			'party'     => __( 'Donor', 'flx-donate' ),
			'item'      => __( 'Donation', 'flx-donate' ),
			'ref_label' => __( 'Donation no.', 'flx-donate' ),
			'thanks'    => '' !== trim( (string) flxb_brand()['receipt_text'] ) ? trim( (string) flxb_brand()['receipt_text'] ) : __( 'Your support encourages us to do more. Thank you sincerely for your donation.', 'flx-donate' ),
		);
	}

	/**
	 * Filter flxpay_slip_subject.
	 *
	 * @param mixed $s Subject so far (an order's lines), or null.
	 * @return mixed
	 */
	public static function subject( $s, $source, $id ) {
		if ( 'donation' === $source ) {
			$d = FLXB_Donations::get( (int) $id );
			return $d && 'trash' !== $d['status'] ? self::plain( $d ) : null;
		}
		$order = 'order' === $source && is_array( $s ) && class_exists( 'FLXB_WC_Cart' ) ? wc_get_order( (int) $id ) : null;
		if ( ! $order instanceof WC_Order || ! FLXB_WC_Cart::order_lines( $order ) ) {
			return $s;
		}
		$lang = FLXB_Lang::clean( $order->get_meta( FLXB_Lang::ORDER_META ) );
		foreach ( $order->get_items() as $iid => $item ) {
			$line = FLXB_WC_Cart::item_line( $item );
			if ( ! $line || ! $item instanceof WC_Order_Item_Product || ! isset( $s['rows'][ 'i' . $iid ] ) ) {
				continue;
			}
			$row          = $s['rows'][ 'i' . $iid ];
			$qty          = max( 1, (int) $item->get_quantity() );
			$n            = max( 1, (int) FLXB_WC_Cart::units( $line, $qty )[0] );
			$row['title'] = self::line_title( $item, $line, $qty );
			$row['count'] = $n;
			$row['unit']  = $row['amount'] / $n;
			$row['names'] = self::names( $item, $n );
			$s['rows'][ 'i' . $iid ] = $row;
		}
		$tax     = (string) $order->get_meta( FLXB_WC_Pay_Contact::TAX_NO );
		$office  = (string) $order->get_meta( FLXB_WC_Pay_Contact::TAX_OFFICE );
		$company = trim( (string) $order->get_billing_company() );
		if ( '' !== $tax && '' !== $company ) {
			$s['donor'] = $company;
			$s['under'] = array_values( array_filter( array( __( 'Tax number', 'flx-donate' ) . ': ' . $tax, '' !== $office ? __( 'Tax office', 'flx-donate' ) . ': ' . $office : '' ) ) );
		}
		list( $phone, $email ) = FLXB_WC_Certificates::donor_contacts( $order );
		$s['contact']          = array( 'name' => (string) $s['contact']['name'], 'phone' => (string) flxb_normalize_phone( $phone ), 'email' => (string) $email );
		$s['method']           = wp_strip_all_tags( FLXB_Admin_Detail_Service::method_label( array(), $order ) );
		return array_merge( $s, self::words(), '' !== $lang ? array( 'locale' => FLXB_Lang::locale( $lang ) ) : array() );
	}

	/**
	 * "Sapling donation" for a counted line (the count has its own column), else the full title.
	 *
	 * @param array<string,mixed> $line Donation line.
	 */
	private static function line_title( WC_Order_Item_Product $item, array $line, int $qty ): string {
		$type = FLXB_Types::get( (int) ( $line['type_id'] ?? 0 ) );
		if ( $type && 'fidan' === FLXB_WC_Cart::units( $line, $qty )[1] ) {
			return wp_strip_all_tags( (string) FLXB_Types::localize( $type, FLXB_Lang::of_locale( determine_locale() ) )['title'] );
		}
		$t = trim( wp_strip_all_tags( (string) FLXB_WC_Cart::line_title( $line, $qty ) ) );
		return '' !== $t ? $t : wp_strip_all_tags( (string) $item->get_name() );
	}

	/** @return list<string> "Ayşe Yılmaz", "Can Yılmaz × 2" */
	private static function names( WC_Order_Item_Product $item, int $units ): array {
		$list = FLXB_WC_Pay_Page::names( $item, $units );
		$out  = array();
		foreach ( $list as $n ) {
			$out[] = $n['name'] . ( count( $list ) > 1 && $n['count'] > 1 ? ' × ' . number_format_i18n( $n['count'] ) : '' );
		}
		return $out;
	}

	/**
	 * A donation without a WooCommerce order (entered by hand, imported, a form's own payment).
	 *
	 * @param array<string,mixed> $d Donation.
	 * @return array<string,mixed>
	 */
	private static function plain( array $d ): array {
		$type  = (int) $d['type_id'] ? FLXB_Types::get( (int) $d['type_id'] ) : null;
		$title = $type ? (string) FLXB_Types::localize( $type, FLXB_Lang::of_locale( determine_locale() ) )['title'] : ( (int) $d['form_id'] ? (string) flxb_form_title( (int) $d['form_id'] ) : __( 'Donation', 'flx-donate' ) );
		$opt   = (string) $d['option_label'];
		$total = (float) $d['amount'];
		$n     = max( 1, (int) $d['quantity'] );
		$rows  = array();
		$extra = 0.0;
		foreach ( (array) ( FLXB_Donations::meta( $d )['extras'] ?? array() ) as $x ) {
			if ( is_array( $x ) && (float) ( $x['amount'] ?? 0 ) > 0 ) {
				$rows[] = array( 'title' => wp_strip_all_tags( (string) ( $x['label'] ?? '' ) ), 'count' => 0, 'unit' => 0.0, 'amount' => (float) $x['amount'], 'names' => array() );
				$extra += (float) $x['amount'];
			}
		}
		$names = array_map( static fn( $i ): string => trim( (string) ( $i['beneficiary_name'] ?? '' ) ), FLXB_Items::for_donation( (int) $d['id'] ) );
		array_unshift(
			$rows,
			array(
				'title'  => wp_strip_all_tags( $title . ( '' !== $opt && false === mb_stripos( $title, $opt ) ? ' · ' . $opt : '' ) ),
				'count'  => $n,
				'unit'   => ( $total - $extra ) / $n,
				'amount' => $total - $extra,
				'names'  => array_values( array_unique( array_filter( $names ) ) ),
			)
		);
		$donor = (int) $d['donor_id'] ? FLXB_Donors::get( (int) $d['donor_id'] ) : null;
		$name  = trim( (string) ( $donor['name'] ?? '' ) );
		return array_merge(
			array(
				'state'    => in_array( $d['status'], FLXB_Donations::PAID, true ) ? 'paid' : ( 'refunded' === $d['status'] ? 'refunded' : 'unpaid' ),
				'donor'    => $name,
				'date'     => flx_date( $d['created_at'] . ' UTC' ),
				'method'   => FLXB_Admin_Detail_Service::method_label( $d ),
				'ref'      => '' !== (string) $d['track'] ? (string) $d['track'] : (string) (int) $d['id'],
				'rows'     => $rows,
				'total'    => $total,
				'currency' => (string) $d['currency'],
				'contact'  => array( 'name' => $name, 'phone' => (string) flxb_normalize_phone( $donor['phone'] ?? '' ), 'email' => (string) ( $donor['email'] ?? '' ) ),
				'locale'   => FLXB_Lang::locale( FLXB_Lang::of_donation( $d ) ),
			),
			self::words()
		);
	}

	/** Filter flxpay_slip_can: people who manage donations send receipts and add documents. */
	public static function can( $ok, $slip ): bool {
		return $ok || ( 'donation' === ( $slip['source'] ?? '' ) && flxb_can_manage() );
	}

	/**
	 * Filter flxb_detail_boxes: the receipt box of a donation without an order (an order's box comes with the order's boxes).
	 *
	 * @param mixed               $boxes Boxes.
	 * @param array<string,mixed> $d     Donation.
	 * @return array<mixed>
	 */
	public static function boxes( $boxes, $d ): array {
		$boxes = (array) $boxes;
		$slip  = is_array( $d ) ? self::of( $d ) : null;
		$body  = $slip && 'donation' === $slip['source'] ? FLXPAY_Slip_Box::html( $slip ) : '';
		if ( '' !== $body ) {
			$boxes[] = array( 'id' => 'slip', 'title' => __( 'Donation receipt', 'flx-donate' ), 'col' => 'side', 'body' => $body );
		}
		return $boxes;
	}

	public static function forget( $id ): void {
		if ( class_exists( 'FLXPAY_Slip' ) ) {
			FLXPAY_Slip::forget( 'donation', (int) $id );
		}
	}
}
