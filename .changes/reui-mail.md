---
"@fluxwp/modules": minor
---
Mail, Mailbox, Forms, CRM, Analytics and SEO: every screen uses the shared ReUI parts (`@fluxwp/ui/reui`, `parts.tsx`), `DataTable` and `Chart`; no raw controls and no fixed colours are left. `mail/flxi.css`, `mail/reui.css`, `mail/delivery.css` and `crm/reui.css` are gone: each module keeps one stylesheet for layout. The mail connections screen is split into `mail/connections/`. Percent values follow the language of the panel. Every text of the mail connections screen is translated, and broken machine translations in Mail, CRM and Analytics are corrected.
