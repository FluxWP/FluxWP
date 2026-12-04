<?php
/**
 * Flux Migrate GraphQL schema (Flux GraphQL kit). Loaded on flx_gql_register, i.e. only inside a GraphQL
 * request. The Transfers screen reads and writes only through these fields; resolvers call FLXM_Service.
 *
 * A transfer is not done inside one request: flxMigrateStart creates the run (and starts the backup of a real
 * run), flxMigrateStep advances it by one batch (PHP stops at ~60 s on shared hosting), flxMigrateRuns / the
 * run payloads only read its state.
 *
 * @package flx-migrate
 */

defined( 'ABSPATH' ) || exit;

/**
 * Highest permission: a transfer rewrites data and a rollback overwrites the database.
 * Administrators on a single site; super administrators on a network.
 */
function flxm_gql_top_cap(): bool {
	return current_user_can( 'manage_options' ) && ( ! is_multisite() || is_super_admin() );
}

/**
 * Unix time → FlxDateTime, null when unset.
 *
 * @param mixed $ts Time.
 * @return array<string,mixed>|null
 */
function flxm_gql_time( $ts ): ?array {
	$n = is_numeric( $ts ) ? (int) $ts : 0;
	return $n > 0 ? flx_gql_datetime( $n ) : null;
}

/**
 * Plain fields: name => [ type, description ].
 *
 * @param array<string,array{0: string, 1: string}> $spec Fields.
 * @return array<string,array<string,string>>
 */
function flxm_gql_fields( array $spec ): array {
	$out = array();
	foreach ( $spec as $name => $f ) {
		$out[ $name ] = array(
			'type'        => $f[0],
			'description' => $f[1],
		);
	}
	return $out;
}

/**
 * A field that reads a Unix time key of the parent as FlxDateTime.
 *
 * @return array<string,mixed>
 */
function flxm_gql_time_field( string $key, string $description ): array {
	return array(
		'type'        => 'FlxDateTime',
		'description' => $description,
		'resolve'     => static fn( $src ): ?array => flxm_gql_time( flx_gql_arr( $src )[ $key ] ?? 0 ),
	);
}

flx_gql_enum(
	'FlxMigratePhase',
	array(
		'description' => __( 'Where a transfer run is.', 'flx-migrate' ),
		'values'      => array(
			'BACKUP'    => array( 'value' => 'backup' ),
			'RUNNING'   => array( 'value' => 'running' ),
			'ROLLBACK'  => array( 'value' => 'rollback' ),
			'DONE'      => array( 'value' => 'done' ),
			'FAILED'    => array( 'value' => 'failed' ),
			'CANCELLED' => array( 'value' => 'cancelled' ),
		),
	)
);
flx_gql_enum(
	'FlxMigrateLogLevel',
	array(
		'description' => __( 'Importance of a log line.', 'flx-migrate' ),
		'values'      => array(
			'INFO'  => array( 'value' => 'info' ),
			'WARN'  => array( 'value' => 'warn' ),
			'ERROR' => array( 'value' => 'error' ),
		),
	)
);
flx_gql_enum(
	'FlxMigrateBackupType',
	array(
		'description' => __( 'Backup taken before a real run.', 'flx-migrate' ),
		'values'      => array(
			'DB'   => array( 'value' => 'db' ),
			'FULL' => array( 'value' => 'full' ),
		),
	)
);

flx_gql_type(
	'FlxMigrateLogLine',
	array(
		'description' => __( 'A line of the run log.', 'flx-migrate' ),
		'fields'      => flxm_gql_fields(
			array(
				'level' => array( 'FlxMigrateLogLevel!', __( 'Importance.', 'flx-migrate' ) ),
				'text'  => array( 'String!', __( 'What happened.', 'flx-migrate' ) ),
			)
		) + array(
			'at' => flxm_gql_time_field( 'at', __( 'When it happened.', 'flx-migrate' ) ),
		),
	)
);

