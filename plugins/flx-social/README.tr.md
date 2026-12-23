<div align="center">

[English](README.md) · **Türkçe**

<img src="docs/logo.svg" alt="Flux Social logosu" width="120">

# Flux Social

**Sosyal medya gönderilerini WordPress'ten planlayın, onaylayın, paylaşın.**<br>
Flux Social sitenin içinde çalışan bir sosyal medya planlayıcıdır: Facebook, Instagram, YouTube, X, LinkedIn, TikTok, Pinterest, Google İşletme ve WhatsApp hesaplarını bağlayın; bir kez yazıp hesap başına ayrı metin verin, takvimde zamanlayın, gönderileri onaydan geçirin, paylaşım, etkileşim ve takipçileri tek panoda görün. Mixpost ya da Postiz sunucusu gerekmez.

[![flx-social.zip indir](https://img.shields.io/badge/%C4%B0ndir-flx--social.zip-2ea44f?style=for-the-badge&logo=wordpress&logoColor=white)](https://updater.fluxwp.com/v1/download/flx-social/latest.zip)<br>
[Tüm sürümler](https://github.com/FluxWP/FluxWP/releases?q=flx-social-v3&expanded=true)

[![WordPress 6.5+](https://img.shields.io/badge/WordPress-6.5%2B-21759b?logo=wordpress&logoColor=white)](https://wordpress.org)
[![PHP 8.1+](https://img.shields.io/badge/PHP-8.1%2B-777bb4?logo=php&logoColor=white)](https://www.php.net)
[![GPL v2+](https://img.shields.io/badge/lisans-GPL--2.0--or--later-blue)](https://www.gnu.org/licenses/gpl-2.0.html)
![Ağlar](https://img.shields.io/badge/ağ-9-1877f2)
![MCP](https://img.shields.io/badge/yapay%20zekâ-MCP%20araçları-7d64ff)
![Mixpost esinli](https://img.shields.io/badge/esin-Mixpost%20(MIT)-lightgrey)
![Arayüz](https://img.shields.io/badge/arayüz-Türkçe%20%7C%20English-e30a17)

[Özellikler](#özellikler) · [Ekran görüntüleri](#ekran-görüntüleri) · [Kurulum](#kurulum) · [Yapay zekâ asistanlarıyla kullanım (MCP)](#yapay-zekâ-asistanlarıyla-kullanım-mcp) · [Yol haritası](#yol-haritası)

<img src="docs/demo-tr.gif" alt="Flux Social turu: günlük paylaşım, ağlar ve takipçili pano, gönderi listesi, canlı önizlemeli düzenleyicide bir gönderi, takvim ve bağlı hesaplar" width="900">

</div>

---

## Neden Flux Social?

Mixpost ve Postiz gibi kendi sunucunuzda çalışan planlayıcılar ayrı sunucu, Redis ve kuyruk işçisi ister; paylaşımlı hostingde bunlar yok. Hazır servisler derneğin hesaplarını ve taslaklarını başkasının aracına koyar, kişi başı ücret alır. Flux Social işe yarayan kısmı WordPress içinde yapar:

- 🗓️ **Tek düzenleyici, her ağ.** Hesap başına değiştirilebilen ortak metin, karakter sayaçları, medya kuralları ve her ağ için canlı önizleme.
- ✅ **Onay hazır.** Gönüllüler hazırlar, yönetici onaylar; yetkiler Flux Roles'den gelir.
- 📊 **Rakamlar tek yerde.** Ağ başına günlük paylaşım, etkileşim, görüntülenme, takipçi artışı ve en iyi gönderiler.
- ⏱️ **Paylaşımlı hostingde çalışır.** Dış tetikleme adresi (cron-job.org) ya da açık panel zamanlanmış gönderileri yollar; işçi gerekmez.
- 🤖 **Yazdığınız yerde AI.** Flux AI metni yazmaya ve ağlara uyarlamaya yardım eder; asistanlar MCP ile gönderi planlar.

## Özellikler

### Yazma ve zamanlama
- **Yeni gönderi:** hesapları seçin, ortak metin ya da hesap başına ayrı metin yazın; ortam kütüphanesinden ya da Flux Studio'dan görsel veya video ekleyin; imza, etiket, bağlantılara UTM.
- Ağ başına canlı önizleme, paylaşmadan önce karakter ve medya sınırı kontrolü, **AI ile yaz** ve **Ağlara uyarla** (Flux AI).
- Taslak kaydet, onaya gönder, zamanla, şimdi paylaş; gönderiyi N gün sonra yeniden paylaş.
- **Takvim:** ay ve liste görünümü, sürükle-bırak ile taşıma, hesaba göre süzme.

### Ekip ve onay
- **Onay bekleyenler** listesi: paylaşma yetkisi olmayanların gönderileri onaylayanı bekler.
- Flux Roles üzerinden `flxsm_post`, `flxsm_publish`, `flxsm_manage` yetkileri; gönderi listesinde *Yalnız benimkiler* süzgeci.

### Pano ve hesaplar
- 7, 30 ya da 90 günlük **Pano**: paylaşım, etkileşim, görüntülenme, takipçi, zamanlanmış, hata; ağ başına günlük paylaşım, ağ tablosu, takipçi eğrileri, en iyi gönderiler, yaklaşan gönderiler.
- **Hesaplar:** Facebook sayfaları, Instagram (Facebook sayfalı ya da sayfasız), YouTube, X, LinkedIn, TikTok, Pinterest, Google İşletme Profili, WhatsApp durum ve grupları (Flux Mail ya da Flux Chat üzerinden).
- API izin veriyorsa paylaşılmış gönderiyi ağda düzenleme ya da silme; metrikler günde bir çekilir.

### Ayarlar
- Ağ başına uygulama anahtarları (şifreli), X katmanı ve aylık sınır, sitede yazı yayınlanınca otomatik paylaşım, dış tetikleme adresi, günlük.

## Ekran görüntüleri

| Pano | Gönderiler |
|---|---|
| <img src="docs/images/dashboard-tr.jpg" alt="Pano" width="440"> | <img src="docs/images/posts-tr.jpg" alt="Gönderiler" width="440"> |
| **Canlı önizlemeli düzenleyici** | **Takvim** |
| <img src="docs/images/compose-tr.jpg" alt="Canlı önizlemeli düzenleyici" width="440"> | <img src="docs/images/calendar-tr.jpg" alt="Takvim" width="440"> |
| **Onay bekleyenler** | **Bağlı hesaplar** |
| <img src="docs/images/approvals-tr.jpg" alt="Onay bekleyenler" width="440"> | <img src="docs/images/accounts-tr.jpg" alt="Bağlı hesaplar" width="440"> |
| **Ayarlar ve dış tetikleme** | **Koyu tema** |
| <img src="docs/images/settings-tr.jpg" alt="Ayarlar ve dış tetikleme" width="440"> | <img src="docs/images/dark-tr.jpg" alt="Koyu tema" width="440"> |
| **Mobil: pano** | **Mobil: gönderiler** |
| <img src="docs/images/mobile-tr.jpg" alt="Mobil: pano" width="260"> | <img src="docs/images/mobile-posts-tr.jpg" alt="Mobil: gönderiler" width="260"> |

## Kurulum

Gereksinimler: WordPress 6.5+, PHP 8.1+. PHP sodium ve HTTPS. Bağlayacağınız her ağ için bir geliştirici uygulaması (Meta, Google, X, LinkedIn, TikTok, Pinterest). İsteğe bağlı: Flux AI (yazım yardımı), Flux Studio (görsel), Flux Mail ya da Flux Chat (WhatsApp), Flux Roles (yetkiler).

**Zip ile**

1. [flx-social.zip](https://updater.fluxwp.com/v1/download/flx-social/latest.zip) dosyasını indirin (hep en yeni sürüm; eskiler [Tüm sürümler](https://github.com/FluxWP/FluxWP/releases?q=flx-social-v3&expanded=true) altında).
2. **Eklentiler › Yeni ekle › Eklenti yükle**, zip'i seçin, sonra **Etkinleştir**.

**FluxWP Panel ile** (sitelerimizde önerilen)

**FluxWP Panel › Paketler** tüm FluxWP paketlerini listeler; *Flux Social* satırındaki **Kur**'a basın. Güncellemeler de buradan gelir.

**İlk adımlar**

1. Flux Social'i etkinleştirin; menüde **Sosyal Medya** çıkar.
2. **Ayarlar › Genel**: dış tetikleme adresini kopyalayıp cron-job.org'a dakikada bir ekleyin.
3. **Ayarlar › Uygulamalar**: her ağın anahtarlarını girin, ekrandaki yönlendirme adresini geliştirici uygulamasına ekleyin.
4. **Hesaplar › Hesap bağla**, ağı seçin, izin verin, sayfayı ya da kanalı seçin.
5. **Yeni gönderi**, hesapları seçin, yazın, **Zamanla**.

> ⚠️ Gerçek ağ API'leri her ağın geliştirici uygulamasını, bazen de inceleme onayını ister (LinkedIn şirket sayfası, TikTok doğrudan paylaşım, Google İşletme). X Free'de yazma sınırı düşük, metrik yok. Flux Social'in veri modeli [Mixpost](https://github.com/inovector/mixpost)'tan (MIT) esinlenmiştir; kod WordPress için baştan yazıldı, bkz. [NOTICE.md](NOTICE.md).

Ayrıntılı kurulum notları: [KURULUM.md](../../docs/sosyal-medya/KURULUM.md) · API başvurusu: [API.md](../../docs/sosyal-medya/API.md) · Sürüm notları: [CHANGELOG.md](CHANGELOG.md)

## Yapay zekâ asistanlarıyla kullanım (MCP)

Flux Social sitenin MCP sunucusuna (**Flux SEO**) ve **Flux AI** sohbetine araçlar ekler:

- `flxsm_accounts`, `flxsm_posts`, `flxsm_post_get`, `flxsm_stats`, `flxsm_time`
- `flxsm_post_create`, `flxsm_post_update`, `flxsm_post_delete`, `flxsm_remote_edit`, `flxsm_ai_write`

> "11 Kasım için Instagram ve Facebook'a bir gönderi yaz, saat 10:00'a zamanla." · "Bu ay en çok etkileşim alan gönderi hangisi?"

Asistanın hazırladığı gönderiler de insanlarla aynı onay kurallarına uyar.

## Yol haritası

| | |
|---|---|
| ✅ | Hesap başına metinli ve canlı önizlemeli düzenleyici |
| ✅ | Takvim, onay ve pano |
| ✅ | WhatsApp durum dahil dokuz ağ |
| ✅ | Flux AI yazım yardımı ve MCP araçları |
| ⬜ | Yorum ve mesaj gelen kutusu |
| ⬜ | En iyi paylaşım saati önerisi |
| ⬜ | İlk yorum ve hikâye zamanlama |

## Lisans

Flux Social, [GNU Genel Kamu Lisansı v2 veya üzeri](https://www.gnu.org/licenses/gpl-2.0.html) ile yayınlanır.

FluxWP tarafından geliştirilmiştir.
