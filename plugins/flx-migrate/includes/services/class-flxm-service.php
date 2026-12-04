<?php
/**
 * Flux Migrate service: what the Transfers screen shows and does. GraphQL (and nothing else) calls it.
 *
 * @package FlxMigrate
 */

defined( 'ABSPATH' ) || exit;

/**
 * @phpstan-import-type Run from FLXM_Store
 *
 * @phpstan-type LogRow array{at: int, level: string, text: string}
 * @phpstan-type RunRow array{
 *   id: string, job: string, title: string, dry: bool, phase: string, started: int, finished: int, changed: int,
 *   skipped: int, percent: int, note: string, error: string, backupId: string, backupLabel: string,
 *   canRollback: bool, rollbackProblem: string, rolledBack: bool, userName: string, log: list<LogRow>
 * }
 * @phpstan-type JobRow array{
 *   id: string, title: string, description: string, group: string, blocked: list<string>, backupType: string,
 *   pending: int|null, last: RunRow|null, lastReal: RunRow|null
 * }
 * @phpstan-type Overview array{jobs: list<JobRow>, active: RunRow|null, backupProblem: string, legacyDone: int, leftovers: int}
 * @phpstan-type Leftover array{id: string, group: string, label: string, detail: string, checked: bool}
 */
final class FLXM_Service {

	/**
	 * @param Run $r Stored run.
	 * @return RunRow
	 */
	public static function run_row( array $r ): array {
		$user = $r['user'] > 0 ? get_userdata( $r['user'] ) : false;
		$prob = FLXM_Runner::rollback_problem( $r );
		return array(
			'id'              => $r['id'],
			'job'             => $r['job'],
			'title'           => $r['title'],
			'dry'             => $r['dry'],
			'phase'           => $r['phase'],
			'started'         => $r['started'],
			'finished'        => $r['finished'],
			'changed'         => $r['changed'],
			'skipped'         => $r['skipped'],
			'percent'         => $r['percent'],
			'note'            => $r['note'],
			'error'           => $r['error'],
			'backupId'        => $r['backup_id'],
			'backupLabel'     => $r['backup_label'],
			'canRollback'     => '' === $prob,
			'rollbackProblem' => $r['rolled_back'] ? '' : ( $r['dry'] ? '' : $prob ),
			'rolledBack'      => $r['rolled_back'],
			'userName'        => $user ? (string) $user->display_name : '',
			'log'             => $r['log'],
		);
	}

	/** @return RunRow|null */
	public static function active(): ?array {
		$r = FLXM_Store::active();
		return $r ? self::run_row( $r ) : null;
	}

	/** @return Overview */
	public static function overview(): array {
		$jobs = array();
		foreach ( FLXM_Jobs::all() as $job ) {
			if ( ! $job->available() ) {
				continue;
			}
			$last = FLXM_Store::last_of( $job->id() );
			$real = FLXM_Store::last_of( $job->id(), true );
			$jobs[] = array(
				'id'          => $job->id(),
				'title'       => $job->title(),
				'description' => $job->description(),
				'group'       => $job->group(),
				'blocked'     => $job->blocked(),
				'backupType'  => $job->backup_type(),
				'pending'     => $job->pending(),
				'last'        => $last ? self::run_row( $last ) : null,
				'lastReal'    => $real ? self::run_row( $real ) : null,
			);
		}
		$opt  = get_option( 'flx_migrate_done', 0 );
		$done = is_numeric( $opt ) ? (int) $opt : 0;
		return array(
			'jobs'          => $jobs,
			'active'        => self::active(),
			'backupProblem' => FLXM_Runner::backup_problem(),
			'legacyDone'    => $done,
			'leftovers'     => $done ? count( flx_migrate_cleanup()->scan() ) : 0,
		);
	}

	/** @return list<RunRow> */
	public static function runs(): array {
		return array_map( array( __CLASS__, 'run_row' ), FLXM_Store::all() );
	}

	/** @return RunRow|null */
	public static function run( string $id ): ?array {
		$r = FLXM_Store::get( $id );
		return $r ? self::run_row( $r ) : null;
	}

	/** @return RunRow|WP_Error */
	public static function start( string $job, bool $dry ) {
		$r = FLXM_Runner::start( $job, $dry );
		return is_wp_error( $r ) ? $r : self::run_row( $r );
	}

	/** @return RunRow|null */
	public static function step(): ?array {
		$r = FLXM_Runner::step();
		return $r ? self::run_row( $r ) : null;
	}

	/** @return RunRow|WP_Error */
	public static function cancel() {
		$r = FLXM_Runner::cancel();
		return is_wp_error( $r ) ? $r : self::run_row( $r );
	}

	/** @return RunRow|WP_Error */
	public static function rollback( string $run ) {
		$r = FLXM_Runner::rollback( $run );
		return is_wp_error( $r ) ? $r : self::run_row( $r );
	}

	/**
	 * What is left under the old names. Empty until the old-name transfer has finished.
	 *
	 * @return list<Leftover>
	 */
	public static function leftovers(): array {
		if ( ! get_option( 'flx_migrate_done' ) ) {
			return array();
		}
		$out = array();
		foreach ( flx_migrate_cleanup()->scan() as $id => $it ) {
			if ( ! is_array( $it ) ) {
				continue;
			}
			$out[] = array(
				'id'      => (string) $id,
				'group'   => flx_gql_str( $it['group'] ?? '' ),
				'label'   => flx_gql_str( $it['label'] ?? '' ),
				'detail'  => flx_gql_str( $it['detail'] ?? '' ),
				'checked' => ! empty( $it['checked'] ),
			);
		}
		return $out;
	}

	/**
	 * Deletes the chosen leftovers (cannot be undone).
	 *
	 * @param list<string> $ids Leftover ids.
	 * @return array{deleted: int, failed: list<string>}|WP_Error
	 */
	public static function cleanup( array $ids ) {
		if ( ! get_option( 'flx_migrate_done' ) ) {
			return new WP_Error( 'flxm_not_done', __( 'Finish the old-name transfer first.', 'flx-migrate' ), array( 'status' => 400 ) );
		}
		if ( FLXM_Store::active() ) {
			return new WP_Error( 'flxm_busy', __( 'Another transfer is running. Wait for it to finish.', 'flx-migrate' ), array( 'status' => 409, 'graphql_code' => 'CONFLICT' ) );
		}
		$res    = flx_migrate_cleanup()->delete( array_map( 'sanitize_text_field', $ids ) );
		$failed = array();
		foreach ( $res[1] as $f ) {
			$failed[] = $f;
		}
		return array( 'deleted' => is_numeric( $res[0] ) ? (int) $res[0] : 0, 'failed' => $failed );
	}
}
