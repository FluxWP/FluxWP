<?php
/**
 * 1.75.0 (Ahmet): personel toplu kaydı Excel ile verir. Asistan örnek Excel'i gönderir (`staff_bulk` action=sample),
 * personel doldurup sohbete atar, asistan dosyayı SUNUCUDA okur ve denetler (boş isim, bilinmeyen dua, kısa dua metni,
 * aynı isim birden çok satırda), satırları kayıt önizlemesine (staff_create_donation) yazar; özet ve tablo görseli
 * sistemden gider. Yeni dosya `mode=append` ile eklenir, `replace` ile baştan kurar. Satırlar modelden geçmez.
 *
 * Dua adları / serbest metinden dua anahtarı eklentiden gelir: `flxc_bot_dua_choices` (anahtar => ad),
 * `flxc_bot_dua_match` (metin → anahtar).
 *
 * @flx-lazy
 * @package flx-chat
 */

defined( 'ABSPATH' ) || exit;

/** Toplu dosyanın en çok satırı (vars. 500). */
function flxc_bulk_max() {
	return max( 10, min( 500, (int) apply_filters( 'flxc_bulk_max_rows', 500 ) ) );
}

/** Seçilebilir dualar: anahtar => ad. */
function flxc_bulk_duas() {
	$out = array();
	foreach ( (array) apply_filters( 'flxc_bot_dua_choices', array() ) as $k => $n ) {
		$k = sanitize_key( (string) $k );
		if ( '' !== $k && 'custom' !== $k ) {
			$out[ $k ] = (string) $n;
		}
	}
	return $out;
}

/** Hücredeki dua adı → anahtar ('' bulunamadı). */
function flxc_bulk_dua_key( $s, array $duas ) {
	$s = trim( (string) $s );
	if ( '' === $s ) {
		return '';
	}
	$k = sanitize_key( (string) apply_filters( 'flxc_bot_dua_match', '', $s ) );
	if ( '' !== $k && isset( $duas[ $k ] ) ) {
		return $k;
	}
	$want = flxc_sq_name_key( $s );
	foreach ( $duas as $k => $n ) {
		if ( flxc_sq_name_key( $n ) === $want || flxc_sq_name_key( $k ) === $want ) {
			return $k;
		}
	}
	return '';
}

/** Sütun başlıkları (örnek dosya ve okuma aynı adları kullanır). */
function flxc_bulk_heads() {
	return array(
		'name'  => __( 'On behalf of', 'flx-chat' ),
		'count' => __( 'Count', 'flx-chat' ),
		'dua'   => __( 'Prayer', 'flx-chat' ),
		'text'  => __( 'Own prayer text (optional)', 'flx-chat' ),
	);
}

/** Örnek Excel: başlık + 3 örnek satır; dua adları açıklamada. */
function flxc_bulk_sample( array &$ctx ) {
	$duas = flxc_bulk_duas();
	$h    = flxc_bulk_heads();
	$d    = array_values( $duas );
	$rows = array(
		array( __( 'For the owner', 'flx-chat' ), 10, $d[0] ?? '', '' ),
		array( 'Ahmet Yılmaz', 1, $d[1] ?? ( $d[0] ?? '' ), '' ),
		array( __( 'For my late father', 'flx-chat' ), 1, '', __( 'Write the full prayer here if it is not one of the ready prayers.', 'flx-chat' ) ),
	);
	$bin = flxc_sq_xlsx( array_values( $h ), $rows, __( 'Bulk entry', 'flx-chat' ) );
	if ( '' === $bin ) {
		return array( 'ok' => false, 'error' => 'Excel üretilemedi (sunucuda zip yok). Personelden sütunları "Kimin adına, Adet, Dua, Dua metni" olan bir Excel istemesini söyle.' );
	}
	$mime          = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
	$ctx['files'][] = array(
		'name'    => sanitize_file_name( __( 'bulk-entry', 'flx-chat' ) ) . '.xlsx',
		'mime'    => $mime,
		'data'    => 'data:' . $mime . ';base64,' . base64_encode( $bin ),
		/* translators: %s: prayer names */
		'caption' => $duas ? sprintf( __( 'Prayers: %s. Leave the prayer empty for the default; one row per name, "Count" for several of the same name.', 'flx-chat' ), implode( ', ', $duas ) ) : '',
	);
	return array(
		'ok'   => true,
		'sent' => 'file',
		'note' => 'Örnek Excel sistemden gidiyor. Tek kısa cümle: doldurup göndermesini, ödeyecek kişi ve türü de yazmasını söyle. Sütunları tekrar sayma.',
	);
}

