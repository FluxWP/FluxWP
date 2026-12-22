<?php
/**
 * Flux Chat GraphQL contract (part 2): settings, reports, AI assistant and benchmark.
 * Included by contract-test.php; uses its helpers, users, line ("t") and markers.
 */

/** The admin operations with the smallest valid variables. */
$rule  = array( 'id' => 'x', 'title' => 'T' );
$scene = array( 'title' => 'S', 'desc' => '', 'group' => 'g', 'staff' => false, 'setup' => array(), 'people' => array(), 'turns' => array( array( 'role' => 'user', 'text' => 'Hi', 'who' => '' ) ), 'expect' => array( 'contains' => array(), 'notContains' => array(), 'tools' => array(), 'noTools' => array(), 'outbox' => array(), 'state' => array(), 'judge' => '', 'orderQty' => 0 ) );
$line  = array( 'input' => array( 'id' => 't' ) );
$row   = array( 'input' => array( 'id' => 999999 ) );
$admin_ops = array(
	'FlxChatSettings'             => array(),
	'FlxChatSettingsSave'         => array( 'input' => array( 'brandName' => 'NOT-ALLOWED' ) ),
	'FlxChatWebhookUrlReveal'     => $line,
	'FlxChatConnectionTest'       => $line,
	'FlxChatConnectionStatus'     => $line,
	'FlxChatConnectionQr'         => $line,
	'FlxChatConnectionWebhook'    => $line,
	'FlxChatConnectionImport'     => $line,
	'FlxChatConnectionArchive'    => $line,
	'FlxChatConnectionUnarchive'  => $line,
	'FlxChatGroups'               => array(),
	'FlxChatAiModels'             => array(),
	'FlxChatAiTest'               => array( 'input' => array() ),
	'FlxChatSystemChecks'         => array(),
	'FlxChatReports'              => array(),
	'FlxChatReportAdd'            => array( 'input' => array() ),
	'FlxChatReportsSave'          => array( 'input' => array( 'rules' => array( $rule ) ) ),
	'FlxChatReportPreview'        => array( 'rule' => $rule ),
	'FlxChatReportSend'           => array( 'input' => array( 'id' => 'x', 'mode' => 'TEST' ) ),
	'FlxChatReportDelete'         => array( 'input' => array( 'id' => 'x' ) ),
	'FlxChatAssistant'            => array(),
	'FlxChatAssistantCloud'       => array(),
	'FlxChatAssistantStats'       => array( 'range' => 'DAYS7' ),
	'FlxChatAssistantChats'       => array(),
	'FlxChatPromptText'           => array( 'id' => '' ),
	'FlxChatPromptTemplates'      => array(),
	'FlxChatPromptSave'           => array( 'input' => array( 'text' => 'NOT-ALLOWED', 'activate' => true ) ),
	'FlxChatPromptActivate'       => array( 'input' => array( 'id' => '' ) ),
	'FlxChatPromptPreview'        => array( 'input' => array( 'text' => 'x' ) ),
	'FlxChatAssistantDoc'         => array( 'id' => 'x' ),
	'FlxChatAssistantDocSave'     => array( 'input' => array( 'title' => 'NOT-ALLOWED', 'body' => 'x', 'mode' => 'ALWAYS' ) ),
	'FlxChatAssistantDocDelete'   => array( 'input' => array( 'id' => 'x' ) ),
	'FlxChatTestTurn'             => array( 'input' => array( 'history' => array( array( 'role' => 'user', 'content' => 'x' ) ) ) ),
	'FlxChatTestSeed'             => array( 'input' => array( 'id' => 'x' ) ),
	'FlxChatEditorSessions'       => array(),
	'FlxChatEditorSession'        => array( 'id' => 1 ),
	'FlxChatEditorStep'           => array( 'input' => array( 'text' => 'x' ) ),
	'FlxChatEditorSessionUpdate'  => $row,
	'FlxChatEditorSessionDelete'  => $row,
	'FlxChatMemoryStats'          => array(),
	'FlxChatContactMemory'        => array( 'chatId' => $mine_id ),
	'FlxChatJobs'                 => array(),
	'FlxChatJobsScan'             => array( 'input' => array() ),
	'FlxChatJobTrace'             => array( 'id' => 1 ),
	'FlxChatBench'                => array(),
	'FlxChatBenchRuns'            => array(),
	'FlxChatBenchRun'             => array( 'id' => 1 ),
	'FlxChatBenchReport'          => array( 'id' => 1 ),
	'FlxChatBenchRunStart'        => array( 'input' => array( 'scenarios' => array( 'x' ) ) ),
	'FlxChatBenchRunStep'         => $row,
	'FlxChatBenchRunState'        => array( 'input' => array( 'id' => 999999, 'resume' => false ) ),
	'FlxChatBenchRunDelete'       => $row,
	'FlxChatBenchScenarioSave'    => array( 'input' => array( 'scenario' => $scene ) ),
	'FlxChatBenchScenarioDelete'  => array( 'input' => array( 'id' => 'x' ) ),
	'FlxChatBenchScenariosReset'  => array( 'input' => array() ),
	'FlxChatBenchScenarioWrite'   => array( 'input' => array( 'text' => 'x' ) ),
);
$open_ops = array( 'FlxChatInbox', 'FlxChatList', 'FlxChatOpen', 'FlxChatMessages', 'FlxChatUpdates', 'FlxChatCreate', 'FlxChatUpdate', 'FlxChatMarkRead', 'FlxChatTyping', 'FlxChatBotSet', 'FlxChatCheckNumber', 'FlxChatLinkPreview', 'FlxChatMessageSend', 'FlxChatMessageDelete', 'FlxChatMessageReact', 'FlxChatMessageRetry', 'FlxChatReplyUse', 'FlxChatSuggest' );
flxt_same( array(), array_values( array_diff( array_keys( $GLOBALS['flxc_ops'] ), array_keys( $admin_ops ), $open_ops ) ), 'every persisted operation is covered by the permission table' );
$loose = array();
foreach ( $admin_ops as $name => $vars ) {
	$codes = array( flxt_code( flxc_t_op( $name, $vars ) ), flxt_code( flxc_t_op( $name, $vars, $sub ) ), flxt_code( flxc_t_op( $name, $vars, $a ) ) );
	if ( array( 'UNAUTHENTICATED', 'FORBIDDEN', 'FORBIDDEN' ) !== $codes ) {
		$loose[ $name ] = $codes;
	}
}
flxt_same( array(), $loose, count( $admin_ops ) . ' admin operations refuse visitors, subscribers and agents' );
$rep = flxc_t_user( 'flxc_r_', array( 'flx_reports_manage' ) );
flxt_same( null, flxt_code( flxc_t_op( 'FlxChatReports', array(), $rep ) ), 'reports: flx_reports_manage alone is enough' );
flxt_same( 'FORBIDDEN', flxt_code( flxc_t_op( 'FlxChatSettings', array(), $rep ) ), 'settings: flx_reports_manage is not enough' );

