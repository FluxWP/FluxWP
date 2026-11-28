# Desktop OTA: panel bundle updates (self-hosted, like Expo Updates)

**English** · [Türkçe](#türkçe)

The FluxWP desktop app (Tauri, `apps/desktop`) has two parts. The **shell** (Rust, `src-tauri`) changes rarely and is updated as an app release, only after the user confirms. The **panel bundle** (`apps/desktop/dist`: panel, all `@fluxwp/modules` screens, translations) comes from our own update server ([FluxWP/updater](https://github.com/FluxWP/updater) 1.23.0+), the same way the mobile app gets its JS ([docs/mobile/OTA.md](../mobile/OTA.md)).

```
GitHub Actions "Desktop OTA update" (push to main, or by hand)
  bun run --filter @fluxwp/desktop build → manifest (index.html + every file, sha256) → signed with FLUX_OTA_PRIVATE_KEY
  → POST <server>/v1/expo/<brand>/{assets,publish}   platforms macos + windows + linux   (FLUX_OTA_PUBLISH_KEY)
app (src-tauri/src/ota.rs)
  ← GET <server>/v1/expo/<brand>/manifest   expo-platform (macos|windows|linux), expo-runtime-version, expo-channel-name
  verifies the signature with brands/<brand>/ota-certificate.pem, every file's sha256, stores it in app data
  next launch: serves it on fluxapp://localhost instead of the bundle built into the app
```

- **Silent.** The app checks 4 s after start, every hour and when accounts change. A new bundle downloads in the background and is used from the next launch. The open window never changes under the user.
- **Own scheme.** The main window opens on `fluxapp://localhost` (Windows: `http://fluxapp.localhost`); ota.rs serves the downloaded bundle there and falls back to the embedded files. The origin is the same for built-in and downloaded bundles, so sign-ins and the cache survive updates (0.4.0 changed it once from `tauri://localhost`, so 0.3.x site lists were not carried over). HTML gets the CSP from `tauri.conf.json`; `script-src 'self'` is not relaxed, and the publish step refuses an `index.html` with an inline script.
- **Only signed code runs.** The shell holds every account's tokens in the Keychain, so it never loads screen code from a site. A bundle runs only if the brand's OTA certificate verifies its manifest and every file matches its sha256.
- **Runtime.** `desktop-<24 hex>` = fingerprint of the shell: `src-tauri` Rust sources, `Cargo.toml`/`Cargo.lock` (without the app's own version line), capabilities, permissions and the CSP. A bundle reaches only shells built from the same code. Bumping the app version alone does not change it. The Mac App Store build adds `-mas` (its bundle is built with `VITE_APP_STORE=true`, without the self-updater). `fingerprint.rs` (build.rs) and `tools/fluxapp/desktop-runtime.mjs` must stay in step; FluxWP CI (`desktop-runtime` job) compares them, and the desktop release prints the runtime in its summary.
- **New shell, clean start.** An app update with a different runtime drops downloaded bundles and runs its own until a bundle for the new runtime is published.
- **Start check.** The page calls `ota_ready` once it has drawn. A bundle that never does in two launches is marked bad and the built-in bundle runs; that update id is not downloaded again.
- **What OTA cannot change:** Rust code, plugins, capabilities, CSP, icons, the app name. Those need an app release (and give a new runtime).

## When it publishes

- **Push to main** that touches `packages/**`, `apps/desktop/**` (not `src-tauri`), `brands/flux/**` or `bun.lock`: builds and publishes for the `flux` brand on the channel in the repository variable `FLUX_DESKTOP_OTA_CHANNEL` (`production` when unset; `beta` sends main to beta testers first; `off` stops automatic publishing). If the files are the same as the served update, nothing is published.
- **By hand:** Actions › Desktop OTA update › brand, channel, `publish` or `rollback`, `force`.
- If `src-tauri` changed in the same commit, the bundle is published for the new runtime, which no installed app has yet (the summary warns). Release the desktop app first.

## Private plugin screens

Plugins kept in a private repository (built with `@fluxwp/plugin-kit`) can open natively too. Set the repository variable `FLUX_EXTRAS_REPO` (`owner/name`) and the secret `FLUX_EXTRAS_TOKEN` (read access to that repository). The workflow checks it out, `tools/fluxapp/desktop-extras.mjs` copies every `plugins/<slug>/screens/` that exports `screens` into `apps/desktop/extras/` (ignored by git), and the panel registers them next to `@fluxwp/modules` (`packages/panel/src/modules/registry.ts`). A screen may import only what the runtime gives plugins (react, react-i18next, i18next, @tanstack/react-query, @fluxwp/core|ui|graphql|host|tokens); anything else stops the publish.

- The private repository starts a new bundle with `repository_dispatch` type `extras-screens` (a token with *Actions: write* or *Contents: write* on this repository).
- The screens become part of the signed bundle, which anyone can download from the update server, the same as they already ship to every site in the plugin's own assets. Keep secrets out of screen code.
- The app's built-in bundle (release builds) carries only this repository's screens; private ones arrive with the first OTA update.

## Beta

Same lists as mobile on the update server (OTA updates › Beta): the device code is in the app under Settings › About (click copies it), users as `site#userID`. Publish with channel `beta`; *Promote to stable* serves the same signed bundle on `production`.

## Roll back

- Update server panel › *Apply* an earlier update for the slot (no new signature).
- Actions › Desktop OTA update › `rollback`: a signed `rollBackToEmbedded` for the current runtime (and `-mas`). Apps return to their built-in bundle on the next launch.

## Setup

Nothing new beyond the mobile OTA setup: the same `FLUX_OTA_PRIVATE_KEY` and `FLUX_OTA_PUBLISH_KEY` secrets and the same `brands/<brand>/ota-certificate.pem`. `tools/fluxapp/brand.mjs` writes `src-tauri/ota.brand.json` (update server, brand, channel, the certificate's RSA public key); `build.rs` bakes it in. Without the certificate or an update server the app always runs its built-in bundle. Update server 1.23.0 or newer is needed (platforms `macos`, `windows`, `linux`). The first app release with OTA is desktop 0.4.0; older apps never ask.

---

## Türkçe

Masaüstü uygulaması iki parça: **kabuk** (Rust, `src-tauri`) seyrek değişir ve uygulama sürümü olarak, kullanıcı onaylayınca iner. **Panel paketi** (`apps/desktop/dist`: panel, tüm modül ekranları, çeviriler) mobil OTA gibi kendi güncelleme sunucumuzdan gelir.

- **Sessiz:** açılıştan 4 sn sonra, saatte bir ve hesaplar değişince sorar; yeni paket arka planda iner, sonraki açılışta devreye girer. Açık pencere değişmez.
- **Kendi adresi:** ana pencere `fluxapp://localhost` (Windows'ta `http://fluxapp.localhost`) üzerinden açılır; gömülü ve indirilen paket aynı origin'de, güncellemede girişler ve önbellek kaybolmaz. 0.4.0'da origin bir kez değişti, 0.3.x site listesi taşınmadı. CSP `tauri.conf.json`'daki gibi, `script-src 'self'` gevşemez.
- **Yalnız imzalı kod:** manifest OTA sertifikasıyla, her dosya sha256 ile doğrulanır. Ekran kodu asla siteden yüklenmez.
- **Runtime:** kabuğun parmak izi (`desktop-<24 hex>`, App Store yapısında `-mas`). Paket yalnız aynı Rust koduyla derlenmiş kabuklara gider; yalnız sürüm numarası değişince runtime değişmez. Yeni kabuk eski paketleri atar.
- **Açılış denetimi:** sayfa çizilince `ota_ready` der; iki açılışta demeyen paket "bozuk" sayılır, gömülü paket açılır.
- **Yayın:** main'e push (panel/modül/masaüstü web değişikliği) `FLUX_DESKTOP_OTA_CHANNEL` kanalına yayınlar (boşsa `production`, `beta` önce test edenlere, `off` kapatır). Dosyalar sunulanla aynıysa yayın yapılmaz. Elle: Actions › Desktop OTA update.
- **Özel eklenti ekranları:** `FLUX_EXTRAS_REPO` değişkeni + `FLUX_EXTRAS_TOKEN` secret'ı varsa iş akışı o repoyu çeker, `plugins/<slug>/screens` ekranlarını pakete katar (yalnız runtime'ın verdiği paketleri import edebilir). Özel repo `repository_dispatch` (`extras-screens`) ile yeni paket ister. Ekranlar imzalı pakette herkese açık indirilir; sitelerde zaten olduğu gibi. Gömülü pakette yok, ilk OTA ile gelir.
- **Beta:** cihaz kodu Ayarlar › Hakkında'da (tıklayınca kopyalanır); sunucu panelinde mobil ile aynı liste.
- **Geri alma:** sunucu panelinde eski güncellemeyi *Uygula*, ya da iş akışında `rollback` (gömülü pakete dönüş).
- **Kurulum:** mobil OTA ile aynı secret'lar ve sertifika; ek kurulum yok. Güncelleme sunucusu 1.23.0+, masaüstü 0.4.0+.