/**
 * Dosyayı satırlara çevirir ve denetler.
 *
 * @return array{rows:array<int,array{name:string,key:string,text:string,src:int}>,errors:string[],warnings:string[]}
 */
function flxc_bulk_parse( array $p ) {
	$head = array_map( 'flxc_sq_name_key', (array) $p['header'] );
	$col  = array( 'name' => -1, 'count' => -1, 'dua' => -1, 'text' => -1 );
	$mine = array_map( 'flxc_sq_name_key', flxc_bulk_heads() );
	foreach ( $head as $i => $h ) {
		foreach ( $mine as $k => $m ) {
			if ( $col[ $k ] < 0 && '' !== $h && $h === $m ) {
				$col[ $k ] = (int) $i;
			}
		}
	}
	foreach ( $head as $i => $h ) {
		if ( in_array( (int) $i, $col, true ) || '' === $h ) {
			continue;
		}
		if ( $col['text'] < 0 && preg_match( '/metin|text|teksti/u', $h ) ) {
			$col['text'] = (int) $i;
		} elseif ( $col['dua'] < 0 && preg_match( '/dua|prayer|lugsana/u', $h ) ) {
			$col['dua'] = (int) $i;
		} elseif ( $col['count'] < 0 && preg_match( '/adet|count|qty|miktar|skaits/u', $h ) ) {
			$col['count'] = (int) $i;
		} elseif ( $col['name'] < 0 && preg_match( '/adina|isim|name|niyet|kimin|vards/u', $h ) ) {
			$col['name'] = (int) $i;
		}
	}
	if ( $col['name'] < 0 ) {
		$col['name'] = 0;
	}
	$duas = flxc_bulk_duas();
	$out  = array();
	$err  = array();
	$warn = array();
	$seen = array();
	foreach ( (array) $p['rows'] as $ri => $r ) {
		$line = (int) $ri + ( empty( $p['from_image'] ) ? 2 : 1 ); // Excel satır no (1 = başlık); fotoğrafta liste sırası.
		$name = trim( preg_replace( '/\s+/u', ' ', sanitize_text_field( (string) ( $r[ $col['name'] ] ?? '' ) ) ) );
		$cnt  = $col['count'] >= 0 ? trim( (string) ( $r[ $col['count'] ] ?? '' ) ) : '';
		$dua  = $col['dua'] >= 0 ? trim( (string) ( $r[ $col['dua'] ] ?? '' ) ) : '';
		$text = $col['text'] >= 0 ? trim( sanitize_textarea_field( (string) ( $r[ $col['text'] ] ?? '' ) ) ) : '';
		if ( '' === $name && '' === $dua && '' === $text && '' === $cnt ) {
			continue;
		}
		if ( '' === $name ) {
			$err[] = sprintf( 'Satır %d: kimin adına boş.', $line );
			continue;
		}
		if ( false !== strpos( $name, '?' ) ) {
			$err[] = sprintf( 'Satır %1$d: isim tam okunamadı ("%2$s").', $line, $name );
			continue;
		}
		$n = '' === $cnt ? 1 : (int) $cnt;
		if ( $n < 1 || ( '' !== $cnt && ! preg_match( '/^\d+([.,]0+)?$/', $cnt ) ) ) {
			$err[] = sprintf( 'Satır %1$d (%2$s): adet "%3$s" geçersiz.', $line, $name, $cnt );
			continue;
		}
		$key = '';
		if ( '' !== $dua ) {
			$key = flxc_bulk_dua_key( $dua, $duas );
			if ( '' === $key && '' === $text ) {
				$err[] = sprintf( 'Satır %1$d (%2$s): "%3$s" duası yok. Seçenekler: %4$s.', $line, $name, $dua, implode( ', ', $duas ) );
				continue;
			}
		}
		if ( '' !== $text && mb_strlen( $text ) < 20 ) {
			$err[] = sprintf( 'Satır %1$d (%2$s): dua metni çok kısa.', $line, $name );
			continue;
		}
		$nk = flxc_sq_name_key( $name );
		if ( isset( $seen[ $nk ] ) && ! preg_match( '/niyet/u', $nk ) ) {
			$warn[] = sprintf( 'Satır %1$d: "%2$s" %3$d. satırda da var.', $line, $name, $seen[ $nk ] );
		}
		$seen[ $nk ] = $seen[ $nk ] ?? $line;
		for ( $i = 0; $i < $n; $i++ ) {
			$out[] = array(
				'name' => mb_substr( $name, 0, 120 ),
				'key'  => $key,
				'text' => mb_substr( $text, 0, 3000 ),
				'src'  => $line,
			);
		}
	}
	return array( 'rows' => $out, 'errors' => $err, 'warnings' => $warn );
}

