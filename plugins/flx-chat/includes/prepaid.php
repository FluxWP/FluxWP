<?php
/**
 * 3.4.0 (Ahmet): kişi önce ödeyip sonra "şu isimlere" diyor.
 *
 * - Dekont fotoğraf/PDF yerine METİN olarak yapıştırılınca da tanınır (FAST/EFT referans no, tutar, bizim IBAN).
 * - Bağış kaydı yokken gelen dekont state['prepaid'] içinde bekler; kişi isimleri verince kayıt açılır, dekont ona
 *   eklenir ve "Dekont onayı bekliyor" olur. Ödendi işaretlenmez: son onay her zaman ekiptedir.
 * - Numarası gizli (@lid) kişinin verdiği numara, WhatsApp'ın kendi kimlik karşılığıyla aynıysa sohbete bağlanır.
 *   Yalnız söylemesi yetmez: başkasının numarasını yazan onun kayıtlarını göremez.
 *
 * @flx-lazy flxb_donation_updated, flxc_prepaid_deliver
 * @flx-lazy-order 70
 * @package FLX_Cagri
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/store.php';
require_once __DIR__ . '/evolution.php';

add_action( 'flxb_donation_updated', 'flxc_prepaid_on_paid', 20, 2 );
add_action( 'flxc_prepaid_deliver', 'flxc_prepaid_deliver', 10, 2 );

/* ---------- metin dekont ---------- */

/** Karşılaştırma için: Türkçe harfler katlanır, büyük harf. Satırlar korunur. */
function flxc_prepaid_fold( $s ) {
	$s = strtr( (string) $s, array( 'İ' => 'I', 'ı' => 'i', 'Ş' => 'S', 'ş' => 's', 'Ğ' => 'G', 'ğ' => 'g', 'Ü' => 'U', 'ü' => 'u', 'Ö' => 'O', 'ö' => 'o', 'Ç' => 'C', 'ç' => 'c', "\r" => '', "\xC2\xA0" => ' ' ) );
	return strtoupper( remove_accents( $s ) );
}

/** "1.000,00", "1,000.00", "1000" → 1000.0 */
function flxc_prepaid_number( $s ) {
	$s = rtrim( (string) preg_replace( '/[^\d.,]/', '', (string) $s ), '.,' );
	if ( preg_match( '/^(.*)[.,](\d{1,2})$/', $s, $m ) ) {
		return (float) ( preg_replace( '/\D/', '', $m[1] ) . '.' . $m[2] );
	}
	return (float) preg_replace( '/\D/', '', $s );
}

/** Yazıyla tutar: "BIN", "YEDIYUZELLI", "IKI BIN BES YUZ" → sayı; okunamazsa 0. */
function flxc_prepaid_words( $s ) {
	$s    = (string) preg_replace( '/[^A-Z]/', '', (string) $s );
	$unit = array( 'BIR' => 1, 'IKI' => 2, 'UC' => 3, 'DORT' => 4, 'BES' => 5, 'ALTI' => 6, 'YEDI' => 7, 'SEKIZ' => 8, 'DOKUZ' => 9 );
	$ten  = array( 'ON' => 10, 'YIRMI' => 20, 'OTUZ' => 30, 'KIRK' => 40, 'ELLI' => 50, 'ALTMIS' => 60, 'YETMIS' => 70, 'SEKSEN' => 80, 'DOKSAN' => 90 );
	$sum  = 0;
	$part = 0;
	while ( '' !== $s ) {
		if ( ! preg_match( '/^(MILYON|BIN|YUZ|ALTMIS|YETMIS|SEKSEN|DOKSAN|YIRMI|OTUZ|KIRK|ELLI|SEKIZ|DOKUZ|DORT|YEDI|ALTI|BIR|IKI|BES|UC|ON)/', $s, $m ) ) {
			return 0;
		}
		$w = $m[1];
		$s = substr( $s, strlen( $w ) );
		if ( 'MILYON' === $w || 'BIN' === $w ) {
			$sum += max( 1, $part ) * ( 'BIN' === $w ? 1000 : 1000000 );
			$part = 0;
		} elseif ( 'YUZ' === $w ) {
			$last  = $part % 10;
			$part += max( 1, $last ) * 100 - $last;
		} else {
			$part += $unit[ $w ] ?? $ten[ $w ];
		}
	}
	return $sum + $part;
}

/**
 * Yazı bir banka dekontuysa bilgileri. Kural sıkıdır: işlem / referans no ŞART, yanında tutar, IBAN ya da alıcı olmalı.
 * "IBAN'ınız nedir", "havale yaptım" gibi cümleler dekont sayılmaz.
 *
 * @return array{amount:?float,currency:string,date:string,recipient:string,iban:string,payer:string,dekont_no:string}|null
 */
