<?php
/**
 * 3.1.0: draws a receipt (FLXPAY_Slip) as an A4 PDF with the engine and the fonts of Flux Certificates.
 * Measures are written in the design's pixels (794 × 1123 = A4 at 96 dpi) and turned into points here.
 *
 * @package FLX_POS
 */

defined( 'ABSPATH' ) || exit;

final class FLXPAY_Slip_Pdf {

	const W = 794;
	const H = 1123;

	/** Card: left edge, inner left edge, inner width. */
	const CARD  = 44;
	const INNER = 78;
	const WIDTH = 638;

	/** Right edges of the number columns (count, price of one, amount) and the width of the first column. */
	const COLS  = array( 456, 586, 716 );
	const FIRST = 300;

	/** Names printed at most; the page shows all of them. */
	const NAMES = 60;

	const INK  = '#14241b';
	const SOFT = '#5b6b62';

	/** @var TCPDF */
	private $pdf;

	/** @var array<string,string> weight => TCPDF font name */
	private $fonts = array();

	/** @var array<string,mixed> */
	private $d;

	/** @param array<string,mixed> $data FLXPAY_Slip::data(). */
	private function __construct( array $data ) {
		flxs_load_tcpdf();
		$this->d = $data;
		$pdf     = new TCPDF( 'P', 'pt', 'A4', true, 'UTF-8', false );
		$pdf->setPrintHeader( false );
		$pdf->setPrintFooter( false );
		$pdf->SetMargins( 0, 0, 0 );
		$pdf->SetAutoPageBreak( false );
		$pdf->setCellPaddings( 0, 0, 0, 0 );
		$pdf->setFontSubsetting( true );
		$pdf->SetCreator( 'Flux Payment' );
		$pdf->SetAuthor( (string) $data['brand']['name'] );
		$pdf->SetTitle( $data['title'] . ' ' . $data['number'] );
		$this->pdf = $pdf;
		$dir       = flxs_upload_dir()['dir'] . '/fonts/';
		if ( ! is_dir( $dir ) ) {
			flx_private_dir( $dir );
		}
		foreach ( array( '' => 'Montserrat-Regular', 's' => 'Montserrat-SemiBold', 'b' => 'Montserrat-Bold' ) as $k => $file ) {
			$name = TCPDF_FONTS::addTTFfont( FLXS_DIR . 'assets/fonts/' . $file . '.ttf', 'TrueTypeUnicode', '', 32, $dir );
			if ( ! $name ) {
				throw new RuntimeException( 'Font: ' . $file );
			}
			$pdf->AddFont( $name, '', $dir . $name . '.php' );
			$this->fonts[ $k ] = $name;
		}
	}

	/**
	 * @param array<string,mixed> $data FLXPAY_Slip::data().
	 * @return string PDF bytes; '' on failure (logged).
	 */
	public static function draw( array $data ): string {
		try {
			$me = new self( $data );
			$me->pages();
			return (string) $me->pdf->Output( 'makbuz.pdf', 'S' );
		} catch ( Throwable $e ) {
			error_log( 'Flux Payment, receipt PDF: ' . $e->getMessage() ); // phpcs:ignore WordPress.PHP.DevelopmentFunctions
			return '';
		}
	}

	/* ---------- Drawing helpers (pixels in, points out) ---------- */

	private static function pt( float $px ): float {
		return $px * 0.75;
	}

	/** @return array{0:int,1:int,2:int} */
	private static function rgb( string $hex ): array {
		return array( (int) hexdec( substr( $hex, 1, 2 ) ), (int) hexdec( substr( $hex, 3, 2 ) ), (int) hexdec( substr( $hex, 5, 2 ) ) );
	}

	private function font( string $weight, float $size, float $spacing = 0 ): void {
		$this->pdf->SetFont( $this->fonts[ $weight ], '', self::pt( $size ) );
		$this->pdf->setFontSpacing( self::pt( $spacing ) );
	}

	/** Text in a box; $y is the top of its first line. @return float Height in pixels. */
	private function text( float $x, float $y, float $w, string $text, string $weight, float $size, string $color, string $align = 'L', float $line = 1.5, float $spacing = 0 ): float {
		$this->font( $weight, $size, $spacing );
		$this->pdf->setCellHeightRatio( $line );
		$this->pdf->SetTextColorArray( self::rgb( $color ) );
		$this->pdf->MultiCell( self::pt( $w ), 0, $text, 0, $align, false, 1, self::pt( $x ), self::pt( $y ) );
		return $this->pdf->GetY() / 0.75 - $y;
	}

