<?php
/** php tools/tests/private-receipts.php — local WordPress/WooCommerce doubles and real files. */
if ( 'cli' !== PHP_SAPI ) {
	exit;
}

define( 'ABSPATH', sys_get_temp_dir() . '/flx-receipts-' . bin2hex( random_bytes( 8 ) ) . '/' );
function check_receipt( $ok, $message ) {
	if ( ! $ok ) {
		throw new RuntimeException( $message );
	}
	echo "PASS $message\n";
}
function did_action( $hook ) { return 0; }
function get_current_blog_id() { return 1; }
function get_current_user_id() { return $GLOBALS['viewer']; }
function is_user_logged_in() { return get_current_user_id() > 0; }
function current_user_can( $cap ) { return 'edit_shop_orders' === $cap && $GLOBALS['staff']; }
function wp_salt( $context ) { return 'offline-fixture'; }
function home_url( $path ) { return 'https://example.test/shop' . $path; }
function rest_url( $path ) { return home_url( '/wp-json/' . $path ); }
function add_query_arg( $key, $value, $base ) { return $base . '?' . $key . '=' . $value; }
function get_option( $key ) { return $GLOBALS['options'][ $key ] ?? false; }
function add_option( $key, $value, $unused, $autoload ) {
	if ( false !== $autoload ) {
		throw new RuntimeException( 'Receipt lookup must not be autoloaded.' );
	}
	$GLOBALS['options'][ $key ] = $value;
}
function delete_option( $key ) { unset( $GLOBALS['options'][ $key ] ); }
function wp_upload_dir() { return array( 'basedir' => ABSPATH . 'uploads' ); }
function trailingslashit( $path ) { return $path . '/'; }
function flx_private_dir( $path ) { return is_dir( $path ) || mkdir( $path, 0700, true ); }
function wp_get_image_mime( $path ) { return getimagesize( $path )['mime'] ?? false; }
function wp_check_filetype( $name, $types ) {
	foreach ( $types as $ext => $mime ) {
		if ( preg_match( '/\.(' . $ext . ')$/D', $name ) ) {
			return array( 'type' => $mime );
		}
	}
	return array( 'type' => false );
}
function wc_get_order( $id ) { return 81 === $id ? $GLOBALS['order'] : false; }
class WC_Order {
	public $customer = 12;
	public $trash    = false;
	public $receipts = array();
	public function get_id() { return 81; }
	public function get_customer_id( $context ) { return $this->customer; }
	public function has_status( $status ) { return $this->trash; }
	public function get_meta( $field ) { return $this->receipts; }
}
class FLXB_Refs {
	public static $limited = false;
	public static function own_only() { return self::$limited; }
}
class FLXB_Donations {
	public static $rows = array();
	public static function siblings( $donation ) { return self::$rows; }
}

