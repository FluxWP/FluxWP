# Değişiklikler

## 0.4.0
- **Panel bundle OTA**, like Expo Updates on mobile: the Rust shell stays, the web bundle (all screens of `@fluxwp/modules`, the panel, translations) comes from the update server. The app asks `/v1/expo/<brand>/manifest` (`expo-platform: macos|windows|linux`) 4 s after start, every hour and when accounts change, downloads a new bundle in the background, checks its RSA signature against the brand's OTA certificate (the same one as the mobile app) and the sha256 of every file, and uses it from the next launch. Nothing changes in the open window. Files that are already in the running or built-in bundle are not downloaded again.
- The panel now loads from the app's own `fluxapp://localhost` scheme (Windows: `http://fluxapp.localhost`), served from the downloaded bundle or the built-in one. **The origin changes once: saved sites, sign-ins and the cache of 0.3.x are not carried over, users add their sites again** (Keychain tokens of old accounts stay unused). HTML gets the CSP from `tauri.conf.json` (`script-src 'self'` unchanged); the publish step refuses inline scripts.
- Safety: a bundle that does not draw the page in two launches is marked bad and the built-in bundle runs. A new shell (different Rust code, capabilities or CSP = new runtime) drops downloaded bundles and starts from its own. A signed rollback on the server returns every app to the built-in bundle.
- Private plugin screens: the OTA workflow can add the screens of a private plugin repository (repository variable `FLUX_EXTRAS_REPO`, secret `FLUX_EXTRAS_TOKEN`) to the signed bundle, so they open natively without an app release. Their imports are limited to what the runtime gives plugins. The built-in bundle of the app carries only the screens of this repository.
- App updates (the Rust shell) still download only after the user confirms.
- Settings › About: panel bundle (built in or OTA id) and the device code for the beta list.
- **Linux (x64):** releases now include `fluxapp-<brand>-<version>-linux-x64.AppImage` (self-updating with the same confirm-first rule, `.sig`) and `.deb`. Panel bundle OTA works on Linux too. Needs update server 1.23.0 for the Linux files and download links.
- Runtime = fingerprint of `src-tauri` (`fingerprint.rs`, same as `tools/fluxapp/desktop-runtime.mjs`; CI compares them). The Mac App Store build has its own runtime (`-mas`).

## 0.3.9
- Bundles the plugin screens released since 0.3.8 (classic layout parity of every module, 10 admin languages, Flux POS screens, Donate 2.48 without the built-in payment system, Flux AI Cloud credits, Forms/Commerce/CRM/Certificates/SEO/Speed/Social updates).
- Content Security Policy allows `wss:` (and `ws://localhost`) so the Flux Realtime socket of Docker sites connects in the packaged app; before, the socket could be blocked and the panel fell back to polling.

## 0.3.8
- "Open in app" links from a site (`fluxwp://connect?site=…`) open the app, find the site and start the normal sign-in. Details in `@fluxwp/panel` 0.3.10. (0.3.7 was released once without this change, so this ships as 0.3.8.)

## 0.3.7
- FluxWP Panel (Packages, Update settings) opens as the app's own screens on macOS instead of an embedded wp-admin page. Details in `@fluxwp/panel` 0.3.9.

## 0.3.6
- Sign-in returns to the app through the `fluxwp://` link instead of a temporary local server on 127.0.0.1. The Mac App Store build no longer needs the `network.server` entitlement (App Review rejected 0.3.0 for it).
- The Mac App Store entitlements are now: sandbox, outgoing network, keychain group, user-selected files.
- The server already accepts `fluxwp://oauth/callback` for the desktop client (flx-app); no site update is needed. Sites running an old flx-app that lacks it cannot sign in from this version until flx-app is updated.

## 0.3.5
- New versions are found without pressing Check: the app checks right after start, every hour and when the window comes to the front. Details in `@fluxwp/panel` 0.3.8.

