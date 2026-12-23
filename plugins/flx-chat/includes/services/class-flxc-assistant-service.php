<?php
/**
 * The AI assistant page: what the screen shows and what it changes. The rules live in bot-studio.php,
 * bot-editor.php, bot-stats.php, memory.php and jobs.php (shared with REST and the background workers); this
 * class shapes their results for GraphQL.
 *
 * @package FLX_Chat
 */

defined( 'ABSPATH' ) || exit;

require_once dirname( __DIR__ ) . '/ai.php';
require_once dirname( __DIR__ ) . '/bench.php';
require_once dirname( __DIR__ ) . '/bot-agent.php';
require_once dirname( __DIR__ ) . '/bot-editor.php';
require_once dirname( __DIR__ ) . '/bot-stats.php';
require_once dirname( __DIR__ ) . '/bot-studio.php';
require_once dirname( __DIR__ ) . '/bot.php';
require_once dirname( __DIR__ ) . '/jobs.php';
require_once dirname( __DIR__ ) . '/staff.php';

final class FLXC_Assistant_Service {

	/** Ranges of the work summary. */
	public const RANGES = array( 'today', '7', '30', 'month', 'all' );

	/**
	 * What every tab needs. Reads options only: no provider request, no chat query.
	 *
	 * @return array<string,mixed>
	 */
	public static function screen(): array {
		return array(
			'ready'       => FLXC_Val::bool( flxc_ai_ready() ),
			'enabled'     => FLXC_Val::bool( flxc_bot_enabled() ),
			'problem'     => FLXC_Val::str( flxc_ai_types_problem() ),
			'testOnly'    => FLXC_Val::bool( flxc_setting( 'bot_test_only' ) ),
			'model'       => FLXC_Val::str( flxc_ai_model( 'bot' ) ),
			'modelEdit'   => FLXC_Val::str( flxc_ai_model() ),
			'cacheMode'   => FLXC_Val::str( flxc_ai_cache_mode() ),
			'hasClaude'   => '' !== flxc_ai_provider_key( 'anthropic' ),
			'month'       => self::month(),
			'roles'       => self::choices( flxc_bot_roles() ),
			'thinkLevels' => self::choices( flxc_bot_think_levels() ),
			'staff'       => self::rows( flxc_staff_test_users() ),
			'sharedKeys'  => self::strings( flxc_bot_sandbox_shared_keys() ),
			'seeds'       => self::seeds(),
			'actions'     => self::actions(),
			'prompt'      => self::prompt(),
			'docs'        => self::rows( flxc_bot_docs() ),
		);
	}

	/**
	 * Flux Cloud credit state. May ask Flux Cloud, so the screen loads it after it opens.
	 *
	 * @return array{state: string, message: string, buyUrl: string, reconnectUrl: string}
	 */
	public static function cloud(): array {
		$c = function_exists( 'flxai_cloud_state' ) ? FLXC_Val::arr( flxai_cloud_state() ) : array();
		return array(
			'state'        => FLXC_Val::str( $c['state'] ?? '', 'none' ),
			'message'      => FLXC_Val::str( $c['message'] ?? '' ),
			'buyUrl'       => FLXC_Val::str( $c['buy_url'] ?? '' ),
			'reconnectUrl' => FLXC_Val::str( $c['reconnect_url'] ?? '' ),
		);
	}

	/**
	 * AI use of this month, all features.
	 *
	 * @return array<string,mixed>
	 */
	public static function month(): array {
		return self::usage( flxc_ai_month_usage() );
	}

	/**
	 * Usage totals for the output type.
	 *
	 * @param mixed $u {in,out,cost,calls,est,model,cr,cw,full,ctx}.
	 * @return array<string,mixed>
	 */
	public static function usage( $u ): array {
		$u    = FLXC_Val::arr( $u );
		$cost = FLXC_Val::float( $u['cost'] ?? 0 );
		$ctx  = FLXC_Val::arr( $u['ctx'] ?? null );
		return array(
			'tokensIn'   => FLXC_Val::int( $u['in'] ?? 0 ),
			'tokensOut'  => FLXC_Val::int( $u['out'] ?? 0 ),
			'calls'      => FLXC_Val::int( $u['calls'] ?? 0 ),
			'cost'       => $cost,
			'estimated'  => FLXC_Val::bool( $u['est'] ?? false ),
			'model'      => FLXC_Val::str( $u['model'] ?? '' ),
			'cacheRead'  => FLXC_Val::int( $u['cr'] ?? 0 ),
			'cacheWrite' => FLXC_Val::int( $u['cw'] ?? 0 ),
			'fullCost'   => isset( $u['full'] ) ? FLXC_Val::float( $u['full'] ) : $cost,
			'context'    => array() === $ctx ? null : self::context( $ctx ),
		);
	}

