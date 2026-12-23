---
"@fluxwp/modules": minor
---
Donate: every screen is built from the shared ReUI parts (`Section`, `Field`, `DataTable` + `ListFilters`, `Dialog` / `Sheet`, `Stat`, `SaveBar`); the donation table fits the page, rows open the side panel, forms warn about unsaved changes, and settings tabs keep unsaved text. `donate.css` only lays things out.
Shared parts: `FormSheet` takes `actions` (icon buttons next to close), `FileDrop` takes `hint`, `icon` and `onFiles`.
WhatsApp: the conversation screen uses the shared ReUI parts and one stylesheet (`flxc.css`); bubble, background and green tones are named variables on `#flxc-app`. Reply, reactions, delete for everyone and the receipt check are back in the message menu.
Chat assistant, settings and reports: local `Field`, `SaveBar`, `Note`, `Block`, `Bar` and dialog copies are gone.
Shared parts: `NoticeBar` / `Note` take `kind: 'info'`; a card title no longer shrinks to one letter per line next to wide actions on a phone.
Certificates: lists are `DataTable` + `ListFilters`, local `Section`, `Modal`, `Menu`, `Field` copies are gone, the screen no longer needs a stylesheet from the plugin.
