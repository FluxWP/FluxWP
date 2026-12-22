#!/usr/bin/env bash
# Captures one theme version on a prepared test site (see README.md).
#
#   run.sh <site dir> <port> <theme dir> <out dir> [compare.mjs capture flags]
#
# Links <theme dir> as wp-content/themes/fluxwp, restarts the site's own server, empties the carts and captures.
# Needs KIT_SERVE (script that starts `php -S` for a site) or a server that is already running, WP_CLI, NODE_PATH, PW_CHROMIUM.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
site="$1"; port="$2"; theme="$3"; out="$4"; shift 4
wp="${WP_CLI:-wp}"
ln -sfn "$theme" "$site/wp-content/themes/fluxwp"
if [ -n "${KIT_SERVE:-}" ]; then
	# The workers of `php -S` outlive the parent and keep answering with the theme they have read: end every one of this site.
	for pid in $(lsof -nP -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null); do
		case "$(ps -o command= -p "$pid")" in *"$site"*) kill "$pid" 2>/dev/null || true ;; *) echo "port $port is used by another program ($pid)" >&2; exit 1 ;; esac
	done
	sleep 0.5
	"$KIT_SERVE" "$site" "$port"
fi
$wp --path="$site" eval '
	delete_metadata( "user", 0, "_woocommerce_persistent_cart_" . get_current_blog_id(), "", true );
	global $wpdb;
	$wpdb->query( "DELETE FROM {$wpdb->prefix}woocommerce_sessions" );
	delete_transient( "flx_asset_names" );
	echo wp_json_encode( get_option( "flxt_theme_urls" ), JSON_UNESCAPED_SLASHES );
' 2>/dev/null > "$site/urls.json"
# The server must send this theme, not an older copy it still has in memory: only 0.11+ prints split styles.
split=0; [ -f "$theme/inc/assets.php" ] && split=1
curl -fsSL "http://127.0.0.1:$port/" > "$site/.home.html"
sent=0; grep -q 'fluxwp-end-' "$site/.home.html" && sent=1
[ "$split" = "$sent" ] || { echo "the server sends another theme than $theme" >&2; exit 1; }
node "$here/compare.mjs" capture "http://127.0.0.1:$port" "$site/urls.json" "$out" "$@"
