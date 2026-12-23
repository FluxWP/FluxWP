# Changelog

## 3.0.0

- Sürüm numarası 3.0.0 oldu: bütün FluxWP eklentileri artık aynı numaradan devam ediyor. Ayarlar ve veriler aynen kalır.
- Eklentinin dosyaları her istekte değil, yalnız gerektiğinde yüklenir; panel ve site daha az bellek kullanır.
- Yedekten dönerken çalışan sürüm dosyalar değişmeden önce tamamen yüklenir; eski ve yeni kod karışmaz.

## 1.9.0

- Pano, liste, ayrıntı ve ayarlar panelin yeni ortak görünümünde. Listede sütunlar seçilir ve genişliği ayarlanır; telefonda her yedek ayrı kart olur.
- Süren yedekleme ya da geri yükleme, pencere kapatılsa veya sayfa yenilense de sayfada kaldığı yerden ilerleme çubuğuyla görünür.
- Geri yükleme ikinci soruda durur ve odak "Vazgeç" düğmesindedir. Kaydedilmemiş ayarlarla sayfadan ayrılırken sorulur.
- Düzeltme: telefonda yedek göstergesi üst çubuğu iki satıra taşırıp ekranın başlığını ve düğmelerini kapatmıyor; çubukta yalnız ilerleme halkası durur, dokununca ayrıntı açılır.

## 1.8.11

- Ekranlar panelin renklerini birebir kullanıyor: düğme, menü, sekme ve satırların üzerinde, basılı, seçili ve odak halleri her yerde aynı. Koyu temada kart ve alanlar çevresiyle aynı tonda; telefonda açılır menüler alttan tam genişlikte açılır.
- Sayfalar daha az iş yükler: ayarlar tek sorguda okunur, eklentinin dosyaları her açılışta yeniden taranmaz, ekranın verisi yalnız gereken GraphQL şemasıyla hazırlanır (Flux GraphQL 0.10.0 ile).
- Eski bir yedeğin içeriği (tablo boyutları) sayfa yenilenmeden açılınca da okunur; önceden hata veriyordu.

## 1.8.10

- Tarayıcıya gönderilen statik dosyalar artık ortak /assets/ dizininde içerik değişene kadar sabit kalan adlarla yayımlanır. Eski dosya adreslerini kullanan sayfa ve CDN önbelleklerini güncellemeden sonra temizleyin.

## 1.8.9
- **Güncelleme sırasında ekran çökmez** (Ahmet): site bakımdayken (eklenti güncellemesi) GraphQL'in 503 cevabı artık veri sanılmıyor; ekran "Bu ekran yüklenemedi" diye komple düşmüyor. Okuma ~2,5 dakika kendiliğinden tekrar denenir; bu sırada ekranın üstünde "Site şu an yanıt vermiyor, yeniden deneniyor…" çubuğu görünür, ekran kullanılabilir kalır. Denemeler biterse çubukta "Tekrar dene" düğmesi olur ve arka planda 20 sn'de bir denenmeye devam eder.
- Bir ekran yine de hata verirse "Tekrar dene" ile sayfayı yenilemeden yeniden açılır; site bakımdan çıkınca kendiliğinden geri gelir.

## 1.8.8
- Ağ Yönetimi’nde kaynak alt site seçilip güncel Flux Backup ZIP’i doğrudan indirilebilir. Paket paneldeki alt site içe aktarımıyla uyumludur.

## 1.8.7
- Ağ Yönetimi’nde seçili alt siteye Flux Backup ZIP içe aktarımı. İşlem öncesi kurtarma yedeği alınır ve veritabanı yazımları tek işlemde uygulanır.

## 1.8.6
- `wp flx backup export-site <destination> --url=<site>` seçili Multisite sitesinin tablolarını ve yüklemelerini bağımsız bir ZIP dosyasına aktarır.

## 1.8.5
- Yönetim ekranları için dil katalogları güncellendi.


## 1.8.4
- Ekran başlığı sol menüdeki adı gösterir.

## 1.8.3
- Panel ve Ayarlar eski klasik ekranla birebir: boş depolama geçmişi noktasız eksen, "Türlere göre" boşken "Henüz yedek yok.", ayrı aralık düğmeleri, altı çizili bağlantılar.
- Ayarlar: satır çizgileri kaldırıldı, klasik aralık ve 200px etiket sütunu, büyük bölüm başlıkları; haftalık gün seçimi her zaman görünür.

## 1.8.2
- Uyarı rozetlerinin (sekme güncelleme sayacı, yavaş istek işareti) içindeki yazı beyaz; koyu modda rozet zemini daha koyu amber. Ortak modül paketi yenilendi.

