# Flux Tasks — Değişiklikler

## 3.0.0

- Sürüm numarası 3.0.0 oldu: bütün FluxWP eklentileri artık aynı numaradan devam ediyor. Ayarlar ve veriler aynen kalır.
- Eklentinin dosyaları her istekte değil, yalnız gerektiğinde yüklenir; panel ve site daha az bellek kullanır.

## 0.21.0

- Bütün ekranlar panelin yeni ortak parçalarına geçti: düğmeler, alanlar, onay kutuları, menüler, pencereler, sekmeler, kartlar ve bildirimler öteki Flux ekranlarıyla aynı görünür ve aynı davranır. İşleyiş, veriler ve yetkiler değişmedi.
- Görev penceresi masaüstünde pencere, telefonda tam ekran açılır; alanlar, alt görevler, dosyalar ve yorumlar daha düzenli durur.
- Menüler ve pencereler klavyeyle tam kullanılır: ok tuşları, Enter ve Esc çalışır, kapanınca odak geldiği düğmeye döner. Ekran okuyucular simge düğmelerin adını okur.
- Durum, öncelik ve etiket renkleri seçtiğiniz renkte kalır; üstlerindeki yazı ve onay işareti açık ve koyu temada her renkte okunur.
- Ekranın kendi açık / koyu seçimi panelden farklı olduğunda menüler, pencereler ve onay kutuları da ekranın seçimine uyar.
- Telefonda yan menü, alttan açılan menüler ve tarih seçici ekrana sığar; düğmeleri alt çubuğun altında kalmaz.
- Ayarlar kaydedilmeden başka bir panel sayfasına geçilirken uyarı çıkar.
- Düzeltildi: belge sayfası bağlantı hatası yüzünden açılamazsa hata yazısı artık belgenin içeriği olarak kaydedilmiyor.
- Düzeltildi: belgede seçili yazıya bağlantı eklerken Enter'a basmak seçili yazıyı silmiyor.
- Düzeltildi: durum türü seçiminde "Açık" yerine bazı dillerde "Light" (açık renk) yazıyordu; belge bilgisindeki "Son düzenleme" bazı dillerde çevrilmemişti.

## 0.20.6

- Ekran tam sayfa düzenini koruyarak sayfa yenilenmeden açılıyor (Flux GraphQL 0.10.0 gerekir).
- Etiket ve durum yazıları seçilen her renkte okunur.
- Ekranlar panelin renklerini birebir kullanıyor: düğme, menü, sekme ve satırların üzerinde, basılı, seçili ve odak halleri her yerde aynı. Koyu temada kart ve alanlar çevresiyle aynı tonda; telefonda açılır menüler alttan tam genişlikte açılır.
- Sayfalar daha az iş yükler: ayarlar tek sorguda okunur, eklentinin dosyaları her açılışta yeniden taranmaz, ekranın verisi yalnız gereken GraphQL şemasıyla hazırlanır (Flux GraphQL 0.10.0 ile).

## 0.20.5

- Tarayıcıya gönderilen statik dosyalar artık ortak /assets/ dizininde içerik değişene kadar sabit kalan adlarla yayımlanır. Eski dosya adreslerini kullanan sayfa ve CDN önbelleklerini güncellemeden sonra temizleyin.

## 0.20.4
- **Güncelleme sırasında ekran çökmez** (Ahmet): site bakımdayken (eklenti güncellemesi) GraphQL'in 503 cevabı artık veri sanılmıyor; ekran "Bu ekran yüklenemedi" diye komple düşmüyor. Okuma ~2,5 dakika kendiliğinden tekrar denenir; bu sırada ekranın üstünde "Site şu an yanıt vermiyor, yeniden deneniyor…" çubuğu görünür, ekran kullanılabilir kalır. Denemeler biterse çubukta "Tekrar dene" düğmesi olur ve arka planda 20 sn'de bir denenmeye devam eder.
- Bir ekran yine de hata verirse "Tekrar dene" ile sayfayı yenilemeden yeniden açılır; site bakımdan çıkınca kendiliğinden geri gelir.

## 0.20.3
- Yönetim ekranları için dil katalogları güncellendi.


## 0.20.2
- Uyarı rozetlerinin (sekme güncelleme sayacı, yavaş istek işareti) içindeki yazı beyaz; koyu modda rozet zemini daha koyu amber. Ortak modül paketi yenilendi.

## 0.20.1
- Panel yüzeyleri (düğme, etiket, kenarlık) krem yerine nötr gri; ortak modül paketi yenilendi.

## 0.20.0
- Pano > Aylık yüklemeler grafiği ortak etkileşimli grafiğe geçti (ipucu, koyu/açık tema). Ortak modül paketi yenilendi.

## 0.19.0
- Canlı akış (Docker siteler, Flux Realtime): görev, yorum, liste yapısı ya da bildirim değişince açık Flux Tasks ekranı hemen eşitlenir (`tasks.changed` sinyali, `flxg_use` olanlara; içerik taşımaz, yetki yine listelere göre sunucuda uygulanır). Bağlıyken eşitleme 120 sn güvenlik ağına iner, bağlantı koparsa ayardaki aralığa döner. Flux Realtime yoksa hiçbir şey değişmez.