function flxc_prepaid_parse__lazy( $text ) {
	$text = (string) $text;
	if ( strlen( $text ) < 20 || strlen( $text ) > 6000 ) {
		return null;
	}
	$f = flxc_prepaid_fold( $text );
	if ( ! preg_match( '/\b(?:FAST|EFT|HAVALE|DEKONT|ISLEM|REFERANS|REF|SORGU|FIS)\b[ \t]*(?:REFERANS|REF|ISLEM|SORGU|FIS)?[ \t]*(?:NUMARASI|NUMARA|NO|KODU)?[ \t.]*[:#=-]?[ \t]*((?=[A-Z0-9-]*\d{5})[A-Z0-9][A-Z0-9-]{4,39})\b/', $f, $m ) ) {
		return null;
	}
	$out = array( 'amount' => null, 'currency' => 'TRY', 'date' => '', 'recipient' => '', 'iban' => '', 'payer' => '', 'dekont_no' => $m[1] );

	// IBAN'lar: bizimki varsa o, yoksa "alıcı / alacaklı" satırındaki. Gönderenin IBAN'ı alıcı sanılmaz.
	$ours = flxc_bot_bank_account();
	$own  = preg_replace( '/\D/', '', (string) $ours['iban'] );
	if ( preg_match_all( '/^(.*?)\bTR[ \t]*((?:\d[ \t]*){24})/m', $f, $mm, PREG_SET_ORDER ) ) {
		foreach ( $mm as $x ) {
			$n = preg_replace( '/\D/', '', $x[2] );
			if ( '' !== $own && $n === $own ) {
				$out['iban'] = 'TR' . $n;
				break;
			}
			if ( '' === $out['iban'] && preg_match( '/ALICI|ALACAKLI/', $x[1] ) ) {
				$out['iban'] = 'TR' . $n;
			}
		}
	}
	if ( preg_match( '/(?:ALACAKL[Iİı]|AL[Iİı]C[Iİı])(?:[ \t]+(?:AD[Iİı]?|SOYAD[Iİı]?|ÜNVAN[Iİı]?|UNVAN[Iİı]?|[Iİ]SM[Iİ]))*[ \t]*:[ \t]*([^\n]{3,120})/iu', $text, $x ) && ! preg_match( '/^TR[ \t]*\d/i', $x[1] ) ) {
		$out['recipient'] = sanitize_text_field( trim( $x[1] ) );
	}
	if ( preg_match( '/(?:BORÇLU|BORCLU|GÖNDEREN|GONDEREN)(?:[ \t]+(?:ADI|AD|SOYADI|SOYAD|ÜNVANI|UNVANI|İSMİ|ISMI))*[ \t]*:[ \t]*([^\n]{3,80})/iu', $text, $x ) && ! preg_match( '/^TR[ \t]*\d/i', $x[1] ) ) {
		$out['payer'] = sanitize_text_field( trim( $x[1] ) );
	}
	if ( preg_match( '/\b(\d{2})[.\/-](\d{2})[.\/-](20\d{2})\b/', $f, $x ) ) {
		$out['date'] = $x[1] . '.' . $x[2] . '.' . $x[3];
	}
	if ( preg_match( '/\b(USD|EUR)\b/', $f, $x ) ) {
		$out['currency'] = $x[1];
	}

	// Tutar: "tutar" satırı (masraf ve vergi satırları değil), yoksa yazıyla, yoksa "… TL".
	$amt = 0.0;
	foreach ( explode( "\n", $f ) as $line ) {
		if ( $amt <= 0 && ! preg_match( '/MASRAF|KOMISYON|BSMV|UCRET|BAKIYE/', $line ) && preg_match( '/\b(?:TUTARI|TUTAR|MIKTARI|MIKTAR)\b[^\d\n]{0,14}(\d[\d.,]*)/', $line, $x ) ) {
			$amt = flxc_prepaid_number( $x[1] );
		}
	}
	if ( $amt <= 0 && preg_match( '/\bYALNIZ\b[ \t]*:?[ \t]*([A-Z \t]+?)[ \t]*(?:TL|TRY|TURK[ \t]*LIRASI|LIRA)\b/', $f, $x ) ) {
		$amt = (float) flxc_prepaid_words( $x[1] );
	}
	if ( $amt <= 0 ) {
		foreach ( explode( "\n", $f ) as $line ) {
			if ( $amt <= 0 && ! preg_match( '/MASRAF|KOMISYON|BSMV|UCRET|BAKIYE/', $line ) && preg_match( '/(\d[\d.,]*)[ \t]*(?:TL|TRY|USD|EUR)\b/', $line, $x ) ) {
				$amt = flxc_prepaid_number( $x[1] );
			}
		}
	}
	$out['amount'] = $amt > 0 ? $amt : null;
	return null !== $out['amount'] || '' !== $out['iban'] || '' !== $out['recipient'] ? $out : null;
}

