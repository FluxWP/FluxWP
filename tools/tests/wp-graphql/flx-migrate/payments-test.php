<?php
/**
 * Flux Migrate: the transfers into Flux Payment, run against sample data (no WooCommerce needed: the order
 * transfer runs on a small stand-in for the WooCommerce order functions when the real plugin is absent).
 *
 *   wp eval-file tools/tests/wp-graphql/flx-migrate/payments-test.php
 */

require_once dirname( __DIR__ ) . '/lib.php';

echo "Flux Migrate: Payment transfers\n";

if ( ! class_exists( 'FLXPAY_Moves' ) || ! class_exists( 'FLXB_Donations' ) || ! class_exists( 'FLXPAY_Receipts' ) ) {
	echo "  skipped: Flux Payment and Flux Donate are not both active on this site\n";
	if ( ! defined( 'FLXM_T_INCLUDED' ) ) {
		flxt_done();
	}
	return;
}

global $wpdb;

/** Runs a job to the end (several batches; `$now` = how long a batch may take). @return array{changed:int,skipped:int,steps:int,notes:list<string>,percent:int} */
function flxm_p_run( FLXM_Job $job, bool $dry, float $seconds = 20.0 ): array {
	$cur  = array();
	$out  = array( 'changed' => 0, 'skipped' => 0, 'steps' => 0, 'notes' => array(), 'percent' => 0 );
	$done = false;
	for ( $i = 0; $i < 400 && ! $done; $i++ ) {
		$r                = $job->step( $cur, microtime( true ) + $seconds, $dry );
		$cur              = $r['cursor'];
		$out['changed']  += $r['changed'];
		$out['skipped']  += $r['skipped'];
		$out['notes']     = array_merge( $out['notes'], $r['notes'] );
		$out['percent']   = (int) ( $r['percent'] ?? 0 );
		++$out['steps'];
		$done = $r['done'];
	}
	return $out;
}

$jobs = array();
foreach ( FLXM_Jobs::all() as $j ) {
	$jobs[ $j->id() ] = $j;
}
foreach ( array( 'chat-receipts', 'donate-staff-payments', 'donate-partner-payments' ) as $id ) {
	flxt_ok( isset( $jobs[ $id ] ) && $jobs[ $id ]->available(), "$id is listed when its source and Payment are there" );
}
flxt_ok( ! isset( $jobs['wc-orders'] ) || ! $jobs['wc-orders']->available() || function_exists( 'wc_get_orders' ), 'wc-orders hides itself without WooCommerce' );

/* ---------- Accounts ---------- */
$wpdb->query( 'DELETE FROM ' . FLXPAY_Receipts::table() ); // phpcs:ignore
$wpdb->query( 'DELETE FROM ' . FLXPAY_Moves::table() ); // phpcs:ignore
$bank_iban = 'TR330006100519786457841326';
$known     = FLXPAY_Accounts::by_iban( $bank_iban );
$bank      = $known ? (int) $known['id'] : (int) FLXPAY_Accounts::save( array( 'kind' => 'bank', 'iban' => $bank_iban, 'holder' => 'Test Derneği', 'bank' => 'Test Bank', 'currency' => 'TRY', 'owner_type' => 'site' ) );
flxt_ok( $bank > 0, 'a site bank account exists' );
$staff = (int) ( get_user_by( 'login', 'flxm_p_staff' )->ID ?? wp_insert_user( array( 'user_login' => 'flxm_p_staff', 'user_pass' => wp_generate_password(), 'role' => 'editor', 'display_name' => 'Ali Personel' ) ) );

