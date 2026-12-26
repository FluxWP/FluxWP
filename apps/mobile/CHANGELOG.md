# Değişiklikler

## 1.0.11
- Yan menü açıkken arka planı, sağdaki ekranın yuvarlak köşelerine kadar kesintisiz uzanır; üst ve alt köşedeki düz kenarlı gri parça kalktı.

## 1.0.10
- Listelerdeki saatler telefonun saat dilimine göre doğru yazar; Türkiye'de 3 saat geri görünüyordu.
- Sitede menü, ayar ya da eklenti değişince uygulama birkaç saniye içinde yenilenir; önceden 5 dakikaya kadar eski menü görünebiliyordu.
- Bağlantı kesilince kayıtlı menü, tema ve listeler silinmez; uygulama son bilgilerle açılır.
- Wiki ve başka eklentilerin içerik türleri kendi sayfasını açar; önceden Yazılar ekranı açılıyordu.
- Ana ekran, listeler ve detaylar en baştan açılır; arka plandaki yenileme sayfayı aşağı kaydırmaz.
- Ekle (+) düğmesi sekme çubuğunun üstünde durur. Panel ekranlarının zemini sekme çubuğunun arkasında da sürer.
- Yan menüde satırlar site adının altından görünmez; her paketin kendi simgesi vardır. Site logosu yüklenemezse baş harfler görünür.
- Site ekleme penceresinin üstündeki gereksiz boşluk kaldırıldı.
- İkinci hesap eklenince menü düğmesi yerinde kalır; hesaplar arasında geçince her site kendi renkleriyle açılır.

## 1.0.9
- Bağış onayında dekont (görsel ya da PDF) tarayıcıya gitmeden uygulamanın içinde açılır. Dekont telefonda saklanmaz; açılamazsa yeniden denenebilir.
- Vurgu renkleri site paneliyle aynı tonları kullanır; koyu temada da okunaklı kalır.
- Expo SDK 58 düzeltme sürümleri (9 paket). Yerel kod değiştiği için bu sürümden sonraki OTA güncellemeleri 1.0.8 ve öncesine ulaşmaz.

## 1.0.8
- Giriş ve site ekleme ekranlarında logo artık bulunduğu zeminin rengine göre değişir. Açık zeminde koyu, koyu zeminde açık renkli yazı kullanılır.
- Tarayıcı onayından sonra profil alınırken oluşabilen HTTP 500 hatası için sitedeki Flux Admin eklentisini 1.23.3 veya sonraki sürüme güncelleyin.

## 1.0.7
- Oturumu sona eren hesaplar, siteye ulaşılamasa bile cihazdan kaldırılabilir. Son hesap kaldırıldığında giriş ekranı açılır.

## 1.0.6
- Tarayıcı onayından sonra girişin hangi aşamada olduğu görünür. Geçici bağlantı sorunlarında hesap oturumu gereksiz yere kapatılmaz.
- Hesaplar ekranında Düzenle ve Bitti sağ üstte. Yeniden giriş gereken hesaplar listede belirtilir. Önbellek ve kaldırma işlemleri düzenleme görünümündedir.

## 1.0.5
- Sitenin ekranlarındaki aranabilir seçiciler (durum, kişi, ülke, kategori…) uygulamanın kendi alttan listesiyle açılır: arama kutusu, gruplar, seçili işareti; seçilen değer sitede uygulanır. Sitede Flux App 0.10.9 gerekir.
- Sitenin ekranında başlık uygulamanın üst çubuğunda: ekranın kendi başlığı (kayıt adı, alt sayfa) uygulamanın başlığına geçer, sayfada ikinci kez görünmez.

## 1.0.4
- CRM, Bağışlar, Mağaza, İletişim, Formlar, Sertifikalar ve Çağrı Merkezi ekranları da sitedeki mobil ekranın aynısıyla açılır (tüm sekmeler, aynı düzen ve veri). WhatsApp sekmesi sitenin Çağrı Merkezi ekranıdır. Yazılar, Sayfalar, Ortam, Siparişler, İşler, AI sohbeti ve bağış inceleme uygulamanın kendi ekranlarında kalır.
- Sitenin ekranları sekme çubuğunun üstünde biter: kaydet çubukları, AI düğmesi ve alttan açılan menüler sekme çubuğunun arkasında kalmaz.
- Sol panel açıkken panelin beyaz zemini kartın yuvarlak köşelerine kadar devam eder; üstte ve altta gri köşe/düz kesim görünmez.

