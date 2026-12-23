<?php
/**
 * Settings › Flux GraphQL: the operations its screen sends (plugins/flx-graphql/graphql/persisted-queries.json)
 * and the page shown while GraphQL itself does not run.
 *
 *   wp eval-file tools/tests/wp-graphql/flx-graphql-settings/contract-test.php
 */

require dirname( __DIR__ ) . '/lib.php';

echo "Flux GraphQL settings\n";

$ops = array();
$ids = array();
foreach ( (array) json_decode( (string) file_get_contents( FLXGQL_DIR . 'graphql/persisted-queries.json' ), true ) as $id => $doc ) {
	if ( preg_match( '/^(?:query|mutation) (FlxGraphql\w+)/', $doc, $m ) ) {
		$ops[ $m[1] ] = $doc;
		$ids[ $m[1] ] = $id;
	}
}
ksort( $ops );
flxt_same( array( 'FlxGraphqlScreen', 'FlxGraphqlSettingsUpdate' ), array_keys( $ops ), 'two persisted operations' );
$needs = (array) json_decode( (string) file_get_contents( FLXGQL_DIR . 'graphql/persisted-needs.json' ), true );
foreach ( $ids as $name => $id ) {
	flxt_same( 'panel', $needs[ $id ] ?? '', "$name registers only the settings screen's types" );
}

$saved = get_option( 'flxgql_settings' );
delete_option( 'flxgql_settings' );
$admin  = (int) get_users( array( 'role' => 'administrator', 'fields' => 'ID', 'number' => 1 ) )[0];
$editor = (int) wp_insert_user( array( 'user_login' => 'flxt_gql_editor', 'user_pass' => wp_generate_password(), 'user_email' => 'flxt-gql-editor@example.com', 'role' => 'editor' ) );
$update = static fn( array $input, int $user ): array => flxt_gql( $ops['FlxGraphqlSettingsUpdate'], array( 'input' => $input ), $user );

// Who may see and change it.
flxt_same( 'UNAUTHENTICATED', flxt_code( flxt_gql( $ops['FlxGraphqlScreen'] ) ), 'a visitor is refused' );
flxt_same( 'FORBIDDEN', flxt_code( flxt_gql( $ops['FlxGraphqlScreen'], array(), $editor ) ), 'an editor is refused' );
flxt_same( 'FORBIDDEN', flxt_code( $update( array( 'queryMode' => 'OPEN' ), $editor ) ), 'an editor cannot save' );
flxt_same( false, get_option( 'flxgql_settings' ), 'and nothing was written' );

// The screen.
$r = flxt_gql( $ops['FlxGraphqlScreen'], array(), $admin );
flxt_ok( empty( $r['errors'] ), 'an administrator reads it', $r );
$s = $r['data']['flxGraphqlSettings'];
$d = flx_gql_defaults();
flxt_same( array( 'STRICT', false, false, false ), array( $s['queryMode'], $s['ide'], $s['introspection'], $s['debug'] ), 'access defaults' );
flxt_same( array( $d['max_depth'], $d['max_complexity'], $d['max_page'], $d['batch_limit'], $d['cache_ttl'], $d['upload_max_mb'] ), array( $s['maxDepth'], $s['maxComplexity'], $s['maxPage'], $s['batchLimit'], $s['cacheTtl'], $s['uploadMaxMb'] ), 'limit defaults' );
flxt_same( array(), $s['corsOrigins'], 'no other origins' );
$st = $r['data']['flxGraphqlStatus'];
flxt_same( array( flx_gql_endpoint(), rest_url( 'flx/v1/upload' ) ), array( $st['endpoint'], $st['uploadEndpoint'] ), 'addresses' );
flxt_same( array( 'EMBEDDED', flx_gql_embedded_version(), true ), array( $st['source'], $st['version'], $st['working'] ), 'the built-in WPGraphQL runs' );
flxt_same( count( flx_gql_persisted()['queries'] ), $st['queryCount'], 'known queries' );
flxt_same( array( null, null ), array( $st['ideUrl'], $st['useEmbeddedUrl'] ), 'no IDE and no separate plugin: no buttons' );
$checks = array_column( $st['checks'], 'status', 'id' );
flxt_same( array( 'OK', 'OK' ), array( $checks['flxgql.wpgraphql'] ?? '', $checks['flxgql.queries'] ?? '' ), 'checks' );

