<?php
/**
 * Flux Migrate GraphQL contract tests. The documents are the persisted operations the Transfers screen sends
 * (plugins/flx-migrate/graphql/persisted-queries.json). A test transfer of 120 fake records stands in for the
 * real ones; the old-name transfer runs as a scan on the clean test site. A rollback restores the database, so
 * the test only checks when it is offered, never runs it on the site itself.
 *
 *   wp eval-file tools/tests/wp-graphql/flx-migrate/contract-test.php
 */

require dirname( __DIR__ ) . '/lib.php';

echo "Flux Migrate GraphQL\n";

$GLOBALS['flxm_ops'] = array();
foreach ( (array) json_decode( (string) file_get_contents( FLX_MIGRATE_DIR . '/graphql/persisted-queries.json' ), true ) as $doc ) {
	if ( preg_match( '/^(?:query|mutation) (Flx\w+)/', $doc, $m ) ) {
		$GLOBALS['flxm_ops'][ $m[1] ] = $doc;
	}
}
flxt_same( 8, count( $GLOBALS['flxm_ops'] ), 'Flux Migrate ships 8 persisted operations' );

function flxm_t_op( string $name, array $vars = array(), int $user = 0 ): array {
	return flxt_gql( $GLOBALS['flxm_ops'][ $name ], $vars, $user );
}

/** 120 records; the first 20 are already in place. Writing happens only outside a scan. */
final class FLXM_T_Job extends FLXM_Job {
	public function id(): string {
		return 'test-items';
	}
	public function title(): string {
		return 'Test items';
	}
	public function description(): string {
		return 'Moves 120 test records.';
	}
	public function group(): string {
		return 'Test';
	}
	public function pending(): ?int {
		return 120 - count( (array) get_option( 'flxm_t_done', array() ) );
	}
	public function step( array $cursor, float $deadline, bool $dry ): array {
		unset( $deadline );
		$n    = (int) ( $cursor['n'] ?? 0 );
		$done = (array) get_option( 'flxm_t_done', array() );
		$mv   = 0;
		$skip = 0;
		for ( $i = $n; $i < min( 120, $n + 50 ); $i++ ) {
			if ( in_array( $i, $done, true ) ) {
				++$skip;
				continue;
			}
			++$mv;
			$done[] = $i;
		}
		if ( ! $dry ) {
			update_option( 'flxm_t_done', $done, false );
		}
		$n += 50;
		return array( 'changed' => $mv, 'skipped' => $skip, 'cursor' => array( 'n' => $n ), 'done' => $n >= 120, 'notes' => array( 'batch ' . ( $n / 50 ) ), 'percent' => (int) min( 100, $n * 100 / 120 ) );
	}
}
add_filter( 'flx_migrate_jobs', static fn( $jobs ) => array_merge( (array) $jobs, array( new FLXM_T_Job() ) ) );
FLXM_Jobs::reset();

/** Steps the active run until it ends (or 800 steps). */
function flxm_t_finish( int $user ): array {
	$run = array();
	for ( $i = 0; $i < 800; $i++ ) {
		$run = flxm_t_op( 'FlxMigrateStep', array(), $user )['data']['flxMigrateStep']['run'] ?? array();
		if ( ! in_array( $run['phase'] ?? '', array( 'BACKUP', 'RUNNING', 'ROLLBACK' ), true ) ) {
			break;
		}
	}
	return $run;
}

$admin = 1;
$sub   = (int) wp_insert_user( array( 'user_login' => 'flxm_sub_' . wp_rand(), 'user_pass' => wp_generate_password(), 'role' => 'subscriber' ) );

FLXM_Store::reset();
delete_option( 'flxm_t_done' );
update_option( 'flxm_t_done', range( 0, 19 ), false );
delete_option( 'flx_migrate_done' );
foreach ( FLXY_Storage::records() as $r ) {
	FLXY_Storage::delete( $r['id'] );
}
FLXY_Runner::save_backup( null );
FLXY_Runner::save_restore( null );
add_filter( 'flxy_step_seconds', static fn() => 0.0 );
add_filter( 'flxy_step_bytes', static fn() => MB_IN_BYTES );
add_filter( 'flxy_use_loopback', '__return_false' );