## 1.8.1
- Panel yüzeyleri (düğme, etiket, kenarlık) krem yerine nötr gri; ortak modül paketi yenilendi.

## 1.8.0
- Depolama geçmişi ve türe göre halka grafiği ortak etkileşimli grafiğe geçti: yığılmış alan, kota kesikli çizgi, ipucunda toplam, legend'dan seri aç/kapa. Ortak modül paketi yenilendi.

## 1.7.4
- Telefonda Yedekleme listesi kart düzeninde: önceden 8 sütunluk tablo dar ekranda harf harf kırılıyordu. Seçim kutusu, ad, tür, tarih, boyut, saklama ve düğmeler okunur.

## 1.7.3
- Yedekler listesinde İçerik sütunu ve toplam boyut (klasik ekrandaki gibi).

## 1.7.2
- Ekran ortak FluxWP kabuğuna taşındı: başlık, simge, sekmeler, kenar boşlukları, en fazla genişlik ve güvenli alan (safe area) bütün Flux ekranlarında aynı. Sekmeler eski Flux Admin sekmeleri gibi alt çizgili; taşarsa sayfa değil sekme çubuğu kayar. Ortak modül paketi yenilendi.

## 1.7.0
- **Klasik sayfalar kaldırıldı.** Panel, Yedekler, yedek ayrıntısı ve Ayarlar yalnız React ekranıyla açılır; "Klasik görünüm" bağlantısı, görünüm değiştirme (`flxy_ui`), eski istemci (assets/admin.js, admin.css), klasik form kaydı ve admin-ajax başlat/geri yükle/sil/kilitle işleyicileri silindi. İndirme bağlantısı ve üst çubuktaki iş göstergesinin iptal düğmesi aynen çalışır.
- Ekran açılamazsa (Flux GraphQL hazır değil, paket dosyası eksik, bundle yüklenmedi) boş sayfa yerine "Bu ekran yüklenemedi" kutusu ve **Sayfayı yenile** düğmesi çıkar.

## 1.6.1
- wp-admin ekranı Flux GraphQL ekran kabuğundan açılır: ilk veri PHP'de sayfaya basılır (yükleniyor göstergesi yok), menüden diğer Flux ekranlarına sayfa yenilenmeden geçilir. Ekranın parçaları sayfa başında birlikte iner (modulepreload).
- Ortak modül paketi yenilendi.

