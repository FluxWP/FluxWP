# Changelog

## 3.0.0

- Sürüm numarası 3.0.0 oldu: bütün FluxWP eklentileri artık aynı numaradan devam ediyor. Ayarlar ve veriler aynen kalır.
- Blokların kodu yalnız sayfada kullanıldığında yüklenir; panel ve sayfalar daha az bellek kullanır.

## 0.6.2

- **Eklentiler sayfası bu eklentinin güncellemesi beklerken çökmüyor.** Klasik ekranlarla birlikte kaldırılmış bir işlev hâlâ çağrılıyordu. Eklentiler sayfası şu an hata veren sitede güncellemeyi Başlangıç › Güncellemeler sayfasından yapın.

## 0.6.1

- **Blok ayarları ekranı yenilendi:** blok kartları, tasarım kütüphanesi ve ayarlar panelin ortak parçalarında. Tasarım önizlemesi klavyeyle kapanır, odak karta geri döner.

## 0.6.0

- **Sayfa bölümleri (`flx/section`):** sayfa artık bölümlerden kurulabilir. Bir bölüm türünden, görünümünden, renk tonundan ve içeriğinden ibarettir; sayfada HTML durmaz. Tasarım eklentide (ya da temada) olduğu için iyileştirme bütün sayfalara güncellemeyle gelir. Mevcut sayfalar ve bloklar değişmez, hiçbir sayfaya kendiliğinden bölüm eklenmez.
- **30 tür, 74 görünüm, 5 ton:** açılış, açılış slaytı, sayfa başlığı, metin, kartlar, yan yana, liste, bilgiler, adımlar, soru cevap, çağrı, kişiler, banka hesapları, iletişim, bağış, yazılar, etkinlikler, rakamlar, galeri, yorumlar, logolar, ürünler, form, bülten, sosyal hesaplar, fiyatlar, tablo, video, bilgilendirme, serbest alan. Kurum bilgileri, banka hesapları, bağış türleri, formlar ve yazılar sitenin kendi kayıtlarından canlı gelir.
- **Düzenleyici:** her tür ekleyicide gerçek önizlemesiyle durur; tuvalde ön yüzün aynısı görünür. Önizlemede bir yazıya ya da karta tıklayınca sağda o alan açılır. Hazır sayfalar: ana sayfa, hakkımızda, iletişim, bağış, yasal metin.
- **Etkinlikler:** Flux Certificates etkinlikleri tarih, yer, fidan hedefi ve düğmeyle görünür; günü geçen etkinlik kendiliğinden geçmişe düşer. Paket kapalıysa bölüm sayfada yer kaplamaz.
- **Fiyatlar:** paketler elle girilir ya da sitenin fiyat listesinden canlı gelir (`flx_section_prices`). Aylık ve yıllık fiyat birlikte girilirse ziyaretçi ikisi arasında seçim yapar.
- Metin bölümünde (yasal metin görünümü dahil) `| a | b |` satırları tablo olur; dar ekranda tablo kendi içinde kayar.
- Yasal metnin içindekiler listesi, başlıkları zaten numaralı olan metinde ikinci bir numara yazmaz.
- **REST, GraphQL ve MCP** ile yönetim: türleri listele, sayfayı oku, değişikliği dene, önizle, uygula. Fark listesi insan dilinde; sayfa arada değiştiyse üzerine yazılmaz. MCP'den gelen değişiklik uygulanmaz, önizleme bağlantısı döner.
- Bağış bölümünün "Form" görünümü mağazadaki bağış seçeneklerini tam genişlikte gösterir. Bölümdeki formlarda tek adımlı formun adı ve adım çubuğu görünmez.
- **Hız:** sayfada yalnız geçen türlerin stili yüklenir (tür başına en fazla 2,5 KB); jQuery ve kütüphane yok. Video ve harita yalnız tıklanınca başka siteye bağlanır.
- **Çeviri ve arama:** bölümlerin yazıları özet, RSS, Flux SEO, sohbet botu ve Flux Lang çevirisinde görünür (`flx_readable_content`, `flx_content_strings`). Soru cevap bölümü arama motorlarına FAQ verisi olarak da gider.
- Belge: `docs/flx-blocks/SECTIONS.md`.

## 0.5.9

- Blok tanımları her istekte 60 dosyadan okunup çözülmüyor: WordPress 6.7 ve sonrasında tek dosyadan, bellekte hazır gelir (istek başına yaklaşık 1,8 MB daha az bellek).
- Tasarım kütüphaneleri açılışta tek sorguda okunur; tema düğmelerinin stil özeti istekler arasında hatırlanır.
- Ekranlar panelin renklerini birebir kullanıyor: düğme, menü, sekme ve satırların üzerinde, basılı, seçili ve odak halleri her yerde aynı. Koyu temada kart ve alanlar çevresiyle aynı tonda; telefonda açılır menüler alttan tam genişlikte açılır.
- Sayfalar daha az iş yükler: ayarlar tek sorguda okunur, eklentinin dosyaları her açılışta yeniden taranmaz, ekranın verisi yalnız gereken GraphQL şemasıyla hazırlanır (Flux GraphQL 0.10.0 ile).

