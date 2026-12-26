# Flux Mail – geliştirici API'si

Diğer eklentiler e-posta, WhatsApp ve SMS'i bu eklenti üzerinden gönderir. Her çağrıdan önce
`function_exists()` ile kontrol edin; eklenti kapalıysa kendi yönteminize düşün.

## E-posta şablonu kaydetmek

```php
add_filter( 'flxi_email_types', function ( $types ) {
	$types['flx-donate/receipt'] = array(
		'label'       => __( 'Bağış makbuzu', 'flx-donate' ),
		'group'       => 'Flux Donate',             // listede grup başlığı
		'description' => __( 'Ödeme alınınca bağışçıya gider.', 'flx-donate' ),
		'recipient'   => 'user',                 // user | admin
		'vars'        => array( 'ad' => 'Ad', 'tutar' => 'Tutar', 'link' => 'Makbuz bağlantısı' ),
		'sample'      => array( 'ad' => 'Ayşe', 'tutar' => '1.000 ₺', 'link' => home_url( '/' ) ),
		'defaults'    => array(
			'subject'     => 'Bağışınız için teşekkürler',
			'heading'     => 'Teşekkürler {ad} 🌱',
			'body'        => '<p>{tutar} tutarındaki bağışınız ulaştı.</p>',
			'button_text' => 'Makbuzu görüntüle',
			'button_url'  => '{link}',
			'sender'      => 'info',             // info (bilgi@) | noreply (no-reply@)
			'enabled'     => 1,
		),
		'can_disable' => true,
	);
	return $types;
} );
```

Yönetici şablonu **İletişim › E-postalar**'da görür, metnini değiştirir, açıp kapatır.
Değişkenler `{ad}` biçiminde; `_html` ile biten değişkenler (`{mesaj_html}`) kaçışlanmadan eklenir.
Her şablonda ayrıca `{site}`, `{kurum}`, `{kurum_eposta}`, `{kurum_telefon}`, `{yil}`, `{tarih}` vardır.
Boş kalan değişken boşluk bırakmaz: `Merhaba {ad},` → `Merhaba,`.

## E-posta göndermek

```php
if ( function_exists( 'flxi_send_email' ) ) {
	$ok = flxi_send_email( array(
		'to'          => 'ayse@ornek.com',
		'template'    => 'flx-donate/receipt',   // kayıtlı şablon; kapalıysa gönderilmez (true döner, kayda "Kapalı" düşer)
		'vars'        => array( 'ad' => 'Ayşe', 'tutar' => '1.000 ₺', 'link' => $url ),
		'reply_to'    => '',                   // isteğe bağlı
		'attachments' => array(),              // dosya yolları
		// Şablonun üstüne yazılabilecek alanlar: subject, heading, body, button_text, button_url,
		// sender, image, image_link, image_caption, facts (etiket => değer), note, preheader
	) );
}
```

Şablon kaydetmeden tek seferlik içerik: `template` boş bırakıp `subject`, `heading`, `body`,
`button_text`, `button_url` verin. Aynı kurumsal tasarımla gider.

`flxi_is_email_enabled( $key )` – şablon açık mı (gönderimi kendiniz atlamak isterseniz).

Kendi `wp_mail()` çağrılarınız da çalışır: gönderen adresi düzeltilir, düz metin ise kurumsal şablona
sarılır ve e-posta **İletişim › E-postalar** listesine kendiliğinden eklenir (çağıran fonksiyona göre).

## WhatsApp / SMS

```php
$conn = flxi_get_channel_connection( 'whatsapp' ); // varsayılan bağlantı ya da null (gizli alanlar dahil config)
$r = flxi_send_message( 'whatsapp', '905321234567', 'Merhaba Ayşe 🌱', array(
	'connection_id' => 0,          // 0 = varsayılan
	'media'         => $pdf_url,    // isteğe bağlı: belge/görsel URL'si (WhatsApp)
	'file_name'     => 'sertifika.pdf',
	'source'        => 'flx-donate',  // kayıtta görünür
	'kind'          => 'info',        // 1.17.0+: 'marketing' = IPTAL'e uyar + çıkış satırı; yoksa/'info' her zaman gider
) );
// $r = array( 'ok' => bool, 'error' => string, 'retry' => bool, 'external_id' => string, 'connection_id' => int )
```

