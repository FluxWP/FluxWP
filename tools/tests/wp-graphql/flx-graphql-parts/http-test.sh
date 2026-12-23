#!/usr/bin/env bash
# Parts of the schema over HTTP: requests of shipped operations register only what they need, and the query limits
# are for documents that people write. Needs the fixtures (X-Flxt-Parts).
# Usage: tools/tests/wp-graphql/flx-graphql-parts/http-test.sh <site_dir> <url>
set -uo pipefail
site="$1"; url="$2"
root="$(cd "$(dirname "$0")/../../../.." && pwd)"
WP="${WP_CLI:-wp} --allow-root --path=$site"
jar="$(mktemp)"; body="$(mktemp)"; hdr="$(mktemp)"
trap 'rm -f "$jar" "$body" "$hdr"' EXIT
pass=0; fail=0
ok()    { pass=$((pass+1)); echo "  ok   $1"; }
bad()   { fail=$((fail+1)); echo "  FAIL $1"; [ -n "${2:-}" ] && echo "       $(head -c 400 "$2")"; }
is()    { if [ "$1" = "$2" ]; then ok "$3"; else bad "$3: want \"$2\", got \"$1\""; fi; }
parts() { sed -n 's/^x-flxt-parts: *//Ip' "$hdr" | tr -d '\r'; }
clean() { if grep -q '"data":{' "$body" && ! grep -q '"errors":\[{' "$body"; then ok "$1"; else bad "$1" "$body"; fi; }
# id <package> <operation>: the id clients send.
id()    { php -r 'foreach ( json_decode( file_get_contents( $argv[1] ), true ) as $id => $doc ) { if ( preg_match( "/^(query|mutation) " . $argv[2] . "\\b/m", $doc ) ) { echo $id; } }' "$root/plugins/$1/graphql/persisted-queries.json" "$2"; }
speed="$(id flx-speed FlxSpeedConfig)"; seo="$(id flx-seo FlxSeoSettingsScreen)"
json='Content-Type: application/json'

echo "Schema parts over HTTP"
curl -s -c "$jar" -b 'wordpress_test_cookie=WP%20Cookie%20check' -o /dev/null -d 'log=admin&pwd=admin&testcookie=1' "$url/wp-login.php"
nonce="X-WP-Nonce: $(curl -s -b "$jar" "$url/wp-admin/admin-ajax.php?action=rest-nonce")"
# The lowest limit a site can set: a batch and a screen of settings are above it.
$WP option update flxgql_settings '{"query_mode":"admins","max_complexity":100}' --format=json >/dev/null 2>&1 || true

curl -s -b "$jar" -D "$hdr" -o "$body" -H "$nonce" "$url/graphql?queryId=$speed"
clean "one operation by queryId is answered"
is "$(parts)" "flx-speed" "with its package only"

curl -s -b "$jar" -D "$hdr" -o "$body" -X POST -H "$nonce" -H "$json" -d "[{\"queryId\":\"$speed\"},{\"queryId\":\"$seo\"}]" "$url/graphql"
clean "a batch above the complexity limit is answered: shipped operations are exempt"
is "$(parts)" "flx-seo flx-speed settings" "with the parts of all its operations"

curl -s -b "$jar" -D "$hdr" -o "$body" -X POST -H "$nonce" -H "$json" -d "[{\"queryId\":\"$speed\"},{\"query\":\"{ flxTestEcho(text:\\\"x\\\") }\"}]" "$url/graphql"
clean "a batch with another document is answered"
is "$(parts)" "everything" "with the complete schema"

long="$(for i in $(seq 1 60); do printf 'a%s: flxSpeedConfig { canManage } ' "$i"; done)"
curl -s -b "$jar" -D "$hdr" -o "$body" -X POST -H "$nonce" -H "$json" -d "{\"query\":\"{ $long }\"}" "$url/graphql"
grep -q '"errors":\[{' "$body" && ok "another document above the limit is refused" || bad "another document above the limit is refused" "$body"

# The document of a shipped operation instead of its id: the same parts, but the rules for documents apply.
doc="$(php -r 'echo json_encode( array( "query" => json_decode( file_get_contents( $argv[1] ), true )[ $argv[2] ] ) );' "$root/plugins/flx-speed/graphql/persisted-queries.json" "$speed")"
curl -s -b "$jar" -D "$hdr" -o "$body" -X POST -H "$nonce" -H "$json" -d "$doc" "$url/graphql"
clean "the document of a shipped operation is answered"
is "$(parts)" "flx-speed" "with its package only"

curl -s -D "$hdr" -o "$body" "$url/graphql?queryId=$speed"
grep -q 'UNAUTHENTICATED' "$body" && ok "a visitor is still refused" || bad "a visitor is still refused" "$body"
$WP option update flxgql_settings '{"query_mode":"strict"}' --format=json >/dev/null 2>&1 || true

echo "$pass passed, $fail failed"
[ "$fail" = 0 ]
