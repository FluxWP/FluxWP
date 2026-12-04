<?php
/**
 * Taksit farkı testi (WordPress'siz): ödeme yeniden denendiğinde önceki denemenin taksit farkı tutara karışmaz.
 * Çalıştır: php plugins/flx-payment/tests/installment-fee-test.php
 *
 * @package FLX_POS
 */

// phpcs:ignoreFile
define( 'ABSPATH', __DIR__ . '/' );
define( 'FLXPOS_VERSION', 'test' );
define( 'FLXPOS_DIR', dirname( __DIR__ ) . '/' );

require __DIR__ . '/stripe-wp-stubs.inc';

// Sipariş, ücret satırı ve POS sınıflarının taklitleri .inc dosyasında: PHPStan bunları gerçeklerinin yerine saymasın.
require __DIR__ . '/installment-fee-stubs.inc';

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

$failed = (int) $GLOBALS['fail'];
echo $failed > 0 ? "\n$failed test başarısız\n" : "\nHepsi geçti\n";
exit( $failed > 0 ? 1 : 0 );
