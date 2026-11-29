<?php
/**
 * Taksit farkı testinin taklitleri: sipariş, ücret satırı ve POS sınıfları (WordPress ve WooCommerce'siz).
 * .inc: PHPStan bunları gerçek sınıfların yerine saymasın.
 *
 * @package FLX_POS
 */

// phpcs:ignoreFile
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
