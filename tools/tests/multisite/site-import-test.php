<?php
/**
 * wp eval-file tools/tests/multisite/site-import-test.php on a disposable local Multisite.
 * Network-activate Flux GraphQL and Flux Backup before running.
 */

if ( ! is_multisite() || 'local' !== wp_get_environment_type() ) {
	throw new RuntimeException( 'Use a disposable local Multisite installation.' );
}

require_once FLXY_DIR . 'includes/class-flxy-site-export.php';
require_once FLXY_DIR . 'includes/class-flxy-site-package.php';
require_once FLXY_DIR . 'includes/class-flxy-site-import.php';

function flxy_import_check( bool $passed, string $message ): void {
	if ( ! $passed ) {
		throw new RuntimeException( $message );
	}
	echo "PASS $message\n";
}

function flxy_import_post( string $title, string $body = '' ): int {
	$id = wp_insert_post( array( 'post_title' => $title, 'post_content' => $body, 'post_status' => 'publish' ), true );
	flxy_import_check( is_int( $id ), 'created ' . $title );
	return $id;
}

$admin   = 1;
$network = get_current_network_id();
$root    = get_main_site_id();
$suffix  = strtolower( wp_generate_password( 8, false, false ) );
$_SERVER['REMOTE_ADDR'] ??= '127.0.0.1';
add_filter( 'pre_wp_mail', '__return_true' );
wp_set_current_user( $admin );
$sites = array();
foreach ( array( 'source', 'target', 'sibling' ) as $name ) {
	$id = wpmu_create_blog( "$name-$suffix.example.test", '/', "Fixture $name", $admin, array(), $network );
	flxy_import_check( is_int( $id ), 'created site ' . $name );
	$sites[ $name ] = $id;
}

$original_root = get_blog_option( $root, 'home' );
$network_sites = get_sites( array( 'fields' => 'ids', 'number' => 0 ) );
$network_users = get_users( array( 'blog_id' => 0, 'fields' => 'ID' ) );
switch_to_blog( $sites['sibling'] );
$sibling_post = flxy_import_post( 'Sibling content' );
$sibling_home = home_url();
$upload       = wp_upload_dir();
file_put_contents( $upload['path'] . '/sibling.txt', 'sibling-media' );
$sibling_file = $upload['path'] . '/sibling.txt';
restore_current_blog();

switch_to_blog( $sites['target'] );
$old_post    = flxy_import_post( 'Original target content' );
$target_home = home_url( '/' );
$target_url  = site_url( '/' );
$target_role = get_option( 'wp_' . $sites['target'] . '_user_roles' );
update_option( 'woocommerce_paytr_settings', array( 'fixture' => 'target-value' ) );
$upload = wp_upload_dir();
file_put_contents( $upload['path'] . '/existing.txt', 'target-media' );
$target_file = $upload['path'] . '/existing.txt';
restore_current_blog();

switch_to_blog( $sites['source'] );
$upload   = wp_upload_dir();
$relative = ltrim( $upload['subdir'], '/' ) . '/source.txt';
file_put_contents( $upload['path'] . '/source.txt', 'source-media' );
$source_url = $upload['url'] . '/source.txt';
$post = flxy_import_post( 'Imported content', '<a href="' . $source_url . '">Source file</a>' );
update_post_meta( $post, 'fixture_settings', array( 'media' => $source_url, 'encoded' => wp_json_encode( array( 'url' => $source_url ), JSON_UNESCAPED_SLASHES ) ) );
$attachment = wp_insert_attachment( array( 'post_title' => 'Fixture file', 'post_mime_type' => 'text/plain', 'guid' => $source_url ), false, $post, true );
flxy_import_check( is_int( $attachment ), 'created an attachment with a relative media path' );
update_post_meta( $attachment, '_wp_attached_file', $relative );
update_post_meta( $attachment, '_wp_attachment_metadata', array( 'file' => $relative ) );
update_post_meta( $post, '_thumbnail_id', $attachment );
$source_order = wp_insert_post( array( 'post_title' => 'Excluded sales record', 'post_type' => 'shop_order', 'post_status' => 'publish' ), true );
flxy_import_check( is_int( $source_order ), 'created a source order' );
update_post_meta( $source_order, '_billing_email', 'source-customer@example.test' );
update_option( 'woocommerce_paytr_settings', array( 'fixture' => 'source-value' ) );
$file = sys_get_temp_dir() . '/flxy-test-' . $suffix . '.zip';
$export = FLXY_Site_Export::create( $file );
flxy_import_check( true === $export, 'exported the source' . ( is_wp_error( $export ) ? ' (' . $export->get_error_message() . ')' : '' ) );
restore_current_blog();