	/** One line that gets smaller until it fits. */
	private function fit( float $x, float $y, float $w, string $text, string $weight, float $size, string $color, string $align = 'L', float $min = 0.6 ): void {
		$this->font( $weight, $size );
		$have = $this->pdf->GetStringWidth( $text ) / 0.75;
		$to   = $have > $w ? max( $size * $min, $size * $w / $have * 0.99 ) : $size;
		$this->font( $weight, $to );
		$this->pdf->setCellHeightRatio( 1.3 );
		$this->pdf->SetTextColorArray( self::rgb( $color ) );
		$this->pdf->SetXY( self::pt( $x ), self::pt( $y + ( $size - $to ) ) );
		$this->pdf->Cell( self::pt( $w ), 0, $text, 0, 0, $align );
	}

	private function lines( float $w, string $text, string $weight, float $size, float $line ): float {
		$this->font( $weight, $size );
		$this->pdf->setCellHeightRatio( $line );
		return $this->pdf->getStringHeight( self::pt( $w ), $text ) / 0.75;
	}

	private function box( float $x, float $y, float $w, float $h, string $color, float $radius = 0 ): void {
		$fill = self::rgb( $color );
		if ( $radius > 0 ) {
			$this->pdf->RoundedRect( self::pt( $x ), self::pt( $y ), self::pt( $w ), self::pt( $h ), self::pt( $radius ), '1111', 'F', array(), $fill );
			return;
		}
		$this->pdf->Rect( self::pt( $x ), self::pt( $y ), self::pt( $w ), self::pt( $h ), 'F', array(), $fill );
	}

	private function rule( float $y ): void {
		$this->pdf->SetLineStyle( array( 'width' => 0.6, 'color' => array( 221, 230, 223 ) ) );
		$this->pdf->Line( self::pt( self::INNER ), self::pt( $y ), self::pt( self::INNER + self::WIDTH ), self::pt( $y ) );
	}

	/** Image inside a box, left and middle. */
	private function image( string $file, float $x, float $y, float $w, float $h ): void {
		if ( preg_match( '/\.svg$/i', $file ) ) {
			$svg = (string) file_get_contents( $file ); // phpcs:ignore WordPress.WP.AlternativeFunctions -- a file of this site
			if ( preg_match( '/viewBox="\s*[\d.-]+[ ,]+[\d.-]+[ ,]+([\d.]+)[ ,]+([\d.]+)/', $svg, $m ) && (float) $m[1] > 0 && (float) $m[2] > 0 ) {
				$k = min( $w / (float) $m[1], $h / (float) $m[2] );
				$this->pdf->ImageSVG( '@' . $svg, self::pt( $x ), self::pt( $y + ( $h - $k * (float) $m[2] ) / 2 ), self::pt( $k * (float) $m[1] ), self::pt( $k * (float) $m[2] ) );
			}
			return;
		}
		$size = wp_getimagesize( $file );
		if ( $size && $size[0] > 0 && $size[1] > 0 ) {
			$k = min( $w / $size[0], $h / $size[1] );
			$this->pdf->Image( $file, self::pt( $x ), self::pt( $y + ( $h - $k * $size[1] ) / 2 ), self::pt( $k * $size[0] ), self::pt( $k * $size[1] ) );
		}
	}

	/* ---------- Layout ---------- */

	private function pages(): void {
		$rows = array();
		foreach ( (array) $this->d['rows'] as $r ) {
			$names = (array) $r['names'];
			$more  = count( $names ) - self::NAMES;
			$text  = implode( ', ', array_slice( $names, 0, self::NAMES ) );
			if ( $more > 0 ) {
				/* translators: 1: names, 2: number of further names */
				$text = sprintf( __( '%1$s ve %2$s kişi daha', 'flx-payment' ), $text, number_format_i18n( $more ) );
			}
			/* translators: %s: names */
			$r['sub'] = '' !== $text ? sprintf( __( 'Adına: %s', 'flx-payment' ), $text ) : '';
			$w        = $r['count'] > 0 ? self::FIRST : 470;
			$r['sw']  = '' !== $r['sub'] && $this->lines( $w, $r['sub'], '', 14, 1.5 ) > 66 ? self::WIDTH : $w; // Many names: under the numbers too.
			$r['h']   = 15 + $this->lines( $w, (string) $r['title'], 'b', 16, 1.45 ) + ( '' !== $r['sub'] ? 5 + $this->lines( $r['sw'], $r['sub'], '', 14, 1.5 ) : 0 ) + 15;
			$rows[]   = $r;
		}
		$this->pdf->AddPage();
		$this->box( 0, 0, self::W, self::H, '#f7f9f4' );
		$this->header();
		$under = count( (array) $this->d['under'] ) + ( $this->long_donor() ? 0.6 : 0 );
		$top   = 292;
		$from  = $top + 34 + 50 + $under * 21 + 26;
		$page  = 0;
		while ( true ) {
			$y    = $from + 32;
			$here = array();
			while ( $rows && ( ! $here || $y + $rows[0]['h'] <= 1040 ) ) {
				$y     += $rows[0]['h'];
				$here[] = array_shift( $rows );
			}
			$total = ! $rows && $y + 100 <= 1080;
			$end   = $total ? $y + 8 + 62 + 28 : $y + 20;
			$this->card( $top, $end );
			if ( 0 === $page ) {
				$this->facts( $top + 34 );
			}
			$this->table( $from, $here );
			if ( $total ) {
				$this->total( $y + 8 );
				break;
			}
			$this->pdf->AddPage();
			$this->box( 0, 0, self::W, self::H, '#f7f9f4' );
			++$page;
			$top  = 60;
			$from = $top + 34;
			if ( ! $rows ) { // Only the total is left.
				$end = $top + 28 + 62 + 28;
				$this->card( $top, $end );
				$this->total( $top + 28 );
				break;
			}
		}
		if ( $end > 860 ) {
			$this->pdf->AddPage();
			$this->box( 0, 0, self::W, self::H, '#f7f9f4' );
			$end = 20;
		}
		$this->text( 64, max( $end + 56, min( 738, $end + 172 ) ), 610, (string) $this->d['thanks'], '', 17, self::INK, 'L', 1.6 );
		$this->foot();
	}

