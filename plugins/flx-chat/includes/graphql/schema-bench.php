<?php
/**
 * Flux Chat GraphQL schema, part 5: the assistant benchmark (scenarios, runs, results, report). Loaded on
 * flx_gql_register after schema-assistant.php; everything goes through FLXC_Bench_Service. Every root field is for
 * a call center manager. The background steps keep their own token requests (REST bot/bench/bg).
 *
 * @package FLX_Chat
 */

defined( 'ABSPATH' ) || exit;

require_once dirname( __DIR__ ) . '/bench.php';

$flxc_manage = static fn(): bool => FLXC_Val::bool( flxc_can_manage() );
/** Field from a type and a description. */
$flxc_f = static fn( string $type, string $description ): array => array( 'type' => $type, 'description' => $description );

/* ---------- scenarios: the same fields to read and to write ---------- */

$flxc_expect = array(
	'handoff'     => array( 'Boolean', __( 'Must it hand over to the team? Null: not checked.', 'flx-chat' ) ),
	'donation'    => array( 'Boolean', __( 'Must a donation record be opened? Null: not checked.', 'flx-chat' ) ),
	'priceList'   => array( 'Boolean', __( 'Must the price list be sent? Null: not checked.', 'flx-chat' ) ),
	'orderQty'    => array( 'Int!', __( 'Expected quantity; 0 is not checked.', 'flx-chat' ) ),
	'contains'    => array( '[String!]!', __( 'Phrases the replies must have; a|b for either.', 'flx-chat' ) ),
	'notContains' => array( '[String!]!', __( 'Phrases they must not have.', 'flx-chat' ) ),
	'tools'       => array( '[String!]!', __( 'Tools that must be used; a|b for either.', 'flx-chat' ) ),
	'noTools'     => array( '[String!]!', __( 'Tools that must not be used.', 'flx-chat' ) ),
	'outbox'      => array( '[String!]!', __( 'Messages to other people: "person", "person: a|b", "!person".', 'flx-chat' ) ),
	'state'       => array( '[String!]!', __( 'State keys at the end; ! in front: must not be.', 'flx-chat' ) ),
	'judge'       => array( 'String!', __( 'Quality criteria for the evaluator model.', 'flx-chat' ) ),
);
$flxc_turn   = array(
	'role' => array( 'String!', __( 'user, assistant (written history) or wait (fast-forward).', 'flx-chat' ) ),
	'text' => array( 'String!', __( 'Message, or a time such as 30m, 12h, 2d.', 'flx-chat' ) ),
	'who'  => array( 'String!', __( 'Key of the person who writes; empty is the main person.', 'flx-chat' ) ),
);
$flxc_person = array(
	'key'   => array( 'String!', __( 'Key.', 'flx-chat' ) ),
	'staff' => array( 'Boolean!', __( 'A staff member.', 'flx-chat' ) ),
	'name'  => array( 'String!', __( 'Name.', 'flx-chat' ) ),
	'phone' => array( 'String!', __( 'Number.', 'flx-chat' ) ),
);
$flxc_scene  = array(
	'group' => array( 'String!', __( 'Group key or name.', 'flx-chat' ) ),
	'title' => array( 'String!', __( 'Title.', 'flx-chat' ) ),
	'desc'  => array( 'String!', __( 'Description.', 'flx-chat' ) ),
	'staff' => array( 'Boolean!', __( 'The main person is a staff member.', 'flx-chat' ) ),
	'setup' => array( '[String!]!', __( 'What the person starts with.', 'flx-chat' ) ),
);
/** Field list from [type, description] pairs. */
$flxc_fields = static function ( array $defs ) use ( $flxc_f ): array {
	$out = array();
	foreach ( $defs as $name => $d ) {
		$d            = FLXC_Val::arr( $d );
		$out[ $name ] = $flxc_f( FLXC_Val::str( $d[0] ?? '' ), FLXC_Val::str( $d[1] ?? '' ) );
	}
	return $out;
};
flx_gql_type( 'FlxChatBenchExpect', array( 'description' => __( 'What a scenario expects.', 'flx-chat' ), 'fields' => $flxc_fields( $flxc_expect ) ) );
flx_gql_input( 'FlxChatBenchExpectInput', array( 'description' => __( 'What a scenario expects.', 'flx-chat' ), 'fields' => $flxc_fields( $flxc_expect ) ) );
flx_gql_type( 'FlxChatBenchTurn', array( 'description' => __( 'A message of a scenario.', 'flx-chat' ), 'fields' => $flxc_fields( $flxc_turn ) ) );
flx_gql_input( 'FlxChatBenchTurnInput', array( 'description' => __( 'A message of a scenario.', 'flx-chat' ), 'fields' => $flxc_fields( $flxc_turn ) ) );
flx_gql_type( 'FlxChatBenchPerson', array( 'description' => __( 'Another person of a scenario.', 'flx-chat' ), 'fields' => $flxc_fields( $flxc_person ) ) );
flx_gql_input( 'FlxChatBenchPersonInput', array( 'description' => __( 'Another person of a scenario.', 'flx-chat' ), 'fields' => $flxc_fields( $flxc_person ) ) );
flx_gql_type(
	'FlxChatBenchScenario',
	array(
		'description' => __( 'A benchmark scenario.', 'flx-chat' ),
		'fields'      => array( 'id' => $flxc_f( 'String!', __( 'Scenario id. Empty for one the AI just wrote.', 'flx-chat' ) ) ) + $flxc_fields( $flxc_scene ) + array(
			'turns'   => $flxc_f( '[FlxChatBenchTurn!]!', __( 'Messages in order.', 'flx-chat' ) ),
			'people'  => $flxc_f( '[FlxChatBenchPerson!]!', __( 'Other people.', 'flx-chat' ) ),
			'expect'  => $flxc_f( 'FlxChatBenchExpect!', __( 'Expectations.', 'flx-chat' ) ),
			'builtin' => $flxc_f( 'Boolean!', __( 'Comes with the plugin.', 'flx-chat' ) ),
		),
	)
);
flx_gql_input(
	'FlxChatBenchScenarioInput',
	array(
		'description' => __( 'A benchmark scenario.', 'flx-chat' ),
		'fields'      => array( 'id' => $flxc_f( 'String', __( 'Scenario id; left out for a new one.', 'flx-chat' ) ) ) + $flxc_fields( $flxc_scene ) + array(
			'turns'  => $flxc_f( '[FlxChatBenchTurnInput!]!', __( 'Messages in order; the last one is the customer\'s.', 'flx-chat' ) ),
			'people' => $flxc_f( '[FlxChatBenchPersonInput!]!', __( 'Other people.', 'flx-chat' ) ),
			'expect' => $flxc_f( 'FlxChatBenchExpectInput!', __( 'Expectations.', 'flx-chat' ) ),
		),
	)
);

