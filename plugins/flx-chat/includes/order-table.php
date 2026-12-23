<?php
/**
 * 1.75.0 (Ahmet): 2'den fazla adetli bağışta onay özetinin yanında tablo görseli. Satırlar sunucudan gelir
 * (model çizmez): sıra, kimin adına, tür, dua, dua metni (kişinin adıyla), tutar. SVG, Flux AI'ın görsel
 * çeviricisiyle (Imagick / Gotenberg, `flxai_render_widget`) PNG'ye çevrilip özet metninden hemen önce gider.
 * Çevirici yoksa görsel atlanır, özet metni her zaman gider.
 *
 * Filtreler: `flxc_bot_order_table` (aç/kapa, en az adet), `flxc_bot_order_table_rows` (satırlar; kurban
 * eklentisi duayı satırın adıyla işler), `flxc_bot_order_table_colors`.
 *
 * @flx-lazy
 * @package FLX_Cagri
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/bot.php';
require_once __DIR__ . '/integrations.php';

/** Görsel gönderilebilir mi (çevirici var, adet eşiği geçildi). */
function flxc_bot_order_table_on( array $o ) {
	$min = (int) apply_filters( 'flxc_bot_order_table', 3, $o );
	if ( $min < 1 || (int) ( $o['qty'] ?? 0 ) < $min || ! function_exists( 'flxai_render_widget' ) ) {
		return false;
	}
	if ( get_transient( 'flxc_widgets_unavail' ) ) {
		return false;
	}
	return ! function_exists( 'flxai_widget_renderer' ) || '' !== flxai_widget_renderer() || has_filter( 'flxai_render_widget' );
}

/**
 * Tablonun satırları: her adet bir satır (flxc_bot_order_rows + tür + birim tutar).
 *
 * @return array<int,array{name:string,kind:string,dua:string,dua_text:string,amount:float}>
 */
function flxc_bot_order_table_rows( array $o, array $state = array() ) {
	$qty  = max( 1, (int) ( $o['qty'] ?? 1 ) );
	$kind = (string) ( $o['title'] ?? '' );
	if ( ! empty( $o['label'] ) && false === mb_stripos( $kind, (string) $o['label'] ) ) {
		$kind = (string) $o['label'];
	}
	// 1.82.0: ek bağış (zekât gibi) satırlara bölünmez; birim fiyat kaydın kendi birim fiyatı.
	$unit = ! empty( $o['unit_price'] ) ? (float) $o['unit_price'] : round( ( (float) ( $o['amount'] ?? 0 ) - (float) ( $o['extras_total'] ?? 0 ) ) / $qty, 2 );
	$rows = array();
	foreach ( flxc_bot_order_rows( $o, $state ) as $r ) {
		$rows[] = array(
			'name'     => $r['name'],
			'kind'     => $kind,
			'dua'      => $r['dua_name'],
			'dua_text' => $r['text'],
			'amount'   => $unit,
		);
	}
	return (array) apply_filters( 'flxc_bot_order_table_rows', $rows, $o, $state );
}

/** Site markasının iki rengi (tema paletinden: primary + leaf/accent), yoksa lacivert + altın. */
function flxc_bot_order_table_colors() {
	$c = array( 'main' => '#063762', 'accent' => '#F4B01E' );
	if ( function_exists( 'wp_get_global_settings' ) ) {
		$pal = (array) wp_get_global_settings( array( 'color', 'palette', 'theme' ) );
		foreach ( $pal as $p ) {
			$slug = (string) ( $p['slug'] ?? '' );
			$hex  = (string) ( $p['color'] ?? '' );
			if ( ! preg_match( '/^#[0-9a-f]{6}$/i', $hex ) ) {
				continue;
			}
			if ( 'primary' === $slug ) {
				$c['main'] = $hex;
			} elseif ( in_array( $slug, array( 'leaf', 'accent', 'secondary' ), true ) && '#F4B01E' === $c['accent'] ) {
				$c['accent'] = $hex;
			}
		}
	}
	return (array) apply_filters( 'flxc_bot_order_table_colors', $c );
}

/** Kaba metin genişliği (Arimo / Liberation Sans), px. */
function flxc_svg_text_w( $text, $size, $bold = false ) {
	$w = 0.0;
	foreach ( preg_split( '//u', (string) $text, -1, PREG_SPLIT_NO_EMPTY ) as $ch ) {
		if ( preg_match( '/[ilI.,;:!\'|ıİ]/u', $ch ) ) {
			$w += 0.26;
		} elseif ( preg_match( '/[fjrt() ]/u', $ch ) ) {
			$w += 0.33;
		} elseif ( preg_match( '/[mwMW]/u', $ch ) ) {
			$w += 0.83;
		} elseif ( preg_match( '/\p{Lu}|[0-9]/u', $ch ) ) {
			$w += 0.66;
		} else {
			$w += 0.53;
		}
	}
	return $w * $size * ( $bold ? 1.06 : 1 );
}

