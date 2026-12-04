<?php
/**
 * Old names → FluxWP names: tables, settings, meta, content, theme, upload folders. The work is done by
 * Flx_Migrate_Migrator (class-migrator.php); this job only walks its steps in order, one batch per call.
 *
 * @package FlxMigrate
 */

defined( 'ABSPATH' ) || exit;

final class FLXM_Job_Legacy extends FLXM_Job {

	public function id(): string {
		return 'legacy-names';
	}

	public function title(): string {
		return __( 'Old names → FluxWP names', 'flx-migrate' );
	}

	public function description(): string {
		return __( 'Moves data saved under the old package names (settings, tables, meta, content, theme, upload folders) to the FluxWP names. Run it once, after the new plugins are uploaded (not activated).', 'flx-migrate' );
	}

	public function group(): string {
		return __( 'Site', 'flx-migrate' );
	}

	public function backup_type(): string {
		return 'full';
	}

	public function blocked(): array {
		$out = array();
		foreach ( flx_migrate_migrator( true )->missing_plugins() as $old => $new ) {
			/* translators: 1: old package, 2: new package */
			$out[] = sprintf( __( 'Upload the new package first (do not activate it): %1$s → %2$s', 'flx-migrate' ), $old, $new );
		}
		return $out;
	}

	public function step( array $cursor, float $deadline, bool $dry ): array {
		unset( $deadline ); // The migrator keeps its own budget per batch.
		$steps = array_keys( Flx_Migrate_Migrator::steps() );
		$i     = (int) ( $cursor['i'] ?? 0 );
		$pos   = (int) ( $cursor['pos'] ?? 0 );
		if ( ! isset( $steps[ $i ] ) ) {
			return array( 'changed' => 0, 'skipped' => 0, 'cursor' => array(), 'done' => true, 'notes' => array() );
		}
		$r     = flx_migrate_migrator( $dry )->run( (string) $steps[ $i ], $pos );
		$notes = array();
		foreach ( (array) ( $r['notes'] ?? array() ) as $n ) {
			$notes[] = (string) $n;
		}
		$label = Flx_Migrate_Migrator::steps()[ $steps[ $i ] ];
		if ( ! empty( $r['done'] ) ) {
			++$i;
			$pos = 0;
		} else {
			$pos = (int) $r['cursor'];
		}
		$out = array(
			'changed' => (int) ( $r['changed'] ?? 0 ),
			'skipped' => 0,
			'cursor'  => array( 'i' => $i, 'pos' => $pos, 'label' => isset( $steps[ $i ] ) ? (string) Flx_Migrate_Migrator::steps()[ $steps[ $i ] ] : '' ),
			'done'    => $i >= count( $steps ),
			'notes'   => $notes,
			'percent' => (int) floor( 100 * min( $i, count( $steps ) ) / count( $steps ) ),
		);
		if ( $out['changed'] > 0 ) {
			array_unshift( $out['notes'], sprintf( '%s: %d', $label, $out['changed'] ) );
		}
		return $out;
	}
}
