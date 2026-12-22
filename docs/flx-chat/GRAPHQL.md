# Flux Chat GraphQL

Uç: `/graphql`. Temsilci `flxc_use`, yönetici `flxc_manage`. Rapor cap'leri (`flx_reports_manage`, `flx_reports_receive`, `flx_reports_view`) bu paketin kataloğunda. İşlemler `plugins/flx-chat/graphql/operations/` (74). Servisler `includes/services/`. Şema `includes/graphql/`: `schema.php` (sohbet), `schema-settings.php`, `schema-reports.php`, `schema-assistant.php`, `schema-bench.php`.

REST `flx-chat/v1` duruyor. `apps/mobile` ve `packages/core` aynı uçları kullanır. GraphQL mutation'ları REST'in çağırdığı servislerden geçer (`FLXC_Chat_Service`, `FLXC_Message_Service`, `FLXC_Desk_Service`); gönderim `flxc_send` içinden yapılır. Tarih alanları `FlxDateTime` (`flx_gql_datetime`). `created_at` GMT'dir (`flxc_now`). Milisaniye sayaçları (`ts`, `rev`, `lastMs`, `since`) `String` kalır çünkü GraphQL `Int` 32 bittir. Gönderimde ayrı bir hız sınırı yok; klasik yol da koymaz.

## Görünürlük

Sohbet, mesaj, kullanım, dışa aktarma, öneri, dekont ve sohbete bağlı kayıt: hedef sohbet `flxc_user_can_see_chat`. Göremezse `NOT_FOUND` veya `null`. `flxChatCheckNumber` göremediği sohbetin kimliğini ve başlığını vermez.

Klasik REST'te bu kontrolün olmadığı yerler bu sürümde değiştirilmedi: dekont indirme (`flxc_receipt_download`), admin-post tek sohbet dışa aktarma, `POST /check-number`, `GET /records/donations/{id}` ve `GET /records/certificates/{id}?chat=`.

Dekont ayırma GraphQL'de eşleme ile aynı yetkiyi ister (`flxc_can_record_donation` / `flxc_can_record_certificate`). Klasik ayırma bu yetkiye bakmaz.

## Kişi

`FlxChat.person` telefonla, tek sorguda yüklenir. Temsilci yalnız görebildiği sohbetin telefonundaki kişiyi görür (`flxcrm_gql_can_see_contact`). CRM'e özel alanlar yine `flxcrm_view`.

## Canlı güncelleme

`flxChatUpdates(since:, after:, chatId:, afterChat:)`. `since` ve `rev` milisaniye dizisidir (GraphQL `Int` 32 bit). Sayfa en çok 50 sohbet, `rev` artan. `truncated` ise istemci `continueRev` ve `continueId` ile devam eder; cevaptaki `rev` (tavan) ile sormak sığmayan sohbeti atlar. `after` açık sohbetin son mesaj kimliğidir.

İstemci 10 saniyede bir sorar ve sekme gizliyken durur.

## Medya

Giden dosya `POST /flx/v1/upload` bağlam `flx-chat/outbound`, sonra `flxChatMessageSend.uploadId`. `voice: true` ses notu (`audio` + `ptt`); `voice: false` ses dosyası. İndirme adresleri izleyiciye özeldir (nonce / HMAC) ve paylaşılan önbellek etiketine girmez. Binary indirme REST'te kalır.

## Bağış ve sertifika

`flxChatDonationRecord` mevcut `flxc_create_donation` çağrısını yapar. Sertifika aynı şekilde `flxc_make_certificate`. Donate ve Certificates GraphQL'i gelince ekran onların mutation'ına geçer. İkinci kalıcı API yok.

## Ayarlar

`flxChatSettings` ve `flxChatSettingsSave` (`flxc_manage`). Kaydetme yalnız gönderilen alanları değiştirir. API anahtarı okunmaz: `connections[].hasApiKey` var mı yok mu söyler, `apiKey` yalnız yazılır ve boşsa eskisi kalır. Webhook adresi `?t=<secret>` taşıdığı için yalnız `flxChatWebhookUrlReveal` ile gelir; `renew: true` gizli anahtarı yeniler. Bağlantı testi, QR, webhook kurma ve durum mutation'dır çünkü dış servise istek atar. Geçmiş içe aktarma (`flxChatConnectionImport`) parça parçadır; istemci bitene kadar yeniden çağırır.

## Raporlar

`flxChatReports` ailesi `flx_reports_manage` ya da `flxc_manage` ister. `flxChatReportSend` bir çağrıda en çok birkaç kişiye gönderir ve kaldığı yeri `next` ile verir. Genel raporu yalnız `flx_reports_view` olan alır. Zamanlanmış gönderim `flxc_reports_tick` ile çalışır (jetonlu loopback'e geçiş açık borç).

## Asistan ve benchmark

Hepsi `flxc_manage`. Uzun işler adım adımdır: `flxChatEditorStep` ve `flxChatBenchRunStep` bir istekte bir adım atar. Test sohbetinin durumu (`state`, `FlxJSON`) istemcide durur ve her turda geri gönderilir; sohbet, mesaj ya da kayıt oluşmaz. Benchmark sunucuda jetonlu loopback ile ilerler, ekran takılan çalıştırmayı `flxChatBenchRunStep` ile iter. Ekranlar 10 saniyede bir sorar ve sekme gizliyken durur.

## wp-admin

Dört sayfa da React: Sohbetler `packages/modules/src/whatsapp`, diğerleri `packages/modules/src/chat-admin`. Çeviriler `python3 plugins/flx-chat/tools/i18n.py` ile üretilir (PHP ve ekran metinleri aynı kaynaktan, `plugins/flx-chat/tools/translations.json` yeni metinler).

## Kalanlar

- Kişi kartındaki sohbet bölümü `gql/flx-crm-2` (PR #333) sonra.
- Eski asistan ekranının REST uçları duruyor; liste `docs/graphql/ESLEME/flx-chat.md`, "Açık borç".