/* ---------- screen data ---------- */

flx_gql_type(
	'FlxChatBenchCost',
	array(
		'description' => __( 'Average tokens a scenario used in its last runs.', 'flx-chat' ),
		'fields'      => array(
			'id'       => $flxc_f( 'String!', __( 'Scenario id.', 'flx-chat' ) ),
			'botIn'    => $flxc_f( 'Int!', __( 'Assistant input tokens.', 'flx-chat' ) ),
			'botOut'   => $flxc_f( 'Int!', __( 'Assistant output tokens.', 'flx-chat' ) ),
			'judgeIn'  => $flxc_f( 'Int!', __( 'Evaluator input tokens.', 'flx-chat' ) ),
			'judgeOut' => $flxc_f( 'Int!', __( 'Evaluator output tokens.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatBenchRatio',
	array(
		'description' => __( 'Real cost of a model against its list price.', 'flx-chat' ),
		'fields'      => array(
			'model' => $flxc_f( 'String!', __( 'Model.', 'flx-chat' ) ),
			'ratio' => $flxc_f( 'Float!', __( 'Real cost / cost without the prompt cache.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatBenchEstimate',
	array(
		'description' => __( 'What the cost estimate is made from.', 'flx-chat' ),
		'fields'      => array(
			'scenarios' => $flxc_f( '[FlxChatBenchCost!]!', __( 'Scenarios that ran before.', 'flx-chat' ) ),
			'ratios'    => $flxc_f( '[FlxChatBenchRatio!]!', __( 'By model.', 'flx-chat' ) ),
			'turnIn'    => $flxc_f( 'Int!', __( 'Average input tokens per customer message.', 'flx-chat' ) ),
			'turnOut'   => $flxc_f( 'Int!', __( 'Average output tokens per customer message.', 'flx-chat' ) ),
			'judgeIn'   => $flxc_f( 'Int!', __( 'Average evaluator input tokens.', 'flx-chat' ) ),
			'judgeOut'  => $flxc_f( 'Int!', __( 'Average evaluator output tokens.', 'flx-chat' ) ),
			'samples'   => $flxc_f( 'Int!', __( 'Results used.', 'flx-chat' ) ),
			'history'   => $flxc_f( 'Boolean!', __( 'Made from earlier runs, not from defaults.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatBench',
	array(
		'description' => __( 'Benchmark scenarios and choices.', 'flx-chat' ),
		'fields'      => array(
			'scenarios'  => $flxc_f( '[FlxChatBenchScenario!]!', __( 'Scenarios.', 'flx-chat' ) ),
			'groups'     => $flxc_f( '[FlxChatChoice!]!', __( 'Groups.', 'flx-chat' ) ),
			'setups'     => $flxc_f( '[FlxChatChoice!]!', __( 'Starting states.', 'flx-chat' ) ),
			'stateKeys'  => $flxc_f( '[FlxChatChoice!]!', __( 'State expectations.', 'flx-chat' ) ),
			'fillType'   => $flxc_f( 'String!', __( 'What {tur} becomes.', 'flx-chat' ) ),
			'fillUnit'   => $flxc_f( 'String!', __( 'What {birim} becomes.', 'flx-chat' ) ),
			'fillBrand'  => $flxc_f( 'String!', __( 'What {brand} becomes.', 'flx-chat' ) ),
			'modelBot'   => $flxc_f( 'String!', __( 'Assistant model of the settings.', 'flx-chat' ) ),
			'modelJudge' => $flxc_f( 'String!', __( 'Evaluator model of the settings.', 'flx-chat' ) ),
			'estimate'   => $flxc_f( 'FlxChatBenchEstimate!', __( 'Data of the cost estimate.', 'flx-chat' ) ),
		),
	)
);

/* ---------- runs ---------- */

flx_gql_type(
	'FlxChatBenchGroupScore',
	array(
		'description' => __( 'Result of a group in a run.', 'flx-chat' ),
		'fields'      => array(
			'group'  => $flxc_f( 'String!', __( 'Group key.', 'flx-chat' ) ),
			'passed' => $flxc_f( 'Int!', __( 'Passed.', 'flx-chat' ) ),
			'total'  => $flxc_f( 'Int!', __( 'Finished.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatBenchRun',
	array(
		'description' => __( 'A benchmark run.', 'flx-chat' ),
		'fields'      => array(
			'databaseId' => $flxc_f( 'Int!', __( 'Run id.', 'flx-chat' ) ) + array( 'resolve' => static fn( $r ): int => FLXC_Val::int( flx_gql_arr( $r )['id'] ?? 0 ) ),
			'at'         => $flxc_f( 'FlxDateTime', __( 'Started.', 'flx-chat' ) ) + array( 'resolve' => static fn( $r ): ?array => flxc_gql_ts( intdiv( FLXC_Val::int( flx_gql_arr( $r )['at'] ?? 0 ), 1000 ) ) ),
			'by'         => $flxc_f( 'String!', __( 'Started by.', 'flx-chat' ) ),
			'model'      => $flxc_f( 'String!', __( 'Assistant model.', 'flx-chat' ) ),
			'judge'      => $flxc_f( 'String!', __( 'Evaluator model.', 'flx-chat' ) ),
			'prompt'     => $flxc_f( 'String!', __( 'Instructions used.', 'flx-chat' ) ),
			'status'     => $flxc_f( 'String!', __( 'running, done, stopped, limit or paused.', 'flx-chat' ) ),
			'limit'      => $flxc_f( 'Float!', __( 'Cost limit in USD.', 'flx-chat' ) ),
			'cost'       => $flxc_f( 'Float!', __( 'Cost in USD.', 'flx-chat' ) ),
			'tokensIn'   => $flxc_f( 'Int!', __( 'Input tokens.', 'flx-chat' ) ),
			'tokensOut'  => $flxc_f( 'Int!', __( 'Output tokens.', 'flx-chat' ) ),
			'total'      => $flxc_f( 'Int!', __( 'Scenarios.', 'flx-chat' ) ),
			'passed'     => $flxc_f( 'Int!', __( 'Passed.', 'flx-chat' ) ),
			'failed'     => $flxc_f( 'Int!', __( 'Failed.', 'flx-chat' ) ),
			'stalled'    => $flxc_f( 'Boolean!', __( 'The background steps stopped; flxChatBenchRunStep pushes one.', 'flx-chat' ) ),
			'reason'     => $flxc_f( 'String!', __( 'Why the AI account stopped it.', 'flx-chat' ) ),
			'cacheMode'  => $flxc_f( 'String!', __( 'Claude cache: off, 5m, 1h; empty for old runs.', 'flx-chat' ) ),
			'cacheRead'  => $flxc_f( 'Int!', __( 'Tokens read from the cache.', 'flx-chat' ) ),
			'cacheWrite' => $flxc_f( 'Int!', __( 'Tokens written to the cache.', 'flx-chat' ) ),
			'cacheSaved' => $flxc_f( 'Float!', __( 'Saved by the cache in USD.', 'flx-chat' ) ),
			'groups'     => $flxc_f( '[FlxChatBenchGroupScore!]!', __( 'By group; empty in the single run query.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatBenchModel',
	array(
		'description' => __( 'What a model did in all runs.', 'flx-chat' ),
		'fields'      => array(
			'model'     => $flxc_f( 'String!', __( 'Model.', 'flx-chat' ) ),
			'role'      => $flxc_f( 'String!', __( 'bot, judge or mixed.', 'flx-chat' ) ),
			'runs'      => $flxc_f( 'Int!', __( 'Runs.', 'flx-chat' ) ),
			'calls'     => $flxc_f( 'Int!', __( 'Requests.', 'flx-chat' ) ),
			'tokensIn'  => $flxc_f( 'Int!', __( 'Input tokens.', 'flx-chat' ) ),
			'tokensOut' => $flxc_f( 'Int!', __( 'Output tokens.', 'flx-chat' ) ),
			'cost'      => $flxc_f( 'Float!', __( 'Cost in USD.', 'flx-chat' ) ),
			'passed'    => $flxc_f( 'Int!', __( 'Scenarios passed.', 'flx-chat' ) ),
			'scenarios' => $flxc_f( 'Int!', __( 'Scenarios finished.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatBenchTotals',
	array(
		'description' => __( 'All runs together.', 'flx-chat' ),
		'fields'      => array(
			'runs'      => $flxc_f( 'Int!', __( 'Runs.', 'flx-chat' ) ),
			'running'   => $flxc_f( 'Int!', __( 'Running now.', 'flx-chat' ) ),
			'scenarios' => $flxc_f( 'Int!', __( 'Results.', 'flx-chat' ) ),
			'passed'    => $flxc_f( 'Int!', __( 'Passed.', 'flx-chat' ) ),
			'cost'      => $flxc_f( 'Float!', __( 'Cost in USD.', 'flx-chat' ) ),
			'tokensIn'  => $flxc_f( 'Int!', __( 'Input tokens.', 'flx-chat' ) ),
			'tokensOut' => $flxc_f( 'Int!', __( 'Output tokens.', 'flx-chat' ) ),
			'models'    => $flxc_f( '[FlxChatBenchModel!]!', __( 'By model and role.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatBenchRuns',
	array(
		'description' => __( 'Benchmark runs.', 'flx-chat' ),
		'fields'      => array(
			'runs'   => $flxc_f( '[FlxChatBenchRun!]!', __( 'Last 30 runs, newest first.', 'flx-chat' ) ),
			'totals' => $flxc_f( 'FlxChatBenchTotals!', __( 'Totals.', 'flx-chat' ) ),
			'month'  => $flxc_f( 'FlxChatAiUsage!', __( 'AI use of this month.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatBenchLine',
	array(
		'description' => __( 'A line of a played scenario.', 'flx-chat' ),
		'fields'      => array(
			'role'     => $flxc_f( 'String!', __( 'user, assistant, outbox, note or error.', 'flx-chat' ) ),
			'text'     => $flxc_f( 'String!', __( 'Text.', 'flx-chat' ) ),
			'who'      => $flxc_f( 'String!', __( 'Person, when there is more than one.', 'flx-chat' ) ),
			'scripted' => $flxc_f( 'Boolean!', __( 'Written in the scenario.', 'flx-chat' ) ),
			'auto'     => $flxc_f( 'Boolean!', __( 'Written by the system, not the model.', 'flx-chat' ) ),
			'tools'    => $flxc_f( 'String!', __( 'Tools used.', 'flx-chat' ) ),
			'usage'    => $flxc_f( 'FlxChatAiUsage', __( 'AI use of the turn.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatBenchCheck',
	array(
		'description' => __( 'A checked expectation.', 'flx-chat' ),
		'fields'      => array(
			'key'    => $flxc_f( 'String!', __( 'Expectation.', 'flx-chat' ) ),
			'pass'   => $flxc_f( 'Boolean!', __( 'Met.', 'flx-chat' ) ),
			'detail' => $flxc_f( 'String!', __( 'Detail.', 'flx-chat' ) ),
			'score'  => $flxc_f( 'Int!', __( 'Evaluator score out of 5, or 0.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatBenchResult',
	array(
		'description' => __( 'A played scenario.', 'flx-chat' ),
		'fields'      => array(
			'databaseId' => $flxc_f( 'Int!', __( 'Result id.', 'flx-chat' ) ) + array( 'resolve' => static fn( $r ): int => FLXC_Val::int( flx_gql_arr( $r )['id'] ?? 0 ) ),
			'group'      => $flxc_f( 'String!', __( 'Group key.', 'flx-chat' ) ),
			'title'      => $flxc_f( 'String!', __( 'Title.', 'flx-chat' ) ),
			'status'     => $flxc_f( 'String!', __( 'running, pass, fail or error.', 'flx-chat' ) ),
			'handoff'    => $flxc_f( 'String!', __( 'Handoff outcome: tp, tn, fp, fn or empty.', 'flx-chat' ) ),
			'cost'       => $flxc_f( 'Float!', __( 'Cost in USD.', 'flx-chat' ) ),
			'ms'         => $flxc_f( 'Int!', __( 'Duration in milliseconds.', 'flx-chat' ) ),
			'criteria'   => $flxc_f( 'String!', __( 'What the evaluator looked at.', 'flx-chat' ) ),
			'state'      => $flxc_f( 'FlxJSON!', __( 'What the assistant knew at the end (name, full, email, order, donation).', 'flx-chat' ) ),
			'background' => $flxc_f( 'FlxChatTestBackground', __( 'What the test held at the end.', 'flx-chat' ) ),
			'transcript' => $flxc_f( '[FlxChatBenchLine!]!', __( 'Conversation.', 'flx-chat' ) ),
			'checks'     => $flxc_f( '[FlxChatBenchCheck!]!', __( 'Expectations.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatBenchRunDetail',
	array(
		'description' => __( 'A run with its results.', 'flx-chat' ),
		'fields'      => array(
			'run'        => $flxc_f( 'FlxChatBenchRun!', __( 'Run.', 'flx-chat' ) ),
			'promptText' => $flxc_f( 'String!', __( 'Instructions used.', 'flx-chat' ) ),
			'results'    => $flxc_f( '[FlxChatBenchResult!]!', __( 'Results.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatBenchReport',
	array(
		'description' => __( 'A run as a file.', 'flx-chat' ),
		'fields'      => array(
			'filename' => $flxc_f( 'String!', __( 'File name.', 'flx-chat' ) ),
			'mime'     => $flxc_f( 'String!', __( 'Type.', 'flx-chat' ) ),
			'content'  => $flxc_f( 'String!', __( 'Content.', 'flx-chat' ) ),
		),
	)
);

/* ---------- queries ---------- */

flx_gql_query(
	'flxChatBench',
	array(
		'type'        => 'FlxChatBench!',
		'description' => __( 'Scenarios, choices and the data of the cost estimate.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'resolve'     => static fn(): array => FLXC_Bench_Service::screen(),
	)
);
flx_gql_query(
	'flxChatBenchRuns',
	array(
		'type'        => 'FlxChatBenchRuns!',
		'description' => __( 'Runs and totals. Restarts a run whose background steps stopped.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'resolve'     => static fn(): array => FLXC_Bench_Service::runs(),
	)
);
flx_gql_query(
	'flxChatBenchRun',
	array(
		'type'        => 'FlxChatBenchRunDetail!',
		'description' => __( 'A run with its results.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'args'        => array(
			'id'    => $flxc_f( 'Int!', __( 'Run id.', 'flx-chat' ) ),
			'since' => $flxc_f( 'Int', __( 'Only results after this id, and the running one.', 'flx-chat' ) ),
		),
		'resolve'     => static fn( $root, array $args ) => FLXC_Bench_Service::run( FLXC_Val::int( $args['id'] ), FLXC_Val::int( $args['since'] ?? 0 ) ) ?? flxc_gql_gone( __( 'Run not found.', 'flx-chat' ) ),
	)
);
flx_gql_query(
	'flxChatBenchReport',
	array(
		'type'        => 'FlxChatBenchReport!',
		'description' => __( 'The whole run as a file: chats, tool calls, evaluator log.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'args'        => array(
			'id'   => $flxc_f( 'Int!', __( 'Run id.', 'flx-chat' ) ),
			'json' => $flxc_f( 'Boolean', __( 'JSON instead of Markdown.', 'flx-chat' ) ),
		),
		'resolve'     => static fn( $root, array $args ) => flxc_bench_report( FLXC_Val::int( $args['id'] ), empty( $args['json'] ) ? 'md' : 'json' ),
	)
);

/* ---------- mutations ---------- */

$flxc_scenes = array( 'scenarios' => $flxc_f( '[FlxChatBenchScenario!]', __( 'Scenarios after the change.', 'flx-chat' ) ) );
$flxc_run    = array( 'run' => $flxc_f( 'FlxChatBenchRun', __( 'The run.', 'flx-chat' ) ) );
$flxc_run_id = array( 'id' => $flxc_f( 'Int!', __( 'Run id.', 'flx-chat' ) ) );

flx_gql_mutation(
	'flxChatBenchScenarioSave',
	array(
		'description' => __( 'Adds a scenario or changes one.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => array( 'scenario' => $flxc_f( 'FlxChatBenchScenarioInput!', __( 'Scenario.', 'flx-chat' ) ) ),
		'output'      => $flxc_scenes,
		'resolve'     => static function ( array $input ) {
			$s = flxc_bench_save_scenario( FLXC_Bench_Service::scenario_input( flx_gql_arr( $input['scenario'] ) ) );
			return is_wp_error( $s ) ? $s : array( 'scenarios' => FLXC_Bench_Service::scenarios() );
		},
	)
);
flx_gql_mutation(
	'flxChatBenchScenarioDelete',
	array(
		'description' => __( 'Deletes a scenario.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => array( 'id' => $flxc_f( 'String!', __( 'Scenario id.', 'flx-chat' ) ) ),
		'output'      => $flxc_scenes,
		'resolve'     => static function ( array $input ): array {
			flxc_bench_delete_scenario( FLXC_Val::str( $input['id'] ) );
			return array( 'scenarios' => FLXC_Bench_Service::scenarios() );
		},
	)
);
flx_gql_mutation(
	'flxChatBenchScenariosReset',
	array(
		'description' => __( 'Brings the built-in scenarios back; own scenarios stay.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => array(),
		'output'      => $flxc_scenes,
		'resolve'     => static function (): array {
			flxc_bench_reset_defaults();
			return array( 'scenarios' => FLXC_Bench_Service::scenarios() );
		},
	)
);
flx_gql_mutation(
	'flxChatBenchScenarioWrite',
	array(
		'description' => __( 'Lets the AI write or change a scenario. Nothing is saved.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => array(
			'text'    => $flxc_f( 'String!', __( 'What to test.', 'flx-chat' ) ),
			'current' => $flxc_f( 'FlxChatBenchScenarioInput', __( 'Scenario to change.', 'flx-chat' ) ),
			'model'   => $flxc_f( 'String', __( 'Model of this request only.', 'flx-chat' ) ),
		),
		'output'      => array(
			'reply'    => $flxc_f( 'String', __( 'What the AI says.', 'flx-chat' ) ),
			'scenario' => $flxc_f( 'FlxChatBenchScenario', __( 'The scenario it wrote.', 'flx-chat' ) ),
			'usage'    => $flxc_f( 'FlxChatAiUsage', __( 'AI use of the request.', 'flx-chat' ) ),
			'month'    => $flxc_f( 'FlxChatAiUsage', __( 'AI use of this month.', 'flx-chat' ) ),
		),
		'resolve'     => static fn( array $input ) => FLXC_Bench_Service::write( FLXC_Val::str( $input['text'] ), isset( $input['current'] ) ? flx_gql_arr( $input['current'] ) : null, FLXC_Val::str( $input['model'] ?? '' ) ),
	)
);
flx_gql_mutation(
	'flxChatBenchRunStart',
	array(
		'description' => __( 'Starts a run in the background with the real models. It stops at the cost limit.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => array(
			'scenarios' => $flxc_f( '[String!]!', __( 'Scenario ids.', 'flx-chat' ) ),
			'prompt'    => $flxc_f( 'String', __( 'live, builtin or a version id.', 'flx-chat' ) ),
			'model'     => $flxc_f( 'String', __( 'Assistant model.', 'flx-chat' ) ),
			'judge'     => $flxc_f( 'String', __( 'Evaluator model.', 'flx-chat' ) ),
			'limit'     => $flxc_f( 'Float', __( 'Cost limit in USD, at most 100.', 'flx-chat' ) ),
			'cache'     => $flxc_f( 'String', __( 'Claude cache of this run only: off, 5m or 1h.', 'flx-chat' ) ),
		),
		'output'      => $flxc_run,
		'resolve'     => static function ( array $input ) {
			$ids = FLXC_Val::arr( $input['scenarios'] );
			if ( array() === $ids ) {
				return new WP_Error( 'flxc_bench', __( 'No scenarios to run.', 'flx-chat' ), array( 'status' => 400 ) );
			}
			$r = FLXC_Bench_Service::start( array_filter( $input, static fn( $v ): bool => null !== $v ) );
			return is_wp_error( $r ) ? $r : array( 'run' => $r );
		},
	)
);
flx_gql_mutation(
	'flxChatBenchRunState',
	array(
		'description' => __( 'Stops a run, or goes on from where it stopped.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => $flxc_run_id + array(
			'resume' => $flxc_f( 'Boolean!', __( 'Go on; false stops.', 'flx-chat' ) ),
			'limit'  => $flxc_f( 'Float', __( 'New cost limit in USD when it goes on.', 'flx-chat' ) ),
		),
		'output'      => $flxc_run,
		'resolve'     => static function ( array $input ) {
			$r = FLXC_Bench_Service::set_state( FLXC_Val::int( $input['id'] ), FLXC_Val::bool( $input['resume'] ), FLXC_Val::float( $input['limit'] ?? 0 ) );
			return is_wp_error( $r ) ? $r : array( 'run' => $r );
		},
	)
);
flx_gql_mutation(
	'flxChatBenchRunStep',
	array(
		'description' => __( 'Pushes one step of a run whose background steps stopped (a server that cannot call itself).', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => $flxc_run_id,
		'output'      => $flxc_run,
		'resolve'     => static function ( array $input ) {
			$r = FLXC_Bench_Service::step( FLXC_Val::int( $input['id'] ) );
			return is_wp_error( $r ) ? $r : array( 'run' => array() === $r ? null : $r );
		},
	)
);
flx_gql_mutation(
	'flxChatBenchRunDelete',
	array(
		'description' => __( 'Deletes a run and its results.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => $flxc_run_id,
		'output'      => array( 'deletedId' => $flxc_f( 'Int', __( 'Run id.', 'flx-chat' ) ) ),
		'resolve'     => static function ( array $input ): array {
			$id = FLXC_Val::int( $input['id'] );
			flxc_bench_delete_run( $id );
			return array( 'deletedId' => $id );
		},
	)
);
