# Changelog

## 3.3.0

- Sertifika e-postasına PDF de eklenir (bağlantı yine durur). PDF henüz hazır değilse gönderim sırasında sunucuda üretilir; sunucu üretemiyorsa yalnız bağlantı gider. WhatsApp'ta PDF için Flux Mail 3.2.0 gerekir.
- Diğer paketler için: `flxs_certificate_pdf_path( $cert )`.

## 3.2.1

- Paket klasörleri dışarıya kapalı sitelerde sertifika düzenlerken "Dosya yüklenemedi (403)" hatası düzeldi: hazır şablonun PDF'i ve yazı tipleri açık adresinden yüklenir; önizleme ve PDF yeniden oluşur.

## 3.2.0

- Diğer paketler için `FLXS_Certificate_Service::erase()`: hesabını silen kişinin sertifikası dosyaları, mesajları ve kayıtlarıyla birlikte silinir; kişiyi başka bir şey kullanmıyorsa kişi de silinir.
- `flxs_certificate_about` filtresi: sertifikayı veren paket, doğrulama sayfasında belgenin ne olduğunu bir cümleyle yazabilir.

## 3.1.0

- **Metin belgesi PDF'i**: Diğer eklentiler ve ön ayarlar sözleşme, politika ya da rapor gibi metinleri sertifikaların PDF motoruyla A4 belgeye çevirebilir (`FLXS_Document::pdf()`): logo, başlıklar, listeler, bağlantılar, sayfa numarası.

## 3.0.0

- Sürüm numarası 3.0.0 oldu: bütün FluxWP eklentileri artık aynı numaradan devam ediyor. Ayarlar ve veriler aynen kalır.
- Eklentinin dosyaları her istekte değil, yalnız gerektiğinde yüklenir; panel ve site daha az bellek kullanır.

## 2.7.1

- **Sertifika listesi, kişiler, gönderim kuyruğu ve kayıtlar yeni tabloda**: Sütunlar gizlenebilir, sıralama ve genişlik tarayıcıda hatırlanır. Süzgeçler tek düğmenin altında. Seçilen kayıtların işlemleri tablonun üstünde çıkar. Telefonda her kayıt bir kart olur.
- Formlar, pencereler, menüler ve bildirimler FluxWP'nin ortak bileşenleriyle çizilir. Ayarlarda ve şablon, etkinlik formlarında kaydedilmemiş değişiklik varsa kaydet çubuğu bunu söyler.
- "Başkasına gönder" penceresinde hata, pencerenin içinde görünür. Yazdıklarınız kaybolmaz.
- Liste ve kişi sayfasında uzun ay adlı tarihlerin sonu kesilmez ("Dec 23, 20" yerine "Dec 23, 2026").
- Telefonda pano grafiğinin başlığı ve şablon düzenleyici ekrana sığar.
- Sitede etkinlik kartları ve etkinlik paneli koyu sayfada okunur: tarih, etiket, sayı ve bağlantılar koyu temanın bağlantı rengini kullanır.
- Eklentinin eski yönetim stil dosyası kaldırıldı. Flux CRM etkinlik ekranına eklenen iki kutu kendi küçük dosyasını kullanır, görünümleri aynı.

## 2.7.0

