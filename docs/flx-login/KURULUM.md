# Flux Login – kurulum

Gerekenler: WordPress 6.5+, PHP 8.1+ (openssl, sodium), Flux GraphQL, HTTPS. Panel: **Giriş**.

## Google

1. [Google Cloud konsolu › Kimlik bilgileri](https://console.cloud.google.com/apis/credentials) › OAuth istemci kimliği › **Web uygulaması**.
2. "Yetkilendirilmiş yönlendirme URI'ları" bölümüne paneldeki **Yönlendirme adresi**ni ekleyin (`https://site/flx-login/google/`).
3. İstemci kimliğini panele yapıştırın, "Google ile giriş"i açın, kaydedin.
4. İsteğe bağlı: istemci **gizli anahtarı**nı da girin. O zaman kimlik tarayıcıdan geçmez, sunucu kodu kendisi değiştirir.
5. OAuth izin ekranı "Testing" durumundaysa yalnız test kullanıcıları girebilir; "In production" yapın. İstenen kapsamlar `openid email profile` (hassas değil).

## Apple

1. Apple Developer › Identifiers › **App ID**'de "Sign in with Apple" açık olsun.
2. Yeni **Services ID** oluşturun, "Sign in with Apple › Configure" içinde paneldeki alan adını ve **Dönüş adresi**ni yazın (`https://site/flx-login/apple/`).
3. Services ID'yi panele yapıştırın, "Apple ile giriş"i açın, kaydedin.
4. Uygulamanız varsa ya da silinen hesabın Apple izni geri alınsın istiyorsanız: Keys › yeni anahtar › "Sign in with Apple". Takım kimliği, anahtar kimliği ve inen `.p8` dosyasının içeriğini girin. Dosya Apple'dan bir kez indirilebilir.
5. "E-postamı gizle" seçenlere sitenizin postaları ulaşsın diye gönderen adresinizi Services › "Sign in with Apple for Email Communication" altına ekleyin.

## E-posta kodu

Aç/kapa. Kod Flux Mail'in "Giriş kodu" şablonuyla gider (yoksa `wp_mail`). Önce sitenin e-posta gönderdiğinden emin olun.

## Deneyin

Kaydettikten sonra **Dene**: imza anahtarlarını alır, gizli değer varsa sağlayıcının kabul edip etmediğini sorar. Panel bunun dışında sağlayıcıya istek göndermez. Dönüş adresinin konsolda doğru yazıldığını yalnız gerçek bir giriş gösterir: gizli pencerede bir kez deneyin.

## Bilinmesi gerekenler

- **Yeni hesap:** varsayılan olarak sitenin üyelik ayarını izler (WordPress "Herkes kaydolabilir" ya da WooCommerce Hesabım kaydı).
- **Mevcut hesap:** Gmail / Google Workspace adresi ya da Apple'ın doğruladığı adres eşleşirse kendiliğinden bağlanır. Diğer adreslerde ve yönetim yetkisi olan hesaplarda bir kez parola istenir.
- **Site Kit:** "Google ile oturum aç" modülü açıksa formlarda onun düğmesi kalır. Flux Login'i kullanmak için modülü kapatın.
- **Gizli değerleri dosyada tutmak:** `define( 'FLXLG_GOOGLE_SECRET', '…' );`, `define( 'FLXLG_APPLE_P8', "…" );`
- **WordPress tuzları (salts) değişirse** şifreli gizli değerler okunamaz; yeniden girin.
- `/flx-login/` adresi önbelleğe alınmaz; güvenlik duvarı bu adrese başka siteden gelen POST'u engellememeli (Apple ve gizli anahtarsız Google böyle döner).
