# Değişiklikler

## 3.0.1

- **Düzeltme:** yeni kurulan sitelerde bir form gönderildiğinde site sahibine bildirim e-postası gitmiyordu. Ziyaretçi gönderdiği iletiye sonradan ek yazdığında da e-posta gitmiyordu. Ayarlarda bir şey değiştirmeniz gerekmez; güncellemeden sonraki gönderimlerde e-posta gider. Eski gönderimler Formlar › Yanıtlar ekranında duruyor.
- **Cep telefonu alanı:** ülke listesi sayfanın dilinde açılır ve telefonda ekrana sığar; alanda iki ülke düğmesi üst üste binmez. Ziyaretçi numarayı değiştirince artık son yazdığı numara gönderilir, ilk yazdığı değil. Başta seçili ülke filtresi (`flxf_phone_country`) her sayfada geçerlidir.
- **Dosya alanı:** izin verilen uzantıları siz yazdıysanız hata yazısı bunları sayar ("undefined" yazıyordu). `CV.PDF` gibi büyük harfli dosya adları kabul edilir. "Maksimum dosya boyutu (MB)" ayarına uyulur; ayar boşsa sınır her yerde 20 MB'tır.
- **Hatalı bırakılan isteğe bağlı alan:** e-posta, telefon ya da dosya hatalıysa form gönderilmez ve o alana gidilir. Önceden form gidiyor, hatalı bilgi haber verilmeden atılıyordu. Ziyaretçi alanı düzeltebilir ya da boşaltabilir.

## 3.0.0

- Sürüm numarası 3.0.0 oldu: bütün FluxWP eklentileri artık aynı numaradan devam ediyor. Ayarlar ve veriler aynen kalır.
- Otomasyondaki webhook imza anahtarı artık ekranda gösterilmez; kayıtlı olduğu yazar, yenisi girilebilir ya da kaldırılabilir.
- Eklentinin dosyaları her istekte değil, yalnız gerektiğinde yüklenir; panel ve site daha az bellek kullanır.

## 2.15.0

- Pano, formlar, yanıtlar, otomasyonlar, akış düzenleyicisi, eklentiler ve ayarlar panelin ortak ReUI bileşenleriyle yeniden kuruldu. Form oluşturucu aynen durur.
- Panodaki grafikler panelin ortak grafiği oldu; koyu temada görünmüyorlardı.
- **Sitedeki form, aynı sayfada birden çok kez:** ikinci ve sonraki kopyaların `id` değerleri artık kendine ait (`X--2`), etiketler ve hata yazıları doğru forma bağlanır, dosya yükleme ve gönderim her kopyada çalışır, reCAPTCHA kutusu her kopyada görünür. Sınıf adları ve `name` değerleri değişmedi. Sitenizde bir formu `#id` ile biçimlendiren CSS varsa ikinci kopyaya uygulanmaz; sınıf adını kullanın.
- **Başlık seviyesi:** kısa koda isteğe bağlı `heading` özniteliği geldi: `[EMS_Form_Builder id=3 heading=2]` (1-6). Verilmezse bugünkü seviyeler kalır.
- **Klavye:** Gönder, Sonraki, Önceki ve dosya seçme düğmelerine Tab ile gelinir, Enter ve boşluk tuşuyla basılır.
- Yardım, hata ve yer tutucu yazılar ile düğmeler açık ve koyu temada okunur (en az 4,5:1). Telefonda hata rozeti sayfayı yana kaydırmaz.
- **Düzeltme:** kısa koda `id` dışında bir öznitelik yazılınca yanlış form açılıyordu.
- Ekrana artık bağlanmayan eski `includes/flx/assets/classic/` stil dosyaları kaldırıldı.

## 2.14.3

- Telefon alanında başta seçili ülke `flxf_phone_country` filtresiyle verilebilir (`tr`, `lv` gibi); verilmezse bugünkü gibi ziyaretçi seçer.

## 2.14.2