	/**
	 * Where the input tokens of an answer came from.
	 *
	 * @param array<mixed> $c flxc_bot_ctx_breakdown().
	 * @return array<string,mixed>
	 */
	private static function context( array $c ): array {
		$map = static function ( $list, string $name ): array {
			$out = array();
			foreach ( self::rows( $list ) as $x ) {
				$out[] = array(
					'name'    => FLXC_Val::str( $x[ $name ] ?? '' ),
					'tokens'  => FLXC_Val::int( $x['tok'] ?? 0 ),
					'percent' => FLXC_Val::float( $x['pct'] ?? 0 ),
				);
			}
			return $out;
		};
		return array(
			'total' => FLXC_Val::int( $c['total'] ?? 0 ),
			'calls' => FLXC_Val::int( $c['calls'] ?? 0 ),
			'parts' => $map( $c['parts'] ?? array(), 'k' ),
			'heads' => $map( $c['heads'] ?? array(), 'label' ),
			'tools' => $map( $c['tools'] ?? array(), 'name' ),
		);
	}

	/* ---------- instructions and documents ---------- */

	/**
	 * Live instructions and the versions, newest first. Texts of old versions are read one by one (prompt_text()).
	 *
	 * @return array{active: string, text: string, versions: list<array<string,mixed>>}
	 */
	public static function prompt(): array {
		$s    = FLXC_Val::arr( flxc_bot_prompt_store() );
		$list = array();
		foreach ( array_reverse( self::rows( $s['versions'] ?? array() ) ) as $v ) {
			$list[] = array(
				'id'   => FLXC_Val::str( $v['id'] ?? '' ),
				'note' => FLXC_Val::str( $v['note'] ?? '' ),
				'by'   => FLXC_Val::str( flxc_user_name( FLXC_Val::int( $v['by'] ?? 0 ) ) ),
				'at'   => FLXC_Val::int( $v['at'] ?? 0 ),
			);
		}
		return array(
			'active'   => FLXC_Val::str( $s['active'] ?? '' ),
			'text'     => FLXC_Val::str( flxc_bot_prompt_template() ),
			'versions' => $list,
		);
	}

	/**
	 * Text of a version; '' is the built-in text. Null when the version is gone.
	 */
	public static function prompt_text( string $id ): ?string {
		return '' === $id || null !== flxc_bot_prompt_version( $id ) ? FLXC_Val::str( flxc_bot_prompt_template( $id ) ) : null;
	}

	/**
	 * Ready messages the server writes itself.
	 *
	 * @return list<array<string,mixed>>
	 */
	public static function templates(): array {
		return self::rows( flxc_bot_templates_preview() );
	}

	/**
	 * The whole system message for a sample chat.
	 *
	 * @param string|null  $text  Instructions; null is the live text.
	 * @param array<mixed> $state Test chat state.
	 */
	public static function full_prompt( ?string $text, array $state ): string {
		return FLXC_Val::str( flxc_bot_sample_prompt( $text, $state ) );
	}

	/**
	 * A document by id.
	 *
	 * @return array<mixed>|null
	 */
	public static function doc( string $id ): ?array {
		foreach ( self::rows( flxc_bot_docs() ) as $d ) {
			if ( FLXC_Val::str( $d['id'] ?? '' ) === $id ) {
				return $d;
			}
		}
		return null;
	}

	/* ---------- chats and work summary ---------- */

