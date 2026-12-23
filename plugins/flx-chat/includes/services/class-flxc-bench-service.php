<?php
/**
 * The benchmark tab of the AI assistant: scenarios, runs and results. The engine is bench.php (it keeps running
 * in the background with its own token requests); this class shapes its data for GraphQL and back.
 *
 * @package FLX_Chat
 */

defined( 'ABSPATH' ) || exit;

require_once dirname( __DIR__ ) . '/ai.php';
require_once dirname( __DIR__ ) . '/bench.php';
require_once dirname( __DIR__ ) . '/bot-studio.php';
require_once dirname( __DIR__ ) . '/jobs.php';

final class FLXC_Bench_Service {

	/** Expectations answered with yes, no or "not checked". */
	private const YES_NO = array(
		'handoff'   => 'handoff',
		'donation'  => 'donation',
		'priceList' => 'price_list',
	);

	/** List expectations: GraphQL name => stored name. */
	private const LISTS = array(
		'contains'    => 'contains',
		'notContains' => 'not_contains',
		'tools'       => 'tools',
		'noTools'     => 'no_tools',
		'outbox'      => 'outbox',
		'state'       => 'state',
	);

	/**
	 * What the tab needs once: scenarios, choices and the data the cost estimate is made from.
	 *
	 * @return array<string,mixed>
	 */
	public static function screen(): array {
		$e      = FLXC_Val::arr( flxc_bench_estimate_data() );
		$turn   = FLXC_Val::arr( $e['turn'] ?? null );
		$judge  = FLXC_Val::arr( $e['judge'] ?? null );
		$by     = array();
		$ratios = array();
		foreach ( (array) ( $e['by'] ?? array() ) as $id => $x ) {
			$x    = FLXC_Val::arr( $x );
			$by[] = array(
				'id'       => (string) $id,
				'botIn'    => FLXC_Val::int( $x['bi'] ?? 0 ),
				'botOut'   => FLXC_Val::int( $x['bo'] ?? 0 ),
				'judgeIn'  => FLXC_Val::int( $x['ji'] ?? 0 ),
				'judgeOut' => FLXC_Val::int( $x['jo'] ?? 0 ),
			);
		}
		foreach ( (array) ( $e['ratio'] ?? array() ) as $model => $r ) {
			$ratios[] = array( 'model' => (string) $model, 'ratio' => FLXC_Val::float( $r ) );
		}
		$keys = array();
		foreach ( FLXC_Val::arr( flxc_bench_state_keys() ) as $k => $x ) {
			$keys[ $k ] = is_array( $x ) ? ( $x[0] ?? '' ) : $x;
		}
		return array(
			'scenarios'  => self::scenarios(),
			'groups'     => FLXC_Assistant_Service::choices( flxc_bench_groups() ),
			'setups'     => FLXC_Assistant_Service::choices( flxc_bench_setups() ),
			'stateKeys'  => FLXC_Assistant_Service::choices( $keys ),
			'fillType'   => FLXC_Val::str( flxc_bench_fill( '{tur}' ) ),
			'fillUnit'   => FLXC_Val::str( flxc_bench_fill( '{birim}' ) ),
			'fillBrand'  => FLXC_Val::str( flxc_brand_name() ),
			'modelBot'   => FLXC_Val::str( flxc_ai_model( 'bot' ) ),
			'modelJudge' => FLXC_Val::str( flxc_ai_model() ),
			'estimate'   => array(
				'scenarios' => $by,
				'ratios'    => $ratios,
				'turnIn'    => FLXC_Val::int( $turn['in'] ?? 0 ),
				'turnOut'   => FLXC_Val::int( $turn['out'] ?? 0 ),
				'judgeIn'   => FLXC_Val::int( $judge['in'] ?? 0 ),
				'judgeOut'  => FLXC_Val::int( $judge['out'] ?? 0 ),
				'samples'   => FLXC_Val::int( $e['samples'] ?? 0 ),
				'history'   => FLXC_Val::bool( $e['history'] ?? false ),
			),
		);
	}

	/* ---------- scenarios ---------- */

	/**
	 * @return list<array<string,mixed>>
	 */
	public static function scenarios(): array {
		return array_map( array( self::class, 'scenario_shape' ), FLXC_Assistant_Service::rows( flxc_bench_scenarios() ) );
	}