- **Bütün Sertifika sayfaları tek ekranda açılır**: Pano, Etkinlikler, Gönderim kuyruğu, Toplu gönderim, Şablonlar, Kayıtlar, Ayarlar ve Sistem kontrolü de yeni arayüzde. Menüden ya da sekmeden geçerken sayfa yeniden yüklenmez. Adresler, menü, yetkiler ve eski bağlantılar aynı kaldı.
- **Toplu gönderim yarıda kalınca devam eder**: Alıcılar parça parça kuyruğa alınır. Sayfa kapanırsa kalan kısmı zamanlayıcı tamamlar. Aynı gönderim iki kez başlatılamaz, kimseye iki kez mesaj gitmez.
- **Gönderim kuyruğu ekranı**: Sayfa açıkken kuyruk kendiliğinden ilerler, sekme gizliyken durur. Başka bir işlem gönderirken ekran bunu söyler.
- **Şablon düzenleyici**: Sürükleme, sağ kenardan genişletme, ok tuşları, arka plan yükleme, çoğaltma, dışa ve içe aktarma, e-kartlar yeni ekranda. Çizim, sertifika sayfasının ve PDF'in kullandığı kodla yapılır. İçe aktarılan şablonun dosyası yoksa artık başka bir dosyaya bağlanmaz. Şablon silinince küçük görseli de silinir.
- **Günlük**: Filtreler adreste durur, CSV aynı filtreyle iner.
- Toplu gönderimde ve mesaj işlemlerinde (tekrar dene, iptal et) yalnız kendi kayıtlarını gören personel başkasının sertifikasına ya da mesajına işlem yapamaz. Bu kural eski REST adreslerinde de geçerlidir.
- Kişilere toplu mesajda `{soyad}` ve `{tarih}` da doldurulur. Hazır mesaj metni ayarlardaki düzenleyen kurum adını kullanır.
- Sistem kontrolü, var olan kişi ve etkinlik tablolarını eksik göstermiyor.
- Formdaki bir hata (boş alan, geçersiz adres) "sunucu hatası" yerine ne olduğunu söyleyerek görünür.
- Etkinlik harita alanına anlaşılmayan bir metin yazılırsa kaydedilmez, uyarı çıkar. Yalnız arşivlenmiş etkinlik silinebilir.
- **Ortak tasarım**: Bütün Sertifika ekranlarındaki düğmeler, alanlar, açılır listeler, tablolar, kartlar, menüler ve pencereler FluxWP'nin ortak bileşenlerinden (ReUI) gelir. Referansı güncelleme penceresi ve işlemler menüsü klavyeyle de kullanılır.
- Koyu temada konum QR kodunun zemini beyaz kalır, telefonla okunur.
- Koyu temada durum rozetleri okunur renkte. Ekranlar on dilde çevrildi, Türkçe çoğullar düzeltildi.
- Panodaki büyük sayı kutusu açık bir vurgu renginde de okunur.
- Geliştirici: 37 yeni GraphQL işlemi (`docs/flx-certificates/GRAPHQL.md`). Klasik sayfa dosyaları, `admin.js`, `create.js`, `dashboard.js`, `template-editor.js` ve bunların admin-post adresleri kaldırıldı. Şablon dışa aktarma adresi `flxs_tpl_export` oldu. Çeviri dosyaları `tools/i18n.py` ile üretilir.
- Sayfalar daha az iş yükler: ayarlar tek sorguda okunur, eklentinin dosyaları her açılışta yeniden taranmaz, ekranın verisi yalnız gereken GraphQL şemasıyla hazırlanır (Flux GraphQL 0.10.0 ile).
- Sertifika listesini Excel, e-kartları zip olarak indirmek hangi ekrandan başlatılırsa başlatılsın çalışır.

## 2.6.3

- Tarayıcıya gönderilen statik dosyalar artık ortak /assets/ dizininde içerik değişene kadar sabit kalan adlarla yayımlanır. Eski dosya adreslerini kullanan sayfa ve CDN önbelleklerini güncellemeden sonra temizleyin.

## 2.6.2
- **Güncelleme sırasında ekran çökmez** (Ahmet): site bakımdayken (eklenti güncellemesi) GraphQL'in 503 cevabı artık veri sanılmıyor; ekran "Bu ekran yüklenemedi" diye komple düşmüyor. Okuma ~2,5 dakika kendiliğinden tekrar denenir; bu sırada ekranın üstünde "Site şu an yanıt vermiyor, yeniden deneniyor…" çubuğu görünür, ekran kullanılabilir kalır. Denemeler biterse çubukta "Tekrar dene" düğmesi olur ve arka planda 20 sn'de bir denenmeye devam eder.
- Bir ekran yine de hata verirse "Tekrar dene" ile sayfayı yenilemeden yeniden açılır; site bakımdan çıkınca kendiliğinden geri gelir.

## 2.6.1

- Tarih alanları (etkinlik, günlük, panel tarih aralığı, geriye dönük liste) ortak Flux tarih seçicisiyle açılır; tarayıcının kendi takvimi yok.

