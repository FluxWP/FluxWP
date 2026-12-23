# @fluxwp/render-web

## 0.3.0
- List, detail, form, settings, tabs, dashboard, questions and messages of the manifest screens are drawn with the shared ReUI parts (`@fluxwp/ui/reui`); the package's own buttons, dialog, menu, toast, card and statistics styles are gone, `styles.css` holds layout only and uses logical properties (right-to-left).
- Dates are picked in the shared calendar, colours in the shared colour field, yes/no fields are switches; lists with more than 12 options get a search box.
- The row menu works with the keyboard (menu key, arrows, Esc) and returns the focus to the row; a row opens with Enter, the row boxes have names, tabs follow the arrow keys.
- Fixed: the default values of a question form were sent only after its first edit. Fixed: a confirmation could open under the embedded web view on desktop. Fixed: statistics without a link looked disabled.

## 0.2.1
- Links inside sanitised HTML open outside the app.

## 0.2.0

- Liste, ayrıntı, form, sekme ve boş durum Flux Admin ölçülerinde: 10px düğme, 14px kart, 800 başlık, kesik çizgili boş durum. Renkler `--flux-*` token'larından gelir.