flx_gql_type(
	'FlxMigrateRun',
	array(
		'description' => __( 'One run of a transfer: a scan (changes nothing) or a real run (backup first).', 'flx-migrate' ),
		'fields'      => flxm_gql_fields(
			array(
				'id'              => array( 'ID!', __( 'Run ID.', 'flx-migrate' ) ),
				'job'             => array( 'String!', __( 'ID of the transfer.', 'flx-migrate' ) ),
				'title'           => array( 'String!', __( 'Name of the transfer.', 'flx-migrate' ) ),
				'dry'             => array( 'Boolean!', __( 'A scan: nothing is changed.', 'flx-migrate' ) ),
				'phase'           => array( 'FlxMigratePhase!', __( 'Where the run is.', 'flx-migrate' ) ),
				'changed'         => array( 'Int!', __( 'Records moved (a scan: records that would move).', 'flx-migrate' ) ),
				'skipped'         => array( 'Int!', __( 'Records that were already in place.', 'flx-migrate' ) ),
				'percent'         => array( 'Int!', __( 'Progress, 0-100. 0 while unknown.', 'flx-migrate' ) ),
				'note'            => array( 'String!', __( 'What the run is doing now; empty when unknown.', 'flx-migrate' ) ),
				'error'           => array( 'String!', __( 'Why the run failed; empty otherwise.', 'flx-migrate' ) ),
				'backupId'        => array( 'String!', __( 'Flux Backup backup taken before the run; empty for a scan.', 'flx-migrate' ) ),
				'backupLabel'     => array( 'String!', __( 'Name of that backup.', 'flx-migrate' ) ),
				'canRollback'     => array( 'Boolean!', __( 'The database can be restored from the backup of this run.', 'flx-migrate' ) ),
				'rollbackProblem' => array( 'String!', __( 'Why it cannot be rolled back; empty when it can or when the run was rolled back.', 'flx-migrate' ) ),
				'rolledBack'      => array( 'Boolean!', __( 'The run was rolled back.', 'flx-migrate' ) ),
				'userName'        => array( 'String!', __( 'Who started the run.', 'flx-migrate' ) ),
				'log'             => array( '[FlxMigrateLogLine!]!', __( 'The run log, oldest first (the last 300 lines).', 'flx-migrate' ) ),
			)
		) + array(
			'started'  => flxm_gql_time_field( 'started', __( 'When the run was started.', 'flx-migrate' ) ),
			'finished' => flxm_gql_time_field( 'finished', __( 'When the run ended; empty while it runs.', 'flx-migrate' ) ),
		),
	)
);

flx_gql_type(
	'FlxMigrateJob',
	array(
		'description' => __( 'A transfer an administrator can start. Transfers whose source or target package is not on the site are not listed.', 'flx-migrate' ),
		'fields'      => flxm_gql_fields(
			array(
				'id'          => array( 'ID!', __( 'Transfer ID.', 'flx-migrate' ) ),
				'title'       => array( 'String!', __( 'Name.', 'flx-migrate' ) ),
				'description' => array( 'String!', __( 'What it moves and from where to where.', 'flx-migrate' ) ),
				'group'       => array( 'String!', __( 'Package or area it belongs to.', 'flx-migrate' ) ),
				'blocked'     => array( '[String!]!', __( 'Why a real run cannot start yet; a scan still can. Empty = ready.', 'flx-migrate' ) ),
				'backupType'  => array( 'FlxMigrateBackupType!', __( 'Backup taken before a real run.', 'flx-migrate' ) ),
				'pending'     => array( 'Int', __( 'Records waiting to be moved; empty when it cannot be counted cheaply (run a scan).', 'flx-migrate' ) ),
				'last'        => array( 'FlxMigrateRun', __( 'The newest finished run, a scan or a real one.', 'flx-migrate' ) ),
				'lastReal'    => array( 'FlxMigrateRun', __( 'The newest finished real run.', 'flx-migrate' ) ),
			)
		),
	)
);

flx_gql_type(
	'FlxMigrateOverview',
	array(
		'description' => __( 'The Transfers screen: the available transfers, the running run and what Flux Backup can do.', 'flx-migrate' ),
		'fields'      => flxm_gql_fields(
			array(
				'jobs'          => array( '[FlxMigrateJob!]!', __( 'Available transfers.', 'flx-migrate' ) ),
				'active'        => array( 'FlxMigrateRun', __( 'The run that is still moving; empty when none.', 'flx-migrate' ) ),
				'backupProblem' => array( 'String!', __( 'Why no backup can be taken (real runs are blocked); empty when it can.', 'flx-migrate' ) ),
				'leftovers'     => array( 'Int!', __( 'Old-name leftovers that can be deleted.', 'flx-migrate' ) ),
			)
		) + array(
			'legacyDone' => flxm_gql_time_field( 'legacyDone', __( 'When the old-name transfer finished; empty before.', 'flx-migrate' ) ),
		),
	)
);