	private function header(): void {
		$dark = (string) $this->d['brand']['color'];
		$this->box( 0, 0, self::W, 330, $dark );
		$this->pdf->ImageSVG( '@<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 330" width="420" height="330"><path fill="#ffffff" fill-opacity="0.06" d="M150 330C130 170 230 40 420 0L420 180C390 270 290 330 150 330z"/><path fill="#ffffff" fill-opacity="0.06" d="M60 330C70 240 20 170 0 150C90 150 150 220 140 330z"/></svg>', self::pt( 374 ), 0, self::pt( 420 ), self::pt( 330 ) );
		$logo = FLXPAY_Slip::local_file( (string) $this->d['brand']['logo'] );
		if ( '' !== $logo && $this->d['brand']['on_dark'] ) {
			$this->image( $logo, 64, 48, 280, 72 );
		} elseif ( '' !== $logo ) { // Made for a light ground: it gets one.
			$this->box( 64, 44, 256, 80, '#ffffff', 14 );
			$this->image( $logo, 80, 54, 224, 60 );
		} else {
			$this->fit( 64, 66, 500, (string) $this->d['brand']['name'], 'b', 26, '#ffffff' );
		}
		$this->text( 64, 165, 400, self::upper( (string) $this->d['title'] ), 's', 14, (string) $this->d['brand']['accent'], 'L', 1.5, 2.6 );
		$this->fit( 64, 192, 420, flxpay_money( (float) $this->d['total'], (string) $this->d['currency'] ), 'b', 46, '#ffffff' );
		$this->fit( 480, 198, 250, (string) $this->d['number'], 'b', 15, '#ffffff', 'R' );
		$this->fit( 480, 223, 250, (string) $this->d['date'], '', 15, '#e3ebe5', 'R' );
	}

	private static function upper( string $s ): string {
		return mb_strtoupper( 0 === strpos( determine_locale(), 'tr' ) ? strtr( $s, array( 'i' => 'İ', 'ı' => 'I' ) ) : $s );
	}

	private function card( float $top, float $end ): void {
		foreach ( array( 9, 6, 3 ) as $i ) { // soft shadow
			$this->pdf->SetAlpha( 0.025 );
			$this->box( self::CARD - $i, $top - $i + 5, self::W - 2 * self::CARD + 2 * $i, $end - $top + 2 * $i, '#12391f', 18 + $i );
		}
		$this->pdf->SetAlpha( 1 );
		$this->box( self::CARD, $top, self::W - 2 * self::CARD, $end - $top, '#ffffff', 18 );
	}

	/** A company title that does not fit on one line in a readable size. */
	private function long_donor(): bool {
		$this->font( 's', 17 );
		return $this->pdf->GetStringWidth( (string) $this->d['donor'] ) / 0.75 > 330 * 1.2;
	}