## 2.6.0
- **Çok sayfalı şablon**: Alanların `page` değeri kadar sayfa basılır; ek sayfalar arka plan PDF'inin ilgili sayfasını ya da düz rengi kullanır.
- **Kutuya sığdırma**: Yüksekliği (`h`) verilmiş çok satırlı alan, metin kutuya sığana kadar küçültülür; `valign: middle` metni kutuda dikey ortalar.
- **Arimo** yazı tipi (normal + kalın) eklendi.

## 2.5.0
- Flux Setup ön ayarları için `flxs_template` içerik türü eklendi (`includes/preset.php`): ön ayarlar PDF/sertifika şablonlarını (ör. Kurban Dua Belgesi) `key` ile tekil olarak kurabilir, elle düzenlenmiş şablonların üstüne yazmaz.
- Doğrudan şablon PDF'i üretmek için `flxs_render_template_pdf()` yardımcısı eklendi ve çok satırlı metin alanları için satır sınırı 40'a çıkarıldı.
- Türkçe çevirideki bozuk `"WhatsApp kez"` ifadesi `"WhatsApp"` olarak düzeltildi.

## 2.4.3
- Yeni şablonun varsayılan başlığı ("Sertifika") site diliyle gelir.
- "Sertifika Personeli" rolünün veritabanındaki adı İngilizce (Certificate Staff); her dilde kullanıcının diliyle görünür, eski ad bir kez yeniden adlandırılır.

## 2.4.2
- Yönetim ekranları için dil katalogları güncellendi. Pano tarihleri, grafikler, menüler ve ayar etiketleri de profil dilini izler.


## 2.4.1
- Sertifika panosundaki tarih aralığı filtreleri dar ekranlara ve uzun tarih metinlerine uyum sağlar.

## 2.4.0
- Sertifikalar, Yeni sertifika ve Kişiler ekranları klasik sayfaların birebir düzeninde: başlık, alt başlık ve düğmeler (Excel indir, + Yeni sertifika, + Kişi ekle) ekran başlığında; arama + Durum/Etkinlik filtreleri, diğerleri "Filtreler" altında; sayfa numaraları ve sayfa başı seçimi.
- Sertifika listesi klasik tablo: küçük görsel, d.m.Y H:i tarih, "geçmiş tarihli" etiketi, kanal simgeli gönderim çipleri, İşlemler menüsü. Kişi listesinde sertifika sayısı o kişinin sertifikalarını açar.
- Yeni sertifika: şablon kartları (önizleme görseliyle), ortak bilgiler ve "Kişilere dağıt", telefon/e-posta kontrolü ve kayıtlı kişi önerisi, listeden yapıştır, kanal başına bağlantı seçimi, canlı önizlemede kişiler arası geçiş ve PDF, ilerleme penceresi (arka planda devam), oluşturulanlar listesi.
- Pano, kuyruk, toplu gönderim, şablonlar, kayıtlar, ayarlar ve sistem kontrolü kendi başlık, alt başlık ve düğmelerini ekran başlığında gösterir; klasik stilleri ortak ekran sıfırlamasından etkilenmez.
- Düzeltme: Yeni sertifika ve liste filtrelerinde referans personel listesi boş geliyordu.

