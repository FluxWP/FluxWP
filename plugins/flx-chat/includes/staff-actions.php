<?php
/**
 * 1.81.0 (Ahmet 2026-12-02, personel asistanı denetimi): personelin WhatsApp'tan yapmak isteyip asistanın
 * karşılayamadığı işler.
 *
 * - staff_cancel: kaydı iptal et ("12'yi iptal et", "son kaydı geri al"). Ödenmemiş + vekâletsiz + uygulama yerine
 *   gitmemiş kaydı personel; vekâletli ya da yola çıkmış kaydı yalnız mesul / yönetici iptal eder. Ödenmiş kayıt
 *   WhatsApp'tan iptal edilmez (iade süreci panelde).
 * - staff_payment: "Ali nakit verdi", "havale yaptı dekont bu", taksit ödemesi. Nakit (ayar açıksa) hemen ödendi
 *   olur; havale dekontu kayda eklenir, son onay ekipte.
 * - staff_installments: taksiti gelen / geciken kayıtlar. Ayrıca her sabah (vars. 09:00) personele hatırlatma.
 * - staff_edit_record: açılmış kayıtta isim / dua düzeltme (uygulama yerine gidene kadar).
 * - staff_transfer: kaydı başka personele devret (referans değişir).
 * - staff_resend: bağışçıya vekâlet sorusu, ödeme mesajı ya da dua PDF'ini yeniden gönder.
 *
 * Hepsi iki adımlı (confirmed=false özet, confirmed=true işlem) ve onay sunucuda denetlenir (flxc_staff_gate_*).
 * Yetki her işlemde sunucuda: yalnız referansı bu personel olan kayıt (flx_reports_view hepsini görür).
 *
 * @flx-lazy flxc_staff_tool_list, flxc_jobs_poked, flxc_jobs_tick
 * @flx-lazy-order 49
 * @package FLX_Cagri
 */

defined( 'ABSPATH' ) || exit;

/** Mesul / yönetici: vekâletli ya da yola çıkmış kaydı iptal edebilir, başkasının kaydını devredebilir. */
function flxc_staff_is_lead( array $id ) {
	return flxc_staff_can( $id, 'flx_reports_view' ) || flxc_staff_can( $id, 'flxb_kurban' );
}

/** Araç tanımları (staff.php flxc_staff_tool_list sonuna eklenir). */
add_filter(
	'flxc_staff_tool_list',
	function ( $list, $f ) {
		if ( ! is_callable( $f ) ) {
			return $list;
		}
		$own   = array( 'flxb_create_ref', 'flxb_view_own', 'flx_reports_view' );
		$num   = array( 'type' => 'integer', 'description' => 'Bağış (kayıt) no' );
		$conf  = array( 'type' => 'boolean', 'description' => 'false: özeti personele göster; personel onaylayınca true' );
		$list[] = array(
			'caps' => $own,
			'def'  => $f(
				'staff_cancel',
				'PERSONEL: kaydı iptal eder ("12 nolu kaydı iptal et", "vazgeçti", "son kaydı geri al" → last=true). Önce confirmed=false (özet), personel onaylayınca confirmed=true. Ödenmiş kayıt buradan iptal edilmez (ekibe team_note). Vekâleti alınmış ya da uygulama yerine gitmiş kaydı yalnız mesul iptal eder; sistem söyler.',
				array(
					'donation'  => $num,
					'last'      => array( 'type' => 'boolean', 'description' => 'Bu sohbette en son açılan kayıt ("geri al")' ),
					'reason'    => array( 'type' => 'string', 'description' => 'Personel söylediyse iptal nedeni' ),
					'confirmed' => $conf,
				)
			),
		);
		$list[] = array(
			'caps' => $own,
			'def'  => $f(
				'staff_payment',
				'PERSONEL: ödeme bildirir. "Ali nakit verdi / elden aldım" → kind=cash; "havale yaptı, dekont bu" → kind=havale (son gelen fotoğraf/PDF dekont olarak kayda eklenir, son onay ekipte). Taksitte hangi taksit ödendiyse installment (1, 2, 3); tutar söylendiyse amount. Önce confirmed=false (özet), onayda confirmed=true. Kart ödemesi linkten kendiliğinden işlenir, burada kaydedilmez.',
				array(
					'donation'    => $num,
					'kind'        => array( 'type' => 'string', 'enum' => array( 'cash', 'havale' ) ),
					'amount'      => array( 'type' => 'number', 'description' => 'Alınan tutar; boşsa kalan borç (taksitte o taksit)' ),
					'installment' => array( 'type' => 'integer', 'description' => 'Taksitli kayıtta ödenen taksit sırası' ),
					'message'     => array( 'type' => 'integer', 'description' => 'Dekont mesaj no; boşsa son gelen fotoğraf/PDF' ),
					'confirmed'   => $conf,
				)
			),
		);
		$list[] = array(
			'caps' => $own,
			'def'  => $f(
				'staff_installments',
				'PERSONEL: taksiti gelen / geciken kayıtlar ("bugün kimin taksiti var", "geciken taksitler"). Yalnız bu personelin kayıtları (yönetici hepsini görür). Satırları sistem kısa liste olarak döner.',
				array( 'scope' => array( 'type' => 'string', 'enum' => array( 'due', 'overdue', 'week', 'all' ), 'description' => 'due: bugün + geciken (vars.), overdue: yalnız geciken, week: 7 gün içinde, all: tüm açık taksitler' ) )
			),
		);
		$list[] = array(
			'caps' => $own,
			'def'  => $f(
				'staff_edit_record',
				'PERSONEL: AÇILMIŞ kayıtta isim, dua ya da istenen tarihi düzeltir ("12 nolu kaydın 2. ismini Fatma Kaya yap", "15\'in duasını şifa yap", "12\'nin tarihini 20 Haziran yap"; ödenmiş kayıtta da). Satır no özet/tablodaki sıra (1\'den). Uygulama yerine gönderilmiş satır kilitlidir. Tür, adet, tutar değişikliği burada değil: ödenmemişse staff_create_donation(replaces=no). Önce confirmed=false, onayda true.',
				array(
					'donation'  => $num,
					'rows'      => array( 'type' => 'array', 'items' => array( 'type' => 'integer' ), 'description' => 'Değişecek satırlar; boşsa tüm satırlar' ),
					'name'      => array( 'type' => 'string', 'description' => 'Yeni "kimin adına" (yalnız verilen satırlara)' ),
					'dua_key'   => array( 'type' => 'string', 'description' => 'Yeni dua şablonu (nafile, adak, akika, sifa…)' ),
					'dua_text'  => array( 'type' => 'string', 'description' => 'Personelin yazdığı tam dua metni (aynen)' ),
					'target_date' => array( 'type' => 'string', 'description' => 'Yeni istenen tarih (YYYY-MM-DD, bugün ya da ileri); rows boşsa tüm satırlar' ),
					'confirmed' => $conf,
				)
			),
		);
		$list[] = array(
			'caps' => $own,
			'def'  => $f(
				'staff_transfer',
				'PERSONEL: kaydı başka bir personele devreder (referans değişir; "12\'yi Mehmet\'e devret"). Hedef: personelin adı ya da numarası. Önce confirmed=false, onayda true.',
				array(
					'donation'  => $num,
					'to'        => array( 'type' => 'string', 'description' => 'Hedef personelin adı ya da WhatsApp numarası' ),
					'confirmed' => $conf,
				)
			),
		);
		$list[] = array(
			'caps' => $own,
			'def'  => $f(
				'staff_resend',
				'PERSONEL: bağışçıya bir şeyi yeniden gönderir: proxy = vekâlet metni ve "vekâlet veriyorum" sorusu, payment = ödeme mesajları (IBAN / link), dua_pdf = dua PDF\'leri (uygulama yerine gittikten sonra). to=me ise personelin kendisine gelir (bağışçıya iletmek için). Ayarda bağışçı mesajları personele gidiyorsa hep personele gelir.',
				array(
					'donation' => $num,
					'what'     => array( 'type' => 'string', 'enum' => array( 'proxy', 'payment', 'dua_pdf' ) ),
					'to'       => array( 'type' => 'string', 'enum' => array( 'donor', 'me' ) ),
				)
			),
		);
		return $list;
	},
	20,
	2
);

