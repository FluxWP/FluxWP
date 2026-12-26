# Changelog

## 3.2.0

- **Çift onaylı bülten:** bir paket (ör. site ön ayarı) formunu tanımlar, Flux Mail aboneyi, gördüğü onay metnini ve sürümünü saklar, onay e-postası gönderir. Kayıt ancak kişi e-postadaki sayfada düğmeye basınca başlar; bağlantının yalnız açılması yetmez. 7 günde onaylanmayan kayıt silinir.
- Gönder ekranında onaylı aboneler dile göre ayrı liste olarak çıkar ("Bülten aboneleri, TR"). Form tanımlayan paket yoksa hiçbir şey değişmez.
- Bültenden daha önce çıkmış kişi yeniden kaydolup onaylayınca çıkış listesinden kalkar. Flux CRM'de e-posta izni kapatılan kişinin aboneliği de biter.
- Bülten kaydı WordPress'in kişisel veri dışa aktarma ve silme araçlarında yer alır.
- Diğer paketler için: `flxi_newsletter_forms` filtresi, `flxi_subscribe()`, `flxi_marketing_stop()`, `flxi_unsubscribe_headers()` (bkz. API.md).

## 3.1.0

- Toplu e-postadan çıkan kişinin Flux CRM'deki e-posta izni de kapanır (WhatsApp ve SMS'te olduğu gibi).
- Aynı anda çıkan iki kişiden birinin kaydı kaybolmaz.
- Diğer paketler için: `flxi_unsubscribe()`, `flxi_resubscribe()`, `flxi_forget_address()`, `flxi_email_unsubscribed` / `flxi_email_resubscribed` eylemleri ve izni kendinde tutan paketin bir kişiyi tanıtım mesajından çıkardığı `flxi_marketing_block` filtresi.

## 3.0.0

- Sürüm numarası 3.0.0 oldu: bütün FluxWP eklentileri artık aynı numaradan devam ediyor. Ayarlar ve veriler aynen kalır.
- Eklentinin dosyaları her istekte değil, yalnız gerektiğinde yüklenir; panel ve site daha az bellek kullanır.

## 1.38.0

- E-postalar, Gönder, Kuyruk, Kayıtlar, Kara liste, Bağlantılar, Ayarlar ve Posta kutusu panelin ortak ReUI bileşenleriyle yeniden kuruldu: düğmeler, alanlar, tablolar, pencereler ve bildirimler diğer modüllerle aynı görünür. İşleyiş, veriler ve yetkiler değişmedi.
- Kayıtlar ve kara listede sütunlar gizlenir ve genişletilir; telefonda satırlar karta dönüşür. Bağlantıların işlemleri satırın "…" menüsündedir.
- Şablonlarda ve ayarlarda kaydedilmemiş değişiklik varken bunu yazan bir çubuk çıkar; ayarlarda "Geri al" eski değerlere döner.
- Bağlantılar ekranının çevrilmemiş yazıları sekiz dilde tamamlandı; anlamı bozuk birkaç çeviri düzeltildi.
- **Düzeltme:** Kayıtlar penceresinde klavye e-postanın içindeyken de Esc pencereyi kapatır.

## 1.37.0

- **Gönder, Kuyruk, Kara liste ve Posta kutusu React ekranı oldu.** Flux Mail'in bütün sayfaları artık sayfa yenilenmeden açılır; veriler GraphQL ile gelir. Eski adresler (`campaign`, `type`, `channel`, `s`, `id`, `taslak`, `view`, `compose`, `to`) çalışır.
- **Aynı e-posta iki kez gitmez:** Gönder'de çift tıklama, yanıtı kaybolan istek ya da ikinci sekme yeni gönderim başlatmaz. Posta kutusunda bir taslak yalnız bir kez gönderilir.
- **Posta kutusu:** birden çok ileti seçip okundu, okunmadı ya da yıldızlı yapılabilir; klavye kısayolları (J/K, R, A, F, S, M, U, C, /, ?) eklendi; telefonda liste ve okuma ayrı adımdır. Taslak yazarken kendiliğinden kaydedilir, sayfadan çıkınca da kaybolmaz. Gelen e-postadaki dış görseller siz isteyene kadar yüklenmez.
- **Kuyruk:** sayfa yalnız görünürken yenilenir (en sık 10 saniyede bir).
- Kayıtlar sayfası `s` arama bağlantısını açar; posta kutusundaki "Kayıtlarda aç" ilgili kaydı bulur.
- Açık bir vurgu renginde bağlantılar ve etiketler de okunur; koyu logo önizlemesi hep koyu zemindedir.
- Klasik PHP görünümleri, form işleyicileri ve bunların JS/CSS dosyaları kaldırıldı. `flxi/v1` REST uçları durur.
- Şablonlar sayfası WordPress düzenleyicisini beklemeden açılır; düzenleyici arkadan gelir.
- Sayfalar daha az iş yükler: ayarlar tek sorguda okunur, eklentinin dosyaları her açılışta yeniden taranmaz, ekranın verisi yalnız gereken GraphQL şemasıyla hazırlanır (Flux GraphQL 0.10.0 ile).

## 1.36.2

- Posta kutusundaki ortak düğme boyutları panel temasıyla eşitlendi.

## 1.36.1

- Tarayıcıya gönderilen statik dosyalar artık ortak /assets/ dizininde içerik değişene kadar sabit kalan adlarla yayımlanır. Eski dosya adreslerini kullanan sayfa ve CDN önbelleklerini güncellemeden sonra temizleyin.

## 1.36.0

- Bağlantılar, şablonlar, kayıtlar, ayarlar ve sistem ekranlarında ReUI bileşenleri kullanılıyor.
- WhatsApp bağlantısı, sağlayıcı ayarları, test gönderimi ve gönderim kaydı ayrıntıları ortak iletişim kutularında açılıyor.

## 1.35.3

- Menüden açılan sekmenin verisi ve kullanıcı yetkileri birlikte hazırlanır. Kayıtlar ekranı varsayılan 20 kaydı ikinci bir sorgu yapmadan gösterir.
- Gönder, Kuyruk ve Kara liste sayfaları PHP formlarını doğrudan açar. İletişim sekmelerinde WordPress medya kütüphanesi yalnızca Gönder ekranında yüklenir. Menüden şablonlara geçerken WordPress düzenleyicisi eksikse sayfa yeniden yüklenir.

## 1.35.2
- **Güncelleme sırasında ekran çökmez** (Ahmet): site bakımdayken (eklenti güncellemesi) GraphQL'in 503 cevabı artık veri sanılmıyor; ekran "Bu ekran yüklenemedi" diye komple düşmüyor. Okuma ~2,5 dakika kendiliğinden tekrar denenir; bu sırada ekranın üstünde "Site şu an yanıt vermiyor, yeniden deneniyor…" çubuğu görünür, ekran kullanılabilir kalır. Denemeler biterse çubukta "Tekrar dene" düğmesi olur ve arka planda 20 sn'de bir denenmeye devam eder.
- Bir ekran yine de hata verirse "Tekrar dene" ile sayfayı yenilemeden yeniden açılır; site bakımdan çıkınca kendiliğinden geri gelir.