/**
 * Satırlar → beneficiaries + row_duas + adet. Aynı isim (bulk'ta da) build_order'da birleştiği için satırlar ilk
 * görünüş sırasına göre gruplanır ve dua satır numaraları bu sıraya göre verilir.
 */
function flxc_bulk_order_args( array $rows ) {
	$groups = array();
	foreach ( $rows as $r ) {
		$groups[ flxc_bot_lower( $r['name'] ) ][] = $r;
	}
	$duas  = flxc_bulk_duas();
	$benef = array();
	$rd    = array();
	$n     = 0;
	foreach ( $groups as $g ) {
		$benef[] = array( 'name' => $g[0]['name'], 'count' => count( $g ) );
		foreach ( $g as $r ) {
			++$n;
			if ( '' !== $r['text'] ) {
				$rd[ $n ] = array( 'key' => '' !== $r['key'] ? $r['key'] : 'custom', 'text' => $r['text'], 'custom' => true, 'name' => '' !== $r['key'] ? ( $duas[ $r['key'] ] ?? '' ) : '' );
			} elseif ( '' !== $r['key'] ) {
				$rd[ $n ] = array( 'key' => $r['key'], 'text' => '', 'name' => $duas[ $r['key'] ] ?? '' );
			}
		}
	}
	return array(
		'quantity'      => $n,
		'beneficiaries' => $benef,
		'row_duas'      => $rd,
	);
}

/** 1.81.0: son 3 günde gelen fotoğraf ya da PDF (verilen mesaj no öncelikli). */
function flxc_bulk_find_image( $chat, $msg_id = 0 ) {
	if ( empty( $chat['id'] ) ) {
		return null;
	}
	$ok = static function ( $m ) {
		return 'in' === $m['direction'] && ( 'image' === $m['type'] || ( 'document' === $m['type'] && preg_match( '/\.pdf$/i', (string) $m['media_name'] ) ) );
	};
	if ( $msg_id ) {
		$m = flxc_get_message( (int) $msg_id );
		return $m && (int) $m['chat_id'] === (int) $chat['id'] && $ok( $m ) ? $m : null;
	}
	$cut = ( time() - 3 * DAY_IN_SECONDS ) * 1000;
	foreach ( array_reverse( flxc_recent_messages( (int) $chat['id'], 72, 30, 200 ) ) as $m ) {
		if ( (int) $m['ts'] < $cut ) {
			break;
		}
		if ( $ok( $m ) ) {
			return $m;
		}
	}
	return null;
}

/**
 * 1.81.0 (Ahmet): fotoğraftaki listeyi (kimin adına, adet, dua) okur; Excel ile aynı denetimden geçer.
 * Okunamayan satır uydurulmaz: model emin değilse "?" yazar, denetim onu hata olarak gösterir.
 *
 * @return array{header:string[],rows:array}|WP_Error
 */
