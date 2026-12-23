# Flux Lang

## 3.0.0

- Sürüm numarası 3.0.0 oldu: bütün FluxWP eklentileri artık aynı numaradan devam ediyor. Ayarlar ve veriler aynen kalır.
- Eklentinin dosyaları her istekte değil, yalnız gerektiğinde yüklenir; panel ve site daha az bellek kullanır.

## 0.7.0

- Diller ekranı panelin yeni ortak görünümünde: dil tablosu, içerik ayarları, dil önerisi ve dile göre metinler ayrı kartlarda, kaydet çubuğu altta.
- Kaydedilmemiş değişiklikle sayfadan ayrılırken sorulur. Telefonda her dil ayrı kart olur.

## 0.6.0

- Her dilde aynı kayıt olan sayfalarda (`flxl_shared_post_ids`) Flux Blocks bölümleri, header / footer bölümleri ve menü adları ziyaretçinin dilinde görünür. Metin varsayılan dilde bir kez yazılır; karşılığı sitenin sözlüğünden (`flxl_words`), yoksa ön ayar eklentisinin kataloğundan (`flxl_word` filtresi) gelir. Karşılığı olmayan metin yazıldığı gibi kalır. Sayfa açıklaması, sohbet botunun okuduğu metin ve soru-cevap verisi de aynı dildedir.
- Yeni araç `flxl_shared_texts`: bu metinleri ve eksik karşılıklarını listeler, karşılık yazar.
- Alt bölümdeki dil bağlantıları soluk değil, zemin üzerinde okunur.

## 0.5.9

- Flux AI çevirisi Flux Blocks sayfa bölümlerini çevirir: yalnız yazılar (başlık, metin, düğme yazısı, görsel açıklaması) gönderilir; görünüm, görsel, bağlantı ve ayarlar aynen kalır. Diğer bloklar eskisi gibi çevrilir.

## 0.5.8

- Menü ve sayfa listelerindeki bağlantıların dili tek sorguda okunur; önceden her bağlantı ayrı sorgu açıyordu.
- Ekranlar panelin renklerini birebir kullanıyor: düğme, menü, sekme ve satırların üzerinde, basılı, seçili ve odak halleri her yerde aynı. Koyu temada kart ve alanlar çevresiyle aynı tonda; telefonda açılır menüler alttan tam genişlikte açılır.
- Sayfalar daha az iş yükler: ayarlar tek sorguda okunur, eklentinin dosyaları her açılışta yeniden taranmaz, ekranın verisi yalnız gereken GraphQL şemasıyla hazırlanır (Flux GraphQL 0.10.0 ile).

## 0.5.7

- Tarayıcıya gönderilen statik dosyalar artık ortak /assets/ dizininde içerik değişene kadar sabit kalan adlarla yayımlanır. Eski dosya adreslerini kullanan sayfa ve CDN önbelleklerini güncellemeden sonra temizleyin.

## 0.5.6
- **Güncelleme sırasında ekran çökmez** (Ahmet): site bakımdayken (eklenti güncellemesi) GraphQL'in 503 cevabı artık veri sanılmıyor; ekran "Bu ekran yüklenemedi" diye komple düşmüyor. Okuma ~2,5 dakika kendiliğinden tekrar denenir; bu sırada ekranın üstünde "Site şu an yanıt vermiyor, yeniden deneniyor…" çubuğu görünür, ekran kullanılabilir kalır. Denemeler biterse çubukta "Tekrar dene" düğmesi olur ve arka planda 20 sn'de bir denenmeye devam eder.
- Bir ekran yine de hata verirse "Tekrar dene" ile sayfayı yenilemeden yeniden açılır; site bakımdan çıkınca kendiliğinden geri gelir.

## 0.5.5
- Siparişin teşekkür, ödeme ve sipariş görüntüleme adresleri siparişin verildiği dilde kurulur. Banka / POS dönüşü ve e-posta bağlantıları dil öneki taşımayan istekte çalıştığı için Türkçe seçip ödeyen ziyaretçi varsayılan dildeki (İngilizce) sayfaya düşüyordu.

