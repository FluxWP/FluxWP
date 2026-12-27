# Flux Payment

## 3.1.0

- **Makbuz (yeni):** alınan her ödeme için numaralı makbuz (MB-2026-00001). Ödeyen kişi linkten açar, PDF indirir; karekodu aynı sayfaya gider. Kurum adı, açık renk logo ve renkler siteden kendiliğinden gelir (kurum profili ya da tema). Ödemeler › Makbuz'dan açılır, kapalı gelir.
- Ödeme onaylanınca makbuz WhatsApp ve e-postayla bir kez kendiliğinden gider; sipariş ekranındaki Makbuz kutusundan yeniden gönderilir ya da linki kopyalanır. Flux Donate kuruluysa yalnız bağışlara çıkar, ürün siparişleri ayrıca açılır.
- **Resmî belge eklenir:** dışarıda kesilen alındı belgesi ya da fatura (PDF, JPG, PNG) aynı kutudan yüklenir, ödeyen makbuz sayfasından indirir. Makbuz bilgi amaçlıdır, resmî belge yerine geçmez; altında yazar.
- Kendi tasarımı olan site: sayfa için temada `flx-payment/makbuz.php`, PDF için `flxpay_slip_pdf`, yazılar için `flxpay_slip_data` süzgeci. Başka eklentiler kendi ödemesini `flxpay_slip_subject` ile verir. PDF için Flux Certificates gerekir; yoksa sayfa yazdırılır.

## 3.0.0

- Sürüm numarası 3.0.0 oldu: bütün FluxWP eklentileri artık aynı numaradan devam ediyor. Ayarlar ve veriler aynen kalır.
- Eklentinin dosyaları her istekte değil, yalnız gerektiğinde yüklenir; panel ve site daha az bellek kullanır.

## 1.1.0

- Bütün ekranlar panelin ortak ReUI bileşenleriyle yeniden kuruldu: hesaplar, hareketler, eşleştirme, dekontlar, POS hesapları ve kart işlemleri aynı tabloyu kullanır; sütunlar gizlenir, sıralanır ve genişletilir, telefonda satırlar karta dönüşür. Tutarlar, renkler ve hizalama aynı kaldı.
- Hesap ve hareket düzenleme yandan açılan panelde; Excel ve banka ekstresi yükleme iki adımlı pencerede yapılır (dosyayı seç, satırları kontrol edip yaz). Az kullanılan işlemler satırın "…" menüsünde.
- Sekmelerin kendi adresi var: sekme değişince sayfa yenilenmez, geri tuşu ve sol menü doğru yeri gösterir. Kaydedilmemiş değişiklik varken sayfadan çıkmadan önce sorulur.

## 1.0.6

- Ekranlar panelin renklerini birebir kullanıyor: düğme, menü, sekme ve satırların üzerinde, basılı, seçili ve odak halleri her yerde aynı. Koyu temada kart ve alanlar çevresiyle aynı tonda; telefonda açılır menüler alttan tam genişlikte açılır.
- Sayfalar daha az iş yükler: ayarlar tek sorguda okunur, eklentinin dosyaları her açılışta yeniden taranmaz, ekranın verisi yalnız gereken GraphQL şemasıyla hazırlanır (Flux GraphQL 0.10.0 ile).
- Hesaplar ekranında Excel indirme ve yükleme ile banka ekstresi yükleme "Internal server error" veriyordu; düzeldi.

## 1.0.5

- Eski Flux POS etkin durumdayken Flux Payment açıldığında logo fonksiyonlarının aynı adı kullanmasından kaynaklanan HTTP 500 hatası giderildi.

## 1.0.4

- Tarayıcıya gönderilen statik dosyalar artık ortak /assets/ dizininde içerik değişene kadar sabit kalan adlarla yayımlanır. Eski dosya adreslerini kullanan sayfa ve CDN önbelleklerini güncellemeden sonra temizleyin.

## 1.0.3
- **Güncelleme sırasında ekran çökmez** (Ahmet): site bakımdayken (eklenti güncellemesi) GraphQL'in 503 cevabı artık veri sanılmıyor; ekran "Bu ekran yüklenemedi" diye komple düşmüyor. Okuma ~2,5 dakika kendiliğinden tekrar denenir; bu sırada ekranın üstünde "Site şu an yanıt vermiyor, yeniden deneniyor…" çubuğu görünür, ekran kullanılabilir kalır. Denemeler biterse çubukta "Tekrar dene" düğmesi olur ve arka planda 20 sn'de bir denenmeye devam eder.
- Bir ekran yine de hata verirse "Tekrar dene" ile sayfayı yenilemeden yeniden açılır; site bakımdan çıkınca kendiliğinden geri gelir.