// Permissions: administrators only.
foreach ( array( 'FlxMigrateOverview', 'FlxMigrateRuns', 'FlxMigrateLeftovers' ) as $op ) {
	flxt_same( 'UNAUTHENTICATED', flxt_code( flxm_t_op( $op ) ), "$op: visitor → UNAUTHENTICATED" );
	flxt_same( 'FORBIDDEN', flxt_code( flxm_t_op( $op, array(), $sub ) ), "$op: subscriber → FORBIDDEN" );
}
foreach ( array( 'FlxMigrateStart' => array( 'input' => array( 'job' => 'test-items' ) ), 'FlxMigrateStep' => array(), 'FlxMigrateCancel' => array(), 'FlxMigrateRollback' => array( 'input' => array( 'run' => 'x' ) ), 'FlxMigrateCleanup' => array( 'input' => array( 'ids' => array() ) ) ) as $op => $vars ) {
	flxt_same( 'FORBIDDEN', flxt_code( flxm_t_op( $op, $vars, $sub ) ), "$op: subscriber → FORBIDDEN" );
}

// Overview: both transfers, ready, nothing running.
$r  = flxm_t_op( 'FlxMigrateOverview', array(), $admin );
$ov = $r['data']['flxMigrateOverview'] ?? array();
flxt_same( null, $r['errors'] ?? null, 'overview: no errors' );
/* The Payment transfers are listed too when their packages are on the site; this test looks at its own two. */
$ov['jobs'] = array_values( array_filter( (array) ( $ov['jobs'] ?? array() ), static fn( $j ) => in_array( $j['id'], array( 'legacy-names', 'test-items' ), true ) ) );
flxt_same( array( 'legacy-names', 'test-items' ), array_column( $ov['jobs'], 'id' ), 'overview: old-name transfer and the test transfer are listed' );
flxt_same( array( '', null, 0 ), array( $ov['backupProblem'] ?? null, array_key_exists( 'active', $ov ) ? $ov['active'] : 0, $ov['leftovers'] ?? null ), 'overview: backup can be taken, nothing runs, no leftovers' );
$job = $ov['jobs'][1] ?? array();
flxt_same( array( 'Test', 'DB', 100, array() ), array( $job['group'] ?? null, $job['backupType'] ?? null, $job['pending'] ?? null, $job['blocked'] ?? null ), 'overview: test transfer group, backup type, pending count, not blocked' );
flxt_same( 'FULL', $ov['jobs'][0]['backupType'] ?? null, 'overview: the old-name transfer takes a full backup' );

// Step and cancel while nothing runs.
flxt_same( null, array_key_exists( 'run', $r = flxm_t_op( 'FlxMigrateStep', array(), $admin )['data']['flxMigrateStep'] ?? array() ) ? $r['run'] : 0, 'step: nothing to do while idle' );
flxt_same( 'NOT_FOUND', flxt_code( flxm_t_op( 'FlxMigrateCancel', array(), $admin ) ), 'cancel: nothing runs → NOT_FOUND' );
flxt_same( 'NOT_FOUND', flxt_code( flxm_t_op( 'FlxMigrateStart', array( 'input' => array( 'job' => 'nope' ) ), $admin ) ), 'start: unknown transfer → NOT_FOUND' );

// A scan: no backup, nothing written.
$r   = flxm_t_op( 'FlxMigrateStart', array( 'input' => array( 'job' => 'test-items', 'dry' => true ) ), $admin );
$run = $r['data']['flxMigrateStart']['run'] ?? array();
flxt_same( array( true, 'RUNNING', '' ), array( $run['dry'] ?? null, $run['phase'] ?? null, $run['backupId'] ?? null ), 'scan: running, takes no backup' );
$r2 = flxm_t_op( 'FlxMigrateStart', array( 'input' => array( 'job' => 'test-items' ) ), $admin );
flxt_same( 'CONFLICT', $r2['data']['flxMigrateStart']['errors'][0]['code'] ?? flxt_code( $r2 ), 'start while another run goes: CONFLICT' );
$run = flxm_t_finish( $admin );
flxt_same( array( 'DONE', 100, 100, 20, true ), array( $run['phase'] ?? null, $run['percent'] ?? null, $run['changed'] ?? null, $run['skipped'] ?? null, $run['dry'] ?? null ), 'scan: finishes, counts 100 to move and 20 in place' );
flxt_same( 20, count( (array) get_option( 'flxm_t_done' ) ), 'scan: wrote nothing' );
flxt_same( 'batch 1', $run['log'][1]['text'] ?? null, 'scan: batch notes are in the log' );

