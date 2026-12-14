<?php
/**
 * Tracking page (tracking module) for the admin screen (GraphQL part b7): the list of tracked items with its
 * filters and bulk steps, and one item's page (flow, details, files, history).
 *
 * The wp-admin screen (packages/modules/src/donate/Track.tsx) calls this class. Rights are the classic ones:
 * reading needs FLXB_Track::can_view(); every write needs FLXB_Track::can(). A file upload stays a form post
 * (admin-post flxb_track_file_upload): the screen posts the file with the nonce it gets here. The extra
 * detail tabs (FLXB_Detail_Tabs) are printed with the page as an island.
 *
 * @package FLX_Bagis
 */

defined( 'ABSPATH' ) || exit;

final class FLXB_Admin_Track_Service {

	const PER = 50;

	/** @var list<array{id: string, html: string}>|null Islands of the page being printed; null = none wanted. */
	private static $islands = null;

	/** Admin helpers (FLXB_Admin::donor_name, FLXB_Page_Track::url) are loaded only on is_admin() by default; load them on GraphQL calls too. */
	private static function boot(): void {
		if ( ! class_exists( 'FLXB_Page_Track' ) ) {
			require_once dirname( __DIR__ ) . '/admin/class-flxb-admin.php';
		}
	}

	/**
	 * @param mixed $v Value.
	 * @return array<mixed>
	 */
	private static function arr( $v ): array {
		return is_array( $v ) ? $v : array();
	}

	/**
	 * @param mixed $v Value.
	 * @return array<string,mixed>
	 */
	private static function map( $v ): array {
		$out = array();
		foreach ( is_array( $v ) ? $v : array() as $k => $x ) {
			$out[ (string) $k ] = $x;
		}
		return $out;
	}

	/**
	 * @param mixed $v Value.
	 */
	private static function s( $v ): string {
		return is_scalar( $v ) ? (string) $v : '';
	}

	/**
	 * @param mixed $v Value.
	 */
	private static function i( $v ): int {
		return is_numeric( $v ) ? (int) $v : 0;
	}

	public static function can_view(): bool {
		return (bool) FLXB_Track::can_view();
	}

	public static function can(): bool {
		return (bool) FLXB_Track::can();
	}

	private static function invalid( string $msg ): WP_Error {
		return new WP_Error( 'flxb_track', $msg, array( 'graphql_code' => 'INVALID_INPUT' ) );
	}

	/**
	 * @param int $tid Donation type id.
	 * @return array<string,string>
	 */
	private static function labels( int $tid ): array {
		$out = array();
		foreach ( self::arr( FLXB_Track::labels( $tid ) ) as $k => $v ) {
			$out[ (string) $k ] = self::s( $v );
		}
		return $out;
	}

	/** Colour of an item status. */
	private static function tone( string $status ): string {
		$map = array(
			'pending'   => 'pending',
			'approved'  => 'recurring',
			'sent'      => 'recurring',
			'done'      => 'ok',
			'delivered' => 'ok',
			'canceled'  => 'failed',
		);
		return $map[ $status ] ?? 'muted';
	}

	/**
	 * @param array<int|string,string> $pairs value => label.
	 * @return list<array{value: string, label: string}>
	 */
	private static function choices( array $pairs ): array {
		$out = array();
		foreach ( $pairs as $k => $v ) {
			$out[] = array(
				'value' => (string) $k,
				'label' => $v,
			);
		}
		return $out;
	}

	/**
	 * Partners an item of the type can go to.
	 *
	 * @return list<array{value: string, label: string}>
	 */
	private static function places( int $tid ): array {
		$out = array();
		foreach ( self::arr( FLXB_Track::places( $tid ) ) as $k => $v ) {
			$out[ (string) $k ] = self::s( $v );
		}
		return self::choices( $out );
	}

	/** Stored numbers may be digits only; show them as +90 5xx… */
	private static function phone( string $p ): string {
		return '' === $p ? '' : self::s( flxb_format_phone( ctype_digit( $p ) ? '+' . $p : $p ) );
	}

	/**
	 * Target date with where it stands.
	 *
	 * @param array<string,mixed> $it Item.
	 * @return array{date: string, state: string, label: string}
	 */
	private static function target( array $it ): array {
		$d = self::s( $it['target_date'] ?? '' );
		if ( '' === $d ) {
			return array(
				'date'  => '',
				'state' => '',
				'label' => '',
			);
		}
		$st  = self::s( FLXB_Track::target_state( $it ) );
		$map = array(
			'window' => __( 'due', 'flx-donate' ),
			'late'   => __( 'late', 'flx-donate' ),
		);
		$ts  = strtotime( $d );
		return array(
			'date'  => self::s( flx_date( false === $ts ? 0 : $ts, 'j M Y' ) ),
			'state' => $st,
			'label' => $map[ $st ] ?? '',
		);
	}

	/**
	 * Payment status of a donation as label and colour.
	 *
	 * @return array{label: string, tone: string}|null
	 */
	private static function pay( string $status ): ?array {
		if ( '' === $status ) {
			return null;
		}
		$s = self::arr( flxb_status_label( $status ) );
		return array(
			'label' => self::s( $s[1] ?? $status ),
			'tone'  => self::s( $s[0] ?? 'muted' ),
		);
	}

	/**
	 * Steps of the bulk bar and of an item's buttons.
	 *
	 * @return array<string,string>
	 */
	private static function steps( int $tid ): array {
		$l = self::labels( $tid );
		return array(
			'approve'   => __( 'Approve', 'flx-donate' ),
			'assign'    => $l['do_assign'] ?? '',
			'revoke'    => $l['do_revoke'] ?? '',
			'done'      => $l['do_done'] ?? '',
			'delivered' => __( 'Mark delivered to owner', 'flx-donate' ),
			'cancel'    => __( 'Cancel', 'flx-donate' ),
			'reset'     => __( 'Back to waiting', 'flx-donate' ),
		);
	}

	/**
	 * Extra columns of other plugins: key => label.
	 *
	 * @return array<string,string>
	 */
	private static function columns(): array {
		$cols = (array) apply_filters( 'flxb_kurban_columns', array() ); // before 2.11
		$out  = array();
		foreach ( (array) apply_filters( 'flxb_track_columns', $cols ) as $k => $v ) {
			$out[ (string) $k ] = self::s( $v );
		}
		return $out;
	}

	/**
	 * The list filter of the screen (and of the classic address).
	 *
	 * @param array<string,mixed> $f status, place, typeId, paid ('', '1', '0'), due, search.
	 * @return array{status: string, place: string, type_id: int, paid: string, due: int, q: string}
	 */
	private static function filter( array $f ): array {
		$st   = sanitize_key( self::s( $f['status'] ?? '' ) );
		$paid = self::s( $f['paid'] ?? '' );
		return array(
			'status'  => isset( self::arr( FLXB_Track::statuses() )[ $st ] ) ? $st : '',
			'place'   => sanitize_text_field( self::s( $f['place'] ?? '' ) ),
			'type_id' => max( 0, self::i( $f['typeId'] ?? 0 ) ),
			'paid'    => in_array( $paid, array( '0', '1' ), true ) ? $paid : '',
			'due'     => empty( $f['due'] ) ? 0 : 1,
			'q'       => sanitize_text_field( self::s( $f['search'] ?? '' ) ),
		);
	}

