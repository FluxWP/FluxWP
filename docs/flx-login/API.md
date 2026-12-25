# Flux Login – geliştirici API'si

Çağırmadan önce `function_exists( 'flxlg_provider' )`. Hatalar `WP_Error`; kod `flxlg_…`, `data['status']` HTTP durumu.

## İşlevler

```php
flxlg_provider( 'google'|'apple' ): array
// id, label, enabled, configured, client_id, audiences[], redirect_uri, flow ('code'|'id_token'), has_secret. Bilinmeyen: [].

flxlg_authorize_url( $provider, [
	'state' => …, 'nonce' => …,       // zorunlu, en az 16 karakter; üretmek, saklamak ve tek kullanmak çağıranın işi
	'redirect_uri', 'client_id', 'scope',
	'response_type',                  // google: gizli anahtar varsa 'code', yoksa 'id_token'; apple: 'code id_token'
	'response_mode',                  // varsayılan: 'code' ise boş (query), yoksa 'form_post'. '' verirseniz id_token adresin # kısmında döner
	'prompt', 'login_hint', 'code_challenge',   // yalnız google
] ): string|WP_Error

flxlg_verify_id_token( $provider, $jwt, [
	'nonce'    => …,                  // zorunlu; belirteçteki değerle birebir aynı (özet alınmaz)
	'audience' => string|array,       // varsayılan: paneldeki + flxlg_audiences
	'now'      => int,
	'user'     => $_POST['user'],     // Apple'ın "user" alanı (JSON ya da dizi): ad yalnız oradan gelir, imzalı değildir
] ): array|WP_Error
// sub, email, email_verified, authoritative, private_relay, first, last

flxlg_find_user( $provider, $sub ): ?WP_User
flxlg_link( $user_id, $provider, $sub, $email = '' ): true|WP_Error    // flxlg_taken, flxlg_other_identity (409)
flxlg_unlink( $user_id, $provider ): true|WP_Error                     // flxlg_last_method (409), flxlg_not_linked (404)
flxlg_links( $user_id ): array   // provider => [ email, created, last_used ] (Unix saniye; last_used 0 = hiç)
flxlg_revoke( $user_id, $provider ): true|WP_Error   // saklı yenileme belirteci yoksa true
```

`flxlg_verify_id_token` neyi denetler: RS256 imza (en az 2048 bit; algoritma belirteçten seçilmez), `iss`, `aud` (tek metin), `azp`, `exp`, `iat` (en çok 10 dakika önce), `nonce`, `sub`. **Tek kullanım çağırana aittir:** nonce'u doğrulamadan önce silin.

Doğrulama hata kodları: `flxlg_token`, `flxlg_signature`, `flxlg_issuer`, `flxlg_audience`, `flxlg_expired`, `flxlg_nonce`, `flxlg_subject` (401), `flxlg_unavailable` (503, imza anahtarı alınamadı), `flxlg_not_configured` (503).

İmza anahtarları bir saat önbellektedir; sağlayıcı kapalıysa son bilinenler en çok 7 gün kullanılır.

`flxlg_link` yetki denetlemez: önce kişinin kim olduğunu kanıtlayın. Bağlama kuralını hazır kullanmak için `FLXLG_Accounts::resolve( $provider, $claims )` → `do`: `signin | link | password | register`.

Hesabı kendiniz siliyorsanız `wp_delete_user()` yeter; Apple izni ve bağlantılar `delete_user` kancasında temizlenir.

## Kancalar

