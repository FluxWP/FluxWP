<?php
/**
 * Kişi hafızası: asistanın kişi hakkında hatırlaması gereken kalıcı bilgiler (anahtar/değer) ve
 * süresi dolan sohbetlerin özetleri. Her cevapta asistanın bağlamına eklenir; yalnız yöneticiler görür.
 * Kişi telefon numarasıyla tanınır (gizli numarada sohbet kimliğiyle).
 *
 * @package FLX_Cagri
 */

defined( 'ABSPATH' ) || exit;

function flxc_mem_on() {
	return (bool) flxc_setting( 'mem_enabled' );
}

/** Kişinin hafıza anahtarı. */
function flxc_mem_who( $chat ) {
	$p = (string) ( $chat['phone'] ?? '' );
	return '' !== $p ? 'p:' . $p : 'c:' . (int) ( $chat['id'] ?? 0 );
}

function flxc_mem_key( $k ) {
	$k = trim( preg_replace( '/\s+/u', ' ', sanitize_text_field( (string) $k ) ) );
	return mb_substr( mb_strtolower( $k ), 0, 120 );
}

function flxc_mem_value( $v ) {
	return mb_substr( trim( sanitize_textarea_field( (string) $v ) ), 0, 1500 );
}

/** Yaklaşık token sayısı (Türkçe metinde ~3,5 karakter bir token). */
function flxc_mem_tokens( $text ) {
	return (int) ceil( mb_strlen( (string) $text ) / 3.5 );
}

/** @return array[] kalıcı bilgiler (en yeni önce), ardından özetler (en yeni önce). */
/** 1.89.2: kişiye özel çalışma tarzı (profil) en çok bu kadar karakter. */
function flxc_mem_profile_max() {
	return max( 200, min( 1000, (int) apply_filters( 'flxc_mem_profile_max', 500 ) ) );
}

function flxc_mem_items( $chat ) {
	global $wpdb;
	return (array) $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . flxc_table( 'memory' ) . " WHERE who = %s ORDER BY kind = 'summary', updated_at DESC, id DESC", flxc_mem_who( $chat ) ), ARRAY_A ); // phpcs:ignore
}

/**
 * Bilgi kaydeder ya da günceller (aynı anahtar varsa üstüne yazar). Özetler her zaman yeni satırdır; son 3'ü kalır.
 *
 * @return int|false satır id
 */
function flxc_mem_set( $chat, $k, $v, $source = 'bot', $kind = 'fact', $at = 0 ) {
	global $wpdb;
	$t   = flxc_table( 'memory' );
	$who = flxc_mem_who( $chat );
	$k   = 'summary' === $kind ? 'özet' : ( 'profile' === $kind ? 'çalışma tarzı' : flxc_mem_key( $k ) );
	$v   = flxc_mem_value( $v );
	if ( 'profile' === $kind ) {
		$v = mb_substr( $v, 0, flxc_mem_profile_max() );
	}
	$now = time();
	if ( '' === $k || '' === $v ) {
		return false;
	}
	if ( 'fact' === $kind || 'profile' === $kind ) {
		$cur = $wpdb->get_row( $wpdb->prepare( "SELECT id, v FROM $t WHERE who = %s AND kind = %s AND k = %s LIMIT 1", $who, $kind, $k ), ARRAY_A ); // phpcs:ignore
		$id  = $cur ? (int) $cur['id'] : 0;
		flxc_mem_log( $chat, $k, $cur ? (string) $cur['v'] : '', $v, $source );
		if ( $id ) {
			$wpdb->update( $t, array( 'v' => $v, 'source' => $source, 'updated_at' => $now, 'chat_id' => (int) $chat['id'] ), array( 'id' => $id ) );
			return $id;
		}
	}
	$wpdb->insert(
		$t,
		array(
			'who'        => $who,
			'chat_id'    => (int) $chat['id'],
			'k'          => $k,
			'v'          => $v,
			'kind'       => $kind,
			'source'     => $source,
			'created_at' => $at ? (int) $at : $now,
			'updated_at' => $now,
		)
	);
	$id = (int) $wpdb->insert_id;
	// Sınır: kişi başına 60 bilgi. 1.89.2: özetler 40'a kadar saklanır (bağlama yalnız son 2'si girer; eskileri
	// search_history ile aranır). Filtre flxc_mem_summary_keep.
	$keep = 'summary' === $kind ? max( 3, (int) apply_filters( 'flxc_mem_summary_keep', 40 ) ) : ( 'profile' === $kind ? 1 : 60 );
	$old  = $wpdb->get_col( $wpdb->prepare( "SELECT id FROM $t WHERE who = %s AND kind = %s ORDER BY updated_at DESC, id DESC LIMIT 1000 OFFSET %d", $who, $kind, $keep ) ); // phpcs:ignore
	if ( $old ) {
		$wpdb->query( "DELETE FROM $t WHERE id IN (" . implode( ',', array_map( 'intval', $old ) ) . ')' ); // phpcs:ignore
	}
	return $id;
}

