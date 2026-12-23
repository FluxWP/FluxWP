# Flux Payment

[![flx-payment.zip indir](https://img.shields.io/badge/%C4%B0ndir-flx--payment.zip-2ea44f?style=for-the-badge&logo=wordpress&logoColor=white)](https://updater.fluxwp.com/v1/download/flx-payment/latest.zip)<br>
[Tüm sürümler](https://github.com/FluxWP/FluxWP/releases?q=flx-payment-v3&expanded=true)

Sitenin bütün ödemeleri tek yerde ve WooCommerce için ortak sanal POS. Flux Payment, Flux POS'un yerini alır (aynı
ayarlar, hesaplar ve işlemler; eski eklenti yalnız kapatılır).

- **Hesaplar:** banka hesapları (IBAN, benzersiz), kişi başına ve para birimi başına nakit kasa, altın (gram), sanal POS
  hesapları ve diğerleri; sahibi site, kurum / iş ortağı (Flux Donate) ya da personel. WooCommerce havale hesapları,
  Flux POS hesapları ve personel IBAN'ları (Flux Roles) kendiliğinden gelir.
- **Excel:** tüm hesapları indir, şablon indir, dolu dosyayı yükle: her satır önce kontrol edilir (IBAN geçerli ve tek,
  personel bulundu, kurum adıyla eşleşti ya da oluşturulacak), onaylamadan hiçbir şey yazılmaz.
- **Hesap türleri:** gümüş, çek, kripto gibi yeni tür eklenir (birim kodu, IBAN zorunlu mu); hazırlar dahil her tür kapatılabilir.
- **Hareketler:** gelir, gider ve hesaplar arası virman; her hareketin benzersiz referansı (PAY-000123), banka işlem
  numarası bir kez kullanılır. Hesap bakiyesi = açılış + onaylı giriş − onaylı çıkış. Ödenen WooCommerce siparişleri ve
  Flux Donate bağışları doğru hesaba kendiliğinden yazılır, iadeler gider olarak düşer. Muhasebe rolündeki birine verilen
  nakit "muhasebeye teslim" işaretlenir. Diğer eklentiler `flxpay_record_move()` ile yazar.
- **Eşleştirme:** gelen her ödeme açıktaki, ödenmemiş bağış ve siparişlerle karşılaştırılır (tutar, isim, açıklamadaki
  sipariş no, tarih; personelin kendi IBAN'ından gelen para önce o personelin kayıtlarıyla). Kurallar emin olamazsa
  yapay zekâ seçer (Flux AI). Öneriler taslaktır: birleştir, reddet ya da personele sor. Diğer eklentiler açık
  kayıtlarını `flxpay_match_candidates` filtresiyle ekler.
- **Dekontlar:** WhatsApp'tan ya da siteden gelen dekontlar tek defterde; aynı dekont tekrar gelirse işaretlenir, banka
  işlem no'su bir hareketle aynıysa ona bağlanır.
- **Banka ekstresi:** internet şubesinden inen dosya (xls, xlsx, CSV) yüklenir; Ziraat, Yapı Kredi, Garanti BBVA, İş
  Bankası, Türkiye Finans, VakıfBank ve Albaraka düzenleri tanınır. Gönderen ve FAST/EFT referansı açıklamadan okunur,
  daha önce yazılan satır atlanır, gelen para Eşleştirme'ye düşer.
- Doğrudan banka entegrasyonları sıradaki adım.

Sanal POS: Türkiye'deki bankalar ve ödeme kuruluşları tek eklentide. Kendi kart formu (klasik
ve blok ödeme), 3D Secure, test modu, taksit, siteden iade ve işlem kayıtları.

- **Bankalar:** Nestpay/EST (Akbank, İş Bankası, Halkbank, TEB, Ziraat, ING, Şekerbank, QNB, Anadolubank, Türkiye
  Finans, Alternatif Bank), Garanti BBVA + Garanti Pay, Akbank yeni sanal POS, Yapı Kredi (Posnet), Albaraka,
  Vakıfbank ve Ziraat Katılım (PayFlex), QNB (PayFor), Denizbank (InterPOS), Kuveyt Türk, Vakıf Katılım, İş Bankası GiroGate.
- **Stripe:** ödeme sayfasında Payment Element kart alanları (klasik ve blok), Apple Pay / Google Pay, 3D Secure,
  imzalı webhook, tam ve kısmi iade, 40 para birimi, aylık bağış için kayıtlı kart (`flxpos_charge_saved()`).
- **Ödeme kuruluşları:** iyzico, PayTR, Param, Craftgate, Moka United, Tosla, Tami, Paynkolay, EsnekPOS, Payten
  (Paratika, VakıfPayS, ZiraatPay), Sipay, QNBpay, Vepara, Paybull, Halk Ödeme, Shopier, Mollie, Papara.
- 3D Pay, 3D Model, ödeme sayfası, iFrame ve cüzdan modelleri. Banka dönüşüne güvenilmez: hash doğrulanır ya da ödeme
  sunucudan sorgulanır; tutar ve referans eşleşmeli.
- Tek "Kart ile öde" yöntemi hesabı para birimine göre seçer; cüzdanlar ayrı yöntem. Karta (BIN) göre taksit.
- Siparişteki İade düğmesi sağlayıcıda iade eder ya da (aynı gün, tam tutar) iptal eder.
- **Ödeme yöntemleri** sekmesi: sitedeki her WooCommerce ödeme eklentisinin neyi yapabildiği, tek kart yöntemi kuralı,
  yönlendirmeli eklentiler için blok ödeme yedeği, tema ödeme logoları. EsnekPOS resmi modülü Flux POS üzerinden
  güvenle çalışır.
- **Havale / EFT:** internet şubesi ekstresini (.xls, .xlsx, .csv) yükleyin; giren tutarlar bekleyen sipariş ve
  bağışlarla tutar, sipariş no / bağış kodu ve ad soyada göre eşleştirilir. Aynı ekstre iki kez yazılmaz.
- 3D sayfası yönlendirme, açılır pencere ya da site içinde çerçeve olarak gösterilebilir.
- Anahtarlar şifreli saklanır; kart bilgisi veritabanına yazılmaz.
- Diğer eklentiler için PHP API: `flxpos_charge()`, `flxpos_refund()`, `flxpos_txn_settled`.
  Ayrıntı: [docs/flx-payment/API.md](../../docs/flx-payment/API.md).

> Sürücüler sağlayıcıların yayımladığı protokol belgelerine göre yazıldı; hepsi henüz test ortamlarında denenmedi.
> Canlıya almadan önce her hesabı test kartıyla deneyin.

## Kaynak

Stripe sürücüsündeki webhook imza doğrulaması, ondalıksız/üç ondalıklı para birimi listeleri ve kart hata
mesajları [WooCommerce Stripe Payment Gateway](https://github.com/woocommerce/woocommerce-gateway-stripe)'den
(GPLv3) uyarlandı. Bu dosyalar (`includes/drivers/class-flxpos-driver-stripe.php`, `includes/class-flxpos-stripe.php`,
`assets/stripe.js`) GPL-3.0-or-later; paket bütün olarak GPLv3 koşullarıyla dağıtılır.

English: [README.md](README.md)
