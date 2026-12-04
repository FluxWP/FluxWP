<?php
/**
 * A transfer job: moves data from one package (or from the old names) to another, in small batches.
 *
 * A job is registered with the `flx_migrate_jobs` filter and never runs by itself: an administrator starts it
 * from Tools › Flux Migrate (or the GraphQL `flxMigrateStart`). Every real run is preceded by a Flux Backup
 * backup. A job must be safe to run again: it skips what was already moved (a key such as `legacy_id`, a unique
 * move key) instead of writing it twice.
 *
 * @package FlxMigrate
 */

defined( 'ABSPATH' ) || exit;

/**
 * @phpstan-type StepResult array{changed: int, skipped: int, cursor: array<string,mixed>, done: bool, notes: list<string>, total?: int, percent?: int}
 */
abstract class FLXM_Job {

	/** Unique, lowercase id (`chat-receipts`). */
	abstract public function id(): string;

	/** Short name shown in the list. */
	abstract public function title(): string;

	/** What it moves, from where to where, and what it leaves alone. */
	abstract public function description(): string;

	/**
	 * Does one batch. Stops about when `microtime( true ) >= $deadline`.
	 *
	 * @param array<string,mixed> $cursor Where the previous batch stopped (empty at the start).
	 * @param bool                $dry    True: count what would change, write nothing.
	 * @return StepResult
	 */
	abstract public function step( array $cursor, float $deadline, bool $dry ): array;

	/** List group (a package name). */
	public function group(): string {
		return '';
	}

	/** Hidden from the screen when false (the source or the target package is not on this site). */
	public function available(): bool {
		return true;
	}

	/**
	 * Why a real run cannot start yet (a scan can). Empty = ready.
	 *
	 * @return list<string>
	 */
	public function blocked(): array {
		return array();
	}

	/** Backup taken before a real run: `db` or `full` (database + files). */
	public function backup_type(): string {
		return 'db';
	}

	/** Quick count of what is waiting (one query), or null when it cannot be known cheaply. */
	public function pending(): ?int {
		return null;
	}

	/** Called once when a real run finishes. */
	public function finished(): void {}
}

/** The registered jobs (filter `flx_migrate_jobs`). */
final class FLXM_Jobs {

	/** @var array<string,FLXM_Job>|null */
	private static ?array $cache = null;

	/**
	 * In registration order.
	 *
	 * @return array<string,FLXM_Job>
	 */
	public static function all(): array {
		if ( null === self::$cache ) {
			self::$cache = array();
			foreach ( (array) apply_filters( 'flx_migrate_jobs', array() ) as $job ) {
				if ( $job instanceof FLXM_Job && '' !== $job->id() && ! isset( self::$cache[ $job->id() ] ) ) {
					self::$cache[ $job->id() ] = $job;
				}
			}
		}
		return self::$cache;
	}

	public static function get( string $id ): ?FLXM_Job {
		return self::all()[ $id ] ?? null;
	}

	/** Reads the filter again (tests add their own jobs). */
	public static function reset(): void {
		self::$cache = null;
	}
}