/** The mutation did not run: an error of the request or of the payload. */
function flxc_t_refused( array $r, string $field ): bool {
	return isset( $r['errors'] ) || ! empty( $r['data'][ $field ]['errors'] );
}

/* ---------- Settings ---------- */

$blob = '';
$set  = flxc_t_op( 'FlxChatSettings', array(), $mgr );
$blob .= wp_json_encode( $set );
flxt_same( null, $set['errors'] ?? null, 'settings: a manager reads them' );
$conn = $set['data']['flxChatSettings']['connections'][0] ?? array();
flxt_same( array( 't', true ), array( $conn['id'] ?? null, $conn['hasApiKey'] ?? null ), 'settings: the key of a line is only "saved"' );
$save = flxc_t_op( 'FlxChatSettingsSave', array( 'input' => array( 'brandName' => 'GQL Brand', 'welcomeEnabled' => true, 'welcomeText' => 'Hello {ad}', 'botDailyLimit' => 7, 'labels' => array( array( 'name' => 'GQL label', 'color' => '#112233' ) ) ) ), $mgr );
$blob .= wp_json_encode( $save );
flxt_same( null, $save['errors'] ?? null, 'settings: saved' );
flxt_same( array(), $save['data']['flxChatSettingsSave']['errors'] ?? null, 'settings: no problem reported' );
flxc_settings( true );
flxt_same( array( 'GQL Brand', 'Hello {ad}', 7 ), array( flxc_setting( 'brand_name' ), flxc_setting( 'welcome_text' ), (int) flxc_setting( 'bot_daily_limit' ) ), 'settings: the classic reader sees the new values' );
flxt_same( 'GQL Brand', $save['data']['flxChatSettingsSave']['settings']['brandName'] ?? null, 'settings: the answer carries the saved values' );
flxt_same( 1, count( (array) flxc_setting( 'connections' ) ), 'settings: fields that were not sent stay as they are' );