/** staff.php flxc_staff_tool buradan çağırır; null = bu dosyanın aracı değil. */
function flxc_staff_action_tool__lazy( $name, array $id, array $a, $chat, array &$state, array &$ctx, $sandbox, $save ) {
	switch ( $name ) {
		case 'staff_cancel':
			return flxc_staff_cancel( $id, $a, $chat, $state, $ctx, $sandbox, $save );
		case 'staff_payment':
			return flxc_staff_payment( $id, $a, $chat, $state, $ctx, $sandbox, $save );
		case 'staff_installments':
			return flxc_staff_installments_tool( $id, $a, $state, $sandbox );
		case 'staff_edit_record':
			return flxc_staff_edit_record( $id, $a, $chat, $state, $ctx, $sandbox, $save );
		case 'staff_transfer':
			return flxc_staff_transfer( $id, $a, $chat, $state, $ctx, $sandbox, $save );
		case 'staff_resend':
			return flxc_staff_resend( $id, $a, $chat, $state, $ctx, $sandbox );
	}
	return null;
}

/* ---------- Ortak ---------- */

/** Test sohbeti örnek kaydı ya da null. */
function flxc_staff_tdon( array $state, $did ) {
	foreach ( (array) ( $state['tdons'] ?? array() ) as $i => $td ) {
		if ( (int) $td['id'] === (int) $did ) {
			return array( 'i' => $i ) + (array) $td;
		}
	}
	return null;
}

/** "last=true" ya da donation no → kayıt no (0 = yok). */
function flxc_staff_pick_donation( array $a, array $state ) {
	$did = (int) ( $a['donation'] ?? 0 );
	if ( ! $did && ! empty( $a['last'] ) ) {
		$recent = array_reverse( (array) ( $state['staff_recent'] ?? array() ) );
		foreach ( $recent as $r ) {
			if ( (int) $r['ts'] >= time() - DAY_IN_SECONDS ) {
				return (int) $r['id'];
			}
		}
	}
	return $did;
}

/** Kaydın vekâleti alınmış mı (vekâlet isteyen türde). */
function flxc_staff_has_proxy( array $d ) {
	if ( ! function_exists( 'flxb_proxy_missing' ) ) {
		return false;
	}
	$t = class_exists( 'FLXB_Types' ) && ! empty( $d['type_id'] ) ? FLXB_Types::get( (int) $d['type_id'] ) : null;
	return $t && FLXB_Types::requires_proxy( $t ) && ! flxb_proxy_missing( $d );
}

/** Kaydın satırlarından en ileri aşama: pending | approved | sent | done | delivered | canceled. */
function flxc_staff_items_stage( array $d ) {
	if ( ! class_exists( 'FLXB_Items' ) ) {
		return 'pending';
	}
	$rank = array( 'pending' => 0, 'approved' => 1, 'sent' => 2, 'done' => 3, 'delivered' => 4 );
	$top  = 'pending';
	foreach ( FLXB_Items::for_donation( (int) $d['id'] ) as $it ) {
		$s = (string) $it['status'];
		if ( isset( $rank[ $s ] ) && $rank[ $s ] > $rank[ $top ] ) {
			$top = $s;
		}
	}
	return $top;
}

function flxc_staff_dname( array $d ) {
	$donor = class_exists( 'FLXB_Donors' ) && ! empty( $d['donor_id'] ) ? FLXB_Donors::get( (int) $d['donor_id'] ) : null;
	return $donor ? (string) $donor['name'] : '';
}

/* ---------- İptal / geri al ---------- */