- Form listesi, form oluşturucu, yanıtlar, otomasyonlar ve ödemeler sayfa yenilenmeden açılır; form oluşturucunun dosyaları yalnız o sayfada, gerektiğinde gelir.
- Zamanlanmış işler listesi her istekte yeniden yazılmaz.
- Otomasyonlar ve ödemeler koyu temada okunur.
- Ekranlar panelin renklerini birebir kullanıyor: düğme, menü, sekme ve satırların üzerinde, basılı, seçili ve odak halleri her yerde aynı. Koyu temada kart ve alanlar çevresiyle aynı tonda; telefonda açılır menüler alttan tam genişlikte açılır.
- Sayfalar daha az iş yükler: ayarlar tek sorguda okunur, eklentinin dosyaları her açılışta yeniden taranmaz, ekranın verisi yalnız gereken GraphQL şemasıyla hazırlanır (Flux GraphQL 0.10.0 ile).

## 2.14.1

- Tarayıcıya gönderilen statik dosyalar artık ortak /assets/ dizininde içerik değişene kadar sabit kalan adlarla yayımlanır. Eski dosya adreslerini kullanan sayfa ve CDN önbelleklerini güncellemeden sonra temizleyin.

## 2.14.0

- Pano, form listesi, form oluşturucu, yanıtlar ve ödemeler ortak ReUI bileşenlerini kullanıyor.
- Otomasyonlar, akış düzenleyicisi, eklentiler, sistem ve ayarlar ekranlarındaki form alanları ve işlem düğmeleri yenilendi.

## 2.13.4

- Menüden açılan sekmenin verileri ve kullanıcı yetkileri birlikte hazırlanır. Başka bir eklentiden Formlar'a geçişte kullanıcının erişebildiği sekmeler ve stiller yüklenir. Yeni form şablonları blok düzenleyiciyle birlikte hazırlanır.

## 2.13.3
- **Güncelleme sırasında ekran çökmez** (Ahmet): site bakımdayken (eklenti güncellemesi) GraphQL'in 503 cevabı artık veri sanılmıyor; ekran "Bu ekran yüklenemedi" diye komple düşmüyor. Okuma ~2,5 dakika kendiliğinden tekrar denenir; bu sırada ekranın üstünde "Site şu an yanıt vermiyor, yeniden deneniyor…" çubuğu görünür, ekran kullanılabilir kalır. Denemeler biterse çubukta "Tekrar dene" düğmesi olur ve arka planda 20 sn'de bir denenmeye devam eder.
- Bir ekran yine de hata verirse "Tekrar dene" ile sayfayı yenilemeden yeniden açılır; site bakımdan çıkınca kendiliğinden geri gelir.

## 2.13.2

- Pano özel tarih aralığı ortak Flux tarih seçicisiyle seçilir.

## 2.13.1
- Yönetim ekranları için dil katalogları güncellendi. Arapça raporlarda grafik etiketleri ekran içinde kalır.


## 2.13.0
- Pano klasik ekranla birebir: aynı KPI kartları, günlük yanıt çizgisi (önceki dönemle), ödeme durumu, forma göre yanıtlar, yanıt saatleri ısı haritası, son yanıtlar ve en çok kullanılan formlar tablosu; 7/30/90 gün ve Özel aralık, CSV dışa aktarma.
- Otomasyonlar klasik ekranla birebir: akış listesi (anahtar, adım çipleri, simge düğmeler), çalıştırma günlüğü ve dikey akış düzenleyici (tetikleyici, koşullar, adımlar, teşekkür ekranı önizlemesi).
- Sayfa başlığı ve düğmeleri her sekmede kendi başlığını gösterir; silme onayları ortak onay penceresinde.

## 2.12.0
- Sistem Kontrolü klasik ekranla birebir: durum çipleri (simgeli, filtreli), "Kontrol: SS:DD", grup başına özet ve Durum/Kontrol/Ayrıntı/Kaynak/İşlem tablosu (Flux Speed ile ortak bileşen).