/* ---------- Chat receipts ---------- */
$dk = $wpdb->prefix . 'flxc_dekonts';
$wpdb->query( "DELETE FROM {$dk}" ); // phpcs:ignore
$chat_ids = array();
foreach ( array(
	array( 'payer' => 'Ayşe Yılmaz', 'dekont_no' => 'FAST-100', 'amount' => '250.00', 'iban' => $bank_iban, 'message_id' => 11, 'donation_id' => 0 ),
	array( 'payer' => 'Mehmet Kaya', 'dekont_no' => 'FAST-200', 'amount' => '1000.50', 'iban' => '', 'message_id' => 12, 'donation_id' => 5 ),
	array( 'payer' => 'Zeynep Demir', 'dekont_no' => '', 'amount' => null, 'iban' => '', 'message_id' => 0, 'donation_id' => 0 ),
) as $i => $row ) {
	$wpdb->insert( $dk, $row + array( 'payer_key' => strtolower( $row['payer'] ), 'currency' => 'TRY', 'rdate' => '2026-11-0' . ( $i + 1 ), 'recipient' => 'Test Derneği', 'source' => 'whatsapp', 'chat_id' => 7, 'verdict' => 'new', 'file_hash' => sha1( 'f' . $i ), 'created_at' => 1760000000 + $i ) ); // phpcs:ignore
	$chat_ids[] = (int) $wpdb->insert_id;
}
$job = $jobs['chat-receipts'];
flxt_same( 3, $job->pending(), 'chat receipts: 3 waiting' );
$r = flxm_p_run( $job, true );
flxt_same( array( 3, 0 ), array( $r['changed'], $r['skipped'] ), 'chat receipts: the scan counts 3 and writes nothing' );
flxt_same( 0, (int) $wpdb->get_var( 'SELECT COUNT(*) FROM ' . FLXPAY_Receipts::table() ), 'chat receipts: the scan wrote nothing' ); // phpcs:ignore
$r = flxm_p_run( $job, false );
flxt_same( array( 3, 0, 100 ), array( $r['changed'], $r['skipped'], $r['percent'] ), 'chat receipts: 3 moved, ends at 100%' );
$rt  = FLXPAY_Receipts::table();
$row = $wpdb->get_row( "SELECT * FROM {$rt} WHERE legacy_id = {$chat_ids[1]}", ARRAY_A ); // phpcs:ignore
flxt_same( array( 'Mehmet Kaya', 'FAST-200', 1000.5, 12, 5, 1760000001 ), array( $row['payer'] ?? null, $row['dekont_no'] ?? null, (float) ( $row['amount'] ?? 0 ), (int) ( $row['message_id'] ?? 0 ), (int) ( $row['donation_id'] ?? 0 ), (int) ( $row['created_at'] ?? 0 ) ), 'chat receipts: fields and the original time are kept' );
$third = $wpdb->get_row( "SELECT amount FROM {$rt} WHERE legacy_id = {$chat_ids[2]}", ARRAY_A ); // phpcs:ignore
flxt_ok( is_array( $third ) && array_key_exists( 'amount', $third ) && null === $third['amount'], 'chat receipts: an unknown amount stays unknown', $third );
flxt_same( 0, $job->pending(), 'chat receipts: nothing waits after the run' );
$r = flxm_p_run( $job, false );
flxt_same( array( 0, 3 ), array( $r['changed'], $r['skipped'] ), 'chat receipts: a second run skips all 3' );
flxt_same( 3, (int) $wpdb->get_var( "SELECT COUNT(*) FROM {$rt}" ), 'chat receipts: still 3 receipts' ); // phpcs:ignore

