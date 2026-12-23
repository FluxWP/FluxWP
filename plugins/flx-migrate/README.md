# Flux Migrate

[![Download flx-migrate.zip](https://img.shields.io/badge/Download-flx--migrate.zip-2ea44f?style=for-the-badge&logo=wordpress&logoColor=white)](https://updater.fluxwp.com/v1/download/flx-migrate/latest.zip)<br>
[All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-migrate-v0&expanded=true)

Switches a site established with old package names to FluxWP names. The name mapping is in `map.json` , there is no fixed name in the plugin code.

## How it works

Flux Migrate is administrator-only (`manage_options`). A **transfer** is a job that moves data from one place to another in small batches (shared hosting stops PHP at about a minute and has no cron, so the open screen asks for the next batch). Nothing runs by itself: you start it by hand in **Tools › Flux Migrate**.

- **Scan** counts what would move and changes nothing. No backup is taken.
- **Start** takes a Flux Backup backup first (locked, never deleted automatically; a database backup, a full one for the old-name transfer), then moves the data. Without Flux Backup a real run cannot start.
- A finished run keeps its log in **History**. **Roll back** restores the database from the backup taken before that run (files are not restored; use Flux Backup for those).
- Every transfer is safe to run again: what is already in place is skipped, not written twice.
- A transfer whose source or target plugin is not on the site is not listed.

The transfers into Flux Payment: Flux Chat receipts, WooCommerce orders (and refunds), payments staff reported on gifts, and Flux Donate partner payments. Each is written through Flux Payment's own functions with a key that stops a second run from writing it twice.

The screen is a React screen over Flux GraphQL (needs Flux GraphQL and Flux Backup). Plugins never migrate each other's data on their own; a transfer between plugins is added here as a job (`docs/flx-migrate/API.md`).

## Old names → FluxWP names

1. Install the new FluxWP plugins and theme, **do not activate**. Install and activate Flux GraphQL, Flux Backup and this plugin.
2. **Tools › Flux Migrate**, *Old names → FluxWP names*: **Scan**, then **Start**. The active plugin list and theme also switch to new names.
3. Enter the site key of the new update server in the FluxWP Panel › Settings (the address and key of the old server are deleted on transfer).
4. Check the site, then select and delete old tables, folders, plugins and settings in the **Leftovers** tab.
5. Delete old plugins, clear cache (LiteSpeed › Purge All), delete this plugin.

WP-CLI (no automatic backup, take one first): `wp flx-migrate scan` and `wp flx-migrate run`.

## What does it carry

| Step | What does |
|---|---|
| Tables |  Renames `{prefix}<eski>` tables to new name (backs up as `<ad>_bakAAGG` if target is full) |
| Table contents | Legacy identifiers in text columns of these tables |
| Settings | Option names and values ​​(also in serialized/JSON values), active plugins, roles and permissions, cron hooks; old transient data is deleted |
| Theme | `stylesheet` / `template` and `theme_mods_*` |
| Meta | post/user/term meta keys and values ​​|
| Articles | Post types; block names, shortcodes, class/id/data attributes, `wp-content/...` paths in the content |
| Taxonomies | Taxonomy names, theme term of block templates |
| WooCommerce | HPOS order metadata, payment method, order item metadata |
| Upload folders | `uploads/<eski>` → `uploads/<yeni>` |
| Encrypted settings | Passwords and tokens encrypted with the old key are re-encrypted with the new key (Mail, AI, Social, iyzico) |

Each step can be run again; There is nothing left to change on the second run.

## Maintainers

Ahmet Yılmaz ([@sharkpaw](https://github.com/sharkpaw)).
