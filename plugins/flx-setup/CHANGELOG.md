# Değişiklikler

## 3.0.1

- **Güvenlik:** site anahtarı yalnız kendi güncelleme sunucusuna gider. Sunucu isteği başka bir adrese yönlendirirse WordPress anahtarı o adrese de gönderiyordu; artık göndermez. Güncelleme kontrolü ve FluxWP hesabı istekleri başka yere yönlendirilmeyi hiç izlemez. Anahtar şifresiz (http) adrese de gönderilmez.
- **Güvenlik:** Ayarlar'da sunucu adresi değişince eski sunucunun anahtarı silinir. Eskiden kayıtlı kalıyor ve hemen yeni sunucuya gönderiliyordu. Yeni sunucunun anahtarını adresle birlikte girin.
- **Daha hızlı güncelleme:** birden çok paket güncellenirken paket listesi her paketten sonra yeniden indirilmez. Yeni sürümler sunucuya iş bitince bir kez bildirilir.
- Paket ayrıntı penceresinde geliştirici adı FluxWP olarak görünür.

## 3.0.0

- Sürüm numarası 3.0.0 oldu: bütün FluxWP eklentileri artık aynı numaradan devam ediyor. Ayarlar ve veriler aynen kalır.
- Eklentinin dosyaları her istekte değil, yalnız gerektiğinde yüklenir; panel ve site daha az bellek kullanır.
- "FluxWP ile giriş yap" düğmesi Almanca, İspanyolca, Fransızca, Portekizce, Japonca, Çince, Arapça ve Rusçada doğru yazılıyor; sitedeki kurulum adımlarıyla aynı.

## 1.11.1

- Ekranlar, panelin ortak ReUI bileşenlerinin son haliyle yeniden derlendi; düğme, alan ve pencereler diğer FluxWP ekranlarıyla aynı görünür.

## 1.11.0

- **Ön ayarlar var olan siteye de uygulanır.** Sayfa sayfa siz seçersiniz: yeni sayfa aç, sayfamın altına ekle, sayfamın içeriğini değiştir ya da kendi sayfam kalsın. Ana sayfa, hakkımızda, iletişim ve bağış gibi aynı işi gören sayfanız kendiliğinden bulunur ve siz seçmedikçe değişmez.
- **Önizlemede bölümler tek tek görünür:** her sayfanın altında bölümleri, küçük bir görüntüsü ve "Önce / Sonra" bağlantıları var. "Sonra" sayfayı uygulamadan önce sitenizin gerçek ön yüzünde açar; bağlantı yalnız sizde ve bir kez çalışır.
- **Metin metin güncelleme:** ön ayarın yeni sürümü yalnız dokunmadığınız metinleri ve görselleri yeniler. Değiştirdikleriniz, sildiğiniz bölümler, eklediğiniz bölümler ve sıranız korunur.
- **Yarıda kalmaz:** uygulama adım adım ilerler. Sunucu keserse ekranda "Devam" ve "Geri al" çıkar.
- **Geri alma eksiksiz:** sayfa içeriği, menü, ayarlar ve revizyonlar uygulamadan önceki haline döner. Oluşturulan sayfalar çöp kutusuna gider.
- Kurum profiliniz boşsa sitenizdeki ad, slogan, logo, telefon, e-posta ve sosyal hesaplar önerilir.
- Bir ön ayar birden çok başlangıç sunabilir (dernek, işletme, mağaza gibi).
- Dışarıdaki yapay zekâ araçlarının (MCP) sayfa bölümlerinde yaptığı değişiklikler Ön ayarlar'da onayınızı bekler; bölüm bölüm bakıp bir kısmını onaylayabilirsiniz. Dış araçlar uygulanmış bir değişikliği de sizden habersiz geri alamaz. Yeni `flxk_site_gaps` aracı eksik ya da boş sayfaları bulup önerir.
- Ön ayarın sürümü değişince, sitede olmayan bir sayfayı gösteren ayar artık var olan seçimi (ör. yazılar sayfası) boşaltmaz.
- Geçmiş yapılanı anlatır ("Eklendi", "Değişti").
- Bir güncelleme (migration) eski sayfaları bölümlere çevirebilir: yalnız ön ayarın yazdığı ve sizin dokunmadığınız sayfalar çevrilir, elle düzenlenmiş ya da sitenin kendi sayfası listede "elle değiştirilmiş" diye durur ve olduğu gibi kalır.
- Yeni sitede WordPress'in taslak bıraktığı gizlilik sayfası, ön ayarda bu sayfa varsa onun başlığı ve metniyle yayımlanır; geri alınca yine taslak olur.
- Ortam kütüphanesinde sayfayla aynı adda bir görsel varsa sayfa yine oluşturulur; içerik görselin kaydına yazılmaz.
- Bir güncellemenin gerek duyduğu eklenti ya da tema eskiyse güncelleme uygulanmaz; hangisini güncelleyeceğiniz yazar.
- Eski ön ayarlar değişmeden çalışır. Bölümlü sayfalar için Flux Blocks 0.6.0 gerekir.

## 1.10.0

- **Ön ayarlar ekranı yenilendi:** sayfa yenilenmeden açılır. Önizleme artık teknik tablo değil; değişiklikler Kurum bilgileri, Sayfalar, Menüler, Üst ve alt alan, Renkler ve yazı tipi, WordPress ayarları ve eklenti ayarları diye gruplanır. Renk örneğiyle, görsel küçük resimle gösterilir; teknik yol ayrıntıda durur. Tek tek ya da grup olarak seçilir, sonuç aynı ekranda görünür ve oradan geri alınır.
- Elle değiştirdiğiniz ve dolu değerler kapalı gelir; isterseniz "yine de uygula" ile açarsınız.
- Kurum profilinde renkler renk seçiciyle, sosyal hesaplar kendi alanlarıyla, logolar ortam kütüphanesinden düzenlenir. Kayıtlı bilgiler aynen korunur.
- **Kurulum sihirbazı yenilendi:** aynı adımlar, telefonda ve koyu görünümde de düzgün. Hata veren paket ayrı gösterilir, "Yeniden dene" yalnız kalanları kurar.
- Boş sitede sihirbaz önce kısa bir hazırlık ekranı gösterir ve Flux GraphQL'i kurar. Sunucuya ulaşılamazsa nedenini yazar.
- Sihirbazda ve Paketler ekranında seçilen, kurulu ama kapalı paketler artık etkinleştirilir.
- Tema Ayarları içindeki Ön ayarlar için tema 0.10.12 gerekir; daha eski temada ekran Görünüm › Ön ayarlar'da açılır. Eski bağlantılar çalışır.
- Bağlantı ayarları formu ve on dilin çevirileri yenilendi; Rusça ve Arapça çoğul ekleri düzeldi.

## 1.9.3

- Güncellemesi olan paketler önce, diğer kurulu paketler ikinci, kurulu olmayanlar son sırada gösterilir. Geçmiş tablosunda tüm kayıtlar aranabilir, sıralanabilir ve filtrelenebilir. Özet sayaçları her tabloda Görünüm menüsünden açılabilir.
- Paketler ekranında toplu güncelleme, işlem günlüğü ve satır düğmeleri artık Sütunlar ve Görünüm ile aynı yükseklikte. Dar ekranlarda günlük düğmeleri alt satıra geçebilir.

## 1.9.2

- Tarayıcıya gönderilen statik dosyalar artık ortak /assets/ dizininde içerik değişene kadar sabit kalan adlarla yayımlanır. Eski dosya adreslerini kullanan sayfa ve CDN önbelleklerini güncellemeden sonra temizleyin.

## 1.9.1

- Paket simgeleri hizalandı. Satır açma oku kaldırıldı, bağımlılıklar ayrıntı panelinde. Sayfa başı varsayılanı 10 oldu. Tek sonuçta bile sayfa boyutu seçilebilir. Arama ve sütun filtrelerinin yükseklikleri eşitlendi.

## 1.9.0