## 0.5.4
- Yönetim ekranları için dil katalogları güncellendi.


## 0.5.3
- Uyarı rozetlerinin (sekme güncelleme sayacı, yavaş istek işareti) içindeki yazı beyaz; koyu modda rozet zemini daha koyu amber. Ortak modül paketi yenilendi.

## 0.5.2
- Panel yüzeyleri (düğme, etiket, kenarlık) krem yerine nötr gri; ortak modül paketi yenilendi.

## 0.5.1
- Ekran ortak FluxWP kabuğuna taşındı: başlık, simge, sekmeler, kenar boşlukları, en fazla genişlik ve güvenli alan (safe area) bütün Flux ekranlarında aynı. Sekmeler eski Flux Admin sekmeleri gibi alt çizgili; taşarsa sayfa değil sekme çubuğu kayar. Ortak modül paketi yenilendi.

## 0.5.0
- **Klasik ayar sayfası kaldırıldı.** Ayarlar › Diller yalnız React ekranıyla açılır; "Klasik görünüm" bağlantısı, görünüm değiştirme (`flxl_ui`) ve eski form kaydı (`admin_post_flxl_save`) silindi.
- Ekran açılamazsa (Flux GraphQL hazır değil, paket dosyası eksik, bundle yüklenmedi) boş sayfa yerine "Bu ekran yüklenemedi" kutusu ve **Sayfayı yenile** düğmesi çıkar.

## 0.4.1
- wp-admin ekranı Flux GraphQL ekran kabuğundan açılır: ilk veri PHP'de sayfaya basılır (yükleniyor göstergesi yok), menüden diğer Flux ekranlarına sayfa yenilenmeden geçilir. Ekranın parçaları sayfa başında birlikte iner (modulepreload).
- Ortak modül paketi yenilendi.