## 1.0.2
- Sol menüde **Ödemeler** artık Bağışlar grubunda, Bağışlar'ın hemen altında; sekmeleri (Hesaplar, Hareketler, Eşleştirme, Dekontlar, POS sekmeleri) alt menüden doğrudan açılır.
- Eski Flux POS açıkken Flux Payment etkinleştirilince "ciddi hata" çıkıyordu; artık etkinleştirme eski eklentiyi kendisi kapatır (silmez), veriler olduğu gibi kalır.
- Ortak hesap: aynı IBAN'ı birden fazla personel ya da kurum kullanabilir. IBAN yine tek hesap olarak kalır, ikinci kişi o hesabın ortak sahibi olur (Hesaplar listesinde sahipler virgülle görünür, kişinin hesapları arasında çıkar). Eşleştirmede ortak hesaptan gelen para hesabın bütün personelinin kayıtlarına öncelik alır. Kişi IBAN'ını değiştirir ya da silerse ortaklığı düşer.

## 1.0.1
- Yeni virman/hareket tarihi, açılış tarihi ve hareket süzgeci ortak Flux tarih seçicisiyle seçilir; tarayıcının kendi takvimi yok.

## 1.0.0
- Flux POS artık Flux Payment: sitenin bütün ödemeleri için tek eklenti. POS ayarları, hesapları ve işlemleri aynı yerde kalır, taşınacak veri yoktur. Eski Flux POS etkinse kendiliğinden kapatılır (silinmez). Eski eklenti Eklentiler ekranından silinirse kaldırma kodunun sildiği POS hesapları ve ayarları yedekten geri yazılır.
- Yeni menü **Ödemeler**: Hesaplar, Ödeme yöntemleri, POS hesapları, İşlemler, Ayarlar. Eski POS sayfası adresi yeni sayfaya yönlenir.
- **Hesaplar**: banka hesabı (IBAN geçerlilik kontrolü, bir IBAN yalnız bir hesapta), nakit (kişi ve para birimi başına bir kasa), sanal POS, altın (gram) ve diğer. Sahibi ana hesap, kurum / iş ortağı ya da personel. WooCommerce havale hesapları, Flux Donate havale IBAN'ı, Flux POS hesapları ve personel IBAN'ları (Flux Roles) bir kez kendiliğinden eklenir; sonraki değişiklikler de izlenir. Personelin hesabı değişince Flux Roles'taki IBAN da değişir.
- **Hesap türleri** panelden yönetilir: gümüş, çek, kripto gibi yeni tür eklenir (birim kodu ve IBAN zorunluluğu seçilir), hazır türler dahil her tür kapatılabilir; kapalı tür yeni hesapta çıkmaz, hesapları kalır. Kullanılmayan eklenmiş tür silinebilir.
- Excel: tüm hesapları indir, şablon indir, dolu dosyayı yükle. Yüklemede her satır önce kontrol edilir (IBAN, aynı IBAN'ın dosyada ya da sitede başka hesapta olması, personel e-posta / ad, kurum adı büyük-küçük harf ve Türkçe karakterden bağımsız eşleşir, yoksa oluşturulur); onaydan sonra yazılır.
- **Hareketler** sekmesi: gelir, gider ve hesaplar arası virman (farklı para biriminde karşı tutarla). Her hareketin benzersiz referansı (PAY-000123); banka işlem numarası ikinci kez yazılamaz. Hesaplar'da bakiye (açılış + onaylı giriş − onaylı çıkış) ve bekleyen tutar. Hareket silinmez, iptal edilir; hareketi olan hesap silinmez, pasife alınır.
- WooCommerce: ödenen sipariş (Flux Donate bağışları dahil) ödemenin girdiği hesaba gelir olarak yazılır: kart → o POS hesabı, havale → sitenin banka hesabı, kapıda ödeme → site kasası, diğer yöntemler → yöntem adına açılan hesap. Havale beklerken "bekliyor", iptalde iptal; iade aynı hesaptan gider. WooCommerce'a dokunulmaz, yalnız sipariş durumu dinlenir.
- Muhasebe rolündeki birine verilen nakit "muhasebeye teslim" olarak işaretlenir.
- Diğer eklentiler için `flxpay_record_move()` / `flxpay_void_move()` (aynı `uniq` anahtarı ikinci kayıt açmaz).
- **Eşleştirme** sekmesi: gelen ödeme, açıktaki ödenmemiş bağış ve siparişlerle karşılaştırılır; tutar, isim, açıklamadaki sipariş no, tarih ve gönderen IBAN'ı (personelin kendi IBAN'ından gelen para o personelin kayıtlarına öncelikli) puanlanır, kurallar emin olamazsa Flux AI açıksa yapay zekâ seçer. Öneri taslaktır: muhasebe "Birleştir" der (sipariş ödendi olur, ödeme ona bağlanır), reddeder ya da personele sorar (bildirim; evet birleştirir, hayır reddeder). Diğer eklentiler `flxpay_match_candidates` ile kendi açık kayıtlarını ekler, `flxpay_match_accepted` ile birleşmeyi öğrenir.
- **Dekontlar** sekmesi: WhatsApp, site ya da banka ekstresinden gelen dekontlar Flux Payment'ın kendi tablosunda; aynı dekont tekrar gelince (aynı dosya ya da aynı no + gönderen) işaretlenir, banka işlem no'su bir hareketle aynıysa ona bağlanır. `flx_dekont_register` / `flx_dekont_seen` filtrelerini ve `flxpay_receipt_register()` / `flxpay_receipt_find()` fonksiyonlarını Payment cevaplar. Eski kayıtlar Flux Migrate ile istenince aktarılır.
- **Banka ekstresi** (Hareketler › Banka ekstresi): internet şubesinden inen .xls, .xlsx, .csv ya da HTML tablo yüklenir. Ziraat, Yapı Kredi, Garanti BBVA, İş Bankası, Türkiye Finans, VakıfBank ve Albaraka Türk düzenleri tanınır, diğerlerinde başlık satırı tahmin edilir. Hesap dosyadaki IBAN'dan bulunur; açıklamadan gönderen adı, gönderen IBAN'ı ve FAST/EFT referansı okunur. Önce önizleme, onaydan sonra yazma; aynı satır ya da aynı banka işlem no'su ikinci kez yazılmaz. Gelen paralar Eşleştirme'ye düşer.
- Harekette gönderen / alıcı IBAN'ı; Hesaplar listesinde sahibe, bankaya, türe ya da birime göre gruplama.
- Yetkiler: `flx_ledger_view` (görür) ve `flx_ledger_manage` (ekler, düzenler, aktarır). Yönetici, Müdür ve Muhasebe ikisini, mağaza yöneticisi görme yetkisini bir kez alır; Flux Roles yetki tablosunda "Ödemeler" grubunda.