	/**
	 * The list: tabs with counts, the filter choices, a page of items.
	 *
	 * @param array<string,mixed> $in Filter (see filter()).
	 * @return array<string,mixed>
	 */
	public static function list( array $in, int $page ): array {
		self::boot();
		$f      = self::filter( $in );
		$tid    = $f['type_id'];
		$l      = self::labels( $tid );
		$page   = max( 1, $page );
		$res    = self::arr( FLXB_Track::query( $f + array( 'per_page' => self::PER, 'page' => $page, 'order' => $f['due'] ? 'target' : '' ) ) );
		$counts = self::arr( FLXB_Track::counts( $f ) );
		$tabs   = array(
			array(
				'value' => '',
				'label' => __( 'All', 'flx-donate' ),
				'count' => self::s( number_format_i18n( (float) array_sum( array_map( array( __CLASS__, 'i' ), $counts ) ) ) ),
			),
		);
		foreach ( self::arr( FLXB_Track::statuses( $tid ) ) as $k => $label ) {
			$tabs[] = array(
				'value' => (string) $k,
				'label' => self::s( $label ),
				'count' => self::s( number_format_i18n( self::i( $counts[ $k ] ?? 0 ) ) ),
			);
		}
		$types = array();
		foreach ( self::arr( FLXB_Track::tracked_types() ) as $t ) {
			$t                                = self::map( $t );
			$types[ self::s( $t['id'] ?? '' ) ] = self::s( $t['title'] ?? '' );
		}
		$cols  = self::columns();
		$items = array();
		foreach ( self::arr( $res['items'] ?? array() ) as $row ) {
			$it    = self::map( $row );
			$fil   = self::arr( FLXB_Track::files( $it ) );
			$sent  = 0;
			foreach ( $fil as $v ) {
				$sent += count( self::arr( self::map( $v )['sent'] ?? array() ) ) ? 1 : 0;
			}
			$cells = array();
			foreach ( array_keys( $cols ) as $key ) {
				$cell    = self::s( apply_filters( 'flxb_kurban_cell', '', $key, $it ) ); // before 2.11
				$cells[] = wp_kses_post( self::s( apply_filters( 'flxb_track_cell', $cell, $key, $it ) ) );
			}
			$st      = self::s( $it['status'] ?? '' );
			$sts     = self::arr( FLXB_Track::statuses( self::i( $it['type_id'] ?? 0 ) ) );
			$phone   = self::s( $it['beneficiary_phone'] ?? '' );
			$items[] = array(
				'databaseId'  => self::i( $it['id'] ?? 0 ),
				'code'        => self::s( $it['code'] ?? '' ),
				'option'      => self::s( $it['option_label'] ?? '' ),
				'beneficiary' => self::s( $it['beneficiary_name'] ?? '' ),
				'phone'       => '' !== $phone ? self::s( flxb_format_phone( $phone ) ) : '',
				'donationId'  => self::i( $it['donation_id'] ?? 0 ),
				'donationUrl' => self::s( FLXB_Admin_Url::donation( self::i( $it['donation_id'] ?? 0 ) ) ),
				'donor'       => self::s( $it['donor_name'] ?? '' ),
				'pay'         => self::pay( self::s( $it['pay_status'] ?? '' ) ),
				'target'      => self::target( $it ),
				'place'       => self::s( $it['place_name'] ?? '' ),
				'status'      => self::s( $sts[ $st ] ?? $st ),
				'tone'        => self::tone( $st ),
				/* translators: 1: files, 2: sent */
				'files'       => $fil ? sprintf( __( '%1$d · %2$d sent', 'flx-donate' ), count( $fil ), $sent ) : '',
				'cells'       => $cells,
			);
		}
		$acts = array();
		if ( FLXB_Refs::can_create() ) {
			$acts[] = array( 'label' => __( 'New record', 'flx-donate' ), 'url' => FLXB_Admin_Url::page( 'flxb-add' ), 'primary' => true, 'icon' => 'plus' );
		}
		$acts    = (array) apply_filters( 'flxb_kurban_page_actions', $acts ); // before 2.11
		$actions = array();
		foreach ( (array) apply_filters( 'flxb_track_page_actions', $acts ) as $a ) {
			$a = self::map( $a );
			if ( '' !== self::s( $a['url'] ?? '' ) ) {
				$actions[] = array(
					'label'   => self::s( $a['label'] ?? '' ),
					'url'     => self::s( $a['url'] ),
					'primary' => ! empty( $a['primary'] ),
				);
			}
		}
		$total = self::i( $res['total'] ?? 0 );
		return array(
			'title'        => $l['title'] ?? '',
			'partnerLabel' => $l['partner'] ?? '',
			'filesLabel'   => $l['files'] ?? '',
			'canEdit'      => self::can(),
			'actions'      => $actions,
			'tabs'         => $tabs,
			'types'        => count( $types ) > 1 ? self::choices( $types ) : array(),
			'places'       => self::places( $tid ),
			'steps'        => self::choices( self::steps( $tid ) ),
			'columns'      => array_values( $cols ),
			'items'        => $items,
			'total'        => $total,
			/* translators: %s: number of items */
			'totalLabel'   => sprintf( _n( '%s item', '%s items', $total, 'flx-donate' ), number_format_i18n( $total ) ),
			'page'         => $page,
			'perPage'      => self::PER,
		);
	}

	/**
	 * Result of FLXB_Track::apply() as a notice.
	 *
	 * @param mixed $r Result.
	 * @return array{message: string, warning: bool}|WP_Error
	 */
	private static function result( $r ) {
		$r = self::map( $r );
		if ( '' !== self::s( $r['error'] ?? '' ) ) {
			return self::invalid( self::s( $r['error'] ) );
		}
		$done = count( self::arr( $r['done'] ?? array() ) );
		/* translators: %d: number of items */
		$msg  = sprintf( _n( '%d item updated.', '%d items updated.', $done, 'flx-donate' ), $done );
		$skip = self::arr( $r['skipped'] ?? array() );
		if ( $skip ) {
			$why = array();
			foreach ( $skip as $id => $reason ) {
				$it    = FLXB_Track::get( (int) $id );
				$why[] = ( is_array( $it ) ? self::s( $it['code'] ?? '' ) : '#' . (int) $id ) . ': ' . self::s( $reason );
			}
			/* translators: %s: list of codes with the reason */
			$msg .= ' ' . sprintf( __( 'Skipped: %s', 'flx-donate' ), implode( ', ', array_slice( $why, 0, 8 ) ) . ( count( $why ) > 8 ? '…' : '' ) );
		}
		return array(
			'message' => $msg,
			'warning' => (bool) $skip,
		);
	}

