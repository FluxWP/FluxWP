# Flux Migrate API: adding a transfer

A transfer is a `FLXM_Job` registered with the `flx_migrate_jobs` filter. It never runs by itself: an administrator starts it
from Tools › Flux Migrate. Plugins do **not** migrate each other's data on their own; the code that moves old data into a
new plugin lives here, as a job, and the target plugin only offers an idempotent write API (a key such as `legacy_id`, a
unique move key).

```php
add_filter( 'flx_migrate_jobs', static function ( $jobs ) {
	$jobs[] = new My_Transfer_Job();
	return $jobs;
} );
```

```php
final class My_Transfer_Job extends FLXM_Job {
	public function id(): string          { return 'chat-receipts'; }            // unique, lowercase
	public function title(): string       { return __( 'Chat receipts → Payment', 'flx-migrate' ); }
	public function description(): string { return __( '…what moves, from where to where…', 'flx-migrate' ); }
	public function group(): string       { return 'Flux Payment'; }              // optional
	public function available(): bool     { return class_exists( 'FLXC_…' ) && function_exists( 'flxpay_…' ); } // false = hidden
	public function blocked(): array      { return array(); }                     // reasons a real run cannot start; a scan still can
	public function backup_type(): string { return 'db'; }                        // 'db' (default) or 'full'
	public function pending(): ?int       { return null; }                        // one cheap COUNT, or null

	/** One batch. Return when about $deadline is reached. $dry: count, write nothing. */
	public function step( array $cursor, float $deadline, bool $dry ): array {
		// … read the next rows after $cursor, skip what is already in the target (legacy_id / uniq) …
		return array( 'changed' => 40, 'skipped' => 2, 'cursor' => array( 'after' => 1234 ), 'done' => false, 'notes' => array(), 'percent' => 35 );
	}
}
```

Rules of a job:

- **Safe to run again.** Skip what is already in the target; never write twice. Use the target's key (`legacy_id`, the unique move key).
- **Batches.** One `step()` call takes a few seconds (Hostinger stops PHP at about a minute and has no cron). Keep the position in `cursor` (plain scalars and arrays; it is stored as JSON).
- **A scan (`$dry`) writes nothing** and returns the counts as if it had.
- `notes` are lines for the run log (what was skipped and why, a record that failed). An exception fails the run; the data moved so far stays.
- `percent` (0-100) is optional; without it the screen shows a busy bar.
- **No backup code in a job.** The runner takes the Flux Backup backup before a real run (`backup_type()`), and offers the rollback.
- Register nothing when a package is missing: `available()` false keeps the transfer out of the list.

Transfers that ship (`includes/jobs/`):

| Job id | From → to | Key that makes a second run skip |
| --- | --- | --- |
| `legacy-names` | old package names → FluxWP names | the data itself (a name already moved is not there any more) |
| `chat-receipts` | Flux Chat `flxc_dekonts` → `flxpay_receipt_register()` | `legacy_id` = old row id |
| `wc-orders` | paid / on-hold WooCommerce orders and their refunds → `FLXPAY_WC::record()` / `refunded()` | move `uniq` `wc_order:<id>`, `wc_refund:<id>` |
| `donate-staff-payments` | donation meta `staff_paid` → `flxpay_record_move()` | move `uniq` `flxc-staff-paid-<donation>-<n>`, `link_type` `donation` |
| `donate-partner-payments` | `flxb_partner_payments` → `flxpay_record_move()` | move `uniq` `flxb-partner-payment-<id>`, `link_type` `partner` |

Filter `flxm_partner_payment_account( int $account, array $payment )`: the ledger account a partner payment is written to (default: the site cash box of the payment's currency, because the old table does not say which account was used).

Run state: `FLXM_Store` (JSON file in uploads/flx-migrate, outside the database because a rollback restores the database).
GraphQL: `docs/flx-migrate/GRAPHQL.md`.