## 1.0.3
- Canlı güncellemeler (Flux Realtime, Docker siteler): Mesajlar ve İşler ekranı sitenin anlık sinyaliyle hemen yenilenir; bağlıyken arka plandaki sorgulama 2 dakikalık güvenlik ağına iner (pil ve veri tasarrufu). Realtime olmayan sitede eskisi gibi sorgulama. Uygulama açıkken ekrana bakılıyorsa site aynı olay için telefona bildirim göndermez.
- Uygulama ön plana dönünce bayatlamış veriler (site ayarları, eklenti güncellemesinden sonra değişen ekran tanımları, listeler) kendiliğinden yenilenir; önceden uygulama kapatılıp açılana kadar eski ekran tanımı kalabiliyordu.
- Expo 58.1.0 ve SDK ile uyumlu Expo UI, kriptografi, görsel, bildirim, yönlendirme ve güncelleme bağımlılıkları yenilendi; mobil CI sürüm uyumsuzluğu giderildi.

## 1.0.2
- Sitenin ekranları içindeki onay, uyarı ve metin isteme pencereleri telefonun kendi penceresiyle (iOS/Android uyarısı, silme gibi işlemler kırmızı), ⋯ menüleri uygulamanın alt menüsüyle açılır; sitenin bildirimleri uygulamanın bildirimi olur (flx-app 0.9.5 ile). Açılır listeler zaten telefonun seçicisiyle açılıyor. Sürüm 1.0.2.
- FluxWP eklenti ekranları (Yedekleme, SEO, Performans, Yönetim teması, Reklamlar, İstatistik, Flux AI ayarları, Sohbet botu, Site sohbetleri, Dosyalar, Headless, Diller, reCAPTCHA, Roller, FluxWP Panel, Sosyal medya, Stüdyo, Wiki, Blok Düzenleyici) sitedeki mobil ekranın aynısıyla uygulama içinde açılır: aynı başlık, tüm sekmeler, aynı düzen ve veri. Önceki yerel çizimde sekmeler yoktu, bazı metinler İngilizce kalıyordu, düzen ve alanlar siteden farklıydı. Yazılar, Sayfalar, Ortam, Siparişler, İşler, Mesajlar, Flux AI sohbeti ve CRM/Bağış uygulamanın kendi ekranlarında kalır.
- İşler ekranı sitedeki mobil Tasks görünümüyle eşitlendi: proje/liste menüsü, Liste/Pano görünüm sekmeleri, arama yanında Grupla ve Sırala düğmeleri, dolu renkli durum rozetleri, her grupta "Yeni görev", alt görevleri aç/kapa oku, satır sonunda alt görev/yorum/dosya sayıları, sağ altta + düğmesi.
- İşler ekranı sitedeki Tasks mobil görünümüne yaklaştı: sayfa başlığı, duruma göre gruplanmış (aç/kapa) liste, durum dairesine dokununca tamamla, satırda liste/tarih/atananlar/alt görev/yorum sayısı. Son açılan liste ya da proje hatırlanır; "Benim görevlerim" boşsa ilk liste açılır (önceden boş "Görev yok" görünüyordu).
- Sitelerin "Uygulamada aç" düğmesi (`fluxwp://connect?site=<site adresi>`) uygulamayı açar, siteyi ekleme ekranına getirir ve normal OAuth girişi başlar. Bağlantıda gizli bilgi yok.
- OTA beta: güncelleme sunucusunda seçilen cihaz ya da kullanıcı (`site#kullanıcıNo`) beta kanalındaki güncellemeyi önce alır. Uygulama güncelleme kontrolünde rastgele cihaz kodunu, modeli ve hesapların site + kullanıcı numarasını gönderir (ad/e-posta yok). Ayarlar'ın altında cihaz kodu görünür.
- Mağazaya gitmeden güncelleme (OTA): uygulama açılışta kendi güncelleme sunucumuzdan (updater.fluxwp.com) JS ve görsel güncellemesini sessizce indirir, bir sonraki açılışta devreye girer. EAS kullanılmaz; güncellemeler imzalıdır, imzasız ya da yanlış imzalı güncelleme uygulanmaz. İlk kez bu sürümle gelen yerel modül (expo-updates) yüzünden mağaza/TestFlight yapısı gerekir.
- reCAPTCHA, SEO, Yedekleme, Diller, Performans, Roller ve erişim, Yönetim teması, Headless, Sohbet botu, Site sohbetleri, Reklamlar, Dosyalar ve Blok Düzenleyici menüleri web görünümü yerine uygulamanın kendi ekranlarında açılır (eklentilerin GraphQL manifestleriyle).
- Uzun seçenek listeleri (diller, günler…) ekranı dolduran düğmeler yerine dokununca açılan bir listeden seçilir; kısa listeler yine yan yana düğme.
- Etiket alanları (ör. izinli IP adresleri) virgülle ayrılarak düzenlenebilir.
- Liste ekranlarında açılır liste ve aç/kapa filtreleri de çizilir (ör. durum seçimi, "Yalnız hatalar").
- Stüdyo, İstatistikler, Flux AI ve Sosyal Medya ekranları GraphQL manifestleriyle çalışır (REST ve Türkçe sabit metin kalktı).

