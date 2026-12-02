#!/usr/bin/env bash
# Live outside check of one or more sites: TLS, HTTP security headers, files that must not be public,
# WordPress user-name leaks / xmlrpc / install screen, GraphQL, and email DNS (SPF, DMARC, DKIM, CAA, MX).
# Read only (GET / HEAD / one harmless POST / DNS); it changes nothing and never tries to log in.
#
# Every FluxWP site runs the same checks on itself: Flux SEO › Site audit › "Live security check".
# This script is for checking any domain from your own machine.
#
#   bash scripts/live-check.sh example.com                     one site
#   bash scripts/live-check.sh example.com shop.example.org    several
#   bash scripts/live-check.sh $(cat my-sites.txt) > report.md
#   SCHEME=http bash scripts/live-check.sh localhost:8080       local test
#   CHECK_LANG=tr bash scripts/live-check.sh example.com        Turkish output (default: from $LANG)
#
# Needs: curl, openssl, dig (all ship with macOS; on Debian/Ubuntu: dnsutils). Output is Markdown.
set -u

if [ $# -eq 0 ]; then
  echo "usage: $0 domain [domain …]" >&2
  exit 2
fi
SCHEME="${SCHEME:-https}"
UA="Mozilla/5.0 (live-check)"
T=12
case "${CHECK_LANG:-${LANG:-en}}" in tr*) TR=1 ;; *) TR=0 ;; esac
L() { [ "$TR" = 1 ] && printf '%s' "$1" || printf '%s' "$2"; } # L "Türkçe" "English"

code()   { curl -s -o /dev/null -m "$T" -A "$UA" -w '%{http_code}' "$@" 2>/dev/null || echo 000; }
body()   { curl -s -m "$T" -A "$UA" "$@" 2>/dev/null | head -c 4000; }
head_of(){ curl -s -o /dev/null -m "$T" -A "$UA" -D - "$1" 2>/dev/null | tr -d '\r'; }
hdr()    { printf '%s\n' "$1" | awk -v k="$2" 'BEGIN{k=tolower(k)} { i=index($0,":"); if (i && tolower(substr($0,1,i-1))==k) { v=substr($0,i+1); sub(/^[ \t]+/,"",v); print v; exit } }'; }
row()    { printf '| %s | %s | %s |\n' "$1" "$2" "$3"; }
mark()   { case "$1" in ok) echo "✓" ;; warn) echo "⚠" ;; info) echo "·" ;; *) echo "✗" ;; esac; }

# "Feb  1 12:00:00 2027 GMT" (openssl notAfter) → Unix time, on both GNU and BSD date. 0 when unreadable.
cert_epoch() {
  local iso
  iso="$(printf '%s\n' "$1" | awk '{
    m = index("JanFebMarAprMayJunJulAugSepOctNovDec", $1); if (!m) exit
    printf "%04d-%02d-%02d %s", $4, (m + 2) / 3, $2, $3 }')"
  [ -z "$iso" ] && { echo 0; return; }
  date -u -d "$iso" +%s 2>/dev/null || date -j -u -f '%Y-%m-%d %H:%M:%S' "$iso" +%s 2>/dev/null || echo 0
}

echo "# $(L 'Canlı site dış kontrolü' 'Live site outside check')"
echo
echo "$(L 'Tarih' 'Date'): $(date -u '+%Y-%m-%d %H:%M UTC'). ✓ $(L 'iyi' 'good'), ⚠ $(L 'bakılmalı' 'needs a look'), ✗ $(L 'sorun' 'problem')."

