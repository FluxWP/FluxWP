# Changelog

## 3.1.2

- Eklenti uyarıları sayfanın içinde bir ya da iki kez daha görünmez; yalnız sağ üstteki zilde durur. Aynı uyarı hem zilde hem kişi ve bağışçı sayfasının başlığında çıkıyordu.

## 3.1.1

- Personel mobil ve masaüstü uygulamasına ilk denemede girer: girişten sonra rolün açılış ekranı yerine uygulamaya izin sayfası açılır (iki faktörlü doğrulamada da).

## 3.1.0

- **İki faktörlü doğrulama.** Şifreden sonra ikinci bir kod sorulur; şifreyi öğrenen biri hesaba giremez. Yöntemler: doğrulama uygulaması (QR kod, elle eklenecek anahtar ve kopyalanabilir bağlantı), e-posta, SMS ve WhatsApp. Varsayılan olarak yalnız doğrulama uygulaması açıktır, ötekiler Kullanıcılar › İki faktörlü doğrulama'dan açılır. SMS ve WhatsApp için Flux Mail'de bağlantı gerekir.
- Herkes kendi hesabı için açar: panelde Profil › Güvenlik, müşteriler Hesabım › Hesap güvenliği. Kısa kod: `[flx_account_security]`.
- Yönetici rol rol zorunlu tutabilir ve kurulum için süre verebilir. Süre dolunca kişi kurmadan devam edemez.
- 10 yedek kod, isteğe bağlı "bu cihazda sorma", yönetici tarafından sıfırlama (telefon kaybolursa) ve sunucuda `wp flx-2fa reset <kullanıcı>`.
- Hiçbir yöntemi açmamış kişilere panelde haftada bir hatırlatma. Sistem kontrolü, yalnız şifreyle giren yöneticileri gösterir.
- Kontrol her giriş yolunda geçerlidir: WordPress, WooCommerce, Google, Flux App'in tarayıcı girişi. Bu hesaplar XML-RPC'ye hesap şifresiyle giremez, uygulama parolası gerekir.

## 3.0.0

- Sürüm numarası 3.0.0 oldu: bütün FluxWP eklentileri artık aynı numaradan devam ediyor. Ayarlar ve veriler aynen kalır.
- Eklentinin dosyaları her istekte değil, yalnız gerektiğinde yüklenir; panel ve site daha az bellek kullanır.

## 1.26.0