## 2.11.0
- Headless siteler için formun tamamı GraphQL'den okunur: `flxForm` artık adım listesi (`stepList`), para birimi, alan başına yardım metni, adım, genişlik, varsayılan değer, min/max (uzunluk, sayı ya da tarih), seçenek fiyatı ve görseli, matrix satırları ve kısa bir ayar listesi (`settings`: sütun, seçim sınırı, dosya türü/boyutu, evet/hayır ve açık/kapalı metinleri, bağlantı adresi) döndürür. Gizli ayarlar ve rezervasyon sayaçları yine dışarı çıkmaz.
- Bu verilerle formu React'te çizen bileşenler `@fluxwp/ui/forms` paketinde (FluxForm).

## 2.10.0
- Form oluşturucu yenilendi: Formlar › Yeni form ve "Düzenle", Flux Forms bloklarını kendi blok düzenleyicisinde açar. Sayfa düzenleyicideki bloklarla aynıdır, form iki yerde de aynı görünür; ayarlar sağ panelde.
- Yeni form boş başlar ya da bir şablondan (örn. Fidan Bağışı) seçilir. Kaydet düğmesi ve Ctrl+S; kaydedilmemiş değişiklik varken sayfadan çıkmadan önce sorulur.
- Form başka yerde (sayfa düzenleyici, başka sekme) değiştiyse kaydetme üzerine yazmaz; "Benim sürümümü kaydet" ya da "Yeniden yükle" seçilir.
- Klasik oluşturucu ve Panel sayfası kaldırıldı; eski panel adresleri yeni ekranlara yönlenir (form düzenleme → oluşturucu, yanıtlar → Yanıtlar, ayarlar → Ayarlar).
- Kayıt GraphQL ile (`flxFormsBuilderForm`, `flxFormsBuilderSave`, `flxFormsBuilderTemplates`).

## 2.9.0
- Ödeme formları artık WooCommerce ödeme sayfasında ödenir; Flux Forms'un kendi ödeme altyapısı (paketle gelen Stripe add-on'u, Stripe anahtarları ve webhook'u) kaldırıldı. Ödeme, WooCommerce'te açık herhangi bir yöntemle alınır (Flux POS kart, havale…).
- Ödeme almayan formlar için hiçbir şey gerekmez. Ödeme formu varsa WooCommerce etkin ve en az bir ödeme yöntemi açık olmalı; değilse ödeme kutusu "online ödeme kullanılamıyor" der, Sistem kontrolü bunu hata olarak gösterir. Form para birimi mağaza para birimiyle aynı olmalı.
- Öde: tutar sunucuda formdan hesaplanır, bu tutarla bekleyen bir WooCommerce siparişi açılır ve siparişin ödeme sayfası pencerede açılır; form sayfada kalır, yazılanlar kaybolmaz. Ödeme sunucuda siparişten (ödendi + tutar + para birimi) doğrulanır; pencere erken kapansa da sipariş ödenince kayıt işaretlenir.
- Formlar › Ödemeler: WooCommerce durumu (kurulu değil / etkin değil / ödeme yöntemi yok / hazır), açık yöntemler ve mağaza para birimi; son ödemeler listesi kaldı.
- Flux Donate kuruluyken form ödemeleri eskisi gibi Donate'te; Donate'in çağırdığı eski sınıf adları korunuyor.

## 2.8.0
- Ödemeler, Otomasyonlar, Sistem kontrolü ve Eklentiler artık Formlar ekranının React sekmeleri (Flux GraphQL); klasik sayfalar kaldırıldı.
- Ödemeler: sağlayıcı durumu, webhook adresi (kopyala), Stripe webhook sırrı yalnız yazılır; son 50 ödeme. Flux Donate kuruluysa ödemeler orada yönetilir.
- Otomasyonlar: liste, aç/kapat, kopyala, sil (onaylı), hazır başlangıç akışı; dikey akış düzenleyici (tetikleyici, koşullar, adım ekle/taşı/sürükle, Ctrl+S); çalışma günlüğü ve temizleme.
- Sistem kontrolü: durum çipleriyle süzme, "Yeniden kontrol et".
- Eklentiler: paketle gelen add-on'lar hep açık, PHP'de eksik/kapalı fonksiyon varsa hangisi olduğu yazılır.

