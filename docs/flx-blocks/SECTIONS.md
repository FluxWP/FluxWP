# Sayfa bölümleri (`flx/section`)

Bir sayfa, alt alta dizilen **bölümlerden** oluşur: açılış, kartlar, soru cevap, bağış… Hepsi tek bloktur
(`flx/section`); farkı **tür** belirler. Sayfada HTML durmaz, yalnız veri durur:

```html
<!-- wp:flx/section {"type":"cards","look":"icon","tone":"soft","key":"programlar","data":{"heading":"Programlarımız","items":[…]}} /-->
```

HTML ve CSS eklentide (ya da temada) olduğu için tasarım düzeltmesi bütün sayfalara güncellemeyle gelir.

| Öznitelik | Anlamı |
|---|---|
| `type` | Bölüm türü (`cards`, `hero` …) |
| `look` | Görünüm; türün sunduklarından biri. Boş ya da bilinmeyense ilki |
| `tone` | Renk tonu: `base`, `soft`, `primary`, `dark`, `accent` |
| `data` | Türün alanları |
| `key` | Bölümün sayfadaki adı (küçük harf, rakam, `-`). Servis ve MCP bölümü bununla bulur |
| `pad` | Üst ve alt boşluk: `none`, `s`, `m` (varsayılan), `l` |
| `hide` | `mobile` ya da `desktop`: orada gizli |
| `align`, `anchor` | WordPress'inki: `full` / `wide`, yer imi |

