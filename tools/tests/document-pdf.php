<?php
/**
 * FLXS_Document (Flux Certificates): wp eval-file tools/tests/document-pdf.php
 */
defined( 'ABSPATH' ) || exit( 1 );
$bad = 0;
$ok  = static function ( $c, $t ) use ( &$bad ) { echo ( $c ? '  ok   ' : '  FAIL ' ) . $t . "\n"; $bad += $c ? 0 : 1; };
$ok( is_wp_error( FLXS_Document::pdf( array() ) ), 'no sections: error' );
$hits = 0;
add_filter( 'pre_http_request', static function () use ( &$hits ) { ++$hits; return new WP_Error( 'no', 'no' ); } );
$long = str_repeat( '<p>Uzun paragraf, ğüşıöç ĞÜŞİÖÇ. ' . str_repeat( 'metin ', 60 ) . '</p>', 30 );
$pdf  = FLXS_Document::pdf( array( 'title' => 'T', 'brand' => 'Deneme', 'footer' => 'Alt', 'sections' => array( array( 'title' => 'Bir', 'note' => 'v1', 'html' => $long ), array( 'title' => 'İki', 'parts' => array( array( 'title' => 'Alt başlık', 'html' => '<ul><li>a</li></ul><img src="file:///etc/passwd"><img src="http://127.0.0.1/x.png"><a href="javascript:alert(1)">x</a><script>y</script>' ) ) ) ) ) );
$ok( is_string( $pdf ) && 0 === strpos( $pdf, '%PDF-' ), 'pdf made' );
$n = is_string( $pdf ) ? preg_match_all( '#/Type /Page\b#', $pdf ) : 0;
$ok( $n >= 3 && $n <= 6, "long text continues on new pages, no empty pages ($n)" );
$ok( is_string( $pdf ) && false === strpos( $pdf, 'javascript:' ) && false === strpos( $pdf, '/Subtype /Image' ) && 0 === $hits, 'no picture, script address or outside request' );
echo $bad ? "$bad FAILED\n" : "document-pdf: passed\n";
exit( $bad ? 1 : 0 );
