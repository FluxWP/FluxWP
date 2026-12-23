# Changelog

## 3.0.0

- Sürüm numarası 3.0.0 oldu: bütün FluxWP eklentileri artık aynı numaradan devam ediyor. Ayarlar ve veriler aynen kalır.
- Eklentinin dosyaları her istekte değil, yalnız gerektiğinde yüklenir; panel ve site daha az bellek kullanır.

## 0.11.0

- Reklam ekranlarının 12 sayfası da panelin ortak ReUI bileşenleriyle yeniden kuruldu. Tablolarda sütunlar gizlenir, sıralanır ve genişletilir, telefonda satırlar karta dönüşür; formlar, bildirimler ve onay pencereleri diğer modüllerle aynı.
- Sayfalar üstteki sekmelerle değişir; sayfa yenilenmez, geri tuşu çalışır. Açılan kampanyanın ve Stüdyo taslağının kendi adresi var.
- Süzgeç uygulanınca sayfa boşalmaz, yeni sayılar gelene kadar eskiler durur.
- Ayarlarda ve Stüdyo taslağında kaydedilmemiş değişiklik varken "Geri al" çıkar ve sayfadan ayrılmadan önce sorulur. Elle girilen harcama silinmeden önce onay istenir.
- **Düzeltme:** kampanya, reklam seti ve reklamların durumu (Yayında, Duraklatıldı, Reddedildi) artık renkli; hepsi gri görünüyordu.
- **Düzeltme:** Stüdyo'da ilk kez kaydedilen taslak Meta'ya gönderilince ekran bunu hemen gösterir.

## 0.10.8

- Ekranlar panelin renklerini birebir kullanıyor: düğme, menü, sekme ve satırların üzerinde, basılı, seçili ve odak halleri her yerde aynı. Koyu temada kart ve alanlar çevresiyle aynı tonda; telefonda açılır menüler alttan tam genişlikte açılır.
- Sayfalar daha az iş yükler: ayarlar tek sorguda okunur, eklentinin dosyaları her açılışta yeniden taranmaz, ekranın verisi yalnız gereken GraphQL şemasıyla hazırlanır (Flux GraphQL 0.10.0 ile).

## 0.10.7

- Tarayıcıya gönderilen statik dosyalar artık ortak /assets/ dizininde içerik değişene kadar sabit kalan adlarla yayımlanır. Eski dosya adreslerini kullanan sayfa ve CDN önbelleklerini güncellemeden sonra temizleyin.

## 0.10.6
- **Güncelleme sırasında ekran çökmez** (Ahmet): site bakımdayken (eklenti güncellemesi) GraphQL'in 503 cevabı artık veri sanılmıyor; ekran "Bu ekran yüklenemedi" diye komple düşmüyor. Okuma ~2,5 dakika kendiliğinden tekrar denenir; bu sırada ekranın üstünde "Site şu an yanıt vermiyor, yeniden deneniyor…" çubuğu görünür, ekran kullanılabilir kalır. Denemeler biterse çubukta "Tekrar dene" düğmesi olur ve arka planda 20 sn'de bir denenmeye devam eder.
- Bir ekran yine de hata verirse "Tekrar dene" ile sayfayı yenilemeden yeniden açılır; site bakımdan çıkınca kendiliğinden geri gelir.

## 0.10.5
- Yönetim ekranları için dil katalogları güncellendi.


## 0.10.4
- wp-admin'de sayfalar eski klasik düzende: her bölüm kendi alt menü sayfası, üstte sekme çubuğu yok; bölüm açıklaması başlığın altında. Tarih seçiciler ve bütçe alanı sütunu dolduruyor, Ayarlar'daki kimlik alanları eski genişlikte, Reklam bağlantısı'nda Sayfa alanı tam satır.

## 0.10.3
- Uyarı rozetlerinin (sekme güncelleme sayacı, yavaş istek işareti) içindeki yazı beyaz; koyu modda rozet zemini daha koyu amber. Ortak modül paketi yenilendi.

## 0.10.2
- Panel yüzeyleri (düğme, etiket, kenarlık) krem yerine nötr gri; ortak modül paketi yenilendi.