$keep = array( 'id' => 't', 'label' => 'Renamed', 'source' => 'own', 'baseUrl' => 'http://127.0.0.1:9', 'instance' => 't' );
$blob .= wp_json_encode( flxc_t_op( 'FlxChatSettingsSave', array( 'input' => array( 'connections' => array( $keep ) ) ), $mgr ) );
flxc_settings( true );
$stored = flxc_get_connection( 't' );
flxt_same( array( 'Renamed', $key, $secret ), array( $stored['label'] ?? null, $stored['api_key'] ?? null, $stored['secret'] ?? null ), 'line: saving without a key keeps the key and the webhook secret' );
$blob .= wp_json_encode( flxc_t_op( 'FlxChatSettingsSave', array( 'input' => array( 'connections' => array( array( 'apiKey' => 'NEWKEYMARKER' ) + $keep ) ) ), $mgr ) );
flxc_settings( true );
flxt_same( 'NEWKEYMARKER', flxc_get_connection( 't' )['api_key'] ?? null, 'line: a typed key replaces the old one' );
foreach ( array( 'FlxChatConnectionTest', 'FlxChatConnectionStatus', 'FlxChatConnectionQr', 'FlxChatConnectionWebhook', 'FlxChatSystemChecks', 'FlxChatGroups' ) as $name ) {
	$blob .= wp_json_encode( flxc_t_op( $name, $admin_ops[ $name ], $mgr ) );
}
flxt_ok( ! str_contains( $blob, $secret ) && ! str_contains( $blob, $key ) && ! str_contains( $blob, 'NEWKEYMARKER' ) && ! str_contains( $blob, 'flx1:' ), 'secrets: absent from settings, save, test, status, QR, webhook, checks and groups' );
$url = flxc_t_op( 'FlxChatWebhookUrlReveal', $line, $mgr )['data']['flxChatWebhookUrlReveal']['url'] ?? '';
flxt_ok( str_contains( (string) $url, $secret ), 'webhook address: shown only by its own mutation' );
$new = flxc_t_op( 'FlxChatWebhookUrlReveal', array( 'input' => array( 'id' => 't', 'renew' => true ) ), $mgr )['data']['flxChatWebhookUrlReveal']['url'] ?? '';
flxt_ok( '' !== $new && ! str_contains( (string) $new, $secret ), 'webhook address: a new secret replaces the old one' );
$none = flxc_t_op( 'FlxChatWebhookUrlReveal', array( 'input' => array( 'id' => 'no-such-line' ) ), $mgr );
flxt_ok( flxc_t_refused( $none, 'flxChatWebhookUrlReveal' ), 'webhook address: an unknown line is an error' );

/* ---------- Reports ---------- */