- Paketler tablosuna hızlı ve gruplu filtreler, sütun filtreleri, sıralama ve sayfalama eklendi. Bağımlılıklar satırda açılır. Ayrıntı panelinden önceki ve sonraki pakete geçilebilir.

## 1.8.0

- Paketler ve Ayarlar ekranlarında ortak ReUI bileşenleri, sekmeler, paket ayrıntı paneli ve sürüm seçimi. Katalog yüklendikten sonra arama ve filtreler yeni istek göndermeden çalışır. Geçersiz WordPress doğrulama kodu otomatik yenilenir.

## 1.7.12
- **Güncelleme sırasında ekran çökmez** (Ahmet): site bakımdayken (eklenti güncellemesi) GraphQL'in 503 cevabı artık veri sanılmıyor; ekran "Bu ekran yüklenemedi" diye komple düşmüyor. Okuma ~2,5 dakika kendiliğinden tekrar denenir; bu sırada ekranın üstünde "Site şu an yanıt vermiyor, yeniden deneniyor…" çubuğu görünür, ekran kullanılabilir kalır. Denemeler biterse çubukta "Tekrar dene" düğmesi olur ve arka planda 20 sn'de bir denenmeye devam eder.
- Bir ekran yine de hata verirse "Tekrar dene" ile sayfayı yenilemeden yeniden açılır; site bakımdan çıkınca kendiliğinden geri gelir.

## 1.7.11
- **Paket kontrolünde ara sıra görülen "cURL error 28: Operation timed out after 15000 milliseconds with 0 bytes received" düzeldi** (Ahmet). Kök neden güncelleme sunucusundaydı: önbellek süresi dolunca sıradaki site kontrolü GitHub'daki tüm release sayfalarını istek içinde okuyordu. Sunucu tarafı Updater 1.25.0 ile düzeldi.
- Panel tarafı: hızlı düşen bağlantı hatası (DNS, bağlantı sıfırlandı) bir kez daha denenir; zaman aşımı yeniden denenmez (sayfa iki kat beklemez). Sunucu bu kez yanıt vermezse ve son 24 saatte başarılı kontrol varsa ekran kırmızı hataya düşmez: "Bağlı" kalır, "Güncelleme sunucusu bu kez yanıt vermedi; son bilinen paket listesi gösteriliyor" uyarısı çıkar, birkaç dakika sonra yeniden denenir.

## 1.7.10
- Flux Roles, Flux Admin 1.20.0'a katıldı: `flx-roles` emekli paketler listesinde (katalogda görünmez, kurulmaz, güncelleme önerilmez). Kurulu eski eklentiyi Flux Admin kapatır ve kaldırır.

## 1.7.9
- **FluxWP hesabı bağlantısı kendiliğinden kopmaz** (Ahmet): "The session was revoked. Connect the site again." hatasının kök nedeni, aynı anda yenileme yapan iki istekti. Kilit atomik değildi (`add_option`) ve bekleyen istek eski yenileme anahtarını önbellekten okuyup tekrar gönderiyordu; fluxwp.com bunu çalıntı sayıp oturumu kapatıyordu. Artık kilit `INSERT IGNORE` ile atomik, bekleyen istek kilidi alınca durumu veritabanından yeniden okur ve diğerinin aldığı anahtarı kullanır. Ağ hatası/zaman aşımında anahtar silinmez.
- Arka planda yenileme: WP-Cron `flxk_cloud_keepalive` günde iki kez çalışır, son yenileme 3 günden eskiyse oturumu yeniler (Flux Cloud 0.4.6 ile anahtar son kullanımdan itibaren 365 gün geçerli).
- Kopunca otomatik yeniden bağlanma: fluxwp.com oturumu yine de kapatırsa site, kendi güncelleme anahtarı ve sahiplik kanıtıyla (`grant_type=site_key`) oturumu kendisi yeniler; olmazsa 15 dakika arayla 4 kez daha, sonra cron'la dener. Hesaptan bilerek ayrılan site geri bağlanmaz.
- Gerçekten koparsa zile (Flux Admin `flx_notify`) "FluxWP hesabı bağlantısı koptu" bildirimi ve "Yeniden giriş yap" linki düşer; Sistem kontrolünde hata olarak görünür. Bağlanınca bildirim kalkar.

## 1.7.8
- Paketler ekranında telefonda araç çubuğu düzenli alt alta: "Tümünü güncelle", "Kurulanları etkinleştir", "Seçilenleri kur / güncelle" tam genişlik, toplu işlem seçimi ve Uygula tek satırda.

## 1.7.6
- **Paketler / güncellemeler ekranı her girişte dolu açılır** (Ahmet): ekranın sorguları (özet, tablo, sekme sayıları) güncelleme sunucusuna gitmez, sitedeki son bilinen bilgiyi okur. Güncelleme kontrolü son kontrol eskiyse ekran açıldıktan sonra arka planda çalışır, yeni sürüm varsa tablo sessizce yenilenir. Başka ekrandan sayfa yenilemeden gelince de iskelet yerine eldeki satırlar görünür, kalanı arkada gelir.

## 1.7.5
- **Ön ayar çakışma uyarısı tekrarlamaz**: İki ön ayar aynı hedefi (bağış türü, sayfa…) yazınca uygulayan, diğerinin sahipliğini devralır. Diğer ön ayarda o değer artık "Elle değiştirilmiş, atlanacak" sayılmaz; başka bir ön ayarın yazdığı değer elle değiştirilmiş değildir, "Değişecek" görünür.

## 1.7.4
- Paketler ekranı her girişte "Kontrol ediliyor…" ile boş açılıyordu: sayfa tabloyu sunucuda hazır basmayı yavaş sunucularda bırakıyordu (süre payı ilk sorgudaki şema kurulumuyla doluyordu). Tablo artık her zaman sayfayla birlikte gelir; gelmezse yer tutucu satırlar görünür. Güncelleme kontrolü tablo açıldıktan sonra başlar, tablo isteğini bekletmez.

## 1.7.3
- "Sign in with FluxWP" ile bağlanırken fluxwp.com onay sayfası artık sitenin dilinde açılır (bağlantıya `lang` eklenir; yoksa fluxwp.com tarayıcı diline bakar).

## 1.7.2
- Yönetim ekranları için dil katalogları güncellendi. Toplu işlem araçları dar ekranlara sığar.


## 1.7.1
- FluxWP hesabına bağlanırken "FluxWP Panel is too old to connect" hatası: REST API'yi gizleyen/kısıtlayan siteler (görünmez siteler, güvenlik eklentileri) sahiplik kanıtı isteğine 404 dönüyordu ve fluxwp.com bunu "eski sürüm" sayıyordu. Kanıt isteği artık diğer eklentilerden önce yanıtlanır.

## 1.7.0
- Paketler ekranı klasik sayfayla birebir: alt başlık, "Güncellemeleri kontrol et" altında son kontrol ve sonuç satırı (bildirim çubuğu yerine), Google kartı klasik görünümde.
- Sunucuya ulaşılamıyor ve FluxWP paketi listelenemiyorsa bağlantı formu (sunucu adresi, site anahtarı, güncelleme sonrası kontrol, otomatik güncelleme, kullanım verisi) yine Paketler sayfasında; bağlantı kartında "Bağlantıyı test et".
- Kutulu sekmeler, ikonlu arama; "Eklentiler, temalar ve güncellemeler" araç çubuğu (etkinleştir, seçilenleri kur, toplu işlem, tümünü güncelle) her zaman görünür.
- Tabloda WordPress ve çeviri ikonları, mavi paket adları, satır şeritleri; paket listesi alınamadı notu tablonun üstünde. "WordPress güncellemeleri" bağlantısı ve kalkan ikonlu yedek şeridi klasik sırada; geçmişte yedek ikonu.
- Ayarlar › Bağlantı formu klasik form-table düzeninde (ortak bileşen).

## 1.6.16
- Paketler › toplu "Otomatik güncellemeyi aç/kapat" "Call to undefined function wp_is_auto_update_enabled_for_type()" hatasıyla düşüyordu: işlev wp-admin/includes/update.php içinde ve GraphQL isteğinde yüklü değildi. Dosya artık gerektiğinde yüklenir (tekli aç/kapa, toplu işlem ve tablo sütunu dahil).

