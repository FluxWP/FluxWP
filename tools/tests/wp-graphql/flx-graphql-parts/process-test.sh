#!/usr/bin/env bash
# Every operation the packages ship runs with only the parts of the schema it lists (persisted-needs.json).
# A PHP process builds one schema, so each set of parts gets its own process (fits.php).
# foreign.php: types of a package without a list, which may refer to parts that are not there.
# Usage: tools/tests/wp-graphql/flx-graphql-parts/process-test.sh <site_dir>
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
WP="${WP_CLI:-wp} --allow-root --path=$1"
fail=0; n=0

echo "Shipped operations and their parts of the schema"
sets="$(FLXT_PARTS='' $WP eval-file "$here/fits.php")" || exit 1
while IFS= read -r set; do
  [ -n "$set" ] || continue
  n=$((n + 1))
  FLXT_PARTS="$set" $WP eval-file "$here/fits.php" < /dev/null || fail=1
done <<< "$sets"
[ "$n" -gt 0 ] || { echo "  FAIL no operations found"; fail=1; }
echo "A package without a list"
$WP eval-file "$here/foreign.php" < /dev/null || fail=1
exit "$fail"
