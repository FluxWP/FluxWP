<div align="center">

[English](README.md) · **Türkçe**

<img src="docs/logo.svg" alt="Flux Speed logosu" width="120">

# Flux Speed

**WordPress sitenizin neden yavaş olduğunu, paylaşımlı sunucuda bile bulun.**<br>
Her istek için geliştirici paneli (sorgular, PHP hataları, HTTP istekleri, kancalar), yavaş ve hatalı isteklerin kaydı, canlı sunucu durumu, veritabanı, autoload ve cron ekranları, tüm FluxWP paketlerinin ortak Sistem Kontrolü. Yapay zekâ asistanları hepsini MCP ile okuyabilir.

[![flx-speed.zip indir](https://img.shields.io/badge/%C4%B0ndir-flx--speed.zip-2ea44f?style=for-the-badge&logo=wordpress&logoColor=white)](https://updater.fluxwp.com/v1/download/flx-speed/latest.zip)<br>
[Tüm sürümler](https://github.com/FluxWP/FluxWP/releases?q=flx-speed-v0&expanded=true)

[![WordPress 6.4+](https://img.shields.io/badge/WordPress-6.4%2B-21759b?logo=wordpress&logoColor=white)](https://wordpress.org)
[![PHP 8.1+](https://img.shields.io/badge/PHP-8.1%2B-777bb4?logo=php&logoColor=white)](https://www.php.net)
[![GPL v2+](https://img.shields.io/badge/lisans-GPL--2.0--or--later-blue)](https://www.gnu.org/licenses/gpl-2.0.html)
![Query Monitor tarzı](https://img.shields.io/badge/geliştirici%20paneli-sorgu%20%C2%B7%20hata%20%C2%B7%20HTTP-2fbf8f)
![MCP](https://img.shields.io/badge/yapay%20zekâ-MCP%20araçları-7d64ff)
![Arayüz](https://img.shields.io/badge/arayüz-Türkçe%20%7C%20English-e30a17)

[Özellikler](#özellikler) · [Ekran görüntüleri](#ekran-görüntüleri) · [Kurulum](#kurulum) · [Yapay zekâ asistanlarıyla kullanım (MCP)](#yapay-zekâ-asistanlarıyla-kullanım-mcp) · [Yol haritası](#yol-haritası)

<img src="docs/demo-tr.gif" alt="Flux Speed turu: canlı sunucu kutuları ve öneriler, istek kayıtları ve tek bir kayıt, sunucu ekranı, Sistem Kontrolü ve ön yüzde geliştirici paneli" width="900">

</div>

---

## Neden Flux Speed?

Query Monitor baktığınız sayfada ne olduğunu söyler, gerisini unutur. Paylaşımlı sunucuda yavaş istek genellikle kimsenin bakmadığı istektir. Flux Speed iki dünyanın işe yarayan tarafını birleştirir:

- 📝 **Kaydeder.** Yavaş ve hatalı istekler sorguları, hataları ve HTTP çağrılarıyla saklanır; sonradan bakabilirsiniz.
- 🔍 **Tam geliştirici paneli:** giriş yapmış personel için yönetim çubuğunda `266 ms · 49q · ⚠ 1`, bir tık uzakta.
- 🩺 **Bir bakışta sunucu:** işlemci yükü, RAM, disk, PHP belleği ve çalışma süresi canlı; öneriler eşliğinde.
- 🧹 **Güvenli temizlik:** süresi dolmuş transient'ler, eski otomatik taslaklar, spam ve çöp yorumlar, tablo iyileştirme.
- ✅ **Tek Sistem Kontrolü:** tüm FluxWP paketleri buraya bildirir.
- 🤖 **Yapay zekâya hazır:** "site dün neden yavaştı?" sorusu Flux AI'de ve her MCP istemcisinde çalışır.

## Özellikler

### Geliştirici paneli
- Yönetim çubuğunda özet (süre, sorgu, uyarı) ve boyutlandırılabilir alt panel: sorgular (tekrarlar, bileşene göre, yavaş), PHP hataları, HTTP API çağrıları, loglar, şablon, istek, kancalar, zaman çizelgesi ve yetki kontrolleri.
- **Sayfayı ölç:** sitenin herhangi bir adresini ziyaretçi gibi (önbelleksiz) açar ve tüm ayrıntısıyla kaydeder.

### Kayıtlar ve özet
- Süzgeçli istek kaydı (zaman, işaret, tür, adres) ve "en yavaş" sıralaması; satıra tıklayınca o isteğin tüm paneli.
- Özet: son 1 saat, 24 saat ya da 7 gün için p95, ortalama ve en uzun süre, en yavaş adresler, eklentilere göre sorgu süresi, gruplu yavaş sorgular, PHP hataları ve başarısız dış istekler.
- "Autoload büyük", "cron çalışmıyor", "disk dolmak üzere", "OPcache kapalı" gibi öneriler.

### Sunucu ve site
- **Sunucu:** işletim sistemi, web sunucusu, PHP sınırları ve kapalı fonksiyonlar, uzantılar, OPcache, önbellekler, WordPress sabitleri ve etkin eklentiler. `/proc` ve PHP'den okunur; `shell_exec` ve dış servis yok.
- **Veritabanı:** sürüm, önemli ayarlar, durum, tablo boyutları ve temizlik bölümü (yalnız yönetici, onay sorar).
- **Autoload:** toplam boyut ve sahibiyle birlikte en büyük 40 seçenek. **Cron:** tüm zamanlanmış görevler, gecikenler ve cron'un son çalışması.
- **Özel giriş adresi:** wp-login.php yerine `/fluxadmin` gibi kendi adresiniz; eski adresler 404 döner (`/wp-login.php/x` ve benzeri yollar dahil), kilitlenirseniz wp-config sabitiyle kapanır.
- **PageSpeed ayarları:** kullanılmayan tema CSS'ini sayfaya göre kırpıp satır içine alma, CSS/JS sıkıştırma, head betiklerine defer, kullanılmayan theme.json yazı tiplerini çıkarma ve ilk ekran yazı tipini preload, viewport yakınlaştırma kilidini kaldırma, emoji betiğini kaldırma. Her biri aç/kapa; riskli olanlar kapalı başlar. Flux SEO site denetimi bunları tek tıkla önerir; GPU'da çalışmayan animasyonlar dosyasıyla listelenir.
- **Sistem Kontrolü:** tüm FluxWP paketlerinin kontrolleri ve tek tık düzeltmeleri (`flx_system_checks`, `flx_system_fixes`).
- Canlı kutular, p95, hatalı ve yavaş istekler ve ilk önerilerle Başlangıç widget'ı.

### Paylaşımlı sunucuda hafif
- Ziyaretçide yalnız ucuz kancalar çalışır (hata, HTTP çağrısı, süre). Sorgu listesi yalnız örneklenen isteklerde, "Sayfayı ölç"te ve paneli gören kullanıcının wp-admin'de aldığı imzalı çerezle (30 dk) toplanır. Giriş çerezi tek başına açmaz.
- İstek sonunda tek INSERT; eski kayıtlar ara sıra temizlenir. E-posta, telefon, IBAN, token ve gizli değerler kaydedilmeden önce maskelenir.

## Ekran görüntüleri

| Özet | İstek kayıtları |
|---|---|
| <img src="docs/images/overview-tr.jpg" alt="Özet" width="440"> | <img src="docs/images/records-tr.jpg" alt="İstek kayıtları" width="440"> |
| **Sayfada geliştirici paneli** | **Sistem Kontrolü** |
| <img src="docs/images/dev-panel-tr.jpg" alt="Sayfada geliştirici paneli" width="440"> | <img src="docs/images/system-check-tr.jpg" alt="Sistem Kontrolü" width="440"> |
| **Sunucu** | **Flux Admin ile koyu tema** |
| <img src="docs/images/server-tr.jpg" alt="Sunucu" width="440"> | <img src="docs/images/dark-tr.jpg" alt="Flux Admin ile koyu tema" width="440"> |
| **Mobil** |   |
| <img src="docs/images/mobile-tr.jpg" alt="Mobil" width="260"> |   |

## Kurulum

Gereksinimler: WordPress 6.4+, PHP 8.1+.

**Zip ile**

1. [flx-speed.zip](https://updater.fluxwp.com/v1/download/flx-speed/latest.zip) dosyasını indirin (hep en yeni sürüm; eskiler [Tüm sürümler](https://github.com/FluxWP/FluxWP/releases?q=flx-speed-v0&expanded=true) altında).
2. **Eklentiler › Yeni ekle › Eklenti yükle**, zip'i seçin, sonra **Etkinleştir**.

**FluxWP Panel ile** (sitelerimizde önerilen)

**FluxWP Panel › Paketler** tüm FluxWP paketlerini listeler; *Flux Speed* satırındaki **Kur**'a basın. Güncellemeler de buradan gelir.

**İlk adımlar**

1. Etkinleştirin; `wp_flxp_requests` tablosu kendiliğinden kurulur.
2. **Performans › Ayarlar** Hostinger'a uygun değerlerle gelir (%2 örnekleme, 1500 ms yavaş istek, 100 ms yavaş sorgu, 7 gün).
3. Personelin görmesi için Flux Roles'den **flxp_view** yetkisini verin. Yöneticide zaten var.

> ℹ️ Paylaşımlı sunucuda işlemci yükü ve RAM yalnız sitenize değil tüm makineye aittir. Eklentiyi tamamen kapatmak için `wp-config.php`'ye `define( 'FLXP_DISABLED', true );` ekleyin.

Ayrıntılı kurulum notları: [KURULUM.md](../../docs/flx-speed/KURULUM.md) · API başvurusu: [API.md](../../docs/flx-speed/API.md) · Sürüm notları: [CHANGELOG.md](CHANGELOG.md)

## Yapay zekâ asistanlarıyla kullanım (MCP)

Flux Speed, sitenin MCP sunucusuna (**Flux AI & MCP**) ve **Flux AI** sohbetine salt okunur araçlar ekler:

| Araç | Neyi yanıtlar |
|---|---|
| `flxp_summary`, `flxp_requests`, `flxp_request` | Özet, kayıtlı istekler ve tek bir isteğin tamamı |
| `flxp_slow_queries`, `flxp_php_errors`, `flxp_http_calls` | Gruplu yavaş sorgular, PHP hataları, dış HTTP istekleri |
| `flxp_environment`, `flxp_server`, `flxp_database`, `flxp_autoload`, `flxp_cron` | Sunucu, PHP, veritabanı, autoload boyutu ve zamanlanmış görevler |
| `flxp_profile_url` | Sitenin bir sayfasını tüm ayrıntısıyla ölçer |

Flux AI & MCP ile `system_fix` aracı `flxp_expired_transients` düzeltmesini de çalıştırabilir (süresi dolmuş geçici verileri siler).

Örnek istekler:
- *"Son 24 saatte site neden yavaştı?"*
- *"/bagis/ sayfasını ölç, en yavaş sorgu hangi eklentiden?"*
- *"Autoload'ı en çok hangi eklenti şişiriyor? Cron çalışıyor mu?"*

## Yol haritası

| | |
|---|---|
| ✅ | Geliştirici paneli ve istek kaydı |
| ✅ | Önerilerle sunucu, veritabanı, autoload ve cron ekranları |
| ✅ | Tüm FluxWP paketleri için ortak Sistem Kontrolü |
| ✅ | MCP ve Flux AI araçları |
| ⬜ | Panelde blok editörü istekleri |
| ⬜ | Multisite ağ paneli |
| ⬜ | Hata ya da yavaş istek oranı sıçrayınca e-posta uyarısı |

## Lisans

Flux Speed, [GNU Genel Kamu Lisansı v2 veya üzeri](https://www.gnu.org/licenses/gpl-2.0.html) ile yayınlanır.

FluxWP tarafından geliştirilmiştir.
