#!/usr/bin/env bash
# The same comparison with every brand plugin: their CSS builds on the theme's.
#
#   brands.sh <prepared site> <port> <folder with flx-preset-*> <old theme> <new theme> <out dir> <brand>...
#
# Each brand gets its own copy of the site: emptied, plugin linked and active, preset applied, sample content added.
# The copies stay next to the site (brand-<name>) so a brand can be looked at again. Same variables as run.sh.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
site="$1"; port="$2"; plugins="$3"; old="$4"; new="$5"; out="$6"; shift 6
wp="${WP_CLI:-wp}"
# Ends the servers of this site and its copies on the port, workers too.
stop() {
	for pid in $(lsof -nP -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null); do
		case "$(ps -o command= -p "$pid")" in *"$(dirname "$site")/"*) kill "$pid" 2>/dev/null || true ;; esac
	done
	sleep 0.5
}
stop
for name in "$@"; do
	copy="$(dirname "$site")/brand-$name"
	if [ ! -f "$copy/.ready" ]; then
		rm -rf "$copy"
		cp -cR "$site" "$copy" 2>/dev/null || cp -R "$site" "$copy"
		rm -f "$copy/.server.pid"
		ln -sfn "$old" "$copy/wp-content/themes/fluxwp"
		ln -sfn "$plugins/flx-preset-$name" "$copy/wp-content/plugins/flx-preset-$name"
		$wp --path="$copy" site empty --yes >/dev/null
		$wp --path="$copy" option delete flx_profile flx_ayarlar flx_page_urls flxk_state flxk_history >/dev/null 2>&1 || true
		$wp --path="$copy" plugin activate "flx-preset-$name" >/dev/null 2>&1 || true
		$wp --path="$copy" --user=1 eval '
			$r = function_exists( "flxk_apply_preset" ) ? flxk_apply_preset( "'"$name"'", "apply" ) : new WP_Error( "setup", "Flux Setup is off" );
			echo is_wp_error( $r ) ? "ERROR " . $r->get_error_message() : "applied", " ", count( get_pages() ), " pages\n";' 2>/dev/null
		$wp --path="$copy" --user=1 eval-file "$here/seed.php" brand >/dev/null 2>&1
		touch "$copy/.ready"
	fi
	for v in before after; do
		theme="$old"; [ "$v" = after ] && theme="$new"
		"$here/run.sh" "$copy" "$port" "$theme" "$out/$name/$v" | grep -E "ERROR|errors:|not available" || true
	done
	stop
	echo "== $name"
	node "$here/compare.mjs" diff "$out/$name/before" "$out/$name/after" --all --report="$out/$name.json" | head -1 || true
done