// Saving.
$p = $update( array( 'maxPage' => 80 ), $admin )['data']['flxGraphqlSettingsUpdate'];
flxt_same( array(), $p['errors'], 'one field is saved' );
flxt_same( array_merge( $s, array( 'maxPage' => 80 ) ), $p['settings'], 'the rest stays as it was' );
flxt_same( 80, flx_gql_settings()['max_page'], 'the option holds it' );
$p = $update( array( 'maxDepth' => 500, 'cacheTtl' => -5, 'uploadMaxMb' => 0 ), $admin )['data']['flxGraphqlSettingsUpdate'];
flxt_same( array( 50, 0, 1 ), array( $p['settings']['maxDepth'], $p['settings']['cacheTtl'], $p['settings']['uploadMaxMb'] ), 'numbers are kept inside their range' );
$p = $update( array( 'corsOrigins' => array( 'https://WWW.example.com/', '  ', 'http://localhost:3000', 'https://www.example.com' ) ), $admin )['data']['flxGraphqlSettingsUpdate'];
flxt_same( array( 'https://www.example.com', 'http://localhost:3000' ), array_values( $p['settings']['corsOrigins'] ), 'origins are normalized, once each' );
foreach ( array( 'www.example.com', 'https://example.com/shop', 'https://user:secret@example.com', 'javascript:alert(1)' ) as $bad ) {
	$p = $update( array( 'maxPage' => 20, 'corsOrigins' => array( 'https://ok.example.com', $bad ) ), $admin )['data']['flxGraphqlSettingsUpdate'];
	flxt_same( array( array( 'INVALID_INPUT', 'corsOrigins' ) ), array_map( static fn( $e ) => array( $e['code'], $e['field'] ), $p['errors'] ), "not an origin: $bad" );
}
flxt_same( array( 80, "https://www.example.com\nhttp://localhost:3000" ), array( flx_gql_settings()['max_page'], flx_gql_settings()['cors_origins'] ), 'a refused save writes nothing' );
$p = $update( array( 'ide' => true, 'queryMode' => 'OPEN', 'corsOrigins' => array() ), $admin )['data']['flxGraphqlSettingsUpdate'];
flxt_same( array( true, 'OPEN', array() ), array( $p['settings']['ide'], $p['settings']['queryMode'], $p['settings']['corsOrigins'] ), 'switches, mode and an emptied list' );
flxt_same( admin_url( 'admin.php?page=graphiql-ide' ), $p['status']['ideUrl'], 'the IDE has an address while it is on' );
flxt_same( 'WARNING', array_column( $p['status']['checks'], 'status', 'id' )['flxgql.queries'] ?? '', 'an open API is a warning' );

// GraphQL does not run: the page itself says why and offers the built-in copy.
require_once FLXGQL_DIR . 'includes/screens.php';
require_once FLXGQL_DIR . 'includes/admin.php';
$state = $GLOBALS['flx_gql_state'];
$GLOBALS['flx_gql_state'] = array( 'source' => 'external', 'external' => 'wp-graphql/wp-graphql.php', 'version' => '1.27.0', 'ok' => false ); // phpcs:ignore WordPress.WP.GlobalVariablesOverride
$page = static function ( int $user ): string {
	wp_set_current_user( $user );
	ob_start();
	flx_gql_admin_render();
	return (string) ob_get_clean();
};
$html = $page( $admin );
flxt_ok( str_contains( $html, 'notice-error' ) && str_contains( $html, '1.27.0' ), 'the page names the unsupported WPGraphQL', $html );
flxt_ok( str_contains( $html, 'action=flxgql_use_embedded' ) && str_contains( $html, '_wpnonce=' ), 'and has the button back to the built-in copy', $html );
flxt_same( '', $page( $editor ), 'an editor sees nothing' );
$GLOBALS['flx_gql_state'] = $state; // phpcs:ignore WordPress.WP.GlobalVariablesOverride

wp_set_current_user( $admin );
require_once ABSPATH . 'wp-admin/includes/user.php';
wp_delete_user( $editor );
delete_option( 'flxgql_settings' );
if ( false !== $saved ) {
	update_option( 'flxgql_settings', $saved, false );
}
flxt_done();