## 2.3.0
- Sertifika sayfaları Flux GraphQL ekran kabuğunda: ilk veri sayfayla birlikte gelir (preload), tıklayınca anında açılır.
- Ortak ekran başlığı ve sekmeler: Sertifikalar, Yeni sertifika, Kişiler, Pano, Gönderim kuyruğu, Toplu gönderim, Şablonlar, Kayıtlar, Ayarlar, Sistem kontrolü tek sekme çubuğunda (kullanıcının yetkisine göre).
- Pano, kuyruk, toplu gönderim, şablonlar, kayıtlar, ayarlar ve sistem kontrolü formları aynı başlık altında açılır (sonraki sürümlerde React'e geçecek).
- Klasik görünüm ve "Yeni görünüm" geçişi kaldırıldı; Sertifikalar, Yeni sertifika ve Kişiler'in klasik PHP sayfaları silindi. Flux GraphQL yoksa uyarı gösterilir.

## 2.2.2
- Uyarı rozetlerinin (sekme güncelleme sayacı, yavaş istek işareti) içindeki yazı beyaz; koyu modda rozet zemini daha koyu amber. Ortak modül paketi yenilendi.

## 2.2.1
- Panel yüzeyleri (düğme, etiket, kenarlık) krem yerine nötr gri; ortak modül paketi yenilendi.

## 2.2.0
- Records, people and public verification are available over GraphQL (`flxCertificates`, `flxCertificate`, people, `flxCertificateVerify`, `flxCertificateLookup`). The records, new-certificate and people screens in wp-admin open the React UI; the classic pages stay one click away. Requires PHP 8.1 and Flux GraphQL.
- A staff member limited to their own records (`flxs_own_ref` or the staff-own-only setting) cannot see, count or edit another person's certificates or people through GraphQL. The classic people list is unchanged.
- Saving a person or a certificate with a phone number or e-mail that belongs to someone outside the viewer's records is refused over GraphQL (`CONFLICT`); the person in a save payload is returned only when the viewer may see them.
- "Send to someone else" over GraphQL runs the same code as the classic route: an empty or bad address is refused, the subject and message are sanitised, and the recipient is remembered only after the message is queued.
- The Excel and "classic view" links given to the React screens carry a plain `&_wpnonce=` (they were HTML-escaped and refused). Cached public answers are purged whenever a certificate changes through any path. GraphQL error texts are English and translatable.
- Public verification returns only the fields the public page shows. A revoked certificate has no PDF or image URL. The query does not increment the view counter and does not render a missing file.

## 2.1.2
- Display name is now "Flux PDF & Certificates" (plugin header, README, docs, PDF creator metadata). Slug, text domain, prefixes, options and update ID are unchanged.

## 2.1.1
- Turkish: "Sertifika kesilen kişiler" now reads "Sertifika verilen kişiler".

## 2.1.0
- Personal values for Flux CRM event messages (`flx_event_vars`): `{fidan}` saplings on the person's certificates of that event, `{sertifika_sayisi}`, `{sertifika_link}` (first certificate) and `{sertifika_no}`.

## 2.0.2
- With Flux CRM active the Certificates menu no longer has an Events item; events are managed only in CRM › Events. The old address still redirects there, and the "Create event" link on the new certificate screen and the system check links open the CRM screen. Without Flux CRM nothing changes.

## 2.0.1
- Tarayıcının onay/uyarı/giriş pencereleri (confirm, alert, prompt) yerine ortak FluxWP modalı (flx-brand flxDialog): yeni tarz, telefonda alttan açılır, koyu modla uyumlu. Silme gibi geri alınamaz işlemlerde kırmızı onay düğmesi.

## 2.0.0
- A person holding certificates reports itself in use (`flx_person_in_use`), so Flux CRM does not delete it; when Flux CRM merges two people the certificates and messages move to the kept one.
- People move to the shared FluxWP people table (`{prefix}flx_people`, flx-brand 1.3.0). A person added here is the same person in Flux CRM, Flux Mail, Flux Donate and Flux Chat; Flux Certificates still works alone.
- One-time move of `{prefix}flxs_people`: ids are kept when free, a person already in the shared table (same phone, then e-mail) is reused and only gets empty fields filled; certificate, message and log references follow. The old table is dropped after a complete copy.
- New people are created through `flx_person_ensure()` (Flux CRM matching runs when it is active), edits through `flx_person_update()`. The People screen lists people tied to Certificates; the picker searches everyone.
- Events move to the shared FluxWP events table (`{prefix}flx_events`, flx-brand 1.4.0), ids kept; `target` and `base_count` stay as Certificates' own columns. All `flxs_*` event functions keep working (Donate, Chat, Forms and presets call them).
- With Flux CRM active the event screen is CRM › Events; Certificates › Events redirects there. Saplings, certificate counts, people, certificate links, the location QR and the site settings show on that screen through the shared event filters. Without Flux CRM the Certificates screen stays as it was.
- Deleting a person who is also used by another package only removes the Certificates tie. "Message all people" only reaches Certificates people.
## 1.9.15
- SMTP sağlayıcı şifresi artık şifreli saklanır. Eski kayıt açılır ve bir sonraki kayıtta mühürlenir. WordPress tuzları değişirse şifreyi yeniden girin.

## 1.9.14
- Telefon biçimi ortak yardımcıyı kullanır. Kayıtlı rakamlar aynı kalır (905…).

## 1.9.13
- Uygulama listeleri ortak önbelleksiz başlıkları kullanır. CDN işareti durur.

## 1.9.12
- Herkese açık sertifika sorgusu (saatte 10, aynı adrese 15 dakika) ortak sayacı kullanır. Adres güvenilen vekilden okunur.

## 1.9.11
- Sertifika PDF, Excel ve e-kart zip indirmesi aynı başlıklarla gider. Yazı tipi klasörü web'den açılmaz.

## 1.9.10
- Kayıt CSV'si ortak dışa aktarmayı kullanır. Sütunlar, noktalı virgül ve Excel BOM aynı kalır.

## 1.9.9
- "Certificates open at %s {code}." metninde boşluk geri geldi.
- Çevirilerde yer tutucuların (%s, %d, {ad}) yanında silinmiş boşluklar geri geldi (TR, DE, ES, FR, PT, RU, AR); .po/.mo/.l10n.php/JSON paketleri güncellendi.

## 1.9.8 — 2026-11-10
- Store the shared operational log in one table tagged by plugin and defer a background batch when fewer than 5 seconds remain before the 45-second request deadline.

## 1.9.7 — 2026-11-10
- Stop a certificate delivery run before a send can outlast the host. A cron run budgets 25 s (20 s otherwise) and will not claim a message unless the remaining time covers its transport timeout (at most 20 s) plus a 5 s margin. A claimed message left in `processing` returns to the queue after 10 minutes until attempts are exhausted.

## 1.9.6 — 2026-11-10
- Quote log CSV cells that would open as a spreadsheet formula. Numeric cells, including negatives, stay numbers.

## 1.9.5 — 2026-11-10
- Saving a certificate with `person.id` now checks the same people scope as the directory (`flxs_can_see_person`). An id outside that scope returns 404 and is not updated. Managers, and staff without `flxs_own_ref`, are unchanged.

## 1.9.4 — 2026-11-10
- Bundle the shared bounded operational journal to trace worker/PDF/message jobs, timeouts and safe error metadata.

## 1.9.3 — 2026-11-10
- Share the reusable background execution guard and recover malformed abandoned leases; verify standalone and mixed bundle loading in CI.
- Retain recovery events for interrupted delivery claims and enforce their attempt limits.
- Signal due work to compatible Docker workers for lightweight fast wake; keep native scheduling for older images and ordinary WordPress.
- Run independent worker cron jobs in a bounded subprocess pool (default 3 per plugin, configurable total 9), retaining resource locks, serialized scheduling, durable watchdog recovery and ordinary WordPress fallback.

## 1.9.2 — 2026-11-10
- Hand queued certificate delivery and server PDF/image generation to a healthy Docker worker; preserve Action Scheduler and native cron fallbacks.
- Prevent concurrent or stale file generation, retry temporary render errors, and report queued bulk file repairs accurately.

## 1.9.1
- The location name on the event page, event cards and (via the shared helper) other event blocks links to the tracked `/konum/` redirect, so clicking it opens the map and counts as a site visit. New helper `flxs_event_loc_label_html()`.

## 1.9.0
- Tracked event location link: `/konum/{event date or id}` counts the visit (QR or site), then redirects to the map. The address can be changed later without reprinting posters. Bots and link previews are not counted.
- Event edit screen shows the link, a downloadable QR (SVG) and the open counts; the events list shows the counts.
- The "Get directions" link on the event page uses the tracked link. Flux Analytics (if active) receives an `event_location` event.
- New filters/actions: `flxs_location_slug`, `flxs_location_hit`. Database version 5 (`loc_hits_qr`, `loc_hits_web`).

## 1.8.12
- Remove legacy translation response framing from source IDs and all language packs; headings no longer display literal newline escapes.
- Preserve singular/plural message boundaries and printf arguments in English source IDs and all native language packs; prevent count labels from breaking populated screens.
- Refresh current English and Turkish product screenshots and browser walkthroughs, including mobile and dark views.


## 1.8.11
- Add native WordPress language packs for German, Spanish, French, Brazilian Portuguese, Japanese, Simplified Chinese, Arabic and Russian. English-keyed JSON catalogs preserve legacy gettext compatibility; no Flux Lang dependency.

## 1.8.10
- Güvenlik (CodeQL): yönetim adresleri ve harita sorgusu `encodeURI` ile temizlenir.

## 1.8.9
- Eksik çeviriler eklendi. Arayüz WordPress dilini izler: Türkçe sitede Türkçe, İngilizce sitede (en_US ve en_GB gibi) İngilizce metin gelir.


## 1.8.8
- Uygulama manifesti: sertifika listesi ve detayı, gönder, iptal, kişiler, gönderim kuyruğu ve yeniden deneme. Şablonlar ve yeni sertifika (PDF önizleme) web görünümünde açılır.
- Yeni okuma uçları: `GET /certificates` (liste), `GET /directory`, `GET /messages`, `GET /overview`. Yetki mevcut `flxs_use` / `flxs_dashboard` kurallarıyla aynıdır.

## 1.8.7
- Güvenlik (CodeQL): şablon, etkinlik, personel ve alan kimlikleri HTML'e kaçışlanarak yazılır; harita yalnız https adresiyle yüklenir, "yeni" yönlendirmesi adresi doğrular.

## 1.8.6
- Erişilebilirlik: etkinlik fidan hedefi çubuğunun (`role="progressbar"`) adı var ("Fidan hedefi ilerlemesi" / "Sapling goal progress"); Lighthouse "aria-progressbar-name" uyarısı gider.
- FluxWP imzası (flx-brand 1.1.1) koyu zeminde soluk değil.

## 1.8.5
- Tarih ve "… önce" metinleri artık kullanıcının dilinde, tek ortak yardımcıdan (FluxWP `flx_date` / `flx_time_ago`, flx-brand 1.1.0): "31 minutes önce", "August 10" gibi Türkçe/İngilizce karışımı kalmadı; çekirdek dil paketi inmemiş olsa da TR ve EN ay/gün adları doğru.

## 1.8.4
- Koyu modda açık zeminli seçimler (WhatsApp/e-posta kutuları) ve sönük ara bilgiler düzeltildi; seçili sekme vurgu renginde.

## 1.8.3
- FluxWP imzası: Flux ekranlarının alt satırında küçük FluxWP logosu ve fluxwp.com bağlantısı. Ortak modül `includes/flx-brand` (kaynak FluxWP/fluxwp `tools/brand`); kurulu Flux paketlerinden en yeni sürümü bir kez yüklenir, `flx_brand_show` filtresiyle gizlenir.

## 1.8.2
- Yeni logo (FluxWP ikon seti, grup rengi). `assets/icon-pastel.svg` Flux Admin › Görünüm › Paket logoları Pastel iken kullanılır.

## 1.8.1
- Sabit yeşiller kaldırıldı: arayüz tema/Flux Admin rengini, e-posta şablonu tema paletini kullanıyor. Hazır şablonların varsayılan rengi FluxWP indigo.

## 1.8.0
- Sertifikalar, Kişiler, Gönderim kuyruğu ve Kayıtlar listeleri Flux Admin 1.2.0+ ortak liste lib'ini kullanır: tek satır arama + Filtreler düğmesi, 2 temel filtre (Sertifikalar'da durum + etkinlik), diğerleri açılır panelde, otomatik filtreleme, sayfa başı adet (10/20/50/100) ve "1–20 / 160" bilgisi. Flux Admin yoksa eski görünüm.
- Sertifikalar mobilde kompakt kart: etiket sütunu yok, boş satırlar gizli, durum ve İşlemler yan yana; toplu işlem çubuğu yalnız seçim varken.
- Sertifikalar ekranının metinleri çevrilebilir (EN).