	/**
	 * A step on items (approve, assign, revoke, done, delivered, cancel, reset).
	 *
	 * @param list<int> $ids Items.
	 * @return array{message: string, warning: bool}|WP_Error
	 */
	public static function apply( array $ids, string $step, string $place, string $note ) {
		$ids = array_values( array_filter( array_map( 'absint', $ids ) ) );
		if ( ! $ids ) {
			return self::invalid( __( 'Select at least one item.', 'flx-donate' ) );
		}
		if ( ! isset( self::steps( 0 )[ $step ] ) ) {
			return self::invalid( __( 'The action could not be completed.', 'flx-donate' ) );
		}
		return self::result(
			FLXB_Track::apply(
				$ids,
				$step,
				array(
					'place' => sanitize_text_field( $place ),
					'note'  => sanitize_text_field( $note ),
				)
			)
		);
	}

	/**
	 * One item's page; null when it does not exist.
	 *
	 * @return array<string,mixed>|null
	 */
	public static function item( int $id ): ?array {
		self::boot();
		$row = FLXB_Track::get( $id );
		if ( ! is_array( $row ) || '' === self::s( $row['code'] ?? '' ) ) {
			return null;
		}
		$it    = self::map( $row );
		$tid   = self::i( $it['type_id'] ?? 0 );
		$l     = self::labels( $tid );
		$st    = self::s( $it['status'] ?? '' );
		$sts   = self::arr( FLXB_Track::statuses( $tid ) );
		$can   = self::can();
		$dr    = FLXB_Donations::get( self::i( $it['donation_id'] ?? 0 ) );
		$d     = is_array( $dr ) ? self::map( $dr ) : null;
		$donor = $d && self::i( $d['donor_id'] ?? 0 ) ? FLXB_Donors::get( self::i( $d['donor_id'] ) ) : null;

		/* Flow strip */
		$order = array( 'pending', 'approved', 'sent', 'done', 'delivered' );
		$at    = array_search( $st, $order, true );
		$when  = array(
			'pending'   => $it['created_at'] ?? '',
			'approved'  => $it['approved_at'] ?? '',
			'sent'      => $it['sent_at'] ?? '',
			'done'      => $it['done_at'] ?? '',
			'delivered' => $it['notified_at'] ?? '',
		);
		$flow  = array();
		foreach ( $order as $i => $s ) {
			$w      = self::s( $when[ $s ] );
			$flow[] = array(
				'label' => self::s( $sts[ $s ] ?? $s ),
				'state' => false !== $at && $i < $at ? 'done' : ( false !== $at && $i === $at ? 'on' : '' ),
				'date'  => false !== $at && $i <= $at && '' !== $w ? self::s( flxb_date( $w ) ) : '',
			);
		}

		/* Details */
		$rows = array(
			array( __( 'Code', 'flx-donate' ), esc_html( self::s( $it['code'] ?? '' ) ) ),
			array( __( 'Option', 'flx-donate' ), esc_html( self::s( $it['option_label'] ?? '' ) . ' · ' . self::s( flxb_money( $it['unit_price'] ?? 0, self::s( $it['currency'] ?? '' ) ) ) ) ),
		);
		$int = self::s( $it['intention'] ?? '' );
		if ( '' !== $int ) {
			$ints   = self::arr( FLXB_Types::intentions() );
			$x      = $ints[ $int ] ?? $int;
			$rows[] = array( __( 'Intention', 'flx-donate' ), esc_html( is_array( $x ) ? self::s( $x['label'] ?? $int ) : self::s( $x ) ) );
		}
		$tg     = self::target( $it );
		$rows[] = array( __( 'Target date', 'flx-donate' ), '' !== $tg['date'] ? esc_html( $tg['date'] ) . ( '' !== $tg['label'] ? ' <span class="flxdn-pill flxdn-pill--' . ( 'late' === $tg['state'] ? 'failed' : 'pending' ) . '">' . esc_html( $tg['label'] ) . '</span>' : '' ) : '—' );
		$place  = self::s( $it['place_name'] ?? '' );
		$cost   = (float) self::s( $it['cost'] ?? 0 );
		$rows[] = array( $l['partner'] ?? '', esc_html( ( '' !== $place ? $place : '—' ) . ( $cost > 0 && flxb_can_view() ? ' · ' . self::s( flxb_money( $cost, self::s( $it['cost_currency'] ?? '' ) ) ) : '' ) ) );
		if ( self::i( $it['source_id'] ?? 0 ) ) {
			$rows[] = array( __( 'Came through', 'flx-donate' ), esc_html( self::s( FLXB_Partners::name( self::i( $it['source_id'] ) ) ) ) );
		}
		$extra = (array) apply_filters( 'flxb_kurban_detail_rows', array(), $it ); // before 2.11
		foreach ( (array) apply_filters( 'flxb_track_detail_rows', $extra, $it ) as $label => $html ) {
			$rows[] = array( (string) $label, wp_kses_post( self::s( $html ) ) );
		}
		$details = array_map(
			static fn( array $r ): array => array(
				'label' => self::s( $r[0] ),
				'html'  => self::s( $r[1] ),
			),
			$rows
		);

		/* Donation and payment */
		$money = array();
		if ( $d ) {
			$did     = self::i( $d['id'] ?? 0 );
			$money[] = array( __( 'Donation', 'flx-donate' ), '<a href="' . esc_url( self::s( FLXB_Admin_Url::donation( $did ) ) ) . '">#' . $did . '</a> · ' . esc_html( self::s( flxb_money( $d['amount'] ?? 0, self::s( $d['currency'] ?? '' ) ) ) . ' · ' . self::s( flxb_date( self::s( $d['created_at'] ?? '' ) ) ) ) );
			$dn      = is_array( $donor ) ? $donor : null;
			$money[] = array( __( 'Donor', 'flx-donate' ), esc_html( ( $dn ? self::s( FLXB_Admin::donor_name( $dn, '' ) ) : '—' ) . ( $dn && '' !== self::s( $dn['phone'] ?? '' ) ? ' · ' . self::s( flxb_format_phone( self::s( $dn['phone'] ) ) ) : '' ) ) );
			if ( self::i( $d['ref_user_id'] ?? 0 ) ) {
				$ru      = get_userdata( self::i( $d['ref_user_id'] ) );
				$money[] = array( __( 'Referral', 'flx-donate' ), esc_html( $ru ? $ru->display_name : '#' . self::i( $d['ref_user_id'] ) ) );
			}
			$order_obj = self::i( $d['wc_order_id'] ?? 0 ) && function_exists( 'wc_get_order' ) ? wc_get_order( self::i( $d['wc_order_id'] ) ) : null;
			if ( $order_obj instanceof WC_Order ) {
				$money[] = array( __( 'Payment method', 'flx-donate' ), esc_html( $order_obj->get_payment_method_title() ) );
				if ( class_exists( 'FLXB_WC_Receipts' ) && FLXB_WC_Receipts::can_read( $order_obj ) ) {
					$links = array();
					foreach ( self::arr( FLXB_WC_Receipts::of( $order_obj ) ) as $i => $r ) {
						$links[] = '<a href="' . esc_url( self::s( FLXB_WC_Receipts::url( $order_obj, $i, true ) ) ) . '" target="_blank" rel="noopener">' . esc_html( self::s( self::map( $r )['name'] ?? '' ) ) . '</a>';
					}
					$money[] = array( __( 'Receipt', 'flx-donate' ), $links ? implode( '<br>', $links ) : '<span class="flxdn-muted">' . esc_html__( 'No receipt uploaded yet.', 'flx-donate' ) . '</span>' );
				}
			}
			$sibs = self::arr( self::arr( FLXB_Track::query( array( 'donation_id' => $did, 'per_page' => 100 ) ) )['items'] ?? array() );
			if ( count( $sibs ) > 1 ) {
				$links = array();
				foreach ( $sibs as $sr ) {
					$sm      = self::map( $sr );
					$links[] = self::i( $sm['id'] ?? 0 ) === $id ? '<strong class="flxdn-mono">' . esc_html( self::s( $sm['code'] ?? '' ) ) . '</strong>' : '<a class="flxdn-mono" href="' . esc_url( self::s( FLXB_Page_Track::url( self::i( $sm['id'] ?? 0 ) ) ) ) . '">' . esc_html( self::s( $sm['code'] ?? '' ) ) . '</a>';
				}
				$money[] = array( __( 'Others in this donation', 'flx-donate' ), implode( ' · ', $links ) );
			}
		}
		$payment = array_map(
			static fn( array $r ): array => array(
				'label' => self::s( $r[0] ),
				'html'  => self::s( $r[1] ),
			),
			$money
		);

		/* Buttons of the status card */
		$btn   = array(
			'pending'   => array( 'approve', 'cancel' ),
			'approved'  => array( 'reset', 'cancel' ),
			'sent'      => array( 'revoke', 'done' ),
			'done'      => array( 'delivered' ),
			'canceled'  => array( 'reset' ),
			'delivered' => array(),
		);
		$conf  = array(
			/* translators: %s: button text, e.g. "Take back from the partner" */
			'revoke' => sprintf( __( '%s? It goes back to approved and can be sent to another partner.', 'flx-donate' ), $l['do_revoke'] ?? '' ),
			'cancel' => __( 'Cancel this item?', 'flx-donate' ),
		);
		$steps = self::steps( $tid );
		$acts  = array();
		foreach ( $btn[ $st ] ?? array() as $s ) {
			$acts[] = array(
				'step'    => $s,
				'label'   => $steps[ $s ],
				'tone'    => in_array( $s, array( 'approve', 'done', 'delivered' ), true ) ? 'primary' : ( in_array( $s, array( 'cancel', 'revoke' ), true ) ? 'danger' : '' ),
				'confirm' => $conf[ $s ] ?? '',
			);
		}

		/* Files */
		$phone = self::s( FLXB_Track::owner_phone( $it ) );
		$files = array();
		foreach ( self::arr( FLXB_Track::files( $it ) ) as $fv ) {
			$v    = self::map( $fv );
			$att  = self::i( $v['att'] ?? 0 );
			$by   = get_userdata( self::i( $v['by'] ?? 0 ) );
			$sent = array();
			foreach ( self::arr( $v['sent'] ?? array() ) as $sv ) {
				$sv = self::map( $sv );
				/* translators: 1: phone, 2: date */
				$sent[] = sprintf( __( 'Sent to %1$s · %2$s', 'flx-donate' ), self::phone( self::s( $sv['to'] ?? '' ) ), self::s( flxb_date( self::s( $sv['at'] ?? '' ) ) ) );
			}
			$mime    = self::s( $v['mime'] ?? '' );
			$url     = self::s( wp_get_attachment_url( $att ) );
			$files[] = array(
				'att'         => $att,
				'key'         => '',
				'url'         => $url,
				'downloadUrl' => $url,
				'kind'        => 0 === strpos( $mime, 'video/' ) ? 'video' : ( 0 === strpos( $mime, 'image/' ) ? 'image' : ( 0 === strpos( $mime, 'audio/' ) ? 'audio' : ( 'application/pdf' === $mime ? 'pdf' : 'file' ) ) ),
				'name'        => basename( self::s( get_attached_file( $att ) ) ),
				'meta'        => self::s( flxb_date( self::s( $v['at'] ?? '' ) ) ) . ( $by ? ' · ' . $by->display_name : '' ),
				'sent'        => $sent,
			);
		}
		$docs = self::docs( $id, $it );

		/* History */
		$ev      = self::arr( FLXB_Track::events( $tid ) );
		$history = array();
		foreach ( self::arr( FLXB_Track::history( $id ) ) as $hr ) {
			$h     = self::map( $hr );
			$data  = json_decode( self::s( $h['data'] ?? '' ), true );
			$data  = self::map( $data );
			$u     = self::i( $h['user_id'] ?? 0 ) ? get_userdata( self::i( $h['user_id'] ) ) : null;
			$event = self::s( $h['event'] ?? '' );
			$more  = self::s( $data['place_name'] ?? '' );
			if ( 'assigned' === $event && '' !== self::s( $data['from'] ?? '' ) ) {
				$from = self::s( FLXB_Track::place_name( self::s( $data['from'] ) ) );
				/* translators: 1: new partner, 2: previous partner */
				$more = sprintf( __( '%1$s (moved from %2$s)', 'flx-donate' ), self::s( $data['place_name'] ?? '' ), '' !== $from ? $from : self::s( $data['from'] ) );
			}
			if ( in_array( $event, array( 'file_sent', 'video_sent', 'msg_sent' ), true ) && '' !== self::s( $data['to'] ?? '' ) ) {
				$more = self::phone( self::s( $data['to'] ) );
				if ( '' !== self::s( $data['for'] ?? '' ) ) {
					/* translators: 1: staff phone, 2: donor phone */
					$more = sprintf( __( 'to staff %1$s instead of the donor (%2$s)', 'flx-donate' ), $more, '-' === self::s( $data['for'] ) ? __( 'no number', 'flx-donate' ) : self::phone( self::s( $data['for'] ) ) );
				}
			}
			if ( in_array( $event, array( 'file', 'video' ), true ) && ( '' !== self::s( $data['from_name'] ?? '' ) || '' !== self::s( $data['from_phone'] ?? '' ) ) ) {
				$bits = array_filter(
					array(
						self::s( $data['from_via'] ?? '' ),
						trim( self::s( $data['from_name'] ?? '' ) . ( '' !== self::s( $data['from_phone'] ?? '' ) ? ' (' . self::phone( self::s( $data['from_phone'] ) ) . ')' : '' ) ),
						'qr' === self::s( $data['from_how'] ?? '' ) ? __( 'code read from the QR in the video', 'flx-donate' ) : ( 'caption' === self::s( $data['from_how'] ?? '' ) ? __( 'code in the message', 'flx-donate' ) : '' ),
					)
				);
				$more = implode( ' · ', $bits );
			}
			if ( 'edited' === $event && is_array( $data['to'] ?? null ) ) {
				$bits = array();
				$was  = self::map( $data['from'] ?? array() );
				foreach ( self::map( $data['to'] ) as $k => $v ) {
					$bits[] = self::s( $was[ $k ] ?? '' ) . ' → ' . self::s( $v );
				}
				$more = implode( ', ', $bits );
			}
			$history[] = array(
				'date'  => self::s( flxb_date( self::s( $h['created_at'] ?? '' ) ) ),
				'event' => $event,
				'label' => self::s( $ev[ $event ] ?? $event ),
				'more'  => $more,
				'note'  => self::s( $h['note'] ?? '' ),
				'user'  => $u ? $u->display_name : ( '' !== self::s( $data['from_name'] ?? '' ) ? self::s( $data['from_name'] ) : __( 'System', 'flx-donate' ) ),
			);
		}

		$paid = $d && in_array( self::s( $d['status'] ?? '' ), FLXB_Donations::PAID, true );
		if ( null !== self::$islands ) {
			$tabs = self::s( FLXB_Detail_Tabs::render( 'item', $row, $can ) );
			if ( '' !== $tabs ) {
				self::$islands[] = array(
					'id'   => 'xtabs',
					'html' => $tabs,
				);
			}
		}
		return array(
			'databaseId'   => $id,
			'code'         => self::s( $it['code'] ?? '' ),
			'title'        => ( $l['item'] ?? '' ) . ' ' . self::s( $it['code'] ?? '' ),
			'subtitle'     => self::s( $it['option_label'] ?? '' ),
			'listTitle'    => $l['title'] ?? '',
			'partnerLabel' => $l['partner'] ?? '',
			'filesLabel'   => $l['files'] ?? '',
			'itemLabel'    => $l['item'] ?? '',
			'assignLabel'  => $l['do_assign'] ?? '',
			'status'       => self::s( $sts[ $st ] ?? $st ),
			'statusKey'    => $st,
			'tone'         => self::tone( $st ),
			'canceled'     => 'canceled' === $st,
			'late'         => 'late' === $tg['state'],
			'canEdit'      => $can,
			'canAssign'    => $can && in_array( $st, array( 'approved', 'sent' ), true ),
			'flow'         => $flow,
			'details'      => $details,
			'beneficiary'  => self::s( $it['beneficiary_name'] ?? '' ),
			'phone'        => self::s( $it['beneficiary_phone'] ?? '' ),
			'targetDate'   => self::s( $it['target_date'] ?? '' ),
			'donationTone' => $d ? self::s( self::arr( flxb_status_label( self::s( $d['status'] ?? '' ) ) )[0] ?? 'muted' ) : '',
			'donationStatus' => $d ? self::s( self::arr( flxb_status_label( self::s( $d['status'] ?? '' ) ) )[1] ?? '' ) : '',
			'payment'      => $payment,
			'unpaid'       => $d && ! $paid,
			'places'       => self::places( $tid ),
			'actions'      => $can ? $acts : array(),
			'files'        => $files,
			'docs'         => $docs,
			'myPhone'      => self::phone( self::s( FLXB_Track::my_phone() ) ),
			'filesHint'    => FLXB_Track::file_completes( $it ) ? __( 'Files stay on the item. The first file marks an item that is with a partner as completed.', 'flx-donate' ) : __( 'Files stay on the item.', 'flx-donate' ),
			'canSend'      => $can && FLXB_Track::can_send(), // 2.53.0: also to me / to a number, so the owner's phone is no longer a condition
			'sendHint'     => ! $can ? '' : ( ! FLXB_Track::can_send() ? __( 'Install Flux Chat to send files over WhatsApp.', 'flx-donate' ) : ( '' === $phone ? __( 'There is no phone number for the owner. Add one above to send the file.', 'flx-donate' ) : '' ) ),
			'ownerPhone'   => self::phone( $phone ),
			'uploadUrl'    => $can ? admin_url( 'admin-post.php' ) : '',
			'uploadNonce'  => $can ? wp_create_nonce( 'flxb_track_file_upload_' . $id ) : '',
			'islands'      => null !== self::$islands ? array_column( self::$islands, 'id' ) : array(),
			'history'      => $history,
		);
	}

