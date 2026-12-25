# Değişiklikler

## 3.0.1

- `/favicon.ico` artık 403 vermez: site simgesi, yükleme klasörü dışarıya kapalı olan sitelerde de herkese açık adresinden açılır.

## 3.0.0

- Sürüm numarası 3.0.0 oldu: bütün FluxWP eklentileri artık aynı numaradan devam ediyor. Ayarlar ve veriler aynen kalır.
- Site haritası: Flux Commerce'te "Gizli ürün" seçilen ürünler artık site haritasında ve llms.txt'de görünmez.
- WordPress 7.2'nin kaldırdığı iki site haritası kancası artık kullanılmaz.
- Eklentinin dosyaları her istekte değil, yalnız gerektiğinde yüklenir; panel ve site daha az bellek kullanır.

## 1.19.0

- Kalan alanlar da panelin ortak ReUI bileşenlerine geçti.
- Site denetimindeki önem rozetleri (Kritik, Yüksek, Orta, Düşük) açık ve koyu temada, her vurgu renginde okunur.

## 1.18.3

- Flux Blocks sayfa bölümlerinin yazıları ve görselleri okunur: otomatik açıklama, paylaşım görseli, SEO kontrolü (başlıklar, alt metinler, kelime sayısı) ve soru cevap bölümünden FAQ verisi. Başka eklentiler `flxseo_faq_items` filtresiyle soru ekleyebilir.
- Bölümle başlayan sayfada başlık (H1) bölümün içindedir; SEO kontrolü bunu artık hata saymıyor.

## 1.18.2

- Ekranlar panelin renklerini birebir kullanıyor: düğme, menü, sekme ve satırların üzerinde, basılı, seçili ve odak halleri her yerde aynı. Koyu temada kart ve alanlar çevresiyle aynı tonda; telefonda açılır menüler alttan tam genişlikte açılır.
- Sayfalar daha az iş yükler: ayarlar tek sorguda okunur, eklentinin dosyaları her açılışta yeniden taranmaz, ekranın verisi yalnız gereken GraphQL şemasıyla hazırlanır (Flux GraphQL 0.10.0 ile).

## 1.18.1

- Tarayıcıya gönderilen statik dosyalar artık ortak /assets/ dizininde içerik değişene kadar sabit kalan adlarla yayımlanır. Eski dosya adreslerini kullanan sayfa ve CDN önbelleklerini güncellemeden sonra temizleyin.

## 1.18.0

- Genel ayarlar, kurum ve sosyal ağ bilgileri, SEO kontrolü ve site denetimi ortak ReUI bileşenlerini kullanıyor.
- SEO kontrolünde bir içeriği seçtiğinizde o içeriğe ait öneriler sağ panelde açılıyor.

## 1.17.3
- **Güncelleme sırasında ekran çökmez** (Ahmet): site bakımdayken (eklenti güncellemesi) GraphQL'in 503 cevabı artık veri sanılmıyor; ekran "Bu ekran yüklenemedi" diye komple düşmüyor. Okuma ~2,5 dakika kendiliğinden tekrar denenir; bu sırada ekranın üstünde "Site şu an yanıt vermiyor, yeniden deneniyor…" çubuğu görünür, ekran kullanılabilir kalır. Denemeler biterse çubukta "Tekrar dene" düğmesi olur ve arka planda 20 sn'de bir denenmeye devam eder.
- Bir ekran yine de hata verirse "Tekrar dene" ile sayfayı yenilemeden yeniden açılır; site bakımdan çıkınca kendiliğinden geri gelir.

## 1.17.2
- **Boş arşivler noindex** (Search Console "Soft 404"): ürünü olmayan mağaza, boş ürün kategorisi ya da boş yazı kategorisi her dilde 200 + "No results found" dönüyordu. Bu arşivler artık içerik gelene kadar `noindex, follow`.
- **Boş mağaza site haritasından çıkar**: yayında ürün yokken WooCommerce mağaza sayfası `/wp-sitemap.xml`'e girmez, ilk ürünle geri gelir.

## 1.17.1
- **WebMCP araçları sayfa açılışında kayıtlı**: LiteSpeed Cache "JS geciktir" (ve WP Rocket, Rocket Loader, Autoptimize, WP Meteor) satır içi WebMCP betiğini `type="litespeed/javascript"` yapıp kullanıcı etkileşimine kadar bekletiyordu; tarayıcı ajanı açılışta hiç araç görmüyordu. Betik artık bu eklentilerin dışlama öznitelikleriyle (`data-no-optimize`, `data-no-defer`, `data-cfasync="false"`, `nowprocket` …) ve LiteSpeed dışlama listeleriyle basılır.
- Site denetimi: WebMCP betiği bir hız eklentisince bekletiliyorsa "No WebMCP tools are registered on page load" uyarısı betik parçasıyla birlikte çıkar.
- **Kurum schema adresi**: tek satır profil adresi `streetAddress`, `addressLocality`, `addressRegion` (İlçe / İl), `postalCode` olarak ayrılır. Ülke artık önce adresin son parçasından okunur (Türkiye → TR); WooCommerce'in kurulum varsayılanı "US" Türkiye'deki kurumu ABD gösteriyordu. Ülke adları `flxseo_country_names` filtresiyle genişler.