## 1.7.0
- Flux Roles uyumu: `flxs_own_ref` yetkisi olan (yönetici olmayan) kullanıcı sertifika listesi, sayımlar, Excel, Kişiler ve Gönderim kuyruğunda yalnız kendi oluşturduğu ya da referansı olduğu kayıtları görür (staff_own_only ayarından bağımsız).
- Dashboard ve /stats artık `flxs_manage` ya da `flxs_dashboard` ister; mevcut Sertifika Personeli rolüne `flxs_dashboard` bir kez eklenir (davranış aynı kalır).
- Referans seçilebilen kişiler `flx_referans` yetkisi olanları da kapsar.
- `flx_role_caps_supported` filtresine `flxs_own_ref`, `flxs_dashboard` bildirildi.

## 1.6.5
- Etkinlik görseli önizlemesinde güvenli alan: kesikli çerçeve (soldan/sağdan %12,5, üstten/alttan %12), 2:1 sayfada kesilen gölgeli şeritler ve tarih rozeti alanı; önerilen ölçü 1600 × 1000 px.
- Sitede etkinlik kartındaki tarih rozeti sağ üste alındı (görselin sol üstündeki logoyu kapatmasın).

## 1.6.4
- Mesaj imzaları, gönderen adı ve paylaşım açıklaması yeniden kurum adıyla ("Örnek Vakfı"); 1.6.3 ile değişen kayıtlı metinler geri alınır. Katılım belgesinde "doğanın yeşil geleceğine" kalır (migration 6).