	/**
	 * Chats the assistant wrote in, newest first.
	 *
	 * @return array{nodes: list<array<string,mixed>>, hasMore: bool}
	 */
	public static function chats( int $offset ): array {
		$more = null;
		$rows = self::rows( flxc_bot_chats_list( max( 0, $offset ), 40, $more ) );
		return array( 'nodes' => $rows, 'hasMore' => FLXC_Val::bool( $more ) );
	}

	/**
	 * Work summary of a range. The keys are the ones of flxc_bot_stats(); nested counters are flattened.
	 *
	 * @return array<string,mixed>
	 */
	public static function stats( string $range ): array {
		$r    = FLXC_Val::arr( flxc_bot_stats( in_array( $range, self::RANGES, true ) ? $range : '30' ) );
		$rc   = FLXC_Val::arr( $r['receipts'] ?? null );
		$vc   = FLXC_Val::arr( $r['vc'] ?? null );
		$out  = array(
			'cost'            => FLXC_Val::float( $r['cost'] ?? 0 ),
			'amount'          => FLXC_Val::str( $r['amount'] ?? '' ),
			'since'           => FLXC_Val::str( $r['since'] ?? '' ),
			'receiptsRead'    => FLXC_Val::int( $rc['n'] ?? 0 ),
			'receiptsMatched' => FLXC_Val::int( $rc['match'] ?? 0 ),
			'receiptsWrong'   => FLXC_Val::int( $rc['bad'] ?? 0 ),
			'codesEmail'      => FLXC_Val::int( $vc['email'] ?? 0 ),
			'codesWhatsapp'   => FLXC_Val::int( $vc['whatsapp'] ?? 0 ),
			'codesSms'        => FLXC_Val::int( $vc['sms'] ?? 0 ),
			'verifiedEmail'   => FLXC_Val::int( $vc['okEmail'] ?? 0 ),
			'verifiedPhone'   => FLXC_Val::int( $vc['okPhone'] ?? 0 ),
			'codesWrong'      => FLXC_Val::int( $vc['wrong'] ?? 0 ),
			'codesExpired'    => FLXC_Val::int( $vc['expired'] ?? 0 ),
			'codesFailed'     => FLXC_Val::int( $vc['fail'] ?? 0 ),
			'codesLocked'     => FLXC_Val::int( $vc['locked'] ?? 0 ),
			'tokensIn'        => FLXC_Val::int( $r['in'] ?? 0 ),
			'tokensOut'       => FLXC_Val::int( $r['out'] ?? 0 ),
			'priceLists'      => FLXC_Val::int( $r['price'] ?? 0 ),
			'memory'          => is_array( $r['memory'] ?? null ) ? self::memory_shape( $r['memory'] ) : null,
			'models'          => array(),
			'days'            => array(),
		);
		$ints = array( 'calls', 'turns', 'messages', 'people', 'donations', 'confirmed', 'pending', 'handoffs', 'errors', 'summaries', 'optouts', 'reminders', 'paylinks', 'verified', 'certResent', 'canceled' );
		foreach ( $ints as $k ) {
			$out[ $k ] = FLXC_Val::int( $r[ $k ] ?? 0 );
		}
		foreach ( self::rows( $r['models'] ?? array() ) as $m ) {
			$out['models'][] = array( 'calls' => FLXC_Val::int( $m['n'] ?? 0 ) ) + self::usage( $m );
		}
		foreach ( self::rows( $r['days'] ?? array() ) as $d ) {
			$out['days'][] = array(
				'day'        => FLXC_Val::str( $d['day'] ?? '' ),
				'cost'       => FLXC_Val::float( $d['cost'] ?? 0 ),
				'tokensIn'   => FLXC_Val::int( $d['in'] ?? 0 ),
				'tokensOut'  => FLXC_Val::int( $d['out'] ?? 0 ),
				'turns'      => FLXC_Val::int( $d['turns'] ?? 0 ),
				'priceLists' => FLXC_Val::int( $d['price'] ?? 0 ),
				'donations'  => FLXC_Val::int( $d['donations'] ?? 0 ),
				'handoffs'   => FLXC_Val::int( $d['handoffs'] ?? 0 ),
				'receipts'   => FLXC_Val::int( $d['rc'] ?? 0 ),
			);
		}
		return $out;
	}

	/* ---------- test chat ---------- */

