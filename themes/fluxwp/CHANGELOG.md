# Değişiklikler

## 3.0.0

- Sürüm numarası 3.0.0 oldu: bütün FluxWP eklentileri artık aynı numaradan devam ediyor. Ayarlar ve veriler aynen kalır.

## 0.11.1

- Tema Ayarları ekranı panelin ortak ReUI bileşenleriyle yeniden derlendi; sitenin görünüşü değişmez.

## 0.11.0

- **Sayfa yalnız kullandığı stili ve betiği yükler.** Tek 172 KB'lık stil dosyası 24 parçaya ayrıldı; her sayfada ortak parça (40 KB) ve o sayfada geçen parçalar gelir. Arama, giriş ve sepet pencerelerinin stili ilk dokunuşta ya da boş anda yüklenir. Kaydırıcı kitaplığı yalnız eski slayt bloğu olan sayfada kalır. Sayfaların görünüşü değişmez (`tools/tests/theme`: önce ve sonra karşılaştırması).
- **Üst ve alt bölüm için hazır düzenler** (Flux Blocks 0.6.0 ile): üst bölüm klasik, logo ortada, iletişim şeritli ve saydam; alt bölüm sütunlu, sade ve geniş. Site Düzenleyici › Desenler'den seçilir, bilgiler kurum profilinden ve WordPress menüsünden gelir. Telefonda menünün kapatma düğmesi başparmağın altındadır. Hiçbir sitenin üst ve alt bölümü kendiliğinden değişmez; Flux Blocks kapatılırsa temanın kendi üst ve alt bölümü gösterilir.
- **Saydam üst bölüm** yalnız yazıları okunabiliyorsa ilk bölümün üstüne gelir (koyu resim ya da yeterli kontrastlı zemin); yoksa kendi zeminini korur.
- **Bölümlerden kurulan sayfalar** tam genişlik şablonuyla açılır, başlık iki kez yazılmaz ve sayfada her zaman tek H1 olur.
- **Bölümlerden kurulan ana sayfa:** ana sayfa olarak seçilen sayfada bölüm varsa o sayfanın içeriği gösterilir. Ana sayfası boş ya da bölümsüz olan sitelerde görünüm aynı kalır; sitede kaydedilmiş ana sayfa şablonuna dokunulmaz.
- Eski içeriğin altına ya da üstüne eklenen renkli bölüm içeriğe yapışmaz; sayfanın başlığı da yerinde kalır.
- **Üç hazır başlangıç** (Ön ayarlar ekranında): işletme, dernek ve mağaza. Sayfaları bölümlerden kurulur, örnek görselleri temayla gelir; mağaza başlangıcı ürünleri fiyatıyla gösterir (WooCommerce kapalıyken bu bölüm görünmez). Eski örnek logolar (`preset/assets`) temadan kalktı.
- Ön ayarlar ekranında tema ayarlarının adı ve açıklaması kullanıcının dilinde (on dil). AI ve ön ayar yazarı için olan İngilizce açıklama `note` alanında durur.
- **Marka renkleri:** kurum profilinde renk varsa site paleti ondan üretilir; bütün yazı ve düğme renkleri en az 4,5:1 kontrastla. Düzenleyicide elle seçilmiş renk ya da stil varsa dokunulmaz. **Güncellenen site yeniden boyanmaz:** profilde önceden duran renkler, siz birini değiştirene kadar görünüşü değiştirmez. Kapatmak için: `add_filter( 'flx_brand_palette', '__return_false' )`.
- **Çerez tercihleri** bağlantısı alt bölüm düzenlerinde, yasal bağlantıların yanında: ziyaretçi kararını istediği an değiştirir (çerez bildirimi açıkken görünür).
- Bölümlerden kurulan çerez sayfası tercihlere metninin içinden bağlanıyorsa başlığın üstüne ayrıca düğme eklenmez.
- Tablet ve telefondaki menü düğmesinin yazısı ziyaretçinin dilinde (önceden her dilde "Menü").
- Menüsü olmayan sitede sayfa listesi geçerli HTML ile, menünün kendi ögeleri olarak basılır; ekran okuyucular boş liste okumaz.
- Yazı tipi gelene kadar kullanılan yedek yazı aynı ölçüde: yazılar yerinden oynamaz.
- Bağış ve çerez politikası sayfalarının adresi önbellekte durur, sayfa değişince ya da silinince yenilenir.
- Yeni metinler on dilde (`tools/strings.json`).

