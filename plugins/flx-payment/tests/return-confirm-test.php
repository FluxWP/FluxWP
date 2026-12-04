<?php
/**
 * Banka dönüşü testi (WordPress'siz): çekimin bankada bittiği modellerde "ödendi" diyen dönüş, banka sorgusu
 * doğrulamadan ödenmiş sayılmaz. Gerçek bir dönüşün imzasıyla yazılmış sahte onay "kontrol" durumuna düşer.
 * Çalıştır: php plugins/flx-payment/tests/return-confirm-test.php
 *
 * @package FLX_POS
 */

// phpcs:ignoreFile
define( 'ABSPATH', __DIR__ . '/' );
define( 'FLXPOS_VERSION', 'test' );
define( 'FLXPOS_DIR', dirname( __DIR__ ) . '/' );

require __DIR__ . '/stripe-wp-stubs.inc';

require FLXPOS_DIR . 'includes/helpers.php';
require FLXPOS_DIR . 'includes/drivers/class-flxpos-driver.php';
foreach ( array( 'tosla', 'interpos', 'payfor', 'akbank', 'gvp' ) as $f ) {
	require FLXPOS_DIR . 'includes/drivers/class-flxpos-driver-' . $f . '.php';
}

$GLOBALS['fail'] = 0;
function flxt_ok( $cond, $name ) { global $fail; echo ( $cond ? "  ok   " : "  FAIL " ) . $name . "\n"; if ( ! $cond ) { $fail++; } }

/** Sürücünün banka sorgusu yerine testin verdiği yanıt. */
trait FLXT_Fake_Status {
	public $st;
	public $asked = 0;
	public function status( array $txn ) {
		$this->asked++;
		return $this->st;
	}
}
class FLXT_Tosla extends FLXPOS_Driver_Tosla { use FLXT_Fake_Status; public static function sign( $s ) { return self::h( $s ); } }
class FLXT_Interpos extends FLXPOS_Driver_Interpos { use FLXT_Fake_Status; public static function sign( $s ) { return self::h( $s ); } }
class FLXT_Payfor extends FLXPOS_Driver_Payfor { use FLXT_Fake_Status; public static function sign( $s ) { return self::h( $s ); } }
class FLXT_Akbank extends FLXPOS_Driver_Akbank { use FLXT_Fake_Status; public function sign( $s ) { return $this->hmac( $s ); } }
class FLXT_Gvp extends FLXPOS_Driver_Gvp { use FLXT_Fake_Status; }

function flxt_driver( $class, $id, array $modes, $mode, array $creds ) {
	$provider = array( 'id' => $id, 'name' => $id, 'driver' => $id, 'modes' => $modes, 'endpoints' => array( 'live' => array( 'api' => 'https://bank.test/api', 'gate' => 'https://bank.test/gate' ) ), 'opts' => array() );
	return new $class( $provider, array( 'test' => 0, 'mode' => $mode, 'creds' => $creds ) );
}
function flxt_txn( $ref, $amount = 1000 ) {
	return array( 'id' => 7, 'ref' => $ref, 'amount' => $amount, 'currency' => 'TRY', 'installment' => 1, 'ip' => '203.0.113.5', 'bank_ref' => '', 'data' => array() );
}
function flxt_paid( $amount ) {
	return array( 'status' => 'paid', 'message' => '', 'bank_ref' => 'BANK1', 'auth_code' => 'A1', 'amount' => $amount, 'installment' => null, 'data' => array() );
}
function flxt_declined() {
	return array( 'status' => 'failed', 'message' => 'Kayıt bulunamadı', 'bank_ref' => '', 'auth_code' => '', 'amount' => null, 'installment' => null, 'data' => array() );
}