## 1.6.15
- Uyarı rozetlerinin (sekme güncelleme sayacı, yavaş istek işareti) içindeki yazı beyaz; koyu modda rozet zemini daha koyu amber. Ortak modül paketi yenilendi.

## 1.6.14
- Panel yüzeyleri (düğme, etiket, kenarlık) krem yerine nötr gri; ortak modül paketi yenilendi.

## 1.6.13
- "Tümünü güncelle" ve seçilenleri güncelle: WooCommerce gibi harici eklenti/tema güncellemeleri ve çeviriler sessizce atlanıyordu. Çeviri adımı önce çalışınca (ya da bir eklenti güncellenince) WordPress kendi güncelleme verisini siliyor, sonraki adım "güncellendi" yazıp hiçbir şey yapmıyordu. Artık çeviriler en sona alınır, her adım önce güncelleme verisinin durduğunu doğrular (yoksa wordpress.org'a yeniden sorar, o da yanıt vermezse planın gördüğü veriyi geri koyar) ve sürüm gerçekten değişmediyse "başarılı" saymaz, nedenini yazar.
- Çeviriler satırında açıklama iki kez görünüyordu; bir kez gösterilir.

## 1.6.12
- Telemetri gönderimi başarılı olunca `flxk_telemetry_sent` eylemi çalışır (Flux Admin duyuru sayaçlarını sıfırlar). Gönderilen veri izin kutusuna bağlı kalır.

## 1.6.11
- Paketler › toplu etkinleştir/devre dışı bırak/sil/otomatik güncelleme işlemi `flxSetupManage` bir eklentinin kendi etkinleştirme, devre dışı bırakma ya da silme kodu hata verince "Internal server error" ile çöküyordu. Artık her paket ayrı korunur: hata veren paket "başarısız" listesine girer, diğerleri sürer; hata kaydı error_log'a yazılır. Beklenmeyen bir hata olursa anlamlı mesajla döner ("İşlem tamamlanamadı: …"). Eklenti kodunun yazdığı çıktı yanıtı bozmaz.

## 1.6.10
- Paketler › toplu "Otomatik güncellemeyi aç/kapat": işlemden sonra tablo, işlemden önce başlamış eski bir yenilemeye takılmadan yeni durumu gösterir (önceden açılışta çalışan güncelleme kontrolü sırasında satırlar eski haliyle kalıyordu). Kurulu olmayan satırlar seçimden çıkarılır, "atlandı" listesini şişirmez; sonuç mesajı görünür alana kaydırılır. Site genelinde otomatik güncelleme kapalıysa (AUTOMATIC_UPDATER_DISABLED vb.) hepsi tek tek atlanmak yerine nedeniyle birlikte hata verir.

## 1.6.9
- Toplu güncellemede "Çeviriler" adımı kurulumdan sonra "WordPress.org hâlâ daha yeni çeviri bildiriyor" diye hata veriyordu: çeviri paketi yazılmış olsa da .po tarih başlığı önerilen tarihle eşleşmeyince wordpress.org aynı çeviriyi yeniden öneriyordu. Başarıyla kurulan çeviri anımsanır, aynı öneri hata sayılmaz ve satırda "güncelleme var" kalmaz.
- Çeviriler satırında açıklama iki kez görünüyordu (alt başlık ve kaynak notu); yalnız biri gösterilir.

## 1.6.8
- Ayarlar › "FluxWP hesabınızı bağlayın" kartı çarpıyla gizlenir; seçilen süre dolunca (varsayılan 7 gün; 1, 3, 7, 14, 30 gün ya da bir daha gösterme) yeniden görünür. Süre kartın altından değişir, gizliyken "Şimdi göster" var. Gizleme kullanıcı başına, süre site geneli. Bağlı sitede kart gizlenmez. GraphQL `flxSetupCloudCard` mutation'ı, `FlxSetupCloud.hidden` / `hideDays` alanları.
- "FluxWP ile giriş yap" isteği 10 yerine 30 dakika geçerli: fluxwp.com'da kaydolup e-postayı doğrulayan kişi aynı istekle döner.

## 1.6.7
- Kurulum sihirbazı: adımların içinde dikey kaydırma. Hata listesi ya da düşük ekran yüksekliğinde son adımın alt kısmı kesiliyor, sayfa kaymıyordu.
- Sihirbazda paket indirme HTTP 429/408/425/5xx ile düşerse paket 20 sn ve 45 sn sonra yeniden denenir (eskiden ~7 sn içinde 3 deneme, sonra pes). Art arda indirmede kaynağın hız sınırına takılan paketler artık çoğunlukla tamamlanır.

## 1.6.6
- Toplu güncellemede (2+ paket) yedek işlemin başında tek seferde alınır: ilk güncelleme adımı plandaki tüm paket klasörlerini ve veritabanını tek yedeğe yazar, sonraki adımlar yedek almaz. Eskiden her paket yedeğe ek olarak ekleniyordu ve her ekleme zip'i baştan yazdığı için yavaşlıyordu; 180 sn'lik birleştirme penceresi dolarsa veritabanı yeniden yedekleniyordu. Geri dönüş aynı: sorunlu paket yalnız kendi klasörüne, o yedekten döner (veritabanı değişmez). Yedek alınamazsa ya da kapsam dışıysa her paket kendi yedeğine döner (eski davranış). Geçmiş satırlarındaki yedek kimliği ve yedeğin paket sürümleri doğru yazılır.

## 1.6.5
- Güvenlik: paket simgeleri ortak denetimli istekle (flx-brand `flx_safe_remote_get`) indirilir: katalogdan gelen adres iç ağa çözülüyorsa istek atılmaz.

## 1.6.4
- "Güncellemeleri kontrol et" yeni release'i hemen görür. Eskiden güncelleme sunucusu release listesini 5 dakika önbellekte tuttuğu için yeni sürüm çıktıktan sonra düğmeye kaç kez basılsa da ~5 dk görünmüyordu. Elle kontrol artık sunucuya `fresh` bilgisi gönderir; sunucu (updater 1.21.0+) GitHub'a koşullu istek atar (değişmediyse 304, kotadan düşmez). Sunucu en çok 15 sn'de bir sorar. Arka plan kontrolleri aynı kalır. Eski sunucular `fresh`'i yok sayar.

## 1.6.3
- Paketler ekranında sunucudan gelen metinler ("Google'da bulunun" kartı, "Son kontrol", sekme adları, güncelleme günlüğü satırları, tarihler) Türkçe panelde İngilizce kalıyordu: /graphql site dilinde çalışıyordu. Panel GraphQL istekleri artık oturumdaki kullanıcının dilinde yanıt verir.

## 1.6.2
- FluxWP hesabına bağlanırken site sahipliği kanıtı: fluxwp.com bağlantıyı onaylamadan önce siteye geri kanaldan sorar (`?rest_route=/flx-setup/v1/cloud/proof&state=…`); site yalnız kendi başlattığı isteğin PKCE challenge'ını verir. Başkası bu sitenin adresiyle bağlantı başlatıp siteyi kendi hesabına bağlayamaz. Bilinmeyen state 404 döner, yanıt önbelleğe alınmaz.

## 1.6.1
- Paket imzası doğrulaması açıldı: FluxWP release anahtarı (kid `62a6e76c0e412d9d`) gömülü. Resmi kaynaktan gelen paket imzasızsa ya da imza tutmazsa kurulmaz.

## 1.6.0
- Paket imzası (Ed25519): resmi güncelleme sunucusundan ve github.com/FluxWP'den gelen paketler, release'teki `<slug>.zip.sig` imzası gömülü public key'le doğrulanmadan kurulmaz. İmza slug + sürüm + zip sha256'ya bağlı; başka pakete ya da sürüme taşınamaz. Güncelleme sunucusu, onu yöneten panel ya da site anahtarı ele geçirilse bile imzasız zip kurulmaz.
- Resmi kaynaktan gelen kanonik olmayan paket adresi (http, başka yol, port, slug/sürüm uyuşmazlığı) reddedilir; sunucunun bildirdiği sürüm adresteki sürümle aynı olmalı (eski imzalı paketi yeni diye sunup geri indirme olmaz).
- Acil kapatma: wp-config.php'de `define( 'FLXU_SIGNATURES', 'off' );`. Anahtar listesi boşken doğrulama devrede değil.

## 1.5.5
- Paketler: "Otomatik güncelleme" sütununda çift çizilen anahtar düzeltildi; tek ortak anahtar (eski paket CSS'i kaldırıldı).

## 1.5.4
- Klasik ekranda olup React'te kaybolanlar geri geldi: Ayarlar'da FluxWP hesabı kartı (FluxWP ile giriş, yenile, bağlantıyı kes), bağlantı kutusunda "Bağlantıyı sına", "Anonim kullanım verisi" kartı (telemetri adresi, şimdi gönder, gönderilecek veri) ve diğer paketlerin kullanım seçenekleri (flxk_usage_options); Paketler'de "Google'da bulunun" kartı. Yeni GraphQL: flxSetupCloud, flxSetupTelemetry, flxSetupGoogleCards, flxSetupTelemetrySave, flxSetupGoogleCardDismiss.
- Telefon genişliğinde içerik ekranın dışına taşmıyor (grid sütunları minmax(0,1fr), arama ve süzgeç satırı alt alta).

## 1.5.3
- Ekran ortak FluxWP kabuğuna taşındı: başlık, simge, sekmeler, kenar boşlukları, en fazla genişlik ve güvenli alan (safe area) bütün Flux ekranlarında aynı. Sekmeler eski Flux Admin sekmeleri gibi alt çizgili; taşarsa sayfa değil sekme çubuğu kayar. Ortak modül paketi yenilendi.

## 1.5.2
- Toplu kurulum/güncellemeden sonra işlem kaydında **"Hatalıları tekrar dene"** düğmesi: yalnız başarısız adımlar aynı sırayla yeniden çalışır (klasik ekranda vardı).
- Güncelleme ayarları ilk ziyarette de spinner'sız açılır.

## 1.5.1
- FluxApp masaüstünde FluxWP Panel (Paketler, Güncelleme ayarları) gömülü wp-admin sayfası yerine uygulamanın kendi ekranlarıyla açılır: uygulama manifesti yalnız mobil içindir (`platforms: ["mobile"]`). Mobil davranış değişmedi.

## 1.5.0
- **Klasik görünüm kaldırıldı.** Paketler ve Ayarlar, Flux GraphQL çalıştığı sürece yalnız React ekranıyla açılır; "Klasik görünüm" bağlantısı ve görünüm değiştirme (`flxk_ui`) silindi. Flux GraphQL'i kuran paket Flux Setup olduğu için, Flux GraphQL yokken PHP sayfası yalnız kurtarma yolu olarak kalır ("Flux GraphQL'i kur" düğmesi ve açtığı kurulum adımları).
- React ekranı açılamazsa (bundle yüklenmedi) boş sayfa yerine "Bu ekran yüklenemedi" kutusu ve **Sayfayı yenile** düğmesi çıkar.

## 1.4.2
- Paketler ekranı anında açılır: paket listesi de sayfaya PHP'den hazır basılır, "Kontrol ediliyor…" beklenmez. Sayfa açılırken güncelleme sunucusuna gidilmez (menü rozeti dahil); önbellek bitmişse son bilinen liste gösterilir, güncelleme kontrolü arka planda sürer ve bitince listeyi yeniler (artık listeyi baştan yüklemez).
- "Güncellemeleri kontrol et" sunucuya bir kez sorar (önceden iki kez soruyordu, yavaş sunucuda süre ikiye katlanıyordu). Eksik ikonlar sayfa gönderildikten sonra iner.
- Tasarım: üstte tek satır (kontrol + belirgin "Tümünü güncelle"; güncelleme yoksa "Hepsi güncel ✓"), toplu işlemler yalnız seçim varken çıkan çubukta, "Klasik görünüm" bağlantısı kaldırıldı. Mobilde paketler kart olarak görünür, sekmeler kaydırılır, seçim çubuğu altta sabit. Koyu modda vurgu rengi Flux Admin'in koyu rengini izler.

## 1.4.1
- wp-admin ekranı Flux GraphQL ekran kabuğundan açılır: ilk veri PHP'de sayfaya basılır (yükleniyor göstergesi yok), menüden diğer Flux ekranlarına sayfa yenilenmeden geçilir. Ekranın parçaları sayfa başında birlikte iner (modulepreload).
- Ortak modül paketi yenilendi.

## 1.4.0
- GraphQL geçişi (Faz 1): Paketler ve Ayarlar ekranları Flux GraphQL ile çalışan ortak React ekranı (FluxWP uygulamasıyla aynı kod) oldu ve wp-admin'de varsayılan açılır. Klasik sayfanın tüm özellikleri var: bağlantı kartı, sekmeler + sayaçlar, arama, "Yalnız güncellemeler", kur/güncelle, toplu işlem, "Tümünü güncelle", sürüm değiştirme, otomatik güncelleme anahtarı, canlı adım günlüğü, ayrıntı penceresi, yedek şeridi, geçmiş + saklama süresi + yedek silme; Ayarlar'da bağlantı formu ve diğer kaynaklar. Başlıktaki "Klasik görünüm" bağlantısıyla klasik sayfa kullanılabilir (kullanıcı başına).
- Flux GraphQL kurulu değilken klasik sayfalar açılır ve "Flux GraphQL'i kur" düğmeli uyarı gösterilir; sistem kontrolü satırları değişmez.
- Kurulum sihirbazı adımlarını, güncelleme listesini, planı ve adım çalıştırmayı GraphQL ile yapar (Flux GraphQL yoksa admin-ajax); logo ortak yükleme ucuyla (`flx-setup/logo`).
- Servis katmanı (`includes/services`): klasik işleyiciler ve GraphQL aynı kodu çağırır, davranış aynı. Site anahtarı ve kaynak anahtarları GraphQL'den asla dönmez.
- Güncelleme sunucusu protokolü değişmedi. Gereken PHP 8.1. Yeni metinler Türkçe + İngilizce.

## 1.3.0
- Flux GraphQL hazırlığı (GraphQL geçişi Faz 0): sistem kontrolünde "PHP sürümü" satırı (yeni FluxWP paketleri PHP 8.1+ ister) ve "Flux GraphQL" satırı (kurulu mu, çalışıyor mu, ayrı WPGraphQL çakışması var mı).
- Flux GraphQL isteyen bir paket etkinken Flux GraphQL kurulu ya da etkin değilse yönetim panelinde uyarı ve tek tıkla "Flux GraphQL'i kur" / "Etkinleştir" düğmesi. Paketler kendi ekranlarında aynı uyarıyı `flxk_graphql_notice( 'Paket adı' )` ile gösterebilir.
- Paket kataloğunda Flux GraphQL var; onu isteyen bir paket kurulurken ("Requires Plugins: flx-graphql") sihirbaz ve Paketler ekranı onu da kurar.
- Yeni metinler 10 dilde.

## 1.2.11
- "FluxWP ile giriş yap": Ayarlar'ın en üstünde FluxWP hesabı kartı. Düğmeye basılınca fluxwp.com'da giriş ya da kayıt ekranı açılır (Google ya da e-posta), ilk girişte temel bilgiler istenir, onaydan sonra bu sayfaya dönülür. Site güncelleme anahtarını ve planının paketlerini kendiliğinden alır; elle anahtar girmek gerekmez.
- Güvenlik: OAuth 2.1 + PKCE (doğrulayıcı yalnız bu sunucuda kalır, kod bir kez ve 10 dakika geçerli). 15 dakikalık imzalı erişim token'ı, 60 günlük ve her kullanımda yenilenen refresh token (şifreli saklanır, aynı anda tek yenileme).
- Kartta plan, setler, bağlı site sayısı ve abonelik bitişi; "Hesabı yönet", "Yenile", "Bağlantıyı kes". Bağlantı kesilince bu hesabın verdiği anahtar silinir, kurulu eklentiler çalışmaya devam eder. Sistem kontrolünde "FluxWP hesabı" satırı.
- Geliştirici: hesap sunucusu `FLX_CLOUD_URL` sabiti ya da `flxk_cloud_url` filtresiyle değişir (https; yerelde localhost). Ayarlar ekranına `flxu_settings_before` kancası.

## 1.2.10
- Ön ayarlar: preset'teki medya dosyası değişince (yeni logo, site simgesi, görsel) sitedeki ek de yenilenir. Ek aynı kalır (profil, site simgesi ve sayfalar bağlı kalır), dosya yeni adla yüklenir, önbellekler eskisini göstermez. Dosyası sitede elle değiştirilmiş medyaya dokunulmaz; geri al eski dosyaya döner.
- Ön ayar sürüm eşitlemesi artık medyayı da kapsar. Güncellemeden sonra bir kez tüm ön ayarlar medyaya bakılarak eşitlenir: eski logoda kalan siteler (Qurban Global) yeni logoyu alır.

## 1.2.9
- İkon önbelleği temizliği `GLOB_BRACE` kullanmıyor: Alpine/musl PHP'de (Docker worker, wordpress:cli) bu sabit tanımsız olduğu için `wp plugin install` fatal hata veriyordu.

## 1.2.8
- Ön ayarlar: profil değeri yer tutucu taşıyınca (ör. profil e-postası "bilgi@{domain}", ayar "{profile.email}") ikinci kat da çözülür. Önceden ayar "bilgi@{domain}" ile kıyaslandığı için sitedeki çözülmüş değer her uygulamadan sonra "Değişecek" görünüyordu (flxseo:email). Kendine dönen profil değerinde döngü yok (en çok 3 kat).

## 1.2.7
- Ortak onay/uyarı penceresinde (flx-brand 1.6.1) metinler bir kademe büyüdü: açıklama 16 px, başlık 17 px, bildirimler 14,5 px.

## 1.2.6
- Paketler: "Gerekli:" satırı olan paketlerde ad ile etiketler arasında oluşan boş satır kaldırıldı; satır yükseklikleri tutarlı.
- Çeviriler: güncellendikten sonra satır hep "Güncelleme var" kalıyordu. Kurulamayan çeviri artık "başarılı" sayılmaz, nedeni yazılır; güncellemeden hemen sonra yeniden kontrol edilir; sitede aynı ya da daha yeni tarihle kurulu çeviri (WordPress.org yine önerse de) gizlenir.
- İkonlar sitede önbelleğe alınır (uploads/flx-setup/icons): sunucunun imzalı adresi her kontrolde değiştiği için ikonlar her seferinde yeniden iniyor, yanıp sönüyor, bazen hiç gelmiyordu. Eldeki ikon kalır, yenisi gelince hemen değişir, inemezse eskisi gösterilir. "Güncellemeleri kontrol et" tabloyu yenilerken ikonlar yerinde kalır.

## 1.2.5
- Paket indirme hatası artık gerçek nedeni yazıyor: "Dosya indirilemedi." yerine HTTP kodu + sunucunun mesajı (ör. "HTTP 403: Invalid site key"), zaman aşımı, sunucuya ulaşılamadı, disk dolu, gelen dosya zip değil. Her durumda ne yapılacağı da yazar; ayrıntı debug.log'a da düşer.
- İndirmeden önce geçici klasör yazılabilir mi ve diskte en az 50 MB boş yer var mı bakılır.
- Geçici hatada (zaman aşımı, bağlantı, 408/425/429/5xx, yarım/bozuk dosya) 2 ve 5 sn bekleyip en fazla 3 kez denenir; PHP süre sınırına takılmamak için 25 sn'den sonra yeniden denenmez.
- Yalnız FluxWP kaynaklarından (güncelleme sunucusu / GitHub kaynağı) gelen indirmeler; WordPress.org ve diğerleri değişmedi.

## 1.2.4
- Tarayıcının onay/uyarı/giriş pencereleri (confirm, alert, prompt) yerine ortak FluxWP modalı (flx-brand flxDialog): yeni tarz, telefonda alttan açılır, koyu modla uyumlu. Silme gibi geri alınamaz işlemlerde kırmızı onay düğmesi.

## 1.2.3
- İçe aktarılan ön ayar klasörü Apache 2.2 ve 2.4'te web'den açılmaz.

## 1.2.2
- Paketler: devre dışı eklenti ve temalar artık hep listenin sonunda. Sıra: güncellemesi olanlar, etkinler, kurulu olmayanlar, devre dışılar.
- FluxWP dışındaki eklentilerin ikonları güncelleme olmasa da görünür (WordPress.org kaydı, yoksa eklentinin kendi klasöründeki ikon). İkonu bulunamayan eklentide adın baş harfiyle renkli kutu (filtre `flxu_wp_plugin_icon`).

## 1.2.1
- Paketler: ad altındaki kimlik (slug/dosya) kaldırıldı, yerine etiketler: FluxWP paketlerinde "FluxWP" + kategori (ör. İletişim), diğerlerinde gri "Genel" + Eklenti/Tema/Çeviri/Çekirdek.
- "Tür" sütunu kaldırıldı.
- Ada tıklayınca açılan pencerede teknik bilgiler (kimlik/dosya, tür, kategori, yazar, sürümler, kaynak); 3. parti eklenti ve temalarda da açıklama ve web sitesiyle.

## 1.2.0
- Paketler ekranı artık sitedeki her şeyi gösteriyor: FluxWP paketlerinin yanında 3. parti eklentiler, temalar, çeviriler ve WordPress çekirdeği. Güncellemesi olanlar en üstte.
- Sekmeler (Tümü / FluxWP / Eklentiler / Temalar / WordPress ve çeviriler) her sekmede satır ve güncelleme sayısıyla; canlı arama kutusu ve "Yalnız güncellemeler" süzgeci.
- 3. parti eklenti, tema ve çeviri güncellemeleri sayfadan çıkmadan tek tek, seçerek ya da "Tümünü güncelle" ile yapılır (WordPress'in kendi yükleyicisi). Çekirdek güncellemesi WordPress'in kendi ekranında.
- "Güncellemeleri kontrol et" WordPress çekirdeği ve çevirileri de yeniler.
- 3. parti eklenti ve temalarda da seçim kutusu: toplu etkinleştir, devre dışı bırak, kaldır.
- Yeni "Otomatik güncelleme" sütunu: her eklenti/temada aç/kapa düğmesi (WordPress'in kendi ayarı) ve toplu "Otomatik güncellemeyi aç/kapat". FluxWP paketlerinde genel ayar açıksa kilitli "Açık".
- 3. parti güncellemeler de FluxWP paketleriyle aynı korumadan geçer: Flux Backup yedeği, geçmiş kaydı, güncelleme sonrası site kontrolü ve bozulursa yedekten geri dönüş (filtre flxu_guard_third_party).
- Hata satırda ve en üstteki kayıtta görünür; satırda "Yeniden dene", kayıt başlığında "Hatalıları tekrar dene".

## 1.1.12
- Paketler ekranında "18güncellemeleri mevcut" yerine "18 güncelleme mevcut"; yedek/paket sayısı metinleri doğal Türkçe tekil ("%d paket etkinleştirildi", "%d yedek silindi").
- Çevirilerde yer tutucuların (%s, %d, {ad}) yanında silinmiş boşluklar geri geldi (TR, DE, ES, FR, PT, RU, AR); .po/.mo/.l10n.php/JSON paketleri güncellendi.

## 1.1.11
- Add per-row selection and top/bottom apply controls to preset, migration and patch previews. Select normal changes or explicitly overwrite protected values in separate groups.
- Execute only submitted targets, reject empty/stale selections and missing unchecked dependencies, and keep partial migrations/patches pending. Existing API callers retain their full-apply behaviour.

## 1.1.10
- Remove legacy translation response framing from source IDs and all language packs; headings no longer display literal newline escapes.
- Preserve singular/plural message boundaries and printf arguments in English source IDs and all native language packs; prevent count labels from breaking populated screens.
- Refresh current English and Turkish product screenshots and browser walkthroughs, including mobile and dark views.
- Use GitHub catalog descriptions, SVG icons, galleries and publisher links through the updater mirror exclusively; preserve regional locales and remove bundled preview fallbacks.
- Repair the connected-package count plural message to keep source settings available.


## 1.1.9
- Open a simple accessible package preview from the package name or icon, with a short localized description, example screenshots and a publisher website link. Preserve installation/update controls.
- Reuse catalog metadata, with bundled public-package introductions and existing documentation images as fallback; private packages do not inherit public marketing links.

## 1.1.8
- Add native WordPress language packs for German, Spanish, French, Brazilian Portuguese, Japanese, Simplified Chinese, Arabic and Russian. English-keyed JSON catalogs preserve legacy gettext compatibility; no Flux Lang dependency.

## 1.1.7
- Kurulum sihirbazı "Başlayalım"dan sonra önce yüklü uygulamaların bekleyen güncellemelerini yapar; güncellemeler bitmeden kuruluma geçilmez. FluxWP Panel'in kendisi güncellenecekse önce o güncellenir, sihirbaz yeni sürümle yeniden açılır ve kalan uygulamalar onunla güncellenir. Hata olursa nedeni yazılır; "Tekrar dene" ve Paketler ekranına gitme seçeneği çıkar.

## 1.1.6
- Paketler: güncelleme sunucusundaki ikon açılmazsa kırık görsel yerine standart eklenti/tema ikonu görünür.

## 1.1.5
- Kurulum sihirbazının eklenti ekranları güncelleme sunucusundan gelir (updater 1.13.0+): kategoriler ve sırası (TR/EN ad ve açıklama), her paketin kategorisi, sırası, "önerilen" işareti ve kısa açıklaması. Sunucu kategori vermezse tek bir "Eklentiler" ekranı gösterilir.
- Sunucunun private dediği paketler sihirbazda hiç görünmez (QR Menü, TV Remote, Staff gibi adlar artık elle yazılmaz).
- Paket ikonları ve sihirbaz önizlemeleri FluxWP Panel'e gömülü değil: ikon paketin kendi zip'inden (assets/icon.svg, icon-pastel.svg), önizleme paketin deposundaki docs/wizard-tr.jpg / wizard-en.jpg dosyasından; sunucu bunları sürüm başına önbelleğe alıp imzalı adresten verir. Sunucu vermezse kurulu paketin kendi ikonu, o da yoksa FluxWP Panel logosu. Açılmayan önizleme yerine ikonlu yer tutucu çıkar.
- Yerleşik ikonlar (assets/icons), önizlemeler (assets/onboarding/thumbs), tanıtım metinleri ve `flxk_onboarding_intro` filtresi kaldırıldı. Eklenti 1.8 MB küçüldü.

## 1.1.4
- Kurulum sihirbazından yalnız özel depoda dağıtılan bir paketin tanıtım metni, ikonu ve ekran görüntüsü kaldırıldı. Böyle paketler katalogda varsa adlarıyla ve kendi ikonlarıyla listelenmeye devam eder.

## 1.1.3
- Kurulum sihirbazı, Diğer ekranı: Flux AI Chatbot kendi ikonuyla görünür (ikonlar pakete eklenmişti ama sürüm artmadığı için sitelere gitmemişti; genel FluxWP Panel ikonu çıkıyordu).
- Flux CRM, Flux AI Chatbot, Flux Wiki ve Flux reCAPTCHA kartlarına ekran görüntüsü ve kısa açıklama (TR + EN) eklendi; önizleme alanı artık boş gri değil.
- Ekran görüntüsü olmayan kartta ikon önizleme alanının sol üst köşesine yapışıyordu; artık ortada.
- Kategori ekranında 8'den çok kart olunca alt satırlar üsttekilerin üstüne biniyordu; artık satırlar tam boy, alan kendi içinde kayar.

## 1.1.2
- Güncelleme denetimi site adresini kullanım verisi izninden bağımsız gönderir (zorunlu kayıt, zorunlu çerez gibi). Sunucu (updater 1.10.2) yalnız adresi ve IP'den bulunan ülkeyi tutar, IP saklamaz. WordPress/PHP sürümü, saat dilimi ve dil yine yalnız izinle. Ayarlar ve sihirbaz metinleri buna göre.

## 1.1.1
- Eksik çeviriler eklendi. Arayüz WordPress dilini izler: Türkçe sitede Türkçe, İngilizce sitede (en_US ve en_GB gibi) İngilizce metin gelir.

## 1.1.0
- Uygulama: paketler, kurulum sihirbazı, ön ayarlar ve güncelleme ayarları web görünümünde açılır.

## 1.0.24
- Paketler: üstteki "Bitene kadar bu sayfadan ayrılmayın" şeridinde kapatma (X) düğmesi. İşlem bitince şerit artık 4 saniyede kaybolmaz; en az bir paket değiştiyse "Son değişiklikleri görmek için sayfayı yeniden başlatın." yazısı ve **Yeniden başlat** düğmesi çıkar (sayfayı yeniler), X'e basılana kadar kalır. Hiçbir şey değişmediyse şerit 6 saniyede kapanır.
- Paketler sayfası açılınca güncellemeler kendiliğinden kontrol edilir (butona basmaya gerek yok, buton yine duruyor). Son kontrol 2 dakikadan yeniyse ya da sunucu bekleme süresi bildirdiyse istek atılmaz; süre `flxk_auto_check_after` filtresiyle değişir, 0 kapatır.

## 1.0.23
- Ön ayar migration'ı `"requires": {"plugins": [...]}` bildirebilir. Eksik eklenti FluxWP Panel'in paket kurucusuyla kurulur ve etkinleştirilir; migration o zamana kadar bekler, "uygulandı" sayılmaz. Önceden eklenti yoksa içerik sessizce atlanıp migration bitmiş sayılıyordu (ör. Flux Wiki kurulu olmayan sitede wiki sayfaları hiç gelmiyordu). Kurma denemesi saatte bir.
- Ön ayar kartında "Eksik: …" uyarısının yanında **Eksik eklentileri kur ve etkinleştir** düğmesi.

## 1.0.22
- Metinler: MCP sunucusu artık Flux AI & MCP eklentisinde; "Flux SEO & MCP" ve "Flux AI ›" adresleri "Flux AI & MCP" oldu.

## 1.0.21
- MCP araç adları önek aldı: `preset_*` → `flxk_preset_*`. Eski adlar alias olarak çalışır (Flux AI 0.8.0+).

## 1.0.20
- Anonim kullanım verisine ülke kodu eklendi (`cc`, ör. `TR`): WooCommerce mağaza adresi girilmişse mağaza ülkesi, yoksa Ayarlar › Genel saat dilimi. IP'ye bakılmaz, IP gönderilmez. Telemetri merkezi siteleri ülkeye göre gruplar.

## 1.0.19
- Paketler: kurulum/güncelleme başlayınca ekranın üstünde, sayfa kaydırılsa da yerinde duran koyu bir şerit çıkar: "Bitene kadar bu sayfadan ayrılmayın", o anki adım (ör. "Flux CRM kuruluyor…"), sayı (3 / 6) ve ilerleme çubuğu. İşlem bitince sonucu ("Bitti: 6 başarılı, 0 hatalı.") 4 saniye gösterip kapanır. Önceden uyarı yalnız kayıt kutusunun başlığındaydı, aşağı kaydırınca görünmüyordu.
- Eski Flux Updater (`flx-updater`) paket listesinde, sihirbazda ve güncellemelerde artık görünmez: FluxWP Panel'e katıldığı için güncelleme sunucusu eski release'lerini listelese de katalogdan çıkarılır. Liste `flxk_retired_slugs` filtresiyle genişletilir.

## 1.0.18
- Tarih ve "… önce" metinleri artık kullanıcının dilinde, tek ortak yardımcıdan (FluxWP `flx_date` / `flx_time_ago`, flx-brand 1.1.0): "31 minutes önce", "August 10" gibi Türkçe/İngilizce karışımı kalmadı; çekirdek dil paketi inmemiş olsa da TR ve EN ay/gün adları doğru.

## 1.0.17
- Güncelleme sunucusu isteği geri çevirdiğinde nedeni artık açıkça yazılıyor (sunucu 1.10+ hata gövdesindeki `code`): **Dağıtım durduruldu** (`paused`, 503), **Bölge engeli** (`region_blocked`, 403), **Site anahtarı gerekli** (`public_disabled`, 401), **Site anahtarı pasif** (`key_disabled`, 403). Önceden bunlar "Site anahtarı geçersiz" ya da "beklenmeyen yanıt (HTTP 503)" görünüyordu.
- Durdurma ve diğer engellerde site sunucuyu sıkıştırmaz: 503/429'da `Retry-After` süresine (1 dk–1 gün), diğer engellerde 1 saate kadar otomatik kontrol yapılmaz, son iyi katalog kullanılır. Sonraki deneme zamanı mesajda yazar. "Bağlantıyı test et" / "Güncellemeleri kontrol et" beklemeden sorar.
- Dağıtım durdurulduğunda kart, eklenti satırı ve Sistem Kontrolü sarı (uyarı) gösterir; diğer engeller kırmızı kalır.
- Resmi sunucu (updater.fluxwp.com) engel mesajlarının sonunda "Destek ve öneri: info@fluxwp.com" yazar. Başka sunucularda adres gösterilmez; `flxk_support_email` filtresiyle değiştirilir.

## 1.0.16
- Açık tema: cihaz koyu moddayken admin açık olsa bile ön ayar kartları koyu görünmüyor; Flux Setup renkleri (kart, rozet, uyarı, fark durumları, paket listesi) Flux Admin değişkenlerinden. Koyu tema: paket listesinde seçili satır artık beyazlaşmıyor. Kurulum sihirbazı: soluk metinler daha okunur.

## 1.0.15
- Eski Flux Updater adı arayüzden kalktı: kaynak etiketi, atlananlar notu ve sunucu adresi açıklaması artık "FluxWP Panel" / "FluxWP güncelleme sunucusu" der. Sihirbaz gizli listesinden `flx-updater` çıktı.
- Eski flx-updater hâlâ etkin olan sitelerde davranış aynı: FluxWP Panel onu otomatik kapatır, ayarları (`flxu_*`) korur, "Eklentiler ekranından silebilirsiniz" notu gösterir.

## 1.0.13
- Ön ayar güncellenince ayarlar da güncellenir: `version` değişince profil, WordPress ve eklenti ayarları siteyle eşitlenir. Ön ayarın yazdığı ve sizin değiştirmediğiniz değerler yenilenir, yeni alanlar eklenir, elle değiştirdikleriniz korunur. Geçmişte "Eşitleme" kaydı, geri alınabilir. Kapatmak: `flxk_auto_sync` filtresi.
- Ön ayar bir ayarın yalnız bildirdiği alanlarını değiştirir. Önceden tema ayarına `site_mod` yazmak, temanın sanitize'ı yüzünden çerez banner'ını kapatıyordu ("İlk ziyarette çerez banner'ını göster" kapalı kalıyordu). Motor artık bildirilmeyen alanları yazdıktan sonra eski haline getirir (`flxk_option_guard`).
- Ortak ayar şeması: eklentiler ve tema `flx_settings_schema` filtresiyle ayar alanlarını (tür, varsayılan, açıklama) tanımlar. AI `preset_schema` çıktısında `settings` olarak görür, önizleme şemada olmayan alanı uyarır.
- Ön ayar sürümü durumda metin olarak saklanır (önceden "0.1.10" sayıya çevrilip 0 oluyordu).

## 1.0.12
- Google önerileri (isteğe bağlı, Site Kit tarzı kart): Başlangıç, Sistem Kontrolü ve Paketler ekranının üstünde **Google'da bulunun** kartı Google Site Kit'i önerir. **Gerekli değil** kartı site genelinde kapatır; **Google Site Kit'i kur** wordpress.org'dan kurar, etkinleştirir ve Site Kit'in kendi kurulum ekranına yönlendirir. Google hesabını kullanıcı orada bağlar.
- Site Kit Google hesabına bağlanınca ve WooCommerce etkinse ikinci kart: **Ürünlerinizi Google'da gösterin** (Google for WooCommerce, `google-listings-and-ads`). Kurulunca WooCommerce › Google ekranına gider.
- Kapatılan kartlar `flxk_google_cards` seçeneğinde; kartlar aynı adlı filtreyle değiştirilir ya da yenileri eklenir.

## 1.0.11
- Anonim kullanım verisi (telemetri). Yalnız "Ürünü geliştirmemize yardımcı olun" kutusu işaretliyse (`flxk_telemetry` = `'1'`, varsayılan kapalı) çalışır. Günde en fazla bir kez telemetri adresine gönderilir (varsayılan `https://fluxwp.com/wp-json/flxan/v1/telemetry`, Flux Analytics telemetri merkezi): rastgele kurulum kimliği (güncelleme anahtarıyla ilişkisiz), WordPress sürümü, PHP ana sürümü, site dili, etkin FluxWP eklentileri ve teması (sürümleriyle), FluxWP dosyalarından gelen PHP hata/uyarıları (tür, temizlenmiş mesaj, göreli dosya, satır, tekrar sayısı), kurulum sihirbazında hangi adıma kadar gelindiği, seçilen ve bırakılan kartlar, ön ayar ve renk stili, bitirildi/atlandı ve yaklaşık süre (sihirbaz verisi tarayıcıda tutulur, siteye yalnız kutu işaretliyse kaydedilir).
- Gönderilmez: site adresi, IP, kullanıcı, e-posta, içerik, FluxWP dışı eklentiler, güncelleme anahtarı. İstek WordPress'in site adresini içeren User-Agent'ını ve anahtar başlığını taşımaz. Mesajlardan sunucu yolları, alan adı, URL, e-posta ve IP temizlenir.
- FluxWP Panel › Ayarlar'da **Anonim kullanım verisi** kartı: durum, son gönderim, telemetri adresi (boşsa FluxWP; başka bir Flux Analytics sitesini merkez yapmak için), gönderilecek verinin önizlemesi ve Şimdi gönder.
- Kutu kapatılınca zamanlama, bekleyen hatalar ve rastgele kimlik silinir. Filtreler `flxk_telemetry_enabled`, `flxk_telemetry_url`, `flxk_telemetry_payload`; önizleme `FLXK_Telemetry::payload( false )`.

## 1.0.10
- Paketler (telefon): logosu olmayan pakette yer tutucu simge metnin üstüne binmiyordu; artık logo kutusunun yerinde.
- Ön ayar paketlerinin kendi logoları: Yeşil Türkiye Preset (ağaçlar, yeşil), Hayır Kapısı Preset (açık kapı, turuncu), FluxWP Site Preset (sayfa şablonu, mor).

## 1.0.8
- Kurulum sihirbazının ilk ekranında yasal onay: **Kullanım Şartları ve Gizlilik Politikası'nı kabul ediyorum; KVKK Aydınlatma Metni'ni okudum** (fluxwp.com linkleri, panel diline göre EN ya da /tr/). İşaretlenmeden "Başlayalım" açılmaz; "Kendim kurarım" yine çalışır.
- İsteğe bağlı **Ürünü geliştirmemize yardımcı olun (kullanım verisi gönder)** kutusu, varsayılan kapalı. FluxWP Panel › Ayarlar'dan açılır ya da geri alınır.
- İzin yokken güncelleme denetimi yalnız paketleri, FluxWP Panel sürümünü ve kurulum kimliğini gönderir: site adresi, WordPress/PHP sürümü, saat dilimi ve dil gitmez; FluxWP sunucularına giden isteklerde site adresli User-Agent kaldırılır. Sunucu tarafı: updater 1.9.6.

## 1.0.7
- Kurulum sihirbazı "Neyle başlayalım?": FluxWP teması kartı yerine **Yönetim teması** (Flux Admin) kartı. Mağaza/Dernek seçiminden bağımsız seçilir; Flux Admin artık Yönetim kategori ekranında tekrar listelenmez.
- FluxWP teması kart olmadan her kurulumda gelir (ön ayar, renk ve sayfalar ona bağlı).

## 1.0.6
- Görünen ad **FluxWP Panel** oldu (eklenti başlığı, yönetim menüsü, sihirbaz, bildirimler). Slug `flx-setup`, ayarlar ve güncelleme adresi aynı kalır.

## 1.0.5
- Paketler ekranı telefonda kart düzeninde: logo, ad, sürüm ve durum tek satırda; tablo başlığı, tür sütunu, slug ve çıkış tarihi gizli. Araç çubuğu düğmeleri yan yana, toplu işlem tam satır.
- Güncelleme ayarları › Diğer kaynaklar tablosu telefonda kart düzeninde.

## 1.0.4
- Düzeltme: sihirbaz ve paket ekranı eklentileri sessiz etkinleştiriyordu; paketlerin etkinleştirme kancaları (tablolar, varsayılan ayarlar) çalışmıyordu. Artık normal etkinleştirme yapılır.
- Bir kerelik onarım: güncellemeden sonra yönetim paneli ilk açılışta etkin Flux paketlerinin etkinleştirme kancalarını bir kez çalıştırır (ör. eksik Flux Forms tabloları oluşur). Filtre `flxk_repair_plugin`.

## 1.0.3
- Flux QR Menu (özel paket) kurulum sihirbazında listelenmez. Gizlenecek paketler için filtre `flxk_onboarding_hidden`.

## 1.0.2
- Kurulum ekranında sol liste ve sağdaki çark dikeyde ortada.

## 1.0.1
- "Neyle başlayalım?" ekranına **Dernek ve bağış** kartı (Flux Donate + Flux Certificates) ve sade bir illüstrasyon. Mağaza ile Dernek tema gibi tek seçimli: biri seçilince diğeri kalkar.
- Eklentiler kategorilere ayrıldı (Yönetim, İletişim, Büyüme, Yapay zekâ, Sistem); her kategori ayrı ekran, kare kartlar, tam açıklama. Filtre `flxk_onboarding_groups`; `flxk_onboarding_core` artık kart listesi alır.
- Görünüm adımı sekmeli: Kimlik (site adı, slogan, logo yükleme), Ön ayar, Renk (her stil küçük site önizlemesiyle), Sayfalar (Blog, Hakkımızda, İletişim, SSS; filtre `flxk_onboarding_pages`). Sağdaki önizleme sabit; logo, menü, bağış/ürün kartları ve blog bölümü seçime göre değişir. Devam ve Geri önce sekmeler arasında gezer.
- Kurulumda logo temanın logosu ve site simgesi olur, seçilen sayfalar açılır (Blog yazılar sayfası olur), slogan kaydedilir.
- Kurulum ekranı: "Siteniz sizin için hazırlanıyor" başlığı görünür; koyu konsol yerine açık renkli, yarı boy dönen çark ve sade satırlar. Kurulum sırası yan yana küçük kartlar; kurulanlar açık yeşil.
- Atla penceresi artık tam opak.
## 1.0.0
- Flux Updater ile birleşti: tek eklenti **Flux Setup** (slug `flx-setup`). Paket listesi, güncellemeler, sürüm değiştirme, güncelleme öncesi yedek ve geri alma Flux Updater 1.7.2'den aynen geldi; sınıflar `FLXU_*`, ayarlar `flxu_*` aynı kaldı.
- Sol menüde tek **Setup** öğesi: Paketler, Kurulum sihirbazı, Ön ayarlar, Ayarlar. Eski `page=flx-updater` / `flx-updater-ayarlar` adresleri yeni sayfalara yönlenir.
- Kurulum sihirbazı: etkinleştirmeden sonra bir kez açılır, atlanabilir. Sunum düzeni: her adım tek yatay ekrana sığar, sayfa kaymaz, adımlar yana kayar; zemin yumuşak renkli, kartlar buzlu cam. Adımlar: tanıtım › tema ve mağaza › eklenti kartları (ekran görüntüsü + tek satır) › ön ayar, renk stili ve site adı (canlı önizleme) › kurulum (paket başına satır, konsol kaydı, ilerleme) › bitti ekranı ve sonraki adımlar. Hatalı adımlar sonda listelenir.
- "Neyle başlayalım?" adımı: FluxWP teması ve Flux Commerce ayrı ekranda, ikisi de önerilen; altta "Seçmeden devam et". Tema seçilmezse renk stilleri ve tema ön ayarı gösterilmez. Filtreler `flxk_onboarding_intro`, `flxk_onboarding_core`, `flxk_onboarding_presets`, `flxk_onboarding_cap`.
- Flux Updater kuruluysa Flux Setup etkinleşince eski eklenti kapatılır, ayarları korunur; ikisi aynı anda yüklenmez.
- Geist yazı tipi (OFL) eklentiyle gelir, dışarıdan yazı tipi yüklenmez.

## 0.2.4
- Ara bilgi metinleri Flux Admin tonunu izliyor.

## 0.2.3
- FluxWP imzası: Flux ekranlarının alt satırında küçük FluxWP logosu ve fluxwp.com bağlantısı. Ortak modül `includes/flx-brand` (kaynak FluxWP/fluxwp `tools/brand`); kurulu Flux paketlerinden en yeni sürümü bir kez yüklenir, `flx_brand_show` filtresiyle gizlenir.

## 0.2.2
- Yeni logo (FluxWP ikon seti, grup rengi). `assets/icon-pastel.svg` Flux Admin › Görünüm › Paket logoları Pastel iken kullanılır.

## 0.2.1
- Kurum profili renk örneği FluxWP indigo.

## 0.2.0
- Tema `flx-setup-panel` desteği verirse Ön ayarlar ekranı Tema Ayarları içinde açılır; ayrı menü kalkar, eski adres oraya yönlenir.
- Kurum profiline site simgesi (`icon`).
- Şablon/şablon parçası öğeleri `requires.theme` etkin temayla uyuşmazsa atlanır.

## 0.1.0
- İlk sürüm: ön ayar motoru (flx-preset/1).
- Ön ayar şablonu (preset.json): kurum profili, WordPress ayarları, eklenti ayarları (derin birleşme, key'li listeler), global stil, şablonlar, şablon parçaları (header, footer), pattern'ler, sayfa/yazı/terim/menü/ürün içerikleri ve medya. Sayfa gövdesi blok markup'ı ya da JSON blok ağacı.
- Görünüm › Ön ayarlar: önizle (ne değişecek), uygula, yalnız boşları doldur, kaldır. Panelden elle değiştirilen değerlerin üzerine yazılmaz; istenirse satır satır zorla uygulanır.
- Migration'lar: ön ayar güncellemeleri tek tek Önizle / Uygula / Atla; `auto` olanlar kendiliğinden.
- Birden çok ön ayar aynı sitede (çakışmalar önizlemede).
- Geçmiş: her uygulama geri alınabilir; kaldırınca oluşturulan sayfalar taslağa alınır, silinmez.
- Kurum profili (`flx_profile()`): paketler ad, imza, WhatsApp, IBAN gibi bilgileri buradan okur.
- Bu siteden şablon çıkar (gizli alanlar hariç), JSON içe aktar.
- Flux AI sohbeti ve Flux MCP araçları: preset_schema, preset_list, preset_export, preset_patch_preview, preset_patch_apply, preset_revert, preset_history. Dış MCP'den gelen yamalar varsayılan olarak yönetici onayı bekler.
- Boş sitede ön ayar eklentisi etkinleşince kendiliğinden uygulanır.