## 2.7.0
- Formlar › Ayarlar artık React ekranı (Flux GraphQL): Genel, Yanıtlar, Yanıt kutusu, Captcha, E-posta, E-posta şablonu ve SMS bölümleri tek sayfada, tek Kaydet düğmesiyle.
- Kaydet yalnız değişen ayarları gönderir; değerler klasik ayar kaydıyla aynı kurallarla temizlenir (e-posta şablonunda script/olay temizliği, `shortcode_message` zorunlu, renk ve gün doğrulaması).
- reCAPTCHA gizli anahtarı yalnız yazılır: ekran kayıtlı olup olmadığını gösterir, değeri geri okumaz; "Kaldır" ile silinir.
- Yanıt kutusu renkleri Açık, Koyu ve Marka hazır temalarıyla; tek renk değişince "Özel"e geçer.
- Kullanılmayan yüklemeleri silme Ayarlar › Genel'de (onaylı).
- Ödeme anahtarları ve eklentiler kendi sayfalarında kalır (sonraki sürüm).

## 2.6.0
- Formlar › Pano, Tüm formlar ve Yanıtlar artık tek React ekranı (Flux GraphQL): ortak başlık ve sekmeler, ilk veri sayfayla birlikte gelir, ekran beklemeden açılır.
- Tüm formlar: ad/kimlik araması, tür filtresi, yanıt ve okunmamış sayısı, son yanıt, kısa kodu tek tıkla kopyalama, düzenle, kopyala, sil (onaylı).
- Yanıtlar: form, durum ve metin filtresi; toplu okundu/okunmadı ve silme; yanıt ayrıntısı (alanlar, cevaplar), cevap yazma, konuşmayı kapatma/açma. Açılan yanıt okundu sayılır.
- Pano aynı sayıları gösterir (yanıt, görüntülenme, dönüşüm, ödeme, yoğun saatler, son yanıtlar) ve ortak grafik bileşenini kullanır. Eski Pano sayfası (dashboard.js/css) kaldırıldı.
- Form oluşturucu, Panel, Ödemeler, Otomasyonlar, Sistem kontrolü ve Eklentiler ekranın sekmelerinden açılır; sonraki sürümlerde bunlar da React'e geçecek.

## 2.5.2
- Güvenlik: add-on arşivi indirip `vendor/` içine açan kod yolu tamamen kapatıldı. Add-on'lar (Stripe, koşullu mantık, çevrimdışı listeler) zaten paketin içinde geliyor ve üretici sunucularına istek engelliydi; artık bu engel kalksa bile uzaktan kod kurulamaz.

## 2.5.1
- Doğrulama uyarıları yeniden tasarlandı: "Bu alan zorunludur" gibi mesajlar artık alanın ALTINDA, ikonlu kırmızı tek satır olarak çıkar; label'ın üstüne binen balon kalktı. Koyu mod ve mobil uyumlu.
- Zorunlu alan hatasında üstteki sarı bildirim (toast) kalktı; sayfa ilk hatalı alana kayar ve odaklanır.
- Erişilebilirlik: hatalı alanda `aria-invalid`, mesaja `aria-describedby` bağı ve `role="alert"`.
- İlk hatalı alana kaydırma, sonradan gelen geçerli bir alana kayabiliyordu; düzeldi.

