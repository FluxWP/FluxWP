# WordPress yönetim panelinde ekran geçişleri

Kayıtlı React ekranları arasında geçerken WordPress'in üst çubuğu ve menüsü yerinde kalır, sayfa yeniden
yüklenmez. İlk bağlantı doğrudan açıldığında PHP ilk sorguların sonuçlarını HTML'e ekler. Arayüzü tarayıcıda
React çizer. Aynı belge içinde sonraki ekranı `plugins/flx-graphql/assets/js/screens.js` hazırlar. Mobil menü ve
Ctrl+K da aynı yolu kullanır.

Flux GraphQL 0.10.0 ve Flux Admin 1.24.0 ile kalan engeller de kalktı: tam sayfa ekranlar (Görevler, Studio, Sosyal
Medya), WordPress'in kendi araçlarını isteyen ekranlar (medya kitaplığı, klasik editör, renk seçici, telefon alanı) ve
menü adresi kayıt adından farklı olan sayfalar da yerinde açılır.

## Ortak dosyalar ve bağımsız güncellemeler

Flux Admin, dağıttığı modüllerin giriş dosyasını, React'i ve ortak CSS'i uyumlu paketlerle paylaşır.
Her eklentinin kendi dosyaları dağıtımda kalır. `flx_admin_screen_assets()` hem doğrudan açılışta hem de
menü bağlantıları hazırlanırken aynı seçimi yapar. Ortak dosyalar şu iki durumda kullanılır:

- Eklentinin derlemesi Admin'inkiyle aynıysa (`chunks.json` içindeki giriş dosyası ve CSS özeti; ikisi de içerikten
  hesaplanır). Aynı commit'ten yayımlanan paketlerde hep böyledir.
- Admin'in derlemesi eklentinin bu derlemesini tanıyorsa (`peers`: sürüm + SHA-256): Admin'deki ekran o zaman aynı ya da
  daha yenidir. Daha eski bir eklentide yeni ekranın istediği alan bulunmayabileceği için eski sürüm eşleşmez.

Ekran ortak pakette yoksa veya gereken bir dosya eksikse eklenti kendi dosyalarını kullanır.
`@fluxwp/plugin-kit` ekranları kendi kayıtlarını Flux GraphQL üzerinden yüklemeye devam eder.

Birden çok eklentiyi birlikte hazırlarken önce diğer eklentileri, en son Flux Admin'i derleyin.
Örneğin CRM ve Admin birlikte güncellenirken aşağıdaki sıra aynı derlemeyi iki kez kullanır.

```sh
bash tools/fluxapp/embed-sync.sh flx-crm
bash tools/fluxapp/embed-sync.sh flx-admin --no-build
node tools/fluxapp/verify-bundle.mjs --strict plugins/flx-crm/assets/flux plugins/flx-admin/assets/flux
```

Tek başına güncellenen eklenti bir sonraki uyumlu Admin paketine kadar kendi kodunu sunar.
Ortak dosyaları devre dışı bırakmak için `flx_admin_screen_shared_bundle` filtresinden geç bir
öncelikte boş dizi döndürün. Tüm geçişlerin tam sayfa açılması için
`flx_admin_screens_navigation` filtresinden `false` döndürün.

Flux Admin'in komut paleti etkinken desteklenen ekranlarda ve gezginin çalıştığı WordPress sayfalarında Ctrl+K kısayolunu Flux Admin yönetir.
WordPress 6.9 ve sonrasında ikinci bir paletle birlikte blok düzenleyici kodunun otomatik
yüklenmesi önlenir. Başka bir eklenti bu betikleri doğrudan isteyebilir. WordPress paletine
özel komutları kullanan siteler `flxa_use_core_command_palette` filtresinden `true` döndürebilir.
Filtrenin ikinci parametresi etkin ekranın kısa adıdır.

## Nasıl çalışır

1. **İlk yükleme.** Paket sayfayı `flx_admin_screen()` ile kaydeder. Kabuk paketin bundle'ını (type=module)
   ekler, ekranın ilk sorgularını PHP'de `graphql()` ile çalıştırır ve sonucu sayfaya basar:
   `<script type="application/json" id="flx-gql-preload">{"at":…,"entries":{"<persisted id>:<vars>":…}}</script>`.
   `useFlxQuery` bunu initialData olarak kullanır; ekran veriyle boyanır, eskiyse arkada yeniler.
