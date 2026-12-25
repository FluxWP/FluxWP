# Flux Certificates background API

Queued message delivery and server PDF/image generation use the [shared background worker contract](../background-workers/API.md). No other FluxWP plugin or Action Scheduler is required for scheduling.

- `flxs_kick_queue($when = 0)`: healthy worker selects native `flxs_run_queue` cron; otherwise retain initialized Action Scheduler or native cron.
- `flxs_run_queue($budget = null)`: web calls defer to a healthy worker with zero processed/sent/failed counts, `pending: true`, and `deferred: true`; CLI and no-worker calls process normally. A cron run uses a 25 s budget (20 s otherwise). A message is claimed only when the remaining time covers its transport timeout (at most 20 s) plus a 5 s margin. `processing` rows older than 10 minutes return to the queue until attempts are exhausted.
- `flxs_render_schedule($certificate, $delay = 60)`: deduplicated `flxs_render_files($id)` event; use native cron for worker delivery, otherwise initialized Action Scheduler or native cron.
- `flxs_render_certificate_files($certificate, $types = null)`: returns generated file metadata, an empty array if nothing remains, or `WP_Error`. A healthy worker causes web calls to schedule work and return the existing `flxs_render_busy` error. The renderer re-reads the certificate under its owner lease before generating missing files.
- `flxs_render_missing($limit = 25)`: returns `[rendered, failed, queued]`; the first two positions retain their existing meaning. Web bulk repairs report queued counts when handed to the worker.

Temporary render failures retry up to three attempts, with increasing delay; busy deferrals do not consume retries. Browser live preview and uploaded render files retain their existing path. When no worker is healthy, the original WordPress scheduler/render path remains available.

## Maintainers

Ahmet Yılmaz — [@sharkpaw](https://github.com/sharkpaw)

## Metin belgesi PDF'i (3.1.0)

Sertifika şablonu olmadan, başlık ve paragraflardan A4 PDF. Aynı motor ve yazı tipleri; sonuç dosya içeriğidir, saklamak çağıranın işidir.

```php
if ( class_exists( 'FLXS_Document' ) ) {
	$pdf = FLXS_Document::pdf( array(
		'title'    => 'Sözleşmeler',            // dosya başlığı
		'brand'    => '',                       // üstteki ad; logoda ad yazıyorsa boş
		'logo'     => '/tam/yol/logo.png',      // PNG ya da JPG
		'color'    => '#2357d9',                // başlık ve bağlantı
		'footer'   => 'Kurum · site · e-posta', // her sayfanın altı, yanında sayfa numarası
		'sections' => array( array( 'title' => 'KVKK', 'note' => 'Sürüm 1', 'html' => '<p>…</p>', 'parts' => array( array( 'title' => 'Haklarınız', 'html' => '<p>…</p>' ) ) ) ),
	) ); // string | WP_Error
}
```

Her bölüm yeni sayfada başlar ve PDF yer imlerine yazılır. HTML'de yalnız `p br strong b em i ul ol li a` kalır; görsel ve stil çıkarılır. Örnek: `flx-preset-rotalingo/inc/documents.php`.

## Başka bir paketin verdiği sertifika

```php
$who  = flxs_upsert_person( 'Ayşe Yılmaz', '', 'ayse@ornek.com' );                       // [ person, created, notes ] | WP_Error
$cert = flxs_create_certificate( $template_id, $who['person']['id'], array( 'ad_soyad' => 'Ayşe Yılmaz', 'tarih' => '2026-12-25' ) );
flxs_render_certificate_files( $cert, array( 'pdf' ) );                                   // isteğe bağlı, aynı istekte: PDF ilk tıklamada hazır olsun
flxs_certificate_url( $cert );  add_query_arg( 'indir', 1, flxs_certificate_pdf_url( $cert ) );
FLXS_Certificate_Service::erase( $cert['id'] );                                           // 3.2.0
```

- Aynı kişiye iki kez vermemek çağıranın işidir: kaydı kendi tablonuzda, kilit altında tutun.
- `erase( $id )` (3.2.0): sertifikayı, dosyalarını, gönderilen mesajlarını ve bunların kayıtlarını (ad, adres, IP) siler; başka sertifikası ve başka pakette kaydı yoksa kişiyi de siler. Panelden önceden silinmiş bir sertifikanın kalan kayıtları için de çağrılabilir. Yetkiyi çağıran denetler. Paneldeki silme (`flxs_delete_certificate`) ise kayıtta iz bırakır.
- `flxs_certificate_about` (3.2.0, filtre: `'', $cert, $template`): doğrulama sayfasında görünen düz metin cümle.
- Hazır arka plan görseli: `flxs_bundled_dirs` ( klasör yolu => adresi ), şablonda `background: { type: 'image', source: 'bundled', file: 'ad.jpg' }`.

Test: `wp eval-file tools/tests/certificate-erase.php`.