| Ad | Tür | Ne |
|---|---|---|
| `flxlg_redirect_uri( $uri, $provider )` | filtre | Konsolda kayıtlı dönüş adresi (aşağıya bakın) |
| `flxlg_audiences( $list, $provider )` | filtre | Kabul edilen istemci kimlikleri. Tarayıcı akışı yalnız kendi web istemcisini kabul eder |
| `flxlg_can_register( $can, $provider, $claims )` | filtre | Yeni hesap açılsın mı. `$provider` `email` de olabilir |
| `flxlg_link_policy( $policy, $user, $provider, $claims )` | filtre | `auto \| password \| deny`. Yalnız sıkılaştırır |
| `flxlg_is_manager( $is, $user )` | filtre | Ek "yönetim hesabı" ölçütü; yalnız ekler |
| `flxlg_session_allowed( $ok, $user, $context )` | filtre | Oturumdan önceki son söz: `true`, `false`, `WP_Error`. `$context`: `provider`, `channel` (`web \| app`) |
| `flxlg_second_step( $needed, $user )` | filtre | Uygulama belirteci için ikinci adım gerekli mi |
| `flxlg_consent_required( $on, $provider, $claims )`, `flxlg_consent_text( $html )` | filtre | Yeni hesap onayı |
| `flxlg_consent_fields( $claims )` aksiyon, `flxlg_register_errors( $errors, $claims )` filtre | | Onay sayfasına ek alan ve denetimi |
| `flxlg_user_data( $data, $provider, $claims )` | filtre | `wp_insert_user()` verisi (rol dahil) |
| `flxlg_has_password( $has, $user_id )` | filtre | Kişinin bildiği parola var mı (son giriş yolu denetimi) |
| `flxlg_email_confirmed( $yes, $user )` | filtre | Hesabın adresi daha önce kanıtlandı mı; hayırsa kendiliğinden bağlamada açık oturumlar kapanır |
| `flxlg_code_allowed( $ok, $user )` | filtre | E-posta koduyla girebilir mi |
| `flxlg_show_button( $on, $provider, $place )`, `flxlg_remember( $on, $user )` | filtre | Düğme, "beni hatırla" (varsayılan açık) |
| `flxlg_app_session( $fields, $user, $context )` | filtre | Kendi uygulama oturumunuzu verin |
| `flxlg_app_origins( $origins )` | filtre | REST çerez oturumunu isteyebilecek kaynaklar |
| `flxlg_signed_in( $user_id, $provider, $channel )` | aksiyon | Giriş tamamlandı |
| `flxlg_user_created( $user_id, $provider, $claims )` | aksiyon | Yeni hesap |
| `flxlg_linked( $user_id, $provider, $email )`, `flxlg_unlinked( $user_id, $provider )` | aksiyon | Bağlantılar |

### Başka dönüş adresi

`flxlg_redirect_uri` ile verilen adrese (ör. `/apple-return.php`) gelen istek, `state` değeri `flxlg-` ile başlıyorsa Flux Login'de işlenir; diğerleri o sayfaya kalır. İki akış aynı kayıtlı adresi paylaşabilir. Denetim `wp_loaded` önceliği 5'tedir; adresi daha erken yakalayan kod bu öneki geçirmelidir.

```php
add_filter( 'flxlg_redirect_uri', fn( $uri, $p ) => 'apple' === $p ? home_url( '/apple-return.php' ) : home_url( '/baglanti.html' ), 10, 2 );
```

## Tarayıcı akışı

`/flx-login/<sağlayıcı>/start/?redirect_to=…&from=…` → sağlayıcı → `/flx-login/<sağlayıcı>/`. `state` tek kullanımlıktır, 10 dakika geçerlidir ve `flxlg_b` çerezindeki rastgele değere bağlıdır. Form POST'unda tarayıcı çerezi göndermediği için (SameSite=Lax) alanlar bir dakika saklanır ve sayfa GET ile yeniden açılır; denetim orada yapılır.

Arayüz: `[flx_login providers="google,apple,email" redirect="/uye/"]`, `[flx_linked_accounts]`, `flx-login/buttons` bloğu (editörde WordPress 7.0+). PHP: `FLXLG_Front::buttons( array( 'providers' => …, 'redirect' => …, 'or' => true ) )`.

## İki adımlı doğrulama

Sosyal giriş ikinci adımı atlayamaz:

1. **Tarayıcı.** Oturum `wp_set_auth_cookie()` + `wp_login` ile açılır, sonra `login_redirect` uygulanır. İkinci adım paketi `attach_session_information`'da oturumu "bekliyor" diye işaretlemeli, işaretli oturumu `determine_current_user`'da kimse saymamalı ve `login_redirect`'te kod sayfasına göndermelidir. Flux Admin'in iki adımlı doğrulaması böyle çalışır; Flux Login için ek kod gerekmez.
2. **Uygulama belirteci.** Tek adımdır. Paket `flxapp_otp_second_step( $needed, $user )` filtresinde `true` dönerse belirteç verilmez (`flxlg_second_step`, 403); uygulama tarayıcıyla girişe yönlendirir. Yalnız Flux Login için karar: `flxlg_second_step`.
3. Oturumu tamamen engellemek: `flxlg_session_allowed`.

Kapatılmış hesap ayrıca `wp_authenticate_user` filtresiyle elenir.

## REST: yerel uygulamalar (`flx-login/v1`)