/** Anahtarla siler (tam eşleşme yoksa anahtarı içerenler). '' tümünü siler. @return int silinen */
function flxc_mem_forget( $chat, $k = '' ) {
	global $wpdb;
	$t   = flxc_table( 'memory' );
	$who = flxc_mem_who( $chat );
	$src = get_current_user_id() ? 'agent' : 'bot';
	if ( '' === (string) $k ) {
		foreach ( (array) $wpdb->get_results( $wpdb->prepare( "SELECT k, v FROM $t WHERE who = %s AND kind = 'fact'", $who ), ARRAY_A ) as $r ) { // phpcs:ignore
			flxc_mem_log( $chat, $r['k'], $r['v'], '', $src );
		}
		return (int) $wpdb->query( $wpdb->prepare( "DELETE FROM $t WHERE who = %s", $who ) ); // phpcs:ignore
	}
	$k    = flxc_mem_key( $k );
	$rows = (array) $wpdb->get_results( $wpdb->prepare( "SELECT k, v FROM $t WHERE who = %s AND kind IN ('fact','profile') AND k = %s", $who, $k ), ARRAY_A ); // phpcs:ignore
	$n    = (int) $wpdb->query( $wpdb->prepare( "DELETE FROM $t WHERE who = %s AND kind IN ('fact','profile') AND k = %s", $who, $k ) ); // phpcs:ignore
	if ( ! $n && mb_strlen( $k ) >= 3 ) {
		$like = '%' . $wpdb->esc_like( $k ) . '%';
		$rows = (array) $wpdb->get_results( $wpdb->prepare( "SELECT k, v FROM $t WHERE who = %s AND kind = 'fact' AND k LIKE %s", $who, $like ), ARRAY_A ); // phpcs:ignore
		$n    = (int) $wpdb->query( $wpdb->prepare( "DELETE FROM $t WHERE who = %s AND kind = 'fact' AND k LIKE %s", $who, $like ) ); // phpcs:ignore
	}
	if ( $n ) {
		foreach ( $rows as $r ) {
			flxc_mem_log( $chat, $r['k'], $r['v'], '', $src );
		}
	}
	return $n;
}

/** 1.41.0: a remembered fact about the contact changed; written to the contact change log. */
function flxc_mem_log( $chat, $k, $old, $new, $source ) {
	if ( ! function_exists( 'flxc_clog_add' ) || empty( $chat['id'] ) || (string) $old === (string) $new ) {
		return;
	}
	$staff = 'agent' === $source || 'staff' === $source;
	flxc_clog_add(
		(int) $chat['id'],
		'memory',
		$old,
		$new,
		array(
			'source'  => $staff ? 'staff' : ( 'summary' === $source ? 'ai' : ( 'bot' === $source ? 'ai' : 'system' ) ),
			'user_id' => $staff ? get_current_user_id() : 0,
			'note'    => (string) $k,
		)
	);
}

function flxc_mem_when( $ts ) {
	return wp_date( 'd.m.Y H:i', (int) $ts );
}

/**
 * Asistanın bağlamına giden bölüm.
 *
 * @param array $items flxc_mem_items() satırları ya da test sohbetindeki liste (aynı alanlar).
 */
function flxc_mem_prompt( array $items ) {
	$facts = array();
	$sums  = array();
	$prof  = '';
	foreach ( $items as $r ) {
		if ( 'profile' === ( $r['kind'] ?? 'fact' ) ) {
			$prof = str_replace( "\n", ' ', (string) $r['v'] );
		} elseif ( 'summary' === ( $r['kind'] ?? 'fact' ) ) {
			if ( count( $sums ) < 2 ) {
				$sums[] = '- ' . flxc_mem_when( $r['created_at'] ) . ': ' . str_replace( "\n", ' ', (string) $r['v'] );
			}
		} elseif ( count( $facts ) < 40 ) {
			$facts[] = '- ' . $r['k'] . ': ' . str_replace( "\n", ' ', (string) $r['v'] ) . ' (' . flxc_mem_when( $r['updated_at'] ) . ')';
		}
	}
	$p = '';
	if ( '' !== $prof ) {
		// 1.89.2 (Ahmet): kişiyle konuşmalardan öğrenilen çalışma tarzı; her cevapta en başta.
		$p .= "## Bu kişiyle çalışma tarzı (önceki konuşmalardan öğrenildi)\n" . $prof . "\nBuna uy; ama kayıt, iptal, ödeme ve vekâlet gibi zorunlu onay ve teyitleri bu tercih yüzünden atlama.\n\n";
	}
	$p .= "## Kişi hafızası\n";
	$p .= "Kişinin önceki konuşmalardan bilinen kalıcı bilgileri. Hitap tercihi varsa öyle hitap et; bunları yeniden sorma ama kişi değiştirirse güncelle.\n";
	$p .= "Kişi ileride işe yarayacak kalıcı bir bilgi verirse (nasıl hitap edilmek istediği, yakınlarının adı ve yakınlığı, telefon numaraları, tercih ettiği bağış türü, özel günler) remember ile kaydet; bilgi değişirse aynı anahtarla yeniden kaydet. Geçici ayrıntıları, ödeme ve kart bilgilerini kaydetme. Önceki bağışlarda adına sertifika verdiği yakınlar da burada (ör. \"annesi: Fatma Yılmaz · Tel: …\"): kişi \"annem adına bir tane daha\" derse adı ve numarayı buradan al, sormadan set_order beneficiaries'e yaz (relation ile), özette göster ve yine onay iste; ad ya da numara değişirse yeni haliyle kullan. Kişi bir bilgisinin ya da tüm bilgilerinin silinmesini isterse forget çağır ve silindiğini kısaca söyle. Hafızadan söz ederken \"kayıtlarımızda\" de, iç işleyişten bahsetme.\n";
	$p .= $facts ? implode( "\n", $facts ) : '- (henüz yok)';
	if ( $sums ) {
		$p .= "\n\nÖnceki konuşma özetleri:\n" . implode( "\n", $sums );
	}
	$p .= "\nKişi daha önce söylediği, gönderdiği ya da konuştuğunuz bir şeye atıf yaparsa (\"size demiştim\", \"geçen sefer göndermiştim\") ve bilgi burada ya da sohbette yoksa search_history ile birkaç anahtar kelimeyle ara; bulamazsan uydurma, kibarca sor.";
	return mb_strlen( $p ) > 5000 ? mb_substr( $p, 0, 5000 ) . '…' : $p;
}