require dirname( __DIR__, 2 ) . '/plugins/flx-donate/includes/wc/class-flxb-wc-receipts.php';
require dirname( __DIR__, 2 ) . '/plugins/flx-commerce/includes/class-flxcm-receipts.php';
$options = array( 'permalink_structure' => '/%postname%/' );
$viewer  = 12;
$staff   = false;
$order   = new WC_Order();
$root    = FLXB_WC_Receipts::dir();
mkdir( $root . '/2026/12', 0700, true );
$pdf = array( 'file' => '2026/12/81-OldReceipt000001.pdf', 'name' => 'secret.pdf', 'type' => 'application/pdf', 'by' => 27 );
$png = array( 'file' => '2026/12/' . str_repeat( 'a', 48 ) . '.png', 'name' => 'secret.png', 'type' => 'image/png' );
$resolve = new ReflectionMethod( FLXB_WC_Receipts::class, 'resolve' );
try {
	file_put_contents( $root . '/' . $pdf['file'], "%PDF-1.4\n%%EOF" );
	file_put_contents( $root . '/' . $png['file'], base64_decode( 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=' ) );
	$order->receipts = array( $pdf, $png );
	$url = FLXB_WC_Receipts::url( $order, 0 );
	$id = basename( $url );
	check_receipt( preg_match( '~^https://example\.test/shop/private/receipts/[a-f0-9]{64}$~D', $url ), 'Opaque URL without order ID, original name or credentials' );
	check_receipt( 'pdf' === $resolve->invoke( null, $id )['ext'], 'Owner opens legacy receipt' );
	$commerce = FLXCM_Receipts::dir();
	mkdir( $commerce . '/2026/12', 0700, true );
	copy( $root . '/' . $pdf['file'], $commerce . '/' . $pdf['file'] );
	$cid = basename( FLXCM_Receipts::url( $order, 0 ) );
	$shop = new ReflectionMethod( FLXCM_Receipts::class, 'resolve' );
	check_receipt( $cid !== $id && 'pdf' === $shop->invoke( null, $cid )['ext'], 'Commerce owner can open own receipt' );
	check_receipt( ! $shop->invoke( null, $id ) && ! $resolve->invoke( null, $cid ), 'No cross-plugin lookups' );
	$viewer = 0;
	check_receipt( ! $shop->invoke( null, $cid ), 'Commerce guest denied' );
	$viewer = 13;
	check_receipt( ! $shop->invoke( null, $cid ), 'Another customer cannot open the commerce receipt' );
	$viewer = 12;
	FLXCM_Receipts::forget( 81 );
	check_receipt( ! $shop->invoke( null, $cid ), 'Commerce order removal invalidates lookup' );
	unlink( $commerce . '/' . $pdf['file'] );
	unlink( $commerce . '/index.php' );
	rmdir( $commerce . '/2026/12' );
	rmdir( $commerce . '/2026' );
	rmdir( $commerce );
	$image = basename( FLXB_WC_Receipts::url( $order, 1 ) );
	check_receipt( $id !== $image && 'image/png' === $resolve->invoke( null, $image )['type'], 'Randomized image path resolves to another inline type' );
	check_receipt( rest_url( 'flxb/v1/app/receipts/' . $id ) === FLXB_WC_Receipts::app_url( $url ), 'Mobile URL uses the authenticated REST route' );
	$options['permalink_structure'] = '';
	check_receipt( home_url( '/?flx_receipt=' . $id ) === FLXB_WC_Receipts::url( $order, 0 ), 'Plain permalinks preserve the opaque identifier' );
	$options['permalink_structure'] = '/%postname%/';
	$order->receipts = array( $png, $pdf );
	check_receipt( $url === FLXB_WC_Receipts::url( $order, 1, true ), 'Stable across reordering and views' );
	$viewer = 0;
	$_GET = array( 'key' => 'checkout-key', 'sig' => 'legacy', '_wpnonce' => 'legacy' );
	check_receipt( ! $resolve->invoke( null, $id ) && '' === FLXB_WC_Receipts::url( $order, 1 ), 'Guest with a link or checkout key cannot read or list' );
	$viewer = 27;
	check_receipt( ! $resolve->invoke( null, $id ), 'Upload attribution is not proof of ownership' );
	$order->customer = 0;
	check_receipt( ! $resolve->invoke( null, $id ), 'Guest orders cannot be claimed by an unrelated logged-in user' );
	$staff = true;
	check_receipt( $url === FLXB_WC_Receipts::url( $order, 1 ) && $resolve->invoke( null, $id ), 'Order staff can read the same URL' );
	FLXB_Refs::$limited = true;
	FLXB_Donations::$rows = array( array( 'ref_user_id' => 27 ), array( 'ref_user_id' => 31 ) );
	check_receipt( ! $resolve->invoke( null, $id ), 'Referral scope must cover all rows' );
	FLXB_Donations::$rows = array( array( 'ref_user_id' => 27 ) );
	check_receipt( $resolve->invoke( null, $id ), 'Matching scoped staff can read' );
	$staff = false;
	check_receipt( ! $resolve->invoke( null, $id ), 'Immediate revocation on permission change' );
	$viewer = $order->customer = 12;
	check_receipt( ! FLX_Private_Receipt::order_id( 'flxcm', $id ), 'Isolated plugin namespaces' );
	$order->receipts = array( $png );
	check_receipt( ! $resolve->invoke( null, $id ), 'Stale lookup cannot resurrect a removed receipt' );
	$order->receipts = array( $png, $pdf );
	$order->trash = true;
	check_receipt( ! $resolve->invoke( null, $image ), 'Trashed order blocked' );
	$order->trash = false;
	check_receipt( ! FLX_Private_Receipt::file( $root, 42, $pdf ), 'Order-prefixed files cannot cross orders' );
	check_receipt( ! FLX_Private_Receipt::file( $root, 81, array( 'file' => '../' . $pdf['file'] ) ), 'Path traversal blocked' );
	file_put_contents( $root . '/' . $pdf['file'], '<html>not a receipt</html>' );
	check_receipt( ! $resolve->invoke( null, $id ), 'Content mismatch blocked' );
	unlink( $root . '/' . $pdf['file'] );
	symlink( $root . '/' . $png['file'], $root . '/' . $pdf['file'] );
	check_receipt( ! $resolve->invoke( null, $id ), 'Symlinks blocked' );
	FLXB_WC_Receipts::forget( 81 );
	check_receipt( ! FLX_Private_Receipt::order_id( 'flxb', $id ) && ! FLX_Private_Receipt::order_id( 'flxb', $image ), 'Deleting an order forgets its locators' );
} finally {
	foreach ( glob( $root . '/2026/12/*' ) as $file ) {
		unlink( $file );
	}
	unlink( $root . '/index.php' );
	foreach ( array( $root . '/2026/12', $root . '/2026', $root, dirname( $root ), ABSPATH ) as $dir ) {
		rmdir( $dir );
	}
}