function flxc_bulk_image_load( array $m ) {
	if ( ! function_exists( 'flxc_rcheck_model' ) ) {
		return new WP_Error( 'flxc_bulk', 'Görsel okuma kapalı.' );
	}
	$path = flxc_message_media_path( $m );
	if ( is_wp_error( $path ) || ! is_readable( $path ) || filesize( $path ) > 8 * MB_IN_BYTES ) {
		return new WP_Error( 'flxc_bulk', 'Fotoğraf okunamadı.' );
	}
	$m    = flxc_get_message( (int) $m['id'] );
	$mime = strtolower( explode( ';', (string) $m['media_mime'] )[0] );
	$data = 'data:' . ( '' !== $mime ? $mime : 'image/jpeg' ) . ';base64,' . base64_encode( (string) file_get_contents( $path ) ); // phpcs:ignore
	$part = 'application/pdf' === $mime
		? array( 'type' => 'file', 'file' => array( 'filename' => 'liste.pdf', 'file_data' => $data ) )
		: array( 'type' => 'image_url', 'image_url' => array( 'url' => $data ) );
	$duas = implode( ', ', array_keys( flxc_bulk_duas() ) );
	$sys  = "Sana bir kurban / bağış isim listesinin fotoğrafı veriliyor (el yazısı, ekran görüntüsü ya da tablo). Her satırı oku.\n"
		. 'Yalnız şu JSON: {"rows":[{"name":"kimin adına (aynen)","count":1,"dua":"dua adı ya da boş","text":"satırda ayrıca yazılmış dua metni ya da boş"}], "is_list": true|false}. '
		. 'Okuyamadığın harfi tahmin etme, yerine ? koy. Başlık, toplam, tarih gibi isim olmayan satırları alma. Bilinen dua adları: ' . $duas . '.';
	$msgs = array(
		array( 'role' => 'system', 'content' => $sys ),
		array( 'role' => 'user', 'content' => array( array( 'type' => 'text', 'text' => '' !== trim( (string) $m['body'] ) ? 'Açıklama: ' . mb_substr( (string) $m['body'], 0, 300 ) : 'Liste:' ), $part ) ),
	);
	$opts = array( 'temperature' => 0, 'max_tokens' => 4000, 'timeout' => 45 );
	if ( 'file' === $part['type'] ) {
		$opts['plugins'] = array( array( 'id' => 'file-parser', 'pdf' => array( 'engine' => 'pdf-text' ) ) );
	}
	$model = flxc_rcheck_model();
	$j     = null;
	foreach ( array_unique( array( $model, flxc_rcheck_fallback_model( $model ) ) ) as $try ) {
		$r = flxc_ai_chat( $msgs, $opts + array( 'model' => $try, 'cache' => '' ) );
		if ( is_wp_error( $r ) ) {
			if ( in_array( (int) ( $r->get_error_data()['http'] ?? 0 ), array( 401, 402, 403 ), true ) ) {
				break;
			}
			continue;
		}
		$j = preg_match( '/\{.*\}/s', (string) ( $r['content'] ?? '' ), $mm ) ? json_decode( $mm[0], true ) : null;
		if ( is_array( $j ) ) {
			break;
		}
	}
	if ( ! is_array( $j ) || empty( $j['rows'] ) || ( isset( $j['is_list'] ) && ! $j['is_list'] ) ) {
		return new WP_Error( 'flxc_bulk', 'Fotoğrafta okunabilir bir isim listesi bulunamadı. Daha net bir fotoğraf ya da Excel iste.' );
	}
	$head = array_values( flxc_bulk_heads() );
	$rows = array();
	foreach ( array_slice( (array) $j['rows'], 0, flxc_bulk_max() + 1 ) as $r ) {
		if ( ! is_array( $r ) ) {
			continue;
		}
		$rows[] = array( (string) ( $r['name'] ?? '' ), (string) max( 1, (int) ( $r['count'] ?? 1 ) ), (string) ( $r['dua'] ?? '' ), (string) ( $r['text'] ?? '' ) );
	}
	return array( 'header' => $head, 'rows' => $rows, 'from_image' => true );
}

