# Değişiklikler

## 3.4.0

- **Bağış makbuzu:** Flux Payment 3.1.0'ın makbuzu bağışlarda çalışır (Ödemeler › Makbuz'dan açılır). Makbuzda bağış türü, adet, adına bağış yapılan kişiler ve kurumsal bağışta firma unvanı ile vergi bilgileri yazar. Ödeme onaylanınca kendiliğinden gider.
- Teşekkür kartında ve ödenmiş bağışın linkinde "Bağış makbuzu" düğmesi, varsa resmî belgenin düğmesi. Bağış sayfasında makbuz kutusu: gönder, linki kopyala, resmî belge ekle. "Makbuzu yazdır" da yeni makbuzu açar.

## 3.3.0

- Bağış paneli: **"Son bağışlar"** listesi. Seçili dönemden bağımsız son 8 bağış, durumuyla birlikte görünür; satıra basınca bağış sayfadan ayrılmadan yandan açılır. Türe ve forma göre dağılım sağında durur.

## 3.2.0

- **Ödeme sayfası yenilendi.** Sayfa ortalı ve iki sütun: solda "Bilgileriniz" ve "Ödeme", sağda toplam tutar ile adına bağış yapılan kişiler ("× 1 adet"). Telefonda tek sütun. Düğmede tutar yazar ("900 ₺ öde"), altta ödemeyi alan kuruluş görünür ("EsnekPOS güvencesiyle").
- **Kurumsal bağış:** "Kurumsal" seçen kişi firma unvanı, vergi no (VKN ya da şahıs firmasında T.C. kimlik no) ve vergi dairesi yazar. Numara hane kontrolünden geçer. Bilgiler siparişe ve sipariş notuna kaydedilir, ödeme sayfasında bir daha gösterilmez. Türkiye'deki mağazalarda görünür (süzgeç: `flxb_wc_pay_company`).
- **Ödenecek bir şey kalmadıysa düz uyarı yerine durum sayfası:** ödenmiş bağışta teşekkür ve sertifikalar (bağlantı ve PDF), iptal edilende yeni bağış düğmesi, havale bekleyende IBAN ve dekont yükleme. Sohbetten güncellenen bağışın eski linki yenisine götürür (Flux Chat 3.2.1 ile). Kişinin iletişim bilgisi bu sayfalarda yazmaz.

## 3.1.2

- Birden çok kişi adına yapılan bağışta her sertifika gönderilir: kendi telefonu ya da e-postası olmayan kişinin sertifikası ödeyene gider. Önceden hazırlanıyor ama "Kişinin telefonu yok" denip gönderilmiyordu.
- 3.1.0'dan önce sohbetten açılmış, isim listesi "…" ile kesilmiş siparişlerde tam liste bağış kaydından okunur. Bağış sayfasındaki "Sertifikaları yeniden oluştur" eksik kişilerin sertifikasını da çıkarır.

## 3.1.1

- Ödeme sayfası yalnız siparişte eksik olanı sorar. WhatsApp'tan ya da ekipten gelen, adı ve telefonu kayıtlı bağışçı tek bir alan görür: "E-posta (isteğe bağlı)". Boş bırakıp doğrudan ödeyebilir.
- Siparişte kayıtlı ad, telefon ve e-posta ödeme sayfasında gösterilmez: linki başkası açarsa bu bilgileri göremez.

## 3.1.0

- Ödeme sayfası (personelin, WhatsApp asistanının ya da formun gönderdiği ödeme linki): en üstte "Bilgileriniz" bölümü var. Ad soyad ile e-posta ya da telefondan biri yeterlidir. E-postası olmayan siparişte kartla ödeme "Mail Boş Bırakılamaz" hatası veriyordu; düzeldi. Siparişte zaten olan bilgiler dolu gelir, eksik varsa kart bilgileri silinmeden alanın altında yazar.
- Ödeme sayfasında, siparişte ve e-postalarda adına bağış yapılan kişiler alt alta ve eksiksiz görünür. Telefonda özet tam genişlikte okunur.
- Flux Chat'ten ve ekipten açılan siparişlerde 3'ten fazla isim "…" ile kesiliyor, sertifikalar da bu listeden hazırlanıyordu; artık bütün isimler kaydedilir.

## 3.0.0

- Sürüm numarası 3.0.0 oldu: bütün FluxWP eklentileri artık aynı numaradan devam ediyor. Ayarlar ve veriler aynen kalır.
- Eklentinin dosyaları her istekte değil, yalnız gerektiğinde yüklenir; panel ve site daha az bellek kullanır.

## 2.71.0

- Bağış ekranlarının tamamı panelin ortak görünümüne geçti: liste, bağış kartı, bağışçılar, bağış ekleme, içe aktarma, bağış türleri, takip panosu, iş ortakları, raporlar ve ayarlar aynı düğme, alan, tablo, sekme ve pencereleri kullanır. Koyu temada ve telefonda da aynı düzen geçerlidir.
- Bağış listesi: filtreler tek düğmede toplanır, sütunlar "Görünüm" ile seçilir ve sıralanır, satırın herhangi bir yerine basınca bağış yandan açılır. Onay kodu tarihin altında durur; liste yana kaymadan ekrana sığar.
- İş ortakları, hesaplaşma, kurumlar, bağışçılar ve düzenli bağışlar da aynı tablo ve filtrelerle açılır.
- Takip: liste görünümü, yıl ve "yalnız gecikenler" seçimi sayfa yenilenince korunur.
- Bağış kartındaki kutuların sırası ve katlanmış hali yeniden kaydedilir. Bağış ayarları panel içinden sayfa yenilenmeden açıldığında da yüklenir.
- Kaydedilmemiş değişiklik varken sayfadan ayrılırken uyarı verilir (tür, iş ortağı, rapor ve ayar formları). Ayarlarda başka bir sekmeye geçince yazılanlar silinmez.
- Aynı sayfada birden çok form varken ödeme kutusu kendi formunun düğmesini bulur (Flux Forms 2.15.0 ile).

## 2.70.1

- Koyu temada bağış formundaki tür adları, tutarlar ve seçili dönem okunur (temanın koyu bağlantı rengi).

## 2.70.0

- Bağış, bağışçı, tür ve ayar sayfaları medya kütüphanesini ve telefon alanını beklemeden, sayfa yenilenmeden açılır.
- Ziyaretçi sayfaları daha hafif: "Bağış seçenekleri" bloğunun bağış türleri yalnız editörde okunur; sözleşme ve gizlilik sayfaları her istekte değil, yalnız sayfa yayından kalkınca, silinince ya da değişince yeniden kontrol edilir.
- Ekranlar panelin renklerini birebir kullanıyor: düğme, menü, sekme ve satırların üzerinde, basılı, seçili ve odak halleri her yerde aynı. Koyu temada kart ve alanlar çevresiyle aynı tonda; telefonda açılır menüler alttan tam genişlikte açılır.
- Sayfalar daha az iş yükler: ayarlar tek sorguda okunur, eklentinin dosyaları her açılışta yeniden taranmaz, ekranın verisi yalnız gereken GraphQL şemasıyla hazırlanır (Flux GraphQL 0.10.0 ile).

## 2.69.3

- Yüklenen dekontları yalnız oturum açmış sipariş sahibi ve yetkili personel görüntüleyebilir. Eski dosya bağlantıları kapatıldı. Bağış detayında dosyalar panel içinde açılır ve ödeme bilgileri kullanıcının dilinde gösterilir.

## 2.69.2

- Tarayıcıya gönderilen statik dosyalar artık ortak /assets/ dizininde içerik değişene kadar sabit kalan adlarla yayımlanır. Eski dosya adreslerini kullanan sayfa ve CDN önbelleklerini güncellemeden sonra temizleyin.

## 2.69.1

- Bağış listesi, kayıt düzenleme, raporlar ve ayarlardaki açılır menüler ortak ReUI bileşenine geçti. Form alanlarına tıklandığında görünen koyu çerçeve düzeltildi.

## 2.69.0

- Bağışlar için ReUI tablo ve form bileşenleri eklendi. Listeyi terk etmeden sağdaki panelden kayıt ayrıntılarını görebilir ve yetkinize göre düzenleyebilirsiniz.
- Bağış listesindeki tekrarlanan sayım ve toplam sorguları kaldırıldı. Listeler doğru sayfa boyutuyla açılıyor. Grafikler, takip panosu ve form düzenleyicisi ihtiyaç duyulduğunda yükleniyor.

## 2.68.1
- **Güncelleme sırasında ekran çökmez** (Ahmet): site bakımdayken (eklenti güncellemesi) GraphQL'in 503 cevabı artık veri sanılmıyor; ekran "Bu ekran yüklenemedi" diye komple düşmüyor. Okuma ~2,5 dakika kendiliğinden tekrar denenir; bu sırada ekranın üstünde "Site şu an yanıt vermiyor, yeniden deneniyor…" çubuğu görünür, ekran kullanılabilir kalır. Denemeler biterse çubukta "Tekrar dene" düğmesi olur ve arka planda 20 sn'de bir denenmeye devam eder.
- Bir ekran yine de hata verirse "Tekrar dene" ile sayfayı yenilemeden yeniden açılır; site bakımdan çıkınca kendiliğinden geri gelir.

## 2.68.0
- **Sipariş alındı sayfası, havale: iki sütun** (Ahmet): Havale bekleyen bağışta geniş ekranda solda yeni "Siparişiniz alındı" kartı (durum, bağış satırları, toplam, bağış no / tarih / ödeme), sağda havale paneli (IBAN, açıklama kodu, dekont yükleme). Sağ sütun kendi içinde kaydırılır, ikisi de sayfa kayarken yapışık kalır. Telefonda ve dar ekranda tek sütun (önce kart, altında panel). Klasik ve blok sipariş alındı sayfasında aynı; siteye özel renk/yazı tipi temadan gelir. Sayfanın altındaki "Order details" tablosu ve "Billing address" kutusu kaldırıldı (aynı bilgi kartta): bağışçı adı/adresi karta "Bağışçı" satırı olarak girdi; bu, havale dışında ödenmiş/başarısız/iptal kartlarında da geçerli.

## 2.67.0
- **Flux Payment zorunlu** (Ahmet): eklenti başlığına `Requires Plugins: flx-payment` eklendi; WordPress ve FluxWP Paneli kurulum/etkinleştirmede onu da ister. Flux Payment yoksa yöneticiye "Flux Payment'ı kur / etkinleştir" uyarısı çıkar, site bozulmaz. Havale hesapları, dekontlar ve ödeme hareketleri Payment'ta tutulur.

## 2.66.0
- **Ödedik / aldık kayıtları Flux Payment defterine** (Ahmet): İş ortakları'nda kuruma yapılan ya da kurumdan alınan ödeme eklenince Flux Payment açıksa deftere de yazılır: ödedik = gider, aldık = gelir (kişi = kurum, bağlantı = kurum ödemesi). Para, ödemeyi giren kişinin o para birimindeki nakit kasasından geçer (API'de `account` ile başka hesap seçilebilir). Ödeme silinince hareket iptal edilir; aynı ödeme deftere iki kez yazılmaz. Flux Payment yoksa hiçbir şey değişmez, deftere yazılamazsa ödeme yine kaydedilir. Geçmiş ödemelerin deftere aktarımı bu eklentide değil, Flux Migrate'ten elle başlatılır.