## 1.17.0
- **Canlı güvenlik kontrolü** (Site denetimi): site kendi alan adına dışarıdan bakar. Sertifika güveni ve bitişine kalan gün, eski TLS 1.0/1.1, http → https, güvenlik başlıkları (HSTS, nosniff, Referrer-Policy, Permissions-Policy, çerçeve koruması, CSP, sürüm gösteren Server/X-Powered-By, Secure'suz çerez), açıkta kalmaması gereken dosyalar (.git, .env, wp-config yedekleri, debug.log, docker-compose, .htaccess, SQL yedeği) ve dizin listesi, REST kullanıcı listesi, ?author=1, xmlrpc.php, wp-login.php, kurulum ekranı, readme.html, GraphQL şema/kullanıcı sorgusu, SPF/DMARC/DKIM/CAA/MX. Gruplu tablo + uyarılar yeni **Güvenlik** bölümünde öneri olarak; otomatik denetime de girer (Ayarlar › "Canlı güvenlik kontrolünü de çalıştır"). Yalnız okur; DNS `dns_get_record`, TLS `stream_socket_client` (Hostinger'da dig/openssl yok), istekler `flx_safe_remote_request`, yönlendirme izlenmez.
- **Sıkılaştırma** (tek tık düzeltme + Ayarlar): kullanıcı adlarını girişsiz ziyaretçiden gizle (REST listesi, ?author=N 404, kullanıcı site haritası, oEmbed yazar adı; varsayılan açık), sürüm izlerini gizle (X-Powered-By, generator, readme.html; varsayılan açık, WordPress güncellemesinden sonra readme yine silinir), XML-RPC'yi kapat (varsayılan kapalı; Jetpack kullanan açık bırakır), Permissions-Policy (kamera/mikrofon/konum kapalı, varsayılan kapalı).
- MCP `flxseo_site_audit`: `live=true` canlı kontrolü çalıştırır, özet `live` alanında. GraphQL: `FlxSeoAudit.live`, `flxSeoAuditRun(mode: LIVE)`.

## 1.16.1
- Yönetim ekranları için dil katalogları güncellendi.


## 1.16.0
- SEO ekranı eski klasik ekranla birebir: Genel ve Kurum ve sosyal sekmeleri WordPress ayar tablosu düzeninde (onay kutuları, alan genişlikleri, açıklamalar, "Değişiklikleri kaydet"), başlık altında açıklama satırı.
- SEO kontrolü: klasik tablo; giriş cümlesinde sayılar kalın, öneri olan içerik sayısı 100 ile sınırlı değil.
- Site denetimi ve Ayarlar: klasik kartlar, puan halkaları, öneri listesi, rapor geçmişi (yığılmış öneri grafiği, mobil/masaüstü seçmeli puan grafiği, değişiklik açılır listesi); Ayarlar iki sütun (ayarlar + Yeni site yapım rehberi).
- IndexNow "Tüm siteyi şimdi bildir" düğmesi her zaman basılabilir.

## 1.15.0
- **AI/MCP:** var olan içeriği konumlu düzenleme: `flxseo_content_blocks` (üst düzey blokların sıralı dökümü) ve `flxseo_insert_image` (medya kütüphanesinden görseli bloğun sonrasına, başlığın altına ya da en başa/sona ekler; gövdenin kalanına dokunmaz). Ajan ve sohbet "şu taslağa aralara resim ekle" işini bununla yapar.

## 1.14.2
- Uyarı rozetlerinin (sekme güncelleme sayacı, yavaş istek işareti) içindeki yazı beyaz; koyu modda rozet zemini daha koyu amber. Ortak modül paketi yenilendi.

## 1.14.1
- Panel yüzeyleri (düğme, etiket, kenarlık) krem yerine nötr gri; ortak modül paketi yenilendi.

## 1.14.0
- Rapor geçmişi grafikleri (öneriler, PageSpeed puanları) etkileşimli ortak grafiğe geçti: tarih tarih ipucu, legend'dan seri aç/kapa, koyu/açık tema, mobilde tam genişlik. Ortak modül paketi yenilendi.