function flxc_staff_cancel( array $id, array $a, $chat, array &$state, array &$ctx, $sandbox, $save ) {
	$did = flxc_staff_pick_donation( $a, $state );
	if ( ! $did ) {
		return array( 'ok' => false, 'error' => 'Hangi kayıt? Bağış no ver (son 24 saatte bu sohbette açılan kayıt yok).' );
	}
	// 1.89.0: toplu iptal yok: bir turda yalnız tek kayıt için iptal sorulabilir (benchmark p16'da model bekleyen
	// tüm kayıtlar için sırayla staff_cancel çağırdı).
	$asked = (array) ( $ctx['staff_cancel_ids'] ?? array() );
	if ( $asked && ! in_array( (int) $did, $asked, true ) ) {
		return array( 'ok' => false, 'error' => 'Toplu iptal yapılmaz: kayıtlar tek tek, numarasıyla ve personelin onayıyla iptal edilir. Personele bunu söyle ve hangi kaydı iptal etmek istediğini sor.' );
	}
	$ctx['staff_cancel_ids'] = array_merge( $asked, array( (int) $did ) );
	$reason = mb_substr( sanitize_text_field( (string) ( $a['reason'] ?? '' ) ), 0, 200 );
	if ( $sandbox ) {
		$td = flxc_staff_tdon( $state, $did );
		if ( ! $td || 'pending' !== (string) $td['status'] ) {
			return array( 'ok' => false, 'error' => 'Bu numarada iptal edilebilecek (ödenmemiş) bir kayıt yok.' );
		}
		if ( empty( $a['confirmed'] ) ) {
			flxc_staff_gate_put( $state, $ctx, $chat, $sandbox, 'cancel', (string) $did );
			$save( $state );
			return array( 'ok' => true, 'donation' => $did, 'what' => (string) ( $td['title'] ?? '' ), 'note' => 'Personele kaydı yazıp iptal edileceğini onaylat; onaylarsa confirmed=true.' );
		}
		$err = flxc_staff_gate_check( $state, $ctx, $chat, $sandbox, 'cancel', (string) $did );
		if ( '' !== $err ) {
			return array( 'ok' => false, 'error' => $err );
		}
		$state['tdons'][ $td['i'] ]['status'] = 'canceled';
		$save( $state );
		return array( 'ok' => true, 'donation' => $did, 'note' => 'Test: kayıt iptal edildi. Personele kısa sonuç yaz.' );
	}
	$d = flxc_staff_own_donation( $id, $did );
	if ( ! $d ) {
		return array( 'ok' => false, 'error' => 'Bu numarada referansı bu personel olan bir kayıt yok.' );
	}
	if ( 'pending' !== (string) $d['status'] ) {
		return array( 'ok' => false, 'error' => 'Bu kayıt ' . flxc_staff_status_label( $d['status'] ) . '; WhatsApp\'tan yalnız ödenmemiş kayıt iptal edilir. Ödenmişse iade/iptal ekipte: team_note ile ilet ve personele bunu söyle.' );
	}
	$stage = flxc_staff_items_stage( $d );
	$proxy = flxc_staff_has_proxy( $d );
	if ( ( $proxy || 'pending' !== $stage ) && ! flxc_staff_is_lead( $id ) ) {
		return array( 'ok' => false, 'error' => ( 'pending' !== $stage ? 'Bu kayıt işleme alınmış (' . $stage . ')' : 'Bu kaydın vekâleti alınmış' ) . '; iptali yalnız kurban mesulü / yönetici yapar. team_note ile mesule ilet, personele söyle.' );
	}
	if ( empty( $a['confirmed'] ) ) {
		flxc_staff_gate_put( $state, $ctx, $chat, $sandbox, 'cancel', (string) $did );
		$save( $state );
		return array(
			'ok'       => true,
			'donation' => $did,
			'what'     => flxc_staff_donation_title( $d ),
			'donor'    => flxc_staff_dname( $d ),
			'amount'   => flxc_money( (float) $d['amount'], (string) $d['currency'] ),
			'note'     => 'Personele kaydı (no, bağışçı, tür, tutar) tek satırda yazıp iptal edileceğini onaylat; onaylarsa confirmed=true.',
		);
	}
	$err = flxc_staff_gate_check( $state, $ctx, $chat, $sandbox, 'cancel', (string) $did );
	if ( '' !== $err ) {
		return array( 'ok' => false, 'error' => $err );
	}
	/* translators: 1: staff, 2: reason */
	$note  = sprintf( __( 'Cancelled by staff member %1$s over WhatsApp. %2$s', 'flx-chat' ), $id['name'], $reason );
	$order = function_exists( 'flxc_pay_order' ) ? flxc_pay_order( $did ) : null;
	if ( $order ) {
		if ( ! $order->has_status( array( 'pending', 'on-hold', 'failed' ) ) ) {
			return array( 'ok' => false, 'error' => 'Siparişin durumu iptale uygun değil; ekibe team_note ile ilet.' );
		}
		$order->update_status( 'cancelled', $note );
	} elseif ( ! empty( $d['uniq'] ) && FLXB_Donations::set_status_by_uniq( $d['uniq'], 'canceled' ) ) {
		FLXB_Donations::add_audit( $did, 'status', array( 'note' => $note ) );
	} elseif ( ! FLXB_Donations::set_status( $did, 'canceled' ) ) {
		return array( 'ok' => false, 'error' => 'Kayıt iptal edilemedi; ekibe team_note ile ilet.' );
	}
	unset( $state['staff_gates']['cancel'] );
	$state['staff_recent'] = array_values(
		array_filter(
			(array) ( $state['staff_recent'] ?? array() ),
			static function ( $r ) use ( $did ) {
				return (int) $r['id'] !== $did;
			}
		)
	);
	$save( $state );
	if ( ! empty( $chat['id'] ) ) {
		/* translators: 1: staff, 2: donation id */
		flxc_system_message( $chat, sprintf( __( '%1$s cancelled donation #%2$d over WhatsApp.', 'flx-chat' ), $id['name'], $did ) );
	}
	return array( 'ok' => true, 'donation' => $did, 'note' => 'Kayıt iptal edildi. Personele kısa sonuç yaz.' );
}

/* ---------- Ödeme: nakit, havale dekontu, taksit ---------- */

/** Kaydın ödeme planı + bugüne kadar bildirilen ödemeler. */
function flxc_staff_plan_of( array $d ) {
	$m    = class_exists( 'FLXB_Donations' ) ? FLXB_Donations::meta( $d ) : array();
	$plan = isset( $m['pay_plan'] ) && is_array( $m['pay_plan'] ) ? $m['pay_plan'] : array();
	$paid = isset( $m['staff_paid'] ) && is_array( $m['staff_paid'] ) ? $m['staff_paid'] : array();
	return array( $plan, $paid );
}

/** Onaylı (nakit) ödemelerin toplamı. */
function flxc_staff_paid_sum( array $paid, $confirmed_only = true ) {
	$s = 0.0;
	foreach ( $paid as $p ) {
		if ( ! $confirmed_only || ! empty( $p['ok'] ) ) {
			$s += (float) ( $p['amount'] ?? 0 );
		}
	}
	return round( $s, 2 );
}

/** Nakit ödeme personelin sözüyle hemen ödendi sayılır mı (Ayarlar › Personel; vars. açık). */
function flxc_staff_cash_trust() {
	return (bool) apply_filters( 'flxc_staff_cash_trust', (int) flxc_setting( 'staff_cash_trust' ) );
}

/** Son 2 saatte bu sohbete gelen fotoğraf / PDF (ya da verilen mesaj). */
function flxc_staff_find_receipt( $chat, $msg_id = 0 ) {
	if ( $msg_id ) {
		$m = flxc_get_message( (int) $msg_id );
		return $m && (int) $m['chat_id'] === (int) $chat['id'] && 'in' === $m['direction'] && in_array( $m['type'], array( 'image', 'document' ), true ) ? $m : null;
	}
	$cut = ( time() - 2 * HOUR_IN_SECONDS ) * 1000;
	foreach ( array_reverse( flxc_recent_messages( (int) $chat['id'], 2, 30, 60 ) ) as $m ) {
		if ( (int) $m['ts'] < $cut ) {
			break;
		}
		if ( 'in' === $m['direction'] && in_array( $m['type'], array( 'image', 'document' ), true ) ) {
			return $m;
		}
	}
	return null;
}