## 2.5.0
- Herkese açık form okuma ve gönderim GraphQL üzerinden: `flxForm`, `flxFormSubmit`, `flxFormTrack`, `flxFormTrackReply`. Çizim alanları döner; bildirim alıcıları, webhook, sırlar ve rezervasyon sayaçları dönmez. Gönderim form, anket ve abonelik içindir. Captcha Flux reCAPTCHA (`flxf_submit`), formun kendi captcha'sı, Human Shield, honeypot ve hız sınırı GraphQL'de. Gönderim klasik hattan geçer: koşullu mantık, zorunlu ve alan doğrulaması, takip kodu stili ve kayıt biçimi REST ile aynıdır. Klasik REST çıktısı aynı kaldı.
- PHP 8.1 ve Flux GraphQL gerekli. Flux GraphQL yoksa GraphQL kaydı atlanır, REST çalışır.

## 2.4.0
- Formlar tek yerde: Flux Block Editor'ın kendi "Form" ve "Form (gelişmiş)" blokları, Flux Forms kuruluyken ekleyiciden kalkar. Sayfalardaki mevcut formlar olduğu gibi çalışmaya devam eder.
- Eski form bloklarında "Flux Forms'a taşı" (araç çubuğu ve blok ayarları): alanlar Flux Forms bloklarına dönüşür (metin, e-posta, telefon, sayı, tarih, saat, uzun metin, açılır liste, çoklu seçim, onay kutuları, radyo, onay, dosya, gizli alan), düğme metni, başarı mesajı ve bildirim e-postası da taşınır. Sayfa kaydedilince form Flux Forms'ta oluşur. Eski gelişmiş form kaydı silinmez.
- İstenirse eski bloklar ekleyicide tutulabilir: `add_filter( 'flxf_hide_legacy_form_blocks', '__return_false' );`

## 2.3.0
- Flux Forms'taki tüm alan türleri artık blok: metin, e-posta, telefon, cep telefonu, uzun metin, sayı, parola, web adresi, tarih, kaydırıcı, renk, açılır liste, tekli/çoklu seçim, çoklu seçim listesi, görselli seçim, adetli seçimler, evet/hayır, anahtar, şart onayı, ülke, il, ilçe, dosya yükleme ve bırakma alanı, yıldız/1-5/NPS puanı, puanlama tablosu, imza, konum seçici, ses/video/ekran kaydı, ürün seçimleri, tutar, toplam, kartla ödeme (Stripe), başlık, bağlantı ve HTML. Her türün paneldeki ayarları (uzunluk sınırları, varsayılan değer, sütun, dosya türü ve boyutu, kayıt süresi, harita konumu, fiyatlar, görseller...) blok ayarlarında.
- Adım bloğu: formu adımlara böler; çok adımlı formlar artık blokta düzenlenir.
- Koşullu gösterim: her alanın ayarlarında "Yalnız şu durumda / Şu durumda gizle" ve bir ya da birkaç koşul (eşittir, içerir, büyüktür, boştur...). Panelde kurulan basit kurallar blokta görünür, karmaşık kurallar olduğu gibi korunur.
- Ödeme formları: ürün/fiyat alanları ve kartla ödeme bloğu; formda para birimi ve ödeme türü (tek seferlik ya da abonelik).
- Her alanda gizli alan, salt okunur, etiketi gizle, boş bırakılınca mesaj ve CSS sınıfı ayarları.
- Ülke, il ve ilçe listeleri Flux Forms'un kendi dosyalarından dolar.

## 2.2.0
- Formlar artık sayfada Gutenberg bloklarıyla kurulabilir: "Flux Form" bloğu ve metin, e-posta, telefon, uzun metin, sayı, tarih, açılır liste, tekli ve çoklu seçim alan blokları. Sayfa kaydedilince form Flux Forms'a yazılır; panelde aynı form görünür, yanıtlar, e-postalar ve otomasyonlar Flux Forms'ta çalışır.
- Panelde yapılmış bir form blokta seçilebilir. Blokta karşılığı olmayan alan türleri "Flux Forms alanı" olarak bozulmadan korunur, "Panelde düzenle" bağlantısıyla açılır.
- Form panelde değişmişse editör "Paneldeki sürümü yükle / Benimkini koru" uyarısı gösterir; sayfa kaydı panel değişikliğinin üstüne sessizce yazmaz.
- Panel form listesinde her forma "Blokla düzenle" düğmesi: formun bulunduğu sayfayı açar, yoksa formla yeni bir taslak sayfa oluşturur.
- Blok ayarları: düğme metni, teşekkür mesajı, onay kodu, bildirim e-postası, captcha, renkler, köşe yuvarlaklığı, alan boşluğu, form başlığını gösterme.
- Eski "Flux Forms" form seçici bloğu ekleyiciden kalktı; sayfalardaki eski bloklar çalışmaya devam eder ve "Flux Form" bloğuna dönüştürülebilir. Editörde aynı betiğin iki kez yüklenmesi düzeldi.

