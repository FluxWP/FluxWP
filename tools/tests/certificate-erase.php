<?php
/**
 * FLXS_Certificate_Service::erase() (Flux Certificates). Local sites only: wp eval-file tools/tests/certificate-erase.php
 */
defined( 'ABSPATH' ) || exit( 1 );
global $wpdb;
$bad  = 0;
$ok   = static function ( $c, $t ) use ( &$bad ) { echo ( $c ? '  ok   ' : '  FAIL ' ) . $t . "\n"; $bad += $c ? 0 : 1; };
$tag  = 'Sil' . strtolower( wp_generate_password( 8, false ) );
$mail = strtolower( $tag ) . '@example.test';
$tpl  = flxs_save_template( 0, 'Deneme ' . $tag, array( 'title' => 'Deneme', 'fields' => array( array( 'key' => 'ad_soyad', 'type' => 'text', 'required' => true ) ) ) );
$make = static function () use ( $tag, $mail, $tpl ) {
	$who = flxs_upsert_person( $tag . ' Kişi', '', $mail );
	return flxs_create_certificate( $tpl, $who['person']['id'], array( 'ad_soyad' => $tag . ' Kişi' ) );
};
$one = $make();
$two = $make();
$pid = (int) $one['person_id'];
$ok( $pid && $pid === (int) $two['person_id'], 'two certificates, one person' );
$ok( ! is_wp_error( flxs_render_certificate_files( $one, array( 'pdf' ) ) ), 'pdf made' );
$file = flxs_certificate_file_path( flxs_get_certificate( $one['id'] ), 'pdf' );
$ok( is_file( $file ), 'pdf on disk' );
$wpdb->insert( flxs_table( 'messages' ), array( 'certificate_id' => $one['id'], 'person_id' => $pid, 'channel' => 'email', 'recipient' => $mail, 'recipient_name' => $tag, 'scheduled_at' => flxs_now(), 'created_at' => flxs_now(), 'updated_at' => flxs_now(), 'status' => 'sent' ) );
flxs_log( 'message_sent', 'message', (int) $wpdb->insert_id, $tag, array( 'recipient' => $mail ) );
$left = static function () use ( $wpdb, $tag ) {
	$n = array();
	foreach ( array( flxs_table( 'certificates' ) => 'data', flxs_table( 'messages' ) => 'recipient_name', flxs_table( 'logs' ) => "CONCAT_WS(' ',message,context)", flx_people_table() => 'name' ) as $t => $c ) {
		$n[] = (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM $t WHERE $c LIKE %s" . ( flxs_table( 'logs' ) === $t ? " AND object_type <> 'template'" : '' ), '%' . $tag . '%' ) );
	}
	return $n;
};
$ok( FLXS_Certificate_Service::erase( (int) $one['id'] ), 'first erased' );
$ok( ! is_file( $file ) && null === flxs_get_certificate_by_code( $one['code'] ), 'its file and page are gone' );
$ok( array( 1, 0 ) === array_slice( $left(), 0, 2 ) && flx_person_get( $pid ), 'the other certificate and the person stay' );
$ok( FLXS_Certificate_Service::erase( (int) $two['id'] ) && array( 0, 0, 0, 0 ) === $left(), 'last one takes the person and every entry along: ' . implode( '/', $left() ) );
$ok( false === FLXS_Certificate_Service::erase( (int) $two['id'] ), 'unknown certificate' );
$old = $make();
flxs_delete_certificate( $old['id'] );
$ok( 0 < array_sum( $left() ) && FLXS_Certificate_Service::erase( (int) $old['id'] ) && array( 0, 0, 0, 0 ) === $left(), 'one deleted by staff before: entries and person go too' );
flxs_delete_template( $tpl );
echo $bad ? "$bad FAILED\n" : "certificate-erase: passed\n";
exit( $bad ? 1 : 0 );