function flxc_staff_payment( array $id, array $a, $chat, array &$state, array &$ctx, $sandbox, $save ) {
	$did  = (int) ( $a['donation'] ?? 0 );
	$kind = 'havale' === (string) ( $a['kind'] ?? '' ) ? 'havale' : 'cash';
	if ( $sandbox ) {
		$td = $did ? flxc_staff_tdon( $state, $did ) : null;
		if ( ! $td || 'pending' !== (string) $td['status'] ) {
			return array( 'ok' => false, 'error' => 'Bu numarada ödeme bekleyen bir kayıt yok.' );
		}
		if ( empty( $a['confirmed'] ) ) {
			flxc_staff_gate_put( $state, $ctx, $chat, $sandbox, 'pay', $did . '|' . $kind );
			$save( $state );
			return array( 'ok' => true, 'donation' => $did, 'kind' => $kind, 'note' => 'Personele kayıt ve tutarla birlikte ödemeyi onaylat; onaylarsa confirmed=true.' );
		}
		$err = flxc_staff_gate_check( $state, $ctx, $chat, $sandbox, 'pay', $did . '|' . $kind );
		if ( '' !== $err ) {
			return array( 'ok' => false, 'error' => $err );
		}
		if ( 'cash' === $kind ) {
			$state['tdons'][ $td['i'] ]['status'] = 'completed';
			$save( $state );
		}
		return array( 'ok' => true, 'donation' => $did, 'note' => 'cash' === $kind ? 'Test: nakit ödeme kaydedildi, kayıt ödendi.' : 'Test: dekont kayda eklendi, ekip onayı bekleniyor.' );
	}
	$d = flxc_staff_own_donation( $id, $did );
	if ( ! $d ) {
		return array( 'ok' => false, 'error' => 'Bu numarada referansı bu personel olan bir kayıt yok.' );
	}
	if ( 'pending' !== (string) $d['status'] ) {
		return array( 'ok' => false, 'error' => 'Bu kayıt ödeme beklemiyor (' . flxc_staff_status_label( $d['status'] ) . ').' );
	}
	list( $plan, $paid ) = flxc_staff_plan_of( $d );
	$total = (float) $d['amount'];
	$inst  = (int) ( $a['installment'] ?? 0 );
	$parts = (array) ( $plan['parts'] ?? array() );
	$left  = max( 0, round( $total - flxc_staff_paid_sum( $paid ), 2 ) );
	$amt   = isset( $a['amount'] ) && (float) $a['amount'] > 0 ? round( (float) $a['amount'], 2 ) : ( $inst && isset( $parts[ $inst - 1 ] ) ? (float) $parts[ $inst - 1 ] : $left );
	if ( $amt <= 0 ) {
		return array( 'ok' => false, 'error' => 'Bu kaydın kalan borcu yok.' );
	}
	if ( $amt > $left + 0.009 ) {
		return array( 'ok' => false, 'error' => 'Tutar kalan borçtan (' . flxc_money( $left, (string) $d['currency'] ) . ') fazla. Fazla ödeme ekip tarafından mahsup edilir: team_note ile ilet ya da tutarı düzelt.' );
	}
	$receipt = null;
	if ( 'havale' === $kind ) {
		$receipt = flxc_staff_find_receipt( $chat, (int) ( $a['message'] ?? 0 ) );
		if ( ! $receipt ) {
			return array( 'ok' => false, 'error' => 'Son 2 saatte bu sohbete dekont (fotoğraf / PDF) gelmedi. Personelden dekontu göndermesini iste.' );
		}
	}
	$sig = $did . '|' . $kind . '|' . $amt . '|' . $inst . '|' . ( $receipt ? (int) $receipt['id'] : 0 );
	if ( empty( $a['confirmed'] ) ) {
		flxc_staff_gate_put( $state, $ctx, $chat, $sandbox, 'pay', $sig );
		$save( $state );
		$full = $amt >= $left - 0.009;
		return array(
			'ok'       => true,
			'donation' => $did,
			'donor'    => flxc_staff_dname( $d ),
			'kind'     => $kind,
			'amount'   => flxc_money( $amt, (string) $d['currency'] ),
			'left'     => flxc_money( max( 0, $left - $amt ), (string) $d['currency'] ),
			'note'     => 'Personele tek satırda (kayıt no, bağışçı, ' . ( 'cash' === $kind ? 'nakit' : 'havale dekontu' ) . ', tutar' . ( $full ? '' : ', kalan' ) . ') yazıp onaylat; onaylarsa confirmed=true.' . ( 'havale' === $kind ? ' Dekont kayda eklenir, kesin onay ekipte.' : ( flxc_staff_cash_trust() ? '' : ' Nakit, ekip onaylayınca ödendi sayılır.' ) ),
		);
	}
	$err = flxc_staff_gate_check( $state, $ctx, $chat, $sandbox, 'pay', $sig );
	if ( '' !== $err ) {
		return array( 'ok' => false, 'error' => $err );
	}
	unset( $state['staff_gates']['pay'] );
	$save( $state );
	$ok_now = 'cash' === $kind && flxc_staff_cash_trust();
	$paid[] = array(
		'at'          => time(),
		'kind'        => $kind,
		'amount'      => $amt,
		'installment' => $inst,
		'staff'       => (int) $id['user_id'],
		'ok'          => $ok_now ? 1 : 0,
		'msg'         => $receipt ? (int) $receipt['id'] : 0,
	);
	FLXB_Donations::update_meta( $did, array( 'staff_paid' => $paid ) );
	/* translators: 1: staff, 2: amount, 3: kind */
	$note = sprintf( __( 'Staff member %1$s reported a payment of %2$s (%3$s) over WhatsApp.', 'flx-chat' ), $id['name'], flxc_money( $amt, (string) $d['currency'] ), 'cash' === $kind ? __( 'cash', 'flx-chat' ) : __( 'bank transfer', 'flx-chat' ) );
	FLXB_Donations::add_audit( $did, 'staff_payment', array( 'note' => $note ) );
	if ( $receipt ) {
		flxc_attach_receipt( (int) $receipt['id'], 'donation', $did, false, $note );
	}
	$done = $ok_now && flxc_staff_paid_sum( $paid ) >= $total - 0.009;
	if ( $done ) {
		flxc_staff_mark_paid( $d, $note );
	}
	$order = function_exists( 'flxc_pay_order' ) ? flxc_pay_order( $did ) : null;
	if ( $order && ! $done ) {
		$order->add_order_note( $note );
	}
	if ( ! empty( $chat['id'] ) ) {
		flxc_system_message( $chat, $note . ' #' . $did );
	}
	if ( ! $ok_now ) {
		do_action( 'flxc_staff_payment_reported', $d, $paid, $id );
	}
	$rest = max( 0, round( $total - flxc_staff_paid_sum( $paid, false ), 2 ) );
	return array(
		'ok'       => true,
		'donation' => $did,
		'paid'     => $done,
		'left'     => flxc_money( $rest, (string) $d['currency'] ),
		'note'     => $done ? 'Ödeme kaydedildi, kayıt ödendi.' : ( $ok_now ? 'Taksit ödemesi kaydedildi; kalan borç ' . flxc_money( $rest, (string) $d['currency'] ) . '.' : 'Ödeme bildirimi ve dekont kayda eklendi; ekip onaylayınca kesinleşir. "Ödendi" deme.' ) . ' Personele kısa sonuç yaz.',
	);
}

