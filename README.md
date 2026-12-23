<div align="center">

**English** · [Türkçe](README.tr.md)

<img src="plugins/flx-admin/assets/brand-icon.svg" alt="FluxWP Suite" width="96">

# FluxWP Suite

### All-in-one WordPress solutions for nonprofits and online stores

Donations, e-commerce, communication, AI, analytics and team tools: 29 plugins and a block theme that share one design, one AI budget and one update server, so a single WordPress site can run the whole organisation.

[![Download FluxWP Panel](https://img.shields.io/badge/Download-FluxWP%20Panel-2ea44f?style=for-the-badge&logo=wordpress&logoColor=white)](https://updater.fluxwp.com/v1/download/flx-setup/latest.zip)

**One plugin installs the rest:** upload it under **Plugins › Add New › Upload Plugin**, sign in with FluxWP, pick what you need.<br>
Want a single plugin? Every package has its own zip in the [download table](#packages-and-downloads).

[![WordPress 6.6+](https://img.shields.io/badge/WordPress-6.6%2B-21759b?logo=wordpress&logoColor=white)](https://wordpress.org) [![PHP 8.1+](https://img.shields.io/badge/PHP-8.1%2B-777bb4?logo=php&logoColor=white)](https://www.php.net) [![WooCommerce](https://img.shields.io/badge/WooCommerce-ready-7f54b3?logo=woocommerce&logoColor=white)](https://woocommerce.com) ![MCP](https://img.shields.io/badge/AI-MCP%20ready-7d64ff) ![Packages](https://img.shields.io/badge/packages-29%20plugins%20%C2%B7%201%20theme-2fbf8f) [![GPL v2+](https://img.shields.io/badge/license-GPL--2.0--or--later-blue)](https://www.gnu.org/licenses/gpl-2.0.html)

[Why](#why-fluxwp-suite) · [How it fits together](#how-it-fits-together) · [Download](#packages-and-downloads) · [Get started](#get-started) · [For developers](#for-developers) · [npm](#npm-packages)

</div>

---

## Why FluxWP Suite?

Most WordPress sites end up as a patchwork: a donation plugin, a form plugin, an SMTP plugin, an analytics script, a chat widget, each with its own settings, its own upsell and its own idea of what the admin should look like. FluxWP Suite was built the other way round, for a real charity that needed all of it on shared hosting:

- **Built to work together.** A donation made on WhatsApp shows up in Flux Donation, gets its certificate and sends the e-mail through Flux Contact, with no glue code.
- **AI where it helps, on one budget.** Every package uses Flux AI, so keys, models and daily spending limits live in one place, and assistants like Claude can work through MCP.
- **One calm admin, also on a phone.** Flux Admin gives every package the same look, a role-based menu and a mobile bottom bar.
- **Your data stays on your site.** Cookie-free analytics, local backups, no external SaaS for the core work; GPL and self-hosted.
- **Turkish and English everywhere.** Every package ships both languages; content goes multilingual with Flux Language.

## How it fits together

Packages talk to each other through small public filters and REST endpoints; nothing is required except where an arrow says so.

```mermaid
flowchart LR
  subgraph Shared AI
    AI["Flux AI"]
    MCP["Flux SEO"]
  end
  BAG["Flux Donation"] --> CERT["Flux PDF & Certificates"]
  FORM["Flux Forms"] --> BAG
  BAG --> WOO[("WooCommerce")]
  CC["Flux Call Center"] --> BAG
  CC --> COM["Flux Contact"]
  CERT --> COM
  SOC["Flux Social"] --> AI
  STU["Flux Studio"] --> AI
  CC --> AI
  TASK["Flux Tasks"] --> AI
  ADM["Flux Admin"] -.-> ALL
  APP["Flux App"] --> MCP
  SET["FluxWP Panel"] -.-> ALL(("all packages"))
  BAK["Flux Backup"] -.-> ALL
  PERF["Flux Performance"] -.-> ALL
  SET["FluxWP Panel"] --> THEME["FluxWP theme"]
```

## Packages and downloads

<!-- paketler:start -->
Every download link gives the newest version; no key or account needed. Install the zip under **Plugins › Add New › Upload Plugin** (the theme under **Appearance › Themes**).

| Package | Download | Description | Type | Versions |
|---|---|---|---|---|
| [Flux Admin](plugins/flx-admin) | [**flx-admin.zip**](https://updater.fluxwp.com/v1/download/flx-admin/latest.zip) | Redesigns the admin: role-based sidebar, mobile bottom bar, command palette, light and dark, PWA. Roles and permissions on one page, personal referral links. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-admin-v1&expanded=true) |
| [Flux Ads](plugins/flx-ads) | [**flx-ads.zip**](https://updater.fluxwp.com/v1/download/flx-ads/latest.zip) | Shows which ad brought which donation or order: server-side conversions for Meta, TikTok and Google Analytics 4, ad spend, ROAS and campaign suggestions. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-ads-v0&expanded=true) |
| [Flux AI](plugins/flx-ai) | [**flx-ai.zip**](https://updater.fluxwp.com/v1/download/flx-ai/latest.zip) | One AI hub for every package: keys, models, spending limits and a shared AI chat. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-ai-v0&expanded=true) |
| [Flux Site Analytics](plugins/flx-analytics) | [**flx-analytics.zip**](https://updater.fluxwp.com/v1/download/flx-analytics/latest.zip) | Cookie-free site analytics that keep visitor data on your site. Sources, donation funnel and journeys. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-analytics-v0&expanded=true) |
| [Flux App](plugins/flx-app) | [**flx-app.zip**](https://updater.fluxwp.com/v1/download/flx-app/latest.zip) | Sign-in for the desktop and mobile app: OAuth 2.0 (PKCE), API keys and a role-based menu. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-app-v0&expanded=true) |
| [Flux Backup](plugins/flx-backup) | [**flx-backup.zip**](https://updater.fluxwp.com/v1/download/flx-backup/latest.zip) | Automatic backups before updates, scheduled full backups and selective restore. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-backup-v1&expanded=true) |
| [Flux Block Editor](plugins/flx-blocks) | [**flx-blocks.zip**](https://updater.fluxwp.com/v1/download/flx-blocks/latest.zip) | Block editor toolkit: row and column layouts, advanced heading, buttons, icons, gallery, tabs, accordion, forms, header builder and more. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-blocks-v0&expanded=true) |
| [Flux Certificate](plugins/flx-certificates) | [**flx-certificates.zip**](https://updater.fluxwp.com/v1/download/flx-certificates/latest.zip) | Certificate templates, live PDF preview and /certificate/{code} verification. Sent by e-mail, SMS and WhatsApp. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-certificates-v2&expanded=true) |
| [Flux Call Center](plugins/flx-chat) | [**flx-chat.zip**](https://updater.fluxwp.com/v1/download/flx-chat/latest.zip) | A WhatsApp inbox with canned replies, tags and assignment. An AI assistant that records donations and certificates. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-chat-v1&expanded=true) |
| [Flux AI Chatbot](plugins/flx-chatbot) | [**flx-chatbot.zip**](https://updater.fluxwp.com/v1/download/flx-chatbot/latest.zip) | AI chat window for your site: answers from your content and products with Flux AI and hands over to a live agent in Flux Chat. Color, position, avatar and texts are set in the panel with a live preview. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-chatbot-v0&expanded=true) |
| [Flux Commerce](plugins/flx-commerce) | [**flx-commerce.zip**](https://updater.fluxwp.com/v1/download/flx-commerce/latest.zip) | A sales dashboard, customers and sales reports for any WooCommerce store. Bank transfer with receipt upload, a leaner checkout, a free-shipping bar and a Google Merchant feed. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-commerce-v0&expanded=true) |
| [Flux CRM](plugins/flx-crm) | [**flx-crm.zip**](https://updater.fluxwp.com/v1/download/flx-crm/latest.zip) | A CRM that brings donors, customers, volunteers and leads together in one contact card. Timeline, RFM scoring, churn risk and segments ready for Flux Mail sends. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-crm-v0&expanded=true) |
| [Flux Donation](plugins/flx-donate) | [**flx-donate.zip**](https://updater.fluxwp.com/v1/download/flx-donate/latest.zip) | Sapling and campaign donations on WooCommerce with card, bank transfer and monthly giving. A certificate for every gift. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-donate-v2&expanded=true) |
| [Flux Files](plugins/flx-files) | [**flx-files.zip**](https://updater.fluxwp.com/v1/download/flx-files/latest.zip) | A modern file manager in wp-admin: browse, edit, upload and share files, with trash, version history and AI help. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-files-v0&expanded=true) |
| [Flux Forms](plugins/flx-forms) | [**flx-forms.zip**](https://updater.fluxwp.com/v1/download/flx-forms/latest.zip) | Drag-and-drop form builder with multi-step forms, payments, conditional logic and automations. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-forms-v2&expanded=true) |
| [Flux GraphQL](plugins/flx-graphql) | [**flx-graphql.zip**](https://updater.fluxwp.com/v1/download/flx-graphql/latest.zip) | One typed GraphQL API for every FluxWP plugin, with WPGraphQL built in. Persisted queries, limits and LiteSpeed caching for shared hosting. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-graphql-v0&expanded=true) |
| [Flux Headless](plugins/flx-headless) | [**flx-headless.zip**](https://updater.fluxwp.com/v1/download/flx-headless/latest.zip) | Serves the site to Next.js, Nuxt, Astro or any other front end over GraphQL, with SEO data, menus and signed revalidate webhooks. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-headless-v0&expanded=true) |
| [Flux Language](plugins/flx-lang) | [**flx-lang.zip**](https://updater.fluxwp.com/v1/download/flx-lang/latest.zip) | Makes the site multilingual: /en/ addresses, per-post translations, hreflang and a language switcher. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-lang-v0&expanded=true) |
| [Flux Contact](plugins/flx-mail) | [**flx-mail.zip**](https://updater.fluxwp.com/v1/download/flx-mail/latest.zip) | Every e-mail the site sends, a mailbox and delivery logs in one place. WhatsApp and SMS lines shared with other packages. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-mail-v1&expanded=true) |
| [Flux Migrate](plugins/flx-migrate) | [**flx-migrate.zip**](https://updater.fluxwp.com/v1/download/flx-migrate/latest.zip) | Moves site data saved under the old package names (settings, tables, meta, content, theme, upload folders) to the FluxWP names. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-migrate-v0&expanded=true) |
| [Flux Payment](plugins/flx-payment) | [**flx-payment.zip**](https://updater.fluxwp.com/v1/download/flx-payment/latest.zip) | One virtual POS for WooCommerce (Turkish banks, Stripe, iyzico, PayTR and more), plus every bank, cash and gold account of the site in one place. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-payment-v1&expanded=true) |
| [Flux reCAPTCHA](plugins/flx-recaptcha) | [**flx-recaptcha.zip**](https://updater.fluxwp.com/v1/download/flx-recaptcha/latest.zip) | Protects login, registration, comments, checkout, donations and form submissions from bots with Google reCAPTCHA v3 or v2. Pick the forms to protect in the panel. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-recaptcha-v0&expanded=true) |
| [Flux SEO](plugins/flx-seo) | [**flx-seo.zip**](https://updater.fluxwp.com/v1/download/flx-seo/latest.zip) | Meta, Open Graph, schema, sitemap and SEO checks. An MCP server for AI assistants. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-seo-v1&expanded=true) |
| [FluxWP Panel](plugins/flx-setup) | [**flx-setup.zip**](https://updater.fluxwp.com/v1/download/flx-setup/latest.zip) | Setup wizard, presets and updates: installs the theme and plugins in one pass, applies a preset (profile, header/footer, pages, menus) and brings FluxWP packages from your update server into the WordPress updates screen. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-setup-v1&expanded=true) |
| [Flux Social](plugins/flx-social) | [**flx-social.zip**](https://updater.fluxwp.com/v1/download/flx-social/latest.zip) | Social media inside the site: accounts, scheduling, approval and calendar. AI writing help and MCP tools. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-social-v0&expanded=true) |
| [Flux Performance](plugins/flx-speed) | [**flx-speed.zip**](https://updater.fluxwp.com/v1/download/flx-speed/latest.zip) | Queries, PHP errors, slow requests, server, database and cron on one screen. Home of the System Check. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-speed-v0&expanded=true) |
| [Flux Studio](plugins/flx-studio) | [**flx-studio.zip**](https://updater.fluxwp.com/v1/download/flx-studio/latest.zip) | An AI image and video studio. Generation, references and a foldered gallery through Flux AI. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-studio-v0&expanded=true) |
| [Flux Tasks](plugins/flx-tasks) | [**flx-tasks.zip**](https://updater.fluxwp.com/v1/download/flx-tasks/latest.zip) | Task tracking with projects, lists, boards and calendars. Meeting reports, notifications and MCP tools. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-tasks-v0&expanded=true) |
| [Flux Wiki](plugins/flx-wiki) | [**flx-wiki.zip**](https://updater.fluxwp.com/v1/download/flx-wiki/latest.zip) | Developer wiki at /wiki: Markdown pages, detailed search, SEO, .md and llms.txt for LLMs, "Ask the wiki" with Flux AI and MCP tools. Ships with plugin and theme development guides. | Plugin | [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-wiki-v0&expanded=true) |
| [FluxWP](themes/fluxwp) | [**fluxwp.zip**](https://updater.fluxwp.com/v1/download/fluxwp/latest.zip) | A simple, fast WooCommerce block theme. Hero, header, footer and home patterns are fully replaceable by presets. | Theme | [All versions](https://github.com/FluxWP/FluxWP/releases?q=fluxwp-v0&expanded=true) |

<table><tr><th>Package</th><th>Preview</th><th>Package</th><th>Preview</th></tr><tr><td width="18%"><a href="plugins/flx-admin"><b>Flux Admin</b></a></td><td align="center" width="32%"><a href="plugins/flx-admin"><img src="plugins/flx-admin/docs/thumb.gif" width="260" alt="Flux Admin"></a></td><td width="18%"><a href="plugins/flx-ads"><b>Flux Ads</b></a></td><td align="center" width="32%"><a href="plugins/flx-ads"><img src="plugins/flx-ads/docs/thumb.gif" width="260" alt="Flux Ads"></a></td></tr><tr><td width="18%"><a href="plugins/flx-ai"><b>Flux AI</b></a></td><td align="center" width="32%"><a href="plugins/flx-ai"><img src="plugins/flx-ai/docs/thumb.gif" width="260" alt="Flux AI"></a></td><td width="18%"><a href="plugins/flx-analytics"><b>Flux Site Analytics</b></a></td><td align="center" width="32%"><a href="plugins/flx-analytics"><img src="plugins/flx-analytics/docs/thumb.gif" width="260" alt="Flux Site Analytics"></a></td></tr><tr><td width="18%"><a href="plugins/flx-app"><b>Flux App</b></a></td><td align="center" width="32%"><a href="plugins/flx-app"><img src="plugins/flx-app/docs/thumb.gif" width="260" alt="Flux App"></a></td><td width="18%"><a href="plugins/flx-backup"><b>Flux Backup</b></a></td><td align="center" width="32%"><a href="plugins/flx-backup"><img src="plugins/flx-backup/docs/thumb.gif" width="260" alt="Flux Backup"></a></td></tr><tr><td width="18%"><a href="plugins/flx-blocks"><b>Flux Block Editor</b></a></td><td align="center" width="32%"><a href="plugins/flx-blocks"><img src="plugins/flx-blocks/docs/thumb.gif" width="260" alt="Flux Block Editor"></a></td><td width="18%"><a href="plugins/flx-certificates"><b>Flux Certificate</b></a></td><td align="center" width="32%"><a href="plugins/flx-certificates"><img src="plugins/flx-certificates/docs/thumb.gif" width="260" alt="Flux Certificate"></a></td></tr><tr><td width="18%"><a href="plugins/flx-chat"><b>Flux Call Center</b></a></td><td align="center" width="32%"><a href="plugins/flx-chat"><img src="plugins/flx-chat/docs/thumb.gif" width="260" alt="Flux Call Center"></a></td><td width="18%"><a href="plugins/flx-chatbot"><b>Flux AI Chatbot</b></a></td><td align="center" width="32%"><a href="plugins/flx-chatbot"><img src="plugins/flx-chatbot/docs/thumb.gif" width="260" alt="Flux AI Chatbot"></a></td></tr><tr><td width="18%"><a href="plugins/flx-commerce"><b>Flux Commerce</b></a></td><td align="center" width="32%"><a href="plugins/flx-commerce"><img src="plugins/flx-commerce/docs/thumb.gif" width="260" alt="Flux Commerce"></a></td><td width="18%"><a href="plugins/flx-crm"><b>Flux CRM</b></a></td><td align="center" width="32%"><a href="plugins/flx-crm"><img src="plugins/flx-crm/docs/thumb.gif" width="260" alt="Flux CRM"></a></td></tr><tr><td width="18%"><a href="plugins/flx-donate"><b>Flux Donation</b></a></td><td align="center" width="32%"><a href="plugins/flx-donate"><img src="plugins/flx-donate/docs/thumb.gif" width="260" alt="Flux Donation"></a></td><td width="18%"><a href="plugins/flx-files"><b>Flux Files</b></a></td><td align="center" width="32%"><a href="plugins/flx-files"><img src="plugins/flx-files/docs/thumb.gif" width="260" alt="Flux Files"></a></td></tr><tr><td width="18%"><a href="plugins/flx-forms"><b>Flux Forms</b></a></td><td align="center" width="32%"><a href="plugins/flx-forms"><img src="plugins/flx-forms/docs/thumb.gif" width="260" alt="Flux Forms"></a></td><td width="18%"><a href="plugins/flx-graphql"><b>Flux GraphQL</b></a></td><td align="center" width="32%"><a href="plugins/flx-graphql"><img src="plugins/flx-graphql/docs/thumb.gif" width="260" alt="Flux GraphQL"></a></td></tr><tr><td width="18%"><a href="plugins/flx-headless"><b>Flux Headless</b></a></td><td align="center" width="32%"><a href="plugins/flx-headless"><img src="plugins/flx-headless/docs/thumb.gif" width="260" alt="Flux Headless"></a></td><td width="18%"><a href="plugins/flx-lang"><b>Flux Language</b></a></td><td align="center" width="32%"><a href="plugins/flx-lang"><img src="plugins/flx-lang/docs/thumb.gif" width="260" alt="Flux Language"></a></td></tr><tr><td width="18%"><a href="plugins/flx-mail"><b>Flux Contact</b></a></td><td align="center" width="32%"><a href="plugins/flx-mail"><img src="plugins/flx-mail/docs/thumb.gif" width="260" alt="Flux Contact"></a></td><td width="18%"><a href="plugins/flx-payment"><b>Flux Payment</b></a></td><td align="center" width="32%"><a href="plugins/flx-payment"><img src="plugins/flx-payment/docs/thumb.gif" width="260" alt="Flux Payment"></a></td></tr><tr><td width="18%"><a href="plugins/flx-recaptcha"><b>Flux reCAPTCHA</b></a></td><td align="center" width="32%"><a href="plugins/flx-recaptcha"><img src="plugins/flx-recaptcha/docs/thumb.gif" width="260" alt="Flux reCAPTCHA"></a></td><td width="18%"><a href="plugins/flx-seo"><b>Flux SEO</b></a></td><td align="center" width="32%"><a href="plugins/flx-seo"><img src="plugins/flx-seo/docs/thumb.gif" width="260" alt="Flux SEO"></a></td></tr><tr><td width="18%"><a href="plugins/flx-setup"><b>FluxWP Panel</b></a></td><td align="center" width="32%"><a href="plugins/flx-setup"><img src="plugins/flx-setup/docs/thumb.gif" width="260" alt="FluxWP Panel"></a></td><td width="18%"><a href="plugins/flx-social"><b>Flux Social</b></a></td><td align="center" width="32%"><a href="plugins/flx-social"><img src="plugins/flx-social/docs/thumb.gif" width="260" alt="Flux Social"></a></td></tr><tr><td width="18%"><a href="plugins/flx-speed"><b>Flux Performance</b></a></td><td align="center" width="32%"><a href="plugins/flx-speed"><img src="plugins/flx-speed/docs/thumb.gif" width="260" alt="Flux Performance"></a></td><td width="18%"><a href="plugins/flx-studio"><b>Flux Studio</b></a></td><td align="center" width="32%"><a href="plugins/flx-studio"><img src="plugins/flx-studio/docs/thumb.gif" width="260" alt="Flux Studio"></a></td></tr><tr><td width="18%"><a href="plugins/flx-tasks"><b>Flux Tasks</b></a></td><td align="center" width="32%"><a href="plugins/flx-tasks"><img src="plugins/flx-tasks/docs/thumb.gif" width="260" alt="Flux Tasks"></a></td><td width="18%"><a href="plugins/flx-wiki"><b>Flux Wiki</b></a></td><td align="center" width="32%"><a href="plugins/flx-wiki"><img src="plugins/flx-wiki/docs/thumb.gif" width="260" alt="Flux Wiki"></a></td></tr><tr><td width="18%"><a href="themes/fluxwp"><b>FluxWP</b></a></td><td align="center" width="32%"><a href="themes/fluxwp"><img src="themes/fluxwp/docs/thumb.gif" width="260" alt="FluxWP"></a></td><td></td><td></td></tr></table>
<!-- paketler:end -->

## Get started

1. Download **[FluxWP Panel](https://updater.fluxwp.com/v1/download/flx-setup/latest.zip)** and install it (**Plugins › Add New › Upload Plugin**). It connects to `updater.fluxwp.com` by default; public packages need no key.
2. The setup wizard opens after activation: pick the plugins, a preset and a colour, and it installs everything. You can skip it and use **FluxWP Panel › Packages** later; updates arrive the same way.
3. Recommended base: **Flux Admin** (with roles), **Flux AI** and **Flux Performance** (System Check). Add solutions as you need them.
4. Each package README has screenshots, setup steps and a roadmap; detailed notes are in [`docs/`](docs/README.md).

## Resources

The [FluxWP Wiki](https://fluxwp.com/wiki) is a great place to start, or explore these other channels:

* [Website](https://fluxwp.com) (Product, Presets)
* [GitHub Issues](https://github.com/FluxWP/FluxWP/issues) (Report Bugs, Feature Requests)
* [Security Policy](SECURITY.md) (Report Vulnerabilities)
* [info@fluxwp.com](mailto:info@fluxwp.com) (Support, Questions)

## For developers

```
plugins/<slug>/      plugins (main file <slug>/<slug>.php)
themes/<slug>/       themes (style.css)
bin/                 build.sh, package-info.sh, release-notes.sh, test-update.sh, readme-table.sh
tools/readme-media/  screenshots, GIFs and README generator
.github/workflows/   release.yml, fluxapp-ci.yml, fluxapp-desktop.yml, mobile-ci.yml
docs/                setup and API notes per package (docs/README.md, Turkish)
.claude/skills/      Claude Code skills: flx-wp-eklenti, flx-wp-tema, flx-paket-yayin, flx-readme-tanitim
```

### Releasing a version

1. Bump the package's `Version:` header (and its version constant, e.g. `FLXB_VERSION`).
2. Optionally add `CHANGELOG.md`; the text under `## 1.2.3` becomes the release notes, otherwise the last commit message is used.
3. Push to `main`.

GitHub Actions builds `dist/<slug>.zip` for every package whose version changed, publishes a `<slug>-v<version>` release and clears the update server cache; sites see it under **Dashboard › Updates** within minutes. A version with `-` (`1.3.0-beta.1`) is a pre-release for sites on the beta channel. Local zip: `bin/build.sh plugins/flx-forms`. Files listed in a package's `.distignore` stay out of the zip.

### Adding a package

Create `plugins/<slug>/` or `themes/<slug>/` with a `Version:` header and push; the update server picks it up from the release.

### Update server

The update server lives in [FluxWP/updater](https://github.com/FluxWP/updater) (`updater.fluxwp.com`); sites need `plugins/flx-setup`.

### Promo media

Screenshots, GIFs and package READMEs are generated by `tools/readme-media` (see its README): `bash tools/readme-media/run.sh <slug> [plugins|themes]`.

## npm packages

The open TypeScript packages are published on npm under [`@fluxwp`](https://www.npmjs.com/org/fluxwp) (public, with provenance). Anyone can build wp-admin screens for their own plugin on the same shell as FluxWP: start with [`@fluxwp/plugin-kit`](https://www.npmjs.com/package/@fluxwp/plugin-kit).

| Package | | Version |
|---|---|---|
| [`@fluxwp/plugin-kit`](https://www.npmjs.com/package/@fluxwp/plugin-kit) | Build wp-admin React screens for your own WordPress plugin (Vite preset, `flx-kit` codegen) | [![npm](https://img.shields.io/npm/v/@fluxwp/plugin-kit?label=)](https://www.npmjs.com/package/@fluxwp/plugin-kit) |
| [`@fluxwp/graphql`](https://www.npmjs.com/package/@fluxwp/graphql) | Typed GraphQL client and React hooks for Flux GraphQL (WPGraphQL) | [![npm](https://img.shields.io/npm/v/@fluxwp/graphql?label=)](https://www.npmjs.com/package/@fluxwp/graphql) |
| [`@fluxwp/host`](https://www.npmjs.com/package/@fluxwp/host) | Host context of a screen: site client, cache scope, links | [![npm](https://img.shields.io/npm/v/@fluxwp/host?label=)](https://www.npmjs.com/package/@fluxwp/host) |
| [`@fluxwp/ui`](https://www.npmjs.com/package/@fluxwp/ui) | React UI kit: Check, DatePicker, Modal, Icon … | [![npm](https://img.shields.io/npm/v/@fluxwp/ui?label=)](https://www.npmjs.com/package/@fluxwp/ui) |
| [`@fluxwp/core`](https://www.npmjs.com/package/@fluxwp/core) | WordPress REST client, sign-in (OAuth PKCE, app passwords), accounts, i18n | [![npm](https://img.shields.io/npm/v/@fluxwp/core?label=)](https://www.npmjs.com/package/@fluxwp/core) |
| [`@fluxwp/tokens`](https://www.npmjs.com/package/@fluxwp/tokens) | Design tokens: colours, spacing, radius, type, light / dark | [![npm](https://img.shields.io/npm/v/@fluxwp/tokens?label=)](https://www.npmjs.com/package/@fluxwp/tokens) |

Published by `.github/workflows/npm-publish.yml` when a version changes on `main` (sources in `packages/`, npm READMEs in `tools/npm/readme/`).

## Docker

Production-ready WordPress stacks for Coolify and plain Docker Compose (MariaDB, MySQL, MariaDB + Redis, nginx + PHP-FPM) live in their own repository, [FluxWP/docker-wordpress](https://github.com/FluxWP/docker-wordpress), so plugin and theme releases here never redeploy Docker sites. The worker installs WordPress and FluxWP Panel on first start. Images: `ghcr.io/fluxwp/wordpress`, rebuilt daily for amd64 and arm64.

## Desktop and mobile apps, shared TS packages

The desktop/web app (React + Tauri), the mobile app (Expo, [apps/mobile](apps/mobile/README.md)) and the shared layer that plugin admin screens also use live at the root: `packages/` (core, tokens, manifest, runtime, ui, modules, panel), `apps/desktop`, `apps/mobile`, `apps/wp-embed`, `brands/`. `core`, `tokens`, `manifest` and `runtime` are platform-neutral (no DOM or React Native); app contracts and their JSON Schemas are in `packages/manifest`. React is pinned to Expo's version for the whole workspace. Package manager is Bun: `bun install`, `bun run dev`. Details: [docs/fluxapp/README.md](docs/fluxapp/README.md).

## Maintainers

FluxWP is led and maintained by **Ahmet Yılmaz** ([@sharkpaw](https://github.com/sharkpaw)).

<table><tr><td align="center"><a href="https://github.com/sharkpaw"><img src="https://github.com/sharkpaw.png?size=120" width="64" alt="Ahmet Yılmaz"><br><b>Ahmet Yılmaz</b></a><br><sub>Project lead · Maintainer</sub></td></tr></table>

### Contributors

Issues and pull requests are welcome. Contributors will be listed here.

## License

All packages are released under the [GNU General Public License v2 or later](https://www.gnu.org/licenses/gpl-2.0.html).<br>Made by FluxWP.

<!-- translation-coverage:start -->
## Translation coverage

Percentage of English source entries with a nonempty, structurally valid translation. This measures file coverage, not linguistic quality. Source-identical values (such as brand names) count as valid and are listed separately in the JSON report. Rerun after adding messages.

| Package | EN strings | TR | DE | ES | FR | PT-BR | JA | ZH | AR | RU |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| flx-admin | 391 | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% |
| flx-ai | 509 | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% |
| flx-analytics | 491 | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% |
| flx-app | 433 | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% |
| flx-backup | 344 | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% |
| flx-certificates | 312 | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% |
| flx-chat | 1602 | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% |
| flx-chatbot | 398 | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% |
| flx-commerce | 300 | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% |
| flx-crm | 387 | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% |
| flx-donate | 1814 | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% |
| flx-forms | 3049 | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% |
| flx-lang | 109 | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% |
| flx-mail | 880 | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% |
| flx-migrate | 59 | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% |
| flx-recaptcha | 141 | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% |
| flx-roles | 106 | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% |
| flx-seo | 403 | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% |
| flx-setup | 629 | 100% | 98.9% | 98.9% | 98.9% | 98.9% | 98.9% | 98.9% | 98.9% | 98.9% |
| flx-social | 553 | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% |
| flx-speed | 501 | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% |
| flx-studio | 316 | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% |
| flx-tasks | 913 | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% |
| flx-wiki | 175 | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% |
| fluxwp | 491 | 100% | 97.1% | 97.1% | 97.1% | 97.1% | 97.1% | 97.1% | 97.1% | 97.1% |

```sh
python3 tools/site-translations/coverage.py --repo . --scan-source --write-readme
```

[Language guide](tools/site-translations/LANGUAGES.md)
<!-- translation-coverage:end -->