## 0.3.4
- Pages open at once: the app prepares the site's screens while a short loading screen is shown, keeps visited screens in memory and saves the cache in IndexedDB. Details in `@fluxwp/panel` 0.3.7.
- Loading screen at every start; site logo at the top of the sidebar, FluxWP logo in Settings › About; hover on the sidebar tiles; HTML entities in dashboard lists.
- Site changes (preset, plugin settings or versions) reach the app in the background without an app update.

## 0.3.3
- Updates are no longer downloaded on their own. When a new version is found the app shows "Update available: X" with a Download button; the download starts only after the user confirms, then "Restart and update" appears.
- A failed download now says "Download failed" with a Try again button instead of "Could not check"; the error text is in the tooltip.
- The app reports its real version: `tauri.conf.json` reads the version from `package.json`. 0.3.2 was built with 0.3.1 inside, so it kept offering itself as an update.
- `tauri.conf.json` carries the current updater public key (same as `updater.pub`).
- Release guard: the macOS and Windows jobs stop if the updater signature was made with a key other than `updater.pub`, or if the packaged app version differs from `package.json`.
- Note: 0.2.x builds embed the old updater key and cannot verify 0.3.x packages. Those installs need a one-time manual reinstall from the DMG.

## 0.3.2
- `react-i18next` and `i18next` are deduplicated, so module screens use the app language.

## 0.3.1
- Content-Security-Policy is set for the shell (`script-src 'self'`, no `unsafe-eval`). The dev server keeps a separate policy so Vite HMR can connect.
- The OS credential store is granted only to the main window. Separate wp-admin windows do not get those commands.
- The embedded webview may navigate only on the origin it was opened for (`about:blank` included). Other http(s) links open in the system browser; every other scheme is blocked.