echo "Tosla: imzalı alan listesi dönüşle gelir\n";
$d = flxt_driver( 'FLXT_Tosla', 'tosla', array( '3d_pay' => '' ), '3d_pay', array( 'client_id' => 'C1', 'api_user' => 'U1', 'api_pass' => 'secret' ) );
// Bankanın bu sipariş için gönderdiği gerçek RET dönüşü.
$real = array( 'OrderId' => 'FXB', 'MdStatus' => '0', 'BankResponseCode' => '05', 'BankResponseMessage' => 'Red', 'RequestStatus' => '1' );
$list = 'ClientId,ApiUser,OrderId,MdStatus,BankResponseCode,BankResponseMessage,RequestStatus';
$hash = FLXT_Tosla::sign( 'secret' . 'C1U1' . implode( '', $real ) );
$r    = $d->finish( flxt_txn( 'FXB' ), array( 'post' => $real + array( 'HashParameters' => $list, 'Hash' => $hash ), 'get' => array() ) );
flxt_ok( 'failed' === $r['status'] && 0 === $d->asked, 'gerçek ret dönüşü: başarısız, sorgu yok' );
// Aynı imza, alan sınırları kaydırılmış: MdStatus boş, BankResponseCode "00".
$forged = array( 'OrderId' => 'FXB', 'MdStatus' => '', 'BankResponseCode' => '00', 'BankResponseMessage' => '5Red', 'RequestStatus' => '1', 'HashParameters' => $list, 'Hash' => $hash );
$d->st  = flxt_declined();
$r      = $d->finish( flxt_txn( 'FXB' ), array( 'post' => $forged, 'get' => array() ) );
flxt_ok( 1 === $d->asked, 'sahte onay: imza tutar, banka sorgulanır' );
flxt_ok( 'review' === $r['status'] && null === $r['amount'], 'sorgu ödemeyi görmedi: kontrol durumu, ödenmiş değil' );
// Başka siparişin dönüşü tek alana yazılmış.
$other = 'C1U1' . 'FXA' . '1' . '00' . 'Onay' . '1';
$r     = $d->finish( flxt_txn( 'FXB' ), array( 'post' => array( 'OrderId' => 'FXB', 'BankResponseCode' => '00', 'X' => substr( $other, 4 ), 'HashParameters' => 'ClientId,ApiUser,X', 'Hash' => FLXT_Tosla::sign( 'secret' . $other ) ), 'get' => array() ) );
flxt_ok( 'review' === $r['status'], 'başka siparişin imzasıyla onay: kontrol durumu' );
$d->st = new WP_Error( 'x', 'timeout' );
$r     = $d->finish( flxt_txn( 'FXB' ), array( 'post' => $forged, 'get' => array() ) );
flxt_ok( 'review' === $r['status'] && false !== strpos( $r['message'], 'timeout' ), 'sorguya ulaşılamadı: kontrol durumu' );
// Gerçek onay: sorgu doğrular, tutar sorgudan gelir.
$ok    = array( 'OrderId' => 'FXB', 'MdStatus' => '1', 'BankResponseCode' => '00', 'BankResponseMessage' => 'Onay', 'RequestStatus' => '1' );
$d->st = flxt_paid( 1000.0 );
$r     = $d->finish( flxt_txn( 'FXB' ), array( 'post' => $ok + array( 'HashParameters' => $list, 'Hash' => FLXT_Tosla::sign( 'secret' . 'C1U1' . implode( '', $ok ) ), 'MaskedNumber' => '4508******1234', 'Amount' => '1' ), 'get' => array() ) );
flxt_ok( 'paid' === $r['status'] && 1000.0 === $r['amount'], 'gerçek onay: ödendi, tutar sorgudan (dönüşteki Amount değil)' );
flxt_ok( '4508******1234' === $r['card'] && 'BANK1' === $r['bank_ref'], 'kart maskesi dönüşten, referans sorgudan' );

echo "InterPos (3D Pay)\n";
$d    = flxt_driver( 'FLXT_Interpos', 'interpos', array( '3d' => '', '3d_pay' => '' ), '3d_pay', array( 'shop_code' => 'S1', 'user_code' => 'U', 'user_pass' => 'P', 'store_key' => 'key' ) );
$vals = 'S1' . 'FXA' . 'AUTH' . '00' . '1' . 'RND';
$post = array( 'OrderId' => 'FXB', '3DStatus' => '1', 'ProcReturnCode' => '00', 'X' => $vals, 'HASHPARAMS' => 'X', 'HASH' => FLXT_Interpos::sign( $vals . 'key' ) );
$d->st = flxt_declined();
$r     = $d->finish( flxt_txn( 'FXB' ), array( 'post' => $post, 'get' => array() ) );
flxt_ok( 'review' === $r['status'] && 1 === $d->asked, 'tek alana yazılmış imzayla onay: kontrol durumu' );
$d->st = flxt_paid( 1000.0 );
$r     = $d->finish( flxt_txn( 'FXB' ), array( 'post' => $post, 'get' => array() ) );
flxt_ok( 'paid' === $r['status'], 'sorgu doğrularsa ödendi' );

echo "PayFor (3D Pay)\n";
$d    = flxt_driver( 'FLXT_Payfor', 'payfor', array( '3d' => '', '3d_pay' => '' ), '3d_pay', array( 'merchant_id' => 'M1', 'store_key' => 'key', 'user_code' => 'U1', 'user_pass' => 'P' ) );
// Gerçek ret dönüşü: ProcReturnCode "V0", 3DStatus "0", ResponseRnd "01X" → sınır kaydırılınca "00" + "1".
$hash = FLXT_Payfor::sign( 'M1' . 'key' . 'FXB' . '' . 'V0' . '0' . '01X' . 'U1' );
$post = array( 'OrderId' => 'FXB', 'AuthCode' => 'V0', 'ProcReturnCode' => '00', '3DStatus' => '1', 'ResponseRnd' => 'X', 'ResponseHash' => $hash );
$d->st = flxt_declined();
$r     = $d->finish( flxt_txn( 'FXB' ), array( 'post' => $post, 'get' => array() ) );
flxt_ok( 'review' === $r['status'] && 1 === $d->asked, 'sınırı kaydırılmış ret dönüşü: kontrol durumu' );

