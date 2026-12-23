# Flux AI Chatbot

## 3.0.0

- Sürüm numarası 3.0.0 oldu: bütün FluxWP eklentileri artık aynı numaradan devam ediyor. Ayarlar ve veriler aynen kalır.
- Eklentinin dosyaları her istekte değil, yalnız gerektiğinde yüklenir; panel ve site daha az bellek kullanır.

## 0.8.0

- Ayarlar ve Site sohbetleri ekranları panelin ortak bileşenlerine geçti: alanlar, anahtarlar, seçim kartları, düğmeler, etiketler ve onay pencereleri diğer FluxWP ekranlarıyla aynı görünür ve klavyeyle aynı çalışır. Önizlemedeki sohbet penceresi değişmedi; ziyaretçinin gördüğü renkleri gösterir.
- Site sohbetleri: telefonda sohbet başlığı düğmelerin altında kalmaz, sohbet listesi alınamazsa neden görünür, yanıt gönderilince yazı alanı eski boyuna döner. Arapça mesajlar kendi yönünde dizilir.

## 0.7.8

- Sohbet botu Flux Blocks sayfa bölümlerindeki yazıları da okur; bölümlerle kurulan sayfalar bilgi kaynağı olarak eksik kalmaz.

## 0.7.7

- Ayarlar ekranı medya kütüphanesini beklemeden, sayfa yenilenmeden açılır.
- Ekranlar panelin renklerini birebir kullanıyor: düğme, menü, sekme ve satırların üzerinde, basılı, seçili ve odak halleri her yerde aynı. Koyu temada kart ve alanlar çevresiyle aynı tonda; telefonda açılır menüler alttan tam genişlikte açılır.
- Sayfalar daha az iş yükler: ayarlar tek sorguda okunur, eklentinin dosyaları her açılışta yeniden taranmaz, ekranın verisi yalnız gereken GraphQL şemasıyla hazırlanır (Flux GraphQL 0.10.0 ile).

## 0.7.6

- Sohbet avatarında çevrimiçi göstergesi artık kırpılmaz. Site simgesi daireye boşluklu yerleşir. Tema, sohbet kartları arasındaki boşluğu `--cb-card-gap` ile ayarlayabilir.

## 0.7.5

- Tarayıcıya gönderilen statik dosyalar artık ortak /assets/ dizininde içerik değişene kadar sabit kalan adlarla yayımlanır. Eski dosya adreslerini kullanan sayfa ve CDN önbelleklerini güncellemeden sonra temizleyin.

## 0.7.4
- **Güncelleme sırasında ekran çökmez** (Ahmet): site bakımdayken (eklenti güncellemesi) GraphQL'in 503 cevabı artık veri sanılmıyor; ekran "Bu ekran yüklenemedi" diye komple düşmüyor. Okuma ~2,5 dakika kendiliğinden tekrar denenir; bu sırada ekranın üstünde "Site şu an yanıt vermiyor, yeniden deneniyor…" çubuğu görünür, ekran kullanılabilir kalır. Denemeler biterse çubukta "Tekrar dene" düğmesi olur ve arka planda 20 sn'de bir denenmeye devam eder.
- Bir ekran yine de hata verirse "Tekrar dene" ile sayfayı yenilemeden yeniden açılır; site bakımdan çıkınca kendiliğinden geri gelir.

## 0.7.3
- Ayar ekranındaki seçim alanları ortak aranabilir açılır listeyi kullanır (uzun listede arama, ekrana göre aşağı/yukarı açılır).

## 0.7.2
- Yönetim ekranları için dil katalogları güncellendi.


## 0.7.1
- Ekran başlığı sol menüdeki adı gösterir.

## 0.7.0
- Ana ekranda, "Bize yazın" kartının altında aynı genişlikte **WhatsApp düğmesi**: tıklayınca doğrudan WhatsApp sohbetine (`wa.me`) yönlendirir. Panelde Metinler → Ana ekran altında üç ayar: WhatsApp numarası (ülke koduyla; boşsa düğme görünmez), düğme yazısı ve hazır mesaj. Ayar anahtarları `flxcb_settings` içinde `whatsapp_number`, `whatsapp_label`, `whatsapp_message`; GraphQL `whatsappNumber` / `whatsappLabel` / `whatsappMessage`. Önizleme düğmeyi canlı gösterir.

## 0.6.3
- Ayarlar ekranı: sekme çubuğu artık sayfanın tam genişliğinde; önizleme sekmelerin altında, içerikle yan yana başlar. "Çalışma şekli" ve diğer seçim kartları, ikili/üçlü alan ve anahtar ızgaraları dar alanda alt alta ya da sarmalı dizilir; metin kelime ortasından kırılmaz. Ortak modül paketi yenilendi.

## 0.6.2
- Uyarı rozetlerinin (sekme güncelleme sayacı, yavaş istek işareti) içindeki yazı beyaz; koyu modda rozet zemini daha koyu amber. Ortak modül paketi yenilendi.