/** Metni verilen genişliğe sığacak satırlara böler. */
function flxc_svg_wrap( $text, $size, $max ) {
	$out = array();
	foreach ( preg_split( '/\R/u', trim( (string) $text ) ) as $para ) {
		$cur = '';
		foreach ( preg_split( '/\s+/u', trim( $para ), -1, PREG_SPLIT_NO_EMPTY ) as $w ) {
			$try = '' === $cur ? $w : $cur . ' ' . $w;
			if ( '' !== $cur && flxc_svg_text_w( $try, $size ) > $max ) {
				$out[] = $cur;
				$cur   = $w;
			} else {
				$cur = $try;
			}
		}
		$out[] = $cur;
	}
	return $out;
}

/** Tek satıra sığmayan metni "…" ile kısaltır. */
function flxc_svg_fit( $text, $size, $max, $bold = false ) {
	$text = (string) $text;
	if ( flxc_svg_text_w( $text, $size, $bold ) <= $max ) {
		return $text;
	}
	while ( mb_strlen( $text ) > 1 && flxc_svg_text_w( $text . '…', $size, $bold ) > $max ) {
		$text = mb_substr( $text, 0, -1 );
	}
	return rtrim( $text ) . '…';
}

/**
 * Tablonun SVG'si; gösterilmeyecekse ''.
 *
 * @param array $o     Sipariş (flxc_bot_build_order).
 * @param array $state Asistan durumu (full, payer_phone).
 */