/* ---------- Staff payments on gifts ---------- */
$dn  = flxb_table( 'donations' );
$wpdb->query( "DELETE FROM {$dn}" ); // phpcs:ignore
$now = gmdate( 'Y-m-d H:i:s' );
$wpdb->insert( $dn, array( 'uniq' => 'flxm-p-1', 'amount' => 500, 'currency' => 'TRY', 'meta' => wp_json_encode( array( 'staff_paid' => array(
	array( 'at' => 1762000000, 'kind' => 'cash', 'amount' => 100, 'installment' => 0, 'staff' => $staff, 'ok' => 1, 'msg' => 0 ),
	array( 'at' => 1762000100, 'kind' => 'cash', 'amount' => 50, 'installment' => 0, 'staff' => $staff, 'ok' => 0, 'msg' => 0 ),
	array( 'at' => 1762000200, 'kind' => 'havale', 'amount' => 200, 'installment' => 0, 'staff' => $staff, 'ok' => 0, 'msg' => 1 ),
	array( 'at' => 1762000300, 'kind' => 'cash', 'amount' => 0, 'staff' => $staff, 'ok' => 1, 'msg' => 0 ),
) ) ), 'created_at' => $now, 'updated_at' => $now ) ); // phpcs:ignore
$gift = (int) $wpdb->insert_id;
$wpdb->insert( $dn, array( 'uniq' => 'flxm-p-2', 'amount' => 80, 'currency' => 'TRY', 'meta' => wp_json_encode( array( 'note' => 'no payments' ) ), 'created_at' => $now, 'updated_at' => $now ) ); // phpcs:ignore
$job = $jobs['donate-staff-payments'];
$r   = flxm_p_run( $job, true );
flxt_same( array( 4, 0 ), array( $r['changed'], $r['skipped'] ), 'staff payments: the scan counts the 4 entries of the one gift that has them' );
flxt_same( 0, (int) $wpdb->get_var( 'SELECT COUNT(*) FROM ' . FLXPAY_Moves::table() . " WHERE link_type = 'donation'" ), 'staff payments: the scan wrote nothing' ); // phpcs:ignore
$r = flxm_p_run( $job, false );
flxt_same( array( 3, 1 ), array( $r['changed'], $r['skipped'] ), 'staff payments: 3 moved, the empty entry skipped' );
flxt_ok( (bool) array_filter( $r['notes'], static fn( $n ) => false !== strpos( $n, '#' . $gift ) ), 'staff payments: the skipped entry is named in the log', $r['notes'] );
$m0 = FLXPAY_Moves::by_uniq( 'flxc-staff-paid-' . $gift . '-0' );
$m1 = FLXPAY_Moves::by_uniq( 'flxc-staff-paid-' . $gift . '-1' );
$m2 = FLXPAY_Moves::by_uniq( 'flxc-staff-paid-' . $gift . '-2' );
$cash = FLXPAY_Accounts::cash_of( 'user', $staff, 'TRY' );
flxt_same( array( 'in', 'confirmed', $cash, 100.0, 'donation', $gift, '2025-11-01' ), array( $m0['kind'] ?? null, $m0['status'] ?? null, (int) ( $m0['to_account'] ?? 0 ), (float) ( $m0['amount'] ?? 0 ), $m0['link_type'] ?? null, (int) ( $m0['link_id'] ?? 0 ), substr( (string) ( $m0['happened_at'] ?? '' ), 0, 10 ) ), 'staff payments: confirmed cash goes to the staff cash box, linked to the gift' );
flxt_same( array( 'pending', $cash ), array( $m1['status'] ?? null, (int) ( $m1['to_account'] ?? 0 ) ), 'staff payments: unconfirmed cash waits' );
flxt_same( array( 'pending', $bank ), array( $m2['status'] ?? null, (int) ( $m2['to_account'] ?? 0 ) ), 'staff payments: a bank transfer goes to the account its receipt names' );
$r = flxm_p_run( $job, false );
flxt_same( 0, $r['changed'], 'staff payments: a second run moves nothing' );

/* ---------- Partner payments ---------- */
$pp = flxb_table( 'partner_payments' );
$wpdb->query( "DELETE FROM {$pp}" ); // phpcs:ignore
$pay_ids = array();
foreach ( array(
	array( 'partner_id' => 9, 'direction' => 'out', 'amount' => 1500, 'currency' => 'TRY', 'paid_at' => '2026-10-05', 'note' => 'Eylül hakedişi' ),
	array( 'partner_id' => 9, 'direction' => 'in', 'amount' => 300, 'currency' => 'TRY', 'paid_at' => '2026-10-20', 'note' => '' ),
	array( 'partner_id' => 4, 'direction' => 'out', 'amount' => 25, 'currency' => 'USD', 'paid_at' => '2026-11-02', 'note' => '' ),
) as $row ) {
	$wpdb->insert( $pp, $row + array( 'user_id' => 1, 'created_at' => $now ) ); // phpcs:ignore
	$pay_ids[] = (int) $wpdb->insert_id;
}
$job = $jobs['donate-partner-payments'];
$r   = flxm_p_run( $job, true );
flxt_same( array( 3, 0 ), array( $r['changed'], $r['skipped'] ), 'partner payments: the scan counts 3' );
flxt_same( null, FLXPAY_Moves::by_uniq( 'flxb-partner-payment-' . $pay_ids[0] ), 'partner payments: the scan wrote nothing' );
$r = flxm_p_run( $job, false );
flxt_same( array( 3, 0 ), array( $r['changed'], $r['skipped'] ), 'partner payments: 3 moved' );
$a = FLXPAY_Moves::by_uniq( 'flxb-partner-payment-' . $pay_ids[0] );
$b = FLXPAY_Moves::by_uniq( 'flxb-partner-payment-' . $pay_ids[1] );
$c = FLXPAY_Moves::by_uniq( 'flxb-partner-payment-' . $pay_ids[2] );
$site_cash = FLXPAY_Accounts::cash_of( 'site', 0, 'TRY' );
flxt_same( array( 'out', $site_cash, 1500.0, 'partner', 9, 'confirmed' ), array( $a['kind'] ?? null, (int) ( $a['from_account'] ?? 0 ), (float) ( $a['amount'] ?? 0 ), $a['link_type'] ?? null, (int) ( $a['link_id'] ?? 0 ), $a['status'] ?? null ), 'partner payments: paid out = expense from the site cash box, linked to the partner' );
flxt_same( array( 'in', $site_cash ), array( $b['kind'] ?? null, (int) ( $b['to_account'] ?? 0 ) ), 'partner payments: received = income' );
flxt_same( 'USD', FLXPAY_Accounts::get( (int) ( $c['from_account'] ?? 0 ) )['currency'] ?? null, 'partner payments: another currency uses a cash box of that currency' );
$r = flxm_p_run( $job, false );
flxt_same( array( 0, 3 ), array( $r['changed'], $r['skipped'] ), 'partner payments: a second run skips all 3' );

