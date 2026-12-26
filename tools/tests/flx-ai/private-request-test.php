<?php
/**
 * Flux AI: `private` requests, tool_choice, thinking_tokens and flxai_transcribe_audio(). Every request is caught before it
 * leaves; nothing is sent. Uses the settings and log tables of the test site and puts the settings back.
 *
 *   wp eval-file tools/tests/flx-ai/private-request-test.php --path=$SITE
 */

require dirname( __DIR__ ) . '/wp-graphql/lib.php';

echo "Flux AI: private requests\n";

global $wpdb;
$was = get_option( 'flxai_settings' );
flxai_update_settings( array( 'key_openrouter' => 'sk-or-test', 'key_anthropic' => 'sk-ant-test', 'key_openai' => 'sk-openai-test', 'key_gemini' => '', 'model' => 'google/gemini-2.5-flash', 'log_bodies' => 1, 'limit_day' => 0, 'limit_week' => 0, 'limit_month' => 0, 'cloud_ai' => 'off', 'sources_off' => array() ) );
$source = 'private-test';
$first  = (int) $wpdb->get_var( 'SELECT MAX(id) FROM ' . flxai_table( 'log' ) ); // phpcs:ignore

$sent  = array();
$reply = null;
add_filter(
	'pre_http_request',
	static function ( $r, $args, $url ) use ( &$sent, &$reply ) {
		$sent[] = array( 'url' => $url, 'args' => $args, 'body' => json_decode( (string) $args['body'], true ) );
		return array( 'headers' => array(), 'body' => wp_json_encode( $reply[1] ), 'response' => array( 'code' => $reply[0], 'message' => '' ), 'cookies' => array() );
	},
	10,
	3
);
$last = static function ( string $table ) use ( $wpdb, $first ) {
	return $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . flxai_table( $table ) . ' WHERE ' . ( 'log' === $table ? 'id' : 'log_id' ) . ' > %d ORDER BY 1 DESC', $first ), ARRAY_A ); // phpcs:ignore
};
$tools = array( array( 'type' => 'function', 'function' => array( 'name' => 'x', 'description' => 'x', 'parameters' => array( 'type' => 'object' ) ) ) );
$ask   = array( array( 'role' => 'user', 'content' => 'secret-words' ) );
$or    = array( 200, array( 'choices' => array( array( 'message' => array( 'role' => 'assistant', 'content' => 'secret-answer' ), 'finish_reason' => 'stop' ) ), 'usage' => array( 'prompt_tokens' => 5, 'completion_tokens' => 2, 'cost' => 0.001 ) ) );

wp_set_current_user( 1 );
$reply = $or;
$r     = flxai_chat( $ask, array( 'source' => $source, 'tools' => $tools ) );
flxt_same( 'secret-answer', $r['content'], 'a usual request answers as before' );
flxt_same( 'auto', $sent[0]['body']['tool_choice'], 'usual: tool_choice auto' );
flxt_ok( isset( $sent[0]['args']['headers']['HTTP-Referer'] ) && ! isset( $sent[0]['body']['provider'] ), 'usual: site headers stay, no provider rule' );
flxt_same( 1, count( $last( 'log_body' ) ), 'usual: content log written' );

$r = flxai_chat( $ask, array( 'source' => $source, 'tools' => $tools, 'tool_choice' => 'none', 'private' => true, 'user_id' => 0 ) );
flxt_same( 'secret-answer', $r['content'], 'private: answer' );
flxt_same( array( 'data_collection' => 'deny' ), $sent[1]['body']['provider'], 'private: only providers that do not keep the content' );
flxt_same( 'none', $sent[1]['body']['tool_choice'], 'tool_choice none' );
flxt_ok( ! array_intersect_key( $sent[1]['args']['headers'], array( 'HTTP-Referer' => 1, 'X-Title' => 1 ) ) && 'Flux AI' === $sent[1]['args']['user-agent'], 'private: no site name or address' );
flxt_same( 1, count( $last( 'log_body' ) ), 'private: no content log' );
flxt_same( '0', $last( 'log' )[0]['user_id'], 'user_id 0 is kept' );

$reply = array( 400, array( 'error' => array( 'message' => 'bad input: secret-words' ) ) );
$r     = flxai_chat( $ask, array( 'source' => $source, 'private' => true ) );
flxt_ok( is_wp_error( $r ) && 'flxai_api 400' === $last( 'log' )[0]['error'], 'private: the log has the error code only', $last( 'log' )[0]['error'] );

