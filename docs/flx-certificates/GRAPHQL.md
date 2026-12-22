# Flux PDF & Certificates GraphQL API

Uç: `/graphql` (Flux GraphQL). Okuma ve oluşturma `flxs_use` veya `flxs_manage`. Silme `flxs_manage`. `flxs_own_ref` veya ayar `staff_own_only` açıksa liste, sayım ve tek kayıt yalnız o kullanıcının kayıtlarını döner; başkasının kaydı `null` olur (404 sızdırmaz).

Herkese açık: `flxCertificateVerify`, `flxCertificateLookup` (`cap: public`).

İşlemler `plugins/flx-certificates/graphql/operations/` (57 kayıtlı işlem: `records.graphql` 20, diğerleri dosya başına bir). Tipler `@fluxwp/graphql`.

## Okuma

```graphql
query {
  flxCertificates(first: 20, filter: { status: ACTIVE, eventId: 0, referrerId: 0 }) {
    nodes { databaseId number holderName status pdfUrl }
    totalCount
  }
  flxCertificate(id: 1) { databaseId code pageUrl }
  flxCertificateVerify(code: "abc") { status holderName pdfUrl imageUrl }
}
```

`filter`: `search`, `status` (`ACTIVE` / `REVOKED`), `templateId`, `eventId` (0 = etkinliksiz), `referrerId` (0 = referanssız), `createdBy` (kapsamlı kullanıcıda yok sayılır), `personId`.

Diğer sorgular: `flxCertificateRecordsMeta`, `flxCertificateCreateConfig`, `flxCertificatePeople`, `flxCertificateDirectory`, `flxCertificatePerson`, `flxCertificatePersonMessages`.

`flxCertificateVerify` sayfanın gösterdiği alanları döner. Telefon, e-posta, kişi no, iç no, not, referans ve oluşturan yoktur. Bilinmeyen kod `null`. İptal edilmiş sertifikanın `pdfUrl` ve `imageUrl` değeri `null`. Sorgu sayaç artırmaz ve eksik dosyayı çizmez.

Kişi alanı `FlxPerson`. CRM yokken `FlxCertificatePerson` bu arayüzü uygular. Not CRM’in notu değil, bu paketin notudur.

## Yazma

| Mutation | Yetki | Not |
|---|---|---|
| `flxCertificateCreate` / `Update` | `flxs_use` | Geçmiş tarih (`issued`) yalnız yönetici. Kapsamlı kullanıcı başkasının telefonu/e-postasıyla kayıt açamaz (`CONFLICT`); `person` göremiyorsa `null` |
| `flxCertificateSetStatus` / `SetReferrer` | `flxs_use` | İptal PDF ve görsel adresini boşaltır; dosya diskte kalır |
| `flxCertificateBulk` | `flxs_use` | Toplu gönderim yetkisi varsa toplu gönderim sayfasının adresi (`redirect`) döner |
| `flxCertificateDelete` | `flxs_manage` | |
| `flxCertificateSend` / `SendTo` | `flxs_use` | `SendTo` klasik REST ile aynı gövdeyi çalıştırır (`FLXS_Certificate_Service::forward`): boş ya da geçersiz `to` reddedilir, konu ve metin temizlenir, `save` yalnız kuyruğa alınınca rehbere yazar. `provider`, `save` |
| `flxCertificateAttachFiles` | `flxs_use` | Kit yüklemesi `flx-certificates/file` |
| `flxCertificatePersonSave` / `PersonDelete` | use / `flxs_manage` | Kapsam dışı kişinin telefonu/e-postası `CONFLICT`, kayıt yazılmaz, kişi dönmez |
| `flxCertificateLookup` | public | Bal küpü `website`. Sertifika dönmez. IP sınırı `RATE_LIMITED` |