flxy_import_check( is_wp_error( FLXY_Site_Import::run( $root, $file ) ), 'main site is not a supported target' );
$result = FLXY_Site_Import::run( $sites['target'], $file );
flxy_import_check( ! is_wp_error( $result ), 'completed subsite import' . ( is_wp_error( $result ) ? ' (' . $result->get_error_message() . ')' : '' ) );
$recovery = FLXY_Site_Import::recovery_file( $result['recovery'] );
flxy_import_check( is_readable( $recovery ), 'saved the original target backup' );

switch_to_blog( $sites['target'] );
$imported = get_post( $post );
$media    = get_post_meta( $attachment, '_wp_attached_file', true );
$meta     = get_post_meta( $post, 'fixture_settings', true );
flxy_import_check( $imported && 'Imported content' === $imported->post_title, 'replaced target content' );
flxy_import_check( str_starts_with( $media, 'flx-import-' ) && 'source-media' === file_get_contents( wp_get_upload_dir()['basedir'] . '/' . $media ), 'rebased and copied media' );
flxy_import_check( $media === get_post_meta( $attachment, '_wp_attachment_metadata', true )['file'], 'rebased serialized attachment metadata' );
flxy_import_check( str_contains( $meta['media'], '/flx-import-' ) && $meta['media'] === json_decode( $meta['encoded'], true )['url'], 'rewrote stored media URLs consistently' );
flxy_import_check( str_contains( $imported->post_content, $meta['media'] ), 'rewrote the post’s media link' );
flxy_import_check( ! get_post( $source_order ) && ! get_post_meta( $source_order, '_billing_email', true ), 'excluded source sales and customer data' );
flxy_import_check( home_url( '/' ) === $target_home && site_url( '/' ) === $target_url, 'preserved target domain settings' );
flxy_import_check( $target_role === get_option( 'wp_' . $sites['target'] . '_user_roles' ), 'preserved target user roles' );
flxy_import_check( array( 'fixture' => 'target-value' ) === get_option( 'woocommerce_paytr_settings' ), 'preserved target payment settings' );
flxy_import_check( 'target-media' === file_get_contents( $target_file ), 'preserved target media already on disk' );
restore_current_blog();

switch_to_blog( $sites['sibling'] );
flxy_import_check( 'Sibling content' === get_post( $sibling_post )->post_title && home_url() === $sibling_home, 'left sibling domain and data unchanged' );
flxy_import_check( 'sibling-media' === file_get_contents( $sibling_file ), 'left sibling media unchanged' );
restore_current_blog();
flxy_import_check( $original_root === get_blog_option( $root, 'home' ), 'left the network’s main site unchanged' );
flxy_import_check( $network_sites === get_sites( array( 'fields' => 'ids', 'number' => 0 ) ), 'preserved network site registrations' );
flxy_import_check( $network_users === get_users( array( 'blog_id' => 0, 'fields' => 'ID' ) ), 'preserved network user accounts' );

// A structurally valid package with duplicate rows must fail during the transaction.
$bad = sys_get_temp_dir() . '/flxy-bad-' . $suffix . '.zip';
copy( $file, $bad );
$zip = new ZipArchive();
$zip->open( $bad );
$manifest = json_decode( $zip->getFromName( 'manifest.json' ), true );
$data     = $zip->getFromName( 'database.rows.jsonl' );
foreach ( explode( "\n", $data ) as $line ) {
	$row = json_decode( $line, true );
	if ( $row && $manifest['prefix'] . 'posts' === $row[0] ) {
		$data .= $line . "\n";
		break;
	}
}
$manifest['rows_sha256'] = hash( 'sha256', $data );
$zip->addFromString( 'database.rows.jsonl', $data );
$zip->addFromString( 'manifest.json', wp_json_encode( $manifest ) );
$zip->close();
$failed = FLXY_Site_Import::run( $sites['target'], $bad );
flxy_import_check( is_wp_error( $failed ), 'rejected duplicate data during import' );
switch_to_blog( $sites['target'] );
flxy_import_check( 'Imported content' === get_post( $post )->post_title && $media === get_post_meta( $attachment, '_wp_attached_file', true ), 'rolled back target content and preserved its media links on failure' );
wp_insert_post( array( 'post_title' => 'Target order', 'post_type' => 'shop_order', 'post_status' => 'publish' ) );
restore_current_blog();
$protected = FLXY_Site_Import::run( $sites['target'], $file );
flxy_import_check( is_wp_error( $protected ) && str_contains( $protected->get_error_message(), 'orders' ), 'protected a target with live store records' );

unlink( $file );
unlink( $bad );