/**
 * 1.28.0 (Ahmet): bağışta adına sertifika verilen yakınları kişinin hafızasına yazar: anahtar yakınlık ("annesi"),
 * yoksa "bağış yapılan kişi: Ad"; değer "Ad · Tel: …". Numara bu sefer gelmediyse eski kayıttaki numara korunur.
 * Kendi adına olan sertifika yazılmaz.
 */
function flxc_mem_save_benef( $chat, array $benef, $self = '' ) {
	if ( ! flxc_mem_on() || ! $benef || empty( $chat['id'] ) ) {
		return;
	}
	$self  = flxc_bot_lower( trim( (string) $self ) );
	$facts = array();
	foreach ( flxc_mem_items( $chat ) as $r ) {
		if ( 'fact' === $r['kind'] ) {
			$facts[ $r['k'] ] = (string) $r['v'];
		}
	}
	$done = array();
	foreach ( $benef as $b ) {
		$name = trim( (string) ( $b['name'] ?? '' ) );
		$low  = flxc_bot_lower( $name );
		if ( '' === $name || $low === $self || isset( $done[ $low ] ) ) {
			continue;
		}
		$done[ $low ] = 1;
		$plain        = flxc_mem_key( __( 'donated for', 'flx-chat' ) . ': ' . $name );
		$key          = ! empty( $b['relation'] ) ? flxc_mem_key( $b['relation'] ) : $plain;
		// Tek olan yakınlık (anne, baba, eş) güncellenir; kardeş, çocuk, arkadaş gibi birden çok olabilecekler adla ayrılır.
		if ( $key !== $plain && isset( $facts[ $key ] ) && 0 !== mb_stripos( $facts[ $key ], $name ) && ! preg_match( '/^(anne|baba|eş|annem|babam|eşim|annesi|babası|eşi|hanımı|kocası)$/u', $key ) ) {
			$key = flxc_mem_key( $b['relation'] . ': ' . $name );
		}
		$phone        = ! empty( $b['phone'] ) ? flxc_format_phone( $b['phone'] ) : '';
		if ( '' === $phone ) {
			foreach ( array( $key, $plain ) as $k ) {
				$old = $facts[ $k ] ?? '';
				if ( '' !== $old && 0 === mb_stripos( $old, $name ) && preg_match( '/Tel: ([+\d ]+)/u', $old, $m ) ) {
					$phone = trim( $m[1] );
				}
			}
		}
		flxc_mem_set( $chat, $key, $name . ( '' !== $phone ? ' · Tel: ' . $phone : '' ) . ( ! empty( $b['email'] ) ? ' · ' . $b['email'] : '' ), 'bot' );
		if ( $key !== $plain && isset( $facts[ $plain ] ) ) {
			flxc_mem_forget( $chat, $plain );
		}
	}
}

/** Yönetici görünümü için. */
function flxc_mem_for_js( $chat ) {
	$items = array();
	$tok   = 0;
	$ns    = 0;
	foreach ( flxc_mem_items( $chat ) as $r ) {
		// Bağlama giren kısım: bilgiler + son 2 özet (eski özetler yalnız aranır).
		if ( 'summary' !== $r['kind'] || ++$ns <= 2 ) {
			$tok += flxc_mem_tokens( $r['k'] . ': ' . $r['v'] );
		}
		$items[] = array(
			'id'      => (int) $r['id'],
			'key'     => (string) $r['k'],
			'value'   => (string) $r['v'],
			'kind'    => (string) $r['kind'],
			'source'  => (string) $r['source'],
			'created' => (int) $r['created_at'] * 1000,
			'updated' => (int) $r['updated_at'] * 1000,
		);
	}
	global $wpdb;
	$job = $wpdb->get_row( $wpdb->prepare( 'SELECT status, note, finished_at FROM ' . flxc_table( 'jobs' ) . " WHERE kind = 'summary' AND chat_id = %d ORDER BY id DESC LIMIT 1", (int) $chat['id'] ), ARRAY_A ); // phpcs:ignore
	return array(
		'chat'    => (int) $chat['id'],
		'enabled' => flxc_mem_on(),
		'items'   => $items,
		'tokens'  => $tok,
		'memTs'   => (int) ( $chat['mem_ts'] ?? 0 ),
		'job'     => $job ? array( 'status' => $job['status'], 'note' => $job['note'], 'at' => (int) $job['finished_at'] * 1000 ) : null,
	);
}