## 0.6.1
- Panel yüzeyleri (düğme, etiket, kenarlık) krem yerine nötr gri; ortak modül paketi yenilendi.

## 0.6.0
- Canlı yanıt (Docker siteler, Flux Realtime): açık sohbet penceresi yanıt, devir ya da kapanış olunca bir sonraki yoklamayı beklemeden hemen günceller. Pencere yalnız kendi sohbeti için tek kullanımlık bilet alır (`POST flx-chatbot/v1/rt`, sohbet anahtarı kanıt); soketten mesaj metni gelmez, yanıtlar yine yoklamadan okunur. Bağlıyken yoklama 60 sn'ye iner; bağlantı koparsa ya da sitede realtime yoksa eski aralıklar (3,5 / 15 / 30 sn) aynen sürer.

## 0.5.0
- Canlı akış (Docker siteler, Flux Realtime): ziyaretçi mesajı, devir ya da durum değişince açık gelen kutusu ve açık sohbet hemen yenilenir (`chatbot.inbox` → `flxcb_reply`, `chatbot.staff.inbox` → `flxc_use` olanlara; sinyalde içerik yok). Bağlıyken liste ve sohbet yoklaması 120 sn güvenlik ağına iner; bağlantı koparsa eski aralıklara (15 / 4 / 10 sn) döner. Flux Realtime yoksa hiçbir şey değişmez.

## 0.4.1
- Ekran ortak FluxWP kabuğuna taşındı: başlık, simge, sekmeler, kenar boşlukları, en fazla genişlik ve güvenli alan (safe area) bütün Flux ekranlarında aynı. Sekmeler eski Flux Admin sekmeleri gibi alt çizgili; taşarsa sayfa değil sekme çubuğu kayar. Ortak modül paketi yenilendi.

## 0.4.0
- **Klasik sayfalar kaldırıldı.** Ayarlar ve Site sohbetleri yalnız React ekranıyla açılır; "Klasik görünüm" bağlantısı, görünüm değiştirme (`flxcb_ui`), eski istemci (assets/admin.js, admin.css, inbox.js) ve klasik form kaydı (`admin_post_flxcb_save`) silindi.
- Ekran açılamazsa (Flux GraphQL hazır değil, paket dosyası eksik, bundle yüklenmedi) boş sayfa yerine "Bu ekran yüklenemedi" kutusu ve **Sayfayı yenile** düğmesi çıkar.

## 0.3.1
- wp-admin ekranı Flux GraphQL ekran kabuğundan açılır: ilk veri PHP'de sayfaya basılır (yükleniyor göstergesi yok), menüden diğer Flux ekranlarına sayfa yenilenmeden geçilir. Ekranın parçaları sayfa başında birlikte iner (modulepreload).
- Ortak modül paketi yenilendi.

## 0.3.0
- FluxWP mobil uygulamasında Sohbet botu native çizilir (ortak manifest `app/manifest.json` + `app/inbox.json`, GraphQL): son 30 gün özeti ve durum, temel ayarlar (kim cevaplar, karşılama, e-posta, puan, dosya), site sohbetleri listesi (arama, filtre), sohbet ayrıntısı (mesajlar, cevapla, kapat, sil, ara/e-posta). Flux Chat birleşik gelen kutusu açıksa sohbetler orada kalır. Masaüstü panel React ekranlarını kullanmaya devam eder.

## 0.2.0
- Chatbot ayarları ve Site sohbetleri ekranları yenilendi: aynı özellikler (6 sekme, rakamlar, bağlantı durumu, canlı önizleme; sohbet listesi, filtre, arama, yanıt, dosya, kapatma, silme) ortak FluxWP ekranında, açık/koyu temaya uyar ve FluxWP uygulamasında da açılır. wp-admin'de varsayılan budur; eski görünüm sayfadaki "Klasik görünüm" bağlantısıyla açılır (kullanıcı başına hatırlanır).
- Ayarlar, sohbet kayıtları, yanıt, kapatma, silme ve yazıyor bilgisi GraphQL'de (`flxSettings.chatbot`, `flxChatbotSettingsSave`, `flxChatbotConversations`, `flxChatbotMessages`, `flxChatbotConversationReply` …). Ziyaretçi uçları (`flx-chatbot/v1` session, message, poll …) REST'te kalır. Belge: docs/flx-chatbot/GRAPHQL.md.
- Temsilci REST uçları ve klasik ayar formu aynı servis katmanını kullanır; davranış değişmedi.
- Gereksinim: Flux GraphQL, PHP 8.1, WordPress 6.5.

## 0.1.8
- Tarayıcının onay/uyarı/giriş pencereleri (confirm, alert, prompt) yerine ortak FluxWP modalı (flx-brand flxDialog): yeni tarz, telefonda alttan açılır, koyu modla uyumlu. Silme gibi geri alınamaz işlemlerde kırmızı onay düğmesi.

## 0.1.7
- Sohbet yanıtları ortak önbelleksiz başlıkları kullanır. Akışın tampon kapatması durur.