- **Sayfa değişirken pencere artık solup gelmiyor.** WordPress'in ve başka eklentilerin sayfalarında da menü ve üst çubuk yerinde durur, yalnız sağdaki içerik değişir; eski sayfa, yenisi tamamlanana kadar ekranda kalır.
- Bir sayfanın açtığı menü grubu açık kalır, menü sayfadan sayfaya yer değiştirmez.
- **Hızlı geçiş:** imleç menüde bir bağlantının üzerinde durunca WordPress'in liste ve ayar sayfaları tümüyle, başka eklentilerin sayfaları HTML olarak önceden alınır (Chrome, Edge).
- Hızlı geçiş, devre dışı bırakma ve çıkış gibi işlem bağlantılarını artık gerçekten atlar; önceki kural yalnız adresin yoluna bakıyordu.
- Başlangıç ve WordPress'in liste sayfaları daha az betik yükler: WordPress'in ikinci komut paleti (ve WooCommerce'in ona eklediği komutlar) yerine panelin kendi araması çalışır. WordPress'inkini isteyen site `flxa_use_core_command_palette` filtresini kullanır.

## 1.25.0

- Takvim: soldaki hızlı seçim bölümü bej yerine panelin kendi yüzey renginde.
- Koyu tema: FluxWP ekranlarındaki kod kutuları ve kod düzenleyicisi kendi renklerini korur.
- **Panel teması, Kullanıcılar ve Roller ekranları yenilendi:** ortak tablo, alan ve pencereler. Kullanıcı listesinde arama, rol ve durum süzgeçleri, sütun seçimi ve toplu işlemler tek çubukta; telefonda satırlar kart olarak görünür.
- Kullanıcı formunda hata, ilgili alanın altında yazar.
- Roller tablosunda izinler gruplar halinde açılıp kapanır, bir grubun bütün izinleri tek kutuyla açılıp kapatılır; arama yazarken takılmaz.
- Menü düzenleyicide satır okla taşınınca odak satırda kalır.

## 1.24.0

- **Panelin bütün renkleri tek elden:** sol menü, üst çubuk, düğmeler, bağlantılar, sekmeler, tablo satırları ve alanlar üzerine gelince, basınca, seçilince ve klavye odağında her yerde aynı davranır. Düğmeler üzerine gelince siyaha dönmez. WordPress renk şemaları menüyü değiştirmez; alt menüde beyaz üstüne beyaz yazı kalmadı.
- **Koyu tema:** FluxWP ekranları panelin kendi yüzey renklerini kullanır, renk örnekleri olduğu gibi görünür. Açık bir vurgu rengi düğmelerde korunur. Koyu tema düzelticisi yalnız klasik WordPress sayfalarında çalışır. Renk geçişli açık bir kutunun üstündeki koyu yazıyı artık açmaz.
- Telefonda ekranların açılır menüleri alttan, tam genişlikte açılır.
- Telefonda bir alana yazdıktan sonra "Kaydet"e ilk dokunuş artık boşa gitmiyor: alt çubuk, dokunuş bitmeden geri gelip düğmeyi kaydırmıyor.
- Pano her açılışta bütün sistem kontrollerini yeniden çalıştırmaz (yaklaşık 100 sorgu), son beş dakikanın sonucunu kullanır. Kontrol ekranı yine o anda bakar.
- Kullanıcılar ekranı telefon alanının dosyasını beklemeden açılır.
- Giriş, profil, eklenti ayrıntısı ve uygulama değiştirici de aynı renk ve odak kurallarına uyar.
- Sayfalar daha az iş yükler: ayarlar tek sorguda okunur, eklentinin dosyaları her açılışta yeniden taranmaz, ekranın verisi yalnız gereken GraphQL şemasıyla hazırlanır (Flux GraphQL 0.10.0 ile).
- **"Kullanıcıları indir" ve içe aktarma şablonu yeniden çalışıyor**; Excel dosyası hazırlanırken sunucu hatası oluşuyordu.

## 1.23.5

- Ortak panel düğmelerinin boyutları eşitlendi. Tablo özetleri Görünüm menüsünden ayrı ayrı açılabilir.

## 1.23.4

- Profil bilgilerini kaydetmek yöneticinin mevcut rollerini korur. Yönetici rolünü değiştirmek için açıkça seçim yapmak gerekir. Rol değişikliği reddedilirse profil alanları da kaydedilmez.

## 1.23.3

- Mobil uygulamada tarayıcı onayından sonra profil alınırken HTTP 500 hatasına yol açan döngü düzeltildi. Uygulama erişimi denetlenirken rol adları ve açıklamaları çevrilmez. Yönetim ekranlarındaki çeviriler ve yetkiler korunur.

## 1.23.2

- Tarayıcıya gönderilen statik dosyalar artık ortak /assets/ dizininde içerik değişene kadar sabit kalan adlarla yayımlanır. Eski dosya adreslerini kullanan sayfa ve CDN önbelleklerini güncellemeden sonra temizleyin.

## 1.23.1

- Menü simgeleri grup başlığına hizalandı. Dar görünümde seçili simge ortalanır ve yanında tek çizgi görünür.
- ReUI arama, seçim ve filtre alanları araç çubuğuyla aynı yükseklikte. Yazı ve onay kutusu boyutu ekran genişliğine uyarlanır. Tek sayfada da sayfa boyutu ve gezinme düğmeleri görünür.

## 1.23.0

- Ortak ReUI tablolarında aranabilir sütun grupları ve görünüm ayarları. Açılabilir filtre satırı, koşul grupları, alt tablo ve farklı genişliklerde ayrıntı paneli desteği.

## 1.22.3

- Sol menüde etkin alt sayfa işareti çizgi üzerinde kayar. Satır ve çizgi aralığı daraltıldı.
- Menü kenarındaki görünür tutamaçla 200–420 piksel arasında genişlik seçilebilir. Minimumdan 24 piksel daha sola sürükleyince menü simgelere daralır. Tekrar açıldığında son kaydedilen genişliği kullanır.

## 1.22.2

- Sol menüde açık alt sayfalar ReUI Nova çizgisiyle gruplanır. Etkin sayfa masaüstünde ve mobilde tek bir vurguyla görünür.
- Panel geçişleri sırasında geçersiz WordPress doğrulama kodu yenilenir. Reddedilen toplu sorgular tek tek tekrar gönderilmez.

## 1.22.1

- Masaüstünde WordPress menüsü ilk çizildiği yerde kalıyor. Panel açılırken menü taşınmıyor, bir alt menü açıldığında sabitlenen öğelerin sırası değişmiyor.
- Menüyü daraltıp genişletirken tüm sayfayı solduran geçiş kaldırıldı. 4 KB’a kadar olan yerel Flux SVG logoları ilk sayfa yanıtına veri URL’si olarak ekleniyor.

## 1.22.0

- Uygulama menüsü açıkken Çağrı Merkezi ve desteklenen panel ekranları arasında tam sayfa yenilenmeden geçilebiliyor. Panel ve sohbet için seçilen menü genişlikleri ayrı tutuluyor.
- ReUI menü altyapısı kayıtlı Flux ekranlarında mevcut WordPress menü bağlantılarını, yetkileri ve daraltma tercihini kullanıyor. Mobil menü, odak yönetimi olan bir yan panel olarak açılıyor.
- Mobil menü ve komut paleti desteklenen ekranlara sayfayı yenilemeden geçiyor. Uyumlu Flux eklentileri React ve stil dosyalarını bir kez yüklüyor. İlk açılışta tarayıcı ekran dosyalarını daha erken isteyebiliyor.
- Flux komut paleti açıkken desteklenen panel ekranlarında WordPress 6.9 ve sonrasının ikinci Ctrl+K paleti otomatik yüklenmiyor. WordPress paletine ihtiyaç duyan siteler `flxa_use_core_command_palette` filtresinden `true` döndürebilir.

## 1.20.12
- **Yöneticinin rolü Kullanıcılar'dan değişir** (Ahmet): kullanıcı penceresinde yöneticinin Rol alanı artık kilitli değil; başka bir rol seçilince yönetici erişimi kalkar (pencerede uyarı çıkar). Toplu rol değişikliği de yöneticiyi atlamaz. Korumalar: kendi rolünüzü değiştiremezsiniz, son aktif yöneticinin rolü düşürülemez ("önce başka birini yönetici yapın"), yönetici erişimi başka yerden geliyorsa (süper yönetici) değişiklik yapılmaz.

## 1.20.11
- **Güncelleme sırasında ekran çökmez** (Ahmet): site bakımdayken (eklenti güncellemesi) GraphQL'in 503 cevabı artık veri sanılmıyor; ekran "Bu ekran yüklenemedi" diye komple düşmüyor. Okuma ~2,5 dakika kendiliğinden tekrar denenir; bu sırada ekranın üstünde "Site şu an yanıt vermiyor, yeniden deneniyor…" çubuğu görünür, ekran kullanılabilir kalır. Denemeler biterse çubukta "Tekrar dene" düğmesi olur ve arka planda 20 sn'de bir denenmeye devam eder.
- Bir ekran yine de hata verirse "Tekrar dene" ile sayfayı yenilemeden yeniden açılır; site bakımdan çıkınca kendiliğinden geri gelir.

## 1.20.10

- Sol menü simgeleri tek tasarımda (Ahmet): paket logoları, çizgi simgeler, üçüncü parti simgeler ve baş harfler aynı 28 px kutucukta; sabitlenen kutucuklarda da aynı boyut. Çizgi simgeler logolar gibi dolu degrade kutucuk üzerinde beyaz simge olarak çizilir (daraltılmış menüde soluk/çerçeveli görünenler dahil).

## 1.20.9

- WordPress 7.2 uyumu: WP 7.2 sol menü ve üst çubuk simgelerini Dashicons yazı tipi yerine satır içi SVG ile çiziyor. Flux'un kendi çizgi simgeleriyle üst üste binip kayan/kaybolan menü simgeleri düzeldi; üst çubuktaki ev, arama, yorum ve "+" simgeleri yeniden görünür (açık/koyu tema, mobil dahil).
- Başlangıç ekranında WordPress'in "WordPress'e hoş geldiniz" paneli artık gösterilmez (Flux'un kendi karşılama alanı var). Geri açmak için `flxa_show_wp_welcome` filtresi.

## 1.20.8

- Ekran genişliği seçenekleri bir kademe genişledi (Ahmet): Dar 1440 px, Normal (varsayılan) 1680 px, Geniş 1920 px, Tam genişlik. Geniş ekranlarda paneller daha rahat nefes alır; ortalama ve yan boşlukların daralma düzeni aynı. Seçimi "Normal" olan siteler otomatik 1680 px olur.

## 1.20.7

- Faaliyet Mesulü varsayılan olarak Çağrı Merkezi'ni kullanır (Ahmet). Mevcut sitelerde role bir kez eklenir; panelde sonradan kapatılırsa dokunulmaz. Varsayılan görünürlük: Ödemeler yalnız Muhasebe ve Yönetici'de, Bağışlar her FluxWP rolünde (Personel/İdareci/İş Ortağı kendi bağışlarını, Muhasebe tümünü), Çağrı Merkezi Faaliyet Mesulü ve Yönetici'de.

## 1.20.6
- Daraltılmış menüde aktif sayfa düzgün görünür (Ahmet): sabitlenen kutucuk (alt menülü olsun olmasın) diğer kutucuklarla aynı boyutta kart olarak kalır, tek ince vurgu çerçevesi alır; simge çevresindeki iç içe halka kalkar, sol çubuk kutucukla aynı yükseklikte.

## 1.20.5
- Düzeltme: eski Flux Roles eklentisi hâlâ etkinken 1.20.0'a güncelleyen sitede her sayfa HTTP 500 veriyordu (`flxr_maybe_upgrade` iki kez tanımlanıyordu; PHP eski dosyanın fonksiyonunu dosyanın başındaki koruma çalışmadan tanımlar). Modüldeki fonksiyonun adı değişti (`flxa_roles_maybe_upgrade`); eski eklenti etkinken site açılır ve eklenti ilk yönetici girişinde kendiliğinden kapanır.

## 1.20.4
- Görev ekleme penceresindeki bitiş tarihi ortak Flux tarih seçicisiyle açılır.

## 1.20.3
- Sol menüyü elle genişletirken takılma giderildi (Ahmet): sürükleme artık kare başına bir kez (requestAnimationFrame) yalnız menü ve sayfa kenar boşluğunun satır içi stilini yazar; html'deki özel özelliği her harekette değiştirip tüm sayfanın stilini yeniden hesaplatmaz, sürüklerken içerik fare olaylarını almaz ve geçişler kapalıdır. Genişlik bırakınca tek seferde kaydedilir.
- Daraltılmış menüde açık sayfanın alt menüsü olan sabit kutucuk (ör. Tasks) simgesi sola kayıp yarım görünüyordu: kutucuk dar menüde de ortalı simge + halka olarak gösterilir, halka kesilmez.

## 1.20.0
- **Flux Roles artık Flux Admin'in parçası** (Ahmet): ayrı "Flux Roles" eklentisi yok. Kullanıcılar › Roller, Kullanıcılar › Tüm kullanıcılar (kullanıcı penceresi, aktif/pasif, panel/uygulama erişimi, geçici şifre, etkinlik kaydı, Excel ile aktarım), kullanıcı telefonu ve kişisel referans linki Flux Admin ile gelir (`modules/roles/`, önceki sürüm geçmişi `modules/roles/CHANGELOG.md`). Rol, yetki, ayar (`flxr_*`), kullanıcı bilgisi (`flx_phone`, `flxr_ref_code` …), GraphQL işlemleri, REST uçları (`flx-roles/v1`) ve sayfa adresleri (`users.php?page=flx-roles`, `page=flx-users`) aynı; veri taşınmaz. Diğer paketler `flxr_*` fonksiyonlarını eskisi gibi kullanır.
- Eski Flux Roles eklentisi kuruluysa Flux Admin güncellenince kendiliğinden kapanır ve klasörü, kaldırma betiği (`uninstall.php`) çalıştırılmadan silinir: roller, özel roller, yetkiler, telefonlar ve referans kodları kalır. Disk doğrudan yazılamıyorsa eklenti yalnız kapanır; Eklentiler ekranından "Sil" denirse eski betiğin sildiği her şey önceden kopyalanır ve hemen geri yazılır. Aynı istekte eski eklenti önce yüklenmişse fatal olmaz, o istekte onun kopyası çalışır.
- **Tek yetki tablosu** (Ahmet): Ayarlar › Yönetim teması › Yetkiler sekmesi kalktı, Kullanıcılar › Roller'deki tabloya katıldı. Sütunlarda bütün WordPress rolleri (önce FluxWP rolleri, sonra diğerleri, Yönetici en sonda ve kilitli), satırlarda FluxWP yetkileri (paket rozetleriyle), WordPress ve WooCommerce yetkileri ile kalan flx* yetkileri; yetki arama, ilk değişiklikten önce otomatik yedek ve "Yedeği geri yükle". FluxWP yetkileri değişince Flux Tasks'ın rol listeleri eskisi gibi güncellenir; "her zaman açık" yetki (giriş) değiştirilemez. Eski `?tab=caps` adresi Roller'e gider; Menü düzenleyicideki "Yetkilerin tamamı" bağlantısı da.
- Sistem kontrolünde rol satırları "Flux Admin" kaynağıyla görünür.

## 1.19.2
- Başlangıç (pano) ekranı ortak sayfa genişliğinin dışında: sabit en fazla genişlik ve ortalama yok, pencerenin tamamını kullanır (widget'lar 4 sütuna kadar açılır). Diğer ekranlar aynı kalır (Ahmet).

## 1.19.1
- Daralmış sol menü artık açık menünün aynısı, yalnız dar: gruplar, kartlar, kutucuklar ve simgeler açıkken nasıl duruyorsa öyle kalır, yazılar ve grup başlıkları gizlenir, kutucuklar kısalır (önceden daralınca menü başka bir düzene geçiyor, gruplar "…" simgesine iniyordu). Daralmış menü 64 px yerine 80 px; açık gruplarda öğelerin simgeleri görünür, alt menüler üstüne gelince yanda açılır. Üst kısım (logo, daralt düğmesi, arama) açıkken ve daralmışken aynı yükseklikte.
- Daralmış menüde açık sayfa büyük kutu yerine simgenin çevresinde çift katmanlı halkayla gösterilir (koyu ince çizgi, dışında açık renk hale, simge vurgu renginde); hangi menüde olduğun belli. Kartlar 42 px'e inceldi, aktif öğenin menü duvarına bağlı ince bir çubuğu da var.
- Açılıp kapanma tek akıcı hareket (240 ms): panel eski genişlikten yenisine kayar, simgeler yerinde kalır, yazılar kırpılarak kaybolur ya da belirir, sayfa içeriği aynı eğriyle kayar. Daralt düğmesi, `[` tuşu ve WordPress'in kendi düğmesi aynı hareketi kullanır.
- Sayfa yüklenirken (ör. Çağrı Merkezi gibi tam ekran sayfaya girince menü otomatik daralırken) animasyon yok, menü doğrudan son hâliyle açılır.
- Hareket azaltma açıksa animasyon yok; View Transitions desteklemeyen tarayıcıda yalnız genişlik yumuşar.

## 1.19.0
- Kullanıcı düzenleme / profil ekranında kartlar düzenlenebilir (Ahmet): bütün sekmelerde (Genel, Tercihler, Adresler, Güvenlik, Personel) her kart yukarı/aşağı okla ya da geniş ekranda ⠿ tutamağından sürüklenip başka sütuna taşınır. Düzen sekme başına, bakan kişiye göre kaydedilir (user meta `flxa_profile_layout`); sekme çubuğundaki "Varsayılan düzen" düğmesi sıfırlar.
- Varsayılan düzen dengeli: kartlar üç sütuna en kısa sütuna göre dağılır (Genel'de alttaki boş alan kalmaz; Güvenlik'te Hesap yönetimi, Uygulama parolaları, E-posta onayı yan yana). Uygulama parolaları artık gereksiz tam genişlik değil. 900 px altında sütunlar alt alta dizilir.
- Yönetici kullanıcı adını değiştirebilir (kendi hesabı dahil): profilde Kullanıcı adı yanında "Değiştir", onay penceresi. Temiz ad, benzersizlik ve yasaklı ad kontrolü yapılır; görünen ad ve profil adresi değişmez; kendi adını değiştirirse oturumu açık kalır. Çok sitede yalnız süper yönetici. Kanca: `flxa_login_changed`.

## 1.18.6
- Profil ekranında "Kullanıcı hakkında" kartındaki Biyografik Bilgi alanı kartın dışına taşıyordu; artık kapsayıcıya sığar. Yönetim panelindeki tüm textarea'lar kapsayıcısından geniş olamaz ve yalnız dikey büyür (Ahmet).

## 1.18.5
- Sağ ve sol boşluk her pencere genişliğinde eşit. Önceden içerik 1440 px altında sağ kenara yapışıyordu (örn. Paketler ekranında "Güncellemeleri kontrol et" ve tablo sağ kenara değiyordu). Artık iki yanda da aynı boşluk var (28 px, telefonda 12 px); pencere daralınca boşluk azalır, sonra içerik küçülür. Tüm ekranlara ortak kabukta uygulanır.

## 1.18.4
- Kullanıcı düzenleme ekranında özet kartının altında ayrı duran "Kullanıcı ekle" düğmesi kalktı (Ahmet). Kullanıcı ekleme tek yerde: Kullanıcılar ekranındaki ortak pencere (Flux Roles 1.9.0).

## 1.18.3
- Sol menü daralma/genişleme animasyonu tek hareket: panel genişliği, içerik kenar boşluğu ve menü içeriği aynı süre ve eğriyle birlikte yumuşak geçer. Çağrı Merkezi gibi tam ekran sayfalara girerken menü otomatik daralınca önce simgelerin sola kayıp yazıların kaybolması, sonra arka planın gelmesi ("tak tuk") artık yok; otomatik ve elle daraltma aynı animasyonu kullanır. Sayfa yenilenirken ya da önceki sayfayla aynı genişlikteyken animasyonsuz doğrudan son hâliyle açılır. Hareket azaltma ayarında animasyon kapalı.

## 1.18.2
- Ortak sayfa genişliği bütün yönetim ekranlarında: Flux GraphQL kabuğu dışındaki ekranlar (Çağrı Merkezi ayarları ve raporları, asistan, Flux GraphQL ayarı, Posta, Dosyalar, Stil kütüphanesi, Hazır kurulumlar, WordPress ekranları) da aynı en fazla genişlikte (Görünüm › Ekran genişliği, varsayılan 1440 px) ve ortada. Önceden kimi dar ve sola yaslı, kimi boydan boyaydı. Pencere daraldıkça yan boşluklar azalır, sonra içerik tam genişlik olur. Tam ekran uygulamalar (Sohbet, İşler, Studio, Sosyal, blok editörü) kendi düzenini korur.
- Liste ve form satırlarındaki düğmeler (Uygula, Filtrele, Ara, Kaydet) yanındaki alanlarla aynı yükseklikte (40 px) ve aralarında 10 px boşluk var; WordPress liste ekranlarında 34 px düğmeler 6 px ile yapışık duruyordu.
- Liste ekranlarında düğme satırı ile tablo arasında 14 px boşluk (tabloya yapışıktı); "N öğe" sayfalama yazısı düğmelerle aynı hizada.

## 1.18.1
- Ekranlardaki tüm tek satırlı alanlar (metin, sayı, e-posta, şifre, tarih, saat, select) ve liste çubuğundaki düğmeler aynı yükseklikte (40 px, `--flux-control-h`). Önceden paketlere göre 36, 40, 42 ve 44 px karışıktı; arama, select ve "Filtreler" yan yana farklı boyda duruyordu.

## 1.18.0
- Görünüm › Ekran genişliği: tüm FluxWP ekranlarının ana paneli için ortak en fazla genişlik (Dar 1200 px, Normal 1440 px, Geniş 1680 px, Tam genişlik). Panel ortada durur; pencere küçüldükçe önce yan boşluklar, sonra panel daralır. Flux GraphQL 0.8.8 gerekir.
- Liste çubuğu (Bağışlar, Bağışçılar, Düzenli bağışlar…): masaüstünde arama kutusu dikine uzamıyor (260 px yüksekti), en çok 440 px genişlikte; filtreler aynı satırda yanında, sağa taşmıyor.
- Telefonda ortak pencereler (Modal) ekranın altından açılır, uzun içerik pencerenin içinde kayar; uygulamada alt çubuğun üstünde durur.

## 1.17.0
- Telefonda açılır menüler (⋯ menüleri, ekranların menüleri) ve bildirim penceresi ekranın altından tam genişlik açılır; dar ekranda kenardan taşıp kesilmez. Dışına dokununca ya da bir seçenek seçilince kapanır.
- Flux App içinde alttan pencereler ve aranabilir seçici uygulamanın alt çubuğunun üstünde durur.
- Kayan sekme satırlarında seçili sekme ortalanır (ör. Ayarlar sekmesi yarım görünmüyor); sekme satırında kaydırma çubuğu gizli.
- Bağışlar, Bağışçılar ve Düzenli bağışlar listesinde telefonda çok uzun görünen arama kutusu düzeldi (ortak liste çubuğu).

## 1.16.1
- **Yeni bildirim zilin altında kısa süre görünür** (Ahmet): sayfaya girince okunmamış yeni bildirimler (en çok 3, fazlası "+N bildirim daha") zilin altında 7 saniye kalır; üzerine gelince süre durur, alttaki çubuk kalan süreyi gösterir. Karta basınca zil penceresi açılır. Her bildirim yalnız bir kez gösterilir; rozet okunana kadar sayıyı tutar. Başarı mesajları bu kartlara girmez (toast olarak kalır).

## 1.16.0
- **Bildirimler sayfalar arasında birikir** (Ahmet): WordPress'in sayfadan bağımsız bildirim sistemi yok (admin_notices her sayfada yeniden basılır). Zil artık gördüğü uyarıları kullanıcı başına saklar (user meta `flxa_ntc_store`): Pano'daki 3 uyarı başka sayfaya geçince de zilde durur, altında "Görüldüğü sayfa: X · Sayfaya git". Uyarı, görüldüğü sayfa tekrar açıldığında artık basılmıyorsa (sorun çözüldü) zilden düşer; 14 gün görülmezse de düşer; X ile kapatılan silinir. Başarı uyarıları tek seferlik, saklanmaz. Fazladan istek yok: tarayıcı yalnız sayfanın uyarıları kayıttakinden farklıysa eşitler.
- **Eklentiler için bildirim API'si**: `do_action( 'flx_notify', array( 'id', 'title', 'message', 'type', 'url', 'source', 'source_name', 'cap', 'users' ) )` zile sayfadan bağımsız bildirim ekler/günceller, `do_action( 'flx_notify_clear', $id )` kaldırır. Kapatma kullanıcı başına; içerik değişirse yeniden görünür. Paketler uyarı basmak yerine bunu kullanabilir (Flux Admin yoksa sessizce hiçbir şey olmaz).

## 1.15.0
- **Bildirimleri eklenti bazlı gizleme** (Ahmet): zil penceresinde her uyarının altında "X bildirimlerini gizle". O eklentinin tüm uyarıları artık rozette ve listede görünmez (kullanıcı başına, tüm cihazlarda: user meta `flxa_ntc_muted`). Altta "N gizli · Gizlenenleri göster" ile soluk olarak görünür, "yeniden göster" ile geri açılır. Kaynak, uyarıyı basan geri çağrının dosyasından bulunur (eklenti klasörü, tema, mu-plugin ya da WordPress).
- **Her bildirimde X** (Ahmet): üzerine gelince sağ üstte çıkar (dokunmatikte hep görünür). O bildirimi kapatır; aynı metin bu tarayıcıda bir daha gösterilmez. Eklentinin kendi "kapat" düğmesi varsa o da tetiklenir (eklenti de kaydeder).
- Dişlinin yedek adresi artık yalnız bu sitenin adresiyse açılır (CodeQL "DOM text reinterpreted as HTML" uyarısı).
## 1.14.0
- **Bildirim merkezi** (Ahmet): sayfanın üstüne basılan yönetim uyarıları (WhatsApp hat sorunu, yedek, güncelleme, eklenti uyarıları…) artık sayfada değil, sağ üstteki zilde. Sayfa "önce uyarılar, sonra ekran" diye parça parça çizilmez.
- Zile basınca kaydırılabilir pencere açılır; uyarılar etkileşimli (bağlantı, düğme, kapat çalışır). Rozet görülmemiş uyarı sayısını gösterir, hata varsa kırmızı. **Sayfada aç** bildirimler sayfasına (`admin.php?page=flxa-notices`), dişli bildirim ayarlarına (Flux App: bu tarayıcı + bildirim türleri) gider. Flux App'in ayrı "Bildirimler" düğmesi bu zile katıldı.
- Uyarı olmayan çıktı (admin_notices'a basılan düğmeler, gizli kutular, betikler) sayfadaki yerinde kalır. Başarı uyarısı ("Ayarlar kaydedildi") ayrıca kısa toast olarak görünür.
- Filtreler: `flxa_notice_center` (kapatmak için false), `flxa_notice_settings_url`.

## 1.13.6
- Sol menüde açık sayfanın alt menüsü (ör. FluxWP Panel) tüm satırları gri zeminli, hepsi aktifmiş gibi görünüyordu; artık zemin saydam, yalnız aktif sayfa vurgulu.
- 783–960 px arasında elle açılan menüde alt menüyü kapatan ok çalışmıyordu; çalışıyor.

## 1.13.5
- Gömülü Flux Donate ve UI bileşenleri güncellendi (takip kartında PDF/video hızlı butonları, ortak dosya ön izleme penceresi, gönderim seçenekleri).

## 1.13.4
- Sol menü 783–960 px arasında elle açıkken, geniş ekrandaki ızgara düzenini kullanır: üstteki kısayollar (Başlangıç, Çağrı Merkezi, İşler, Bağışlar) iki sütunlu küçük kutucuk kalır, tek büyük blok olmaz. Bu aralıkta menü varsayılan olarak simge çubuğuna daralır.

## 1.13.2
- Ortak liste filtre çubuğu: arama, seçim ve tarih alanları aynı yükseklikte (`--flux-control-h`, varsayılan 40 px; paket stilleri boyu değiştiremez). React ekranlarında arama kutusunun sol üstünde küçük "Ara" başlığı.

## 1.13.1
- Otomatik avatar sol alttaki kullanıcı kutusunda, kullanıcı listesinde ve yorumlarda kırık görsel olarak çıkıyordu (WordPress `data:` adreslerini siliyor); artık gerçek bir adresten gelir (`admin-ajax.php?action=flxa_avatar_svg`, tarayıcıda uzun süre önbellekte).
- Profil ekranında "Profil görseli / Gravatar" satırı gizlenmiyordu; gizlendi.

## 1.13.0
- Profil özet kartındaki avatar tıklanır: tıklayınca fotoğraf yüklenir (JPG, PNG, GIF, WebP, en çok 5 MB), üzerine gelince onaylı "Kaldır" ve (fotoğraf yoksa) renk/yazı düzenleme düğmeleri çıkar. WordPress'in Gravatar satırı gizlendi.
- Fotoğrafı olmayan herkese otomatik avatar: kullanıcıya göre değişen gradient arka plan, görünen addan baş harfler (Ahmet Yılmaz → AY). Renk (ön ayar ya da özel) ve yazı kullanıcı bazında değiştirilebilir; "Otomatik" ile geri dönülür. Mevcut tüm kullanıcılar için kendiliğinden geçerli (Gravatar'a istek gitmez); `get_avatar`, yönetim menüsü ve REST `avatar_urls` aynı avatarı kullanır. Ön ayar renkleri için `flxa_avatar_presets` filtresi.
- Profil sayfası yenilenince eski klasik form bir an görünüp yeni düzene geçiyordu; form düzenlenene kadar gizli kalıyor (JS çalışmazsa 2 sn sonra açılır).

## 1.12.2
- Gömülü Flux Chat modülü güncellendi (PDF ön izleme penceresi ve ön izleme kartı).

## 1.12.1
- Profil ekranında kimliği olmayan hesap bölümleri (e-posta onayı, Google ile giriş) "Diğer" yerine Güvenlik sekmesinde görünür. Sekmeler `title` ile başlık metnine göre de bölüm bağlayabilir.

## 1.12.0
- Profil ve kullanıcı düzenleme ekranı yenilendi: üstte avatar, ad, rol ve e-posta / telefon / üyelik tarihi özet kartı; altında Genel, Adresler (WooCommerce fatura/gönderim), Tercihler, Güvenlik sekmeleri ve her bölüm ayrı kart. Geniş ekranda kartlar yan yana, mobilde tek sütun; Güncelle düğmesi altta sabit. WordPress'in kendi formu ve kaydetme akışı değişmedi (JS kapalıysa klasik form açılır).
- Diğer eklentiler için genişletme: `flxa_profile_tabs` (sekme ekle), `flxa_profile_summary` (özet kartına rozet ekle); bir bölüm başlığına `data-flxa-tab="staff"` yazılırsa "Personel" sekmesinde görünür.

## 1.11.14
- Gömülü Flux Chat modülü güncellendi (gizli numaralı sohbeti birleştirmeden önce onay penceresi).

## 1.11.13
- Gömülü Flux Donate ve UI bileşenleri güncellendi (kompakt takip kartı, sürükle-bırak video yükleme + ön izleme, yan panelde tarih seçici düzeltmesi).

## 1.11.12
- Gömülü Flux Chat modülü güncellendi (web sohbetinde kişi kartı / vCard görünümü).

## 1.11.11
- Gömülü Flux Donate modülü güncellendi (ödemesiz takip kayıtlarının taşınması, pano sütunlarının tam yükseklikte sabit kalması).

## 1.11.10
- Gömülü Flux Donate modülü güncellendi (takip detay yan paneli).

## 1.11.9
- Gömülü React ekranlarındaki Türkçe `"WhatsApp kez"` çeviri hatası `"WhatsApp"` olarak düzeltildi.

## 1.11.8
- Yönetim ekranları için dil katalogları güncellendi.


## 1.11.7
- Çağrı Merkezi ve Görevler ekranları her zaman tam sayfa açılır ve kapanır. Önceden başka bir Flux ekranından sayfa yenilemeden geçilince sohbet tüm pencereyi kaplıyor, sol menü ve üst çubuk kayboluyordu; sohbetten başka ekrana geçince menü dar şerit olarak kalıyordu.

## 1.11.6
- Sayfa yenilemeden başka Flux ekranına geçince yeni sayfanın grubu (ör. kapalı "Sistem") otomatik açılır.

## 1.11.5
- Uyarı rozetlerinin (sekme güncelleme sayacı, yavaş istek işareti) içindeki yazı beyaz; koyu modda rozet zemini daha koyu amber. Ortak modül paketi yenilendi.

## 1.11.4
- Giriş ekranında "Google ile oturum açın" (Site Kit) butonu kartın üstünde beyaz şerit olarak durmuyor: formun altında "veya" ayracıyla, ortada; koyu modda beyaz zemin yok.

## 1.11.3
- Panel yüzeyleri (düğme, etiket, kenarlık) krem yerine nötr gri; ortak modül paketi yenilendi.

## 1.11.2
- Sol menü: başka bir Flux ekranına sayfa yenilemeden geçince "FluxWP Panel" grubu açık ve seçili, alt menüdeki "Diğer" satırı da seçili (çift ok) görünüyordu. "Diğer" düğmesi artık adres taşımıyor, ekran kabuğu onu geçerli sayfa sanmıyor; klavyeyle (Enter/Boşluk) de açılır.
- Alt menüde rozet (ör. "WordPress güncellemeleri" yanındaki sayı) uzun adlarda alt satıra düşmüyor; ad solda, rozet sağda aynı satırda.

## 1.11.0
- Duyuru kartları: fluxwp.com'dan (güncelleme sunucusu `/v1/announcements`) yayınlanan duyurular ana sayfada kapatılabilir kart olarak görünür; kapatılan kart o yönetici için bir daha gösterilmez. Akış sayfa çizilirken çekilmez, önbellekten basılır ve yanıt gittikten sonra saatte bir yenilenir (ortak denetimli istek, HTTPS, şema doğrulamalı; metin düz metin). Hedefleme: eklenti, site dili, tarih. Yalnız `manage_options`. Filtreler `flxa_announcements_url` (boş = kapalı), `flxa_announcements`.
- Anonim sayaç: kaç yöneticinin gördüğü ve kapattığı yalnız kullanım verisi paylaşımı açık sitelerde (`flxk_telemetry`) tutulur ve günlük telemetriyle gider (`announcements`); izin yoksa hiçbir şey saklanmaz ya da gönderilmez.

## 1.10.2
- Soldaki menü başlığında uzun site adı ikinci satıra geçer; en fazla 2 satır, sonuna "…" gelir ve menüyü daralt düğmesinin altına girmez.

## 1.10.1
- Ekran ortak FluxWP kabuğuna taşındı: başlık, simge, sekmeler, kenar boşlukları, en fazla genişlik ve güvenli alan (safe area) bütün Flux ekranlarında aynı. Sekmeler eski Flux Admin sekmeleri gibi alt çizgili; taşarsa sayfa değil sekme çubuğu kayar. Ortak modül paketi yenilendi.

## 1.10.0
- Klasik (PHP) "Yönetim teması" ayar sayfası kaldırıldı; wp-admin'de yalnız React ekranı açılır ve artık ortak kabukla (`flx_admin_screen`) basılır. "Klasik görünüm" bağlantısı, kullanıcı başına görünüm tercihi (`flxa_ui`), eski `admin-post` uçları (`flxa_save`, `flxa_caps_restore`), klasik sekme çizicileri (görünüm, yetki tablosu, kendi sistem kontrolü listesi) ve `assets/css/settings.css`, `assets/js/settings.js`, `assets/js/menu-editor.js` silindi.
- Menü düzenleyicideki "Tüm yetkiler" bağlantısı artık klasik sayfaya değil, aynı ekrandaki Yetkiler sekmesine geçer. Sistem kontrolü sekmesi yalnız Flux Speed kuruluyken görünür (kontrol orada).
- Ekran açılamazsa boş sayfa yerine "Bu ekran yüklenemedi" uyarısı ve yenile düğmesi görünür.

## 1.9.1
- wp-admin ekranı Flux GraphQL ekran kabuğundan açılır: ilk veri PHP'de sayfaya basılır (yükleniyor göstergesi yok), menüden diğer Flux ekranlarına sayfa yenilenmeden geçilir. Ekranın parçaları sayfa başında birlikte iner (modulepreload).
- Ortak modül paketi yenilendi.

## 1.9.0
- FluxWP mobil uygulamasında Yönetim teması ayarları native çizilir (ortak manifest `app/manifest.json`, GraphQL): marka, vurgu rengi, açık/koyu, logo stili, arayüz anahtarları, PWA. Logo, renk paleti ve menü düzeni panelde kalır. Masaüstü panel React ekranını kullanmaya devam eder.

## 1.8.5
- Görevler, WhatsApp gibi uygulama ekranlarına girince sol ana menü her zaman daralmış açılır (önceden son açık hâli hatırlanıyordu); soldaki düğmeden elle açılır.

## 1.8.4
- Tarih alanları ortak FluxWP tarih seçicisini kullanır (flx-brand 1.8.0): ay ve gün adları sitenin dilinde (Kasım, Pzt), Pazartesi başlangıç, ay/yıl görünümü, `datetime-local` alanlarında saat, telefonda alttan açılan pencere, açık/koyu. Flux Admin'in kendi takvimi (datepicker.js) kaldırıldı; `window.flxaDate` adı çalışmaya devam eder.

## 1.8.3
- Onay kutusu, radyo ve anahtar stili Flux uygulama modunda (Call Center gibi tam ekran sayfalar) da uygulanır.

## 1.8.2
- Sayfa başlığı (logo ve açıklama) Flux ekranları arasında sayfa yenilemeden geçişte de güncellenir.

## 1.8.1
- Onay kutusu, radyo ve anahtar tek görünüme geçti (flx-brand 1.7.0 ile aynı): yuvarlak köşeli dolgulu kutu, `role="switch"` ile anahtar, kısmen seçili, devre dışı, hata ve klavye odağı, dokunmatikte büyük hedef. Tema ve açık/koyu renklere uyar.

## 1.8.0
- Ayarlar › Yönetim teması ekranı yenilendi: aynı özellikler (genel, görünüm, rol bazlı menü ve alt çubuk düzenleyici, yetkiler ve yedeği geri yükleme, başlangıç, PWA) ortak FluxWP ekranında, açık/koyu temaya uyar ve FluxWP uygulamasında da açılır. wp-admin'de varsayılan budur; eski görünüm sayfadaki "Klasik görünüm" bağlantısıyla açılır (kullanıcı başına hatırlanır).
- Ayarlar, menü düzenleri, yetki tablosu, koyu/açık tercih, kişisel menü ve pano modülü filtreleri GraphQL'de (`flxAdminSettings`, `flxAdminSettingsUpdate`, `flxAdminMenuEditor`, `flxAdminMenuLayoutsSave`, `flxAdminCaps`, `flxAdminCapsSave`, `flxAdminCapsRestore`, `flxAdminMode`, `flxAdminModeSet`, `flxAdminUserMenu`, `flxAdminUserMenuSet`, `flxAdminWidgetPrefs`, `flxAdminWidgetPrefsSet`). Kaydetme önce her şeyi doğrular, hata varsa hiçbir şey yazılmaz. Belge: docs/flx-admin/GRAPHQL.md.
- Eski AJAX uçları aynı davranışla çalışır; mantık ortak servis sınıflarına taşındı. PWA uçları ve pano görev formu AJAX'ta kalır.
- Logo, ayarlar ekranından doğrudan yüklenir (ortam kitaplığına eklenir).
- "Okunmamış WhatsApp" özet kutusu adı İngilizce kaynak metne çevrildi (Türkçesi aynı).
- Gereksinim: Flux GraphQL, PHP 8.1, WordPress 6.5.

## 1.7.27
- Flux Certificates eklentisinin görünen adı "Flux PDF & Certificates" oldu (yalnız ad; slug, text domain ve güncelleme kimliği aynı).

## 1.7.26
- Yönetim temasının çıplak öğe kuralları (başlık, paragraf, bağlantı, kod, form alanı) blok editörü içeriğine sızmıyor. Meta kutusu olan sayfalarda editör iframe'siz çalıştığı için manşet gibi koyu zeminli bölümlerde başlık yönetim yazı rengini (koyu) alıyordu; artık ön yüzdeki gibi görünür. Özgüllük değişmedi.

## 1.7.25
- Site Kit, WooCommerce Admin, Jetpack gibi eklenti sayfalarında sol menü ve üst çubuk sebepsiz kararmıyor. Bu eklentiler kapalı yan panel/diyaloglarını sayfada gizli tutuyordu (ekran dışında, saydam ya da `aria-hidden`); Flux Admin bunları açık modal sanıp kabuğu karartıyordu. Artık yalnız ekranda gerçekten görünen modal karartır; açılış/kapanış animasyonu bitince yeniden ölçülür.

## 1.7.24
- Blok editörü sağ paneli: yan meta kutuları (Dil vb.) üstteki panelden ve kenarlardan boşluklu kart olarak görünür; içindeki seçim kutusu karttan taşmaz.

## 1.7.23
- Ortak onay/uyarı penceresinde (flx-brand 1.6.1) metinler bir kademe büyüdü: açıklama 16 px, başlık 17 px, bildirimler 14,5 px.

## 1.7.22
- Tarayıcının onay/uyarı/giriş pencereleri (confirm, alert, prompt) yerine ortak FluxWP modalı (flx-brand flxDialog): yeni tarz, telefonda alttan açılır, koyu modla uyumlu. Silme gibi geri alınamaz işlemlerde kırmızı onay düğmesi.

## 1.7.21
- Tüm form alanları dropdown ile aynı görünür: `type` yazılmamış `<input>` (ör. Flux Ads "Harcamayı elle ekle") artık köşeli/koyu kenarlı kalmıyor; text, number, date, time, month, week, textarea ve select aynı kenar, köşe yuvarlaklığı, yükseklik, hover ve odak renginde.
- Yeni ortak tarih seçici (assets/js/datepicker.js): paneldeki her `<input type="date">` tarayıcının yerel alanı yerine dropdown görünümlü düğme + takvim penceresi olur. Asıl input yerinde kalır (name, value, required, min/max, form gönderimi, `change`/`input` olayları aynı). Hafta başlangıcı WordPress ayarından, ay/gün adları kullanıcı dilinden; klavye (oklar, PageUp/Down, Home/End, Esc), "Bugün" ve "Temizle"; telefonda alttan açılan pencere; açık/koyu tema.
- Yerel alanı korumak için input'a `data-flxa-native` ekleyin. React'in yönettiği alanlar ve uygulama ekranları dokunulmadan kalır. Sonradan eklenen alanlar otomatik dönüşür; elle `window.flxaDate.enhance(root)`.

## 1.7.20
- Logosu Flux Admin'de bulunmayan paketlerin sol menü ve sayfa başlığı logosu kırık görünmüyor: paket kendi logosunu yeni `flxa_package_logo_url` filtresiyle verir (stil `gradient` / `pastel` ile birlikte).

## 1.7.19
- Yönetim paneli ve giriş ekranı sekme simgesi sol menü logosuyla aynı sırayı izler: site simgesi, yoksa kurum profili simgesi (ön ayarlar), o da yoksa FluxWP. Önceden site simgesi seçilmemişse hep FluxWP görünüyordu.
- Pano sistem kontrolü listesinde `action_url` olmayan satırlar PHP uyarısı vermiyor.

## 1.7.18
- PWA manifestosu ve oturum kontrolü ortak önbelleksiz başlıkları kullanır. Service worker'ın bir günlük önbelleği durur.

## 1.7.17
- Sol menünün başındaki ve giriş ekranındaki logo artık sitenin kendi simgesi: önce Flux Admin ayarlarındaki logo, sonra kurum profili simgesi (ön ayarlar doldurur: Yeşil Türkiye, Qurban Global…), sonra WordPress site simgesi; hiçbiri yoksa FluxWP işareti. Yeni filtre `flxa_logo_src`.

## 1.7.16
- Koyu modda WordPress güncelleme çıktısı (Eklentileri/Temaları/Çevirileri güncelle) açık zeminde kalıyordu: iframe ekranları artık yönetim temasının rengini (açık/koyu) ve yazı tipini kullanıyor. Eklenti "Ayrıntılar" penceresi de koyu temaya uydu.
- Renk değişkenleri ayrı dosyada (assets/css/tokens.css); admin.css ve yeni iframe.css bunu kullanır.

## 1.7.15
- Çevirilerde yer tutucuların (%s, %d, {ad}) yanında silinmiş boşluklar geri geldi (TR, DE, ES, FR, PT, RU, AR); .po/.mo/.l10n.php/JSON paketleri güncellendi.

## 1.7.14
- PWA sign-in checks pause while the tab is hidden and run immediately when it returns. The two-minute watch starts at 2 s and steps out to 15 s when the answer does not change. Errors and HTTP 429 back off exponentially up to 60 s, with one request in flight.

## 1.7.13
- Remove legacy translation response framing from source IDs and all language packs; headings no longer display literal newline escapes.
- Preserve singular/plural message boundaries and printf arguments in English source IDs and all native language packs; prevent count labels from breaking populated screens.
- Refresh current English and Turkish product screenshots and browser walkthroughs, including mobile and dark views.


## 1.7.12
- Add native WordPress language packs for German, Spanish, French, Brazilian Portuguese, Japanese, Simplified Chinese, Arabic and Russian. English-keyed JSON catalogs preserve legacy gettext compatibility; no Flux Lang dependency.

## 1.7.11
- Qurban Global Preset logosu eklendi (degrade + pastel).

## 1.7.10
- Kullanılmayan bir paket logosu kaldırıldı.

## 1.7.9
- Çağrı merkezi artık tüm kanalların (WhatsApp, site sohbeti…) tek gelen kutusu: uygulama değiştiricide, mobil alt çubukta, hızlı işlemlerde ve PWA kısayolunda "WhatsApp" yerine "Mesajlar"; panel kutucuğu "Okunmamış mesaj".

## 1.7.8
- Sol menüyü daralt/genişlet düğmesi 783–960 piksel ekranlarda da görünür. Düğmenin adı ve erişilebilir durumu açık/kapalı menüyü izler; uygulama ekranlarında genişletme otomatik daralmaya takılmaz.
- Dar menüde grup ve eklenti alt bağlantıları tek bir ortak açılır panelde gösterilir. Simge değişince panelin başlığı, bağlantıları ve konumu güncellenir; WordPress’in ayrı alt menü kartları üst üste açılmaz.
- Açılır panel fare geçişini, klavyeyle dolaşmayı ve Escape ile simgeye dönmeyi destekler; uzun listeler panel içinde kayar.

## 1.7.7
- Eksik çeviriler eklendi. Arayüz WordPress dilini izler: Türkçe sitede Türkçe, İngilizce sitede (en_US ve en_GB gibi) İngilizce metin gelir.


## 1.7.6
- Giriş ekranı: "Beni hatırla" işaretlenince artık görünüyor. WordPress 7.x işaretli kutuyu tema renginde zemin + beyaz tik olarak çiziyor; giriş stilimizdeki kutu zemini bu zemini eziyordu, beyaz tik beyaz zeminde kayboluyor ve kutu tıklanmıyor gibi görünüyordu. İşaretli kutu panel rengini alıyor; odak halkası ve yanındaki "?" yardım düğmesi de panel renklerine uyuyor.

## 1.7.5
- Metinler: MCP sunucusu artık Flux AI & MCP eklentisinde; "Flux SEO & MCP" ve "Flux AI ›" adresleri "Flux AI & MCP" oldu.

## 1.7.4
- Tarih ve "… önce" metinleri artık kullanıcının dilinde, tek ortak yardımcıdan (FluxWP `flx_date` / `flx_time_ago`, flx-brand 1.1.0): "31 minutes önce", "August 10" gibi Türkçe/İngilizce karışımı kalmadı; çekirdek dil paketi inmemiş olsa da TR ve EN ay/gün adları doğru.

## 1.7.3
- Kaldırılan Flux Updater (flx-updater) için menü grubu, ikon, rozet ve sayfa başlığı kayıtları silindi; güncelleme menüsü birleştirmesi yalnız FluxWP Panel'e (flx-setup) bakar.

## 1.7.2
- Sol menü: üst (logo + arama) ve alt (kullanıcı) yerinde sabit, yalnız orta kayar. 1.7.0'daki geçiş efekti kaldırıldı; kayan kartlar arama kutusunun altında yarı saydam görünmüyor, net kesiliyor. Menünün sonuna gelince kaydırma sayfaya geçmiyor ve Mac/iOS esnemesi yok.

## 1.7.1
- Koyu modda sayfa yenilenince eklenti kutularının önce beyaz görünüp sonra koyulaşması giderildi: koyu tema koruması artık sayfa yüklendikten sonra değil, ilk boyamadan önce çalışır (`<head>` içeriği koruma bitene kadar gizler). JS ile sonradan çizilen veya açılan kutular da bir sonraki boyamadan önce koyulaşır.
- Uygulama ekranlarında (Görevler, Çağrı Merkezi, Stüdyo, Sosyal) JS yüklenene kadar zemin açık görünmez.

## 1.7.0
- Tema düğmesi: tıklama artık her seferinde açık ↔ koyu geçer. Eski otomatik → açık → koyu döngüsünde cihaz koyu temadayken üç tıklamanın ikisi görünürde hiçbir şey değiştirmiyordu. "Sistem (cihaza göre)" düğmenin menüsünden seçilir (Açık / Koyu / Sistem, seçili olan işaretli). Dokunmatik ekranda ilk dokunuş menüyü açar.
- Tema seçimi diğer açık sekmelere ve geri tuşuyla dönülen sayfaya da uygulanır; kaydedilemezse uyarı çıkar.
- Sol menü kaydırılınca öğeler arama kutusunun altında keskin kesilmiyor, yumuşak geçişle kayboluyor (alt kısımda da).
- Koyu tema koruması (üçüncü taraf ekranlar): açık gri/beyaz ayırıcı çizgiler koyu çizgiye, siyah radyo/onay kutusu/çerçeve kenarlıkları görünür renge, eklenti giriş alanlarındaki koyu yazı açığa çevrilir. SVG grafiklerde beyaz zemin şeffaf, ızgara çizgileri ve koyu yazılar okunur; koyu gri yazı biçimli logolar (ör. Site Kit) metin rengine çekilir.
- Google Site Kit: yazı tipi panelle aynı (Figtree); koyu temada Material radyo, onay kutusu, metin alanı, açılır liste ve menüler panel renklerinde.

## 1.6.13
- Telefon yatayken dar menü sağda (iPhone'da çentik/kamera çoğu zaman solda kalır). Çentik hangi taraftaysa safe-area boşluğu bırakılır; alt menü kartları ve ipuçları sola açılır; "AI'ya sor" düğmesi menünün soluna kayar.

## 1.6.12
- Favicon yenilendi: FluxWP işareti beyaz kontur ve ince gölge çizgisiyle, tam kare zemin yok (SVG, favicon.ico, 32 px PNG). Uygulama simgeleri değişmedi.

## 1.6.11
- Ortak sayfa başlığı (telefon): tek düğmeli sayfalarda başlık solda, düğme sağda aynı satırda (%50 / %50); düğme yazısı ve altındaki durum metni sağa hizalı, gerekirse alt satıra kayar.
- Ön ayar paketlerinin yeni logoları (menü ve sayfa başlığı için).

## 1.6.10
- Uygulama simgesi (iOS ana ekran, PWA): içteki FluxWP işareti büyütüldü. Simge adreslerine sürüm eklendi, cihazlar yenisini alır.

## 1.6.9
- Flux Setup'ın sayfa başlığındaki adı "FluxWP Panel".
- Ortak sayfa başlığı telefonda: logo başlığın solunda kalır (ayrı satıra düşmez), açıklama en çok 2 satır. Başlığa taşınan uyarılar başlığın altına alınır.
- Menü düzenleyici telefonda taşmıyor: ad ilk satırda, düğmeler alt satırda; "Görünür" düğmesi yalnız simge.
- Telefonda yan menü: dokunulan öğede gri hover/odak rengi takılı kalmıyor (yalnız geçerli sayfa vurgulu); menü açıkken "AI'ya sor" düğmesi menünün üstüne binmiyor.

## 1.6.8
- Favicon: site simgesi seçilmemişse yönetim paneli, giriş ekranı ve (Flux SEO yoksa) ön yüz yeni FluxWP simgesini gösterir (SVG, açık/koyu uyumlu + PNG). Site simgesi (Görünüm › Özelleştir › Site kimliği) seçildiyse o kullanılır. PWA simgeleri FluxWP simgesiyle yenilendi. Filtre `flxa_favicon`.

## 1.6.7
- Flux Setup 1.0 (Flux Updater ile birleşti) için: `flx-setup` menüsü Güncellemeler'in yerini alır (tek başına kart, rozet, WordPress güncellemeleri alt menüsü, logo, sayfa başlığı). Eski `flx-updater` menüsü de tanınmaya devam eder. `flxa_standalone_items` varsayılanı `flx-setup`, `flx-updater`.

## 1.6.6
- Güncellemeler (Flux Updater) sol menüde artık hızlı erişim kutucuklarının hemen altında, grupsuz ve başlıksız kendi kartında duruyor (Sistem grubundan çıktı). Daraltılmış menüde de kutucukların altında tek simge. Kişi öğeyi sabitler ya da "Diğer"e taşırsa o tercih geçerli. Filtre `flxa_standalone_items` (varsayılan `flx-updater`).

## 1.6.5
- Düzeltme: genel bağlantı rengi artık eklentilerin bağlantı-düğmelerini ("Yeni menü" gibi `<a>` düğmeler, sekmeler) ezmiyor; koyu düğmede koyu yazı sorunu giderildi. Düğme yazı rengi (`--flxa-on-accent`) vurgu rengine göre otomatik (açık vurguda koyu yazı), `flxa_on_color()`. Koyu tema koruması açık rozet/düğme üstündeki koyu yazıyı artık açık renge çevirmiyor.

## 1.6.4
- Ortak sayfa başlığı düzeni: logo + başlık + açıklama solda, aksiyon butonları sağda sabit; butonun yanındaki durum metni (ör. "Son kontrol") butonun altına alınır. Dar ekranda aksiyonlar alta iner.

## 1.6.3
- FluxWP paket sayfalarında ortak başlık: başlıkta logo yoksa paketin logosu eklenir, açıklama satırı yoksa paketin kısa açıklaması yazılır (Flux Backup'taki gibi). Uygulama ekranları (WhatsApp, Görevler, Stüdyo, Sosyal, TV Kumandası) dokunulmaz. Filtreler `flxa_page_heads`, `flxa_package_heads`, `flxa_page_head_skip`.
- Üçüncü parti eklentilerin beyaz SVG menü simgeleri (Hostinger, Ödemeler vb.) açık temada görünmüyordu; artık maske olarak çizgi simgeler gibi boyanır, iki temada da okunur.

## 1.6.2
- FluxWP imzası: Flux ekranlarının alt satırında küçük FluxWP logosu ve fluxwp.com bağlantısı. Ortak modül `includes/flx-brand` (kaynak FluxWP/fluxwp `tools/brand`); kurulu Flux paketlerinden en yeni sürümü bir kez yüklenir, `flx_brand_show` filtresiyle gizlenir.

## 1.6.1
- Düzeltme: koyu mod rengi tanımlamayan temalarda (theme.json `custom.dark.primary` yok) "Array to string conversion" uyarısı (includes/helpers.php). WordPress bu durumda tüm ayar dizisini döndürüyordu; artık yalnız metin değeri kullanılıyor.

## 1.6.0
- Yeni paket logoları (FluxWP ikon seti): tutarlı çizgi ikonlar, 5 renk grubu (yönetim, bakım, iletişim, içerik, ticaret). Eksik olan Analytics, App, Lang, Migrate, QR Menu, Roles, Setup, Social, Speed, Studio, Staff, TV logoları eklendi.
- Görünüm › Paket logoları: Degrade (varsayılan) ya da Pastel. Sol menü, Flux Updater ve FluxWP App bu seçimi izler. Filtre `flx_logo_style`, yardımcılar `flxa_logo_style()` ve `flxa_logo_file_url()`.

## 1.5.0
- Vurgu rengi varsayılan olarak sitenin tema rengini alıyor (FluxWP temasında indigo; ön ayar ya da Görünüm › Düzenleyici › Stiller değiştirdiyse o). Ayarlarda temanın rengi seçilirse saklanmaz, tema değişince panel de değişir. Filtre `flxa_default_accent`.
- Arka plan, kart, çizgi ve yazı tonları vurgu renginden türetiliyor (yeşilimsi sabit tonlar kaldırıldı); giriş ekranı, uygulama değiştirici ve PWA sayfaları da.

## 1.4.1
- Daraltılmış menüde her grubun kendi simgesi var (İletişim zarf, Bağış kalp, İçerik sayfa, Büyüme grafik, Ekranlar kutu, Sistem dişli). Kayıtlı rol düzenlerinde de grup adından tahmin ediliyor, olmazsa ilk öğenin simgesi kullanılıyor (filtre `flxa_group_icon`). Önceden özel düzenlerde hepsi "•••" görünüyordu.
- Açılan grup listesi, fare listenin ya da simgenin üstündeyken artık kapanmıyor.
- Üzerine gelme rengi koyu gri yerine çok açık yeşil ve yumuşak geçişli. WordPress'in soldaki koyu çizgisi kaldırıldı.
- Seçili alt menü öğesi açık zeminli ve sağında › işareti var.
- Grup başlıkları kalın değil.
- "Diğer" grubunda (elle düzenlenmemiş menüde) önce bizim eklentilerimiz, sonra diğerleri alfabetik sırada.
- "Menüyü düzenle" artık altta sabit değil, menü listesinin sonunda duruyor.
- Sol alttaki tema düğmesi kaldırıldı (üst çubukta duruyor), yerinde çıkış yap simgesi var.
- Sayfa geçişinde göz kırpma giderildi: sol menü ilk karede son hâliyle (kartlar, gruplar, sabitlenenler) boyanıyor, üst çubuk JS çalışmadan önce iki satıra taşmıyor. Yalnız içerik alanı değişiyor.
- Açık sayfanın alt menüsü ve o sayfanın grubu da elle kapatılabiliyor; tercih hatırlanıyor.
- Ekran daraltılınca (783–960 px ya da daraltılmış menü) sabitlenenlerin alt menüleri üst üste açılmıyor; yalnız üstüne gelinen öğenin listesi açılıyor.
- Sol üstte yalnız kurumun yaprak ikonu görünüyor. Ayarlar › Yönetim teması › Logo seç ile değiştirilebilir (filtre `flxa_logo_url`). Site simgesi artık kullanılmıyor.

## 1.4.0
- Sol menü yeniden tasarlandı (C tasarımı). En sık kullanılan sayfalar üstte kutucuk: varsayılan Başlangıç, Çağrı Merkezi, Görevler ve Bağışlar. Kişi sağ tıkla sabitleyip kaldırabilir, hiç dokunmadıysa varsayılanlar gelir (filtre `flxa_default_pins`). Açık sayfanın alt menüsü varsa o kutucuk tam satıra geçer ve alt menüsünü gösterir.
- Gruplar beyaz kartlar, her öğenin renkli simge kutusu var. Kapalı gruplar tek satır (ad + öğe sayısı). Yeni varsayılan gruplar: İletişim, Bağış, İçerik açık; Büyüme, Ekranlar ve Sistem kapalı (filtre `flxa_default_groups`). Açık sayfa kapalı bir grubun içindeyse grup açılır, menü o öğeye kayar.
- Tekrarlar birleşti: Flux Updater varsa Başlangıç altındaki "Güncellemeler" onun altına "WordPress güncellemeleri" olarak taşınır. Site Analitik varsa WooCommerce "Analiz" ana menüsü kalkar, raporları Site Analitik altına "Mağaza: …" olarak girer (filtre `flxa_merge_duplicates`).
- Altta kişi kartı (fotoğraf, ad, rol) ve tek tema düğmesi: tıkladıkça otomatik → açık → koyu.
- Daralt düğmesi sağ üstte, `[` tuşu da daraltır/genişletir. Daraltılmış menüde sabitlenenler simge, her grup tek simge; üstüne gelince öğeleri yanda açılır. Açılan liste simgesine okla bağlanır, simge vurgulanır.
- Kayıtlı rol menü düzeni olan sitelerde gruplar o düzende kalır; yeni gruplar için Menüyü düzenle'de varsayılana dönülebilir.

## 1.3.3
- Flux Speed kuruluysa Sistem kontrolü orada açılıyor (Performans › Sistem Kontrolü). Ayarlar › Yönetim teması'ndaki "Sistem kontrolü" sekmesi gizleniyor, eski adres oraya yönlendiriliyor. Başlangıç kutusu ve aracındaki bağlantılar zaten `flx_system_checks_page_url` filtresiyle oraya gidiyor. Flux Speed yoksa her şey eskisi gibi çalışıyor.

## 1.3.2
- Tam sayfa açılan detay ekranlarında (ör. Görev'de toplantı detayı) sol menü ve üst çubuk artık kararmıyor. İçerik alanını opak biçimde tümüyle kaplayan bir modalın perdesi yoktur, bu yüzden sayfa gibi sayılıyor. Perdeli modallarda (ör. Stüdyo "Alanı düzenle") karartma sürüyor.

## 1.3.1
- Modallar: bir eklentinin modalı açıkken onun perdesi sol menüyü ve üst çubuğu örtmüyorsa Flux Admin onları da karartıyor ve tıklanamaz yapıyor. Modal artık menüye yapışık durmuyor, sol menünün kenarındaki ince açık çizgi de kayboluyor. Modallar `aria-modal="true"` ya da `data-flxa-modal` ile tanınıyor, `data-flxa-nodim` ile çıkılabiliyor. Elle bildirmek için `FLXA.modal(true|false)`.
- Güvenli alan: `--flxa-safe-top/right/bottom/left` CSS değişkenleri, `FLXA.safeArea()` ve `flxa:safearea` olayı. Üst çubuk, sol menü, Flux AI paneli ve mobil alt bar bu boşluklarla bildiriliyor, eklentiler tam ekran sayfa ve modallarını bunlara göre yerleştiriyor. Sözleşme: docs/flx-admin/GUVENLI-ALAN.md.

## 1.3.0
- Menü düzenleyici: her menü öğesinde "Nerede görünsün" düğmeleri (Web / Mobil / Masaüstü). Web kapalı öğe panelin sol menüsünde görünmez ama uygulamada görünür; Mobil/Masaüstü kapalı öğe o uygulamada görünmez. Düğmeler yalnız Flux App kuruluysa çıkar (filtre `flxa_menu_platforms`; okumak için `flxa_menu_platform_off( $user )`).

## 1.2.1
- Daraltılmış sol menü (Görevler / WhatsApp ekranındaki ince şerit ve dar ekran): alt menüler bazen hepsi birden açık kalıp üst üste binen kartlar gibi görünüyor, alt başlıklar bir sonraki kartın altında kesiliyordu. Artık aynı anda yalnız üzerine gelinen öğenin alt menüsü açılır; fare menüden çıkınca hepsi kapanır.

## 1.2.0
- Ortak liste kütüphanesi (paketler için): filtre çubuğu ve sayfalama tek yerden. Arama tek satırda, yanında "Filtreler" düğmesi; altında 2 temel filtre, diğerleri düğmeye basınca açılan panelde (seçili ek filtre sayısı düğmede rozet, panel açık/kapalı durumu hatırlanır). Filtre seçince liste kendiliğinden yenilenir, "Filtrele" düğmesi gerekmez; boş alanlar adrese yazılmaz; filtre varken "Temizle".
- Sayfalama: "21–40 / 160", telefonda büyük dokunma alanlı sayfa düğmeleri ve sayfa başı kayıt seçimi (10 / 20 / 50 / 100, filtre `flxa_list_per_page_options`); seçim liste başına kullanıcıya kaydedilir.
- Paketler `flxa_list_form_attrs()`, `flxa_list_per_page()`, `flxa_list_pagination()` ile kullanır; Flux Admin yoksa kendi eski çıktılarına düşer. Sözleşme: docs/flx-admin/LISTE-API.md. Paketlerin geçişi kendi sürümlerinde yapılır (ilk Flux Certificates).

## 1.1.11
- Sayfa geçişinde beyaz ekran kalktı: panel sayfası sunucuda tamamlanınca tek seferde gönderilir. Yeni sayfa gelene kadar eski sayfa, sol menü, üst çubuk ve ilerleme çubuğu ekranda kalır; sonra içerik yumuşakça değişir, menüler yerinden oynamaz. Önceden yarım gelen sayfanın boş içerik alanı bir an beyaz görünüyordu. Güncelleme ve içe aktarma ekranları hariç (ilerlemeyi satır satır gösterirler); filtre `flxa_hold_paint`.

## 1.1.10
- Mobil yan menü: alt menüsü olan bir öğenin adına (ör. Güncellemeler, Yazılar) dokununca doğrudan o sayfaya gidilir. Önceden WordPress ilk dokunuşu yutup alt menüyü açmaya çalışıyordu; sayfa açılmıyordu. Alt menüyü sağdaki ok açar, dokunma alanı büyütüldü (48×44).
- Alt menülerde "Diğer" yalnız en az iki az kullanılan öğe varsa oluşur; tek öğe olduğu yerde görünür.
- Geniş tablolar (ör. Güncellemeler'deki paket listesi): sığmayan tablo kendi kutusunda yatay kayar, sayfa telefonda yana kaymaz. WordPress'in liste tabloları ve ayar tabloları olduğu gibi kalır.
- Flux AI menüsünde paket logosu görünür (assets/logos/flx-ai.svg).
- Kalıcı oturum (1.1.6) artık yalnız uygulamadan (PWA) yapılan girişlerde verilir. Tarayıcıdaki girişler eskisi gibi tarayıcı kapanınca düşer. Önceden yönetici hep oturumlu kaldığı için site LiteSpeed önbelleği olmadan, yavaş açılıyordu.

## 1.1.9
- Açılır listeler (select): başka bir eklentinin CSS'i `background` kısayoluyla arka planı sıfırladığında ok simgesi kutunun içini dolduruyordu (ör. Çağrı Merkezi > Ayarlar > Bağlantı bilgisi). Ok artık her zaman tek ve sağda; çoklu seçim kutularında ok yok.
- Flux Donate (ortak sistem kontrolü kütüphanesi) kurulu değilken Başlangıç ekranı hata veriyordu (`flx_system_checks_summary()` tanımsız). Özet artık kütüphane olmadan da hesaplanır.
- Mobil: klavye açıkken alt bar gizlenir (yazı alanına odaklanınca ya da görünür alan küçülünce), kapanınca geri gelir. WhatsApp ekranında klavye açıkken uygulamanın kendi görünür alan ayarı geçerli; mesaj kutusu doğrudan klavyenin üstünde.

## 1.1.8
- Bağış sayıları: bir WooCommerce siparişi (sepette birden çok bağış satırı) tek bağış sayılır. "Onay bekleyen" sayacı (Flux Donate 2.0.9+ varsa flxb_pending_count()), Panel'deki bugün / bu ay adetleri ve Bağışlar modülünün son bağışlar listesi (sipariş tek satır, toplam tutar, "N kalem"). Tutar toplamları değişmedi.

## 1.1.7
- Uygulama (PWA) açılışı: simgeye basınca önbellekteki hafif açılış ekranı (logo + ilerleme çubuğu) anında görünür, panel arkada yüklenir. Service worker navigation preload ile sayfa isteği beklemeden yola çıkar; açılış adresine gelen boş preload isteği sunucuda paneli ikinci kez oluşturmaz.

## 1.1.6
- Mobil yan menü: WhatsApp ekranında menü uygulamanın arkasında açılıyordu (görünmüyordu); artık her ekranda önde. "Daha" ve ☰ ilk dokunuşta açılır/kapanır, Esc ve sola kaydırma kapatır. Açılış efekti yenilendi (yumuşak kayma, öğeler sırayla belirir, arka plan bulanıklaşır).
- Uygulama (PWA): Google ile giriş sonrası tekrar giriş sayfasına düşme döngüsü düzeltildi. Uygulama kapsamı sitenin köküne alındı (giriş sayfası uygulama içinde açılır); uygulamadaki giriş sayfası oturum açılınca kendiliğinden panele geçer. Girişler kalıcı çerezle yapılır (uygulama kapanınca oturum düşmez).
- Sayfa yüklenirken en üstte ince ilerleme çubuğu.
- WhatsApp / Görevler ekranında (masaüstü) sol menüyü genişletme / daraltma düğmesi; tercih bu ekranlar için hatırlanır.
- Alt bar ve sol menü WhatsApp / Görevler ekranında da panel yazı tipiyle; alt bar her ekranda birebir aynı.

## 1.1.5
- Masaüstü WhatsApp / Görevler ekranı: uygulama üst barın altından başlayıp ekranın altında biter. Önceden üst bar kadar (32 px) aşağı taşıyordu; mesaj kutusu ve modalların alt kısmı (Kaydet) kesiliyordu.

## 1.1.4
- Mobil: bir modal / alt sayfa açıkken (Flux Tasks "Yeni görev", WhatsApp pencereleri, WordPress ortam penceresi vb.) alt bar arkaya alınır; modal ve Kaydet / Oluştur düğmeleri alt barın önünde görünür.

## 1.1.3
- Sayfa geçişi: üst bar, sol menü ve mobil alt bar geçişte yerinde kalır, yalnız içerik değişir. Sol menü kaydırma yerini korur (aşağıdaki bir sayfaya geçince menü başa dönmez), kapalı gruplar ilk boyamada kapalı gelir (açılıp kapanma zıplaması yok).

## 1.1.2
- Daraltılmış sol menü: kapalı gruplar ("Diğer" vb.) artık tüm öğelerini listelemez, tek "•••" simgesi olarak durur. Üzerine gelince (veya tıklayınca) grubun öğeleri simge ve adlarıyla sağda liste olarak açılır.
- Sol menüde üstte sabit kalan logo/arama alanının arka planı artık saydam değil; kaydırılan öğeler altından görünmüyor (alttaki sabit alanla aynı).
- Mobil: panel artık iPhone alt çizgi / çentik alanını hesaba katıyor (viewport-fit=cover). Alttaki sahte boşluk gitti, alt bar her ekranda WhatsApp ekranındaki gibi alttan hafif boşluklu; sol menünün altındaki sabit alanın altında saydam şerit kalmıyor.
- Mobil: yanlışlıkla yakınlaştırma kapalı (iki parmak ve çift dokunma).
- Arama: yazarken her tuşta değil, yazma durunca aranıyor (debounce); Enter beklemeden sonucu açar. Arama penceresinde kapat (✕) düğmesi var, mobilde de.

## 1.1.1
- Sol menüde her eklentinin her zaman simgesi var: FluxWP paketleri kendi renkli logolarıyla (Bağış, WhatsApp, Görev, Sertifika, Form, İletişim, SEO, Güncelleyici, Yedek), simgesi olmayan eklentilere adından tahmin edilen çizgi simge, o da yoksa baş harf rozeti.
- Sol menü: üstte logo + arama, altta "Menüyü düzenle" + kullanıcı sabit; aradaki liste kayar (daraltılmışken de). Daraltılmış menüde simgenin üzerine gelince adı sağda ipucu olarak çıkar, alt menüler kaydırılmış listede de doğru yerde açılır.
- Açık alt menünün arka planı WordPress renk şemasından (Modern, Mavi…) bağımsız, hep temanın renginde.
- Üst bar: sığmayan öğeler "…" düğmesinin altına toplanır; sağdaki arama, tema ve hesap hep görünür, alt satıra kaymaz.
- Koyu tema: eklentilerin sabit beyaz kutuları ve koyu yazıları otomatik koyulaştırılır / açılır (Flux Updater kartları, bildirimler vb.). WooCommerce ekranları artık koyu temadan hariç değil (eski varsayılan otomatik güncellenir); yalnız blok düzenleyici hariç.
- WhatsApp ve Görevler: üst bar görünür kalır; sol menü normal daralma animasyonuyla simgelere iner (özel sayfa animasyonu yok). Daralt düğmesi de aynı animasyonu kullanır.
- WhatsApp ve Görevler panelin açık/koyu temasını izler; ikisi hep aynı temada.
- Alt menülerde az kullanılanlar (Ayarlar, Şablonlar, Kuyruk, Kayıtlar, Sağlayıcılar, Sistem kontrolü…) sonda kapalı "Diğer" altında. Sağ tıkla herhangi bir alt menü öğesi "Diğer"e taşınır ya da yerine alınır (kişiye özel). Açık sayfa hep görünür.
- Logo, menü ve hesap bağlantılarında WordPress renk şemasının mavi/kırmızı hover rengi çıkmaz (Modern, Mavi, Gece yarısı… hepsinde denendi).
- Ekran ayarları / Yardım başlık satırının sağında normal düğme; Başlangıç'ta Modülleri düzenle'nin yanında.
- Başlangıç kutuları kapalıyken başlık dikeyde ortada.
- Telefon: hızlı işlemler kaydırmasız, 3 sütun kart (yazı iki satıra iner); sağ ve sol boşluk eşit 12 px; üst bar simgeleri okunur, sığmayanlar "…" altında yazıyla; Ekran ayarları / Yardım gizli.
- Telefon: WhatsApp ve Görevler'de panelin alt barı hep görünür, "Daha" yan paneli açar (önceden uygulama ekranlarında açılmıyordu).
- Form alanlarında kalın odak halkası kaldırıldı: odakta yalnız kenar çizgisi vurgu rengine döner. Komut paleti arama kutusunda çerçeve yok. Bağlantı ve düğmelerde halka yalnız klavyeyle gezinirken.

## 1.1.0
- Sol üst: logo ve site adı yan yana; yanında menüyü simgelere daraltma düğmesi.
- Sol menü genişliği kenarından sürüklenerek ayarlanır (200–420 px, kişiye özel; çift tık varsayılan). 150 px altına çekilince simgelere daralır.
- Üstteki Panel / WhatsApp / Görevler sekmeleri kaldırıldı; hepsi normal menü öğesi.
- Grup başlıkları tıklayınca açılır/kapanır (kişiye özel hatırlanır, açık sayfa olan grup hep açık). Az kullanılanlar "Diğer" altında kapalı başlar; rol düzeninde her grup için "Kapalı başlasın".
- Sağ tık (telefonda uzun basma): Üste sabitle / Sabitlemeyi kaldır, Diğer'e taşı / Yerine geri al, sabitlenenlerde yukarı/aşağı, yeni sekmede aç, rol menülerini düzenle. Sabitlenenler sürükle-bırakla sıralanır. Kişiye özel, sayfa yenilenmeden uygulanır.
- Rol menü düzenleyicisinde "Erişimi engelle": o menü rolden gerçekten kapanır, adresle açılırsa 403. Yönetici rolünde ve Başlangıç/Profil'de engellenemez.
- Yeni Ayarlar › Yetkiler: rol × yetki tablosu (İçerik, Site, WooCommerce, FluxWP eklentileri otomatik), aç/kapat ile gerçek WordPress yetkisi değişir; ilk değişiklikten önce yedek alınır, "Yedeği geri yükle". Yönetici sütunu salt okunur.
- Yeni Ayarlar › Görünüm: vurgu rengi, açık ve koyu tema için arka plan / sol menü / kart / yazı renkleri, yazı tipi (Figtree, sistem, özel), yazı boyutu, köşe yuvarlaklığı, yoğunluk.
- Form alanları modernleşti (odak ve üzerine gelince vurgu, yuvarlak köşe, vurgu renkli onay kutuları); WordPress sınıfları değişmedi.
- Başlangıç: üstte hızlı işlem çubuğu (Görev oluştur, WhatsApp, Sayfa ekle, Yazı yaz, Medya yükle + ayardan ekler). Görevler modülü: kapsam (bana atanan / oluşturduğum / tümü), liste ve grafik (durum, öncelik, liste, kişi) filtreleri, sayaçlar (açık, geciken, bugün, son 7 günde biten), halka grafik. Bağışlar modülü: dönem (7/14/30 gün) ve dağılım (tür / ödeme yöntemi) filtreleri, halka grafik. Filtreler kişiye özel, sayfa yenilenmeden değişir.
- Hızlı görev penceresi (Başlangıç, Görevler modülü, komut paleti): ad, liste, son tarih, öncelik, bana ata. Flux Tasks yoksa görünmez.
- WhatsApp ve Görevler artık tam sayfa değil: sol menü simgelere daralır, uygulama hemen sağında açılır (geniş ekran; Ayarlar › Genel'den kapatılabilir). Telefonda eski geçiş düğmesi kalır.
- Hızlı geçiş: menüde tıklanan sayfa önden hazırlanır (Speculation Rules, yalnız tıklanan bağlantı), sayfa geçişi yumuşak (View Transitions). Kapatılabilir.
- Mobil alt bar varsayılanı: Panel, WhatsApp, Görevler, Bağışlar (Yazılar yok).
- Flux Tasks menüsünde renkli logo.

## 1.0.0
- İlk sürüm: yönetim paneli için yeni tasarım (Figtree yazı tipi, yeşil vurgu, yuvarlak kartlar). Kapatınca WordPress'in standart paneli döner.
- Sol menü: gruplu (Genel, Uygulamalar, Bağış, İçerik, Site, Diğer), çizgi simgeler, akordeon alt menüler; daraltılınca simge şeridi + açılır alt menüler. Marka, uygulama sekmeleri (Panel / WhatsApp / Görevler, okunmamış rozetli), arama, kullanıcı ve tema düğmesi menünün içinde.
- Rol bazlı menü düzenleyici (Ayarlar › Yönetim teması › Menü ve alt bar): her rol için sürükle-bırak sıralama, yeniden adlandırma, gizleme, alt menü gizleme, grup ekleme/silme, başka rolden kopyalama, canlı önizleme. Gizlemek yetkiyi değiştirmez. Yeni eklentilerin menüleri "Diğer"e düşer.
- Mobil: alt bar (rol başına seçilebilen 4 kısayol + "Daha"), soldan açılan yan panel, sabit üst bar, güvenli alan (çentik) desteği.
- Flux Chat ve Flux Tasks tam ekran ekranlarında yalnız küçük uygulama geçiş düğmesi (Alt+1..9); o ekranların kendi arayüzüne dokunulmaz.
- Otomatik açık/koyu tema (cihaza göre), kişi başı tercih; koyu temanın kapalı kalacağı ekranlar ayarlanabilir (varsayılan: blok editörü, WooCommerce Yönetim).
- Başlangıç: karşılama + tarih, rol yetkisine göre özet kutucukları (bugünkü/aylık bağış, onay bekleyen, okunmamış WhatsApp, açık görevler, sistem kontrolü), modüller (son 14 gün bağış grafiği + son bağışlar, Görevlerim, Sistem kontrolü, Hızlı işlemler), "Modülleri düzenle".
- Komut paleti (Ctrl/⌘ K): menü, uygulamalar, işlemler ve içerik araması.
- Canlı rozetler WordPress Heartbeat ile (ek istek yok; varsayılan 60 sn; editör ekranlarında WP'nin aralığına dokunulmaz). Uygulama simgesinde okunmamış sayısı (Badging API).
- PWA: manifest, service worker (panel sayfalarını önbelleğe almaz, yalnız statik dosyalar), çevrimdışı ekranı, kısayollar, yükle kartı (iOS için ipucu). Sunucuya dosya koymadan admin-ajax üzerinden.
- Giriş ekranı tasarımı (isteğe bağlı).
- `flx_system_checks` / `flx_system_fixes` kaydı; Flux Updater simgesi.
- Filtreler: `flxa_apps`, `flxa_app_screens`, `flxa_counts`, `flxa_dashboard_stats`, `flxa_quick_links`, `flxa_menu_icons`, `flxa_pwa_manifest`, `flxa_pwa_shortcuts`.
- TR + EN çeviri.
