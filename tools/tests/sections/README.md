# Page sections: showcase and tests

For `plugins/flx-blocks/sections` (docs: `docs/flx-blocks/SECTIONS.md`). Everything runs against a disposable WordPress with the plugins of this repository, e.g. the site `tools/tests/wp-graphql/site.sh` makes. The showcase writes demo content; never run it on a site somebody uses.

```sh
SITE=/absolute/wordpress URL=http://127.0.0.1:8906

wp eval-file tools/tests/sections/engine-test.php  --path=$SITE   # registry, schema, cleaning, tones, drawing, outline
wp eval-file tools/tests/sections/service-test.php --path=$SITE   # read, patch, preview, REST, MCP
wp eval-file tools/tests/sections/access-test.php  --path=$SITE   # contributor / author / stranger with hostile data
wp eval-file tools/tests/sections/readers-test.php --path=$SITE --skip-plugins=flx-ai   # Flux SEO, chat bot, Flux Lang

wp eval-file tools/tests/sections/showcase.php --path=$SITE       # makes the pages below
PW_CHROMIUM=/path/to/chromium node tools/tests/sections/gates.mjs --url $URL [--only contrast,touch] [--shots DIR]
```

| Page | What is on it |
|---|---|
| `/sections-showcase/` | every type × look × tone, with pictures, a video, a form, a page of the site |
| `/sections-<type>/` | every look of one type |
| `/sections-home/` | a home page of eight sections |
| `/sections-long/` | every text at its limit, with long German words |
| `/sections-bare/` | only what the schema requires: no pictures, no links, one item |
| `/sections-rtl/` | Arabic words (the test turns the page to `dir="rtl"`) |
| `/sections-attack/` | hostile attributes written straight to the database |

| Gate (`--only`) | Rule |
|---|---|
| `size` | `_base.css` 5 KB, a type's CSS 2.5 KB, a script 3 KB, editor bundle 60 KB |
| `overflow` | no sideways scrolling and no cut words at 320, 390, 768, 1024, 1360, 1920 px, right to left too |
| `html` | one H1, no heading level skipped, alt and size on pictures, ids, names, nesting, 54ch lines, no script errors |
| `styles` | a type looks the same alone and beside every other type (no stylesheet reaches into another section) |
| `touch` | controls of 44 px at 390 px; a link inside a sentence is exempt |
| `contrast` | 4.5:1 (3:1 for large words), light and dark, 1360 and 390 px. Words on a picture are measured on a screenshot without the letters |
| `motion` | layout shift under 0.02, transitions of 200 ms at most, nothing moves by itself with reduced motion |
| `keyboard` | every control is reached, has a focus ring and is on screen |
| `clicks` | questions, slider, video and map (no request before the click), copy button |
| `nojs` | everything is there without scripts |
| `attack` | no script runs, no `on…` attribute, no `javascript:` address, no foreign frame |

A form is drawn by Flux Forms: the size of its controls and its transitions are its own, everything else counts. Its own tests are in `tools/tests/forms/`.
