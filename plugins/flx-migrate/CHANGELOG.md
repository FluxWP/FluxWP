# Değişiklikler

## 3.0.0

- Sürüm numarası 3.0.0 oldu: bütün FluxWP eklentileri artık aynı numaradan devam ediyor. Ayarlar ve veriler aynen kalır.
- Eklentinin dosyaları her istekte değil, yalnız gerektiğinde yüklenir; panel ve site daha az bellek kullanır.

## 0.4.0

- Aktarımlar, geçmiş ve kalanlar panelin yeni ortak görünümünde. Süren aktarımın aşaması, ilerlemesi ve son kayıtları tek kartta; sayfa yenilenince kaldığı yerden görünür, bağlantı kesilirse "Devam et" ile sürer.
- Telefonda geçmiş satırları karta dönüşür.

## 0.3.3

- Ekranlar panelin renklerini birebir kullanıyor: düğme, menü, sekme ve satırların üzerinde, basılı, seçili ve odak halleri her yerde aynı. Koyu temada kart ve alanlar çevresiyle aynı tonda; telefonda açılır menüler alttan tam genişlikte açılır.
- Sayfalar daha az iş yükler: ayarlar tek sorguda okunur, eklentinin dosyaları her açılışta yeniden taranmaz, ekranın verisi yalnız gereken GraphQL şemasıyla hazırlanır (Flux GraphQL 0.10.0 ile).

## 0.3.2

- Tarayıcıya gönderilen statik dosyalar artık ortak /assets/ dizininde içerik değişene kadar sabit kalan adlarla yayımlanır. Eski dosya adreslerini kullanan sayfa ve CDN önbelleklerini güncellemeden sonra temizleyin.

## 0.3.1
- **Güncelleme sırasında ekran çökmez** (Ahmet): site bakımdayken (eklenti güncellemesi) GraphQL'in 503 cevabı artık veri sanılmıyor; ekran "Bu ekran yüklenemedi" diye komple düşmüyor. Okuma ~2,5 dakika kendiliğinden tekrar denenir; bu sırada ekranın üstünde "Site şu an yanıt vermiyor, yeniden deneniyor…" çubuğu görünür, ekran kullanılabilir kalır. Denemeler biterse çubukta "Tekrar dene" düğmesi olur ve arka planda 20 sn'de bir denenmeye devam eder.
- Bir ekran yine de hata verirse "Tekrar dene" ile sayfayı yenilemeden yeniden açılır; site bakımdan çıkınca kendiliğinden geri gelir.

## 0.3.0
- **Flux Payment aktarımları** (dört yeni iş; Flux Payment ve kaynak eklenti sitede yoksa listede görünmez; hepsi elle başlar, tekrar çalıştırılabilir, yedek alır, Geri al ile döner):
  - **Chat dekontları → Payment dekontları**: `flxc_dekonts` kayıtları `flxpay_receipt_register()` ile Payment dekont defterine, eski satır numarası `legacy_id` olarak yazılır (kopyalanan atlanır, kayıt zamanı korunur). Chat tablosuna dokunulmaz.
  - **WooCommerce siparişleri → Payment hareketleri**: ödenmiş ve havale bekleyen eski siparişler `FLXPAY_WC::record()` ile ödemenin girdiği hesaba gelir olarak (`wc_order:<id>`), iadeleri gider olarak (`wc_refund:<id>`) yazılır. İptal/başarısız siparişler yazılmaz; siparişlere dokunulmaz.
  - **Bağışlardaki personel ödemeleri → Payment hareketleri**: bağış kaydındaki `staff_paid` girdileri bağışa bağlı gelir olarak yazılır (nakit → personelin kasası, havale → dekontun gösterdiği hesap ya da site banka hesabı; onaylı = onaylı, değilse bekliyor). Anahtar `flxc-staff-paid-<bağış>-<sıra>`.
  - **İş ortağı ödemeleri → Payment hareketleri**: `flxb_partner_payments` kayıtları gider (ödenen) ya da gelir (alınan) olarak iş ortağına bağlı yazılır, anahtar `flxb-partner-payment-<id>`. Eski kayıt hesabı bilmediği için o birimdeki site kasası kullanılır (`flxm_partner_payment_account` filtresiyle değişir).
- Testler: `tools/tests/wp-graphql/flx-migrate/payments-test.php` (örnek veriyle tarama, yazma, ikinci çalıştırma, partiler, yedekli çalıştırma).

## 0.2.1
- Eski ad eşlemesi: `yt-roller` artık `flx-admin`'e gider (Flux Roles, Flux Admin 1.20.0'ın parçası).

## 0.2.0
- **Aktarımlar**: eklentiler arası veri aktarımı artık Flux Migrate'te iş (job) olarak yapılır; eklentiler kendi içinde başka eklentinin verisini otomatik taşımaz. İş `flx_migrate_jobs` filtresiyle kaydolur (`FLXM_Job`, bkz. API.md); hedef ya da kaynak eklenti sitede yoksa listede görünmez. Her aktarım elle başlar ve tekrar çalıştırılabilir (zaten yerinde olanı atlar).
- **Yedek ve geri alma**: gerçek çalıştırmadan önce Flux Backup otomatik yedek alır (kilitli; eski ad aktarımında tam yedek, diğerlerinde veritabanı). Flux Backup yoksa başlamaz. Biten çalıştırma Geçmiş'ten **Geri al** ile veritabanını o yedekten geri yükler.
- **Tara** artık her aktarımda var: hiçbir şeyi değiştirmeden kaç kaydın taşınacağını sayar, yedek almaz.
- Çalıştırma geçmişi ve günlüğü uploads içindeki `flx-migrate/runs.json` dosyasında tutulur (geri alma veritabanını geri yüklediği için geçmiş veritabanında durmaz).
- Eski ad taşıma ve eski kalıntıları silme React ekranına geçti (Flux GraphQL üzerinde, **Araçlar › Flux Migrate**, sekmeler: Aktarımlar, Geçmiş, Kalıntılar). Klasik PHP sayfası kalktı. Yalnız yönetici.
- Gereksinimler: PHP 8.1, WordPress 6.5, Flux GraphQL; geri alma ve yedek için Flux Backup. WP-CLI (`wp flx-migrate scan | run`) yedek almaz.

