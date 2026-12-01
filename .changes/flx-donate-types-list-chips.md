---
"@fluxwp/modules": minor
"@fluxwp/graphql": minor
---
Donate types list: counted view tabs (All, Open, Closed, Archive), type thumbnail, price chips grouping options with the same price, an open / closed switch per row and archive / restore buttons. The type editor shows options as a table (one row per option, details on demand). New `FlxDonationTypeRow` fields `priceChips`, `imageUrl` and `openEnded`. Package-defined option fields (`flxb_option_fields`): a type-level value is the default for every option, options can override it (`ext` on `FlxDonationTypeForm`, options and save input). Currency column headers show code + symbol (`currencySymbols`); any WooCommerce currency can be enabled.