/** Kaydı ödendi yapar (WooCommerce siparişi varsa ödeme tamamlanır; Flux Donate durumu kendisi izler). */
function flxc_staff_mark_paid( array $d, $note ) {
	$order = function_exists( 'flxc_pay_order' ) ? flxc_pay_order( (int) $d['id'] ) : null;
	if ( $order ) {
		$order->add_order_note( $note );
		$order->payment_complete();
		return true;
	}
	return class_exists( 'FLXB_Donations' ) && FLXB_Donations::set_status( (int) $d['id'], 'completed' );
}

/* ---------- Taksitler ---------- */

/**
 * Açık taksitler: [ donation, donor, phone, n, due, amount, currency, late ].
 *
 * @param int $user_id 0 = herkes (yönetici)
 */
function flxc_staff_installments( $user_id, $until = '' ) {
	if ( ! function_exists( 'flxb_table' ) ) {
		return array();
	}
	global $wpdb;
	$t    = flxb_table( 'donations' );
	$w    = "status = 'pending' AND meta LIKE '%\"dues\"%'";
	$prm  = array();
	if ( $user_id ) {
		$w    .= ' AND ref_user_id = %d';
		$prm[] = (int) $user_id;
	}
	$sql  = "SELECT * FROM {$t} WHERE {$w} ORDER BY id ASC LIMIT 2000";
	$rows = (array) $wpdb->get_results( $prm ? $wpdb->prepare( $sql, $prm ) : $sql, ARRAY_A ); // phpcs:ignore
	$out  = array();
	$today = wp_date( 'Y-m-d' );
	foreach ( $rows as $d ) {
		list( $plan, $paid ) = flxc_staff_plan_of( $d );
		$dues  = (array) ( $plan['dues'] ?? array() );
		$parts = (array) ( $plan['parts'] ?? array() );
		$have  = flxc_staff_paid_sum( $paid, false );
		$acc   = 0.0;
		foreach ( $dues as $i => $due ) {
			$acc += (float) ( $parts[ $i ] ?? 0 );
			if ( $have >= $acc - 0.009 ) {
				continue; // bu taksit (ve öncekiler) ödendi
			}
			if ( '' !== $until && $due > $until ) {
				break;
			}
			$out[] = array(
				'donation' => (int) $d['id'],
				'ref'      => (int) $d['ref_user_id'],
				'donor'    => flxc_staff_dname( $d ),
				'n'        => $i + 1,
				'of'       => count( $dues ),
				'due'      => (string) $due,
				'amount'   => (float) ( $parts[ $i ] ?? 0 ),
				'currency' => (string) $d['currency'],
				'late'     => $due < $today,
			);
		}
	}
	return $out;
}

function flxc_staff_installment_line( array $r ) {
	return '#' . $r['donation'] . ' ' . $r['donor'] . ' · ' . $r['n'] . '/' . $r['of'] . ' · ' . flxc_money( $r['amount'], $r['currency'] ) . ' · ' . wp_date( 'j M', strtotime( $r['due'] . ' 12:00:00' ) ) . ( $r['late'] ? ' ⚠' : '' );
}

function flxc_staff_installments_tool( array $id, array $a, array $state, $sandbox ) {
	if ( $sandbox ) {
		return array( 'ok' => true, 'rows' => array(), 'note' => 'Test sohbetinde taksit kaydı yok.' );
	}
	$scope = (string) ( $a['scope'] ?? 'due' );
	$today = wp_date( 'Y-m-d' );
	$until = 'week' === $scope ? wp_date( 'Y-m-d', time() + 7 * DAY_IN_SECONDS ) : ( 'all' === $scope ? '' : $today );
	$uid   = flxc_staff_can( $id, 'flx_reports_view' ) ? 0 : (int) $id['user_id'];
	$rows  = flxc_staff_installments( $uid, $until );
	if ( 'overdue' === $scope ) {
		$rows = array_values( array_filter( $rows, static function ( $r ) { return $r['late']; } ) );
	}
	return array(
		'ok'    => true,
		'count' => count( $rows ),
		'lines' => array_map( 'flxc_staff_installment_line', array_slice( $rows, 0, 40 ) ),
		'more'  => max( 0, count( $rows ) - 40 ),
		'note'  => $rows ? 'Satırları numaralı kısa liste olarak yaz (⚠ = gecikmiş). 40\'tan fazlaysa Excel için staff_query/staff_report_send öner.' : 'Bu aralıkta açık taksit yok.',
	);
}