for site in "$@"; do
  site="${site#*://}"; site="${site%%/*}"
  host="${site%%:*}"
  base="$SCHEME://$site"
  echo
  echo "## $site"
  echo
  echo "| $(L 'Kontrol' 'Check') | $(L 'Sonuç' 'Result') | $(L 'Ayrıntı' 'Detail') |"
  echo "|---|---|---|"

  home="$(code "$base/")"
  if [ "$home" = 000 ]; then row "$(L 'Erişim' 'Reach')" "$(mark bad)" "$(L 'yanıt yok' 'no answer')"; continue; fi
  row "$(L 'Ana sayfa' 'Home page')" "$(mark ok)" "HTTP $home"

  # --- TLS ---
  if [ "$SCHEME" = https ]; then
    pem="$(echo | openssl s_client -servername "$host" -connect "$site:443" 2>/dev/null)"
    verify="$(printf '%s\n' "$pem" | sed -n 's/^ *Verify return code: \([0-9]*\).*/\1/p' | head -1)"
    cert="$(printf '%s\n' "$pem" | openssl x509 -noout -enddate -issuer 2>/dev/null)"
    end="$(printf '%s\n' "$cert" | sed -n 's/^notAfter=//p')"
    iss="$(printf '%s\n' "$cert" | sed -n 's/^issuer=//p' | sed -n 's/.*O *= *\([^,]*\).*/\1/p')"
    if [ -n "$end" ]; then
      end_s="$(cert_epoch "$end")"
      if [ "$end_s" -gt 1000000000 ]; then
        days=$(( (end_s - $(date +%s)) / 86400 ))
        if [ "$days" -lt 0 ]; then m=bad; elif [ "$days" -lt 21 ]; then m=warn; else m=ok; fi
        [ -n "$verify" ] && [ "$verify" != 0 ] && m=bad
        row "$(L 'Sertifika' 'Certificate')" "$(mark $m)" "$days $(L 'gün kaldı' 'days left'), ${iss:-?}$([ -n "$verify" ] && [ "$verify" != 0 ] && printf ', %s %s' "$(L 'doğrulanamadı, kod' 'not verified, code')" "$verify")"
      else
        row "$(L 'Sertifika' 'Certificate')" "$(mark warn)" "$(L 'bitiş' 'expires'): $end, ${iss:-?}"
      fi
    else
      row "$(L 'Sertifika' 'Certificate')" "$(mark bad)" "$(L 'okunamadı' 'could not be read')"
    fi
    for v in tls1 tls1_1; do
      if echo | openssl s_client -"$v" -cipher 'DEFAULT@SECLEVEL=0' -servername "$host" -connect "$site:443" >/dev/null 2>&1; then
        row "$(L 'Eski TLS' 'Old TLS') ($v)" "$(mark warn)" "$(L 'kabul ediliyor, kapatılmalı' 'accepted, turn it off')"
      else
        row "$(L 'Eski TLS' 'Old TLS') ($v)" "$(mark ok)" "$(L 'kapalı' 'off')"
      fi
    done
    plain="$(curl -s -o /dev/null -m "$T" -A "$UA" -w '%{http_code} %{redirect_url}' "http://$site/" 2>/dev/null)"
    case "$plain" in 30*" https://"*) row "http → https" "$(mark ok)" "$plain" ;; *) row "http → https" "$(mark warn)" "${plain:-$(L 'yanıt yok' 'no answer')}" ;; esac
  fi

  # --- Headers ---
  H="$(head_of "$base/")"
  for h in strict-transport-security x-content-type-options referrer-policy permissions-policy; do
    v="$(hdr "$H" "$h")"
    [ -n "$v" ] && row "$h" "$(mark ok)" "\`${v:0:90}\`" || row "$h" "$(mark warn)" "$(L 'yok' 'missing')"
  done
  xfo="$(hdr "$H" x-frame-options)"; csp="$(hdr "$H" content-security-policy)"
  if [ -n "$xfo" ] || printf '%s' "$csp" | grep -qi 'frame-ancestors'; then
    row "$(L 'Çerçeveye alma koruması' 'Clickjacking protection')" "$(mark ok)" "\`${xfo:-CSP frame-ancestors}\`"
  else
    row "$(L 'Çerçeveye alma koruması' 'Clickjacking protection')" "$(mark warn)" "$(L 'X-Frame-Options / frame-ancestors yok' 'no X-Frame-Options / frame-ancestors')"
  fi
  [ -n "$csp" ] && row "content-security-policy" "$(mark ok)" "$(L 'var' 'present')" || row "content-security-policy" "$(mark warn)" "$(L 'yok (zorunlu değil)' 'missing (not required)')"
  for h in server x-powered-by; do
    v="$(hdr "$H" "$h")"
    case "$v" in *[0-9].[0-9]*) row "$h" "$(mark warn)" "$(L 'sürüm görünüyor' 'version visible'): \`$v\`" ;; '') : ;; *) row "$h" "$(mark ok)" "\`$v\`" ;; esac
  done
  ck="$(printf '%s\n' "$H" | grep -i '^set-cookie:' | grep -vi 'secure' | head -1)"
  [ -n "$ck" ] && row "$(L 'Çerezler' 'Cookies')" "$(mark warn)" "$(L 'Secure işareti olmayan çerez var' 'cookie without the Secure flag')"

  # --- Paths that must not be public: path → sign in the body ---
  while IFS='|' read -r p sign; do
    c="$(code "$base$p")"
    bad=0
    if [ "$c" = 200 ] && body "$base$p" | grep -qE "$sign"; then bad=1; fi
    [ "$bad" = 1 ] && row "\`$p\`" "$(mark bad)" "$(L 'HERKESE AÇIK' 'OPEN TO EVERYONE') (HTTP $c)" || row "\`$p\`" "$(mark ok)" "HTTP $c"
  done <<'PATHS'