Dosyalar: motor `plugins/flx-blocks/includes/sections/`, türler `plugins/flx-blocks/sections/<tür>/`, düzenleyici
`plugins/flx-blocks/src/sections/`, servis `includes/services/class-flxbk-section-service.php`, testler
`tools/tests/sections/` (README'si var).

## Hazır türler

| Tür | Ne işe yarar | Görünümler | Canlı veri |
|---|---|---|---|
| `hero` | Sayfa açılışı | `split`, `image`, `center`, `compact` | |
| `hero-slider` | En çok altı slaytlı açılış | `image`, `split` | |
| `page-head` | İç sayfa başlığı ve sayfa yolu | `plain`, `band`, `image` | Sayfa başlığı, üst sayfalar |
| `text` | Okuma metni, yasal metin | `narrow`, `wide`, `columns`, `legal` | |
| `cards` | Program, hizmet, sayfa kartları | `image`, `icon`, `plain`, `list`, `overlay` | |
| `split` | Metin ve görsel ya da video | `image`, `video`, `boxed` | |
| `list` | Maddeler | `check`, `number`, `icon` | |
| `steps` | Adımlar, tarihçe | `row`, `timeline` | |
| `facts` | Kurum bilgileri | `table`, `cards` | Kurum profili |
| `people` | Kurul, ekip | `cards`, `list` | |
| `posts` | Son yazılar | `grid`, `featured`, `list` | Yazılar |
| `events` | Etkinlikler: tarih, yer, hedef, düğme. Biten etkinlik geçmişe düşer | `cards`, `featured` | Flux Certificates etkinlikleri |
| `faq` | Soru ve yanıt (FAQ verisi arama motorlarına da gider) | `plain`, `boxed` | |
| `donate` | Bağış | `cards`, `form`, `quick` | Flux Donate türleri, toplanan tutar |
| `bank` | Banka hesapları | `card`, `table` | Mağazanın havale hesapları, yoksa kurum profilindeki IBAN |
| `contact` | İletişim | `split`, `cards`, `map` | Kurum profili, Flux Forms |
| `cta` | Çağrı | `band`, `box`, `image` | |
| `stats` | Rakamlar (sayfada yazar, betikle saydırılmaz) | `band`, `cards` | |
| `gallery` | Yan yana resimler, tıklayınca büyür | `grid`, `mosaic`, `strip` | |
| `quotes` | Üye, müşteri, gönüllü yorumları | `cards`, `slider` | |
| `logos` | İş ortağı, destekçi, basın logoları | `grid`, `marquee` | |
| `products` | Mağaza ürünleri | `grid`, `row` | WooCommerce ürünleri |
| `form` | Flux Forms formu, yanında başlık | `plain`, `boxed` | Flux Forms |
| `newsletter` | Kısa bülten kayıt formu | `band`, `box` | Flux Forms |
| `social` | Sosyal hesaplar | `icons`, `cards` | Kurum profili |
| `pricing` | İki ile dört paket; iki fiyat da varsa aylık / yıllık seçimi | `cards`, `table` | İstenirse sitenin fiyat listesi (`flx_section_prices`) |
| `table` | Satır ve sütun, karşılaştırma | `plain`, `compare` | |
| `video` | Kendi dosyanız, YouTube, Vimeo | `single`, `grid` | |
| `notice` | Göze çarpan kısa duyuru | `info`, `warn` | |
| `free` | Serbest alan: içine istenen blok konur | `plain` | |

FluxWP teması (0.11.0) üst ve alt bölüm için üç tür daha getirir; bunlar sayfaya değil **Üst Bölüm** ve **Alt Bölüm** şablon
parçalarına konur, dosyaları `themes/fluxwp/sections/` altındadır:

| Tür | Ne işe yarar | Görünümler | Canlı veri |
|---|---|---|---|
| `site-header` | Logo, ana menü, arama, hesap, sepet, düğme | `classic`, `center`, `clear` | Ana menü, kurum profili |
| `topbar` | Üst bölümün üstündeki ince şerit | `info`, `note` | Kurum profili |
| `site-footer` | Alt bölüm | `columns`, `simple`, `wide` | Menüler, kurum profili |

### Etkinlikler ve canlı fiyatlar

`events`, Flux Certificates etkinliklerini okur: önce yaklaşanlar (en yakını başta), sonra geçmişler (en yenisi başta).
Günü geçen ya da panelden kapatılan etkinlik geçmiş sayılır: "Geçmiş etkinlik" yazar, düğmesi kalkar. `when` alanı yalnız
yaklaşanları ya da yalnız geçmişi seçer. Etkinlik yoksa ya da paket kapalıysa bölüm görünmez. Başka bir kaynak
`flx_section_events` ile eklenir; satırın alanları: `name`, `date` (Y-m-d), `time` (H:i), `closed`, `url`, `image_id`, `summary`,
`place`, `place_url`, `goal`, `done`, `unit` ("fidan toplandı").

`pricing` bölümünde `live` açıksa paketler `flx_section_prices` filtresinden gelir; filtre yoksa ya da boş dönerse elle
girilenler görünür. Satırların alanları bölümdekiyle aynıdır (`title`, `text`, `price`, `period`, `price_year`, `period_year`,
`features`, `link`, `best`, `label`) ve aynı biçimde temizlenir; `features` dizi de olabilir. İkinci değer hangi bölümün sorduğunu söyler:

```php
add_filter( 'flx_section_prices', static function ( array $rows, array $where ): array {
	return 'paketler' === $where['key'] ? my_price_rows() : $rows; // $where: key, look
}, 10, 2 );
```

Bir pakette `price` ve `price_year` birlikte varsa ziyaretçi aylık ile yıllık arasında seçim yapar (betiksiz çalışır). Tek fiyatlı
paket seçimden etkilenmez.

Verisi olmayan bölüm (kapalı eklenti, boş liste) sayfada **hiç görünmez**; boş bant kalmaz.

## 10 dakikada yeni bölüm

Örnek: "Alıntı". Bir klasör ve üç dosya yeter; kayıt, düzenleyici formu, doğrulama, JSON şeması, GraphQL ve MCP
bu dosyalardan kendiliğinden çıkar. JavaScript yazılmaz.

**1. `sections/quote/section.php`:** ne olduğu ve hangi alanların bulunduğu.

```php
<?php
defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Quote', 'my-theme' ),
	'description' => __( 'What somebody said, with their name and picture.', 'my-theme' ),
	'icon'        => 'quote',
	'category'    => 'trust',
	'looks'       => array(                       // ilki varsayılan
		'plain' => __( 'Plain', 'my-theme' ),
		'photo' => __( 'With a picture', 'my-theme' ),
	),
	'fields'      => array(
		'quote' => array(
			'type'     => 'textarea',
			'label'    => __( 'Quote', 'my-theme' ),
			'max'      => 400,
			'required' => true,
		),
		'name'  => array(
			'type'  => 'text',
			'label' => __( 'Name', 'my-theme' ),
			'max'   => 80,
		),
		'photo' => array(
			'type'  => 'image',
			'label' => __( 'Picture', 'my-theme' ),
			'when'  => array( 'look' => 'photo' ), // yalnız bu görünümde sorulur
		),
	),
	'example'     => array(                       // ekleyicideki önizleme ve eklenince gelen metin
		'quote' => __( 'I came for soup and stayed to peel the potatoes.', 'my-theme' ),
		'name'  => __( 'Ayşe, volunteer', 'my-theme' ),
	),
);
```

**2. `sections/quote/render.php`:** HTML. `$s` hazır gelir (aşağıda). Dış `<section>`'ı, genişliği ve zemini motor yazar.

```php
<?php
/** @var FLXBK_Section_View $s */
defined( 'ABSPATH' ) || exit;

if ( ! $s->has( 'quote' ) ) {
	return; // Söyleyecek bir şey yok: sayfada boş bant kalmasın.
}
?>
<figure class="flx-quote">
	<?php echo $s->is( 'photo' ) ? $s->image( 'photo', array( 'ratio' => '1/1', 'class' => 'flx-quote__photo' ) ) : ''; ?>
	<blockquote class="flx-quote__words"><?php echo $s->text( 'quote' ); ?></blockquote>
	<?php if ( $s->has( 'name' ) ) : ?>
		<figcaption class="flx-quote__name"><?php echo $s->text( 'name' ); ?></figcaption>
	<?php endif; ?>
</figure>
```

**3. `sections/quote/style.css`:** yalnız tona ait renkler (`--s-…`); sabit renk yazılmaz.

```css
.flx-quote{max-width:46rem;margin-inline:auto;text-align:center}
.flx-quote__photo{width:6rem;margin:0 auto 1.5rem;border-radius:50%}
.flx-s .flx-quote__words{margin:0;color:var(--s-head);font-size:clamp(1.5rem,1.2rem + 1.4vw,2.25rem);line-height:1.3}
.flx-quote__name{margin-block-start:1.25rem;color:var(--s-muted)}
```

Bitti: "Quote" ekleyicide önizlemesiyle durur, beş tonda çalışır, MCP'de `flxbk_section_types` listesindedir.

Betik gerekiyorsa aynı klasöre `view.js` (ES modülü) konur, yalnız bölümün geçtiği sayfada yüklenir. Önce betiksiz
çalışmalı: betik kapalıyken içerik eksik kalmaz.

**Bölüm bu eklentiye ekleniyorsa** ayrıca:

```sh
php plugins/flx-blocks/tools/sections.php        # manifest + küçültülmüş CSS (sınırı aşan ya da başka bölüme taşan stili reddeder)
bun plugins/flx-blocks/tools/sections-build.mjs  # view.js ve düzenleyici betiği
```

Çıktılar (`sections/manifest.php`, `build/sections/`) commit edilir. `showcase.php` yeni türü kendiliğinden alır;
`gates.mjs` taşma, kontrast, dokunma alanı, klavye ve diğer kuralları ölçer. Metinler
`php plugins/flx-blocks/tools/i18n/add.php words.json` ile dil dosyalarına eklenir (biçimi dosyanın başında).

Sınırlar: `_base.css` 5 KB, tür başına CSS 2,5 KB, betik 3 KB (küçültülmüş).

## `section.php` anahtarları

| Anahtar | Anlamı |
|---|---|
| `title`, `description`, `icon`, `keywords` | Ekleyicideki ad, açıklama, ikon (`sections/_icons.php`), arama sözcükleri |
| `category` | `intro`, `content`, `trust`, `action` |
| `looks` | Görünümler: `anahtar => ad`. İlki varsayılan |
| `tones` | İzin verilen tonlar; yazılmazsa beşi de. İlki varsayılan |
| `head` | `true`: ortak baş alanları eklenir (`eyebrow`, `heading`, `intro`, `align`). Dizi verilirse alan değiştirilir, `false` alanı çıkarır: `array( 'intro' => false )` |
| `fields` | Alanlar (aşağıda) |
| `example` | Örnek veri |
| `inner` | `true`: içine blok konabilir, `$s->inner()` ile basılır |
| `wrap` | `false`: ortadaki sarmalayıcı yazılmaz, bölüm kenardan kenara çizer |
| `fill` | Zemini kendi görseliyle kaplayan görünümler (`true`: hepsi) |
| `scripts` | Ortak betikler: `copy`, `video` |
| `requires` | Çalışması için gereken eklenti yoksa düzenleyicide gösterilen cümle |

**Yayına çıkmış bir türde alan adı değiştirilmez, silinmez:** sayfalar veriyi o adla tutar. Yeni alan eklemek serbesttir.

## Alan türleri

Her alanda: `type`, `label`, `help`, `required`, `default`, `group` (`content` ya da `look`; `look` olan Görünüm
sekmesine düşer), `when` (`array( 'look' => array( 'a', 'b' ) )` ya da başka bir alanın değeri), `translate`.

| Tür | Değer | Ayar |
|---|---|---|
| `text` | Tek satır düz metin | `max` (160) |
| `textarea` | Çok satır düz metin. `$s->prose()` ile boş satır paragraf, `- ` liste olur; `prose( 'a', true )` ile her satırı `| a | b |` biçimindeki paragraf tablo olur (ilk satır sütun adları; `text` türü böyle çizer) | `max` (600) |
| `rich` | Metin; yalnız `strong`, `em`, `a`, `br` | `max` (1200) |
| `number` | Sayı | `min`, `max` |
| `toggle` | `true` / `false` | |
| `choice` | `choices` anahtarlarından biri | `choices`, `default` |
| `color` | Paletteki rengin adı | |
| `icon` | İkon adı | |
| `image` | `{ id, alt?, focal?: { x, y } }`; `id` ortam kütüphanesinden | |
| `video` | `{ id }` ya da `{ url }` (yalnız YouTube, Vimeo) | |
| `link` | `{ page }` ya da `{ url }`, `label`, `newTab` | |
| `list` | Öğe listesi; her öğe `fields`'a uyar | `fields`, `min`, `max` (24, en çok 60), `item` |
| `query` | `{ type, count, category, order }` | |
| `form` | Flux Forms numarası | |
| `profile` | Kurum profilinden gösterilecek bilgiler | `choices` |

Kaydederken ve çizerken veri şemaya göre temizlenir: bilinmeyen alan, HTML, olmayan görsel ve `javascript:` adresi
sayfaya çıkmaz. Yetkisi az olan biri veritabanına elle ne yazarsa yazsın sonuç aynıdır (`attack` kapısı bunu dener).

## `$s`: çizim yardımcısı

Aksi yazılmadıkça dönen her şey **kaçışlıdır**, doğrudan `echo` edilir. Kaçışsız olanların adı altta işaretli.

| Metot | Ne verir |
|---|---|
| `has( 'a', 'b' )` | Alanlardan biri dolu mu |
| `is( 'image' )`, `look()`, `tone()` | Görünüm, ton |
| `on( 'open' )`, `choice( 'side' )`, `number( 'n' )` | Anahtar, seçim, sayı |
| `value( 'a' )` | Ham değer; yalnız karar vermek için (**kaçışsız**) |
| `text()`, `rich()`, `prose()` | Metin; satır içi biçimli metin; paragraflar ve listeler |
| `head()` | Üst etiket, başlık ve giriş metni birlikte |
| `heading( 'title', 'sınıf' )`, `subheading()` | Doğru düzeyde başlık (`h1`…`h6` elle yazılmaz) |
| `items( 'items' )` | Liste; her öğe kendi `$s`'idir: `$item->text( 'title' )` |
| `grid( $kaç, $en_çok )` | Izgara sınıfı; sonda yalnız kart bırakmaz |
| `image( 'image', array( 'ratio' => '4/3', 'sizes' => … ) )` | Oranı belli kutuda görsel; sayfa yüklenirken oynamaz |
| `icon( 'icon' )`, `svg( 'check' )` | Alanın ikonu; adıyla ikon |
| `video()`, `map()` | Tıklanana kadar başka siteye istek atmaz |
| `link( 'link', 'sınıf' )`, `link_attrs()`, `buttons( 'link', 'link2' )` | Bağlantılar |
| `href( 'link' )` | Adres (**kaçışsız**); yayında olmayan sayfa için boş |
| `facts()`, `profile()`, `accounts()`, `events()`, `prices()`, `donations()`, `posts()`, `form()`, `crumbs()` | Canlı veri; hangilerinin kaçışsız olduğu metodun açıklamasında |
| `paper()` | Başka eklentinin çizdiği form için, koyu tonda da okunan kutunun sınıfları |
| `uid( 'ad' )` | Sayfada tek olan `id` |
| `inner()` | İçteki bloklar (`inner => true`) |
| `script( 'copy' )` | Ortak betiği yükler |

Başlık düzeyini motor belirler: sayfada `h1` yoksa ilk bölümün başlığı `h1`, diğerleri `h2`, öğelerinki bir alt düzey.
Şablon sayfa başlığını zaten yazıyorsa bölüm `h2`'den başlar.

## Tonlar

Renkler temanın paletinden sunucuda hesaplanır; her metin rengi zeminine karşı en az 4,5:1 olacak biçimde gerekirse
koyulaştırılır ya da açılır. FluxWP temasında koyu kip de aynı yolla hesaplanır.

| Değişken | Kullanım |
|---|---|
| `--s-bg`, `--s-fg`, `--s-head`, `--s-muted` | Zemin, metin, başlık, ikincil metin |
| `--s-accent`, `--s-accent-fg` | Düğme zemini ve yazısı |
| `--s-card`, `--s-card-fg`, `--s-line` | Kart zemini, kart metni, çizgi |
| `--s-radius`, `--s-shadow`, `--s-gap`, `--s-pad` | Köşe, gölge, aralık, bölüm boşluğu |

- Tek değer değiştirmek (ön ayar, `theme.json` CSS'i): `:root { --flx-tone-soft-bg: #f4efe6; }`. Biçim:
  `--flx-tone-<ton>-<ad>`. Bu yolla verilen rengin kontrastını siz denetlersiniz.
- PHP'den: `flx_section_tones` filtresi. Verilen renkler üzerinden kontrast yeniden hesaplanır.
- `--_…` ile başlayanlar `_base.css`'in içidir, kullanmayın.

Hazır sınıflar: `.flx-grid` (`grid()` ile), `.flx-box` (kart), `.flx-disc` (ikon dairesi), `.flx-btn`, `.flx-more`,
`.flx-media`, `.flx-over` (görsel üstünde metin), `.flx-cover` (kartın tamamını tıklanır yapan bağlantı), `.flx-prose`,
`.flx-duo`. Bir türün stilindeki her seçici kendi sınıfını taşır; yoksa başka bölüme sızar (araç bunu reddeder).

## Temadan, alt temadan, ön ayardan ekleme

Aynı ada sahip tür için **ilk bulunan kazanır**:

1. etkin temanın `sections/` klasörü (alt tema her şeyin önündedir)
2. `flx_section_dirs` filtresiyle eklenen klasörler (ön ayar, eklenti)
3. üst temanın `sections/` klasörü
4. Flux Blocks'un `sections/` klasörü

```php
add_filter( 'flx_section_dirs', static fn( array $dirs ): array => $dirs + array( __DIR__ . '/sections' => 'my-preset' ) );
```

- Hazır bir türün yalnız görünüşünü değiştirmek için klasörün tamamını (`section.php`, `render.php`, `style.css`)
  alt temaya kopyalayıp düzenleyin; alan adlarını koruyun.
- `php plugins/flx-blocks/tools/sections.php <tema>/sections` o klasöre `manifest.php` yazar: sayfa açılırken
  `section.php` okunmaz. İsteğe bağlıdır; yazdıysanız her `section.php` değişiminde yeniden üretin (`WP_DEBUG`
  açıkken eskimiş manifest kullanılmaz).
- Bölümü çizen tema ya da eklenti kapanırsa veri sayfada kalır, ziyaretçi bir şey görmez, düzenleyici uyarır; geri
  gelince bölüm de gelir.
- Hata veren `render.php` sayfayı düşürmez; bölüm çizilmez, `WP_DEBUG` açıksa günlüğe yazılır.

## MCP ve AI ile yönetim

Araçlar Flux AI sohbetinde ve MCP'de (`flx-mcp/v1`) görünür; yetki `edit_pages` ve o sayfayı düzenleme hakkıdır.

| Araç | Ne yapar |
|---|---|
| `flxbk_section_types` | Türler; `type` verilirse alanların JSON şeması, örnek ve ikonlar |
| `flxbk_section_read` | Sayfa: bölümler, anahtarları, verileri ve `base` |
| `flxbk_section_preview` | Değişikliği dener, farkı sözle söyler, önizleme bağlantısı verir. Kaydetmez |
| `flxbk_section_patch` | Değişikliği uygular (`base` zorunlu) |

Sıra: türün şemasını oku → sayfayı oku → `preview` → `patch`.

```json
{
  "post_id": 42,
  "base": "9f2c…",
  "ops": [
    { "op": "update", "key": "programlar", "data": { "heading": "Neler yapıyoruz", "items.1.title": "Burslar" } },
    { "op": "add", "type": "faq", "tone": "soft", "after": "programlar", "data": { "heading": "Sorular", "items": [ { "question": "…", "answer": "…" } ] } },
    { "op": "move", "key": "cagri", "at": "end" },
    { "op": "remove", "key": "eski" }
  ]
}
```

- `update` yalnız verilen alanları değiştirir; `null` alanı boşaltır; `"items.1.title"` bir öğenin tek alanıdır (0'dan sayılır).
- İşlemlerden biri hatalıysa hiçbiri uygulanmaz; hata alanın yolunu söyler.
- `base` tutmuyorsa (`CONFLICT`) sayfa arada değişmiştir: yeniden okunur. Eski içerik sürümlerde kalır.
- Bölüm olmayan bloklara dokunulmaz (`replace_all` dışında).
- **Site dışındaki MCP istemcisinden gelen `patch` uygulanmaz:** fark ve önizleme bağlantısı döner
  (`applied: false`). Onay kuyruğu `flxbk_section_pending` filtresiyle bağlanır; doğrudan yazmaya izin
  `flxbk_section_mcp_direct` ile verilir (varsayılan kapalı).
- Önizleme bağlantısı bir kez, bir saat içinde ve yalnız isteyen kullanıcının oturumunda açılır.

Aynı servis REST'te (`flx-blocks/v1/sections/…`) ve GraphQL'de de var (`GRAPHQL.md`). PHP'den:
`FLXBK_Section_Service::read( $id )` ve `::patch( $id, $ops, false, $base )` (üçüncü değer verilmezse yalnız dener).

## Kancalar

| Kanca | Ne için |
|---|---|
| `flx_section_dirs` | Bölüm klasörü ekle |
| `flx_section_definition( $def, $slug )` | Düzenleyici ve API'deki tanım (alan silmeyin, yeniden adlandırmayın) |
| `flx_section_pages` | Hazır sayfalar |
| `flx_section_icons` | İkon seti |
| `flx_section_tones( $tones, $dark )` | Ton renkleri |
| `flx_section_classes`, `flx_section_html` | Bölümün sınıfları ve HTML'i |
| `flx_section_query_args`, `flx_section_bank_accounts`, `flx_section_events`, `flx_section_prices`, `flx_section_crumbs` | Canlı veriler |
| `flx_section_page_has_h1`, `flx_section_title_in_template` | Başlık düzeyi kararı |
| `flx_section_inline_limit` | `<head>` içine yazılan CSS sınırı (12 KB) |
| `flx_sections_patched( $post_id, $ops, $changes )` | Servis sayfayı değiştirdi (eylem) |

**Sayfa metnini okuyan kod** (özet, arama, AI) `post_content`'i elle ayıklamaz; bölümün yazısı blok özniteliğindedir:

```php
$html    = apply_filters( 'flx_readable_content', $post->post_content, $post );       // okunur HTML
$strings = apply_filters( 'flx_content_strings', array(), $content );                 // '0.items.2.title' => 'Klinik'
$content = apply_filters( 'flx_content_set_strings', $content, $translated_strings ); // yalnız bu metinler değişir
```