## 2.65.0
- **Kullanıcılar › Kurumlar** (Ahmet): sol menüde Kullanıcılar altında, Roller'in yanında yeni sayfa. Bağış getiren kurumlar ve uygulama yerleri tek listede; Tümü / Kurumlar / Uygulama yerleri sekmeleri (sayılarıyla), ad, grup ya da kişiyle arama. Sütunlar: tür, personel sayısı, Mesul, Muhasebe, anlaşma, durum. Veri Bağışlar › İş ortakları ile aynı (yeni veri modeli yok); "Yeni kurum" bağış getiren kurum olarak açılır.
- **Kurum kartı**: satıra basınca açılan pencerede kurum bilgileri, tarihli anlaşmalar, ödemeler ve yeni **Personeller** bölümü: kurumu bu olan kullanıcılar (rol, WhatsApp, e-posta, IBAN'ın son 4 hanesi; Mesul ve Muhasebe işaretli), ada basınca Kullanıcılar ekranında açılır. Üstte kısa özet: bu ay ve son 12 ayda getirdiği / gönderilen kayıt sayısı ve tutarı. "Mutabakat" düğmesi kurumun mutabakatını açar.
- İş ortakları kartında da aynı Personeller bölümü ve özet var (eski tek satırlık kişi listesi yerine).
- GraphQL: `FlxDonationPartnerRow`'a `isService`, `isSource`, `people`, `lead`, `accounting`; `FlxDonationPartner`'a `members` (`FlxDonationPartnerMember`) ve `stats`.

## 2.64.0
- **Kurum anlaşması** (Ahmet): İş ortakları'nda "bağış getiren" kurumun da tarihli anlaşmaları var; uygulama yeri anlaşması gibi tür ve seçenek bazında. Fiyat kuralı: **Kayıt başına fiyat** (ör. uygulama yerine 25 $ ödüyoruz, kurum 30 $ borçlanır), **Uygulama yerinin fiyatı + fark** (25 $ + 5 $ = 30 $; 0 = aynı fiyat) ya da **Ücret yok** (ana kurum; yalnız uygulama yerine gider yazılır). Anlaşma tarihlidir; sonradan değişse geçmiş aylar etkilenmez. Anlaşması olmayan kurum eskisi gibi bağış fiyatıyla hesaplanır.
- **Mutabakat**: kurumların bize borcu kurala göre hesaplanır (kayıt başına), satırda kural yazılır; aylık kartlar da aynı hesapla. Uygulama yeri olan ve bağış da getiren ortakta iki anlaşma ayrı tutulur.
- **Yetkililer**: kurum kartında kurumun **Mesul**'ü ve **Muhasebe**'si seçilir (FluxWP rolü olan kullanıcılar); kurumdaki kişiler (Kullanıcılar ekranında kurumu seçilenler) listelenir.
- Hazır kurulum (preset) eşitlemesi yalnız uygulama yeri anlaşmalarını yeniler; kurum anlaşmalarına dokunmaz.

## 2.63.0
- **Niyet çipleri yeni görünüm** (Ahmet, taslak B): Seçenekler tek bir sekme şeridinde (her sekme açık gri çerçeveli ve köşeleri yuvarlak, seçili sekme beyaz ve koyu çerçeveli, fiyat altında). Altında adet kutusu ile "Ara toplam" kutusu yan yana (adet × adet başına tutar, anında); mobilde alt alta. Ara toplam zemini `--flxwb-subtot-bg` ile siteden değiştirilebilir.

## 2.62.0
- **Niyet çipleri görünümü** (Ahmet): Seçenek görünümüne yeni "Niyet çipleri". Seçenekler (Nafile, Adak, Akika…) tek satırda fiyatlı çip, altında büyük "Kaç adet?" sayacı ve "Adet başına 6.000 ₺" satırı. Vekâletli türlerde her hissenin adı ve isteğe bağlı telefonu hep birlikte açık durur ("Hisse sahipleri"), "Diğerlerine uygula" tuşu korunur.
- **Sitedeki bağış formunda başlangıç fiyatı ve ek bağış**: Başlangıç fiyatlı türde (ör. Kurban 6.000 TL'den) "Daha fazla vermek istiyorum" ile adet başına tutar yazılabilir (boş = başlangıç fiyatı; altı yazılırsa uyarı, sunucu da kabul etmez). Türün ek bağışları (ör. "Zekât (isteğe bağlı)") hazır tutar tuşları (150 / 300 / 500 ₺; EUR/USD/GBP 25 / 50 / 75) ve boş "Diğer tutar" alanıyla seçilir. Ek bağış bölümü formun sonunda, vekâlet onayının hemen üstünde durur. Toplam anında güncellenir; sepette ve siparişte "Birim fiyat" ve "Ek bağışlar" satırları görünür. Ödeme alınınca bağış kaydı `price_up` ve `extras` ile açılır (Ek bağış ve başlangıç fiyatı üstü raporu, CSV, bağış detayı); takip kayıtları (adetler, süreç panosu) ek bağışı içermez. Siteden gelen bağış asistan, personel ve panelden açılanla aynı izlenir.
- **Tür listesi**: İki panelli formda (B) türün fiyatı ("6.000 ₺'den") artık başlık ve alt başlığın altında; uzun fiyat yazısı alt başlığın üstüne binmiyordu. Simge kutusu sade (açık zemin, seçilince dolu).
- Tür simgeleri: **Kuzu** ve **Kalp** yeniden çizildi; **Kitap**, **Hilal** ve **Açık eller** eklendi (eğitim, zekât, sadaka türleri için).
- Düzeltme: Başlık altındaki alanlar gizli bir öğeden sonra da başlığın altına iner (hisse kartları sağa sıkışıp kayboluyordu).

## 2.61.0
- **Başlangıç fiyatı** (Ahmet): Bağış türü düzenleme ekranında yeni "Fiyat ve ek bağışlar" kartı. "Seçenek fiyatları başlangıç fiyatıdır" açıksa kayıt adet başına daha yüksek birim fiyatla açılabilir (ör. 6.000 → 7.000, 16.000 → 20.000); altı kabul edilmez. Fark bağışta `price_up { base, price }` olarak durur; takip kayıtları yeni birim fiyatı taşır. Bağış ekle ekranında bu türlerde yüksek fiyat için gerekçe istenmez.
- **Ek bağışlar** (ör. zekât): Türe her satıra bir tane ek bağış adı yazılır ("Zekât | Zakat"). Kayda "6.000 + 1.000 zekât" gibi ek tutar eklenebilir: ödemeye eklenir, takip kayıtlarına (adetlere) bölünmez, bağışta `extras [ { key, label, amount } ]` olarak ayrı durur.
- **Takip**: Bağış detayında "Birim fiyat … (başlangıç fiyatı …)" ve "Ek bağış: Zekât 1.000 ₺" satırları; CSV dışa aktarımında "Başlangıç fiyatı üstü" ve "Ek bağışlar" sütunları; raporlara `extra`, `price_up`, `with_extra` ölçüleri ve hazır rapor "Ek bağışlar ve başlangıç fiyatı üstü" (türe göre). Veritabanı 2.6.0: `donations.extra_amount`, `donations.price_up`.
- API: `FLXB_Price_Flex` (`on()`, `extras()`, `unit_price()`, `clean_extras()`, `meta_for()`, `facts()`), `FLXB_Items::reprice()`. GraphQL `flxDonationAdd` girdisine isteğe bağlı `extras` (JSON). Flux Chat 1.82.0 asistan ve personel kaydında kullanır.

## 2.60.0
- **Referans kişilere kopya** (Ahmet): Flux Chat 1.75.0'da "bağışçıya giden mesajların kopyası referans kişilere de gitsin" ayarı açıksa (varsayılan kapalı), takip kaydından sahibine giden mesaj ve dosyanın (video, fotoğraf) kopyası kaydın referans kişilerine de gider; başında bağışçı adı ve kayıt no yazar. Panelde elle seçilen numaraya gönderimde kopya gitmez. Geçmişte "Referans kişilere kopya gitti" satırı.

## 2.59.2
- **Dosya ön izleme penceresi**: "Open in new page" düğmesi Türkçe ("Yeni sayfada aç"). Dua PDF'inin süresi dolmuş bağlantı hatası Flux Qurban 0.8.1 ile giderildi.

## 2.59.1
- **PHP uyarısı giderildi**: `FLXB_Partners::type_ids()` `type_ids` anahtarı olmayan iş ortağı satırında "Undefined array key" uyarısı veriyordu; eksik anahtar boş (tüm türler) sayılır.

## 2.59.0
- **Bağış türleri listesi sadeleşti**: Üstte sayaçlı sekmeler (Tümü, Açık, Kapalı, Arşiv). Her satırda küçük görsel (yoksa baş harf), ad ve kategori; fiyatlar çip olarak, aynı fiyatlı seçenekler tek çipte ("Nafile, Adak, Akika, Şifa 6.000 ₺"), fiyatı açıklanmamış seçenek kesikli çerçeveli. Açık/kapalı satırdaki anahtarla değişir; arşive alma ikon düğmesi, arşivde "Geri al". Kısa kod listeden kalktı (düzenleme ekranında duruyor); tarih ve form sütunları yalnız bir türde varsa görünür. "Toplanan" tutarı türün bağış listesine gider. Sıralama okları yalnız "Tümü" görünümünde. Örnek tür yükleme kartı katlanır.
- **Düzenleme ekranı: seçenekler tablo oldu**: Her seçenek tek satır (ad, TL/USD/EUR fiyatları, aktif, ayrıntı, sil); anahtar, birim, seçim başına birim ve rozet "ayrıntı" ile açılır, kapalıyken satırın altında kısa özet. Türü silme bağlantısı Yayın kartının altına taşındı.
- **Seçenek alanları (paketlerden)**: Paketler `flxb_option_fields` süzgeciyle türe ve seçeneğe seçim alanı ekler (ör. Flux Qurban: dua ve dua PDF şablonu). Türde seçilen değer, altındaki tüm seçeneklerin varsayılanıdır ("Türdeki gibi: …"); seçenek ayrıntısında başkası seçilebilir. Değerler tür meta'sında ve seçenekte `ext` olarak durur, `FLXB_Types::option_ext()` okur.
- **Para birimi başlıkları**: Fiyat sütunları "TL ₺", "USD $", "EUR €" gibi kod + sembolle görünür.
- **Başka para birimi**: Ayarlar › Para birimlerinde dört yaygın birimin yanında "Başka para birimi ekle" listesi: WooCommerce'in bildiği tüm para birimleri eklenebilir (sembol WooCommerce'ten).
- GraphQL: `FlxDonationTypeRow` yeni alanlar `priceChips { labels amount muted }`, `imageUrl`, `openEnded`; `FlxDonationTypeForm` `optionFields`, `ext`, `currencySymbols`; seçenek ve kayıt girdisinde isteğe bağlı `ext` (eklemeler, kırıcı değişiklik yok).

## 2.58.0
- **Panoda ileri tarihli kartlar kapalı gelir**: Hedef tarihi henüz uzak olan (erken pencereye girmemiş) kartlar sütunda "İleri tarihli (N)" satırı altında toplanır; tıklayınca açılır. Sütun içi arama kapalı kartları da bulur. Bugünkü ve geçmiş hedefli kartlar her zaman görünür.

## 2.57.0
- **Bağış türü düzenleme ekranı yenilendi**: Sekmeli düzen (Genel, Fiyatlar ve seçenekler, Takip ve kişi adına, Çeviriler, Online sayfa); Yayın kartı sağda sabit. Seçenek satırları kompakt: ad, anahtar ve TL/USD/EUR fiyatları yan yana, birim/adet/rozet/aktif ikinci satırda. Bağlı formlar Genel sekmesinde, bağış kuralları (serbest tutar, adet, düzenli bağış) ayrı kartta; en düşük tutar yalnız serbest tutar açıkken, en fazla adet yalnız adet açıkken görünür.
- **Kaldırıldı**: "Etin tamamı ihtiyaç sahiplerine verilir" seçeneği (tür alanı ve kayıt satırına yazılması; GraphQL `meatToNeedy` uyumluluk için kaldı, hep `false` döner ve girdisi yok sayılır). Eski değerler yok sayılır, veri taşınmaz.

## 2.56.0
- **Takip panosu: kartta PDF ve video hızlı butonları.** Kartın altında, işlem düğmesinin yanında ikon butonlar: dua PDF'i (`flxb_track_docs` süzgeciyle paket verir) ve kaydın videoları. Tıklayınca ortak ön izleme penceresi açılır (PDF çerçevede, video oynatıcıda); pencerede İndir, Yeni sayfada aç ve gönderim düğmeleri var. Ön izleme penceresi `@fluxwp/ui` `FilePreview` bileşenidir (Flux Chat'in PDF çerçevesiyle aynı görünüm).
- **Sütun adı: "Dosya gönderildi" → "Video geldi"** (`col_delivered`, yalnız varsayılan; türün/ön ayarın kendi etiketi geçerli kalır).
- **Gönderim seçenekleri** (kart ön izlemesi ve kayıt yan paneli): tekrar gönder (videoda bağışçıya, PDF'te iş ortağına), kendime gönder (Flux Roles'teki kendi WhatsApp numaram), belirli numaraya gönder (ortak telefon alanı). Hepsi Flux Chat üzerinden gider ve "Bağışçıya giden mesajlar → personele" ayarına uyar (bağışçıya tekrar gönder personele gider). Numaraya/kendime gönderim kaydı "teslim edildi" yapmaz. GraphQL: `flxDonationTrackFileSend` `doc`, `to`, `phone` alır; kart `media`, kayıt `docs`/`myPhone`, pano `canSend`/`myPhone`.
- **Ad kilidi**: `FLXB_Track::name_locked()` (süzgeç `flxb_track_name_locked`, varsayılan kapalı). Kilitliyken ad değişikliği reddedilir ve geçmişe "Ad değişikliği engellendi" yazılır. Paket kilidi açar (Flux Qurban: kayıt iş ortağındayken kilitli; "Onaylandı"ya geri çekilince açılır).
- Geçmişe `doc_sent` ("Belge gönderildi") ve `edit_blocked` olayları. Kayıt sayfasında Flux Chat kuruluysa gönderim butonları artık sahibin numarası olmasa da görünür (kendime / numaraya gönder için).

