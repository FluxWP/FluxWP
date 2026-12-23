<div align="center">

[English](README.md) · **Türkçe**

# FluxWP

[![fluxwp.zip indir](https://img.shields.io/badge/%C4%B0ndir-fluxwp.zip-2ea44f?style=for-the-badge&logo=wordpress&logoColor=white)](https://updater.fluxwp.com/v1/download/fluxwp/latest.zip)<br>
[Tüm sürümler](https://github.com/FluxWP/FluxWP/releases?q=fluxwp-v0&expanded=true)

**Sade, hızlı bir WooCommerce block teması. Hero, header, footer ve ana sayfa block pattern ya da şablon parçası; ön ayarlar onu bambaşka bir siteye çevirebilir.**

![FluxWP](screenshot.jpg)

</div>

## İçinde ne var

- Sade mağaza düzeni: sayfa menüsü, arama, hesap ve sepetli header; hero; özellik kartları; son ürünler; blog yazıları; mağaza linkli footer.
- Birkaç nötr demo öğesi (dört ürün, hoş geldiniz yazısı, Hakkımızda ve İletişim sayfaları): **Tema Ayarları › Ön ayarlar**'dan *FluxWP: demo mağaza* ön ayarıyla eklenir.
- **Görünüm › Tema Ayarları**'nda site türü: *Mağaza* (varsayılan) ya da *Bağış* (sepet ve hesap metinleri bağışa döner).
- `#wc-shop`, `#wc-cart`, `#wc-checkout`, `#wc-account` link yer tutucuları WooCommerce sayfalarına çözülür.
- `[products]` kısa kodu şablon ve desenlerin içinde de çalışır.
- Karanlık mod, çerez bandı, sistem kontrolü, Türkçe ve İngilizce.

## Yakında sayfası

**Görünüm › Tema Ayarları › Site görünürlüğü › Yakında: tüm site** seçeneği; genel sayfalarda, aramada, bulunamayan adreslerde ve akışlarda site logolu bekleme sayfası gösterir. Yöneticiler ve mağaza yöneticileri çalışmaya devam eder; giriş yapmış müşteriler sayfaları göremez. Başlık, mesaj ve isteğe bağlı herkese açık iletişim e-postası panelden değişir. Boş metinler Türkçe/İngilizce çevirileri kullanır. Logo, renkler ve koyu mod siteyi izler; yanıt HTTP 503, Retry-After, noindex ve no-store başlıkları taşır.

**Yayında / WooCommerce ayarını izle** seçeneği tema engelini kaldırır. WooCommerce'in *yalnızca mağaza sayfaları* seçeneği diğer sayfaları açık bırakır; kısıtlanan sayfalar ortak tasarımı kullanır, özel ön izleme bağlantıları çalışır. Yönetim, giriş, REST/AJAX ve ödeme bildirimleri normal çalışır. Bu özellik ön yüz bekleme sayfasıdır; özel dosya saklama veya erişim yetkilendirmesinin yerine geçmez. Görünürlük ve metin kaydedilince desteklenen sayfa önbellekleri temizlenir.

## Üst bölüm, alt bölüm ve bölümlü sayfalar

Flux Blocks 0.6 ve sonrasıyla **Site Düzenleyici › Desenler › Üst bölüm / Alt bölüm** altında hazır düzenler vardır: üst bölüm *klasik*, *logo ortada*, *iletişim şeridi ve menü*, *saydam*; alt bölüm *sütunlar*, *sade*, *geniş*. Yazılar ve iletişim bilgileri kurum profilinden, menüler WordPress'ten gelir. Siz değiştirmedikçe site kendi üst ve alt bölümünü korur; Flux Blocks kapalıysa temanınkiler gösterilir. Saydam üst bölüm, ilk bölümün üstüne yalnız yazıları okunabiliyorsa gelir.

`flx/section` bloklarından kurulan sayfa tam genişlik şablonuyla açılır ve her zaman tek H1 taşır.

## Renkler, stiller ve betikler

- Kurum profilindeki renkler, en az 4,5:1 kontrastla site paletine dönüşür. **Stiller**'de elle seçilen her şey önceliklidir. `flx_brand_palette` filtresiyle kapatılır.
- CSS `assets/css/parts/*.css`, JS `assets/js/*.js` içinde yazılır; sayfaların yüklediği dosyaları `python3 tools/css.py` üretir (denetim için `--check`). Sayfaya `base` ve sınıf adları HTML'inde geçen parçalar gelir. Kurallar `tools/css.py` ve `inc/assets.php` başında yazılıdır.
- `tools/tests/theme`, bir değişikliğin önce ve sonra görünüşünü karşılaştırır.

## Ön ayarlar

[FluxWP Panel](../../plugins/flx-setup/README.tr.md) etkinken **Görünüm › Tema Ayarları › Ön ayarlar** bir ön ayar (`flx-preset/1`) uygular: kurum profili, ayarlar, şablonlar, header, footer, desenler, sayfalar, ürünler ve menüler. Ön ayar tüm siteyi yeniden kurabilir; örneğin [FluxWP Extras](https://github.com/FluxWP/wp-extras) ön ayarları bu temayı dernek sitesine çevirir. Ön ayar güncellemeleri elle yaptığınız değişikliklerin üzerine yazmaz.

Ön ayar eklentileri için filtreler: `flx_presets`, `flx_img_dirs`, `flx_i18n_domains`, `flx_logo_files`, `flx_search_placeholder`, `flx_search_chips`, `flx_account_cta`, `flx_wc_hero`, `flx_wc_icons`, `flx_wc_endpoint_meta`, `flx_phone_nudge_text`, `flx_phone_hint_text`, `flx_tasi_sources`.

## Başka bir FluxWP temasından geçiş

Tema değişince Site Editor'de kaydedilmiş şablonlar, şablon parçaları, global stiller, tema ayarları ve özel CSS eski temadan kopyalanır (`flx_tasi_sources`). Var olan kayıtlar korunur. **Tema Ayarları › Eski temadan taşı** düğmesi tekrar çalıştırır.

## Gereksinimler

WordPress 6.6+, PHP 8.1+, WooCommerce, FluxWP Panel (kurulum sihirbazı temayla birlikte kurar).

Desen ve haber açıklaması Tema Ayarları veya preset `flx_ayarlar.decoration_pattern` (`dots`, `leaves`, `none`) ve `news_intro` alanlarından yönetilir. Varsayılan desen sade noktalardır.
