# Theme: how it looks before and after

Proves that a change to the theme's CSS or JS does not change how pages look. Two versions of the theme are captured on
the same prepared site and compared: screenshots pixel by pixel, and the computed style of every element with its
`::before` and `::after`.

What is captured: every template, the shop from list to receipt, the account, sign-in, 404 and search, at 1360, 768 and
360 px, in light and dark, as a visitor and as a member; also the search window, the sign-in window, the open mini cart,
the open mobile menu and the cookie notice. The pages `siniflar-1…4` hold every class the theme's CSS had in 0.10
(`fixtures/classes-0.10.txt`), so a rule nobody uses on the sample pages is compared too.

## Run

Needs a WordPress test site with this repository's plugins and WooCommerce (never a live site), Playwright and Chrome.

```bash
export WP_CLI="wp" NODE_PATH=<folder with playwright> PW_CHROMIUM=<chrome> KIT_SERVE=<script: site dir, port → php -S>
wp --path=<site> --user=1 eval-file tools/tests/theme/seed.php           # sample content; once
git archive <old commit> themes/fluxwp | tar -x -C <old>
tools/tests/theme/run.sh <site> <port> <old>/themes/fluxwp /tmp/before
tools/tests/theme/run.sh <site> <port> "$PWD/themes/fluxwp" /tmp/after
node tools/tests/theme/compare.mjs diff /tmp/before /tmp/after --report=report.json
```

`--only=home,shop,state-login-open` limits both commands to some pages, `--fast` leaves the computed styles out, `--all`
writes every difference into the report. The exit code is 1 when anything differs.

With the brand plugins (their CSS builds on the theme's):

```bash
tools/tests/theme/brands.sh <site> <port> <folder with flx-preset-*> <old theme> <new theme> /tmp/brands licc likc …
```

## Reading the result

- A handful of pixels (under about 200, no style difference) is how Chrome draws letters at half pixels; two captures of
  the same version differ by the same amount.
- Custom properties are not compared: Chrome lists them in random order. What they do is.
- Closed windows (`dialog.flx-search-modal`, `dialog.flx-auth-modal`) are skipped: since 0.11 they are made when opened.
- `run.sh` ends every worker of the site's `php -S` before it starts the next one. An old worker keeps the old theme in
  its memory and answers with it, and then a comparison says "no difference" about nothing.
- A block centred with `auto` margins may change by 4 px at 1360 px when Chrome measured one of the two versions with the
  scroll bar and the other without; repeat the page to see whether it stays.

## Colours, header and footer

```bash
wp --path=<site> --user=1 eval-file tools/tests/theme/unit-test.php      # palette from the profile, contrast, choice of parts
KIT_WP=wp SITE=<site> node tools/tests/theme/site-parts.mjs <url> <screenshot dir>
```

`site-parts.mjs` needs the pages of `tools/tests/sections/showcase.php`. It puts every header and footer pattern on the
site (also on dark tones) and uses them as a visitor would: phone menu, submenus, keyboard, sticky header, widths from
320 to 1920 px, readable words; then the gallery, the quotes and the row of logos. At the end the theme's own header and
footer are back. The section types themselves (`themes/fluxwp/sections` too) are measured by the gates in
`tools/tests/sections/`; run those with the theme's own header, the keyboard and click gates count on it.