/** Yapıştırılan dekontu bağışla karşılaştırır; fotoğraf dekontunun (flxc_receipt_ai_check) aynısı, model çağırmadan. */
function flxc_prepaid_text_check__lazy( array $r, array $exp ) {
	$res = array(
		'verdict'   => 'unclear',
		'at'        => time(),
		'text'      => 1,
		'expected'  => $exp['amount'],
		'donation'  => $exp['id'],
		'amount'    => $r['amount'],
		'currency'  => $r['currency'],
		'date'      => $r['date'],
		'recipient' => $r['recipient'],
		'iban'      => $r['iban'],
		'payer'     => $r['payer'],
		'dekont_no' => $r['dekont_no'],
	);
	// Bizim IBAN'ımız yazıyorsa alıcı adının kısaltılmış olması sorun değildir.
	$name = $res['recipient'];
	if ( '' !== $res['iban'] && true === flxc_rcheck_iban_ok( $res['iban'], flxc_bot_bank_account()['iban'] ) ) {
		$res['recipient'] = '';
	}
	$res              = flxc_rcheck_judge( $res, $exp );
	$res['recipient'] = $name;
	return $res;
}

/* ---------- önden ödeme ---------- */

/** Bağış kaydı bekleyen dekontu sohbet durumuna yazar (aynı mesaj / aynı dekont bir kez). */
function flxc_prepaid_add__lazy( array &$state, array $res, $message_id ) {
	$list = (array) ( $state['prepaid'] ?? array() );
	$no   = flxc_dekont_key( (string) ( $res['dekont_no'] ?? '' ) );
	foreach ( $list as $x ) {
		if ( ( $message_id && (int) $x['mid'] === (int) $message_id ) || ( '' !== $no && flxc_dekont_key( $x['no'] ) === $no ) ) {
			return;
		}
	}
	$list[]           = array(
		'mid'    => (int) $message_id,
		'amount' => isset( $res['amount'] ) ? (float) $res['amount'] : 0.0,
		'cur'    => (string) ( $res['currency'] ?? 'TRY' ),
		'no'     => (string) ( $res['dekont_no'] ?? '' ),
		'payer'  => (string) ( $res['payer'] ?? '' ),
		'reg'    => (int) ( $res['dekont_id'] ?? 0 ),
		'at'     => time(),
	);
	$state['prepaid'] = array_slice( $list, -5 );
}

/**
 * Kaydı bekleyen ödemelerin toplamı (son 30 gün).
 *
 * @return array{amount:float,currency:string,n:int,known:bool} known=false: tutarı okunamayan dekont var
 */
function flxc_prepaid_sum__lazy( array $state ) {
	$out = array( 'amount' => 0.0, 'currency' => 'TRY', 'n' => 0, 'known' => true );
	foreach ( (array) ( $state['prepaid'] ?? array() ) as $x ) {
		if ( (int) $x['at'] < time() - 30 * DAY_IN_SECONDS ) {
			continue;
		}
		$out['known']    = $out['known'] && (float) $x['amount'] > 0 && ( ! $out['n'] || $out['currency'] === $x['cur'] );
		$out['currency'] = $out['n'] ? $out['currency'] : (string) $x['cur'];
		$out['amount']  += (float) $x['amount'];
		++$out['n'];
	}
	return $out;
}

/** Ödenen ile seçilen bağış arasındaki fark (+ fazla ödenmiş, − eksik); karşılaştırılamıyorsa null. */
function flxc_prepaid_gap( array $state ) {
	$sum = flxc_prepaid_sum__lazy( $state );
	$o   = $state['order'] ?? null;
	if ( ! $sum['n'] || ! $sum['known'] || ! is_array( $o ) || strtoupper( (string) $o['currency'] ) !== strtoupper( $sum['currency'] ) ) {
		return null;
	}
	return round( $sum['amount'] - (float) $o['amount'], 2 );
}

/** "Bilinenler" satırı: asistan ne yapacağını her turda görür. Ödeme yoksa boş. */
function flxc_prepaid_known__lazy( array $state ) {
	$sum = flxc_prepaid_sum__lazy( $state );
	if ( ! $sum['n'] ) {
		return '';
	}
	$paid = $sum['known'] ? flxc_money( $sum['amount'], $sum['currency'] ) : 'tutarı okunamadı';
	$t    = 'ÖNDEN ÖDEME: kişi parayı kayıt açılmadan göndermiş, dekontu elimizde (' . $paid . '). Kaydı henüz YOK. IBAN, ödeme linki, "ödeme yapabilirsiniz" YAZMA. ';
	if ( empty( $state['order'] ) ) {
		return $t . 'Dekontu aldığını söyle ve kaydı açmak için eksik olanı tek mesajda iste: sertifikalarda yazacak ad soyad(lar)ı (kaç fidan / adet olduğu tutardan belli olabilir: donation_options ile hesapla). İsimler konuşmada verildiyse yeniden sorma, set_order çağır.';
	}
	return $t . 'Seçili bağış hazır: kişi ödediği için açık bir düzeltme istemiyorsa ek onay isteme, create_donation(confirmed=true) ile kaydı aç; dekont kayda sistemce eklenir. ' . flxc_prepaid_gap_text( $state );
}