## 0.4.3
- Güvenlik: çekimin bankada bittiği modellerde (3D Pay, ortak ödeme sayfası) "ödendi" diyen banka dönüşü artık bankadan durum sorgusuyla doğrulanır: Akbank, Garanti, Denizbank (InterPos), Tosla ve PayFor altyapıları. Bu bankaların dönüş imzasında imzalanan alanların listesi dönüşle birlikte gelir ya da değerler ayraçsız birleştirilir; elinde gerçek bir dönüş olan biri aynı imzayla onaylanmış gibi görünen bir dönüş yazabiliyordu. Sorgu ödemeyi doğrulamazsa sipariş ödenmiş sayılmaz, "kontrol gerektiriyor" notuyla beklemeye alınır.
- Güvenlik: Garanti 3D modelinde provizyon tutarı ve para birimi işlem kaydından gönderilir; dönüşteki imzasız `txnamount` alanı kullanılmaz.
- 3D modeli (doğrulama + sunucudan provizyon), Stripe ve sonucu zaten sunucudan okuyan sağlayıcılar değişmedi.
- Test: `tests/return-confirm-test.php`.
- Taksit farkı yeniden denemede doğru hesaplanır: ödeme başarısız olup yeniden denendiğinde (sipariş ödeme sayfası) önceki denemenin taksit farkı tutara karışıyordu; fark farkın üstüne biniyor, peşine dönen müşteri de eski farkı ödüyordu. Artık her denemede önceki fark satırı çıkarılıp tutar peşin fiyattan hesaplanır.

## 0.4.2
- Yönetim ekranları için dil katalogları güncellendi.


## 0.4.1

- Ödeme yöntemleri, POS hesapları, işlemler ve ayarlar FluxWP’nin ortak React bileşenleriyle yeniden düzenlendi. Ödeme önizlemesi, sağlayıcı seçimi, hesap formu ve iade penceresi yenilendi. İşlemler dar ekranda kart görünümüne geçer.
- Paket ikonu WordPress menüsünde, ekran başlığında ve Flux App menüsünde görünür. Flux Admin’in pastel ikon seçimi desteklenir.

