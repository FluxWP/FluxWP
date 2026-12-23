<?php
/**
 * 1.15.0: dekont kayıt defteri. Gelen her dekont (WhatsApp, site) gönderen + dekont no ile kaydedilir;
 * aynı dekont ikinci kez gelirse asistan ve ekip baştan uyarılır.
 *
 * Ortak sözleşme (başka eklentiler Çağrı Merkezi kurulu olmasa da güvenle çağırır):
 *   $r = apply_filters( 'flx_dekont_register', null, array( 'payer' => ..., 'dekont_no' => ..., 'source' => 'site', ... ) );
 *   $r = apply_filters( 'flx_dekont_seen', null, array( 'payer' => ..., 'dekont_no' => ... ) );
 * Defter Flux Payment'ındır (flx_receipts); filtreleri Payment cevaplar, Çağrı Merkezi yalnız onun API'sini çağırır.
 * Payment kurulu değilse filtre null, buradaki fonksiyonlar boş döner. Eski flxc_dekonts satırları Flux Migrate ile
 * Payment'a aktarılır; Chat kendi içinde taşıma yapmaz.
 *
 * @flx-lazy
 */
defined( 'ABSPATH' ) || exit;

/**
 * Karşılaştırma anahtarı: küçük harf, Türkçe karakterler katlanır (ı→i, ş→s, ğ→g, ü→u, ö→o, ç→c),
 * harf ve rakam dışı her şey (boşluk, tire, nokta, eğik çizgi) atılır.
 */
function flxc_dekont_key__lazy( $s ) {
	$s = strtr( (string) $s, array( 'İ' => 'i', 'I' => 'i', 'ı' => 'i', 'Ş' => 's', 'ş' => 's', 'Ğ' => 'g', 'ğ' => 'g', 'Ü' => 'u', 'ü' => 'u', 'Ö' => 'o', 'ö' => 'o', 'Ç' => 'c', 'ç' => 'c' ) );
	$s = mb_strtolower( remove_accents( $s ), 'UTF-8' );
	return substr( (string) preg_replace( '/[^a-z0-9]+/', '', $s ), 0, 120 );
}

/** Flux Payment (dekont defterinin sahibi) kurulu ve hazır mı. */
function flxc_dekont_ledger() {
	return function_exists( 'flxpay_receipt_register' ) && function_exists( 'flxpay_receipt_find' );
}

/** Flux Payment'ın dekont tablosu (Chat'in bağlı sohbet/mesaj kimliklerini taşırken kullanır); yoksa boş. */
function flxc_dekont_ledger_table__lazy() {
	return flxc_dekont_ledger() && class_exists( 'FLXPAY_Receipts' ) ? FLXPAY_Receipts::table() : '';
}

/**
 * Daha önce kaydedilmiş aynı dekontlar. Defter Flux Payment'tadır; Payment yoksa boş döner (kopya uyarısı olmaz).
 *
 * @param array $d payer, dekont_no, hash; exclude_id ya da message_id kendisini dışarıda bırakır.
 * @return array[] en yeni önce, en fazla 5
 */
function flxc_dekont_find__lazy( array $d ) {
	return flxc_dekont_ledger() ? (array) flxpay_receipt_find( $d ) : array();
}

/**
 * Dekontu Flux Payment defterine yazar ve öncekileri döndürür. Aynı mesaj ikinci kez yazılmaz (güncellenir).
 * Payment yoksa kayıt yazılmaz: id 0, kopya yok.
 *
 * @param array $d payer, dekont_no, amount, currency, date, recipient, iban, source (whatsapp|site|…),
 *                 chat_id, message_id, donation_id, verdict, file (yol) ya da hash.
 * @return array { id, duplicates: array[] }
 */
function flxc_dekont_register__lazy( array $d ) {
	$d = apply_filters( 'flxc_dekont_register_data', $d );
	if ( ! flxc_dekont_ledger() ) {
		return array( 'id' => 0, 'duplicates' => array() );
	}
	$r   = flxpay_receipt_register( $d );
	$out = array( 'id' => (int) $r['id'], 'duplicates' => $r['duplicates'] );
	do_action( 'flxc_dekont_registered', $out['id'], $d, $out['duplicates'] );
	return $out;
}

/** Defterden bir dekontun ilişkilerini günceller (ör. sonradan bağışa bağlanınca). */
function flxc_dekont_update__lazy( $id, array $f ) {
	if ( ! $id || ! class_exists( 'FLXPAY_Receipts' ) ) {
		return false;
	}
	return (bool) FLXPAY_Receipts::update( (int) $id, array_intersect_key( $f, array_flip( array( 'donation_id', 'verdict', 'chat_id' ) ) ) );
}

