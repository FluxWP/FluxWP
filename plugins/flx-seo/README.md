<div align="center">

**English** · [Türkçe](README.tr.md)

<img src="docs/logo.svg" alt="Flux SEO logo" width="120">

# Flux SEO

**Lightweight SEO for WordPress, plus content and SEO tools that Claude and other AI assistants use over MCP.**<br>
Flux SEO adds what a charity site needs to be found: meta titles and descriptions, canonical, Open Graph with sharp WhatsApp previews, schema (Organization, WebSite, Breadcrumb, Article), sitemap fixes, IndexNow, favicon and browser caching, with an SEO check for every page. Its AI tools plug into the shared FluxWP MCP server in Flux AI, so Claude Desktop, Claude Code, Cursor or claude.ai can list, write and fix content with a per-user key.

[![Download flx-seo.zip](https://img.shields.io/badge/Download-flx--seo.zip-2ea44f?style=for-the-badge&logo=wordpress&logoColor=white)](https://updater.fluxwp.com/v1/download/flx-seo/latest.zip)<br>
[All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-seo-v1&expanded=true)

[![WordPress 6.5+](https://img.shields.io/badge/WordPress-6.5%2B-21759b?logo=wordpress&logoColor=white)](https://wordpress.org)
[![PHP 8.1+](https://img.shields.io/badge/PHP-8.1%2B-777bb4?logo=php&logoColor=white)](https://www.php.net)
[![GPL v2+](https://img.shields.io/badge/license-GPL--2.0--or--later-blue)](https://www.gnu.org/licenses/gpl-2.0.html)
![MCP](https://img.shields.io/badge/MCP-server-7d64ff)
![Schema](https://img.shields.io/badge/schema-Organization%20%C2%B7%20Article%20%C2%B7%20Breadcrumb-2fbf8f)
![IndexNow](https://img.shields.io/badge/IndexNow-Bing%20%C2%B7%20Yandex%20%C2%B7%20Naver-0a7cff)
![UI](https://img.shields.io/badge/UI-English%20%7C%20Türkçe-e30a17)

[Features](#features) · [Screenshots](#screenshots) · [Installation](#installation) · [Use it with AI assistants (MCP)](#use-it-with-ai-assistants-mcp) · [Roadmap](#roadmap)

<img src="docs/demo.gif" alt="Flux SEO tour: general settings, the SEO panel in the editor with a Google preview, the site-wide SEO check and the MCP keys" width="900">

</div>

---

## Why Flux SEO?

Big SEO plugins bring dozens of screens, upsells and their own database tables; a small team only needs the basics done right and a way to keep them done. Flux SEO keeps it short:

- 🔎 **The basics, correct.** Titles, descriptions, canonical, Open Graph, schema and sitemap with sensible defaults, no setup wizard.
- ✅ **A list of what to fix.** The SEO check reads every page and says what is missing: long titles, empty descriptions, no featured image, thin content, no internal links.
- 🤖 **Let the assistant do it.** Connect Claude (or any MCP client) with a key and say "fix the SEO gaps": it reads the same list and fills the fields, with the permissions of the user who made the key.
- 📣 **Search engines told at once.** IndexNow pings Bing, Yandex, Seznam and Naver when a page is published or updated.

## Features

### SEO
- Meta title and description per post, page and term, with a separator and home page title; automatic description from the content when empty.
- **Editor panel:** Google preview, character counters, focus keyword with checks (in title, description, content, H2, length, image alt), noindex toggle.
- Canonical, robots meta, Open Graph and Twitter cards; `og:image` saved as a 1200×630 JPEG copy so WhatsApp previews stay sharp.
- Schema: Organization or NGO (name, logo, address, contact, founding year, social profiles), WebSite with site name, BreadcrumbList, Article.
- Sitemap: noindex content, shop-only pages, authors and (optionally) tags removed; `lastmod` added; `/sitemap.xml` redirects to `/wp-sitemap.xml`.
- Noindex for cart/checkout/account, search results, author archives and tags; search engine verification for Google, Bing and Yandex.
- **IndexNow** with its key file served automatically and a "Notify the whole site" button.
- Favicon set from one image, automatic image alt text, browser caching rules for Apache and LiteSpeed.
- **SEO check:** every published page with its problems and suggestions.

### Site audit (PageSpeed)
- Knows every PageSpeed Insights / Lighthouse section: Performance, Accessibility, Best Practices, SEO and Agentic Browsing. Findings are sorted **critical, high, medium, low** with a "how to fix" note, the offending elements and who fixes it (theme, content, server, one click).
- On-site audit without a key, scheduled daily or weekly (day and hour; optional PageSpeed run, email on new critical/high findings) with a **report history** (trend, new and resolved findings, MCP tool `site_audit_history`): viewport zoom lock, ARIA roles (tablist › tab), lists, names and labels, duplicate titles and identical links, render-blocking CSS/JS, DOM size, image sizes, lazy LCP image, fonts, security headers, llms.txt, WebMCP.
- Optional PageSpeed Insights API run (mobile + desktop, key from the panel) adds real Lighthouse scores and Core Web Vitals. A scheduled run keeps going after the screen is closed. Its step request accepts only an administrator nonce or this site's one-audit token. In a web request PageSpeed waits at most 40 seconds; a timeout is skipped and the audit continues.
- Agent readiness: auto-generated `/llms.txt`, WebMCP `toolname` on search forms, opt-in X-Frame-Options, COOP, basic CSP and HSTS includeSubDomains/preload.
- **Live security check**: the site looks at its own domain from outside: certificate trust and days left, old TLS 1.0/1.1, http → https, security headers, version-bearing Server/X-Powered-By, files that must not be public (.git, .env, wp-config backups, debug.log, docker-compose, SQL dumps) and directory listing, REST user list, `?author=1`, xmlrpc.php, wp-login.php, install screen, readme.html, GraphQL introspection, SPF/DMARC/DKIM/CAA/MX. Read only; runs with the automatic audit. To check any other domain from your own machine: `scripts/live-check.sh` in the repository root.
- **Hardening** (one click or Settings): hide user names from visitors (REST, `?author=N`, user sitemap; on by default), hide version traces (X-Powered-By, generator, readme.html; on by default), turn off XML-RPC, Permissions-Policy.
- **Site build guide** (TR + EN Markdown) for new pages, themes and presets, served to AI agents as the MCP tool `site_build_guide` and resource `flxseo://guide/site-build`; `site_audit` tool for agents and Flux AI.

### AI tools (MCP)
- The MCP server, keys and log live in **Flux AI & MCP › MCP** (`/wp-json/flx-mcp/v1/mcp`, since Flux SEO 1.5.0 / Flux AI 0.7.0). Flux SEO registers its tools there; Flux AI chat uses the same tools.
- Tools: site info, list/get/create/update/delete content, set SEO, SEO audit, patterns, media upload and alt text, terms, site SEO settings; prompts for "fix SEO gaps", "write a news post" and "build a page".
- Other FluxWP plugins add their own tools through `flx_mcp_tools` (old name `flxseo_mcp_tools` still works).
- New content is created as a draft; delete only moves to trash. Every call is logged.

## Screenshots

| General settings | SEO panel in the editor |
|---|---|
| <img src="docs/images/general-en.jpg" alt="General settings" width="440"> | <img src="docs/images/editor-en.jpg" alt="SEO panel in the editor" width="440"> |
| **Organisation and social profiles** | **SEO check** |
| <img src="docs/images/org-en.jpg" alt="Organisation and social profiles" width="440"> | <img src="docs/images/audit-en.jpg" alt="SEO check" width="440"> |
| **MCP server and keys** | **Dark mode with Flux Admin** |
| <img src="docs/images/mcp-en.jpg" alt="MCP server and keys" width="440"> | <img src="docs/images/dark-en.jpg" alt="Dark mode with Flux Admin" width="440"> |
| **Mobile SEO check** |   |
| <img src="docs/images/mobile-en.jpg" alt="Mobile SEO check" width="260"> |   |

## Installation

Requirements: WordPress 6.5+, PHP 8.1+. An MCP client (Claude Desktop, Claude Code, Cursor, claude.ai) if you want AI access.

**From a zip**

1. Download [flx-seo.zip](https://updater.fluxwp.com/v1/download/flx-seo/latest.zip) (always the newest version; older ones are under [All versions](https://github.com/FluxWP/FluxWP/releases?q=flx-seo-v1&expanded=true)).
2. **Plugins › Add New › Upload Plugin**, choose the zip, then **Activate**.

**With FluxWP Panel** (recommended on our sites)

**FluxWP Panel › Packages** lists every FluxWP package; click **Install** next to *Flux SEO*. Updates arrive the same way.

**First steps**

1. Activate Flux SEO and open **SEO › General**: check the site name, home title and description.
2. Fill **Organisation and social** so Google can show your knowledge panel.
3. Open **SEO check** and work through the list, by hand or with the assistant.

> ℹ️ The settings screens are in Turkish for now; front-end output follows the site language.

Full setup notes (Turkish): [KURULUM.md](../../docs/seo-mcp/KURULUM.md) · Release notes: [CHANGELOG.md](CHANGELOG.md)

## Use it with AI assistants (MCP)

1. Install Flux AI 0.7.0+ and open **Flux AI & MCP › MCP**: turn on the MCP server and create a key (optionally limited to some tools).
2. Add it to your client, for example Claude Code:

```bash
claude mcp add --transport http my-site https://example.org/wp-json/flx-mcp/v1/mcp --header "Authorization: Bearer YOUR_KEY"
```

3. Ask: *"List posts with SEO gaps and fix them."* The assistant works with the permissions of the user who created the key.

Adding tools from your own plugin: [Flux AI API.md › MCP](../../docs/flx-ai/API.md#mcp-sunucusu-070) and [MCP-API.md](../../docs/seo-mcp/MCP-API.md) (Flux SEO tools and system fixes).

## Roadmap

| | |
|---|---|
| ✅ | Meta, Open Graph, schema and sitemap |
| ✅ | SEO check and editor panel |
| ✅ | AI tools over MCP (server in Flux AI) |
| ✅ | IndexNow and sharp WhatsApp previews |
| ⬜ | English settings screens |
| ⬜ | Redirect manager for changed slugs |

## License

Flux SEO Released under the [GNU General Public License v2 or later](https://www.gnu.org/licenses/gpl-2.0.html).

Made by FluxWP.

Conventional child names such as `/category-sitemap.xml` redirect to enabled, nonempty WordPress sitemaps. Unknown, excluded and out-of-range children remain 404.
