# flx-setup 1.11.0

- Faz: 1
- Durum: ✓
- PR: #308

`gql/flx-setup-1` (dal `claude/project-thread-hdhayh`): servis katmanı (`FLXK_Packages/Settings/Wizard/System_Service`), 10 sorgu + 12 mutation, 18 kayıtlı işlem, sözleşme testi 69/69. React ekranları Paketler (`flxk-packages`) ve Ayarlar (`flxk-settings`) klasikle eşit, wp-admin varsayılanı; Flux GraphQL yoksa klasik ekran + kurulum düğmesi. Kurulum sihirbazı GraphQL kullanır (admin-ajax yedek), logo ortak yükleme ucuyla. Eşleme `ESLEME/flx-setup.md`

1.10.0 (dal `t3/setup-react-screens`): Ön ayarlar (`flxk-presets`) ve kurulum sihirbazı (`flxk-wizard`) React + GraphQL. Klasik panel, `admin_post_flxk` işleyicisi (JSON indirme `flxk_export` kalır) ve `wp_ajax_flxk_onboarding_*` kaldırıldı. Sözleşme testi 172/172.

1.11.0 (dal `t3/preset-sections`): bölümlü ön ayar sayfaları, sayfa bazında seçim, ön yüz önizlemesi, adım adım uygulama, bölüm değişikliklerinin onayı. Yeni: `flxSetupPresetContinue`, `flxSetupPresetPreviewLink`; önizleme ve uygulamaya `pages`, `siteData`, `variant`, `base`. Alan kaldırılmadı. Sözleşme testi 195/195 (bölüm denetimleri Flux Blocks etkinken çalışır).

Açık borç: Flux GraphQL çalışmazken Paketler ekranının PHP yedeği (`FLXU_Admin::render()`) duruyor.