## 0.4.0
- Flux Donate artık kendi kart ödeme sistemini taşımıyor; tek kart kuralı, blok ödemede gösterim, ödeme logoları ve ödeme yöntemleri ekranı Donate kurulu olsa da Flux POS'ta çalışır.
- Kayıtlı kartla sonraki çekimler için ortak API: `flxpos_can_save_card( $currency )`, `flxpos_saved_card( $order )`, `flxpos_charge_saved_order( $order, $card )`. Siparişte `_flxpos_save` = yes ise kart saklanır. Önceki çekimin cevabı gelmediyse (işlem beklemede) yeniden çekilmez.
- Flux Commerce aboneliğinde kartla otomatik yenileme: `flxcm_card_providers` sağlayıcısı "Flux POS"; abonelikli siparişte kart saklanır, yenileme siparişi kayıtlı karttan çekilir (şimdilik Stripe hesabı).
- "Ödemeler … ile güvenle alınır" rozeti için `flx_secure_badge_provider` kart hesabının sağlayıcı adını verir.

## 0.3.0
- Yeni sağlayıcı: Stripe. Kart alanları ödeme sayfasında Stripe'ın Payment Element'i (klasik ve blok ödeme); kart bilgisi siteye hiç gelmez. Apple Pay / Google Pay / Link, Stripe hesabında açıksa aynı alanda görünür.
- PaymentIntent sunucudan oluşturulup onaylanır; 3D Secure gerekirse Stripe'ın doğrulama sayfasına gidilir, dönüşte durum Stripe'tan okunur. Yenilenen/geri dönülen ödeme sayfası aynı PaymentIntent'i sürdürür, tekrar deneme anahtarıyla (idempotency) çift çekim olmaz.
- Webhook: payment_intent olayları Stripe-Signature (HMAC-SHA256, 5 dk tolerans) ile doğrulanır; kart reddi işlemi kapatmaz, ödeyen yeniden deneyebilir.
- Siteden tam ve kısmi iade, durum sorgusu, 40 para birimi (ondalıksız ve üç ondalıklı birimler doğru), test/canlı anahtar uyumu denetimi, kart ret kodlarının Türkçe/İngilizce mesajları.
- Belirteçsiz ödemeler (`flxpos_charge`, JS çalışmazsa) için sitenin kendi Stripe ödeme sayfası.
- Kayıtlı kartla çekim: `flxpos_charge( … 'save' => true )` ilk ödemede kartı Stripe'ta saklar, `flxpos_charge_saved()` sonraki aylarda ödeyen sitede olmadan çeker (aylık bağış için).
- Sistem kontrolü: webhook anahtarı eksik, resmi WooCommerce Stripe eklentisi de açık uyarıları.
- Kaynak: webhook doğrulaması, para birimi ondalık listeleri ve ret kodu mesajları WooCommerce Stripe Payment Gateway'den (GPLv3) uyarlandı; Stripe sürücüsü dosyaları GPL-3.0-or-later.

## 0.2.3
- Uyarı rozetlerinin (sekme güncelleme sayacı, yavaş istek işareti) içindeki yazı beyaz; koyu modda rozet zemini daha koyu amber. Ortak modül paketi yenilendi.

## 0.2.2
- Panel yüzeyleri (düğme, etiket, kenarlık) krem yerine nötr gri; ortak modül paketi yenilendi.

## 0.2.1

- "Kart ile öde (Flux POS)" yöntemi ilk kartlı POS hesabı eklenene kadar kapalı gelir. Önceden hesap yokken de "açık" görünüyordu; Flux Donate onu kart yöntemi sayınca iyzico bandı ve tek kart seçimi kayboluyordu. İlk kartlı hesap kaydedilince yöntem kendiliğinden açılır; elle kapattıysanız kapalı kalır.

## 0.2.0