## 2.55.0
- Uzun seçim listeleri artık ekran boyu açılmıyor: iş ortağı anlaşma formundaki "Bağış türü ve seçeneği", takip ekranı ve panosundaki tür ve uygulama yeri filtreleri, bağış listesi filtreleri ve tür formundaki seçimler ortak aranabilir açılır listeyi kullanır. Seçenekler türün başlığı altında toplanır ("Küçükbaş Kurban" → Tüm seçenekler, Adak, Şifa …), arama kutusu Türkçe karakter fark etmeden arar ("kucukbas sifa"), liste ekranda yer varsa aşağı, yoksa yukarı açılır (telefonda alttan açılan pencere); klavye ve dokunmatikle kullanılır, koyu temaya uyar.
- Liste filtre çubuklarında arama kutusunun sol üstünde de "Ara" başlığı var ("Göster", "Sırala" gibi); arama, seçim ve tarih alanları aynı yükseklikte.

## 2.53.0
- **İş ortakları sağ panelde**: "Yeni iş ortağı" ve listedeki satır tıklaması artık ayrı sayfa açmaz; sağdan açılan panelde iş ortağı (bilgiler, anlaşma fiyatları, ödemeler, Mutabakat'a geçiş) açılır, "Yeni sayfada aç" bağlantısı kalır. Ekleme formu rol, bağış türleri, iletişim ve not diye gruplandı; telefon ortak WhatsApp alanı (ülke seçici + doğrulama), tarayıcı otomatik doldurması kapatıldı.

## 2.52.1
- Ödeme kaydı formunda Ödeme yöntemi ve Durum seçicilerinin üstünde fazladan boşluk vardı (ortak onay kutusu/radyo stili gizli radyoyu yerleşime sokuyordu). Seçenekler artık kutunun içinde dikey ortalı, tek düz satır.

## 2.52.0
- Kaynak ortaklar (kurumlar) personelin bağlı olduğu kurum listesi olarak Flux Roles'e verilir (`flxr_orgs`); Roller ve erişim › Kişiler formundan eklenen yeni kurum kaynak ortak olarak açılır (`flxr_org_create`).

## 2.51.0
- **Bağışçı mesajları personele**: `FLXB_Track::owner_chat()` Flux Chat'in "Bağışçıya giden mesajlar" ayarına uyar (Flux Chat 1.66.0). Personel seçiliyse kurban videosu, dosya ve mesajlar bağışı getiren personele (yoksa yedek numaraya) "📤 Bağışçı için: Ad (+tel) · #kod" başlığıyla gider; kayıt "teslim edildi" sayılmaz. Personel de yedek numara da yoksa gönderilmez, geçmişe "Sahibine gönderilemedi" yazılır.
- **Detaylı geçmiş**: Gönderim kayıtlarında bağışçı yerine hangi personele gittiği; WhatsApp'tan gelen dosyalarda gönderen (uygulama yeri adı, numarası) ve kodun nereden bulunduğu (mesaj / videodaki QR) görünür. `add_file()` / `add_file_path()` yeni `$from` parametresi alır. "Dua PDF'i uygulama yerine gönderildi" olay etiketi eklendi.

## 2.50.4
- Takip panosu arama kutusunda büyüteç simgesi yazının üstüne biniyordu (Flux Admin'in `#wpbody-content` input dolgusu ezdiği için). Metin artık simgenin sağından başlıyor.

## 2.50.2
- **Ödemesiz takip kayıtlarının taşınması ve iş ortağına iletilmesi**: Ödeme alınmamış kayıtların iş ortağına iletilmesini engelleyen kilit kaldırıldı (`FLXB_Track::apply`). Ön kayıt (`pre`) sütunundaki kartlar doğrudan Onaylandı / Gönderildi / Teslim edildi / Kapandı aşamalarına taşınabilir ("Ödeme alındı" sütunu yine yalnız gerçek ödeme gelince dolar); taşınan ödenmemiş kartlarda ödeme bekliyor etiketi görünmeye devam eder.
- **Pano sütunları tam yükseklikte**: Pano yüksekliği her ölçümde sayfa taşmasını biriktirdiği için sütunlar girişte adım adım kısalıyor/uzuyordu. Alttaki boşluk artık panonun kendi yüksekliğinden bağımsız ölçülüyor; sütunlar ilk anda pencereyi doldurup sabit kalıyor.

## 2.50.1
- Takip detay yan paneli açılırken `flxDonationTrackItem` GraphQL sorgusunda `FLXB_Admin` / `FLXB_Page_Track` sınıflarının yüklenmemesi nedeniyle oluşan sunucu hatası giderildi (`FLXB_Admin_Track_Service::boot()`).

## 2.50.0
- **Takip detay yan paneli.** Takip panosunda bir karta (veya listedeki kod bağlantısına) tıklandığında sayfa değişmeden sağdan yarım ekran modal/çekmece olarak detay paneli açılır; dışına tıklandığında veya `Esc` ile kapanır. Sağ üst köşedeki "Yeni sayfada aç" düğmesiyle (veya Ctrl/⌘ tıklamasıyla) tam detay sayfası yeni sekmede açılabilir. Panelde yapılan düzenleme, durum geçişi, not ve dosya işlemleri panoyu anında yeniler.

## 2.49.2
- Türkçe çevirideki bozuk `"WhatsApp kez"` ifadesi `"WhatsApp"` olarak düzeltildi.

## 2.49.1
- **Ödeme sonrası sayfa (teşekkür / başarısız / iptal / bekliyor / iade) yeniden yapıldı.** Bağış siparişinde sayfanın üstünde sitenin temasına uyan tek bir durum kartı çıkar: durum simgesi ve başlık, bağış satırları ve toplam (siparişin kendi para birimiyle), bağış no, tarih, ödeme yöntemi ve duruma uygun düğmeler (başarısız: "Yeniden dene", iptal: "Yeni bir bağış yap"). Tutarlar siparişten okunur, ziyaretçinin para birimi çerezinden etkilenmez. WooCommerce'in ikinci kez gösterdiği özet ve sipariş ayrıntıları bu sayfada gizlenir. Hem blok hem klasik ödeme sayfasında çalışır; havale paneli, sertifika kartları ve `woocommerce_thankyou*` kancaları aynen sürer. Bağış olmayan siparişlere dokunulmaz.
- Yeni metinlerin Türkçesi eklendi.

## 2.49.0
- **Takip › Pano (Kanban).** Bağış satırları altı sütunda: Ön kayıt (ödemesiz) → Ödeme geldi → Onaylandı → Gönderildi → Teslim edildi → Kapandı. Sütun adları ayarlanabilir (`flxb_track_labels`; kurban sitesinde preset doldurur). Takip ekranı varsayılan panoyla açılır, "Pano | Liste" sekmesiyle eski liste.
- Kartı sürükleyip bırakmak geçiş formunu açar (Vazgeç/Esc geri alır); Shift aralık, Ctrl/⌘ tek tek çoklu seçim. Telefonda sütun sekmeleri, basılı tut = seçim, alttaki "Taşı…" ile hedef sütun.
- Geçiş adımları sunucuda planlanır: ileri (onayla, uygulama yerine ver, teslim, kapat) ve geri (yeniden aç, geri al) tek seferde; biri geçersizse hiçbiri uygulanmaz. Panoda "Ödendi işaretle" yok: Ön kayıt sütunundan çıkış yalnız ödeme gelince (ödeme sistemi).
- Vekâlet kilidi (Ayarlar, varsayılan açık): vekâleti olmayan kayıt iş ortağına verilmez.
- **Vekâlet sonradan.** Kurban kaydı vekâletsiz açılabilir (Bağış ekle'de kutu işaretsiz = sonra). Vekâlet sonra panodan ("Vekâlet onayı yok" etiketi, seçim çubuğu ya da gönderme formundaki "Vekâleti aldım": telefonda / yüz yüze / WhatsApp'tan + not) veya bağış sayfasından eklenir; Flux Chat asistanı bağışçıya sorup kabulünü kaydeder, personel WhatsApp'tan "vekâleti aldım" der. Vekâlet metin sürümü ve dilini tutar, `later` işaretlidir, kayıtların geçmişine yazılır. API: `flxb_proxy_missing()`, `flxb_proxy_consent_add()`, kanca `flxb_proxy_consent_added`; GraphQL `flxDonationTrackConsent` (kayıtlar ya da `donationId`), bağış kartında `proxyMissing`, `canProxy`.
- **Büyük panoda akıcılık.** Pano pencereyi doldurur, sayfa kaymaz; her sütun kendi içinde kayar. Sütun yalnız görünen kartları çizer (@tanstack/react-virtual), kartlar memo'lu ve her sayaç kendi tıklar (pano saniyede bir yeniden çizilmez). Sürükle-bırak @dnd-kit/core (fare, kalem, dokunmatik; sürüklerken sütun kendiliğinden kayar). Yana kaydırma yok: sütunlar genişliği paylaşır, pano 940 px'ten darsa sütunlar sekmeye döner.
- **Anlaşılan fiyat ve farklı fiyatla gönderme.** İş ortağı seçerken her birinin yanında kayıt türüne göre anlaşılan fiyat (İş ortakları › Anlaşmalar). Gönderirken başka fiyat ve para birimi (TL, USD, EUR; `flxb_track_currencies`) yazılabilir; anlaşma değişmez, geçmişe gönderilen ve anlaşılan fiyat ikisi de yazılır. Kartta iş ortağının fiyatı görünür.
- "Vekâlet ver" adımı kaydı iş ortağına iletildi olarak işaretler; formda bu yazılır.
- **Canlı pano.** Flux Realtime varsa (`donate.track.*` sinyali; kayıt taşındığında, bağış kaydedildiğinde/ödendiğinde) pano hemen yenilenir; yoksa 15 sn'de bir (gizli sekmede 60 sn). Başkasının taşıdığı ya da yeni gelen kartlar sütunların üstünde "Yeni gelenler" olarak duyurulur, kart iki dakika vurgulanır.
- Sütun araçları (üzerine gelince): yalnız o sütunda arama (yüklü kartlarda anında, sütunda daha fazlası varsa sunucuda; `searchColumn` + `columnSearch`) ve daraltma: sütun dar dikey şeride döner, adet görünür, tıklayınca açılır; tercih tarayıcıda kalır.
- Videosuz tamamlama ve kapatma: video/dosya olmadan "tamamlandı" ve "kapandı" yapılabilir; geçmişe `no_files` yazılır, kartta "Dosyasız" görünür.
- Telefonda sütunlar solda dar, dikey sekmeler (ad, adet, yeni gelen sayısı).
- "Teslim edildi" sütunu en uzun bekleyen önce, kartta canlı sayaç. Teslimden N gün sonra (Ayarlar › "Kapanış süresi", varsayılan 7) kayıt otomatik kapanır (`closed_at`, saatlik görev). Log silinmez; kapanış/yeniden açma/vekâlet olayları kayda yazılır.
- GraphQL: `flxDonationTrackBoard` (`prices`, `currencies`, kartta `typeId`, `cost`), `flxDonationTrackMove` (`cost`, `costCurrency`); ayarlarda `closeDays`, `consentLock`. Veritabanı 2.5.0 (`closed_at` sütunu).

## 2.48.1
- Yönetim ekranları için dil katalogları güncellendi.


## 2.48.0
- **Flux Donate artık kart almaz; ödeme yalnız WooCommerce'in ödeme yöntemleriyle (kart için Flux POS).** Donate'in kendi ödeme sistemi kaldırıldı: iyzico ödeme yöntemi ve kart alanları, EsnekPOS adaptörü ve sayfadaki kart formu, ödeme yöntemleri yetenek tablosu ve tek kart kuralı ("Kart ödeme yöntemi", "Kart ödeme ekranı", "En çok taksit", "Diğer ödeme eklentilerini blokta göster" ayarları), iyzico bildirim adresi, Flux Commerce aboneliği için iyzico kart sağlayıcısı, Flux Forms ödeme katmanındaki Stripe / iyzico / test sağlayıcıları ve Bağışlar › Ödemeler sayfası. Tek kart kuralı, blokta gösterim ve ödeme logoları Flux POS'ta.
- **Aylık bağış Flux POS'un kayıtlı kartıyla.** Aylık satırı olan siparişte ödeme sayfasında yalnız Flux POS "Kart ile öde" çıkar ve Flux POS kartı ödeme kuruluşunda saklar (şimdilik Stripe hesabı). Her ay saatlik görev (`flxb_renewals`) yenileme siparişini açar ve kartı Flux POS ile çeker; Flux POS siparişi öder, bağış kaydı siparişten yazılır. Çekilemezse 1 ve 3 gün sonra yeniden denenir, sonra "ödemesi gecikti" olur ve bağışçıya e-posta gider. Cevabı gelmeyen çekim tekrarlanmaz. Kart saklayan Flux POS hesabı yoksa aylık seçeneği kapalıdır.
- Bağışçının iptal bağlantısı `flxb/v1/recurring/cancel`; Düzenli bağışlar ve CRM kartındaki "İptal" düğmesi ödeme kuruluşuna gitmeden tekrarı durdurur ve saklanan kart kimliklerini siler. Kancalar: `flxb_renewal_retry_delays`, `flxb_renewal_donor_emails`, `flxb_renewal_paid`, `flxb_renewal_failed`, `flxb_subscription_canceled`.
- Ödeme sayfasındaki "Ödemeler … ile güvenle alınır" satırı sağlayıcı adını `flx_secure_badge_provider` filtresinden alır (Flux POS doldurur). Bağış koşulları metni POS adını sabit yazmaz.
- Sistem kontrolü: iyzico anahtar ve bağlantı testi kalktı; kart ve aylık bağış satırları Flux POS'a bakar.
- Kurulumda veri taşınmaz (temiz kurulum).

## 2.47.1
- Bağış ekle, Bağış türü düzenle ve Ortak düzenle ekranlarında geri düğmesi başlıktaki modül simgesinin yerine geçer; içerikteki "‹ Bağışlar" bağlantısı kalktı.

## 2.47.0
- **Sade ödeme sayfası (Görünüm › "Sade ödeme").** Ad, telefon ve e-posta en üstte tek kartta; telefon ve e-posta ikisi de zorunlu, bu yüzden kart formu telefonu altta bir daha sormaz. Kart formunun altında yalnız 3D Secure satırı kalır: taksit bekleme notu (taksit varsa kutu görünür), "şifreli gönderilir" satırları ve "Kart ödemesi için telefon gerekir" notu ile "Güvenli ödeme" rozetindeki sağlayıcı adı kalktı. Kapalıyken (varsayılan) hiçbir şey değişmez.
- Kupon kutusu ve adres defteri zaten Görünüm'de ayrı anahtarlar; bu sürümle sade ödeme bunlarla birlikte kullanılır.

## 2.46.0
- Bağışlar, Bağışçılar, Düzenli bağışlar ve Takip listeleri klasik ekranla aynı: ortak filtre çubuğu (filtre değişince hemen uygulanır, kalanlar "Filtreler" altında), sayfa numaraları ve "Sayfa başı" seçimi (varsayılan 20).
- Tablolarda tarih yine 24.11.2026 23:52 biçiminde; Bağışçılar'da son bağış yalnız tarih.
- Bağış ekle: "‹ Bağışlar" bağlantısı başlığın üstünde, tarih ortak tarih-saat seçiciyle, izinler çip görünümünde. Ayarlar'da kaydet düğmesi solda, başlık altında paket açıklaması.

## 2.45.2
- Uyarı rozetlerinin (sekme güncelleme sayacı, yavaş istek işareti) içindeki yazı beyaz; koyu modda rozet zemini daha koyu amber. Ortak modül paketi yenilendi.

## 2.45.1
- Panel yüzeyleri (düğme, etiket, kenarlık) krem yerine nötr gri; ortak modül paketi yenilendi.

## 2.45.0
- Pano > Günlük bağışlar grafiği ortak etkileşimli grafiğe geçti: tek seferlik/düzenli yığılmış çubuk, ipucunda toplam, legend'dan seri aç/kapa. Ortak modül paketi yenilendi.

## 2.44.0
- **Takip, Excel'den içe aktarma, Raporlar ve Ayarlar anında açılır.** Bağışlar eklentisinin kalan sayfaları da React ekranı: veri sayfayla hazır gelir, yükleniyor dönmez. Eski PHP sayfaları silindi.
- Takip: durum sekmeleri, filtreler (yer, tür, ödeme, vadesi gelen, arama) ve sayfa adres çubuğunda kalır; toplu işlem (onayla, ortağa gönder, geri al, tamamla…) onay penceresiyle. Kayıt sayfası: akış, ayrıntılar, ad / telefon / hedef tarih düzenleme, ortağa gönderme, not, dosya gönderme ve kaldırma, ek sekmeler, geçmiş.
- Excel'den içe aktarma: dosya yükleme, önizleme (sütun eşleme, seçenekler, eşleştirmeler, satırlar) ve çalıştırma (sayfa açık kaldıkça parça parça ilerler, hata olursa yeniden dener).
- Raporlar: rapor seçimi, dönem ve tarih aralığı (ortak tarih seçici), toplamlar, çubuklu tablo, CSV. Yöneticiler JSON'u düzenler, yeni rapor ekler, hazır raporu geri alır.
- Ayarlar: Genel (para birimi, modüller anahtarla, hangi ödemeler bağış), Kurum (ad, logo, renk, makbuz ve alt metin, önizleme), Kategoriler, Takip (kelimeler, erken gün, vekâlet metni ve sürümleri), Ek sekmeler (JSON), İçe aktarma. Diğer modüllerin sekmeleri (WooCommerce, Görünüm, Bağış sorgulama, Sistem kontrolü) kendi formlarıyla ekranın içinde açılır.
- GraphQL: `flxDonationTrack`, `flxDonationTrackItem`, `flxDonationImport`, `flxDonationReport`, `flxDonationReportSource`, `flxDonationSettings` ve mutation'ları (`flxDonationTrack{Apply,Edit,Note,FileSend,FileRemove}`, `flxDonationImport{Save,Delete,Step}`, `flxDonationReport{Save,Delete}`, `flxDonationSettings{General,Organisation,Categories,Track,Tabs,Backfill}`). Yetki: takip ve rapor okuma `flx_bagis_view`, geri kalan `flxb_can_manage`.

## 2.43.0
- **Ortaklar anında açılır.** İş ortakları listesi, Hesaplaşma sekmesi ve ortak formu artık React ekranı: veri sayfayla hazır gelir, yükleniyor dönmez.
- Hesaplaşma: maliyet / getirilen ayrımı, son 12 ayın kartları, tarih aralığı (ortak tarih seçici) ve ortak filtresi sayfa yenilenmeden değişir; adres çubuğunda kalır. Bir ortağın kayıtları altta; fiyatı olmayanlar için "fiyatları anlaşmalardan yeniden oku". CSV indirme aynı.
- Ortak formu: roller ve etkinlik anahtarla, bağış türleri onay kutusuyla; anlaşma ve ödeme ekleme, anlaşmayı açma / kapama ve silme (onay penceresiyle) sayfa yenilenmeden.
- GraphQL: `flxDonationPartners`, `flxDonationPartnerSettlement`, `flxDonationPartner`, mutation'lar `flxDonationPartnerSave`, `…PriceAdd`, `…PriceToggle`, `…PriceDelete`, `…PaymentAdd`, `…PaymentDelete`, `…Reprice` (okuma `flx_bagis_view`, yazma `flxb_can_manage`).

## 2.42.0
- **Bağış ekle anında açılır.** Bağış ekleme sayfası artık React ekranı: veri sayfayla hazır gelir, yükleniyor dönmez.
- Görünüm ve alanlar eskisiyle aynı: tek "tür · seçenek" seçimi, adet, farklı birim fiyat (gerekçeyle), serbest tutar ve para birimi, vekâlet adları ve onayı, bağışçı (telefon alanı ülke seçicili), başkaları adına kişi satırları (kişi başı sertifika), canlı toplam ve sertifika özeti, ödeme yolu, hesap, durum, tarih, dekont no, referans ve not.
- Kaydedince bağış sayfası açılır, "Kaydedildi." bildirimiyle. Hata olursa form kaybolmaz, uyarı üstte çıkar.
- Personel bağış talebi de yeni ekranda: ödeme bağlantısı sayfa yenilenmeden çıkar; kopyala ve WhatsApp ile gönder.
- GraphQL: `flxDonationAddForm`, `flxDonationAdd` (yetki `flxb_can_manage`), `flxDonationRequest` (talep yetkisi; referans çağıran kişi).

## 2.41.0
- **Bağış türü düzenleme anında açılır.** Tür formu (yeni tür ve düzenleme) artık React ekranı: veri sayfayla hazır gelir, yükleniyor dönmez. Bağış türleri artık tamamen yeni ekranda; eski sayfa kalmadı.
- Görünüm ve alanlar eskisiyle aynı: temel bilgiler, görsel (medya kütüphanesi), fiyatlar ve seçenekler (diğer para birimleri dahil), serbest tutar / adet / düzenli bağış, bağlı formlar, takip, vekâletle bağış, yayın (durum, tarih seçici, hedef), kısa kod ve önizleme.
- Form eşleştirme, çeviriler ve diğer eklentilerin kartları (ör. "Online bağış sayfası") eskisi gibi yerinde, kendi alanlarıyla kaydedilir.
- Silme onay penceresiyle; bağışı olan tür silinmez, arşivlenir.
- GraphQL: `flxDonationTypeForm`, `flxDonationTypeSave`, `flxDonationTypeDelete` (yetki `flxb_can_manage`).

## 2.40.0
- **Bağış türleri listesi anında açılır.** Bağış türleri sayfası artık React ekranı: veri sayfayla hazır gelir, yükleniyor dönmez.
- Açık ve kapalı türler / arşiv görünümü (adres çubuğunda kalır), yukarı / aşağı sıralama, aç / kapat / arşivle ve örnek tür yükleme sayfa yenilemeden olur. Bir formu başka açık türde olan tür açılamaz, nedeni uyarıda yazar.
- Tür düzenleme formu şimdilik eski sayfa; silme sonrası "Silindi." uyarısı yeni listede görünür.
- GraphQL: `flxDonationTypeAdminList`, `flxDonationTypeSetStatus`, `flxDonationTypeMove`, `flxDonationTypeSamples` (yetkiler klasik sayfayla aynı).

## 2.39.0
- **Bağışçılar ve düzenli bağışlar anında açılır.** Bağışçı listesi, bağışçı kartı ve düzenli bağışlar artık React ekranı: veri sayfayla hazır gelir, yükleniyor dönmez, Flux ekranları arasında geçiş sayfa yenilemeden olur.
- Bağışçılar: arama, "tekrarlayan / iletişim izni" ve sıralama (adres çubuğunda kalır), tüm satır kartı açar. Personelin "Bağışçılarım" sayfası yalnız kendi referans olduğu bağışçıları ve o bağışların rakamlarını gösterir.
- Bağışçı kartı: kişi, göstergeler, son bağışlar, düzenli bağışlar, sertifikalar, KVKK / e-posta / SMS izinleri ve not (sayfa yenilemeden kaydedilir). Flux CRM kuruluysa bağışçı sayfası eskisi gibi CRM kişi kartıdır.
- Düzenli bağışlar: aylık değer ve durum sayıları, durum ve arama, iyzico kart ve son başarısız deneme bilgisi, onay penceresiyle sağlayıcıda iptal.
- GraphQL: `flxDonorList`, `flxDonorListInfo`, `flxDonor`, `flxDonorSave`, `flxSubscriptionList`, `flxSubscriptionTotals`, `flxSubscriptionCancel` (yetkiler klasik sayfalarla aynı).

## 2.38.0
- **Bağış detayı anında açılır.** Bağış sayfası da artık React ekranı: veri sayfayla hazır gelir, yükleniyor dönmez. Görünüm klasikle aynı: özet şeridi, onay bekleyen dekont (önizleme, onayla / reddet), kalemler (sıralanır, adlar düzeltilir), ödeme (sertifikaları yeniden yap / gönder, "⋯" menüsünde sipariş ve iade), kişilerin iletişimi, geçmiş, bağışçı, referans, işlemler (durum, çöp, kalıcı silme) ve sipariş notları.
- Kutular eskisi gibi taşınır (oklar, geniş ekranda sürükle), daraltılır; düzen kullanıcı başına saklanır. WooCommerce sipariş ekranındaki diğer eklentilerin kutuları, Flux POS iade formu ve ek sekmeler yerinde, kendi formlarıyla çalışır.
- Bütün işlemler onay penceresiyle ve sayfa yenilemeden yapılır; sonuç sayfanın üstünde yazar.
- GraphQL: `flxDonationDetail` ve bağış işlemleri (`flxDonationSetStatus`, `flxDonationSetReferral`, `flxDonationSaveNames`, `flxDonationApprove`, `flxDonationReject`, `flxDonationCertificates`, `flxDonationRefund`, `flxDonationNoteAdd`, `flxDonationNoteDelete`, `flxDonationLayoutSave`). Yetkiler klasik sayfayla aynı; referans personeli yalnız kendi bağışını açar, işlem kartlarını görmez.

## 2.37.0
- **Pano ve Bağışlar anında açılır.** İki sayfa artık React ekranı (Flux GraphQL kabuğu): veri sayfayla birlikte hazır gelir, yükleniyor dönmez; Flux ekranları arasında geçiş sayfa yenilemeden olur.
- Pano: 7/30/90 gün ve özel aralık, göstergeler, günlük grafik, tek seferlik/düzenli oranı, türe ve forma göre, en çok bağış yapanlar (klasik görünümle aynı).
- Bağışlar: onay bekleyen dekontlar, filtreler (adres çubuğunda kalır), tüm satır bağışı açar, toplu çöpe taşı / geri al / kalıcı sil (onay penceresiyle), toplam, çöp kutusu, sayfalar.
- Bağış detayı ve diğer sayfalar şimdilik eski haliyle; sonraki sürümde taşınır.
- GraphQL: `flxDonationDashboard`, `flxDonationList`, `flxDonationListInfo`, `flxDonationsBulk` (yetkiler klasik sayfalarla aynı; referans personeli yalnız kendi bağışlarını görür).
- Flux POS kurulu ama henüz POS hesabı yoksa artık kart yöntemi sayılmaz: iyzico bandı ve kart yöntemi seçimi eskisi gibi kalır (hesapsız Flux POS iyzico'yu gizliyordu).

## 2.36.0
- **Ödeme detayları.** WooCommerce siparişinin en üstünde ve bağış detayında yeni "Ödeme detayları" kutusu: tek satırda "Kart · EsnekPOS · ₺100,00 · tek çekim", altında kart (ilk 6 + son 4, gerisi gizli), kart sahibi, taksit, çekilen tutar, banka referansı, onay kodu, işlem numarası ve test/canlı. Önceden yalnız notlarda bir referans kodu vardı. Kart numarası yine saklanmaz.
- Başka ödeme eklentileri (Flux POS gibi) kendi ödemesini `flxb_payment_details( $info, $order )` filtresiyle bu kutuya yazar. iyzico ödemesinde taksit de tutulur.
- **EsnekPOS kart sahibi.** EsnekPOS kart sahibi adını en az 6 harf ister ("CC_OWNER" hatası). Kısa yazılan ad fatura ad soyadıyla tamamlanır; o da kısaysa ödeme gönderilmeden anlaşılır bir uyarı çıkar.
- EsnekPOS sipariş notları ("ödeme başlatılamadı") artık Türkçe görünür (metinde eksik boşluk çeviriyi tutmuyordu).
- Bağış formunun altındaki güvence yazısı artık bağışçıya o an gösterilen kart yöntemini yazar (ör. "Ödemeler EsnekPOS güvencesiyle alınmaktadır"). Önceden iyzico eklentisi açık olduğu sürece, kartlar EsnekPOS gibi başka bir POS'tan alınsa da "iyzico" yazıyordu. Birden fazla kart yöntemi gösteriliyorsa genel yazı çıkar.

## 2.35.0
- **Bağış detayında taşınabilir kutular.** Kalemler, Ödeme, Bağışçı, Referans, İşlemler, Geçmiş ve diğer kartlar artık kutu: köşedeki oklarla yukarı/aşağı taşınır (sütunlar arasında da), "–" ile daraltılır; geniş ekranda tutamaktan sürüklenir. Sıra ve daraltılan kutular kullanıcı başına saklanır, sayfa bir dahaki açılışta aynı düzenle gelir. Telefonda tek sütun, oklarla taşınır.
- **WooCommerce sipariş ekranındaki diğer eklentilerin kutuları bağış detayında.** LiteSpeed, Google for WooCommerce, sipariş niteliği (Order attribution) gibi kutular Flux kartı olarak açılır. Alanı olan kutularda "Kaydet" hepsini birlikte, eklentilerin kendi kayıt kancasıyla (`woocommerce_process_shop_order_meta`) kaydeder; siparişin geri kalanı değişmez. WooCommerce'in kendi kutuları (sipariş verisi, ürünler, eylemler, özel alanlar) gösterilmez, bağış sayfasında karşılıkları var.
- **Sipariş notları kutusu.** Notlar listelenir; özel not ya da bağışçıya (e-postayla) not eklenir, not silinir.
- Geliştirici: `flxb_detail_boxes` (bağış sayfasına kutu ekle), `flxb_wc_box_skip`, `flxb_wc_boxes`, `flxb_wc_boxes_enqueue` (kutunun sipariş ekranına bağlı script'ini bağış sayfasında yükle). Ayrıntı `docs/flx-donate/KUTULAR.md`.

## 2.34.0
- **Bağışın dili.** Çok dilli sitede her bağış verildiği dili tutar (web'de ziyaretçinin dili, siparişte `_flxb_lang`, bağışta `meta.lang`). `flxb_create_order()` ve kayıt `lang` alır.
- **Sahibine kendi dilinde.** Takipteki dosya/video yazısı bağışçının dilinde gider. Takip sözcükleri dil başına yazılabilir (`flxb_track_labels_i18n`, tür meta `labels_i18n`); başka dilde boş alan eklentinin o dildeki çevirisini kullanır.
- **Sahibine mesaj.** Takip kaydının sahibine kendi dilinde WhatsApp metni gönderen genel fonksiyon `flxb_track_send_message()`; geçmişte "Sahibine mesaj gönderildi". Hat `flxb_track_connection` filtresiyle seçilebilir.
- **Vekâlet metni dil başına.** Aynı sürümün diğer dillerdeki metni (`i18n`) ziyaretçinin dilinde gösterilir; onay sürümle birlikte okunduğu dili de tutar. Kaydetme `flxb_proxy_text_save()`.
- Tek dilli sitede davranış değişmedi. API: `API.md` › "Bağışın dili".

## 2.33.1
- "Kendim için" ve "Başkası adına" kutuları her zaman aynı yükseklikte (telefonda biri iki satıra düşse de).
- İngilizce metin kısaldı: "On behalf of someone else" yerine "For someone else". Türkçe "Başkası adına" aynı.

## 2.33.0
- **Hızlı tutar düğmeleri.** Tutarı bağışçının yazdığı türlerde uzun tutar kutusu yerine para birimine göre hazır tutar düğmeleri ve yanlarında biraz daha geniş, doğrudan yazılabilen "Diğer tutar" kutusu var: EUR/USD/GBP 25-50-75, TL 150-300-500 (ortadaki seçili gelir). Telefonda "Diğer tutar" düğmelerin altında tam satır. Alt sınır uyarısı bu kutunun altında çıkar ve odak değişince kaybolmaz. Tutarlar Bağışlar › Ayarlar › Görünüm › "Hızlı tutarlar"dan para birimi başına değişir; türe girilen hazır tutarlar önceliklidir. Ön ayar alanı `flxb_look.amount_presets`.
- **B · İki panel düzeni yenilendi.** Geniş ekranda solda bağış türleri, sağda seçili türün adı, para birimi menüsü (başlığın yanında) ve ayrıntılar; toplam kutusu açık renkli, düğme ana renkte. Telefonda türler üstte kayan sekme olarak kalır.
- **Dile göre form başlıkları.** Görünüm › "Dile göre metinler": tür, seçenek ve tutar başlıkları ile "Diğer tutar" düğmesi her dil için ayrı yazılabilir; boş alan eklentinin o dildeki çevirisini kullanır. Ön ayar alanı `flxb_look.texts`.

## 2.32.0
- **Vekâlet onayı sağdaki özet kutusunda.** Vekâlet isteyen bağışlarda (kurban) "Vekâlet metnini oku" ve onay kutusu artık toplam tutarın ve gönder düğmesinin hemen üstünde; geniş ekranda sağda sabit kalır, telefonda düğmenin üstünde görünür. Onay atlanınca çıkan uyarının yanındaki kutu artık gözden kaçmaz. Adlar ve "Kimin adına?" bölümü yerinde kaldı.

## 2.31.0
- **Flux Commerce abonelikleri iyzico kartla otomatik yenilenir.** Flux Commerce 0.5.0'ın ortak kart katmanına iyzico sağlayıcısı eklendi (`flxcm_card_providers`). Abonelik içeren siparişte iyzico kartı saklar (aylık bağıştaki gibi `SUBSCRIPTION`, tek çekim, taksit yok); yenilemede Commerce yenileme siparişini açar, kart iyzico'dan çekilir. Cevap kaybolursa sonraki denemede önce ödeme durumu sorulur, iki kez çekilmez.
- Abonelik sepetinde resmi iyzico eklentisi seçili olsa bile kart saklayabilen Flux Donate iyzico gösterilir; diğer yöntemler (Havale/EFT) gizlenmez. Kart kutusunda abonelik notu.
- Aylık bağışların kendi tekrarlı çekimi değişmedi.
- Filtre `flxb_commerce_renewal_request( $body, $order, $sub )`.

## 2.30.1
- Kurban metinlerinde "kesilir / kesimi" ifadeleri bağış diliyle yazıldı: "Kimler adına?" açıklamaları "Bağışınız … adına yapılır", vekâlet onayı "Bu metne göre kurban bağışım için vekâlet veriyorum." İçe aktarma yardımında "kesim yeri" yerine "uygulama yeri".

## 2.30.0
- Ödeme sayfasında kart alanları tek kutuda: üstte kart numarası, altında yan yana son kullanma (AA/YY) ve güvenlik kodu.
- Kart numarası alanının sağında desteklenen kart logoları (Visa, Mastercard, Troy); numara yazıldıkça kartın cinsi anlaşılınca yalnız onun logosu kalır. Liste filtre `flxb_cc_brands` ile değişir (amex de eklenebilir).
- Güvenlik kodu alanında kart arkası "123" ikonu; alttaki tekrar eden logo şeridi kaldırıldı.
- Site koyu modda iken ödeme sayfasındaki kart alanları sayfanın açık zeminine uygun kalır.

## 2.29.2
- Telefon alanındaki doğrulama işareti sade: arka plansız, hafif kıvrımlı yeşil tik; geçersizde küçük kırmızı çarpı (flx-brand 1.6.3).

## 2.29.1
- Telefon alanı (ülke kodlu ortak alan) yönetim panelinde diğer alanlarla aynı yükseklikte, köşede ve kenarlık renginde (flx-brand 1.6.2).

## 2.29.0
- "Bağış ekle" sadeleşti: solda bağış + bağışçı, sağda canlı özet (toplam, kime kaç adet/sertifika gidecek) ve ödeme. Tür ve seçenek tek listede, tutar adet × fiyattan kendiliğinden hesaplanır. Farklı birim fiyat ve serbest tutar yalnız gerekince açılır. Yöntem (Havale / Nakit / Diğer) ve durum (Ödendi / Ödeme bekleniyor) tek tıkla seçilir. Hesap yalnız havalede, referans ve not "+ ekle" altında görünür.
- Başka kişiler adına bağış: her kişiye ad, WhatsApp ve e-posta girilir, her biri 1 adet ve kendi sertifikasını alır (sitedeki "Başka bir kişi ekle" ile aynı). Kalan adetler 1. kişide kalır. WhatsApp ya da e-postası boş kişinin sertifikası bağışçıya gider.
- Telefon alanları ortak bayraklı, ülke kodlu alana geçti.
- Bağış türü seçilen elle kayıt artık WooCommerce siparişi olarak açılır (kaynak "Elle kayıt"). Ödendi olarak kaydedilince sertifikalar sitedeki bağışla aynı yoldan hazırlanır ve gönderilir. Önceden elle girilen bağışa sertifika çıkmıyordu. Türsüz serbest tutar eskisi gibi yalnız bağış kaydıdır.
- Düzeltme: başkası adına sertifikada kişinin kendi iletişimi yoksa bağışçının telefon/e-postası artık o kişinin kartına yazılmaz (yalnız gönderimde kullanılır). Önceden ortak kişilerde bağışçının kaydı sertifikadaki kişinin adını alabiliyordu.

## 2.28.0
- Flux CRM etkinlik mesajında kişiye özel bağış değerleri (Flux CRM 0.7.0+, `flx_event_vars`): `{bagis_tutari}`, `{bagis_adedi}`, `{bagis_turu}`, `{birim_fiyat}`, `{bagis_tarihi}` ve etkinlikteki her bağış türü için `{<tür>_adedi}`, `{<tür>_tutari}` (ör. `{fidan_adedi}`, `{fidan_tutari}`). Değerler mesaj ekranındaki düğmelerde ve kişi seçerek önizlemede görünür.
- Bağış, sertifikası o etkinlikte olan ödenmiş bağışlardan bulunur. Bağışçı bağışın tamamını, adına sertifika yapılan kişi kendi payını (sertifikadaki fidan) görür. Flux Certificates ya da Flux CRM 0.7.0 yoksa hiçbir şey değişmez.

## 2.27.0
- Flux AI & MCP için salt okunur "Bağış özeti" aracı (`flxb_donation_summary`): seçilen gün ya da aralıkta ödenen bağış sayısı ve tutarı, fidan adedi, yeni bağışçı, türe göre kırılım (fidan, zekat, kurban …), tek seferlik / aylık, dekont onayı bekleyen ve ödeme bekleyen bağışlar (aralıkta ve şu an açık olanlar), iptal / başarısız / iade, aktif aylık bağışlar. `compare` ile bir önceki eş dönem ve fark. Günlük brifing artık bağış verisini okuyabilir.
- Araç kişisel veri döndürmez; diğer para birimleri ayrı listelenir, toplama karışmaz.

## 2.26.1
- Excel'den yükle: bir hücrede alt alta yazılmış adlar (ör. 6 fidana 6 ad) kişi başı bir fidan olarak dağıtılır, bağış formundaki "Başka bir kişi ekle (ayrı sertifika)" ile aynı: ilk ad kalan fidanları alır, diğer her ad 1 fidan. Adlar bağışçı sütunundaysa "Adına" sütunu bağışçı olur. Ad sayısı fidandan fazlaysa fazla adlar ilk sertifikaya yazılır (önizlemede uyarı). Önizlemede adlar satırın altında görünür.
- `flxb_create_order()` satırları `people` ( [ { name, phone, email } ] ) alır.

## 2.26.0
- "Excel'den içe aktar" her sitede açık (önceden yalnız kayıt takibi açıkken görünüyordu): eski fidan / bağış listeleri panelden yüklenir.
- Sütun tanıma: "Fidan Adedi", "Fidan Sayısı" (adet), "Dikim Bölgesi" (iş ortağı), "Ödeme Durumu" (ödeme). Ödeme değerlerinde "Ekimde ödenecek" ödenmedi, "Gönderildi" / "Dekont" ödendi sayılır (önizlemede değiştirilebilir).
- Tarihi boş satırlar için seçenek: üstteki satırın tarihi (varsayılan), satırdaki hedef tarih, seçilen bir gün ya da bugün. Önizleme tablosunda tarih sütunu.
- Takip edilmeyen türlerde (fidan gibi) "Adına" tek ad olarak yazılır (adet kadar tekrarlanmaz).
- Önizlemede takip edilmeyen türlerin "Durum" sütunu ödeme durumunu gösterir (Ödendi / Ödeme bekleniyor).
- Yüklemeden önce özet: kayıt, adet, ödenen / ödeme bekleyen tutar ve referans (personel) başına kayıt-adet-tutar. "Yükle" düğmesi aynı özeti onay penceresinde gösterir; eşleme değişip uygulanmadıysa düğme kapanır.
- Personel eşleştirme: görünen ad, ad + soyad ya da kullanıcı adıyla; tam eşleşme yoksa tek uyan kullanıcı ("Enes" ↔ "Enes Aktaş").
- Aktarım sessiz: aktarım sırasında hiçbir e-posta gitmez, içe aktarılan siparişler için referans personele, bağışçıya ya da adına bağış yapılan kişiye WhatsApp, reklam dönüşümü (Flux Ads) ve analitik olayı gönderilmez. Ortak filtre `flx_silent` ( $silent, $context ): aktarım sürerken ve `created_via = flxb-import` siparişler için true.

## 2.25.1
- Niyet seçimi (akıllı görünüm) düzeldi: seçimden sonra açılır menü + adet tek satırda, hızlı adet düğmeleri (3, 5, 10 …) yalnız seçilen niyetin altında. Önceden tüm niyetlerin düğmeleri yan yana basılıp sayfayı yatay taşırıyordu. Seçim yapılmadan liste düğmesiz, sade.
- Adım adım görünümde sağdaki sabit özet kartı yapışkan site başlığının altında durur (başlık yüksekliği otomatik ölçülür, `--flx-sticky-top`).
- Formun üstündeki fotoğraf bandı: türün görseli yoksa ürün görseli WooCommerce üzerinden alınır (ön ayarların görsel filtresi uygulanır, Qurban Global'de kurban fotoğrafı). Yedek fotoğraf yalnız fidan türünde fidan, diğerlerinde genel bağış görseli; rozet ikonu da yalnız fidanda filiz. Yeni filtre `flxb_hero_image_url`.

## 2.25.0
- Bağış detayı yenilendi. "Kalemler" artık sipariş ekranındaki gibi tek tablo: bağış türü görseli, ad ve altında ayrıntılar (fidan sayısı, sertifika, sertifikadaki ad…), birim fiyat, adet, toplam. Sütun başlığına tıklayınca sıralanır. Altta ara toplam / toplam ve "Ödendi" (yöntem + tarih), bekleyen bağışta "Ödeme bekleniyor", iadede "İade edildi" ve net tutar. Sepetteki bağışlarda tüm kalemler aynı tabloda.
- Ödeme kartı derli toplu: bilgiler ızgarada, sertifikalar ve notlar ayrı satırda. Tablodaki bilgiyi tekrar eden "Seçenek / Adet" satırları kalktı, ödeme sağlayıcısı olarak ödeme yöntemi (ör. Havale / EFT) yazılır, iç WooCommerce referansı gösterilmez.
- WooCommerce siparişi bağlantısı ve iade "⋯" menüsüne taşındı. İade tutarı ortak pencerede sorulur, sonra onay istenir.
- Adı geçen kişileri düzeltme "Adları düzenle" altında.
- İşlemler kartında durum listesi "Yeni durumu seçin" ile başlar (önceden ilk seçenek seçili geliyordu).

## 2.24.1
- Tarayıcının onay/uyarı/giriş pencereleri (confirm, alert, prompt) yerine ortak FluxWP modalı (flx-brand flxDialog): yeni tarz, telefonda alttan açılır, koyu modla uyumlu. Silme gibi geri alınamaz işlemlerde kırmızı onay düğmesi.

## 2.24.0
- Birden fazla fidan başkası adına bağışlanınca "Başka bir kişi ekle (ayrı sertifika)": her kişiye ad, WhatsApp ve e-posta girilir, her biri kendi sertifikasını kendi numarasına/e-postasına alır (kişi başı 1 fidan, kalanı ilk kişinin sertifikasında). İletişimi boş kişinin sertifikası bağışçıya gider. Sipariş ve bağış kaydında "Diğer kişiler".
- Geniş ekranda "Online sertifika" ve "Online + basılı sertifika" kartları yan yana.
- "Başkası adına" seçilince ad alanı "Sertifika nereye gönderilsin?" başlığının altında, WhatsApp ve e-postanın üstünde.
- Tutar düğmeleri görünümü: geniş ekranda "Diğer tutar" alanı düğmelerle aynı satırda, en sağda (10 fidanın yanında). Telefonda düğmelerin altında kalır.
- "Diğer tutar" kartı düğmelerle aynı hizada ve yükseklikte; başlığı normal renkte, yazılan tutarın altında ince çizgi.
- Geniş ekranda sertifika gönderimi: WhatsApp ve e-posta kartları yan yana; "Kendim için / Başkası adına" sekmeleri "Bu bağış kimin için?" başlığıyla aynı satırda, sağda.
- Kendin için bağışta hesabındaki telefon ve e-posta alanlarda salt okunur (kesik çizgili kart) gösterilir; "Başkası adına" seçilince boşalır, düzenlenebilir. "Boş alanlarda hesabınızdaki … kullanılır" açıklaması kaldırıldı.
- Form bölümleri arasındaki boşluklar biraz daraltıldı.

## 2.23.0
- Bağış formu "Tutar düğmeleri" görünümü: adet seçenekleri büyük düğmeler (1, 3, 5, 10 …), "En çok seçilen" rozeti, yanında "Diğer tutar" alanı. Görünüm sekmesinden açılır.
- Serbest tutar: bağışçı kendi tutarını yazar. En düşük tutar panelden girilir (para birimi başına ayrı). Sınır baştan yazmaz; daha düşük tutarla "Devam et" denince alanın altında uyarı çıkar. Yazılan tutar fidan adedine çevrilir (birim fiyatın altı 1 fidan sayılır).
- Para birimi açılır menü oldu, mobilde de "Bağış tutarını seçin" başlığıyla aynı satırda.
- "Tek seferlik bağış / Aylık düzenli bağış" sekmeleri (ayar; aylık ödeme alabilen ödeme yöntemi varsa görünür).
- Tüm form alanları ortak bileşeni kullanır (flx-brand 1.5.0 `flx_field` / `flx_check`): ikon, etiket, alan altı hata mesajı, biçimleme. Kart formu, iletişim alanı ve ödeme sayfası alanları aynı görünümde; yazı dikeyde ortalı ve daha büyük.
- Kartla ödeme ilk sırada, havale sonra (ayar).
- Telefonda alta sabit toplam / düğme çubuğu ayarla kapatılabilir (form ve ödeme sayfası).
- "Kendim için / Başkası adına" telefonda da yan yana.
- "Kendim için" seçiliyken ad alanı yok (ödeme sayfasındaki ad kullanılır); ad yalnız "Başkası adına"da sorulur.
- Sertifika gönderim kartlarında WhatsApp / E-posta ikonu başlığın solunda, alan tam genişlikte; e-posta kutusu telefon kutusu gibi tam çerçeveli; WhatsApp / e-posta ikonları zeminsiz, yalnız ikon.
- Yeni ayarlar: kupon kutusu (yalnız bağış olan sepette kapatılabilir), adres defteri (kapalıyken Hesabım'da "Adresler" de gizlenir).
- Adres düzenleme ekranında "Kapat" ve "Vazgeç", yeni adres formunda "Vazgeç".
- Geliştirici: `flxb_takes_free`, `flxb_min_free` filtreleri; `flxb_look` yeni alanları `flx_settings_schema`'da.

## 2.22.0
- Bağışı ya da düzenli bağışı olan kişi "kullanımda" sayılır (`flx_person_in_use`), Flux CRM silmez; Flux CRM iki kişiyi birleştirince bağışlar ve düzenli bağışlar kalan kişiye taşınır, toplamlar yeniden hesaplanır.
- Bağışçılar ortak FluxWP kişi tablosunda (`{prefix}flx_people`, flx-brand 1.3.0): bağışçı numarası = kişi numarası. Aynı kişi Flux CRM, Flux Certificates, Flux Mail ve Flux Chat'te tek kayıt.
- Eski `{prefix}flxb_donors` bir kez taşınır: Flux CRM'in zaten tanıdığı bağışçı (donate / donor:<id> bağı) ya da aynı telefon, sonra e-postalı kişi tekrar kullanılır, yalnız boş alanları dolar; yoksa numara boşsa korunur. Bağış ve düzenli bağış kayıtları yeni numaraları izler, toplamlar yeniden hesaplanır, tam kopyadan sonra eski tablo silinir.
- Yeni bağışçı `flx_person_ensure()` ile açılır (Flux CRM eşleştirmesi çalışır); telefon ortak biçimde (+ olmadan E.164) saklanır, ekranda yine +90 532 … görünür. Bağışçılar listesi yalnız Flux Donate kişilerini gösterir.
- Bağışçı notu ortak kişi notunda (`note`).
- Artık Flux CRM gerekli (`Requires Plugins: woocommerce, flx-crm`).

## 2.21.1
- Kayıtlı kart referansları bir sonraki kayıtta ortak mühürle saklanır. Eski kayıtlar açılır. WordPress tuzları değişirse kartı yeniden bağlayın.
- Telefon biçimi ortak yardımcıyı kullanır. Yazılan numara eskisi gibi +90… olur.
- İçe aktarmada telefon aynı ortak kuralla okunur (`0090…` ve `+90 0532…` yazımları düzelir); tanınmayan numara yazıldığı gibi kalır.
- Bağış sorgulama ve yönetim listeleri ortak önbelleksiz başlıkları kullanır. CDN işareti durur.
- Ödeme ve bağış sorgulama deneme sınırları ortak sayacı kullanır. Adres güvenilen vekilden okunur; e-posta ve telefon sınırları aynı kalır.
- Dekont klasörü doğrudan web erişimine kapalı kalır (Apache 2.2 ve 2.4).
- Bağış, mahsup ve rapor CSV'leri ortak dışa aktarmayı kullanır. Dosyanın içeriği aynı kalır.

## 2.21.0
- EsnekPOS: kart alanları ödeme sayfasında; 3D Secure aynı sayfada pencerede açılır, sayfadan ayrılmadan sonuç gelir. Hata olursa nedeni ve "kartınızdan para çekilmedi" açıkça yazar; hata Öde düğmesinin üstünde de görünür.
- EsnekPOS: kart numarası girilince taksit seçenekleri (kredi kartı, BIN'e göre; taksit farkını bağışçı ya da dernek öder, ayarlanır). Kart alanlarının altında 3D Secure bilgisi.
- EsnekPOS "Telefon Boş Bırakılamaz" hatası: telefon siparişten, hesaptan ya da bağışçı kaydından alınır; hiçbiri yoksa kart formunda telefon istenir.
- Sağ üstteki "Güvenli ödeme" rozeti seçili kart sağlayıcısını yazar (EsnekPOS seçiliyken iyzico yazmaz).
- Görünüm › Ödeme sayfası düzeni: yeni "İki sütun" (varsayılan): adımlar kart görünümünde, boşluklar az; sağda özet, şartlar onayı ve "{tutar} öde" düğmesi (taksit seçilince taksitli toplam). Telefonda tek sütun.
- Giriş yapmış bağışçının e-posta ve telefonu salt okunur gelir (Hesabım'dan değişir); ad boşsa hesaptaki ad yazılır. Misafir "Hesap oluştur" kutusunu işaretleyebilir (şifre bağlantısı e-postayla gider; yalnız e-posta yazılınca görünür).
- Bağış formu: adet seçeneğinin altında hızlı seçim düğmeleri (3, 5, 10, 25, 50; filtre flxb_quick_qty). A düzeni geniş yerleşir, telefonda tek sütun; tek bağış türü varken "Bağış türü" adımı gizlenir. "1Fidan" yazımı "1 fidan" oldu.
- A düzeninde formun üstünde fotoğraflı başlık bandı (bağış türünün görseli, sayfa başlığı; sayfa zaten kapak bloğuyla başlıyorsa çıkmaz). Görünüm'den kapatılabilir.
- Kart ile öde sekmesinin başlığında kart logoları yok; logolar kart alanlarının altında sağda.
- Ödeme sayfası: ad ve soyad en başta, yan yana; "misafir olarak ödüyorsunuz" yazısı kalktı; hesap kutusu "Girdiğim bilgilerle Yeşil Türkiye hesabımı oluştur" der; "Hesap oluştur" kutusunun altındaki boşluk azaldı.
- Taksitler kompakt: "515,00 × 3 = 1.545,00" biçiminde tutar seçeneğin hemen yanında, bir tık küçük yazı, geniş ekranda iki sütun. "Son kullanma" etiketinde AA/YY aynı satırda sağda, küçük. 3D Secure kutusundaki tekrar logolar kaldırıldı.
- "Siparişinize not ekleyin" boşlukları azaldı; Görünüm'den kapatılabilir (Görünüm › "Sipariş notu").
- "Bir sorun mu var? WhatsApp'tan yazın" ayrı, açık yeşil bir kutu; tıklayınca WhatsApp "Merhaba" yazılı açılır (filtre flxb_support_wa_text).
- Fidan ürün görseli artık gerçek fidan fotoğrafı; eski hazır ikon görseli kendiliğinden değişir (elle seçilen görsele dokunulmaz). Görseli olmayan kalemde özet gri yer tutucu yerine fidan ikonu gösterir.

## 2.20.2
- Çevirilerde yer tutucuların (%s, %d, {ad}) yanında silinmiş boşluklar geri geldi (TR, DE, ES, FR, PT, RU, AR); .po/.mo/.l10n.php/JSON paketleri güncellendi.

## 2.20.1
- İngilizce metinlerde yer tutucuların yanındaki silinmiş boşluklar geri geldi ("of %s goal", "Thank you, {ad}", "Your {aralik} donation of {tutar} is set up" ve 189 metin daha); kaynak, .pot ve 10 dilin .po/.mo/.l10n.php/JSON paketleri güncellendi. Makine çevirilerindeki aynı boşluk hataları da düzeltildi.
- Toplu çeviride bozulan birkaç kelime geri alındı: "Basket" (basketball), "Kurban share", "Healing", "— not set", "%1$d · %2$d sent", "Brings gifts in", kart son kullanma alanının çeviri bağlamı ve "…".
- Türkçe tekil/çoğul metinler (28 adet: "0 ücretli", "1 bekliyor", "%s bağışçı", "%d alan" …) toplu çeviri öncesindeki elle yazılmış Türkçeye döndü.
- Şartlar onay cümlesinde (FR, ES, PT, DE, AR, RU) bağlantı yine "gizlilik politikası" ve "bağış sözleşmesi" kelimelerini sarıyor. Çevirisi eksik "%s more" eklendi.
- Telefon alanı (flx-brand 1.2.1): FluxWP temasında açık modda koyu görünmüyor; koyu renkler yalnız cihaz koyu moddayken (ya da sitenin/adminin koyu modu açıkken) gelir.

## 2.20.0
- Bağış detay sayfası yeniden tasarlandı: üstte tutar ve özet şeridi (durum, bağışçı, referans, ödeme, tür, ne zaman geldiği), solda sipariş, kalemler, ödeme ve kayıtlar, sağda bağışçı, referans ve işlemler kartları. Bağışçı kartında ödenmiş bağış sayısı, toplam, bekleyen ve "Sohbeti aç".
- Referans her yerde görünür: listede referans sütunu, bağışın referansı yoksa bağışçının önceki bağışlarındaki referansı soluk gösterir. Detayda referans kartı (ad, telefon, e-posta), yetkili için düzenleme.
- Yeni API: FLXB_Refs::donor_ref() / donor_refs(), flxb_donation_state().

## 2.19.0
- Bağışlar listesinde satıra tıklayınca bağış detayı açılır (toplu işlem formu tıklamayı yutuyordu). Bağışçı adı da detayı açar. Bağışçı kartına detaydaki addan gidilir.
- Listenin üstünde "Dekont onayı bekleyenler" kutusu: dekont gelen bağışlar sayısıyla, tek tıkla detayda dekont ve Onayla / Reddet.
- "Bekliyor" yerine net durum: dekont geldiyse "Dekont onayı bekliyor", gelmediyse "Ödeme bekleniyor". Durum filtresinde de bu ikisi ayrı seçilir. Detaydaki onay kartı başlığı da aynı ("Dekont onayı bekliyor").
- Varsayılan sıra: bekleyen bağışlar başta, sonra tarihe göre (yeni önce).
- Mobil kart görünümünde uzun durum etiketi tutarı ve Ayrıntılar düğmesini dışarı itmez.

## 2.18.0
- Yeni **Bağışlarım** sayfası (`[flx_bagislarim]`): hesabı olmayan bağışçı e-posta ya da telefonunu girer, tek kullanımlık 6 haneli kodla doğrulanır; bağışlarını (tutar, durum, kalemler) ve sertifikalarını görür, PDF indirir. Havale bekleyen bağışta ödeme bilgileri (IBAN + dekont) bağlantısı. Giriş yapmış kullanıcı kodsuz görür.
- Kod e-postayla (Flux Mail şablonu "Bağış sorgulama kodu"), telefona WhatsApp ya da SMS ile gider. Bağış olsa da olmasa da aynı cevap; kod 10 dk geçerli, 5 hatalı denemede düşer, istek ve günlük gönderim sınırları (e-posta günde 40). Doğrulanan ziyaretçi 30 dk açık kalır.
- Bağışlar › Ayarlar › **Bağış sorgulama** sekmesi: aç/kapa, kanallar, sayfa seçimi, "Bağışlarım sayfasını oluştur". Sistem kontrolü satırı. TR, EN ve 8 dilde çeviri.

## 2.17.4
- Partner settlement and report CSV cells are quoted when they would open as a spreadsheet formula. A real number, including a negative amount, stays a number. The donations export uses the same helper.

## 2.17.3
- Fix recurring preset changes: compare donation metadata through the same current sanitizer used when saving, including card icons, subtitles, form visibility and extension fields.
- Preserve runtime WooCommerce IDs outside the preset comparison; repeated apply retains prices and options without false changes.

## 2.17.2
- Remove legacy translation response framing from source IDs and all language packs; headings no longer display literal newline escapes.
- Preserve singular/plural message boundaries and printf arguments in English source IDs and all native language packs; prevent count labels from breaking populated screens.
- Refresh current English and Turkish product screenshots and browser walkthroughs, including mobile and dark views.
- Repair the donation-product count plural message so WooCommerce system checks complete.


## 2.17.1
- Add native WordPress language packs for German, Spanish, French, Brazilian Portuguese, Japanese, Simplified Chinese, Arabic and Russian. English-keyed JSON catalogs preserve legacy gettext compatibility; no Flux Lang dependency.

## 2.17.0
- Seçeneklerin görünümü (Ayarlar › Görünüm, `flxb_look.opt_view`): Liste (eski), Açılır menü (tek satır: seçenek açılır menüde + adet), Önce liste sonra tek satır (ilk seçimde liste animasyonla tek satıra toplanır, formun geri kalanı seçimden sonra açılır).
- "İşlem ücretini de ben karşılamak istiyorum" kutusu (`fee_on`, `fee_checked`, `fee_rates` yöntem başına % + sabit). Formda en yüksek ücret "en fazla" olarak gösterilir; ödeme sayfasında seçilen yönteme göre "İşlem ücreti" satırı eklenir (blok ödeme sayfasında yöntem değişince yeniden hesaplanır). Ücret bağış tutarına girmez; siparişte `_flxb_fee_cover`.
- Tek onay kutusu metni: "Gizlilik politikasını ve bağış sözleşmesini okudum, kabul ediyorum." (bağlantılı; filtre `flxb_terms_text`), blok ve klasik ödeme sayfasında aynı.
- Düzeltme: yeni WooCommerce ödeme yöntemi değişince toplamı ödeme rotasından yeniden hesaplatıyor (`__experimental_calc_totals`); şartlar kontrolü bu istekte hata verip "koşulları kabul edin" uyarısı gösteriyordu.

## 2.16.0
- Yeni Ayarlar › **Görünüm** sekmesi (seçenek `flxb_look`): bağış formu için 4 şablon (Klasik, A · Adım adım + özet, B · İki panel, C · Görselli kartlar), ödeme sayfasındaki ödeme seçenekleri için 4 şablon (Tema, A · Yan yana kartlar, B · Sade liste, C · Sekmeler), ana/vurgu rengi, köşe yuvarlaklığı, bölüm sırası, tür ve seçenek başlıkları. Ön ayarlar `flx_settings_schema` ile varsayılan yazar.
- "Kimler adına" bölümü (vekâletli türler): Kendim için / Başkası adına sekmesi; başkası adına her hisse için ad + telefon kartı, ilk kartta "Hepsine uygula". Hisse telefonları kalemlere (`beneficiary_phone`) kaydedilir.
- Telefon alanları ortak flx-brand telefon elementini kullanır (bayraklı ülke seçici, arama, numara doğrulama, E.164 kaydı).
- Tür kartı alt başlığı ve ikon (koyun, sığır, deve, kalp, hediye), tür meta `subtitle` / `icon`, `i18n.<dil>.subtitle`.
- Filtreler: `flxb_pay_icons` (ödeme yöntemi ikonları), `flxb_icons` (ek ikonlar), `flxb_look_label` (başlıkların ziyaretçi diline çevirisi).

## 2.15.2
- Güvenlik (CodeQL): yönetim adresleri `encodeURI` ile temizlenir; dekont önizlemesi yalnız sitenin kendi adresinden, göreli yolla açılır.

## 2.15.1
- Bağış türü çevirisi (Flux Lang): tür düzenlemede yeni "Çeviriler" kartı; her dil için başlık, kısa açıklama ve seçenek adları. Bağış sayfası, sepet, ödeme sayfası ve `flxb_type_public()` ziyaretçinin dilinde gösterir; kayıtlar varsayılan dildeki metni tutar. Tür meta `i18n` `{ "en": { "title", "description", "options": { "anahtar": "Ad" } } }`, ön ayarlarla taşınır. `FLXB_Types::localize( $t, $lang = null )`.
- Düzeltme: ön ayar yeniden uygulanınca "Array to string conversion" uyarısı (bağlı formlar). Ön ayar türü yeniden uygulanınca seçeneklerin "seçim başına birim" ve rozet değerleri artık korunuyor.

## 2.15.0
- Para birimi seçimi: bağışçı TRY / EUR / USD (ve GBP) arasında seçer. Ayarlar › WooCommerce › "Bağışçının seçebileceği para birimleri"; mağaza para birimi hep sunulur. Kur çevrimi yok: bağış türünde her seçeneğe para birimi başına fiyat girilir (boş = o para biriminde sunulmaz). Serbest tutar için para birimi başına en az tutar ve hazır tutarlar.
- Bağış formunun üstünde "Para birimi" seçici (TL / EUR / USD düğmeleri); birden fazla para birimi açıksa görünür. Kısa kod `[flx_bagis_para_birimi]` aynı seçicinin küçük hâli (tema üst satırı için).
- Seçim `flxb_currency` çerezinde (bir yıl); `?flxb_currency=EUR` ile değişir. Ön yüzde WooCommerce para birimi olur: sepet, ödeme sayfası ve sipariş o para biriminde. Yönetim, cron, webhook ve diğer REST istekleri mağaza para biriminde kalır. LiteSpeed önbelleği para birimine göre ayrı kopya tutar.
- Para birimi değişince seçenekli satırlar yeni fiyatla hesaplanır; serbest tutar ve form satırları kendi para biriminde kalır, değilse sepetten bildirimle çıkar. Mağaza ürünleri yalnız mağaza para biriminde ödenir. Basılı sertifika ücreti yalnız mağaza para biriminde.
- Ortak API (2.1): `flxb_currencies()`, `flxb_current_currency()`, `flxb_set_currency_url( $code, $url = '' )`; kısa kod `[flx_bagis_para_birimi]`; filtreler `flxb_currency_codes`, `flxb_current_currency`. Tür seçeneklerinde `prices` (`{ "EUR": 120 }`), tür meta `min_by_currency`, `presets_by_currency`; ön ayar türlerinde de taşınır.

## 2.14.0
- Bağış ekle: yeni "Durum" alanı. Varsayılan "Ödeme bekleniyor"; ödeme alındıysa "Tamamlandı" seçilir. Önceden eklenen her bağış doğrudan ödendi oluyordu. Bekleyen havale bağışı onay kartına düşer.
- Bağış detayı: yeni "İşlemler" kartı. Durumu değiştir (askıya al / ödendi / iptal / başarısız), çöpe taşı ya da geri al, kalıcı sil (yalnız yönetici). Sepet (tek sipariş) birlikte değişir; WooCommerce siparişi durumu izler (askıya alınca Beklemede, ödendi yapılınca sertifika oluşur). Değişiklik geçmişe yazılır.
- `FLXB_Donations::set_status( $id, $status )`: yöneticinin elle durum değişikliği (ödenmiş bağışı da askıya alabilir).

## 2.13.3
- Eksik çeviriler eklendi. Arayüz WordPress dilini izler: Türkçe sitede Türkçe, İngilizce sitede (en_US ve en_GB gibi) İngilizce metin gelir.


## 2.13.2
- Uygulama manifesti: bağışçı ekranları (özet, bağışlarım, bağış detayı, sertifikalarım) `flxb-donations` kimliğiyle paketin kendi kaydı oldu. Personel için bağış, bağışçı ve abonelik listeleri ile onay ekranı (`flxb-review`) eklendi. Bağış türleri ve ayarlar web görünümünde açılır.
- Yeni okuma uçları `flxb/v1/admin/*` (özet, bağışlar, bağışçılar, abonelikler). Yetki `flx_bagis_view`.

## 2.13.1
- Güvenlik (CodeQL): yönetim ekranında satır bağlantısı, dekont önizlemesi ve CSV adresi yalnız http(s)/göreli adresse açılır. Ödeme sayfasında telefon yer tutucu e-posta kontrolü regex kurmadan yapılır.

## 2.13.0
- Sanal POS altyapısı: WooCommerce'e kurulan her ödeme eklentisi (EsnekPOS, Stripe, resmi iyzico, PayTR vb.) bağış ödeme sayfasında ek ayar olmadan çalışır. Bağışlar › Ayarlar › WooCommerce'te yeni **Ödeme yöntemleri** tablosu her yöntemin neyi desteklediğini gösterir: blok ödeme sayfası, sepetsiz ödeme linki, adressiz ödeme, sunucu doğrulaması, taksit, kart saklama, siteden iade, aylık bağış. Bilgi WooCommerce'in kendisinden (supports(), process_refund, blok kaydı) ve adaptörlerden gelir.
- Blok ödeme sayfası: kendi blok desteği olmayan ve kartı kendi sayfasında alan eklentiler (has_fields = false) ödeme bloğuna Flux Donate tarafından eklenir (ayar "Diğer ödeme eklentilerini blok ödeme sayfasında göster", varsayılan açık). Kendi kart alanları olan ama blok desteği olmayan eklentiler tabloda ve Sistem Kontrolü'nde uyarı olarak görünür.
- Adaptör filtresi `flxb_gateway_adapters` (yetenekler, not, logo) ve `flxb_gateway_caps`. Ayrıntı API.md "Sanal POS altyapısı".
- EsnekPOS adaptörü (resmi modül 1.0.0, gateway `esnekpospos`): ödemeyi Flux Donate yürütür. EsnekPOS ortak ödeme sayfasına sipariş satırlarıyla gider (sepetsiz ödeme linki de çalışır), dönüşte ödeme sunucudan ProcessQuery ile doğrulanmadan sipariş ödendi sayılmaz (modülün kendi dönüş kontrolü boş sorgu gönderiyor ve sahte POST ile kandırılabiliyordu). Modülün her istekte çalışan `init` kancası kaldırılır, Merchant Key alanı şifre alanı olur, test için TEST1234.
- Tek kart yöntemi: ödeme sayfasında yalnız bir kart ile ödeme yöntemi görünür (Havale/EFT yanında). Ayar "Kart ödeme yöntemi": Otomatik (başka bir POS etkinse o, yoksa iyzico), iyzico, belirli bir POS veya hepsi. Gizlenen yöntem tabloda "Ödeme sayfasında gizli" olarak görünür; aylık bağış iyzico ile sürer. Ödeme logoları da aynı kurala uyar (EsnekPOS seçiliyken iyzico logo bandı otomatik gelmez).
- Ödeme yöntemleri kartında "Sitedeki ödeme logoları" kısayolu (Görünüm › Tema Ayarları › Ödeme logoları).
- Sistem Kontrolü: "Diğer ödeme eklentileri" satırı; kart yöntemi olarak üçüncü taraf POS'lar da sayılır.
- Tema FluxWP 0.7.7 ödeme logoları için etkin adaptörlerin logolarını (ör. EsnekPOS) hazır logo olarak sunar.

## 2.12.1
- Tarih ve "… önce" metinleri artık kullanıcının dilinde, tek ortak yardımcıdan (FluxWP `flx_date` / `flx_time_ago`, flx-brand 1.1.0): "31 minutes önce", "August 10" gibi Türkçe/İngilizce karışımı kalmadı; çekirdek dil paketi inmemiş olsa da TR ve EN ay/gün adları doğru.

## 2.12.0
- Bağışçı kartı Flux CRM ortak kişi kartını kullanır (Flux CRM kurulu ve kullanıcının CRM yetkisi varsa): başlık, özet kutuları, sekmeli zaman tüneli (Tümü/Ödemeler/Mesajlar/Formlar/Notlar), bilgiler, izinler, etiketler. Kişi tek yerde tutulur; bağışçı CRM kişisine `donate`/`donor:ID` bağlantısıyla bağlanır, yoksa açılırken oluşturulur.
- Karta Flux Donate bölümleri eklenir: başlıkta "Bağışlar" ve "Bağış ekle", ana sütunda düzenli bağışlar, yan sütunda bağış özeti, sertifikalar, KVKK onayı ve bağış notu. E-posta/SMS izni CRM kartında; bu form onlara dokunmaz.
- Flux CRM yoksa klasik bağışçı kartı aynen gösterilir. Kapatmak için `flxb_use_crm_card` filtresi.
- Bağış ekle: `?donor=ID` ile bağışçının adı, telefonu, e-postası ve izinleri hazır gelir.

## 2.11.6
- Adres defteri: yeni adres formunda girilen değerler hata sonrası yeniden doldurulmuyordu (`flxb_` önek uzunluğu), düzeltildi.

## 2.11.5
- Koyu modda açık nane rozetler ("Aktif" vb.) koyu vurgu tonuna döner; yeşilimsi sabit çizgi/zeminler tema tonunda.

## 2.11.4
- FluxWP imzası: Flux ekranlarının alt satırında küçük FluxWP logosu ve fluxwp.com bağlantısı. Ortak modül `includes/flx-brand` (kaynak FluxWP/fluxwp `tools/brand`); kurulu Flux paketlerinden en yeni sürümü bir kez yüklenir, `flx_brand_show` filtresiyle gizlenir.