## 1.13.3
- Güvenlik: MCP ile adresten görsel yükleme ortak denetimli indirmeden (flx-brand `flx_safe_download`) geçer: yalnız herkese açık adresler, her yönlendirme yeniden denetlenir.

## 1.13.2
- Ekran ortak FluxWP kabuğuna taşındı: başlık, simge, sekmeler, kenar boşlukları, en fazla genişlik ve güvenli alan (safe area) bütün Flux ekranlarında aynı. Sekmeler eski Flux Admin sekmeleri gibi alt çizgili; taşarsa sayfa değil sekme çubuğu kayar. Ortak modül paketi yenilendi.
- Öneriler ve rapor geçmişi başlıkları, durum çipleri görünür: SEO sınıf öneki `flxseo-` oldu, Sertifikalar'ın genel `.flxs-*` stilleri artık bunları kırpmıyor.

## 1.13.1
- SEO ekranının önem rengi sınıfları (`.is-critical`, `.is-high`, `.is-good`, `.is-c1` …) yalnız SEO ekranında geçerli; FluxApp'te başka ekranlardaki aynı adlı sınıfları boyamaz.

## 1.13.0
- Klasik (PHP) SEO sekmeleri (Genel, Kurum ve sosyal, SEO kontrolü, Site denetimi, Ayarlar) kaldırıldı; wp-admin'de yalnız React ekranı açılır. "Klasik görünüm" bağlantısı, kullanıcı başına görünüm tercihi (`flxseo_ui`), `options.php` ayar formu, eski uçlar (`wp_ajax_flxseo_audit_local`, `wp_ajax_flxseo_audit_psi`, `admin-post` `flxseo_audit_settings`, `flxseo_audit_fix`, `flxseo_guide`, `flxseo_indexnow_all`) ve sayfa çizen yardımcılar (geçmiş grafikleri, puan halkaları) silindi. Ekran açılamazsa boş sayfa yerine "Bu ekran yüklenemedi" uyarısı ve yenile düğmesi görünür.

## 1.12.1
- Ortak modül paketi yenilendi: ekranın parçaları sayfa başında birlikte iner, giriş dosyası iki kez çalışmaz, ayar ekranlarında ilk karede yükleniyor göstergesi çıkmaz.