flx_gql_type(
	'FlxMigrateLeftover',
	array(
		'description' => __( 'Something left under an old name after the old-name transfer.', 'flx-migrate' ),
		'fields'      => flxm_gql_fields(
			array(
				'id'      => array( 'ID!', __( 'Leftover ID (kind:name).', 'flx-migrate' ) ),
				'group'   => array( 'String!', __( 'table, backup, upload, plugin, theme or options.', 'flx-migrate' ) ),
				'groupLabel' => array( 'String!', __( 'Group name in the user\'s language.', 'flx-migrate' ) ),
				'label'   => array( 'String!', __( 'Name.', 'flx-migrate' ) ),
				'detail'  => array( 'String!', __( 'Size or contents.', 'flx-migrate' ) ),
				'checked' => array( 'Boolean!', __( 'Selected by default.', 'flx-migrate' ) ),
			)
		),
	)
);
flx_gql_type(
	'FlxMigrateCleanupResult',
	array(
		'description' => __( 'Result of deleting leftovers.', 'flx-migrate' ),
		'fields'      => flxm_gql_fields(
			array(
				'deleted'   => array( 'Int!', __( 'Items deleted.', 'flx-migrate' ) ),
				'failed'    => array( '[String!]!', __( 'Items that could not be deleted.', 'flx-migrate' ) ),
				'leftovers' => array( '[FlxMigrateLeftover!]!', __( 'What is left now.', 'flx-migrate' ) ),
			)
		),
	)
);

/* ------------------------------------------------------------------ Queries */

flx_gql_query(
	'flxMigrateOverview',
	array(
		'type'        => 'FlxMigrateOverview!',
		'description' => __( 'The Transfers screen: available transfers with their last run, the running run and the backup state.', 'flx-migrate' ),
		'cap'         => static fn(): bool => flxm_gql_top_cap(),
		'resolve'     => static fn(): array => FLXM_Service::overview(),
	)
);

flx_gql_query(
	'flxMigrateRuns',
	array(
		'type'        => '[FlxMigrateRun!]!',
		'description' => __( 'The run history, newest first. Bounded: the last 40 runs are kept.', 'flx-migrate' ),
		'cap'         => static fn(): bool => flxm_gql_top_cap(),
		'resolve'     => static fn(): array => FLXM_Service::runs(),
	)
);

flx_gql_query(
	'flxMigrateRun',
	array(
		'type'        => 'FlxMigrateRun',
		'description' => __( 'One run; empty when the ID is unknown.', 'flx-migrate' ),
		'cap'         => static fn(): bool => flxm_gql_top_cap(),
		'args'        => array(
			'id' => array(
				'type'        => 'ID!',
				'description' => __( 'Run ID.', 'flx-migrate' ),
			),
		),
		'resolve'     => static fn( $root, array $args ): ?array => FLXM_Service::run( flx_gql_str( $args['id'] ?? '' ) ),
	)
);

flx_gql_query(
	'flxMigrateLeftovers',
	array(
		'type'        => '[FlxMigrateLeftover!]!',
		'description' => __( 'What is left under the old names. Empty until the old-name transfer has finished. Bounded by the tables, folders and plugins of the old names.', 'flx-migrate' ),
		'cap'         => static fn(): bool => flxm_gql_top_cap(),
		'resolve'     => static fn(): array => flxm_gql_leftovers( FLXM_Service::leftovers() ),
	)
);

/**
 * Leftover rows with the group name in the user's language.
 *
 * @param list<array{id: string, group: string, label: string, detail: string, checked: bool}> $rows Rows.
 * @return list<array<string,mixed>>
 */
function flxm_gql_leftovers( array $rows ): array {
	$names = array(
		'table'   => __( 'Old tables', 'flx-migrate' ),
		'backup'  => __( 'Backup tables (sample data of the new plugins)', 'flx-migrate' ),
		'upload'  => __( 'Old upload folders', 'flx-migrate' ),
		'plugin'  => __( 'Old plugins (inactive)', 'flx-migrate' ),
		'theme'   => __( 'Old themes', 'flx-migrate' ),
		'options' => __( 'Old settings', 'flx-migrate' ),
	);
	$out   = array();
	foreach ( $rows as $r ) {
		$r['groupLabel'] = $names[ $r['group'] ] ?? $r['group'];
		$out[]           = $r;
	}
	return $out;
}

/* ---------------------------------------------------------------- Mutations */