	/**
	 * One turn of the test chat. Nothing is saved or sent.
	 *
	 * @param list<array<mixed>> $history [{role, content}].
	 * @param array<mixed>       $state   Test state, kept by the screen.
	 * @param string|null        $text    Instructions; empty is the live text.
	 * @param string             $model   Model of this test only.
	 * @param string             $cache   Claude cache mode of this test only.
	 * @param list<array<mixed>> $files   [{name, data}].
	 * @return array<string,mixed>|WP_Error
	 */
	public static function test_turn( array $history, array $state, ?string $text, string $model, string $cache, array $files ) {
		$no = flxc_bench_need_ai();
		if ( $no instanceof WP_Error ) {
			return $no;
		}
		$r = flxc_bot_sandbox_turn(
			$history,
			$state,
			null !== $text && '' !== trim( $text ) ? $text : FLXC_Val::str( flxc_bot_prompt_template() ),
			FLXC_Val::str( flxc_clean_model_id( $model ) ),
			0,
			sanitize_key( $cache ),
			$files
		);
		if ( is_wp_error( $r ) ) {
			return $r;
		}
		$r       = FLXC_Val::arr( $r );
		$auto    = FLXC_Val::arr( $r['auto'] ?? null );
		$images  = isset( $r['images'] ) ? (array) $r['images'] : array();
		$replies = array();
		foreach ( array_values( FLXC_Val::arr( $r['replies'] ?? null ) ) as $i => $reply ) {
			$replies[] = array(
				'text'  => FLXC_Val::str( $reply ),
				'auto'  => FLXC_Val::bool( $auto[ $i ] ?? false ),
				'image' => FLXC_Val::str( $images[ $i ] ?? '' ),
			);
		}
		return array(
			'replies'    => $replies,
			'files'      => self::words( $r['files'] ?? array(), array( 'name', 'data' ) ),
			'outbox'     => self::words( $r['outbox'] ?? array(), array( 'to', 'name', 'role', 'text' ) ),
			'calls'      => self::calls( $r['log'] ?? array() ),
			'trace'      => FLXC_Val::str( $r['trace'] ?? '' ),
			'reaction'   => FLXC_Val::str( $r['reaction'] ?? '' ),
			'handoff'    => FLXC_Val::bool( $r['handoff'] ?? false ),
			'state'      => (object) FLXC_Val::arr( $r['state'] ?? null ),
			'background' => self::background( $r['bg'] ?? null ),
			'usage'      => self::usage( $r['usage'] ?? null ),
			'userText'   => isset( $r['userText'] ) ? FLXC_Val::str( $r['userText'] ) : null,
			'month'      => self::month(),
		);
	}

	/**
	 * Tool calls of a turn.
	 *
	 * @param mixed $log [{tool, args, result}].
	 * @return list<array{tool: string, args: mixed, result: mixed, ok: bool}>
	 */
	private static function calls( $log ): array {
		$out = array();
		foreach ( self::rows( $log ) as $l ) {
			$res   = $l['result'] ?? null;
			$out[] = array(
				'tool'   => FLXC_Val::str( $l['tool'] ?? '' ),
				'args'   => $l['args'] ?? null,
				'result' => $res,
				'ok'     => ! ( is_array( $res ) && array_key_exists( 'ok', $res ) && false === $res['ok'] ),
			);
		}
		return $out;
	}

	/**
	 * Test data offered by another plugin.
	 *
	 * @param array<mixed> $state Test state.
	 * @return array<string,mixed>|WP_Error
	 */
	public static function seed( string $id, array $state ) {
		$r = apply_filters( 'flxc_studio_seed_run', null, sanitize_key( $id ), $state );
		if ( ! is_array( $r ) ) {
			return new WP_Error( 'flxc_seed', __( 'Seed not found.', 'flx-chat' ), array( 'status' => 404 ) );
		}
		return array(
			'shared'  => (object) FLXC_Val::arr( $r['shared'] ?? null ),
			'tabs'    => self::words( $r['tabs'] ?? array(), array( 'role', 'label', 'name', 'phone' ) ),
			'message' => FLXC_Val::str( $r['message'] ?? '' ),
		);
	}