`flxi_connection_choices( 'sms' )` – ayar ekranınızda seçim kutusu için bağlantı listesi (gizli alan yok).
Kanallar: `email`, `whatsapp`, `sms`. Tipler: `evolution`, `flxwpapi`, `wacloud` (WhatsApp), `netgsm` (SMS);
yenisi `flxi_connection_types` filtresiyle eklenir (`send` / `test` callback'leri; Evolution v2 uçlarını konuşan tipte `'evo' => true`).

### WhatsApp grupları (1.16.0+)

Alıcı bir grup kimliği de olabilir (`120363…@g.us`; eski biçim `905321234567-1600000000@g.us`). Kimlik normalize edilmeden Evolution / Flux WPAPI'ye `number` olarak gider; metin ve `media` aynı.

```php
$gruplar = flxi_whatsapp_groups( $conn_id );   // 0 = varsayılan; WP_Error ya da [ [ 'id', 'name', 'size', 'announce' ] ], 10 dk önbellek
$r = flxi_send_message( 'whatsapp', $gruplar[0]['id'], 'Günlük brifing…', array( 'connection_id' => $conn_id, 'source' => 'flx-ai' ) );
```

- `flxi_is_wa_group( $to )` grup kimliği mi; `flxi_wa_number( $to )` Evolution alıcısı (grup olduğu gibi, telefon rakam).
- Cloud API (`wacloud`) grup göndermez: `ok => false, code => 'group_unsupported'`, açık hata metni. `connection_id` verilmez ve varsayılan Cloud API ise ilk etkin Evolution / Flux WPAPI bağlantısı seçilir.
- Kara liste gruplara uygulanmaz (telefon/e-posta içindir). SMS kanalında grup kimliği geçersiz telefon hatası verir.
- REST: `GET flxi/v1/wa/{id}/groups` (`fresh=1` önbelleği atlar), yönetici yetkisi.

### WhatsApp hesapları (1.9.0+)

WhatsApp hesapları (numaralar) yalnız İletişim › Bağlantılar'da eklenir ve yönetilir; diğer eklentiler (Flux Chat, Flux Certificates) buradan seçer.

- Her bağlantı **bir instance = bir numara**. Aynı sunucuya birden çok numara eklenebilir (yeni bağlantı formunda "Aynı sunucu").
- Sağlayıcı = bağlantı tipi: `evolution` (Evolution API) ya da `flxwpapi` (Flux WPAPI köprüsü). İkisi de Evolution v2 uçlarını konuşur; config anahtarları aynı: `base_url`, `api_key`, `instance` (+ `link_preview`, `delay`, `typing`; `version` yalnız evolution'da).
- QR / telefon numarasıyla kod, durum, yeniden başlatma, oturumu kapatma, sunucudan silme WP'den yapılır. Flux WPAPI'de sunucu ayarları (dış adres, uyanık tutma, MySQL) da "⋯ › Sunucu ayarları"ndadır.
- **Webhook'a İletişim dokunmaz.** Gelen mesajı isteyen eklenti (Çağrı Merkezi) kendi webhook'unu `/webhook/set/{instance}` ile kurar.

```php
flxi_is_evo_type( $type );                    // evolution | flxwpapi → true
flxi_whatsapp_state( $id, $fresh = false );   // ['state' => open|connecting|close|missing|error, 'me' => '+90…', 'name' => profil adı, 'at' => unix]; 60 sn önbellek
flxi_connection_choices( 'whatsapp' );        // satırlarda ek olarak 'state', 'me' (önbellekten)
flxi_get_channel_connection( 'whatsapp', $id ); // ['id','type','name','channel','config' => base_url, api_key, instance…]
```

Eylem: `flxi_connection_saved( $id )`, `flxi_connection_deleted( $id )`.

### WhatsApp Cloud API (`wacloud`, 1.10.0+)

Config: `phone_id`, `waba_id`, `token`, `app_secret` (zorunlu), `graph` (ör. `v23.0`), `link_preview`, `delay`. QR / instance yok; `flxi_whatsapp_state()` numara bilgisini okur (`me` = görünen numara, `name` = doğrulanmış ad).

- **Gelen:** Meta webhook'u `flxi/v1/wacloud/{id}/webhook` (GET doğrulama `hub.verify_token`, POST `X-Hub-Signature-256` zorunlu App Secret ile; `app_secret` boşsa POST `403` ile reddedilir, `no_secret` kaydedilir ve hiçbir olay yayılmaz). Her doğrulanmış olay Evolution v2 webhook gövdesine çevrilir ve yayılır:
  `do_action( 'flxi_whatsapp_event', $conn_id, $event )` — `event` = `messages.upsert` (`data.key.remoteJid`, `pushName`, `message.conversation | imageMessage… + message.base64`, `contextInfo.stanzaId`) ya da `messages.update` (`keyId`, `status` SERVER_ACK|DELIVERY_ACK|READ|ERROR). `instance` = `wacloud-{id}`. Ham gövde: `flxi_wacloud_event( $id, $payload )`.
- **Gönderim:** `flxi_send_message( 'whatsapp', $tel, $metin, [ 'connection_id' => $id, 'wa_template' => [ 'name' => 'bagis_tesekkur', 'lang' => 'tr', 'params' => [ 'Ayşe', '3' ] ] ] )`. Ham Graph gövdesi (alıntı, tepki, okundu, medya id): `flxi_wacloud_post( $id, $tel, [ 'type' => 'reaction', 'reaction' => [ 'message_id' => …, 'emoji' => '👍' ] ] )` → `ok, external_id, error, code`.
- **24 saat:** `flxi_wacloud_window( $id, $tel )` → `open, last_in, closes`. Kapalıyken serbest metin `#131047` hatası döner; yalnız şablon gider.
- **Şablonlar:** `flxi_wacloud_templates( $id )` → `name, lang, status, category, body, params` (WABA ID gerekir).
- Yok: grup mesajı (`group_unsupported`), mesaj düzenleme, findChats/findMessages.

### Resim, ses, belge gönderimi (1.12.0+)

`flxi_wa_send_media( $conn_id, $tel, 'image'|'audio'|'document', [ 'path' => yerel dosya | 'url' => adres, 'mime', 'file_name', 'caption' ] )` → `ok, error, external_id`. Üç sağlayıcıda da çalışır: Evolution / Flux WPAPI'de yerel dosya base64 gider (`/message/sendMedia`, ses `/message/sendWhatsAppAudio` = sesli mesaj); Cloud API'de dosya önce Meta'ya yüklenir (`flxi_wacloud_upload`, kimlik 20 gün önbellek), `url` verilirse link gider. Ses için OGG/Opus önerilir.

Test senaryoları: `flxi_test_scenario( $id, 'check'|'text'|'image'|'audio'|'document'|'template', $tel, [ 'text', 'caption', 'template' => [ 'name', 'lang', 'params' ] ] )`; desteklenenler `flxi_test_scenarios( $tip )`. Örnek dosyalar `assets/test/` (`flxi_test_samples()`).

### Toplu gönderim (kampanya) – medya, tür, kaynak (1.17.0+)

```php
$liste = flxi_collect_recipients( array( 'flxcrm_event:12' ), '', 'whatsapp' );
$cid   = flxi_create_campaign( array(
	'channel'       => 'whatsapp',              // email | whatsapp | sms
	'text'          => '{Merhaba|Selam} {ad}, etkinliğimize teşekkürler 🌱',
	'media'         => 'https://…/tesekkur.jpg', // isteğe bağlı (yalnız WhatsApp)
	'file_name'     => 'tesekkur.jpg',            // isteğe bağlı
	'kind'          => 'info',                    // 'marketing' (varsayılan) | 'info'
	'ref'           => 'flxcrm_event:12',         // isteğe bağlı; kayıtta kaynak "flx-mail:flxcrm_event:12"
	'send_at'       => '2026-11-20T10:00',        // isteğe bağlı, site saat dilimi
	'connection_id' => 0,
), $liste );
```

- **`media`**: resim/video (jpg, png, webp, gif, mp4…) tek mesaj gider, metin altyazı olur. Diğer dosyalar (PDF) önce metin, sonra belge olarak gider. Cloud API'de metin + medya iki mesaj.
- **`kind`**: `marketing` tanıtım/reklamdır: IPTAL yazmış kişiye gitmez (kuyrukta `skipped`), altına çıkış satırı eklenir; e-postada abonelikten çıkanlara gitmez. `info` bilgilendirmedir (etkinlik detayı, teşekkür, makbuz): her zaman gider, satır eklenmez. Kara liste her ikisinde de geçerli.
- **Çeşitleme**: metinde `{Merhaba|Selam|İyi günler}` her alıcıda rastgele biri olur (`flxi_spin()`); değişkenler (`{ad}`) etkilenmez.
- **Özellik sorgusu**: `apply_filters( 'flxi_campaign_features', array() )` → `[ 'media', 'kind', 'ref', 'optout', 'wa_guard', 'spin', 'recipient_vars' ]`. Eski Flux Mail'de boş döner; çağıran taraf ona göre davranır (ör. medya yoksa linki metne ekler).

### Kişiye özel değişkenler (1.17.1+)

```php
$liste = flxi_collect_recipients( array( 'flxcrm_event:12' ), '', 'whatsapp' );
// ya da kendi listeniz: her satıra isteğe bağlı 'vars'
$liste[] = array( 'to' => '905321234567', 'name' => 'Ayşe Kaya', 'vars' => array( 'fidan' => 3, 'urun' => 'Fidan', 'tutar' => '450 TL' ) );
flxi_create_campaign( array( 'channel' => 'whatsapp', 'text' => 'Merhaba {ad}, {fidan} {urun} için teşekkürler ({tutar}).', 'kind' => 'info' ), $liste );
```

- Anahtar `[a-z0-9_]`, en çok 40 karakter, en çok 50 anahtar; değer düz metin (HTML atılır, en çok 1000 karakter). `ad`, `ad_soyad`, `eposta`, `telefon` yerleşiktir, ezilmez.
- Değerler kuyruk satırında (`vars` sütunu, `{"fill":{…}}`) saklanır; e-posta konusu/içeriği, WhatsApp ve Netgsm SMS'te dolar.
- Alıcı kaynağı filtresi `flxi_recipients_from_source` satırlarına da `vars` eklenebilir; `flxi_collect_recipients()` taşır (tekrarlarda ilk satır kalır).
- Değeri olmayan değişken metinde `{fidan}` olarak kalır; her alıcıya aynı anahtarları verin.
- Desteklendiği: `flxi_campaign_features` içinde `recipient_vars`.

### Duraklat, tahmini bitiş, alıcılar (1.19.0+)

```php
$f = apply_filters( 'flxi_campaign_features', array() ); // 'pause', 'eta', 'recipients', 'progress' varsa:
flxi_pause_campaign( $cid );    // bool; bekleyen satırlar 'paused', o an giden tek mesaj biter
flxi_resume_campaign( $cid );   // bool; kaldığı yerden
flxi_campaign_eta( $cid );      // Unix tahmini bitiş | null (bitti, duraklatıldı, durduruldu)
flxi_campaign_progress( $cid ); // [ id, name, channel, status (queued|running|paused|done|cancelled|reporting|review),
                                //   total, sent, failed, skipped, left, paused, eta, wait_until, wait_reason ]
flxi_campaign_recipients( $cid, array( 'status' => 'failed,skipped', 'per_page' => 50, 'page' => 1, 's' => '' ) );
// [ rows => [ id, name, recipient, status, label, error, sent_at, scheduled_at (GMT) ], total, page, pages ]
```

- Tahmin WhatsApp'ta ban korumasının kurallarını ortalama beklemeyle canlandırır (sessiz saat, saatlik/günlük sınır, ısınma, mola, aynı bağlantıda öndeki kampanyalar); e-postada tur başına sayı ve günlük posta kotası. Sağlayıcı yavaşlığı ve yeniden denemeler süreyi uzatabilir.
- `flxi_cancel_campaign()` duraklatılmış satırları da iptal eder. Eylemler: `flxi_campaign_paused`, `flxi_campaign_resumed` ( `$cid` ). Filtre: `flxi_campaign_eta` ( `$unix, $kampanya, $kalan` ).

### Etkileşim: ulaştı, okudu, cevap, IPTAL (1.20.0+)

```php
if ( in_array( 'engagement', apply_filters( 'flxi_campaign_features', array() ), true ) ) {
	$e = flxi_campaign_engagement( $cid );
	// [ channel, sent, delivered, read, replied, optout, window_hours ]  bilinmeyen alan null (2 dk önbellek)
}
// Alıcı satırlarında: delivered, read, replied, optout (bool|null), delivered_at, read_at, replied_at (GMT|null)
flxi_campaign_recipients( $cid, array( 'per_page' => 50 ) );
```

| | WhatsApp | SMS (Netgsm) | E-posta |
|---|---|---|---|
| delivered | Flux Chat çift tik (ya da kişi yazdıysa) | teslim raporu | gönderildi |
| read | mavi tik (ya da kişi yazdıysa) | null | null (açılma takibi yok) |
| replied | gönderimden sonra 72 saatte gelen mesaj (IPTAL/BAŞLA hariç) | 0 (gelen SMS okunmuyor) | null |
| optout | bu gönderimden sonra IPTAL (`optouts.campaign_id`) | aynı | abonelikten çıkanlar |

WhatsApp eşleşmesi: kuyruk satırındaki mesaj kimliği (`ext_id`), eski satırlarda gönderim saatine 10 dk içinde en yakın giden mesaj. Flux Chat yoksa WhatsApp alanları null. `delivered_at` / `read_at` Flux Chat mesaj `meta.delivered_at` / `meta.read_at` (Unix) tutarsa dolar. Cevap süresi `flxi_engagement_reply_window` (saniye) ile değişir.

### E-posta alt kısmı için ön ayar filtreleri (1.22.0+)

Çekirdek varsayılanı nötr: slogan boş, alt çizim `none`. Kuruma özel görünüm ön ayardan gelir:

```php
// Varsayılan ayarlar (kullanıcı kaydettiyse kayıtlı değer geçerli).
add_filter( 'flxi_defaults', fn( $d ) => array_merge( $d, array( 'tagline' => '...', 'footer_art' => 'mysite' ) ) );
// Alt çizim listesine ekle + açık/koyu PNG adresi.
add_filter( 'flxi_footer_arts', fn( $a ) => $a + array( 'mysite' => 'My site' ) );
add_filter( 'flxi_footer_art_urls', fn( $u, $key ) => 'mysite' === $key ? array( 'light' => URL . 'light.png', 'dark' => URL . 'dark.png' ) : $u, 10, 2 );
```

### Sohbette toplu mesaj başlığı (1.21.0+)

Flux Chat 1.48.0+ `flxc_message_origin` filtresine Flux Mail cevap verir (kaynak boş, `flx-mail*` ya da `phone` olan mesajlar; diğerlerinde `$origin` aynen döner).

```php
flxi_campaign_origin( $cid );
// [ label (≤48 karakter), url, kind => 'event'|'campaign', campaign_id, ref ]
flxi_campaign_for_message( array( 'wa_id' => '', 'phone' => '', 'body' => '', 'ts' => 0 ) ); // kampanya id | 0
```

Eşleşme sırası: kuyruk `ext_id` = `wa_id`; bekleyen gönderim işareti (numara + metin, 2 dk, kampanya id'li); numaranın son 10 hanesi + gönderim saati ±10 dk. `url` varsayılan Gönder › Kuyruk (`flxi-kuyruk&campaign=N`); `data.ref = flxcrm_event:N` ise `flxcrm_events_url( id, view=message, sub=sent )`. CRM kendi gönderim detayına `flxi_campaign_url( $url, $campaign )` filtresiyle yönlendirebilir.

### WhatsApp ban koruması (1.17.0+)

Evolution API / Flux WPAPI bağlantılarında, **yalnız kuyruktaki toplu gönderimlere** uygulanır (sohbet cevapları, sertifika, tekil `flxi_send_message()` beklemez). Ayarlar bağlantı başına, Bağlantılar › düzenle › "Ban koruması":

| Ayar (`config`) | Varsayılan | |
|---|---|---|
| `delay` / `delay_max` | 8 / 20 sn | Mesajlar arası rastgele bekleme |
| `batch_size` / `batch_pause` | 25 / 10 dk | N mesajda bir mola (+%0–30 rastgele) |
| `hourly_limit` / `daily_limit` | 60 / 250 | Son 1 saat / 24 saat üst sınırı (0 = yok) |
| `warmup` | açık | Yeni bağlantıda günlük sınır 20'den başlar, her gün +20 |
| `quiet_from` / `quiet_to` | 21 / 9 | Sessiz saatler (site saat dilimi), boş = kapalı |
| `skip_no_wa` | açık | Göndermeden önce `/chat/whatsappNumbers`; WhatsApp'ı yoksa `skipped` (30 gün önbellek) |
| `fail_stop` | 5 | Art arda bu kadar hatada toplu gönderim 30 dk durur, sistem kontrolünde uyarı |
| `typing_auto` | açık | "Yazıyor…" süresi mesaj uzunluğuna göre (1–8 sn) |

Kapı kapalıysa kampanyanın sıradaki satırları kapının açılacağı ana ertelenir; Gönder ekranında "Sessiz saatler · 09:04'te devam eder" görünür. Fonksiyonlar: `flxi_wa_guard_check( $conn )` (`wait`, `until`, `reason`), `flxi_wa_guard_summary()`, `flxi_wa_guard_resume( $id )`, `flxi_wa_exists( $conn, $tel )`. Eylem: `flxi_wa_guard_paused` ( `$conn_id, $son_hata` ).

**Toplu tanıtım göndermek isteyen her paket (CRM, Ads, AI) `flxi_create_campaign()` kullanmalı**; döngüde `flxi_send_message()` çağırmak bu korumayı atlar.

### IPTAL: tanıtım mesajlarından çıkış (1.17.0+)

- Kişi WhatsApp'tan **yalnız** çıkış kelimesini yazarsa (varsayılan `IPTAL, İPTAL, STOP`; "İptal.", "iptal 🙏" de sayılır, "bağışımı iptal etmek istiyorum" sayılmaz) o kanal için `optouts` tablosuna yazılır, ortak kişi kaydında `consent_whatsapp` kapanır ve bir kez onay mesajı gider. `BAŞLA / BASLA / START` geri alır. Kelimeler ve cevaplar Ayarlar › IPTAL'den değişir.
- Kanal bazlıdır: WhatsApp'tan çıkana SMS gidebilir.
- Engel yalnız `kind = marketing` gönderimlere: kişi kendisi yazınca verilen cevap ve bilgilendirme gider.
- Gelen mesaj Flux Chat'in `flxc_message_received` eyleminden okunur (öncelik 5). Başka bir kanal (SMS gelen kutusu vb.) `flxi_handle_inbound( $kanal, $tel, $metin, array( 'connection_id' => $id, 'source' => 'x' ) )` çağırır; dönüş `'out' | 'in' | ''`.
- **Komut mu?** `flxi_optout_match( $metin )` → `'out' | 'in' | ''`. Asistan/otomatik cevap veren paketler bu mesaja ayrıca cevap yazmamalı (Flux Mail onayı gönderir).

```php
flxi_optout_has( 'whatsapp', $tel );              // bool
flxi_optout_add( 'whatsapp', $tel, 'IPTAL', 'flx-crm' );
flxi_optout_remove( 'whatsapp', $tel );
flxi_optout_footer( 'whatsapp' );                 // "Bu tarz mesajlar istemiyorsanız IPTAL yazın." ('' = kapalı)
flxi_optout_append( $metin, 'whatsapp' );         // metnin altına ekler (zaten varsa eklemez)

// Tekil tanıtım mesajı (ör. AI sohbetinden kampanya önerisi):
flxi_send_message( 'whatsapp', $tel, $metin, array( 'kind' => 'marketing', 'source' => 'flx-chatbot' ) );
// IPTAL yazmışsa: ok=false, skip=true, optout=true; değilse metnin altına çıkış satırı eklenmiş gider.
// 'no_optout_footer' => true satırı eklemez (metin zaten içeriyorsa gerek yok).
```

Filtreler / eylemler: `flxi_optout_has` ( `bool, $kanal, $anahtar` ), `flxi_optout_footer` ( `$metin, $kanal` ), `flxi_optout_added` / `flxi_optout_removed` ( `$kanal, $anahtar, $kaynak` ), `flxi_inbound_command` ( `$yon, $kanal, $anahtar, $kaynak` ).

Flux Mail'in gönderdiği WhatsApp mesajları `flxc_external_source` filtresiyle `flx-mail` olarak işaretlenir; Flux Chat bunları "telefondan yazıldı" sayıp asistanı susturmaz.

### E-postada izin ve çıkış (3.1.0+)

Kişinin iznini kendi kaydında tutan paketler (ör. üyelik formundaki ticari ileti onayı) Flux Mail ile iki yönlü eşitlenir:

```php
flxi_unsubscribe( $eposta, 'my-plugin' );      // kişi izni sizde geri aldı: toplu e-posta gitmez, CRM e-posta izni kapanır. false = zaten çıkmıştı
flxi_resubscribe( $eposta, 'my-plugin' );      // yalnız kişi ŞİMDİ yeni bir izin verdiyse
flxi_forget_address( $eposta, false );         // hesabı silinen kişi: kayıt, kuyruk, çıkış. true = çıkış listesinde kalsın
```

| Kanca | Değerler |
|---|---|
| `flxi_email_unsubscribed` (eylem) | `$eposta, $kaynak`; kaynak `link` (e-postadaki bağlantı, tek tıkla çıkma) ya da paket adı |
| `flxi_email_resubscribed` (eylem) | `$eposta, $kaynak` |
| `flxi_marketing_block` (filtre) | `'', $kanal, $alıcı` → neden metni. Gönderim anında sorulur; izin kuyruğa eklendikten sonra kalktıysa da mesaj gitmez, satır "atlandı" olur |

`flxi_forget_address` posta kutusundaki yazışmaları silmez.

Tanıtım mesajını kendi gönderen paket (ör. CRM yolculuğu) göndermeden önce sorar, çıkış yolunu ekler (3.2.0+):

```php
$neden = flxi_marketing_stop( 'email', $eposta ); // '' = gidebilir; çıkmış, IPTAL yazmış ya da başka paket izin vermiyorsa nedeni
flxi_send_email( array( /* … */ 'unsubscribe_url' => flxi_unsubscribe_url( $eposta ), 'headers' => flxi_unsubscribe_headers( $eposta ) ) );
```

### Çift onaylı bülten (3.2.0+)

Paket formu tanımlar ve kendi tasarımıyla çizer; kayıt, onay e-postası, onay sayfası, listeler ve temizlik Flux Mail'dedir. Form tanımı yoksa kayıt kabul edilmez.

```php
add_filter( 'flxi_newsletter_forms', function ( $forms ) {
	$forms['footer'] = array(
		'label'   => 'Footer',
		'version' => '2026-12',                      // onay metni değişince değiştirin; kayıtla saklanır
		'langs'   => array(
			'tr' => array(
				'consent' => 'Dernek bana e-posta gönderebilir.', // kutunun yanındaki metnin aynısı
				'title'   => 'Dernek',               // bültenin adı (boş: kurum adı)
				'locale'  => 'tr_TR',                // e-posta ve onay sayfasının dili
				'confirm' => '',                     // kendi şablon anahtarlarınız (flxi_email_types); boş: Flux Mail'in şablonları
				'welcome' => '',
			),
		),
	);
	return $forms;
} );
```

```html
<form id="flxi-newsletter-footer" method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
	<?php echo flxi_newsletter_fields( 'footer', 'tr' ); // gizli alanlar ve bot tuzağı ?>
	<input type="email" name="email" required> <input name="name">
	<label><input type="checkbox" name="consent" value="1" required> …</label>
</form>
```

- Gönderimden sonra aynı sayfaya dönülür: `flxi_newsletter_result( 'footer' )` → `''`, `sent`, `bad` (adres), `consent` (kutu boş), `limit` (saatte 5), `failed` (e-posta gönderilemedi).
- Kendi formunuzdan ya da ödeme sayfasından: `flxi_subscribe( array( 'form', 'lang', 'email', 'name', 'consent' => true ) )` → `pending`, `active`, `waiting`, `bad`, `consent`, `form`, `failed`. İlk üçünde ziyaretçiye aynı metni gösterin; yoksa form kimin abone olduğunu söyler.
- Onay şablonunda `{ad}`, `{bulten}`, `{onay_link}`; karşılamada `{ad}`, `{bulten}` vardır. Karşılamaya çıkış bağlantısı kendiliğinden eklenir.
- `flxi_subscriber( $eposta )` kaydı verir (`status`: `pending`, `active`, `unsubscribed`). Eylemler: `flxi_newsletter_pending`, `flxi_newsletter_confirmed` (`$eposta, $kayıt`).
- Alıcı kaynakları: `newsletter:tr`, `newsletter:en`… yalnız e-posta.
- Test: `wp eval-file tools/tests/mail-newsletter.php`.

### Kara liste sayfası (1.18.0+)

İletişim › Kara liste (`admin.php?page=flxi-kara-liste`, `type=block|optout`, `channel`, `s`). İki tür kayıt tek listede: Flux Chat kara listesi (tam engel, `flxc_table('blocklist')`) ve IPTAL (`flxi_optouts`). Satır: kişi adı (CRM kartı linkli), sohbet linki, tarih, nasıl eklendiği, neden, kişinin yazdığı mesaj, öncesinde giden son mesaj + kampanya.

```php
flxi_blocklist_entries( array( 'type' => 'optout', 'channel' => 'whatsapp', 's' => '0532' ) );
// [ type, id, phone, email, channel, time (unix), how (reply|assistant|staff|kaynak), keyword, reason, said, log_id, chat_id, user_id ]
flxi_last_sent_to( 'whatsapp', '0532 111 22 33' );   // Flux Mail kaydındaki son giden mesaj (id, created_at, body, campaign_id, source)
flxi_optout_add( 'whatsapp', $tel, 'IPTAL', 'flx-chatbot', array( 'message' => $metin, 'chat_id' => 12, 'note' => '' ) );
```

Filtre `flxi_blocklist_entries` ( `$satirlar, $filtre` ): başka bir paket kendi engel kaydını listeye ekleyebilir.

Echo webhook'u gönderim yanıtından önce gelebilir (henüz `external_id` yok). Flux Mail bu yüzden göndermeden önce numara + metin işareti bırakır (2 dk, `flxi_mark_sending()`). Flux Chat echo'yu sınıflarken `flxi_sent_pending( $tel, $metin )` (metin `null` ise yalnız numara) sorar ya da `apply_filters( 'flxc_external_source', $source, $wa_id, $tel, $metin )` ile telefon ve metni de geçirir.

## Filtreler ve eylemler

| Ad | Ne zaman |
|---|---|
| `flxi_email_types` | Şablon kaydı |
| `flxi_template_args` ($args, $key, $vars, $is_sample) | Şablon çizilmeden önce |
| `flxi_render_email_args`, `flxi_email_html` | Kurumsal düzen |
| `flxi_brand` | Logo, renkler, kurum bilgileri |
| `flxi_tones` | E-postanın ara tonları (çizgi, alıntı zemini, koyu mod renkleri); varsayılan tema paletinden türetilir |
| `flxi_wrap_email` ($wrap, $key, $atts) | Başka eklentinin e-postası sarılsın mı |
| `flxi_mail_context` | Hangi şablon/kaynak olduğuna karar |
| `flxi_user_is_social` ($is_social, $user_id) | Kullanıcının Google ile giriş yaptığına dair güvenilir karar (doğrulama ve parola e-postası bastırma yalnız sağlayıcı kaydı veya bu filtre `true` döndüğünde çalışır) |
| `flxi_is_google_request` | İstek parametreleri / Referer'a dayalı sezgisel kontrol (doğrulama veya e-posta bastırma hakkı vermez) |
| `flxi_verified_meta` | `flxi_mark_email_verified( $user_id )` tarafından yazılacak doğrulama meta anahtarları |
| `flxi_connection_types` | Yeni WhatsApp/SMS sağlayıcısı |
| `flxi_recipient_sources`, `flxi_recipients_from_source` | Toplu gönderimde yeni alıcı kaynağı |
| `flxi_campaign_features` | 1.17.0+. Kampanyanın desteklediği özellikler (`media`, `kind`, `ref`, `optout`, `wa_guard`, `spin`, `recipient_vars` 1.17.1+) |
| `flxi_certificate_background` | Sertifika önizlemesi için temiz arka plan görseli |
| `flxi_mail_logged`, `flxi_message_sent`, `flxi_template_saved`, `flxi_email_verified` | Eylemler |
| `flxi_mailbox_ai_context` ($text, $mail) | AI cevabına eklenecek kurum bilgisi |
| `flxi_render_pdf` (null, $html) | Kendi PDF çeviriciniz (PDF ikili verisi ya da WP_Error döndürün); yoksa Flux AI'daki Gotenberg |
| `flxi_use_mailparse` (bool) | PHP mailparse uzantısı kullanılsın mı (varsa varsayılan evet) |
| `flxi_imap_verify_peer` | IMAP SSL sertifikası doğrulansın mı (varsayılan evet) |

## Sistem kontrolü ve MCP

- `flx_system_checks`: `flxi.*` satırları (gönderen, yöntem, test, hatalar, kuyruk, SPF/DMARC, Google, bağlantılar, Flux Certificates).
- `flx_system_fixes`: `flxi.from_email`, `flxi.from_name`, `flxi.noreply_email`, `flxi.reply_to`,
  `flxi.smtp_server` (`host:port:ssl|tls|yok:kullanıcı`), `flxi.mailer` (`php|smtp`), `flxi.social_block` (`on|off`),
  `flxi.send_test`, `flxi.dns_check`. Şifreler hiçbir yoldan okunmaz/yazılmaz.
- `flxseo_mcp_tools`: `flxi_email_log`, `flxi_templates`, `flxi_update_template`, `flxi_settings`, `flxi_send_test`, `flxi_mail_quota` (sınırlar ve son 24 saat kullanım), `flxi_campaigns`, `flxi_optouts` (IPTAL listesi / bir numaranın durumu, 1.17.0), `flxi_wa_guard` (ban koruması durumu, 1.17.0).

## Kara liste

Her gönderimden önce `apply_filters( 'flx_contact_blocked', false, $phone, $email, $channel )` sorulur (liste Flux Chat'nde).
Engellenen e-posta/mesaj gönderilmez, kayda `blocked` düşer; `flxi_send_message()` `blocked => true` döner.
Hariç şablonlar: `flxi_blocklist_exempt` filtresi (varsayılan `core/password_reset`, `core/password_changed`, `core/email_changed`).
Kişinin kendisiyle yazışma gibi istisnalarda `flxi_send_message( …, array( 'ignore_blocklist' => true ) )`.

## Posta kutusu sınırları

- `flxi_limits()`: ayarlardaki paket sınırları (`daily`, `recipients`, `size_mb`, `attach_mb`, `storage_gb`, `emails`, `aliases`, `forwarders`, `reserve`).
- `flxi_quota_summary()`: her posta kutusu için `mailbox`, `used` (son 24 saat alıcı), `limit`, `left`, `percent`, `next` (sonraki hak açılışı, unix).
- `flxi_quota_left( flxi_quota_mailbox( 'info'|'noreply' ) )`: kalan hak. Kendi toplu gönderiminiz varsa bunu kontrol edin; tekil e-postalar engellenmez.

## Posta kutusu

- Tablolar: `{prefix}flxi_mail` (gelen/giden/site kopyaları), `{prefix}flxi_drafts` (taslaklar; durum `draft|review|sent|failed`, kaynak `user|ai`).
- `flxi_mailbox_query( array( 'folder' => 'inbox|sent|all', 'search', 'unread', 'starred', 'system', 'limit', 'offset' ) )`, `flxi_mailbox_get( $id )`.
- `flxi_mailbox_new_draft( array( 'subject', 'body' (HTML), 'to', 'cc', 'layout', 'note' ) )` → `array( 'id', 'url' )` ya da WP_Error: başka eklentiden (ör. Flux Tasks belgesi) taslak açar, gönderilmez. JS'ten: `POST /wp-json/flxi/v1/mailbox/new-draft` (aynı alanlar, `X-WP-Nonce: wp_rest`) → `{ id, url }`; `url` taslağı posta kutusunda açar. Varlık kontrolü: `function_exists( 'flxi_mailbox_new_draft' )`.
- `flxi_draft_save( $data )`, `flxi_draft_send( $id )` (wp_mail ile; In-Reply-To/References, Gönderilmiş'e ekleme kuyruğu).
- `flxi_mailbox_ai_reply_draft( $mail_id, $instruction )`: Flux AI ile "Onay bekleyen" taslak.
- `flxi_layouts()`, `flxi_layout_save()`: Kurumsal/Sade ve alt şablonlar (`partner_name`, `partner_logo`, `partner_url`, `accent`, `heading`, `subject`, `body`).
- `flxi_render_email()` yeni argümanlar: `partner`, `accent`, `quote`, `signature`, `style` (`card|letter`).
- Flux AI araçları (`flxai_tools`): `flxi_mail_list`, `flxi_mail_read`, `flxi_mail_layouts` (okuma), `flxi_mail_draft`, `flxi_mail_send_draft` (onaylı).
- Cron: `flxi_mailbox_sync` (5 dk). Kilit: `flxi_mailbox_lock` transient.

## REST (yalnız `flxi_manage` yetkisi)

`flxi/v1/preview`, `test-email`, `queue/run`, `recipients`, `connection-test` (`{id, to}` ya da senaryo: `{id, to, scenario, text?, caption?, template?}`), `log/{id}`, `dns`, `preview-pdf` (önizleme alanları + `dark`; `{name, data}` base64 PDF).
WhatsApp: `flxi/v1/wa/{id}/state` (GET, `?fresh=1`), `wa/{id}/connect` (POST `{number?}` → `{state, qr (data URI), pairing}`; instance sunucuda yoksa oluşturur), `wa/{id}/restart`, `wa/{id}/logout`, `wa/{id}/instances` (GET, sunucudaki instance'lar), `wa/{id}/server` (GET/POST, yalnız flxwpapi; `{publicUrl, keepAlive, db, test}`), `wacloud/{id}/setup`, `wacloud/{id}/templates`. API key ve parolalar tarayıcıya gelmez.
Posta kutusu: `flxi/v1/mailbox/` altında `list`, `item/{id}`, `item/{id}/mark`, `item/{id}/attachment`, `sync`, `test`, `drafts`, `draft`, `draft/{id}`, `draft/{id}/send`, `draft/{id}/delete`, `new-draft`, `reply`, `preview`, `ai`, `layouts`, `layout`, `layout/{id}/delete`.


## Portable background execution

See the [shared worker contract](../../docs/background-workers/API.md) for automatic Docker worker detection, heartbeat expiry and ordinary WordPress fallback. Campaign queues prefer the worker; single-email APIs remain synchronous.
