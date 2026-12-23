# Changelog

## 3.0.0

- Sürüm numarası 3.0.0 oldu: bütün FluxWP eklentileri artık aynı numaradan devam ediyor. Ayarlar ve veriler aynen kalır.
- Eklentinin dosyaları her istekte değil, yalnız gerektiğinde yüklenir; panel ve site daha az bellek kullanır.

## 0.5.0

- Dosya yöneticisi ve düzenleyici panelin yeni ortak görünümünde: düğmeler, menüler, pencereler, çöp kutusu ve ayarlar diğer ekranlarla aynı. Çoklu seçim, sağ tık, sürükleyip bırakma ve kısayollar aynen durur.
- Sağ tık menüsü klavyeyle de kullanılır: menü tuşuyla açılır, oklarla gezilir, sağ ok alt seçenekleri açar, Esc dosyaya geri döndürür. Telefonda menü alttan açılır.
- Dosya türlerinin ve kodun renkleri açık ve koyu temada okunur. Telefonda çöp kutusu satırları taşmaz.
- Düzeltme: çöp kutusu, hareketler ve ayarlara giden bağlantılar (`#trash`, `#activity`, `#settings`) yeniden doğru bölümü açar.

## 0.4.7

- Ekranlar panelin renklerini birebir kullanıyor: düğme, menü, sekme ve satırların üzerinde, basılı, seçili ve odak halleri her yerde aynı. Koyu temada kart ve alanlar çevresiyle aynı tonda; telefonda açılır menüler alttan tam genişlikte açılır.
- Sayfalar daha az iş yükler: ayarlar tek sorguda okunur, eklentinin dosyaları her açılışta yeniden taranmaz, ekranın verisi yalnız gereken GraphQL şemasıyla hazırlanır (Flux GraphQL 0.10.0 ile).
- Düzeltme: düzenleyiciden eski bir sürüm geri yüklenince açık dosya boş görünüyordu; bu hâliyle kaydedilirse dosyanın içi siliniyordu. Artık geri yüklenen metin açılır ve sonrasında yazılanlar kaydedilmemiş sayılır.

## 0.4.6

- Tarayıcıya gönderilen statik dosyalar artık ortak /assets/ dizininde içerik değişene kadar sabit kalan adlarla yayımlanır. Eski dosya adreslerini kullanan sayfa ve CDN önbelleklerini güncellemeden sonra temizleyin.

## 0.4.5
- **Güncelleme sırasında ekran çökmez** (Ahmet): site bakımdayken (eklenti güncellemesi) GraphQL'in 503 cevabı artık veri sanılmıyor; ekran "Bu ekran yüklenemedi" diye komple düşmüyor. Okuma ~2,5 dakika kendiliğinden tekrar denenir; bu sırada ekranın üstünde "Site şu an yanıt vermiyor, yeniden deneniyor…" çubuğu görünür, ekran kullanılabilir kalır. Denemeler biterse çubukta "Tekrar dene" düğmesi olur ve arka planda 20 sn'de bir denenmeye devam eder.
- Bir ekran yine de hata verirse "Tekrar dene" ile sayfayı yenilemeden yeniden açılır; site bakımdan çıkınca kendiliğinden geri gelir.

## 0.4.4
- Multisite ağlarında dış MCP istemcileri yalnız seçili sitenin etkin temasını okuyabilir. Yazma açıksa yalnız o sitenin kendine ait alt temasındaki CSS ve JSON dosyaları düzenlenebilir.

## 0.4.3
- Yönetim ekranları için dil katalogları güncellendi.


## 0.4.2
- Uyarı rozetlerinin (sekme güncelleme sayacı, yavaş istek işareti) içindeki yazı beyaz; koyu modda rozet zemini daha koyu amber. Ortak modül paketi yenilendi.

## 0.4.1
- Panel yüzeyleri (düğme, etiket, kenarlık) krem yerine nötr gri; ortak modül paketi yenilendi.