## 0.10.12

- Tema Ayarları'nda Ön ayarlar, Kurum profili, Geçmiş ve Dışa / içe aktar artık aynı ekranın sekmeleri: geçiş anında, sayfa yenilenmez, yazdıklarınız kaybolmaz (FluxWP Panel 1.10.0 gerekir). Panel yoksa sekmeler görünmez.
- Tema Ayarları ve Sistem Kontrolü ortak bileşenlere geçti; koyu görünüm ve telefon düzeni düzeldi. Kaydedilmemiş değişiklik varken sayfadan çıkarken uyarır.

## 0.10.11

- Kayıt formundaki telefon alanı varsayılan ülkesini ziyaretçinin dilinden alır (Türkçe sayfada TR +90, İngilizcede ABD); önceden WooCommerce mağaza ülkesi (ABD) Türkçe sayfada da +1 açıyordu.

## 0.10.10

- Tarayıcıya gönderilen statik dosyalar artık ortak /assets/ dizininde içerik değişene kadar sabit kalan adlarla yayımlanır. Eski dosya adreslerini kullanan sayfa ve CDN önbelleklerini güncellemeden sonra temizleyin.

## 0.10.9
- **Güncelleme sırasında ekran çökmez** (Ahmet): site bakımdayken (eklenti güncellemesi) GraphQL'in 503 cevabı artık veri sanılmıyor; ekran "Bu ekran yüklenemedi" diye komple düşmüyor. Okuma ~2,5 dakika kendiliğinden tekrar denenir; bu sırada ekranın üstünde "Site şu an yanıt vermiyor, yeniden deneniyor…" çubuğu görünür, ekran kullanılabilir kalır. Denemeler biterse çubukta "Tekrar dene" düğmesi olur ve arka planda 20 sn'de bir denenmeye devam eder.
- Bir ekran yine de hata verirse "Tekrar dene" ile sayfayı yenilemeden yeniden açılır; site bakımdan çıkınca kendiliğinden geri gelir.

## 0.10.8
- WordPress 7.2 ile test edildi. 7.2'nin yeni yazı gölgesi (text shadow) özelliği için tema gölgeleri: Hafif, Fotoğraf üstü, Belirgin (paragraf ve başlık bloklarında Tipografi › Gölge).

## 0.10.7
- Kısa sayfalarda (404, boş arama sonucu, az içerikli sayfalar) ana alan en az ekran eksi header yüksekliği kadar; footer ekranın altında kalır. Tüm şablonlarda ortak kural, sayfa bazlı yama yok.

## 0.10.6
- Yönetim ekranları için dil katalogları güncellendi.


## 0.10.5
- Mobil menü katmanı sitenin kendi markasını gösterir: üstteki logo kurum profilinden (koyu modda açık renk logo), logo yoksa site adı; alttaki slogan kurum profilindeki slogan, boşsa gösterilmez. Önceden tüm sitelerde sabit Yeşil Türkiye logosu ve sloganı vardı. Ön ayar `flx_menu_brand` filtresiyle değiştirebilir.
- Menü kartlarının simgesi varsayılanda site renginde sade nokta; "Yapraklar" süslemesinde eskisi gibi yaprak.
- Koyu modda header logosunu tema içindeki olmayan bir dosyayla değiştiren eski kural kaldırıldı (logo zaten `<picture>` ile açık renk sürüme geçiyor).

## 0.10.4
- Uyarı rozetlerinin (sekme güncelleme sayacı, yavaş istek işareti) içindeki yazı beyaz; koyu modda rozet zemini daha koyu amber. Ortak modül paketi yenilendi.

## 0.10.3
- Kayıt formu kısaldı: altındaki uzun "Kişisel verileriniz…" paragrafı yerine tek satır zorunlu onay kutusu ("Kullanım şartlarını ve gizlilik ilkesini okudum, kabul ediyorum", sayfalar varsa bağlantılı). İşaretlenmeden kayıt olmaz; ödeme sayfasındaki hesap oluşturma etkilenmez.
- Telefon alanı ortak telefon bileşeniyle (bayraklı ülke seçici, ülke arama, ✓/✗ doğrulama); numara E.164 kaydedilir. Altındaki açıklama satırı kaldırıldı.
- Giriş ve Kayıt sekmeleri aynı boyda: sekme değişince pencere zıplamaz. Kart düzeninde pencere biraz genişledi (560 px).
- Google butonu koyu modda beyaz şerit çizmez.

