# FluxWP Panel API

Biçim: [docs/flx-setup/FORMAT.md](../../docs/flx-setup/FORMAT.md). Bu belge paket geliştiricileri içindir.

## Kurum profili
```php
$wa   = function_exists( 'flx_profile' ) ? flx_profile( 'whatsapp' ) : '';
$name = function_exists( 'flx_profile' ) ? flx_profile( 'name' ) : get_bloginfo( 'name' );
$ig   = flx_profile( 'social.instagram' );
```
Boş alanlarda: `name` → site adı, `legal_name`/`signature` → `name`, `tagline` → site sloganı, `email` → yönetici e-postası. Kurum adı, imza, telefon, IBAN gibi değerleri koda ya da varsayılan ayara yazmayın; profilden okuyun.

Filtreler: `flx_profile_fields` (alan ekle: `key => etiket`), `flx_profile_value` (`$value, $key`).

## Ön ayar vermek
```php
// Özellik eklentisi kendi ön ayarını taşır (ör. Flux Kurban):
add_filter( 'flx_presets', function ( $p ) {
	$p['kurban'] = __DIR__ . '/preset/preset.json';
	return $p;
} );
```
Sayfaları HTML ile değil `sections` ile yazın: tasarım Flux Blocks'tan gelir, ön ayarın yeni sürümü elle değişmemiş metinleri tek tek günceller. Farklı kurum türleri için `variants` (başlangıç) tanımlayın.

İnce ön ayar eklentisi `flx-preset-<id>` adıyla `preset/preset.json` taşırsa filtre gerekmez. Etkinleşince `flxk_preset_activated( '<id>' )` çağırın: boş sitede kendiliğinden uygulanır.