	/**
	 * A stored scenario for the output type.
	 *
	 * @param array<mixed> $s Scenario.
	 * @return array<string,mixed>
	 */
	public static function scenario_shape( array $s ): array {
		$e      = FLXC_Val::arr( $s['expect'] ?? null );
		$expect = array(
			'orderQty' => FLXC_Val::int( $e['order_qty'] ?? 0 ),
			'judge'    => FLXC_Val::str( $e['judge'] ?? '' ),
		);
		foreach ( self::YES_NO as $name => $key ) {
			$v               = $e[ $key ] ?? '';
			$expect[ $name ] = 'yes' === $v ? true : ( 'no' === $v ? false : null );
		}
		foreach ( self::LISTS as $name => $key ) {
			$expect[ $name ] = FLXC_Assistant_Service::strings( $e[ $key ] ?? array() );
		}
		$turns = array();
		foreach ( FLXC_Assistant_Service::rows( $s['turns'] ?? array() ) as $t ) {
			$turns[] = array( 'role' => FLXC_Val::str( $t['role'] ?? '', 'user' ), 'text' => FLXC_Val::str( $t['text'] ?? '' ), 'who' => FLXC_Val::str( $t['as'] ?? '' ) );
		}
		$people = array();
		foreach ( FLXC_Assistant_Service::rows( $s['people'] ?? array() ) as $p ) {
			$people[] = array(
				'key'   => FLXC_Val::str( $p['key'] ?? '' ),
				'staff' => 'staff' === ( $p['as'] ?? '' ),
				'name'  => FLXC_Val::str( $p['name'] ?? '' ),
				'phone' => FLXC_Val::str( $p['phone'] ?? '' ),
			);
		}
		return array(
			'id'      => FLXC_Val::str( $s['id'] ?? '' ),
			'group'   => FLXC_Val::str( $s['group'] ?? '' ),
			'title'   => FLXC_Val::str( $s['title'] ?? '' ),
			'desc'    => FLXC_Val::str( $s['desc'] ?? '' ),
			'turns'   => $turns,
			'people'  => $people,
			'expect'  => $expect,
			'staff'   => 'staff' === ( $s['as'] ?? '' ),
			'setup'   => FLXC_Assistant_Service::strings( $s['setup'] ?? array() ),
			'builtin' => FLXC_Val::bool( $s['builtin'] ?? false ),
			'runner'  => FLXC_Val::str( $s['runner'] ?? '' ),
		);
	}

	/**
	 * A GraphQL scenario input as the engine stores it. The runner of a saved scenario is kept: the form has no field for it.
	 *
	 * @param array<mixed> $in FlxChatBenchScenarioInput.
	 * @return array<string,mixed>
	 */
	public static function scenario_input( array $in ): array {
		$e      = FLXC_Val::arr( $in['expect'] ?? null );
		$expect = array( 'order_qty' => $e['orderQty'] ?? 0, 'judge' => $e['judge'] ?? '' );
		foreach ( self::YES_NO as $name => $key ) {
			$expect[ $key ] = $e[ $name ] ?? '';
		}
		foreach ( self::LISTS as $name => $key ) {
			$expect[ $key ] = $e[ $name ] ?? array();
		}
		$turns = array();
		foreach ( FLXC_Assistant_Service::rows( $in['turns'] ?? array() ) as $t ) {
			$turns[] = array( 'role' => $t['role'] ?? 'user', 'text' => $t['text'] ?? '', 'as' => $t['who'] ?? '' );
		}
		$people = array();
		foreach ( FLXC_Assistant_Service::rows( $in['people'] ?? array() ) as $p ) {
			$people[] = array( 'as' => empty( $p['staff'] ) ? '' : 'staff' ) + $p;
		}
		$id    = FLXC_Val::str( $in['id'] ?? '' );
		$saved = '' === $id ? null : flxc_bench_scenario( $id );
		return array(
			'id'     => $id,
			'group'  => $in['group'] ?? '',
			'title'  => $in['title'] ?? '',
			'desc'   => $in['desc'] ?? '',
			'turns'  => $turns,
			'people' => $people,
			'expect' => $expect,
			'as'     => empty( $in['staff'] ) ? '' : 'staff',
			'setup'  => $in['setup'] ?? array(),
			'runner' => is_array( $saved ) ? ( $saved['runner'] ?? '' ) : '',
		);
	}

	/**
	 * Lets the AI write or change a scenario. Nothing is saved.
	 *
	 * @param array<mixed>|null $current Scenario to change.
	 * @return array{reply: string, scenario: array<string,mixed>, usage: array<string,mixed>, month: array<string,mixed>}|WP_Error
	 */
	public static function write( string $request, ?array $current, string $model ) {
		$no = flxc_bench_need_ai();
		if ( $no instanceof WP_Error ) {
			return $no;
		}
		$r = flxc_bench_ai_write( $request, null === $current ? null : flxc_bench_normalize( self::scenario_input( $current ) ), FLXC_Val::str( flxc_clean_model_id( $model ) ) );
		if ( is_wp_error( $r ) ) {
			return $r;
		}
		$r = FLXC_Val::arr( $r );
		$s = self::scenario_shape( FLXC_Val::arr( $r['scenario'] ?? null ) );
		if ( null === $current ) {
			$s['id'] = '';
		}
		return array(
			'reply'    => FLXC_Val::str( $r['reply'] ?? '' ),
			'scenario' => $s,
			'usage'    => FLXC_Assistant_Service::usage( $r['usage'] ?? null ),
			'month'    => FLXC_Assistant_Service::month(),
		);
	}

