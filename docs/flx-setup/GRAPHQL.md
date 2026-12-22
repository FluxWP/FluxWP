# FluxWP Panel GraphQL API

Uç: `/graphql` (Flux GraphQL 0.2.0+). İşlemler `plugins/flx-setup/graphql/operations/*.graphql`, tipleri `@fluxwp/graphql` (`FlxSetupPackages`, `FlxSetupStepRun` …).
Yetkiler: paket okuma/çalıştırma `update_plugins` (kurulum adımları `install_plugins`), ayarlar ve kaynaklar `manage_options`. Site anahtarı ve kaynak anahtarları hiçbir alanda dönmez (`hasKey`, `keyFromConfig`).
Mutation çıktı alanları boş olabilir: INVALID_INPUT/CONFLICT durumunda yalnız `errors` dolar.

## Paketler

```graphql
query { flxSetupOverview { connection { state title message checkedLabel } tabs { tab count updates } updateCount autoCheck backup { ready } } }
query { flxSetupPackages(tab: ALL, search: "tasks", onlyUpdates: false, first: 50) { nodes { key name state installed latest autoUpdate { mode id } requires { name state } } pageInfo { hasNextPage endCursor } } }
```

`first` en çok 50 (Flux GraphQL `max_page`); ekran sayfaları art arda çeker.

Kurma/güncelleme: önce `flxSetupPlan(slugs, wpKeys, all, activate)` adımları verir (önce gerekli eklentiler), sonra her adım `flxSetupStepRun(input: {kind, slug, id, version})` ile tek tek çalışır (yedek alınır). `flxSetupManage(op, slugs, wpKeys)` etkinleştirir / kapatır / siler / otomatik güncellemeyi açıp kapatır. Anahtarlar: FluxWP paketi için slug, diğerleri için `p:<eklenti dosyası>`, `t:<tema klasörü>`, `lang`, `core`.

## Geçmiş ve yedekler

`flxSetupHistory(page)`, `flxSetupBackupsDelete(mode: ONE|SELECTED|ALL, ids)`, `flxSetupRetentionSave(days)` (Flux Backup gerekir).

## Ayarlar ve kaynaklar

`flxSetupSettings`, `flxSetupSources`, `flxSetupSettingsSave(server, key, clearKey, auto, health, usage)`, `flxSetupSourceAdd(url, name, key)`, `flxSetupSourceChange(op: REMOVE|TOGGLE|UP, id)`.

## Sistem

`flxSetupSystemChecks` (sistem kontrolüne eklenen satırlar), `flxSetupGraphqlStatus`.

## Ön ayarlar

Yetki `flxk_cap` (varsayılan `manage_options`); eksik eklenti kurmak ayrıca `install_plugins` ister. Servis: `FLXK_Presets_Service`; motor (`engine.php`, `importers.php`, `patches.php`, `export.php`) aynıdır.

```graphql
query { flxSetupPresetPreview(kind: PRESET, id: "flux-demo", mode: APPLY) { counts { add change manual keep same } groups { key label rows { target parent what status old { text } new { text } } } } }
mutation { flxSetupPresetApply(input: { kind: PRESET, id: "flux-demo", mode: APPLY, selected: ["profile:name"], force: [] }) { message written kept run problems errors { code message } } }
mutation { flxSetupPresetRevert(input: { run: "…" }) { message restored skipped } }
```

```graphql
query { flxSetupPresetPreview(kind: PRESET, id: "flux-demo", mode: APPLY, variant: "dernek", siteData: true, pages: [{ key: "iletisim", mode: APPEND, pageId: 12 }]) { base pages { key title purpose mode pageId page reason } sitePages { id title } details { label value source } } }
mutation { flxSetupPresetPreviewLink(input: { kind: PRESET, id: "flux-demo", variant: "dernek", selected: ["content:page:iletisim"], target: "content:page:iletisim" }) { after before } }
mutation { flxSetupPresetContinue(input: { run: "…" }) { finished done total message } }
```

- Sayfa seçimi (1.11.0): `pages[].mode` `NEW`, `APPEND`, `REPLACE`, `SKIP`, `UPDATE`. Önizleme öneriyi (`pages`) ve gerekçesini verir; uygulama aynı seçimle çağrılır. `siteData: true` sitede bulunan kurum bilgilerini de önerir. `variant` ön ayarın başlangıcıdır.
- `base`: onay bekleyen bölüm değişikliğinin önizlemesinde sayfanın parmak izi; uygulamaya geri verilir. Sayfa arada değiştiyse `CONFLICT` (`base`) döner. Ön ayarda boştur: uygulama sitenin o anki haliyle yeniden karşılaştırır, elle değişen yine korunur.
- Uygulama uzun sürerse `finished: false` döner; ekran `flxSetupPresetContinue` ile sürdürür. Yarıda kalan `flxSetupPresets.unfinished` alanındadır.
- `flxSetupPresetPreviewLink`: gerçek ön yüzde önizleme; yalnız isteyen kullanıcı, 1 saat, bir kez. `before` sayfanın şimdiki adresidir.
- Okuma: `flxSetupPresets`, `flxSetupPresetPreview`, `flxSetupPresetHistory(page)`, `flxSetupPresetTools`, `flxSetupProfile`.
- Yazma: `flxSetupPresetApply`, `flxSetupPresetContinue`, `flxSetupPresetPreviewLink`, `flxSetupPresetRevert`, `flxSetupPresetRemove`, `flxSetupPresetUpdateSkip`, `flxSetupPresetPatchReject`, `flxSetupPresetRequirements`, `flxSetupPresetImport`, `flxSetupPresetSettingsSave`, `flxSetupProfileSave`.
- `kind`: `PRESET`, `UPDATE` (`update` = migration kimliği), `PATCH`. `mode`: `APPLY`, `FILL` (yalnız boşlar).
- Satır anahtarı `target` motorun hedefidir (`profile:name`, `wp:page_on_front`, `option:…`). `#` sonrası varsa satır, `parent` hedefinin alt satırıdır (`content:page:ana-sayfa#giris`).
- Önizleme sayfalanmaz: seçim, sayaçlar ve "bunlar da gerekli" uyarısı bütün satırları birlikte ister. Uzun değerler kısaltılır, değişmeyen satırlar yalnız `same: true` ile gelir.
- Gizli ayar değerleri dönmez; yerinde `••••` yazar.
- Dışa aktarma dosyası GraphQL ile değil, imzalı `admin-post.php?action=flxk_export` adresiyle iner (`flxSetupPresetTools`).

## Sihirbaz

`flxSetupWizard` bütün adımların verisini verir. Kurulum planı ve adımları Paketler'dekiyle aynıdır (`flxSetupPlan`, `flxSetupStepRun`). `flxSetupWizardReport` izin verilmişse anonim özet kaydeder.

Flux GraphQL henüz yokken `admin.php?page=flx-setup-wizard` küçük bir PHP hazırlık ekranı basar (`includes/onboarding-prepare.php`): `flxu_step` AJAX adımıyla Flux GraphQL'i kurar, sonra sihirbazı açar.

`flxSetupWizardStep(kind, value)`, `flxSetupWizardUpdates`, `flxSetupWizardLogo(uploadId)`; logo `POST /wp-json/flx/v1/upload` (`context=flx-setup/logo`, `file`) ile yüklenir.