## 2.1.23
- Tarayıcının onay/uyarı/giriş pencereleri (confirm, alert, prompt) yerine ortak FluxWP modalı (flx-brand flxDialog): yeni tarz, telefonda alttan açılır, koyu modla uyumlu. Silme gibi geri alınamaz işlemlerde kırmızı onay düğmesi.

## 2.1.22
- Form listesi yanıtları ortak önbelleksiz başlıkları kullanır. CDN işareti durur.

## 2.1.21
- Ödeme deneme sınırı (10 dakikada 20 başlatma, 60 onay) ortak sayacı kullanır. Adres yalnız güvenilen vekilden okunur; istemci kendi kovasını seçemez.

## 2.1.20
- Yanıt CSV'sinde formül gibi açılacak hücreler tek tırnakla korunur. Sütunlar, ayırıcı ve satır sonları aynı kalır.

## 2.1.19
- İngilizce kaynak metinlerde 154 yer tutucu boşluğu geri geldi ("Version %s is active", "The latest %d payments are shown", "%s settings" …); toplu çeviri öncesindeki metinler esas alındı.
- Çevirilerde yer tutucuların (%s, %d, {ad}) yanında silinmiş boşluklar geri geldi (TR, DE, ES, FR, PT, RU, AR); .po/.mo/.l10n.php/JSON paketleri güncellendi.

## 2.1.18
- Survey charts read submissions 500 at a time and keep the finished result for 120 seconds, one cache entry per form. Storing a new submission drops that form's cache. A second request does not recompute while the first still holds the 60 second lock; it reuses the cached result when there is one.
- New admin e-mail keys are 128 bits from a CSPRNG. Keys already stored, and the links sent with them, keep working.

## 2.1.17
- Remove legacy translation response framing from source IDs and all language packs; headings no longer display literal newline escapes.
- Preserve singular/plural message boundaries and printf arguments in English source IDs and all native language packs; prevent count labels from breaking populated screens.
- Refresh current English and Turkish product screenshots and browser walkthroughs, including mobile and dark views.


## 2.1.16
- Add native WordPress language packs for German, Spanish, French, Brazilian Portuguese, Japanese, Simplified Chinese, Arabic and Russian. English-keyed JSON catalogs preserve legacy gettext compatibility; no Flux Lang dependency.

## 2.1.15
- Güvenlik (CodeQL): modal başlığı düz metin; uyarı, e-posta önizlemesi ve HTML blok içeriği izin listeli temizleyiciden (`efb_safe_html_efb`, script/on* yok) geçer. Seçenek değerleri, ayarlar ve dosya adları HTML'e kaçışlanır; resim önizlemesi yalnız `data:image`, font bağlantısı yalnız https. Kısa kod etiketleri `switch` ile; e-posta şablonunda şifre etiketi anahtarla okunur.

## 2.1.14
- Eksik çeviriler eklendi. Arayüz WordPress dilini izler: Türkçe sitede Türkçe, İngilizce sitede (en_US ve en_GB gibi) İngilizce metin gelir.


## 2.1.13
- Uygulama manifesti: form listesi (`efb/v1/forms`) ve yanıt listesi. Form oluşturucu web görünümünde açılır.
- Yeni uçlar `flx-forms/v1/responses`, `responses/{id}`, `responses/{id}/read`. Yetki `Emsfb` ya da yönetici.

