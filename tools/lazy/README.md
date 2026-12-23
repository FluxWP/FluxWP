# On-demand loading

A request should load only the PHP files it uses. With every plugin active, FluxWP used to load about 1,300 files (53 MB of compiled code) on every request, which overflows the 128 MB OPcache of a typical host. This tool keeps that from coming back.

```bash
php -d memory_limit=1G tools/lazy/build.php           # write plugins/*/includes/flx-autoload.php
php -d memory_limit=1G tools/lazy/build.php --check   # CI (.github/workflows/phpstan.yml): fails when a map is stale or a rule is broken
```

Run it after adding, moving or renaming a class or a `@flx-lazy` file, and commit the result. Add `-v` to see which class files are left out and why.

## What loads when

| File | How it is loaded |
| --- | --- |
| Declares only classes | Found by itself and put in the class map. **Do not `require` it.** The class loads on first use. |
| Functions and hooks, with `@flx-lazy` in the file comment | When one of its hooks fires, or when a function of it is called through a door or a `require_once` |
| `includes/boot.php` | Always. Holds only the hooks that fire on every request, as short closures that call a class or a door |
| Everything else | As before: a `require` in the main file |

A class file must not do anything when it loads: no `add_action()`, no `new X()` at the end. Hook it from `boot.php` with a closure, so that the class stays unloaded until the hook fires:

```php
add_action( 'rest_api_init', static function (): void {
	FLXX_Rest::register();
} );
```

`array( 'FLXX_Rest', 'register' )` works too: WordPress loads the class when the hook fires.

## Lazy files

```php
/**
 * CSV export of the contacts.
 *
 * @flx-lazy admin_post_flxx_export, flx_gql_register
 */
```

- The tag lists **every** hook the file adds a callback to. The file loads at the very start of the first of them, adds its callbacks, and they run in the same round.
- `@flx-lazy` without hooks: only its callers load the file.
- `@flx-lazy-order 5`: loads before files with a higher number that wait for the same hook (default 100). Needed only when callbacks with the same priority depend on their order.
- The file may only declare things and call `add_action()` / `add_filter()` with a literal hook name. No other code.
- `PHP_INT_MIN` is not possible as a priority in a lazy file: that round is the one that loads it. Hook such a callback from `boot.php` through a door.
- Do not make a file lazy for a hook that fires on every request (`init`, `plugins_loaded`, `wp_loaded`): it would load every time. Move that one hook to `boot.php`.

**Calling a function of a lazy file.** Two ways:

1. A caller that is itself rarely loaded: `require_once __DIR__ . '/export.php';` at its top.
2. A door, for functions that anybody may call (`function_exists()` in another plugin, a template): name the function `flxx_export__lazy()` in the lazy file. The tool writes `flxx_export()` with the same parameters in `flx-autoload.php`, which loads the file and calls it.

The tool fails when a function or constant of a lazy file is named anywhere else in the repository without one of the two. It also looks inside strings and at names that are put together (`'flxx_' . $x`). `FLX_LAZY_NOT_NAMES` in `build.php` lists strings that only look like a function name; `FLX_LAZY_KEEP` lists files with their own loader.

**Reading `$wp_filter`.** Code that looks at the callbacks of a hook instead of running it does not see the files that still wait. Ask for them first:

```php
do_action( 'flx_lazy_load', 'flx_ai_tools' );
```

`do_action( 'flx_lazy_load' )` without a name loads every file. Tests that call internal functions use it; plugins should not.

## What to know

- `class_exists( 'X', false )` and `get_declared_classes()` see only what has been loaded. Use `class_exists( 'X' )`.
- A class whose parent belongs to another plugin (WooCommerce, Action Scheduler) stays out of the map.
- A file of the map that is not there is skipped. During an update the old version is loaded in full before its files are replaced (`upgrader_pre_install`; Flux Backup does the same before it restores files), so old and new code do not mix in one request.
- Another request that runs at that moment can still meet the new files. WooCommerce checkout and payment returns (`woocommerce_api_*`) therefore load everything at their start. A new endpoint that takes money and does not go through them calls `do_action( 'flx_lazy_load' )` first.
- WP-CLI and a server cron cannot clear the web server's OPcache. The first web request after an update does it (top of `flx-autoload.php`, option `flx_opcache_seen`).
- `uninstall.php` runs without the plugin's main file: it requires what it needs itself.
