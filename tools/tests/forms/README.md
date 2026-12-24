# Forms on the site

What a visitor gets from Flux Forms: the HTML around the fields, the keyboard, several forms on one page. Run on a test site.

```bash
wp eval-file tools/tests/forms/pages.php --path=$SITE         # two forms and the pages below
wp eval-file tools/tests/forms/copies-test.php --path=$SITE   # ids of a copy, the finished page, requests
wp eval-file tools/tests/forms/mail-test.php --path=$SITE     # e-mails of a new site: a submission, a visitor's reply
PW_CHROMIUM=/path/to/chromium node tools/tests/forms/gates.mjs --url $URL [--only ids,keyboard] [--shots DIR]
```

| Page | What is on it |
|---|---|
| `/forms-one/`, `/forms-steps/` | a form with one step, a form with two steps and every common field |
| `/forms-one-twice/`, `/forms-twice/` | the same form twice |
| `/forms-both/` | two different forms |
| `/forms-heading/` | `[EMS_Form_Builder id=… heading=2]` |

| Gate (`--only`) | Rule |
|---|---|
| `overflow` | no sideways scrolling at 320, 390 and 1360 px |
| `ids` | every id once; labels and descriptions stay in their own form |
| `headings` | without the attribute the title is an H4; with it no level is skipped, in the answer too |
| `contrast` | 4.5:1 (3:1 for large words) for every word and placeholder of every step, light and dark |
| `badge` | the error monitor is there once and does not widen a 320 px page |
| `fields` | one country list per phone field, in the page's language and inside the screen; the last number written is sent; a wrong number or file says why and holds the form |
| `keyboard` | filled, checked, sent and thanked with the keyboard; the right form number, fields and file are sent and the other form stays as it was. The endpoint is a mock inside the browser |