## 0.4.0
- FluxWP mobil uygulamasında Diller (site dilleri, dil ekleme, ayarlar) artık web görünümü yerine uygulamanın kendi ekranlarında açılır (manifest `app/manifest.json`, veri GraphQL'den). Masaüstü ve wp-admin aynı React ekranında kalır. Yeni metinlerin Türkçesi eklendi.

## 0.3.0
- GraphQL: dil listesi, ayarlar, ziyaretçi ülkesi, çeviri eşleri ve AI çeviri işi Flux GraphQL üzerinden (`flxLanguages`, `flxLanguageSettings`, `flxVisitorCountry`, `flxLanguageJob`; mutation'lar `flxLanguageSettingsUpdate`, `flxLanguageSet`, `flxLanguageTranslationCreate`, `flxLanguageTranslateStart/Step`). Her içerik tipinde `flxLanguage` ve `flxTranslations` alanları; `?lang=` GraphQL isteğinde de çalışır.
- Yeni React ekranı (Ayarlar > Languages) klasik sayfanın tüm özelliklerini kapsar, wp-admin'de varsayılan açılır; klasik görünüm sayfadaki bağlantıyla erişilir. FluxWP uygulamasında da aynı ekran (`flxl-lang` modülü).
- Servis katmanı (`FLXL_Language_Service`): klasik form, GraphQL, REST ve AI aracı aynı kodu kullanır. Ayar doğrulaması alan bazında hata kodu döner.
- AI çeviri işi iki adımlı: başlat + adım; biten iş 10 dk içinde tekrar okunabilir, hata `failed` olarak işaretlenir. İş anahtarı küçük harfe sabitlendi (eski gizli hata).
- `/flx-lang/v1/geo` ve `flxVisitorCountry` önbelleğe alınmaz (`no-store`).
- Flux GraphQL (flx-graphql) artık gerekli; PHP en az 8.1, WordPress en az 6.5.
- Çeviriler: kaynak dil EN, TR çeviri `tools/tr.json`; `tools/i18n.py` ile üretilir.

## 0.2.12
- Otomatik dil artık her sitede tarayıcı dilini önce dinliyor: ziyaretçinin tarayıcı dili sitede etkinse (ör. Almanya'dan Almanca tarayıcıyla gelen → Almanca, yurt dışında Türkçe tarayıcı kullanan → Türkçe) o dilde açılır. Tarayıcı dili sitede yoksa ülkeye bakılır: Türkiye/KKTC'den gelen Türkçe, diğer ülkeler ülkenin dili etkinse o dil; hiçbiri yoksa İngilizce. Önceden Türkiye'den gelen herkes tarayıcı dili ne olursa olsun Türkçe görüyordu.
- Ayar ekranında "Türkiye dışından gelene" yerine "Otomatik dil"; açıklamalar yeni sırayı anlatıyor.

## 0.2.11
- Yazılar sayfası (Ayarlar › Okuma › Yazılar sayfası, ör. /news/) artık dile göre süzülüyor: İngilizce sayfada yalnız İngilizce, /tr/ altında yalnız Türkçe yazılar listelenir. Önceden adres bir sayfa adı taşıdığı için süzme atlanıyor, iki dilin yazıları karışık çıkıyordu.

## 0.2.10
- Tarayıcının onay/uyarı/giriş pencereleri (confirm, alert, prompt) yerine ortak FluxWP modalı (flx-brand flxDialog): yeni tarz, telefonda alttan açılır, koyu modla uyumlu. Silme gibi geri alınamaz işlemlerde kırmızı onay düğmesi.

## 0.2.9
- Fix an endless loop ("Maximum call stack size reached") when another plugin such as LiteSpeed Cache asks for the locale while Flux Lang reads its settings. The settings read and the locale filter now return the incoming value on a nested call.

## 0.2.8
- Ülke ucu ortak önbelleksiz başlıkları kullanır. CDN işareti ve CF-IPCountry ayrımı durur.

## 0.2.7
- Çevirilerde yer tutucuların (%s, %d, {ad}) yanında silinmiş boşluklar geri geldi (TR, DE, ES, FR, PT, RU, AR); .po/.mo/.l10n.php/JSON paketleri güncellendi.

## 0.2.6
- List language sitemap subtypes under the existing WordPress posts provider, such as `/wp-sitemap-posts-page-ar-1.xml`, without an extra `flxlang` or `translations` name. Retain language grouping and delegate native content subtypes unchanged.
- Permanently redirect valid previously submitted `flxlang` sitemap URLs to their new equivalents; respect pagination, disabled languages, SEO exclusions and the global sitemap switch.

## 0.2.5
- Add paginated core sitemap children for indexable shared pages and missing static home roots in every active nondefault language; physical post, page and wiki translations remain in their native sitemaps.
- Respect core post type/query exclusions and Flux SEO noindex; omit private, draft and password-protected shared pages, and keep default shared URLs independent of the request language.

## 0.2.4
- Remove legacy translation response framing from source IDs and all language packs; headings no longer display literal newline escapes.
- Refresh current English and Turkish product screenshots and browser walkthroughs, including mobile and dark views.


## 0.2.3
- Match regional browser languages, use country hints only when no supported browser language exists, preserve explicit language URLs and keep the configured fallback available in the panel.
- Center the dropdown chevron with a fixed SVG box so alignment stays consistent across fonts, languages and text directions.

## 0.2.2
- Add native WordPress language packs for German, Spanish, French, Brazilian Portuguese, Japanese, Simplified Chinese, Arabic and Russian. English-keyed JSON catalogs preserve legacy gettext compatibility; no Flux Lang dependency.

## 0.2.1
- Resolve front-end RTL/LTR from the selected language even without a WordPress language pack; synchronize HTML direction, core is_rtl and body classes while preserving the admin language. Isolate language-switch labels.

## 0.2.0
- Uygulama menüsü dil ayarlarını web görünümünde açar.

## 0.1.9
- Metinler: MCP sunucusu artık Flux AI & MCP eklentisinde; "Flux SEO & MCP" ve "Flux AI ›" adresleri "Flux AI & MCP" oldu.

## 0.1.8
- Flux SEO 1.6.0'ın önekli araçlarına (`flxseo_list_content` …) dil alanı eklenir; eski öneksiz adlar da desteklenir.

## 0.1.7
- Paylaşılan sayfalar (`flxl_shared_post_ids`, ör. sepet/ödeme) her dilde aynı adresle hreflang alır; `flxl_hreflang_archive` filtresi gerekmez.

## 0.1.6
- Temanın dile göre metinleri (çerez banner'ı başlığı, metni, düğmeler) ikinci dilde uygulanıyor. Önceden metin filtreleri tema yüklenmeden kuruluyordu, `tema_*` alanları hiç devreye girmiyordu.

## 0.1.4
- Ara bilgi metinleri Flux Admin tonunu izliyor (koyu modda okunur).

## 0.1.3
- FluxWP imzası: Flux ekranlarının alt satırında küçük FluxWP logosu ve fluxwp.com bağlantısı. Ortak modül `includes/flx-brand` (kaynak FluxWP/fluxwp `tools/brand`); kurulu Flux paketlerinden en yeni sürümü bir kez yüklenir, `flx_brand_show` filtresiyle gizlenir.

## 0.1.2
- Yeni logo (FluxWP ikon seti, grup rengi). `assets/icon-pastel.svg` Flux Admin › Görünüm › Paket logoları Pastel iken kullanılır.

## 0.1.1
- Dil önerisi kutusu tema paletinin ana rengini kullanıyor; sabit yeşil kaldırıldı.

## 0.1.0

- İlk sürüm: çok dilli site altyapısı (TR varsayılan, EN; panelden yeni dil).
- Dil adresleri: varsayılan dil öneksiz, diğerleri `/en/…`. Rewrite kuralı/flush gerekmez; yerel ayar istek başında belirlenir, tema ve eklenti arayüzü kendi çevirileriyle gelir.
- İçerik çevirileri: yazı, sayfa, proje, etkinlik başına ayrı dil sürümü (kendi başlık, gövde, slug, öne çıkan görsel, SEO). Dil atanmamış içerik Türkçe sayılır (migration yok).
- Çevirisi olmayan içerik diğer dilde Türkçesiyle gösterilir (ayar); kanonik adres Türkçe, hreflang yalnız gerçek çeviriler.
- Ana sayfa, yazılar sayfası ve WooCommerce sayfalarının dildeki karşılığı; sepet/ödeme/hesabım ortak.
- Menü, düğme ve metin bağlantıları dildeki karşılığa çevrilir (tema koduna dokunmadan).
- Dil seçici: varsayılan alt bilgide (her ekranda); ayarla başlık/mobil menü ya da ikisi. Ayrıca Flux Lang Seçici bloğu, `[flx_dil_secici]`.
- SEO: hreflang + x-default, og:locale:alternate, kanonik, sitemap'te tüm diller, dile göre site adı/slogan/Flux SEO ana sayfa başlığı.
- Türkiye dışından gelen ziyaretçi direkt İngilizce açılır (sayfa çizilmeden, sonraki girişlerde de; dil seçicide seçilen dil kalır; JS, önbellek güvenli, botlar hariç). İstenirse öneri bandı. Ülke: Cloudflare/GeoIP başlığı, yoksa saat dilimi.
- Dile özgü görsel: görsel başına dil alt metni ve "bu dilde şu görsel".
- Kategori/etiket adı ve açıklaması dil başına.
- AI: MCP/Flux AI araçları `flxl_*`; Flux SEO `list_content`, `get_content`, `create_content`, `update_content` araçlarına `lang`. Flux AI ile tek tık çeviri (parça parça, Hostinger süre sınırına takılmaz).
- REST: `lang`, `translations` alanları, `?lang=en` süzgeci. Siparişe ziyaretçinin dili (`_flxl_lang`).
- Sistem kontrolü satırları, TR kaynak + EN çeviri.
