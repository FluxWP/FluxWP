<?php
/**
 * Runs one transfer at a time, in batches (Hostinger stops PHP at about 60 s and there is no cron):
 * the open screen calls `step()` again and again. A real run first takes a Flux Backup backup; a scan
 * (dry run) changes nothing and takes none. A finished run can be rolled back (database restore).
 *
 * Phases: backup → running → done | failed | cancelled; rollback → done.
 *
 * @package FlxMigrate
 */

defined( 'ABSPATH' ) || exit;

/**
 * @phpstan-import-type Run from FLXM_Store
 */
final class FLXM_Runner {

	/** Seconds one batch may take. */
	const STEP_SECONDS = 15.0;

	/** Why a backup cannot be taken, or '' when it can. */
	public static function backup_problem(): string {
		if ( ! function_exists( 'flxy_backup_create' ) || ! class_exists( 'FLXY_Service' ) ) {
			return __( 'Flux Backup is required: a backup is taken before every transfer. Install and activate it first.', 'flx-migrate' );
		}
		if ( ! flxy_is_ready() ) {
			return __( 'Flux Backup cannot take a backup right now (check its storage folder and that no restore is running).', 'flx-migrate' );
		}
		return '';
	}

	private static function err( string $code, string $message, int $status = 400, string $field = '' ): WP_Error {
		$data = array( 'status' => $status );
		if ( '' !== $field ) {
			$data['field'] = $field;
		}
		if ( 409 === $status ) {
			$data['graphql_code'] = 'CONFLICT';
		}
		return new WP_Error( $code, $message, $data );
	}

	/**
	 * @param Run $run Run.
	 * @return Run
	 */
	private static function log( array $run, string $level, string $text ): array {
		$run['log'][] = array( 'at' => time(), 'level' => $level, 'text' => $text );
		return $run;
	}

	/**
	 * @param Run $run Run.
	 * @return Run
	 */
	private static function save( array $run ): array {
		FLXM_Store::save( $run );
		return $run;
	}

	/**
	 * @param Run $run Run.
	 * @return Run
	 */
	private static function fail( array $run, string $message ): array {
		$run['phase']    = 'failed';
		$run['error']    = $message;
		$run['finished'] = time();
		return self::save( self::log( $run, 'error', $message ) );
	}

	/** @return Run|WP_Error */
	public static function start( string $job_id, bool $dry ) {
		$job = FLXM_Jobs::get( $job_id );
		if ( ! $job || ! $job->available() ) {
			return self::err( 'flxm_not_found', __( 'Transfer not found.', 'flx-migrate' ), 404, 'job' );
		}
		if ( FLXM_Store::active() ) {
			return self::err( 'flxm_busy', __( 'Another transfer is running. Wait for it to finish.', 'flx-migrate' ), 409 );
		}
		if ( ! $dry ) {
			$blocked = $job->blocked();
			if ( $blocked ) {
				return self::err( 'flxm_blocked', $blocked[0], 400, 'job' );
			}
			$problem = self::backup_problem();
			if ( '' !== $problem ) {
				return self::err( 'flxm_no_backup', $problem, 409 );
			}
		}
		$run = FLXM_Store::normalize(
			array(
				'id'      => 'r' . gmdate( 'ymd-His' ) . '-' . strtolower( wp_generate_password( 4, false, false ) ),
				'job'     => $job->id(),
				'title'   => $job->title(),
				'dry'     => $dry,
				'phase'   => $dry ? 'running' : 'backup',
				'user'    => get_current_user_id(),
				'started' => time(),
			)
		);
		$run = self::log( $run, 'info', $dry ? __( 'Scan started. Nothing is changed.', 'flx-migrate' ) : __( 'Transfer started. Taking a backup first.', 'flx-migrate' ) );
		if ( ! $dry ) {
			/* translators: %s: transfer name */
			$label = sprintf( __( 'Before transfer: %s', 'flx-migrate' ), $job->title() );
			$rec   = flxy_backup_create(
				array(
					'type'        => $job->backup_type(),
					'label'       => $label,
					'context'     => array(
						'source' => 'flx-migrate',
						'user'   => get_current_user_id(),
						'run'    => $run['id'],
					),
					'keep_days'   => null, // Locked: never deleted automatically.
					'interactive' => true,
				)
			);
			if ( is_wp_error( $rec ) ) {
				return self::err( 'flxm_backup', $rec->get_error_message(), 'flxy_busy' === $rec->get_error_code() ? 409 : 400 );
			}
			$run['backup_id']    = (string) $rec['id'];
			$run['backup_label'] = $label;
		}
		if ( ! FLXM_Store::save( $run ) ) {
			return self::err( 'flxm_store', __( 'The run history cannot be written (uploads folder is not writable).', 'flx-migrate' ), 500 );
		}
		return $run;
	}

