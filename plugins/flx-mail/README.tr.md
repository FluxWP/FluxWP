<div align="center">

[English](README.md) · **Türkçe**

<img src="docs/logo.svg" alt="Flux Mail logosu" width="120">

# Flux Mail

**Sitenin gönderdiği her e-posta, posta kutusu, WhatsApp ve SMS hatları tek yerde.**<br>
Flux Mail "WordPress <wordpress@…>" yerine kurumunuzu koyar: gönderen adı ve adresi, SMTP, WordPress, WooCommerce ve FluxWP e-postaları için logolu ve mobil uyumlu tek şablon, tüm gönderimlerin kaydı, tekil ve toplu gönderim, AI cevaplı bilgi@ posta kutusu. WhatsApp (Evolution API, Flux WPAPI, Cloud API) ve SMS (Netgsm) bağlantıları da burada; diğer eklentiler bunlar üzerinden gönderir.

[![flx-mail.zip indir](https://img.shields.io/badge/%C4%B0ndir-flx--mail.zip-2ea44f?style=for-the-badge&logo=wordpress&logoColor=white)](https://updater.fluxwp.com/v1/download/flx-mail/latest.zip)<br>
[Tüm sürümler](https://github.com/FluxWP/FluxWP/releases?q=flx-mail-v1&expanded=true)

[![WordPress 6.2+](https://img.shields.io/badge/WordPress-6.2%2B-21759b?logo=wordpress&logoColor=white)](https://wordpress.org)
[![PHP 8.1+](https://img.shields.io/badge/PHP-8.1%2B-777bb4?logo=php&logoColor=white)](https://www.php.net)
[![GPL v2+](https://img.shields.io/badge/lisans-GPL--2.0--or--later-blue)](https://www.gnu.org/licenses/gpl-2.0.html)
![Kanallar](https://img.shields.io/badge/kanal-e--posta%20%C2%B7%20WhatsApp%20%C2%B7%20SMS-2fbf8f)
![MCP](https://img.shields.io/badge/yapay%20zekâ-MCP%20araçları-7d64ff)
![Arayüz](https://img.shields.io/badge/arayüz-Türkçe%20%7C%20English-e30a17)

[Özellikler](#özellikler) · [Ekran görüntüleri](#ekran-görüntüleri) · [Kurulum](#kurulum) · [Yapay zekâ asistanlarıyla kullanım (MCP)](#yapay-zekâ-asistanlarıyla-kullanım-mcp) · [Geliştiriciler için](#geliştiriciler-için) · [Yol haritası](#yol-haritası)

<img src="docs/demo-tr.gif" alt="Flux Mail turu: aç/kapa anahtarlı e-posta listesi, açık bir iletiyle posta kutusu, gönderim kayıtları, WhatsApp ve SMS bağlantıları, canlı önizlemeli gönderim ekranı" width="900">

</div>

---

## Neden Flux Mail?

WordPress kendi hâlinde `wordpress@sunucu` adresinden düz metin gönderir; her eklentinin görünüşü ayrıdır, hiçbir şey kayda geçmez, cevaplar boşa gider. Bir dernek bunu, bağışçı "sertifikanız spama düştü" dediği gün fark eder. Flux Mail tüm yolu düzeltir:

- ✉️ **Tek gönderen, tek görünüş.** Cevap beklenen e-postalar bilgi@'den, parola ve bildirimler no-reply@'den; WordPress, WooCommerce ve tüm FluxWP paketleri için tek kurumsal şablon.
- 🗂️ **Her e-posta bir listede.** İstediğinizi açıp kapatın; konu, başlık, metin ve düğmeyi değiştirin; masaüstü, telefon ve koyu modda önizleyin, kendinize test gönderin.
- 📬 **Gerçek bir posta kutusu.** IMAP ile bilgi@ panelin içinde: okuma, cevaplama, iletme, taslaklar, AI'ın yazdığı cevaplar için onay.
- 💬 **Herkes için WhatsApp ve SMS.** Numaraları bir kez bağlayın; Flux Certificates, Flux Chat ve diğerleri tek API ile kullanır.
- 🧾 **Kanıt.** Her e-posta, WhatsApp ve SMS mesajı içeriği, durumu ve hatasıyla kayıtlı.

## Özellikler

### E-posta
- **Gönderen:** kurum adı, bilgi@ ve no-reply@ adresleri, cevap adresi; diğer eklentilerin göndereni de değişir (SPF/DKIM için).
- **Gönderim yöntemi:** "Hostinger ayarlarını doldur" düğmeli SMTP, no-reply@ için ayrı hesap, şifreli ya da `wp-config.php`'de saklanan şifre; no-reply@ girişi olmazsa bilgi@ ile gider.
- **E-postalar:** WordPress, WooCommerce ve FluxWP paketlerinin tüm e-postaları gruplu; aç/kapa, düzenleyici, gönderen seçimi, masaüstü/telefon/koyu önizleme ve "Bana test gönder". Listede olmayan e-posta ilk gönderildiğinde listeye eklenir.
- **Görünüm:** açık ve koyu zemin için logo, renkler, slogan, adres, sosyal medya, ağaç silüetli alt kısım; görseller (WebP dahil) gömülür, her programda görünür; "WooCommerce'e uygula"; her önizlemeyi PDF indirme.
- SPF, DKIM ve DMARC için **DNS kontrolü**; desteklenen bir giriş eklentisiyle Google üzerinden kayıt olduğu doğrulanan kişilere "parolanızı belirleyin" e-postası gitmez.

### Posta kutusu, gönderim ve kayıtlar
- **Posta kutusu:** IMAP ile bilgi@; okunmamış ve sistem e-postası süzgeçleri, yıldız, ekler, cevapla/tümünü cevapla/ilet, taslaklar, şablonlar ve **AI ile cevap yaz** (*Onay bekleyen*'e düşer).
- **Gönder:** bir kişiye ya da listeye (role göre üyeler, Flux Certificates kişileri) e-posta, WhatsApp ya da SMS; canlı önizleme; Hostinger'ın günlük ve ileti başı sınırlarına uyan arka plan kuyruğu.
- **Kayıtlar:** her mesaj zaman, alıcı, konu, kaynak eklenti, kanal ve durumla; tıklayınca içerik. Flux Chat'ndeki kara listeye uyulur.

### WhatsApp ve SMS
- **Bağlantılar:** WhatsApp için Evolution API, Flux WPAPI ya da Cloud API (Meta, zorunlu `X-Hub-Signature-256` App Secret webhook doğrulamasıyla), SMS için Netgsm; birden çok numara, kanal başına varsayılan, QR ya da eşleştirme koduyla bağlanma, durum, yeniden başlatma, oturum kapatma.
- Bir bağlantıyı metin, resim, sesli mesaj, belge ya da (Cloud API) şablonla **test edin**.

## Ekran görüntüleri

| Aç/kapa ve düzenleyicili e-postalar | Açık bir iletiyle posta kutusu |
|---|---|
| <img src="docs/images/emails-tr.jpg" alt="Aç/kapa ve düzenleyicili e-postalar" width="440"> | <img src="docs/images/mailbox-tr.jpg" alt="Açık bir iletiyle posta kutusu" width="440"> |
| **Canlı önizlemeli gönderim** | **WhatsApp ve SMS bağlantıları** |
| <img src="docs/images/send-tr.jpg" alt="Canlı önizlemeli gönderim" width="440"> | <img src="docs/images/connections-tr.jpg" alt="WhatsApp ve SMS bağlantıları" width="440"> |
| **Gönderim kayıtları** | **Ayarlar: gönderen ve SMTP** |
| <img src="docs/images/logs-tr.jpg" alt="Gönderim kayıtları" width="440"> | <img src="docs/images/settings-tr.jpg" alt="Ayarlar: gönderen ve SMTP" width="440"> |
| **Flux Admin ile koyu tema** | **Mobil: posta kutusu** |
| <img src="docs/images/dark-tr.jpg" alt="Flux Admin ile koyu tema" width="440"> | <img src="docs/images/mobile-tr.jpg" alt="Mobil: posta kutusu" width="260"> |
| **Mobil: kayıtlar** |   |
| <img src="docs/images/mobile-log-tr.jpg" alt="Mobil: kayıtlar" width="260"> |   |

## Kurulum

Gereksinimler: WordPress 6.2+, PHP 8.1+. bilgi@ için bir e-posta hesabı (isteğe bağlı no-reply@). İsteğe bağlı: WhatsApp için Evolution API 2.3+ ya da Flux WPAPI sunucusu, SMS için Netgsm hesabı, AI cevaplar için Flux AI, kara liste için Flux Chat.

**Zip ile**

1. [flx-mail.zip](https://updater.fluxwp.com/v1/download/flx-mail/latest.zip) dosyasını indirin (hep en yeni sürüm; eskiler [Tüm sürümler](https://github.com/FluxWP/FluxWP/releases?q=flx-mail-v1&expanded=true) altında).
2. **Eklentiler › Yeni ekle › Eklenti yükle**, zip'i seçin, sonra **Etkinleştir**.

**FluxWP Panel ile** (sitelerimizde önerilen)

**FluxWP Panel › Paketler** tüm FluxWP paketlerini listeler; *Flux Mail* satırındaki **Kur**'a basın. Güncellemeler de buradan gelir.

**İlk adımlar**

1. Flux Mail'i etkinleştirin: WordPress e-postaları hemen bilgi@ / no-reply@ adresine ve kurumsal şablona geçer.
2. **İletişim › Ayarlar › Gönderim yöntemi › SMTP › Hostinger ayarlarını doldur**; şifreyi girip kaydedin ve **Test e-postası gönder**'e basın.
3. **Ayarlar › Test › DNS'i kontrol et**; eksik SPF, DKIM ya da DMARC kaydını ekleyin.
4. **Ayarlar › Posta kutusu**: bilgi@ için posta kutusunu açın (IMAP bilgileri SMTP'den gelir).
5. **İletişim › Bağlantılar**: WhatsApp numarası (QR) ve SMS için Netgsm ekleyin.

> ⚠️ Hostinger günde 100 e-posta ve ileti başına 100 alıcıya izin verir; toplu gönderim bu sınırda kalacak şekilde kuyruğa alınır. Tek bir SMTP eklentisi kullanın: WP Mail SMTP ya da LiteSpeed SMTP de açıksa Sistem Kontrolü uyarır.

Ayrıntılı kurulum notları: [KURULUM.md](../../docs/iletisim/KURULUM.md) · API başvurusu: [API.md](../../docs/iletisim/API.md) · Sürüm notları: [CHANGELOG.md](CHANGELOG.md)

## Yapay zekâ asistanlarıyla kullanım (MCP)

Flux Mail sitenin MCP sunucusuna (**Flux SEO**) ve **Flux AI** sohbetine araçlar ekler; asistan e-postayı panele girmeden kontrol eder ve düzeltir:

- `flxi_email_log`, `flxi_templates`, `flxi_update_template`, `flxi_settings`, `flxi_send_test`, `flxi_mail_quota`, `flxi_campaigns`
- Posta kutusu (Flux AI): `flxi_mail_list`, `flxi_mail_read`, `flxi_mail_layouts`, `flxi_mail_draft` ve `flxi_mail_send_draft` (onay ister)

> "Dünkü sertifika e-postaları neden gitmedi?" · "Okul kampanyası e-postasına bir cevap yaz, onayıma bırak."

Şifreler ve API anahtarları hiçbir araçla okunmaz ya da yazılmaz.

## Geliştiriciler için

- Şablonlar: `flxi_email_types` filtresi; gönderim `flxi_send_email( $key, $to, $vars )`.
- WhatsApp / SMS: `flxi_send_message()`; yeni sağlayıcı için `flxi_connection_types`. Cloud API (`wacloud`) bağlantılarında `app_secret` zorunludur; imzasız ya da `app_secret` girilmemiş webhook `POST` istekleri reddedilir.
- Google ile giriş doğrulaması: `flxi_user_is_social( $user_id )` ve `flxi_verified_meta` (yalnız sosyal giriş eklentisinin kullanıcı kaydı veya `flxi_user_is_social` filtresi hesabı doğrulanmış işaretler ve parola belirleme e-postasını durdurur; `flxi_is_google_request()` istek sezgiseli tek başına doğrulama vermez).
- Posta kutusu: `flxi_mailbox_query()`, `flxi_mailbox_new_draft()` (ayrıca `POST /wp-json/flxi/v1/mailbox/new-draft`).
- Kara liste: `flx_contact_blocked`; kota: `flxi_quota_left()`.

## Yol haritası

| | |
|---|---|
| ✅ | Her e-posta için kurumsal şablon ve düzenleyici |
| ✅ | SMTP, DNS kontrolü ve gönderim kayıtları |
| ✅ | Tüm FluxWP paketlerinin ortak WhatsApp ve SMS bağlantıları |
| ✅ | AI cevaplı ve onaylı posta kutusu |
| ✅ | WhatsApp'ta resim, ses ve belge |
| ⬜ | Toplu gönderimde açılma ve tıklama istatistikleri |
| ⬜ | Personel arasında atamalı ortak gelen kutusu |

## Lisans

Flux Mail, [GNU Genel Kamu Lisansı v2 veya üzeri](https://www.gnu.org/licenses/gpl-2.0.html) ile yayınlanır.

FluxWP tarafından geliştirilmiştir.

## Arka plan işleri

Kampanya kuyruğu sağlıklı FluxWP Docker worker varsa otomatik olarak orada çalışır. Worker yoksa mevcut WordPress cron ve istekle tetiklenen kuyruk çalışmaya devam eder. Posta kutusu kotası, parti boyutu ve yeniden deneme sınırları korunur. Tekil e-posta API’leri ve test gönderimleri senkron kalır.

[Worker ve yedek çalışma düzeni](../../tools/background/README.tr.md).

## Maintainers

Ahmet Yılmaz — [@sharkpaw](https://github.com/sharkpaw)

## Gönderim doğrulaması

Gerçek kuyruk üzerinden 1.000 alıcılı Netgsm kampanyası HTTP istekleri test içinde karşılanarak doğrulandı: numara tekilleştirme, Türkçe karakterler, seçilen İYS filtresi, geçici limit reddinden sonra yeniden deneme ve kalıcı kimlik doğrulama hatası. WhatsApp yanıtı, ayarlı gönderim aralığı ve HTTP 429 yeniden denemesi de kontrol edildi; e-posta kotaları korunur. Bu test canlı hesap bilgilerini veya telefona teslimatı doğrulamaz. Netgsm kampanyalarında şu anda her alıcı için ayrı API isteği yapılır; API kabulü teslim raporu değildir. Büyük kampanyadan önce mevcut bağlantı testi ekranından canlı bir deneme yapıp sağlayıcının teslim raporunu kontrol edin.

### Canlı gönderim kuyruğu

İletişim › Kuyruk ekranında e-posta, WhatsApp ve SMS ilerlemesi, alıcı durumları, sağlayıcı iş kimliği ve son işlem geçmişi görünür. Netgsm gönderimleri varsayılan olarak istekte 1.000 alıcıyla gruplanır; kabul edildi ve teslim edildi ayrı durumlar olarak takip edilir. Rapor sorgulamak yeniden SMS göndermez. Kabul durumu belirsiz gönderimler otomatik tekrar yerine incelemeye ayrılır.

Bekleyen mesajlar yerelde durdurulabilir; ileri tarihli Netgsm paketleri için sağlayıcıdan iptal istenebilir. Anlık veya teslim edilmiş SMS geri alınamaz. İsteğe bağlı zamanlanmış gönderim WordPress saat dilimini kullanır. Ortak teknik geçmişe mesaj içeriği ve erişim bilgileri yazılmaz; varsayılan saklama son 2.000 olay / 14 gündür. Dil dosyaları Flux Lang gerektirmeden WordPress dilini izler.