function flxc_prepaid_gap_text( array $state ) {
	$gap = flxc_prepaid_gap( $state );
	if ( null === $gap || abs( $gap ) < 1 ) {
		return '';
	}
	$cur = (string) $state['order']['currency'];
	return $gap > 0
		? 'Kişi bu bağıştan ' . flxc_money( $gap, $cur ) . ' FAZLA ödemiş: bunu söyle ve tek soruyla sor: yeni isim / adet eklensin mi, yoksa böyle mi açılsın? Fark ekibe not edilir. Cevap gelince kaydı aç.'
		: 'Kişinin ödemesi bu bağıştan ' . flxc_money( -$gap, $cur ) . ' EKSİK: bunu söyle ve sor: adet azaltılsın mı, yoksa kalanı ayrıca mı gönderecek? Kalanı gönderecekse create_donation içinde pay_rest=true ver.';
}

/** set_order cevabına ek not; önden ödeme yoksa boş. */
function flxc_prepaid_order_note__lazy( array $state ) {
	if ( ! flxc_prepaid_sum__lazy( $state )['n'] ) {
		return '';
	}
	$gap = flxc_prepaid_gap_text( $state );
	if ( '' !== $gap ) {
		return 'Kişi ÖNDEN ÖDEDİ. ' . $gap;
	}
	if ( ! empty( $state['order']['proxy'] ) ) {
		return 'Kişi ÖNDEN ÖDEDİ; bu türde vekâlet onayı gerekir, onayı alınca create_donation(confirmed=true, proxy_consent=true).';
	}
	return 'Kişi ÖNDEN ÖDEDİ ve kime yapılacağını söyledi: ayrıca onay bekleme, AYNI TURDA create_donation(confirmed=true) çağır.';
}

/** create_donation öncesi: eksik ödemede kişi kararını söylemeden kayıt açılmaz. @return string hata ya da boş */
function flxc_prepaid_block__lazy( array $state, array $a ) {
	$gap = flxc_prepaid_gap( $state );
	return null !== $gap && $gap <= -1 && empty( $a['pay_rest'] ) ? flxc_prepaid_gap_text( $state ) : '';
}

/**
 * Kayıt açıldı: bekleyen dekontlar kayda eklenir, durum "dekont onayı bekliyor" olur, ekibe not gider.
 * Kişiye ödeme linki / IBAN yerine kısa bilgi gider; eksik ödemede kalan tutar ve IBAN.
 */
