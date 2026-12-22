# flx-preset/1: site ön ayarı biçimi

Bir WordPress sitesini kurum profili, ayarlar, görünüm ve içerikle birlikte tek dosyadan kurmak (ya da onaylı yamalarla değiştirmek) için açık biçim. Motor: [Flux Setup](../../plugins/flx-setup). JSON Schema: [`flx-preset.schema.json`](../../plugins/flx-setup/schema/flx-preset.schema.json). Lisans önerisi: şablonlar CC-BY-4.0, kod GPL-2.0-or-later.

## Dosya düzeni

```
flx-preset-<id>/                 ön ayar eklentisi (ince)
  flx-preset-<id>.php            başlık + "Requires Plugins: flx-setup"
  preset/
    preset.json                  şablon
    assets/                      logo, görsel, sayfa gövdeleri (.html), bölümler (.json)
```

Ön ayar üç yoldan bulunur: etkin `flx-preset-*` eklentisi (`preset/preset.json`), bir eklentinin `flx_presets` filtresi (`id => preset.json yolu`; ör. Flux Kurban kendi içinde taşır), panelden içe aktarılan JSON.

Herhangi bir yerde `{ "$file": "assets/x.html" }` o dosyanın içeriğiyle değişir (`.json` ise çözülmüş JSON). Yollar şablon klasörünün dışına çıkamaz. İçe aktarılan JSON'da `$file` olmaz.

## Bölümler

| Alan | Ne yapar | Hedef |
|---|---|---|
| `format` | `"flx-preset/1"` (zorunlu) | |
| `id`, `name`, `version`, `description`, `license` | kimlik (yamada gerekmez) | |
| `requires` | `theme`, `plugins` (`"flx-donate>=2.9"`); eksikse ilgili kısım atlanır, panelde uyarı | |
| `profile` | kurum kimliği | option `flx_profile` |
| `media` | `key => "assets/logo.svg"` ya da `{ file \| url, alt, title }` | medya kütüphanesi (bir kez) |
| `wp` | çekirdek option'lar: `blogname`, `blogdescription`, `timezone_string`, `WPLANG`, `show_on_front`, `page_on_front`… | `wp_options` |
| `settings` | `option adı => alanlar`; mevcut ayarla **derin birleşir** | eklenti option'ları |
| `theme.styles` | theme.json biçimi (`settings`, `styles`) | kullanıcı global stili |
| `theme.templates` | `slug => gövde` (front-page, page, single, archive, single-product…) | `wp_template` |
| `theme.parts` | `slug => gövde` ya da `{ title, area, body }` (header, footer) | `wp_template_part` |
| `theme.patterns` | `slug => { title, categories, body }` | kayıtlı pattern (çalışma anı) |
| `content` | `[{ type, key, … }]` | türü kaydeden paket |
| `variants` | başlangıçlar: aynı ön ayarın dernek, işletme, mağaza gibi halleri | bkz. Başlangıçlar |
| `migrations` | sonraki sürümlerin değişiklikleri | bkz. Migration'lar |

### Profil alanları
`name`, `legal_name`, `tagline`, `about`, `signature`, `phone`, `whatsapp`, `email`, `address`, `map_url`, `iban`, `bank_name`, `bank_holder`, `tax_office`, `tax_no`, `founded`, `logo`, `logo_light`, `colors{}`, `social{}`. Paketler `flx_profile( 'whatsapp' )` ile okur. Yeni alan `flx_profile_fields` filtresiyle eklenir.

### Birleşme kuralları
- Nesneler anahtar anahtar birleşir. Boş nesne `{}` bir şey değiştirmez.
- Elemanları `key` alanı taşıyan listeler `key` ile birleşir (var olan güncellenir, yeni eklenir, diğerleri kalır).
- Diğer listeler ve skaler değerler olduğu gibi yazılır.
- Gizli alanlar (adında password, secret, token, api_key, key… geçen) şablonda olamaz, dışa aktarımda yazılmaz.
- `active_plugins`, `siteurl`, `home`, `users_can_register`, `default_role` gibi hassas option'lar yazılamaz.

### İçerik türleri
Motorun türleri: `page`, `post` (`post_type` ile özel tür de), `term`, `navigation` (`items: [{ label, url | page, children }]` ya da `body`), `template`, `part`, `styles`, `product` (WooCommerce). Paketler `flx_preset_importers` ile tür ekler; planlananlar: Flux Donate `flxb_type`, `flxb_partner`, `flxb_report`, `flxb_detail_tab` (şemalar docs/flx-donate/), Flux Certificates `flxs_template`, Flux Forms `flxf_form`.