2. **Geçiş.** Kayıtlı başka bir ekranın linkine tıklama (sol menü, Flux Admin alt çubuğu, ekran içi link)
   sayfayı yenilemez. `screens.js`:
   - hedef paketin bundle'ını bir kez `import()` eder (aynı commit'ten çıkan bundle'lar tek runtime paylaşır,
     id = entry + chunks.json md5),
   - menü öğesi 60 ms boyunca işaretlendiğinde, odaklandığında veya dokunulduğunda eksik veriyi
     ve kod parçalarını birlikte ister. Veri tasarrufu açıkken tıklamayı bekler,
   - yeni ekranı gizli kapta mount eder, içeriği boyanınca değiştirir, eskisini unmount eder. Veri gelmediyse eski
     ekran yerinde kalır (en çok 6 sn; menü vurgusu ve üstteki çubuk hemen yanıt verir): tıklayan kişi yükleniyor
     göstergesi görmez,
   - adres (pushState), başlık, body class, menü vurgusu ve CSS'i günceller; geri / ileri çalışır,
   - `flx-screens:navigate` olayını yayar (`detail.route`). Flux Admin sayfa başlığı bununla güncellenir.
3. **Ortak sonuç deposu.** `globalThis.__flxGqlStore` (`packages/graphql/src/store.ts`): anahtar
   `<persisted id>:<değişkenler, anahtarlar sıralı JSON; boş = {}>` (PHP: `flx_admin_screen_stable_vars()`).
   Her başarılı sorgu yazar; iki pakette iki React Query kopyası olsa da sonuç paylaşılır.
   Yazma işlemi sonrasında depodaki sonuçlar eski olarak işaretlenir. Kayıt öncesi başlayan bir
   ön yüklemenin yanıtı depoya geri yazılmaz. Ekrana dönüşte eldeki veri hemen gösterilir.
   React Query güncellik süresi dolmuş kayıtları arka planda yeniler. Depo yalnızca bu WordPress
   belgesinde yaşar ve en fazla 300 sonuç tutar.
4. **Öğrenen preload (0.5.0).** Ekran mount olunca ilk 2,5 sn'de (ya da sayfadan önce çıkılırsa o ana
   kadar) kullandığı sorgular her React kökü için ayrı kaydedilir (`flxStoreRecord`). PHP'nin bastığından farklıysa
   `admin-ajax.php?action=flx_screen_learn` (wp_rest nonce) ile gider; kullanıcı meta
   `flx_gql_screen_queries` içinde `<modül>|<başlangıç sayfası>` anahtarıyla saklanır (ekran başına 10,
   en çok 60 ekran). Sonraki açılışta açık `preload` listesine eklenip PHP'de çalışır. İlk sorgu
   sonrasında diğer sorguları başlatmak için varsayılan süre 0,8 saniyedir.
5. **Eksik araçlar (0.10.0).** Ekranın `needs` / `wants` ile saydığı bir araç (örneğin `wp.media`) açık belgede yoksa
   gezgin, ekranın kendi sayfasını `X-Flux-Screen-Parts: 1` başlığıyla ister. WordPress o sayfayı her zamanki gibi
   kurar; bağımlılıklar, çeviriler, şablonlar ve yetkiler bir sayfa yüklemesindekiyle aynıdır, yalnız ekranın kendisi ve
   verisi basılmaz (`includes/screen-parts.php`). Gezgin, belgede bulunmayan betik, stil ve şablonları sayfanın sırasıyla
   ekler; aynı araç bir oturumda bir kez iner. `late` ekran bunu beklemeden görünür.
6. **Parça önyükleme (0.5.0).** `embed-sync.sh` Vite manifest'inden `chunks.json` `preload`
   alanını yazar (`entry`: girişin statik parçaları, `screens.<modül>`: ekranın parçaları;
   `tools/fluxapp/embed-preload.mjs`). Kabuk bunları `<link rel="modulepreload">` olarak `<head>`'e basar:
   parçalar sırayla değil birlikte iner.
7. **Tek giriş.** Parça derlemesinde giriş adı hash taşır (`flux-modules-<hash>.js`); `flux-modules.js`
   yalnız onu yeniden dışa veren tek satırlık dosyadır. Böylece `?ver=` ile yüklenen giriş ve parçaların
   import ettiği giriş aynı modüldür (önceden 510 KB giriş iki kez çalışıyordu, iki ayrı depo oluşuyordu).
