# Flux Migrate GraphQL

Administrators only (`manage_options`; super administrators on a network). Operations: `plugins/flx-migrate/graphql/operations`.

| Field | What |
|---|---|
| `flxMigrateOverview` | Available transfers with their last run, the running run, `backupProblem` (empty when a backup can be taken), `leftovers`, `legacyDone` |
| `flxMigrateRuns` | The run history (last 40), newest first, with the log |
| `flxMigrateRun(id)` | One run |
| `flxMigrateLeftovers` | Leftovers of the old names (empty until the old-name transfer is done) |
| `flxMigrateStart(input: {job, dry})` | Starts a scan or a real run; a real run begins with the backup |
| `flxMigrateStep` | Advances the active run by one batch; empty `run` when nothing runs |
| `flxMigrateCancel` | Stops the active run |
| `flxMigrateRollback(input: {run})` | Restores the database from the run's backup; follow with `flxMigrateStep` |
| `flxMigrateCleanup(input: {ids})` | Deletes the chosen leftovers |

A run is `BACKUP` → `RUNNING` → `DONE` | `FAILED` | `CANCELLED`, or `ROLLBACK` → back to its earlier phase with `rolledBack: true`.
Errors: `CONFLICT` while another run goes or no backup can be taken, `NOT_FOUND` unknown transfer or run, `INVALID_INPUT` a run that cannot be rolled back.

```graphql
mutation { flxMigrateStart(input: { job: "legacy-names", dry: true }) { run { id phase } errors { code message } } }
mutation { flxMigrateStep(input: {}) { run { phase percent changed skipped } } }
```