	private function facts( float $y ): void {
		$cols = array(
			array( self::INNER, 330, (string) $this->d['party'], '' !== (string) $this->d['donor'] ? (string) $this->d['donor'] : '—' ),
			array( self::INNER + 346, 160, __( 'Ödeme', 'flx-payment' ), (string) $this->d['method'] ),
			array( self::INNER + 520, 118, (string) $this->d['ref_label'], (string) $this->d['ref'] ),
		);
		foreach ( $cols as $c ) {
			if ( '' === $c[3] ) {
				continue;
			}
			$this->text( $c[0], $y, $c[1], $c[2], '', 13, self::SOFT );
			if ( self::INNER === $c[0] && $this->long_donor() ) {
				$this->text( $c[0], $y + 23, $c[1], $c[3], 's', 14, self::INK, 'L', 1.4 );
				continue;
			}
			$this->fit( $c[0], $y + 22, $c[1], $c[3], 's', 17, self::INK, 'L', 0.55 );
		}
		$y += $this->long_donor() ? 14 : 0;
		foreach ( array_values( (array) $this->d['under'] ) as $i => $u ) {
			$this->fit( self::INNER, $y + 50 + 21 * $i, 460, (string) $u, '', 14, self::SOFT );
		}
	}

	/** @param list<array<string,mixed>> $rows Rows of this page. */
	private function table( float $y, array $rows ): void {
		$cur = (string) $this->d['currency'];
		$this->text( self::INNER, $y, self::FIRST, (string) $this->d['item'], 's', 13, self::SOFT );
		foreach ( array( __( 'Adet', 'flx-payment' ), __( 'Birim fiyat', 'flx-payment' ), __( 'Tutar', 'flx-payment' ) ) as $i => $t ) {
			$this->text( self::COLS[ $i ] - 126, $y, 126, $t, 's', 13, self::SOFT, 'R' );
		}
		$y += 32;
		foreach ( $rows as $r ) {
			$this->rule( $y );
			$w = $r['count'] > 0 ? self::FIRST : 470;
			$h = 15 + $this->text( self::INNER, $y + 15, $w, (string) $r['title'], 'b', 16, self::INK, 'L', 1.45 );
			if ( '' !== $r['sub'] ) {
				$this->text( self::INNER, $y + $h + 5, $r['sw'], $r['sub'], '', 14, self::SOFT );
			}
			if ( $r['count'] > 0 ) {
				$this->fit( self::COLS[0] - 74, $y + 16, 74, number_format_i18n( $r['count'] ), '', 16, self::INK, 'R' );
				$this->fit( self::COLS[1] - 118, $y + 16, 118, flxpay_money( (float) $r['unit'], $cur ), '', 16, self::INK, 'R' );
			}
			$this->fit( self::COLS[2] - 118, $y + 16, 118, flxpay_money( (float) $r['amount'], $cur ), 'b', 16, self::INK, 'R' );
			$y += $r['h'];
		}
	}

	private function total( float $y ): void {
		$this->box( self::INNER, $y, self::WIDTH, 62, FLXPAY_Slip::shade( (string) $this->d['brand']['accent'], 0.8 ), 12 );
		if ( '' !== $this->d['words'] ) {
			/* translators: %s: the amount in words */
			$line = sprintf( __( 'Yalnız %s', 'flx-payment' ), $this->d['words'] );
			$two  = $this->lines( 330, $line, '', 14, 1.4 ) > 24;
			$this->text( self::INNER + 20, $y + ( $two ? 13 : 21 ), 330, $line, '', $two ? 13 : 14, '#3e4f45', 'L', 1.4 );
		}
		$this->fit( self::INNER + 356, $y + 21, 72, __( 'Toplam', 'flx-payment' ), '', 16, self::INK, 'R' );
		$this->fit( self::INNER + 440, $y + 14, 178, flxpay_money( (float) $this->d['total'], (string) $this->d['currency'] ), 'b', 26, self::INK, 'R' );
	}

	private function foot(): void {
		$note = (string) $this->d['note'];
		$h    = $this->lines( 470, $note, '', 13, 1.55 );
		$this->text( 64, 1069 - $h, 470, $note, '', 13, self::SOFT, 'L', 1.55 );
		$who = (array) $this->d['signer'];
		$y   = 1069 - $h - 16;
		if ( '' !== (string) ( $who['title'] ?? '' ) ) {
			$y -= 24;
			$this->fit( 64, $y, 470, (string) $who['title'], '', 16, self::INK );
		}
		$this->fit( 64, $y - 29, 470, (string) ( $who['name'] ?? '' ), 'b', 20, self::INK );
		$this->box( 626, 919, 104, 104, '#ffffff', 10 );
		$this->pdf->write2DBarcode( (string) $this->d['url'], 'QRCODE,M', self::pt( 634 ), self::pt( 927 ), self::pt( 88 ), self::pt( 88 ), array( 'fgcolor' => self::rgb( (string) $this->d['brand']['color'] ), 'bgcolor' => false, 'padding' => 0 ) );
		$this->text( 600, 1029, 156, __( 'Doğrulamak için okutun', 'flx-payment' ), '', 12.5, self::SOFT, 'C', 1.4 );
	}
}