## 1.6.3
- Hazır metinlerde İstanbul vurgusu kalktı: katılım belgesi "doğanın yeşil geleceğine", mesaj imzaları ve paylaşım açıklaması "Örnek Vakfı". Kullanıcının değiştirmediği kayıtlı metinler otomatik güncellenir (migration 5).

## 1.6.2
- Sistem kontrolü: Flux Mail'de hiç kurulmamış WhatsApp/SMS kanalı artık uyarı değil bilgi ("SMS bağlantısı kurulmamış; SMS ile sertifika gönderilmez."). Uyarı yalnız bağlantı var ama hiçbiri etkin değilse.

## 1.6.1
- 16 Örnek Vakfı e-kartı kurulumda ve güncellemede Şablonlar listesine kendiliğinden pasif olarak eklenir (migration 4); aktif yapılan tasarım bağış sayfasında seçilebilir. "İçe aktar" yalnız silinenleri yeniden (pasif) ekler; eski şablonları düzeltirken durumlarına dokunmaz.

## 1.6.0
- PDF, sertifika görseli ve 1200x630 paylaşım görseli artık sunucuda da üretilir (TCPDF 6.11 + FPDI 2.6 eklentiye gömülü, `includes/vendor/`; GD/FreeType yeterli). Yerleşim tarayıcıdaki çiziciyle aynı kurallarla hesaplanır, çıktı birebir aynı.
- Flux Forms / Flux Donate gibi arka planda oluşan sertifikaların dosyaları bir dakika içinde arka planda (Action Scheduler ya da WP-Cron) hazırlanır; sertifika sayfası ya da PDF linki ondan önce açılırsa o anda üretilir (WhatsApp önizlemesi ilk açılışta görseli bulur). Tarayıcıdaki çizici canlı önizleme ve yedek olarak kalır.
- Sistem kontrolü: "Sunucuda PDF üretimi" satırı, eksik dosyalar için "Eksikleri oluştur" ve `flxs.render_missing` düzeltmesi. Loglar: "Dosyalar sunucuda oluşturuldu" / "Sunucuda dosya oluşturulamadı".
- Hazır PDF arka planlarının sunucu için görüntüleri `assets/backgrounds/raster/`; Fidan Bağış PDF'i FPDI'ın okuyabileceği biçime çevrildi (görünüm aynı). Panelden yüklenen PDF arka planlarda görüntü için Imagick gerekir, yoksa görselleri tarayıcı tamamlar.