/** Raporlar: toplam ve en çok hafızası olan kişiler. */
function flxc_mem_stats( $limit = 20 ) {
	global $wpdb;
	$t    = flxc_table( 'memory' );
	$rows = (array) $wpdb->get_results( "SELECT who, MAX(chat_id) chat_id, COUNT(*) n, SUM(kind = 'summary') s, SUM(IF(kind = 'summary', 0, CHAR_LENGTH(k) + CHAR_LENGTH(v) + 2)) c, SUM(IF(kind = 'summary', CHAR_LENGTH(v) + 6, 0)) sc, MAX(updated_at) u FROM $t GROUP BY who", ARRAY_A ); // phpcs:ignore
	$tot  = array( 'people' => 0, 'items' => 0, 'summaries' => 0, 'tokens' => 0 );
	foreach ( $rows as &$r ) {
		// Bağlama giren: bilgiler + son 2 özet (ortalama özet boyuyla).
		$r['tok']             = (int) ceil( ( (int) $r['c'] + ( (int) $r['s'] ? (int) $r['sc'] / (int) $r['s'] * min( 2, (int) $r['s'] ) : 0 ) ) / 3.5 );
		$tot['people']       += 1;
		$tot['items']        += (int) $r['n'];
		$tot['summaries']    += (int) $r['s'];
		$tot['tokens']       += $r['tok'];
	}
	unset( $r );
	usort(
		$rows,
		function ( $a, $b ) {
			return $b['tok'] <=> $a['tok'];
		}
	);
	$top = array();
	foreach ( array_slice( $rows, 0, max( 1, (int) $limit ) ) as $r ) {
		$chat  = flxc_get_chat( (int) $r['chat_id'] );
		$top[] = array(
			'chat'      => (int) $r['chat_id'],
			'title'     => $chat ? flxc_chat_title( $chat ) : '#' . (int) $r['chat_id'],
			'phone'     => 0 === strpos( $r['who'], 'p:' ) ? flxc_format_phone( substr( $r['who'], 2 ) ) : '',
			'items'     => (int) $r['n'] - (int) $r['s'],
			'summaries' => (int) $r['s'],
			'tokens'    => $r['tok'],
			'updated'   => (int) $r['u'] * 1000,
			'url'       => admin_url( 'admin.php?page=flx-chat&chat=' . (int) $r['chat_id'] ),
		);
	}
	return $tot + array( 'top' => $top );
}

/* ---------- Süresi dolan sohbetin özeti ---------- */

function flxc_mem_transcript( $chat_id, $since_ms ) {
	global $wpdb;
	$rows  = (array) $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . flxc_table( 'messages' ) . " WHERE chat_id = %d AND ts > %d AND direction IN ('in','out') AND type NOT IN ('reaction','deleted') AND source <> 'trace' ORDER BY ts DESC, id DESC LIMIT 300", $chat_id, $since_ms ), ARRAY_A ); // phpcs:ignore
	$lines = array();
	$last  = 0;
	$in    = 0;
	foreach ( array_reverse( $rows ) as $m ) {
		$text = 'text' === $m['type'] ? trim( (string) $m['body'] ) : '[' . flxc_preview_text( $m ) . ']';
		if ( '' === $text ) {
			continue;
		}
		if ( 'in' === $m['direction'] ) {
			$who = 'Kişi';
			$in++;
		} else {
			$who = 'bot' === $m['source'] ? 'Asistan' : 'Ekip';
		}
		$lines[] = wp_date( 'd.m H:i', (int) floor( $m['ts'] / 1000 ) ) . ' ' . $who . ': ' . ( mb_strlen( $text ) > 600 ? mb_substr( $text, 0, 600 ) . '…' : $text );
		$last    = max( $last, (int) $m['ts'] );
	}
	return array( 'text' => implode( "\n", $lines ), 'in' => $in, 'last' => $last );
}

function flxc_mem_json( $s ) {
	$s = trim( (string) $s );
	$s = preg_replace( '/^```(?:json)?\s*|\s*```$/', '', $s );
	$a = strpos( $s, '{' );
	$b = strrpos( $s, '}' );
	if ( false === $a || false === $b ) {
		return null;
	}
	$j = json_decode( substr( $s, $a, $b - $a + 1 ), true );
	return is_array( $j ) ? $j : null;
}

/**
 * Sohbetin son özetten bu yana olan kısmını özetler, kalıcı bilgileri hafızaya yazar.
 *
 * @return array{status:string,note:string,usage:array}
 */