$sent_to = array();
add_filter(
	'pre_http_request',
	static function ( $pre, $args, $url ) use ( &$sent_to ) {
		if ( ! empty( $GLOBALS['flxc_t_send_ok'] ) && str_contains( (string) $url, '/message/sendText/' ) ) {
			$body      = json_decode( (string) ( $args['body'] ?? '' ), true );
			$sent_to[] = is_array( $body ) ? (string) ( $body['number'] ?? '' ) : '';
		}
		return $pre;
	},
	9,
	3
);
$add  = flxc_t_op( 'FlxChatReportAdd', array( 'input' => array() ), $mgr );
$rid  = (string) ( $add['data']['flxChatReportAdd']['id'] ?? '' );
$list = array_column( $add['data']['flxChatReportAdd']['reports']['rules'] ?? array(), null, 'id' );
flxt_ok( '' !== $rid && isset( $list[ $rid ] ), 'report: added' );
flxr_set_user_phone( $mgr, '+90532' . wp_rand( 1000000, 9999999 ) );
$mine_rule = array( 'id' => $rid, 'title' => 'GQL report', 'active' => true, 'audience' => 'USERS', 'users' => array( $mgr ), 'content' => 'GENERAL', 'period' => 'YESTERDAY', 'freq' => 'WEEKLY', 'weekday' => 3, 'time' => '09:30', 'motivation' => 'Well done' );
$others    = array();
foreach ( $list as $x ) {
	if ( $x['id'] !== $rid ) {
		$others[] = array( 'id' => $x['id'], 'title' => $x['title'] );
	}
}
$saved = flxc_t_op( 'FlxChatReportsSave', array( 'input' => array( 'rules' => array_merge( $others, array( $mine_rule ) ) ) ), $mgr );
$back  = array_column( $saved['data']['flxChatReportsSave']['reports']['rules'] ?? array(), null, 'id' )[ $rid ] ?? array();
flxt_same( array( 'GQL report', 'USERS', 'WEEKLY', 3, '09:30', array( $mgr ) ), array( $back['title'] ?? null, $back['audience'] ?? null, $back['freq'] ?? null, $back['weekday'] ?? null, $back['time'] ?? null, $back['users'] ?? null ), 'report: saved and read back' );
flxt_same( count( $list ), count( $saved['data']['flxChatReportsSave']['reports']['rules'] ?? array() ), 'report: the others are still there' );
$prev = flxc_t_op( 'FlxChatReportPreview', array( 'rule' => $mine_rule ), $mgr );
flxt_ok( str_contains( (string) ( $prev['data']['flxChatReportPreview'] ?? '' ), 'GQL report' ), 'report: preview', $prev );
$GLOBALS['flxc_t_send_ok'] = true;
$send_all = array( 'input' => array( 'id' => $rid, 'mode' => 'ALL' ) );
flxc_t_op( 'FlxChatReportSend', $send_all, $mgr );
flxt_same( array(), $sent_to, 'report: the general report does not go to someone who may not see it' );
( new WP_User( $mgr ) )->add_cap( 'flx_reports_view' );
$test = flxc_t_op( 'FlxChatReportSend', $send_all, $mgr );
$GLOBALS['flxc_t_send_ok'] = false;
flxt_same( null, $test['errors'] ?? null, 'report: send answers' );
flxt_same( array( 1, 1 ), array( $test['data']['flxChatReportSend']['sent'] ?? null, count( $sent_to ) ), 'report: one message left through the mocked line' );
$gone = flxc_t_op( 'FlxChatReportDelete', array( 'input' => array( 'id' => $rid ) ), $mgr );
flxt_ok( ! in_array( $rid, array_column( $gone['data']['flxChatReportDelete']['reports']['rules'] ?? array(), 'id' ), true ), 'report: deleted' );

/* ---------- Assistant ---------- */

$GLOBALS['flxc_t_ai'] = array();
$GLOBALS['flxc_t_ai_calls'] = 0;
add_filter(
	'pre_http_request',
	static function ( $pre, $args, $url ) {
		if ( ! str_contains( (string) $url, 'chat/completions' ) || ! is_array( $pre ) ) {
			return $pre;
		}
		++$GLOBALS['flxc_t_ai_calls'];
		$message = array_shift( $GLOBALS['flxc_t_ai'] ) ?? array( 'content' => 'Mock answer.' );
		$pre['body'] = wp_json_encode( array( 'choices' => array( array( 'message' => $message + array( 'role' => 'assistant', 'content' => '' ), 'finish_reason' => isset( $message['tool_calls'] ) ? 'tool_calls' : 'stop' ) ), 'usage' => array( 'prompt_tokens' => 100, 'completion_tokens' => 10, 'cost' => 0.001 ) ) );
		return $pre;
	},
	20,
	3
);
$call = static fn( string $tool, array $args ): array => array( 'tool_calls' => array( array( 'id' => 'c' . wp_rand(), 'type' => 'function', 'function' => array( 'name' => $tool, 'arguments' => wp_json_encode( $args ) ) ) ) );

$as = flxc_t_op( 'FlxChatAssistant', array(), $mgr );
flxt_same( null, $as['errors'] ?? null, 'assistant: opens' );
flxt_ok( ! str_contains( (string) wp_json_encode( $as ), 'test-key' ), 'assistant: the AI key is absent' );
$text = "GQL PROMPT\nBe short and kind, and never guess a price.";
$ps   = flxc_t_op( 'FlxChatPromptSave', array( 'input' => array( 'text' => $text, 'note' => 'GQL note', 'activate' => true ) ), $mgr );
flxt_same( $text, $ps['data']['flxChatPromptSave']['prompt']['text'] ?? null, 'instructions: a new version goes live' );
flxt_same( $text, flxc_bot_prompt_template(), 'instructions: the assistant uses it' );
$back = flxc_t_op( 'FlxChatPromptActivate', array( 'input' => array( 'id' => '' ) ), $mgr );
flxt_same( '', $back['data']['flxChatPromptActivate']['prompt']['active'] ?? null, 'instructions: back to the built-in text' );
flxt_ok( flxc_t_refused( flxc_t_op( 'FlxChatPromptSave', array( 'input' => array( 'text' => '  ', 'activate' => true ) ), $mgr ), 'flxChatPromptSave' ), 'instructions: an empty text is refused' );