## 1.6.0
- FluxWP mobil uygulamasında Yedekleme (özet, yedek listesi ve ayrıntısı, kilitle/kilidi aç, sil, indir, ayarlar). Yeni yedek ve geri yükleme adım adım ilerlediği için panelde açılır artık web görünümü yerine uygulamanın kendi ekranlarında açılır (manifest `app/manifest.json`, veri GraphQL'den). Masaüstü ve wp-admin aynı React ekranında kalır. Yeni metinlerin Türkçesi eklendi.

## 1.5.0
- Yedekler ekranı yenilendi: pano, liste, ayrıntı (boyut dökümü), ayarlar, şimdi yedekle, geri yükle, sil, kilitle, yedek yükle ve çalışan işin ilerlemesi ortak FluxWP ekranında; klasik sayfalarla aynı özellikler, açık/koyu temaya uyar, FluxWP uygulamasında da açılır. wp-admin'de varsayılan budur; eski görünüm sayfadaki "Klasik görünüm" bağlantısıyla açılır (kullanıcı başına hatırlanır).
- Tüm okuma ve işlemler GraphQL'de (`flxBackups`, `flxBackup`, `flxBackupOverview`, `flxBackupHistory`, `flxBackupSettings`, `flxBackupStart`, `flxBackupRestoreStart`, `flxBackupStep`, `flxBackupCancel`, `flxBackupDelete`, `flxBackupLock`, `flxBackupSettingsSave` …). Yedek ve geri yükleme adım adım sürer: mutation işi başlatır, durum sorguyla okunur. Geri yükleme ve silme en yüksek yetkiyi ister. Belge: docs/flx-backup/GRAPHQL.md.
- Klasik sayfalar ve REST uçları aynı servis katmanını kullanır; davranış değişmedi. Yedek dosyası indirme ve parçalı yükleme GraphQL dışında kalır.
- Gereksinim: Flux GraphQL, PHP 8.1, WordPress 6.5.

## 1.4.10
- Tarayıcının onay/uyarı/giriş pencereleri (confirm, alert, prompt) yerine ortak FluxWP modalı (flx-brand flxDialog): yeni tarz, telefonda alttan açılır, koyu modla uyumlu. Silme gibi geri alınamaz işlemlerde kırmızı onay düğmesi.

## 1.4.9
- Yedek listesi ortak önbelleksiz başlıkları kullanır. CDN işareti durur.

## 1.4.8
- Çevirilerde yer tutucuların (%s, %d, {ad}) yanında silinmiş boşluklar geri geldi (TR, DE, ES, FR, PT, RU, AR); .po/.mo/.l10n.php/JSON paketleri güncellendi.

## 1.4.7 — 2026-11-10
- Store the shared operational log in one table tagged by plugin and defer a background batch when fewer than 5 seconds remain before the 45-second request deadline.

## 1.4.6 — 2026-11-10
- Record backup phase transitions and bundle correlated worker diagnostics in the bounded shared operational journal.

## 1.4.5 — 2026-11-10
- Share the reusable background execution guard and recover malformed abandoned leases; verify standalone and mixed bundle loading in CI.
- Signal due work to compatible Docker workers for lightweight fast wake; keep native scheduling for older images and ordinary WordPress.
- Run independent worker cron jobs in a bounded subprocess pool (default 3 per plugin, configurable total 9), retaining resource locks, serialized scheduling, durable watchdog recovery and ordinary WordPress fallback.

## 1.4.4 — 2026-11-10
- Run asynchronous backup steps on a detected Docker worker without web polling or loopback work while its heartbeat is healthy.
- Retain ordinary WordPress execution, cancellation, restores and synchronous pre-update snapshots.

## 1.4.3
- Remove legacy translation response framing from source IDs and all language packs; headings no longer display literal newline escapes.
- Refresh current English and Turkish product screenshots and browser walkthroughs, including mobile and dark views.


## 1.4.2
- Add native WordPress language packs for German, Spanish, French, Brazilian Portuguese, Japanese, Simplified Chinese, Arabic and Russian. English-keyed JSON catalogs preserve legacy gettext compatibility; no Flux Lang dependency.

## 1.4.1
- Eksik çeviriler eklendi. Arayüz WordPress dilini izler: Türkçe sitede Türkçe, İngilizce sitede (en_US ve en_GB gibi) İngilizce metin gelir.


## 1.4.0
- Uygulama: yedek listesi, şimdi yedekle ve durum (`flx-backup/v1/backups`). Geri yükleme panelde kalır.

## 1.3.1
- Tarih ve "… önce" metinleri artık kullanıcının dilinde, tek ortak yardımcıdan (FluxWP `flx_date` / `flx_time_ago`, flx-brand 1.1.0): "31 minutes önce", "August 10" gibi Türkçe/İngilizce karışımı kalmadı; çekirdek dil paketi inmemiş olsa da TR ve EN ay/gün adları doğru.

## 1.3.0
- Büyük tam yedeklerin %95 civarında takılıp kalması düzeltildi. Yeni yedekler yalnız ekleyerek yazılan zip ile alınır (ZipArchive her adımda arşivi baştan yazıyordu; 1 GB'lık arşivde tek adım sunucunun süre sınırını aşıp sonsuza dek tekrarlanıyordu). Her adımın süresi artık arşivin boyutundan bağımsız.
- Kaldığı yerden devam: her adım; dosya listesini, SQL dökümünü ve zip'i son kaydedilen noktaya kadar kırparak başlar. Sunucunun yarıda kestiği adım iz bırakmaz; dosyalar iki kez sayılmaz ("26.631 / 25.721 dosya" gibi toplamı aşan sayaç görülmez), dökümde yinelenen satır olmaz.
- Aynı noktadan art arda kesilen iş önce adımı kısaltır, 6 denemeden sonra anlaşılır bir hatayla biter (gösterge sonsuza dek "%95" kalmaz).
- İlerleme: arşivleme yüzdesi bayt ve dosya sayısının ortalaması; sayaçlar toplamı aşmaz.
- Yedek klasörü taramada gerçek yoluyla da atlanır (bağlantı veya farklı yoldan görünse bile).
- Temizlik: iptal edilen/başarısız yedeğin ve 1.3.0 öncesinden kalan ZipArchive geçici dosyaları (`flxy-….zip.XXXXXX`) silinir; günlük temizlik bir saatten eski olanları kaldırır.
- Biçim aynı (manifest.json, database.sql.gz, files/…); eski yedekler ve geri yükleme etkilenmez. 65.535'ten çok dosya veya 4 GB üstü arşiv için ZIP64 yazılır. Var olan yedeğe paket ekleme ZipArchive ile sürer.

## 1.2.4
- Ara bilgi metinleri ve çizgiler Flux Admin tonlarını izliyor (koyu modda okunur).

## 1.2.3
- FluxWP imzası: Flux ekranlarının alt satırında küçük FluxWP logosu ve fluxwp.com bağlantısı. Ortak modül `includes/flx-brand` (kaynak FluxWP/fluxwp `tools/brand`); kurulu Flux paketlerinden en yeni sürümü bir kez yüklenir, `flx_brand_show` filtresiyle gizlenir.

## 1.2.2
- Yeni logo (FluxWP ikon seti, grup rengi). `assets/icon-pastel.svg` Flux Admin › Görünüm › Paket logoları Pastel iken kullanılır.

## 1.2.1
- "Yalnız FluxWP paketleri" kapsamı yeni temaları da tanır: flx-menu-theme, fluxwp ve "Update URI" FluxWP güncelleme sunucusunu gösteren her tema.

## 1.2.0
- Güncelleme öncesi yedeklerin saklama süresi değişince mevcut süreli yedeklere de uygulanır (oluşturulma tarihi + yeni süre); süresi dolanlar hemen silinir. Kilitli ve süresiz yedeklere dokunulmaz.
- API: `flxy_pre_update_keep_days()`, `flxy_set_pre_update_keep_days( $days )` (Flux Updater, Güncellemeler sayfasından süreyi bunlarla değiştirir).

## 1.1.0
- "Şimdi yedek al" ve geri yükleme artık arka planda: onaydan sonra pencere kapanır, kısa bir bildirim çıkar, ilerleme yönetim çubuğundaki göstergede izlenir.
- Yönetim çubuğu göstergesi (yönetim ekranları ve ön yüz): "Yedek alınıyor %87" / "Geri yükleniyor", halka ve ince ilerleme çubuğu; bitince yeşil "Yedek hazır · 697 MB", hata olursa kırmızı. Tıklayınca açılır panel: aşama, ilerleme, geçen ve kalan süre, İptal et, Ayrıntılar. Göstergenin yoklaması işi de ilerletir (Hostinger loopback'i engellese bile iş, açık herhangi bir sayfayla sürer). İş yoksa sayfaya hiçbir şey eklenmez.
- Yedek ayrıntı sayfası: boyut dağılımı (veritabanı, WordPress çekirdeği, eklentiler, temalar, medya, diğer wp-content), yığılmış çubuk ve açılır tablo; her kategoride en büyük öğeler (eklenti/tema, uploads yılı, tablo + satır sayısı), özgün ve arşivdeki boyut. Yedek bitince hesaplanır; eski yedeklerde ilk açılışta hesaplanıp saklanır.
- Yedek yükleme: Yedekler sayfasında "Yedek yükle" ile başka bir siteden veya bilgisayardan Flux Backup zip'i parça parça yüklenir (Hostinger yükleme sınırına takılmaz). Zip, manifest ve yollar doğrulanır, kota denetlenir; yedek "Yüklendi: <dosya>" olarak listeye eklenir, süresi yoktur. Başka siteden gelen yedeğin geri yükleme penceresinde uyarı gösterilir.
- İptal, adım sürerken de çalışır (adım bitince uygulanır).
- Güvenlik: geri yüklemede `..` içeren zip yolları yazılmaz.

## 1.0.0
- İlk sürüm.
- Güncelleme öncesi otomatik yedek (`upgrader_pre_install`): elle, toplu, otomatik (cron) ve WP-CLI güncellemelerinde veritabanı + güncellenen paketin klasörü; aynı istekteki tüm paketler tek yedekte. Kapsam: tüm güncellemeler / yalnız FluxWP paketleri / kapalı. Saklama süresi (varsayılan 7 gün).
- Tam, veritabanı ve dosya yedekleri; zamanlanmış tam yedek (günlük/haftalık, seçilen saatte, son N tanesi tutulur).
- Kota (varsayılan 10 GB): yeni yedekten önce en eski kilitsiz yedekler silinir; kilitli yedekler asla otomatik silinmez.
- Hostinger uyumu: exec/mysqldump yok; ZipArchive + $wpdb, ~20 sn'lik adımlar, AJAX/WP-Cron/loopback ile kaldığı yerden devam. Depolama `wp-content/wp-snapshots/flx-backup/` (Hostinger kendi yedeklerine almaz), .htaccess/web.config ile kapalı.
- Geri yükleme: veritabanı (önce güvenlik yedeği), tek tek eklenti/tema klasörleri veya wp-content parçaları. Site adresi, Flux Backup ayarları ve oturum korunur.
- Panel: kota çubuğu, depolama geçmişi grafiği (180 gün), türlere göre dağılım, son yedekler ve olaylar. Liste: indir, geri yükle, sil, toplu sil, kilitle.
- Genel API (`flxy_backup_create`, `flxy_backup_restore` …), `flxy_backup_created` eylemi, Flux Sistem kontrolü satırları.