## 0.5.8

- Tarayıcıya gönderilen statik dosyalar artık ortak /assets/ dizininde içerik değişene kadar sabit kalan adlarla yayımlanır. Eski dosya adreslerini kullanan sayfa ve CDN önbelleklerini güncellemeden sonra temizleyin.

## 0.5.7
- **Güncelleme sırasında ekran çökmez** (Ahmet): site bakımdayken (eklenti güncellemesi) GraphQL'in 503 cevabı artık veri sanılmıyor; ekran "Bu ekran yüklenemedi" diye komple düşmüyor. Okuma ~2,5 dakika kendiliğinden tekrar denenir; bu sırada ekranın üstünde "Site şu an yanıt vermiyor, yeniden deneniyor…" çubuğu görünür, ekran kullanılabilir kalır. Denemeler biterse çubukta "Tekrar dene" düğmesi olur ve arka planda 20 sn'de bir denenmeye devam eder.
- Bir ekran yine de hata verirse "Tekrar dene" ile sayfayı yenilemeden yeniden açılır; site bakımdan çıkınca kendiliğinden geri gelir.

## 0.5.6
- WordPress 7.2 ile test edildi. Blok özelliklerindeki eski `__experimentalRole` anahtarı `role` oldu (editör konsolundaki kullanımdan kalkma uyarısı gitti).

## 0.5.5
- Yönetim ekranları için dil katalogları güncellendi.


## 0.5.4
- Ekran başlığı sol menüdeki adı gösterir.

## 0.5.3
- Uyarı rozetlerinin (sekme güncelleme sayacı, yavaş istek işareti) içindeki yazı beyaz; koyu modda rozet zemini daha koyu amber. Ortak modül paketi yenilendi.

## 0.5.2
- Panel yüzeyleri (düğme, etiket, kenarlık) krem yerine nötr gri; ortak modül paketi yenilendi.

## 0.5.1
- Ekran ortak FluxWP kabuğuna taşındı: başlık, simge, sekmeler, kenar boşlukları, en fazla genişlik ve güvenli alan (safe area) bütün Flux ekranlarında aynı. Sekmeler eski Flux Admin sekmeleri gibi alt çizgili; taşarsa sayfa değil sekme çubuğu kayar. Ortak modül paketi yenilendi.

## 0.5.0
- **Klasik pano kaldırıldı.** Blok Düzenleyici panosu yalnız React ekranıyla açılır; "Klasik görünüm" bağlantısı, görünüm değiştirme (`flxbk_ui`), eski pano betiği (admin-scripts.js) ve admin-ajax işleyicileri (`flxbk_activate_deactivate`, `flxbk_save_config`, `flxbk_post_default_width`) silindi.
- Ekran açılamazsa (Flux GraphQL hazır değil, paket dosyası eksik, bundle yüklenmedi) boş sayfa yerine "Bu ekran yüklenemedi" kutusu ve **Sayfayı yenile** düğmesi çıkar.

## 0.4.1
- wp-admin ekranı Flux GraphQL ekran kabuğundan açılır: ilk veri PHP'de sayfaya basılır (yükleniyor göstergesi yok), menüden diğer Flux ekranlarına sayfa yenilenmeden geçilir. Ekranın parçaları sayfa başında birlikte iner (modulepreload).
- Ortak modül paketi yenilendi.

## 0.4.0
- FluxWP mobil uygulamasında Blok Düzenleyici native çizilir (ortak manifest `app/manifest.json`, GraphQL): blokları aç/kapat, bağlı desen kütüphaneleri. Masaüstü panel React ekranını kullanmaya devam eder.

## 0.3.0
- GraphQL (Flux GraphQL gerekir, PHP 8.1+): her içerik tipinde `flxBlocks` alanı; headless ön yüz bir sayfayı sitedeki gibi göstermek için işlenmiş HTML'i, blok CSS'ini, stil/betik/modül dosyalarını (bağımlılık sırasıyla), yazı tiplerini, FAQ şemasını, hazır `headHtml`/`footerHtml`'i ve düz blok ağacını tek yanıtta alır. Site geneli stiller `flxBlocksSiteStyles`, taslak/desen önizlemesi `flxBlocksRender`. Belge docs/flx-blocks/GRAPHQL.md.
- GraphQL: tasarım kütüphanesi (desenler, önizleme, bağlı kütüphaneler, paylaşım) ve Block Editor panosu (bloklar, ayarlar). Klasik pano ve kütüphane REST uçları aynı servisleri kullanır.
- Yeni Block Editor ekranı (FluxWP uygulamasıyla aynı React ekranı): klasik panonun tüm özellikleri ve ek olarak tasarım kütüphanesi (desen tarayıcı + önizleme, bağlı kütüphaneler, paylaşım). wp-admin'de varsayılan; başlıktaki "Klasik görünüm" ile eski panoya dönülür.
- Türkçe: 134 yeni çeviri.

