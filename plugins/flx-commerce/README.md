<div align="center">

**English** · [Türkçe](README.tr.md)

<img src="docs/logo.svg" alt="Flux Commerce logo" width="120">

# Flux Commerce

**A sales dashboard, customers and a better checkout for any WooCommerce store.**<br>
Flux Commerce sits on top of WooCommerce and adds what a small shop checks every day: revenue and orders at a glance, the customers who keep coming back, a sales report you can read, and bank transfers that customers can pay and prove on the site. It works for any store; nothing in it is about donations.

[![Download flx-commerce.zip](https://img.shields.io/badge/Download-flx--commerce.zip-2ea44f?style=for-the-badge&logo=wordpress&logoColor=white)](https://updater.fluxwp.com/v1/download/flx-commerce/latest.zip)<br>
[All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-commerce-v0&expanded=true)

[![WordPress 6.4+](https://img.shields.io/badge/WordPress-6.4%2B-21759b?logo=wordpress&logoColor=white)](https://wordpress.org)
[![PHP 8.1+](https://img.shields.io/badge/PHP-8.1%2B-777bb4?logo=php&logoColor=white)](https://www.php.net)
[![GPL v2+](https://img.shields.io/badge/license-GPL--2.0--or--later-blue)](https://www.gnu.org/licenses/gpl-2.0.html)
![WooCommerce](https://img.shields.io/badge/WooCommerce-8.0%2B-ea580c)
![HPOS](https://img.shields.io/badge/HPOS-compatible-ea580c)
![UI](https://img.shields.io/badge/UI-English%20%7C%20Türkçe-e30a17)

[Features](#features) · [Screenshots](#screenshots) · [Installation](#installation) · [For developers](#for-developers) · [Roadmap](#roadmap)

<img src="docs/demo.gif" alt="Flux Commerce tour: the store overview with daily revenue, the customer list with segments, and the sales report" width="900">

</div>

---

## Why Flux Commerce?

WooCommerce's own analytics are powerful but slow to read and need background jobs. Turkish shops also live on bank transfers that end up as screenshots in WhatsApp. Flux Commerce covers both:

- 📊 **One screen for the day:** net revenue, orders, average order and customers, compared with the previous period.
- 🏦 **Bank transfer that closes itself:** an order-specific reference, copyable IBAN, receipt upload on the site, one-click "Confirm payment".
- 👥 **Customers, not just users:** guests and members per e-mail, with repeat buyers, top spenders and lapsed customers.
- 🚚 **Small nudges that sell:** a free-shipping bar and a leaner checkout.
- 🛒 **Feeds and messages:** a Google Merchant feed and WhatsApp notifications through Flux Mail.

## Features

### Overview
- Today / 7 / 30 / 90 days: net revenue, orders, average order, customers (new ones too) with change against the previous period.
- Daily revenue chart, best sellers, orders awaiting payment (with "receipt in"), low stock, payment methods. A "Store · today" widget on the Dashboard.

### Customers
- One row per e-mail for members and guests: orders, total spent, first and last order, phone (WhatsApp link), city, an inline note.
- Customer page: orders, payments, refunds and order notes on a timeline with filters, totals, addresses and most bought products. With Flux CRM it is the shared CRM person card with a Store section, so a person is the same record everywhere.
- Segments: New (30 days), Repeat buyers, Top 10% spenders, Lapsed (90 days). Search, sort, CSV export.
- Kept up to date on every order status change; older orders are scanned once in chunks of 100.

### Sales report
- Presets or any date range: net revenue, orders, items, average order, refunds, shipping income with change.
- Products, categories and payment methods; CSV with summary, daily rows and every breakdown.

### Bank transfer with receipt upload
- Order-specific reference (`{kod} {ad}` → `SP1042 Ayşe Yılmaz`), copy buttons for recipient, IBAN, amount and reference on the thank-you page and in My account.
- Receipt upload (PDF/JPG/PNG/WEBP/HEIC) into a protected folder; the admin gets an e-mail (and WhatsApp).
- "Confirm payment" on the order screen and as an order action; a Transfer column in the orders list; optional auto-cancel after N days.
- Classic and block checkout. Hides itself when Flux Donate's bank transfer is on.

### Subscriptions
- Monthly and/or yearly price on a simple product; period picker on the product page (with the yearly saving), "Subscribe".
- Renewal order before the period ends + reminder e-mail with bank details or a payment link; grace period, then the end.
- My account › Subscriptions (pay, cancel, turn back on) and Store › Subscriptions (monthly recurring revenue, overdue payments, actions).
- Events for other plugins: `flxcm_subscription_started` / `_renewed` / `_ended`. Automatic card charging is next.

### Cart and checkout
- Hide company and address line 2; no address for virtual-only carts (classic); order notes on/off; sticky "Place order" on mobile.
- Free-shipping bar in the cart, checkout and mini cart, updated live in the cart block. Threshold from the settings or WooCommerce's Free shipping method.

### Product feed and notifications
- Google Merchant RSS with variations, sale prices, stock, GTIN/MPN and categories at a keyed address.
- WhatsApp through Flux Mail: bank details and payment confirmation to the customer, receipt and new-order alerts to the admin.

## Screenshots

| Store overview | Customers and segments |
|---|---|
| <img src="docs/images/overview-en.jpg" alt="Store overview" width="440"> | <img src="docs/images/customers-en.jpg" alt="Customers and segments" width="440"> |
| **Sales report** | **Settings** |
| <img src="docs/images/report-en.jpg" alt="Sales report" width="440"> | <img src="docs/images/settings-en.jpg" alt="Settings" width="440"> |
| **Dark mode** | **Mobile** |
| <img src="docs/images/dark-en.jpg" alt="Dark mode" width="440"> | <img src="docs/images/mobile-en.jpg" alt="Mobile" width="260"> |
| **Customers on mobile** |   |
| <img src="docs/images/mobile-customers-en.jpg" alt="Customers on mobile" width="260"> |   |

## Installation

Requirements: WordPress 6.4+, PHP 8.1+. WooCommerce 8.0+. Optional: Flux Mail with a WhatsApp connection, Flux Admin.

**From a zip**

1. Download [flx-commerce.zip](https://updater.fluxwp.com/v1/download/flx-commerce/latest.zip) (always the newest version; older ones are under [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-commerce-v0&expanded=true)).
2. **Plugins › Add New › Upload Plugin**, choose the zip, then **Activate**.

**With FluxWP Panel** (recommended on our sites)

**FluxWP Panel › Packages** lists every FluxWP package; click **Install** next to *Flux Commerce*. Updates arrive the same way.

**First steps**

1. Open **Store** in the admin menu.
2. **Store › Customers › Rebuild** once to bring in older orders.
3. Turn on **WooCommerce › Settings › Payments › Bank transfer (with receipt upload)**; the IBAN comes from "Direct bank transfer" if left empty.
4. Pick checkout options, the free-shipping amount and the feed under **Store › Settings**.

Full setup notes (Turkish): [KURULUM.md](../../docs/flx-commerce/KURULUM.md) · API reference: [API.md](../../docs/flx-commerce/API.md) · Release notes: [CHANGELOG.md](CHANGELOG.md)

## For developers

- `FLXCM_Stats::summary( $from, $to )` returns the whole report as an array; `flxcm_count_order` filters orders out of the statistics.
- Hooks: `flxcm_bank_placed`, `flxcm_receipt_uploaded`, `flxcm_bank_confirmed`; REST `POST flx-commerce/v1/receipt`.
- Full list: [API.md](../../docs/flx-commerce/API.md).

## Roadmap

| | |
|---|---|
| ✅ | Overview, customers, sales report |
| ✅ | Bank transfer with receipt upload, checkout options, free-shipping bar |
| ✅ | Google Merchant feed, WhatsApp notifications |
| ✅ | Monthly / yearly subscriptions (renewal by bank transfer or payment link) |
| ⬜ | Automatic card charging for subscriptions |
| ⬜ | Abandoned cart reminders over WhatsApp and e-mail |
| ⬜ | Customer detail page with order timeline |
| ⬜ | Stock alerts and reorder list |

## License

Flux Commerce Released under the [GNU General Public License v2 or later](https://www.gnu.org/licenses/gpl-2.0.html).

Made by FluxWP.