## 2.1.12
- Güvenlik (CodeQL): form oluşturucu önizlemesinde etiket, açıklama, seçenek ve dosya adları `textContent` ile yazılır; bağlantı biçimi (`[metin](adres)`) her şeyi kaçışlar, yalnız http(s)/göreli adresi bağlantı yapar.
- E-posta şablonunda adres denetimi izin listesiyle (http, https, mailto, tel, data:image); genel ayarlar ve blok etiketleri kaçışlanır. Yanıt görüntüleyici metni DOMParser ile düz metne çevirir (çift kaçış yok).
- Regex ile etiket silme yerine döngüyle düz metin; CSS seçici kaçışına ters eğik çizgi eklendi; kullanılmayan `santize_string_efb` ve `saveLocalStorage_emsFormBuilder_view` kaldırıldı.
- Eklenti betikleri dosya değişim zamanıyla sürümlenir (sabit 4.2.0 yerine); güncellemeden sonra tarayıcı/LiteSpeed eski JS göstermez.

## 2.1.11
- Tarih ve "… önce" metinleri artık kullanıcının dilinde, tek ortak yardımcıdan (FluxWP `flx_date` / `flx_time_ago`, flx-brand 1.1.0): "31 minutes önce", "August 10" gibi Türkçe/İngilizce karışımı kalmadı; çekirdek dil paketi inmemiş olsa da TR ve EN ay/gün adları doğru.

## 2.1.10
- Eski YT Form (veya Easy Form Builder) etkinken Flux Forms'u etkinleştirmek HTTP 500 veriyordu: iki eklenti aynı sınıf ve fonksiyon adlarını tanımladığı için "Cannot redeclare" fatal. Artık Flux Forms başka bir kopyayı görünce o istekte yüklenmez, eski eklentiyi istek sonunda kapatır ve bir bilgi notu gösterir. Tablolar ve ayarlar ortak olduğu için formlar, yanıtlar ve ayarlar yerinde kalır.
- Eklenti gövdesi `flx-forms-load.php` dosyasına taşındı; ana dosyada yalnız başlık ve bu kontrol var (PHP üst düzey fonksiyonları dosya derlenirken tanımladığı için kontrol aynı dosyada olamaz).

## 2.1.9
- Pano widget'ı koyu temada okunur: kart yazıları, sekmeler, kartlar ve hata paneli Flux Admin renklerini izliyor (açık temada görünüm aynı). Grafikte ızgara çizgileri, eksen ve gösterge yazıları temadan alınır; açık/koyu değişince grafik yeniden çizilir.
- Grafik göstergesinde "Visit" yerine çevrilmiş "Sayfa görüntüleme" yazıyor (kartla aynı metin).
- Widget CSS/JS dosyalarına fork sürümü eklendi; güncellemeden sonra tarayıcı eski dosyayı tutmaz.

## 2.1.8
- Eksik tablolar kendiliğinden oluşturuluyor. Flux Setup sihirbazı gibi sessiz etkinleştirmede activation hook çalışmadığı için `wp_emsfb_*` tabloları hiç oluşmuyor, her istekte "Table ... doesn't exist" hatası veriliyordu. Ayar tablosu yoksa ilk istekte kurulum tam olarak çalışır (varsayılan ayarlar dahil); DB sürümü 1.3 ile mevcut sitelerde eksik tablo kontrolü bir kez yapılır.

## 2.1.7
- Pano ve otomasyonlarda koyu modda açık nane rozet/düğmeler düzeltildi; yeşilimsi sabit çizgiler tema tonunda.

## 2.1.6
- FluxWP imzası: Flux ekranlarının alt satırında küçük FluxWP logosu ve fluxwp.com bağlantısı. Ortak modül `includes/flx-brand` (kaynak FluxWP/fluxwp `tools/brand`); kurulu Flux paketlerinden en yeni sürümü bir kez yüklenir, `flx_brand_show` filtresiyle gizlenir.