	/**
	 * Advances the active run by one batch. Null when nothing runs.
	 *
	 * @return Run|null
	 */
	public static function step(): ?array {
		$run = FLXM_Store::active();
		if ( ! $run ) {
			return null;
		}
		try {
			if ( 'backup' === $run['phase'] ) {
				return self::step_backup( $run );
			}
			if ( 'rollback' === $run['phase'] ) {
				return self::step_rollback( $run );
			}
			return self::step_job( $run );
		} catch ( Throwable $e ) {
			return self::fail( $run, $e->getMessage() );
		}
	}

	/**
	 * @param Run $run Run.
	 * @return Run
	 */
	private static function step_backup( array $run ): array {
		if ( class_exists( 'FLXY_Runner' ) ) {
			FLXY_Runner::run_step( true );
		}
		$rec = function_exists( 'flxy_backup_get' ) ? flxy_backup_get( $run['backup_id'] ) : null;
		if ( ! $rec ) {
			return self::fail( $run, __( 'The backup disappeared. Nothing was changed.', 'flx-migrate' ) );
		}
		if ( 'failed' === ( $rec['status'] ?? '' ) ) {
			/* translators: %s: reason */
			return self::fail( $run, sprintf( __( 'The backup failed, so nothing was changed: %s', 'flx-migrate' ), (string) ( $rec['error'] ?? '' ) ) );
		}
		if ( 'ok' === ( $rec['status'] ?? '' ) ) {
			$run['phase'] = 'running';
			$run          = self::log( $run, 'info', __( 'Backup taken. Moving the data.', 'flx-migrate' ) );
			return self::save( $run );
		}
		return $run;
	}

	/**
	 * @param Run $run Run.
	 * @return Run
	 */
	private static function step_job( array $run ): array {
		$job = FLXM_Jobs::get( $run['job'] );
		if ( ! $job ) {
			return self::fail( $run, __( 'Transfer not found.', 'flx-migrate' ) );
		}
		$secs = (float) apply_filters( 'flxm_step_seconds', self::STEP_SECONDS );
		$res  = $job->step( $run['cursor'], microtime( true ) + $secs, $run['dry'] );
		++$run['step'];
		$run['changed'] += max( 0, (int) $res['changed'] );
		$run['skipped'] += max( 0, (int) $res['skipped'] );
		$run['cursor']   = $res['cursor'];
		$run['note']     = isset( $res['cursor']['label'] ) ? (string) $res['cursor']['label'] : $run['note'];
		if ( isset( $res['percent'] ) ) {
			$run['percent'] = max( 0, min( 100, (int) $res['percent'] ) );
		}
		foreach ( $res['notes'] as $n ) {
			$run = self::log( $run, 'info', $n );
		}
		if ( $res['done'] ) {
			$run['phase']    = 'done';
			$run['percent']  = 100;
			$run['finished'] = time();
			$run['note']     = '';
			/* translators: 1: changed, 2: skipped */
			$run = self::log( $run, 'info', sprintf( $run['dry'] ? __( 'Scan finished: %1$d to change, %2$d already in place.', 'flx-migrate' ) : __( 'Finished: %1$d moved, %2$d already in place.', 'flx-migrate' ), $run['changed'], $run['skipped'] ) );
			if ( ! $run['dry'] ) {
				$job->finished();
			}
		}
		return self::save( $run );
	}