Her kayıt `key` ile idempotenttir: ikinci uygulamada kopya oluşmaz, mevcut kayıt güncellenir. Sayfada `key` yoksa `slug` ile mevcut sayfa bulunur (var olan sitelere uyum).

### Sayfayı bölümlerle yazmak (1.11.0, önerilen)
Sayfa ya da yazı HTML yerine bölüm verisiyle tarif edilir. Bölümleri Flux Blocks çizer; türler, alanları, görünüm ve zeminleri: [SECTIONS.md](../flx-blocks/SECTIONS.md) ya da `flxbk_section_types` aracı.

```json
{ "type": "page", "key": "iletisim", "title": "İletişim", "purpose": "contact", "template": "page-full",
  "sections": [
    { "key": "baslik", "type": "page-head", "tone": "soft",
      "data": { "heading": "İletişim", "intro": "Bize {profile.phone} numarasından ulaşın.", "image": "@media:ofis" } },
    { "key": "cagri", "type": "cta",
      "data": { "heading": "Destek olun", "link": { "page": "@page:bagis", "label": "Bağış yap" } } }
  ] }
```

- Bir sayfada `sections` ya da `body` olur, ikisi birden olmaz. `body` ile yazılmış ön ayarlar eskisi gibi çalışır.
- `key` sayfada bir kez geçer ve yayınlandıktan sonra değişmez: motor bölümü bununla tanır. Bölümün metinleri ve görselleri `data` içindedir; `type`, `look`, `tone`, `pad`, `hide`, `anchor` yanında durur.
- Bilinmeyen tür, alan, simge ya da görünüm önizlemede adıyla söylenir ve o bölüm yazılmaz.
- `purpose` sayfanın işidir: `home`, `about`, `contact`, `donate`, `privacy`, `cookies`, `shop`, `blog`. Var olan sitede aynı işi gören sayfa bununla (yoksa WordPress ayarına, ada, adrese ve içeriğe bakarak) bulunur. Gövdesiz `"purpose": "blog"` sayfası, sitenin kendi yazılar sayfası varsa açılmaz; `@page:blog` oraya gider.

### Gövde: markup ya da blok ağacı
```json
"body": [
  { "name": "core/heading", "attrs": { "level": 2 }, "html": "<h2 class=\"wp-block-heading\">{profile.name}</h2>" },
  { "name": "core/group", "attrs": { "layout": { "type": "constrained" } },
    "html": "<div class=\"wp-block-group\">{{inner}}</div>",
    "inner": [ { "name": "core/paragraph", "html": "<p>Merhaba</p>" } ] },
  { "name": "core/template-part", "attrs": { "slug": "footer" } }
]
```
`html` bloğun kaydedilmiş HTML'idir, iç bloklar `{{inner}}` yerine girer. Metin düğüm olduğu gibi markup parçasıdır. Gövde düz markup metni ya da `$file` da olabilir.

### Yer tutucular
`{profile.<alan>}`, `{domain}`, `{home}`, `{site_name}`, `{year}`; tam değer olarak `"@page:key"` (ID), `"@media:key"`, `"@term:key"`, `"@navigation:key"`; metin içinde `{url:@page:key}`, `{url:@media:logo}`, `{id:@page:key}`. Bölüm alanlarında da çalışırlar (`"image": "@media:ofis"`, `"page": "@page:bagis"`).

Bir ayar yalnız bir göndermeyse (`"page_for_posts": "@page:blog"`) ve o sayfa sitede yoksa ayar yazılmaz; var olan seçim boşaltılmaz.

## Başlangıçlar
```json
"variants": {
  "dernek":  { "name": "Dernek ya da vakıf", "description": "…", "when": "flx-donate", "default": true, "content": { "$file": "baslangic/dernek.json" } },
  "isletme": { "name": "İşletme", "content": [ … ] }
}
```
Seçilen başlangıcın `requires`, `media`, `profile`, `wp`, `settings`, `theme` alanları üsttekilerle derin birleşir; aynı `type` + `key` içerik onunkiyle değişir, yenileri eklenir. Panelde kişi seçer. Seçilmediyse `when` eklentisi (ya da listesi) etkin olan ilki, o da yoksa ilk yazılan gelir. `default`: ön ayar başlangıçları yokken uygulanmışsa bu sayılır. Seçim siteyle birlikte saklanır; güncellemeler ona göre gelir.

## Uygulama kuralları