	/** The page that is being printed wants islands (called before the preload). */
	public static function want_islands(): void {
		self::$islands = array();
	}

	/** Print the islands collected while the preload ran, hidden; the screen moves them into place. */
	public static function print_islands(): void {
		if ( ! self::$islands ) {
			return;
		}
		echo '<div id="flxdn-track-islands" hidden>';
		foreach ( self::$islands as $b ) {
			echo '<div class="flxb flxdn-island" data-flxdn-island="' . esc_attr( $b['id'] ) . '">' . $b['html'] . '</div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped where it is built
		}
		echo '</div>';
	}

	/** @return array{message: string}|WP_Error */
	public static function edit( int $id, string $name, string $phone, string $target ) {
		if ( ! FLXB_Track::get( $id ) ) {
			return self::invalid( __( 'Item not found.', 'flx-donate' ) );
		}
		$it   = (array) FLXB_Track::get( $id );
		$name = sanitize_text_field( $name );
		if ( $name !== self::s( $it['beneficiary_name'] ?? '' ) && FLXB_Track::name_locked( $it ) ) {
			FLXB_Track::log( $id, 'edit_blocked', '', array( 'from' => self::s( $it['beneficiary_name'] ?? '' ), 'to' => $name, 'status' => self::s( $it['status'] ?? '' ) ) );
			return self::invalid( __( 'The name is locked because the item is with the partner. Take it back to Approved, change the name, then send it again.', 'flx-donate' ) );
		}
		FLXB_Track::edit( $id, $name, sanitize_text_field( $phone ) );
		FLXB_Track::set_target( $id, sanitize_text_field( $target ) );
		return array( 'message' => __( 'Saved.', 'flx-donate' ) );
	}