function flxc_prepaid_attach__lazy( $chat, array &$state, $donation_id, array &$ctx, $sandbox ) {
	$gap   = flxc_prepaid_gap( $state );
	$sum   = flxc_prepaid_sum__lazy( $state );
	$cur   = (string) $state['order']['currency'];
	$short = null !== $gap && $gap <= -1;
	if ( ! $sandbox ) {
		foreach ( (array) $state['prepaid'] as $x ) {
			if ( $x['mid'] ) {
				flxc_attach_receipt( (int) $x['mid'], 'donation', (int) $donation_id, false, __( 'Paid before the donation record was opened', 'flx-chat' ) );
			}
			if ( $x['reg'] ) {
				flxc_dekont_update( (int) $x['reg'], array( 'donation_id' => (int) $donation_id, 'verdict' => $short ? 'mismatch' : 'match' ) );
			}
		}
	}
	$state['receipt'] = array( 'donation' => (int) $donation_id, 'verdict' => $short ? 'mismatch' : 'match', 'at' => time(), 'short' => $short ? 1 : 0 );
	$state['prepaid'] = array();

	/* translators: 1: donation id, 2: paid amount */
	$note = sprintf( __( 'Donation #%1$d was opened for a payment made beforehand (%2$s). The receipt is on the record; please check the payment and approve it.', 'flx-chat' ), (int) $donation_id, $sum['known'] ? flxc_money( $sum['amount'], $sum['currency'] ) : __( 'amount could not be read', 'flx-chat' ) );
	if ( null !== $gap && abs( $gap ) >= 1 ) {
		/* translators: %s: amount */
		$note .= ' ' . sprintf( $gap > 0 ? __( 'The payment is %s more than the donation.', 'flx-chat' ) : __( 'The payment is %s less than the donation.', 'flx-chat' ), flxc_money( abs( $gap ), $cur ) );
	}
	if ( ! $sandbox && ! empty( $state['contact_phone'] ) && flxc_prepaid_hidden( $chat ) && ! flxc_prepaid_phone_free( $state['contact_phone'], (string) $state['full'] ) ) {
		/* translators: %s: phone number */
		$note .= ' ' . sprintf( __( 'They asked for the certificates on %s, but that number is registered under another name.', 'flx-chat' ), flxc_format_phone( $state['contact_phone'] ) );
	}
	if ( $sandbox ) {
		flxc_bot_sandbox_out( $state, '+905550001010', __( 'Team', 'flx-chat' ), 'ℹ️ ' . $note, 'team_note', 'staff' );
	} else {
		flxc_notify_team_note( $chat, $state, $note );
	}

	if ( $short ) {
		/* translators: %s: remaining amount */
		$ctx['after'][] = sprintf( __( 'Your donation record is open and your receipt has been added to it. Remaining amount: *%s*.', 'flx-chat' ), flxc_money( -$gap, $cur ) );
		flxc_bot_bank_after( $ctx );
		return 'Kayıt açıldı, dekont eklendi. Kalan tutar ve havale bilgileri senin mesajından sonra sistemce gider; sen yazma.';
	}
	$cert           = array_key_exists( 'cert', $state['order'] ) ? ! empty( $state['order']['cert'] ) : empty( $state['order']['proxy'] );
	$ctx['after'][] = $cert
		? __( 'Your donation record is open and your receipt has been added to it ✅ Our team checks the payment; once it is approved, the certificates are sent to you.', 'flx-chat' )
		: __( 'Your donation record is open and your receipt has been added to it ✅ Our team checks the payment and will let you know once it is approved.', 'flx-chat' );
	return 'Kayıt açıldı ve kişinin dekontu eklendi. Bunu anlatan mesaj senin cevabından sonra sistemce gider; sen yalnız tek kısa teşekkür cümlesi yaz. Ödeme linki ya da IBAN YOK. "Ödemeniz onaylandı" deme.';
}

/* ---------- numarası gizli kişi ---------- */

/** Kişinin numarası bize görünmüyor mu (WhatsApp gizliliği ya da site sohbeti; grup değil). */
function flxc_prepaid_hidden( $chat ) {
	return is_array( $chat ) && ! flxc_is_group_jid( (string) ( $chat['jid'] ?? '' ) ) && ( '' === (string) ( $chat['phone'] ?? '' ) || flxc_is_hidden_lid_chat( $chat ) );
}

/**
 * Bağış kaydına yazılacak telefon: görünen numara, gizliyse kişinin verdiği. Gizli kimlik telefon sanılmaz.
 * Verilen numara başka adla kayıtlı bir bağışçınınsa yazılmaz: o kişinin adı ödeme sayfasında görünürdü. Numara
 * WhatsApp'ça doğrulanırsa (flxc_prepaid_match_number) kayda sonradan eklenir; doğrulanmazsa ekip notta görür.
 */
function flxc_prepaid_phone__lazy( $chat, array $state, $name ) {
	if ( ! flxc_prepaid_hidden( $chat ) ) {
		return (string) $chat['phone'];
	}
	$phone = (string) ( $state['contact_phone'] ?? '' );
	return '' === $phone || flxc_prepaid_phone_free( $phone, $name ) ? $phone : '';
}

/** Bu numara kayıtsız ya da aynı adla mı kayıtlı? */
function flxc_prepaid_phone_free( $phone, $name ) {
	$owner = flxc_flxb_on() ? FLXB_Donors::find( flxb_person_phone( '+' . ltrim( $phone, '+' ) ), '' ) : null;
	$key   = static function ( $s ) {
		return trim( (string) preg_replace( '/[^A-Z]+/', ' ', flxc_prepaid_fold( $s ) ) );
	};
	return ! $owner || ( '' !== $key( $name ) && $key( $owner['name'] ) === $key( $name ) );
}

/** Kaydın notu: numarası gizli kişinin yazdığı numara ekibe hep görünür. */
function flxc_prepaid_record_note__lazy( $chat, array $state ) {
	$note = __( 'Created with the WhatsApp assistant.', 'flx-chat' );
	if ( flxc_prepaid_hidden( $chat ) && ! empty( $state['contact_phone'] ) ) {
		/* translators: %s: phone number */
		$note .= ' ' . sprintf( __( 'The person\'s number is hidden; they asked for the certificates on %s.', 'flx-chat' ), flxc_format_phone( $state['contact_phone'] ) );
	}
	return $note;
}