Hata metinleri İngilizce ve çevrilebilir (klasik Türkçe cümleler `FLXS_Records::message()` ile eşlenir; REST aynı Türkçe cümleyi döner). `INVALID_INPUT` ve `CONFLICT` payload `errors` içindedir. `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `RATE_LIMITED` üst hata olur.

## Yönetim ekranları (2.7.0)

Yetki sütunu en az birini ister. Hepsi `flxs_own_ref` / `staff_own_only` kapsamını uygular.

| Alan | Yetki | Ne yapar |
|---|---|---|
| `flxCertificateShell` | `flxs_use`, `flxs_manage`, `flxs_dashboard` | Kullanıcının açabildiği sayfalar (`pages`), bağlantı ayarları adresi |
| `flxCertificateStats(from, to, eventId, referrerId, templateId)` / `flxCertificateStatsMeta` | `flxs_dashboard`, `flxs_manage` | Dönem toplamları, önceki dönem, günlük seri, kırılımlar / filtre seçenekleri |
| `flxCertificateMessages(filter)` / `flxCertificateQueue(batchId)` | `flxs_use`, `flxs_manage` | Mesaj listesi / durum sayıları, son partiler, işleyici |
| `flxCertificateQueueStep` | aynı | Kuyruktan bir adım (en çok 15 sn). `deferred`: kuyruğu başka işlem yürütüyor, bu çağrı göndermez |
| `flxCertificateMessageRetry` / `Cancel` | aynı | Başarısızı kuyruğa alır / bekleyeni iptal eder |
| `flxCertificateBulkMeta` / `BulkPreview` | `flxs_bulk`, `flxs_manage` | Seçenekler / gönderilecek ve atlanacak sayısı, ilk örnekler; hiçbir şey yazmaz |
| `flxCertificateBulkSend` / `BulkStep` | aynı | Gönderimi başlatır / sonraki parçayı kuyruğa alır. `requestId` tekrarında aynı parti döner. Yarım kalanı `flxs_bulk_continue` zamanlayıcısı bitirir |
| `flxCertificateEvents`, `Event`, `EventsSummary`, `EventPages`, `Site` | `flxs_manage` | CRM yokken etkinlikler ve sitede görünüm |
| `flxCertificateEventSave`, `EventSetStatus`, `EventPublish`, `EventDelete`, `SiteSave` | `flxs_manage` | Yalnız arşivlenmiş etkinlik silinir (`CONFLICT`); sertifikaları etkinliksiz kalır |
| `flxCertificateTemplates`, `Template`, `TemplateMeta`, `Ecards` | `flxs_manage` | Liste, düzenleyici verisi (`config` JSON), yazı tipleri, hazır e-kartlar |
| `flxCertificateTemplateSave`, `TemplateDuplicate`, `TemplateSetStatus`, `TemplateDelete`, `TemplateImport`, `TemplateThumb`, `EcardsImport` | `flxs_manage` | Kayıt bilinmeyen `config` anahtarlarını korur. Sertifikası olan şablon silinmez (`CONFLICT`) |
| `flxCertificateMedia(kind, search)` / `MediaAdd` | `flxs_manage` | Görsel ve PDF seçimi / yükleme (`wp.media` yerine) |
| `flxCertificateLogs(filter)` / `LogsMeta` | `flxs_manage` | Günlük / filtre seçenekleri ve CSV adresi |
| `flxCertificateSettings` / `SettingsSave`, `FontAdd`, `FontDelete` | `flxs_manage` | Ayarlar ve ek yazı tipleri. Bağlantı şifreleri şemada yoktur |
| `flxCertificateSystem` / `RenderMissing` | `flxs_manage` | Kontroller / eksik PDF ve görselleri parça parça üretir |

Yükleme: `POST /wp-json/flx/v1/upload`, bağlamlar `flx-certificates/file`, `font`, `media`, `template`, `thumb`; mutation `uploadId` alır.

İndirmeler imzalı adrestir (`exportUrl`, `zipUrl`): Excel, günlük CSV, şablon JSON, e-kart zip. Mutation çıktısında `errors` her zaman gelir; öteki alanlar hata varsa `null` olur.
