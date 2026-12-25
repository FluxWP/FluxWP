<?php
/**
 * Metin belgesi PDF'i: sözleşme, politika, rapor gibi başlık ve paragraflardan oluşan A4 belge. Sertifika şablonu gerekmez;
 * aynı PDF motorunu ve yazı tiplerini kullanır. Belge: docs/flx-certificates/API.md.
 *
 * @package flx-certificates
 */

defined( 'ABSPATH' ) || exit;

final class FLXS_Document {

	/** Metinde kalabilen etiketler. Görsel ve stil yok: PDF motoru dosya ya da adres açmasın. */
	private const TAGS = array(
		'p'      => array(),
		'br'     => array(),
		'strong' => array(),
		'b'      => array(),
		'em'     => array(),
		'i'      => array(),
		'ul'     => array(),
		'ol'     => array(),
		'li'     => array(),
		'a'      => array( 'href' => true ),
	);

	/**
	 * @param array $doc title (dosya başlığı), brand (üstte ad; logoda ad yazıyorsa boş), logo (sunucudaki PNG/JPG yolu), color (#rrggbb), footer (altta metin),
	 *                   sections: list<array{title:string,note?:string,html:string,parts?:list<array{title:string,html:string}>}>.
	 *                   Her bölüm yeni sayfada başlar.
	 * @return string|WP_Error PDF içeriği.
	 */
	public static function pdf( array $doc ) {
		$doc += array( 'title' => '', 'brand' => get_bloginfo( 'name' ), 'logo' => '', 'color' => '#1f2937', 'footer' => '', 'sections' => array() );
		if ( ! $doc['sections'] ) {
			return new WP_Error( 'flxs_document', 'The document has no sections.' );
		}
		try {
			flxs_load_tcpdf();
			$pdf = new TCPDF( 'P', 'pt', 'A4', true, 'UTF-8', false );
			$pdf->setPrintHeader( false );
			$pdf->setPrintFooter( false );
			$pdf->SetMargins( 44, 44, 44 );
			$pdf->SetAutoPageBreak( true, 62 );
			$pdf->setCellPaddings( 0, 0, 0, 0 );
			$pdf->setCellHeightRatio( 1.45 );
			$pdf->setFontSubsetting( true );
			$pdf->SetCreator( 'Flux PDF & Certificates' );
			$pdf->SetAuthor( '' !== $doc['brand'] ? (string) $doc['brand'] : get_bloginfo( 'name' ) );
			$pdf->SetTitle( (string) $doc['title'] );
			$font  = self::font( $pdf );
			$color = self::rgb( (string) $doc['color'] );
			foreach ( array_values( $doc['sections'] ) as $i => $s ) {
				$pdf->AddPage();
				if ( 0 === $i ) {
					self::brand( $pdf, $font, (string) $doc['brand'], (string) $doc['logo'] );
				}
				$pdf->Bookmark( (string) $s['title'] );
				self::line( $pdf, $font, (string) $s['title'], 18, $color, 4 );
				if ( ! empty( $s['note'] ) ) {
					$pdf->SetFont( $font, '', 8.5 );
					$pdf->SetTextColor( 90, 113, 135 );
					$pdf->MultiCell( 0, 0, (string) $s['note'], 0, 'L', false, 1 );
				}
				$pdf->Ln( 6 );
				foreach ( array_merge( empty( $s['html'] ) ? array() : array( array( 'title' => '', 'html' => $s['html'] ) ), (array) ( $s['parts'] ?? array() ) ) as $part ) {
					if ( ! empty( $part['title'] ) ) {
						if ( $pdf->GetY() > 720 ) {
							$pdf->AddPage(); // Başlık sayfanın sonunda yalnız kalmasın.
						}
						$pdf->Ln( 6 );
						self::line( $pdf, $font, (string) $part['title'], 12, array( 20, 44, 68 ), 3 );
					}
					$pdf->SetFont( $font, '', 10 );
					$pdf->SetTextColor( 35, 57, 77 );
					$pdf->setHtmlLinksStyle( $color, '' );
					$pdf->setHtmlVSpace( array( 'p' => array( array( 'h' => 0, 'n' => 0 ), array( 'h' => 6, 'n' => 1 ) ) ) );
					$pdf->writeHTML( wp_kses( (string) $part['html'], self::TAGS, array( 'http', 'https', 'mailto', 'tel' ) ), true, false, true, false, '' );
				}
			}
			self::footers( $pdf, $font, (string) $doc['footer'], $color );
			return $pdf->Output( 'belge.pdf', 'S' );
		} catch ( \Throwable $e ) {
			return new WP_Error( 'flxs_document', $e->getMessage() );
		}
	}