/** save_details phone. @return array{ok:bool,note?:string,error?:string} */
function flxc_prepaid_save_phone__lazy( $chat, array &$state, $raw, $sandbox ) {
	$phone = flxc_normalize_phone( (string) $raw );
	if ( strlen( (string) $phone ) < 10 ) {
		return array( 'ok' => false, 'error' => 'Telefon numarası anlaşılamadı; kişiden numarayı kontrol etmesini iste.' );
	}
	if ( ! flxc_prepaid_hidden( $chat ) ) {
		return $phone === (string) $chat['phone']
			? array( 'ok' => true )
			: array( 'ok' => false, 'error' => 'Kişinin numarası zaten görünüyor. Sertifika başka bir numaraya da gidecekse o kişiyi set_order beneficiaries içinde phone ile ver.' );
	}
	$state['contact_phone'] = $phone;
	if ( ! $sandbox && ! flxc_prepaid_phone_free( $phone, (string) $state['full'] ) ) {
		return array( 'ok' => true, 'note' => 'Numara not edildi; ekip kontrol edip ona göre gönderecek. Kişiye yalnız numarayı not aldığını söyle: "bu numaraya gönderilecek" diye söz verme, numaranın kayıtlı olup olmadığından söz etme.' );
	}
	if ( ! $sandbox && ! empty( $state['donation'] ) ) {
		flxc_prepaid_donor_phone( (int) $state['donation'], $phone, (string) $state['full'] );
	}
	return array( 'ok' => true, 'note' => 'Numara kaydedildi: bağış kaydına yazılır, onaydan sonra sertifikalar bu numaraya gider. Numara DOĞRULANMADI: bu numaranın eski kayıtları hakkında hiçbir şey söyleme.' );
}

/** "Bilinenler" satırı: gizli numara. */
function flxc_prepaid_phone_known__lazy( $chat, array $state ) {
	if ( ! flxc_prepaid_hidden( $chat ) ) {
		return '';
	}
	return empty( $state['contact_phone'] )
		? 'Kişinin telefon numarası bize görünmüyor. Bağış kaydı açılacaksa sertifikaların gideceği telefon numarasını, isimlerle aynı soruda bir kez iste (save_details phone). Vermek istemezse kaydı numarasız aç, ısrar etme.'
		: 'Sertifikalar için kişinin yazdığı numara (doğrulanmadı): ' . flxc_format_phone( $state['contact_phone'] ) . '. Yeniden sorma; bu numaranın eski kayıtlarını söyleme (onun için verify_send).';
}

