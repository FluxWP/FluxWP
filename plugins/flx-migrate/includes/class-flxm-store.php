<?php
/**
 * Run history of the transfers. Kept in a JSON file in the uploads folder, NOT in the database: a rollback
 * restores the database, and the history of the run that was rolled back must survive it.
 *
 * @package FlxMigrate
 */

defined( 'ABSPATH' ) || exit;

/**
 * @phpstan-type LogLine array{at: int, level: string, text: string}
 * @phpstan-type Run array{
 *   id: string, job: string, title: string, dry: bool, phase: string, backup_id: string, backup_label: string,
 *   user: int, started: int, finished: int, step: int, changed: int, skipped: int, percent: int,
 *   cursor: array<string,mixed>, note: string, error: string, rolled_back: bool, log: list<LogLine>
 * }
 */
final class FLXM_Store {

	const MAX_RUNS = 40;
	const MAX_LOG  = 300;

	/** Phases in which a run is still moving. */
	const ACTIVE = array( 'backup', 'running', 'rollback' );

	public static function dir(): string {
		$up = wp_upload_dir( null, false );
		return rtrim( (string) $up['basedir'], '/' ) . '/flx-migrate';
	}

	public static function file(): string {
		return self::dir() . '/runs.json';
	}

	private static function ensure(): bool {
		$dir = self::dir();
		if ( ! is_dir( $dir ) && ! wp_mkdir_p( $dir ) ) {
			return false;
		}
		if ( ! file_exists( $dir . '/index.php' ) ) {
			file_put_contents( $dir . '/index.php', "<?php\n// Silence is golden.\n" ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		}
		if ( ! file_exists( $dir . '/.htaccess' ) ) {
			file_put_contents( $dir . '/.htaccess', "Require all denied\nDeny from all\n" ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		}
		return is_writable( $dir );
	}

	/**
	 * All runs, newest first.
	 *
	 * @return list<Run>
	 */
	public static function all(): array {
		$file = self::file();
		if ( ! is_readable( $file ) ) {
			return array();
		}
		$raw  = json_decode( (string) file_get_contents( $file ), true ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		$runs = array();
		foreach ( is_array( $raw ) ? $raw : array() as $r ) {
			if ( is_array( $r ) && isset( $r['id'] ) ) {
				$runs[] = self::normalize( $r );
			}
		}
		return $runs;
	}

	/**
	 * @param array<mixed> $r Stored record.
	 * @return Run
	 */
	public static function normalize( array $r ): array {
		$log = array();
		foreach ( (array) ( $r['log'] ?? array() ) as $l ) {
			if ( is_array( $l ) ) {
				$log[] = array(
					'at'    => (int) ( $l['at'] ?? 0 ),
					'level' => (string) ( $l['level'] ?? 'info' ),
					'text'  => (string) ( $l['text'] ?? '' ),
				);
			}
		}
		$cursor = isset( $r['cursor'] ) && is_array( $r['cursor'] ) ? $r['cursor'] : array();
		return array(
			'id'           => (string) ( $r['id'] ?? '' ),
			'job'          => (string) ( $r['job'] ?? '' ),
			'title'        => (string) ( $r['title'] ?? '' ),
			'dry'          => ! empty( $r['dry'] ),
			'phase'        => (string) ( $r['phase'] ?? 'failed' ),
			'backup_id'    => (string) ( $r['backup_id'] ?? '' ),
			'backup_label' => (string) ( $r['backup_label'] ?? '' ),
			'user'         => (int) ( $r['user'] ?? 0 ),
			'started'      => (int) ( $r['started'] ?? 0 ),
			'finished'     => (int) ( $r['finished'] ?? 0 ),
			'step'         => (int) ( $r['step'] ?? 0 ),
			'changed'      => (int) ( $r['changed'] ?? 0 ),
			'skipped'      => (int) ( $r['skipped'] ?? 0 ),
			'percent'      => max( 0, min( 100, (int) ( $r['percent'] ?? 0 ) ) ),
			'cursor'       => $cursor,
			'note'         => (string) ( $r['note'] ?? '' ),
			'error'        => (string) ( $r['error'] ?? '' ),
			'rolled_back'  => ! empty( $r['rolled_back'] ),
			'log'          => $log,
		);
	}

	/** @return Run|null */
	public static function get( string $id ): ?array {
		foreach ( self::all() as $r ) {
			if ( $r['id'] === $id ) {
				return $r;
			}
		}
		return null;
	}

	/**
	 * The run that is still moving, if any.
	 *
	 * @return Run|null
	 */
	public static function active(): ?array {
		foreach ( self::all() as $r ) {
			if ( in_array( $r['phase'], self::ACTIVE, true ) ) {
				return $r;
			}
		}
		return null;
	}

	/**
	 * The newest finished run of a job.
	 *
	 * @param bool $real Only runs that changed data (not scans).
	 * @return Run|null
	 */
	public static function last_of( string $job, bool $real = false ): ?array {
		foreach ( self::all() as $r ) {
			if ( $r['job'] === $job && ! in_array( $r['phase'], self::ACTIVE, true ) && ( ! $real || ! $r['dry'] ) ) {
				return $r;
			}
		}
		return null;
	}

	/**
	 * Inserts or replaces a run.
	 *
	 * @param Run $run Run.
	 * @return bool False when the file cannot be written.
	 */
	public static function save( array $run ): bool {
		if ( ! self::ensure() ) {
			return false;
		}
		$run['log'] = array_slice( $run['log'], -self::MAX_LOG );
		$fh         = fopen( self::file(), 'c+' ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		if ( ! $fh ) {
			return false;
		}
		flock( $fh, LOCK_EX );
		$raw  = stream_get_contents( $fh );
		$data = json_decode( (string) $raw, true );
		$list = array();
		$seen = false;
		foreach ( is_array( $data ) ? $data : array() as $r ) {
			if ( ! is_array( $r ) || ! isset( $r['id'] ) ) {
				continue;
			}
			if ( $r['id'] === $run['id'] ) {
				$list[] = $run;
				$seen   = true;
			} else {
				$list[] = $r;
			}
		}
		if ( ! $seen ) {
			array_unshift( $list, $run );
		}
		$list = array_slice( $list, 0, self::MAX_RUNS );
		ftruncate( $fh, 0 );
		rewind( $fh );
		fwrite( $fh, (string) wp_json_encode( $list ) ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		fflush( $fh );
		flock( $fh, LOCK_UN );
		fclose( $fh ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		return true;
	}

	/** Empties the history (tests). */
	public static function reset(): void {
		if ( file_exists( self::file() ) ) {
			wp_delete_file( self::file() );
		}
	}
}
