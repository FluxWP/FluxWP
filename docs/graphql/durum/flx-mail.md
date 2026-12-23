# flx-mail 1.37.0

- Faz: 3
- Durum: ✱
- PR: #332

Parça 1 uygulandı: Ayarlar, E-postalar (şablon düzenleyici dahil), Kayıtlar ve Sistem kontrolü GraphQL üzerinden (`FlxMailSettings`, şablon, kayıt ve sistem sorguları; ayar, şablon, önizleme, test, DNS, WooCommerce marka ve IMAP test mutasyonları). React ekran `flxi-mail` wp-admin’de varsayılan; klasik görünüm `flxi_ui` ile duruyor. Sözleşme testi `tools/tests/wp-graphql/flx-mail/contract-test.php`. Gizli değerler yazma-yalnız: okuma sabit `••••••••` maskesi döner (parolanın hiçbir karakteri değil), `__clear__` ve wp-config sabit reddi yalnız GraphQL yolunda; klasik form ve MCP main davranışını korur (geçersiz e-posta varsayılana düşer, form kaydı sürer). Keşfedilen e-postalar kaynak eklentiye göre gruplanır, `wc/` anahtarlarında `enabled` WooCommerce'in kendi durumundan okunur. Dar ekranda E-postalar listesi düzeltildi. Parça 2 bağlantılar ve WhatsApp Cloud, parça 3 gönderim / kuyruk / kara liste, parça 4 posta kutusu.

## İstisnalar

| Uç / akış | Paket | Neden | GraphQL tarafı |
|---|---|---|---|
| WhatsApp Cloud webhook `GET`+`POST /wp-json/flxi/v1/wacloud/{id}/webhook` | flx-mail | Meta belirli URL'e doğrulama GET'i ve imzalı POST atar | GraphQL’de yalnız `appSecretMissing`; kurulum bilgisi REST `wacloud/{id}/setup`. Webhook URL’si kalır |
| Posta kutusu eki `GET /wp-json/flxi/v1/mailbox/item/{id}/attachment` | flx-mail | Ham dosya baytı; GraphQL JSON döner | `flxMailMailboxMessage.files`: ad, boyut, tür ve adres. Bayt bu URL’de kalır |
| Toplu e-posta çıkışı `/?flxi_unsub=` ve eski `yti_unsub` (`GET`+`POST`) | flx-mail | E-posta istemcisi ve RFC 8058 List-Unsubscribe bu URL'e gider | `flxMailSettings.unsubscribedCount` (sayı). Çıkış URL’si kalır |
| WP-Cron `flxi_run_queue`, `flxi_netgsm_poll`, `flxi_mailbox_sync`, `flxi_daily` | flx-mail | Zamanlayıcı kancası. Hostinger cron'u tetiklemez | `flxMailQueueRun` ve `flxMailMailboxSync` ekran açıkken bir dilim ilerletir. Kancalar kalır; günlük temizlik mutation değil |


1.24.0: tüm İletişim sayfaları `flx_admin_screen` kabuğunda, sayfa başına preload (`flxi_preload_for`). Gönder/Kuyruk/Kara liste/Bağlantılar ada (PHP formu gizli basılır, ekran taşır); sırada React. Klasik şablon/kayıt/ayar/sistem sayfaları ve görünüm geçişi silindi. Posta kutusu ayrı menü, değişmedi.

1.37.0: Kara liste, Kuyruk, Gönder ve Posta kutusu React + GraphQL (sözleşme testi genişledi). Ada altyapısı, PHP görünümleri, bunların `admin-post` işleyicileri ve klasik JS/CSS silindi; bütün ekranlar sayfa yenilemeden açılır. Posta kutusu kendi modülüdür (`flxi-mailbox`, `packages/modules/src/mailbox`). İş kuralı `FLXI_Blocklist_Service`, `FLXI_Campaign_Service` ve `FLXI_Mailbox_Service` içinde; GraphQL ve REST aynı servisi çağırır. Gönder bir istek kimliği, taslak gönderimi bir kilit kullanır: çift tıklama ikinci e-postayı göndermez.

Açık borç:

- E-posta şablon düzenleyicisi WordPress düzenleyicisini kullanır (`needs`: `wp.editor.initialize`).
- FluxApp'te posta kutusu manifest ekranıyla açılır; React ekran orada kayıtlıdır ama gösterilmez. Uygulamada açılırsa e-posta içindeki gömülü (cid) görseller çerez istediği için görünmez; ekler indirilir.
- Bağlantılar ekranının QR, sunucu ve test pencereleri `flxi/v1` REST kullanır (`flxMailWa*`, `flxMailConnectionTest` yapılmadı).
- Bağlantılar ekranındaki 76 metin yalnız Türkçe ve İngilizce.