## 0.18.1
- Dokümanda "Yapay zekâ" düğmesi (ve seçili metindeki balon, "/" menüsü) artık açılıyor: istem kutusu + Gönder, hazır işlemler ve sonuç önizlemesi görünür. Panel önceden ekranın stil alanının dışına ekleniyordu, bu yüzden basınca hiçbir şey görünmüyordu. Görsel yeniden boyutlandırma ipucu ve dosya üstü düğmesi de aynı sebeple düzeltildi.
- Flux AI kurulu değilse ya da anahtar/model yoksa düğme sessiz kalmaz: nedenini söyleyen bir pencere açılır.
- Profilden seçilen dil artık Flux Tasks'ın sunucu tarafı metinlerine (hata mesajları vb.) de uygulanır; önceden REST/GraphQL istekleri site dilini kullanıyordu.
## 0.18.0
- Doküman sayfa ağacında sayfayı basılı tutup (fare: çekerek, dokunmatik: uzun basarak) sürükleyince sırası değişir, başka bir sayfanın altına alt sayfa olarak taşınır ya da üst düzeye çıkar. Bırakma yeri sürüklerken görünür: satırın üst/alt kenarında çizgi (kardeş olur; alt kenarda yatay konum üst düzeyleri seçer), ortasında çerçeve (alt sayfa olur). Başlık bağlantısından da sürüklenir (önceden yalnız boşluktan başlıyordu).
- Kilitli sayfa taşınmaz, kilitli sayfanın içine bırakılmaz; sunucu da aynısını doğrular (423). Kaydedilemezse ağaç sunucudaki haline döner.
- Tarayıcının ileri/geri tuşu artık doküman sayfaları, listeler ve görev ekranları arasında gezer (önceden her geçiş geçmişin yerini değiştirdiği için geri tuşu siteden çıkıyordu). Her doküman sayfasının kendi adresi vardır; yenilemede aynı sayfa açılır. Dokümanın ilk sayfasına otomatik yönlendirme geçmişe eklenmez.
## 0.17.0
- Dokümanlarda görsel genişliği artık görselin kenarındaki tutamaçtan sürüklenerek ayarlanır (fare ve dokunmatik); sürüklerken genişlik px olarak görünür, tam genişliğe ulaşınca tam genişlik olur. Hazır Küçük / Orta / Tam genişlik seçenekleri menüde durur.
- Görsele tıklayınca açılan menüde Sola / Ortaya / Sağa hizalama. Sağa yaslı görselin tutamacı sol kenardadır.
- Genişliği verilmiş görseller satır içi akar: sığdığı kadar yan yana durur, sığmayanlar alt satıra iner. Ortalı ve sağa yaslı görseller kendi satırında durur.
- Tablo hücrelerine görsel eklenebilir: hücredeyken yüklenen / yapıştırılan / bırakılan görsel hücrenin içine girer; var olan görsel sürüklenip hücreye (ya da başka bir yere) bırakılabilir.
- Genişlik ve hizalama kaydedilir (`img width`, `figure data-align`); okuma görünümünde, yazdırmada ve mobilde korunur, dar ekranda görsel sığacak şekilde küçülür.

## 0.16.4
- Liste görünümünün arka planı artık beyaz (önceden gri). Sabit sütun başlıkları da beyaz.

## 0.16.3
- Gantt: görev listesindeki Atanan hücresine tıklayınca kişi seçici açılır (önceden yalnız gösteriyordu).
- Gantt: Başlangıç ya da Bitiş hücresine tıklayınca tarih aralığı açılır kutusu gelir: üstte Başlangıç / Bitiş sekmeleri, altta ortak tarih seçici. Başlangıcı seçip Uygula deyince Bitiş sekmesine geçer, bitişi seçince ikisi birlikte kaydedilir. Bitiş başlangıçtan önce seçilemez.

## 0.16.2
- Gantt: satırın üstüne gelince soldaki görev listesinde zaman çizelgesinin çizgileri ve hafta sonu şeritleri artık görünmez; hover arka planı düz.

## 0.16.1
- Görevler ekranı çok daha hızlı açılır: ilk veri (yan menü, kullanıcılar, son açılan liste ya da "Benim görevlerim" ve görevleri) sayfayla birlikte gelir; açılışta sunucuya ayrıca istek gitmez. Yavaş sunucuda (her istek ~0,4 sn) görevlerin görünmesi 2,1 sn'den 0,7 sn'ye indi.
- Veri beklenirken (FluxApp, sayfa içi geçiş) üst bar ve sol menünün çerçevesi hemen çizilir; açılış verisi ile liste verisi aynı anda istenir (iki tur yerine bir).
- Ekran kodu küçüldü (629 KB → 393 KB): Türkçe ve İngilizce dışındaki diller yalnız o dilde açılınca yüklenir.
- Uzun listelerde ilk 60 satır hemen, kalanı bir kare sonra çizilir.

## 0.16.0
- Doküman sayfaları kenar çubuğunda sayfa adı tam genişlikte görünür; "+" ve "…" düğmeleri yalnız üzerine gelince (ya da seçili sayfada) çıkar. Uzun ad kesilmek yerine en çok iki satıra sarar.
- Kenar çubuğunu gizleme düğmesi "Doküman" başlığının yanında; üst çubuktaki düğme yalnız çubuk gizliyken (ve mobilde) görünür.
- Dokümanlarda "i" düğmesi: sağda Bilgi ve etkinlik paneli açılır; sayfayı kimin oluşturduğu, kim ne zaman düzenledi, yeniden adlandırdı ya da taşıdı listelenir (art arda düzenlemeler tek satırda birleşir). Yeni tablo `flxg_doc_activity` (şema 6); REST `GET doc-pages/{id}/activity`; sayfa satırı `created` ve `createdBy` taşır.

## 0.15.0
- Gantt görünümü (ClickUp tarzı): solda görev listesi, sağda zaman çizelgesi. Yeni görünüm menüsünde "Gantt"; yeni listelerde varsayılan dört görünümden biri.
- Çubuğu sürükleyince görev taşınır, uçlarından çekince başlangıç / bitiş değişir (saat kısmı korunur). Tarihsiz görevin satırında sürükleyerek ya da tıklayarak tarih verilir. Çubuğa tıklayınca görev açılır.
- Bağımlılıklar: çubuğun ucundaki noktayı başka bir göreve sürükleyince "bu bitmeden o başlamaz" bağı kurulur; oklarla çizilir, bekleyen görev erken başlıyorsa ok kırmızı ve kesik olur. Oka tıklayınca görevleri açma ve bağı kaldırma menüsü. Döngü sunucuda da reddedilir. İstenirse bir görev geç bitince onu bekleyen görevler otomatik ileri kayar.
- Ölçek: Gün / Hafta / Ay / Çeyrek; Bugün düğmesi, bugün çizgisi, hafta sonu gölgesi. Gruplama, sıralama ve filtreler diğer görünümlerle aynı; grup satırında grubun tarih aralığı ince çubukla görünür. Alt görevler açılır kapanır.
- Özelleştir (görünüm başına kaydedilir): çubuk rengi (durum, öncelik, liste, atanan, tek renk), çubukta görev adı (içinde, yanında, gizli), görev listesi sütunları (atanan, başlangıç, bitiş, süre, durum, öncelik, ilerleme), hafta sonu, bugün çizgisi, ilerleme dolgusu, alt görevler, tarihsiz görevler, bağımlılık okları, otomatik kaydırma. Görev listesi genişliği sürükleyerek ayarlanır, gizlenebilir.
- Görev etkinliğinde "bağımlılık ekledi / kaldırdı" satırları. REST'te görev satırı `deps` (bekledikleri görevler) taşır, `deps` ile güncellenir. Yeni tablo `flxg_deps` (şema 5).

