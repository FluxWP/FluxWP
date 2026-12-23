# Flux Payment

[![Download flx-payment.zip](https://img.shields.io/badge/Download-flx--payment.zip-2ea44f?style=for-the-badge&logo=wordpress&logoColor=white)](https://updater.fluxwp.com/v1/download/flx-payment/latest.zip)<br>
[All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-payment-v1&expanded=true)

Every payment of the site in one place, and one virtual POS for WooCommerce. Flux Payment takes the place of Flux POS
(same settings, accounts and transactions; the old plugin is only deactivated).

- **Accounts:** bank accounts (IBAN, unique), cash in each person's hand per currency, gold (grams), virtual POS
  accounts and others; owner = the site, an organization / partner (Flux Donate) or a staff member. WooCommerce bank
  transfer accounts, Flux POS accounts and staff IBANs (Flux Roles) come in by themselves.
- **Excel:** download every account, download a template, upload a filled file: every row is checked first (valid and
  unique IBAN, staff member found, organization matched by name or made) and nothing is written until you confirm.
- **Account types:** add your own (silver, cheque, crypto…) with a unit code and an IBAN rule; switch any type off, built-ins included.
- **Moves:** income, expenses and transfers between accounts; every move has a unique reference (PAY-000123) and a
  bank transaction number can be used once. Balance = opening + confirmed money in − confirmed money out. Paid
  WooCommerce orders and Flux Donate donations are written to the right account by themselves, refunds come off as
  expenses. Cash given to a member of the Accounting role is marked "handed to accounting". Other plugins write with
  `flxpay_record_move()`.
- **Matching:** each incoming payment is compared with open, unpaid donations and orders (amount, name, order number
  in the description, date; money from a staff member's own IBAN goes to that staff member's records first). When the
  rules are not sure, AI picks (Flux AI). Suggestions are drafts: merge, reject or ask the staff member. Other plugins
  add their open records with the `flxpay_match_candidates` filter.
- **Receipts:** receipts sent on WhatsApp or the site are kept in one register; the same receipt sent again is marked,
  one with the bank number of a move is tied to it.
- **Bank statements:** upload the file from internet banking (xls, xlsx, CSV); Ziraat, Yapı Kredi, Garanti BBVA, İş
  Bankası, Türkiye Finans, VakıfBank and Albaraka layouts are recognized. Sender and FAST/EFT reference are read from
  the description, lines already written are skipped, incoming money goes to Matching.
- Direct bank integrations come next.

Virtual POS: Turkish banks and payment institutions in one place, with our own card
form (classic and block checkout), 3D Secure, test mode, installments, refunds from the site and transaction logs.

- **Banks:** Nestpay/EST (Akbank, İş Bankası, Halkbank, TEB, Ziraat, ING, Şekerbank, QNB, Anadolubank, Türkiye Finans,
  Alternatif Bank), Garanti BBVA + Garanti Pay, Akbank new POS, Yapı Kredi (Posnet), Albaraka, Vakıfbank and Ziraat
  Katılım (PayFlex), QNB (PayFor), Denizbank (InterPOS), Kuveyt Türk, Vakıf Katılım, İş Bankası GiroGate.
- **Stripe:** Payment Element card fields on the checkout page (classic and block), Apple Pay / Google Pay, 3D Secure,
  signed webhooks, full and partial refunds, 40 currencies, saved cards for monthly donations (`flxpos_charge_saved()`).
- **Payment institutions:** iyzico, PayTR, Param, Craftgate, Moka United, Tosla, Tami, Paynkolay, EsnekPOS, Payten
  (Paratika, VakıfPayS, ZiraatPay), Sipay, QNBpay, Vepara, Paybull, Halk Ödeme, Shopier, Mollie, Papara.
- 3D Pay, 3D Model, hosted payment page, iFrame and wallet models. The bank's return is never trusted: the hash is
  verified or the payment is queried from the server, amount and reference must match.
- One "Pay by card" method picks the account by currency; wallets are separate methods. Installments by card BIN.
- The order's Refund button refunds or (same day, full amount) cancels at the provider.
- **Payment methods** tab: what every WooCommerce payment plugin on the site can do, one card method rule, checkout
  block fallback for redirect plugins, theme payment logos. EsnekPOS official module is run safely through Flux POS.
- **Bank transfers:** upload the internet banking statement (.xls, .xlsx, .csv); incoming amounts are matched with
  waiting orders and donations by amount, order number / donation code and name. The same statement is never stored twice.
- The 3D page can be shown as a redirect, a popup or a frame inside the site.
- Keys are stored encrypted; card data never touches the database.
- PHP API for other plugins: `flxpos_charge()`, `flxpos_refund()`, `flxpos_txn_settled`.
  See [docs/flx-payment/API.md](../../docs/flx-payment/API.md).

> Drivers are written from the providers' published protocol documents and have not all been run against live
> sandboxes yet. Test each account with a test card before going live.

## Credits

The Stripe driver adapts webhook signature verification, the zero/three-decimal currency lists and card error
messages from [WooCommerce Stripe Payment Gateway](https://github.com/woocommerce/woocommerce-gateway-stripe)
(GPLv3). Those files (`includes/drivers/class-flxpos-driver-stripe.php`, `includes/class-flxpos-stripe.php`,
`assets/stripe.js`) are GPL-3.0-or-later, so the package as a whole is distributed under GPLv3.

Türkçe: [README.tr.md](README.tr.md)
