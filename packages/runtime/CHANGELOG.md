# @fluxwp/runtime

## 0.4.6
- The persisted cache keeps every query that has data. A failed refresh (no connection) no longer drops the saved config, menu and lists.
- `edit.php`, `users.php` and other plain admin pages in manifest routes no longer claim another page, post type or taxonomy on the same file (@fluxwp/manifest 0.2.2, which also reads `*_gmt` dates as UTC).

## 0.4.5
- `WaEngine` (REST, mobile inbox) takes `realtime?: RealtimeFeed`: a `chat.` signal syncs at once (a signal during a sync queues one more), polling falls to the 120 s safety net while connected and returns to normal as soon as the socket drops. Without the option nothing changes.

## 0.4.4
- Bridge `dialog` message (`confirm`/`alert`/`prompt`/`choice`/`menu`) and `dialogAnswer()`: flx-app 0.9.5 asks the app to open site windows natively. `toast` carries `tone`.
- `Renderer.preferWeb(manifest)` / `ResolveEnv.preferWeb`: picked manifests open the site's own page in the webview (targets, menu items, link capture); `native` and `web` screens and core manifests are unaffected.

## 0.4.3
- Tasks engine: `resume()` picks up polling after `dispose()` without a fresh boot, so a screen that was kept hidden shows its loaded tasks at once.

## 0.4.2
- `list.all` metni (10 dil): aç/kapa filtrelerinin "Tümü" seçeneği.

## 0.4.1
- Form alanı ve aksiyon sorusu seçenekleri bir manifest kaynağından gelebilir (`options: {source, path, value, label}`; `label` alan yolu ya da şablon). Kaynak ekranlarla aynı önbelleği kullanır.
- Form gönderiminde `number` / `money` sayı olarak gider (boşsa hiç gönderilmez), virgüllü yazılan `tags` diziye çevrilir (GraphQL Int/Float ve liste alanları için).

## 0.4.0
- Manifest kaynakları, aksiyonlar ve form kayıtları GraphQL'den de çalışır (`graphql: {op, id, variables, data}`). İstek yalnız persisted `queryId` taşır (strict sorgu modu), sorgular önbelleklenebilir GET, mutation POST. Sayfalama/arama/filtre değerleri değişken olur (`first`/`after`, `pageInfo.hasNextPage` → `paging.has_next`). İlk GraphQL hatası ya da payload `errors { code message field }` `ApiError` olur; alan hataları formda alanın altında görünür.

## 0.3.6
- `NavEntry.children`: a package's wp-admin sub-pages, so drawers and sidebars can list its sub-tabs.

## 0.3.5
- Giriş öncesi `loadBootstrap` da kayıtlı istemci geliştiricisinden geçer (FluxApp GraphQL taşıyıcısı).


## 0.3.3
- Flux AI stream request omits cookies (token only).

## 0.3.2
- `flxai-chat` (Flux AI site manifest chat screen) is a known native screen id.

## 0.3.1
- A panel link whose own screen is a web page stays in the same webview. Before, it pushed a new webview on the same page, which SSO-redirected back and pushed again forever (endless spinner on Home / FluxWP Panel).

## 0.3.0
- Chat engine: `deleteMessage(m, scope)` keeps the returned row (content stays, folded on screen); `channel` view filter. `deleteNote` still works.

## 0.2.4
- The AI stream URL is resolved before the access token is attached.

## 0.2.3
- Support ten shared locales, English translation keys and Arabic direction for WordPress embeds and shared screens.

## 0.2.2

- Hesabın simgesi `/me` ya da bootstrap markasından güncellenir. Site simgesi boşsa tema veya Flux Admin logosu kayda yazılır; hesabı silmeden logo gelir.

## 0.2.1

- Yazı kaydı düzenleyicinin HTML gövdesini de gönderir. Gövde boşsa eskisi gibi yalnız başlık ve özet gider.

## 0.2.0

- Shared module engines for the native screens: WhatsApp and Tasks (platform ports instead of `document` / `localStorage`), plus post, media, social, studio, AI stream and TV remote helpers.
- Picked-file uploads go through `uploadPickedMedia`. Form fields keep `uploadMedia`.
