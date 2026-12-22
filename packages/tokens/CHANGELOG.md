# @fluxwp/tokens

## 0.5.0
- Interaction tones (hover, pressed, selected, focus, text-safe accent, danger) in `tones.ts`. They follow Flux Admin (`--flxa-*`) and fall back to values computed from the brand colour.
- `toCssVars(mode, brand, panel)`: screens wear the panel's own surfaces (background, card, borders, text) through `--flxa-*`; `panel: false` writes the plain palette for a screen whose light / dark switch differs from the panel.

## 0.4.1
- npm: README with install and usage, description and keywords.

## 0.4.0

- Varsayılan palet Flux Admin antrasit + bej (açık `#F3F2EF` / koyu `#101114`). Yazı tipi Figtree; başlık ailesi ayrı.
- Site `config.theme.font` yalnız izinli yüzleri (Figtree, Nunito, Nunito Sans, Inter, System) uygular.
