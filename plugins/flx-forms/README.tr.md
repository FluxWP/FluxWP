<div align="center">

[English](README.md) · **Türkçe**

<img src="docs/logo.svg" alt="Flux Forms logosu" width="120">

# Flux Forms

**Sitenize benzeyen, ödeme ve otomasyonları içinde sürükle-bırak formlar.**<br>
Flux Forms, Easy Form Builder'ın tüm özellikleri açık ve dışarıya hiçbir şey göndermeyen fork'udur. 50'den fazla alan türüyle iletişim, anket, destek ve fidan bağışı formları kurun, ödeme alın, yanıtları Dashboard'da izleyin; bağış ödenince otomasyonlar sertifikayı oluşturup göndersin.

[![flx-forms.zip indir](https://img.shields.io/badge/%C4%B0ndir-flx--forms.zip-2ea44f?style=for-the-badge&logo=wordpress&logoColor=white)](https://updater.fluxwp.com/v1/download/flx-forms/latest.zip)<br>
[Tüm sürümler](https://github.com/FluxWP/FluxWP/releases?q=flx-forms-v2&expanded=true)

[![WordPress 6.5+](https://img.shields.io/badge/WordPress-6.5%2B-21759b?logo=wordpress&logoColor=white)](https://wordpress.org)
[![PHP 8.1+](https://img.shields.io/badge/PHP-8.1%2B-777bb4?logo=php&logoColor=white)](https://www.php.net)
[![GPL v2+](https://img.shields.io/badge/lisans-GPL--2.0--or--later-blue)](https://www.gnu.org/licenses/gpl-2.0.html)
![Fork](https://img.shields.io/badge/fork-Easy%20Form%20Builder%204.2-2fbf8f)
![Telemetri yok](https://img.shields.io/badge/telemetri-yok-333)
![Arayüz](https://img.shields.io/badge/arayüz-Türkçe%20%7C%20English-e30a17)

[Özellikler](#özellikler) · [Ekran görüntüleri](#ekran-görüntüleri) · [Kurulum](#kurulum) · [Geliştiriciler için](#geliştiriciler-için) · [Yol haritası](#yol-haritası)

<img src="docs/demo-tr.gif" alt="Flux Forms turu: yanıt ve dönüşümlü Dashboard, fidan bağışı formunun yanıtları, sürükle-bırak builder, sertifika otomasyonu ve sitedeki form" width="900">

</div>

---

## Neden Flux Forms?

Form eklentileri genelde işe yarayan kısımları (ödeme, koşullu mantık, dosya yükleme) lisansa bağlar ve bunu kontrol etmek için dışarıya bağlanır. Bize tamamen bizim olan, paylaşımlı sunucuda çalışan ve bağış ve sertifika paketlerimizle birlikte çalışan bir form gerekiyordu. Flux Forms bu:

- 🔓 **Her şey açık.** Lisans kontrolü, uzaktan eklenti indirme ve telemetri yok; koşullu mantık ve çevrimdışı ülke/il listeleri yeniden yazıldı.
- 🎨 **Siteye benzer.** Formlar temanın renklerini, yazı tiplerini ve koyu modunu kendiliğinden kullanır; builder formu sitede görüneceği gibi gösterir.
- 📈 **Neyin işe yaradığını görün.** Form başına yanıt, görüntülenme, dönüşüm oranı ve ödeme; önceki dönemle karşılaştırmalı.
- 🌱 **Bağıştan sertifikaya, kendiliğinden.** Ödenen fidan bağışı sertifikayı oluşturur (Flux Certificates), WhatsApp ve e-postayla gönderir ve teşekkür ekranında gösterir.
- 🔐 **Sağlamlaştırıldı:** aslının üstüne stored XSS, takip kodu IDOR, yükleme klasörü ve IP tespiti düzeltmeleri. Yönetici e-posta bağlantıları 128 bit anahtar kullanır; daha önce gönderilmiş anahtarlar çalışmaya devam eder.

## Özellikler

### Builder
- 50'den fazla eleman: metin, ad, e-posta, ülke seçicili telefon, sayı, tarih, dosya ve sürükle-bırak yükleme, adres ve ülke/il/ilçe listeleri, haritadan konum seçici (OpenStreetMap), imza, puanlama, NPS, görsel seçici, şartlar (KVKK), ödeme seçenekleri, tutar ve toplam alanları, ses/video/ekran kaydı ve dahası.
- Aramalı ve kategorili eleman paneli, alana tıklayınca açılan ayar paneli, son adım başlığı değiştirilebilen çok adımlı formlar.
- **Koşullu mantık:** alan/adım göster-gizle, zorunlu yap, devre dışı bırak, gönderimi engelle; kurallar sunucuda da uygulanır.
- Hazır şablonlar: İletişim, Destek, Anket, Ödeme, **Fidan Bağışı**, çok adımlı iletişim, müşteri geri bildirimi, giriş ve kayıt.

### Yanıtlar
- Tüm formlar ve kısa kodları `[EMS_Form_Builder id=3]` Panel'de; Elementor ve WPBakery widget'ları. `heading=2` form başlığının seviyesini belirler; aynı form bir sayfada birden çok kez durabilir.
- Okunmamış işaretli yanıt listesi; ödeme bilgisi ve toplamla yanıt ayrıntısı, takip kodu, yanıtlama ve CSV.
- Flux Mail etkinse e-postalar onun ortak tasarımıyla gider (**İletişim › E-postalar**'da düzenlenebilir şablonlar).

### Dashboard
- Yanıt, okunmamış, form görüntülenmesi, dönüşüm oranı ve alınan ödeme; her biri önceki dönemle karşılaştırmalı.
- Günlük yanıt grafiği, ödeme durumu, forma göre yanıtlar, gün-saat ısı haritası ve son yanıtlar; form ve döneme göre süzgeç, CSV.

### Ödeme ve otomasyonlar
- Flux Donate varsa **Öde** adımı seçilen tutarı WooCommerce ödeme sayfasına taşır (kart, havale, aylık bağış); yoksa sipariş WooCommerce ödeme sayfasında ödenir (her ödeme yöntemi, sunucuda tutar doğrulama). Ödeme almayan formlar için bir şey gerekmez.
- **Otomasyonlar:** form gönderilince ya da ödeme tamamlanınca *Sertifika oluştur*, *Sertifika gönder*, *Teşekkür ekranında göster*, *E-posta gönder*, *Webhook* gibi adımlar çalışır. Hazır "Fidan bağışı → Sertifika" akışı tek tıkla kurulur.

## Ekran görüntüleri

| Dashboard | Sürükle-bırak builder |
|---|---|
| <img src="docs/images/dashboard-tr.jpg" alt="Dashboard" width="440"> | <img src="docs/images/builder-tr.jpg" alt="Sürükle-bırak builder" width="440"> |
| **Yanıtlar** | **Otomasyonlar** |
| <img src="docs/images/responses-tr.jpg" alt="Yanıtlar" width="440"> | <img src="docs/images/automations-tr.jpg" alt="Otomasyonlar" width="440"> |
| **Form şablonları** | **Sitedeki form** |
| <img src="docs/images/templates-tr.jpg" alt="Form şablonları" width="440"> | <img src="docs/images/public-tr.jpg" alt="Sitedeki form" width="440"> |
| **Flux Admin ile koyu tema** | **Mobil: Dashboard** |
| <img src="docs/images/dark-tr.jpg" alt="Flux Admin ile koyu tema" width="440"> | <img src="docs/images/mobile-tr.jpg" alt="Mobil: Dashboard" width="260"> |
| **Mobil: form** |   |
| <img src="docs/images/mobile-public-tr.jpg" alt="Mobil: form" width="260"> |   |

## Kurulum

Gereksinimler: WordPress 6.5+, PHP 8.1+.

**Zip ile**

1. [flx-forms.zip](https://updater.fluxwp.com/v1/download/flx-forms/latest.zip) dosyasını indirin (hep en yeni sürüm; eskiler [Tüm sürümler](https://github.com/FluxWP/FluxWP/releases?q=flx-forms-v2&expanded=true) altında).
2. **Eklentiler › Yeni ekle › Eklenti yükle**, zip'i seçin, sonra **Etkinleştir**.

**FluxWP Panel ile** (sitelerimizde önerilen)

**FluxWP Panel › Paketler** tüm FluxWP paketlerini listeler; *Flux Forms* satırındaki **Kur**'a basın. Güncellemeler de buradan gelir.

**İlk adımlar**

1. Orijinal Easy Form Builder kuruluysa Flux Forms'u etkinleştirmeden önce onu **devre dışı bırakın (silmeyin)**: ikisi aynı tabloları kullanır, formlar ve yanıtlar olduğu gibi gelir.
2. **Formlar › Oluştur**: bir şablon seçin, düzenleyin ve **Kaydet**'e basın.
3. **Formlar › Panel**'deki kısa kodu bir sayfaya *Kısa kod* bloğuyla ekleyin.
4. Bağış için: **Formlar › Otomasyonlar › Varsayılan akışı oluştur** fidan bağışı formunu Flux Certificates'ya bağlar.

> ℹ️ Arayüz site diline uyar: Türkçe sitede Türkçe, diğerlerinde İngilizce.

Ayrıntılı kurulum notları: [KURULUM.md](../../docs/form-builder/KURULUM.md)

## Geliştiriciler için

- Tema stili `add_filter( 'flxf_theme_style', '__return_false' )` ile kapatılır; eski builder görünümü `flxf_builder_skin` ile.
- Dış ödeme (Flux Donate kullanır): `do_action( 'flxf_external_payment', $ctx )` bir yanıtın "ödeme tamamlandı" akışlarını takip kodu başına bir kez çalıştırır; `flxf_automations_form_issues_certificate( $form_id )` çift sertifikayı önler.
- Fidan fiyatı: `flxf_sapling_unit_price` filtresi (varsayılan 150 ₺; Flux Donate kuruluysa onun fiyatı geçerli).
- Ödeme sağlayıcısı rehberi: [docs/PAYMENT-PROVIDERS.md](docs/PAYMENT-PROVIDERS.md).

## Yol haritası

| | |
|---|---|
| ✅ | Tüm özellikleri açık, telemetrisiz Easy Form Builder fork'u |
| ✅ | Temaya uyan formlar ve yeni builder görünümü |
| ✅ | Görüntülenme, dönüşüm ve ödemeli Dashboard |
| ✅ | Flux Certificates ile otomasyonlar |
| ✅ | Flux Donate ile WooCommerce üzerinden ödeme |
| ⬜ | Uzun çok adımlı formlarda taslak kaydetme |
| ⬜ | reCAPTCHA'sız spam puanlama |

## Lisans

Flux Forms, [GNU Genel Kamu Lisansı v2 veya üzeri](https://www.gnu.org/licenses/gpl-2.0.html) ile yayınlanır.

Flux Forms, [WhiteStudio](https://whitestudio.team)'nun **Easy Form Builder 4.2.0** eklentisinin fork'udur (GPL v2+); orijinal telif ve lisans bildirimleri korunmuştur. Üçüncü taraf: Leaflet (BSD-2), Leaflet.FullScreen (MIT), country-state-city verisi (GPL-3.0).

FluxWP tarafından geliştirilmiştir.