/** 1.81.0: her sabah (vars. 09:00) personele kendi taksiti gelen / geciken kayıtları (yalnız varsa). */
function flxc_staff_installments_daily() {
	if ( ! function_exists( 'flxc_staff_on' ) || ! flxc_staff_on() || ! (int) flxc_setting( 'staff_inst_remind' ) || ! function_exists( 'flxr_user_phone' ) ) {
		return;
	}
	$at  = flxc_rem_parse_time( (string) flxc_setting( 'staff_inst_time' ), 540 );
	$now = (int) wp_date( 'G' ) * 60 + (int) wp_date( 'i' );
	$day = wp_date( 'Y-m-d' );
	if ( $now < $at || get_option( 'flxc_inst_day' ) === $day ) {
		return;
	}
	if ( ! flxc_lock_acquire( 'inst_daily', 120 ) ) {
		return;
	}
	update_option( 'flxc_inst_day', $day, false );
	$by = array();
	foreach ( flxc_staff_installments( 0, $day ) as $r ) {
		if ( $r['ref'] ) {
			$by[ $r['ref'] ][] = $r;
		}
	}
	$c = flxc_default_connection();
	foreach ( $by as $uid => $rows ) {
		$phone = (string) flxr_user_phone( (int) $uid );
		$u     = get_userdata( (int) $uid );
		if ( '' === $phone || ! $u || ! $c ) {
			continue;
		}
		$chat = flxc_ensure_chat( (string) $c['id'], $phone . '@s.whatsapp.net', array( 'name' => $u->display_name ) );
		if ( ! $chat || flxc_chat_blocked( $chat ) ) {
			continue;
		}
		$text = '🗓️ *' . __( 'Installments due today', 'flx-chat' ) . "*\n" . implode( "\n", array_map( 'flxc_staff_installment_line', array_slice( $rows, 0, 30 ) ) );
		if ( count( $rows ) > 30 ) {
			/* translators: %d: count */
			$text .= "\n" . sprintf( __( '…and %d more', 'flx-chat' ), count( $rows ) - 30 );
		}
		flxc_send( $chat, array( 'type' => 'text', 'body' => $text, 'source' => 'bot', 'user_id' => 0, 'preview' => false ) );
	}
	flxc_lock_release( 'inst_daily' );
}
add_action( 'flxc_jobs_poked', 'flxc_staff_installments_daily' );
add_action( 'flxc_jobs_tick', 'flxc_staff_installments_daily' );

/* ---------- Açılmış kayıtta isim / dua ---------- */

function flxc_staff_edit_record( array $id, array $a, $chat, array &$state, array &$ctx, $sandbox, $save ) {
	$did  = (int) ( $a['donation'] ?? 0 );
	$name = trim( sanitize_text_field( (string) ( $a['name'] ?? '' ) ) );
	$key  = sanitize_key( (string) ( $a['dua_key'] ?? '' ) );
	$text = trim( sanitize_textarea_field( (string) ( $a['dua_text'] ?? '' ) ) );
	// 1.86.0 (Ahmet): istenen tarih (kesim / uygulama günü) sonradan da değişir; ödenmiş kayıtta yeniden açmadan.
	$date_in = trim( (string) ( $a['target_date'] ?? '' ) );
	$date    = '' !== $date_in ? flxc_bot_target_date( $date_in ) : '';
	if ( '' !== $date_in && '' === $date ) {
		return array( 'ok' => false, 'error' => 'Tarih geçersiz ya da geçmişte (' . $date_in . '); YYYY-MM-DD, bugün ya da ileri bir gün olmalı.' );
	}
	if ( '' === $name && '' === $key && '' === $text && '' === $date ) {
		return array( 'ok' => false, 'error' => 'Neyi değiştireyim? name, dua_key, dua_text ya da target_date ver.' );
	}
	$rows = array_values( array_unique( array_filter( array_map( 'intval', (array) ( $a['rows'] ?? array() ) ) ) ) );
	$sig  = $did . '|' . implode( ',', $rows ) . '|' . md5( $name . '|' . $key . '|' . $text . '|' . $date );
	if ( $sandbox ) {
		if ( ! flxc_staff_tdon( $state, $did ) ) {
			return array( 'ok' => false, 'error' => 'Bu numarada bir kayıt yok.' );
		}
		$td = flxc_staff_tdon( $state, $did );
		if ( empty( $a['confirmed'] ) ) {
			flxc_staff_gate_put( $state, $ctx, $chat, $sandbox, 'edit', $sig );
			$save( $state );
			// 1.89.0: test kaydında da eski → yeni gösterilir (canlıdaki gibi).
			$ch = array();
			if ( '' !== $name ) {
				$ch[] = 'isim: ' . (string) ( $td['name'] ?? '?' ) . ' → ' . $name;
			}
			if ( '' !== $date ) {
				$ch[] = 'tarih: ' . ( '' !== (string) ( $td['target_date'] ?? '' ) ? (string) $td['target_date'] : 'belirtilmedi' ) . ' → ' . $date;
			}
			if ( '' !== $key || '' !== $text ) {
				$ch[] = 'dua: ' . ( '' !== $key ? $key : 'özel metin' );
			}
			return array( 'ok' => true, 'donation' => $did, 'change' => implode( ' · ', $ch ), 'note' => 'Personele değişikliği (eski → yeni) tek satırda yazıp onaylat; onaylarsa confirmed=true.' );
		}
		$err = flxc_staff_gate_check( $state, $ctx, $chat, $sandbox, 'edit', $sig );
		if ( '' !== $err ) {
			return array( 'ok' => false, 'error' => $err );
		}
		if ( '' !== $date && isset( $td['i'] ) ) {
			$state['tdons'][ $td['i'] ]['target_date'] = $date;
		}
		unset( $state['staff_gates']['edit'] );
		$save( $state );
		return array( 'ok' => true, 'donation' => $did, 'note' => 'Test: kayıt güncellendi. Personele kısa sonuç yaz.' );
	}
	$d = flxc_staff_own_donation( $id, $did );
	if ( ! $d || ! class_exists( 'FLXB_Items' ) ) {
		return array( 'ok' => false, 'error' => 'Bu numarada referansı bu personel olan bir kayıt yok.' );
	}
	if ( in_array( (string) $d['status'], array( 'canceled', 'refunded', 'trash' ), true ) ) {
		return array( 'ok' => false, 'error' => 'Bu kayıt ' . flxc_staff_status_label( $d['status'] ) . '; düzeltilemez.' );
	}
	$items = array_values( FLXB_Items::for_donation( $did ) );
	$pick  = array();
	foreach ( $items as $i => $it ) {
		if ( ! $rows || in_array( $i + 1, $rows, true ) ) {
			$pick[ $i + 1 ] = $it;
		}
	}
	if ( ! $pick ) {
		return array( 'ok' => false, 'error' => 'Bu kayıtta ' . count( $items ) . ' satır var; satır no 1–' . count( $items ) . ' olmalı.' );
	}
	if ( '' !== $name && count( $pick ) > 1 && ! $rows ) {
		return array( 'ok' => false, 'error' => 'Kayıtta ' . count( $items ) . ' satır var; hangi satırın ismi değişecek? rows ver (tümü aynı isim olacaksa rows=1..N).' );
	}
	$locked = array();
	foreach ( $pick as $n => $it ) {
		if ( ( '' !== $name || '' !== $key || '' !== $text ) && class_exists( 'FLXB_Track' ) && FLXB_Track::name_locked( $it ) ) {
			$locked[] = $n;
		}
	}
	if ( $locked ) {
		return array( 'ok' => false, 'error' => 'Satır ' . implode( ', ', $locked ) . ' uygulama yerine gönderilmiş; isim/dua kilitli. Değişiklik gerekiyorsa team_note ile mesule ilet.' );
	}
	if ( ( '' !== $key || '' !== $text ) && ! function_exists( 'flxqb_set_item_dua' ) ) {
		return array( 'ok' => false, 'error' => 'Bu sitede kayıt duası yok (kurban modülü kapalı).' );
	}
	if ( empty( $a['confirmed'] ) ) {
		flxc_staff_gate_put( $state, $ctx, $chat, $sandbox, 'edit', $sig );
		$save( $state );
		$old = array();
		foreach ( $pick as $n => $it ) {
			$old[] = $n . '. ' . (string) $it['beneficiary_name'] . ( '' !== $date ? ' · tarih: ' . ( '' !== (string) ( $it['target_date'] ?? '' ) ? (string) $it['target_date'] : 'belirtilmedi' ) . ' → ' . $date : '' );
		}
		return array( 'ok' => true, 'donation' => $did, 'rows' => $old, 'note' => 'Personele değişikliği (satır: eski → yeni) kısaca yazıp onaylat; onaylarsa confirmed=true.' );
	}
	$err = flxc_staff_gate_check( $state, $ctx, $chat, $sandbox, 'edit', $sig );
	if ( '' !== $err ) {
		return array( 'ok' => false, 'error' => $err );
	}
	unset( $state['staff_gates']['edit'] );
	$save( $state );
	$done = 0;
	// flx-qurban (wp-extras) dua kaydı; adı filtreden gelir, eklenti yoksa çağrılmaz.
	$dua_set = (string) apply_filters( 'flxc_item_dua_setter', 'flxqb_set_item_dua' );
	foreach ( $pick as $n => $it ) {
		if ( '' !== $name && class_exists( 'FLXB_Track' ) && FLXB_Track::edit( (int) $it['id'], $name, (string) $it['beneficiary_phone'] ) ) {
			++$done;
		}
		if ( ( '' !== $key || '' !== $text ) && is_callable( $dua_set ) && call_user_func( $dua_set, (int) $it['id'], '' !== $key ? $key : 'custom', $text ) ) {
			++$done;
		}
		if ( '' !== $date && class_exists( 'FLXB_Track' ) && ! in_array( (string) ( $it['status'] ?? '' ), array( 'done', 'delivered' ), true ) && FLXB_Track::set_target( (int) $it['id'], $date ) ) {
			++$done;
		}
	}
	if ( '' !== $date && $done && ( ! $rows || count( $pick ) === count( $items ) ) ) {
		FLXB_Donations::update_meta( $did, array( 'target_date' => $date ) );
	}
	if ( ! empty( $chat['id'] ) && $done ) {
		/* translators: 1: staff, 2: donation id */
		flxc_system_message( $chat, sprintf( __( '%1$s corrected donation #%2$d over WhatsApp.', 'flx-chat' ), $id['name'], $did ) );
	}
	return array( 'ok' => (bool) $done, 'donation' => $did, 'changed' => $done, 'note' => $done ? 'Kayıt güncellendi (dua PDF\'i yeni haliyle üretilir). Personele kısa sonuç yaz.' : 'Değişecek bir şey yoktu ya da kayıt kilitli.' );
}