## 1.35.1

- Zamanlanmış gönderim alanı ortak Flux tarih seçicisiyle (tarih + saat) açılır.

## 1.35.0
- **Bağlantılar ekranı React oldu** (Ahmet): liste, bağlantı ekleme adımları (Tür → Sunucu ve hesap → QR), düzenleme formu, QR/durum ve hesap seçimi, Test, Sağlayıcı ayarları, Flux WPAPI sunucu ayarları, Cloud API kurulumu ve Sil pencereleri klasik ekranla aynı düzende. Sekme yerinde kalır, yalnız içerik değişir (sayfa yenilenmez); ekleme ve düzenlemede başta **← Bağlantılar** düğmesi; pencereler geniş. Liste PHP'den hazır gelir (GraphQL `flxMailConnections`, ön yükleme); kaydet/sil/varsayılan GraphQL (`flxMailConnectionSave`, `flxMailConnectionDelete`, `flxMailConnectionDefault`). Onay pencereleri ortak flxDialog, seçim kutuları ortak Select, anahtarlar ortak Check.
- Eski adresler çalışır: `&edit=…`, `&wa_connect=…` (QR penceresi), `&wac_setup=…` (Cloud API kurulumu).
- Klasik PHP formu, `admin-post` işleyicileri ve admin.js'teki bağlantı kodu kaldırıldı.

## 1.34.4
- **Kendi numarasına yazma testi Flux Chat'e taşındı** (Ahmet): Flux Mail bağlantısındaki kutu kalktı; ayar Flux Chat Ayarlar › Bağlantılar'da hattın üzerinde.
- Bağlantı ekleme/düzenleme ekranının başında **← Bağlantılar** düğmesi (altta Vazgeç'e inmeden dönülür).

## 1.34.3
- **"Kişileri CRM'e aktar" ve "Kendi numaramıza yazılanlara cevap ver (test)" kutuları bulunur oldu** (Ahmet): bağlantıyı düzenlerken "Gelişmiş ayarlar" içinde kapalı kalıyordu; artık düzenleme formunda, Gelişmiş ayarlar'ın üstünde açıkta görünür.
- **Silme ayrı pencerede** (Ahmet): ⋯ menüsünde **Sil…** tek satırdır; basınca pencere açılır, orada "Yalnız bağlantıyı sil / Sunucudan da sil" seçilir, Flux Chat verisini silme kutusu ve etkisi (kaç sohbet, mesaj) görünür.
- Bağlantı pencereleri (QR/durum, sağlayıcı ayarları, Cloud API kurulumu) geniş ekranda daha geniş.

## 1.34.2
- İletişim sayfaları artık "uygulama ekranı" sayılmıyor (Ahmet): açılınca sol menü kapanmıyor, diğer ekranlardan sayfa yenilenmeden, anında açılıyor. Sol menünün daralması yalnız Çağrı Merkezi'nde (ve kendi uygulama ekranı olan Görevler/Stüdyo/Sosyal'de) kalır.

## 1.34.1
- WhatsApp bağlantı listesinde hesap satırındaki "⋯" menüsü sunucu kartının içinde kırpılıyordu (kart `overflow: hidden`); artık kartın dışına taşar.

## 1.34.0
- **WhatsApp bağlantısında "Kendi numaramıza yazılanlara cevap ver (test)" kutusu** (Ahmet): Evolution, Flux WPAPI, OpenWA ve GOWA bağlantılarında "Test" bölümünde, varsayılan KAPALI. Açıkken Flux Chat kendine yazılan mesajı gelen mesaj gibi işler (`flxi_wa_self_chat( $id )`); canlı numarada kapalı bırakın.

## 1.33.0
- **Bağlantı silerken Flux Chat verisini de silme seçeneği** (Ahmet): **Sil** ve **Sunucudan da sil** düğmesinin yanında "Bu hesabın Flux Chat verisini de sil" kutusu (varsayılan boş) çıkar; işaretlenmezse veri kalır. Onay penceresi, Flux Chat kuruluysa o hesabın kaç sohbet, mesaj ve medya dosyasının silineceğini yazar (`flxi_connection_delete_notice` filtresi). Silme `flxi_connection_deleted( $id, $opts )` eylemiyle bildirilir (`purge_chat`); kutu `flxi_connection_delete_options` filtresiyle gelir; yalnız o hesabın verisi gider, diğer hesaplar etkilenmez.

## 1.32.1
- **Yeni ekleme akışı** (Ahmet): Tür → Sunucu ve hesap → QR. Kayıtlı sunucu varsa listeden seçilir (sunucu/anahtar adımı atlanır), "+ Yeni sunucu ekle" ile yenisi; instance adı ve isteğe bağlı numara aynı adımda, ek ayarlar kapalı bölümde. Tür kartlarında "Bağlı · N hat" rozeti. Numara girilirse QR'ın yanında eşleştirme kodu da çıkar. QR bağlanınca "Kurulum tamamlandı" bloğu (Test / Bitir).
- QR penceresi otomatik açılınca yanlış konumda kalma düzeltildi.
- **Tür seçimi adımı düzeltildi** (Ahmet): kartlar yine çerçeveli ve eşit boyda ızgarada (tema stilleri ezmesin diye sertleştirildi), WhatsApp ve SMS için gerçek ikonlar, açıklamalarda iç detay (docker-wordpress, Coolify) yok.
- Bağlantı türü adları marka adı olarak sabit (Evolution API, Flux WPAPI, OpenWA, GOWA, WhatsApp Cloud API, Netgsm); Türkçe katalogdaki bozuk adlar ("Evolution Evrim API", "Flu Flux WPAPI", "Net Netgsm", "Cloud Bulut API") düzeltildi.

## 1.32.0
- **Ortak sağlayıcı ayarları paneli** (Ahmet; Evolution, Flux WPAPI, OpenWA, GOWA): bağlantının ⋯ menüsünde **Sağlayıcı ayarları**. Instance ayarları (çağrıyı reddet + mesaj, grupları yok say, hep çevrimiçi, mesajları okundu yap, durumları gör, tüm geçmişi eşitle), webhook (etkin, URL, olaya göre adres, medya base64, olay listesi + Hepsini işaretle / kaldır) ve **Geçmiş sohbetleri aktar** (Flux Chat kuruluysa). Sağlayıcının desteklemediği alan pasif ve "Bu sağlayıcıda desteklenmiyor" yazar.
- OpenWA / GOWA için köprü 0.4.0 (docker-wordpress) gerekir; yoksa panel "bu sunucu instance ayarlarını açmıyor" der, webhook yine yönetilir.
- REST: `GET/POST /flxi/v1/wa/{id}/provider`, `POST /flxi/v1/wa/{id}/import`.

