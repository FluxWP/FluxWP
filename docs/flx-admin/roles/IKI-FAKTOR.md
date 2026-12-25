# İki faktörlü doğrulama (Flux Admin 3.1.0)

Şifreden sonra ikinci bir kod sorulur. Ayarlar: **Kullanıcılar › İki faktörlü doğrulama** (yalnız yönetici).

## Kişinin kendisi

- Panelde **Profil › Güvenlik**, müşteride **Hesabım › Hesap güvenliği**, başka bir sayfada `[flx_account_security]`.
- Yöntemler: doğrulama uygulaması (TOTP), e-posta, SMS, WhatsApp. Birden fazlası açılabilir; biri "önce sorulan"dır.
- İlk yöntem açılınca 10 yedek kod bir kez gösterilir ve öteki oturumlar kapanır.
- Girişte "bu cihazda sorma" işaretlenirse o tarayıcıda ayardaki süre boyunca sorulmaz. Şifre değişince güven düşer.
- Yöntem eklemek, kapatmak ya da yedek kod yenilemek için son 10 dakikada kod girilmiş olmalıdır. İlk yöntemde bunun yerine hesap şifresi sorulur (yeni giriş yapıldıysa sorulmaz).
- E-posta kodu onaylanmış adrese gider. Hesabın adresi değişirse yeni adres ayrıca onaylanana kadar eskisi kullanılır.

## Yönetici

- Hangi yöntemlerin sunulacağı, hangi rollerde zorunlu olduğu, kurulum süresi (0–30 gün), güvenilen cihaz süresi, müşterilere açık olup olmadığı, haftalık hatırlatma.
- Süre, rol zorunlu yapıldığı andan (sonradan eklenen kişide kayıt tarihinden) sayılır. Dolunca kişi girişten sonra kurulum sayfasına gider.
- Sunulmayan bir yöntemi daha önce açmış olan kişi onu kullanmaya devam eder (kimse dışarıda kalmaz).
- **Telefonunu kaybeden kişi:** aynı ekranda ya da kullanıcının profilinde **Sıfırla**.

## Yönetici kendisi giremiyorsa

1. Yedek kod.
2. Başka bir yönetici: Sıfırla.
3. Sunucuda `wp flx-2fa reset <kullanıcı>`; durum: `wp flx-2fa status`.
4. `wp-config.php`: `define( 'FLXR_2FA_DISABLE', true );` kontrolü bütün sitede kapatır. Girişten sonra satırı silin.

`wp-config.php` anahtarları (salt) değişirse ya da site taşınırsa uygulama anahtarı okunamaz: başka yöntemi olmayan kişiye kod e-postayla gider, sonra uygulamayı yeniden kurar. Yedek kodlar çalışmaya devam eder.

## Nasıl çalışır

- Kontrol giriş formunda değil **oturumdadır** (`includes/boot.php`): yöntemi olan kişinin yeni oturumu `flx2fa = wait` ile açılır ve kod girilene kadar panel, site, REST, GraphQL ve admin-ajax için "kimse"dir. Böylece WordPress, WooCommerce, Google ve başka her giriş yolu kapsanır.
- 15 dakika içinde kod girilmezse o giriş biter.
- 5 yanlış kodda 15 dakika bekleme; sürerse 30, 60 … en çok 240 dakika. Kişiye e-posta gider.
- Gönderilen kod 6 hane, 10 dakika geçerli; kişi başına saatte en çok 6, SMS/WhatsApp'ta numara ve IP başına da sınır var.
- Uygulama anahtarı sodium ile şifreli, yedek kodlar ve cihaz belirteçleri özet olarak saklanır. Kodlar Flux Mail kaydına yazılmaz.
- Uygulama parolaları ve Flux App belirteçleri etkilenmez. XML-RPC ve REST üzerinden hesap şifresiyle giriş bu hesaplarda kapalıdır.

## Geliştirici

- `flxr_2fa_methods_of( $id )` açık yöntemler; `flxr_2fa_reset( $id )` sıfırlar (yetkiyi kendisi denetler).
- `do_action( 'flx_user_2fa_changed', $id, 'on'|'off'|'backup'|'reset', $yontem )`, `do_action( 'flx_user_2fa_passed', $id, $yontem )`.
- `apply_filters( 'flxr_2fa_send', null, $user, $yontem, $hedef, $kod, $metin )`: kodu başka yoldan gönderir (true / false döner).
- GraphQL: `flxTwoFactor`, `flxTwoFactorSave`, `flxTwoFactorReset` (`manage_options`).
- Test: `wp eval-file tools/tests/wp-graphql/flx-admin-two-factor/contract-test.php`.