	/**
	 * What the test state holds: donations, memory, reminders, verified contacts.
	 *
	 * @param mixed $bg flxc_bot_sandbox_bg().
	 * @return array<string,mixed>|null
	 */
	public static function background( $bg ): ?array {
		if ( ! is_array( $bg ) ) {
			return null;
		}
		$dons = array();
		foreach ( self::rows( $bg['dons'] ?? array() ) as $d ) {
			$dons[] = array( 'index' => FLXC_Val::int( $d['i'] ?? 0 ), 'sample' => FLXC_Val::bool( $d['seed'] ?? false ) ) + $d;
		}
		$mem = array();
		foreach ( self::rows( $bg['mem'] ?? array() ) as $m ) {
			$mem[] = array( 'value' => FLXC_Val::str( $m['k'] ?? '' ), 'label' => FLXC_Val::str( $m['v'] ?? '' ) );
		}
		return array(
			'code'          => is_array( $bg['code'] ?? null ) ? $bg['code'] : null,
			'donations'     => $dons,
			'memory'        => $mem,
			'reminders'     => self::rows( $bg['rems'] ?? array() ),
			'reminderDraft' => FLXC_Val::str( $bg['remDraft'] ?? '' ),
			'phones'        => self::strings( $bg['phones'] ?? array() ),
			'emails'        => self::strings( $bg['emails'] ?? array() ),
			'locked'        => FLXC_Val::bool( $bg['locked'] ?? false ),
		);
	}

	/* ---------- AI editor ---------- */

	/**
	 * Saved editor sessions of the viewer.
	 *
	 * @return list<array<string,mixed>>
	 */
	public static function sessions( string $status, string $q ): array {
		return self::rows( flxc_editor_list( $status, sanitize_text_field( $q ) ) );
	}

	/**
	 * One session, or null when it is gone or belongs to someone else.
	 *
	 * @return array<string,mixed>|null
	 */
	public static function session( int $id ): ?array {
		$s = flxc_editor_get( $id );
		return is_array( $s ) ? self::session_shape( flxc_editor_for_js( $s ) ) : null;
	}

	/**
	 * @param array<string,mixed> $in title?, status?, test_reset?, draft?.
	 * @return array<string,mixed>|WP_Error
	 */
	public static function session_update( int $id, array $in ) {
		$s = flxc_editor_update( $id, $in );
		return is_wp_error( $s ) ? $s : self::session_shape( flxc_editor_for_js( FLXC_Val::arr( $s ) ) );
	}

	/**
	 * One step of the editing agent.
	 *
	 * @param array<string,mixed>|null $approve {ok, always} for a pending read.
	 * @return array<string,mixed>|WP_Error
	 */
	public static function session_step( int $id, string $text, ?array $approve, string $model ) {
		$r = flxc_editor_do_step( $id, $text, $approve, $model );
		if ( is_wp_error( $r ) ) {
			return $r;
		}
		$r = FLXC_Val::arr( $r );
		return array(
			'session' => self::session_shape( $r['session'] ?? null ),
			'done'    => FLXC_Val::bool( $r['done'] ?? true ),
			'month'   => self::month(),
		);
	}

	/**
	 * @param mixed $s flxc_editor_for_js().
	 * @return array<string,mixed>
	 */
	private static function session_shape( $s ): array {
		$s    = FLXC_Val::arr( $s );
		$test = FLXC_Val::arr( $s['test'] ?? null );
		$view = array();
		foreach ( self::rows( $s['view'] ?? array() ) as $v ) {
			$view[] = array( 'kind' => FLXC_Val::str( $v['t'] ?? '' ), 'text' => FLXC_Val::str( $v['text'] ?? '' ) );
		}
		$pending = FLXC_Val::arr( $s['pending'] ?? null );
		return array(
			'id'          => FLXC_Val::int( $s['id'] ?? 0 ),
			'title'       => FLXC_Val::str( $s['title'] ?? '' ),
			'status'      => FLXC_Val::str( $s['status'] ?? '' ),
			'log'         => $view,
			'base'        => FLXC_Val::str( $s['base'] ?? '' ),
			'draft'       => isset( $s['draft'] ) ? FLXC_Val::str( $s['draft'] ) : null,
			'pending'     => array() === $pending ? null : FLXC_Val::str( $pending['label'] ?? '' ),
			'usage'       => self::usage( $s['usage'] ?? null ),
			'testHistory' => self::rows( $test['history'] ?? array() ),
			'background'  => self::background( $test['bg'] ?? null ),
		);
	}