## 1.31.0
- **WhatsApp bağlantısında "Kişileri CRM'e aktar" anahtarı** (Ahmet; Evolution, Flux WPAPI, OpenWA, GOWA, Cloud API): varsayılan KAPALI. Kapalıyken bu numaraya yazan ve rehberdeki kişiler Flux CRM'e kişi olarak girmez; CRM kişileri bağıştan, sertifikadan, formdan ve asistan kaydından oluşur. Test ya da kişisel telefon bağlanınca rehberi CRM'e akmaz. Okuyan: `flxi_wa_crm_import( $connection_id )` (Flux Chat 1.79.0, Flux CRM 0.14.0).

## 1.30.0
- **Bağlantılar ekranı yenilendi** (Ahmet): tek "+ Bağlantı ekle" düğmesi; sihirbaz önce türü sorar, sonra yalnız gerekli alanları gösterir (gelişmiş ayarlar katlanır). Sunucu türlerinde (Evolution, Flux WPAPI, OpenWA, GOWA) önce sunucu adı + adres + API anahtarı girilir, "Test ve devam" sunucuyu kaydetmeden dener, geçince kaydedip hesap adımına (QR / sunucudaki hesap) götürür.
- Liste sadeleşti: WhatsApp numaraları sunucuya göre gruplanır ("Bu sunucuya hesap ekle" aynı adres + anahtarı yeniden sormaz), satırda durum rozeti + tek ana düğme (Bağlan / Test), diğer her şey ⋯ menüsünde (Düzenle dahil).
- **QR varsayılan**: bağlanırken her zaman QR gösterilir; eşleştirme kodu yalnız "Kodla bağlan" bölümünde numara girilince gelir ve QR'ı gizlemez. "Yeni hesap" formundan numara alanı kaldırıldı.
- REST: `POST /flxi/v1/wa-server-test` (kaydetmeden sunucu + anahtar denemesi).

