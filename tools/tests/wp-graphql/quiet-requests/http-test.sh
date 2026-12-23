#!/usr/bin/env bash
# Opening a page changes nothing: once a site is warm, a plain request of a public page, the login page, an admin
# screen, admin-ajax, REST or GraphQL writes nothing to the database, and reads its options together
# (tools/brand/flx-brand/options.php) instead of one query each. Both once cost every request of every site.
# Usage: tools/tests/wp-graphql/quiet-requests/http-test.sh <site_dir> <url>
set -uo pipefail
site="$1"; url="$2"
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../../.." && pwd)"
mu="$site/wp-content/mu-plugins/flxt-quiet.php"; log="$site/wp-content/flxt-quiet.log"
jar="$(mktemp)"
trap 'rm -f "$jar" "$mu" "$log"' EXIT
mkdir -p "$(dirname "$mu")"
cp "$here/log.php" "$mu"
pass=0; fail=0

id="$(php -r 'foreach ( json_decode( file_get_contents( $argv[1] ), true ) as $id => $doc ) { if ( preg_match( "/^query FlxSpeedConfig\\b/m", $doc ) ) { echo $id; } }' "$root/plugins/flx-speed/graphql/persisted-queries.json")"
curl -s -c "$jar" -b 'wordpress_test_cookie=WP%20Cookie%20check' -o /dev/null -d 'log=admin&pwd=admin&testcookie=1' "$url/wp-login.php"
# The first admin page of a new site activates the SQLite plugin, which starts the option lists again.
curl -s -b "$jar" -o /dev/null "$url/wp-admin/index.php"
# Lists of the tests before this one belong to another set of plugins. Such an old list stays in use and only a third
# of the requests, picked at random, checks it, so a measured request could still be one of those: start without lists.
curl -s -o /dev/null -H 'X-Flxt-Forget: 1' "$url/wp-json/"
nonce="X-WP-Nonce: $(curl -s -b "$jar" "$url/wp-admin/admin-ajax.php?action=rest-nonce")"

# check <name> <most single option reads> <curl arguments…>
check() {
  local name="$1" most="$2" i out; shift 2
  # The option list is learned from six requests of a kind; jobs that run once a day or hour are done by then.
  for i in 1 2 3 4 5 6 7 8; do curl -s -o /dev/null "$@"; done
  # A job may be due in the very request that is measured: the best of three counts.
  for i in 1 2 3; do
    rm -f "$log"
    curl -s -o /dev/null -H 'X-Flxt-Quiet: 1' "$@"
    out="$(php "$here/log.php" "$log" "$most")" && break
  done
  if [ -z "$out" ]; then pass=$((pass+1)); echo "  ok   $name"; else fail=$((fail+1)); echo "  FAIL $name"; echo "$out" | sed 's/^/       /'; fi
}

echo "Quiet requests"
check "public page" 12 "$url/"
check "login page" 12 "$url/wp-login.php"
check "REST" 12 "$url/wp-json/"
check "GraphQL" 12 -b "$jar" -H "$nonce" "$url/graphql?queryId=$id"
check "admin-ajax" 12 -b "$jar" "$url/wp-admin/admin-ajax.php?action=rest-nonce"
check "dashboard" 20 -b "$jar" "$url/wp-admin/index.php"
check "Flux screen" 20 -b "$jar" "$url/wp-admin/options-general.php?page=flx-graphql"

echo "$pass passed, $fail failed"
[ "$fail" = 0 ]