function flxc_bot_order_table_svg( array $o, array $state = array(), $page = 0 ) {
	if ( ! flxc_bot_order_table_on( $o ) ) {
		return '';
	}
	$all = flxc_bot_order_table_rows( $o, $state );
	if ( ! $all ) {
		return '';
	}
	// Toplu kayıtta (Excel) uzun tablo sayfalara bölünür; her sayfa ayrı görsel.
	$per   = flxc_bot_order_table_per_page();
	$pages = (int) ceil( count( $all ) / $per );
	$page  = max( 0, min( (int) $page, $pages - 1 ) );
	$off   = $page * $per;
	$rows  = array_slice( $all, $off, $per );
	$e   = static function ( $s ) {
		return htmlspecialchars( (string) $s, ENT_QUOTES | ENT_XML1, 'UTF-8' );
	};
	$col = flxc_bot_order_table_colors();
	$cur = (string) ( $o['currency'] ?? '' );
	$w   = 1200;
	$pad = 40;
	$ink = '#1f2937';
	$mut = '#6b7280';
	$has = false;
	foreach ( $rows as $r ) {
		if ( '' !== trim( (string) $r['dua_text'] ) ) {
			$has = true;
		}
	}
	// Sütunlar: #, kimin adına, tür, dua, dua metni (varsa), tutar.
	$x = array(
		'n'    => $pad + 14,
		'name' => $pad + 56,
		'kind' => $pad + ( $has ? 300 : 520 ),
		'dua'  => $pad + ( $has ? 420 : 720 ),
		'txt'  => $pad + 580,
		'amt'  => $w - $pad - 14,
	);
	$name_w = $x['kind'] - $x['name'] - 16;
	$txt_w  = $x['amt'] - 120 - $x['txt'];
	$fs     = 17;
	$lh     = 24;
	$head   = 200;
	$th     = 52;
	$body   = '';
	$y      = 0;
	$i      = 0;
	$sum    = 0.0;
	$duas   = array();
	foreach ( $rows as $r ) {
		++$i;
		$sum  += (float) $r['amount'];
		$lines = $has && '' !== trim( (string) $r['dua_text'] ) ? flxc_svg_wrap( $r['dua_text'], $fs, $txt_w ) : array();
		$rh    = max( 56, count( $lines ) * $lh + 26 );
		$cy    = $y + 36;
		if ( '' !== $r['dua'] ) {
			$duas[ $r['dua'] ] = ( $duas[ $r['dua'] ] ?? 0 ) + 1;
		}
		if ( 0 === $i % 2 ) {
			$body .= '<rect x="' . $pad . '" y="' . $y . '" width="' . ( $w - 2 * $pad ) . '" height="' . $rh . '" fill="#f6f7f9"/>';
		}
		$body .= '<line x1="' . $pad . '" x2="' . ( $w - $pad ) . '" y1="' . ( $y + $rh ) . '" y2="' . ( $y + $rh ) . '" stroke="#e5e7eb"/>';
		$body .= '<text x="' . $x['n'] . '" y="' . $cy . '" font-size="21" fill="' . $mut . '">' . ( $off + $i ) . '</text>';
		$body .= '<text x="' . $x['name'] . '" y="' . $cy . '" font-size="21" font-weight="700" fill="' . $ink . '">' . $e( flxc_svg_fit( $r['name'], 21, $name_w, true ) ) . '</text>';
		$body .= '<text x="' . $x['kind'] . '" y="' . $cy . '" font-size="19" fill="' . $ink . '">' . $e( flxc_svg_fit( $r['kind'], 19, $x['dua'] - $x['kind'] - 12 ) ) . '</text>';
		if ( '' !== $r['dua'] ) {
			$label = flxc_svg_fit( $r['dua'], 17, ( $has ? $x['txt'] : $x['amt'] - 130 ) - $x['dua'] - 40, true );
			$pw    = flxc_svg_text_w( $label, 17, true ) + 26;
			$body .= '<rect x="' . $x['dua'] . '" y="' . ( $y + 13 ) . '" width="' . round( $pw ) . '" height="30" rx="15" fill="#FEF3D6" stroke="' . $e( $col['accent'] ) . '"/>';
			$body .= '<text x="' . round( $x['dua'] + $pw / 2 ) . '" y="' . ( $y + 34 ) . '" font-size="17" font-weight="700" fill="#7a5300" text-anchor="middle">' . $e( $label ) . '</text>';
		}
		foreach ( $lines as $k => $l ) {
			$body .= '<text x="' . $x['txt'] . '" y="' . ( $y + 34 + $k * $lh ) . '" font-size="' . $fs . '" fill="' . $ink . '">' . $e( $l ) . '</text>';
		}
		$body .= '<text x="' . $x['amt'] . '" y="' . $cy . '" font-size="19" fill="' . $ink . '" text-anchor="end">' . $e( flxc_money( (float) $r['amount'], $cur ) ) . '</text>';
		$y    += $rh;
	}
	$h     = $head + $th + $y + 140;
	$title = (string) apply_filters( 'flxc_bot_order_table_title', __( 'Donation summary', 'flx-chat' ), $o );
	if ( $pages > 1 ) {
		$title .= ' (' . ( $page + 1 ) . '/' . $pages . ')';
	}
	$payer = trim( (string) ( $state['full'] ?? '' ) );
	$ph    = ! empty( $state['payer_phone'] ) ? flxc_format_phone( flxc_normalize_phone( (string) $state['payer_phone'] ) ) : '';
	$svg   = '<svg xmlns="http://www.w3.org/2000/svg" width="' . $w . '" height="' . $h . '" viewBox="0 0 ' . $w . ' ' . $h . '" font-family="Arimo, Liberation Sans, Arial, Helvetica, sans-serif">';
	$svg  .= '<rect width="' . $w . '" height="' . $h . '" fill="#ffffff"/><rect width="' . $w . '" height="10" fill="' . $e( $col['main'] ) . '"/><rect y="10" width="' . $w . '" height="4" fill="' . $e( $col['accent'] ) . '"/>';
	$svg  .= '<text x="' . $pad . '" y="76" font-size="36" font-weight="700" fill="' . $e( $col['main'] ) . '">' . $e( $title ) . '</text>';
	$svg  .= '<text x="' . ( $w - $pad ) . '" y="76" font-size="22" fill="' . $mut . '" text-anchor="end">' . $e( function_exists( 'flx_date' ) ? flx_date( time(), 'j F Y' ) : wp_date( 'j F Y' ) ) . '</text>';
	$ly    = 120;
	if ( '' !== $payer || '' !== $ph ) {
		$svg .= '<text x="' . $pad . '" y="' . $ly . '" font-size="23" fill="' . $ink . '"><tspan fill="' . $mut . '">' . $e( __( 'Payer', 'flx-chat' ) ) . ': </tspan><tspan font-weight="700">' . $e( '' !== $payer ? $payer : '-' ) . '</tspan>' . ( '' !== $ph ? ' <tspan fill="' . $mut . '">(' . $e( $ph ) . ')</tspan>' : '' ) . '</text>';
		$ly  += 36;
	}
	$refs = array();
	foreach ( (array) ( $o['refs'] ?? array() ) as $r ) {
		$n      = trim( (string) ( $r['name'] ?? '' ) );
		$refs[] = ( '' !== $n ? $n : '' ) . ( ! empty( $r['phone'] ) ? ' (' . flxc_format_phone( (string) $r['phone'] ) . ')' : '' );
	}
	if ( $refs ) {
		$svg .= '<text x="' . $pad . '" y="' . $ly . '" font-size="23" fill="' . $ink . '"><tspan fill="' . $mut . '">' . $e( __( 'Reference', 'flx-chat' ) ) . ': </tspan>' . $e( flxc_svg_fit( implode( ', ', $refs ), 23, $w - 2 * $pad - 140 ) ) . '</text>';
	}
	$svg .= '<rect x="' . $pad . '" y="' . $head . '" width="' . ( $w - 2 * $pad ) . '" height="' . $th . '" rx="10" fill="' . $e( $col['main'] ) . '"/>';
	$hd   = array(
		array( 'n', '#', 'start' ),
		array( 'name', __( 'On behalf of', 'flx-chat' ), 'start' ),
		array( 'kind', __( 'Type', 'flx-chat' ), 'start' ),
	);
	if ( $duas ) {
		$hd[] = array( 'dua', __( 'Prayer', 'flx-chat' ), 'start' );
	}
	if ( $has ) {
		$hd[] = array( 'txt', __( 'Prayer text', 'flx-chat' ), 'start' );
	}
	$hd[] = array( 'amt', __( 'Amount', 'flx-chat' ), 'end' );
	foreach ( $hd as $c ) {
		$svg .= '<text x="' . $x[ $c[0] ] . '" y="' . ( $head + 34 ) . '" font-size="20" font-weight="700" fill="#ffffff" text-anchor="' . $c[2] . '">' . $e( $c[1] ) . '</text>';
	}
	$svg .= '<g transform="translate(0,' . ( $head + $th ) . ')">' . $body . '</g>';
	$fy   = $head + $th + $y + 18;
	$unit = '' !== (string) ( $o['unit'] ?? '' ) ? (string) $o['unit'] : __( 'unit', 'flx-chat' );
	$tot  = number_format_i18n( count( $all ) ) . ' ' . $unit;
	if ( $pages > 1 ) {
		$duas = array();
		foreach ( $all as $r ) {
			if ( '' !== $r['dua'] ) {
				$duas[ $r['dua'] ] = ( $duas[ $r['dua'] ] ?? 0 ) + 1;
			}
		}
	}
	$mix  = array();
	if ( count( $duas ) > 1 ) {
		foreach ( $duas as $k => $v ) {
			$mix[] = $k . ' ' . number_format_i18n( $v );
		}
	}
	$svg .= '<rect x="' . $pad . '" y="' . $fy . '" width="' . ( $w - 2 * $pad ) . '" height="66" rx="12" fill="#EEF3F8"/>';
	/* translators: %s: count and unit, e.g. "13 kurban" */
	$svg .= '<text x="' . ( $pad + 22 ) . '" y="' . ( $fy + 42 ) . '" font-size="24" fill="' . $e( $col['main'] ) . '"><tspan font-weight="700">' . $e( sprintf( __( 'Total %s', 'flx-chat' ), $tot ) ) . '</tspan>' . ( $mix ? '<tspan fill="' . $mut . '">  ·  ' . $e( flxc_svg_fit( implode( ' · ', $mix ), 22, 560 ) ) . '</tspan>' : '' ) . '</text>';
	$svg .= '<text x="' . ( $w - $pad - 22 ) . '" y="' . ( $fy + 43 ) . '" font-size="30" font-weight="700" fill="' . $e( $col['main'] ) . '" text-anchor="end">' . $e( flxc_money( (float) ( $o['amount'] ?? $sum ), $cur ) ) . '</text>';
	$svg .= '</svg>';
	return (string) apply_filters( 'flxc_bot_order_table_svg', $svg, $o, $state, $rows );
}

/** Bir görseldeki en çok satır (vars. 25; filtre `flxc_bot_order_table_per_page`). */
function flxc_bot_order_table_per_page() {
	return max( 5, (int) apply_filters( 'flxc_bot_order_table_per_page', 25 ) );
}

/**
 * Tablonun tüm sayfaları (en çok 10 görsel); gösterilmeyecekse boş dizi.
 *
 * @return string[]
 */
function flxc_bot_order_table_svgs__lazy( array $o, array $state = array() ) {
	if ( ! flxc_bot_order_table_on( $o ) ) {
		return array();
	}
	$pages = min( 10, (int) ceil( max( 1, (int) ( $o['qty'] ?? 1 ) ) / flxc_bot_order_table_per_page() ) );
	$out   = array();
	for ( $p = 0; $p < $pages; $p++ ) {
		$svg = flxc_bot_order_table_svg( $o, $state, $p );
		if ( '' !== $svg ) {
			$out[] = $svg;
		}
	}
	return $out;
}