/** staff_bulk aracı. */
function flxc_bulk_tool__lazy( array $id, array $a, $chat, array &$state, array &$ctx, $sandbox, $save ) {
	if ( ! function_exists( 'flxc_sq_xlsx' ) ) {
		return array( 'ok' => false, 'error' => 'Excel desteği yok.' );
	}
	$action = (string) ( $a['action'] ?? 'read' );
	if ( 'sample' === $action ) {
		return flxc_bulk_sample( $ctx );
	}
	if ( 'clear' === $action ) {
		unset( $state['bulk'] );
		$save( $state );
		return array( 'ok' => true, 'note' => 'Toplu liste temizlendi.' );
	}
	// Dosya: test sohbetinde eklenen ya da sohbete son gelen Excel / CSV (staff_file_read ile aynı yol).
	$h = null;
	if ( ! empty( $state['sq_tdocs'] ) && empty( $a['message'] ) ) {
		$td = (array) end( $state['sq_tdocs'] );
		$h  = array( 'name' => (string) $td['name'], 'tkey' => (string) $td['key'] );
	} else {
		$m = flxc_sq_find_doc( $chat, (int) ( $a['message'] ?? 0 ) );
		if ( $m ) {
			$h = array( 'name' => (string) $m['media_name'], 'msg' => (int) $m['id'] );
		}
	}
	// 1.81.0: Excel yoksa fotoğraf / PDF liste (el yazısı, ekran görüntüsü): görsel okuyan model satırlara çevirir.
	$img = null;
	if ( ! $h && ! $sandbox ) {
		$img = flxc_bulk_find_image( $chat, (int) ( $a['message'] ?? 0 ) );
	}
	if ( ! $h && ! $img ) {
		return array( 'ok' => false, 'error' => 'Son 3 günde gelen Excel (.xlsx), CSV ya da liste fotoğrafı yok. Örnek dosya için staff_bulk(action=sample).' );
	}
	if ( $img ) {
		$h = array( 'name' => '' !== (string) $img['media_name'] ? (string) $img['media_name'] : 'foto', 'msg' => (int) $img['id'] );
	}
	$p = $img ? flxc_bulk_image_load( $img ) : flxc_sq_file_load( $h, $chat );
	if ( is_wp_error( $p ) ) {
		return array( 'ok' => false, 'error' => $p->get_error_message() );
	}
	$r = flxc_bulk_parse( $p );
	if ( $r['errors'] ) {
		return array(
			'ok'     => false,
			'file'   => $h['name'],
			'errors' => array_slice( $r['errors'], 0, 15 ),
			'more'   => max( 0, count( $r['errors'] ) - 15 ),
			'error'  => 'Dosyada düzeltilecek satırlar var; hiçbiri eklenmedi. Hataları satır numarasıyla kısaca personele yaz ve düzeltilmiş dosyayı iste (ya da "şu satırı çıkar" derse dosyayı düzeltip yeniden göndermesini söyle).',
		);
	}
	$append = 'append' === (string) ( $a['mode'] ?? '' ) && ! empty( $state['bulk']['rows'] );
	$rows   = $append ? array_merge( (array) $state['bulk']['rows'], $r['rows'] ) : $r['rows'];
	if ( ! $rows ) {
		return array( 'ok' => false, 'error' => 'Dosyada satır yok.' );
	}
	if ( count( $rows ) > flxc_bulk_max() ) {
		return array( 'ok' => false, 'error' => sprintf( 'Bir kayıtta en çok %d satır olur (dosyayla %d). Listeyi bölüp ayrı kayıtlar açın.', flxc_bulk_max(), count( $rows ) ) );
	}
	if ( $append ) {
		$keys = array();
		foreach ( (array) $state['bulk']['rows'] as $o ) {
			$keys[ flxc_sq_name_key( $o['name'] ) ] = true;
		}
		foreach ( $r['rows'] as $o ) {
			$k = flxc_sq_name_key( $o['name'] );
			if ( isset( $keys[ $k ] ) && ! preg_match( '/niyet/u', $k ) ) {
				$r['warnings'][] = sprintf( '"%s" önceki listede de var.', $o['name'] );
				unset( $keys[ $k ] );
			}
		}
	}
	$state['bulk'] = array(
		'rows' => $rows,
		'file' => $h['name'],
		'at'   => time(),
	);
	$save( $state );
	$out = array(
		'ok'       => true,
		'file'     => $h['name'],
		'rows'     => count( $rows ),
		'added'    => count( $r['rows'] ),
		'warnings' => array_slice( array_unique( $r['warnings'] ), 0, 10 ),
	);
	// Önizleme varsa (tür + ödeyecek kişi belli) satırlarla hemen yeniden hazırlanır; özet + tablo sistemden gider.
	$sp = (array) ( $state['staff_preview'] ?? array() );
	$ty = (int) ( $a['type_id'] ?? ( $sp['type_id'] ?? 0 ) );
	if ( $ty ) {
		$args = array_diff_key( $sp, array_flip( array( 'at', 'dua_out', 'dua_custom_text', 'beneficiaries', 'row_duas', 'quantity' ) ) );
		foreach ( array( 'type_id', 'option', 'donor_name', 'donor_phone', 'dua_key' ) as $k ) {
			if ( ! empty( $a[ $k ] ) ) {
				$args[ $k ] = $a[ $k ];
			}
		}
		$args['type_id']   = $ty;
		$args['bulk']      = true;
		$args['row_duas']  = array(); // yeni dosya: satır duaları dosyadan baştan
		$args['confirmed'] = false;
		$res               = flxc_staff_create_donation( $id, $args, $chat, $state, $ctx, $sandbox, $save );
		if ( empty( $res['sent'] ) ) {
			$out['ok']    = false;
			$out['error'] = 'Satırlar alındı ama özet hazırlanamadı: ' . (string) ( $res['error'] ?? '' );
			return $out;
		}
		$out['sent'] = 'summary_after';
		$out['note'] = 'Özet ve tablo görseli sistemden gidiyor; satırları yazma. Uyarı varsa kısaca söyle, onay iste. Onayda staff_create_donation(confirmed=true, bulk=true). Satır duası değişikliği edit_dua rows ile; yeni dosya gelirse staff_bulk(mode=append ya da replace).';
		return $out;
	}
	$out['note'] = 'Satırlar alındı. Tür ve ödeyecek kişi belli değil: donation_options ile türü bul, sonra staff_create_donation(confirmed=false, bulk=true, type_id, option, donor_name, donor_phone) çağır; beneficiaries / quantity verme (dosyadan gelir).';
	return $out;
}