$reply = array( 200, array( 'content' => array( array( 'type' => 'text', 'text' => 'ok' ) ), 'stop_reason' => 'end_turn', 'usage' => array( 'input_tokens' => 5, 'output_tokens' => 2 ) ) );
$sent  = array();
flxai_chat( $ask, array( 'source' => $source, 'model' => 'claude-haiku-5-5', 'tools' => $tools, 'max_tokens' => 700 ) );
flxai_chat( $ask, array( 'source' => $source, 'model' => 'claude-haiku-5-5', 'tools' => $tools, 'max_tokens' => 700, 'tool_choice' => 'none', 'thinking_tokens' => 1000, 'private' => true ) );
flxt_same( array( 6700, false ), array( $sent[0]['body']['max_tokens'], isset( $sent[0]['body']['tool_choice'] ) ), 'Claude: as before' );
flxt_same( array( 1700, array( 'type' => 'none' ) ), array( $sent[1]['body']['max_tokens'], $sent[1]['body']['tool_choice'] ), 'Claude: thinking_tokens and tool_choice' );

$opts  = array( 'source' => $source, 'purpose' => 'voice', 'user_id' => 0, 'private' => true, 'seconds' => 30, 'timeout' => 20 );
$reply = array( 200, array( 'text' => ' secret-speech ' ) );
$sent  = array();
$r     = flxai_transcribe_audio( 'RIFFsound', 'audio/wav', $opts );
flxt_ok( 'secret-speech' === $r['text'] && 'openai' === $r['_usage']['provider'] && $r['_usage']['est'] && abs( $r['_usage']['cost'] - 0.0015 ) < 1e-9, 'audio: text and estimated cost', $r );
flxt_same( 20, $sent[0]['args']['timeout'], 'audio: timeout' );
$row = $last( 'log' )[0];
flxt_ok( 'voice' === $row['purpose'] && $source === $row['source'] && '0' === $row['user_id'] && (float) $row['cost'] > 0 && false === strpos( wp_json_encode( $last( 'log_body' ) ), 'secret-speech' ), 'audio: usage logged without the text' );
$reply = $or;
$r     = flxai_transcribe_audio( 'RIFFsound', 'audio/wav', array( 'provider' => 'openrouter' ) + $opts );
flxt_ok( 'openrouter' === $r['_usage']['provider'] && 0.001 === $r['_usage']['cost'] && ! $r['_usage']['est'], 'audio: preferred provider, reported cost', $r );
flxt_same( array( 'data_collection' => 'deny' ), end( $sent )['body']['provider'], 'audio: private at OpenRouter' );
flxt_same( 'flxai_stt_type', flxai_transcribe_audio( 'x', 'text/plain', $opts )->get_error_code(), 'audio: other files refused' );
$n = count( $sent );
flxai_update_settings( array( 'sources_off' => array( $source ) ) );
flxt_same( 'flxai_source_off', flxai_transcribe_audio( 'RIFFsound', 'audio/wav', $opts )->get_error_code(), 'audio: switched off for the plugin' );
flxai_update_settings( array( 'sources_off' => array(), 'limit_day' => 0.0001 ) );
flxai_spent( true );
flxt_same( 'flxai_limit', flxai_transcribe_audio( 'RIFFsound', 'audio/wav', $opts )->get_error_code(), 'audio: spending limit' );
flxt_same( array( 'flxai_limit', '0' ), array( flxai_chat( $ask, array( 'source' => $source, 'private' => true, 'user_id' => 0 ) )->get_error_code(), $last( 'log' )[0]['user_id'] ), 'a refused request is logged for the given user' );
flxt_same( $n, count( $sent ), 'refused requests are not sent' );

update_option( 'flxai_settings', $was );
$GLOBALS['flxai_settings_cache'] = null;
$wpdb->query( $wpdb->prepare( 'DELETE FROM ' . flxai_table( 'log_body' ) . ' WHERE log_id > %d', $first ) ); // phpcs:ignore
$wpdb->query( $wpdb->prepare( 'DELETE FROM ' . flxai_table( 'log' ) . ' WHERE id > %d AND source = %s', $first, $source ) ); // phpcs:ignore
flxt_done();
