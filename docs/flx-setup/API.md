# FluxWP Panel preview metadata

The Packages screen opens a native, read-only dialog from a package name or icon. All descriptions, icons, gallery images and publisher links come from the configured updater catalog. There are no bundled client introductions, raw repository URLs, or inferred publisher links. An older server without metadata produces an empty introduction with the existing localized unavailable state.

`POST /v1/check` includes these authorized package fields:

```json
{
  "desc": { "en": "Short introduction", "pt-br": "Breve apresentação" },
  "website": { "en": "https://publisher.example/product/" },
  "gallery": { "en": ["https://updates.example/v1/media/package/image.webp?expires=...&site=...&sig=..."] },
  "shots": { "en": "https://updates.example/v1/media/package/image.webp?expires=...&site=...&sig=..." }
}
```

`shots` remains a first-image alias for older clients. Locale keys use lowercase BCP 47 forms, including `pt-br`. WordPress administrator locale determines exact locale, base language, English, then Turkish fallback; Flux Lang is not required. Up to twelve images are accepted. Gallery transport accepts HTTPS images on the configured updater host only; script URLs and embedded credentials are rejected. Publisher links must be HTTPS and are rendered only if explicitly supplied.

Images are loaded only when the dialog opens, without a referrer. Image failure leaves the introduction and publisher link available. Download keys and GitHub credentials never enter the dialog. Updater media URLs expire after seven days; disabling a site, removing its package permission or removing an image revokes access at the server. Refresh the package list to obtain new URLs.

Manage descriptions, publisher links, SVG/pastel icon references and galleries in `catalog/packages.json` in the owning GitHub repository. The updater reads that manifest from the default branch, mirrors verified Git blobs lazily and distributes every URL from its own host. There is no updater-side content editor or upload/import step. The authenticated updater panel exposes synchronization status and a refresh action. Private repository credentials and paths are never sent to sites.

## Developer workflow

Use `tools/readme-media/setup-docker.py`, `capture-package.py` and `export-updater-previews.py`; see the media guide. The exporter writes package-owned `docs/previews/` WebP derivatives and the repository's `catalog/packages.json`. Icon references point to the package's tracked SVG assets. Commit both catalog and media to the owning repository; updater synchronization handles distribution. `--private-root` writes a separate catalog only in that private repository. `--translate` fills missing short descriptions during development, never from WordPress.

The existing `flxu_package_preview` filter remains an explicit integration override with `(array $preview, string $slug, array $catalog_package)`. Its four display fields are sanitized: `name`, `description` (420 characters), `images` (twelve HTTPS URLs), `website` (HTTPS or empty). Other fields are discarded. No runtime fallback is installed through this filter.

## Maintainers

Ahmet Yılmaz ([@sharkpaw](https://github.com/sharkpaw)).

## Pages as sections, page choices and previews (1.11.0)

Page and post items may carry `sections` instead of `body` ([FORMAT.md](FORMAT.md)). Their plan targets are `content:page:<key>` for the page and `content:page:<key>#<section>` for a section; a field that was changed by hand is its own row (`#<section>:<field>`, status `manual`).

Options of `flxk_plan()` / `flxk_execute()` / `flxk_apply_preset()`:

| Option | Meaning |
|---|---|
| `pages` | `[ key => [ 'mode' => new\|append\|replace\|skip\|update, 'id' => page ID ] ]` |
| `variant` | start of the preset (`flxk_apply_preset()`) |
| `whole` | compare with the whole preset: sections and order that a new version dropped or moved are offered too |
| `budget` | seconds one call may work; an unfinished run returns `finished: false`, `done`, `total` |

`flxk_run_continue( $run )` does the next steps, `flxk_revert_run( $run )` takes a finished or half-finished run back, `flxk_unfinished()` lists the ones that stopped. While one is unfinished nothing else is applied. A lock (`flxk_lock()`, 10 minutes at most) keeps two processes apart.

Services: `FLXK_Sections_Service` (plan, write, undo, export of section pages), `FLXK_Section_Merge` (field-by-field comparison), `FLXK_Site_Service` (same-purpose pages, details found on the site, gaps), `FLXK_Preview_Service` (one-time front-end preview), `FLXK_Section_Patches_Service` (section changes of Flux Blocks waiting for approval).

MCP: `flxk_site_gaps` reads only. Section changes that `flxbk_section_patch` / `flxbk_section_set` receive from a client outside the site are queued through the Flux Blocks approval filter and are approved on the Presets screen; with "apply without approval" on, Flux Blocks writes them itself.

## Selected preset operations

`flxk_apply_preset($id, $mode = 'apply', $force = [], $only = null)` accepts an optional fourth argument containing exact plan target strings. The same `only` option is accepted by `flxk_execute()`, `flxk_apply_migration()` and `flxk_patch_apply()`. `null` preserves full-apply behaviour for onboarding, synchronisation and existing callers; an empty array is rejected. The panel submits the explicit selected target list, with protected overwrites also present in `force`.

Unknown targets and absent unchecked media/content dependencies are rejected before execution. Selecting a target does not itself bypass manual/fill protection. Unchecked targets are not written or adopted as preset-owned, and unchecked profile fields do not enter placeholder resolution. Selected base applies do not silently run migrations. A partial migration or patch remains pending until every target matches; selected apply results include `remaining`. Run history/undo remain available for each actual write.