	/** @return array{message: string}|WP_Error */
	public static function note( int $id, string $note ) {
		$note = sanitize_text_field( $note );
		if ( ! FLXB_Track::get( $id ) ) {
			return self::invalid( __( 'Item not found.', 'flx-donate' ) );
		}
		if ( '' === $note ) {
			return self::invalid( __( 'The action could not be completed.', 'flx-donate' ) );
		}
		FLXB_Track::log( $id, 'note', $note );
		return array( 'message' => __( 'Saved.', 'flx-donate' ) );
	}

	/**
	 * 2.49.0: staff took the donor's proxy (vekâlet) after the record was opened: by phone, face to face,
	 * on WhatsApp. Items or a donation; every gift is updated once and its items' history shows it.
	 *
	 * @param list<int> $ids         Items.
	 * @param int       $donation_id Or a donation.
	 * @return array{message: string}|WP_Error
	 */
	public static function consent( array $ids, int $donation_id, string $how ) {
		$how  = sanitize_text_field( $how );
		$dids = array();
		foreach ( array_filter( array_map( 'absint', $ids ) ) as $id ) {
			$it = FLXB_Track::get( $id );
			if ( is_array( $it ) ) {
				$dids[] = self::i( $it['donation_id'] ?? 0 );
			}
		}
		if ( $donation_id > 0 ) {
			$dids[] = $donation_id;
		}
		$dids = array_values( array_unique( array_filter( $dids ) ) );
		if ( ! $dids ) {
			return self::invalid( __( 'Select at least one item.', 'flx-donate' ) );
		}
		$n = 0;
		foreach ( $dids as $did ) {
			if ( ! flxb_proxy_missing( $did ) ) {
				continue;
			}
			$r = flxb_proxy_consent_add( $did, array( 'source' => 'staff', 'how' => $how ) );
			if ( is_wp_error( $r ) ) {
				return self::invalid( $r->get_error_message() );
			}
			++$n;
		}
		if ( ! $n ) {
			return array( 'message' => __( 'The proxy was already recorded.', 'flx-donate' ) );
		}
		/* translators: %d: donations */
		return array( 'message' => sprintf( _n( 'The proxy is recorded on %d donation.', 'The proxy is recorded on %d donations.', $n, 'flx-donate' ), $n ) );
	}