## 1.0.1
- Yan menüde Ayarlar düğmesi de diğer ikonlar gibi yalnız ikon.
- Yan menüde eklentilerin alt sekmeleri (Yedekleme, Flux Files vb.) ok işaretine basınca açılır, doğrudan alt sekme seçilir.
- Hesaplar: Düzenle modu; hesap başına önbellek boyutu, önbelleği temizle ve hesabı kaldır orada. Her kartta çöp kutusu kalmadı.
- Görevler ekranı siteyle GraphQL (Flux GraphQL) üzerinden konuşur; giriş ve menü yüklemesi Flux App GraphQL bağlantısını kullanır. Görünüm değişmedi.
- Expo SDK 58 yama sürümleri (expo, expo-router, @expo/ui, expo-web-browser).

## 1.0.0
- Menüdeki sayfaların çoğu artık uygulamanın kendi ekranında açılır, web görünümünde değil: Başlangıç, Sayfalar, Yazılar, Ortam, Yorumlar, Kullanıcılar, Eklentiler, Ayarlar, WooCommerce siparişleri ve ürünleri, Mağaza (Flux Commerce), Bağışlar, Posta kutusu, Formlar, Sertifikalar, CRM, Wiki, SEO, Site analitiği, Yedekler, Performans, reCAPTCHA, Flux AI. Eklentilerin mobil ekranları 1.0.0 sürümünü bekliyordu.
- Panolarda grafik bölümü (günlük ciro, sertifika, ziyaretçi). Önceden grafik içeren Mağaza, Sertifikalar ve Site analitiği ekranlarının tamamı web görünümüne düşüyordu.
- Menüde Sayfalar ve Ürünler artık Yazılar listesini açmıyor; en uygun ekran seçilir.
- Genel ayarlar gibi tek kayıtlı formlar mevcut değerlerle açılır. Önceden boş açılıyordu, kaydetmek site adını silebilirdi.
- Sayfa içeriği ve başlıklarda HTML düz metne düzgün çevrilir: paragraflar ayrı satırda, &amp; ve ’ gibi karakterler doğru görünür.

- Klavye açılınca yazma alanı klavyenin altında kalmıyor: Mesajlar sohbeti, Flux AI, İşler (arama, yorum), yazı, Social, TV ve panel formları. Ekran klavyenin örttüğü kadar yukarı kayar; iOS sekme çubuğu ve Android kenardan kenara düzende de çalışır.
- Sol panel açıkken sağda kalan ekran şeridine hafif gölge düşer.
- iOS: üst çubuk sistemin yarı saydam bulanık malzemesi; sayfa üst çubuğun ve alt sekme çubuğunun altından kayar, en alta inince son satır sekme çubuğunun üstünde kalır. Yazma alanı ve form düğmeleri gibi sabit alt çubuklar sekme çubuğunun üstünde durur. Android'de çubuklar içerikle yan yana kalır.
- Menü ve sekme adları uygulamanın dilinde gelir: uygulama site isteklerine dilini (X-Flux-Locale) ekler, dil değişince menü yeniden yüklenir. Sunucu tarafı Flux App 0.4.16 ile.

## 0.5.0
- Sol menü ekranın arkasında durur: menü açılınca ekran köşeleri yuvarlanmış bir kart olarak sağa kayar; parmakla sürükleyerek açılır, karta dokunarak ya da sürükleyerek kapanır. Menüde büyük site adı, sağ üstte menüde arama, altta yüzen site ve Ayarlar düğmeleri; satırlar üst ve alt kenarda yumuşakça kaybolur.
- Üst çubuk düğmeleri (menü, geri, eylemler, site) yuvarlak yüzen cam düğmeler. iOS 26'da sistemin Liquid Glass efekti, eski iOS'ta yarı saydam yüzey, Android'de Material yüzey. Ana ekranda site adı sağdaki yuvarlak etikette.
- Alt sekmeler platformun kendi sekme çubuğu: iOS'ta UITabBar (iOS 26'da Liquid Glass), Android'de Material alt gezinme. İkonlar SF Symbols / Material Symbols, rozetler sistem rozeti. Ekranların alt çubukları (yazma alanı, form düğmeleri) sekme çubuğunun altında kalmaz.