/* ---------- WooCommerce orders (stand-in when WooCommerce is absent) ---------- */
$flxm_t_real_wc = class_exists( 'WC_Order' ); // the Store API job has real WooCommerce: the stand-in checks run only without it.
if ( ! $flxm_t_real_wc ) {
	class FLXM_T_Date {
		public function __construct( private int $ts ) {}
		public function date( string $f ): string {
			return gmdate( $f, $this->ts );
		}
	}
	class WC_Order {
		public array $refunds = array();
		public function __construct( public array $d ) {}
		public function get_id() { return $this->d['id']; }
		public function get_total() { return $this->d['total']; }
		public function get_status() { return $this->d['status']; }
		public function is_paid() { return in_array( $this->d['status'], array( 'processing', 'completed' ), true ); }
		public function get_formatted_billing_full_name() { return $this->d['name']; }
		public function get_billing_email() { return 'x@example.com'; }
		public function get_date_paid() { return $this->is_paid() ? new FLXM_T_Date( $this->d['ts'] ) : null; }
		public function get_date_created() { return new FLXM_T_Date( $this->d['ts'] ); }
		public function get_payment_method() { return $this->d['method']; }
		public function get_payment_method_title() { return $this->d['method']; }
		public function get_currency() { return 'TRY'; }
		public function get_refunds() { return $this->refunds; }
	}
	class WC_Order_Refund extends WC_Order {
		public function get_amount() { return $this->d['total']; }
		public function get_reason() { return 'test'; }
	}
	function wc_get_is_paid_statuses() {
		return array( 'processing', 'completed' );
	}
	function wc_get_order( $id ) {
		return $GLOBALS['flxm_t_wc'][ (int) $id ] ?? false;
	}
	function wc_get_orders( $a ) {
		$all = array_values( array_filter( $GLOBALS['flxm_t_wc'], static fn( $o ) => $o instanceof WC_Order && ! $o instanceof WC_Order_Refund && in_array( $o->get_status(), (array) $a['status'], true ) ) );
		if ( ! empty( $a['paginate'] ) ) {
			return (object) array( 'total' => count( $all ) );
		}
		return array_slice( $all, (int) ( $a['offset'] ?? 0 ), (int) ( $a['limit'] ?? 10 ) );
	}
}
if ( ! $flxm_t_real_wc ) {
	$GLOBALS['flxm_t_wc'] = array();
	$statuses = array( 'completed', 'processing', 'on-hold', 'cancelled' );
	for ( $i = 1; $i <= 130; $i++ ) {
		$o = new WC_Order( array( 'id' => 1000 + $i, 'total' => 10 + $i, 'status' => $statuses[ $i % 4 ], 'name' => 'Müşteri ' . $i, 'ts' => 1761000000 + $i * 3600, 'method' => 0 === $i % 3 ? 'cod' : 'bacs' ) );
		$GLOBALS['flxm_t_wc'][ $o->get_id() ] = $o;
	}
	$ref               = new WC_Order_Refund( array( 'id' => 9001, 'total' => 5, 'status' => 'completed', 'name' => '', 'ts' => 1761500000, 'method' => '' ) );
	$GLOBALS['flxm_t_wc'][ 9001 ] = $ref;
	$GLOBALS['flxm_t_wc'][ 1004 ]->refunds = array( $ref ); // 1004: i = 4 → 'completed'.
	$job = new FLXM_Job_WC_Orders();
	flxt_ok( $job->available(), 'wc orders: listed when WooCommerce functions exist' );
	$paid_or_wait = 0;
	foreach ( $GLOBALS['flxm_t_wc'] as $o ) {
		if ( $o instanceof WC_Order && ! $o instanceof WC_Order_Refund && 'cancelled' !== $o->get_status() ) {
			++$paid_or_wait;
		}
	}
	$r = flxm_p_run( $job, true, 20.0 );
	flxt_same( array( $paid_or_wait + 1, 0 ), array( $r['changed'], $r['skipped'] ), 'wc orders: the scan counts the orders in paid or on-hold status and their refund (cancelled ones are left)' );
	flxt_ok( $r['steps'] >= 2, 'wc orders: more orders than one batch take several steps', $r['steps'] );
	flxt_same( null, FLXPAY_Moves::by_uniq( 'wc_order:1001' ), 'wc orders: the scan wrote nothing' );
	$r = flxm_p_run( $job, false, 0.0 ); // a batch with no time left still moves at least one order, so it ends anyway.
	flxt_same( array( $paid_or_wait + 1, 0, 100 ), array( $r['changed'], $r['skipped'], $r['percent'] ), 'wc orders: all moved, batches that run out of time still advance' );
	$m = FLXPAY_Moves::by_uniq( 'wc_order:1004' ); // completed
	flxt_same( array( 'in', 'confirmed', $bank, 'wc_order', 1004 ), array( $m['kind'] ?? null, $m['status'] ?? null, (int) ( $m['to_account'] ?? 0 ), $m['link_type'] ?? null, (int) ( $m['link_id'] ?? 0 ) ), 'wc orders: a paid transfer order becomes a confirmed income in the bank account' );
	$m = FLXPAY_Moves::by_uniq( 'wc_order:1002' ); // i = 2 → on-hold
	flxt_same( 'pending', $m['status'] ?? null, 'wc orders: an on-hold order waits' );
	$m = FLXPAY_Moves::by_uniq( 'wc_order:1003' ); // i = 3 → cancelled
	flxt_same( null, $m, 'wc orders: a cancelled order is not written' );
	$rf = FLXPAY_Moves::by_uniq( 'wc_refund:9001' );
	flxt_same( array( 'out', 'wc_order', 1004 ), array( $rf['kind'] ?? null, $rf['link_type'] ?? null, (int) ( $rf['link_id'] ?? 0 ) ), 'wc orders: a refund becomes an expense linked to the order' );
	$r = flxm_p_run( $job, false );
	flxt_same( 0, $r['changed'], 'wc orders: a second run moves nothing' );
}