	/**
	 * Documents made on request (the prayer PDF...), as file rows: att 0, a key, the sends from the item's history.
	 *
	 * @param array<string,mixed> $it Item row.
	 * @return list<array<string,mixed>>
	 */
	private static function docs( int $id, array $it, bool $with_sent = true ): array {
		$sent = array();
		foreach ( $with_sent ? self::arr( FLXB_Track::history( $id ) ) : array() as $hr ) {
			$h    = self::map( $hr );
			$data = self::map( json_decode( self::s( $h['data'] ?? '' ), true ) ?: array() );
			if ( in_array( self::s( $h['event'] ?? '' ), array( 'doc_sent', 'partner_pdf_sent' ), true ) ) {
				$k = 'partner_pdf_sent' === self::s( $h['event'] ?? '' ) ? 'dua' : self::s( $data['key'] ?? '' );
				/* translators: 1: phone, 2: date */
				$sent[ $k ][] = sprintf( __( 'Sent to %1$s · %2$s', 'flx-donate' ), self::phone( self::s( $data['to'] ?? '' ) ), self::s( flxb_date( self::s( $h['created_at'] ?? '' ) ) ) );
			}
		}
		$out = array();
		foreach ( FLXB_Track::docs( $it ) as $d ) {
			$out[] = array(
				'att'         => 0,
				'key'         => $d['key'],
				'url'         => $d['url'],
				'downloadUrl' => $d['url'] . ( false === strpos( $d['url'], '?' ) ? '?' : '&' ) . 'download=1',
				'kind'        => $d['kind'],
				'name'        => $d['name'],
				'meta'        => '',
				'sent'        => array_slice( (array) ( $sent[ $d['key'] ] ?? array() ), -3 ),
			);
		}
		return $out;
	}

	/** @return array{message: string}|WP_Error */
	public static function file_send( int $id, int $att, string $doc = '', string $to = '', string $phone = '' ) {
		$it = FLXB_Track::get( $id );
		if ( ! $it ) {
			return self::invalid( __( 'Item not found.', 'flx-donate' ) );
		}
		$to  = in_array( $to, array( 'me', 'number' ), true ) ? $to : 'owner';
		$num = FLXB_Track::send_target( $to, $phone );
		if ( is_wp_error( $num ) ) {
			return self::invalid( $num->get_error_message() );
		}
		$r = '' !== $doc ? FLXB_Track::send_doc( $id, $doc, (string) $num ) : FLXB_Track::send_file( $id, $att, (string) $num );
		if ( is_wp_error( $r ) ) {
			return self::invalid( $r->get_error_message() );
		}
		if ( 'owner' === $to ) {
			return array( 'message' => __( 'The file was sent to the owner over WhatsApp.', 'flx-donate' ) );
		}
		/* translators: %s: phone number */
		return array( 'message' => sprintf( __( 'The file was sent to %s over WhatsApp.', 'flx-donate' ), self::phone( (string) $num ) ) );
	}

	/** @return array{message: string}|WP_Error */
	public static function file_remove( int $id, int $att ) {
		if ( ! FLXB_Track::remove_file( $id, $att ) ) {
			return self::invalid( __( 'Item not found.', 'flx-donate' ) );
		}
		return array( 'message' => __( 'Saved.', 'flx-donate' ) );
	}
	/* ---------- Board (2.49.0) ---------- */

	/** Cards per column on the board; an expanded column shows up to BOARD_MAX. */
	const BOARD_PER = 30;
	const BOARD_MAX = 300;

	/**
	 * The board filter.
	 *
	 * @param array<string,mixed> $f search, typeId, place, year, late.
	 * @return array{place: string, type_id: int, year: int, late: int, q: string}
	 */
	private static function board_filter( array $f ): array {
		$y = self::i( $f['year'] ?? 0 );
		return array(
			'place'   => sanitize_text_field( self::s( $f['place'] ?? '' ) ),
			'type_id' => max( 0, self::i( $f['typeId'] ?? 0 ) ),
			'year'    => $y > 1999 && $y < 2200 ? $y : 0,
			'late'    => empty( $f['late'] ) ? 0 : 1,
			'q'       => sanitize_text_field( self::s( $f['search'] ?? '' ) ),
		);
	}

	/**
	 * Agreed prices: one row per partner and tracked type that has an agreement today.
	 *
	 * @param list<array{value: string, label: string}> $places Partners.
	 * @return list<array{place: string, typeId: int, price: float, currency: string, text: string}>
	 */
	private static function prices( array $places ): array {
		$out   = array();
		$today = self::s( wp_date( 'Y-m-d' ) );
		$types = array();
		foreach ( self::arr( FLXB_Track::tracked_types() ) as $t ) {
			$types[] = self::i( self::map( $t )['id'] ?? 0 );
		}
		foreach ( $places as $p ) {
			if ( 0 !== strpos( $p['value'], 'pt:' ) ) {
				continue;
			}
			$pid = (int) substr( $p['value'], 3 );
			foreach ( $types as $tid ) {
				$c = self::map( FLXB_Partners::cost( $pid, $tid, '', $today ) );
				if ( ! $c ) {
					continue;
				}
				$price = (float) self::s( $c['price'] ?? '0' );
				$cur   = self::s( $c['currency'] ?? '' );
				$out[] = array(
					'place'    => $p['value'],
					'typeId'   => $tid,
					'price'    => $price,
					'currency' => $cur,
					'text'     => self::price_text( $price, $cur ),
				);
			}
		}
		return $out;
	}

	private static function price_text( float $a, string $cur ): string {
		return function_exists( 'flxb_money' ) ? self::s( flxb_money( $a, $cur ) ) : number_format_i18n( $a, 2 ) . ' ' . $cur;
	}

	/** Stored time (UTC, Y-m-d H:i:s) → Unix time; 0 without one. */
	private static function ts( string $at ): int {
		if ( '' === $at ) {
			return 0;
		}
		$t = strtotime( $at . ' UTC' );
		return false === $t ? 0 : $t;
	}

