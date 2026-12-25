<?php
/**
 * Flux Mail: e-mail permission shared with other packages. Local sites only: wp eval-file tools/tests/mail-permission.php
 */
defined( 'ABSPATH' ) || exit( 1 );
global $wpdb;
$bad  = 0;
$ok   = static function ( $c, $t ) use ( &$bad ) { echo ( $c ? '  ok   ' : '  FAIL ' ) . $t . "\n"; $bad += $c ? 0 : 1; };
$mail = strtolower( wp_generate_password( 10, false ) ) . '@example.test';
$seen = array();
foreach ( array( 'flxi_email_unsubscribed', 'flxi_email_resubscribed' ) as $hook ) {
	add_action( $hook, static function ( $e, $s ) use ( &$seen, $hook ) { $seen[] = array( $hook, $e, $s ); }, 10, 2 );
}
$person = flx_person_ensure( array( 'name' => 'İzin Deneme', 'email' => $mail, 'consent_email' => 1, 'source' => 'test' ) );
$ok( '1' === flx_person_get( $person )['consent_email'], 'person allows e-mail' );
$ok( true === flxi_unsubscribe( strtoupper( $mail ), 'my-plugin' ) && in_array( $mail, flxi_unsubscribed(), true ), 'unsubscribed' );
$ok( false === flxi_unsubscribe( $mail, 'my-plugin' ) && array( array( 'flxi_email_unsubscribed', $mail, 'my-plugin' ) ) === $seen, 'announced once' );
$ok( '0' === flx_person_get( $person )['consent_email'], 'permission of the person is closed' );
$ok( ! flxi_unsubscribe( 'no address' ) && ! in_array( 'no address', flxi_unsubscribed(), true ), 'only addresses' );
$ok( array() === flxi_collect_recipients( array(), $mail, 'email' ), 'no recipient' );
$ok( flxi_resubscribe( $mail, 'my-plugin' ) && ! in_array( $mail, flxi_unsubscribed(), true ) && 1 === count( flxi_collect_recipients( array(), $mail, 'email' ) ), 'new permission counts' );

// The reason of another package stops a queued promotional message, not an information message.
$ask = static function ( $why, $channel, $to ) use ( $mail ) { return 'email' === $channel && $to === $mail ? 'No permission' : $why; };
add_filter( 'flxi_marketing_block', $ask, 10, 3 );
$cid = flxi_create_campaign( array( 'channel' => 'email', 'subject' => 'T', 'body' => 'T' ), array( array( 'to' => $mail, 'name' => 'T' ) ) );
$row = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . flxi_table( 'queue' ) . ' WHERE campaign_id = %d', $cid ), ARRAY_A );
$res = flxi_send_queue_item( $row, flxi_get_campaign( $cid ) );
$ok( ! $res['ok'] && ! empty( $res['skip'] ) && 'No permission' === $res['error'], 'promotional message stopped' );
$sent = 0;
add_filter( 'pre_wp_mail', static function () use ( &$sent ) { ++$sent; return true; }, 1 );
$camp                 = flxi_get_campaign( $cid );
$camp['data']['kind'] = 'info';
flxi_send_queue_item( $row, $camp );
$ok( 1 === $sent, 'information message goes out' );

$wpdb->insert( flxi_table( 'log' ), array( 'created_at' => flxi_now(), 'channel' => 'email', 'recipient' => 'İzin <' . $mail . '>' ) );
flxi_unsubscribe( $mail, 'my-plugin' );
flxi_forget_address( $mail, true );
$left = static fn() => (int) $wpdb->get_var( $wpdb->prepare( 'SELECT (SELECT COUNT(*) FROM ' . flxi_table( 'log' ) . ' WHERE recipient LIKE %s) + (SELECT COUNT(*) FROM ' . flxi_table( 'queue' ) . ' WHERE recipient = %s)', '%' . $mail . '%', $mail ) );
$ok( 0 === $left() && in_array( $mail, flxi_unsubscribed(), true ), 'forgotten, the opt-out stays when asked' );
$ok( 'done' === flxi_get_campaign( $cid )['status'], 'campaign without recipients is finished' );
flxi_forget_address( $mail );
$ok( ! in_array( $mail, flxi_unsubscribed(), true ), 'nothing is left' );
$wpdb->delete( flxi_table( 'campaigns' ), array( 'id' => $cid ) );
$wpdb->delete( flx_people_table(), array( 'id' => $person ) );
$wpdb->delete( flx_people_table( 'links' ), array( 'contact_id' => $person ) );
echo $bad ? "$bad FAILED\n" : "mail-permission: passed\n";
exit( $bad ? 1 : 0 );