## 1.5.0
- E-kartlar artık eklentiyle geliyor: 16 tasarımın "ÖRNEK" filigranı ve örnek isimleri (Alıcı Adı, Adınız Soyadınız…) temizlendi, görseller `assets/backgrounds/e-kart-{cid}.jpg`. Fonzip'ten indirme kalktı.
- Her tasarımda isim alanları örnek isimlerin yerinde, aynı boyut ve renkte: `ad_soyad` (alıcı), `gonderen` (bağışlayan), taziyede `anilan`, rozetli iki tasarımda `fidan_sayisi` ("Özel Mesajınız" rozeti temizlendi, sayı rozetin ortasına yazılır).
- "İçe aktar" eksik tasarımları aktif ve bağış sayfasında seçilebilir ekler. 1.4.1 ile içe aktarılmış filigranlı şablonlar güncellemede kendiliğinden yeni görsel ve alanlarla değişir (grup/sıra korunur), eski ortam dosyaları silinir.
- Mobil: Yeni Sertifika ekranında canlı önizleme artık formun üstünde hep görünür (alttan açılan panel ve "Önizleme" butonu kaldırıldı; Flux Admin alt çubuğunun arkasında kalıyordu).

## 1.4.2
- Düzeltme: sertifika oluştururken "Cannot read properties of undefined (reading 'PDFDocument')" hatası. PDF kütüphanesi (pdf-lib) sayfa açılışında yüklenmemişse (mobil ağ kesintisi, önbellek/optimizasyon eklentisi, sayfadaki AMD yükleyici) çizici artık eksik kütüphaneyi kendisi yeniden yükler; yine yüklenemezse "PDF kütüphanesi yüklenemedi, sayfayı yenileyin" der. Kütüphaneler yüklenirken define gizlenir.