## 0.10.1
- Ekran ortak FluxWP kabuğuna taşındı: başlık, simge, sekmeler, kenar boşlukları, en fazla genişlik ve güvenli alan (safe area) bütün Flux ekranlarında aynı. Sekmeler eski Flux Admin sekmeleri gibi alt çizgili; taşarsa sayfa değil sekme çubuğu kayar. Ortak modül paketi yenilendi.

## 0.10.0
- Klasik (PHP) Flux Ads sayfaları (Rapor, Kampanyalar, Öneriler, Stüdyo, Sezon planı, Testler, Bağışçı değeri, Reklam harcaması, Kitleler, Gönderim kaydı, Reklam bağlantısı, Ayarlar) kaldırıldı; wp-admin'de yalnız React ekranı açılır ve artık ortak kabukla (`flx_admin_screen`) basılır. "Klasik görünüm" bağlantısı, kullanıcı başına görünüm tercihi (`flxads_ui`), eski `admin-post` uçları (`flxads_save`, `flxads_retry`, `flxads_spend`, `flxads_aud`, `flxads_mgr`, `flxads_studio`, `flxads_opt`, `flxads_plan`, `flxads_exp`), `includes/flux-ui.php` ve `assets/admin.{js,css}` silindi. Ekran açılamazsa boş sayfa yerine "Bu ekran yüklenemedi" uyarısı ve yenile düğmesi görünür.

## 0.9.1
- wp-admin ekranı Flux GraphQL ekran kabuğundan açılır: ilk veri PHP'de sayfaya basılır (yükleniyor göstergesi yok), menüden diğer Flux ekranlarına sayfa yenilenmeden geçilir. Ekranın parçaları sayfa başında birlikte iner (modulepreload).
- Ortak modül paketi yenilendi.

## 0.9.0
- FluxWP mobil uygulamasında Reklamlar native çizilir (ortak manifest `app/manifest.json`, GraphQL): gelir ve reklam özeti, Meta kampanyaları (dönem, duraklat/devam, günlük bütçe), kampanya ayrıntısı (reklam setleri, yaş/cinsiyet, yerleşim), öneriler (uygula, geç, şimdi kontrol et). Masaüstü panel React ekranını kullanmaya devam eder.

## 0.8.1
- Tarih alanları ortak FluxWP tarih seçicisini kullanır: sitenin dilinde ay/gün adları, Pazartesi başlangıç, hızlı seçim listesi, yazılabilir tarih ve saat, Uygula düğmesi, açık/koyu, telefonda alttan açılan pencere. Tarayıcının kendi takvimi (İngilizce çıkan) kalktı.

## 0.8.0

- New view: the Ad conversions screen is now a React screen that reads and writes over GraphQL, with every page of the classic one (report, campaigns, suggestions, Studio, season plan, tests, donor value, ad spend, audiences, send log, ad link, settings). It is the default in wp-admin and works in the FluxWP app as a module (`flxads-ads`). A "Classic view" link opens the old page (per user), and the classic page has a "New view" link.
- GraphQL: 17 queries and 27 mutations (`flxAds*`), 44 registered operations. Reads need the Flux Ads view permission, changes the manage permission. Secrets (Meta, TikTok, GA4 keys) are write-only: reads return whether one is set and its last four characters.
- The classic page and the new screen share the same service classes, so both behave the same. Opening the screen still sends due conversions and refreshes spend and suggestions (every 5 minutes while it is open).
- Requires Flux GraphQL; PHP 8.1 or newer.

## 0.7.0