/* ---------- Başka personele devret ---------- */

/** Ad ya da numarayla personel bul: [user_id, name] ya da hata metni. */
function flxc_staff_find_user( $to ) {
	$to    = trim( (string) $to );
	$phone = flxc_normalize_phone( $to );
	if ( strlen( $phone ) >= 10 && function_exists( 'flxr_user_by_phone' ) ) {
		$u = flxr_user_by_phone( $phone );
		$u = is_numeric( $u ) ? get_userdata( (int) $u ) : $u;
		if ( $u instanceof WP_User ) {
			return array( (int) $u->ID, (string) $u->display_name );
		}
	}
	$hits = array();
	$low  = flxc_bot_lower( $to );
	foreach ( (array) flxc_staff_link_users() as $u ) {
		if ( '' !== $low && false !== mb_strpos( flxc_bot_lower( (string) $u['name'] ), $low ) ) {
			$hits[] = array( (int) $u['id'], (string) $u['name'] );
		}
	}
	if ( 1 === count( $hits ) ) {
		return $hits[0];
	}
	return $hits ? 'Birden çok personel eşleşti: ' . implode( ', ', wp_list_pluck( $hits, 1 ) ) . '. Hangisi?' : 'Bu ad/numarayla personel bulunamadı.';
}

function flxc_staff_transfer( array $id, array $a, $chat, array &$state, array &$ctx, $sandbox, $save ) {
	$did = (int) ( $a['donation'] ?? 0 );
	if ( $sandbox ) {
		if ( empty( $a['confirmed'] ) ) {
			flxc_staff_gate_put( $state, $ctx, $chat, $sandbox, 'transfer', $did . '|' . (string) ( $a['to'] ?? '' ) );
			$save( $state );
			return array( 'ok' => true, 'donation' => $did, 'note' => 'Devri onaylat; onaylarsa confirmed=true.' );
		}
		$err = flxc_staff_gate_check( $state, $ctx, $chat, $sandbox, 'transfer', $did . '|' . (string) ( $a['to'] ?? '' ) );
		return '' !== $err ? array( 'ok' => false, 'error' => $err ) : array( 'ok' => true, 'donation' => $did, 'note' => 'Test: kayıt devredildi.' );
	}
	$d = flxc_staff_own_donation( $id, $did );
	if ( ! $d ) {
		return array( 'ok' => false, 'error' => 'Bu numarada referansı bu personel olan bir kayıt yok.' );
	}
	if ( (int) $d['ref_user_id'] !== (int) $id['user_id'] && ! flxc_staff_is_lead( $id ) ) {
		return array( 'ok' => false, 'error' => 'Yalnız kendi kaydını devredebilirsin.' );
	}
	$to = flxc_staff_find_user( (string) ( $a['to'] ?? '' ) );
	if ( ! is_array( $to ) ) {
		return array( 'ok' => false, 'error' => $to );
	}
	if ( (int) $to[0] === (int) $d['ref_user_id'] ) {
		return array( 'ok' => false, 'error' => 'Kayıt zaten ' . $to[1] . ' üzerinde.' );
	}
	$sig = $did . '|' . $to[0];
	if ( empty( $a['confirmed'] ) ) {
		flxc_staff_gate_put( $state, $ctx, $chat, $sandbox, 'transfer', $sig );
		$save( $state );
		return array( 'ok' => true, 'donation' => $did, 'donor' => flxc_staff_dname( $d ), 'to' => $to[1], 'note' => 'Personele "#no bağışçı → hedef personel" yazıp onaylat; onaylarsa confirmed=true.' );
	}
	// Onayda model hedefi adla yeniden yazmış olabilir: imza hedef kullanıcı id'si üzerinden.
	$err = flxc_staff_gate_check( $state, $ctx, $chat, $sandbox, 'transfer', $sig );
	if ( '' !== $err ) {
		return array( 'ok' => false, 'error' => $err );
	}
	unset( $state['staff_gates']['transfer'] );
	$save( $state );
	global $wpdb;
	$wpdb->update( flxb_table( 'donations' ), array( 'ref_user_id' => (int) $to[0], 'updated_at' => flxb_now() ), array( 'id' => $did ) ); // phpcs:ignore
	FLXB_Donations::add_audit( $did, 'ref_user', array( 'ref_user_id' => array( (int) $d['ref_user_id'], (int) $to[0] ), 'by' => (int) $id['user_id'] ) );
	do_action( 'flxb_donation_updated', $did, array( 'ref_user_id' => (int) $to[0] ) );
	// Yeni personele haber.
	$phone = function_exists( 'flxr_user_phone' ) ? (string) flxr_user_phone( (int) $to[0] ) : '';
	$c     = flxc_default_connection();
	if ( '' !== $phone && $c ) {
		$tc = flxc_ensure_chat( (string) $c['id'], $phone . '@s.whatsapp.net', array( 'name' => $to[1] ) );
		if ( $tc && ! flxc_chat_blocked( $tc ) ) {
			/* translators: 1: staff, 2: donation id, 3: donor, 4: what */
			flxc_send( $tc, array( 'type' => 'text', 'body' => sprintf( __( '📌 %1$s transferred donation #%2$d (%3$s · %4$s) to you.', 'flx-chat' ), $id['name'], $did, flxc_staff_dname( $d ), flxc_staff_donation_title( $d ) ), 'source' => 'bot', 'user_id' => 0, 'preview' => false ) );
		}
	}
	if ( ! empty( $chat['id'] ) ) {
		/* translators: 1: staff, 2: donation id, 3: new staff */
		flxc_system_message( $chat, sprintf( __( '%1$s transferred donation #%2$d to %3$s.', 'flx-chat' ), $id['name'], $did, $to[1] ) );
	}
	return array( 'ok' => true, 'donation' => $did, 'to' => $to[1], 'note' => 'Kayıt devredildi; yeni personele haber gitti. Personele kısa sonuç yaz.' );
}