	/** @return Run|WP_Error */
	public static function cancel() {
		$run = FLXM_Store::active();
		if ( ! $run ) {
			return self::err( 'flxm_idle', __( 'No transfer is running.', 'flx-migrate' ), 404 );
		}
		if ( 'rollback' === $run['phase'] ) {
			return self::err( 'flxm_busy', __( 'A restore cannot be cancelled here. Follow it in Flux Backup.', 'flx-migrate' ), 409 );
		}
		if ( 'backup' === $run['phase'] && class_exists( 'FLXY_Runner' ) ) {
			FLXY_Runner::cancel();
		}
		$run['phase']    = 'cancelled';
		$run['finished'] = time();
		return self::save( self::log( $run, 'warn', __( 'Cancelled. Data moved so far stays; run it again to continue.', 'flx-migrate' ) ) );
	}

	/**
	 * Why a run cannot be rolled back, or ''.
	 *
	 * @param Run $run Run.
	 */
	public static function rollback_problem( array $run ): string {
		if ( $run['dry'] || '' === $run['backup_id'] ) {
			return __( 'This run took no backup.', 'flx-migrate' );
		}
		if ( $run['rolled_back'] ) {
			return __( 'Already rolled back.', 'flx-migrate' );
		}
		if ( ! in_array( $run['phase'], array( 'done', 'failed', 'cancelled' ), true ) ) {
			return __( 'The run is still moving.', 'flx-migrate' );
		}
		if ( ! function_exists( 'flxy_backup_get' ) || ! class_exists( 'FLXY_Service' ) ) {
			return __( 'Flux Backup is not active.', 'flx-migrate' );
		}
		$rec = flxy_backup_get( $run['backup_id'] );
		if ( ! $rec || 'ok' !== ( $rec['status'] ?? '' ) ) {
			return __( 'The backup of this run no longer exists.', 'flx-migrate' );
		}
		return '';
	}

	/** @return Run|WP_Error */
	public static function rollback( string $run_id ) {
		$run = FLXM_Store::get( $run_id );
		if ( ! $run ) {
			return self::err( 'flxm_not_found', __( 'Run not found.', 'flx-migrate' ), 404, 'run' );
		}
		if ( FLXM_Store::active() ) {
			return self::err( 'flxm_busy', __( 'Another transfer is running. Wait for it to finish.', 'flx-migrate' ), 409 );
		}
		$problem = self::rollback_problem( $run );
		if ( '' !== $problem ) {
			return self::err( 'flxm_no_rollback', $problem, 400, 'run' );
		}
		$job = FLXY_Service::start_restore( $run['backup_id'], true, array(), true );
		if ( is_wp_error( $job ) ) {
			return self::err( 'flxm_rollback', $job->get_error_message(), 409 );
		}
		$run['cursor'] = array( 'prev' => $run['phase'] );
		$run['phase']  = 'rollback';
		$run           = self::log( $run, 'warn', __( 'Rolling back: the database is restored from the backup taken before this run.', 'flx-migrate' ) );
		return self::save( $run );
	}

	/**
	 * @param Run $run Run.
	 * @return Run
	 */
	private static function step_rollback( array $run ): array {
		FLXY_Runner::run_step( true );
		$state = FLXY_Runner::load_restore();
		$phase = is_array( $state ) ? (string) ( $state['phase'] ?? '' ) : 'done';
		if ( 'failed' === $phase ) {
			$run['phase'] = (string) ( $run['cursor']['prev'] ?? 'done' );
			/* translators: %s: reason */
			return self::save( self::log( $run, 'error', sprintf( __( 'The rollback failed: %s', 'flx-migrate' ), is_array( $state ) ? (string) ( $state['error'] ?? '' ) : '' ) ) );
		}
		if ( 'done' === $phase ) {
			$run['phase']       = (string) ( $run['cursor']['prev'] ?? 'done' );
			$run['rolled_back'] = true;
			$run['cursor']      = array();
			return self::save( self::log( $run, 'info', __( 'Rolled back. The database is as it was before this run.', 'flx-migrate' ) ) );
		}
		return $run;
	}
}