/* ---------- Through the runner (backup first), like the screen does ---------- */
$wpdb->query( "DELETE FROM {$rt}" ); // phpcs:ignore
$run = FLXM_Runner::start( 'chat-receipts', false );
flxt_ok( is_array( $run ) && 'backup' === ( $run['phase'] ?? '' ), 'runner: a real Payment transfer starts with the backup', $run );
for ( $i = 0; $i < 600 && is_array( $run ) && in_array( $run['phase'] ?? '', array( 'backup', 'running' ), true ); $i++ ) {
	$run = FLXM_Runner::step();
	usleep( 20000 );
}
flxt_same( array( 'done', 3 ), array( $run['phase'] ?? null, (int) $wpdb->get_var( "SELECT COUNT(*) FROM {$rt}" ) ), 'runner: the run finishes and the receipts are in' ); // phpcs:ignore
foreach ( FLXY_Storage::records() as $rec ) {
	FLXY_Storage::delete( $rec['id'] );
}

/* ---------- Leave the site as it was: the other packages' tests count receipts, moves and accounts ---------- */
$made = array_filter( array( $known ? 0 : $bank, FLXPAY_Accounts::cash_of( 'user', $staff, 'TRY' ), FLXPAY_Accounts::cash_of( 'site', 0, 'TRY' ), FLXPAY_Accounts::cash_of( 'site', 0, 'USD' ) ) );
$wpdb->query( 'DELETE FROM ' . FLXPAY_Moves::table() ); // phpcs:ignore
$wpdb->query( 'DELETE FROM ' . FLXPAY_Receipts::table() ); // phpcs:ignore
foreach ( array_unique( array_map( 'intval', $made ) ) as $account ) {
	FLXPAY_Accounts::delete( $account );
}
$wpdb->query( "DELETE FROM {$dk}" ); // phpcs:ignore
$wpdb->query( "DELETE FROM {$dn}" ); // phpcs:ignore
$wpdb->query( "DELETE FROM {$pp}" ); // phpcs:ignore
require_once ABSPATH . 'wp-admin/includes/user.php';
wp_delete_user( $staff );
flxt_same( 0, (int) $wpdb->get_var( 'SELECT COUNT(*) FROM ' . FLXPAY_Moves::table() ), 'cleanup: no moves left behind' ); // phpcs:ignore

if ( ! defined( 'FLXM_T_INCLUDED' ) ) {
	flxt_done();
}