function flxc_mem_summarize( $chat_id, $deadline = 0 ) {
	global $wpdb;
	$chat = flxc_get_chat( $chat_id );
	if ( ! $chat ) {
		return array( 'status' => 'skipped', 'note' => __( 'Chat not found.', 'flx-chat' ), 'usage' => array() );
	}
	$tr  = flxc_mem_transcript( $chat_id, (int) $chat['mem_ts'] );
	$set = function ( $ts ) use ( $wpdb, $chat_id ) {
		// rev artmaz: panel listesi bu yüzden yeniden çizilmez.
		$wpdb->update( flxc_table( 'chats' ), array( 'mem_ts' => (int) $ts ), array( 'id' => (int) $chat_id ) );
	};
	if ( ! $tr['in'] ) {
		$set( max( (int) $chat['last_ts'], (int) $chat['mem_ts'] ) );
		return array( 'status' => 'skipped', 'note' => __( 'No new messages to summarize.', 'flx-chat' ), 'usage' => array() );
	}
	$known = array();
	$sums  = array();
	$prof  = '';
	$staff = function_exists( 'flxc_staff_identity' ) && function_exists( 'flxc_bot_state' ) && flxc_staff_identity( $chat, flxc_bot_state( $chat ) );
	foreach ( flxc_mem_items( $chat ) as $r ) {
		if ( 'profile' === $r['kind'] ) {
			$prof = (string) $r['v'];
		} elseif ( 'fact' === $r['kind'] ) {
			$known[] = '- ' . $r['k'] . ': ' . $r['v'];
		} elseif ( count( $sums ) < 3 ) {
			$sums[] = '- ' . flxc_mem_when( $r['created_at'] ) . ': ' . str_replace( "\n", ' ', (string) $r['v'] );
		}
	}
	// 1.89.2 (Ahmet): bağlama son 2 özet girer. Daha eskisi bağlamdan çıkarken "eski konuşmalar" bilgisinde (en çok
	// 2 cümle) birleşir; aynı çağrıda, ek AI isteği yok. Ayrıntı için asistan search_history ile eski özetlerde arar.
	$roll = count( $sums ) >= 3;
	$sys = "Bir yardım kuruluşunun WhatsApp konuşmasını kısa ve tarafsız özetliyorsun. Yalnız JSON döndür:\n"
		. '{"summary":"2-4 cümle: kişi ne istedi, ne yapıldı, açık kalan konu","facts":[{"key":"kısa anahtar","value":"değer"}],"forget":["anahtar"],"profile":"çalışma tarzı ya da boş"}' . "\n"
		. "facts: kişi hakkında ileride işe yarayacak kalıcı bilgiler (nasıl hitap edilmek istediği, ad soyadı, yakınlarının adı ve yakınlığı (ör. \"eşinin adı\"), bağışta adına sertifika istediği kişiler ve numaraları (anahtar yakınlık, ör. \"annesi\": \"Fatma Yılmaz · Tel: +90 …\"), telefon numaraları, e-posta, tercih ettiği bağış türü, özel günler, alışkanlıkları). Anahtarlar Türkçe, küçük harf ve kısa olsun. Mevcut bir bilgi değiştiyse aynı anahtarla yeni değeri yaz; aynısını tekrar yazma. Ödeme, kart ve geçici ayrıntıları yazma. Sistemin gönderdiği sertifika ve bildirim mesajlarındaki isimler kişinin adı ya da hitabı değildir (başkası adına olabilir).\n"
		. "forget: kişinin silinmesini istediği bilgilerin anahtarları; tümünü istediyse [\"*\"].\n"
		. ( $roll ? 'history: "eski konuşmalar" bilgisini, en eski önceki özeti de katarak güncelle; en fazla 2 kısa cümle, yalnız ileride işe yarayacak olanlar (yaptığı bağışlar, açık kalan konular). JSON\'a "history" alanı olarak ekle.' . "\n" : '' )
		. 'profile: bu kişiyle nasıl çalışılacağının kısa tarifi, mevcut tarifi bu konuşmaya göre güncelle (en çok ' . flxc_mem_profile_max() . ' karakter, madde değil düz metin). '
		. ( $staff
			? 'Bu kişi personel: işlerini nasıl önceliklendirdiği, sık yaptığı işler (kayıt, sorgu, rapor), rapor ve cevap biçimi tercihi, hangi bilgileri hep birlikte verdiği, hangi soruları gereksiz bulduğu, kayıtta nelere dikkat ettiği. '
			: 'Bu kişi bağışçı: iletişim tercihi (kısa / ayrıntılı, dil, saat), sık bağışladığı tür ve kimler adına, ödeme alışkanlığı, hassas olduğu konular. ' )
		. 'Yalnız konuşmalarda görülen kalıcı alışkanlıkları yaz; değişiklik yoksa profile alanını boş bırak.' . "\n"
		. 'Konuşmada yer almayan bir şey uydurma. Özet konuşmanın dilinde olsun.';
	$usr = "Mevcut çalışma tarzı:\n" . ( '' !== $prof ? $prof : '-' ) . "\n\nMevcut bilgiler:\n" . ( $known ? implode( "\n", $known ) : '-' ) . ( $roll ? "\n\nÖnceki özetler (en yeni önce):\n" . implode( "\n", $sums ) : '' ) . "\n\nKonuşma:\n" . $tr['text'];
	$opt = array(
		'purpose'     => 'bot',
		'max_tokens'  => 900,
		'temperature' => 0.2,
		'timeout'     => $deadline ? max( 10, min( 60, $deadline - time() ) ) : 60,
	);
	$r = flxc_ai_chat(
		array(
			array( 'role' => 'system', 'content' => $sys ),
			array( 'role' => 'user', 'content' => $usr ),
		),
		$opt
	);
	if ( is_wp_error( $r ) ) {
		return array( 'status' => 'error', 'note' => $r->get_error_message(), 'usage' => array(), 'error' => $r );
	}
	$usage = isset( $r['_usage'] ) ? array( $r['_usage'] ) : array();
	$j     = flxc_mem_json( (string) ( $r['content'] ?? '' ) );
	if ( ! $j ) {
		return array( 'status' => 'error', 'note' => __( 'The AI summary could not be read.', 'flx-chat' ), 'usage' => $usage );
	}
	$nf = 0;
	foreach ( (array) ( $j['forget'] ?? array() ) as $k ) {
		flxc_mem_forget( $chat, '*' === $k ? '' : (string) $k );
	}
	foreach ( (array) ( $j['facts'] ?? array() ) as $f ) {
		if ( is_array( $f ) && ! empty( $f['key'] ) && isset( $f['value'] ) && '' !== trim( (string) $f['value'] ) ) {
			if ( flxc_mem_set( $chat, $f['key'], $f['value'], 'summary' ) ) {
				$nf++;
			}
		}
	}
	$np = trim( (string) ( $j['profile'] ?? '' ) );
	if ( '' !== $np && $np !== $prof ) {
		flxc_mem_set( $chat, '', $np, 'summary', 'profile' );
		if ( function_exists( 'flxc_system_message' ) ) {
			flxc_system_message( $chat, '🧭 ' . __( 'Working style updated', 'flx-chat' ) . ': ' . mb_substr( $np, 0, flxc_mem_profile_max() ), array( 'mem_profile' => 1 ) );
		}
	}
	$hist = $roll ? trim( (string) ( $j['history'] ?? '' ) ) : '';
	if ( '' !== $hist ) {
		flxc_mem_set( $chat, 'eski konuşmalar', $hist, 'summary' );
	}
	$sum = trim( (string) ( $j['summary'] ?? '' ) );
	if ( '' !== $sum ) {
		flxc_mem_set( $chat, 'özet', $sum, 'summary', 'summary', (int) floor( $tr['last'] / 1000 ) );
		// 1.89.2: özet panelde sohbete not olarak düşer (asistan görmez, WhatsApp'a gitmez).
		if ( function_exists( 'flxc_system_message' ) ) {
			flxc_system_message( $chat, '🧠 ' . __( 'Conversation summary', 'flx-chat' ) . ': ' . $sum, array( 'mem_summary' => 1 ) );
		}
	}
	$set( $tr['last'] );
	flxc_bot_stat_add( array( 'summaries' => 1 ), $usage, (int) $chat_id );
	/* translators: 1: message count, 2: fact count */
	return array( 'status' => 'done', 'note' => sprintf( __( '%1$d incoming messages summarized, %2$d items written.', 'flx-chat' ), $tr['in'], $nf ), 'usage' => $usage );
}

