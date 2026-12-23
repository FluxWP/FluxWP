---
"@fluxwp/modules": minor
---
Payments, Store and Ad conversions on ReUI: `pos`, `commerce` and `ads` use the parts of `@fluxwp/ui/reui`, `DataTable` and the shared `Chart`; no raw controls and no fixed colours are left. The large files are split into one file per tab. New shared blocks: `parts.tsx` (notices, titled cards, dialogs, side panels, row menu) and `menuSections.ts` (tabs that are wp-admin menu pages, with their own address, without mounting the screen again).