$doc  = flxc_t_op( 'FlxChatAssistantDocSave', array( 'input' => array( 'title' => 'GQL FAQ', 'body' => 'DOCBODY', 'mode' => 'TOOL' ) ), $mgr );
$docs = array_column( $doc['data']['flxChatAssistantDocSave']['docs'] ?? array(), 'id', 'title' );
$did  = (string) ( $docs['GQL FAQ'] ?? '' );
flxt_same( 'DOCBODY', flxc_t_op( 'FlxChatAssistantDoc', array( 'id' => $did ), $mgr )['data']['flxChatAssistantDoc']['body'] ?? null, 'document: saved and read back' );
$doc = flxc_t_op( 'FlxChatAssistantDocDelete', array( 'input' => array( 'id' => $did ) ), $mgr );
flxt_ok( ! in_array( $did, array_column( $doc['data']['flxChatAssistantDocDelete']['docs'] ?? array(), 'id' ), true ), 'document: deleted' );

$count = static fn( string $table ): int => (int) $wpdb->get_var( 'SELECT COUNT(*) FROM ' . flxc_table( $table ) ); // phpcs:ignore WordPress.DB
$rows  = array( $count( 'chats' ), $count( 'messages' ) );
$GLOBALS['flxc_t_ai'] = array( $call( 'current_time', array() ), array( 'content' => 'Hello from the mock.' ) );
$turn = flxc_t_op( 'FlxChatTestTurn', array( 'input' => array( 'history' => array( array( 'role' => 'user', 'content' => 'Hello' ) ) ) ), $mgr );
$t    = $turn['data']['flxChatTestTurn'] ?? array();
flxt_same( array( 'Hello from the mock.' ), array_column( $t['replies'] ?? array(), 'text' ), 'test chat: the reply of the model' );
flxt_same( array( 'current_time' ), array_column( $t['calls'] ?? array(), 'tool' ), 'test chat: its tool calls' );
flxt_same( $rows, array( $count( 'chats' ), $count( 'messages' ) ), 'test chat: no chat and no message is stored' );

$draft = "GQL DRAFT\nGive the price in one short line and offer help after it.";
$GLOBALS['flxc_t_ai'] = array( $call( 'read_chat', array( 'chat_id' => $mine_id, 'limit' => 10, 'why' => 'to check' ) ) );
/** Steps like the screen does: until the agent is done or waits for permission. */
$steps = static function ( array $in ) use ( $mgr ): array {
	for ( $i = 0; $i < 6; $i++ ) {
		$r   = flxc_t_op( 'FlxChatEditorStep', array( 'input' => $in ), $mgr );
		$out = $r['data']['flxChatEditorStep'] ?? array();
		if ( ! empty( $out['done'] ) || isset( $r['errors'] ) || isset( $out['session']['pending'] ) ) {
			break;
		}
		$in = array( 'id' => (int) ( $out['session']['databaseId'] ?? 0 ) );
	}
	return $out['session'] ?? $r;
};
$ses = $steps( array( 'text' => 'Shorter prices' ) );
$sid = (int) ( $ses['databaseId'] ?? 0 );
flxt_ok( $sid > 0 && null !== ( $ses['pending'] ?? null ), 'editor: reading a chat waits for permission', $ses['log'] ?? $ses );
$GLOBALS['flxc_t_ai'] = array( $call( 'propose_prompt', array( 'prompt' => $draft, 'summary' => 'short' ) ), array( 'content' => 'Done.' ) );
$ses = $steps( array( 'id' => $sid, 'approve' => array( 'ok' => true, 'always' => false ) ) );
flxt_same( $draft, $ses['draft'] ?? null, 'editor: the draft waits for approval' );
flxt_ok( flxc_bot_prompt_template() !== $draft, 'editor: the draft is not live by itself' );
$up = flxc_t_op( 'FlxChatEditorSessionUpdate', array( 'input' => array( 'id' => $sid, 'title' => 'GQL session', 'archived' => true ) ), $mgr );
flxt_same( array( 'GQL session', true ), array( $up['data']['flxChatEditorSessionUpdate']['session']['title'] ?? null, $up['data']['flxChatEditorSessionUpdate']['session']['archived'] ?? null ), 'editor: renamed and archived' );
flxt_same( $sid, flxc_t_op( 'FlxChatEditorSessionDelete', array( 'input' => array( 'id' => $sid ) ), $mgr )['data']['flxChatEditorSessionDelete']['deletedId'] ?? null, 'editor: deleted' );
foreach ( array( 'FlxChatAssistantStats', 'FlxChatAssistantChats', 'FlxChatPromptTemplates', 'FlxChatMemoryStats', 'FlxChatContactMemory', 'FlxChatJobs', 'FlxChatJobsScan' ) as $name ) {
	$r = flxc_t_op( $name, $admin_ops[ $name ], $mgr );
	flxt_same( null, $r['errors'] ?? null, $name . ': a manager reads it' );
}