/**
 * staff_create_donation içinde: bulk=true (ya da son önizleme toplu ise) adet, isimler ve satır duaları dosyadan.
 * Elle verilen row_duas (edit_dua) dosyanın üstüne yazılır.
 */
function flxc_bulk_apply__lazy( array $a, array $state ) {
	$sp   = (array) ( $state['staff_preview'] ?? array() );
	$rows = (array) ( $state['bulk']['rows'] ?? array() );
	if ( ! $rows ) {
		return $a;
	}
	$use = ! empty( $a['bulk'] ) || ( empty( $a['beneficiaries'] ) && ! empty( $sp['bulk'] ) && (int) ( $sp['type_id'] ?? 0 ) === (int) ( $a['type_id'] ?? 0 ) );
	if ( ! $use ) {
		return $a;
	}
	$b                  = flxc_bulk_order_args( $rows );
	$a['bulk']          = true;
	$a['quantity']      = $b['quantity'];
	$a['beneficiaries'] = $b['beneficiaries'];
	// Onayda model row_duas vermez: son önizlemedeki (edit_dua ile değişmiş) satır duaları korunur.
	$own                = array_key_exists( 'row_duas', $a ) ? (array) $a['row_duas'] : ( ! empty( $sp['bulk'] ) ? (array) ( $sp['row_duas'] ?? array() ) : array() );
	$a['row_duas']      = array_replace( $b['row_duas'], $own );
	return $a;
}