## 0.2.3
- Performans: İlerleme çubuğu bloğu olan sayfalarda tüm blok CSS'i (`flxbk_css`) iki kez basılıyordu (blok ikinci bir CSS nesnesi açıp yazdırma kancasını yineliyordu). Artık tek kez basılıyor (Qurban Global ana sayfası 399 KB → 277 KB, satır içi blok CSS'i 244 KB → 122 KB).
- Görsel bloğu: yalnız adresle eklenen görsellere (desenler, ön ayarlar) genişlik/yükseklik, ortam kütüphanesindeyse `srcset`/`sizes` eklenir; şablondan doğrudan basılan görsellerde ilk görseller hemen, sonrakiler `loading="lazy"` ve `decoding="async"` ile yüklenir. Kapatmak için `flxbk_image_add_dimensions` / `flxbk_image_loading_optimization` filtreleri.
- Akordiyon: başlık düğmesi sayfanın yazı tipini kullanıyor (önceden tarayıcı varsayılanı Arial çıkıyordu).

## 0.2.2
- Design Library: header/footer patterns whose navigation block has no menu (WooCommerce and others) no longer list every page of the site. In the preview and after insertion they get the site's own menu: the top-level items of the header navigation (submenus become plain links, at most 6; filters `flxbk_library_menu_items`, `flxbk_library_menu_links`).

## 0.2.1
- Design Library toolbar button no longer blinks: the button keeps one holder and one React root for the page and is put back as-is when the editor header re-renders, instead of being built again a frame later.

## 0.2.0

- Yeni: üst çubukta **Tasarım kütüphanesi** düğmesi. Tam ekran pencerede bu sitenin desenleri (tema, ön ayarlar, Desenlerim) önizlemeli, kategorili ve aramalı listelenir; tıklanan desen imlecin olduğu yere eklenir.
- Yeni: başka Flux sitelerini adres + anahtarla kütüphane olarak ekleme ve bu siteyi kütüphane olarak paylaşma (REST `flx-blocks/v1/library`, belge docs/flx-blocks/LIBRARY.md).
- Türkçe: header ve mega menü şablonlarındaki satır/bölüm adları, düğme ve bağlantı metinleri, form şablonu alanları (Ad, E-posta, Mesaj, Gönder), entegrasyon alan listeleri, sekme adları ve kalan sabit metinler çeviriye alındı (71 yeni çeviri).
- Blok arama anahtar kelimelerindeki eski "KB" kısaltması "flux" oldu.

## 0.1.2

- Düzeltme: blokların sayfa başı CSS ve verisi yeniden basılıyor; akordiyonda "SSS şeması" açıkken FAQPage yapılandırılmış verisi çıkıyor.

## 0.1.1

- FluxWP ortak imza modülü (flx-brand) eklendi; diğer FluxWP paketleriyle aynı kişi, etkinlik, telefon ve form alanı araçları.

## 0.1.0

- İlk sürüm: Flux Block Editor. Blok editörüne satır/sütun düzeni, bölüm, gelişmiş başlık, düğme, ikon, ikon listesi, bilgi kutusu, görsel, galeri, akordiyon, sekme, tablo, içindekiler, referans, geri sayım, sayaç, ilerleme çubuğu, Google Haritalar, Lottie, vektör, video açılır pencere, yazılar, arama, "daha fazla göster", boşluk/ayırıcı, form + gelişmiş form ve header/menü oluşturucu blokları (`flx/*`).
- Tasarım tokenları ve Stil kütüphanesi (renk paleti, yazı tipi, boşluk, köşe, gölge, blok presetleri), blok varsayılanları ve ayar görünürlüğü.
- Dışarıya hiçbir istek yok: lisans/telemetri, bulut kütüphane, görsel indirici ve uzak AI kaldırıldı. Lottie oynatıcı ve video ikonları yerelden, Google Haritalar anahtarsız gömme, Google Fonts varsayılan olarak siteden sunulur.
- Türkçe çeviri (TR varsayılan, EN kaynak), renkli menü logosu, FluxWP sistem kontrolü satırları (Google Fonts, form spam koruması, bloklar).