	/* ---------- runs ---------- */

	/**
	 * Runs, totals and month usage: what the screen polls while a run is going. Restarts a run that stopped by itself.
	 *
	 * @return array<string,mixed>
	 */
	public static function runs(): array {
		flxc_jobs_maybe_pump();
		flxc_bench_revive();
		$t      = FLXC_Val::arr( flxc_bench_totals() );
		$models = array();
		foreach ( FLXC_Assistant_Service::rows( $t['models'] ?? array() ) as $m ) {
			$models[] = array(
				'model'     => FLXC_Val::str( $m['model'] ?? '' ),
				'role'      => FLXC_Val::str( $m['role'] ?? '' ),
				'runs'      => FLXC_Val::int( $m['runs'] ?? 0 ),
				'calls'     => FLXC_Val::int( $m['calls'] ?? 0 ),
				'tokensIn'  => FLXC_Val::int( $m['in'] ?? 0 ),
				'tokensOut' => FLXC_Val::int( $m['out'] ?? 0 ),
				'cost'      => FLXC_Val::float( $m['cost'] ?? 0 ),
				'passed'    => FLXC_Val::int( $m['passed'] ?? 0 ),
				'scenarios' => FLXC_Val::int( $m['scenarios'] ?? 0 ),
			);
		}
		return array(
			'runs'   => array_map( array( self::class, 'run_shape' ), FLXC_Assistant_Service::rows( flxc_bench_runs_list() ) ),
			'month'  => FLXC_Assistant_Service::month(),
			'totals' => array(
				'runs'      => FLXC_Val::int( $t['runs'] ?? 0 ),
				'running'   => FLXC_Val::int( $t['running'] ?? 0 ),
				'scenarios' => FLXC_Val::int( $t['scenarios'] ?? 0 ),
				'passed'    => FLXC_Val::int( $t['passed'] ?? 0 ),
				'cost'      => FLXC_Val::float( $t['cost'] ?? 0 ),
				'tokensIn'  => FLXC_Val::int( $t['in'] ?? 0 ),
				'tokensOut' => FLXC_Val::int( $t['out'] ?? 0 ),
				'models'    => $models,
			),
		);
	}

	/**
	 * @param array<mixed> $r flxc_bench_run_for_js(), with groups in a list.
	 * @return array<string,mixed>
	 */
	public static function run_shape( array $r ): array {
		$c      = FLXC_Val::arr( $r['cache'] ?? null );
		$groups = array();
		foreach ( FLXC_Val::arr( $r['groups'] ?? null ) as $g => $x ) {
			$x        = FLXC_Val::arr( $x );
			$groups[] = array( 'group' => (string) $g, 'passed' => FLXC_Val::int( $x[0] ?? 0 ), 'total' => FLXC_Val::int( $x[1] ?? 0 ) );
		}
		$beat = FLXC_Val::int( $r['beat'] ?? 0 );
		return array(
			'id'         => FLXC_Val::int( $r['id'] ?? 0 ),
			'at'         => FLXC_Val::int( $r['at'] ?? 0 ),
			'by'         => FLXC_Val::str( $r['by'] ?? '' ),
			'model'      => FLXC_Val::str( $r['model'] ?? '' ),
			'judge'      => FLXC_Val::str( $r['judge'] ?? '' ),
			'prompt'     => FLXC_Val::str( $r['prompt'] ?? '' ),
			'status'     => FLXC_Val::str( $r['status'] ?? '' ),
			'limit'      => FLXC_Val::float( $r['limit'] ?? 0 ),
			'cost'       => FLXC_Val::float( $r['cost'] ?? 0 ),
			'tokensIn'   => FLXC_Val::int( $r['in'] ?? 0 ),
			'tokensOut'  => FLXC_Val::int( $r['out'] ?? 0 ),
			'total'      => FLXC_Val::int( $r['total'] ?? 0 ),
			'passed'     => FLXC_Val::int( $r['passed'] ?? 0 ),
			'failed'     => FLXC_Val::int( $r['failed'] ?? 0 ),
			// The background chain has not moved for a while: the open page pushes one step.
			'stalled'    => 'running' === ( $r['status'] ?? '' ) && empty( $r['busy'] ) && $beat > 0 && time() - intdiv( $beat, 1000 ) > 20,
			'reason'     => FLXC_Val::str( $r['reason'] ?? '' ),
			'cacheMode'  => FLXC_Val::str( $c['mode'] ?? '' ),
			'cacheRead'  => FLXC_Val::int( $c['cr'] ?? 0 ),
			'cacheWrite' => FLXC_Val::int( $c['cw'] ?? 0 ),
			'cacheSaved' => FLXC_Val::float( $c['save'] ?? 0 ),
			'groups'     => $groups,
		);
	}

