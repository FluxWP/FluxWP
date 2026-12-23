# Flux Wiki

## 3.0.0

- Sürüm numarası 3.0.0 oldu: bütün FluxWP eklentileri artık aynı numaradan devam ediyor. Ayarlar ve veriler aynen kalır.
- Eklentinin dosyaları her istekte değil, yalnız gerektiğinde yüklenir; panel ve site daha az bellek kullanır.

## 0.6.0

- **Wiki ekranı yenilendi:** sayfa listesi panelin ortak tablosunda; sütunlar seçilebilir, arama ve süzgeçler tek satırda, telefonda satırlar kart olarak görünür. Düzenleyicideki araçlar simgeli.
- Önizleme sayfanın kendi paragraf aralıklarıyla görünür.
- Eski ayar sayfasından kalan, artık kullanılmayan stiller kaldırıldı.

## 0.5.4

- Bağlantı kurallarının durumu her istekte yeniden aranmaz, tek ayarda tutulur.
- Ekranlar panelin renklerini birebir kullanıyor: düğme, menü, sekme ve satırların üzerinde, basılı, seçili ve odak halleri her yerde aynı. Koyu temada kart ve alanlar çevresiyle aynı tonda; telefonda açılır menüler alttan tam genişlikte açılır.
- Sayfalar daha az iş yükler: ayarlar tek sorguda okunur, eklentinin dosyaları her açılışta yeniden taranmaz, ekranın verisi yalnız gereken GraphQL şemasıyla hazırlanır (Flux GraphQL 0.10.0 ile).

## 0.5.3

- Tarayıcıya gönderilen statik dosyalar artık ortak /assets/ dizininde içerik değişene kadar sabit kalan adlarla yayımlanır. Eski dosya adreslerini kullanan sayfa ve CDN önbelleklerini güncellemeden sonra temizleyin.

## 0.5.2
- **Güncelleme sırasında ekran çökmez** (Ahmet): site bakımdayken (eklenti güncellemesi) GraphQL'in 503 cevabı artık veri sanılmıyor; ekran "Bu ekran yüklenemedi" diye komple düşmüyor. Okuma ~2,5 dakika kendiliğinden tekrar denenir; bu sırada ekranın üstünde "Site şu an yanıt vermiyor, yeniden deneniyor…" çubuğu görünür, ekran kullanılabilir kalır. Denemeler biterse çubukta "Tekrar dene" düğmesi olur ve arka planda 20 sn'de bir denenmeye devam eder.
- Bir ekran yine de hata verirse "Tekrar dene" ile sayfayı yenilemeden yeniden açılır; site bakımdan çıkınca kendiliğinden geri gelir.

## 0.5.1
- Yönetim ekranları için dil katalogları güncellendi.


## 0.5.0
- wp-admin "Wiki ayarları" sayfası klasik sayfayla birebir: başlık ve alt başlık, "Yeni sayfa" WordPress düzenleyicisine gider, form içinde Genel / Görünüm / AI sekmeleri, form-table alanları, altında Adresler ve Hazır rehberler panelleri, WordPress bildirimleri. Sayfa listesi ve düzenleyici FluxWP uygulamasında aynen kalır.

## 0.4.3
- Uyarı rozetlerinin (sekme güncelleme sayacı, yavaş istek işareti) içindeki yazı beyaz; koyu modda rozet zemini daha koyu amber. Ortak modül paketi yenilendi.

## 0.4.2
- Panel yüzeyleri (düğme, etiket, kenarlık) krem yerine nötr gri; ortak modül paketi yenilendi.

## 0.4.1
- Ekran ortak FluxWP kabuğuna taşındı: başlık, simge, sekmeler, kenar boşlukları, en fazla genişlik ve güvenli alan (safe area) bütün Flux ekranlarında aynı. Sekmeler eski Flux Admin sekmeleri gibi alt çizgili; taşarsa sayfa değil sekme çubuğu kayar. Ortak modül paketi yenilendi.

## 0.4.0
- **Klasik ayar sayfası kaldırıldı.** Wiki › Ayarlar yalnız React ekranıyla açılır; "Klasik görünüm" bağlantısı, görünüm değiştirme (`flxwk_ui`) ve eski form işleyicileri (`admin_post_flxwk_save`, `admin_post_flxwk_seed`) silindi. Sayfa düzenleyici (WordPress yazı ekranı, Markdown) aynen durur.
- Ekran açılamazsa (Flux GraphQL hazır değil, paket dosyası eksik, bundle yüklenmedi) boş sayfa yerine "Bu ekran yüklenemedi" kutusu ve **Sayfayı yenile** düğmesi çıkar.