	/** Arimo, normal ve kalın. İlk kullanımda sertifikalarınki gibi uploads altında dönüştürülür. */
	private static function font( TCPDF $pdf ): string {
		$dir = flxs_upload_dir()['dir'] . '/fonts/';
		if ( ! is_dir( $dir ) ) {
			flx_private_dir( $dir );
			file_put_contents( $dir . 'index.php', "<?php // Silence\n" ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		}
		$plain = TCPDF_FONTS::addTTFfont( FLXS_DIR . 'assets/fonts/Arimo-Regular.ttf', 'TrueTypeUnicode', '', 32, $dir );
		$bold  = TCPDF_FONTS::addTTFfont( FLXS_DIR . 'assets/fonts/Arimo-Bold.ttf', 'TrueTypeUnicode', '', 32, $dir );
		if ( ! $plain || ! $bold ) {
			throw new Exception( 'Font: Arimo' );
		}
		$pdf->AddFont( $plain, '', $dir . $plain . '.php' );
		$pdf->AddFont( $plain, 'B', $dir . $bold . '.php' );
		$pdf->AddFont( $plain, 'I', $dir . $plain . '.php' );
		$pdf->AddFont( $plain, 'BI', $dir . $bold . '.php' );
		return $plain;
	}

	private static function brand( TCPDF $pdf, string $font, string $name, string $logo ): void {
		$x = 44;
		if ( '' !== $logo && is_file( $logo ) && preg_match( '/\.(png|jpe?g)$/i', $logo ) ) {
			$pdf->Image( $logo, 44, 40, 0, 30 );
			$x = $pdf->getImageRBX() + 9;
		}
		if ( '' !== $name ) {
			$pdf->SetFont( $font, 'B', 16 );
			$pdf->SetTextColor( 20, 44, 68 );
			$pdf->SetXY( $x, 44 );
			$pdf->Cell( 0, 22, $name, 0, 1, 'L', false, '', 0, false, 'T', 'M' );
		}
		$pdf->SetDrawColor( 215, 226, 238 );
		$pdf->Line( 44, 80, 551, 80 );
		$pdf->SetXY( 44, 94 );
	}

	private static function line( TCPDF $pdf, string $font, string $text, float $size, array $color, float $after ): void {
		$pdf->SetFont( $font, 'B', $size );
		$pdf->SetTextColorArray( $color );
		$pdf->MultiCell( 0, 0, $text, 0, 'L', false, 1 );
		$pdf->Ln( $after );
	}

	private static function footers( TCPDF $pdf, string $font, string $text, array $color ): void {
		$n = $pdf->getNumPages();
		for ( $p = 1; $p <= $n; $p++ ) {
			$pdf->setPage( $p );
			$pdf->SetAutoPageBreak( false ); // setPage() sayfanın kendi boşluğunu geri getirir.
			$pdf->SetDrawColor( 215, 226, 238 );
			$pdf->Line( 44, 794, 551, 794 );
			$pdf->SetFont( $font, '', 8 );
			$pdf->SetTextColor( 43, 66, 86 );
			$pdf->SetXY( 44, 800 );
			$pdf->Cell( 420, 12, $text, 0, 0, 'L', false, '', 1 );
			$pdf->SetFont( $font, 'B', 8 );
			$pdf->SetTextColorArray( $color );
			$pdf->SetXY( 471, 800 );
			$pdf->Cell( 80, 12, $p . ' / ' . $n, 0, 0, 'R' );
		}
		$pdf->lastPage();
	}

	/** @return array{0:int,1:int,2:int} */
	private static function rgb( string $hex ): array {
		return preg_match( '/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i', $hex, $m ) ? array( (int) hexdec( $m[1] ), (int) hexdec( $m[2] ), (int) hexdec( $m[3] ) ) : array( 31, 41, 55 );
	}
}