## 0.4.4
- Panel sayfası açıldıktan sonra Mesajlar ve diğer ekranlar "Belirteç geçersiz ya da süresi dolmuş" hatası vermez. Web görünümünün WordPress oturum çerezi uygulamanın API isteklerine de gidiyordu; çerez varken WordPress belirteci yok sayıyordu. API istekleri artık çerez göndermez.
- Yüklenirken dönen simge yerine içeriğin şeklinde, hafifçe yanıp sönen iskelet: Mesajlar (liste ve sohbet), İşler, Onay bekleyenler, Ortam, Stüdyo, Flux AI sohbet listesi, panel sayfaları ve ekran geçişleri.

## 0.4.3
- Flux AI doğrudan sohbetle açılır (web'deki gibi). Sohbet listesi, arama, arşiv ve görev sohbetleri sol üstteki liste düğmesiyle açılan ayrı panelde; sağ üstte Yeni sohbet.
- iPad: alt pencereler (hesaplar, menü, onay, giriş formu) ekranın ortasında, tutamaçsız bir pencere olarak açılır. Önceden içeriğe göre boyutlanan sistem penceresi ekranın ortasında, altı boş ve tutamaçlı yarım bir alt sayfa gibi duruyordu. iPhone ve Android değişmedi.

## 0.4.2
- Flux AI menüsü sitede yerel sohbet ekranını açar. Eklentinin bildirdiği ekran adı (`flxai-chat`) uygulamada tanınmadığı için menü web sayfasına düşüyordu.
- Mağaza görselleri: Mesajlar listesi, sohbet ve Flux AI ekranları eklendi (iPhone/iPad, TR/EN, 9 görsel).
- Demo: Flux AI menüde yerel ekranla açılır, demo mesajlarında 🙏 yok.

## 0.4.1
- Alt pencereler (menü, onay, giriş formu, hesap değiştirici) içeriğe göre boyutlanır: kısa menünün altında boş alan kalmaz. Başlık ve kapat düğmesi tek satırda, üstteki boş bant gitti. Sistem penceresi zaten alt güvenli alanı bıraktığı için içerikte ek alt boşluk yok.
- Panel sayfası (web görünümü) açılamayınca nedeni de yazar (API hatası, HTTP 5xx ya da WebKit kodu). Uygulamanın kendisinin iptal ettiği yüklemeler (yerel ekrana geçiş, tarayıcıda açma) artık hata sayılmaz. "Yenile" yeniden giriş denemesini de sıfırlar.
- Başlangıç ve FluxWP Panel gibi web görünümlü sayfalar açılıyor: sayfa kendini sonsuza kadar yeni pencerede yeniden açıyordu (dönen simge / "Sayfa açılamadı").

## 0.4.0
- Mesajlar (Flux Chat 1.37–1.38): ekran adı "Mesajlar"; birden çok kanal açıkken kanal düğmeleri, avatarda kanal işareti, başlıkta kanal adı (WhatsApp, Site sohbeti). Mesaja uzun basınca Kopyala, Herkesten sil (WhatsApp süresi içinde, gönderen ya da yönetici), Yalnız panelde gizle, Notu sil; hepsi onay penceresiyle.
- Silinen mesajlar artık asıl içerikle normal balon gibi görünmüyor: "Bu mesaj silindi · Göster" satırına katlanır, açınca içerik ve kimin ne zaman sildiği görünür.
- Flux AI (0.14): sohbet listesi masaüstündeki Sohbetler paneli gibi: çalışan ve onay bekleyenler üstte, son sohbetler, açılır Arşivdekiler, arama. Zamanlanmış görev sohbetleri saat simgesiyle; çalışan sohbet varken liste kendini yeniler, aşağı çekince yenilenir. Uzun basınca Arşivle / Arşivden çıkar / Sil. Çalışan sohbette Durdur düğmesi.

## 0.3.4
- Account route keys use the shared id helper, so a subdirectory install stays one path segment.

## 0.3.3
- Keep shared locale selection type-safe across ten languages; use English mobile-only copy when a dedicated translation is unavailable.

## 0.3.2
- Alt pencereler (hesaplar, onay, seçim) iOS'ta düzgün: içerik yerel pencereye `RNHostView` ile bağlanır. Önceden satırlar tıklanmıyordu, metin dar alanda kesiliyordu ve başlık tutamacın altına giriyordu.
- Hesap listesinde boşluklar ve hizalama düzeltildi; uzun liste kayar.

## 0.3.1
- Oturum düşünce hesap silinmeden "Yeniden giriş" çıkar: hesap listesinde her zaman, ölü oturumda ekranın üstünde. Adres hazır gelir. API anahtarı da 401'de aynı yolu kullanır.
- Site simgesi yoksa tema logosu ya da Flux Admin logosu hesap işaretine yazılır. Simgesi olan siteler (Yeşil Türkiye) simgeyi kullanmaya devam eder.

## 0.3.0
- Sayfalar ve yazılar tam ekran düzenleyicide: kalın, liste, alıntı, bağlantı ve görsel. Görsel siteye yüklenir.
- Onay, menü ve hesap pencereleri sistem sayfasıdır. Karartma sayfayla birlikte gelir; tutamaç yarım ve tam yükseklik arasında sürüklenir.
- İlk açılış üç karşılama sayfası: İleri ile geçilir, sonra site adresi gelir. Atla doğrudan girişe iner.
- Diğer iki giriş düzeni duruyor: kart (`/add-site?giris=card`) ve indigo bant (`/add-site?giris=band`).

## 0.2.0
- Kabuk (üst çubuk, yan çekmece, alt sekmeler), listeler, ayrıntı, formlar ve boş durumlar Flux Admin dilinde: antrasit + bej zemin, indigo düğmeler, amber vurgu, Figtree. Hesap açılınca sitenin theme.json yazı tipi ve renkleri geçerli olur.
- Yerel ekranlar (WhatsApp, Görevler, bağış inceleme, yazı, ortam, Social, Studio, AI, TV kumandası) aynı yazı, aralık ve düğmeleri kullanır. Web görünümü çerçevesiz kalır.

## 0.1.1
- Beyaz etiket: `FLUX_BRAND` build anında `brands/<slug>/brand.json` okur (ad, bundle, şema, ikon, splash, tema, kabuk). Ana uygulama `com.fluxwp.app` / `fluxwp` olarak kalır; `allowedSites` boştur.
- Marka derlemesi yalnız listedeki siteleri ekler (`brandGate`). Liste doluysa demo girişi kapalıdır. `lockSite` tek siteyi kilitler; liste dolu ve kilit yoksa kullanıcı listeden seçer.
- EAS profilleri: `production` / `preview` (FluxWP), `prod-<slug>` / `preview-<slug>`. `bun run brand:new`, `brand:build`, `brand:pull`.

## 0.1.0
- İlk sürüm (temel): Expo SDK 58 + expo-router, `apps/mobile` monorepo içinde. Uygulama adı FluxWP, kimlik `com.fluxwp.app`, şema `fluxwp`.
- Çoklu site ve hesap: site adresi → keşif → uygulama içi tarayıcıda OAuth + PKCE (`flx-mobil`, aynı siteye ikinci hesap `prompt=login`), kodla giriş, API anahtarı, Flux App olmayan sitede uygulama şifresi (sınırlı mod). Belirteçler SecureStore'da, hesaplar ve önbellek MMKV'de. Hızlı hesap değiştirici, Hesaplar ve Ayarlar sayfaları.
- Siteden gelen kabuk (`flx-app-config/1`): alt sekmeler (5 yuva), yan menü, üst bar; rozetler `/sync` (yoksa `/counts`).
- Tema: token'lar + marka + site teması + beyaz etiket; açık/koyu (cihaz ya da kullanıcı seçimi).
- Manifest ekranları: liste, detay, form, pano; boş/hata/yükleniyor/çevrimdışı durumları; bilinmeyen tür web görünümüne düşer.
- Web görünümü yedeği: tek seferlik SSO, `FLXApp/` user agent, bağlantı yakalama, düşen oturumu (`auth.login_url`, Flux Speed `/fluxadmin/` dahil) bir kez yeniden açma, köprü mesajları.
- Başlangıç: Flux App `/dashboard` kartları ve listeleri.
- Demo hesabı: sözleşme örnekleriyle sunucusuz çalışır (Kişiler, Yazılar, Yorumlar, örnek panel sayfası).
