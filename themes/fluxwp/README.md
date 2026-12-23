<div align="center">

**English** · [Türkçe](README.tr.md)

# FluxWP

[![Download fluxwp.zip](https://img.shields.io/badge/Download-fluxwp.zip-2ea44f?style=for-the-badge&logo=wordpress&logoColor=white)](https://updater.fluxwp.com/v1/download/fluxwp/latest.zip)<br>
[All versions](https://github.com/FluxWP/FluxWP/releases?q=fluxwp-v3&expanded=true)

**A simple, fast WooCommerce block theme. Every part of it (hero, header, footer, home page) is a block pattern or template part, so presets can turn it into a completely different site.**

![FluxWP](screenshot.jpg)

</div>

## What you get

- Clean store layout: header with page menu, search, account and cart; hero; feature cards; latest products; blog posts; footer with shop links.
- A few neutral demo items (four products, a welcome post, About and Contact pages) that you can add from **Theme Settings › Presets** with the *FluxWP: demo store* preset.
- Site type in **Appearance › Theme Settings**: *Shop* (default) or *Donation* (cart and account wording switch to donations).
- Link placeholders `#wc-shop`, `#wc-cart`, `#wc-checkout`, `#wc-account` resolve to WooCommerce pages.
- The `[products]` shortcode works inside templates and patterns.
- Dark mode, cookie banner, system check, Turkish and English.

## Coming soon

Choose **Appearance › Theme Settings › Site visibility › Coming soon: entire site** to show a branded holding page on public pages, searches, missing URLs and feeds. Administrators and shop managers can still work. Signed-in customers see the holding page. Title, message and an optional public contact email are editable; empty copy uses native English/Turkish translations. The page follows the site logo, palette and dark-mode preference and sends HTTP 503, Retry-After, noindex and no-store headers.

**Live / follow WooCommerce** restores the normal theme gate. WooCommerce keeps its own visibility scope: *store pages only* leaves other pages visible. Its restricted pages use the shared design and its private preview links still work. Admin, login, REST/AJAX and payment callbacks keep their normal handlers; this is a frontend holding page, not a replacement for access controls or private media storage. Saving visibility/content clears supported page caches.

## Header, footer and pages of sections

With Flux Blocks 0.6 or newer, **Site Editor › Patterns › Header / Footer** has ready layouts: header *classic*, *logo in the middle*, *contact bar and menu* and *transparent*; footer *columns*, *simple* and *wide*. Texts and contact details come from the organisation profile, menus from WordPress. A site keeps its own header and footer until you replace them, and falls back to the theme's own ones when Flux Blocks is off. The transparent header lies on the first section only when its words stay readable there.

A page made of `flx/section` blocks opens in the full-width template and always has exactly one H1.

## Colours, styles and scripts

- Colours in the organisation profile become the site's palette, with at least 4.5:1 contrast. Anything chosen by hand in **Styles** wins. Switch it off with the filter `flx_brand_palette`.
- CSS is written in `assets/css/parts/*.css` and JS in `assets/js/*.js`; `python3 tools/css.py` builds what pages load (`--check` for CI). A page gets `base` and the parts whose class names occur in its HTML. Rules are explained at the top of `tools/css.py` and `inc/assets.php`.
- `tools/tests/theme` compares how pages look before and after a change.

## Presets

With [FluxWP Panel](../../plugins/flx-setup) active, **Appearance › Theme Settings › Presets** applies a preset (`flx-preset/1`): profile, settings, templates, header, footer, patterns, pages, products and menus. A preset can rebuild the whole site, for example a preset from [FluxWP Extras](https://github.com/FluxWP/wp-extras) turns this theme into an association site. Your own edits are never overwritten by preset updates.

Filters for preset plugins: `flx_presets`, `flx_img_dirs`, `flx_i18n_domains`, `flx_logo_files`, `flx_search_placeholder`, `flx_search_chips`, `flx_account_cta`, `flx_wc_hero`, `flx_wc_icons`, `flx_wc_endpoint_meta`, `flx_phone_nudge_text`, `flx_phone_hint_text`, `flx_tasi_sources`.

## Moving from another FluxWP theme

On switch, templates, template parts, global styles, theme mods and custom CSS saved in the Site Editor are copied from the old theme (`flx_tasi_sources`). Existing records are kept. The button **Theme Settings › Move from the old theme** runs it again.

## Requirements

WordPress 6.6+, PHP 8.1+, WooCommerce, FluxWP Panel (the setup wizard installs it with the theme).

Manage the background pattern and news introduction through Theme Settings or preset fields `flx_ayarlar.decoration_pattern` (`dots`, `leaves`, `none`) and `news_intro`. The default pattern is neutral dots.
