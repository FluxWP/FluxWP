<?php
/**
 * Schema parts (plugins/flx-graphql/includes/kit/parts.php): a request registers only what its shipped operations
 * need, answers the same as with the complete schema, and builds that when the list is wrong or missing.
 *
 *   wp eval-file tools/tests/wp-graphql/flx-graphql-parts/contract-test.php
 *
 * The schema is built once per PHP process, so the order of the cases matters: small first. The other half, every
 * shipped operation against its own parts, needs many processes: process-test.sh.
 */

require dirname( __DIR__ ) . '/lib.php';
do_action( 'flx_lazy_load' ); // The hooks of files that wait for their own hook are not news of the schema files.

echo "Schema parts\n";
wp_set_current_user( 1 );

/** Everything hooked right now, except WPGraphQL's own registration hooks: "hook priority id" → callback. */
$flxt_hooks = static function (): array {
	$out = array();
	foreach ( $GLOBALS['wp_filter'] as $name => $hook ) {
		if ( preg_match( '/^(graphql_(register_|get_|type_|excluded|.*_fields$)|init_graphql_type_registry$)/', (string) $name ) ) {
			continue;
		}
		foreach ( $hook->callbacks as $priority => $callbacks ) {
			foreach ( $callbacks as $id => $callback ) {
				$out[ "$name $priority $id" ] = array( $name, $callback['function'] );
			}
		}
	}
	return $out;
};
$flxt_before = $flxt_hooks();

// A package whose list is wrong for one operation: it does not say that the operation asks Flux Recaptcha.
$dir   = trailingslashit( get_temp_dir() ) . 'flxt-parts-' . wp_rand() . '/';
$right = 'query FlxTestParts { flxSpeedConfig { canManage } }';
$wrong = 'query FlxTestWrongParts { flxSpeedConfig { canManage } flxRecaptchaStatus { __typename } }';
wp_mkdir_p( $dir );
file_put_contents( $dir . 'persisted-queries.json', wp_json_encode( array( hash( 'sha256', $right ) => $right, hash( 'sha256', $wrong ) => $wrong ) ) ); // phpcs:ignore WordPress.WP.AlternativeFunctions
file_put_contents( $dir . 'persisted-needs.json', wp_json_encode( array( hash( 'sha256', $right ) => 'flx-speed', hash( 'sha256', $wrong ) => 'flx-speed' ) ) ); // phpcs:ignore WordPress.WP.AlternativeFunctions
add_filter( 'flx_gql_persisted_manifests', static fn( $m ) => $m + array( 'flxt-parts' => $dir . 'persisted-queries.json' ) );

$known = flx_gql_persisted();
$docs  = array();
foreach ( $known['queries'] as $id => $doc ) {
	if ( preg_match( '/^(?:query|mutation)\s+(\w+)/m', $doc, $m ) ) {
		$docs[ $m[1] ] = $doc;
	}
}
flxt_ok( isset( $docs['FlxTestWrongParts'] ), 'the manifest of the test is known' );

// The lists the packages ship.
$slugs   = array_keys( array_filter( $known['files'], static fn( $path ) => str_contains( $path, '/graphql/persisted-queries.json' ) ) );
$missing = array_diff( $slugs, array_keys( $known['parts'] ) );
flxt_same( array(), array_values( $missing ), 'every package that ships operations ships persisted-needs.json' );
$names = array_merge( array_keys( $known['parts'] ), array( 'wp', 'settings', 'cart', 'panel' ) ); // The parts of Flux GraphQL itself.
$odd   = array();
foreach ( $known['needs'] as $id => $needs ) {
	$odd = array_merge( $odd, array_diff( explode( ' ', $needs ), $names ) );
}
flxt_same( array(), array_values( array_unique( $odd ) ), 'the lists name only packages of this site and the parts of Flux GraphQL' );

// What a request needs.
$same = static function ( array $want, ?array $got ): bool {
	$got = null === $got ? array( 'everything' ) : array_keys( $got );
	sort( $want );
	sort( $got );
	return $want === $got;
};
flxt_ok( $same( array( 'flx-speed' ), FLXGQL_Parts::needed( array( $docs['FlxSpeedConfig'] ) ) ), 'one operation: its package' );
flxt_ok( $same( array( 'flx-seo', 'flx-speed', 'settings' ), FLXGQL_Parts::needed( array( $docs['FlxSpeedConfig'], $docs['FlxSeoSettingsScreen'] ) ) ), 'several operations: the parts of all' );
flxt_same( null, FLXGQL_Parts::needed( array( $docs['FlxSpeedConfig'], '{ __typename }' ) ), 'any other document: everything' );
$debug = static fn() => true;
add_filter( 'graphql_debug_enabled', $debug );
flxt_same( null, FLXGQL_Parts::needed( array( $docs['FlxSpeedConfig'] ) ), 'debug mode: everything' );
remove_filter( 'graphql_debug_enabled', $debug );