// A real run: backup first (locked, db), then the data.
$r   = flxm_t_op( 'FlxMigrateStart', array( 'input' => array( 'job' => 'test-items' ) ), $admin );
$run = $r['data']['flxMigrateStart']['run'] ?? array();
flxt_same( array( false, 'BACKUP' ), array( $run['dry'] ?? null, $run['phase'] ?? null ), 'start: a real run begins with the backup' );
$bid = (string) ( $run['backupId'] ?? '' );
$rec = $bid ? flxy_backup_get( $bid ) : null;
flxt_same( array( 'db', true, 'flx-migrate' ), array( $rec['type'] ?? null, $rec['locked'] ?? null, $rec['context']['source'] ?? null ), 'start: the backup is a locked database backup of Flux Migrate' );
flxt_same( 20, count( (array) get_option( 'flxm_t_done' ) ), 'start: nothing moved before the backup is done' );
$run = flxm_t_finish( $admin );
flxt_same( array( 'DONE', 100, 100, 20, false ), array( $run['phase'] ?? null, $run['percent'] ?? null, $run['changed'] ?? null, $run['skipped'] ?? null, $run['dry'] ?? null ), 'run: finishes, 100 moved and 20 already in place', $run );
flxt_same( 120, count( (array) get_option( 'flxm_t_done' ) ), 'run: every record is moved' );
flxt_same( 'ok', flxy_backup_get( $bid )['status'] ?? null, 'run: the backup is finished' );
flxt_same( array( true, '' ), array( $run['canRollback'] ?? null, $run['rollbackProblem'] ?? null ), 'run: can be rolled back' );
$r = flxm_t_op( 'FlxMigrateRuns', array(), $admin );
flxt_same( array( false, true ), array( $r['data']['flxMigrateRuns'][0]['dry'] ?? null, $r['data']['flxMigrateRuns'][1]['dry'] ?? null ), 'history: newest first (the real run, then the scan)' );
flxt_ok( count( $r['data']['flxMigrateRuns'][0]['log'] ?? array() ) >= 4, 'history: the log has the backup, the batches and the result' );
$ov         = flxm_t_op( 'FlxMigrateOverview', array(), $admin )['data']['flxMigrateOverview'] ?? array();
$ov['jobs'] = array_values( array_filter( (array) ( $ov['jobs'] ?? array() ), static fn( $j ) => in_array( $j['id'], array( 'legacy-names', 'test-items' ), true ) ) );
flxt_same( array( 0, 120, false ), array( $ov['jobs'][1]['pending'] ?? null, $ov['jobs'][1]['lastReal']['changed'] + $ov['jobs'][1]['lastReal']['skipped'] ?? null, $ov['jobs'][1]['lastReal']['dry'] ?? null ), 'overview: last real run and nothing pending' );

// Run again: safe to repeat, everything is already in place.
$r   = flxm_t_op( 'FlxMigrateStart', array( 'input' => array( 'job' => 'test-items' ) ), $admin );
$run = flxm_t_finish( $admin );
flxt_same( array( 'DONE', 0, 120 ), array( $run['phase'] ?? null, $run['changed'] ?? null, $run['skipped'] ?? null ), 'run again: moves nothing, 120 already in place' );
flxt_same( 120, count( (array) get_option( 'flxm_t_done' ) ), 'run again: no duplicates' );

// Rollback rules (the restore itself rewrites the database, so it is not run here).
$runs = flxm_t_op( 'FlxMigrateRuns', array(), $admin )['data']['flxMigrateRuns'] ?? array();
$scan = array_values( array_filter( $runs, static fn( $x ) => $x['dry'] ) )[0] ?? array();
flxt_same( array( false, '' ), array( $scan['canRollback'] ?? null, $scan['rollbackProblem'] ?? null ), 'rollback: a scan took no backup, nothing to roll back' );
$r = flxm_t_op( 'FlxMigrateRollback', array( 'input' => array( 'run' => $scan['id'] ?? 'x' ) ), $admin );
flxt_same( 'INVALID_INPUT', $r['data']['flxMigrateRollback']['errors'][0]['code'] ?? flxt_code( $r ), 'rollback: a scan → INVALID_INPUT' );
$r = flxm_t_op( 'FlxMigrateRollback', array( 'input' => array( 'run' => 'nope' ) ), $admin );
flxt_same( 'NOT_FOUND', $r['data']['flxMigrateRollback']['errors'][0]['code'] ?? flxt_code( $r ), 'rollback: unknown run → NOT_FOUND' );
flxy_backup_get( $bid ) && FLXY_Storage::delete( $bid );
$real = flxm_t_op( 'FlxMigrateRuns', array(), $admin )['data']['flxMigrateRuns'] ?? array();
$one  = array_values( array_filter( $real, static fn( $x ) => ! $x['dry'] && $x['backupId'] === $bid ) )[0] ?? array();
flxt_same( false, $one['canRollback'] ?? null, 'rollback: not offered once the backup is deleted' );