echo "Akbank (3D Pay)\n";
$d    = flxt_driver( 'FLXT_Akbank', 'akbank', array( '3d' => '', '3d_pay' => '', '3d_host' => '' ), '3d_pay', array( 'merchant_safe_id' => 'M', 'terminal_safe_id' => 'T', 'secret_key' => 'key' ) );
$vals = 'FXA' . 'VPS-0000' . 'RND';
$post = array( 'orderId' => 'FXB', 'responseCode' => 'VPS-0000', 'x' => $vals, 'hashParams' => 'x', 'hash' => $d->sign( $vals ) );
$d->st = flxt_declined();
$r     = $d->finish( flxt_txn( 'FXB' ), array( 'post' => $post, 'get' => array() ) );
flxt_ok( 'review' === $r['status'] && 1 === $d->asked, 'tek alana yazılmış imzayla onay: kontrol durumu' );

echo "Garanti (3D Pay ve 3D)\n";
$creds = array( 'merchant_id' => 'M', 'terminal_id' => '30691297', 'prov_user' => 'PROVAUT', 'prov_pass' => 'pw', 'store_key' => 'key' );
$d     = flxt_driver( 'FLXT_Gvp', 'gvp', array( '3d' => '', '3d_pay' => '' ), '3d_pay', $creds );
$vals  = 'M' . 'FXA' . 'A1' . '00' . 'Approved' . '1';
$post  = array( 'orderid' => 'FXB', 'mdstatus' => '1', 'procreturncode' => '00', 'response' => 'Approved', 'x' => $vals, 'hashparams' => 'x', 'hash' => strtoupper( hash( 'sha512', $vals . 'key' ) ) );
$d->st = flxt_declined();
$r     = $d->finish( flxt_txn( 'FXB' ), array( 'post' => $post, 'get' => array() ) );
flxt_ok( 'review' === $r['status'] && 1 === $d->asked, 'tek alana yazılmış imzayla onay: kontrol durumu' );

// 3D modeli: provizyon tutarı işlem kaydından gider, dönüşteki (imzasız) txnamount'tan değil.
$GLOBALS['flxt_sent'] = '';
add_filter(
	'flxpos_http_pre',
	static function ( $pre, $url, $req ) {
		$GLOBALS['flxt_sent'] = is_array( $req['body'] ) ? (string) reset( $req['body'] ) : (string) $req['body'];
		return array( 'response' => array( 'code' => 200 ), 'body' => '<GVPSResponse><Transaction><Response><Code>00</Code></Response><RetrefNum>R1</RetrefNum><AuthCode>A1</AuthCode></Transaction></GVPSResponse>', 'headers' => array() );
	},
	10,
	3
);
$d    = flxt_driver( 'FLXT_Gvp', 'gvp', array( '3d' => '', '3d_pay' => '' ), '3d', $creds );
$real = array( 'clientid' => 'M', 'oid' => 'FXB', 'authcode' => '', 'procreturncode' => '', 'response' => '', 'mdstatus' => '1', 'cavv' => 'CAVV', 'eci' => '02', 'md' => 'MD', 'rnd' => 'RND' );
$post = $real + array( 'orderid' => 'FXB', 'xid' => 'XID', 'txnamount' => '1', 'txncurrencycode' => '949', 'hashparams' => 'clientid:oid:authcode:procreturncode:response:mdstatus:cavv:eci:md:rnd:', 'hash' => strtoupper( hash( 'sha512', implode( '', $real ) . 'key' ) ) );
$r    = $d->finish( flxt_txn( 'FXB', 1000 ), array( 'post' => $post, 'get' => array() ) );
flxt_ok( false !== strpos( $GLOBALS['flxt_sent'], '<Amount>100000</Amount>' ), 'provizyon tutarı işlem kaydından (100000), dönüşteki 1 değil' );
flxt_ok( 'paid' === $r['status'] && 1000.0 === $r['amount'], 'onaylanan tutar işlem tutarı' );

$failed = (int) $GLOBALS['fail'];
echo $failed > 0 ? "\n$failed test başarısız\n" : "\nHepsi geçti\n";
exit( $failed > 0 ? 1 : 0 );