/.git/config|\[core\]
/.env|^[A-Z_]{2,}=|DB_|PASSWORD|SECRET
/wp-config.php.bak|DB_NAME|DB_PASSWORD|AUTH_KEY
/wp-config.php~|DB_NAME|DB_PASSWORD|AUTH_KEY
/wp-config.php.save|DB_NAME|DB_PASSWORD|AUTH_KEY
/wp-content/debug.log|PHP (Warning|Notice|Fatal|Deprecated|Parse)
/error_log|PHP (Warning|Notice|Fatal|Deprecated|Parse)
/docker-compose.yaml|^ *services:
/docker-compose.yml|^ *services:
/.htaccess|Rewrite|<IfModule
/backup.sql|CREATE TABLE|INSERT INTO
PATHS
  for p in /wp-content/uploads/ /wp-content/plugins/; do
    c="$(code "$base$p")"
    if [ "$c" = 200 ] && body "$base$p" | grep -qiE '<title> *Index of|Directory listing'; then
      row "\`$p\`" "$(mark warn)" "$(L 'dizin listesi açık' 'directory listing is on')"
    else
      row "\`$p\`" "$(mark ok)" "HTTP $c"
    fi
  done

  # --- WordPress surface ---
  u="$(body "$base/wp-json/wp/v2/users" | grep -o '"slug":"[^"]*"' | head -1)"
  [ -n "$u" ] && row "$(L 'Kullanıcı listesi (REST)' 'User list (REST)')" "$(mark warn)" "$(L 'kullanıcı adları okunuyor' 'user names are readable'): \`$u\`" || row "$(L 'Kullanıcı listesi (REST)' 'User list (REST)')" "$(mark ok)" "HTTP $(code "$base/wp-json/wp/v2/users")"
  loc="$(curl -s -o /dev/null -m "$T" -A "$UA" -w '%{redirect_url}' "$base/?author=1" 2>/dev/null)"
  case "$loc" in */author/*) row "$(L 'Yazar taraması' 'Author scan') (?author=1)" "$(mark warn)" "\`$loc\`" ;; *) row "$(L 'Yazar taraması' 'Author scan') (?author=1)" "$(mark ok)" "$(L 'yönlenmiyor' 'does not redirect')" ;; esac
  x="$(body -X POST -H 'Content-Type: text/xml' --data '<?xml version="1.0"?><methodCall><methodName>system.listMethods</methodName></methodCall>' "$base/xmlrpc.php")"
  case "$x" in *methodResponse*) row "xmlrpc.php" "$(mark warn)" "$(L 'açık (parola deneme ve pingback yolu)' 'open (password guessing and pingback path)')" ;; *) row "xmlrpc.php" "$(mark ok)" "$(L 'kapalı' 'closed')" ;; esac
  if body "$base/wp-login.php" | grep -qE 'name="log"|id="loginform"'; then
    row "wp-login.php" "$(mark warn)" "$(L 'varsayılan adreste açık' 'open at the default address')"
  else
    row "wp-login.php" "$(mark ok)" "HTTP $(code "$base/wp-login.php")"
  fi
  if body "$base/wp-admin/install.php" | grep -qiE 'name="(weblog_title|user_name|language)"'; then
    row "$(L 'Kurulum ekranı' 'Install screen')" "$(mark bad)" "$(L 'KURULUM AÇIK: siteyi ilk gelen kurar' 'INSTALL SCREEN OPEN: anyone can take over the site')"
  else
    row "$(L 'Kurulum ekranı' 'Install screen')" "$(mark ok)" "HTTP $(code "$base/wp-admin/install.php")"
  fi
  if body "$base/readme.html" | grep -qi wordpress; then
    row "readme.html" "$(mark warn)" "$(L 'WordPress sürümü okunuyor' 'reveals the WordPress version')"
  else
    row "readme.html" "$(mark ok)" "HTTP $(code "$base/readme.html")"
  fi
  g="$(body -X POST -H 'Content-Type: application/json' --data '{"query":"{__schema{queryType{name}}}"}' "$base/graphql")"
  case "$g" in *'"queryType"'*) row "$(L 'GraphQL şema sorgusu' 'GraphQL schema query')" "$(mark warn)" "$(L 'girişsiz açık' 'open without login')" ;; *) row "$(L 'GraphQL şema sorgusu' 'GraphQL schema query')" "$(mark ok)" "$(L 'kapalı ya da yok' 'closed or not present')" ;; esac
  g="$(body -X POST -H 'Content-Type: application/json' --data '{"query":"{users{nodes{name slug}}}"}' "$base/graphql")"
  case "$g" in *'"slug":"'*) row "$(L 'GraphQL kullanıcı listesi' 'GraphQL user list')" "$(mark warn)" "$(L 'girişsiz kullanıcı adı dönüyor' 'returns user names without login')" ;; *) row "$(L 'GraphQL kullanıcı listesi' 'GraphQL user list')" "$(mark ok)" "$(L 'dönmüyor' 'does not return')" ;; esac

  # --- DNS / email, at the zone root (the first parent name with an SOA record) ---
  if command -v dig >/dev/null 2>&1; then
    root="$host"
    n="$host"
    while [ "${n#*.}" != "$n" ]; do
      if dig +short SOA "$n" | grep -q .; then root="$n"; break; fi
      n="${n#*.}"
    done
    spf="$(dig +short TXT "$root" | tr -d '"' | grep -i '^v=spf1' | head -1)"
    case "$spf" in
      '') row "SPF ($root)" "$(mark warn)" "$(L 'yok: alan adından sahte e-posta atılabilir' 'missing: anyone can send email in this name')" ;;
      *'+all'*|*'?all'*) row "SPF ($root)" "$(mark warn)" "$(L 'gevşek' 'loose'): \`$spf\`" ;;
      *) row "SPF ($root)" "$(mark ok)" "\`${spf:0:90}\`" ;;
    esac
    dm="$(dig +short TXT "_dmarc.$root" | tr -d '"' | grep -i '^v=DMARC1' | head -1)"
    case "$dm" in
      '') row "DMARC ($root)" "$(mark bad)" "$(L 'yok' 'missing')" ;;
      *'p=none'*) row "DMARC ($root)" "$(mark warn)" "$(L 'yalnız izleme' 'monitoring only') (p=none): \`${dm:0:70}\`" ;;
      *) row "DMARC ($root)" "$(mark ok)" "\`${dm:0:90}\`" ;;
    esac
    dk=""
    for s in default google selector1 selector2 hostingermail-a hostingermail1 k1 s1 mail dkim brevo resend zoho mandrill mxvault; do
      [ -n "$(dig +short TXT "$s._domainkey.$root")$(dig +short CNAME "$s._domainkey.$root")" ] && dk="$dk $s"
    done
    [ -n "$dk" ] && row "DKIM ($root)" "$(mark ok)" "$(L 'seçici' 'selector'):$dk" || row "DKIM ($root)" "$(mark warn)" "$(L 'bilinen seçicilerde bulunamadı (seçici adı farklı olabilir)' 'not found under the common selectors (the selector may differ)')"
    caa="$(dig +short CAA "$root" | head -2 | tr '\n' ' ')"
    [ -n "$caa" ] && row "CAA ($root)" "$(mark ok)" "\`$caa\`" || row "CAA ($root)" "$(mark warn)" "$(L 'yok (isteğe bağlı)' 'missing (optional)')"
    mx="$(dig +short MX "$root" | sort -n | head -2 | tr '\n' ' ')"
    if [ -n "$mx" ]; then
      row "MX ($root)" "$(mark ok)" "\`$mx\`"
    elif [ -z "$spf" ]; then
      row "MX ($root)" "$(mark warn)" "$(L 'yok: e-posta almıyor ve korunmuyor; göndermiyorsa SPF "v=spf1 -all" + DMARC p=reject yazılmalı' 'missing: no email and no protection; if it sends none, publish SPF "v=spf1 -all" + DMARC p=reject')"
    else
      row "MX ($root)" "$(mark info)" "$(L 'yok (alan adı e-posta almıyor)' 'none (the domain receives no email)')"
    fi
  else
    row "DNS" "$(mark warn)" "$(L 'dig yok, bakılamadı' 'dig not installed, skipped')"
  fi
done
