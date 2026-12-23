<?php
/**
 * The same form twice on a page (FLXF_Form_Copies): ids, the finished page, and what a request turns back into.
 *
 *   wp eval-file tools/tests/forms/copies-test.php --path=$SITE
 */

require dirname( __DIR__ ) . '/wp-graphql/lib.php';

echo "Flux Forms: copies of a form\n";

$json = '[{"type":"form","email_to":"abc"},{"id_":"1","type":"step","name":"abc"},{"id_":"abc","type":"text","name":"abc"},{"id_":"2jpzt59do","type":"radio","name":"2 choices"},{"id_":"k3l4m5n6","parent":"2jpzt59do","value":"abc"}]';
$mark = FLXF_Form_Copies::mark( 7, 2 );
$copy = json_decode( FLXF_Form_Copies::structure( $json, $mark ), true );
flxt_same( '', FLXF_Form_Copies::mark( 7, 1 ), 'the first form has no mark' );
flxt_same( $json, FLXF_Form_Copies::structure( $json, '' ), 'and its structure does not change' );
flxt_same( array( '1', 'abc' . $mark, '2jpzt59do' . $mark, 'k3l4m5n6' . $mark ), array_column( $copy, 'id_' ), 'fields of a copy get ids of their own, steps keep theirs' );
flxt_same( array( 'abc', '2jpzt59do' . $mark, 'abc' . $mark ), array( $copy[2]['name'], $copy[4]['parent'], $copy[0]['email_to'] ), 'references follow, words that look like an id stay' );
flxt_same( addslashes( FLXF_Form_Copies::structure( $json, $mark ) ), FLXF_Form_Copies::structure( addslashes( $json ), $mark ), 'the same for a structure saved with backslashes' );
flxt_same( 10000007, FLXF_Form_Copies::number( 7, 2 ), 'number of the second copy' );

$send = static function ( array $json ) {
	$r = new WP_REST_Request( 'POST', '/Emsfb/v1/forms/message/add' );
	$r->set_header( 'content-type', 'application/json' );
	$r->set_header( 'form-id', (string) $json['id'] );
	$r->set_body( (string) wp_json_encode( $json ) );
	FLXF_Form_Copies::request( null, array(), $r );
	return $r;
};
$words = 'I typed 10000007 and abc' . $mark . ' "here"';
$value = wp_json_encode( array( array( 'id_' => '2jpzt59do' . $mark, 'id_ob' => '2jpzt59do' . $mark . '_', 'value' => $words, 'form_id' => '10000007' ) ) );
$r     = $send( array( 'id' => 10000007, 'sid' => 's', 'value' => $value ) );
$got   = $r->get_json_params();
$row   = json_decode( $got['value'], true )[0];
flxt_same( array( 7, '7' ), array( $got['id'], $r->get_header( 'form-id' ) ), 'the request names the form itself' );
flxt_same( array( '2jpzt59do', '2jpzt59do_', '7' ), array( $row['id_'], $row['id_ob'], $row['form_id'] ), 'and its fields' );
flxt_same( $words, $row['value'], 'what the visitor typed is not touched' );
$plain = array( 'id' => 7, 'sid' => 's', 'value' => '[{"id_":"2jpzt59do","value":"x"}]' );
flxt_same( $plain, $send( $plain )->get_json_params(), 'a request of the first form passes as it is' );

/* The page: a printing that did not reach it gives its ids back. */
global $wpdb;
$form = (int) $wpdb->get_var( "SELECT form_id FROM {$wpdb->prefix}emsfb_form WHERE form_name='Gate: two steps'" ); // pages.php makes it.
ob_start();
$first  = do_shortcode( "[EMS_Form_Builder id=$form]" );
$second = do_shortcode( "[EMS_Form_Builder id=$form heading=2]" );
ob_end_clean();
$ids = static function ( string $html ): array {
	preg_match_all( '/\sid=["\']([^"\']+)/', (string) preg_replace( '#<script\b.*?</script>#is', '', $html ), $m );
	return $m[1];
};
flxt_same( array(), array_values( array_intersect( $ids( $first ), $ids( $second ) ) ), 'two printings share no id' );
flxt_same( true, str_contains( $second, '<h2 id="title_efb--2"' ), 'heading=2 gives an H2' );
flxt_same( true, str_contains( $first, '<h4 id="title_efb"' ), 'without it the title is the H4 it always was' );
flxt_same( $ids( $first ), $ids( FLXF_Form_Copies::settle( $second ) ), 'alone on the page the second one has the plain ids' );
flxt_same( $first . $second, FLXF_Form_Copies::settle( $first . $second ), 'with both on the page nothing changes' );

flxt_done();
