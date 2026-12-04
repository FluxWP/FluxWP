<?php
/**
 * Transfers into Flux Payment's ledger (accounts, moves, receipts). Flux Payment holds no migration code of its
 * own: each job here reads the old place and writes through Payment's public functions, with a key that makes
 * a second run skip what was already moved (`legacy_id` for receipts, `uniq` for moves).
 *
 * @package FlxMigrate
 */

defined( 'ABSPATH' ) || exit;

/**
 * Shared by the Payment transfers.
 *
 * @phpstan-import-type StepResult from FLXM_Job
 */
abstract class FLXM_Job_Payment extends FLXM_Job {

	/** Rows read in one go. */
	const BATCH = 50;

	public function group(): string {
		return __( 'Flux Payment', 'flx-migrate' );
	}

	/** The ledger is ready to be written. */
	protected function ledger_ready(): bool {
		return function_exists( 'flxpay_record_move' ) && class_exists( 'FLXPAY_Moves' ) && FLXPAY_Moves::ready();
	}

	/** True while there is time left for another row. */
	protected function has_time( float $deadline ): bool {
		return microtime( true ) < $deadline;
	}

	/**
	 * Result of one batch.
	 *
	 * @param array<string,mixed> $cursor Next cursor.
	 * @param list<string>        $notes  Lines for the run log.
	 * @return StepResult
	 */
	protected function result( int $changed, int $skipped, array $cursor, bool $done, array $notes, int $total, int $seen ): array {
		$out = array(
			'changed' => $changed,
			'skipped' => $skipped,
			'cursor'  => $cursor,
			'done'    => $done,
			'notes'   => $notes,
		);
		if ( $total > 0 ) {
			$out['percent'] = $done ? 100 : (int) min( 99, floor( 100 * $seen / $total ) );
		}
		return $out;
	}
}

/**
 * Flux Chat receipts (`flxc_dekonts`) → Flux Payment receipts. `legacy_id` = the old row id.
 */
final class FLXM_Job_Chat_Receipts extends FLXM_Job_Payment {

	public function id(): string {
		return 'chat-receipts';
	}

	public function title(): string {
		return __( 'Chat receipts → Payment receipts', 'flx-migrate' );
	}

	public function description(): string {
		return __( 'Copies the transfer receipts Flux Chat collected (sender, receipt number, amount, date, file fingerprint) into the Flux Payment receipt ledger. The Chat table stays as it is. A receipt already copied is skipped, so the transfer can be run again.', 'flx-migrate' );
	}

	/** Chat's table. */
	private function source(): string {
		global $wpdb;
		return $wpdb->prefix . 'flxc_dekonts';
	}