/** Kişiye/ekibe kısa açıklama: "12.10.2026 tarihinde WhatsApp'tan yüklenmiş". */
function flxc_dekont_dup_text__lazy( array $dup ) {
	$src = array(
		'whatsapp' => __( 'via WhatsApp', 'flx-chat' ),
		'site'     => __( 'via the website', 'flx-chat' ),
		'bank'     => __( 'from a bank statement', 'flx-chat' ),
		'manual'   => __( 'by hand', 'flx-chat' ),
		'chat'     => __( 'via WhatsApp', 'flx-chat' ),
	);
	/* translators: 1: date, 2: source (WhatsApp'tan / siteden) */
	return sprintf( __( 'uploaded %2$s on %1$s', 'flx-chat' ), wp_date( 'd.m.Y H:i', (int) $dup['created_at'] ), $src[ $dup['source'] ] ?? $dup['source'] );
}

/** Asistan aracı: kişi dekont no yazınca ya da emin olmak istediğinde. */
function flxc_dekont_tool_def__lazy( $f ) {
	return $f(
		'receipt_check',
		'Bir dekontun daha önce sisteme (WhatsApp ya da site) yüklenip yüklenmediğine bakar. Kişi dekont/işlem numarasını yazdığında ya da aynı ödemeyi tekrar bildirdiğinde kullan. Dosya olarak gelen dekontlara sistem zaten bakar.',
		array(
			'dekont_no' => array( 'type' => 'string', 'description' => 'Dekont, işlem ya da referans numarası' ),
			'payer'     => array( 'type' => 'string', 'description' => 'Parayı gönderen kişinin adı (biliniyorsa)' ),
		),
		array( 'dekont_no' )
	);
}

function flxc_dekont_tool__lazy( array $a, $chat = null, array $state = array() ) {
	if ( strlen( flxc_dekont_key( $a['dekont_no'] ?? '' ) ) < 4 ) {
		return array( 'ok' => false, 'error' => 'Dekont numarası çok kısa ya da yok.' );
	}
	$dups = flxc_dekont_find( array( 'dekont_no' => (string) $a['dekont_no'], 'payer' => (string) ( $a['payer'] ?? '' ) ) );
	// 1.29.0: bu sohbetten (ya da bu sohbetin bağışı için) yüklenen dekont "daha önce kullanılmış" sayılmaz;
	// kişi az önce gönderdiği dekontu sorunca kendi yüklemesi kopya gibi görünüyordu.
	$cid  = (int) ( $chat['id'] ?? 0 );
	$own  = (int) ( $state['donation'] ?? 0 );
	$mine = array();
	// 1.42.0: kişinin siteden yaptığı bağışa yüklediği dekont da kendi yüklemesidir.
	$owned = $cid && function_exists( 'flxc_rcheck_own_donations' ) ? array_keys( flxc_rcheck_own_donations( $chat, $state ) ) : array();
	$dups = array_values(
		array_filter(
			$dups,
			function ( $r ) use ( $cid, $own, $owned, &$mine ) {
				$here = $cid && (int) $r['chat_id'] === $cid && ( ! $r['donation_id'] || (int) $r['donation_id'] === $own || (int) $r['created_at'] > time() - DAY_IN_SECONDS );
				if ( $here || ( $own && (int) $r['donation_id'] === $own ) || ( $r['donation_id'] && in_array( (int) $r['donation_id'], $owned, true ) ) ) {
					$mine[] = $r;
					return false;
				}
				return true;
			}
		)
	);
	// Aynı dekontun bu bağış için siteden/onay kartından da yazılmış kopyası da bu yüklemedir.
	$dids = array_filter( array_map( 'intval', wp_list_pluck( $mine, 'donation_id' ) ) );
	if ( $dids ) {
		$dups = array_values(
			array_filter(
				$dups,
				function ( $r ) use ( $dids ) {
					return ! in_array( (int) $r['donation_id'], $dids, true );
				}
			)
		);
	}
	if ( ! $dups && $mine ) {
		return array( 'ok' => true, 'seen' => false, 'uploaded_here' => true, 'note' => 'Bu dekont kişinin kendi bağışı için ' . wp_date( 'd.m.Y H:i', (int) $mine[0]['created_at'] ) . ' tarihinde ' . ( 'site' === $mine[0]['source'] ? 'siteden' : 'bu sohbetten' ) . ' yüklenmiş ve sisteme kayıtlı; kopya DEĞİL, "ikinci bağış için kullanılamaz" deme. Ödeme ekip onaylayınca kesinleşir; kayıt durumunu my_records / staff_my_donations ile söyle, "ödemeniz onaylandı" deme.' );
	}
	if ( ! $dups ) {
		return array( 'ok' => true, 'seen' => false, 'note' => 'Bu dekont daha önce yüklenmemiş. Bu ödemenin onaylandığı anlamına gelmez: kişiye teşekkür et, ekibin ödemeyi kontrol edip döneceğini söyle; dekontun fotoğrafını ya da PDF\'ini buradan göndermesini iste. "Ödemeniz onaylandı" deme.' );
	}
	return array(
		'ok'   => true,
		'seen' => true,
		'note' => 'Bu dekont daha önce yüklenmiş: ' . flxc_dekont_dup_text( $dups[0] ) . '. Kişiyi nazikçe uyar: aynı dekont ikinci bir bağış için kullanılamaz; ekip ayrıca kontrol edecek.',
	);
}