## 0.4.0
- **Klasik ekran kaldırıldı.** Flux Files yalnız React ekranıyla açılır; "Klasik görünüm" menü öğesi, görünüm değiştirme (`flxfm_ui`) ve eski istemci (assets/app.js, app.css) silindi.
- Ekran açılamazsa (Flux GraphQL hazır değil, paket dosyası eksik, bundle yüklenmedi) boş sayfa yerine "Bu ekran yüklenemedi" kutusu ve **Sayfayı yenile** düğmesi çıkar.

## 0.3.1
- wp-admin ekranı Flux GraphQL ekran kabuğundan açılır: ilk veri PHP'de sayfaya basılır (yükleniyor göstergesi yok), menüden diğer Flux ekranlarına sayfa yenilenmeden geçilir. Ekranın parçaları sayfa başında birlikte iner (modulepreload).
- Ortak modül paketi yenilendi.

## 0.3.0
- FluxWP mobil uygulamasında Dosyalar native çizilir (ortak manifest `app/manifest.json`, GraphQL): klasörlerde gezinme, dosya içeriği ve bilgisi, yeni klasör, yeniden adlandır, çöp kutusuna taşı, çöp kutusundan geri al. Düzenleme panelde.

## 0.2.0
- New React file manager screen is the default in wp-admin: same features as before (list/grid, tree and editor, search, trash, activity log, versions with diff, sharing, settings, AI explain/edit, chunked uploads), now on GraphQL. The classic screen stays one click away ("Classic view", remembered per user).
- GraphQL API (Flux GraphQL 0.2+): folder, file, search, size, disk, versions, trash and log queries; write, rename, move, copy, zip, trash and settings mutations. All require `flxfm_manage`. See docs/flx-files/GRAPHQL.md.
- Service layer shared by REST, GraphQL and the classic screen; REST output unchanged.
- Uploads and downloads stay on REST/admin-post.
- Requires PHP 8.1.

## 0.1.1
- The screen fits the window: the page no longer scrolls; the file list, the editor's folder tree and the file content scroll on their own. Works on mobile too.
- AI explain and AI edit open as a panel right under the editor toolbar instead of a modal; the file stays visible.
- Refreshing the folder tree updates it in place: open folders stay open and only changed rows are added or removed.
- Storage shows what the hosting account uses (measured in the background, cached for 12 hours) against the new "Disk quota (GB)" setting, not the whole server disk.
- The "⋯" button uses the normal button style in the light theme.

## 0.1.0

- New plugin: modern file manager for WordPress administrators.
- Browser: list and grid views, sorting, breadcrumbs with history, name and content search, right-click menu (open, new, download as ZIP, archive, extract, cut/copy/paste, duplicate, copy or move to, copy path, info, permissions, share, versions, rename, delete), keyboard shortcuts, drag and drop moving.
- Uploads: drag and drop files and whole folders, chunked uploads that work past the hosting upload limit, conflict prompt.
- Editor: file tree, tabs, WordPress CodeMirror with syntax highlighting, find and replace, Ctrl/⌘ + S, conflict check when the file changed on the server.
- Safety: never leaves the WordPress folder (no `..`, no symlinks outside), protected paths (wp-config.php, .htaccess, core folders, the plugin itself) cannot be moved or deleted, deletes go to a trash (30 days by default), every save keeps the previous version (10 by default) with diff and restore, Activity log of every change (panel, AI chat, MCP).
- Flux AI: "Explain with AI" and "Edit with AI" in the editor (shows a diff, nothing is saved until you apply and save). Secret files (wp-config.php, .env, keys) are never sent.
- MCP and AI chat tools: `flxfm_list`, `flxfm_read`, `flxfm_search`, `flxfm_info`, `flxfm_activity`, `flxfm_trash_list`, `flxfm_write`, `flxfm_replace`, `flxfm_mkdir`, `flxfm_move`, `flxfm_copy`, `flxfm_delete`, `flxfm_restore`. Changes ask for approval in the chat; external MCP clients are read-only unless allowed in Settings; code files need a separate setting.
- Document library on the site: share an uploads folder and show it with `[flx_files folder="…"]` (subfolders, search, download).
- System check rows, Turkish and English translations.
