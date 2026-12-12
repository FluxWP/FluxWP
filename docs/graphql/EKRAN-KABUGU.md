# WordPress yönetim panelinde ekran geçişleri

Flux GraphQL 0.9.0 ve Flux Admin 1.21.0 ile kayıtlı satır içi React ekranları arasında geçerken
WordPress'in üst çubuğu ve menüsü yerinde kalır. İlk bağlantı doğrudan açıldığında PHP ilk sorguların
sonuçlarını HTML'e ekler. Arayüzü tarayıcıda React çizer. Aynı belge içinde sonraki ekranı
`plugins/flx-graphql/assets/js/screens.js` hazırlar. Mobil menü ve Ctrl+K da aynı yolu kullanır.

## Ortak dosyalar ve bağımsız güncellemeler

Flux Admin, dağıttığı modüllerin giriş dosyasını, React'i ve ortak CSS'i uyumlu paketlerle paylaşır.
Her eklentinin kendi dosyaları dağıtımda kalır. `flx_admin_screen_assets()` hem doğrudan açılışta hem de
menü bağlantıları hazırlanırken aynı seçimi yapar. Eklenti sürümü ve kendi `chunks.json` dosyasının
SHA-256 özeti, Admin'in `chunks.json` içindeki `peers` kaydıyla eşleşmelidir. Sürüm değişmişse, ekran
ortak pakette yoksa veya gereken bir dosya eksikse eklenti kendi dosyalarını kullanır.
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

Flux Admin'in komut paleti etkinken desteklenen ekranlarda Ctrl+K kısayolunu Flux Admin yönetir.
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
   - yeni ekranı gizli kapta mount eder, boyanınca değiştirir, eskisini unmount eder,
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
5. **Parça önyükleme (0.5.0).** `embed-sync.sh` Vite manifest'inden `chunks.json` `preload`
   alanını yazar (`entry`: girişin statik parçaları, `screens.<modül>`: ekranın parçaları;
   `tools/fluxapp/embed-preload.mjs`). Kabuk bunları `<link rel="modulepreload">` olarak `<head>`'e basar:
   parçalar sırayla değil birlikte iner.
6. **Tek giriş.** Parça derlemesinde giriş adı hash taşır (`flux-modules-<hash>.js`); `flux-modules.js`
   yalnız onu yeniden dışa veren tek satırlık dosyadır. Böylece `?ver=` ile yüklenen giriş ve parçaların
   import ettiği giriş aynı modüldür (önceden 510 KB giriş iki kez çalışıyordu, iki ayrı depo oluşuyordu).
7. **Batch.** Aynı tick'te başlayan sorgular tek WPGraphQL batch POST'unda gider (en çok 10). Tek sorgu
   persisted GET kalır.

## Paket kuralları

- Ekran sayfası `flx_admin_screen( $page, $args )` ile kaydedilir (`admin_menu`, menü eklendikten sonra,
  öncelik 20). Pakete özel `<script type="module">` / inline mount / bundle enqueue YAZILMAZ.
- Sayfa callback'i: `if ( <yeni görünüm açık> && flx_admin_screen_render() ) { return; }` sonra klasik ekran.
- `preload`: ekranın ilk açılışta çalıştırdığı sorgular, `array( array( 'FlxOp', $vars ) )`. Değişkenler
  ekranın `useFlxQuery`'ye verdiğiyle **aynı** olmalı (anahtar aynı olmazsa preload boşa gider).
  Ağır / kullanıcıya göre değişken sorgu preload'a konmaz.
- `start_param` (örn. `tab`): ekranın başlangıç sayfasını seçen query argümanı. Bu argüman dışındaki
  argümanlı linkler normal sayfa yüklemesiyle açılır.
- `options`: mount seçenekleri (siteName, renkler, classicUrl…) callable'dan döner; nonce, graphqlUrl, dil
  kabuktan gelir.
- `enabled`: kullanıcının yeni görünümü açık mı (callable). Sayfaya değil kullanıcı tercihine bakmalı;
  yoksa route listesine girmez.
- `layout => 'full'` (wp-admin'i örten ekran, örn. Flux Tasks): kendi kabuğu olduğu için SPA geçişine
  girmez, her zaman sayfa olarak açılır. Diğer ekranlardan ona link normal yüklemedir.
- Ekranın ihtiyaç duyduğu klasik script'ler `scripts`, sayfada olması gereken global'ler `needs`
  (noktalı yol olabilir: `wp.media`; sayfada yoksa link normal yüklenir). Sayfaya özel enqueue `enqueue`.
- PHP'nin oluşturduğu bir öğe gerekiyorsa `needs_element` alanına öğenin kimliğini `#` olmadan yazın.
  Sayfaya özel form ve betikler için `flx_admin_screen_route` filtresinde `pageLoad` seçilebilir.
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
- `$route['pageLoad'] = true`: o ekrana girerken ve ondan çıkarken gezgin sayfayı normal yükler. wp-admin'in kendi
  kabuğunu değiştiren ekranlar için (Flux Admin uygulama modu: Çağrı Merkezi, Görevler — sol menü ikon şeridi,
  `flxa-appmode folded` gövde sınıfları yalnız sunucuda basılır).
- Seçeneklerde `menuTitle`: paketin sol menüdeki üst öğe adı (rozetsiz). `Screen` ürün adıyla ("Flux …") verilen
  başlığı bununla gösterir.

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
ve geciken sorgularda görünen içeriği denetler.

`tools/tests/wp-graphql/flx-graphql/contract-test.php`: preload anahtarı TS ile aynı, kayıt, bundle id,
render çıktısı, route listesi, navigation filtresi, parça listesi, öğrenilen sorgular (kullanıcı başına,
doğrulama, birleşme), `learn` seçenekleri, `wrap_class`.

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
