#!/usr/bin/env bash
# README.md'deki paket tablosunu yeniden yazar (<!-- paketler:start --> … <!-- paketler:end -->).
# Kullanım: bin/readme-table.sh [README.md]
# Sürüm numarası yazılmaz: "İndir" hep en yeni zip'e, "Sürümler" paketin GitHub release'lerine gider; tablo
# release'lerde eskimez. Paket eklenince / kaldırılınca ya da açıklaması değişince çalıştırın (release workflow'u da çağırır).
set -euo pipefail

readme="${1:-README.md}"
# Dil: 2. argüman ya da dosya adı (*.tr.md -> tr, diğerleri en).
lang="${2:-}"; if [ -z "$lang" ]; then case "$readme" in *.tr.md) lang=tr;; *) lang=en;; esac; fi
repo="FluxWP/FluxWP"
base="https://github.com/$repo/releases"
updater="https://updater.fluxwp.com/v1/download"

rows=""
cells=()
for dir in plugins/*/ themes/*/; do
  dir="${dir%/}"
  [ -d "$dir" ] || continue
  eval "$(bin/package-info.sh "$dir")"

  name="${NAME:-$SLUG}"
  if [ "$lang" = en ]; then
    if [ "$TYPE" = theme ]; then kind="Theme"; else kind="Plugin"; fi
    en_name="$(awk -F'\t' -v s="$SLUG" '$1==s{print $2; exit}' bin/readme-desc.en.tsv 2>/dev/null || true)"
    [ -n "$en_name" ] && name="$en_name"
    desc="$(awk -F'\t' -v s="$SLUG" '$1==s{print $3; exit}' bin/readme-desc.en.tsv 2>/dev/null || true)"
    link="$dir"
  else
    if [ "$TYPE" = theme ]; then kind="Tema"; else kind="Eklenti"; fi
    desc="$(awk -F'\t' -v s="$SLUG" '$1==s{print $2; exit}' bin/readme-desc.tsv 2>/dev/null || true)"
    link="$dir"; [ -f "$dir/README.tr.md" ] && link="$dir/README.tr.md"
  fi
  if [ -z "$desc" ]; then
    desc="$(head -c 8192 "$MAIN" | tr -d '\r' | grep -m1 -E '^[[:space:]/*#@]*Description:' | sed -E 's/^[[:space:]/*#@]*Description:[[:space:]]*//; s/([.!?])[[:space:]].*/\1/' || true)"
  fi
  desc="${desc//|/\\|}"

  # GitHub'ın release araması "<slug>-v<ana sürüm>" ile yalnız bu paketi bulur; "<slug>" tek başına başka paketleri de getirir.
  dl="[**$SLUG.zip**]($updater/$SLUG/latest.zip)"
  if [ "$lang" = en ]; then all="All versions"; else all="Tüm sürümler"; fi
  all="[$all]($base?q=$SLUG-v${VERSION%%.*}&expanded=true)"
  # Galeri: paketin README'si ve küçük GIF'i (docs/thumb.gif) varsa üstteki galeride gösterilir.
  # 4 sütun: Ad | GIF | Ad | GIF (satır başına 2 paket).
  if [ -f "$dir/README.md" ]; then
    if [ -f "$dir/docs/thumb.gif" ]; then
      cells+=("<td width=\"18%\"><a href=\"$link\"><b>$name</b></a></td><td align=\"center\" width=\"32%\"><a href=\"$link\"><img src=\"$dir/docs/thumb.gif\" width=\"260\" alt=\"$name\"></a></td>")
    fi
  fi
  name="[$name]($link)"
  rows+="| $name | $dl | $desc | $kind | $all |"$'\n'
done

gallery=""
if [ ${#cells[@]} -gt 0 ]; then
  if [ "$lang" = en ]; then h1="Package"; h2="Preview"; else h1="Paket"; h2="Tanıtım"; fi
  gallery="<table><tr><th>$h1</th><th>$h2</th><th>$h1</th><th>$h2</th></tr>"
  for i in "${!cells[@]}"; do
    [ $((i % 2)) -eq 0 ] && gallery+="<tr>"
    gallery+="${cells[$i]}"
    [ $((i % 2)) -eq 1 ] && gallery+="</tr>"
  done
  [ $((${#cells[@]} % 2)) -ne 0 ] && gallery+="<td></td><td></td></tr>"
  gallery+="</table>"$'\n\n'
fi

if [ "$lang" = en ]; then
table="Every download link gives the newest version; no key or account needed. Install the zip under **Plugins › Add New › Upload Plugin** (the theme under **Appearance › Themes**).

| Package | Download | Description | Type | Versions |
|---|---|---|---|---|
${rows}
${gallery}"
else
table="İndirme linkleri hep en yeni sürümü verir; anahtar ya da hesap gerekmez. Zip'i **Eklentiler › Yeni ekle › Eklenti yükle** ile kurun (temayı **Görünüm › Temalar**'dan).

| Paket | İndir | Açıklama | Tür | Sürümler |
|---|---|---|---|---|
${rows}
${gallery}"
fi

python3 - "$readme" "$table" <<'PY'
import sys, re
path, table = sys.argv[1], sys.argv[2].rstrip("\n")
s = open(path, encoding="utf-8").read()
start, end = "<!-- paketler:start -->", "<!-- paketler:end -->"
block = f"{start}\n{table}\n{end}"
if start in s and end in s:
    s = re.sub(re.escape(start) + r".*?" + re.escape(end), lambda m: block, s, count=1, flags=re.S)
else:
    # İlk "## " başlığından önce ekle.
    i = s.find("\n## ")
    section = f"\n## Paketler ve son sürümler\n\n{block}\n"
    s = s + section if i < 0 else s[:i] + "\n" + section + s[i:]
open(path, "w", encoding="utf-8").write(s)
PY
