# Admin theme audit

Measures the colours of wp-admin in every interaction state: 9 WordPress colour schemes, 5 Flux accents, light and dark. Exit code 1 when anything is wrong, 2 for wrong arguments.

Run it against a disposable WordPress with Flux Admin and the plugins to inspect. It logs in, opens pages and changes the `flxa_settings` option while it runs (restored at the end); it never submits a form. Outside network is blocked.

```bash
export WP_ADMIN_USER=admin WP_ADMIN_PASSWORD='fixture-password'   # default: admin / admin
export WP_CLI=/path/to/wp PW_CHROMIUM=/path/to/chromium           # optional
node tools/tests/admin-theme/audit.mjs --url http://127.0.0.1:8903 --path /absolute/wordpress/root --out /tmp/admin-theme
```

| Option | Meaning |
|---|---|
| `--only menu,mouse,flux,core` | menu and admin bar (open, folded, 800 px, 390 px, flyout, app mode); the same menu under a real mouse; Flux screens; WordPress screens |
| `--accents '#1F2937,#FDE047'` | accents to try |
| `--schemes fresh,modern` / `--page-schemes fresh` | colour schemes for the menu / for the pages |
| `--modes light,dark` | |
| `--pages text,text` / `--skip text` | only / not the pages whose address contains the text |
| `--jobs 6` | pages open at once |
| `--rtl` | uses the RTL scheme files; switch the site or user language first |
| `--theme-off` | Flux Admin's look switched off |
| `--strict` | fail on the screens in `known.json` too |
| `--out DIR` | full list as `admin-theme.json` |

What it reports:

| Kind | Rule |
|---|---|
| `contrast` | text 4.5:1; large or bold text and icons 3:1; disabled controls 2:1 |
| `black` | a coloured or light control turns near-black under the pointer |
| `jump` | the background moves more than 0.2 in OKLab lightness on hover or press |
| `focus` | no visible keyboard focus (3:1 against its surroundings) |
| `shift` | the control changes size on hover |
| `slow` | a colour takes more than 200 ms |
| `lost` | dark mode repainted a button filled with a light accent |

`known.json` lists screens another branch is rewriting. Their findings are printed apart and do not fail the run; delete the entry when that branch lands.

How it works: `measure.js` runs in the page. It makes every `:hover`, `:focus`, `:focus-visible`, `:focus-within` and `:active` rule also match a class, puts the class on each control and reads computed colours, so specificity stays real and one pass covers thousands of controls. `--only mouse` checks the same with a real pointer.