/**
 * 1.89.2 (Ahmet): kişinin eski özetlerinde ve mesajlarında anahtar kelime araması. Yalnız bu kişinin kayıtları
 * (hafızada who, mesajlarda bu sohbet); sonuçlar kısa parçalar, telefon/e-posta dışında maskelenmez (kişinin kendi verisi).
 *
 * @param array|null $sandbox Test sohbetinde durum (yalnız test hafızasında aranır).
 */
function flxc_mem_search( $chat, $query, $sandbox = null ) {
	$words = array();
	foreach ( preg_split( '/[\s,.;:!?"\'()]+/u', mb_strtolower( (string) $query, 'UTF-8' ) ) as $w ) {
		// Türkçe ekler için kaba kök: 5+ harfte son 2 harf düşer, en az 4 harf kalır ("annem" → "anne").
		$len = mb_strlen( $w, 'UTF-8' );
		$w   = $len >= 5 ? mb_substr( $w, 0, max( 4, $len - 2 ), 'UTF-8' ) : $w;
		if ( mb_strlen( $w, 'UTF-8' ) >= 3 && ! in_array( $w, $words, true ) ) {
			$words[] = $w;
		}
	}
	$words = array_slice( $words, 0, 5 );
	if ( ! $words ) {
		return array( 'ok' => false, 'error' => 'En az bir anahtar kelime (3+ harf) ver.' );
	}
	$cands = array(); // [ score, ts, who, text ]
	$score = static function ( $text ) use ( $words ) {
		$t = mb_strtolower( (string) $text, 'UTF-8' );
		$n = 0;
		foreach ( $words as $w ) {
			if ( false !== mb_strpos( $t, $w ) ) {
				$n++;
			}
		}
		return $n;
	};
	$snip = static function ( $text ) use ( $words ) {
		$text = trim( preg_replace( '/\s+/u', ' ', (string) $text ) );
		$low  = mb_strtolower( $text, 'UTF-8' );
		$pos  = 0;
		foreach ( $words as $w ) {
			$p = mb_strpos( $low, $w );
			if ( false !== $p ) {
				$pos = $p;
				break;
			}
		}
		$start = max( 0, $pos - 120 );
		$out   = mb_substr( $text, $start, 300 );
		return ( $start > 0 ? '…' : '' ) . $out . ( mb_strlen( $text ) > $start + 300 ? '…' : '' );
	};
	if ( is_array( $sandbox ) ) {
		foreach ( (array) ( $sandbox['mem'] ?? array() ) as $r ) {
			$n = $score( ( $r['k'] ?? '' ) . ' ' . ( $r['v'] ?? '' ) );
			if ( $n ) {
				$cands[] = array( $n, (int) ( $r['created_at'] ?? 0 ), 'summary' === ( $r['kind'] ?? '' ) ? 'özet' : 'bilgi', $snip( $r['v'] ?? '' ) );
			}
		}
	} else {
		global $wpdb;
		$like = array();
		$args = array();
		foreach ( $words as $w ) {
			$like[] = 'v LIKE %s';
			$args[] = '%' . $wpdb->esc_like( $w ) . '%';
		}
		$rows = (array) $wpdb->get_results( $wpdb->prepare( 'SELECT k, v, kind, created_at FROM ' . flxc_table( 'memory' ) . ' WHERE who = %s AND (' . implode( ' OR ', $like ) . ') ORDER BY id DESC LIMIT 60', array_merge( array( flxc_mem_who( $chat ) ), $args ) ), ARRAY_A ); // phpcs:ignore
		foreach ( $rows as $r ) {
			$n = $score( $r['k'] . ' ' . $r['v'] );
			if ( $n ) {
				$cands[] = array( $n, (int) $r['created_at'], 'summary' === $r['kind'] ? 'özet' : 'bilgi', $snip( $r['v'] ) );
			}
		}
		$like = array();
		$args = array();
		foreach ( $words as $w ) {
			$like[] = 'body LIKE %s';
			$args[] = '%' . $wpdb->esc_like( $w ) . '%';
		}
		$rows = (array) $wpdb->get_results( $wpdb->prepare( 'SELECT body, direction, source, ts FROM ' . flxc_table( 'messages' ) . " WHERE chat_id = %d AND direction IN ('in','out') AND type NOT IN ('reaction','deleted') AND source <> 'trace' AND (" . implode( ' OR ', $like ) . ') ORDER BY id DESC LIMIT 200', array_merge( array( (int) $chat['id'] ), $args ) ), ARRAY_A ); // phpcs:ignore
		foreach ( $rows as $r ) {
			$n = $score( $r['body'] );
			if ( $n ) {
				$cands[] = array( $n, (int) floor( (int) $r['ts'] / 1000 ), 'in' === $r['direction'] ? 'kişi' : ( 'bot' === $r['source'] ? 'asistan' : 'ekip' ), $snip( $r['body'] ) );
			}
		}
	}
	usort(
		$cands,
		static function ( $a, $b ) {
			return $b[0] <=> $a[0] ?: $b[1] <=> $a[1];
		}
	);
	$out = array();
	foreach ( array_slice( $cands, 0, 6 ) as $c ) {
		$out[] = array( 'date' => $c[1] ? wp_date( 'd.m.Y', $c[1] ) : '', 'from' => $c[2], 'text' => $c[3] );
	}
	return $out ? array( 'ok' => true, 'results' => $out ) : array( 'ok' => true, 'results' => array(), 'note' => 'Bulunamadı. Uydurma; kişiye kısaca sor.' );
}