| Durum | Anlamı |
|---|---|
| `add` | sitede yok, eklenir |
| `change` | değişir (ön ayarın daha önce yazdığı ve dokunulmamış değer ya da "Uygula" modunda dolu değer) |
| `same` | zaten aynı; artık bu ön ayarın sayılır |
| `keep` | "Yalnız boşları doldur" modunda dolu değer, dokunulmaz |
| `manual` | ön ayarın yazdığı değer sonradan panelden değiştirilmiş: **atlanır**, istenirse satır satır zorla |

Motor her hedefe son yazdığı değerin hash'ini tutar; sitedeki değer farklıysa elle değiştirilmiştir. İki ön ayar aynı hedefi yazarsa önizlemede çakışma görünür, son uygulanan kazanır ve hedefin sahibi olur; diğer ön ayarda o değer "elle değiştirilmiş" sayılmaz (başka ön ayarın yazdığı değer panelden değiştirilmiş değildir).

### Bölümler alan alan karşılaştırılır
Hedef `content:page:<sayfa>#<bölüm>`; bir bölümün içindeki her metin ve ayar ayrı izlenir.

| Sayfada | Yeni sürüm gelince |
|---|---|
| dokunulmamış metin, görsel, görünüm | güncellenir |
| elle değiştirilmiş alan | kalır (`manual`); bölümün diğer alanları yine güncellenir |
| silinmiş bölüm ya da sayfa | geri gelmez (`manual`; satırdan istenirse gelir) |
| elle eklenmiş bölüm | yerinde kalır |
| değiştirilmiş sıra | korunur; yeni bölüm komşusunun yanına girer |
| yeni sürümde olmayan bölüm | dokunulmamışsa kaldırılır |

### Var olan siteye uygulamak
Bölümlü her sayfa için panelde (ya da `opts.pages` ile) seçilir:

| `mode` | Ne olur |
|---|---|
| `new` | yeni sayfa açılır |
| `append` | seçilen sayfanın sonuna eklenir, var olan içeriğe dokunulmaz |
| `replace` | sayfanın içeriği değişir; eski içerik revizyonlarda ve geçmişte durur |
| `skip` | kendi sayfası kalır; menü ve bağlantılar ona gider |
| `update` | ön ayarın daha önce yazdığı sayfa güncellenir |

Aynı işi gören sayfa bulunursa öneri `skip` olur: kişi seçmeden kendi sayfası değişmez. Ana sayfa atlanırsa ana sayfa ayarı ve şablonu da değişmez. Kurum profili boşsa sitede bulunan ad, slogan, logo, telefon, e-posta ve sosyal hesaplar önerilir; kişi açarsa yazılır.

Uygulama adım adımdır. Yarıda kesilirse panel "Devam" ya da "Geri al" diye sorar, o zamana kadar başka bir şey uygulanmaz. Yeni sayfalar bitene kadar taslaktır.

**Önizleme**: uygulamadan önce sayfa sitenin kendi ön yüzünde açılır. Bağlantı yalnız isteyen yöneticide, bir saat içinde ve bir kez çalışır; siteye hiçbir şey yazmaz. Başlık ve alt alan (header, footer) değişiklikleri önizlemede görünmez.

**İlk kurulum**: boş sitede ön ayar eklentisi etkinleşince kendiliğinden uygulanır. İçerikli sitede panelde önizlenir; "Yalnız boşları doldur" mevcut değerlere dokunmaz.

## Ön ayar güncellenince ayarlar
Ön ayarın `version` alanı değişince (eklenti güncellemesi) Flux Setup bir sonraki yönetim isteğinde ayar bölümlerini (`profile`, `wp`, `settings`) siteyle **eşitler**: ön ayarın yazdığı ve kullanıcının değiştirmediği değerler yeni haline gelir, yeni alanlar eklenir, elle değiştirilenler (`manual`) atlanır. "Yalnız boşları doldur" ile kurulan sitede dolu ve sahipsiz değerler yine korunur. Geçmişte **Eşitleme** kaydı olur, geri alınabilir. İçerik, şablon ve parçalar eşitlenmez: bölümlü sayfaların yenilikleri panelde **Yenilikleri gör** ile onaya sunulur, gerisi migration'la gelir. Mevcut bir değeri (sahipsiz ya da "doldur" modunda korunan) bilerek değiştirmek için de migration yazın; migration her zaman uygular.

Ön ayar bir option'ın yalnız bildirdiği alanlarını değiştirir. Eklentinin sanitize callback'i bildirilmeyen alanları bozarsa (ör. formda olmayan onay kutusunu kapalı sayarsa) motor onları eski haline getirir.

## Ayar şeması
Hangi option'da hangi alanın olduğu, türü ve varsayılanı `flx_settings_schema` filtresinden gelir (bkz. plugins/flx-setup/API.md). AI `preset_schema` çıktısındaki `settings` ile okur. Şemada olmayan alan yazılırsa önizlemede uyarı çıkar.

