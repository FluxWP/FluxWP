# Değişiklikler

## 3.1.0

- Başka bir FluxWP paketi (ör. Flux Login'in Google ve Apple girişi) kendi doğruladığı kişi için uygulamaya normal erişim belirtecini verdirebilir (`flxapp_token_grant`).

## 3.0.2

- Uygulamada açılan panel ekranlarında sekmeler ve düğmeler yine içeriğin üstünde durur (Ödemeler, CRM, Uygulama gibi sekmeli ekranlarda içeriğin altına düşüyordu).
- Çağrı Merkezi uygulamada ekranın sonuna kadar uzanır; kaydet çubukları ve yapay zekâ düğmesi gizli alt çubuk için boşluk bırakmaz.
- Uygulamaya izin verme sayfasındaki düğmelerin dış köşeleri kesilmez.
- Sipariş detayında durum kendi adıyla yazar ("processing" yerine "Hazırlanıyor"); sipariş listesinin başlığı "Siparişler" oldu.

## 3.0.1

- İki faktörlü doğrulama kullanan hesaplar uygulamaya yalnız e-posta ya da WhatsApp koduyla giremez; tarayıcıyla giriş istenir (Flux Admin 3.1.0).

## 3.0.0

- Sürüm numarası 3.0.0 oldu: bütün FluxWP eklentileri artık aynı numaradan devam ediyor. Ayarlar ve veriler aynen kalır.
- Eklentinin dosyaları her istekte değil, yalnız gerektiğinde yüklenir; panel ve site daha az bellek kullanır.

## 0.12.0

- **Uygulama ayarları ve “Uygulama erişimi” sayfası yenilendi:** bütün sekmeler panelin ortak alanlarını, tablolarını ve pencerelerini kullanır. Cihaz, oturum, anahtar ve istemci tablolarında sütunlar seçilebilir; telefonda satırlar kart olarak görünür.
- Bölümler sayfa başlığının altındaki ortak sekmelerdedir, eski `?tab=` adresleri aynen açılır. Kaydedilmemiş değişiklik varken sayfadan çıkmadan önce sorulur.
- Silme ve oturum kapatma onayları klavyeyle kapanır, odak düğmeye geri döner.

## 0.11.3

- Ekranlar panelin renklerini birebir kullanıyor: düğme, menü, sekme ve satırların üzerinde, basılı, seçili ve odak halleri her yerde aynı. Koyu temada kart ve alanlar çevresiyle aynı tonda; telefonda açılır menüler alttan tam genişlikte açılır.
- Uygulama onay ekranındaki düğmelerin üzerinde ve odak halleri panelle aynı.
- Sayfalar daha az iş yükler: ayarlar tek sorguda okunur, eklentinin dosyaları her açılışta yeniden taranmaz, ekranın verisi yalnız gereken GraphQL şemasıyla hazırlanır (Flux GraphQL 0.10.0 ile).

## 0.11.2

- Tarayıcıya gönderilen statik dosyalar artık ortak /assets/ dizininde içerik değişene kadar sabit kalan adlarla yayımlanır. Eski dosya adreslerini kullanan sayfa ve CDN önbelleklerini güncellemeden sonra temizleyin.

## 0.11.1
- **Güncelleme sırasında ekran çökmez** (Ahmet): site bakımdayken (eklenti güncellemesi) GraphQL'in 503 cevabı artık veri sanılmıyor; ekran "Bu ekran yüklenemedi" diye komple düşmüyor. Okuma ~2,5 dakika kendiliğinden tekrar denenir; bu sırada ekranın üstünde "Site şu an yanıt vermiyor, yeniden deneniyor…" çubuğu görünür, ekran kullanılabilir kalır. Denemeler biterse çubukta "Tekrar dene" düğmesi olur ve arka planda 20 sn'de bir denenmeye devam eder.
- Bir ekran yine de hata verirse "Tekrar dene" ile sayfayı yenilemeden yeniden açılır; site bakımdan çıkınca kendiliğinden geri gelir.

## 0.11.0
- **Uygulama erişimi profilde bir sekme** (Ahmet): Kullanıcılar › Uygulama erişimi ayrı sayfası kalktı. Cihazlar, uygulama oturumları, API anahtarları ve masaüstü uygulaması kendi profilinizde "Uygulama erişimi" sekmesinde (profile.php#app). Eski adres oraya yönlenir; uygulamada ekran aynı.

## 0.10.9
- Telefon uygulamasında (1.0.5+) ortak aranabilir seçiciler telefonun kendi alttan listesiyle açılır (köprü `select` türü); eski uygulama sürümlerinde sitenin alttan penceresi kalır.
- Uygulamada ekranın başlığı, paket ikonu ve alt başlığı sayfada gizlenir, başlık uygulamanın üst çubuğunda görünür (köprü ekranın H1'ini iletir, ekran içinde sayfa değişince güncellenir). Geri ve eylem düğmeleri yerinde kalır.

## 0.10.8
- Uygulamada klasik `<details>` ⋯ menüleri (ör. İletişim › Bağlantılar) ve menü rolü olmayan menüler de telefonun alttan açılan menüsüyle açılır.
- Uygulama sürümü 1.0.4 öncesi iOS'ta sayfanın altı sekme çubuğu kadar boşluk bırakır; AI düğmesi ve alttan pencereler sekme çubuğunun arkasında kalmaz (`--flxapp-bottom`).

## 0.10.7
- Tarayıcı bildirimi ayar penceresi Flux Admin'in bildirim zilindeki dişliden de açılır (`window.flxappNotifySettings`); Flux Admin açıkken üst çubuktaki ayrı "Bildirimler" düğmesi gizlenir.

## 0.10.6
- Yönetim ekranları için dil katalogları güncellendi.


## 0.10.5
- Uygulama ayarlarında etiket ve alanlar telefonda tek sütuna geçer; sonradan eklenen masaüstü sütun kuralının mobil düzeni ezmesi giderildi.

## 0.10.4
- Uygulama ve Uygulama erişimi ekranları eski klasik görünümle birebir: alan etiketleri kutunun üstünde, 200 px etiket sütunu, modül tablosunda gri kod ve rozetler, erişim sayfasında başlık altında "Uygulama ayarları" düğmesi.

## 0.10.3
- Uyarı rozetlerinin (sekme güncelleme sayacı, yavaş istek işareti) içindeki yazı beyaz; koyu modda rozet zemini daha koyu amber. Ortak modül paketi yenilendi.

## 0.10.2
- Panel yüzeyleri (düğme, etiket, kenarlık) krem yerine nötr gri; ortak modül paketi yenilendi.

## 0.10.1
- Yönetim çubuğundaki **Bildirimler** artık düğme değil pencere açar: bu tarayıcı için bir anahtar ve her bildirim türü (bekleyen yorumlar, görevler vb.) için ayrı Açık/Kapalı anahtarı; liste kaydırılır, değişiklik hemen kaydedilir (mobil uygulamadaki tercihlerle aynı). "Bildirimler açılamadı" yazısı çubukta kalmaz, pencerede gösterilir. Ortak flx-brand pencere ve anahtar stilleri kullanılır.

## 0.10.0
- Tarayıcı bildirimleri (Web Push): yönetim çubuğunda "Bildirimler" ile her kullanıcı bu tarayıcıyı açar; bildirimler site kapalıyken de gelir (masaüstü tarayıcılar, Android, ana ekrana eklenmiş iOS PWA). `flxapp_push` ile giden her bildirim mobil uygulamanın yanında abone tarayıcılara da gider. Ek kütüphane yok (VAPID + aes128gcm, PHP OpenSSL); abonelik açıldığı WordPress oturumuna bağlı, çıkışta durur; yalnız bilinen push servislerine istek atılır (`flxapp_webpush_hosts`).
- Docker sitelerde (FluxWP Realtime servisi) canlı bağlantı: yeni bildirim olayı açık panele anında düşer, `/config` `transport.realtime` verir; ekranı önünde açık olan kullanıcıya telefon/tarayıcı push'u ikinci kez gönderilmez. Realtime yoksa her şey eskisi gibi (polling).
- Sistem kontrolü: "Tarayıcı bildirimleri" ve "Canlı bağlantı" satırları.

## 0.9.5
- Uygulama içinde (mobil 1.0.2+) sitenin onay, uyarı ve metin isteme pencereleri ile React ekranlarının düz onay pencereleri telefonun kendi penceresiyle açılır; bildirimler uygulamanın bildirimi olur. Alan, liste ya da görsel içeren pencereler sayfada kalır. Eski uygulama sürümlerinde değişiklik yok.

## 0.9.4
- "Toplu mobil uygulama kullanımı" seçeneği FluxWP Panel › Ayarlar'daki React kullanım verisi kartında görünür (flxk_usage_options).

## 0.9.3
- Ekran ortak FluxWP kabuğuna taşındı: başlık, simge, sekmeler, kenar boşlukları, en fazla genişlik ve güvenli alan (safe area) bütün Flux ekranlarında aynı. Sekmeler eski Flux Admin sekmeleri gibi alt çizgili; taşarsa sayfa değil sekme çubuğu kayar. Ortak modül paketi yenilendi.

## 0.9.2
- Uygulama ayarları ekranının sınıfları `flxas-` önekine taşındı (Flux SEO ve Performans ile aynı `flxs-` önekini paylaşıyordu; FluxApp'te tablo ve alanlar başka ekranın stilini alabiliyordu).

## 0.9.1
- **FluxApp masaüstünde eklenti ekranları kenara yapışmıyor.** Yönetim menüsü gizlenince içerik (Yedekleme, SEO vb.) soldaki menüye ve pencere kenarına dayanıyordu; gömülü masaüstü görünümünde `#wpcontent` için yan boşluk (12–28 px, pencereye göre) ve `.wrap` üst boşluğu verilir, içerik pencereden taşmaz. Tam ekran uygulamalar (Görevler, Studio, Social, GraphQL ekranları) ve blok editörü etkilenmez.

## 0.9.0
- **Uygulamada aç.** Sitenin herkese açık `wp-login.php?action=flxapp_open` sayfası `fluxwp://connect?site=<site adresi>` bağlantısını dener; uygulama açılmazsa ziyaretçinin sistemine göre indirmeyi gösterir (iOS App Store, Android Google Play, macOS ve Windows için güncelleme sunucusundan indirme). `[flxapp_open label="…"]` kısa kodu ve `flxapp_open_url()` ile düğme eklenir. Bağlantıda gizli bilgi yok: uygulama siteyi ekler, giriş yine OAuth + PKCE ile yapılır ve kullanıcı onay ekranını görür.
- Mağaza bağlantıları Uygulama ayarlarındaki `store_ios` / `store_android` alanlarından okunur; iOS ve macOS boşsa FluxWP uygulamasının App Store bağlantısı kullanılır. Süreli bağlantılar için filtreler: `flxapp_open_scheme`, `flxapp_open_downloads`.
- Masaüstü OAuth yönlendirmesi `fluxwp://oauth/callback` kabul edilir (zaten kayıtlıydı).

## 0.8.0
- **Klasik sayfalar kaldırıldı.** Uygulama (yönetici) ve Uygulama erişimi sayfaları yalnız React ekranıyla açılır; "Klasik görünüm" bağlantısı, görünüm değiştirme (`flxapp_ui`), klasik formlar ve admin-post işleyicileri (includes/admin-appearance.php, assets/admin.css) silindi. Ekranların okuduğu kataloglar includes/admin-catalogs.php'ye taşındı.
- Ekran açılamazsa (Flux GraphQL hazır değil, paket dosyası eksik, bundle yüklenmedi) boş sayfa yerine "Bu ekran yüklenemedi" kutusu ve **Sayfayı yenile** düğmesi çıkar.

## 0.7.2
- wp-admin ekranı Flux GraphQL ekran kabuğundan açılır: ilk veri PHP'de sayfaya basılır (yükleniyor göstergesi yok), menüden diğer Flux ekranlarına sayfa yenilenmeden geçilir. Ekranın parçaları sayfa başında birlikte iner (modulepreload).
- Ortak modül paketi yenilendi.

## 0.7.1
- Doğrulama: `request.graphql.op` olan aksiyon `request.path` istemez.
- Manifest çevirisi `text`, `caption`, `subtitle`, `sub` anahtarlarını da çevirir; şablon içeren metin de çevrilir (`{{passed}} passed` → `{{passed}} geçti`), yalnız şablondan oluşan değer çevrilmez. Kaynaktan gelen seçeneklerin (`options: {source, path, value, label}`) alan yolları çevrilmez.

## 0.7.0
- Manifest kaynakları, aksiyon istekleri ve form kayıtları GraphQL işlemi olabilir: `"graphql": {"op": "FlxWikiPages", "variables": {…}, "data": "flxWikiPages"}`. Sunucu her işlemin `id` (persisted queryId) ve `kind` değerini Flux GraphQL'in persisted manifestlerinden doldurur; uygulama belge göndermez, strict sorgu modu çalışır. İşlemi kurulu olmayan modül gönderilmez (menü web sayfasını açar).
- Doğrulama: kaynak `path` ya da `graphql.op`, form `submit.path` ya da `submit.graphql*` ister.

## 0.6.0
- "Uygulama" ayar sayfası ve "Uygulama erişimi" artık wp-admin'de varsayılan olarak yeni React ekranında açılır (FluxWP uygulamasıyla aynı ekran, Flux GraphQL gerekir): Genel, Görünüm, Uygulamalar (mağaza bağlantıları, push, markalı uygulamalar, deneme bildirimi), Modüller, Menü, OAuth istemcileri, Tüm erişimler. Klasik sayfanın tüm özellikleri var; ekran başlığındaki "Klasik görünüm" bağlantısıyla klasik sayfaya, oradaki "Yeni görünüm" düğmesiyle geri dönülür (kullanıcı başına hatırlanır).
- Ayarlar, modüller, menü, istemciler, erişim anahtarı/oturum/cihaz iptali, mobil ayarlar, deneme bildirimi ve görünüm GraphQL'de (`flxAppAdmin*`, `flxAppAccess`, `flxAppKeyCreate`, `flxAppAccessRevoke`, `flxAppDeviceRevoke`); her alan yetki ister. Klasik sayfalar ve GraphQL aynı servis katmanını (`FLXAPP_Admin_Service`) kullanır.
- Markalı uygulama listesinde aynı `client_id` tekrarlanırsa son kayıt geçerli olur.
- Yeni metinlerin Türkçesi eklendi.

## 0.5.0
- FluxApp bağlantısı GraphQL'e de açıldı (`/graphql`, Flux GraphQL gerekir; `Requires Plugins: flx-graphql`, PHP 8.1): `flxAppBootstrap` (herkese açık), `flxAppMe`, `flxAppCounts`, `flxAppSync`, `flxAppConfig`, `flxAppManifest`, `flxAppDashboard`, `flxAppPrefs` ve `flxAppPrefsUpdate`, `flxAppSessionCreate`, `flxAppSessionEnd`, `flxAppLogout`. Belgeler (config, manifest, bootstrap) REST ile birebir aynı içeriktir; `ifHash` ETag/304 yerine geçer.
- GraphQL isteği de uygulama belirtecini (`Authorization: Bearer` ya da `X-FluxWP-Token`) kabul eder; belirteç gelmişse çerez/nonce denetimi devreye girmez. `flx` kapsamı olmayan belirteç (yalnız `mcp`) GraphQL'e giremez (403), geçersiz belirteç 401 döner.
- `X-Flux-Locale` GraphQL isteklerinde de dili belirler.
- OAuth akışı, cihaz/OTP uçları ve mağazadaki eski uygulama sürümlerinin kullandığı tüm REST uçları aynen çalışır; oturum, çıkış ve oturum sonlandırma REST'te de artık aynı servis katmanını kullanır (yanıt şekli değişmedi).
- Uygulama ön yükleme belgesi değişince GraphQL önbelleği de temizlenir (`flx-app:bootstrap`).
- Yeni metinlerin Türkçesi eklendi.


## 0.4.16
- Uygulama arayüz dilini `X-Flux-Locale` başlığıyla (ör. `tr_TR`, `tr-TR`, `tr`) gönderirse REST isteği o dille işlenir. Menü, sekme ve grup adları uygulamanın dilinde gelir. Daha önce bu adlar WordPress profil dilinden, profil dili boşsa site dilinden geliyordu, bu yüzden Türkçe uygulamada İngilizce görünebiliyordu. Yalnız yüklü diller ya da eklentilerin kendi paketindeki diller kabul edilir. Başlık yoksa ya da dil tanınmıyorsa eski kural geçerlidir.

## 0.4.15
- İstek hem uygulama belirteci hem oturum çerezi taşıyınca (uygulamanın web görünümü çerez bırakabilir) "Belirteç geçersiz ya da süresi dolmuş" hatası dönüyordu. Artık belirteç gelmişse kullanıcıyı yalnız belirteç belirler: geçerli belirteç kendi kullanıcısını açar, çerezdeki kullanıcı ve nonce kontrolü devreye girmez. Geçersiz, iptal edilmiş ya da süresi dolmuş belirteç çerezle kurtarılmaz, yine 401 döner.

## 0.4.14
- Tarayıcının onay/uyarı/giriş pencereleri (confirm, alert, prompt) yerine ortak FluxWP modalı (flx-brand flxDialog): yeni tarz, telefonda alttan açılır, koyu modla uyumlu. Silme gibi geri alınamaz işlemlerde kırmızı onay düğmesi.

## 0.4.13
- Expo erişim belirteci ve push belirteçleri bir sonraki kayıtta ortak mühürle saklanır. Eski kayıtlar açılır. WordPress tuzları değişirse belirteçleri yeniden girin.

## 0.4.12
- Telefon numaraları tüm eklentilerde aynı kuralla okunur: `+90 0532…` yazımındaki fazla sıfır atılır, ülke kodu ve baştaki sıfır olmadan yazılan 10 haneli sabit hat (212…) 90 ile tamamlanır, hane sayısı ya da alan kodu tutmayan Türkiye numarası geçersiz sayılır.

## 0.4.11
- Uygulama yanıtları ortak önbelleksiz başlıkları kullanır. CDN işareti durur.

## 0.4.10
- Giriş, kod ve oturum istek sınırları ortak sayacı kullanır. Sınırlar aynıdır: IP ve hedef ayrıdır, yanlış kod sayacı yeni kod isteğiyle silinmez.

## 0.4.9
- Çevirilerde yer tutucuların (%s, %d, {ad}) yanında silinmiş boşluklar geri geldi (TR, DE, ES, FR, PT, RU, AR); .po/.mo/.l10n.php/JSON paketleri güncellendi.

## 0.4.8
- Giriş yapmış bağışçı kendi telefon numarasını kanıtlayıp hesabına kaydedebilir (`GET/POST/DELETE /flxapp/v1/me/phone`). Kod yalnız o numaraya gider (WhatsApp ya da `flxapp_otp_send`); e-postaya düşmez. Personel varsayılan olarak kullanamaz. Ayar `phone_self_verify` varsayılan açıktır. Numara başka hesapta ise yanıt yanlış kodla aynıdır. Başarıda hesabın e-postasına kısa uyarı gider.

## 0.4.7
- Başlangıçtaki bugünkü sipariş tutarı ve adedi ile ödeme bekleyen sayısı sipariş nesnesi yüklemeden hesaplanır. HPOS tablosu ya da yazı + postmeta kullanılır; sorgu hata verirse eski döngüye düşülür. 500 sipariş sınırı kalkar. Sonuç 60 saniye `flxapp_dash_wc_paid` ve `flxapp_dash_wc_wait` transient'lerinde durur; günün başlangıcı anahtarda değil değerde tutulur.

## 0.4.6
- OAuth belirtecinin kayıtlı kapsamı uygulanır. `flx` uygulama uçlarını ve sitenin diğer REST uçlarını (panel oturumu dahil) açar; `mcp` yalnız `/flx-mcp/`. `offline_access` yenileme içindir, tek başına uç açmaz. Kapsamı boş kayıtlı belirteç tüm uçlara erişir. Kapsam yetmezse yanıt 403 `insufficient_scope` ve `WWW-Authenticate: Bearer error="insufficient_scope"`.
- MCP istemcisinin kendini kaydetmesi varsayılan kapalıdır (Uygulama ayarlarındaki mevcut kutu). Açıkken dönüş adresleri eskisi gibi doğrulanır. Kodla gelen istemciler kayıt kapalıyken çalışır.

## 0.4.5
- Kodla giriş yalnız kodun gittiği e-postanın hesabına ya da kayıtlı WhatsApp numarası o tam numara olan hesaba açılır. Sipariş veya fatura bilgisinden hesap açılmaz ve bağlanmaz.
- Hesap açma (`otp_create`) varsayılan kapalı. Açıkken yalnız doğrulanmış e-posta için yeni müşteri açılır; eski siparişler bağlanmaz.
- Gönderim ve doğrulama sınırları hem çağıranın IP'sine hem hedef telefon, e-posta ve hesaba bağlıdır. Yanlış kod denemesi yeni kod isteyince sıfırlanmaz. Kodlar sabit sürede karşılaştırılır.

## 0.4.4
- Remove legacy translation response framing from source IDs and all language packs; headings no longer display literal newline escapes.
- Refresh current English and Turkish product screenshots and browser walkthroughs, including mobile and dark views.


## 0.4.3
- Add native WordPress language packs for German, Spanish, French, Brazilian Portuguese, Japanese, Simplified Chinese, Arabic and Russian. English-keyed JSON catalogs preserve legacy gettext compatibility; no Flux Lang dependency.

## 0.4.2
- Ayrı kullanıcı ve site yöneticisi izniyle günlük iOS/Android aktif hesap toplamları. Varsayılan kapalı; yalnız başarılı oturumlu istekler; gün bazlı tekilleştirme, 5 hesap eşiği, içerik/kimlik göndermeyen telemetri ve süreli yerel sayaçlar.

## 0.4.1
- Site işareti artık yalnız WordPress site simgesine bakmıyor. Simge yoksa tema logosu, Flux Admin logosu ya da profil logosu gelir. Yeşil Türkiye gibi simgesi olan siteler eskisi gibi simgeyi kullanır.

## 0.4.0
- **Masaüstü ve mobil tek sözleşme.** FluxWP masaüstü (Tauri) ve yeni mobil uygulama (Expo, `com.fluxwp.app`) aynı uçları kullanır; `X-FluxWP-Platform: mobile | desktop` yalnız kabuğu seçer. Çıktılar `@fluxwp/manifest` JSON şemalarından geçer.
- **Giriş:** yerleşik `flx-mobil` istemcisi (`fluxwp://oauth/callback`). `flx-mobil` ve `flx-masaustu` hem deep link hem loopback (`http://127.0.0.1:<port>/callback`) kabul eder. `prompt=login` (aynı siteye ikinci hesap). Marka istemcileri `app_clients` ayarından (preset yazar). Site ana uygulamayı kapatabilir. Geliştirici modunda Expo `exp://` dönüşleri. Flux Speed özel giriş adresi (`/fluxadmin`) açıkken oturum devri de çalışır (önceden yalnız yetkilendirme geçiyordu).
- **Keşif:** `GET /app/bootstrap` (herkese açık): site, giriş yolları, istemciler, tema önizlemesi, etkin FluxWP paketleri, preset, marka istemcileri. `/wp-json/` dizininde `flxapp` ipucu.
- **Görünüm:** `GET /config` (`flx-app-config/1`): tema (theme.json + Flux Admin rengi + preset + override, açık/koyu), mobil kabuk (alt bar, yan menü, üst bar) ve masaüstü kabuk (kenar çubuğu, üst bar, ⌘K kısayolları), özellikler, webview kuralları; ETag/304. Yeni **Görünüm** sekmesi (iki platform önizlemesiyle) ve preset için `flx_settings_schema` kaydı.
- **Manifest:** `flxapp_manifest` filtresi, `flxapp_manifest_file()`, `GET /manifest` ve `/manifest/<id>` (yetki, platform ve dil süzülmüş; ETag/304), şema doğrulaması (Modüller sekmesi + sistem kontrolü). Çekirdek (`core`: başlangıç, yazılar, sayfalar, ortam, yorumlar, kullanıcılar, ayarlar, eklentiler), WooCommerce (`woo`: siparişler, ürünler, müşteriler) ve Flux Donate bağışçı (`flxb-donations`) manifestleri. Ekran ekran kapatma (`screens_off`).
- **Cihazlar ve push:** `GET/POST /devices`, `DELETE /devices/<id>`; cihaz listesi ve "Oturumu kapat" (Kullanıcılar › Uygulama erişimi, Tüm erişimler). Expo push (`do_action( 'flxapp_push', … )`, yanıt sonrası, ölü belirteç temizliği, şifreli belirteç), bildirim türleri (`flxapp_push_events`), içerik gizleme, deneme bildirimi. Masaüstü için `GET /sync` `events` listesi. Çekirdek olay: onay bekleyen yorum.
- **Uygulamalar** sekmesi: ana uygulama, mağaza linkleri, push durumu, Expo belirteci, marka istemcileri, geliştirici modu.
- **Tercihler:** `GET/POST /prefs` (sıra, sabitler, gizlenenler, sekmeler, bildirim türleri; cihazlar arası).
- **Ayar köprüsü:** `GET/POST /settings/<option>`; yalnız manifestte bildirilen alanlar, gizli alanlar hiç dönmez.
- **Webview:** `/session` ön yüz adresi (`front`, `url`) ve `embed`; `POST /session/end`; oturum kapanınca webview oturumları da biter. Gömülü görünüm çerezi/parametresi, ön yüzde admin bar yok, mobil safe-area, blok editörü tam ekran, `flxapp_mode` ile koyu tema, beyaz listeli köprü mesajları (başlık, adres, bildirim).
- `/me`: `caps`, `hashes`, `modules[].manifest`, paket sürümleri. `/dashboard` kartlarında §6 hedefleri (`screen:`, `module:`, `web:`); eski `mod:` çevrilir.
- Düzeltme: `X-FluxWP-Token` yedek başlığı ve `X-FluxWP-Platform` süzmesi okunmuyordu (yeniden adlandırma kalıntısı); ikisi de çalışıyor, eski adlar da okunur.
- Sistem kontrolü: push son gönderim, manifest doğrulaması, uygulama istemcileri satırları.

## 0.3.10
- Tarih ve "… önce" metinleri artık kullanıcının dilinde, tek ortak yardımcıdan (FluxWP `flx_date` / `flx_time_ago`, flx-brand 1.1.0): "31 minutes önce", "August 10" gibi Türkçe/İngilizce karışımı kalmadı; çekirdek dil paketi inmemiş olsa da TR ve EN ay/gün adları doğru.

## 0.3.9
- Uygulama erişimi ekranındaki işlemler (anahtar oluşturma, iptal, istemci, ayarlar, modüller) yanlış işleyiciye bağlanıyordu (`flxapp_` önek uzunluğu), düzeltildi.

## 0.3.8
- Kullanıcılar › Uygulama erişimi: "Masaüstü uygulaması" kartı. macOS ve Windows için indir düğmeleri (ziyaretçinin sistemi önde) ve kurumsal dağıtım için MSI bağlantısı. Bağlantılar güncelleme sunucusunun kalıcı adresine gider (`/v1/fluxapp/<marka>/download/<macos|windows|windows-msi>`, Flux Update Server 1.9.7), hep son sürümü verir. Filtreler: `flxapp_desktop_brand`, `flxapp_desktop_download_url`.

## 0.3.7
- Koyu mod Flux Admin koyu temasında da çalışıyor; ara bilgi metinleri tema tonunda.

## 0.3.6
- FluxWP imzası: Flux ekranlarının alt satırında küçük FluxWP logosu ve fluxwp.com bağlantısı. Ortak modül `includes/flx-brand` (kaynak FluxWP/fluxwp `tools/brand`); kurulu Flux paketlerinden en yeni sürümü bir kez yüklenir, `flx_brand_show` filtresiyle gizlenir.

## 0.3.5
- Menü logoları Flux Admin'deki logo stiline (Degrade / Pastel) uyar.

## 0.3.4
- Vurgu rengi Flux Admin'den (varsayılan olarak tema rengi; FluxWP'de indigo), sabit yeşil kaldırıldı.

## 0.3.3

- /me `layout`: sol menü düzeni paneldeki gibi (Flux Admin): `{ pins: [slug], groups: [ { id, label, collapsed, items: [slug] } ] }`. Rolün menü düzeni (yoksa varsayılan gruplar), kişinin sabitledikleri ve "Diğer"e taşıdıkları. Flux Admin yoksa alan gönderilmez.
- /me `menu[].icon_url`: FluxWP paketlerinin renkli logosu (Flux Admin ortak logoları, yoksa paketin `assets/icon.svg`'si; filtre `flxapp_menu_icon_url`).

## 0.3.2

- Yeni `GET flxapp/v1/dashboard`: uygulamanın ana sayfası (Başlangıç karşılığı) için kartlar ve listeler. Çekirdek: yazılar, sayfalar, onay bekleyen yorum, ortam, kullanıcılar, güncellemeler, taslaklarım, son yorumlar. WooCommerce: bugünkü siparişler/ciro, ödeme bekleyen, son siparişler. Paketler `flxapp_dashboard` filtresiyle kendi kartlarını ekler (yetkiye göre). Uygulama 0.3.13 kullanır.
- Uygulama içinde sayfa geçişinde çift yükleme çizgisi: Flux Admin'in üstteki ilerleme çubuğu (`#flxa-progress`) gömülü görünümde gizlenir; yalnız uygulamanın kendi çubuğu görünür. Uygulama sürümü gerekmez.

## 0.3.1

- /me `bottom`: telefondaki alt gezinme kısayolları paneldeki mobil alt bar ayarından (Flux Admin, rol bazlı). Uygulama 0.3.8 kullanır.

## 0.3.0

- Sol menüde yeni **Uygulama** sayfası (yöneticiler): uygulamayla ilgili her şey tek yerde. Sekmeler: Genel (giriş, oturum, panel oturumu, kodla giriş, API anahtarı ayarları), Modüller, Menü, Bağlı uygulamalar, Tüm erişimler. Kullanıcılar › Uygulama erişimi artık yalnız kişinin kendi oturumları ve API anahtarları.
- **Modüller:** paketlerin uygulamadaki yerel ekranları listelenir, tek tek kapatılabilir (`modules_off`); kapatılan modülün menüsü uygulamada panel sayfası olarak açılır.
- **Platforma göre menü:** Flux Admin 1.3.0 menü düzenleyicisinde her öğe için Web / Mobil / Masaüstü seçimi (`flxa_menu_platforms` filtresine kaydolur). Uygulama `X-FluxWP-Platform: desktop | mobile` başlığı gönderir; /me menüsü ve modüller o platformda kapalı olanlar çıkarılarak döner. Başlık göndermeyen eski sürümlerde süzme yok. Menü sekmesi platforma göre gizlenen öğeleri rol rol gösterir.

## 0.2.2

- Uygulama içi panel görünümü Flux Admin uygulama modundaki sayfalarda da (Çağrı Merkezi, Görevler, Stüdyo) çalışır: üst çubuk, sol menü ve uygulama geçiş düğmesi gizlenir, sayfa tüm alanı kullanır. 0.2.1'de bu sayfalarda Flux Admin kuralları gizlemeyi eziyordu.

## 0.2.1

- Uygulama izin (OAuth onay) sayfası yeni tasarım: her şey tek kartta. Üstte site logosu (site simgesi; filtre `flxapp_brand_logo`), başlık, hesap satırı (avatar, ad, e-posta, Değiştir), madde madde açıklama, eşit iki düğme, altta Siteye dön · KVKK. WP giriş logosu ve kart dışı bağlantılar gizli.
- Google One Tap (Site Kit vb.) bu sayfada görünmez.
- Uygulama içi panel görünümü: uygulama sayfayı gömülü açtığında (user agent `FLXApp/`) panelin sol menüsü, üst çubuğu, alt barı ve altlığı gizlenir; sayfa tüm alanı kullanır.
- `flxapp_modules`: `url` verilmezse `menu`'den üretilir; yerel ekranı olmayan uygulama sürümü modülü panel sayfası olarak açar.

## 0.2.0

- Bağışçı girişi: e-posta ya da telefona tek kullanımlık kod (/flxapp/v1/otp/start, /otp/verify); telefonda WhatsApp (Flux Chat, gizli gönderim), yoksa e-posta; personel numarası Flux Roles'den.
- Hesabı olmayan ama bağışı olan kişiye müşteri hesabı açılır, eski siparişleri bağlanır (ayar).
- Personel varsayılan olarak kodla giremez; OAuth kullanır.

## 0.1.0

- İlk sürüm: masaüstü uygulaması ve diğer istemciler için giriş altyapısı.
- OAuth 2.0 (yetkilendirme kodu + PKCE S256, dönen yenileme belirteci, iptal), WordPress girişi üzerinden onay ekranı.
- Yerleşik istemci "Flux Masaüstü" (flxmasaustu:// ve 127.0.0.1 yönlendirme).
- MCP istemcileri için RFC 8414/9728 metadata ve dinamik istemci kaydı; Flux SEO & MCP uç noktası OAuth belirteciyle de çalışır.
- Kişisel API anahtarları (Bearer flxak_…), süreli ya da süresiz; Kullanıcılar › Uygulama erişimi.
- Uygulama uçları: /flxapp/v1/me (kullanıcı, rol bazlı menü, modüller, sayaçlar), /counts, /session (tek seferlik panel oturumu), /logout.
- Sistem kontrolü satırları.