/** Kayıttaki bağışçının telefonu boşsa kişinin verdiği numara yazılır (sertifika oraya gider). */
function flxc_prepaid_donor_phone( $donation_id, $phone, $name ) {
	$d = flxc_flxb_on() ? FLXB_Donations::get( $donation_id ) : null;
	if ( ! $d ) {
		return;
	}
	$donor = (int) $d['donor_id'] ? FLXB_Donors::get( (int) $d['donor_id'] ) : null;
	if ( $donor && '' !== (string) $donor['phone'] ) {
		return;
	}
	$id = FLXB_Donors::upsert(
		array(
			'name'  => '' !== $name ? $name : (string) ( $donor['name'] ?? '' ),
			'email' => (string) ( $donor['email'] ?? '' ),
			'phone' => '+' . ltrim( $phone, '+' ),
		)
	);
	if ( $id && $id !== (int) $d['donor_id'] ) {
		$GLOBALS['wpdb']->update( flxb_table( 'donations' ), array( 'donor_id' => $id ), array( 'id' => (int) $d['id'] ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
		FLXB_Donors::recalc( $id );
		if ( (int) $d['donor_id'] ) {
			FLXB_Donors::recalc( (int) $d['donor_id'] );
		}
	}
	$order = flxc_pay_order( (int) $d['id'] );
	if ( $order && '' === (string) $order->get_billing_phone() ) {
		$order->set_billing_phone( '+' . ltrim( $phone, '+' ) );
		$order->save();
	}
}

/**
 * Yazıdaki telefon numaraları (en çok 3). IBAN ve dekont numaraları telefon sayılmaz.
 *
 * @return string[]
 */
function flxc_prepaid_phones_in( $text ) {
	$text = (string) preg_replace( '/\bTR[ \t]*(?:\d[ \t]*){24}/i', ' ', (string) $text );
	$out  = array();
	if ( preg_match_all( '/(?<![\d+])(?:\+\d[\d ()-]{8,18}\d|(?:90|0)?[ ]?\(?5\d{2}\)?[ -]?\d{3}[ -]?\d{2}[ -]?\d{2})(?!\d)/', $text, $m ) ) {
		foreach ( $m[0] as $x ) {
			$p = flxc_normalize_phone( $x );
			if ( strlen( (string) $p ) >= 10 ) {
				$out[] = $p;
			}
		}
	}
	return array_slice( array_values( array_unique( $out ) ), 0, 3 );
}

/**
 * Tur bittikten sonra: gizli numaralı sohbeti gerçek numarasına bağlar (o numarayla sohbet varsa birleşir).
 * Kanıt WhatsApp'tan gelir: numaranın @lid karşılığı bu sohbetin @lid'i ile aynıysa. Kod istemez, kişiye sorulmaz.
 *
 * @return int sohbet kimliği (birleştiyse kalan sohbet)
 */
function flxc_prepaid_match_number__lazy( $chat_id ) {
	$chat = flxc_get_chat( (int) $chat_id );
	if ( ! $chat || ! flxc_is_hidden_lid_chat( $chat ) || flxc_is_virtual_conn( (string) $chat['conn'] ) ) {
		return (int) $chat_id;
	}
	$state = flxc_bot_state( $chat );
	$lid   = flxc_lid_digits( $chat['jid'] );
	$tried = (array) ( $state['lid_try'] ?? array() );
	if ( '' === $lid || (int) ( $state['lid_wait'] ?? 0 ) > time() ) {
		return (int) $chat_id;
	}
	$nums = array_merge( array( (string) ( $state['contact_phone'] ?? '' ) ), (array) ( $state['phones_ok'] ?? array() ) );
	foreach ( flxc_recent_messages( (int) $chat_id, 48, 1, 30 ) as $m ) {
		if ( 'in' === $m['direction'] && 'text' === $m['type'] && ! flxc_prepaid_parse__lazy( $m['body'] ) ) {
			$nums = array_merge( $nums, flxc_prepaid_phones_in( $m['body'] ) );
		}
	}
	$nums = array_slice( array_values( array_diff( array_unique( array_filter( $nums ) ), $tried ) ), 0, 5 );
	// Kimliğin kendisi de bir kez sorulur: hesap bu kişinin numarasını zaten biliyorsa kimse bir şey yazmadan eşleşir.
	$ask = in_array( 'lid', $tried, true ) ? $nums : array_merge( $nums, array( $chat['jid'] ) );
	if ( ! $ask ) {
		return (int) $chat_id;
	}
	$res   = flxc_evo_check_numbers( $chat['conn'], $ask );
	$found = '';
	$known = false;
	if ( is_wp_error( $res ) ) {
		$state['lid_wait'] = time() + 10 * MINUTE_IN_SECONDS;
	} else {
		foreach ( $res as $num => $r ) {
			$known = $known || '' !== $r['lid'];
			$phone = '' !== flxc_jid_phone( $r['jid'] ) ? flxc_jid_phone( $r['jid'] ) : (string) $num;
			if ( ! empty( $r['exists'] ) && flxc_lid_digits( $r['lid'] ) === $lid && '' !== $phone && $phone !== $lid ) {
				$found = $phone;
				break;
			}
		}
		if ( $known ) {
			$state['lid_try'] = array_slice( array_merge( $tried, $nums, array( 'lid' ) ), -20 );
		} else {
			$state['lid_wait'] = time() + DAY_IN_SECONDS; // An older WhatsApp server does not tell the identity: ask again tomorrow.
		}
	}
	$fresh = flxc_bot_state( flxc_get_chat( (int) $chat_id ) ); // The check takes a moment: keep what was written meanwhile.
	foreach ( array( 'lid_wait', 'lid_try' ) as $k ) {
		if ( isset( $state[ $k ] ) ) {
			$fresh[ $k ] = $state[ $k ];
		}
	}
	flxc_bot_save_state( (int) $chat_id, $fresh );
	if ( '' === $found ) {
		return (int) $chat_id;
	}
	$linked = flxc_link_chat_phone( flxc_get_chat( (int) $chat_id ), $found, 0 );
	if ( is_wp_error( $linked ) ) {
		return (int) $chat_id;
	}
	/* translators: %s: phone number */
	flxc_system_message( $linked, sprintf( __( 'WhatsApp confirmed that the hidden number of this chat is %s; it was matched automatically.', 'flx-chat' ), flxc_format_phone( $found ) ) );
	if ( ! empty( $fresh['donation'] ) ) {
		flxc_prepaid_donor_phone( (int) $fresh['donation'], $found, (string) $fresh['full'] );
	}
	return (int) $linked['id'];
}

/* ---------- numarasız kayıt: sertifika sohbete ---------- */

/** Ödeme onaylandı; sohbetten açılan kaydın telefonu yoksa sertifikalar birazdan aynı sohbete gönderilir. */
function flxc_prepaid_on_paid( $donation_id, $upd ) {
	if ( 'completed' === ( $upd['status'] ?? '' ) && flxc_prepaid_no_phone_chat( (int) $donation_id ) ) {
		wp_schedule_single_event( time() + 60, 'flxc_prepaid_deliver', array( (int) $donation_id, 1 ) );
	}
}

/**
 * Bu bağışın açıldığı WhatsApp sohbeti; bağışçının telefonu varsa null (sertifika zaten oraya gider).
 *
 * @return array<string,mixed>|null
 */
function flxc_prepaid_no_phone_chat( int $donation_id ) {
	$d    = flxc_flxb_on() ? FLXB_Donations::get( $donation_id ) : null;
	$meta = $d ? FLXB_Donations::meta( $d ) : array();
	if ( ! $d || 'completed' !== $d['status'] || empty( $meta['flxc_chat'] ) || ! empty( $meta['flxc_cert_sent'] ) || 'flx-chat-bot' !== ( $meta['source_detail'] ?? '' ) ) {
		return null;
	}
	$donor = (int) $d['donor_id'] ? FLXB_Donors::get( (int) $d['donor_id'] ) : null;
	if ( $donor && '' !== (string) $donor['phone'] ) {
		return null;
	}
	$chat = flxc_get_chat( (int) $meta['flxc_chat'] );
	return $chat && flxc_is_hidden_lid_chat( $chat ) ? $chat : null;
}

/** Sertifikaları (PDF + bağlantı) kaydın açıldığı sohbete gönderir. Henüz hazır değillerse birkaç kez yeniden bakar. */
function flxc_prepaid_deliver( $donation_id, $try = 1 ) {
	$chat = flxc_prepaid_no_phone_chat( (int) $donation_id );
	if ( ! $chat || ! flxc_flxs_on() || ! function_exists( 'flxs_get_certificate_by_code' ) ) {
		return;
	}
	$d     = FLXB_Donations::get( (int) $donation_id );
	$codes = array_filter( (array) ( FLXB_Donations::meta( $d )['certificates'] ?? array() ) );
	$codes = $codes ? $codes : array_filter( array( (string) $d['certificate_code'] ) );
	$certs = array();
	foreach ( array_slice( $codes, 0, 50 ) as $code ) {
		$c = flxs_get_certificate_by_code( (string) $code );
		if ( $c && 'revoked' !== $c['status'] ) {
			$certs[] = $c;
		}
	}
	if ( ! $certs ) {
		if ( (int) $try < 5 ) {
			wp_schedule_single_event( time() + 2 * MINUTE_IN_SECONDS, 'flxc_prepaid_deliver', array( (int) $donation_id, (int) $try + 1 ) );
		} else {
			flxc_prepaid_slip( $chat, (array) $d ); // No certificate for this donation: the receipt still goes.
		}
		return;
	}
	FLXB_Donations::update_meta( (int) $d['id'], array( 'flxc_cert_sent' => time() ) ); // First: two runs must not send twice.
	foreach ( $certs as $i => $row ) {
		$c = flxc_certificate_for_js( $row );
		/* translators: 1: certificate title, 2: certificate number, 3: url */
		$text = sprintf( flxc_bot_clean_default_emoji( __( 'Your certificate 🌱 %1$s (%2$s)', 'flx-chat' ) ), $c['title'], $c['number'] ) . ( count( $certs ) > 1 && '' !== (string) ( $c['name'] ?? '' ) ? "\n" . $c['name'] : '' ) . "\n" . $c['url'];
		$pdf  = function_exists( 'flxs_certificate_pdf_path' ) ? (string) flxs_certificate_pdf_path( $row ) : '';
		$msg  = array( 'body' => $text, 'source' => 'bot', 'user_id' => 0, 'delay' => $i ? 900 : 0 );
		$msg += '' !== $pdf ? array( 'type' => 'document', 'file' => $pdf, 'mime' => 'application/pdf', 'name' => flxs_pdf_filename( $row ) ) : array( 'type' => 'text' );
		flxc_send( $chat, $msg );
	}
	flxc_prepaid_slip( $chat, (array) $d );
}

/** The donation receipt (Flux Payment 3.1.0, Flux Donate 3.4.0) into the chat of a donor without a phone, once. */
function flxc_prepaid_slip( $chat, array $d ) {
	$slip = class_exists( 'FLXPAY_Slip' ) && class_exists( 'FLXB_Slip' ) ? FLXB_Slip::of( $d ) : null;
	if ( ! $slip || '' !== $slip['sent_at'] || ! in_array( 'whatsapp', FLXPAY_Slip::settings()['channels'], true ) ) {
		return;
	}
	$m = FLXPAY_Slip::message( $slip );
	if ( ! $m ) {
		return;
	}
	FLXPAY_Slip::mark_sent( $slip ); // First: two runs must not send twice.
	$msg  = array( 'body' => $m['text'], 'source' => 'bot', 'user_id' => 0, 'delay' => 900 );
	$msg += '' !== $m['file'] ? array( 'type' => 'document', 'file' => $m['file'], 'mime' => 'application/pdf', 'name' => $m['file_name'] ) : array( 'type' => 'text' );
	flxc_send( $chat, $msg );
}