/* ---------- Asistan araçları ---------- */

function flxc_mem_tools( $f ) {
	return array(
		$f(
			'remember',
			'Kişinin ileride hatırlanması gereken kalıcı bir bilgisini kaydeder ya da günceller (ör. hitap tercihi, eşinin/annesinin adı, bir yakınının telefonu, tercih ettiği bağış türü). Aynı anahtar yeniden verilirse eski değerin üstüne yazılır.',
			array(
				'key'   => array( 'type' => 'string', 'description' => 'Kısa Türkçe anahtar, küçük harf (ör. hitap, eşinin adı, kızının telefonu)' ),
				'value' => array( 'type' => 'string' ),
			),
			array( 'key', 'value' )
		),
		$f(
			'search_history',
			'Bu kişinin eski konuşma özetlerinde ve eski mesajlarında arar (yalnız bu kişi). Kişi daha önce söylediği ya da gönderdiği bir şeye atıf yapınca ve bilgi bağlamda yoksa kullan. En fazla 6 kısa sonuç döner (tarih, kim, metin parçası).',
			array( 'query' => array( 'type' => 'string', 'description' => '1-5 anahtar kelime (ör. "annem sertifika", "dekont mart")' ) ),
			array( 'query' )
		),
		$f(
			'forget',
			'Kişi isterse hafızadaki bir bilgiyi (key) ya da tüm bilgilerini (all=true) siler.',
			array(
				'key' => array( 'type' => 'string' ),
				'all' => array( 'type' => 'boolean' ),
			)
		),
	);
}

