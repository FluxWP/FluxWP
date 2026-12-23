# Flux Migrate

[![flx-migrate.zip indir](https://img.shields.io/badge/%C4%B0ndir-flx--migrate.zip-2ea44f?style=for-the-badge&logo=wordpress&logoColor=white)](https://updater.fluxwp.com/v1/download/flx-migrate/latest.zip)<br>
[Tüm sürümler](https://github.com/FluxWP/FluxWP/releases?q=flx-migrate-v0&expanded=true)

Eski paket adlarıyla kurulmuş bir siteyi FluxWP adlarına geçirir. Ad eşlemesi `map.json`'dadır, eklenti kodunda sabit ad yoktur.

## Nasıl çalışır

Flux Migrate yalnız yönetici yetkisindedir (`manage_options`). **Aktarım**, veriyi bir yerden başka bir yere küçük partilerle taşıyan iştir (paylaşımlı hosting PHP'yi bir dakika civarında durdurur ve cron yoktur; açık ekran sıradaki partiyi ister). Hiçbir şey kendiliğinden çalışmaz: **Araçlar › Flux Migrate**'ten elle başlatırsınız.

- **Tara** neyin taşınacağını sayar, hiçbir şeyi değiştirmez. Yedek alınmaz.
- **Başlat** önce Flux Backup yedeği alır (kilitli, otomatik silinmez; veritabanı yedeği, eski ad aktarımında tam yedek), sonra veriyi taşır. Flux Backup yoksa gerçek çalıştırma başlamaz.
- Biten çalıştırmanın günlüğü **Geçmiş**'te kalır. **Geri al**, o çalıştırmadan önce alınan yedekten veritabanını geri yükler (dosyalar geri yüklenmez; onlar için Flux Backup).
- Her aktarım tekrar çalıştırılabilir: zaten yerinde olan atlanır, ikinci kez yazılmaz.
- Kaynak ya da hedef eklentisi sitede olmayan aktarım listelenmez.

Flux Payment'a aktarımlar: Flux Chat dekontları, WooCommerce siparişleri (ve iadeleri), personelin bağışlar için bildirdiği ödemeler ve Flux Donate iş ortağı ödemeleri. Her biri Flux Payment'ın kendi fonksiyonlarıyla, ikinci çalıştırmada tekrar yazılmasını önleyen bir anahtarla yazılır.

Ekran, Flux GraphQL üzerinde React ekranıdır (Flux GraphQL ve Flux Backup gerekir). Eklentiler birbirinin verisini kendiliğinden taşımaz; eklentiler arası aktarım buraya iş olarak eklenir (`docs/flx-migrate/API.md`).

## Eski adlar → FluxWP adları

1. Yeni FluxWP eklentilerini ve temasını yükleyin, **etkinleştirmeyin**. Flux GraphQL, Flux Backup ve bu eklentiyi kurup etkinleştirin.
2. **Araçlar › Flux Migrate**, *Eski adlar → FluxWP adları*: önce **Tara**, sonra **Başlat**. Etkin eklenti listesi ve tema da yeni adlara geçer.
3. FluxWP Panel › Ayarlar'da yeni güncelleme sunucusunun site anahtarını girin (eski sunucunun adresi ve anahtarı aktarımda silinir).
4. Siteyi kontrol edin, sonra **Kalıntılar** sekmesinden eski tabloları, klasörleri, eklentileri ve ayarları seçip silin.
5. Eski eklentileri silin, önbelleği temizleyin (LiteSpeed › Purge All), bu eklentiyi silin.

WP-CLI (otomatik yedek almaz, önce yedek alın): `wp flx-migrate scan` ve `wp flx-migrate run`.

## Neyi taşır

| Adım | Ne yapar |
|---|---|
| Tablolar | `{prefix}<eski>` tablolarını yeni adla yeniden adlandırır (hedef doluysa `<ad>_bakAAGG` adıyla yedekler) |
| Tablo içerikleri | Bu tabloların metin sütunlarındaki eski tanımlayıcılar |
| Ayarlar | Option adları ve değerleri (serileştirilmiş/JSON değerler içinde de), etkin eklentiler, roller ve yetkiler, cron kancaları; eski geçici veriler (transient) silinir |
| Tema | `stylesheet`/`template` ve `theme_mods_*` |
| Meta | post/user/term meta anahtarları ve değerleri |
| Yazılar | Yazı türleri; içerikteki blok adları, kısa kodlar, class/id/data öznitelikleri, `wp-content/...` yolları |
| Taksonomiler | Taksonomi adları, blok şablonlarının tema terimi |
| WooCommerce | HPOS sipariş meta verileri, ödeme yöntemi, sipariş kalemi meta verileri |
| Yükleme klasörleri | `uploads/<eski>` → `uploads/<yeni>` |
| Şifreli ayarlar | Eski anahtarla şifrelenmiş parola ve jetonlar yeni anahtarla yeniden şifrelenir (Mail, AI, Social, iyzico) |

Her adım tekrar çalıştırılabilir; ikinci çalıştırmada değişecek bir şey kalmaz.

## Maintainers

Ahmet Yılmaz ([@sharkpaw](https://github.com/sharkpaw)).