## 1.4.1
- Şablonlar sayfasına "Hazır e-kartlar" kartı: "İçe aktar" example.org/e-kartlar'daki 16 tasarımı sitenin sunucusundan indirip ortam kütüphanesine ekler ve her birini pasif, "bağışçı seçebilir" işaretli şablon yapar (alıcı adı alanı ortada). Tekrar basınca yalnız eksikler eklenir. "Görselleri zip indir" içe aktarılan görselleri tek zip verir.
- `flxs_donor_templates()`: önizleme yoksa görsel arka plan thumb olarak döner.

## 1.4.0
- Şablon editörüne "Bağış sayfası" kartı: "Bağışçı bu tasarımı bağış sayfasında seçebilir", başlık (grup, boşsa "Sertifikalar") ve sıra. Şablonlar listesinde "Bağış sayfasında" etiketi.
- Yeni API `flxs_donor_templates()`: seçilebilir aktif şablonlar (id, name, group, sort, thumb, bağışçıdan istenecek alanlar). `flxs_donor_templates` filtresiyle değiştirilebilir. Flux Donate'ın tasarım seçimi bunu kullanır.

## 1.3.1
- Sertifikalar listesine "Excel indir" butonu: seçili filtrelere uyan tüm sertifikalar xlsx olarak iner (no, tarih, ad, telefon, e-posta, etkinlik, şablon, referans, oluşturan, durum, görüntülenme, gönderilen mesaj, link). Personel yalnız kendi oluşturduklarını alır. Başlıklar site diline göre (TR/EN). İndirme işlem kaydına yazılır.

## 1.3.0

- Sağlayıcılar ekranı kaldırıldı: WhatsApp, SMS ve e-posta yalnızca Flux Mail üzerinden gider. Eski adres İletişim › Bağlantılar'a yönlenir.
- Flux Mail'deki her etkin WhatsApp/SMS bağlantısı sertifika gönderiminde kendiliğinden seçilebilir (varsayılan = İletişim'deki varsayılan bağlantı).
- Evolution/Netgsm gönderim kodu bu eklentiden çıkarıldı; eski satırlar kapalı kalır, silinmez.
- Flux Mail etkin değilse Sistem kontrolünde hata; WhatsApp/SMS gönderilemez, e-posta wp_mail ile gider.
- Sistem kontrolündeki "Bağlantıları test et" kaldırıldı (test İletişim › Bağlantılar'da).

## 1.2.7

- Yenilenen Flux Certificates logosu (menü ikonu).

## 1.2.6

- Admin menüsünde renkli Flux Certificates logosu (assets/icon.svg, ortak FluxWP logo seti).

## 1.2.5

- Flux Mail etkinse Sağlayıcılar ekranında "ayarlar Flux Mail'e taşındı" notu ve İletişim › Bağlantılar / E-postalar bağlantıları.
- Sistem kontrolü Flux Mail'i tanır: WhatsApp/SMS satırları İletişim bağlantılarına bakar ("Flux Mail üzerinden gönderiliyor"), e-posta satırı kurumsal şablonu gösterir; yanlış "aktif sağlayıcı yok" uyarısı düzeldi.
- Gönderim tarafı değişmedi (köprü flxs_provider_types filtresiyle Flux Mail'de).

## 1.2.4

- Sertifikalar › Sistem kontrolü ve ortak `flx_system_checks` kaydı; "Bağlantıları test et" butonu.

## 1.2.3

- Sertifika sayfası hızlandı: PDF çizici kütüphaneleri yalnızca gerektiğinde yüklenir, eksik dosyalar arka planda tek tek yüklenir.