- İlk sürüm: WooCommerce için ortak, isteğe bağlı sanal POS eklentisi (açık kaynak). Kendi temiz uygulamamız; bankaların ve kuruluşların yayımladığı protokol belgelerine göre, better-payment (MIT) sürücüleriyle karşılaştırıldı. Flux GraphQL gerekir, PHP 8.1+.
- Bankalar: Nestpay/EST altyapısı (Akbank, İş Bankası, Halkbank, TEB, Ziraat, ING, Şekerbank, QNB, Anadolubank, Türkiye Finans, Alternatif Bank), Garanti BBVA (GVP) ve Garanti Pay, Akbank yeni sanal POS, Yapı Kredi (Posnet) ve Albaraka, Vakıfbank ve Ziraat Katılım (PayFlex), QNB (PayFor), Denizbank (InterPOS), Kuveyt Türk, Vakıf Katılım, İş Bankası GiroGate.
- Ödeme kuruluşları: iyzico, PayTR, Param, Craftgate, Moka United, Tosla, Tami, Paynkolay, EsnekPOS, Payten (Paratika, VakıfPayS, ZiraatPay), ccpayment altyapısı (Sipay, QNBpay, Vepara, Paybull, Halk Ödeme), Shopier, Mollie, Papara.
- Belgesi beklenenler listede görünür (Lidio, Hepsipay, Paycell, Weepay…); belge gelince eklenecek.
- Ödeme modelleri: 3D Pay, 3D Model, bankanın/kuruluşun ödeme sayfası, iFrame, cüzdan. Banka dönüşüne güvenilmez: imza/hash doğrulanır ya da sunucudan provizyon/sorgu yapılır, tutar ve referans eşleşmeli; tutmazsa sipariş "beklemede" ve işlem "kontrol gerekli".
- WooCommerce: tek "Kart ile öde" yöntemi (para birimine göre hesap seçimi), cüzdanlar ayrı yöntem. Klasik ve blok ödeme kart formu, kart markası, BIN'e göre taksit, taksit farkı sipariş ücreti satırı. Siparişteki İade düğmesi: aynı gün tam tutarda önce iptal, değilse iade (kısmi iade destekleyenlerde kısmi).
- **React panel** (POS menüsü, FluxWP uygulamasında da aynı ekran, veri GraphQL): Ödeme yöntemleri (sitedeki tüm WooCommerce yöntemleri hangi eklentiden olursa olsun: aç/kapa, sürükleyerek sıralama, tek kart kuralı, yetenekler ve ödeme adımının önizlemesi), POS hesapları (sağlayıcı seç, anahtarları gir; gizli anahtarlar yalnız yazılır, bağlantı testi), İşlemler (süzme, iade), Ayarlar. Klasik PHP sayfası yok.
- **EsnekPOS kart sitede (3D Pay):** kart formu sitede, EYV3DPay ile bankanın 3D sayfası, sonuç ProcessQuery ile doğrulanır. Taksitler kartın ailesine göre EsnekPOS'tan (EYVBinService + GetInstallments). Kart sahibi adı 6 harften kısaysa fatura adı kullanılır. Ortak ödeme sayfası (hosted) da seçilebilir. Böylece resmi EsnekPOS eklentisi gerekmez.
- **Siparişte ödeme detayları:** "Kart · EsnekPOS · ₺100,00 · tek çekim" satırı, maskeli kart, taksit, tutar, banka referansı, onay kodu, test/canlı. Flux Donate kuruluysa bilgi onun "Ödeme detayları" kutusuna `flxb_payment_details` ile gider.
- Flux Donate'ten taşındı: tüm yöntemlerin yetenek tablosu ve `flxpos_gateway_adapters`, tek kart yöntemi kuralı (`card_method`; Donate kuruluyken Donate'in kuralı kullanılır), blok ödeme yedeği, tema ödeme logoları.
- PHP API: `flxpos_charge()`, `flxpos_refund()`, `flxpos_txn()`; olay `flxpos_txn_settled`. REST `flxpos/v1/installments`.
- Kart bilgisi sitede saklanmaz: tek kullanımlık şifreli kasada en fazla 10 dakika kalır, köprü sayfasında bir kez açılır. Günlükte kart ve anahtarlar maskelenir.
- Sistem Kontrolü satırları (test modundaki hesaplar, HTTPS, şifreleme).
- Ödeme sayfası gösterimi (hesap başına ya da genel): yönlendirme, açılır pencere (ödeme sayfasından ayrılmadan), site içinde (sitenin üst/alt bölümüyle). Çerçeveden sonuç sayfasına üst pencerede çıkılır. Filtre `flxpos_display`.
- Taksit düzenleyici: taksit başına aç/kapa, vade farkı %, örnek tutara göre aylık ve toplam önizleme.
- Not: Sürücüler sağlayıcı test ortamlarında henüz denenmedi; canlıya almadan önce her hesabı test kartıyla deneyin.
