<?php
/**
 * Flux Mail: newsletter with double opt-in, and the way out of the journey e-mails of Flux CRM.
 * Local sites only (Flux Mail and Flux CRM active): wp eval-file tools/tests/mail-newsletter.php
 */
defined( 'ABSPATH' ) || exit( 1 );
global $wpdb;
$bad  = 0;
$ok   = static function ( $c, $t ) use ( &$bad ) { echo ( $c ? '  ok   ' : '  FAIL ' ) . $t . "\n"; $bad += $c ? 0 : 1; };
$rnd  = static fn() => strtolower( wp_generate_password( 10, false ) ) . '@example.test';
$t    = flxi_table( 'subscribers' );
$mail = $rnd();
$out  = array();
$send = true;
add_filter( 'pre_wp_mail', static function ( $null, $atts ) use ( &$out, &$send ) { $out[] = $atts; return $send; }, 1, 2 );

remove_all_filters( 'flxi_newsletter_forms' ); // Forms of the site itself.
$ok( 'form' === flxi_subscribe( array( 'form' => 'test', 'lang' => 'tr', 'email' => $mail, 'consent' => true ) ) && ! isset( apply_filters( 'flxi_email_types', array() )['flx-mail/newsletter-confirm'] ), 'nothing without a form' );
add_filter( 'flxi_newsletter_forms', static function ( $f ) {
	$f['test'] = array(
		'version' => 'v1',
		'langs'   => array(
			'tr' => array( 'consent' => 'Bana e-posta gönderin.', 'title' => 'Deneme', 'confirm' => '' ),
			'en' => array( 'consent' => 'Send me e-mails.', 'title' => 'Trial', 'locale' => 'en_US' ),
			'de' => array( 'title' => 'no consent text' ),
		),
	);
	return $f;
} );
$sub = static fn( $a = array() ) => flxi_subscribe( $a + array( 'form' => 'test', 'lang' => 'en', 'email' => $mail, 'name' => 'Ayşe Yılmaz', 'consent' => true ) );
$ok( array( 'tr', 'en' ) === array_keys( flxi_newsletter_forms()['test']['langs'] ), 'a language without consent text is left out' );
$ok( 'bad' === $sub( array( 'email' => 'x@' ) ) && 'consent' === $sub( array( 'consent' => false ) ) && 'form' === $sub( array( 'lang' => 'de' ) ) && ! $out && ! flxi_subscriber( $mail ), 'refused without address, consent or language' );

$send = false;
$ok( 'failed' === $sub() && ! flxi_subscriber( $mail ), 'a failed e-mail leaves no record' );
$send = true;
$out  = array();
$ok( 'pending' === $sub( array( 'email' => strtoupper( $mail ) ) ) && 1 === count( $out ), 'confirmation e-mail sent' );
$row = flxi_subscriber( $mail );
$ok( 'pending' === $row['status'] && 'Send me e-mails.' === $row['consent_text'] && 'v1' === $row['consent_version'] && 'test' === $row['source'], 'consent kept with its version' );
$html = html_entity_decode( $out[0]['message'] );
preg_match( '~flxi_confirm=([A-Za-z0-9]{40})~', $html, $m );
$key = $m[1] ?? '';
$ok( '' !== $key && false !== strpos( $html, 'Ayşe' ) && false !== strpos( $html, 'Trial' ) && false === strpos( $html, 'flxi_unsub' ) && $row['token_hash'] === hash( 'sha256', $key ), 'link, name and newsletter in the e-mail, only the hash is stored' );
$ok( 'waiting' === $sub() && 1 === count( $out ), 'no second e-mail right away' );
$list = static fn( $lang = 'en' ) => array_column( flxi_collect_recipients( array( 'newsletter:' . $lang ), '', 'email' ), 'to' );
$ok( ! in_array( $mail, $list(), true ), 'not a recipient before the confirmation' );

$ok( 'expired' === flxi_newsletter_confirm( str_repeat( 'a', 40 ), true )['state'] && 'expired' === flxi_newsletter_confirm( "' OR 1=1", true )['state'] && 'expired' === flxi_newsletter_confirm( '', true )['state'], 'wrong keys' );
$ok( 'ask' === flxi_newsletter_confirm( $key, false )['state'] && 'pending' === flxi_subscriber( $mail )['status'], 'opening the link confirms nothing' );
flxi_unsubscribe( 'other-' . $mail );
flxi_unsubscribed_change( $mail, true ); // Unsubscribed long ago.
$ok( 'done' === flxi_newsletter_confirm( $key, true )['state'] && 'active' === flxi_subscriber( $mail )['status'] && ! in_array( $mail, flxi_unsubscribed(), true ), 'the button confirms, also after an old unsubscribe' );
$wel = end( $out );
$ok( 2 === count( $out ) && false !== strpos( html_entity_decode( $wel['message'] ), 'flxi_unsub' ) && false !== strpos( implode( "\n", (array) $wel['headers'] ), 'List-Unsubscribe-Post' ), 'welcome e-mail with a way out' );
$ok( 'done' === flxi_newsletter_confirm( $key, true )['state'] && 2 === count( $out ), 'a second click sends nothing' );
$person = flx_person_find( array( 'email' => $mail ) );
$ok( $person && '1' === flx_person_get( $person )['consent_email'], 'the shared person allows e-mail' );
$ok( in_array( $mail, $list(), true ) && ! in_array( $mail, $list( 'tr' ), true ) && array() === flxi_collect_recipients( array( 'newsletter:en' ), '', 'sms' ) && isset( flxi_recipient_sources()['newsletter:tr'] ), 'one list per language, e-mail only' );
$ok( 'active' === $sub() && 2 === count( $out ), 'subscribed already: no e-mail' );