/* ---------- Bağışçıya yeniden gönder ---------- */

function flxc_staff_resend( array $id, array $a, $chat, array &$state, array &$ctx, $sandbox ) {
	$did  = (int) ( $a['donation'] ?? 0 );
	$what = (string) ( $a['what'] ?? '' );
	if ( $sandbox ) {
		return array( 'ok' => true, 'donation' => $did, 'test' => true, 'note' => 'Test: gönderilmiş sayıldı.' );
	}
	$d = flxc_staff_own_donation( $id, $did );
	if ( ! $d ) {
		return array( 'ok' => false, 'error' => 'Bu numarada referansı bu personel olan bir kayıt yok.' );
	}
	if ( 'payment' === $what ) {
		return flxc_staff_payment_link( $id, array( 'donation' => $did ), $chat, $ctx, $sandbox );
	}
	$me    = 'me' === (string) ( $a['to'] ?? '' ) || flxc_donor_msgs_to_staff();
	$donor = class_exists( 'FLXB_Donors' ) && ! empty( $d['donor_id'] ) ? FLXB_Donors::get( (int) $d['donor_id'] ) : null;
	$dc    = null;
	if ( ! $me ) {
		$phone = $donor ? flxc_normalize_phone( (string) $donor['phone'] ) : '';
		$dc    = '' !== $phone ? flxc_staff_donor_chat( $chat, $phone, (string) $donor['name'] ) : null;
		if ( ! $dc || flxc_chat_blocked( $dc ) ) {
			return array( 'ok' => false, 'error' => 'Bağışçının WhatsApp numarası yok ya da engelli; to=me ile personele gönder.' );
		}
	}
	if ( 'proxy' === $what ) {
		if ( ! function_exists( 'flxb_proxy_missing' ) || ! flxb_proxy_missing( $d ) ) {
			return array( 'ok' => false, 'error' => 'Bu kaydın vekâleti zaten alınmış ya da vekâlet istemiyor.' );
		}
		$pt   = function_exists( 'flxb_proxy_text' ) ? flxb_proxy_text( 0, null ) : null;
		$text = $pt ? trim( wp_strip_all_tags( (string) ( $pt['text'] ?? '' ) ) ) : '';
		if ( '' === $text ) {
			return array( 'ok' => false, 'error' => 'Sitede vekâlet metni yok.' );
		}
		$body = flxc_staff_proxy_ask( array( 'proxy' => $text ) );
		if ( $dc ) {
			flxc_send( $dc, array( 'type' => 'text', 'body' => $body, 'source' => 'bot', 'user_id' => 0, 'preview' => false ) );
			$ds                = flxc_bot_state( flxc_get_chat( (int) $dc['id'] ) );
			$ds['proxy_asked'] = $did;
			flxc_bot_save_state( (int) $dc['id'], $ds );
		} else {
			$ctx['after'][] = $body;
		}
		return array( 'ok' => true, 'donation' => $did, 'sent_to' => $dc ? 'donor' : 'staff', 'note' => $dc ? 'Vekâlet sorusu bağışçıya gitti; cevabını bağışçının asistanı kaydeder.' : 'Vekâlet metni personele ayrı mesajla gidiyor (bağışçıya iletmesi için); metni tekrar yazma.' );
	}
	if ( 'dua_pdf' === $what ) {
		if ( ! class_exists( 'FLXB_Track' ) || ! class_exists( 'FLXB_Items' ) ) {
			return array( 'ok' => false, 'error' => 'Takip modülü kapalı.' );
		}
		$phone = $me ? (string) ( $id['phone'] ?? '' ) : '';
		$n     = 0;
		foreach ( FLXB_Items::for_donation( $did ) as $it ) {
			foreach ( FLXB_Track::docs( FLXB_Track::get( (int) $it['id'] ) ) as $doc ) {
				if ( 'dua' === $doc['key'] && true === FLXB_Track::send_doc( (int) $it['id'], 'dua', $phone ) ) {
					++$n;
				}
			}
		}
		return $n ? array( 'ok' => true, 'donation' => $did, 'sent' => $n, 'note' => $n . ' dua PDF\'i gönderildi.' ) : array( 'ok' => false, 'error' => 'Dua PDF\'i yok: kurban henüz uygulama yerine gönderilmemiş olabilir.' );
	}
	return array( 'ok' => false, 'error' => 'what: proxy, payment ya da dua_pdf.' );
}