8. **Batch.** Aynı tick'te başlayan sorgular tek WPGraphQL batch POST'unda gider (en çok 10). Tek sorgu
   persisted GET kalır.
9. **Önden hazırlama (0.11.0).** Sayfa boştayken gezgin, tıklanması en olası ekranların kodunu ve ilk verisini sırayla
   ister: önce bu kullanıcının en çok açtıkları (`localStorage`, haftada yarıya iner), sonra açık menünün komşuları,
   sonra menünün ilk ekranları; en çok 24 ekran, istek başına en çok 8 sorgu, sürenin en çok yarısı. Veri tasarrufu
   açıkken, sekme gizliyken ve iki istek boş dönünce durur. Sonuçlar `sessionStorage`'da 20 dakika saklanır (en çok
   2 MB, kullanıcı + dil anahtarıyla), böylece sayfa yüklemesinden sonra da hazırdır; çıkışta ve giriş sayfasında silinir.
10. **WordPress'in kendi sayfaları (0.11.0).** Başlangıç, yazı / terim / yorum / kullanıcı / eklenti listeleri, Araçlar ve
   Ayarlar da gezgini çalıştırır (`FLX_ADMIN_SCREEN_HOSTS`, filtre `flx_admin_screen_host`): oradan bir Flux ekranına
   sayfa yenilenmeden geçilir. WordPress'in içeriği 5 dakika kenarda tutulur; Geri ya da aynı bağlantı onu aynen geri
   getirir. Formuna yazılmış sayfa, editörler, medya kitaplığı ve başka eklentilerin sayfaları normal yüklemeyle terk edilir.
11. **Şema parçaları (0.10.0).** İstek yalnız gönderdiği işlemlerin ihtiyaç duyduğu paketlerin şemasını kurar
   (`includes/kit/parts.php`, KURALLAR.md §8). Ekranın `preload` sorguları da aynı yoldan geçer.

## Tam sayfa geçişleri (Flux Admin 1.26.0)

WordPress'in ve başka eklentilerin sayfaları yine sayfa yüklemesiyle açılır, ama yalnız içerik değişir:

- WordPress 7 sayfa değişiminde bütün pencereyi soldurur ve menü öğelerini tek tek kaydırır
  (`wp-view-transitions-admin`). Flux Admin bu stili çıkarır; eski sayfa, yenisi tamamlanana kadar ekranda kalır, sonra
  tek karede yer değiştirirler (`assets/css/admin.css`; `<link rel="expect" href="#flxa-page-end">`, yalnız wp-admin
  içinden gelindiğinde). Bu özelliği desteklemeyen tarayıcıda (Firefox) sayfa olağan şekilde açılır.
- Hedef bir Flux ekranıysa eski sayfa, ekran içeriğini boyayana kadar tutulur (`holdOldPage()`, en çok 1,5 sn).
- Bir sayfanın açtığı menü grubu o sekmede açık kalır, menü sayfadan sayfaya yer değiştirmez.
- Chrome ve Edge, imleç menü bağlantısında durunca sayfayı hazırlar (`flxa_fast_nav()`, "Hızlı geçiş" ayarı):
  WordPress'in listeleri ve ayarları tümüyle, başka eklentilerin sayfaları yalnız HTML olarak. İşlem bağlantıları
  (nonce, `action`, çıkış) ve gezginin yerinde açtığı bağlantılar (`data-flx-screen`) hariçtir. Desende sorgu kısmı için
  `\\?` gerekir; `*_wpnonce=*` yalnız yola bakar ve hiçbir şeyi hariç tutmaz.

## Paket kuralları

- Ekran sayfası `flx_admin_screen( $page, $args )` ile kaydedilir (`admin_menu`, menü eklendikten sonra,
  öncelik 20). Pakete özel `<script type="module">` / inline mount / bundle enqueue YAZILMAZ.
- Sayfa callback'i `flx_admin_screen_page()`. Arkasında klasik ekran yoktur: ekran açılamıyorsa (GraphQL hazır değil,
  paket dosyası eksik) sayfa nedenini yazar ve yenileme önerir.