## İçerik türü kaydetmek
```php
add_filter( 'flx_preset_importers', function ( $t ) {
	$t['flxb_type'] = array(
		'label'   => __( 'Bağış türü', 'flx-donate' ),
		'find'    => function ( array $item ) { return flxb_find_type_by_key( $item['key'] ); },        // int, yoksa 0
		'data'    => function ( array $item ) { return flxb_type_from_preset( $item ); },              // uygulanacak hal
		'read'    => function ( int $id ) { return flxb_type_for_preset( $id ); },                     // aynı biçimde mevcut hal
		'save'    => function ( array $item, int $id ) { return flxb_save_type_from_preset( $item, $id ); }, // int|WP_Error
		'disable' => function ( int $id ) { flxb_disable_type( $id ); },                                // kaldırınca pasif, silme
		'url'     => function ( int $id ) { return flxb_type_url( $id ); },                            // isteğe bağlı
		// 'same' => function ( array $new, array $cur ) { return …; },                               // isteğe bağlı karşılaştırma
	);
	return $t;
} );
```
- `$item` yer tutucuları çözülmüş gelir (`@page:x` → ID, `{profile.name}` → değer).
- `data()` ve `read()` aynı biçimde dönmeli; motor ikisinin hash'ini karşılaştırır (aynı / değişecek / elle değiştirilmiş).
- `find()` önce kendi anahtarınızla (ör. `_flxk_key` meta'sı ya da `code` sütunu), sonra doğal anahtarla (slug) bulsun: var olan sitedeki kayıt sahiplenilir, kopya açılmaz.
- Türün şemasını kendi belgenizde yazın (ör. docs/flx-donate/ON-AYAR.md).

## Ayar şeması (`flx_settings_schema`)
Ön ayarla (ve AI ile) değiştirilebilen ayarlarınızı tanımlayın. AI `preset_schema` aracında `settings` olarak görür; önizleme şemada olmayan alanı uyarır.
```php
add_filter( 'flx_settings_schema', function ( $s ) {
	$s['flxb_settings'] = array(
		'label'  => 'Flux Donate',
		'fields' => array(
			'min_amount' => array( 'type' => 'int', 'default' => 50, 'desc' => 'Minimum donation (TRY).' ),
			'layout'     => array( 'type' => 'enum', 'enum' => array( 'grid', 'list' ), 'default' => 'grid' ),
			'texts'      => array( 'type' => 'object', 'desc' => 'Alt yolları serbest.' ),
		),
	);
	return $s;
} );
```
Türler: `bool`, `int`, `string`, `text`, `html`, `enum`, `color`, `url`, `page` (ön ayarda `"@page:<key>"`), `object`, `list`. Tanımlı olanlar: `flx_ayarlar` (FluxWP teması: çerez banner'ı, GA4, koyu mod, site modu, havale hesabı).

Sanitize callback'iniz kısmi diziyle de çağrılabilir (ön ayar, AI, yama yalnız değişen alanları yazar). Formdan gelmeyen onay kutusunu "kapalı" saymayın; formu gizli bir alanla (`<option>[_form]=1`) ayırın. Motor yine de bildirilmeyen alanları yazdıktan sonra eski haline getirir (`flxk_option_guard`, `false` ile kapatılır).

## Ön ayar sürümü değişince eşitleme
`version` değişince `profile`, `wp`, `settings` bölümleri sahiplik kuralıyla eşitlenir (`flxk_sync_preset( $id, $force )`). Kapatmak: `add_filter( 'flxk_auto_sync', '__return_false' )`. Sahipsiz bir değeri değiştirmek için migration yazın.

## Dışa aktarım
- `flx_preset_export_options`: "Bu siteden şablon çıkar"a dahil edilecek option adları.
- `flx_preset_export_content` (`$content, $args`): kendi içerik türünüzü dışa aktarım listesine ekleyin.
- `flx_preset_export` (`$preset, $args`): son hal.

## Ön ayarları tema ayarlarında göstermek
```php
add_theme_support( 'flx-setup-panel', array( 'page' => 'flx-ayarlar', 'arg' => 'bolum', 'value' => 'onayarlar', 'screen' => 'flxt-theme-settings' ) );
```
`screen`: sekmeyi gösteren React modülü (1.10.0). Bildirilirse Görünüm › Ön ayarlar menüden kalkar ve bağlantılar bu sekmeye gider. `screen` yoksa ekran kendi sayfasında kalır.

## Diğer kancalar
| Kanca | Ne zaman |
|---|---|
| `flxk_option_written` (`$option, $value`) | ön ayar bir option'ı yazdıktan sonra (önbellek temizliği için) |
| `flxk_applied` (`$preset_id, $summary`) | uygulama bitince |
| `flxk_patch_submitted` (`$id, $patch`) | onay bekleyen yama oluşunca (bildirim için) |
| `flxk_option_allowed` (`$allowed, $name`) | option'ın yazılabilirliği |
| `flxk_option_guard` (`$on, $option`) | ön ayar yazarken bildirilmeyen alanları koru (varsayılan açık) |
| `flxk_auto_sync` (`$on`) | ön ayar sürümü değişince ayarları eşitle (varsayılan açık) |
| `flx_settings_schema` (`$schema`) | ayar şeması (yukarıda) |
| `flxk_secret_key_regex` | gizli alan adı deseni |
| `flxk_cap` | yönetim yetkisi (varsayılan `manage_options`) |
| `flxk_legal_urls` (`$urls`) | sihirbaz ve Ayarlar'daki yasal metin linkleri (`terms`, `privacy`, `kvkk`) |
| `flxk_telemetry_changed` (`$on`) | kullanım verisi izni verilince ya da geri alınınca |

## Anonim telemetri

`includes/telemetry.php`, sınıf `FLXK_Telemetry`. Açık rıza seçeneği `flxk_telemetry` (`'1'` = açık; yazan: sihirbaz ve Ayarlar). Kapalıyken hata işleyicisi kurulmaz, hiçbir şey gönderilmez.

- Gönderim: günlük WP-Cron `flxk_telemetry_send`, `POST <telemetri adresi>` (option `flxk_telemetry_url`, boşsa `https://fluxwp.com/wp-json/flxan/v1/telemetry`; alıcı Flux Analytics telemetri merkezi). JSON, `v: 1`. Alanlar: `id` (32 hex, `flxk_telemetry_id`), `wp`, `php` (ana.alt), `locale`, `cc` (ülke kodu, saat diliminden ya da WooCommerce mağaza ülkesinden; IP kullanılmaz; boş olabilir), `multisite`, `panel`, `plugins` ve `themes` (slug => sürüm, yalnız FluxWP), `errors` (`p` slug, `k` plugin|theme, `v` sürüm, `t` E_* türü, `m` temizlenmiş mesaj, `f` paket içi yol, `l` satır, `n` sayı), `onboarding` (son sihirbaz çalıştırması: `out` done|skip|left, `max`/`total` adım, `at` son adım, `path`, `picked`, `dropped`, `rec_off`, `preset`, `style`, `secs`, `runs`).
- Sihirbaz: ekran çıkışta özeti `flxSetupWizardReport` ile siteye yazar (yalnız kutu açıksa saklanır, option `flxk_telemetry_funnel`).
- Ayarlar kartı `flxu_settings_after` kancasıyla basılır.
- Yakalama: `set_error_handler` (önceki işleyici zincirlenir, `@` ile bastırılanlar alınmaz) + kapanışta `error_get_last()` ölümcül hataları; dosya `wp-content/plugins/flx-*` (ya da `flxu_known_slugs`) veya `themes/fluxwp*` altındaysa. Kuyruk `flxk_telemetry_queue` (en fazla 50 farklı hata, aynı hatanın sayacı 10 dakikada bir yazılır).
- Filtreler: `flxk_telemetry_enabled` (bool), `flxk_telemetry_url`, `flxk_telemetry_payload` (array).
- Önizleme: `FLXK_Telemetry::payload( false )` (kimlik üretmeden), temizleme kuralı `FLXK_Telemetry::scrub( $msg )`.

## FluxWP hesabı (Flux Cloud)

Ayarlar'daki "FluxWP ile giriş yap" kartı siteyi fluxwp.com hesabına bağlar (OAuth 2.1 + PKCE). Sözleşme: wp-extras `plugins/flx-cloud/docs/API.md`.

- `FLXK_Cloud::connected()`: bağlı mı. `FLXK_Cloud::summary( $force = false )`: plan özeti (6 saat önbellek).
- `FLXK_Cloud::access_token()`: geçerli JWT ya da `WP_Error`; süresi bitince refresh token ile yenilenir (tek seferde bir yenileme). FluxWP servislerine `Authorization: Bearer` ile gönderin; token tarayıcıya verilmez.
- `GET /?rest_route=/flx-setup/v1/cloud/proof&state=<state>` (herkese açık): bağlantı isteği bu sitede başladıysa `{"state","challenge"}`, yoksa 404 `unknown_state`. fluxwp.com onaydan önce bununla site sahipliğini doğrular.
- `flxk_cloud_url` filtresi / `FLX_CLOUD_URL` sabiti: hesap sunucusu (varsayılan https://fluxwp.com).
- `flxu_settings_before`: Ayarlar ekranının en üstüne kart eklemek için.

## PHP fonksiyonları
`flxk_presets()`, `flxk_get_preset( $id, $variant )`, `flxk_plan( $id, $data, $opts )`, `flxk_apply_preset( $id, 'apply'|'fill', $force, $only, $opts )` (`$opts`: `variant`, `pages`, `budget`), `flxk_run_continue( $run )`, `flxk_unfinished()`, `flxk_apply_migration( $id, $mig )`, `flxk_sync_preset( $id, $force )`, `flxk_settings_schema()`, `flxk_remove_preset( $id )`, `flxk_revert_run( $run )`, `flxk_export( $args )`, `flxk_patch_preview( $patch )`, `flxk_patch_submit( $patch, $source, $note )`, `flxk_patch_apply( $id_or_patch )`.

## Yasal onay ve kullanım verisi
- Sihirbazın ilk ekranında **Kullanım Şartları + Gizlilik Politikası** kabulü ve KVKK Aydınlatma Metni bilgisi zorunlu (Başlayalım ancak işaretlenince açılır). Kayıt `flxk_terms` = `{version, at, user}`; sürüm `FLXK_LEGAL_VERSION`. Sihirbaz atlanırsa onay kaydı olmaz, güncellemeler yine çalışır.
- **Kullanım verisi** (isteğe bağlı, varsayılan kapalı): `flxk_telemetry` = `'1'` açık, `flxk_telemetry_at` son değişiklik zamanı. FluxWP Panel › Ayarlar'dan geri alınır. Okumak için `flxk_telemetry_enabled()`.
- `/v1/check` her zaman `site` gönderir (zorunlu kayıt; sunucu ülkeyi IP'den bulur, IP saklamaz). Kapalıyken yalnız `packages`, `updater`, `install`, `site` ve `"usage": false` gider; `wp`, `php`, `tz`, `locale` gitmez. FluxWP sunucularına giden isteklerde WordPress'in site adresli User-Agent'ı `FluxWP-Panel/<sürüm>` olur.
- Fonksiyonlar: `flxk_telemetry_enabled()`, `flxk_set_telemetry( bool )`, `flxk_accept_terms()`, `flxk_terms_accepted()`, `flxk_legal_urls()`.

## MCP / Flux AI araçları
`flxk_preset_schema`, `flxk_preset_list`, `flxk_preset_export`, `flxk_preset_patch_preview`, `flxk_preset_patch_apply`, `flxk_preset_revert`, `flxk_preset_history`, `flxk_site_gaps` (Flux SEO'nun `flxseo_mcp_tools` filtresiyle; Flux AI sohbeti otomatik alır). Yetki: `flxk_cap`. `flxk_site_gaps` eksik sayfaları ve hazır yamalarını verir, hiçbir şey yazmaz. Dış istemciden gelen bölüm değişiklikleri (`flxbk_section_patch`, `flxbk_section_set`) Ön ayarlar ekranında onay bekler. `flxk_preset_revert` dış istemciden yalnız `flxk_settings.mcp_direct` açıkken çalışır.