## Migration'lar
```json
"migrations": [
  { "id": "2026-11-20-kampanya", "title": "2027 kampanya sayfası", "desc": "…", "auto": false,
    "content": [ { "type": "page", "key": "kampanya-2027", "title": "…", "body": "…" } ] }
]
```
İlk kurulumda hepsi sırayla uygulanır. Sonra eklenenler panelde "bekleyen güncelleme" olarak listelenir (Önizle, Uygula, Atla). `auto: true` olanlar güncellemeden sonra kendiliğinden uygulanır. Elle değiştirilmiş değerler yine korunur. `id` bir kez yayınlandıktan sonra değişmez.

**Eski sayfayı bölümlere çevirmek:** migration'da sayfayı aynı `key` ile `sections` olarak yazın (`auto` kapalı kalsın; tabandaki tanım da aynı dosya olabilir: `{ "$file": "pages/iletisim.json" }`). Ön ayarın `body` ile yazdığı ve dokunulmamış sayfanın içeriği değişir; başlığı, adresi, SEO alanları ve ID'si kalır. Elle düzenlenmiş sayfa ile sitenin kendi sayfası `manual` olarak listelenir, istenirse satırdan zorlanır. Menüye bağlı header / footer aynı migration'da `navigation` kaydından **sonra** `{ "type": "part", "key": "header", "body": … }` olarak yazılır, yoksa menünün ID'si henüz belli değildir.

Bir migration belirli eklentilerin içerik türlerini ya da ayarlarını kullanıyorsa `"requires": {"plugins": ["flx-wiki"]}` yazın. Eklenti etkin değilse FluxWP Panel onu (gerekli eklentileriyle) kurup etkinleştirir ve migration'ı bekletir; eklenti etkin olduğunda uygulanır (`auto: true` ise kendiliğinden, sonraki istekte). En düşük sürüm de yazılabilir: `"requires": {"theme": "fluxwp>=0.11.0", "plugins": ["flx-blocks>=0.6.0"]}`. Biri kapalı ya da eskiyse migration uygulanmaz, neyin güncelleneceği söylenir ve migration bekler. Ön ayarın üstteki `requires` listesi yalnız uyarı ve panelde "Eksik eklentileri kur ve etkinleştir" düğmesidir.

## Yamalar (AI ve MCP)
Yama, `id`/`name` taşımayan, yalnız değişecek alanları içeren flx-preset/1 parçasıdır. Akış: `preset_patch_preview` → kullanıcıya özet → `preset_patch_apply`. Flux AI sohbetinde yazan araçlar çalışmadan önce onay ister. Dış MCP'den gelen yama varsayılan olarak "onay bekleyen yama" olur. Uygulanan her yama geçmişte bir kayıttır, `preset_revert` ile geri alınır (dış MCP'den yalnız "onaysız uygula" açıkken). Bir ön ayarın değerini değiştiren yama o ön ayar için "elle değiştirilmiş" sayılır.

Var olan sayfada yalnız adı verilen bölümün yalnız verilen alanları değişir: `{ "type": "page", "key": "iletisim", "sections": [ { "key": "baslik", "data": { "intro": "…" } } ] }`. `null` alanı siler, `"remove": true` bölümü kaldırır. Flux Blocks'un `flxbk_section_patch` / `flxbk_section_set` araçlarıyla dışarıdan gelen değişiklik de aynı sırada bekler; panelde bölüm bölüm fark ve önizlemeyle, istenirse bir kısmı onaylanır.

`flxk_site_gaps` (yalnız okur) eksik, boş ya da çok kısa sayfaları (iletişim, hakkımızda, gizlilik, çerez, bağış) bulur ve her biri için hazır bir yama önerir.

## Geri alma ve kaldırma
Her uygulama bir kayıttır (eski değerler + oluşturulan içerik). Geri almada sonradan elle değiştirilen değerlere dokunulmaz. Sayfa içeriği, tarihi ve uygulamanın açtığı revizyonlar eski haline döner. Uygulamadan sonra elle eklenen bölümler kalır; ön ayarın eklediği bölümler, içlerinde yapılan değişikliklerle birlikte gider. Ön ayarı kaldırmak kayıtlarını tersten geri alır: ayarlar eski haline döner, oluşturulan sayfa, yazı, ürün ve menüler çöp kutusuna gider (kalıcı silinmez), şablon ve parçaların kullanıcı katmanı silinir (temanın dosyası geri gelir). Medya kütüphanede kalır.