flxi_unsubscribe( $mail );
$ok( 'unsubscribed' === flxi_subscriber( $mail )['status'] && ! in_array( $mail, $list(), true ) && 'expired' === flxi_newsletter_confirm( $key, true )['state'], 'unsubscribed, the old link is dead' );
$ok( 'pending' === $sub(), 'may sign up again' );
$ok( in_array( $mail, flxi_unsubscribed(), true ), 'stays unsubscribed until confirmed' );
$wpdb->update( $t, array( 'created_at' => gmdate( 'Y-m-d H:i:s', time() - 8 * DAY_IN_SECONDS ) ), array( 'email' => $mail ) );
preg_match( '~flxi_confirm=([A-Za-z0-9]{40})~', html_entity_decode( end( $out )['message'] ), $m );
$ok( 'expired' === flxi_newsletter_confirm( $m[1], true )['state'], 'the link ends after 7 days' );
$new = $rnd();
$wpdb->insert( $t, array( 'email' => $new, 'status' => 'pending', 'consent_text' => 'x', 'created_at' => gmdate( 'Y-m-d H:i:s', time() - 8 * DAY_IN_SECONDS ) ) );
do_action( 'flxi_daily' );
$ok( null === flxi_subscriber( $new ) && 'unsubscribed' === flxi_subscriber( $mail )['status'], 'unconfirmed sign-ups are deleted, an earlier unsubscribe is kept' );

// The permission is switched off in the CRM.
$wpdb->update( $t, array( 'status' => 'active' ), array( 'email' => $mail ) );
flxi_unsubscribed_change( $mail, false );
flx_person_update( $person, array( 'consent_email' => 1 ) );
flx_person_update( $person, array( 'consent_email' => 0 ) );
$ok( 'unsubscribed' === flxi_subscriber( $mail )['status'] && in_array( $mail, flxi_unsubscribed(), true ), 'permission withdrawn in the CRM ends the subscription' );

// Journeys of Flux CRM.
$j    = array( 'id' => 'test', 'name' => 'Test' );
$step = array( 'type' => 'email', 'subject' => 'S', 'text' => 'T' );
$go   = new ReflectionMethod( 'FLXCRM_Journeys', 'send' );
$go->setAccessible( true );
flx_person_update( $person, array( 'consent_email' => 1 ) );
$n    = count( $out );
$who  = FLXCRM_Contacts::get( $person );
$ok( true !== $go->invoke( null, $j, $step, $who, 1 ) && count( $out ) === $n, 'no journey e-mail to an unsubscribed person' );
flxi_resubscribe( $mail, 'test' );
$ok( true === $go->invoke( null, $j, $step, $who, 2 ) && false !== strpos( html_entity_decode( end( $out )['message'] ), 'flxi_unsub' ) && false !== strpos( implode( "\n", (array) end( $out )['headers'] ), 'List-Unsubscribe:' ), 'journey e-mail with a way out' );
foreach ( array(
	'e-posta almak istiyorum' => true, 'bülten' => true, 'kampanyalardan e-posta ile haberdar olmama izin veriyorum' => true, 'subscribe to our newsletter' => true, 'i agree to receive emails' => true,
	'kvkk aydınlatma metnini okudum, onaylıyorum' => false, 'onaylıyorum' => false, 'consent' => false, 'sözleşmeyi kabul ediyorum' => false, 'kvkk: e-posta adresimin işlenmesine izin veriyorum' => false, 'sms izni' => false, 'e-posta almak istemiyorum' => false, 'i do not want to receive emails' => false,
) as $label => $want ) {
	$ok( $want === FLXCRM_Adapter_Forms::is_email_consent( $label ), ( $want ? 'permission: ' : 'no permission: ' ) . $label );
}

// Personal data.
$ex = apply_filters( 'wp_privacy_personal_data_exporters', array() )['flx-mail-newsletter']['callback']( $mail );
$ok( 'Send me e-mails.' === ( array_column( $ex['data'][0]['data'], 'value' )[3] ?? '' ), 'export' );
$er = apply_filters( 'wp_privacy_personal_data_erasers', array() )['flx-mail-newsletter']['callback']( $mail );
$ok( $er['items_removed'] && null === flxi_subscriber( $mail ), 'erase' );

foreach ( array( $mail, 'other-' . $mail ) as $e ) {
	flxi_forget_address( $e );
}
$wpdb->delete( flx_people_table(), array( 'id' => $person ) );
$wpdb->delete( flx_people_table( 'links' ), array( 'contact_id' => $person ) );
echo $bad ? "$bad FAILED\n" : "mail-newsletter: passed\n";
exit( $bad ? 1 : 0 );