- Season plan: new page with the giving seasons of the next 12 months: Ramadan and Eid, Qurban, World Forestry Day, Mother's Day, World Environment Day, 11 November tree day, Teachers' Day, Black Friday and Giving Tuesday, year end, plus your own dates. Each shows what the same period brought last year (payments, income, new donors, ad spend and ROAS) and when to start preparing. "Write a draft" opens Studio with the brief and dates filled in. Hijri dates are approximate.
- Suggestions remind you when a season's preparation time starts.
- Tests: A/B compares two ads of one campaign by payments per click on the site (or click rate while payments are few), with 95% confidence and a minimum of data before a winner is named; the losing ad can be paused from there. Holdout keeps a fixed share (5–50%) of a Meta audience out of the audience and compares how often each group gave: lift, extra donors and extra income from the ads. The held-out people go back when the test ends (by hand or on its end date).
- Flux AI / MCP: `flxads_season_plan`, `flxads_tests` (read), `flxads_season_add`, `flxads_season_delete`, `flxads_test_create`, `flxads_test_end`, `flxads_test_delete` (starting, ending and deleting a test need approval).
- New filter `flxads_seasons` for presets to add their own dates.

## 0.6.0

- Suggestions: new page. Every day (and when you open it) Flux Ads checks active Meta campaigns from the last 7 days against what they brought on this site and suggests: pause a sales campaign that spent without a payment, lower the daily budget 20% when ROAS is under half the target, raise it 20% when ROAS is 1.5 times the target or more, pause an ad whose click rate is under half its ad set's, and write new text when people saw the ads more than 4 times.
- Nothing is applied by itself. Apply asks for confirmation, goes to Meta and is written to the change history; Dismiss hides a suggestion for 14 days. Applied ones are not suggested again for 7 days. Earlier suggestions are listed with who decided and from where.
- New settings (Settings › Suggestions): target ROAS (default 2) and spend before a campaign is judged (default automatic: twice the average cost per payment).
- The menu shows how many suggestions wait. New action `flxads_suggestions_new`.
- Flux AI / MCP: `flxads_suggestions` (read, optional refresh), `flxads_suggestion_apply` (needs approval), `flxads_suggestion_dismiss`.

## 0.5.0

- Studio: new page. Write a short brief and Flux AI drafts a Meta campaign from it and this site's numbers (last 90 days of campaigns, your audiences, donor counts; no personal data): objective, daily budget, ad sets with ages, countries, audiences in/out and budget share, and ad text variants with a short reason.
- The draft stays here until you send it: edit every field, add or remove ad sets and variants, see a live ad preview, duplicate or delete. A draft can also start empty.
- "Send to Meta" creates the campaign, ad sets, creatives and ads all paused, after confirmation. Ad links carry UTM tags (campaign ID, variant), so donations show up in the report and under Campaigns. If a step fails, the next try reuses what was already made.
- New setting: Facebook Page ID (Settings › Meta), the page the ads are published as.
- Flux AI / MCP: `flxads_studio_context`, `flxads_drafts` (read), `flxads_draft_save` (draft here only), `flxads_draft_send`, `flxads_draft_delete` (need approval).

## 0.4.0

- Campaigns: new page with your Meta campaigns for the last 7, 30 or 90 days. Each shows its status, objective, budget, spend, impressions, link clicks and CTR next to what it brought on this site: income, payments and ROAS, matched by the campaign name or ID in utm_campaign.
- Campaign details: ad sets, with a targeting summary (ages, gender, places, audiences in/out), and their ads with the creative title. Spend broken down by age + gender and by placement.
- Pause or turn on a campaign, ad set or ad, and change a daily budget, from the panel. Each change asks for confirmation, goes to Meta at once and is written to the change history (who, from where, old → new). Nothing is deleted or archived from here.
- Meta numbers are cached for 10 minutes; a change clears the cache. Reading needs ads_read, changes need ads_management.
- Flux AI / MCP: `flxads_campaigns`, `flxads_campaign_detail` (read), `flxads_ad_status`, `flxads_ad_budget` (need approval; the budget preview warns above a 30% change).

## 0.3.0

- Donor value (LTV): new page. Each person belongs to the campaign of their first payment; all their later payments count for it. Per campaign or channel: new people, first payment, value at 90 days and so far, repeat rate, cost to win one (CAC), value / cost and payback days. Monthly cohort table of value per person.
- Meta audiences: new page. A Flux CRM group (everyone with ad consent, donors, an RFM value group or a saved segment) becomes a Meta custom audience. Only people with ad consent, hashed email, phone, name and country. Daily delta sync; withdrawn consent or a deleted contact is removed from Meta at once. Lookalike audiences and exclusion audiences.
- Flux AI / MCP: `flxads_value_report`, `flxads_audiences_list`, `flxads_audience_create`, `flxads_audience_lookalike`, `flxads_audience_sync`, `flxads_audience_delete` (creating and deleting asks for approval first).
- Fix: the hourly job did not refresh Meta spend (only opening the screen did).
- System check row for audiences. The Marketing API key now explains that audiences need ads_management.

