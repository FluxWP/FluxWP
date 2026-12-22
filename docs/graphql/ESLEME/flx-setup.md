# FluxWP Panel (flx-setup): klasik → GraphQL eşlemesi

Paket sürümü: 1.11.0 · Önek: `flxk_` (güncelleyici `flxu_`) · Sahip thread: Faz 1 / flx-setup · Durum: PR bekliyor

## Özet

- Servisler: `includes/services/` (`FLXK_Packages_Service`, `FLXK_Settings_Service`, `FLXK_Presets_Service`, `FLXK_Sections_Service`, `FLXK_Section_Merge`, `FLXK_Section_Patches_Service`, `FLXK_Site_Service`, `FLXK_Preview_Service`, `FLXK_Wizard_Service`, `FLXK_System_Service`, `FLXK_Val`). Klasik işleyiciler ve GraphQL aynı servisi çağırır.
- Kapsam dışı: ön ayar motoru (servis onu çağırır, kural kopyalamaz), güncelleme sunucusu protokolü (REST), depo anahtarları (hiçbir alanda dönmez).
- REST uçları: yok (güncelleme sunucusu istemcisi dışarıya konuşur). Yeni: ortak yükleme ucu bağlamı `flx-setup/logo`.

## AJAX / admin-post → GraphQL

| Klasik | → GraphQL | cap |
|---|---|---|
| `flxu_check` (admin-post + ajax) | `flxSetupCheck` | `update_plugins` |
| `flxu_plan` (ajax) | `flxSetupPlan(slugs, wpKeys, all, activate)` | `update_plugins` ya da `install_plugins` |
| `flxu_step` (ajax) | `flxSetupStepRun(kind, slug, id, version)` | aynı |
| `flxu_manage` (admin-post) | `flxSetupManage(op, slugs, wpKeys)` | `update_plugins` |
| `flxu_auto` (ajax) | `flxSetupAutoUpdateSet(type, id, on)` | `update_plugins`/`update_themes` |
| `flxu_save` | `flxSetupSettingsSave` | `manage_options` |
| `flxu_source` (add/remove/toggle/up) | `flxSetupSourceAdd`, `flxSetupSourceChange` | `manage_options` |
| `flxu_backups` (sil / saklama) | `flxSetupBackupsDelete`, `flxSetupRetentionSave` | `manage_options` |
| `flxk_onboarding_step` / `_updates` / `_logo` (kaldırıldı) | `flxSetupWizard`, `flxSetupWizardStep`, `flxSetupWizardUpdates`, `flxSetupWizardLogo` (+ yükleme ucu) | `install_plugins` (filtreli) |
| `flxk_tm_funnel` (kaldırıldı) | `flxSetupWizardReport` | aynı |
| `admin_post_flxk`: uygula, geri al, kaldır, atla (kaldırıldı) | `flxSetupPresetApply`, `flxSetupPresetRevert`, `flxSetupPresetRemove`, `flxSetupPresetUpdateSkip` | `flxk_cap` |
| `admin_post_flxk`: yama onay / ret, eksik eklentiler, içe aktarma, MCP ayarı (kaldırıldı) | `flxSetupPresetApply(kind: PATCH)`, `flxSetupPresetPatchReject`, `flxSetupPresetRequirements`, `flxSetupPresetImport`, `flxSetupPresetSettingsSave` | `flxk_cap` (+ `install_plugins`) |
| `admin_post_flxk`: kurum profili (kaldırıldı) | `flxSetupProfile`, `flxSetupProfileSave` | `flxk_cap` |
| (yeni, 1.11.0) yarıda kalan uygulamayı sürdür, ön yüzde önizle | `flxSetupPresetContinue`, `flxSetupPresetPreviewLink` | `flxk_cap` |
| `flxk_export` (admin-post) | kalır: dosya indirme, adresi `flxSetupPresetTools` verir | `flxk_cap` |

## Okuma

`flxSetupOverview`, `flxSetupPackages` (connection, tab/search/onlyUpdates), `flxSetupPackage`, `flxSetupHistory`, `flxSetupSettings`, `flxSetupSources`, `flxSetupConnection`, `flxSetupSystemChecks`, `flxSetupGraphqlStatus`, `flxSetupPresets`, `flxSetupPresetPreview`, `flxSetupPresetHistory`, `flxSetupPresetTools`, `flxSetupProfile`, `flxSetupWizard`.

## Ekranlar

| Klasik sayfa | React modül | Not |
|---|---|---|
| Paketler (`flx-setup`) | `flxk-packages` | Varsayılan; kullanıcı meta `flxk_ui=classic` klasiğe alır. |
| Ayarlar (`flx-setup-settings`) | `flxk-settings` | Aynı. |
| Kurulum sihirbazı (`flx-setup-wizard`) | `flxk-wizard` | `layout: full`. Flux GraphQL yoksa önce PHP hazırlık ekranı onu kurar. |
| Ön ayarlar (`flx-setup-presets`, `flx-presets`) | `flxk-presets` | Sekmeler ve önizleme adresin `#/…` bölümünde; eski `tab`, `preview`, `mode`, `migration`, `patch`, `same` argümanları aynı yere açılır. Tema 0.10.12+ aynı panelleri Tema Ayarları'nda sekme olarak gösterir. |
