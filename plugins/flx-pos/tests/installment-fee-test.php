<?php
/**
 * Taksit farkı testi (WordPress'siz): ödeme yeniden denendiğinde önceki denemenin taksit farkı tutara karışmaz.
 * Çalıştır: php plugins/flx-pos/tests/installment-fee-test.php
 *
 * @package FLX_POS
 */

// phpcs:ignoreFile
define( 'ABSPATH', __DIR__ . '/' );
define( 'FLXPOS_VERSION', 'test' );
define( 'FLXPOS_DIR', dirname( __DIR__ ) . '/' );

require __DIR__ . '/stripe-wp-stubs.inc';

define( 'HOUR_IN_SECONDS', 3600 );
function get_transient( $k ) { return false; }
function set_transient( $k, $v, $t = 0 ) {}

/** Sipariş: bir ürün satırı + ücret satırları; toplam her hesaplamada yeniden çıkar. */
class WC_Order_Item_Fee {
	public $name = '';
	public $total = 0.0;
	public $meta = array();
	function set_name( $n ) { $this->name = $n; }
	function set_amount( $a ) {}
	function set_total( $t ) { $this->total = (float) $t; }
	function set_tax_status( $s ) {}
	function add_meta_data( $k, $v, $u = false ) { $this->meta[ $k ] = $v; }
	function get_meta( $k ) { return $this->meta[ $k ] ?? ''; }
}
class WC_Order {
	public $goods;
	public $fees = array();
	public $total = 0.0;
	public $meta = array();
	private $n = 0;
	function __construct( $goods ) { $this->goods = (float) $goods; $this->calculate_totals(); }
	function get_id() { return 7; }
	function get_total() { return $this->total; }
	function get_currency() { return 'TRY'; }
	function get_fees() { return $this->fees; }
	function remove_item( $id ) { unset( $this->fees[ $id ] ); }
	function add_item( $item ) { $this->fees[ 'f' . ++$this->n ] = $item; }
	function calculate_totals( $taxes = true ) { $this->total = $this->goods + array_sum( array_map( static function ( $f ) { return $f->total; }, $this->fees ) ); }
	function update_meta_data( $k, $v ) { $this->meta[ $k ] = $v; }
	function save() {}
}
class FLXPOS_Txn {
	static $rows = array();
	static function create( array $row ) { $row['id'] = count( self::$rows ) + 1; self::$rows[] = $row; return $row; }
}
class FLXPOS_Vault { static function put( $card ) { return 'v'; } }
class FLXPOS_Flow { static function start_result( $txn, $account, $more = array() ) { return array( 'txn' => $txn ); } }
class FLXPOS_Accounts { static function driver( $id ) { return new WP_Error( 'x', 'sürücü yok: elle tablo' ); } }

require FLXPOS_DIR . 'includes/helpers.php';
require FLXPOS_DIR . 'includes/class-flxpos-installments.php';
require FLXPOS_DIR . 'includes/class-flxpos-gateways.php';

$GLOBALS['fail'] = 0;
function flxt_ok( $cond, $name ) { global $fail; echo ( $cond ? "  ok   " : "  FAIL " ) . $name . "\n"; if ( ! $cond ) { $fail++; } }

$account = array( 'id' => 'a1', 'provider' => 'nestpay', 'mode' => '3d', 'test' => 0, 'inst_min' => 0, 'installments' => array( 3 => 2, 6 => 5 ) );
$card    = static function ( $inst ) { return array( 'pan' => '4546711234567894', 'name' => 'A B', 'month' => 12, 'year' => 2030, 'cvv' => '000', 'inst' => $inst ); };
$order   = new WC_Order( 1000 );

echo "Taksit farkı, yeniden denemede\n";
$r = FLXPOS_Gateways::start_order( $order, $account, $card( 6 ) );
flxt_ok( 1050.0 === $r['txn']['amount'] && 1050.0 === $order->get_total() && 6 === $r['txn']['installment'], 'ilk deneme 6 taksit: 1000 + %5 = 1050' );
$r = FLXPOS_Gateways::start_order( $order, $account, $card( 6 ) );
flxt_ok( 1050.0 === $r['txn']['amount'] && 1050.0 === $order->get_total() && 1 === count( $order->get_fees() ), 'ikinci deneme 6 taksit: yine 1050, fark farkın üstüne binmez, tek fark satırı' );
$r = FLXPOS_Gateways::start_order( $order, $account, $card( 3 ) );
flxt_ok( 1020.0 === $r['txn']['amount'] && 1020.0 === $order->get_total(), '3 taksite geçince fark peşin tutardan hesaplanır: 1020' );
$r = FLXPOS_Gateways::start_order( $order, $account, $card( 1 ) );
flxt_ok( 1000.0 === $r['txn']['amount'] && 1000.0 === $order->get_total() && 0 === count( $order->get_fees() ) && 1 === $r['txn']['installment'], 'peşine dönünce fark satırı kalkar: 1000' );
$r = FLXPOS_Gateways::start_order( $order, $account, $card( 9 ) );
flxt_ok( $r instanceof WP_Error && 1000.0 === $order->get_total(), 'hesabın vermediği taksit reddedilir, tutar değişmez' );
flxt_ok( false === FLXPOS_Gateways::drop_installment_fee( $order ), 'fark satırı yokken sipariş yeniden kaydedilmez' );

echo $fail ? "\n$fail FAILED\n" : "\nall ok\n";
exit( $fail ? 1 : 0 );
