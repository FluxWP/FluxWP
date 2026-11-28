<div align="center">

[English](README.md) · **Türkçe**

<img src="plugins/flx-admin/assets/brand-icon.svg" alt="FluxWP Suite" width="96">

# FluxWP Suite

### Dernekler ve online mağazalar için hepsi bir arada WordPress çözümleri

Bağış, e-ticaret, iletişim, yapay zekâ, analitik ve ekip araçları: aynı tasarımı, aynı AI bütçesini ve aynı güncelleme sunucusunu paylaşan 20 eklenti ve bir blok tema. Tek bir WordPress sitesi bütün kurumu yönetebilsin diye.

[![WordPress 6.4+](https://img.shields.io/badge/WordPress-6.4%2B-21759b?logo=wordpress&logoColor=white)](https://wordpress.org) [![PHP 7.4+](https://img.shields.io/badge/PHP-7.4%2B-777bb4?logo=php&logoColor=white)](https://www.php.net) [![WooCommerce](https://img.shields.io/badge/WooCommerce-ready-7f54b3?logo=woocommerce&logoColor=white)](https://woocommerce.com) ![MCP](https://img.shields.io/badge/AI-MCP%20ready-7d64ff) ![Paketler](https://img.shields.io/badge/paket-20%20eklenti%20%C2%B7%201%20tema-2fbf8f) [![GPL v2+](https://img.shields.io/badge/lisans-GPL--2.0--or--later-blue)](https://www.gnu.org/licenses/gpl-2.0.html)

[Neden](#neden-fluxwp-suite) · [Nasıl birlikte çalışır](#nasıl-birlikte-çalışır) · [Paketler](#paketler-ve-son-sürümler) · [Başlarken](#başlarken) · [Geliştiriciler için](#geliştiriciler-için) · [npm](#npm-paketleri)

</div>

---

## Neden FluxWP Suite?

Çoğu WordPress sitesi yamalı bohçaya döner: bir bağış eklentisi, bir form eklentisi, bir SMTP eklentisi, bir analitik kodu, bir sohbet balonu; her birinin ayrı ayarı, ayrı "Pro'ya geç" düğmesi ve panelin nasıl görünmesi gerektiğine dair ayrı fikri. FluxWP Suite tersinden kuruldu; bunların hepsine paylaşımlı sunucuda ihtiyaç duyan gerçek bir dernek için:

- **Birlikte çalışmak için yapıldı.** WhatsApp'tan gelen bir bağış Flux Donate'a düşer, sertifikası hazırlanır ve e-postası Flux Mail'den gider; arada yapıştırıcı kod yok.
- **Gereken yerde yapay zekâ, tek bütçeyle.** Tüm paketler Flux AI'yi kullanır; anahtarlar, modeller ve günlük harcama sınırı tek yerde. Claude gibi asistanlar MCP ile çalışır.
- **Telefonda da sakin tek panel.** Flux Admin her pakete aynı görünümü, rol bazlı menüyü ve mobil alt barı verir.
- **Veriniz sitenizde kalır.** Çerezsiz analitik, yerel yedek, temel işler için dış SaaS yok; GPL ve kendi sunucunuzda.
- **Her yerde Türkçe ve İngilizce.** Her paket iki dille gelir; içerik Flux Lang ile çok dilli olur.

## Nasıl birlikte çalışır

Paketler birbiriyle küçük, açık filtreler ve REST uçlarıyla konuşur; ok olmayan yerde hiçbiri diğerini zorunlu kılmaz.

```mermaid
flowchart LR
  subgraph Ortak AI
    AI["Flux AI"]
    MCP["Flux SEO"]
  end
  BAG["Flux Donate"] --> CERT["Flux PDF & Certificates"]
  FORM["Flux Forms"] --> BAG
  BAG --> WOO[("WooCommerce")]
  CC["Flux Chat"] --> BAG
  CC --> COM["Flux Mail"]
  CERT --> COM
  SOC["Flux Social"] --> AI
  STU["Flux Studio"] --> AI
  CC --> AI
  TASK["Flux Tasks"] --> AI
  ADM["Flux Admin"] --- ROL["Flux Roles"]
  APP["Flux App"] --> MCP
  SET["FluxWP Panel"] -.-> ALL(("tüm paketler"))
  BAK["Flux Backup"] -.-> ALL
  PERF["Flux Speed"] -.-> ALL
  SET["FluxWP Panel"] --> THEME["FluxWP tema"]
```

## Paketler ve son sürümler

<!-- paketler:start -->
<table><tr><th>Paket</th><th>Tanıtım</th><th>Paket</th><th>Tanıtım</th></tr><tr><td width="18%"><a href="plugins/flx-admin/README.tr.md"><b>Flux Admin</b></a></td><td align="center" width="32%"><a href="plugins/flx-admin/README.tr.md"><img src="plugins/flx-admin/docs/thumb.gif" width="260" alt="Flux Admin"></a></td><td width="18%"><a href="plugins/flx-ads/README.tr.md"><b>Flux Ads</b></a></td><td align="center" width="32%"><a href="plugins/flx-ads/README.tr.md"><img src="plugins/flx-ads/docs/thumb.gif" width="260" alt="Flux Ads"></a></td></tr><tr><td width="18%"><a href="plugins/flx-ai/README.tr.md"><b>Flux AI & MCP</b></a></td><td align="center" width="32%"><a href="plugins/flx-ai/README.tr.md"><img src="plugins/flx-ai/docs/thumb.gif" width="260" alt="Flux AI & MCP"></a></td><td width="18%"><a href="plugins/flx-analytics/README.tr.md"><b>Flux Analytics</b></a></td><td align="center" width="32%"><a href="plugins/flx-analytics/README.tr.md"><img src="plugins/flx-analytics/docs/thumb.gif" width="260" alt="Flux Analytics"></a></td></tr><tr><td width="18%"><a href="plugins/flx-app/README.tr.md"><b>Flux App</b></a></td><td align="center" width="32%"><a href="plugins/flx-app/README.tr.md"><img src="plugins/flx-app/docs/thumb.gif" width="260" alt="Flux App"></a></td><td width="18%"><a href="plugins/flx-backup/README.tr.md"><b>Flux Backup</b></a></td><td align="center" width="32%"><a href="plugins/flx-backup/README.tr.md"><img src="plugins/flx-backup/docs/thumb.gif" width="260" alt="Flux Backup"></a></td></tr><tr><td width="18%"><a href="plugins/flx-blocks/README.tr.md"><b>Flux Block Editor</b></a></td><td align="center" width="32%"><a href="plugins/flx-blocks/README.tr.md"><img src="plugins/flx-blocks/docs/thumb.gif" width="260" alt="Flux Block Editor"></a></td><td width="18%"><a href="plugins/flx-certificates/README.tr.md"><b>Flux PDF & Certificates</b></a></td><td align="center" width="32%"><a href="plugins/flx-certificates/README.tr.md"><img src="plugins/flx-certificates/docs/thumb.gif" width="260" alt="Flux PDF & Certificates"></a></td></tr><tr><td width="18%"><a href="plugins/flx-chat/README.tr.md"><b>Flux Chat</b></a></td><td align="center" width="32%"><a href="plugins/flx-chat/README.tr.md"><img src="plugins/flx-chat/docs/thumb.gif" width="260" alt="Flux Chat"></a></td><td width="18%"><a href="plugins/flx-chatbot/README.tr.md"><b>Flux AI Chatbot, Live Chat & Customer Support</b></a></td><td align="center" width="32%"><a href="plugins/flx-chatbot/README.tr.md"><img src="plugins/flx-chatbot/docs/thumb.gif" width="260" alt="Flux AI Chatbot, Live Chat & Customer Support"></a></td></tr><tr><td width="18%"><a href="plugins/flx-commerce/README.tr.md"><b>Flux Commerce</b></a></td><td align="center" width="32%"><a href="plugins/flx-commerce/README.tr.md"><img src="plugins/flx-commerce/docs/thumb.gif" width="260" alt="Flux Commerce"></a></td><td width="18%"><a href="plugins/flx-crm/README.tr.md"><b>Flux CRM</b></a></td><td align="center" width="32%"><a href="plugins/flx-crm/README.tr.md"><img src="plugins/flx-crm/docs/thumb.gif" width="260" alt="Flux CRM"></a></td></tr><tr><td width="18%"><a href="plugins/flx-donate/README.tr.md"><b>Flux Donate</b></a></td><td align="center" width="32%"><a href="plugins/flx-donate/README.tr.md"><img src="plugins/flx-donate/docs/thumb.gif" width="260" alt="Flux Donate"></a></td><td width="18%"><a href="plugins/flx-files/README.tr.md"><b>Flux Files</b></a></td><td align="center" width="32%"><a href="plugins/flx-files/README.tr.md"><img src="plugins/flx-files/docs/thumb.gif" width="260" alt="Flux Files"></a></td></tr><tr><td width="18%"><a href="plugins/flx-forms/README.tr.md"><b>Flux Forms</b></a></td><td align="center" width="32%"><a href="plugins/flx-forms/README.tr.md"><img src="plugins/flx-forms/docs/thumb.gif" width="260" alt="Flux Forms"></a></td><td width="18%"><a href="plugins/flx-graphql/README.tr.md"><b>Flux GraphQL</b></a></td><td align="center" width="32%"><a href="plugins/flx-graphql/README.tr.md"><img src="plugins/flx-graphql/docs/thumb.gif" width="260" alt="Flux GraphQL"></a></td></tr><tr><td width="18%"><a href="plugins/flx-headless/README.tr.md"><b>Flux Headless</b></a></td><td align="center" width="32%"><a href="plugins/flx-headless/README.tr.md"><img src="plugins/flx-headless/docs/thumb.gif" width="260" alt="Flux Headless"></a></td><td width="18%"><a href="plugins/flx-lang/README.tr.md"><b>Flux Lang</b></a></td><td align="center" width="32%"><a href="plugins/flx-lang/README.tr.md"><img src="plugins/flx-lang/docs/thumb.gif" width="260" alt="Flux Lang"></a></td></tr><tr><td width="18%"><a href="plugins/flx-mail/README.tr.md"><b>Flux Mail</b></a></td><td align="center" width="32%"><a href="plugins/flx-mail/README.tr.md"><img src="plugins/flx-mail/docs/thumb.gif" width="260" alt="Flux Mail"></a></td><td width="18%"><a href="plugins/flx-pos/README.tr.md"><b>Flux POS Entegrator</b></a></td><td align="center" width="32%"><a href="plugins/flx-pos/README.tr.md"><img src="plugins/flx-pos/docs/thumb.gif" width="260" alt="Flux POS Entegrator"></a></td></tr><tr><td width="18%"><a href="plugins/flx-recaptcha/README.tr.md"><b>Flux reCAPTCHA</b></a></td><td align="center" width="32%"><a href="plugins/flx-recaptcha/README.tr.md"><img src="plugins/flx-recaptcha/docs/thumb.gif" width="260" alt="Flux reCAPTCHA"></a></td><td width="18%"><a href="plugins/flx-roles/README.tr.md"><b>Flux Roles</b></a></td><td align="center" width="32%"><a href="plugins/flx-roles/README.tr.md"><img src="plugins/flx-roles/docs/thumb.gif" width="260" alt="Flux Roles"></a></td></tr><tr><td width="18%"><a href="plugins/flx-seo/README.tr.md"><b>Flux SEO</b></a></td><td align="center" width="32%"><a href="plugins/flx-seo/README.tr.md"><img src="plugins/flx-seo/docs/thumb.gif" width="260" alt="Flux SEO"></a></td><td width="18%"><a href="plugins/flx-setup/README.tr.md"><b>FluxWP Panel</b></a></td><td align="center" width="32%"><a href="plugins/flx-setup/README.tr.md"><img src="plugins/flx-setup/docs/thumb.gif" width="260" alt="FluxWP Panel"></a></td></tr><tr><td width="18%"><a href="plugins/flx-social/README.tr.md"><b>Flux Social</b></a></td><td align="center" width="32%"><a href="plugins/flx-social/README.tr.md"><img src="plugins/flx-social/docs/thumb.gif" width="260" alt="Flux Social"></a></td><td width="18%"><a href="plugins/flx-speed/README.tr.md"><b>Flux Speed</b></a></td><td align="center" width="32%"><a href="plugins/flx-speed/README.tr.md"><img src="plugins/flx-speed/docs/thumb.gif" width="260" alt="Flux Speed"></a></td></tr><tr><td width="18%"><a href="plugins/flx-studio/README.tr.md"><b>Flux Studio</b></a></td><td align="center" width="32%"><a href="plugins/flx-studio/README.tr.md"><img src="plugins/flx-studio/docs/thumb.gif" width="260" alt="Flux Studio"></a></td><td width="18%"><a href="plugins/flx-tasks/README.tr.md"><b>Flux Tasks</b></a></td><td align="center" width="32%"><a href="plugins/flx-tasks/README.tr.md"><img src="plugins/flx-tasks/docs/thumb.gif" width="260" alt="Flux Tasks"></a></td></tr><tr><td width="18%"><a href="plugins/flx-wiki/README.tr.md"><b>Flux Wiki</b></a></td><td align="center" width="32%"><a href="plugins/flx-wiki/README.tr.md"><img src="plugins/flx-wiki/docs/thumb.gif" width="260" alt="Flux Wiki"></a></td><td width="18%"><a href="themes/fluxwp/README.tr.md"><b>FluxWP</b></a></td><td align="center" width="32%"><a href="themes/fluxwp/README.tr.md"><img src="themes/fluxwp/docs/thumb.gif" width="260" alt="FluxWP"></a></td></tr></table>

| Paket | Açıklama | Tür | Son sürüm | Tarih | İndir |
|---|---|---|---|---|---|
| [Flux Admin](plugins/flx-admin/README.tr.md) | Yönetim panelini baştan tasarlar: rol bazlı sol menü, mobil alt bar, komut paleti ve açık/koyu tema. PWA ile ana ekrana eklenir. | Eklenti | — |  | — |
| [Flux Ads](plugins/flx-ads/README.tr.md) | Reklam dönüşüm takibi: Meta Pixel + Conversions API, TikTok Pixel + Events API ve Google Analytics 4 (Measurement Protocol). | Eklenti | — |  | — |
| [Flux AI & MCP](plugins/flx-ai/README.tr.md) | Tüm FluxWP eklentileri için ortak yapay zekâ merkezi. Anahtarlar, modeller, harcama sınırı ve ortak AI sohbeti burada. | Eklenti | — |  | — |
| [Flux Analytics](plugins/flx-analytics/README.tr.md) | Çerezsiz, kişisel veri tutmayan site istatistikleri. Ziyaretçiler, kaynaklar, bağış hunisi ve yolculuklar sitede kalır. | Eklenti | — |  | — |
| [Flux App](plugins/flx-app/README.tr.md) | Masaüstü ve mobil uygulama için giriş: OAuth 2.0 (PKCE), API anahtarları ve rol bazlı menü. | Eklenti | — |  | — |
| [Flux Backup](plugins/flx-backup/README.tr.md) | Güncellemelerden önce otomatik yedek, zamanlanmış tam yedekler ve seçerek geri yükleme. | Eklenti | — |  | — |
| [Flux Block Editor](plugins/flx-blocks/README.tr.md) | Block editor toolkit: row and column layouts, advanced heading, buttons, icons, gallery, tabs, accordion, forms, header builder and more. | Eklenti | — |  | — |
| [Flux PDF & Certificates](plugins/flx-certificates/README.tr.md) | Sertifika şablonları, canlı PDF önizleme ve /sertifika/{kod} doğrulama. E-posta, SMS ve WhatsApp ile gönderim. | Eklenti | — |  | — |
| [Flux Chat](plugins/flx-chat/README.tr.md) | WhatsApp çağrı merkezi: sohbetler, hazır cevaplar, etiketler ve atama. Sohbetten bağış ve sertifika kaydı, AI asistanı. | Eklenti | — |  | — |
| [Flux AI Chatbot, Live Chat & Customer Support](plugins/flx-chatbot/README.tr.md) | Siteye yapay zekâ sohbet penceresi: Flux AI ile içerikten ve ürünlerden cevap, gerekince Flux Chat'teki canlı temsilciye devir. Renk, konum, avatar ve metinler panelden canlı önizlemeyle özelleştirilir. | Eklenti | — |  | — |
| [Flux Commerce](plugins/flx-commerce/README.tr.md) | WooCommerce mağazası için satış paneli, müşteriler ve satış raporları. Dekont yüklemeli Havale/EFT, sade ödeme sayfası, ücretsiz kargo çubuğu ve Google Merchant feed'i. | Eklenti | — |  | — |
| [Flux CRM](plugins/flx-crm/README.tr.md) | Bağışçı, müşteri, gönüllü ve adayları tek kişi kartında toplayan CRM. Zaman tüneli, RFM skorlama, kayıp riski ve Flux Mail gönderimine hazır segmentler. | Eklenti | — |  | — |
| [Flux Donate](plugins/flx-donate/README.tr.md) | WooCommerce üzerinde fidan ve kampanya bağışları; kart, havale ve aylık bağış. Her bağışa kişi başına sertifika. | Eklenti | — |  | — |
| [Flux Files](plugins/flx-files/README.tr.md) | wp-admin içinde modern dosya yöneticisi: dosyaları gezin, düzenleyin, yükleyin ve paylaşın; çöp kutusu, sürüm geçmişi ve AI yardımı. | Eklenti | — |  | — |
| [Flux Forms](plugins/flx-forms/README.tr.md) | Sürükle-bırak form oluşturucu: çok adımlı formlar, ödemeler, koşullu mantık ve otomasyonlar. Gelen kayıtlar tek panelde. | Eklenti | — |  | — |
| [Flux GraphQL](plugins/flx-graphql/README.tr.md) | Tüm FluxWP eklentileri için tek, tipli GraphQL API; WPGraphQL içinde gelir. Paylaşımlı hosting için kayıtlı sorgular, sınırlar ve LiteSpeed önbelleği. | Eklenti | — |  | — |
| [Flux Headless](plugins/flx-headless/README.tr.md) | Serves one or more headless front ends (Next.js, Nuxt, Astro or any framework) from this WordPress over GraphQL: a page by its address with SEO head, languages and cache tags (flxRoute), the site's logo, menus, colours, languages and contact details (flxSite), and a signed revalidate webhook when content changes. | Eklenti | — |  | — |
| [Flux Lang](plugins/flx-lang/README.tr.md) | Siteyi çok dilli yapar: /en/ adresleri, içerik başına çeviri, hreflang ve dil seçici. | Eklenti | — |  | — |
| [Flux Mail](plugins/flx-mail/README.tr.md) | Sitenin tüm e-postaları, posta kutusu ve gönderim kayıtları tek yerde. WhatsApp ve SMS bağlantıları diğer eklentilere ortak API ile açılır. | Eklenti | — |  | — |
| [Flux Migrate](plugins/flx-migrate/README.tr.md) | Eski paket adlarıyla kaydedilmiş site verilerini (ayarlar, tablolar, meta, içerik, tema, yükleme klasörleri) FluxWP adlarına taşır. | Eklenti | — |  | — |
| [Flux POS Entegrator](plugins/flx-pos/README.tr.md) | WooCommerce için ortak sanal POS: Türkiye'deki bankalar (Akbank, Garanti BBVA, İş Bankası, Yapı Kredi, Ziraat, Halkbank, Vakıfbank, QNB, Denizbank, TEB, Kuveyt Türk…) ve ödeme kuruluşları (Stripe, iyzico, PayTR, Sipay, Param, Craftgate, Moka, Paratika, EsnekPOS…) tek eklentide. | Eklenti | — |  | — |
| [Flux reCAPTCHA](plugins/flx-recaptcha/README.tr.md) | Giriş, kayıt, yorum, ödeme, bağış ve form gönderimlerini Google reCAPTCHA v3 ya da v2 ile botlara karşı korur. Hangi formun korunacağı panelden seçilir. | Eklenti | — |  | — |
| [Flux Roles](plugins/flx-roles/README.tr.md) | Personel, İdareci ve Yönetici rolleri; paketlerin yetkileri tek sayfadan açılıp kapanır. Kişisel referans linki burada. | Eklenti | — |  | — |
| [Flux SEO](plugins/flx-seo/README.tr.md) | Meta, Open Graph, schema, sitemap ve SEO kontrolü. Yapay zekâ asistanları için MCP sunucusu. | Eklenti | — |  | — |
| [FluxWP Panel](plugins/flx-setup/README.tr.md) | Kurulum sihirbazı, ön ayarlar ve güncellemeler: tema ve eklentileri tek seferde kurar, ön ayarı (profil, header/footer, sayfalar, menüler) uygular, FluxWP paketlerini güncelleme sunucusundan WordPress'in güncelleme ekranına getirir. | Eklenti | — |  | — |
| [Flux Social](plugins/flx-social/README.tr.md) | Sosyal medya yönetimi sitenin içinde: hesaplar, zamanlama, onay ve takvim. Flux AI yazım yardımı ve MCP araçları. | Eklenti | — |  | — |
| [Flux Speed](plugins/flx-speed/README.tr.md) | Sorgular, PHP hataları, yavaş istekler, sunucu, veritabanı ve cron tek ekranda. Sistem Kontrolü burada. | Eklenti | — |  | — |
| [Flux Studio](plugins/flx-studio/README.tr.md) | Yapay zekâ ile görsel ve video stüdyosu. Üretim, referanslar ve klasörlü galeri Flux AI üzerinden. | Eklenti | — |  | — |
| [Flux Tasks](plugins/flx-tasks/README.tr.md) | Görev takibi: projeler, listeler, pano ve takvim görünümleri. Toplantı raporları, bildirimler ve MCP araçları. | Eklenti | — |  | — |
| [Flux Wiki](plugins/flx-wiki/README.tr.md) | Sitede /wiki altında geliştirici wiki: Markdown sayfalar, ayrıntılı arama, SEO, LLM için .md ve llms.txt, Flux AI ile "Wiki'ye sor" ve MCP araçları. Eklenti ve tema yazma rehberleriyle gelir. | Eklenti | — |  | — |
| [FluxWP](themes/fluxwp/README.tr.md) | Sade, hızlı WooCommerce block teması. Hero, header, footer ve ana sayfa desenleri ön ayarlarla tamamen değişir. | Tema | — |  | — |

Tüm sürümler: [Releases](https://github.com/FluxWP/fluxwp/releases). Bu tablo release workflow'u tarafından otomatik güncellenir.
<!-- paketler:end -->

## Başlarken

1. **FluxWP Panel**'i [son `flx-setup` sürümünden](https://github.com/FluxWP/fluxwp/releases) kurun (**Eklentiler › Yeni ekle › Eklenti yükle**). Varsayılan sunucu `updater.fluxwp.com`; public paketler anahtar istemez.
2. Etkinleştirince kurulum sihirbazı açılır: eklentileri, ön ayarı ve rengi seçin, gerisini o kurar. Atlarsanız **FluxWP Panel › Paketler**'den sonra kurabilirsiniz; güncellemeler de buradan gelir.
3. Önerilen temel: **Flux Admin**, **Flux Roles**, **Flux AI** ve **Flux Speed** (Sistem Kontrolü). Çözümleri ihtiyaç oldukça ekleyin.
4. Her paketin README'sinde ekranlar, kurulum adımları ve yol haritası var; ayrıntılı notlar [`docs/`](docs/README.md) altında.

## Kaynaklar

Başlamak için en iyi yer [FluxWP Wiki](https://fluxwp.com/wiki). Diğer kanallar:

* [Web sitesi](https://fluxwp.com) (Ürün, ön ayarlar)
* [GitHub Issues](https://github.com/FluxWP/FluxWP/issues) (Hata bildirimi, özellik isteği)
* [Güvenlik politikası](SECURITY.md) (Güvenlik açığı bildirimi)
* [info@fluxwp.com](mailto:info@fluxwp.com) (Destek, sorular)

## Geliştiriciler için

```
plugins/<slug>/      eklentiler (ana dosya <slug>/<slug>.php)
themes/<slug>/       temalar (style.css)
bin/                 build.sh, package-info.sh, release-notes.sh, test-update.sh, readme-table.sh
tools/readme-media/  tanıtım ekranları, GIF'ler ve README üretici
.github/workflows/   release.yml, docker-images.yml, fluxapp-ci.yml, fluxapp-desktop.yml, mobile-ci.yml
docs/                paket kurulum/API belgeleri (docs/README.md)
.claude/skills/      Claude Code skill'leri: flx-wp-eklenti, flx-wp-tema, flx-paket-yayin, flx-readme-tanitim
```

Claude Code bu repoda açılınca `.claude/skills/` altındaki skill'leri kendiliğinden yükler; yeni eklenti/tema yazarken ve sürüm yayınlarken projedeki kurallar ve bilinen tuzaklar oradadır.

### Yeni sürüm çıkarmak

1. Paketteki `Version:` başlığını artır (eklentide sabit varsa onu da: `FLXB_VERSION` vb.).
2. İstersen paket klasörüne `CHANGELOG.md` ekle; `## 1.2.3` başlığının altı release notu olur.
   Yoksa son commit mesajı kullanılır.
3. `main`'e push et.

GitHub Actions sürümü değişen her paket için `dist/<slug>.zip` üretir, `<slug>-v<sürüm>` tag'i ile
Release açar ve güncelleme sunucusunun önbelleğini boşaltır. Birkaç dakika içinde sitelerde
**Başlangıç › Güncellemeler** ekranında görünür.

- Sürümde `-` varsa (`1.3.0-beta.1`) pre-release olur; yalnız `channel => 'beta'` olan siteler görür.
- Sürüm geri giderse (yayınlanmış en yüksek sürümden küçükse) iş hata verir.
- Elle tetiklemek: Actions › Paket release › Run workflow (isteğe bağlı `plugins/flx-forms`).

Yerelde zip almak: `bin/build.sh plugins/flx-forms` → `dist/flx-forms.zip`.
Pakete girmemesi gereken dosyalar için paket klasörüne `.distignore` koy (satır başına bir desen).
Varsayılan olarak `.git*`, `.github`, `node_modules`, `tests`, `CHANGELOG.md` girmez.

### Yeni paket eklemek

`plugins/<slug>/` ya da `themes/<slug>/` klasörünü aç, `Version:` başlığıyla push et. Sunucu paketi
release'den tanır, ayrıca ayar gerekmez. Siteye ilk kurulum: **FluxWP Panel › Paketler › Kur**.

### Sunucu ve siteler

Güncelleme sunucusu ayrı repoda: [FluxWP/updater](https://github.com/FluxWP/updater) (`updater.fluxwp.com`).
Sitelerde `plugins/flx-setup` kurulu olmalı; kurulum adımları o reponun README'sinde.

## npm paketleri

Açık TypeScript paketleri npm'de [`@fluxwp`](https://www.npmjs.com/org/fluxwp) altında yayınlanır (herkese açık, provenance imzalı). Herkes kendi eklentisi için FluxWP ile aynı kabukta wp-admin ekranı yazabilir: [`@fluxwp/plugin-kit`](https://www.npmjs.com/package/@fluxwp/plugin-kit) ile başla.

| Paket | | Sürüm |
|---|---|---|
| [`@fluxwp/plugin-kit`](https://www.npmjs.com/package/@fluxwp/plugin-kit) | Kendi WordPress eklentin için wp-admin React ekranları (Vite preset, `flx-kit` codegen) | [![npm](https://img.shields.io/npm/v/@fluxwp/plugin-kit?label=)](https://www.npmjs.com/package/@fluxwp/plugin-kit) |
| [`@fluxwp/graphql`](https://www.npmjs.com/package/@fluxwp/graphql) | Flux GraphQL (WPGraphQL) için tipli GraphQL istemcisi ve React hook'ları | [![npm](https://img.shields.io/npm/v/@fluxwp/graphql?label=)](https://www.npmjs.com/package/@fluxwp/graphql) |
| [`@fluxwp/host`](https://www.npmjs.com/package/@fluxwp/host) | Ekranın host bağlamı: site istemcisi, önbellek kapsamı, linkler | [![npm](https://img.shields.io/npm/v/@fluxwp/host?label=)](https://www.npmjs.com/package/@fluxwp/host) |
| [`@fluxwp/ui`](https://www.npmjs.com/package/@fluxwp/ui) | React UI kit: Check, DatePicker, Modal, Icon … | [![npm](https://img.shields.io/npm/v/@fluxwp/ui?label=)](https://www.npmjs.com/package/@fluxwp/ui) |
| [`@fluxwp/core`](https://www.npmjs.com/package/@fluxwp/core) | WordPress REST istemcisi, giriş (OAuth PKCE, uygulama şifreleri), hesaplar, i18n | [![npm](https://img.shields.io/npm/v/@fluxwp/core?label=)](https://www.npmjs.com/package/@fluxwp/core) |
| [`@fluxwp/tokens`](https://www.npmjs.com/package/@fluxwp/tokens) | Tasarım token'ları: renk, boşluk, köşe, yazı, açık / koyu | [![npm](https://img.shields.io/npm/v/@fluxwp/tokens?label=)](https://www.npmjs.com/package/@fluxwp/tokens) |

`main`'de sürüm değişince `.github/workflows/npm-publish.yml` yayınlar (kaynak `packages/`, npm README'leri `tools/npm/readme/`).

## Docker

Coolify ve düz Docker Compose için hazır WordPress yığınları (MariaDB, MySQL, MariaDB + Redis, nginx + PHP-FPM) kendi reposunda: [FluxWP/docker-wordpress](https://github.com/FluxWP/docker-wordpress); böylece buradaki eklenti ve tema release'leri Docker sitelerini yeniden deploy etmez. Worker ilk açılışta WordPress'i ve FluxWP Panel'i kurar. İmajlar: `ghcr.io/fluxwp/wordpress`, her gün amd64 ve arm64 için yeniden build edilir.

## Masaüstü ve mobil uygulama, ortak TS paketleri

Masaüstü/web uygulaması (React + Tauri), mobil uygulama (Expo, [apps/mobile](apps/mobile/README.tr.md)) ve eklenti panellerinin de kullandığı ortak katman kökte: `packages/` (core, tokens, manifest, runtime, ui, modules, panel), `apps/desktop`, `apps/mobile`, `apps/wp-embed`, `brands/`. `core`, `tokens`, `manifest` ve `runtime` platformdan bağımsızdır (DOM ya da React Native yok); uygulama sözleşmeleri ve JSON Schema'ları `packages/manifest`'te. React tüm workspace'te Expo'nun sürümüne sabitli. Paket yöneticisi Bun: `bun install`, `bun run dev`. Ayrıntı: [docs/fluxapp/README.md](docs/fluxapp/README.md).

## Geliştirici

FluxWP, **Ahmet Yılmaz** ([@sharkpaw](https://github.com/sharkpaw)) tarafından yürütülmekte ve geliştirilmektedir.

<table><tr><td align="center"><a href="https://github.com/sharkpaw"><img src="https://github.com/sharkpaw.png?size=120" width="64" alt="Ahmet Yılmaz"><br><b>Ahmet Yılmaz</b></a><br><sub>Proje lideri · Maintainer</sub></td></tr></table>

### Katkıda bulunanlar

Issue ve pull request'ler açıktır. Katkıda bulunanlar burada listelenecek.

## Lisans

Tüm paketler [GNU Genel Kamu Lisansı v2 veya üzeri](https://www.gnu.org/licenses/gpl-2.0.html) ile yayınlanır.<br>FluxWP tarafından geliştirilmiştir.

<!-- translation-coverage:start -->
## Dil dosyalarının kapsamı

İngilizce kaynakla karşılaştırılan, boş olmayan ve biçimi geçerli kayıt yüzdesidir; dil kalitesi onayı değildir. Kaynakla aynı kalan değerler (ör. marka adları) geçerli sayılır ve JSON raporunda ayrıca gösterilir. Yeni metin eklendiğinde komutu yeniden çalıştırın.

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

[Dil ekleme rehberi](tools/site-translations/LANGUAGES.tr.md)
<!-- translation-coverage:end -->