// Cancel in the backup phase.
$r = flxm_t_op( 'FlxMigrateStart', array( 'input' => array( 'job' => 'test-items' ) ), $admin );
flxt_same( 'BACKUP', $r['data']['flxMigrateStart']['run']['phase'] ?? null, 'cancel: the run is in the backup phase' );
$r = flxm_t_op( 'FlxMigrateCancel', array(), $admin );
flxt_same( 'CANCELLED', $r['data']['flxMigrateCancel']['run']['phase'] ?? null, 'cancel: the run is cancelled' );
FLXY_Runner::save_backup( null );
foreach ( FLXY_Storage::records() as $rec ) {
	FLXY_Storage::delete( $rec['id'] );
}

// The old-name transfer only scans in a dry run: it finishes and changes nothing. (Other plugins' own test
// fixtures can leave rows with old names on a full site, so the scan count itself is not asserted.)
global $wpdb;
$before = array( (int) $wpdb->get_var( "SELECT COUNT(*) FROM {$wpdb->options}" ), md5( (string) $wpdb->get_var( "SELECT GROUP_CONCAT(option_name) FROM {$wpdb->options}" ) ) );
$r      = flxm_t_op( 'FlxMigrateStart', array( 'input' => array( 'job' => 'legacy-names', 'dry' => true ) ), $admin );
$run    = flxm_t_finish( $admin );
flxt_same( array( 'DONE', 100 ), array( $run['phase'] ?? null, $run['percent'] ?? null ), 'old names: the scan finishes', $run );
$after = array( (int) $wpdb->get_var( "SELECT COUNT(*) FROM {$wpdb->options}" ), md5( (string) $wpdb->get_var( "SELECT GROUP_CONCAT(option_name) FROM {$wpdb->options}" ) ) );
flxt_same( $before, $after, 'old names: the scan does not add, remove or rename settings' );
flxt_same( false, (bool) get_option( 'flx_migrate_done' ), 'old names: a scan does not mark the transfer done' );

// Leftovers: only after the old-name transfer is done.
flxt_same( array(), flxm_t_op( 'FlxMigrateLeftovers', array(), $admin )['data']['flxMigrateLeftovers'] ?? null, 'leftovers: none before the transfer is done' );
$r = flxm_t_op( 'FlxMigrateCleanup', array( 'input' => array( 'ids' => array( 'table:x' ) ) ), $admin );
flxt_same( 'INVALID_INPUT', $r['data']['flxMigrateCleanup']['errors'][0]['code'] ?? flxt_code( $r ), 'cleanup: before the transfer is done → INVALID_INPUT' );
update_option( 'flx_migrate_done', time(), false );
update_option( 'ytb_leftover_test', '1', false );
$left = flxm_t_op( 'FlxMigrateLeftovers', array(), $admin )['data']['flxMigrateLeftovers'] ?? array();
flxt_ok( is_array( $left ), 'leftovers: a list once the transfer is done' );
$r = flxm_t_op( 'FlxMigrateCleanup', array( 'input' => array( 'ids' => array( 'table:does_not_exist' ) ) ), $admin );
flxt_same( array( 0, array() ), array( $r['data']['flxMigrateCleanup']['result']['deleted'] ?? null, $r['data']['flxMigrateCleanup']['result']['failed'] ?? null ), 'cleanup: an id that is not a leftover deletes nothing' );
delete_option( 'flx_migrate_done' );
delete_option( 'ytb_leftover_test' );

// Cleanup.
delete_option( 'flxm_t_done' );
FLXM_Store::reset();
foreach ( FLXY_Storage::records() as $rec ) {
	FLXY_Storage::delete( $rec['id'] );
}
FLXY_Runner::save_backup( null );

// The transfers into Flux Payment (when Payment and Donate are on the site) run in the same pass.
define( 'FLXM_T_INCLUDED', true );
require __DIR__ . '/payments-test.php';

flxt_done();