## 0.2.2

- Report, Ad spend, Send log, Ad link and Settings are now submenus in the left menu (own pages: `flx-ads`, `flx-ads-spend`, `flx-ads-log`, `flx-ads-links`, `flx-ads-settings`). Old `?page=flx-ads&tab=…` links still open the right page.
- Package catalog entry: icon, description and screenshots show in FluxWP Panel › Packages before install; setup wizard preview.
- Imported old orders (Flux Donate Excel import) are not sent as purchase conversions (`flx_silent`).

## 0.2.1

- Shared FluxWP library (flx-brand) brought up to date: the new shared dialog files are included, so CI verify passes.

## 0.2.0

- Ad spend: Meta spend per campaign and ad is read daily from the ad account (Marketing API, read only), every 6 hours. Other spend (Google Ads, TikTok, posters) can be entered by hand on the new Ad spend tab.
- Report: ad spend, ROAS, cost per payment and cost per new donor; Spend and ROAS columns by channel, campaign and ad. Campaigns with spend but no payment are listed too.
- Campaign and ad names match regardless of case, spaces and Turkish letters ("Fidan Kasım 2026" = "fidan-kasim-2026").
- MCP: `flxads_report` returns spend, ROAS and cost; `flxads_status` the spend sync state. System check for the spend sync.
- Flux AI and MCP can now change things too: `flxads_settings_get` / `flxads_settings_update`, `flxads_test_connection`, `flxads_send_log` / `flxads_resend`, `flxads_spend_list` / `flxads_spend_add` / `flxads_spend_delete` / `flxads_spend_sync`. In Flux AI chat every change waits for the approval card; over MCP, settings changes and deleting spend first return a preview and a `confirm_token`. Access tokens and secrets can never be read or set by AI. Changes are logged (`flxads_tool_log`, last 100).

## 0.1.0

- New plugin: ad conversion tracking for donations and orders. Every paid order (donation or shop order) is a conversion; the report filters by kind.
- Meta Pixel + Conversions API, TikTok Pixel + Events API, Google Analytics 4 + Measurement Protocol. Browser and server events share one event ID (`order-<id>`), so Meta and TikTok count a payment once; GA4 server events wait 30 minutes and are skipped when the thank-you page already sent the purchase.
- Bank transfer (Havale/EFT): no browser conversion while the payment is pending; the server sends Purchase when the donation is approved (Flux Donate calls `payment_complete`).
- Attribution: UTM (source, medium, campaign, content, term, id) and click IDs (fbclid, gclid, gbraid, wbraid, ttclid, msclkid) in a first-party cookie with first and last touch; falls back to WooCommerce order attribution.
- Cookie consent: pixels and the ad cookie start only after the FluxWP theme banner (or WP Consent API) is accepted; declining removes the ad cookies. Payments of visitors without consent are counted in the report but not sent to ad platforms.
- E-mail and phone go only as SHA-256 hashes, by default only for contacts with ad consent in Flux CRM.
- Report: income by ad channel, campaign, ad (utm_content), source/medium, landing page and first ad touch; new donors; latest payments from ads. Send log with retry, ad link (UTM) builder.
- Flux CRM: "Ad conversion" on the timeline, "Ad source" card on the contact, empty "First campaign" filled from the first ad touch.
- MCP / Flux AI tools: `flxads_report`, `flxads_status`. System checks for platforms, queue and cookie banner.
- Secrets stored encrypted (sodium), write-only in the panel; optional wp-config overrides `FLXADS_META_TOKEN`, `FLXADS_TIKTOK_TOKEN`, `FLXADS_GA4_SECRET`.