flx_gql_mutation(
	'flxMigrateStart',
	array(
		'description' => __( 'Starts a scan (dry) or a real run. A real run takes a Flux Backup backup first (locked, never deleted automatically); call flxMigrateStep to keep it moving. Conflict (errors) while another run is going.', 'flx-migrate' ),
		'cap'         => static fn(): bool => flxm_gql_top_cap(),
		'input'       => array(
			'job' => array(
				'type'        => 'ID!',
				'description' => __( 'Transfer ID.', 'flx-migrate' ),
			),
			'dry' => array(
				'type'        => 'Boolean',
				'description' => __( 'Only scan: count what would move, change nothing, take no backup. Default: false.', 'flx-migrate' ),
			),
		),
		'output'      => array(
			'run' => array(
				'type'        => 'FlxMigrateRun',
				'description' => __( 'The run that was started.', 'flx-migrate' ),
			),
		),
		'resolve'     => static function ( array $input ) {
			$run = FLXM_Service::start( flx_gql_str( $input['job'] ?? '' ), ! empty( $input['dry'] ) );
			return $run instanceof WP_Error ? $run : array( 'run' => $run );
		},
	)
);

flx_gql_mutation(
	'flxMigrateStep',
	array(
		'description' => __( 'Advances the running run by one batch (the backup of a real run first). Cheap when nothing runs: the run is then empty.', 'flx-migrate' ),
		'cap'         => static fn(): bool => flxm_gql_top_cap(),
		'input'       => array(),
		'output'      => array(
			'run' => array(
				'type'        => 'FlxMigrateRun',
				'description' => __( 'The run after the batch; empty when nothing runs.', 'flx-migrate' ),
			),
		),
		'resolve'     => static fn(): array => array( 'run' => FLXM_Service::step() ),
	)
);

flx_gql_mutation(
	'flxMigrateCancel',
	array(
		'description' => __( 'Stops the running run. What was moved so far stays; run it again to continue.', 'flx-migrate' ),
		'cap'         => static fn(): bool => flxm_gql_top_cap(),
		'input'       => array(),
		'output'      => array(
			'run' => array(
				'type'        => 'FlxMigrateRun',
				'description' => __( 'The cancelled run.', 'flx-migrate' ),
			),
		),
		'resolve'     => static function () {
			$run = FLXM_Service::cancel();
			return $run instanceof WP_Error ? $run : array( 'run' => $run );
		},
	)
);

flx_gql_mutation(
	'flxMigrateRollback',
	array(
		'description' => __( 'Restores the database from the backup taken before a run (Flux Backup restore). Follow it with flxMigrateStep. Files are not restored; do that in Flux Backup.', 'flx-migrate' ),
		'cap'         => static fn(): bool => flxm_gql_top_cap(),
		'input'       => array(
			'run' => array(
				'type'        => 'ID!',
				'description' => __( 'Run ID.', 'flx-migrate' ),
			),
		),
		'output'      => array(
			'run' => array(
				'type'        => 'FlxMigrateRun',
				'description' => __( 'The run, now in the rollback phase.', 'flx-migrate' ),
			),
		),
		'resolve'     => static function ( array $input ) {
			$run = FLXM_Service::rollback( flx_gql_str( $input['run'] ?? '' ) );
			return $run instanceof WP_Error ? $run : array( 'run' => $run );
		},
	)
);

flx_gql_mutation(
	'flxMigrateCleanup',
	array(
		'description' => __( 'Permanently deletes the chosen leftovers of the old names. Cannot be undone.', 'flx-migrate' ),
		'cap'         => static fn(): bool => flxm_gql_top_cap(),
		'input'       => array(
			'ids' => array(
				'type'        => '[ID!]!',
				'description' => __( 'Leftover IDs (flxMigrateLeftovers.id).', 'flx-migrate' ),
			),
		),
		'output'      => array(
			'result' => array(
				'type'        => 'FlxMigrateCleanupResult',
				'description' => __( 'What was deleted and what is left.', 'flx-migrate' ),
			),
		),
		'resolve'     => static function ( array $input ) {
			$ids = array_values( array_map( 'flx_gql_str', (array) ( $input['ids'] ?? array() ) ) );
			$r   = FLXM_Service::cleanup( $ids );
			if ( $r instanceof WP_Error ) {
				return $r;
			}
			return array(
				'result' => array(
					'deleted'   => $r['deleted'],
					'failed'    => $r['failed'],
					'leftovers' => flxm_gql_leftovers( FLXM_Service::leftovers() ),
				),
			);
		},
	)
);