	/* ---------- memory and jobs ---------- */

	/**
	 * Contact memory totals and the people with the most of it.
	 *
	 * @return array<string,mixed>
	 */
	public static function memory_stats(): array {
		return self::memory_shape( FLXC_Val::arr( flxc_mem_stats() ) );
	}

	/**
	 * @param array<mixed> $m flxc_mem_stats().
	 * @return array<string,mixed>
	 */
	private static function memory_shape( array $m ): array {
		$sum = FLXC_Val::int( $m['summaries'] ?? 0 );
		$top = array();
		foreach ( self::rows( $m['top'] ?? array() ) as $r ) {
			$top[] = array( 'facts' => FLXC_Val::int( $r['items'] ?? 0 ) ) + $r;
		}
		return array(
			'people'    => FLXC_Val::int( $m['people'] ?? 0 ),
			'facts'     => FLXC_Val::int( $m['items'] ?? 0 ) - $sum,
			'summaries' => $sum,
			'tokens'    => FLXC_Val::int( $m['tokens'] ?? 0 ),
			'top'       => $top,
		);
	}

	/**
	 * Background jobs and what waits.
	 *
	 * @return array<string,mixed>
	 */
	public static function jobs(): array {
		flxc_jobs_maybe_pump();
		$o      = FLXC_Val::arr( flxc_jobs_overview() );
		$c      = FLXC_Val::arr( $o['counts'] ?? null );
		$today  = FLXC_Val::arr( $o['today'] ?? null );
		$counts = array();
		foreach ( array( 'running', 'bench', 'reply', 'summary', 'queued' ) as $k ) {
			$counts[ $k ] = FLXC_Val::int( $c[ $k ] ?? 0 );
		}
		return array(
			'enabled'      => FLXC_Val::bool( $o['enabled'] ?? false ),
			'max'          => FLXC_Val::int( $o['max'] ?? 0 ),
			'hours'        => FLXC_Val::int( $o['hours'] ?? 0 ),
			'reserved'     => FLXC_Val::int( $o['reserved'] ?? 0 ),
			'window'       => FLXC_Val::str( $o['window'] ?? '' ),
			'working'      => $counts['running'] + $counts['bench'],
			'replying'     => $counts['reply'],
			'summarizing'  => $counts['summary'],
			'queued'       => $counts['queued'],
			'waiting'      => FLXC_Val::int( $o['waiting'] ?? 0 ),
			'doneToday'    => FLXC_Val::int( $today['n'] ?? 0 ),
			'costToday'    => FLXC_Val::float( $today['cost'] ?? 0 ),
			'pausedReason' => FLXC_Val::str( $o['paused'] ?? '' ),
			'nodes'        => self::rows( $o['jobs'] ?? array() ),
		);
	}

	/**
	 * What an assistant turn did, or null when it kept no trace.
	 *
	 * @return array<string,mixed>|null
	 */
	public static function job_trace( int $id ): ?array {
		$t = flxc_bot_trace_get( $id );
		if ( ! is_array( $t ) ) {
			return null;
		}
		$steps = array();
		foreach ( self::rows( $t['steps'] ?? array() ) as $s ) {
			$tools = array();
			foreach ( self::rows( $s['tools'] ?? array() ) as $x ) {
				$tools[] = array(
					'name'   => FLXC_Val::str( $x['name'] ?? '' ),
					'args'   => FLXC_Val::str( $x['args'] ?? '' ),
					'result' => FLXC_Val::str( $x['res'] ?? '' ),
					'ms'     => FLXC_Val::int( $x['ms'] ?? 0 ),
				);
			}
			$steps[] = array(
				'model'     => FLXC_Val::str( $s['model'] ?? '' ),
				'ms'        => FLXC_Val::int( $s['ms'] ?? 0 ),
				'tokensIn'  => FLXC_Val::int( $s['in'] ?? 0 ),
				'tokensOut' => FLXC_Val::int( $s['out'] ?? 0 ),
				'cost'      => FLXC_Val::float( $s['cost'] ?? 0 ),
				'thinking'  => FLXC_Val::str( $s['think'] ?? '' ),
				'text'      => FLXC_Val::str( $s['text'] ?? '' ),
				'tools'     => $tools,
			);
		}
		return array(
			'text'       => FLXC_Val::str( flxc_bot_trace_text( FLXC_Val::arr( $t['steps'] ?? null ), $id, $t ) ),
			'thinkLevel' => FLXC_Val::str( $t['think_level'] ?? '' ),
			'loop'       => FLXC_Val::bool( $t['loop'] ?? false ),
			'continued'  => FLXC_Val::bool( $t['cont'] ?? false ),
			'error'      => FLXC_Val::str( $t['error'] ?? '' ),
			'steps'      => $steps,
		);
	}

