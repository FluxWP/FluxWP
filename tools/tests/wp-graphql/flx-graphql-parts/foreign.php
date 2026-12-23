<?php
/**
 * One PHP process of process-test.sh: a package without persisted-needs.json (the fixtures of the test site) registers
 * a type that refers to the cart. Its types are in every schema, the cart is not.
 */

require dirname( __DIR__ ) . '/lib.php';

wp_set_current_user( 1 );
$docs = array();
foreach ( flx_gql_persisted()['queries'] as $doc ) {
	if ( preg_match( '/^(?:query|mutation)\s+(\w+)/m', $doc, $m ) ) {
		$docs[ $m[1] ] = $doc;
	}
}

FLXGQL_Parts::expect( array( $docs['FlxMailLogs'] ) );
$r = graphql( array( 'query' => $docs['FlxSpeedConfig'] ) );
flxt_ok( empty( $r['errors'] ) && isset( $r['data']['flxSpeedConfig'] ), 'an operation that never meets the type is answered', $r['errors'] ?? null );
$now = FLXGQL_Parts::current() ?? array();
flxt_ok( in_array( 'flx-mail', $now, true ) && ! in_array( 'cart', $now, true ), 'from the small schema, without the cart', $now );

// Names an interface: graphql-php reads every registered type, also the one whose field has no type here.
$r = graphql( array( 'query' => $docs['FlxMailLogs'] ) );
flxt_ok( empty( $r['errors'] ) && isset( $r['data']['flxMailLogs'] ), 'an operation that can answer with any type is answered', $r['errors'] ?? null );
flxt_same( null, FLXGQL_Parts::current(), 'from the complete schema' );
flxt_done();