## 1.29.0
- **WhatsApp'ta instance adı artık zorunlu değil** (Ahmet; Evolution, Flux WPAPI, OpenWA, GOWA): bağlantı yalnız adres + genel API anahtarıyla eklenir. Kaydederken sunucu ve anahtar denenir; çalışmıyorsa kaydedilmez ve hata yazılır.
- **Sunucudaki hesaplar kendiliğinden gelir**: kayıttan sonra sunucudaki tüm hesaplar (instance) bağlantı olarak eklenir, hesabı olmayan bağlantıya ilk boştaki hesap bağlanır. Bağlantılar açılınca (10 dk'da bir) ve saatte bir yeniden eşitlenir: sunucuda yeni açılan numara listeye gelir, sunucudan silinen "Sunucuda yok" görünür. Elle silinen bağlantı geri eklenmez. Sunucu başka sitelerle paylaşılıyorsa bağlantıdaki "Sunucudaki tüm hesapları ekle" kapatılır.
- **Bağlan penceresinde hesap seçimi**: hesabı olmayan bağlantıda "Bağlan" önce sunucudaki hesapları listeler (kullan) ve **Yeni hesap** oluşturur (ad isteğe bağlı, boşsa siteden otomatik; numara girilirse QR yerine eşleştirme kodu). Menüde "Hesabı değiştir" var. Panele girmeden numara açılır, bağlanır.
- Hesabı olmayan bağlantıdan gönderim "önce Bağlan" hatasıyla durur; Test aynı şeyi söyler.

## 1.28.0
- **Yeni WhatsApp sağlayıcısı: GOWA** (Ahmet): Bağlantılar'da **WhatsApp · GOWA** türü. MIT lisanslı, tarayıcısız, hafif [GOWA](https://github.com/aldinokemal/go-whatsapp-web-multidevice) sunucusu (whatsmeow) docker-wordpress `images/gowa` yığınıyla kurulur; OpenWA ile aynı Flux WhatsApp köprüsü Evolution v2 konuştuğu için Evolution / Flux WPAPI / OpenWA ile aynı özellikler çalışır. Ek olarak tüm gruplar üyeleriyle tek çağrıda gelir, kişilerin yazıyor / çevrimiçi bilgisi gelir. Tek GOWA birden çok numarayı taşır.
- Alanlar Flux WPAPI ile aynı (adres, API anahtarı, instance).

## 1.27.0
- **Yeni WhatsApp sağlayıcısı: OpenWA** (Ahmet): Bağlantılar'da **WhatsApp · OpenWA** türü. MIT lisanslı, lisans anahtarı istemeyen [OpenWA](https://github.com/rmyndharis/OpenWA) sunucusunun önüne docker-wordpress `images/openwa` köprüsü (flx-openwa) konur; köprü Evolution v2 uçlarını konuştuğu için Evolution / Flux WPAPI ile aynı özellikler çalışır: metin, medya, ses, tepki, düzenleme, silme, okundu, yazıyor, numara kontrolü, QR ve eşleştirme kodu, webhook, son sohbetleri içe alma, gruplar. Evolution donarsa yedek sağlayıcı.
- Alanlar Flux WPAPI ile aynı (adres, API anahtarı, instance); "yazıyor" ve toplu gönderim aralığı ayarları da geçerli.

## 1.26.3
- Türkçe çevirideki bozuk `"WhatsApp kez"` ifadesi `"WhatsApp"` olarak düzeltildi.

## 1.26.2
- Yönetim ekranları için dil katalogları güncellendi.


## 1.26.1
- Sistem kontrolü sekmesi ortak Flux Admin sistem kontrolü ekranıyla: durum çipleri (filtre), gruplar, tablo ve "Tekrar kontrol et" eski klasik ekranla birebir.
- Geliştirici: GraphQL `FlxMailSystemCheck.source`, `groupLabel`.

## 1.26.0
- İletişim ekranları eski klasik ekranlarla birebir: E-postalar listesi (istatistik kartları, gruplar, anahtarlar, rozetler), Kayıtlar tablosu ve satır penceresi, Ayarlar (bölüm bölüm eski metinler, alanlar, yardım yazıları, kota çubukları, alt kısım çizimleri) ve e-posta düzenleyici.
- E-posta düzenleyicide içerik yine klasik WordPress editörüyle (Görsel / Metin) yazılır; değişken düğmesi imlecin olduğu yere ekler.
- Önizlemede **PDF indir** geri geldi (Ayarlar › Görünüm ve düzenleyici); önizleme e-postanın boyu kadar uzar.
- Kayıtlar: liste çubuğu ve sayfalama ortak Flux Admin bileşeniyle (arama, durum, kanal, sayfa başı).
- Gönder ekranında editör yüksekliği ve Görsel/Metin sekmeleri düzeldi; giriş alanları klasik boyutta.
- Türkçe metinler eski çeviriyle aynı.
- Geliştirici: GraphQL `FlxMailLog.channelLabel`, `templateLabel`; `FlxMailChoice.image`; `FlxMailSettings.optoutDefaults`.

## 1.25.0
- E-posta renkleri tamamen sitenin temasından: kart çizgisi, alıntı ve bilgi kutusu zemini, alt bilgi yazısı ve koyu mod (zemin, kart, yazı, bağlantı) artık sabit yeşil değil, tema paletinden ve temanın koyu mod formülünden türetilir. Üstteki şerit ana renkten vurgu rengine geçer (önceden her sitede turuncu).
- Yeni ayar: **Vurgu rengi** (varsayılan tema paletindeki "leaf" rengi). Ayarlar › Görünüm'deki renkler boşken tema rengini gösterir ("Temadan"); değiştirilen rengin yanında **Sıfırla** tema rengine döndürür. Mektup görünümü ve WooCommerce alt bilgi rengi de aynı tonları kullanır.
- Geliştirici: `flxi_brand()['accent']` ve `['tones']`, filtre `flxi_tones`; GraphQL `FlxMailSettings.colorAccent`, `themeColors`.

## 1.24.1
- Uyarı rozetlerinin (sekme güncelleme sayacı, yavaş istek işareti) içindeki yazı beyaz; koyu modda rozet zemini daha koyu amber. Ortak modül paketi yenilendi.

## 1.24.0 — 2026-11-24
- İletişim sayfaları Flux GraphQL ekran kabuğunda: ilk veri sayfayla birlikte gelir (preload), tıklayınca anında açılır.
- Ortak ekran başlığı ve sekmeler: E-postalar, Gönder, Kuyruk, Kayıtlar, Kara liste, Bağlantılar, Ayarlar, Sistem kontrolü tek sekme çubuğunda.
- Gönder, Kuyruk, Kara liste ve Bağlantılar formları aynı başlık altında açılır (sonraki sürümde React'e geçecek).
- Klasik görünüm ve "Yeni görünüm" geçişi kaldırıldı; E-postalar, Kayıtlar, Ayarlar ve Sistem kontrolünün klasik PHP sayfaları silindi. Flux GraphQL yoksa uyarı gösterilir.

## 1.23.1
- Panel yüzeyleri (düğme, etiket, kenarlık) krem yerine nötr gri; ortak modül paketi yenilendi.

## 1.23.0 — 2026-11-16
- Ayarlar, E-postalar (şablon düzenleyici dahil), Kayıtlar ve Sistem kontrolü GraphQL üzerinden. Yönetim ekranı React (`flxi-mail`); klasik görünüm `flxi_ui=classic` ile duruyor. Parolalar yazma-yalnız: boş değer saklananı korur, `__clear__` siler (yalnız GraphQL), okumada yalnız sabit maske (••••••••); wp-config sabiti olan parola GraphQL'den değiştirilemez.
- Flux GraphQL yokken kayıt atlanır, REST çalışmaya devam eder. PHP 8.1 ve `flx-graphql` başlıkta zorunlu.

## 1.22.0 — 2026-11-14
- E-posta şablonu artık kuruma özel iz taşımıyor: varsayılan slogan boş ("Daha yeşil bir Türkiye mümkün" kaldırıldı) ve alt çizim "Yok" (ağaç silüeti varsayılan değildi artık). Ayarda kayıtlı değer varsa dokunulmaz.
- Ön ayarlar için filtreler: `flxi_defaults` (varsayılan ayarlar, ör. tagline/footer_art), `flxi_footer_arts` (alt çizim listesine ekle), `flxi_footer_art_urls` (çizimin açık/koyu PNG adresi).

## 1.21.0 — 2026-11-13
- Flux Chat'te toplu mesaj başlığı: kampanyadan (ya da CRM etkinliğinden) giden WhatsApp mesajının balonunun üstünde kısa kampanya adı (48 karakter), tıklayınca gönderim detayı (etkinlik gönderimlerinde CRM etkinliğinin gönderilen mesajları). Flux Chat 1.48.0+ `flxc_message_origin` filtresi.
- Eşleşme: kuyruktaki mesaj kimliği (`ext_id`), gönderim öncesi bekleyen işaret (artık kampanya id'si de tutar), eski mesajlarda numara + zaman (±10 dk). Gönderim sonrası `flxc_set_message_origin()` varsa çağrılır.
- API: `flxi_campaign_origin( $id )`, `flxi_campaign_for_message( $ctx )`, `flxi_campaign_url( $campaign )` + filtre `flxi_campaign_url`.

## 1.20.0 — 2026-11-13
- Gönderim bazlı etkileşim: kaç kişiye **ulaştı**, kaçı **okudu**, kaçı **cevap verdi** (gönderimden sonraki 72 saatte, IPTAL/BAŞLA hariç), kaçı **IPTAL** yazdı. Gönder › Son gönderimler'de her satırın altında.
- WhatsApp'ta veriler Flux Chat'ten gelir (Flux Mail'in gönderdiği mesaj orada telefondan giden olarak görünür, çift/mavi tik güncellenir). Kuyruk satırı artık gönderilen mesaj kimliğini saklar (`ext_id`, DB 5); eski satırlar gönderim saatine en yakın mesajla eşleşir. SMS'te Netgsm teslim raporu, e-postada gönderildi = ulaştı (açılma takibi yok).
- API: `flxi_campaign_engagement( $id )`, `flxi_campaign_recipients()` satırlarında `delivered`, `read`, `replied`, `optout`, `delivered_at`, `read_at`, `replied_at`; özellik `engagement`; filtreler `flxi_campaign_engagement`, `flxi_engagement_reply_window`.

## 1.19.0 — 2026-11-13
- Toplu gönderimi **duraklat / devam ettir** (WhatsApp, e-posta, SMS): Gönder › Son gönderimler ve Kuyruk ekranında düğme. O an giden tek mesaj biter, kalanlar bekler; Devam et kaldığı yerden sürdürür. Kuyruk işleyicisi değişmedi (bekleyen satırlar `paused` durumuna alınır), çalışan gönderim etkilenmez.
- **Tahmini bitiş**: WhatsApp'ta ban koruması (bekleme aralığı, mola, saatlik/günlük sınır, ısınma, sessiz saatler) ve aynı numarada sırada önde bekleyen gönderimler, e-postada tur başına sayı ve günlük posta kotası hesaba katılır.
- API: `flxi_pause_campaign()`, `flxi_resume_campaign()`, `flxi_campaign_eta()`, `flxi_campaign_progress()`, `flxi_campaign_recipients()`; `flxi_campaign_features` → `pause`, `eta`, `recipients`, `progress`. Eylemler `flxi_campaign_paused`, `flxi_campaign_resumed`; filtre `flxi_campaign_eta`.
- Kuyruk ekranı düz kalıcı bağlantılı (?rest_route=) sitelerde de yenileniyor.

## 1.18.0 — 2026-11-13
- Yeni **Kara liste** sayfası (İletişim › Kara liste): tam engelliler (Flux Chat kara listesi, hiçbir kanaldan mesaj gitmez) ve IPTAL yazanlar (o kanaldan tanıtım gitmez) tek listede. Her satırda ne zaman ve nasıl (kişi yazdı / AI asistan / hangi personel), kişinin yazdığı mesaj, hangi mesajdan sonra olduğu (tıklayınca mesajın tamamı, kampanya adı linkli), kişi kartı (Flux CRM) ve sohbet linki. Tür, kanal ve arama filtresi; elle ekleme (tanıtım yok WhatsApp/SMS ya da tam engel + neden); kaldırma.
- IPTAL kaydı artık bağlam saklar: kişinin yazdığı mesaj, sohbet, öncesinde giden son mesaj ve kampanya, yönetici notu (`flxi_optouts` yeni sütunlar, DB 4). `flxi_optout_add( $kanal, $tel, $kelime, $kaynak, array( 'message' => …, 'chat_id' => …, 'note' => … ) )`.
- Yeni `flxi_last_sent_to( $kanal, $alici, $once )`, `flxi_blocklist_entries( $filtre )` ve filtre `flxi_blocklist_entries`.
- Ayarlar › IPTAL'deki liste Kara liste sayfasına taşındı.
- Rol alıcıları (Üyeler: Yönetici vb.) telefonu yalnız WooCommerce fatura telefonundan okuyordu; artık hesap telefonu (Flux Roles `flx_phone`) ve ortak kişi kaydı da bakılıyor (`flxi_user_phone()`). "2 kişinin geçerli telefon numarası yok" uyarısı düzeldi.

## 1.17.1 — 2026-11-13
- Kişiye özel değişkenler: `flxi_create_campaign()` alıcı satırı `vars` taşıyabilir (`[ 'fidan' => 3, 'tutar' => '450 TL' ]`); metinde `{fidan}`, `{tutar}` o kişinin değeriyle dolar (e-posta, WhatsApp, SMS). Alıcı kaynakları da (`flxi_recipients_from_source`) satıra `vars` ekleyebilir. Yerleşik `{ad}`, `{ad_soyad}`, `{eposta}`, `{telefon}` ezilmez. Özellik: `flxi_campaign_features` → `recipient_vars`.
- Netgsm toplu SMS'te de IPTAL listesi, çıkış satırı ve `{a|b}` çeşitlemesi uygulanır (1.17.0'da yalnız tek tek gönderimde vardı).

## 1.17.0 — 2026-11-12
- WhatsApp ban koruması (Evolution API / Flux WPAPI, yalnız kuyruktaki toplu gönderim): mesajlar arası rastgele bekleme (varsayılan 8–20 sn), her 25 mesajda 10 dk mola, saatlik (60) ve günlük (250) üst sınır, yeni numarada ısınma (günlük sınır 20'den başlar, her gün +20), sessiz saatler (21:00–09:00), göndermeden önce numaranın WhatsApp'ı var mı kontrolü (yoksa atlanır), art arda 5 hatada 30 dk durma + sistem kontrolü uyarısı, "yazıyor…" süresi mesaj uzunluğuna göre. Ayarlar Bağlantılar › düzenle › "Ban koruması". Gönder ekranında bekleyen gönderimin nedeni ve devam saati görünür.
- Metin çeşitlemesi: `{Merhaba|Selam|İyi günler}` her alıcıda rastgele biri.
- IPTAL: tanıtım WhatsApp mesajlarının altına "Bu tarz mesajlar istemiyorsanız IPTAL yazın." eklenir (SMS'te isteğe bağlı). Kişi yalnız IPTAL yazarsa o kanaldan tanıtım mesajı gitmez, ortak kişi kaydında kanal izni kapanır, bir kez onay mesajı gider; BAŞLA geri alır. Bilgilendirme mesajları ve kişinin kendi yazdığına verilen cevaplar gider. Gelen mesaj Flux Chat'ten okunur. Ayarlar › IPTAL: kelimeler, metinler, liste, elle ekle/kaldır.
- Gönder ekranında "Tanıtım mesajı" anahtarı (kapalıysa bilgilendirme) ve WhatsApp için resim/video/dosya (ortam kütüphanesinden). Önizleme çıkış satırını ve çeşitlemeyi gösterir.
- Kampanya API'si: `media`, `file_name`, `kind` (`marketing` | `info`), `ref`; `flxi_send_message( …, array( 'kind' => 'marketing' ) )`; özellik sorgusu `flxi_campaign_features`. Resim/video tek mesaj (metin altyazı), PDF önceki gibi ayrı belge.
- Flux Mail'in gönderdiği WhatsApp mesajları Flux Chat'te asistanı susturmaz (`flxc_external_source` → `flx-mail`); echo webhook'u yanıttan önce gelse bile: göndermeden önce numara + metin işareti bırakılır, `flxi_sent_pending()`.
- MCP: `flxi_optouts`, `flxi_wa_guard`.

## 1.16.0 — 2026-11-12
- WhatsApp gruplarına mesaj: `flxi_send_message( 'whatsapp', '120363…@g.us', … )` grup kimliğini telefon gibi rakama çevirip bozmuyor, Evolution API / Flux WPAPI'ye olduğu gibi gönderiyor (metin, belge, resim, ses). Zamanlanmış görev bildirimleri artık gruba da gidebilir.
- Yeni `flxi_whatsapp_groups( $conn_id )`: numaranın üye olduğu gruplar (kimlik, ad, üye sayısı), 10 dk önbellek; REST `GET flxi/v1/wa/{id}/groups`.
- Cloud API gruplara gönderemez: açık hata ("Grup mesajları için Evolution API ya da Flux WPAPI bağlantısı seçin"). Bağlantı seçilmemişse ve varsayılan Cloud API ise gruba gidebilen ilk bağlantı kullanılır.
- Kara liste kontrolü grup kimliğine uygulanmıyor.

## 1.15.1
- Tarayıcının onay/uyarı/giriş pencereleri (confirm, alert, prompt) yerine ortak FluxWP modalı (flx-brand flxDialog): yeni tarz, telefonda alttan açılır, koyu modla uyumlu. Silme gibi geri alınamaz işlemlerde kırmızı onay düğmesi.

## 1.15.0
- New recipient source "All people, who allowed this channel": the shared FluxWP people table (one record per person across Flux CRM, Certificates, Donate, Commerce). Flux CRM is not needed. People without consent for the channel are left out and counted under "no consent" in the recipient breakdown.
- "Flux Certificates contacts" counts and sends only to people Flux Certificates uses (the people table is shared since Certificates 2.0.0).

## 1.14.0 — 2026-11-11
- Gönder ekranında WhatsApp ve SMS önizlemesi: mesaj telefon ekranındaki gibi görünür, değişkenler örnek kişiyle doldurulur. SMS'te karakter ve SMS adedi Netgsm kurallarına göre sayılır (Türkçe karakter açıkken 155 / parça başına 146, kapalıyken 160 / 153; ç ğ ı ş Ğ İ Ş iki karakter), toplam SMS kredisi, desteklenmeyen karakterler (emoji) ve İYS filtresi gösterilir. WhatsApp'ta *kalın* / _italik_ biçimli görünür, 4.096 karakter sınırı ve Cloud API'nin 24 saat kuralı hatırlatılır.
- Alıcı listeleri hizalı iki sütun. Seçilen listeden kişi gelmiyorsa nedeni altında yazar: kaç kişinin e-posta adresi / telefonu yok, kaçı bu kanala izin vermemiş, kaçı zaten listede. Yeni filtre `flxi_recipient_source_info`.
- Zamanlanmış gönderim alanının yanında sitenin şu anki saati ve saat dilimi (saniye saniye ilerler).
- E-postaların üstündeki logo artık sitenin kendi logosu: Flux Mail ayarındaki logo, yoksa kurum profili / Flux SEO / temanın Site Logosu, o da yoksa site simgesi ve site adı. Eklentiyle gelen FluxWP logosu kullanılmaz. Ön ayarlar `flxi_site_logos` filtresiyle PNG logo verir. WooCommerce e-posta başlığına yazılmış FluxWP logosu bir kez düzeltilir.
- E-postalar sayfası yana kaymıyor: "Gönderen" kartındaki ad ve adres sığmazsa "…" ile kesilir.

## 1.13.22
- SMTP, IMAP ve bağlantı parolaları bir sonraki kayıtta ortak mühürle saklanır. Eski kayıtlar açılır. WordPress tuzları değişirse parolaları yeniden girin.

## 1.13.21
- Telefon numaraları tüm eklentilerde aynı kuralla okunur: `+90 0532…` yazımındaki fazla sıfır atılır, ülke kodu ve baştaki sıfır olmadan yazılan 10 haneli sabit hat (212…) 90 ile tamamlanır, hane sayısı ya da alan kodu tutmayan Türkiye numarası geçersiz sayılır.

## 1.13.20
- Çevirilerde yer tutucuların (%s, %d, {ad}) yanında silinmiş boşluklar geri geldi (TR, DE, ES, FR, PT, RU, AR); .po/.mo/.l10n.php/JSON paketleri güncellendi.

## 1.13.19 — 2026-11-10
- Store the shared operational log in one table tagged by plugin and defer a background batch when fewer than 5 seconds remain before the 45-second request deadline.

## 1.13.18 — 2026-11-10
- Prime member meta (`billing_phone`, `first_name`, `last_name`) in pages of 500 while collecting campaign recipients, so a role list does not run three meta queries per user. The list is still built in that one request. A cron queue run budgets 25 s (20 s otherwise) and will not claim a row unless the remaining time covers the transport timeout (at least 5 s, at most 30 s) plus a 5 s margin. A row left in `processing` returns to the queue after 10 minutes while attempts remain.

## 1.13.17 — 2026-11-10
- Campaign progress and the delivery queue pause while the tab is hidden and poll immediately when it is visible again. The short interval (1.5 s on the campaign screen, 5 s on the queue) stays only while the result is changing; otherwise the wait steps up to 15 s. A quota pause still waits 5 min. Errors and HTTP 429 back off exponentially up to 60 s, and a loop never overlaps its previous request.

## 1.13.16 — 2026-11-10
- Security (WhatsApp Cloud API): require App Secret on `wacloud` connections and reject webhook `POST` requests with `403` (`no_secret`) when App Secret is empty, before parsing payloads or firing `flxi_wacloud_event` / `flxi_whatsapp_event`. Show webhook status in Connections, Setup and System Check when App Secret is missing.
- Security (Google sign-in): mark accounts as verified (`flxi_social`, `flxi_email_verified`, `flxi_verified_meta`) and suppress registration/password emails only when a supported social-login plugin has recorded a Google login for the user (or via `flxi_user_is_social`), never from request parameters or Referer alone.

## 1.13.15 — 2026-11-10
- Batch Netgsm recipients in REST v2 packets, persist provider job IDs, reconcile per-recipient delivery reports and avoid resending uncertain submissions.
- Add a live delivery queue, local stopping, future Netgsm scheduling/cancellation, protected REST actions and ten native locale catalogs.
- Add a bounded shared operational journal for correlated worker, delivery and error diagnostics without message content or credentials.

## 1.13.14 — 2026-11-10
- Verify a 1,000-recipient Netgsm campaign with mocked transport; preserve encoding, consent-filter selection, deduplication and provider error backoff. Retry WhatsApp HTTP 429 and resume ready worker batches promptly.
- Share the reusable background execution guard and recover malformed abandoned leases; verify standalone and mixed bundle loading in CI.
- Retain recovery events for interrupted delivery claims and enforce their attempt limits.
- Signal due work to compatible Docker workers for lightweight fast wake; keep native scheduling for older images and ordinary WordPress.
- Run independent worker cron jobs in a bounded subprocess pool (default 3 per plugin, configurable total 9), retaining resource locks, serialized scheduling, durable watchdog recovery and ordinary WordPress fallback.

## 1.13.13 — 2026-11-10
- Prefer the detected Docker WP-CLI worker for campaign queues; retain native WordPress execution when no worker is available.
- Use owner-bound queue leases and atomic message claims; release locks and retry temporary transport failures while preserving daily quotas.

## 1.13.12
- Remove legacy translation response framing from source IDs and all language packs; headings no longer display literal newline escapes.
- Refresh current English and Turkish product screenshots and browser walkthroughs, including mobile and dark views.


## 1.13.11
- Add native WordPress language packs for German, Spanish, French, Brazilian Portuguese, Japanese, Simplified Chinese, Arabic and Russian. English-keyed JSON catalogs preserve legacy gettext compatibility; no Flux Lang dependency.

## 1.13.10
- Güvenlik (CodeQL): logo ve posta kutusu adresleri `encodeURI` ile temizlenir.

## 1.13.9
- Eksik çeviriler eklendi. Arayüz WordPress dilini izler: Türkçe sitede Türkçe, İngilizce sitede (en_US ve en_GB gibi) İngilizce metin gelir.


## 1.13.8
- Uygulama manifesti: posta kutusu (liste, oku, yanıtla) ve gönderim kaydı. Gövde HTML içerik olarak açılır. Şablonlar ve bağlantılar web görünümünde kalır.
- Posta listesi `page` / `per_page` kabul eder. Yeni uçlar: `POST /mailbox/item/{id}/reply` (yanıtı gönderir) ve `GET /log` (sayfalı kayıt). Yetki `flxi_manage`.

## 1.13.7
- Güvenlik (CodeQL): test ekranında senaryo adları kaçışlanır; logo önizlemesi yalnız http(s) veya site içi adresi gösterir (`javascript:` vb. reddedilir).

## 1.13.6
- Metinler: MCP sunucusu artık Flux AI & MCP eklentisinde; "Flux SEO & MCP" ve "Flux AI ›" adresleri "Flux AI & MCP" oldu.

## 1.13.5
- Tarih ve "… önce" metinleri artık kullanıcının dilinde, tek ortak yardımcıdan (FluxWP `flx_date` / `flx_time_ago`, flx-brand 1.1.0): "31 minutes önce", "August 10" gibi Türkçe/İngilizce karışımı kalmadı; çekirdek dil paketi inmemiş olsa da TR ve EN ay/gün adları doğru.

## 1.13.4
- Yeniden adlandırma hataları: şifreli ayarlar (SMTP/IMAP parolası, bağlantı anahtarları) `flxi1:` önekinin uzunluğu yanlış okunduğu için açılamıyordu, düzeltildi. Ad değişiminden önce gönderilmiş e-postalardaki listeden çıkma bağlantıları (`yti_unsub`) yeniden çalışıyor.

## 1.13.3
- Koyu modda açık nane çip/rozetler ve WhatsApp durum rozeti düzeltildi; posta kutusundaki ara metinler tema tonunda; koyu zemin logosu "Varsayılan" bağlantısı okunur.

## 1.13.2
- FluxWP imzası: Flux ekranlarının alt satırında küçük FluxWP logosu ve fluxwp.com bağlantısı. Ortak modül `includes/flx-brand` (kaynak FluxWP/fluxwp `tools/brand`); kurulu Flux paketlerinden en yeni sürümü bir kez yüklenir, `flx_brand_show` filtresiyle gizlenir.

## 1.13.1
- Yeni logo (FluxWP ikon seti, grup rengi). `assets/icon-pastel.svg` Flux Admin › Görünüm › Paket logoları Pastel iken kullanılır.

## 1.13.0
- E-posta renkleri (ana, koyu, arka plan, başlık) boşsa tema paletinden geliyor; temanın rengi seçilirse saklanmaz. Vurgu varsayılanı turuncu. Arayüz Flux Admin rengini kullanıyor.

## 1.12.0

- Bağlantılar: numara bağlıyken "Bağlan" düğmesi gizlenir (durum değişince kendiliğinden açılır/kapanır). QR ve durum ⋯ menüsünde "Durum / yeniden bağla (QR)".
- "Test et" artık pencere açar: alıcı numara, "Bağlantıyı kontrol et" (mesajsız), senaryolar (Metin, Resim, Sesli mesaj, Belge (PDF), Cloud API'de Şablon + değişkenler), WhatsApp görünümünde canlı önizleme ve her mesajın sonucu (✓✓ / hata) balonun altında. SMS'te yalnız metin, SMS görünümüyle.
- Cloud API'de 24 saat kuralı pencerede yazar; numara bağlı değilse uyarı çıkar. Son yazılan test numarası tarayıcıda hatırlanır.
- Yeni API: `flxi_wa_send_media()` (resim / sesli mesaj / belge; Evolution, Flux WPAPI, Cloud API), `flxi_test_scenario()`. Örnek görsel, ses ve PDF eklentiyle gelir.

## 1.11.0

- Flux Speed kuruluysa İletişim'deki Sistem kontrolü sekmesi ve menüsü gizlenir; eski adres Performans › Sistem Kontrolü'ne yönlenir. Kontroller (`flx_system_checks`) aynen orada görünür. Performans yoksa ekran eskisi gibi.

## 1.10.1

- Cloud API: okundu ve "yazıyor…" istekleri Meta'nın beklediği gibi alıcısız gider; numara yalnız rakama indirgenir.

## 1.10.0

- Üçüncü WhatsApp sağlayıcısı: **WhatsApp Cloud API (Meta, resmi)**. Phone Number ID + WABA ID + kalıcı token; ek sunucu yok.
- "Kurulum" penceresi: numara adı ve kalitesi, Meta'ya girilecek webhook adresi ve doğrulama anahtarı (kopyala), son doğrulama / son olay / imzası tutmayan istek, açık 24 saat pencereleri, onaylı şablon listesi.
- Gelen webhook App Secret (X-Hub-Signature-256) ile doğrulanır; mesajlar ve tikler Evolution biçimine çevrilip `flxi_whatsapp_event` eylemiyle yayılır (medya base64 eklenir).
- Gönderim: metin, PDF/belge, şablon (`wa_template`), 24 saat penceresi dışında anlaşılır hata. Cloud API'de olmayanlar (grup, düzenleme, geçmiş içe aktarma) formda ve kurulumda yazıyor.

## 1.9.0

- WhatsApp'ta iki sağlayıcı: **Evolution API** ve **Flux WPAPI** (Hostinger'da Node uygulaması olarak çalışan köprü). Bağlantılar'da ikisi için ayrı "+" düğmesi.
- Birden fazla numara: her bağlantı bir numara; aynı sunucuya yeni numara eklerken adres ve API key yeniden girilmez ("Sunucu: Aynı sunucu").
- WP'den yönetim: "Bağlan" penceresinde QR (kendiliğinden yenilenir) ya da telefon numarasıyla kod, bağlanınca numara ve profil adı görünür. Satırda canlı durum rozeti. ⋯ menüsünde yeniden başlat, oturumu kapat, sunucudan sil.
- Flux WPAPI sunucu ayarları WP'den: dış adres, uyanık tutma, MySQL (dene + kaydet), sürüm ve son uyanık tutma bilgisi. Parola yalnız köprüye gider, WP'de saklanmaz.
- Geliştirici: `flxi_whatsapp_state()`, `flxi_is_evo_type()`, `flxi_connection_choices('whatsapp')` satırlarında `state`/`me`; REST `flxi/v1/wa/{id}/…`.
- Bağlantılar listesi telefonda düzgün diziliyor.

## 1.8.2

- Kayıtlar listesi Flux Admin 1.2.0'ın ortak liste yapısına geçti: üstte arama, altında durum + kanal, seçince kendiliğinden süzer; altta "1–20 / 160", sayfa numaraları ve sayfa başı adet (10/20/50/100, kişi başına hatırlanır). Flux Admin eskiyse eski görünüm sürer.
- Kayıtlar telefonda kart görünümü: zaman/kanal + durum üstte, konu, alıcı altta; alıcı harf harf bölünmüyor.

## 1.8.1

- Posta kutusundan giden e-postalarda sabit "Saygılarımızla," kalktı. İmza ayarı boşsa hiçbir şey eklenmez; kapanışı yazan kişi yazar.

## 1.8.0

- Posta kutusu yeni tasarım: kendi çizgi ikonları (yönetim temasında kaymaz), kişi baş harfli liste, filtre düğmeleri, sade okuma başlığı. Kutu darsa sol menü yalnız ikon olur.
- Yazarken canlı önizleme: şablonlu gerçek görünüm (masaüstü/telefon/koyu) geniş ekranda yanda, dar ekranda "Önizle" ile. Yazarken liste gizlenir, yazma alanı genişler.
- Başka ekrandan taslak açma: `flxi_mailbox_new_draft()` ve `POST flxi/v1/mailbox/new-draft` (konu, HTML içerik, şablon). Taslak posta kutusunda açılır, alıcı seçilip gönderilir.
- Bildirimler ekranın altında ortada (sağ alttaki sohbet düğmesiyle çakışmaz).

## 1.7.1

- Sunucuda PHP mailparse uzantısı açıksa posta kutusu gelen e-postaların başlık ve adreslerini onunla okur; yoksa eklentinin kendi ayrıştırıcısı devam eder. Sistem kontrolünde "E-posta ayrıştırıcı" satırı.

## 1.7.0

- E-posta önizlemelerinde (Gönder, E-postalar) "PDF indir": Gotenberg (Flux AI › Ayarlar › Görseller) varsa tek sayfa PDF doğrudan iner; yoksa ya da çalışmazsa tarayıcının yazdırma penceresi açılır, "PDF olarak kaydet" seçilir. Koyu mod seçiliyse PDF de koyu.

## 1.6.1

- Posta kutusu sol menüde ayrı ana öğe (Yorumlar'ın altında), okunmamış + onay bekleyen sayısıyla. İletişim menüsünden çıktı.

## 1.6.0

- Posta kutusu (İletişim › Posta kutusu): bilgi@ adresine gelen ve web postadan gönderilen e-postalar IMAP ile sitede görünür. Arama, okunmamış/yıldız, yazışma görünümü, ekler (açınca sunucudan okunur), dış görseller önce gizli. Sitenin kendi gönderdiği sistem e-postaları da listede, "Sistem e-postaları" kutusuyla görünür.
- Cevapla, Tümünü cevapla, İlet; zengin metin düzenleyici, otomatik kayıtlı taslaklar, önizleme (masaüstü/telefon/koyu), gönderilen e-posta sunucunun Gönderilmiş klasörüne de yazılır.
- AI (Flux AI kuruluysa): "AI ile cevap yaz" ve yeni e-postada "AI ile yaz/düzelt"; AI'nın yazdığı taslak "Onay bekleyen"e düşer, siz göndermeden gitmez. Flux AI sohbetinden de e-posta listelenir, okunur, taslak yazılır; gönderme onayla.
- Şablonlar: Kurumsal (kart) ve Sade (mektup) hazır; "Örnek Vakfı × Firma" gibi alt şablonlar (firma logosu, vurgu rengi, hazır konu ve içerik).
- Hostinger dostu eşitleme: birkaç dakikada bir az sayıda e-posta, kilitli, 30 sn sınırlı. Ayarlar › Posta kutusu (IMAP şifresi boşsa SMTP şifresi kullanılır, şifreli saklanır). Sistem kontrolünde yeni satır.
- Alt kısım çizimi varsayılanı Tepeler oldu; kayıtlı Orman seçimi bir kez Tepeler'e çevrilir.

## 1.5.0

- E-postaların en altına ağaç silüeti: Orman, Tepeler, Çizgi ya da Yok (Ayarlar › Görünüm › Alt kısım çizimi, o zamanki varsayılan Orman). Retina PNG, e-postaya gömülür; koyu modda koyu çizim görünür.

## 1.4.0

- E-postadaki görseller her programda görünür: gönderimde WebP/AVIF görseller JPG'ye (saydamsa PNG'ye) çevrilir, göreli adresler tam adres olur, lazy load kalıntıları (data-src, srcset) temizlenir ve sitenin görselleri e-postaya gömülür (CID). Ayarlar › Görünüm › Görseller'den kapatılabilir.

## 1.3.1

- no-reply@ hesabına SMTP girişi yapılamazsa (şifre yok/yanlış) e-posta bilgi@ ile yeniden gönderilir ve sonraki no-reply e-postaları şifre düzelene kadar bilgi@ ile gider. Ayarlar › Gönderim yöntemi ve Sistem kontrolü hangi hesabın neden başarısız olduğunu gösterir; no-reply@ ile test e-postası o hesabı dener.

## 1.3.0

- Kara liste (Flux Chat 1.7.0, `flx_contact_blocked`): listedeki kişiye e-posta, WhatsApp ve SMS gitmez; kayıtta "Kara listede: gönderilmedi". Çok alıcılı e-postada yalnız o alıcı çıkarılır, toplu gönderimde satır "atlandı" olur. Parola sıfırlama, parola/adres değişikliği e-postaları hariç (`flxi_blocklist_exempt`).

## 1.2.0

- Posta kutusu sınırları (Ayarlar › Posta kutusu sınırları): Hostinger paket sınırları ayarlanabilir, son 24 saat gönderim sayacı (posta kutusu başına, Kime+Bilgi+Gizli).
- Toplu e-posta günlük sınırı aşmaz: tekil e-postalara pay bırakıp duraklar, hak açılınca devam eder; alıcı sayımında kaç gün süreceği gösterilir.
- Sistem kontrolü: sınıra yaklaşınca uyarı, dolunca hata, sık doluyorsa üst pakete geçme önerisi. MCP aracı `flxi_mail_quota`.

## 1.1.1

- E-posta şablonu varsayılan sloganı "Daha yeşil bir Türkiye mümkün" (eski İstanbul varsayılanı kayıtlıysa güncellenir, özel metne dokunulmaz).

## 1.1.0

- Flux Certificates 1.3.0 uyumu: "Flux Certificates'dan taşı" / "Geri al" ve devre dışı bırakınca otomatik geri dönüş kaldırıldı. WhatsApp/SMS bağlantıları yalnız İletişim › Bağlantılar'da.

## 1.0.2

- Sertifika e-postasında "Undefined array key image_alt / image_caption" uyarısı giderildi.

## 1.0.1

- Ortak FluxWP logo: admin menüsünde ve sayfa başlığında renkli ikon (assets/icon.svg).

## 1.0.0

- İlk sürüm: bütün e-postalar bilgi@ / no-reply@ adresinden, logolu mobil uyumlu kurumsal şablonla.
- E-postalar ekranı: WordPress, WooCommerce, Flux Certificates ve diğer eklentilerin e-postalarını aç/kapat, düzenle, önizle, test et.
- Toplu ve tekil gönderim (e-posta, WhatsApp, SMS), kayıtlar, SMTP (Hostinger hazır ayarı), DNS kontrolü.
- WhatsApp (Evolution) ve SMS (Netgsm) bağlantıları; Flux Certificates'dan taşıma ve geri alma.
- Sertifika e-postasında sertifika görseli.
- Google ile kayıt olana parola e-postası gitmez, e-posta doğrulanmış sayılır.
- Sistem kontrolü, MCP araçları, TR + EN.