## 0.14.0
- Liste görünümü daha sade ve kompakt: satır yüksekliği, hücre boşlukları ve grup araları azaldı, ince ayırıcı çizgiler; sütun başlığı tek satır olarak listenin en üstünde, ilk grubun üstünde durur ve kaydırınca yapışır.
- Durum gruplarının başlığında hover'da "…" menüsü ve "+" (görev ekle), tümünü seçen onay kutusu; satırın başında sürükleme tutamacı. Hover simgeleri metni itmez. Açık ve koyu temada.

## 0.13.1
- Dosya önizleme penceresi (PDF, görsel, video) WordPress yönetim çubuğunun altından başlar; sağ üstteki kapatma düğmesi çubuğun altında kalmaz.

## 0.13.0
- Klasik görünüm kaldırıldı: Görevler, Pano ve Ayarlar sayfaları yalnız React ekranıyla açılır (Flux GraphQL gerekir; yoksa sayfada uyarı çıkar). Profil sayfasındaki "Klasik görünüm" kartı ve kullanıcı başına görünüm tercihi gitti; eski klasik görev uygulaması dosyaları paketten çıkarıldı.

## 0.12.4
- Ortak modül paketi yenilendi: ekranın parçaları sayfa başında birlikte iner, giriş dosyası iki kez çalışmaz, ayar ekranlarında ilk karede yükleniyor göstergesi çıkmaz.

## 0.12.3
- Ekran yüklenemezse (eski önbellek, eksik parça, çalışma hatası) boş sayfa yerine "Bu ekran yüklenemedi" mesajı, sayfayı yenileme düğmesi ve klasik ekrana geçiş bağlantısı gösterilir.

## 0.12.2
- Acil düzeltme: 0.12.1'e güncelledikten sonra Flux Tasks sayfası boş açılıyordu (konsolda "Importing binding name '_t' is not found"). Gömülü paket parçaları ana dosyayı sürümsüz adresle içe aktarıyordu; tarayıcı ya da LiteSpeed'in önbellekteki eski flux-modules.js'i yeni parçalarla karışıyordu. İçe aktarma artık dosya özetini taşır, eski önbellek kullanılamaz.

## 0.12.1
- Gömülü React paketi (assets/flux) yeniden derlendi: 0.9.4'ten beri yapılan tüm yeni ekran düzeltmeleri (açık tema, doküman dosya kartları ve YouTube önizleme, yeni liste tasarımı ve satır içi ekleme, satır hover simgeleri, kompakt tarih seçici) siteye ancak bu sürümle ulaşır; önceki sürümlerde bu paket güncellenmemişti.
- Mobilde pano (Kanban): bir kartı basılı tutup sürükleyince kart gerçekten sürüklenir (önceden tarayıcı sayfayı kaydırıp sürüklemeyi iptal ediyordu). Kartı ekranın sağ ya da sol kenarında bekletince pano o yöne kayar, kart başka sütuna bırakılabilir. Sürüklerken sütun yapışması kapanır.

## 0.12.0
- Doküman yorumları: metin aralığı seçip ya da bir bloğun (dosya, görsel, tablo, liste) menüsünden yorum eklenir. Yorumlar sağdaki panelde belge sırasıyla görünür; yorumlanan metin vurgulanır, kenarda yorum sayısı çıkar. Kısayol Ctrl+Alt+M.
- Herkes (yorum yetkisi olan) bir konunun altına yanıt yazar. Yazan kendi yorumunu düzenler; yazan ya da proje yöneticisi siler. Yanıtı olan ilk yorum silinince "silindi" olarak kalır. Konular çözülür / yeniden açılır (Çözülmemiş / Çözülen sekmeleri). Metin değişip alıntı bulunamazsa konu "metin değişti" diye işaretlenir.
- Sayfa kilidi: düzenleyebilen biri sayfayı kilitler; kilitli sayfada üstte kimin kilitlediği yazar, yazmaya çalışınca "Kilidi aç" uyarısı çıkar. Kilit sunucuda da uygulanır (yöneticiler dahil, önce kilit açılır). Yorumlar kilitli sayfada da çalışır.
- Sayfa erişimi: "Erişim…" penceresinden sayfa yalnız seçilen kişilere (Görüntüler / Yorumcu / Düzenler) açılır; alt sayfalar da kısıtlanır. Proje yöneticileri her zaman erişir. Ağaçta kilit ve kısıt simgeleri görünür.
- GraphQL: flxTaskDocComments, flxTaskDocPage sorguları; flxTaskDocCommentCreate / Update / Delete ve flxTaskDocPageLock mutasyonları. Sayfa yetkisi AI araçlarında ve e-posta taslağında da uygulanır.

## 0.11.3
- Tarih seçici açılır kutusu kompakt: ekrana sığar (sağda takvim ve Uygula artık kesilmez), sol hızlı seçim paneli bej yerine temaya uygun gri (açık/koyu). Yalnız Tasks içinde; ortak bileşen değişmedi.

## 0.11.2
- Satır hover simgeleri (alt görev, etiket, yeniden adlandır) görev adının üstüne biner; görev adı sütunun tam genişliğini kullanır, metni daraltmaz.