	/**
	 * A run with its results. With $since only later results and the one that is running.
	 *
	 * @return array{run: array<string,mixed>, promptText: string, results: list<array<string,mixed>>}|null
	 */
	public static function run( int $id, int $since ): ?array {
		$row = flxc_bench_run_row( $id );
		if ( ! is_array( $row ) ) {
			return null;
		}
		if ( 'running' === ( $row['status'] ?? '' ) ) {
			flxc_bench_revive();
		}
		return array(
			'run'        => self::run_shape( FLXC_Val::arr( flxc_bench_run_for_js( $row ) ) ),
			'promptText' => FLXC_Val::str( $row['prompt_text'] ?? '' ),
			'results'    => array_map( array( self::class, 'result_shape' ), FLXC_Assistant_Service::rows( flxc_bench_results( $id, max( 0, $since ) ) ) ),
		);
	}

	/**
	 * @param array<mixed> $r flxc_bench_result_for_js().
	 * @return array<string,mixed>
	 */
	private static function result_shape( array $r ): array {
		$lines = array();
		foreach ( FLXC_Assistant_Service::rows( $r['transcript'] ?? array() ) as $m ) {
			$lines[] = array(
				'role'     => FLXC_Val::str( $m['role'] ?? '' ),
				'text'     => FLXC_Val::str( $m['content'] ?? '' ),
				'who'      => FLXC_Val::str( $m['who'] ?? ( $m['to'] ?? '' ) ),
				'scripted' => FLXC_Val::bool( $m['scripted'] ?? false ),
				'auto'     => FLXC_Val::bool( $m['auto'] ?? false ),
				'tools'    => FLXC_Val::str( $m['tools'] ?? '' ),
				'usage'    => empty( $m['usage'] ) ? null : FLXC_Assistant_Service::usage( $m['usage'] ),
			);
		}
		$checks = array();
		foreach ( FLXC_Assistant_Service::rows( $r['checks'] ?? array() ) as $c ) {
			$checks[] = array(
				'key'    => FLXC_Val::str( $c['key'] ?? '' ),
				'pass'   => FLXC_Val::bool( $c['pass'] ?? false ),
				'detail' => FLXC_Val::str( $c['detail'] ?? '' ),
				'score'  => FLXC_Val::int( $c['score'] ?? 0 ),
			);
		}
		$expect = FLXC_Val::arr( $r['expect'] ?? null );
		return array(
			'id'         => FLXC_Val::int( $r['id'] ?? 0 ),
			'group'      => FLXC_Val::str( $r['group'] ?? '' ),
			'title'      => FLXC_Val::str( $r['title'] ?? '' ),
			'status'     => FLXC_Val::str( $r['status'] ?? '' ),
			'handoff'    => FLXC_Val::str( $r['hclass'] ?? '' ),
			'cost'       => FLXC_Val::float( $r['cost'] ?? 0 ),
			'ms'         => FLXC_Val::int( $r['ms'] ?? 0 ),
			'criteria'   => FLXC_Val::str( $expect['judge'] ?? '' ),
			'state'      => (object) FLXC_Val::arr( $r['state'] ?? null ),
			'background' => FLXC_Assistant_Service::background( $r['bg'] ?? null ),
			'transcript' => $lines,
			'checks'     => $checks,
		);
	}

	/**
	 * Starts a run in the background.
	 *
	 * @param array<mixed> $in {scenarios, prompt, model, judge, limit, cache}.
	 * @return array<string,mixed>|WP_Error
	 */
	public static function start( array $in ) {
		$r = flxc_bench_start( $in );
		return is_wp_error( $r ) ? $r : self::run_shape( FLXC_Val::arr( flxc_bench_run_for_js( $r ) ) );
	}

	/**
	 * Stops a run or goes on with it.
	 *
	 * @return array<string,mixed>|WP_Error
	 */
	public static function set_state( int $id, bool $resume, float $limit ) {
		$r = flxc_bench_set_state( $id, $resume, $limit );
		return is_wp_error( $r ) ? $r : self::run_shape( FLXC_Val::arr( flxc_bench_run_for_js( $r ) ) );
	}

	/**
	 * One step from the open page, for a server that cannot call itself.
	 *
	 * @return array<string,mixed>|WP_Error
	 */
	public static function step( int $id ) {
		$r = flxc_bench_step_and_continue( $id );
		if ( is_wp_error( $r ) ) {
			return $r;
		}
		$row = flxc_bench_run_row( $id );
		return is_array( $row ) ? self::run_shape( FLXC_Val::arr( flxc_bench_run_for_js( $row ) ) ) : array();
	}
}