## 0.1.6
- Mesaj, yoklama, dosya ve asistan sınırları ortak sayacı kullanır. Adres, güvenilen vekilin ilettiği ziyaretçi adresidir.

## 0.1.5
- Çevirilerde yer tutucuların (%s, %d, {ad}) yanında silinmiş boşluklar geri geldi (TR, DE, ES, FR, PT, RU, AR); .po/.mo/.l10n.php/JSON paketleri güncellendi.

## 0.1.4
- Cap each assistant reply at a 45-second wall-clock budget shared by every model round and the stream. A second request for the same chat while one is running gets HTTP 409; the widget puts the text back and does not show an error.
- Store an uploaded file's extension from the detected MIME type (allowlist). The client file name is not used for the extension.

## 0.1.3
- Remove legacy translation response framing from source IDs and all language packs; headings no longer display literal newline escapes.
- Refresh current English and Turkish product screenshots and browser walkthroughs, including mobile and dark views.


## 0.1.2
- Add native WordPress language packs for German, Spanish, French, Brazilian Portuguese, Japanese, Simplified Chinese, Arabic and Russian. English-keyed JSON catalogs preserve legacy gettext compatibility; no Flux Lang dependency.

## 0.1.1

- Sohbet penceresi masaüstünde butonun üstünde değil yanında açılır (sağdaysa solunda, soldaysa sağında); dar ekranda yine üstünde ya da tam ekran.
- Pencere küçüldü: varsayılan genişlik 360 px, yükseklik en fazla 580 px; başlık ve kartlar daha sıkı.

## 0.1.0

- İlk sürüm: sitede yapay zekâ destekli sohbet penceresi (Shadow DOM; tema stilleriyle çakışmaz).
- Asistan Flux AI & MCP üzerinden çalışır (anahtar, model, harcama sınırı, kayıt orada). Cevaplar akışlı gelir; asistan sayfaları, yazıları, WooCommerce ürünlerini ve Flux Wiki'yi arar, ürünleri kart olarak gösterir (Sepete ekle / İncele), giriş yapmış müşteriye kendi sipariş durumunu söyler, iletişim bilgisini kaydeder, gerekince temsilciye devreder.
- Çalışma şekli: AI + canlı destek, yalnız AI ya da yalnız canlı destek.
- Tek gelen kutusu: Flux Chat (1.37+) kuruluysa her site sohbeti ilk mesajdan itibaren çağrı merkezinde site sohbeti ikonuyla görünür (asistanın cevapladıkları dahil, "Asistan" süzgecinde); devirde ekip bildirilir, temsilciler WhatsApp ve diğer kanallarla aynı ekrandan cevaplar. Bu durumda eklentinin ayrı gelen kutusu menüde yer almaz, Chatbot menüsü yalnız ayarlardır. Flux Chat yoksa (ya da ayarda "Eklentinin gelen kutusu" seçilirse) Chatbot › Sohbetler ve e-posta bildirimi.
- Sesli dikte: yazma alanında dosya düğmesinin solunda mikrofon; konuşma tarayıcıda metne çevrilir, ziyaretçi kontrol edip gönderir (panelden kapatılabilir).
- Sıra bilgisi, yazıyor göstergesi, okundu bilgisi, dosya/görsel paylaşımı, sohbet sonu 1-5 yıldız puan, mesai saatleri ve mesai dışında "mesaj bırakın" formu, ziyaretçi ayrıldıysa temsilci cevabının e-postayla gitmesi.
- Görünüm panelden: ana renk (boşsa tema rengi), yazı rengi, açık/koyu/otomatik, degrade ya da düz başlık, avatar görseli ya da simgesi, başlatıcı simgesi ve etiketi, sağ/sol konum, kenar boşlukları, boyut, köşe yuvarlaklığı, mobilde tam ekran, bildirim sesi.
- Ana ekran: başlık, alt metin, ekip avatarları, hazır sorular, iletişim bağlantıları (WhatsApp, e-posta, telefon). Tanıtım balonu (gecikmeli, oturumda bir kez).
- Görünürlük: sayfa türleri, ziyaretçi/üye, masaüstü/mobil, hariç adresler (joker). Kısa kod `[flx_chatbot]`, `#flxcb-open` bağlantısı, `data-flxcb-open` / `data-flxcb-message`, `FluxChatbot.open()`.
- Ayarlar ekranında canlı önizleme (ana ekran, sohbet, balon, kapalı).
- WooCommerce: sohbetten sonraki 7 gün içinde verilen sipariş sohbete yazılır; panelde "sohbet sonrası sipariş" sayısı.
- Flux CRM kuruluysa iletişim bırakan ziyaretçi kişi olarak eklenir.
- Gizlilik: IP saklanmaz (yalnız hız sınırı için tuzlu özet), sohbet tarayıcıdaki rastgele anahtarla eşleşir; saklama süresi dolan sohbetler ve dosyalar silinir; dosyalar herkese açık klasöre konmaz.
- Flux AI & MCP araçları (yöneticiler): site sohbetleri, sohbet dökümü, istatistikler.
- Türkçe kaynak, İngilizce çeviri.