/** Araç çağrısı. Test sohbetinde liste $state['mem'] içinde tutulur. */
function flxc_mem_tool( $name, array $a, $chat, array &$state, $sandbox ) {
	if ( 'search_history' === $name ) {
		return flxc_mem_search( $chat, (string) ( $a['query'] ?? '' ), $sandbox ? $state : null );
	}
	if ( 'remember' === $name ) {
		$k = flxc_mem_key( $a['key'] ?? '' );
		$v = flxc_mem_value( $a['value'] ?? '' );
		if ( '' === $k || '' === $v ) {
			return array( 'ok' => false, 'error' => 'key ve value gerekli.' );
		}
		if ( $sandbox ) {
			$list = array_values(
				array_filter(
					(array) ( $state['mem'] ?? array() ),
					function ( $r ) use ( $k ) {
						return $r['k'] !== $k;
					}
				)
			);
			array_unshift( $list, array( 'k' => $k, 'v' => $v, 'kind' => 'fact', 'created_at' => time(), 'updated_at' => time() ) );
			$state['mem'] = array_slice( $list, 0, 60 );
		} else {
			flxc_mem_set( $chat, $k, $v, 'bot' );
		}
		return array( 'ok' => true );
	}
	$all = ! empty( $a['all'] );
	$k   = flxc_mem_key( $a['key'] ?? '' );
	if ( ! $all && '' === $k ) {
		return array( 'ok' => false, 'error' => 'key ya da all=true gerekli.' );
	}
	if ( $sandbox ) {
		$before       = count( (array) ( $state['mem'] ?? array() ) );
		$state['mem'] = $all ? array() : array_values(
			array_filter(
				(array) ( $state['mem'] ?? array() ),
				function ( $r ) use ( $k ) {
					return $r['k'] !== $k && false === mb_strpos( $r['k'], $k );
				}
			)
		);
		$n = $before - count( $state['mem'] );
	} else {
		$n = flxc_mem_forget( $chat, $all ? '' : $k );
	}
	return array( 'ok' => true, 'deleted' => $n );
}

/* ---------- REST (yalnız yönetici) ---------- */

add_action(
	'rest_api_init',
	function () {
		$ns  = 'flx-chat/v1';
		$mng = function () {
			return flxc_can_manage();
		};
		$get = function ( WP_REST_Request $req ) {
			$chat = flxc_get_chat( (int) $req['id'] );
			return $chat ? $chat : new WP_Error( 'flxc_404', __( 'Chat not found.', 'flx-chat' ), array( 'status' => 404 ) );
		};
		register_rest_route(
			$ns,
			'/memory/chat/(?P<id>\d+)',
			array(
				array(
					'methods'             => 'GET',
					'permission_callback' => $mng,
					'callback'            => function ( WP_REST_Request $req ) use ( $get ) {
						$chat = $get( $req );
						return is_wp_error( $chat ) ? $chat : FLXC_Desk_Service::memory( $chat );
					},
				),
				array(
					'methods'             => 'POST',
					'permission_callback' => $mng,
					'callback'            => function ( WP_REST_Request $req ) use ( $get ) {
						$chat = $get( $req );
						return is_wp_error( $chat ) ? $chat : FLXC_Desk_Service::memory_save( $chat, $req );
					},
				),
				array(
					'methods'             => 'DELETE',
					'permission_callback' => $mng,
					'callback'            => function ( WP_REST_Request $req ) use ( $get ) {
						$chat = $get( $req );
						return is_wp_error( $chat ) ? $chat : FLXC_Desk_Service::memory_forget( $chat, 'yes' === (string) $req->get_param( 'confirm' ) );
					},
				),
			)
		);
		register_rest_route(
			$ns,
			'/memory/chat/(?P<id>\d+)/summarize',
			array(
				'methods'             => 'POST',
				'permission_callback' => $mng,
				'callback'            => function ( WP_REST_Request $req ) use ( $get ) {
					$chat = $get( $req );
					if ( is_wp_error( $chat ) ) {
						return $chat;
					}
					flxc_jobs_enqueue_summary( (int) $chat['id'], 'manual' );
					flxc_jobs_pump();
					return flxc_mem_for_js( flxc_get_chat( $chat['id'] ) );
				},
			)
		);
		register_rest_route(
			$ns,
			'/memory/item/(?P<id>\d+)',
			array(
				'methods'             => 'DELETE',
				'permission_callback' => $mng,
				'callback'            => function ( WP_REST_Request $req ) {
					global $wpdb;
					$t   = flxc_table( 'memory' );
					$row = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM $t WHERE id = %d", (int) $req['id'] ), ARRAY_A ); // phpcs:ignore
					if ( ! $row ) {
						return new WP_Error( 'flxc_404', __( 'No records found.', 'flx-chat' ), array( 'status' => 404 ) );
					}
					$wpdb->delete( $t, array( 'id' => (int) $row['id'] ) );
					$chat = flxc_get_chat( (int) $row['chat_id'] );
					if ( $chat && 'fact' === $row['kind'] ) {
						flxc_mem_log( $chat, $row['k'], $row['v'], '', 'agent' );
					}
					return $chat ? flxc_mem_for_js( $chat ) : array( 'ok' => true );
				},
			)
		);
		register_rest_route(
			$ns,
			'/memory/stats',
			array(
				'methods'             => 'GET',
				'permission_callback' => $mng,
				'callback'            => function () {
					return flxc_mem_stats( 50 );
				},
			)
		);
	}
);
