# flx-certificates 2.7.0

- Faz: 1
- Durum: 👀
- PR: #338

Kayıtlar, kişiler ve herkese açık doğrulama (bölüm 1). 9 sorgu, 12 mutation, 20 kayıtlı işlem, sözleşme testi. React wp-admin varsayılanı: liste, yeni sertifika, kişiler (`flxs-certificates`); klasik `flxs_ui`. `staff_own_only` GraphQL’de sertifikayla aynı kapsam (klasik kişi listesi değişmedi). `flxCertificateVerify` saf okuma. Etkinlik ekranı CRM’de (`flxGatherings`, PR #333); CRM yokken klasik sayfa açık borç. Kuyruk, şablon, ayar, pano, günlük sonraki bölüm. İnceleme düzeltmeleri: kapsam dışı kişi sızıntısı kapandı (`CONFLICT`, `can_see`), `SendTo` klasik gövdeyle tek (`forward`), Excel ve klasik geçiş bağlantıları düz `&` + geçerli nonce, `deliveries` sayfa başına tek sorgu, klasik yollar önbelleği purge eder, hata metinleri İngilizce + TR. Eşleme `docs/graphql/ESLEME/flx-certificates.md`.

## İstisnalar

| Uç / akış | Paket | Neden | GraphQL tarafı |
|---|---|---|---|
| `POST /wp-json/flx-certificates/v1/public-files/{code}` | flx-certificates | Anonim tarayıcı çizicisi eksik PDF/JPEG dosyasını HMAC jetonuyla multipart yükler. Önbellekli GET jeton taşıyamaz ve sayaç artırmaz | `flxCertificateVerify` saf okuma, jeton yok. Sayaç ve `flxs_render_on_view` klasik sayfada; başsız ön yüz için ayrı önbelleksiz mutation |
| `/{slug}/{kod}/pdf` (`flxs_serve_pdf`) | flx-certificates | PDF ikili akış | `pdfUrl` |
| `admin-post` `flxs_cert_export` | flx-certificates | Excel akışı; filtreli liste GraphQL’de | `flxCertificates` (aynı filtre); indirme imzalı URL |
| `admin-post` `flxs_logs_csv` | flx-certificates | CSV akışı | `flxCertificateLogs` |
| `admin-post` `flxs_tpl_export` | flx-certificates | Şablon JSON’u gömülü arka plan dosyası taşır (2.7.0 öncesi `flxs_tpl_action&op=export`) | `flxCertificateTemplates` düğümündeki `exportUrl` |
| `admin-post` `flxs_ecards_zip` | flx-certificates | Tasarım görsellerinin zip akışı | İçe aktarma `flxCertificateEcardsImport` |
| `admin-post` `flxs_render_missing` | flx-certificates | Ortak sistem kontrolü listesindeki (Flux Setup, yönetim çubuğu) “Eksikleri oluştur” bağlantısı düz bir adrestir | Sertifika ekranı `flxCertificateRenderMissing` kullanır |
| `admin-post` `flxs_site_save` | flx-certificates | Flux CRM’in etkinlik ekranındaki “Sitede görünüm” formu bu adrese yazar | CRM yokken `flxCertificateSiteSave` |
| `/{konum}/{id}` konum QR (`flxs_location_redirect`) | flx-certificates | 302 ile harita adresine gider ve sayaç artırır | Yönetici `flxCertificateEvent.locationUrl` |
| `flxs_queue_tick`, `flxs_run_queue`, `flxs_render_files`, `flxs_daily` | flx-certificates | Hostinger’da WP cron tetiklenmez; nopriv AJAX yok, zamanlayıcı ve işçi kalp atışı GraphQL dışı | Adım `flxCertificateQueueStep` ve `flxCertificateRenderMissing`; durum `flxCertificateQueue` |


2.3.0: tüm Sertifika sayfaları `flx_admin_screen` kabuğunda, preload `flxs_preload_for`. React: kayıtlar, yeni, kişiler; diğer sayfalar ada (`flxs_island_pages`, sekme listesi `#flxs-islands[data-tabs]`). Klasik kayıt/yeni/kişi sayfaları ve görünüm geçişi silindi.

2.7.0: on bir sayfanın hepsi React (pano, etkinlikler, kuyruk, toplu gönderim, şablonlar ve düzenleyici, e-kartlar, günlük, ayarlar, sistem kontrolü eklendi). Ada altyapısı (`flxs_island_pages`, `#flxs-islands`) kalktı; sekme listesi `flxCertificateShell` ile gelir. 37 yeni kayıtlı işlem (toplam 57), sözleşme testi `tools/tests/wp-graphql/flx-certificates/`. CRM yokken etkinlikler de bu ekranda (eski “klasik kalır” kararı görevle değişti); CRM varken sayfa CRM’e gider.