// A page that runs several operations names them first and gets one small schema for all of them.
update_option( 'flxgql_settings', array( 'max_complexity' => 100 ) );
$ask  = array( $docs['FlxTestParts'], $docs['FlxSpeedConfig'], $docs['FlxSeoSettingsScreen'] );
$run  = static fn(): array => array_map( static fn( string $doc ) => graphql( array( 'query' => $doc ) ), $ask );
FLXGQL_Parts::expect( $ask );
$small = $run();
flxt_same( array(), array_filter( array_column( $small, 'errors' ) ), 'no errors' );
$now = FLXGQL_Parts::current() ?? array( 'everything' );
sort( $now );
flxt_same( array( 'flx-seo', 'flx-speed', 'flxt-parts', 'settings' ), $now, 'only the parts of these operations are registered' );
$type = static fn( string $name ) => null !== WPGraphQL::get_type_registry()->get_type( $name );
flxt_ok( $type( 'FlxSpeedConfig' ) && $type( 'FlxSettings' ), 'their types exist' );
flxt_ok( ! $type( 'Post' ) && ! $type( 'FlxContact' ), 'WordPress types and other packages stay out' );
$files = array_map( static fn( $f ) => str_replace( '\\', '/', $f ), get_included_files() );
flxt_same( array(), array_values( preg_grep( '#/flx-(crm|donate|certificates)/includes/graphql/schema\.php$#', $files ) ), 'schema files of other packages are not loaded' );
flxt_ok( ! $type( 'FlxSettingsFlxaiSettings' ), 'Flux AI still keeps its keys out of the generated settings types' );

$schema = WPGraphQL::get_schema();
graphql( array( 'query' => $docs['FlxSpeedConfig'] ) );
flxt_ok( WPGraphQL::get_schema() === $schema, 'the next request uses the same schema' );

// A wrong list costs time, not the answer.
$r = graphql( array( 'query' => $docs['FlxTestWrongParts'] ) );
flxt_ok( empty( $r['errors'] ) && isset( $r['data']['flxRecaptchaStatus']['__typename'] ), 'an operation that needs more than its list says is answered', $r['errors'] ?? null );
flxt_same( null, FLXGQL_Parts::current(), 'with the complete schema' );

// The limits are for documents that people write (shipped ones above ran with the lowest limit).
$long = '{ ' . implode( ' ', array_map( static fn( int $n ) => "a$n: flxSpeedConfig { canManage }", range( 1, 60 ) ) ) . ' }';
flxt_ok( isset( graphql( array( 'query' => $long ) )['errors'] ), 'another document is held to the limits' );
update_option( 'flxgql_settings', array() );

// The files that register types load only in requests that use the package. A hook in them that changes what another
// package answers would be missing in that package's requests: it belongs in the plugin's main file.
$fine  = array(
	'flx_gql_loaders',      // Loaders of the package's own types.
	'flx_gql_person_type',  // FlxPerson: every package with such a type is a part of the request (scripts/needs.ts).
	'flx_settings_schema',  // Flux AI, on flx_gql_register_core: runs in every request.
	'init_graphql_request', // Flux Tasks: its own reads of one request.
	'graphql_before_execute',
	'graphql_response_headers_to_send', // Flux Lang: headers of its own public reads.
	// Flux Setup's wizard steps live in its admin file.
	'admin_init',
	'admin_menu',
	// Flux Commerce without WooCommerce; with it, the main file adds them.
	'flx_gql_cart_item_kind',
	'woocommerce_store_api_product_quantity_editable',
);
$added = array();
foreach ( array_diff_key( $flxt_hooks(), $flxt_before ) as list( $hook, $callback ) ) {
	$file = str_replace( '\\', '/', flx_gql_callable_file( $callback ) );
	if ( ! in_array( $hook, $fine, true ) && preg_match( '#/plugins/((?!flx-graphql/)flx-[^/]+/.+)$#', $file, $m ) ) {
		$added[] = $hook . ' ← ' . $m[1];
	}
}
flxt_same( array(), $added, 'schema files add no hooks that other packages may rely on (else: move them to the main file, or add them to the list in this test)' );

// The complete schema that replaced the small one is sound: no types left over from the first.
$data = static fn( array $answers ) => wp_json_encode( array_column( $answers, 'data' ) );
flxt_same( $data( $small ), $data( $run() ), 'the same answers from both schemas' );
$post = (int) wp_insert_post( array( 'post_title' => 'Parts', 'post_status' => 'publish', 'post_type' => 'page' ) );
$r    = graphql( array( 'query' => '{ contentNode(id: "' . $post . '", idType: DATABASE_ID) { __typename ... on Page { title } } }' ) );
flxt_same( array( '__typename' => 'Page', 'title' => 'Parts' ), $r['data']['contentNode'] ?? null, 'interfaces resolve after the change' );
wp_delete_post( $post, true );
try {
	WPGraphQL::get_schema()->assertValid();
	flxt_ok( true, 'the complete schema is valid' );
} catch ( Throwable $e ) {
	flxt_ok( false, 'the complete schema is valid', substr( $e->getMessage(), 0, 600 ) );
}

array_map( 'unlink', glob( $dir . '*' ) ?: array() ); // phpcs:ignore WordPress.WP.AlternativeFunctions
rmdir( $dir ); // phpcs:ignore WordPress.WP.AlternativeFunctions

flxt_done();