Uygulama 43–128 karakterlik rastgele `verifier` üretir; `challenge` = base64url( SHA-256( verifier ) ).

| Uç | Gövde | Yanıt |
|---|---|---|
| `POST /start` | `provider`, `challenge` | `state`, `nonce`, `expires_in` |
| `POST /exchange` | `provider`, `state`, `verifier`, `id_token`; isteğe bağlı `user` (Apple adı), `code` (Apple authorizationCode; iptal için), `client_id` (Flux App istemcisi), `session` (`grant` \| `cookie`) | aşağıda |
| `POST /complete` | `ticket`, `verifier`, `password` ya da `consent: true` | aşağıda |

`nonce` sağlayıcıya **olduğu gibi** verilir (Apple'da `request.nonce = nonce`). Yanıtın `status` alanı:

- `signed_in`: `user {id, name, email}`, `grant` (tek kullanımlık, 120 sn), `grant_type`
- `password_required` / `consent_required`: `ticket` (15 dk), `profile` → `/complete`

`session: "cookie"` WordPress çerezi verir (web görünümü); tarayıcıdan yalnız sitenin kendi kaynağından kabul edilir.

### Flux App belirteci (Flux App 3.0.1+)

`/exchange`'e `client_id` ekleyin, sonra:

```
POST /wp-json/flxapp/v1/oauth/token
grant_type=urn:fluxwp:params:oauth:grant-type:flx-login&client_id=<istemci>&grant=<grant>[&app_id=…]
→ access_token, refresh_token, expires_in, scope
```

Kendi belirtecini veren eklenti:

```php
add_filter( 'flxlg_app_session', fn( $f, WP_User $user, $ctx ) => array( 'token' => benim_belirtecim( $user->ID ) ), 10, 3 );
```

## Güvenlik kuralları

- E-posta eşleşmesiyle kendiliğinden bağlama: adresin sahibi sağlayıcıysa (Google: `@gmail.com` ya da `hd`; Apple: doğrulanmış adres) **ve** hesap yönetim yetkisi taşımıyorsa. Yönetim yetkisi: yeni üyeye verilen rollerin (subscriber, customer, varsayılan rol) dışındaki her yetki. Filtre gevşetemez.
- Adresi hiç doğrulanmamış bir hesaba sahibi ilk kez Google, Apple ya da e-posta koduyla girince hesap **devralınır** (`FLXLG_Accounts::claim()`): parola, uygulama parolaları, önceden bağlanmış kimlikler, açık oturumlar ve uygulama belirteçleri kapanır, sahibine parola belirleme bağlantısı gider. Böylece hesabı başkası bu adresle önceden açtıysa dışarıda kalır. Doğrulanmış sayılanlar: bu paketle kanıtlanan ya da e-postayla parolası sıfırlanan adres (`flxlg_confirmed_email`), Flux Mail'in `flxi_email_verified` bilgisi. Üyelerini kendisi doğrulayan paket `flxlg_email_confirmed` filtresinde `true` döndürür. Yönetim hesaplarında uygulanmaz.
- Gizli değerler ve Apple yenileme belirteçleri sodium ile şifreli, `flxlg_secrets` seçeneğinde ve tabloda durur; hiçbir çıktıda yoktur.
- E-posta kodu: 6 hane, 10 dk, adrese bağlı 5 deneme, isteyen tarayıcıya bağlı; yanıt hesabın varlığını söylemez.

## GraphQL

`flxLoginSettings` (sorgu), `flxLoginSettingsUpdate`, `flxLoginTest`; hepsi `manage_options`. `googleSecret` ve `appleP8` yalnız yazılır; boş = eskisi kalır, `__clear__` = sil. Ayar şeması `flxlg_settings` (gizli değerler dışında).

## Veri

Tablo `{prefix}flxlg_identities`: `user_id, provider, sub, email, refresh, created, last_used`; benzersiz (`provider`, `sub`) ve (`user_id`, `provider`). Kullanıcı bilgisi: `flxlg_no_password` (parolası yok), `flxlg_consent_at`.

## Testler

```
wp eval-file wp-content/plugins/flx-login/tests/login-test.php           # yerel anahtarlar, dış istek yok
wp eval-file tools/tests/wp-graphql/flx-login/contract-test.php
node plugins/flx-login/tests/browser-test.mjs <site>                     # tests/fake-provider.php mu-plugin olarak bağlıyken
```