	/**
	 * Formatted amount of an item.
	 *
	 * @param array<string,mixed> $it Item row.
	 */
	private static function money( array $it ): string {
		$a = (float) self::s( $it['amount'] ?? '0' );
		if ( $a <= 0 ) {
			return '';
		}
		$cur = self::s( $it['currency'] ?? '' );
		return function_exists( 'flxb_money' ) ? self::s( flxb_money( $a, $cur ) ) : number_format_i18n( $a, 2 ) . ' ' . $cur;
	}

	/**
	 * One card of the board.
	 *
	 * @param array<string,mixed> $it Item row (FLXB_Track::query()).
	 * @return array<string,mixed>
	 */
	private static function card( array $it ): array {
		$fil  = self::arr( FLXB_Track::files( $it ) );
		$sent = 0;
		foreach ( $fil as $v ) {
			$sent += count( self::arr( self::map( $v )['sent'] ?? array() ) ) ? 1 : 0;
		}
		$tg   = self::target( $it );
		$col  = self::s( FLXB_Track::column_of( $it ) );
		/* 2.53.0: quick buttons of the card: the prayer PDF (and any document made on request), then the videos. */
		$media = array();
		foreach ( self::docs( self::i( $it['id'] ?? 0 ), $it, false ) as $d ) {
			$d['sent'] = array();
			$media[]   = $d;
		}
		foreach ( $fil as $fv ) {
			$v    = self::map( $fv );
			$att  = self::i( $v['att'] ?? 0 );
			$mime = self::s( $v['mime'] ?? '' );
			if ( 0 === strpos( $mime, 'video/' ) && count( $media ) < 4 ) {
				$url     = self::s( wp_get_attachment_url( $att ) );
				$media[] = array(
					'att'         => $att,
					'key'         => '',
					'url'         => $url,
					'downloadUrl' => $url,
					'kind'        => 'video',
					'name'        => basename( self::s( get_attached_file( $att ) ) ),
					'meta'        => '',
					'sent'        => array(),
				);
			}
		}
		$pay  = self::s( $it['pay_status'] ?? '' );
		$paid = in_array( $pay, FLXB_Donations::PAID, true );
		return array(
			'databaseId'     => self::i( $it['id'] ?? 0 ),
			'code'           => self::s( $it['code'] ?? '' ),
			'column'         => $col,
			'status'         => self::s( $it['status'] ?? '' ),
			'option'         => self::s( $it['option_label'] ?? '' ),
			'beneficiary'    => self::s( $it['beneficiary_name'] ?? '' ),
			'donor'          => self::s( $it['donor_name'] ?? '' ),
			'donationId'     => self::i( $it['donation_id'] ?? 0 ),
			'amount'         => self::money( $it ),
			'pay'            => ( ! $paid || in_array( $col, array( 'pre', 'paid' ), true ) ) ? self::pay( $pay ) : null,
			'place'          => self::s( $it['place_name'] ?? '' ),
			'typeId'         => self::i( $it['type_id'] ?? 0 ),
			'cost'           => '' !== self::s( $it['cost_currency'] ?? '' ) ? self::price_text( (float) self::s( $it['cost'] ?? '0' ), self::s( $it['cost_currency'] ?? '' ) ) : '',
			'target'         => $tg,
			'late'           => 'late' === $tg['state'],
			'since'          => self::ts( self::s( FLXB_Track::stage_at( $it ) ) ),
			'files'          => count( $fil ),
			'filesSent'      => $sent,
			'media'          => $media,
			'consentMissing' => (bool) FLXB_Track::consent_missing( $it ),
			'url'            => self::s( FLXB_Admin_Url::page( 'flxb-track', array( 'item' => self::i( $it['id'] ?? 0 ) ) ) ),
		);
	}

	/**
	 * The board: one column per stage with its first cards and count.
	 *
	 * @param array<string,mixed> $in     Filter (see board_filter()).
	 * @param list<string>        $expand Columns to show in full (up to BOARD_MAX).
	 * @return array<string,mixed>
	 */
	public static function board( array $in, array $expand = array() ): array {
		self::boot();
		FLXB_Track::auto_close();
		$f    = self::board_filter( $in );
		$only = sanitize_key( self::s( $in['searchColumn'] ?? '' ) );
		$colq = sanitize_text_field( self::s( $in['columnSearch'] ?? '' ) );
		$tid  = $f['type_id'];
		$l    = self::labels( $tid );
		$cols = array();
		$days = (int) FLXB_Track::close_days();
		$now  = time();
		foreach ( array_keys( FLXB_Track::COLUMNS ) as $key ) {
			$per    = in_array( $key, $expand, true ) ? self::BOARD_MAX : ( 'closed' === $key ? 10 : self::BOARD_PER );
			$cf     = $f;
			if ( $only === $key ) {
				$cf['q'] = $colq;
			}
			$res    = self::arr( FLXB_Track::query( $cf + array( 'col' => $key, 'per_page' => $per, 'page' => 1, 'order' => 'closed' === $key ? 'stage_new' : 'stage' ) ) );
			$total  = self::i( $res['total'] ?? 0 );
			$cards  = array();
			$old    = 0;
			$late   = 0;
			$miss   = 0;
			$fresh  = 0;
			foreach ( self::arr( $res['items'] ?? array() ) as $row ) {
				$c       = self::card( self::map( $row ) );
				$cards[] = $c;
				$age     = $now - self::i( $c['since'] );
				$old    += $age >= 3 * DAY_IN_SECONDS ? 1 : 0;
				$late   += $c['late'] ? 1 : 0;
				$miss   += $c['consentMissing'] ? 1 : 0;
				$fresh  += $age < DAY_IN_SECONDS ? 1 : 0;
			}
			$note = '';
			$tone = '';
			if ( $miss && in_array( $key, array( 'pre', 'paid', 'approved' ), true ) ) {
				/* translators: %d: number of items */
				$note = sprintf( _n( '%d without proxy consent', '%d without proxy consent', $miss, 'flx-donate' ), $miss );
				$tone = 'danger';
			} elseif ( $late ) {
				/* translators: %d: number of items */
				$note = sprintf( _n( '%d late', '%d late', $late, 'flx-donate' ), $late );
				$tone = 'danger';
			} elseif ( $old && in_array( $key, array( 'pre', 'paid', 'approved', 'sent' ), true ) ) {
				/* translators: %d: number of items */
				$note = sprintf( _n( '%d waiting 3+ days', '%d waiting 3+ days', $old, 'flx-donate' ), $old );
				$tone = 'warn';
			} elseif ( 'delivered' === $key && $fresh ) {
				/* translators: %d: number of items */
				$note = sprintf( _n( '%d new today', '%d new today', $fresh, 'flx-donate' ), $fresh );
				$tone = 'ok';
			} elseif ( 'closed' === $key && $days ) {
				/* translators: %d: days */
				$note = sprintf( _n( 'by itself %d day after the file', 'by itself %d days after the file', $days, 'flx-donate' ), $days );
			}
			$cols[] = array(
				'key'      => $key,
				'label'    => $l[ 'col_' . $key ] ?? $key,
				'count'    => $total,
				'note'     => $note,
				'noteTone' => $tone,
				'more'     => max( 0, $total - count( $cards ) ),
				'items'    => $cards,
			);
		}
		$types = array();
		foreach ( self::arr( FLXB_Track::tracked_types() ) as $t ) {
			$t                                  = self::map( $t );
			$types[ self::s( $t['id'] ?? '' ) ] = self::s( $t['title'] ?? '' );
		}
		$places = self::places( $tid );
		$years  = array();
		$y      = (int) wp_date( 'Y' );
		for ( $i = 0; $i < 6; $i++ ) {
			$years[ (string) ( $y - $i ) ] = (string) ( $y - $i );
		}
		return array(
			'title'        => $l['title'] ?? '',
			'partnerLabel' => $l['partner'] ?? '',
			'filesLabel'   => $l['files'] ?? '',
			'canEdit'      => self::can(),
			'canPay'       => (bool) flxb_can_manage(),
			'consentLock'  => (bool) FLXB_Track::consent_lock(),
			'canSend'      => self::can() && FLXB_Track::can_send(),
			'myPhone'      => self::phone( self::s( FLXB_Track::my_phone() ) ),
			'closeDays'    => $days,
			'now'          => $now,
			'types'        => count( $types ) > 1 ? self::choices( $types ) : array(),
			'places'       => $places,
			'prices'       => self::prices( $places ),
			'currencies'   => FLXB_Track::currencies(),
			'years'        => self::choices( $years ),
			'steps'        => self::choices(
				array(
					'approve'   => __( 'Approve', 'flx-donate' ),
					'assign'    => $l['do_assign'] ?? '',
					'revoke'    => $l['do_revoke'] ?? '',
					'done'      => $l['do_done'] ?? '',
					'delivered' => __( 'Mark delivered to owner', 'flx-donate' ),
					'close'     => __( 'Close', 'flx-donate' ),
					'reopen'    => __( 'Open again', 'flx-donate' ),
					'reset'     => __( 'Back to waiting', 'flx-donate' ),
				)
			),
			'columns'      => $cols,
		);
	}