- `preload`: ekranın ilk açılışta çalıştırdığı sorgular, `array( array( 'FlxOp', $vars ) )`. Değişkenler
  ekranın `useFlxQuery`'ye verdiğiyle **aynı** olmalı (anahtar aynı olmazsa preload boşa gider).
  Ağır / kullanıcıya göre değişken sorgu preload'a konmaz.
- `start_param` (örn. `tab`): ekranın başlangıç sayfasını seçen query argümanı. Bu argüman dışındaki
  argümanlı linkler normal sayfa yüklemesiyle açılır.
- `options`: mount seçenekleri (siteName, renkler, classicUrl…) callable'dan döner; nonce, graphqlUrl, dil
  kabuktan gelir.
- `enabled`: kullanıcının yeni görünümü açık mı (callable). Sayfaya değil kullanıcı tercihine bakmalı;
  yoksa route listesine girmez.
- `layout => 'full'` (wp-admin'in içerik alanını örten ekran, örn. Flux Tasks) da yerinde açılır; gövde sınıflarını
  (`body_class`) kabuk ekler ve kaldırır.
- `scripts`: ekran mount olmadan yüklenen klasik betikler. `styles`: ekranın paketi dışında gereken klasik stiller;
  yalnız ekran açıkken etkindir. `enqueue`: ekranın kendi sayfa yüklemesinde çalışan işlev (mount seçeneği döndürebilir).
- `needs`: ekranın sayfasının getirdiği global'ler (noktalı yol olabilir: `wp.media`, `flxPhone`). Açık belgede yoksa
  gezgin onları getirir. `late => true`: ekran beklemeden açılır, araç arkadan gelir. `wants`: yalnız kullanılınca
  istenen global'ler. React tarafında `window.wp` doğrudan okunmaz; `@fluxwp/ui` içindeki
  `useWpGlobal( 'wp.media' )` → `{ value, can, load }`: `can` doğruysa düğme gösterilir, tıklanınca `load()` aracı getirir.
- `needs_element`: PHP'nin bastığı bir öğenin kimliği (`#` olmadan). Bu ekranlar sayfa olarak açılır; yeni ekranda
  kullanılmaz. `flx_admin_screen_route` filtresinde `pageLoad` da yalnız geçiş dönemi içindir.
- `container_id`: ekran öğesinin kimliği (başka kodun stili ona bağlıysa).
- Kaydedilmemiş düzenlemeleri korumak için `guardNavigation` kullanın. Bu yardımcı hem tarayıcının
  `beforeunload` olayını hem de sayfa içi geçişteki `flx-screens:before` olayını dinler.
- `wrap_class`: satır içi ekranın `.wrap`'ine eklenen sınıf (paketin eski CSS seçicileri için).
- `options` içindeki `startPage` boş değilse sayfa argümanından gelen başlangıcı ezer (ör. detay sayfası).
- Menü adresinin kendi argümanları (edit.php?post_type=…&page=…) route'ta `args` olarak gelir; gezgin
  bunları bekler, başka argüman varsa normal yükler.
- Ayar ekranı formu (draft) `useState(() => q.data ? … : null)` ile başlar; yoksa preload'lı veriyle bile
  ilk karede yükleniyor göstergesi çıkar.
- Ekran kendi `useFlxQuery` / `useFlxMutation`'ını kullanır; REST ile veri çeken ekran (Tasks şimdilik)
  preload'dan yararlanmaz, yalnız geçişten yararlanır.
- Bundle `tools/fluxapp/embed-sync.sh` ile senkronlanır; aynı commit'ten gelen paketler tek runtime paylaşır.
- FluxWP dışındaki eklentiler ortak runtime üzerinde çalışır (`flux-screens.js`): EKLENTI-EKRANLARI.md.
- Kabuğu kapatmak için: `add_filter( 'flx_admin_screens_navigation', '__return_false' );`.
- Route'a ek bilgi: `flx_admin_screen_route` filtresi (`$route, $page`), olayda `detail.route` olarak gelir.
- `$route['pageLoad'] = true`: o ekrana girerken ve ondan çıkarken gezgin sayfayı normal yükler. Flux Admin uygulama
  modunda (Mesajlar, Görevler, Studio, Sosyal Medya) artık gerekmez: route'ta `flxaApp` gelir, menüyü ikon şeridine
  `assets/js/admin.js` çevirir. Yalnız "uygulama şeridi" ayarı kapalıyken bu ekranlar sayfa olarak açılır.
- Seçeneklerde `menuTitle`: ekranın sol menüdeki adı (`flx_admin_screen_menu_label()`, rozetsiz). Paketin kendi üst
  menüsü varsa onun adı, ekran bir WordPress menüsünün (Ayarlar, Araçlar, Kullanıcılar…) altındaysa kendi adıdır. `Screen`
  ürün adıyla ("Flux …") verilen başlığı bununla gösterir; başlığı ekranda ikinci kez basmayın.
- Menüdeki adres kayıt adından farklı yazılmışsa (büyük harf, ek argüman, düzenlenmiş menü) route yine bulunur.
- Uzun kimlik listesi HTML'i şişirmesin diye route'lar sorguları numarayla gösterir; numaraların karşılığı
  `FlxScreensConfig.queries` içindedir. Elle route yazmayın.

## Dil

`includes/locale.php`: `_locale=user` taşıyan GraphQL isteği (tüm FluxWP istemcileri ekler) WPGraphQL kimliği
doğruladıktan sonra kullanıcının diline geçer (`switch_to_locale`); Flux Lang `?lang=` ile dil seçen istek kendi
dilinde kalır. `lang_dir_for_domain` filtresi `flx-*` metin alanları için eklentinin `languages/` klasörünü verir:
paketlerin `locale-loader.php`'si ilk yüklemeyi WordPress'e klasörü öğretmeden yaptığı için dil değişince çeviri
bulunamıyor, metinler İngilizce kalıyordu. `locale` filtresi eklenmez (seçenek okuyan filtre kendine döner).

## Test

Yerel test sitesinde Admin, CRM, SEO, Analytics, Speed ve Tasks etkinken
`node tools/tests/wp-graphql/flx-graphql/navigation.mjs http://127.0.0.1:8890` komutunu çalıştırın.
Giriş için `WP_ADMIN_USER` ve `WP_ADMIN_PASSWORD` ortam değişkenleri kullanılabilir. Playwright
mobil menüyü, geri ve ileri geçişlerini, kaydedilmemiş değişiklik uyarısını, ortak dosyaları, Ctrl+K'yı
ve geciken sorgularda görünen içeriği denetler. Başlangıç'tan geçiş ve geri dönüş, yükleniyor göstergesinin hiç
görünmemesi, tam sayfa geçişinin tek adımda olması ve hazırlama kuralları da buradadır.

Ortak dosya denetimi dosya adlarını okur; sitede `define( 'FLX_PUBLIC_ASSETS', false );` olsun.

`tools/tests/wp-graphql/flx-graphql/contract-test.php`: preload anahtarı TS ile aynı, kayıt, bundle id,
render çıktısı, route listesi, navigation filtresi, parça listesi, öğrenilen sorgular (kullanıcı başına,
doğrulama, birleşme), `learn` seçenekleri, `wrap_class`, eksik araç isteği, menü adı.
`tools/tests/wp-graphql/flx-graphql-parts/`: her kayıtlı işlem kendi parçalarıyla ve bütün şemayla aynı cevabı verir.

## 0.10.0 ölçümü

Bütün paketler ve tema etkin, 121 menü bağlantısı, yerel test sitesi. "Yerinde": sayfa yenilenmeden açılan bağlantı.

| | Önce | Sonra |
|---|---:|---:|
| Yerinde açılan menü bağlantısı | 78 | 102 |
| Ziyaret edilmiş ekrana dönüş (ortanca) | — | 41–45 ms |
| Panel sayfasının HTML'i | 356 KB | 280 KB |
| Gezgin yapılandırması (`FlxScreensConfig`) | 163 KB | 91,5 KB |
| Ortak dosya adlarını hesaplama (sayfa başına CPU) | ~160 ms | ~2 ms |

Şema parçaları, aynı sitede sırayla açık / kapalı (GraphQL isteğinin CPU süresi, ms):

| Ekranın ilk sorguları | Bütün şema | Parçalar |
|---|---:|---:|
| SEO | 185 | 64 |
| CRM | 122 | 62 |
| Bağış özeti | 274 | 97 |
| Kurulum | 395 | 241 |
| Flux Speed | 278 | 108 |

Bağış özeti sayfasının tepe belleği 57,9 MB'tan 29,8 MB'a, SEO sayfasınınki 58,1 MB'tan 29 MB'a indi.

## Panel geçişleri için yerel ölçüm (Flux GraphQL 0.9.0)

WordPress 7.1.5 üzerinde Chromium ile her akış beş yeni tarayıcı oturumunda çalıştırıldı.
Tablo menü tıklamasından yeni ekranın içeriğinin görünmesine kadar geçen sürenin ortancasını gösterir.
İlk açılış satırlarında ölçüm doğrudan sayfa isteğiyle başlar.
Tıklamadan önce fareyi bağlantı üzerinde bekletmedik. Mobil görünüm 390 × 830 piksel ve ek ağ
gecikmesi yoktu. Masaüstü 1480 × 900 pikseldi ve 60 ms ağ gecikmesi eklendi.
Önceki süreler `4b749579` sürümüne aittir. Grafiklerin tamamlanması ayrıca kontrol edildi.

| Görünüm | Geçiş | Önce | Sonra |
|---|---|---:|---:|
| Mobil | SEO ilk açılış | 1299 ms | 948 ms |
| Mobil | SEO → İstatistikler | 989 ms | 383 ms |
| Mobil | İstatistikler → SEO | 747 ms | 78 ms |
| Mobil | İstatistikler'e dönüş | 906 ms | 94 ms |
| Masaüstü | SEO ilk açılış | 1801 ms | 967 ms |
| Masaüstü | SEO → CRM özeti | 623 ms | 233 ms |
| Masaüstü | CRM özeti → SEO | 153 ms | 59 ms |
| Masaüstü | CRM özetine dönüş | 141 ms | 50 ms |

Masaüstünde SEO'nun ilk açılışında indirilen kaynakların toplamı 2,22 MB'tan 1,07 MB'a düştü.
İlk CRM geçişinde `assets/flux` altındaki dosya sayısı 18'den 4'e, aktarılan veri yaklaşık
793 kB'tan 97 kB'a düştü. Aynı oturumda yapılan hızlı dönüşlerde ek dosya ve GraphQL isteği
gözlenmedi. Süresi dolan verinin gösterimi ve arka planda tek istekle yenilenmesi ayrıca sınandı.
Canlı sitenin yanıt süreleri sunucu yüküne, veri miktarına ve bağlantıya göre değişebilir.

## Ölçüm (pilot, yerel test sitesi, hover 150 ms + tık, 3 koşu medyanı)

| Geçiş | Önce | Sonra |
|---|---|---|
| Tasks içi (journeys, settings) | ~750–850 ms, ~40 istek, tam yükleme | ~100 ms, 0–1 istek |
| SEO ↔ Speed ↔ Analytics | ~750–850 ms, ~40 istek, tam yükleme | ~110–310 ms, 1–3 istek |
| Ziyaret edilmiş ekrana dönüş | tam yükleme | ~60 ms, 0 istek |
| İlk açılış GraphQL isteği | 1–3 | 0 (PHP preload) |

## İlk açılış ölçümü (0.5.0, yerel test sitesi, sıcak önbellek, ilk ziyaret, 3 koşu medyanı)

"Hazır" = ekranda son DOM değişikliği. Önce = main (#336 sonrası, SEO/Speed/Analytics dışı ekranlar kabuksuz).

| Ekran | Önce | Sonra | Spinner önce → sonra |
|---|---|---|---|
| Roller | 864 ms | 572 ms | 2 → 0 |
| Diller | 757 | 463 | 2 → 0 |
| reCAPTCHA | 879 | 448 | 2 → 0 |
| Flux Admin ayarları | 801 | 521 | 2 → 0 |
| Yedekleme | 845 | 503 | 2 → 0 |
| Wiki | 1037 | 476 | 3 → 0 |
| Kurulum (Setup) | 1025 | 737 | 2 → 0 |
| Dosyalar | 938 | 622 | 2 → 0 |
| Studio | 922 | 514 | 1 → 0 |
| Chatbot | 836 | 521 | 2 → 0 |
| Tema Ayarları | 950 | 630 | 2 → 0 |
| Uygulama ayarları | 773 | 466 | 2 → 0 |
| Speed | 608 | 468 | 0 → 0 |

Flux AI ekranları da kabukta (0.29.1); ilk sorguları öğrenilerek preload edilir. Genel bakış 596 → 553 ms, spinner 1 → 0.