	/* ---------- helpers ---------- */

	/**
	 * A key => label map as {value, label} rows.
	 *
	 * @param mixed $map Map.
	 * @return list<array{value: string, label: string}>
	 */
	public static function choices( $map ): array {
		$out = array();
		foreach ( FLXC_Val::arr( $map ) as $k => $v ) {
			$out[] = array( 'value' => (string) $k, 'label' => FLXC_Val::str( $v ) );
		}
		return $out;
	}

	/**
	 * Only the array items of a list.
	 *
	 * @param mixed $list List.
	 * @return list<array<string,mixed>>
	 */
	public static function rows( $list ): array {
		$out = array();
		foreach ( FLXC_Val::arr( $list ) as $r ) {
			if ( is_array( $r ) ) {
				$row = array();
				foreach ( $r as $k => $v ) {
					$row[ (string) $k ] = $v;
				}
				$out[] = $row;
			}
		}
		return $out;
	}

	/**
	 * Rows with only these text keys, '' for a missing one.
	 *
	 * @param mixed        $list List.
	 * @param list<string> $keys Keys.
	 * @return list<array<string,string>>
	 */
	private static function words( $list, array $keys ): array {
		$out = array();
		foreach ( self::rows( $list ) as $r ) {
			$row = array();
			foreach ( $keys as $k ) {
				$row[ $k ] = FLXC_Val::str( $r[ $k ] ?? '' );
			}
			$out[] = $row;
		}
		return $out;
	}

	/**
	 * @param mixed $list List.
	 * @return list<string>
	 */
	public static function strings( $list ): array {
		return array_values( array_map( static fn( $x ): string => FLXC_Val::str( $x ), FLXC_Val::arr( $list ) ) );
	}

	/**
	 * Test data buttons of other plugins.
	 *
	 * @return list<array{id: string, label: string, desc: string, icon: string}>
	 */
	private static function seeds(): array {
		$out = array();
		foreach ( self::rows( apply_filters( 'flxc_studio_seeds', array() ) ) as $s ) {
			$out[] = array(
				'id'    => FLXC_Val::str( $s['id'] ?? '' ),
				'label' => FLXC_Val::str( $s['label'] ?? '' ),
				'desc'  => FLXC_Val::str( $s['desc'] ?? '' ),
				'icon'  => FLXC_Val::str( $s['icon'] ?? '' ),
			);
		}
		return $out;
	}

	/**
	 * Ready sentences per role ('*' is everyone).
	 *
	 * @return list<array{role: string, label: string, text: string, icon: string}>
	 */
	private static function actions(): array {
		$out = array();
		foreach ( FLXC_Val::arr( apply_filters( 'flxc_studio_actions', array() ) ) as $role => $list ) {
			foreach ( self::rows( $list ) as $a ) {
				$label = FLXC_Val::str( $a['label'] ?? '' );
				$text  = FLXC_Val::str( $a['text'] ?? '' );
				$out[] = array(
					'role'  => (string) $role,
					'label' => '' !== $label ? $label : $text,
					'text'  => '' !== $text ? $text : $label,
					'icon'  => FLXC_Val::str( $a['icon'] ?? '' ),
				);
			}
		}
		return $out;
	}
}
