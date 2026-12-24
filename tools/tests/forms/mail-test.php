<?php
/**
 * E-mails of a new site: the settings row the installer writes holds an HTML template with quotes. A submission and
 * a visitor's reply have to read it. Nothing is sent; the mails are caught. pages.php makes the form.
 *
 *   wp eval-file tools/tests/forms/mail-test.php --path=$SITE
 */

require dirname( __DIR__ ) . '/wp-graphql/lib.php';

echo "Flux Forms: e-mails of a new site\n";

global $wpdb;
$form  = (int) $wpdb->get_var( "SELECT form_id FROM {$wpdb->prefix}emsfb_form WHERE form_name='Gate: one step'" );
$table = $wpdb->prefix . 'emsfb_setting';
$was   = $wpdb->get_row( "SELECT id, setting FROM $table ORDER BY id DESC LIMIT 1", ARRAY_A );
$store = static function ( string $json ) use ( $wpdb, $table, $was ): void {
	$wpdb->update( $table, array( 'setting' => $json ), array( 'id' => $was['id'] ) );
	update_option( 'emsfb_settings', $json );
	delete_transient( 'emsfb_settings_transient' );
	foreach ( array( 'settings:raw', 'settings:decoded', 'settings:pub', 'emsfb_settings' ) as $key ) {
		wp_cache_delete( $key, 'emsfb' );
	}
	get_setting_Emsfb( '_clear_cache' );
};
$store( (string) wp_json_encode( array( 'emailSupporter' => 'owner@example.test', 'smtp' => true, 'emailTemp' => Emsfb::get_default_email_template_efb(), 'email_key' => str_repeat( 'a', 32 ), 'dsupfile' => true ), JSON_UNESCAPED_UNICODE ) );
flxt_same( null, json_decode( str_replace( '\\', '', get_setting_Emsfb( 'raw' ) ) ), 'the row cannot be read without its backslashes' );
wp_cache_set( 'emsfb_settings', null, 'emsfb', 3600 ); // What 3.0.0 left in a persistent object cache.

$mails = array();
add_filter(
	'pre_wp_mail',
	static function ( $done, array $mail ) use ( &$mails ): bool {
		$mails[] = $mail;
		return true;
	},
	PHP_INT_MAX,
	2
);
$owner = static function () use ( &$mails ): int {
	return count( array_filter( $mails, static fn( array $m ): bool => in_array( 'owner@example.test', (array) $m['to'], true ) ) );
};
$post  = static function ( string $route, array $json ): WP_REST_Request {
	$r = new WP_REST_Request( 'POST', '/Emsfb/v1/' . $route );
	$r->set_header( 'content-type', 'application/json' );
	$r->set_body( (string) wp_json_encode( $json ) );
	return $r;
};

rest_get_server(); // The handlers are set up with the routes.
wp_set_current_user( 0 );
$site = \Emsfb\_Public::flxf_live();
$sid  = get_efbFunction()->efb_code_validate_create( $form, 0, 'visit', 0 );
$rows = array(
	array( 'id_' => 'gname0001', 'name' => 'Name', 'id_ob' => 'gname0001_', 'amount' => 2, 'type' => 'text', 'value' => 'A "quoted" name', 'form_id' => $form ),
	array( 'id_' => 'gmail0001', 'name' => 'E-mail', 'id_ob' => 'gmail0001_', 'amount' => 3, 'type' => 'email', 'value' => 'visitor@example.test', 'form_id' => $form ),
);

/* The submit handler answers the browser, sends the mails and exits, so the rest runs at shutdown. */
register_shutdown_function(
	static function () use ( $wpdb, $form, $post, $owner, $store, $was, &$mails, $site ): void {
		echo "\n";
		flxt_same( 1, $owner(), 'a submission writes to the owner' );
		$row   = $wpdb->get_row( $wpdb->prepare( "SELECT msg_id, track FROM {$wpdb->prefix}emsfb_msg_ WHERE form_id=%d ORDER BY msg_id DESC LIMIT 1", $form ) );
		$mails = array();
		$site->setting = null; // The reply is a request of its own.
		$answer = '';
		add_filter( 'wp_doing_ajax', '__return_true' );
		add_filter( 'wp_die_ajax_handler', static fn() => static function (): void { throw new RuntimeException( 'answered' ); } );
		ob_start();
		try {
			$message = array( array( 'id_' => 'message', 'name' => 'message', 'type' => 'text', 'amount' => 0, 'value' => 'One more thing' ) );
			$site->set_rMessage_id_Emsfb_api( $post( 'forms/response/add', array( 'track' => $row->track, 'id' => $row->msg_id, 'message' => wp_json_encode( $message ), 'sc' => 'null', 'user_type' => 'guest' ) ) );
		} catch ( RuntimeException $e ) {
			$answer = (string) ob_get_contents();
		}
		ob_end_clean();
		flxt_same( true, json_decode( $answer, true )['data']['success'] ?? null, 'a visitor can reply' );
		flxt_same( 1, $owner(), 'and the reply reaches the owner' );
		$store( $was['setting'] );
		flxt_done();
	}
);
$site->get_form_public_efb( $post( 'forms/message/add', array( 'sid' => $sid, 'id' => $form, 'page_id' => 1, 'url' => home_url( '/' ), 'type' => 'form', 'name' => 'Gate: one step', 'value' => wp_json_encode( $rows ), 'valid' => '' ) ) );