## 0.11.1
- Satır içi görev eklemede liste seçici kalktı (görev bulunduğu listeye ya da varsayılan listeye eklenir).
- Doküman sayfası dar alanda (yan paneller açıkken) kağıdın dış boşluğu ve iç boşluğu azaldı; çok darda tam genişlik.
- Dar ekranda satır içi eklemede Vazgeç / Kaydet aynı satırda kalır.
- Liste satırının üstüne gelince hızlı düzenleme simgeleri çıkar: alt görev ekle, etiket, yeniden adlandır (kalem).
- Yeni görünümlerde Etiket varsayılan sütun değil; etiketler başlığın yanında görünür, istenirse Alanlar'dan sütun olarak eklenir.

## 0.11.0
- Liste görünümü (yeni ekran) daha sade: düz satırlar, hap biçimli araç çubuğu düğmeleri.
- Satır içi görev ekleme yenilendi: çerçevesiz ad alanı, atama / bitiş tarihi / öncelik / etiket simge düğmeleri, Vazgeç ve Kaydet ↵. Seçilen değerlerle görev oluşturulur; klasik ekran değişmedi.

## 0.10.0
- Dokümanda dosyalar kart olarak görünür: uzantı rozeti (PDF, ZIP, XLSX…), ad, üzerine gelince kenarlık. Düzenleme modunda karta gelince çıkan kalem simgesinden Önizle / İndir / Dosyayı kaldır menüsü açılır. Sürükle-bırak ve yapıştırma ile görsel ve dosya ekleme önceden de çalışıyordu.
- Dokümanda tek başına duran YouTube bağlantısı video kapaklı kart olarak görünür. Ayarlar > Dosyalar'daki "YouTube bağlantılarında önizleme görseli" ile kapatılır (varsayılan açık); kapalıyken bağlantı düz kalır. Kapak YouTube'dan yüklenir, kaydedilen içeriğe eklenmez.
- Önizleme penceresinde kapat, ok ve İndir düğmelerinin simgeleri her temada beyaz.
- Açık temada ana alan koyu kalıyordu (dış kabuk temayla eşleşmediğinde): Görevler ekranı artık kendi zemin rengini taşır.
- Dosya indirme dokümanda da istemciden geçer (nonce'suz bağlantı yok).

## 0.9.4
- Dokümana dosya ekleme düzeldi: yüklenen dosya "undefined" yerine adıyla görünür (yükleme yanıtı `{ file }` doğru okunuyor).
- Dokümandaki dosya ve görsellere tıklayınca nonce'suz adrese gidip `rest_cookie_invalid_nonce` hatası vermez; dosya istemciden alınıp önizleme penceresinde açılır.
- Ortak önizleme penceresi artık görselin yanında PDF, video, ses ve metin dosyalarını da açar; önizlenemeyen dosyada "Önizlenemedi" yazar ve İndir düğmesi çıkar. Görev eklerinde ve yorum dosyalarında da aynı pencere kullanılır.

## 0.9.3
- Tarih alanları ortak FluxWP tarih seçicisini kullanır: sitenin dilinde ay/gün adları, Pazartesi başlangıç, hızlı seçim listesi, yazılabilir tarih ve saat, Uygula düğmesi, açık/koyu, telefonda alttan açılan pencere. Tarayıcının kendi takvimi (İngilizce çıkan) kalktı.

## 0.9.2
- Onay kutuları ve radyolar ortak görünüme geçti (tarayıcının kendi kutusunu zorlayan kurallar kaldırıldı).

## 0.9.1
- Görevler, Pano ve Ayarlar ekranları Flux GraphQL ekran kabuğuyla kaydedilir (tam ekran düzeni; sayfa olarak açılır). Görünüm ve özellikler değişmedi.

## 0.9.0
- GraphQL: görev ekranı, görev ekleme/düzenleme/silme, takip, yorum ve okundu işaretleme Flux GraphQL üzerinden (`flxTask`, `flxTasks`, `flxTaskCreate/Update/Delete/Watch`, `flxTaskCommentCreate`, `flxTaskNotificationsRead`). Kayıtlı sorgular `graphql/persisted-queries.json`.
- Servis katmanı (`FLXG_Task_Service`): yetki kontrolü ve görev işlemleri tek yerde; REST ve GraphQL aynı kodu çağırır. REST yanıtları değişmedi.
- Yeni görünüm varsayılan: wp-admin'de Görevler, Kullanım panosu ve Ayarlar FluxApp ile aynı React ekranı tam ekran açar (Flux GraphQL kuruluysa). Klasik ekranın tüm özellikleri var: belgeler, pano, ayarlar, profil, proje/klasör/liste yönetimi, liste ayarları (durum, alan, erişim), sürükle-bırak, tema, yapay zekâ paneli, `n` ve `/` kısayolları. Görev ekranı GraphQL'i, pano toplu okuma ve belgeler REST'i kullanır.
- Klasik görünüm bir süre daha duruyor: Profil > Arayüz > Klasik görünüm; dönüş klasik profildeki "Yeni görünüme geç" ile.
- Belge düzenleyici iki ekranda aynı kod (`assets/js/docs.js`); React ekranının stili `app.css`'ten, sözlükleri bu eklentinin çevirilerinden üretilir (`tools/gen-react-css.py`, `tools/gen-react-i18n.py`).
- Çeviri: yeni metinler ve eksik "Yeni sohbet", "Tam ekranda aç", "Arayüz", "Sohbet başlatılamadı" 10 dilde.
- Gereksinim: PHP 8.1+, Flux GraphQL eklentisi.

## 0.8.22
- Yapay zekâ asistanı paneli artık Flux AI'ın ortak sohbeti (Flux AI 0.20.0+): dosya ve PDF ekleme, sesle yazma, araç adımları, onay kartları, model seçimi, düzenle/geri sar ve çalışma alanı ana sohbetle aynı. Sohbet hesabınızda kalır; "Yeni sohbet" ve "Tam ekranda aç" düğmeleri var. Telefonda tam ekran açılır.
- Dosyadan görev çıkarma: toplantı notu ya da PDF ekleyip "buradan görevleri oluştur" deyin. Asistan önce görevleri listeler, hedef liste belli değilse sorar, sonra her görev onay kartında ayrı gelir; istediklerinizi onaylayıp diğerlerini reddedersiniz. Onaylanmayan görev oluşturulmaz.
- Asistan bulunduğunuz listeyi, açık görevi ve belgeyi sayfa adresinden anlar ("bu liste", "bu görev").
- Flux AI kurulu değilse eski sade panel çalışır.

## 0.8.21
- Kişi adları profildeki Ad + Soyad'dan gelir (boşsa WordPress görünen adı). Kullanıcının adı değişince İşler'de de hemen yeni ad görünür; WordPress'in "Herkese açık görünen ad" alanını ayrıca değiştirmek gerekmez. Filtre `flxg_user_display_name`.

## 0.8.20
- Görev adı listede (masaüstü ve mobil) ve alt görev tablosunda artık tek satırda kesilmez: sarılır, en fazla 2 satır görünür, fazlası … ile kısalır.
- "Metni sar" seçeneği yeni görünümlerde varsayılan açık; diğer alanlar da en fazla 2 satır (önceden 3).
- Sol menü başlığında site logosu yerine İşler'in kendi simgesi, daha küçük (site logosu yönetim şeridinde zaten var).

## 0.8.19
- Tarayıcının onay/uyarı/giriş pencereleri (confirm, alert, prompt) yerine ortak FluxWP modalı (flx-brand flxDialog): yeni tarz, telefonda alttan açılır, koyu modla uyumlu. Silme gibi geri alınamaz işlemlerde kırmızı onay düğmesi.

## 0.8.18
- Görev API yanıtları ortak önbelleksiz başlıkları kullanır. Dosya indirme ve CDN işareti aynı kalır.

## 0.8.17
- Çevirilerde yer tutucuların (%s, %d, {ad}) yanında silinmiş boşluklar geri geldi (TR, DE, ES, FR, PT, RU, AR); .po/.mo/.l10n.php/JSON paketleri güncellendi.

## 0.8.16
- Flux Tasks no longer runs its own MCP server or key store. The tools register once on Flux AI & MCP through `flx_mcp_tools` under their `flxg_` names (the old unprefixed names stay as aliases) and the shared chat uses that same registration, so each tool appears once. Profile shows where to open that screen. The Tasks MCP switch is gone.

## 0.8.15
- An MCP key now signs in only inside the MCP route permission check (`/flx-tasks/v1/mcp`). Putting the namespace text on any other REST address no longer runs the request as that user. The "MCP enabled" check stays on that route.
- The key is no longer read from `?key=`. Send `Authorization: Bearer` or `X-MCP-Key`. Apache/LiteSpeed `REDIRECT_HTTP_AUTHORIZATION` is still read.

## 0.8.14
- Remove legacy translation response framing from source IDs and all language packs; headings no longer display literal newline escapes.
- Refresh current English and Turkish product screenshots and browser walkthroughs, including mobile and dark views.


## 0.8.13
- Add native WordPress language packs for German, Spanish, French, Brazilian Portuguese, Japanese, Simplified Chinese, Arabic and Russian. English-keyed JSON catalogs preserve legacy gettext compatibility; no Flux Lang dependency.

## 0.8.12
- Güvenlik (CodeQL): `h()` çocukları yalnız DOM düğümü ya da düz metin olarak eklenir.

## 0.8.11
- Eksik çeviriler eklendi. Arayüz WordPress dilini izler: Türkçe sitede Türkçe, İngilizce sitede (en_US ve en_GB gibi) İngilizce metin gelir.


## 0.8.10
- Güvenlik (CodeQL): dosya adresi yalnız sayısal dosya kimliğiyle kurulur (`Y.fileUrl`); DOM'dan okunan `data-file` değeri adrese ham girmez.
- Güvenlik: `h()` yardımcısında HTML yalnız açık `html` anahtarından girer; diğer öznitelik değerleri HTML olarak yorumlanmaz. Açıklama var mı kontrolü regex yerine DOMParser ile.

## 0.8.9
- Metinler: MCP sunucusu artık Flux AI & MCP eklentisinde; "Flux SEO & MCP" ve "Flux AI ›" adresleri "Flux AI & MCP" oldu.

## 0.8.8
- Tarih ve "… önce" metinleri artık kullanıcının dilinde, tek ortak yardımcıdan (FluxWP `flx_date` / `flx_time_ago`, flx-brand 1.1.0): "31 minutes önce", "August 10" gibi Türkçe/İngilizce karışımı kalmadı; çekirdek dil paketi inmemiş olsa da TR ve EN ay/gün adları doğru.

## 0.8.7
- Açık tema: soluk metinler (KPI alt yazıları, ayar grup başlıkları, yol ayırıcıları) ve uyarı rengi daha okunur. Koyu tema: koyu marka renginde etkin menü öğesi ve vurgu metinleri okunur. Site ikonu yoksa başlıkta Flux Tasks paket ikonu.

## 0.8.6
- Koyu modda yenilemede açık tema yanıp sönmesi giderildi: tema, uygulama kabı çizilir çizilmez (pages.js beklenmeden) uygulanır.

## 0.8.5
- Varsayılan vurgu rengi yeşil yerine Flux Admin / tema rengi (ayarlarda renk seçilmediyse).

## 0.8.4
- FluxWP imzası: Flux ekranlarının alt satırında küçük FluxWP logosu ve fluxwp.com bağlantısı. Ortak modül `includes/flx-brand` (kaynak FluxWP/fluxwp `tools/brand`); kurulu Flux paketlerinden en yeni sürümü bir kez yüklenir, `flx_brand_show` filtresiyle gizlenir.

## 0.8.3
- Yeni logo (FluxWP ikon seti, grup rengi). `assets/icon-pastel.svg` Flux Admin › Görünüm › Paket logoları Pastel iken kullanılır.

## 0.8.2
- Toplantı raporu: kararların ve gündem maddelerinin altındaki maddeler (iç içe tüm kademeler) artık raporda. Kararlar tablosunda her kararın altında girintili, işaretli satırlar (sorumlu, son tarih, durum); gündem maddesinin altında işaretli liste.

## 0.8.1
- Toplantı PDF raporu yeniden tasarlandı: logolu başlık, durum rozeti, bilgi kartları (tarih, proje, katılımcılar, etiketler, özel alanlar), özet kutuları (görüşülen gündem, karar, tamamlanan alt görev), numaralı gündem, rozetli karar tablosu, alt bilgi. Renkler projenin rengini alır, yazdırırken arka planlar korunur, tablo başlığı yeni sayfada tekrar eder.
- Raporda **Alt görevler** bölümü: alt görevler ve onların alt görevleri girintili; atananlar, bitiş tarihi, durum ve tamamlandı işareti.

## 0.8.0
- Flux App yerel ekranı: `flxapp_modules` ile `flxg-tasks` modülü (menü `flx-tasks`, yetki `flxg_use`). Uygulama Görevler menüsünü kendi ekranıyla açar.
- Yeni uçlar `flx-tasks/v1/app/*`: projeler (listeler ve açık görev sayıları), görevler (benim/bugün/geciken/proje, arama, sayfalama), görev ayrıntısı (açıklama, kontrol listesi, yorumlar, durumlar), görev ekle/düzenle, yorum, kontrol listesi maddesi işaretle. Yetki her uçta görev/liste düzeyinde denetlenir. Sözleşme: `docs/fluxapp/MODUL-API.md`.
- Öncelik sözleşmede 0-3 (3 en yüksek); eklentinin kendi değeri `priority_key` (1 Acil … 4 Düşük) olarak da gelir. Durumda `status` open/done, ayrıca `status_key`/`status_label`/`status_color`.

## 0.7.0
- Sol menüde projeler varsayılan kapalı başlar; açık olan listenin/dokümanın projesi kendiliğinden açılır (klasörü de). Açılan/kapanan projeler hatırlanır. Uygulamaya dönünce son açılan liste açılır.
- Projeler sol menüde sürükle-bırak ile sıralanır (proje yöneticisi).
- Liste taşıma: listeyi başka projeye ya da klasöre sürükleyin veya liste menüsünden **Taşı…**. Aynı projede yalnız yeri değişir. Başka projeye taşırken pencere:
  - Durumlar: listenin kendi durumlarını koru ya da hedef projedeki bir listenin durumlarını kullan; her durumun karşılığı seçilir (önce ad, sonra tür eşleşir), görevler arka planda yeni duruma geçer.
  - Etiketler hedef projede aynı adla bağlanır, yoksa oluşturulur.
  - Hedef projeye erişimi olmayan atanmış kişiler/liste üyeleri gösterilir; işaretlenenler hedef projeye üye eklenir.
- Yeni REST: `GET lists/{id}/move-check?space=`, `POST lists/{id}/move`.

## 0.6.1
- Belgede yapay zekâ menüsü kompakt: 300 px genişlik, küçük satır ve ikonlar; işlem listesi en fazla 260 px yükseklikte kendi içinde kayar. Sonuç ve madde ekranları eski genişlikte kalır.
- Alt sayfa bağlantısı önce sağda yarım panelde açılır (Notion gibi): solda üst sayfa görünür kalır, panelde **Tam sayfa** ve **Kapat** (ya da sol tarafa tıklama). Ağaçtan açılan sayfa tam sayfa açılır; 900 px altında hep tam sayfa.
- Sayfa açılınca en üstten başlar. Daha önce açılmış doküman ve sayfa yükleme animasyonu olmadan hemen görünür, arkada tazelenir; değişiklik varsa (yerelde yazılmamışsa) sessizce yenilenir.
- Doküman modunda sayfanın altındaki boşluk küçüldü (tam sayfa boşluk yerine kısa bir pay); boşluğa tıklayınca son satıra geçilir.
- Yapay zekâ sonucunu "İmlecin altına ekle" sayfayı en üste kaydırmıyor; editöre odak verilirken kaydırma olmuyor.
- Yapay zekâ önizlemesinde tablolar çizgili, başlık satırı belirgin görünür.
- Tablolar: üzerine gelince sütunun üstünde ve satırın solunda tutamaç çıkar. Tıklayınca menü (satır/sütun ekle, taşı, arka plan ve metin rengi, sil, tabloyu sil); sürükleyince satır/sütun taşınır. Sütun kenarından sürükleyerek genişlik ayarlanır. Renkler `data-bg`/`data-fg` (9 renk, koyu temada uyumlu), genişlik hücrede `width` olarak saklanır.

## 0.6.0
- Notion gibi düzenleme. Satırın üstüne gelince solda **+** ve **⋮⋮** tutamacı çıkar: + altına blok ekleyip "/" menüsünü açar (Alt+tık üstüne), tutamaç sürüklenerek blok taşınır, tıklanınca menü açılır (Metin/Başlık/Alıntı/Kod'a dönüştür, Yapay zekâ ile düzenle, Çoğalt, Yukarı/Aşağı taşı, Sil).
- "/" menüsü sadeleşti: gruplar, sağda markdown kısayolu, vurgulanan öğenin yanında küçük önizleme, altta "Menüyü kapat · esc".
- Markdown kısayolları satır başında: `# `, `## `, `### `, `- `, `1. `, `[] `, `> `, ` ``` `, `---`. Satır başındaki "#" artık görev seçiciyi açmaz (metin içinde açar; "/görev" de var).
- Alt sayfa bloğu: "/sayfa" (ya da ağaçta açık sayfaya "Alt sayfa ekle") bu sayfanın içinde alt sayfa açar, yerine tıklanabilir sayfa bağlantısı koyar; iç içe sınırsız. Bağlantı adı sayfa adıyla güncellenir, silinen sayfa soluk görünür. Bağlantısı olmayan alt sayfalar sayfanın en altında listelenir. E-posta taslağında bağlantı düz metin olur.
- Yapılacakları çıkar: madde her zaman üretilir (sorular "…belirle" gibi göreve çevrilir); maddeler düzenlenir, silinir, eklenir; kişi ve tarih seçilir; görevlerin ekleneceği liste seçilir; yazarak yeniden düzenletilir. "Görev olarak ekle" seçilen listeye görev açar.
- Yapay zekâ paneli sayfada başka yere tıklayınca kapanmaz (✕ ya da Esc). Her sonuçta **Yeni sayfa olarak ekle** (alt sayfa + bağlantı bloğu).
- Metin seçince çıkan çubukta biçim düğmeleri: kalın, italik, altı çizili, üstü çizili, kod, bağlantı, başlık, madde listesi.

## 0.5.0
- Dokümanlarda yapay zekâ (Flux AI üzerinden). Üst çubukta **Yapay zekâ** düğmesi: serbest istekle yaz ya da sayfaya soru sor; Devam et, Özetle, Yapılacakları çıkar (kontrol listesi), Taslak çıkar, Başlık öner. Sonuç önce önizlenir; imlecin altına, sona ya da başa eklenir, kopyalanır, yeniden üretilir ya da "daha kısa olsun" gibi bir yönergeyle düzeltilir. Eklenen metin bildirimdeki **Geri al** ile kaldırılır.
- Metin seçince seçimin üstünde **Yapay zekâ** düğmesi çıkar (mobilde altında): İyileştir, Yazım ve dil bilgisini düzelt, Kısalt, Uzat, Sadeleştir, Daha resmi/samimi, Maddelere/Tabloya çevir, İngilizceye/Türkçeye çevir, Açıkla ya da serbest istek. **Değiştir** seçimi sonuçla değiştirir (Ctrl+Z ve Geri al çalışır), **Altına ekle** ayrı blok ekler. Kısayol Ctrl/⌘+J; editörde "/" menüsünde "Yapay zekâ ile yaz". Yalnız görüntüleme yetkisi olanlar Açıkla/Çevir/Özetle/Sor kullanır, sonucu kopyalar. `POST doc-pages/{id}/ai`, Flux AI raporunda amaç `doc_*`.
- Belge araçları: `list_docs`, `get_doc_page`, `edit_doc_page` (blok kimliğiyle değiştir/ekle/sil, sayfa adı), `create_doc`, `create_doc_page`. Flux Tasks asistanı ve MCP bu araçları kullanır; asistan açık belge sayfasını bilir.
- Ortak Flux AI sohbeti: tüm Flux Tasks araçları `flxg_` önekiyle `flxai_tools`'a kaydedildi (değiştiren araçlar onay kartı ister, `delete_task` her zaman onaylı). Sohbet, adres `#/doc/{id}/p/{id}` ise "bu sayfa"yı bilir; sayfayı okuyup düzenler, açık editörde değişiklik canlı görünür. Belge ekranında sekme başlığı sayfa adı olur.

## 0.4.1
- Belge sayfasında **E-posta taslağı** düğmesi (Flux Mail 1.8.0+ ve posta kutusu yetkisi varsa): sayfa içeriği Flux Mail posta kutusunda "Kurumsal" şablonlu taslak olur (konu = sayfa başlığı, not = belge adı). Alıcıyı posta kutusunda seçip gönderirsiniz; bildirimdeki "Posta kutusunda aç" taslağı açar. Bekleyen düzenlemeler önce kaydedilir.
- E-postada görseller ve dosya bağlantıları alıcının açabilmesi için `uploads/flx-tasks-mail/` altına herkese açık kopyalanır (yalnız o sayfada kullanılanlar); görev bağlantıları düz metin, kontrol listesi ☑/☐ olur. `POST doc-pages/{id}/email-draft`.

## 0.4.0
- Yapay zekâ yalnız Flux AI üzerinden; Flux AI zorunlu. Kendi OpenRouter bağlantısı, Flux Chat'ne düşme, Claude yönlendirmesi, OpenRouter model listesi (`GET ai/models`) ve anahtar alanı kaldırıldı.
- Geçiş: Flux Tasks'e girilmiş OpenRouter anahtarı ve model ilk yönetici sayfasında `flxai_import_config( 'flx-tasks' )` ile Flux AI'ye aktarılır (Flux AI'de dolu alanlara dokunulmaz), buradaki kopya silinir.
- Ayarlar › Yapay zekâ: model isteğe bağlı (Flux AI model seçici), `flxai_set_source_model` ile Flux AI'de saklanır. Flux AI yoksa ya da hazır değilse uyarı çıkar, asistan ve ✦ düğmeleri gizlenir; sistem kontrolü de uyarır.

## 0.3.5
- Flux AI desteği: Flux AI kurulu ve anahtarı hazırsa tüm yapay zekâ çağrıları (asistan ve hızlı işlemler) Flux AI üzerinden gider (`source` flx-tasks, `purpose` assistant/title/description/subtasks/summary). Anahtar, harcama sınırı ve raporlar Flux AI'de; harcama sınırı hatası 402 olarak döner. Flux AI yoksa eski yol (kendi OpenRouter anahtarı / Çağrı Merkezi) aynen çalışır.
- Ayarlar: Flux AI varken anahtar alanı gizlenir, model alanı isteğe bağlıdır ve Flux AI'nin aranabilir model listesini kullanır (boşsa Flux AI'de bu eklentiye seçilen model). Sistem kontrolü "Flux AI üzerinden" gösterir.

## 0.3.4
- Yapay zekâ: Flux Chat'nde seçilen Claude modelleri ("claude:" önekli, ör. Haiku) artık OpenRouter'a gönderilmiyor; istek Çağrı Merkezi'nin Anthropic bağlantısıyla yapılıyor ("is not a valid model ID" hatası düzeldi). Yalnız Claude anahtarı olan kurulumda da asistan açılır; sistem kontrolü Claude modelini doğru gösterir.

## 0.3.3
- Görev ve toplantı detayında bölümler katlanır: Açıklama, Alt görevler, Gündem, Kararlar, Ekler (başlığa tıklayınca).
- Özellik/özel alan 4'ten fazlaysa ilk 4'ü görünür, gerisi "N alan daha" ile açılır.
- Toplantı (ve gündem/karar maddeleri) modal değil tam sayfa görünümünde açılır; arka plan karartılmaz.
- Kararlar ve alt görevler aynı ortak tabloyu kullanır: sütunları göster/gizle her zaman açık, sütun genişliği başlık kenarından sürüklenir (çift tık sıfırlar).
- Alt görev, gündem ya da karar içindeyken üstte belirgin "Üst göreve dön" / "Toplantıya dön" butonu.
- Anında kayıt: kişi, tarih, öncelik, etiket, durum, alan değişiklikleri hemen ekranda görünür, kaydedilene kadar hafif soluk durur, hata olursa geri alınır. Listede kaydedilen satır da soluk görünür.
- Ekran tercihleri (sütunlar, genişlikler, katlanan bölümler, toplantı bölümleri) artık hesapta saklanır, her cihazda aynı (`POST /me` `prefs`, kullanıcı meta `flxg_prefs`).

## 0.3.2
- Doküman ortak düzenleme: sayfayı açan kişi diğerlerinde 1–2 sn içinde görünür (açılışta hemen "burada" kaydı; önceden yalnızken 15 sn'ye kadar sürebiliyordu).
- "Son düzenleme" başkası yazınca onun adını gösterir; "Kaydedildi" 2,5 sn sonra kaybolur (başkası yazarken "ben yazıyorum" gibi görünmüyor).
- Değişen blokta isim etiketi kaldırıldı (ikinci imleç gibi görünüyordu); isim yalnız imleçte.
- Uyarlamalı yoklama: biri yazarken 1,5 sn, birlikte ama sessizken 4 sn, yalnızken 4–8 sn, 5 dk hareketsizlikte 15 sn, gizli sekmede 20 sn (varlık kaydı düşmesin).

## 0.3.1
- Doküman: yeşil odak çerçevesi kaldırıldı; sayfa Word gibi beyaz kağıt, dışı hafif farklı zemin (koyu temada da). Görev açıklamasında da yeşil odak halkası yok.

## 0.3.0
- Dokümanlar: projede/klasörde çok sayfalı belge (`#/doc/<id>/p/<sayfa>`). Solda aç/kapa sayfa ağacı (alt sayfa, sürükle-bırak, yeniden adlandır, sil), Word benzeri editör: başlıklar, kalın/italik/altı-üstü çizili, listeler, kontrol listesi, alıntı, kod, hizalama, bağlantı, görsel (yapıştır/sürükle, boyut), dosya, tablo (satır/sütun ekle-sil), ayırıcı. `/` blok menüsü, `#` ile görev bağlantısı (güncel ad ve tamamlandı durumu gösterilir, tıklayınca görev açılır). Yazdır / PDF.
- Ortak düzenleme: içerik bloklar halinde saklanır, yalnız değişen bloklar gönderilir (aynı blokta son yazan kazanır). Hafif yoklama: başkası varken 2 sn, yalnızken 6–15 sn, sekme gizliyken durur, hata/429'da geri çekilme. Diğer kişilerin imleci ve seçimi kendi rengi ve adıyla görünür, değiştirdikleri blok renkli kenar ve isimle işaretlenir. Üst çubukta sayfadaki kişiler.
- Toplantı listesi: liste oluştururken şablon (Görev listesi / Toplantı listesi), liste ayarlarından tür değiştirilebilir. Aynı görev altyapısı; durumlar Planlandı/Yapıldı/İptal, sütunlar Tarih/Katılımcılar/Etiketler.
- Toplantı ekranı: tarih (saatli), katılımcılar, etiketler, özel alanlar, açıklama, gündem (sade liste, tıklayınca not + mini önizlemeli görsel/dosya, görüşüldü işareti, sürükle-sırala), kararlar (görev gibi sorumlu, son tarih, etiket; sütunlar seçilebilir), ekler, yorumlar. "…" ile özelleştirme: bölümleri göster/gizle (tarayıcıda saklanır), özel alan ve durum düzenleme. PDF rapor (yazdır / PDF olarak kaydet).
- Gündem maddeleri ve kararlar görünümlerde ayrı satır olmaz; kararlar Benim görevlerim'de görünür. Toplantı satırında gündem/karar sayısı.
- Kenar menüde "+ Ekle": görev listesi, toplantı listesi, doküman.
- DB şeması 3 (docs, doc_pages, doc_blocks, doc_revs, doc_presence tabloları; lists/tasks `kind`, files `doc_id`).

## 0.2.2
- Liste: görev adının yanındaki ikonlar (alt görev, yorum, dosya, açıklama) yan yana 2'li, en fazla 2 satır.

## 0.2.1
- Liste: alt görevler sürükle-bırak (başka görevin altına, üst seviyeye veya araya; kendi alt ağacına bırakılamaz). Sürüklenen görevin alt görevleri onunla gider.
- Sürüklenen satırın görünümü bozulmuyor (sütun düzeni ve girinti korunur).
- Alanlar > "Metni sar": satırlarda metin en fazla 3 satır, fazlası … (görünüm config `wrap`).
- Sütunlar artık ekrana sığdırılmaz; liste yatay kayar, görev adı sütunu solda sabit, üstüne gelen sütunlar için yumuşak geçiş.

## 0.2.0
- Liste: sütun genişliği (kenardan sürükle, çift tık sıfırlar) ve sütun sırası (başlığı sürükle); görünüme kaydedilir (`widths`, `fields`).
- Alt görevler listede üst görevin altında iç içe; görev bazında aç/kapat (tarayıcıda hatırlanır), görünüm ayarı `subtasks` = open|closed|off, `subFilter` filtreyi alt görevlere uygular (uymayan üst görev soluk bağlam olarak).
- Satırdan alt görev ekleme. Alt görev kademe sınırı proje ayarı `subtask_depth` (1–10, varsayılan 3); sunucu da denetler (`flxg_check_parent`).
- Görev detayı: alt görevler mini tablo (sütun seçimi kullanıcıya özel), iç içe alt ağaç (`subtree`, `depth`, `depthLimit`).
- Görev detayı ortada modal, kenar boşluklu; başlık/durum/Tamamla sabit; yorum/etkinlik sütunu kapatılabilir (tercih saklanır); WP menüsü ve üst çubuk da kararır (Flux Admin uygulama modu).
- Kenar menü genişliği ayarlanabilir ve gizlenebilir.
- Benim görevlerim: üst görevi kapsamda olmayan alt görevler üst satır olarak görünür.
- DB şeması 2.

## 0.1.5
- Bildirim e-postaları Flux Mail şablonları (flx-tasks/assigned, mention, due), yoksa wp_mail. Ortak FluxWP menü logosu.

## 0.1.4
- Sistem kontrolü (`flx_system_checks`).