## 0.3.0
- Panel artık mobil uygulamayla aynı `@fluxwp/runtime` çekirdeğini kullanır. Kenar çubuğu ve üst çubuk `flxapp/v1/config` cevabından gelir (`X-FluxWP-Platform: desktop`); config yoksa eskisi gibi `/me` menüsü durur.
- Tema hesap başına sitenin WordPress temasından (ve override'lardan) gelir. Hesap değiştirince kabuk ve tema birlikte değişir.
- Giriş: masaüstü loopback OAuth istemcisi `flx-masaustu`. Aynı siteye ikinci hesapta `prompt=login`. Kodla giriş ve uygulama şifresi de açılır.
- Yeni `@fluxwp/render-web`: manifest listeleri 1100 px ve üzerinde tablo + master-detail, sanal kaydırma; form, detay ve aksiyonlar.
- ⌘K komut paleti kabuk komutlarını ve manifest aramasını tarar. `/sync` olayları masaüstü bildirimine düşer. Menü tercihleri `/prefs` ile senkron olur.
- Gömülü wp-admin: SSO, gezinti yakalama ve köprü mesajı runtime kararını kullanır. Tauri çocuk webview `FLXApp/… (desktop; …)` user agent'ı ile açılır.
- wp-admin içine manifest ekranı: `FluxModules.mountManifest`.

## 0.2.5
- Windows sürümü: GitHub Actions macOS'la birlikte Windows'ta da derler; release'te `…-windows-x64-setup.exe` (NSIS) ve `.msi`. İmzalı güncelleme paketi varsa Windows'ta da arka planda kurulur, yoksa setup.exe açılır.
- Windows'ta yerel başlık çubuğu: macOS trafik ışıkları için bırakılan sol boşluk yalnız macOS'ta. Arama kısayolu Windows'ta "Ctrl K" yazar.
- Uygulama ikonu: FluxWP#31'deki büyük iç işaret oranı (%72,5). Windows .ico ayrı üretilir, kare neredeyse tam dolar (görev çubuğunda küçük görünmez).
- İmza secret'ları (macOS Developer ID + notarize, Windows Azure Trusted Signing ya da .pfx) varsa kullanılır, yoksa imzasız derlenir. Liste: `docs/fluxapp/README.md`.

## 0.2.4
- Sol menüdeki sabit kutucuklar WordPress'teki Flux Admin menüsü gibi davranır: açık sayfanın alt menüsü varsa o kutucuk tam genişliğe çıkıp en alta kayar, alt menüsü aşağı doğru açılır. Başka kutucuğa geçince eskisi yerine döner, yenisi aşağı kayar (animasyonlu).
- Yerel ekranların alt sayfaları (ör. Görevler › Ayarlar) web panelinde açılır.
- Flux markasının geçici logosu yerine FluxWP logosu (B · Modül): uygulama ikonu, giriş ve sol menü. Koyu temada ayrı logo (`brand.logoDark`).
- Marka rengi FluxWP indigo (#4338CA); Görevler ekranı da marka rengini alır.
- brand.mjs SVG meta verisini (c2pa) temizler; aksi halde `tauri icon` FluxWP ikonunu ayrıştıramıyordu.

## 0.2.3
- Görevler ekranı baştan yazıldı: WordPress'teki Flux Tasks arayüzünün aynısı (aynı CSS, aynı REST `flx-tasks/v1`). Ortak React ekranı (`packages/modules/src/tasks`), WP gömmesinde de kullanılabilir.
  - Sol menü: Benim görevlerim, Bildirimler, proje / klasör / liste ağacı (genişlik ayarı, gizle).
  - Görünüm sekmeleri (Liste, Pano, Takvim; ekle, adlandır, paylaş, sil), filtre, grup, sıralama, alt görevler, alanlar, toplu işlem.
  - Sürükle-bırak (@dnd-kit/core): liste sırası ve alt göreve taşıma, pano sütunları, takvimde tarih değiştirme.
  - Görev penceresi: başlık, durum, atananlar, tarihler, öncelik, etiketler, özel alanlar, açıklama düzenleyici (kontrol listesi, görsel yapıştır), alt görev tablosu, ekler, yorumlar (@bahsetme, dosya), etkinlik, yapay zekâ.
  - Toplantı listeleri: gündem (sürükle sırala), kararlar, PDF rapor.
  - Metinler WP eklentisinin çevirilerinden (TR/EN, `tools/fluxapp/flxg-i18n.mjs`).

## 0.2.2
- Otomatik güncelleme: açılışta ve 6 saatte bir güncelleme sunucusuna (`brand.updateUrl`, wp-update-server 1.4.0 `/v1/fluxapp/<marka>/…`) bakılır. İmzalı paket varsa arka planda indirilir, sol altta "Yeniden başlat ve güncelle" çıkar (Tauri updater). İmzalı paket yoksa yeni sürümün dmg'si açılır. Ayarlar › Hakkında'da elle denetleme.
- Release dosyaları marka adıyla: `fluxapp-<marka>-<sürüm>-macos-universal.dmg` (+ `.app.tar.gz`, `.sig`); sürüm notu CHANGELOG'dan.

## 0.2.1
- Sol menü: sağ kenardan sürüklenerek genişlik (200–420 px, çift tık sıfırlar), menüyü gizle/göster (⌘\\), geri/ileri (⌘[ / ⌘]) trafik ışıklarının yanında.
- Sol üstte markanın tam logosu (brand logo).
- Alt menülü öğelerde açılır/kapanır ok + hafif animasyon; etkin öğe kendiliğinden açılır.
- Sol altta hesap kartı (avatar, ad, rol · site) ve yukarı açılan hesap menüsü (profil, siteyi aç, ayarlar, hesap değiştir/ekle, çıkış). "Menüyü düzenle" düğmesi kaldırıldı, altyapısı duruyor.
- İkonlar: dashicons eşlemesi genişletildi; ikonu CSS ile çizilen ("none") FluxWP ve WP menüleri slug'dan ikon alır; http/data: ikonlar resim olarak çizilir.
- Native kaydırma: belge kaymaz, lastik efekti yok, yalnız iç paneller kayar.
- Panel görünümü: üst bar kaldırıldı, sayfa alanı tam doldurur (⌘R yeniler).
- Uygulama ikonu: macOS ızgarasında beyaz yuvarlak kare + marka ikonu (`brand.appIcon`, `tools/fluxapp/brand.mjs` üretir).

## 0.2.0 (taslak)
- Yerel modül ekranları (sunucuda `flxapp_modules` kaydı varsa menü bu ekranla açılır):
  - **Onay bekleyenler** (Flux Donate `flxb/v1/app`): liste, dekont önizleme/büyütme, onayla (sertifika sayısı), iptal (neden + bağışçıya bildir).
  - **Görevler** (Flux Tasks `flx-tasks/v1/app`): Bana atanan / Bugün / Gecikmiş, projeler, arama, hızlı ekle, tamamla, detay paneli (açıklama, kontrol listesi, yorum).
  - **WhatsApp** (Flux Chat tam REST `flx-chat/v1`, WP admin'deki ekranla aynı veri): bootstrap + sync (rev penceresi 15 sn, uyarlamalı aralık: gizli sekmede 60 sn, asistan çalışırken 3 sn, hatada geri çekilme), filtre sekmeleri + etiket çipleri + arama + sonsuz kaydırma, sabitlenen üstte, yazıyor/asistan yazıyor; tüm mesaj türleri (metin WhatsApp biçimi, görsel + büyütme, video, ses çalar 1-1.5-2×, belge, konum, kişi kartı, silinmiş), gün ayracı, 5 dk gruplama, sistem satırı, dahili not, alıntı (tıkla → orijinale atla), tepkiler, link kartı, dekont kontrol rozeti, tikler, başarısız + tekrar dene; yazma alanı (ek seç/yapıştır/sürükle, not modu, "/" hazır cevap, AI öneri, sohbet başına taslak, yazıyor sinyali); başlıkta asistan, ata, sabitle, kapat/aç; ses kaydı (ogg/opus > webm > mp4, 0.7 sn altı atılır), emoji seçici, kişi paneli (ad, etiket, atama, 900 ms otomatik kaydedilen not, eklenti bölümleri + metne ekle), yeni sohbet (canlı numara kontrolü), gelen mesajda ses + masaüstü bildirimi; mobil liste/sohbet görünümü.
- Ortak katman: `@fluxwp/ui` (bileşenler + CSS), `@fluxwp/modules` (modül ekranları + host sözleşmesi), `apps/wp-embed` (aynı ekranları WP admin'de açan bundle, çerez + nonce, `.flux-root` önekli CSS), `tools/fluxapp/embed-sync.sh`.
- Menüsüz modüller (ör. Onay bekleyenler) Başlangıç'ın hemen altına yerleşir.
- `apps/mobile` çıkarıldı: Expo uygulaması ayrı repoda olacak.

## 0.1.0 (taslak)
- Monorepo (Bun workspaces + turbo): `packages/core`, `packages/tokens`, `packages/panel`, `apps/desktop`.
- Marka sistemi: `brands/<slug>/brand.json` (ad, logo, renk, bundle id, şema, `defaultSite` + `lockSite`, `loginMethods`). Örnek Vakfı markasında yalnız tarayıcı girişi. `flux` (genel) ve white-label markalar (siteye kilitli).
- core: REST istemcisi (`_locale=user`, 401'de belirteç yenileme, `X-FluxWP-Token` yedeği), Flux App OAuth 2.0 + PKCE, API anahtarı, site keşfi, çoklu site/hesap deposu, menü/kart düzeni birleştirme, demo hesabı, i18n (TR + EN).
- panel (React): site ekleme ve giriş, hesap değiştirici, rol bazlı menü, menü düzenleme (sırala/gizle), ⌘K komut paleti, Başlangıç dashboard'u (kartları sırala/gizle), yerel ekranı olmayan menüler için panel görünümü, ayarlar (tema, dil, hesaplar).
- desktop (Tauri 2, macOS): Keychain'de belirteç, 127.0.0.1 loopback OAuth, CORS'suz HTTP, panel sayfaları ayrı pencerede (`FLXApp/` user agent ile menüsüz görünüm).