## 0.3.2
- wp-admin ekranı Flux GraphQL ekran kabuğundan açılır: ilk veri PHP'de sayfaya basılır (yükleniyor göstergesi yok), menüden diğer Flux ekranlarına sayfa yenilenmeden geçilir. Ekranın parçaları sayfa başında birlikte iner (modulepreload).
- Ortak modül paketi yenilendi.

## 0.3.1
- FluxWP uygulamasının Wiki ekranları (sayfa listesi, okuma, arama, düzenleme) REST yerine GraphQL kullanır; görünüm aynı. Yeni sorgu `FlxWikiPageRead` (sayfa HTML'i, ID ile). Uygulamanın eski sürümleri Wiki'yi web görünümünde açar.

## 0.3.0
- GraphQL: sayfalar, bölümler, ağaç, arama, "Wiki'ye sor", önizleme, kılavuz içe aktarma ve ayarlar `/graphql` üzerinden (Flux GraphQL ≥ 0.2.0 gerekir). REST, MCP ve klasik ekran aynı servis katmanını çağırır; yanıtları değişmez.
- Yeni görünüm: Wiki › Ayarlar sayfası FluxWP uygulamasındaki React ekranını açar (sayfa listesi, bölümler, Markdown düzenleyici + önizleme, ayarlar, adresler). Klasik görünüme bağlantıyla dönülür.
- Ayarlar yazılınca önbellek ve adres kuralları ayar kancasında yenilenir (panel, preset ve GraphQL aynı davranır).
- PHP en az 8.1. Çeviri araçları `tools/i18n.py`'ye geçti (kaynak dil İngilizce).

## 0.2.11
- Tarayıcının onay/uyarı/giriş pencereleri (confirm, alert, prompt) yerine ortak FluxWP modalı (flx-brand flxDialog): yeni tarz, telefonda alttan açılır, koyu modla uyumlu. Silme gibi geri alınamaz işlemlerde kırmızı onay düğmesi.

## 0.2.10
- Wiki'ye sor saatlik sınırı ortak sayacı kullanır. Yönetici muafiyeti ve saatlik kota aynı kalır.

## 0.2.9
- Çevirilerde yer tutucuların (%s, %d, {ad}) yanında silinmiş boşluklar geri geldi (TR, DE, ES, FR, PT, RU, AR); .po/.mo/.l10n.php/JSON paketleri güncellendi.

## 0.2.8
- Table header cells follow the theme's table header colour (FluxWP palette `table-head` or Theme Settings), falling back to the soft surface tone on other themes. Table rows sit on the surface colour (white; dark surface in dark mode).

## 0.2.7
- Remove legacy translation response framing from source IDs and all language packs; headings no longer display literal newline escapes.
- Refresh current English and Turkish product screenshots and browser walkthroughs, including mobile and dark views.


## 0.2.6
- Add native WordPress language packs for German, Spanish, French, Brazilian Portuguese, Japanese, Simplified Chinese, Arabic and Russian. English-keyed JSON catalogs preserve legacy gettext compatibility; no Flux Lang dependency.

## 0.2.5
- Support RTL navigation trees, article layout, table of contents, pager, search and AI dialogs with logical CSS; keep code syntax LTR and mirror directional icons only.

## 0.2.4

- Redesign the documentation home with a start guide, full-width search, responsive section cards and quieter recent/AI resource panels.
- Fix missing section translation metadata being treated as manual edits during preset upgrades.
- Search every configured content language for Ask Wiki, with spelling correction and bounded query translation for weak matches.
- Restrict AI context to public, password-free documents; isolate untrusted page data, disable tools, validate clickable citation URLs and handle empty results without generating an unsupported answer.
- Serialize requests per visitor and enforce a fixed hourly quota; validate question length before calling Flux AI.

## 0.2.3

- Flux Lang integration for wiki pages and preset language/translation pairs.
- Isolate page, search and rendered Markdown caches by language; preserve language in live search and AI requests.
- Mark bundled Turkish guides as Turkish on import.

## 0.2.2

- **Canlı arama:** wiki'deki arama kutuları (yan menü ve ana sayfa) artık pencere açmıyor. Yazdıkça (220 ms bekleyerek) sonuçlar kutunun hemen altında açılıyor, sayfa aşağı uzuyor. Ok tuşlarıyla seçilip Enter ile açılıyor, Esc kapatıyor. Fazla sonuç varsa "N sonucun hepsini gör" bağlantısı çıkıyor. Ctrl/⌘+K ve "/" kutuya odaklanıyor. "Wiki'ye sor" penceresi ayrı kalıyor.
- **Arama sayfası** da canlı: büyük kutuya yazdıkça liste yerinde güncelleniyor, adres `?q=` ile eşitleniyor.
- **Yazım hatası düzeltme:** sonuç yoksa her kelime dizindeki en yakın kelimeyle (1-2 harf fark) değiştirilip yeniden aranıyor: "kurlum" → "kurulum", "eklnti" → "eklenti". Sayfada "'kurlum' bulunamadı; 'kurulum' için sonuçlar gösteriliyor" yazıyor.
- Arama sayfasında sonuç yokken içerik sütunu daralmıyor (wiki kapsayıcısı tam genişlik).
- Arama sonuçlarında `&` gibi karakterler artık `&#038;` olarak görünmüyor.

## 0.2.1
- Eksik çeviriler eklendi. Arayüz WordPress dilini izler: Türkçe sitede Türkçe, İngilizce sitede (en_US ve en_GB gibi) İngilizce metin gelir.


## 0.2.0
- Uygulama: sayfa listesi, arama ve Markdown düzenleme. `wp/v2/flx_wiki` alanına `markdown` eklendi.

## 0.1.1

- Sol admin menüsünde Flux Wiki artık diğer FluxWP paketleri gibi renkli paket logosuyla görünür (önceden gri WordPress kitap simgesi). Flux Admin varsa ortak logo setindeki `flx-wiki.svg`, yoksa paketteki `assets/icon.svg`.

## 0.1.0

- İlk sürüm: `/wiki` altında geliştirici wiki'si. Hiyerarşik wiki sayfaları (`flx_wiki`) ve bölümler (`flx_wiki_section`).
- Markdown düzenleyici: Yaz / Önizle / Yan yana, araç çubuğu, `[[wiki bağlantısı]]`, `> [!NOTE]` not kutuları, görev listeleri. Markdown kaynağı sayfa meta'sında, HTML kopyası içerikte (WP araması, RSS, SEO eklentileri için).
- Ön yüz: ana sayfa (bölüm kartları, son güncellenenler, LLM kutusu), sayfa ağacı, içindekiler (görünen bölüm vurgulanır), kırıntı, önceki/sonraki, alt sayfalar, kod kopyalama. Blok ve klasik temalarda temanın başlık ve altlığıyla; FluxWP koyu moduna uyar.
- Sayfa başlığının sağında iki menü: **Markdown** (kopyala, .md olarak aç) ve **AI'a sor** (Wiki'ye sor, ChatGPT, Claude, Google AI, Perplexity); mobilde başlığın altında yan yana.
- Ayarlar sekmeli: **Genel** (wiki açık/kapalı, ad, tanıtım, adres kökü), **Görünüm** (vurgu rengi, genişlik, sol menü, içindekiler), **AI**. Kapalıyken ziyaretçilere 404, site haritası ve llms.txt'den çıkar; editörler görür.
- Flux Setup ön ayarları `wiki_section` ve `wiki` içerik türleriyle wiki bölümü ve sayfası yazabilir (Markdown `$file` ile).
- Arama: Ctrl/⌘ + K penceresi ve `/wiki/?q=` sayfası; Türkçe karakter katlama, soru kelimesi ve ek temizliği, en iyi başlığa bağlantı, vurgulu alıntı. REST `flx-wiki/v1/search`.
- LLM: `/wiki/<yol>.md`, `Accept: text/markdown`, `/wiki/llms.txt`, `/wiki/llms-full.txt`, `/wiki/index.md`; "Markdown'u kopyala", "AI'a sor" menüsü. Flux SEO `/llms.txt` dosyasına Wiki bölümü.
- Flux AI: "Wiki'ye sor" (yalnız wiki sayfalarından, kaynaklı; kimler sorabilir ve saatlik sınır ayarı). MCP araçları `flxwk_search`, `flxwk_get_page`, `flxwk_list_pages`, `flxwk_save_page`; kaynaklar ve `flxwk_build_plugin` istemi.
- SEO: TechArticle + BreadcrumbList JSON-LD (Flux SEO grafına eklenir), açıklama, Open Graph (Flux SEO yoksa), arama sayfaları `noindex`.
- Hazır 14 rehber (5 bölüm): FluxWP nedir, adlandırma, wiki kullanımı, yeni eklenti, ayarlar ve şema, çeviri ve tarih, Flux Admin, sistem kontrolü, AI destekli eklenti, MCP aracı, AI iyi uygulamalar, tema, ön ayar eklentisi, sürüm ve yayın. Ayarlar'dan güncellenir; elle değiştirilen sayfalara dokunulmaz.
- Sistem kontrolü (kalıcı bağlantılar, Wiki'ye sor) ve `flx_settings_schema` kaydı.