## 0.1.10
- Tarayıcının onay/uyarı/giriş pencereleri (confirm, alert, prompt) yerine ortak FluxWP modalı (flx-brand flxDialog): yeni tarz, telefonda alttan açılır, koyu modla uyumlu. Silme gibi geri alınamaz işlemlerde kırmızı onay düğmesi.

## 0.1.9
- Çevirilerde yer tutucuların (%s, %d, {ad}) yanında silinmiş boşluklar geri geldi (TR, DE, ES, FR, PT, RU, AR); .po/.mo/.l10n.php/JSON paketleri güncellendi.

## 0.1.8
- Remove legacy translation response framing from source IDs and all language packs; headings no longer display literal newline escapes.
- Preserve singular/plural message boundaries and printf arguments in English source IDs and all native language packs; prevent count labels from breaking populated screens.
- Refresh current English and Turkish product screenshots and browser walkthroughs, including mobile and dark views.


## 0.1.7
- Add native WordPress language packs for German, Spanish, French, Brazilian Portuguese, Japanese, Simplified Chinese, Arabic and Russian. English-keyed JSON catalogs preserve legacy gettext compatibility; no Flux Lang dependency.

## 0.1.6
- Eksik çeviriler eklendi. Arayüz WordPress dilini izler: Türkçe sitede Türkçe, İngilizce sitede (en_US ve en_GB gibi) İngilizce metin gelir.


## 0.1.5
- Yeni eklenti aktarımdan önce etkinleştirilip kendi tablolarını doldurduysa (ör. Flux Tasks hoş geldin görevi) eski tablo artık atlanmıyor: yeni tablo `<ad>_bakAAGG` adıyla yedeklenir, eski veri onun yerine taşınır. Eski tablo boşsa yeni tabloya dokunulmaz. Aktarım yeniden çalıştırılınca önceden atlanan tablolar da taşınır.
- Yeni adım **Şifreli ayarlar**: eski önekten türetilen anahtarla şifrelenmiş değerler (Flux Mail SMTP/IMAP parolaları ve WhatsApp/SMS bağlantı anahtarları, Flux AI anahtarları, Flux Social hesap jetonları, iyzico kart referansları) yeni anahtarla yeniden şifrelenir. Önceden ad eşlemesi şifreli metnin içini de değiştirebiliyordu; artık şifreli değerlere dokunmaz.
- **Eski kalıntılar** bölümü (aktarım bittikten sonra Araçlar › Flux Migrate'te): eski adlı tablolar, `_bak` yedek tabloları, eski yükleme klasörleri, etkin olmayan eski eklentiler, eski temalar (varsayılan seçili değil) ve eski ayarlar listelenir; seçilenler onayla silinir.
- Ad eşlemesi YITH (`yith_*`) gibi başka eklentilerin adlarına dokunmaz.
- Yükleme klasörleri: yeni klasör zaten varsa (eklenti önceden etkinleştirildiyse) eski dosyalar içine taşınır; yeni klasördeki aynı adlı dosyalar korunur, eski klasör boşalınca silinir.
- Yeni adımlar **WooCommerce siparişleri** (HPOS `wc_orders_meta` ve ödeme yöntemi, ör. `ytb_havale` → `flxb_havale`) ve **Sipariş kalemleri** (`woocommerce_order_itemmeta`).

## 0.1.4
- Bitiş adımı eski güncelleme sunucusunun (update.yesilturkiyeist.org) adresini ve site anahtarını Flux Setup ayarlarından siler; site varsayılan sunucuya (updater.fluxwp.com) döner, yeni anahtar FluxWP Panel'den girilir. Liste `flx_migrate_old_update_hosts` filtresiyle değişir.

## 0.1.3
- Eski YT Güncelleyici artık Flux Setup'a aktarılır (Flux Updater ayrı paket olarak kalmadı).

## 0.1.2
- FluxWP imzası: Flux ekranlarının alt satırında küçük FluxWP logosu ve fluxwp.com bağlantısı. Ortak modül `includes/flx-brand` (kaynak FluxWP/fluxwp `tools/brand`); kurulu Flux paketlerinden en yeni sürümü bir kez yüklenir, `flx_brand_show` filtresiyle gizlenir.

## 0.1.1
- Yeni logo (FluxWP ikon seti, grup rengi). `assets/icon-pastel.svg` Flux Admin › Görünüm › Paket logoları Pastel iken kullanılır.

## 0.1.0
- İlk sürüm: eski paket adlarıyla kaydedilmiş verileri FluxWP adlarına taşır (tablolar, tablo içerikleri, ayarlar, tema ve tema ayarları, meta, yazı türleri ve içerikteki blok/kısa kod/class adları, taksonomiler, yükleme klasörleri).
- Araçlar › Flux Migrate: önce Tara (değişiklik yapmaz), sonra Aktar. Parça parça çalışır, yarıda kalırsa yeniden başlatılabilir.
- WP-CLI: `wp flx-migrate scan`, `wp flx-migrate run`.