## 1.12.0
- FluxWP mobil uygulamasında SEO (denetim özeti, bulgular ve tek dokunuşla düzeltme, içerik kontrolü, denetim geçmişi, ayarlar; denetim ve PageSpeed başlatma) artık web görünümü yerine uygulamanın kendi ekranlarında açılır (manifest `app/manifest.json`, veri GraphQL'den). Masaüstü ve wp-admin aynı React ekranında kalır. Yeni metinlerin Türkçesi eklendi.

## 1.11.1
- SEO ekranı Flux GraphQL ekran kabuğuyla açılır: ayarlar PHP'den hazır gelir, diğer Flux ekranlarına menüden geçiş sayfa yenilemeden olur.

## 1.11.0
- SEO ekranı yenilendi: Genel, Kurum ve sosyal, SEO kontrolü, Site denetimi ve Ayarlar sekmeleri aynı özelliklerle ortak FluxWP ekranında; açık/koyu temaya uyar ve FluxWP uygulamasında da açılır. wp-admin'de varsayılan budur; eski görünüm "Klasik görünüm" bağlantısıyla açılır (kullanıcı başına hatırlanır). Yapıştırılan `<meta>` doğrulama etiketi yine yalnız içerik değerine indirilir.
- Tüm işlemler GraphQL'de: ayarlar `flxSettings.flxseo` / `flxSettingsUpdate`, `flxSeoAudit`, `flxSeoAuditHistory`, `flxSeoContentCheck`, `flxSeoSetup`, `flxSeoGuide`, `flxSeoAuditRun`, `flxSeoFixApply`, `flxSeoPsiKeySave`, `flxSeoIndexNowSubmit`, `flxSeoContentSet`. Her içerik türü ve terimde `flxSeo` alanı sayfa başı verisini (başlık, açıklama, noindex, görsel) verir; odak anahtar kelimeyi yalnız editörler okur. PageSpeed anahtarı hiçbir yanıtta dönmez. Belge: docs/flx-seo/GRAPHQL.md.
- Klasik ekranlar ve GraphQL aynı servis katmanını kullanır (denetim, ayar durumu, içerik SEO'su).
- `flxseo` seçeneği artık her yazımda (ön ayar, MCP, kod) doğrulanır; seçenek yazılınca önbellek hemen tazelenir.
- Denetim önerilerinin metinleri İngilizce kaynaktan çevrilir.
- Gereksinim: Flux GraphQL, PHP 8.1, WordPress 6.5.

## 1.10.0
- **Content-Signal:** robots.txt'nin `User-agent: *` grubuna `Content-Signal: search=yes, ai-input=yes, ai-train=no` satırı eklenir. Üç değer SEO › Ayarlar › Ajan uyumu'ndan seçilir (İzinli / İzin yok / Belirtilmedi), satır kapatılabilir. Filtre `flxseo_content_signal`.
- **Sitemap lastmod:** sitemap dizinindeki her alt sitemap'e (o sayfadaki en yeni adresin tarihi) ve kategori/etiket sitemap'lerine `<lastmod>` eklenir. Hesap önbellekte; içerik değişince silinir.
- **Markdown sunma:** `Accept: text/markdown` isteyen ajana sayfanın ana içeriği Markdown olarak döner (başta title/url/description/lang). Sayfalar `Vary: Accept` gönderir, Markdown yanıtı önbelleğe girmez; LiteSpeed sunucusunda .htaccess'in başına küçük bir "Flux SEO Markdown" bloğu yazılır (Markdown isteği sunucu önbelleğini atlar, ayar kapanınca ya da eklenti devre dışı kalınca silinir). Filtreler `flxseo_markdown`, `flxseo_markdown_eligible`.
- **WebMCP araçları:** sayfa açılınca tarayıcı ajanlarına `search_site`, `read_page` (Markdown) ve `site_overview` (llms.txt) araçları `document.modelContext` / `navigator.modelContext.registerTool()` ile kaydedilir. Filtre `flxseo_webmcp_config`.
- **Kurum schema'sı:** telefon, adres ve e-posta boşsa Flux Setup kurum profilinden okunur; `contactPoint` eklenir; ülke artık sabit "TR" değil (yeni Ülke alanı, yoksa WooCommerce mağaza ülkesi). Filtreler `flxseo_org_contact`, `flxseo_contact_url`.
- **Site denetimi yeni kontroller:** Content-Signal yok, sitemap'te lastmod yok, kurum schema'sında telefon/adres eksik, ana sayfadan hakkımızda/iletişim/yasal sayfa bağlantısı yok (mailto sayılmaz), Markdown sunulmuyor, WebMCP aracı kayıtlı değil, MCP Server Card yok. Ajan uyumu özetine eklendi; Content-Signal ve Markdown tek tıkla açılır.

## 1.9.1
- Yazılar sayfası (ör. /news/) ve WooCommerce mağaza sayfası, sayfanın SEO alanına yazılan başlığı kullanıyor (önceden WordPress varsayılanı "News – Site" çıkıyordu). Mağaza sayfasının SEO açıklaması da kullanılır.
- Sepet, ödeme ve Hesabım sayfalarında açıklama artık sayfa içeriğinden (boş sepet metni, ürün önerileri) üretilmiyor; SEO alanı ya da özet yoksa site açıklaması kullanılır.

## 1.9.0
- MCP aracı `flxseo_order_summary` artık geçmiş bir günü de verir: `date` (Y-m-d, ör. dün) ile o günün ödenmiş sipariş, ciro, bekleyen ve iptal özeti; `recent` o günün son siparişleri olur.
- `compare=true` ile bir önceki günün özeti (`previous`) ve fark (`change`: diff + yüzde) da döner. Günlük brifing artık "dün"ü önceki günle karşılaştırabilir.
- Parametresiz çağrı eskisi gibi bugünü verir (TV sipariş paneli etkilenmez). Geçersiz ya da gelecek tarih açık bir hata döner.

## 1.8.9
- Sayfa yenilenince sekmede önce FluxWP simgesi, sonra sitenin simgesi görünüyordu. Sitenin simgesi (kurum profili ya da ön ayar) varsa artık ilk HTML'de yalnız o yazılır, FluxWP simgesi hiç basılmaz. /favicon.ico ve /site.webmanifest de sitenin simgesini verir.
- Yeni filtre `flx_custom_favicon` (adres); favicon yazılınca `flx_favicon_printed` çalışır, tema ve ön ayarlar ikinci simge basmaz.

## 1.8.8
- SEO API yanıtları ortak önbelleksiz başlıkları kullanır. CDN işareti durur.

## 1.8.7
- Çevirilerde yer tutucuların (%s, %d, {ad}) yanında silinmiş boşluklar geri geldi (TR, DE, ES, FR, PT, RU, AR); .po/.mo/.l10n.php/JSON paketleri güncellendi.

## 1.8.6
- The scheduled-audit step (`admin-ajax.php?action=flxseo_audit_tick`) is no longer public. It runs for a logged-in user with `manage_options` and the `flxseo_audit_tick` nonce, or for this site's loopback carrying the per-audit token stored on the job. The token is created when the audit starts, checked with `hash_equals`, and deleted with the job. A lock still stops two ticks from running the same step. The shutdown nudge only opens a due job and sends that loopback, so the audit still advances after the screen is closed; the hourly WP-Cron event still runs a step itself, so the audit also advances where loopback requests are blocked.
- PageSpeed inside a web request waits at most 40 seconds (`set_time_limit` follows that budget). A timeout is stored as a failed step and the audit continues with the next step. CLI keeps the 90 second wait.

## 1.8.5
- Redirect conventional child names such as `/category-sitemap.xml` and `/page-sitemap2.xml` to existing core sitemap URLs. Preserve unknown, excluded, empty and out-of-range sitemap 404s and honor the global sitemap switch.

## 1.8.4
- Remove legacy translation response framing from source IDs and all language packs; headings no longer display literal newline escapes.
- Refresh current English and Turkish product screenshots and browser walkthroughs, including mobile and dark views.


## 1.8.3
- Add native WordPress language packs for German, Spanish, French, Brazilian Portuguese, Japanese, Simplified Chinese, Arabic and Russian. English-keyed JSON catalogs preserve legacy gettext compatibility; no Flux Lang dependency.

## 1.8.2
- **PHP güvenlik uyarısı** (Sistem Kontrolü › Güvenlik ve Site denetimi): çalışan PHP, PHP2Shell (CVE-2026-109618, CVE-2026-109619) açığına karşı yamasızsa (8.2.35, 8.3.36, 8.4.27, 8.5.12 altı) ya da desteklenmeyen bir daldaysa (8.1 ve öncesi) hata/kritik bulgu.
- `session.upload_progress.enabled` açıksa uyarı (PHP yamasızsa hata).
- Sürüm tablosu `flxseo_php_security_table` filtresiyle güncellenebilir (açık adı, sürüm notları adresi, dal başına yamalı sürüm).

## 1.8.1
- Eksik çeviriler eklendi. Arayüz WordPress dilini izler: Türkçe sitede Türkçe, İngilizce sitede (en_US ve en_GB gibi) İngilizce metin gelir.


## 1.8.0
- Uygulama ayarları (ayar köprüsü) ve site denetimi (`flx-seo/v1/audit`).

## 1.7.1
- **Siteye özel sabit değer kalmadı.** Kurum schema'sına her sitede yazılan fidan/ağaçlandırma konuları (`knowsAbout`), `areaServed: Türkiye` ve "Fidan bağışı yap" `DonateAction` kaldırıldı. Yerine SEO › Kurum ve sosyal'de **Uzmanlık konuları**, **Hizmet bölgesi** ve **Bağış çağrısı** (ad + adres) ayarları geldi; boşsa schema'ya eklenmez. Ön ayarlar Flux Setup ile doldurur.
- Bağış/fidan sayfalarının ve etkinlik/proje arşivlerinin sabit SEO metinleri çıkarıldı; ön ayarlar `flxseo_keyword_pages` ve `flxseo_keyword_archives` filtreleriyle verir (değişince boş alanlara bir kez yazılır, elle girilene dokunulmaz).
- Makale sayılan yazı türleri `flxseo_article_types` filtresiyle (varsayılan yalnız `post`; ön ayar `etkinlik`, `proje` ekler). Bağış adresi için `flxseo_donate_url` filtresi.
- HTML yorumundaki eski ad "Flux SEO" oldu.

## 1.7.0
- **Arama motorları** bölümü (SEO › Genel): Google Search Console, Bing Webmaster Tools ve Yandex Webmaster için panel bağlantıları, adım adım ipucu ve doğrulama alanları; kopyalanabilir sitemap adresi. Bing'de "Google Search Console'dan içe aktar" yolu öne çıkarıldı (kod gerekmez). Tam `<meta>` etiketi yapıştırılabilir.
- **IndexNow ilk bildirim:** IndexNow açıkken site hiç toplu bildirilmediyse tüm site bir kez kendiliğinden Bing, Yandex, Seznam ve Naver'e gönderilir (cron'a bağlı değil; yönetim panelinde yanıt gönderildikten sonra). IndexNow yeniden açılınca ya da site arama motorlarına açılınca tekrarlanır.
- IndexNow toplu bildirimine kategori arşivleri eklendi; sepet, ödeme, Hesabım ve alt sayfaları (ör. order-received) "noindex" ayarı açıkken gönderilmez. Yeni filtre `flxseo_indexnow_all_urls`.
- Site denetimine yeni kontroller: robots.txt Bingbot/YandexBot/DuckDuckBot'u engelliyor (yüksek), robots.txt'de Sitemap satırı yok, IndexNow kapalı (tek tık düzeltme `flxseo_indexnow`), IndexNow anahtar dosyası açılmıyor ya da son bildirim hatalı, Bing/Yandex doğrulama kodu yok.
- Sistem Kontrolü'nde Bing ve Yandex doğrulama + IndexNow durumu. MCP `seo.setting` Yandex doğrulama kodunu da yazar.
- Arama motoru ve IndexNow metinleri çevrilebilir (TR + EN).

## 1.6.2
- Site denetimi yanlış uyarı vermiyor: `<template>` içindeki öğeler (ör. WooCommerce mini sepetinin şablonları) artık alt metinsiz görsel, adsız düğme, etiketsiz alan ve liste dışı `<li>` sayılmıyor; tarayıcı bunları çizmez.
- "İlk ekrandaki görsel lazy yükleniyor" kontrolü `skip-lazy`, `no-lazyload` sınıflarını ve `data-no-lazy`'yi hariç tutma işareti olarak tanır (önceden "no-lazyload" içindeki "lazy" yüzünden logoyu lazy sanıyordu).
- FluxWP imzası (flx-brand 1.1.1) koyu zeminde soluk değil.

## 1.6.1
- Metinler: MCP ekranı adresi "Flux AI & MCP › MCP".

## 1.6.0
- MCP araç adları önek aldı: `site_info` → `flxseo_site_info`, `list_content` → `flxseo_list_content` … `order_summary` → `flxseo_order_summary` (24 araç). Eski adlar alias olarak çalışmaya devam eder (Flux AI 0.8.0+): bağlı asistanlar ve araçla sınırlı anahtarlar bozulmaz. Talimatlar, istemler ve site yapım rehberi yeni adları kullanır.

## 1.5.1
- PageSpeed Insights isteği site adresini `Referer` olarak gönderir: "Web siteleri" (HTTP referrer) kısıtlı API anahtarları artık "Requests from referer <empty> are blocked" hatası vermez. Anahtarın izinli siteler listesinde sitenin adresi (ör. `example.com/*`) olmalı.

## 1.5.0
- **MCP sunucusu Flux AI'ya taşındı.** Sunucu, anahtarlar ve kayıtlar artık **Flux AI › MCP** ekranında (Flux AI 0.7.0+). Flux SEO yalnız kendi araçlarını (`flx_mcp_tools`), istemlerini (`flx_mcp_prompts`), kaynaklarını (`flx_mcp_resources`) ve talimatlarını (`flx_mcp_instructions`) kaydeder; adres ve araç adları aynı.
- Menü adı **SEO & MCP → SEO**; "Yapay zekâ (MCP)" sekmesi kaldırıldı, eski adres Flux AI › MCP'ye yönlenir. Eski anahtarlar Flux AI'ya kendiliğinden geçer.
- Flux AI kurulu değilse SEO ekranında ve Sistem Kontrolü'nde uyarı çıkar.

## 1.4.2
- Rapor geçmişinde iki grafik: öneri sayısı (önceliğe göre yığılmış, eksen ve açıklamalı) ve PageSpeed puanları (Performans, Erişilebilirlik, En iyi uygulamalar, SEO çizgileri; Mobil / Masaüstü seçmeli).
- Geçmiş tablosunda mobil ve masaüstü puanları + LCP birlikte.
- Yeni **SEO & MCP › Ayarlar** sekmesi: denetim ayarları (PageSpeed anahtarı, otomatik denetim, ajan uyumu, güvenlik başlıkları) ve yeni site yapım rehberi Site denetimi sekmesinden buraya taşındı.

## 1.4.1
- Site denetimi başka paketlerin tek tık düzeltmelerini de çalıştırır (`flx_system_fixes` › `current` / `run`). Flux Speed 0.5.0 kuruluysa engelleyen CSS, kullanılmayan CSS, sıkıştırılmamış CSS/JS, viewport yakınlaştırma kilidi, yazı tipleri ve emoji bulgularında "Flux Speed (tek tık)" düğmesi çıkar.

## 1.4.0
- **Rapor geçmişi**: her denetim (elle, otomatik, yapay zekâ, düzeltme sonrası) özetiyle saklanır (son 90). Panelde önceliğe göre yığılmış eğilim grafiği ve tablo: tarih, nasıl çalıştığı, öncelik sayıları, mobil PageSpeed puanları + LCP, önceki rapora göre yeni ve çözülen öneriler.
- **Otomatik denetim**: her gün ya da haftada bir (gün ve saat seçilir, sitenin saat dilimi), isteğe bağlı PageSpeed mobil + masaüstü dahil. Arka planda adım adım çalışır (PHP süre sınırına takılmaz); WP-Cron çalışmasa da ilk istekte başlar.
- Yeni kritik ya da yüksek öncelikli öneri çıkınca e-posta (adres seçilebilir, boşsa site yöneticisi).
- Yeni MCP aracı `site_audit_history` (geçmiş raporlar + takvim); Flux AI sohbetinde de var. `site_audit` her çalıştırmayı geçmişe yazar.

## 1.3.0
- Yeni **SEO & MCP › Site denetimi**: PageSpeed Insights'ın beş başlığı (Performans, Erişilebilirlik, En iyi uygulamalar, SEO, Ajan uyumu) önceliğe göre (kritik, yüksek, orta, düşük). Her öneride nasıl düzeltilir, sorunlu öğeler ve düzeltme yeri. Menüde kritik + yüksek sayısı, Sistem Kontrolü'nde "Site denetimi" satırı.
- Site içi denetim anahtarsız ve günde bir kendiliğinden: viewport yakınlaştırma kilidi, ARIA rolleri (tablist › tab, gerekli üst öğe), liste dışı `<li>`, adsız bağlantı/düğme/alan, yinelenen id, aynı başlıklı yayınlar ve aynı metinli farklı bağlantılar, engelleyen CSS/JS, DOM boyutu, boyutsuz ve lazy ilk görsel, font-display, güvenlik başlıkları, robots.txt, llms.txt, WebMCP.
- İsteğe bağlı PageSpeed Insights API ölçümü (mobil + masaüstü): Lighthouse puanları, Core Web Vitals ve tüm başarısız denetimler. API anahtarı panelden.
- Ajan uyumu: `/llms.txt` site adı, açıklama, menü sayfaları ve son içeriklerden kendiliğinden üretilir (varsayılan açık); arama formuna WebMCP `toolname` (varsayılan açık).
- İsteğe bağlı güvenlik başlıkları (varsayılan kapalı, tek tıkla açılır): X-Frame-Options + frame-ancestors, COOP same-origin-allow-popups, temel CSP, HSTS includeSubDomains/preload. Açıkken WordPress sürüm etiketi gizlenir.
- **Site yapım rehberi** (TR + EN Markdown): yeni sayfa, tema ve ön ayarlar için SEO, performans, erişilebilirlik, güvenlik ve ajan uyumu kuralları + yayın öncesi kontrol listesi. Panelden indirilir; MCP aracı `site_build_guide`, kaynak `flxseo://guide/site-build`.
- Yeni MCP araçları `site_audit` ve `site_build_guide`, istem `site_audit_fix`, MCP kaynakları (resources/list, resources/read). Flux AI sohbetine araç olarak kendiliğinden gelir; sohbet talimatı sayfa işinde önce rehberi okumasını söyler.
- Tek tık düzeltmeler `flx_system_fixes` ile (`flxseo_llms`, `flxseo_webmcp`, `flxseo_headers`, `flxseo_hsts`); Flux Setup ayar şemasına `flxseo` alanları.
- Çeviri: yeni metinler i18n (TR kaynak + `languages/flx-seo-en_US`).

## 1.2.12
- Tarih ve "… önce" metinleri artık kullanıcının dilinde, tek ortak yardımcıdan (FluxWP `flx_date` / `flx_time_ago`, flx-brand 1.1.0): "31 minutes önce", "August 10" gibi Türkçe/İngilizce karışımı kalmadı; çekirdek dil paketi inmemiş olsa da TR ve EN ay/gün adları doğru.

## 1.2.11
- MCP ayarları: "(yalnız okuma)" etiketi açık zeminde okunur.

## 1.2.10
- Ana sayfada og:title artık site adı değil, sayfa başlığıyla aynı (sayfanın SEO başlığı ya da Ana sayfa başlığı ayarı, çevirisiyle). Yeni filtre `flxseo_og` (Open Graph etiketleri dizisi).

## 1.2.9
- Düzeltme: Flux Setup ön ayarı (ör. fluxwp.com) Flux SEO ayarlarından yalnız birkaçını yazınca kayıt filtresi yazılmayan tüm açık/kapalı ayarları 0 yapıyordu. SEO çıktısı, noindex kuralları, otomatik alt metin ve IndexNow birlikte kapanıyordu ("SEO çıktısı kapalı"). Artık gönderilmeyen alan eski değerini korur; ayar formu kapalı kutular için gizli 0 gönderir. Bu yüzden kapanmış sitelerde (hepsi 0) güncellemeden sonra ayarlar bir kez varsayılanlarına döner.
- Varsayılanlar siteden bağımsız: site adı, kurum adı, ana sayfa başlığı ve açıklaması boş gelir ve boşken WordPress'in site adı ve sloganı kullanılır. Ayar sayfası hiç açılmasa da her sayfada başlık, açıklama, Open Graph ve schema dolu çıkar. Eski "Örnek Vakfı" örnek değerleri ve onları yazan eski geçişler kaldırıldı.
- Sistem Kontrolü: SEO çıktısı kapalıysa hata değil uyarı (SEO isteğe bağlı). Başka bir SEO eklentisi etkinse bilgi satırı. Kurum bilgilerinde yalnız telefon/adres eksikse bilgi; e-posta eksikse uyarı.

## 1.2.8
- Favicon yenilendi: FluxWP işareti tam kare zemin yerine kendi şekliyle, beyaz kontur ve ince gölge çizgisiyle (açık ve koyu sekmede okunur). SVG, favicon.ico (16/32/48) ve 32/48/96 PNG. Kökteki önceki FluxWP favicon.ico kopyası da yenilenir. Ana ekran simgeleri (180/192/512) değişmedi.

## 1.2.7
- Site simgesi (apple-touch, 96/192/512): içteki FluxWP işareti büyütüldü; iOS simgesi köşesiz tam dolgu.

## 1.2.6
- Varsayılan favicon.ico eski yaprak simgesiydi; FluxWP simgesiyle değişti, SVG favicon eklendi. Kök dizindeki eski kopya güncellenir (sitenin kendi favicon.ico'suna dokunulmaz). Site simgesi seçildiyse o kullanılır.

## 1.2.5
- Kontrol listesindeki uyarı/hata renkleri koyu modda okunur.

## 1.2.4
- FluxWP imzası: Flux ekranlarının alt satırında küçük FluxWP logosu ve fluxwp.com bağlantısı. Ortak modül `includes/flx-brand` (kaynak FluxWP/fluxwp `tools/brand`); kurulu Flux paketlerinden en yeni sürümü bir kez yüklenir, `flx_brand_show` filtresiyle gizlenir.

## 1.2.3
- Yeni logo (FluxWP ikon seti, grup rengi). `assets/icon-pastel.svg` Flux Admin › Görünüm › Paket logoları Pastel iken kullanılır.

## 1.2.2
- Web manifest `theme_color` tema paletinin ana rengi; `short_name` site adı (sabit metin kaldırıldı).

## 1.2.1

- Paylaşım görseli (og:image) artık 1200×630 JPEG kopyası (uploads/flxseo-og/, en fazla ~290 KB). WhatsApp önizlemesi WebP ve büyük görsellerde bulanık çıkıyordu. Kopya ilk ziyarette bir kez üretilir, görsel değişince yenilenir.
- og:image:type ve og:image:secure_url eklendi.

## 1.2.0

- IndexNow: yayınlanan, güncellenen ve yayından kalkan sayfalar Bing, Yandex, DuckDuckGo (Bing üzerinden), Seznam ve Naver'e anında bildirilir. Anahtar dosyası /<anahtar>.txt kendiliğinden sunulur. Ayarlar › SEO'da aç/kapa ve "Tüm siteyi şimdi bildir" düğmesi. Noindex ve parolalı sayfalar gönderilmez; aynı adres 10 dakikada bir.
- Filtre `flxseo_indexnow_urls( $urls, $post )`: Flux Lang gibi eklentiler bir yazının diğer dildeki adreslerini ekleyebilir.
- robots.txt'de Sitemap satırı yoksa eklenir.

## 1.1.1

- Google'daki site adı varsayılanı "Örnek Vakfı" (eski "Örnek Vakfı" değiştirilmediyse kendiliğinden güncellenir). Ayarlar › SEO › Google'da görünen site adı'ndan değiştirilebilir.
- WebSite schema'da alan adı (example.org) artık alternatif ad olarak verilmiyor; yerine kurum adı. Google'ın alan adını site adı diye göstermesine yol açıyordu.

## 1.1.0

- MCP anahtarları araç bazında sınırlanabilir: anahtar oluştururken "Araçları sınırla" altından seçilen araçlar dışında hiçbir araç görünmez ve çalışmaz. Seçim yapılmayan (eski) anahtarlar eskisi gibi çalışır. Anahtar tablosunda yeni "Araçlar" sütunu.
- Yeni MCP aracı `order_summary` (yalnız okuma, WooCommerce): bugünkü ödenmiş sipariş sayısı, ciro (iadeler düşülmüş), ortalama sepet, bekleyenler ve son siparişler. Müşteri için yalnız ad + soyadın baş harfi; adres, e-posta, telefon dönmez. TV sipariş paneli için.
- Sık yoklanan okuma araçları (`'log' => false`) Son işlemler listesini doldurmaz; hatalı çağrıları yine yazılır.