	public function available(): bool {
		global $wpdb;
		if ( ! function_exists( 'flxpay_receipt_register' ) || ! class_exists( 'FLXPAY_Receipts' ) || ! FLXPAY_Receipts::ready() ) {
			return false;
		}
		$t = $this->source();
		return $t === $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $t ) ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
	}

	public function pending(): ?int {
		global $wpdb;
		$s = $this->source();
		$r = FLXPAY_Receipts::table();
		return (int) $wpdb->get_var( "SELECT COUNT(*) FROM {$s} d WHERE NOT EXISTS ( SELECT 1 FROM {$r} r WHERE r.legacy_id = d.id )" ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
	}

	public function step( array $cursor, float $deadline, bool $dry ): array {
		global $wpdb;
		$s     = $this->source();
		$r     = FLXPAY_Receipts::table();
		$last  = (int) ( $cursor['last'] ?? 0 );
		$total = isset( $cursor['total'] ) ? (int) $cursor['total'] : (int) $wpdb->get_var( "SELECT COUNT(*) FROM {$s}" ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		$seen  = (int) ( $cursor['seen'] ?? 0 );
		$rows  = (array) $wpdb->get_results( $wpdb->prepare( "SELECT * FROM {$s} WHERE id > %d ORDER BY id ASC LIMIT %d", $last, self::BATCH ), ARRAY_A ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		$moved = 0;
		$skip  = 0;
		$notes = array();
		$stop  = false;
		foreach ( $rows as $row ) {
			if ( ! $this->has_time( $deadline ) && ( $moved + $skip ) > 0 ) {
				$stop = true;
				break;
			}
			$id    = (int) $row['id'];
			$last  = $id;
			++$seen;
			$known = (int) $wpdb->get_var( $wpdb->prepare( "SELECT id FROM {$r} WHERE legacy_id = %d", $id ) ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
			if ( $known ) {
				++$skip;
				continue;
			}
			if ( $dry ) {
				++$moved;
				continue;
			}
			$res = flxpay_receipt_register(
				array(
					'legacy_id'   => $id,
					'payer'       => (string) $row['payer'],
					'dekont_no'   => (string) $row['dekont_no'],
					'amount'      => $row['amount'],
					'currency'    => (string) $row['currency'],
					'date'        => (string) $row['rdate'],
					'recipient'   => (string) $row['recipient'],
					'iban'        => (string) $row['iban'],
					'source'      => (string) $row['source'],
					'chat_id'     => (int) $row['chat_id'],
					'message_id'  => (int) $row['message_id'],
					'donation_id' => (int) $row['donation_id'],
					'verdict'     => (string) $row['verdict'],
					'hash'        => (string) $row['file_hash'],
					'created_at'  => (int) $row['created_at'],
				)
			);
			if ( ! empty( $res['id'] ) ) {
				++$moved;
			} else {
				++$skip;
				/* translators: %d: old receipt id */
				$notes[] = sprintf( __( 'Receipt #%d could not be written.', 'flx-migrate' ), $id );
			}
		}
		$done = ! $stop && count( $rows ) < self::BATCH;
		return $this->result( $moved, $skip, array( 'last' => $last, 'total' => $total, 'seen' => $seen ), $done, $notes, $total, $seen );
	}
}

/**
 * Orders that were paid (or wait for a bank transfer) before Flux Payment was installed → ledger incomes.
 * `FLXPAY_WC::record()` writes with the key `wc_order:<id>`; refunds with `wc_refund:<id>`.
 */
final class FLXM_Job_WC_Orders extends FLXM_Job_Payment {

	public function id(): string {
		return 'wc-orders';
	}

	public function title(): string {
		return __( 'WooCommerce orders → Payment moves', 'flx-migrate' );
	}

	public function description(): string {
		return __( 'Writes the paid orders (and the ones waiting for a bank transfer) that Flux Payment has not seen yet into the ledger as incomes, with their refunds as expenses. Each lands in the account its payment method points at (card → POS account, transfer → bank account, cash on delivery → site cash). Accounts that do not exist yet are created. Orders already in the ledger are skipped. Orders are not changed.', 'flx-migrate' );
	}

	public function available(): bool {
		return $this->ledger_ready() && class_exists( 'FLXPAY_WC' ) && function_exists( 'wc_get_orders' );
	}

	/** @return list<string> Order statuses that count as money in or waiting. */
	private function statuses(): array {
		$out = array( 'on-hold' );
		foreach ( (array) wc_get_is_paid_statuses() as $s ) {
			$out[] = (string) $s;
		}
		return array_values( array_unique( $out ) );
	}

	public function step( array $cursor, float $deadline, bool $dry ): array {
		$pos    = (int) ( $cursor['pos'] ?? 0 );
		$total  = $cursor['total'] ?? null;
		if ( null === $total ) {
			$q     = wc_get_orders( array( 'status' => $this->statuses(), 'type' => 'shop_order', 'limit' => 1, 'paginate' => true, 'return' => 'ids' ) );
			$total = is_object( $q ) && isset( $q->total ) ? (int) $q->total : 0;
		}
		$total  = (int) $total;
		$orders = wc_get_orders(
			array(
				'status'  => $this->statuses(),
				'type'    => 'shop_order',
				'limit'   => self::BATCH,
				'offset'  => $pos,
				'orderby' => 'ID',
				'order'   => 'ASC',
				'return'  => 'objects',
			)
		);
		$orders = is_array( $orders ) ? $orders : array();
		$moved  = 0;
		$skip   = 0;
		$notes  = array();
		$stop   = false;
		$read   = 0;
		foreach ( $orders as $order ) {
			if ( ! $order instanceof WC_Order ) {
				++$read;
				continue;
			}
			if ( ! $this->has_time( $deadline ) && ( $moved + $skip ) > 0 ) {
				$stop = true;
				break;
			}
			++$read;
			$oid = $order->get_id();
			if ( FLXPAY_Moves::by_uniq( 'wc_order:' . $oid ) ) {
				++$skip;
			} elseif ( $dry ) {
				++$moved;
			} else {
				$m = FLXPAY_WC::record( $order, $order->is_paid() ? 'confirmed' : 'pending' );
				if ( $m ) {
					++$moved;
				} else {
					++$skip;
					/* translators: %d: order number */
					$notes[] = sprintf( __( 'Order #%d skipped: no total or no account for its payment method.', 'flx-migrate' ), $oid );
				}
			}
			foreach ( $order->get_refunds() as $refund ) {
				if ( FLXPAY_Moves::by_uniq( 'wc_refund:' . $refund->get_id() ) ) {
					++$skip;
				} elseif ( $dry ) {
					++$moved;
				} else {
					FLXPAY_WC::refunded( $oid, $refund->get_id() );
					if ( FLXPAY_Moves::by_uniq( 'wc_refund:' . $refund->get_id() ) ) {
						++$moved;
					} else {
						++$skip;
					}
				}
			}
		}
		$pos  += $read;
		$done  = ! $stop && count( $orders ) < self::BATCH;
		return $this->result( $moved, $skip, array( 'pos' => $pos, 'total' => $total ), $done, $notes, $total, $pos );
	}
}

/**
 * Payments staff reported over WhatsApp (`staff_paid` in the donation's meta) → ledger incomes.
 * Key `flxc-staff-paid-<donation>-<n>`, linked to the donation.
 */
final class FLXM_Job_Staff_Payments extends FLXM_Job_Payment {

	public function id(): string {
		return 'donate-staff-payments';
	}

	public function title(): string {
		return __( 'Staff payments on gifts → Payment moves', 'flx-migrate' );
	}

	public function description(): string {
		return __( 'Writes the payments staff reported on gifts (cash handed over, bank transfer receipts) into the ledger as incomes linked to the gift. Cash goes to the staff member\'s cash box and counts once it was confirmed; a bank transfer goes to the account its receipt names (or the site bank account of that currency). An entry the team has not confirmed waits for matching. Entries already in the ledger are skipped. The gifts are not changed.', 'flx-migrate' );
	}

	public function available(): bool {
		return $this->ledger_ready() && class_exists( 'FLXB_Donations' ) && function_exists( 'flxb_table' );
	}

	/** @return list<array<string,mixed>> */
	private function rows( int $after, int $limit ): array {
		global $wpdb;
		$t = flxb_table( 'donations' );
		return (array) $wpdb->get_results( $wpdb->prepare( "SELECT * FROM {$t} WHERE id > %d AND meta LIKE %s ORDER BY id ASC LIMIT %d", $after, '%"staff_paid":[{%', $limit ), ARRAY_A ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
	}

	/** The account a bank transfer reported with a receipt went to, or 0. */
	private function bank_account( array $entry, string $currency ): int {
		global $wpdb;
		$iban = '';
		$msg  = (int) ( $entry['msg'] ?? 0 );
		if ( $msg ) {
			$t = $wpdb->prefix . 'flxc_dekonts';
			if ( $t === $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $t ) ) ) ) { // phpcs:ignore WordPress.DB.DirectDatabaseQuery
				$iban = (string) $wpdb->get_var( $wpdb->prepare( "SELECT iban FROM {$t} WHERE id = %d", $msg ) ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
			}
		}
		$a = '' !== $iban ? FLXPAY_Accounts::by_iban( $iban ) : null;
		$a = $a ? $a : FLXPAY_Accounts::find_one( array( 'kind' => 'bank', 'owner_type' => 'site', 'currency' => $currency, 'active' => 1 ) );
		return $a ? (int) $a['id'] : 0;
	}

	public function step( array $cursor, float $deadline, bool $dry ): array {
		global $wpdb;
		$last  = (int) ( $cursor['last'] ?? 0 );
		$t     = flxb_table( 'donations' );
		$total = isset( $cursor['total'] ) ? (int) $cursor['total'] : (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM {$t} WHERE meta LIKE %s", '%"staff_paid":[{%' ) ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		$seen  = (int) ( $cursor['seen'] ?? 0 );
		$rows  = $this->rows( $last, self::BATCH );
		$moved = 0;
		$skip  = 0;
		$notes = array();
		$stop  = false;
		foreach ( $rows as $d ) {
			if ( ! $this->has_time( $deadline ) && ( $moved + $skip ) > 0 ) {
				$stop = true;
				break;
			}
			$did  = (int) $d['id'];
			$last = $did;
			++$seen;
			$meta = FLXB_Donations::meta( $d );
			$cur  = strtoupper( (string) ( $d['currency'] ?? '' ) );
			foreach ( array_values( (array) ( $meta['staff_paid'] ?? array() ) ) as $n => $e ) {
				if ( ! is_array( $e ) ) {
					continue;
				}
				$uniq = 'flxc-staff-paid-' . $did . '-' . $n;
				if ( FLXPAY_Moves::by_uniq( $uniq ) ) {
					++$skip;
					continue;
				}
				if ( $dry ) {
					++$moved;
					continue;
				}
				$amount = (float) ( $e['amount'] ?? 0 );
				$staff  = (int) ( $e['staff'] ?? 0 );
				$cash   = 'cash' === ( $e['kind'] ?? '' );
				$to     = $cash ? ( $staff ? FLXPAY_Accounts::cash_of( 'user', $staff, $cur ) : 0 ) : $this->bank_account( $e, $cur );
				if ( $amount <= 0 || ! $to || '' === $cur ) {
					++$skip;
					/* translators: %d: gift id */
					$notes[] = sprintf( __( 'Gift #%d: a payment entry has no amount, currency or account and was skipped.', 'flx-migrate' ), $did );
					continue;
				}
				$user = $staff ? get_userdata( $staff ) : false;
				$id   = flxpay_record_move(
					array(
						'uniq'       => $uniq,
						'kind'       => 'in',
						'status'     => ! empty( $e['ok'] ) ? 'confirmed' : 'pending',
						'to_account' => $to,
						'amount'     => $amount,
						'date'       => wp_date( 'Y-m-d', (int) ( $e['at'] ?? time() ) ),
						'category'   => 'Bağış',
						'party'      => $user ? (string) $user->display_name : '',
						'link_type'  => 'donation',
						'link_id'    => $did,
						'note'       => $cash ? __( 'Cash reported by staff', 'flx-migrate' ) : __( 'Bank transfer reported by staff', 'flx-migrate' ),
					)
				);
				if ( is_wp_error( $id ) ) {
					++$skip;
					/* translators: 1: gift id, 2: reason */
					$notes[] = sprintf( __( 'Gift #%1$d: %2$s', 'flx-migrate' ), $did, $id->get_error_message() );
				} else {
					++$moved;
				}
			}
		}
		$done = ! $stop && count( $rows ) < self::BATCH;
		return $this->result( $moved, $skip, array( 'last' => $last, 'total' => $total, 'seen' => $seen ), $done, $notes, $total, $seen );
	}
}

/**
 * Payments to and from partners (`flxb_partner_payments`) → ledger moves. Key `flxb-partner-payment-<id>`,
 * linked to the partner. The old table does not say which account the money used, so the site cash box of the
 * currency stands in; filter `flxm_partner_payment_account` picks another one.
 */
final class FLXM_Job_Partner_Payments extends FLXM_Job_Payment {

	public function id(): string {
		return 'donate-partner-payments';
	}

	public function title(): string {
		return __( 'Partner payments → Payment moves', 'flx-migrate' );
	}

	public function description(): string {
		return __( 'Writes the payments made to partners and received from them (Flux Donate) into the ledger: paid out = expense, received = income, linked to the partner. The old records do not say which account the money used, so the site cash box of that currency is used; correct a move afterwards if it was a bank payment. Payments already in the ledger are skipped. The Donate table is not changed.', 'flx-migrate' );
	}

	public function available(): bool {
		global $wpdb;
		if ( ! $this->ledger_ready() || ! function_exists( 'flxb_table' ) ) {
			return false;
		}
		$t = flxb_table( 'partner_payments' );
		return $t === $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $t ) ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
	}

	public function step( array $cursor, float $deadline, bool $dry ): array {
		global $wpdb;
		$t     = flxb_table( 'partner_payments' );
		$last  = (int) ( $cursor['last'] ?? 0 );
		$total = isset( $cursor['total'] ) ? (int) $cursor['total'] : (int) $wpdb->get_var( "SELECT COUNT(*) FROM {$t}" ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		$seen  = (int) ( $cursor['seen'] ?? 0 );
		$rows  = (array) $wpdb->get_results( $wpdb->prepare( "SELECT * FROM {$t} WHERE id > %d ORDER BY id ASC LIMIT %d", $last, self::BATCH ), ARRAY_A ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		$moved = 0;
		$skip  = 0;
		$notes = array();
		$stop  = false;
		foreach ( $rows as $p ) {
			if ( ! $this->has_time( $deadline ) && ( $moved + $skip ) > 0 ) {
				$stop = true;
				break;
			}
			$id   = (int) $p['id'];
			$last = $id;
			++$seen;
			$uniq = 'flxb-partner-payment-' . $id;
			if ( FLXPAY_Moves::by_uniq( $uniq ) ) {
				++$skip;
				continue;
			}
			if ( $dry ) {
				++$moved;
				continue;
			}
			$cur     = strtoupper( (string) $p['currency'] );
			$out     = 'out' === $p['direction'];
			$account = (int) apply_filters( 'flxm_partner_payment_account', FLXPAY_Accounts::cash_of( 'site', 0, $cur ), $p );
			if ( ! $account ) {
				++$skip;
				/* translators: %d: payment id */
				$notes[] = sprintf( __( 'Partner payment #%d skipped: no account for its currency.', 'flx-migrate' ), $id );
				continue;
			}
			$move = array(
				'uniq'      => $uniq,
				'kind'      => $out ? 'out' : 'in',
				'status'    => 'confirmed',
				'amount'    => (float) $p['amount'],
				'date'      => (string) $p['paid_at'],
				'category'  => 'Kurum ödemesi',
				'party'     => FLXPAY_Accounts::partner_name( (int) $p['partner_id'] ),
				'link_type' => 'partner',
				'link_id'   => (int) $p['partner_id'],
				'note'      => (string) $p['note'],
			);
			$move[ $out ? 'from_account' : 'to_account' ] = $account;
			$r = flxpay_record_move( $move );
			if ( is_wp_error( $r ) ) {
				++$skip;
				/* translators: 1: payment id, 2: reason */
				$notes[] = sprintf( __( 'Partner payment #%1$d: %2$s', 'flx-migrate' ), $id, $r->get_error_message() );
			} else {
				++$moved;
			}
		}
		$done = ! $stop && count( $rows ) < self::BATCH;
		return $this->result( $moved, $skip, array( 'last' => $last, 'total' => $total, 'seen' => $seen ), $done, $notes, $total, $seen );
	}
}