## 0.10.2
- Panel yüzeyleri (düğme, etiket, kenarlık) krem yerine nötr gri; ortak modül paketi yenilendi.

## 0.10.1
- "Google ile giriş yap" (Site Kit) butonu Kayıt Ol sekmesinde de çıkar ("Google ile kaydol" metniyle). Giriş formunda buton yoksa (Site Kit bağlı değilse) kayıtta da çıkmaz.
- Google ile giriş sürerken formun üstünde bilgi kartı ve İptal butonu: Google penceresi açıkken "hesabınızı seçin (açılmadıysa açılır pencerelere izin verin)", giriş sunucuya gidince "Google ile giriş yapılıyor, hesabınız yoksa oluşturuluyor", 25 sn'de sonuç gelmezse "uzun sürüyor". İptal isteği durdurur, forma geri döner.

## 0.10.0
- Giriş penceresi tasarımı seçilebilir (Tema Ayarları › Giriş penceresi; ön ayarda `flx_ayarlar.auth_*`):
  - **Kart** (varsayılan): üstte başlık ve isteğe bağlı kısa metin, istenirse header logosu; Google butonu formun üstünde, altında "veya e-posta ile" ayracı.
  - **Resimli panel**: solda fotoğraf, üstünde etiket, başlık ve metin; sağda form (Google altta). Telefonda resim formun üstünde ince bir şerit olur. Resim srcset ile büyük boydan gelir (retina'da bulanık değil); resim yoksa site renginde panel.
  - Metinler Flux Lang'de dile göre girilebilir (`tema_auth_title`, `tema_auth_text`, `tema_auth_badge`, `tema_auth_panel_title`, `tema_auth_panel_text`). GraphQL: `FlxThemeSettings.auth*`, `flxThemeSettingsSave` girdisi, `FlxThemeAuthStyle`.
- Giriş penceresi anında açılır: "Yükleniyor…" yazısı yerine formun iskeleti (sekmeler, alanlar, buton, Google) görünür; Hesabım / Giriş bağlantısının üstüne gelince, dokununca ya da klavyeyle odaklanınca pencere arkada önden yüklenir, tıklayınca form hazır gelir. Sayfa açılışında ek istek yok.

## 0.9.10
- Giriş penceresinde "Google ile giriş yap" butonu yeniden çıkıyor: pencere, Site Kit Google script'ini kaydetmeden önce sayfayı kesiyordu ("veya" altı boş kalıyordu). Pencere artık `template_redirect` 99'da basılıyor.
- Kayıt ve ödeme formundaki gizlilik metni ("Your personal data will be used…") dile göre çıkıyor: WooCommerce ayarında İngilizce varsayılan kalmışsa o anki dilin WooCommerce çevirisi gösterilir; elle yazılmış metne dokunulmaz.

## 0.9.9
- Giriş penceresi açan sayfanın temasını kullanır: koyu/açık sınıfları ve sayfanın renk değişkenleri pencereye aynen geçer (ön ayarın koyu modu dahil). Etiketler, alanlar, sekmeler ve buton tema renginde; reCAPTCHA rozeti pencerede gizli; Google butonu sonradan çizilince pencere yüksekliği yeniden ölçülür.

## 0.9.8
- Giriş penceresi: header'daki "Giriş yap" / Hesabım bağlantısı (ve WordPress giriş bağlantıları) sayfadan ayrılmadan ortada açılan pencerede Hesabım'ın giriş/kayıt formunu gösterir; Giriş / Kayıt sekmeleri, Google ile giriş ve e-posta doğrulaması aynı form. Giriş tamamlanınca ziyaretçi bulunduğu sayfaya (ya da bağlantının `redirect_to` adresine) döner, hatalı şifre pencerede kalır. JS yoksa ya da çerçeve açılamazsa bağlantı eskisi gibi Hesabım'a gider. Pencere içeriği `/my-account/?flx_auth=1`.

## 0.9.7
- Hesap / sepet / ödeme başlık alanı ön ayardan değiştirilebilir: yeni filtre `flx_wc_hero` (başlık, açıklama, simge, üst etiket; bağlam ve Hesabım uç noktası ile).
- Simge setine `site` ve `plug` eklendi; ön ayar ya da eklenti `flx_wc_icons` filtresiyle yeni simge ekleyebilir (pano kartı simgeleri için).

## 0.9.6
- Menü altındaki hover/aktif çizgisi tek renk: tema ana rengi (`--flx-nav-line` ile ön ayar değiştirebilir); eski ana renk → yaprak rengi geçişi kalktı.

## 0.9.5
- Header arama butonunun hover arka planı tam yuvarlak (eşit genişlik/yükseklik), elips görünmüyor.

## 0.9.4
- Menü altındaki aktif çizgi hover'daki öğeye sağa sola kayar, imleç çıkınca aktif öğeye döner (hareket azaltma açıksa kaymaz).
- Header butonlarının normal ve hover rengi tema renginden gelir (`--flx-hbtn-bg`, `--flx-hbtn-fg`, `--flx-hbtn-hover-bg`, `--flx-hbtn-hover-fg` ile ön ayar değiştirebilir).

## 0.9.3
- Menü öğesi üstündeki fidan simgesi ve çerez kutusundaki fidan simgesi artık varsayılanda yok (menüde simge yok, çerez kutusunda nötr çerez simgesi). Fidan yalnız Süs deseni "Yapraklar" seçiliyken (Yeşil Türkiye ön ayarı) çıkar.

## 0.9.2
- Telefon genişliğinde ayar ekranındaki uzun logo kartın dışına taşmıyor.

## 0.9.1
- Ekran ortak FluxWP kabuğuna taşındı: başlık, simge, sekmeler, kenar boşlukları, en fazla genişlik ve güvenli alan (safe area) bütün Flux ekranlarında aynı. Sekmeler eski Flux Admin sekmeleri gibi alt çizgili; taşarsa sayfa değil sekme çubuğu kayar. Ortak modül paketi yenilendi.

## 0.9.0
- **Klasik sayfalar kaldırıldı.** Tema Ayarları (Genel) ve Sistem Kontrolü yalnız React ekranıyla açılır; "Klasik görünüm" bağlantısı, görünüm değiştirme (`flx_ui`), klasik ayar formu ve renk seçici yüklemesi silindi. Ön ayarlar sekmesi (Flux Setup) aynen durur.
- Ekran açılamazsa (Flux GraphQL hazır değil, bundle yüklenmedi) boş sayfa yerine "Bu ekran yüklenemedi" kutusu ve **Sayfayı yenile** düğmesi çıkar.

## 0.8.1
- Tema Ayarları ve Sistem Kontrolü ekranları Flux GraphQL ekran kabuğundan açılır: ilk veri PHP'de sayfaya basılır (yükleniyor göstergesi yok), menüden diğer Flux ekranlarına sayfa yenilenmeden geçilir. Ekranın parçaları sayfa başında birlikte iner (modulepreload).
- Ortak modül paketi yenilendi.

## 0.8.0
- GraphQL: Tema Ayarları, genel stiller (renk, font, koyu mod), ödeme logoları, Sistem Kontrolü ve eski tema taşıma Flux GraphQL'e açıldı (`flxThemeSettings`, `flxThemeGlobalStyles`, `flxThemePayLogos`, `flxThemeSystem`, `flxThemeMigrationSources` ve kaydetme/taşıma işlemleri). Ayar şemasından otomatik `flxSettings.themeSettings` de kalır.
- Tema Ayarları ve Sistem Kontrolü yeni React ekranıyla açılır (FluxWP uygulamasında da aynı ekran); tüm alanlar ve görünüm klasik sayfayla aynı. Klasik görünüme sayfadaki "Klasik görünüm" bağlantısıyla geçilir, tercih kullanıcıya özeldir.
- Kaydetme tek yerde doğrulanır (IBAN, GA4 kimliği, renk, e-posta); geçersiz alan hiçbir şeyi kaydetmez ve hata alan adıyla döner.
- Gereken PHP sürümü 8.1.

## 0.7.27
- Ödeme sayfasında adres kartı ile ödeme/teslimat seçenekleri (Havale/EFT kutusu vb.) bej zemin yerine beyaz kart; koyu modda yüzey rengi.

## 0.7.26
- Sistem kontrolünde Flux Certificates eklentisinin görünen adı "Flux PDF & Certificates" oldu (yalnız ad; slug, text domain ve güncelleme kimliği aynı).

## 0.7.25
- Çok yakında (tüm site) sayfasında giriş yapmış ama siteyi görme yetkisi olmayan kişi (ör. Google ile ilk kez girip müşteri rolü alan ekip üyesi) artık "… olarak giriş yaptınız, hesabınızın henüz erişimi yok, site yöneticisinden yetki isteyin" notunu görür; altta "Ekip girişi" yerine "Çıkış yap" çıkar. Yetki ya da başka bilgi açılmaz, yalnız kendi görünen adı yazılır.

## 0.7.24
- Tema Ayarları › Site görünürlüğü artık 3 seçenek: **Yayında**, **Çok yakında: tüm site**, **Çok yakında: yalnız mağaza sayfaları**.
- Yalnız mağaza modunda site açık kalır; mağaza, ürün, sepet ve ödeme sayfaları sitenin üst/alt bölümüyle birlikte "çok yakında" uyarısı gösterir (önceden bu sayfalarda da tam ekran kapalı sayfa çıkıyordu). Metin site türüne göre (mağaza / bağış), panelden değiştirilebilir.
- Ayar WooCommerce › Ayarlar › Site görünürlüğü ile iki yönlü eşit: birinden değiştirmek diğerini günceller; WooCommerce'in "Mağazayı yayına al" düğmesi de tema ayarını Yayında yapar. Hangi sayfaların mağaza sayılacağına WooCommerce karar verir (`woocommerce_store_pages`, `woocommerce_is_extension_store_page`), özel ön izleme bağlantısı çalışır.
- WooCommerce varken tüm site modunu WooCommerce uygular (tema kapısı yalnız WooCommerce yoksa ya da Launch Your Store kapalıysa çalışır); editörler (`edit_theme_options`) siteyi görmeye devam eder.
- Admin çubuğunda WooCommerce rozeti varken temanınki eklenmez (çift rozet yok); WooCommerce yoksa "Site çok yakında" / "Mağaza çok yakında".
- Ön ayar şeması: `site_visibility` `auto | coming-soon | store`; yeni alanlar `coming_soon_store_title`, `coming_soon_store_text`.

## 0.7.23
- Bağış sayfasındaki "Merhaba …, bağışların hesabına kaydedilir" / "Giriş yap" şeridi artık kendiliğinden eklenmez (yer kaplıyordu). Eski davranış: `add_filter( 'flx_hesap_satiri_auto', '__return_true' )`; kısa kod `[flx_hesap_satiri]` duruyor.
- Yeni ince sayfa başlığı stili `flx-page-head--slim`: kapak bloğu kısa bant olur, telefonda alt yazı gizlenir; form ilk ekranda görünür.
- `flx-page-head--overlap`: başlık görseli aşağı uzar, altındaki blok (bağış formu kartları) görselin üstüne biner.

## 0.7.22
- Flux SEO favicon'u yazdıysa tema ikinci bir simge basmaz (yenilemede FluxWP → site simgesi geçişi bitti). SVG simgeye `type` eklendi.

## 0.7.21
- Ödeme sayfası rozeti: telefonda kart sağlayıcısının adı (EsnekPOS…) ikinci satırda.
- Ödeme sayfası başlığındaki "Güvenli ödeme" rozeti etkin ödeme sağlayıcısını yazar (filtre `flx_secure_badge_provider`; boşsa yalnız "Güvenli ödeme").

## 0.7.20
- Çevirilerde yer tutucuların (%s, %d, {ad}) yanında silinmiş boşluklar geri geldi (TR, DE, ES, FR, PT, RU, AR); .po/.mo/.l10n.php/JSON paketleri güncellendi.

## 0.7.18
- Layout saves (template, part, menu, styles) purge supported page caches once per request, on shutdown. The object cache is no longer flushed; WordPress already drops the saved post and there is no persistent object cache.
- Block tweaks (slider, cover, images, logo, shop title, YouTube embed, static translations) run only on the block types they change. Priority is unchanged, so those blocks render the same HTML.

## 0.7.17
- New palette colour "Table header" (`table-head`, light grey #F1F2F4) in every style variation; core tables, WooCommerce tables and Flux Wiki header cells use it. Dark mode derives its own tone. Table rows use the surface colour (white) instead of the page background.
- Theme Settings › Appearance: "Table header background" colour picker; empty keeps the style colour. Also in `flx_settings_schema` for presets.

## 0.7.16
- Add a shared, responsive coming-soon page with site branding, light/dark colours and translated copy.
- Add whole-site coming-soon mode to Theme Settings, independent of WooCommerce. Managers can work while guests and customers see a no-cache 503 page.
- Keep native WooCommerce store-only scope, exclusions and private preview links while using the same holding-page design.

## 0.7.15
- Remove legacy translation response framing from source IDs and all language packs; headings no longer display literal newline escapes.
- Refresh current English and Turkish product screenshots and browser walkthroughs, including mobile and dark views.


## 0.7.14
- Default title bands, navigation and consent cards to a neutral dot pattern. Let presets and Theme Settings select dots, leaves or no decoration.
- Use a generic translated news introduction, with an optional preset-specific override.

## 0.7.13
- Add native WordPress language packs for German, Spanish, French, Brazilian Portuguese, Japanese, Simplified Chinese, Arabic and Russian. English-keyed JSON catalogs preserve legacy gettext compatibility; no Flux Lang dependency.

## 0.7.12
- Support RTL across shared WordPress layouts, navigation, forms and WooCommerce styles using logical spacing and positions; keep technical syntax LTR and preserve the LTR layout.

## 0.7.11
- Hesabım: içerik bağlantı rengi artık düğmelere (`*btn*` sınıflı bağlantılar, ör. Flux Donate "Bağış yap") geçmiyor; boş "Bekleyen bağışlar" ekranındaki düğme yazısı zeminle aynı renk olup görünmez oluyordu.
- Hesabım genel temada nötr: telefon hatırlatması ve telefon alanı ipucu "fidan sertifikası" yerine genel bildirim metni; eklentilerin eklediği sekmelerin simgesi (menü ve pano kartı) fidan yerine nötr liste simgesi. Derneğe özel metin/simge ön ayardan: yeni filtreler `flx_phone_nudge_text`, `flx_phone_hint_text`, `flx_wc_endpoint_meta`; menü simgesi CSS değişkeni `--flx-wc-i-default`.

## 0.7.10
- Güvenlik (CodeQL): YouTube kimliği adrese `encodeURIComponent` ile girer.

## 0.7.9
- Güvenlik (CodeQL): YouTube oynatıcı yalnız geçerli video kimliğiyle yüklenir.

## 0.7.8
- Erişilebilirlik: yalnız simgeli arama düğmesi artık sunucu HTML'inde de adlı (`aria-label`). Interactivity API sunucuda `data-wp-bind--aria-label` değerini hesaplayamadığı için etiketi siliyordu; bağlama kaldırıldı, sabit etiket yazılır.
- Slider noktaları arasındaki boşluk 8px: dokunma hedefi Lighthouse "target-size" denetiminden geçer.
- CSS/JS sürüm eki tema sürümüyle aynı (önceden 0.7.1'de kalmıştı; güncellemeden sonra tarayıcı/LiteSpeed eski CSS'i gösterebiliyordu).
- Ödeme logoları `width`/`height` ile basılır (SVG'de width/height ya da viewBox, diğerlerinde dosya boyutu): yerleşim kayması ve "unsized-images" bulgusu yok.
- FluxWP imzası (flx-brand 1.1.1) koyu zeminde soluk değil; kontrast yeterli.

## 0.7.7
- Ödeme logoları (Görünüm › Tema Ayarları › Ödeme logoları): footer'daki ödeme/güven logoları artık seçilebilir. Ortam kütüphanesinden logo yükle, kaldır, sırala; hazır logolar iyzico bandı ve eklentilerin eklediği sanal POS logoları (Flux Donate: EsnekPOS). Hiç dokunulmadıysa otomatik: iyzico bandı + etkin sanal POS logoları. Renkli logolar koyu footer'da beyaz kutuda. Başka yere `[flx_odeme_logolari]`; filtre `flx_pay_logos_builtin`.

## 0.7.6
- Tarih ve "… önce" metinleri artık kullanıcının dilinde, tek ortak yardımcıdan (FluxWP `flx_date` / `flx_time_ago`, flx-brand 1.1.0): "31 minutes önce", "August 10" gibi Türkçe/İngilizce karışımı kalmadı; çekirdek dil paketi inmemiş olsa da TR ve EN ay/gün adları doğru.

## 0.7.5
- Varsayılan favicon: site simgesi ve kurum profili simgesi yoksa tema da yeni FluxWP favicon'unu (zeminsiz, beyaz konturlu işaret) gösterir; Flux SEO ya da Flux Admin kuruluysa onlarınki kullanılır, çift yazılmaz. Filtre `flx_theme_favicon`.

## 0.7.4
- Tema Ayarları kısmi yazımda diğer alanları korur: ön ayar, AI ya da sistem aracı yalnız bir alanı yazınca çerez banner'ı, animasyon ve kampanya kartı artık kapanmıyor (önceden formda olmayan onay kutusu "kapalı" sayılıyordu).
- Ayar şeması (`flx_settings_schema`): `flx_ayarlar` alanları ön ayar ve AI için tanımlı.

## 0.7.3
- Sistem Kontrolü: Flux SEO artık isteğe bağlı. Kurulu ya da etkin değilse hata yerine uyarı gösterilir.

## 0.7.2
- Sistem Kontrolü › Eklentiler artık site türüne göre: Flux Donate ve Flux Certificates yalnız bağış sitesinde (Flux Donate kurulu ya da Site türü "Bağış") gerekli; Flux Commerce kuruluysa mağaza sayılır ve Flux Commerce gerekli olur. İkisi de değilse (ör. fluxwp.com) bağış/mağaza paketleri istenmez, WooCommerce isteğe bağlıdır.
- Bağış sitesi değilse iyzico satırı gösterilmez; cron, saat dilimi ve SMTP uyarıları sertifika/bağış yerine genel dille yazılır.
- Yeni filtre `flx_sk_site_kinds` (array( 'donate', 'store' ) içinden).

## 0.7.1
- Footer alt satırında `flx/credit` bloğu (logo + "Altyapı: FluxWP", fluxwp.com). Blok Düzenleyici'de silinirse footer'ın en altına ince bir imza şeridi eklenir (`add_theme_support( 'flx-credit' )`).
- FluxWP imzası: Flux ekranlarının alt satırında küçük FluxWP logosu ve fluxwp.com bağlantısı. Ortak modül `inc/flx-brand` (kaynak FluxWP/fluxwp `tools/brand`); kurulu Flux paketlerinden en yeni sürümü bir kez yüklenir, `flx_brand_show` filtresiyle gizlenir.

## 0.7.0
- Yeni varsayılan renkler: antrasit düğmeler, mavi vurgu, açık bej sayfa zemini (yeşil yerine). Yeni palet rengi `base` (Sayfa zemini).
- Stil varyasyonları: Antrasit, Mavi, Petrol, İndigo, Orman (eski yeşil) (Görünüm › Düzenleyici › Stiller). Renkler aynı yerden tek tek de değiştirilebilir.
- CSS'teki sabit yeşil tonlar kaldırıldı: gölgeler, bantlar, video zemini, menü deseni ve koyu mod renkleri paletten türetilir. Paleti değiştiren her şey (stil, ön ayar, Site Editor) siteyi baştan sona boyar.
- Ön ayarlar türetilmiş tonları `settings.custom.color` (deep, band-mid, band-end, media, tint) ve `settings.custom.dark` (bg, surface, ink, text, primary, mint, mint-soft, line, link) ile sabitleyebilir. Antrasit koyu modda mavi düğme kullanır (`custom.dark.primary`).
- Palet adları genelleşti (Ana renk, Vurgu, Başlık…), slug'lar aynı.
- Demo ön ayarı (flux-demo 0.2.0) FluxWP logosu, koyu zemin logosu ve site simgesiyle kurulur.

## 0.6.0
- Tema `fluxwp` (FluxWP): genel, sade WooCommerce teması. Derneğe özel desenler, görseller, logolar, proje/etkinlik şablonları ve Site Kurulumu Örnek Preset ön ayar eklentisine taşındı.
- Yeni genel header, footer, ana sayfa (hero, özellikler, ürünler, yazılar) ve demo ön ayarı (4 ürün, sayfalar).
- Tema Ayarları › Ön ayarlar sekmesi (Flux Setup ekranı burada). Site türü: Mağaza / Bağış.
- Temayı taşı: eski temanın Site Editor kayıtları yeni temaya kopyalanır.
- Logo yoksa site adı gösterilir; logo kurum profilinden ya da `flx_logo_files` filtresinden.
- `#wc-*` link yer tutucuları; şablon ve desenlerde `[products]` kısa kodu; ürün ızgarası.
- Yeni filtreler: `flx_img_dirs`, `flx_i18n_domains`, `flx_search_placeholder`, `flx_search_chips`, `flx_account_cta`, `flx_logo_files`, `flx_tasi_sources`.