/* ---------- Benchmark ---------- */

$sv    = flxc_t_op( 'FlxChatBenchScenarioSave', array( 'input' => array( 'scenario' => array( 'title' => 'GQL scenario' ) + $scene ) ), $mgr );
$bid   = array_column( $sv['data']['flxChatBenchScenarioSave']['scenarios'] ?? array(), 'id', 'title' )['GQL scenario'] ?? '';
flxt_ok( '' !== $bid, 'benchmark: scenario saved', $sv['errors'] ?? null );
$sv2  = flxc_t_op( 'FlxChatBenchScenarioSave', array( 'input' => array( 'scenario' => array( 'title' => 'GQL scenario 2' ) + $scene ) ), $mgr );
$bid2 = array_column( $sv2['data']['flxChatBenchScenarioSave']['scenarios'] ?? array(), 'id', 'title' )['GQL scenario 2'] ?? '';
$st   = flxc_t_op( 'FlxChatBenchRunStart', array( 'input' => array( 'scenarios' => array( $bid, $bid2 ), 'limit' => 0.5 ) ), $mgr );
$run  = $st['data']['flxChatBenchRunStart']['run'] ?? array();
$run_id = (int) ( $run['databaseId'] ?? 0 );
flxt_same( array( 'running', 2 ), array( $run['status'] ?? null, $run['total'] ?? null ), 'benchmark: started' );
$stop = flxc_t_op( 'FlxChatBenchRunState', array( 'input' => array( 'id' => $run_id, 'resume' => false ) ), $mgr );
flxt_same( 'stopped', $stop['data']['flxChatBenchRunState']['run']['status'] ?? null, 'benchmark: stopped' );
$go = flxc_t_op( 'FlxChatBenchRunState', array( 'input' => array( 'id' => $run_id, 'resume' => true, 'limit' => 0.5 ) ), $mgr );
flxt_same( 'running', $go['data']['flxChatBenchRunState']['run']['status'] ?? null, 'benchmark: resumed' );
for ( $i = 0; $i < 6; $i++ ) {
	$step = flxc_t_op( 'FlxChatBenchRunStep', array( 'input' => array( 'id' => $run_id ) ), $mgr );
	if ( 'running' !== ( $step['data']['flxChatBenchRunStep']['run']['status'] ?? '' ) ) {
		break;
	}
}
$full = flxc_t_op( 'FlxChatBenchRun', array( 'id' => $run_id ), $mgr )['data']['flxChatBenchRun'] ?? array();
flxt_same( array( 'done', 2, 2 ), array( $full['run']['status'] ?? null, $full['run']['passed'] ?? null, count( $full['results'] ?? array() ) ), 'benchmark: both scenarios ran and passed' );
$md = flxc_t_op( 'FlxChatBenchReport', array( 'id' => $run_id ), $mgr )['data']['flxChatBenchReport'] ?? array();
flxt_ok( str_ends_with( (string) ( $md['filename'] ?? '' ), '.md' ) && str_contains( (string) ( $md['content'] ?? '' ), 'GQL scenario' ), 'benchmark: report file' );
flxt_same( $rows, array( $count( 'chats' ), $count( 'messages' ) ), 'benchmark: no chat and no message is stored' );
flxt_same( $run_id, flxc_t_op( 'FlxChatBenchRunDelete', array( 'input' => array( 'id' => $run_id ) ), $mgr )['data']['flxChatBenchRunDelete']['deletedId'] ?? null, 'benchmark: run deleted' );
foreach ( array( $bid, $bid2 ) as $x ) {
	$left = flxc_t_op( 'FlxChatBenchScenarioDelete', array( 'input' => array( 'id' => $x ) ), $mgr );
}
flxt_ok( ! array_intersect( array( $bid, $bid2 ), array_column( $left['data']['flxChatBenchScenarioDelete']['scenarios'] ?? array(), 'id' ) ), 'benchmark: scenarios deleted' );