	/**
	 * Steps that take an item from one column to another, in order; null when the way back is not allowed.
	 *
	 * @return list<string>|null
	 */
	private static function path( string $from, string $to ): ?array {
		$order = array_keys( FLXB_Track::COLUMNS );
		$a     = (int) array_search( $from, $order, true );
		$b     = (int) array_search( $to, $order, true );
		if ( $a === $b ) {
			return array();
		}
		if ( $b > $a ) {
			if ( 'pre' === $from ) {
				// Payment comes from the payment system (cannot drop into "paid"),
				// but staff can move an unpaid item directly forward (approved, sent, delivered, closed).
				return 'paid' === $to ? null : array_slice( array( 'approve', 'assign', 'done', 'close' ), 0, $b - 1 );
			}
			return array_slice( array( 'pay', 'approve', 'assign', 'done', 'close' ), $a, $b - $a );
		}
		/* Back: closed → delivered (reopen), sent → approved (revoke), approved → waiting (reset). */
		$back = array(
			'closed>delivered' => array( 'reopen' ),
			'sent>approved'    => array( 'revoke' ),
			'sent>paid'        => array( 'revoke', 'reset' ),
			'sent>pre'         => array( 'revoke', 'reset' ),
			'approved>paid'    => array( 'reset' ),
			'approved>pre'     => array( 'reset' ),
		);
		return $back[ $from . '>' . $to ] ?? null;
	}

	/**
	 * Move items to a board column: runs every step between (mark paid, approve, send to a partner, mark
	 * completed, close) or the way back (reopen, take back, back to waiting). Items that cannot move say why.
	 *
	 * @param list<int>           $ids Items.
	 * @param array<string,mixed> $o   place, targetDate, note, consent (record proxy consent taken by staff),
	 *                                 cost + currency (price paid to the partner instead of the agreed one).
	 * @return array{message: string, warning: bool}|WP_Error
	 */
	public static function move( array $ids, string $to, array $o ) {
		$ids = array_values( array_filter( array_map( 'absint', $ids ) ) );
		if ( ! $ids ) {
			return self::invalid( __( 'Select at least one item.', 'flx-donate' ) );
		}
		if ( ! isset( FLXB_Track::COLUMNS[ $to ] ) ) {
			return self::invalid( __( 'The action could not be completed.', 'flx-donate' ) );
		}
		$note  = sanitize_text_field( self::s( $o['note'] ?? '' ) );
		$place = sanitize_text_field( self::s( $o['place'] ?? '' ) );
		$date  = self::s( $o['targetDate'] ?? '' );
		if ( '' !== $date && ! preg_match( '/^\d{4}-\d{2}-\d{2}$/', $date ) ) {
			return self::invalid( __( 'Enter a valid date.', 'flx-donate' ) );
		}
		$args = array( 'place' => $place );
		if ( null !== ( $o['cost'] ?? null ) ) {
			$args['cost']          = self::s( $o['cost'] );
			$args['cost_currency'] = strtoupper( self::s( $o['currency'] ?? '' ) );
			if ( ! FLXB_Track::cost_override( $args ) ) {
				return self::invalid( __( 'Enter a valid price and currency.', 'flx-donate' ) );
			}
		}
		$done  = array();
		$skip  = array();
		$plans = array();
		foreach ( $ids as $id ) {
			$it = FLXB_Track::get( $id );
			if ( ! is_array( $it ) || '' === self::s( $it['code'] ?? '' ) ) {
				continue;
			}
			$from  = self::s( FLXB_Track::column_of( $it ) );
			$steps = '' === $from ? null : self::path( $from, $to );
			if ( null === $steps ) {
				$skip[ $id ] = '' === $from ? __( 'canceled', 'flx-donate' ) : __( 'cannot go back to this step', 'flx-donate' );
				continue;
			}
			if ( in_array( 'assign', $steps, true ) && '' === $place ) {
				/* translators: %s: what a partner is called */
				return self::invalid( sprintf( __( 'Choose: %s.', 'flx-donate' ), self::labels( 0 )['partner'] ?? '' ) );
			}
			$plans[ $id ] = array( $it, $steps );
		}
		if ( ! empty( $o['consent'] ) ) {
			FLXB_Track::record_consent( array_keys( $plans ), $note );
		}
		foreach ( $plans as $id => $plan ) {
			list( $it, $steps ) = $plan;
			$why                = '';
			foreach ( $steps as $step ) {
				$r   = self::map( FLXB_Track::apply( array( $id ), $step, $args + array( 'note' => $note ) ) );
				$why = '' !== self::s( $r['error'] ?? '' ) ? self::s( $r['error'] ) : self::s( self::arr( $r['skipped'] ?? array() )[ $id ] ?? '' );
				if ( '' !== $why ) {
					break;
				}
				if ( 'assign' === $step && '' !== $date ) {
					FLXB_Track::set_target( $id, $date );
				}
			}
			if ( '' === $why ) {
				$done[] = $id;
			} else {
				$skip[ $id ] = $why;
			}
		}
		return self::result(
			array(
				'done'    => $done,
				'skipped' => $skip,
			)
		);
	}
}
