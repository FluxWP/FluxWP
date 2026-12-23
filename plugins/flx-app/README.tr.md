<div align="center">

[English](README.md) · **Türkçe**

<img src="docs/logo.svg" alt="Flux App logosu" width="120">

# Flux App

**FluxWP masaüstü ve mobil uygulaması için giriş ve API katmanı; yapay zekâ asistanları için OAuth.**<br>
Flux App, FluxWP masaüstü ve mobil uygulamasının (ve Claude gibi MCP istemcilerinin) siteye "Giriş yap" ile bağlanmasını sağlar: PKCE'li OAuth 2.0, kişisel API anahtarları ve bağışçılar için tek kullanımlık kod. Uygulamaya ne göstereceğini de söyler: rol bazlı menü, diğer FluxWP eklentilerinin kaydettiği yerel ekranlar, sayaçlar ve kısayollar; hepsi tek Uygulama sayfasından yönetilir.

[![flx-app.zip indir](https://img.shields.io/badge/%C4%B0ndir-flx--app.zip-2ea44f?style=for-the-badge&logo=wordpress&logoColor=white)](https://updater.fluxwp.com/v1/download/flx-app/latest.zip)<br>
[Tüm sürümler](https://github.com/FluxWP/FluxWP/releases?q=flx-app-v0&expanded=true)

[![WordPress 6.5+](https://img.shields.io/badge/WordPress-6.5%2B-21759b?logo=wordpress&logoColor=white)](https://wordpress.org)
[![PHP 8.1+](https://img.shields.io/badge/PHP-8.1%2B-777bb4?logo=php&logoColor=white)](https://www.php.net)
[![GPL v2+](https://img.shields.io/badge/lisans-GPL--2.0--or--later-blue)](https://www.gnu.org/licenses/gpl-2.0.html)
![OAuth](https://img.shields.io/badge/OAuth%202.0-PKCE%20%C2%B7%20RFC%208414%2F9728-0a7cff)
![Platformlar](https://img.shields.io/badge/uygulama-macOS%20%C2%B7%20Windows%20%C2%B7%20iOS%20%C2%B7%20Android-2fbf8f)
![Arayüz](https://img.shields.io/badge/arayüz-Türkçe%20%7C%20English-e30a17)

[Özellikler](#özellikler) · [Ekran görüntüleri](#ekran-görüntüleri) · [Kurulum](#kurulum) · [Geliştiriciler için](#geliştiriciler-için) · [Yol haritası](#yol-haritası)

<img src="docs/demo-tr.gif" alt="Flux App turu: genel ayarlar, yerel modüller, platforma göre menü, tüm oturumlar ve izin ekranı" width="900">

</div>

---

## Neden Flux App?

Bir WordPress sitesi için telefon ya da masaüstü uygulaması genelde elle yapıştırılan uygulama parolaları ya da ayrı bir arka uç demektir. Flux App tek kaynağı WordPress'te tutar:

- 🔐 **Gerçek giriş.** Uygulama sitenin kendi giriş ekranını ve açık bir izin kartını açar; uygulamada parola saklanmaz, belirteçler tek tek iptal edilir.
- 🧭 **Herkese doğru menü.** Uygulama kullanıcının rolüne ve platformuna göre panel menüsünü alır; personel, idareci ve bağışçı kendi ekranını görür.
- 📱 **Gereken yerde yerel ekran.** Flux Chat, Flux Donate ve Flux Studio gibi eklentiler yerel ekran kaydeder; geri kalan her şey panel çerçevesi olmadan gömülü sayfa olarak açılır.
- 🤖 **Yapay zekâ asistanları dahil.** MCP istemcileri OAuth sunucusunu bulur ve kendini kaydeder; Claude, Flux SEO'ya kopyalanmış anahtar yerine "Giriş yap" ile bağlanır.

## Özellikler

### Giriş
- Dönen yenileme belirteçli ve iptalli OAuth 2.0 yetkilendirme kodu + PKCE (S256); yerleşik "Flux Masaüstü" istemcisi (`flxmasaustu://` ve loopback yönlendirme).
- MCP istemcileri için RFC 8414 / 9728 metadata ve dinamik istemci kaydı (varsayılan kapalı; Uygulama ayarlarından açılır). Flux SEO uç noktası, belirtecin kapsamında `mcp` varsa bu belirteçleri kabul eder.
- Süreli ya da süresiz kişisel API anahtarları (`Bearer flxak_…`).
- **Bağışçı girişi:** WhatsApp (Flux Chat) ya da e-postayla tek kullanımlık kod; siparişi olan bağışçıya müşteri hesabı açılır.
- **Kendi telefonu:** giriş yapmış bağışçı, yalnız o numaraya giden kodla numarayı kanıtlar ve hesabına kaydeder. Personelin numarasını yönetici yazar.
- Uygulamadan tek seferlik panel oturumu (`/session`); `Authorization` başlığını düşüren sunucular için `X-FluxWP-Token`.

### Uygulama ne gösterir
- `/flxapp/v1/me`: kullanıcı, rol bazlı panel menüsü, yerel modüller, sayaçlar ve Flux Admin'deki mobil alt bar kısayolları.
- **Modüller:** `flxapp_modules` ile kaydedilen yerel ekranlar; her biri kapatılabilir.
- **Platforma göre menü:** Flux Admin menü düzenleyicisinde öğeler Web, Mobil ve Masaüstü için işaretlenir; uygulama `X-FluxWP-Platform` gönderir, yalnız kendisininkini alır.
- Uygulamada açılan panel sayfalarında üst çubuk, sol menü ve altlık gizlenir.
- **Masaüstü ve mobil için tek sözleşme:** `/app/bootstrap` (keşif), `/config` (platforma göre tema ve kabuk), `/manifest` (eklenti ekranları JSON), `/sync`, `/prefs`, `/devices` ve Expo push. WordPress, WooCommerce ve Flux Donate bağışçı ekranları hazır gelir.
- **White-label:** markalı OAuth istemcileri (`app_clients`, preset yazar) ve yalnız sitenin kendi uygulamasına izin verme.

### Uygulama sayfası
- Sekmeler: Genel, Görünüm, Uygulamalar, Modüller, Menü, OAuth istemcileri, Tüm erişimler; kişiler kendi cihaz, oturum ve anahtarlarını Kullanıcılar › Uygulama erişimi'nde görür ve kaldırır.

## Ekran görüntüleri

| Genel ayarlar | Yerel modüller |
|---|---|
| <img src="docs/images/general-tr.jpg" alt="Genel ayarlar" width="440"> | <img src="docs/images/modules-tr.jpg" alt="Yerel modüller" width="440"> |
| **Rol ve platforma göre menü** | **Bağlı uygulamalar** |
| <img src="docs/images/menu-tr.jpg" alt="Rol ve platforma göre menü" width="440"> | <img src="docs/images/apps-tr.jpg" alt="Bağlı uygulamalar" width="440"> |
| **Tüm oturumlar ve anahtarlar** | **İzin ekranı** |
| <img src="docs/images/access-tr.jpg" alt="Tüm oturumlar ve anahtarlar" width="440"> | <img src="docs/images/consent-tr.jpg" alt="İzin ekranı" width="440"> |
| **Flux Admin ile koyu tema** | **Telefonda izin ekranı** |
| <img src="docs/images/dark-tr.jpg" alt="Flux Admin ile koyu tema" width="440"> | <img src="docs/images/mobile-tr.jpg" alt="Telefonda izin ekranı" width="260"> |

## Kurulum

Gereksinimler: WordPress 6.5+, PHP 8.1+. FluxWP masaüstü/mobil uygulaması ya da bir MCP istemcisi. İsteğe bağlı: Flux Admin (platforma göre menü, alt bar), Flux Chat (WhatsApp ile kod), Flux Roles.

**Zip ile**

1. [flx-app.zip](https://updater.fluxwp.com/v1/download/flx-app/latest.zip) dosyasını indirin (hep en yeni sürüm; eskiler [Tüm sürümler](https://github.com/FluxWP/FluxWP/releases?q=flx-app-v0&expanded=true) altında).
2. **Eklentiler › Yeni ekle › Eklenti yükle**, zip'i seçin, sonra **Etkinleştir**.

**FluxWP Panel ile** (sitelerimizde önerilen)

**FluxWP Panel › Paketler** tüm FluxWP paketlerini listeler; *Flux App* satırındaki **Kur**'a basın. Güncellemeler de buradan gelir.

**İlk adımlar**

1. Flux App'yı etkinleştirin; panel menüsünde **Uygulama** çıkar. Varsayılanlar yeterli: erişim 60 dk, oturum 60 gün, MCP kendini kaydedemez.
2. Uygulamada site adresini girip **Giriş yap**'a basın: sitenin giriş ve izin ekranı açılır, **İzin ver** deyin.
3. Claude ve diğer MCP istemcileri için kendini kaydetmeyi açın, `https://siteniz/wp-json/flx-mcp/v1/mcp` adresini verip giriş yapın ya da bir API anahtarı oluşturun.

> ℹ️ Parola sıfırlanınca ya da kullanıcı silinince o kişinin tüm uygulama oturumları ve anahtarları kapanır. LiteSpeed `.well-known/oauth-*` adreslerini önbelleğe alırsa önbelleği temizleyin.

Ayrıntılı kurulum notları: [KURULUM.md](../../docs/flx-app/KURULUM.md) · API başvurusu: [API.md](../../docs/flx-app/API.md) · Sürüm notları: [CHANGELOG.md](CHANGELOG.md)

## Geliştiriciler için

- Yerel ekran kaydı: `title`, `menu`, `api`, `icon`, `version` ile `add_filter( 'flxapp_modules', … )`.
- Uygulama ekranlarını JSON ile kaydetme: `flxapp_manifest_file()` ile `add_filter( 'flxapp_manifest', … )`; bildirim: `do_action( 'flxapp_push', $user_ids, $message )`.
- Uçlar `/flxapp/v1/app/bootstrap`, `/config`, `/manifest`, `/me`, `/me/phone`, `/sync`, `/prefs`, `/devices`, `/session`, `/settings/<option>`, `/otp/*`, `/oauth/*`; bkz. [API.md](../../docs/flx-app/API.md).

## Yol haritası

| | |
|---|---|
| ✅ | OAuth 2.0 + PKCE, API anahtarları ve MCP keşfi |
| ✅ | Tek kullanımlık kodla bağışçı girişi (kayıtlı telefon ya da kendi e-postası; sipariş hesap açmaz). Giriş yapmış bağışçı telefonunu kanıtlayıp kaydedebilir |
| ✅ | Rol bazlı menü ve yerel modüller |
| ✅ | Platforma göre menü ve Uygulama sayfası |
| ⬜ | Anlık bildirimler |
| ⬜ | Passkey ile giriş |

## Lisans

Flux App, [GNU Genel Kamu Lisansı v2 veya üzeri](https://www.gnu.org/licenses/gpl-2.0.html) ile yayınlanır.

FluxWP tarafından geliştirilmiştir.
