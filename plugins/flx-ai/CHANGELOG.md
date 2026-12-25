# Flux AI — Değişiklikler

## 3.1.0

- Üyelerin ya da ziyaretçilerin yazdığını gönderen eklentiler için `private` seçeneği: istek ve cevap metni İçerik kaydına yazılmaz, kayıtta hatanın yalnız kodu durur, OpenRouter'da içeriği saklamayan sağlayıcı istenir, site adı ve adresi sağlayıcıya gönderilmez.
- Yeni `flxai_transcribe_audio()`: bellekteki sesi başka bir eklenti adına yazıya çevirir. Bağlı sistemler anahtarı, harcama sınırı ve kullanım kaydı sohbetteki gibi uygulanır; ses diske yazılmaz.
- Yeni `tool_choice` (`none`) ve `thinking_tokens` seçenekleri; ses için `flxai_stt_price` ve `flxai_gemini_base` filtreleri.
- Düzeltme: kapalı sistem ve dolan sınır kayıtlarında çağıranın verdiği `user_id` kullanılır.

## 3.0.0

- Sürüm numarası 3.0.0 oldu: bütün FluxWP eklentileri artık aynı numaradan devam ediyor. Ayarlar ve veriler aynen kalır.
- Eklentinin dosyaları her istekte değil, yalnız gerektiğinde yüklenir; panel ve site daha az bellek kullanır.

## 0.39.0

- Bütün Flux AI ekranları panelin ortak bileşenlerine geçti: düğme, alan, seçim, anahtar, sekme, pencere ve bildirimler diğer FluxWP ekranlarıyla aynı görünür ve klavyeyle aynı çalışır.
- Kayıtlar, Araçlar, Bağlı sistemler, Onay bekleyenler, Zamanlanmış görevler, Bağlantılar ve Sohbet geçmişi ortak listeyi kullanır: sütunların seçimi, sırası, genişliği ve satır aralığı hatırlanır; telefonda satırlar kart olur. Yeniden adlandır, düzenle, sil gibi işlemler satır sonundaki "…" menüsündedir.
- Ayarlar ve formlarda kaydedilmemiş değişiklik varsa Kaydet düğmesi ekranda kalır; sayfadan çıkmadan önce sorulur.
- Sohbet: model listesi alınamadığında pencerede açık bir hata iletisi görünür. Cevaptaki madde işaretleri geri geldi; Arapça gibi sağdan sola yazılan paragraflar kendi yönünde dizilir.
- Düzeltme: API anahtarı alanlarına yazarken imleç artık her harften sonra alandan çıkmaz.
- Düzeltme: Bağlı sistemler ekranındaki "Kayıtlar" ve "Araçları yönet" bağlantıları, listeyi o sistemle süzülmüş açar.
- Düzeltme: Sohbetin çalışma alanındaki kod düzenleyicisi koyu temada okunur; satırlar ve çerçeve temanın renklerini kullanır.

## 0.38.9

- Ekranlar panelin renklerini birebir kullanıyor: düğme, menü, sekme ve satırların üzerinde, basılı, seçili ve odak halleri her yerde aynı. Koyu temada kart ve alanlar çevresiyle aynı tonda; telefonda açılır menüler alttan tam genişlikte açılır.
- Sayfalar daha az iş yükler: ayarlar tek sorguda okunur, eklentinin dosyaları her açılışta yeniden taranmaz, ekranın verisi yalnız gereken GraphQL şemasıyla hazırlanır (Flux GraphQL 0.10.0 ile).
- Yetenek (skill) dosyası yüklemek ve yeteneği indirmek yeniden çalışıyor; panel sayfası dışından gelen istekte hata veriyordu.

## 0.38.8

- Tarayıcıya gönderilen statik dosyalar artık ortak /assets/ dizininde içerik değişene kadar sabit kalan adlarla yayımlanır. Eski dosya adreslerini kullanan sayfa ve CDN önbelleklerini güncellemeden sonra temizleyin.

## 0.38.7
- **Güncelleme sırasında ekran çökmez** (Ahmet): site bakımdayken (eklenti güncellemesi) GraphQL'in 503 cevabı artık veri sanılmıyor; ekran "Bu ekran yüklenemedi" diye komple düşmüyor. Okuma ~2,5 dakika kendiliğinden tekrar denenir; bu sırada ekranın üstünde "Site şu an yanıt vermiyor, yeniden deneniyor…" çubuğu görünür, ekran kullanılabilir kalır. Denemeler biterse çubukta "Tekrar dene" düğmesi olur ve arka planda 20 sn'de bir denenmeye devam eder.
- Bir ekran yine de hata verirse "Tekrar dene" ile sayfayı yenilemeden yeniden açılır; site bakımdan çıkınca kendiliğinden geri gelir.

## 0.38.6
- MCP anahtarı oluştururken seçilen araçların hiçbiri mevcut değilse istek reddedilir. Böylece geçersiz bir araç seçimi sınırsız bir anahtar oluşturmaz.

## 0.38.5
- MCP Server Card: MCP kapalıyken `/.well-known/mcp/server-card.json` 404'ü sayfa önbelleğine girmez; MCP aç/kapa değişince kart adresleri ve ana sayfa LiteSpeed önbelleğinden temizlenir. Önceden MCP açıldıktan sonra da önbellekteki 404 verilmeye devam ediyordu.

## 0.38.4
- Prompt önbelleği artık OpenRouter ve Flux Cloud'da da çalışıyor (önceden yalnız doğrudan Anthropic anahtarında). Claude modellerinde önbellek işaretli sabit sistem parçası `cache_control` kırılma noktası olur (araçlar + sabit talimat), istek ayrıca üstte otomatik önbellek taşır; araç turlarında geçmiş de önbellekten okunur. 1 saat modunda `ttl: 1h`. Gemini'de yalnız parça kırılma noktası (5 dk). Diğer modeller kendiliğinden önbellekler. Ayarlar › Önbellek (kapalı / 5 dk / 1 sa) hepsine uygulanır.
- `session` seçeneği (ya da `chat_id`) özetlenmiş OpenRouter `session_id`'si olur; bir sohbet aynı sağlayıcıda kalır ve önbelleğe isabet eder.
- Flux Cloud bunları 0.4.7'den itibaren iletir.
- Aracı (relay, Flux Cloud'un kullandığı): Claude isteği bu sitenin Anthropic anahtarına gidiyorsa ve önbellek isteniyorsa artık Anthropic'in yerel Messages API'siyle gider (`flxai_relay_anthropic_native`); Anthropic'in OpenAI uyumlu ucu önbelleği desteklemiyordu, Cloud'dan gelen Claude isteklerinde önbellek bu yüzden hep 0'dı. Akışlı (stream) istekler eskisi gibi uyumlu uçtan, önbelleksiz gider; o yolda önbellek alanları silinir.

## 0.38.3
- `flxai_cloud_state()` yeni durum `lost`: FluxWP hesabı bağlantısı koptu ve kendiliğinden dönmedi (Flux Setup 1.7.9+); ileti + `reconnect_url` ("FluxWP ile giriş" sayfası). AI isteği bu durumda "oturum yenilenemedi" yerine net "yeniden giriş yapın" hatası verir. Yeni `flxai_cloud_lost()`.

## 0.38.2
- Flux App içinde AI düğmesi uygulamanın alt çubuğunun üstünde durur.

## 0.38.1
- Flux Cloud ile giriş yapılmış sitede "AI anahtarı yok" uyarısı çıkmasın: Flux Cloud geçici yanıt vermezse son iyi durum kullanılır (eskiden "hazır değil" diye 5 dakika önbelleğe alınıyordu), yanıt yoksa yalnız 1 dakika.
- Yeni `flxai_cloud_state()` (none | ready | empty | off | unreachable + ileti): kredi bitti, Cloud'da AI kapalı ya da Cloud'a ulaşılamıyor durumları için ayrı uyarı metni.

## 0.38.0
- Flux Utilities ile tarayıcısız görsel ve PDF: Ayarlar › Görseller'e Flux Utilities adresi ve anahtarı (QR okuma servisiyle aynı servis, FluxWP/docker-wordpress `images/qr-scan` 1.2.0+). Girilince sohbet görselleri, Flux Chat'in kurban tablosu (WhatsApp) ve tasarım görselleri Gotenberg yerine bu servisle PNG'ye çevrilir; Hostinger gibi paylaşımlı sunucularda da çalışır. Sıra: Flux Utilities → Gotenberg → Imagick. Sayfa ekran görüntüsü aracı Gotenberg'de kalır.
- Panelden görsel genişliği (CSS px, metin bu genişlikte satır kaydırır), yüksekliği (0 = içerik kadar) ve netliği (1x/2x/3x). Çağıran eklenti ölçü verirse onunki geçer. "Test et" bu ölçülerle örnek (başlık, kayan paragraf, tablo, QR) çizer; sonuç Görseller kartında görünür.
- Yeni PHP işlevleri: `flxai_render_png( $html, $args )` (HTML ya da `svg => true` ile SVG; width, height, scale, format png/jpeg/webp, files), `flxai_render_pdf( $html, $args )` (size a4/a5/letter…, landscape, margin, header/footer sayfa numarasıyla, tek sayfa için viewport), `flxai_utilities_ready()`. Diğer eklentiler (dekont, dua çıktısı) bunları kullanabilir.
- Tasarımlarda `data-qr` serviste çizilir; `data-fit` (yazıyı kutuya sığdırma) betik gerektirdiği için Flux Utilities'te uygulanmaz.
- GraphQL: `FlxAiSettings.utilitiesUrl`, `renderWidth`, `renderHeight`, `renderScale`; `flxAiRenderTest` girişine `kind`, `width`, `height`, `scale`.

## 0.37.4
- Yönetim ekranları için dil katalogları güncellendi.


## 0.37.3
- Flux Cloud: Claude anahtarıyla giden araçlı isteklerde "tools.0.function.parameters.properties: Input should be a valid dictionary" hatası giderildi. Aktarım, parametresiz araçların boş `properties` (ve iç içe şema) alanlarını JSON nesnesi olarak gönderir.
- Model seçici (sohbet paneli ve Flux AI sohbet ekranı): site Flux Cloud kredisiyle çalışıyorsa ve plan yalnız temel modelleri içeriyorsa, plana dahil olmayan modeller gri, "Pro" rozetli, seçilemez ve listenin sonunda; açık modeller üstte. `/models` yanıtında `locked` ve `upgrade_url`.
- Genel bakış: Flux Cloud kredisi kullanılırken "Henüz API anahtarı girilmedi" uyarısı çıkmaz.

## 0.37.2
- Aktarım (relay) Anthropic anahtarını da kullanır: Flux AI › Ayarlar'da Claude (Anthropic) anahtarı varsa Claude modelleri ona, diğer modeller OpenRouter anahtarına gider; yalnız Anthropic anahtarı varsa her istek Claude modeliyle gider (Claude olmayan model Flux AI varsayılan Claude modeline ya da `claude-haiku-4.5`'e döner). Maliyet Anthropic fiyat tablosundan hesaplanır.
- `flx_ai_relay()` `$opts['provider']`: `auto` (varsayılan), `openrouter` ya da `anthropic`; seçilen sağlayıcının anahtarı yoksa açık hata. `flx_ai_relay_info()` yeni alanlar: `providers` (sağlayıcı → anahtar sonu), `keys` (görünen metin). Anahtar denetimi iki anahtarı da sınar.

## 0.37.1
- Beceri kartları 320 piksel telefonlarda kullanılabilir genişliğe sığar.

## 0.37.0
- Aktarım (relay) API'si: aynı sitedeki başka eklenti (fluxwp.com'da Flux Cloud'un AI kredisi proxy'si) OpenRouter biçimli isteği Flux AI üzerinden, Flux AI › Ayarlar'daki OpenRouter anahtarıyla gönderir; anahtar başka eklentide tutulmaz. `flx_ai_relay_info()`, `flx_ai_relay( $body, $opts )` (akış dahil), `flx_ai_relay_key_check()`. Yalnız sitenin kendi anahtarı kullanılır, Flux Cloud kredisine dönmez.

## 0.36.0
- Flux Cloud AI kredisi: site bir FluxWP hesabına bağlıysa (Flux Setup › FluxWP hesabı) AI anahtar girmeden hesabın aylık AI kredisiyle çalışır (Flux Cloud 0.3.0+). İstek OpenRouter biçiminde hesabın Flux Cloud proxy'sine sitenin Flux Cloud token'ıyla gider; akış (streaming) ve araç çağrıları aynen çalışır. Kendi anahtarı olan site eskisi gibi kendi anahtarını kullanır (mevcuta ek).
- Ayarlar › "Flux Cloud AI kredisi" kartı: bu ay kullanılan / aylık / kalan kredi, bu sitenin kullanımı, yenilenme tarihi, "Kredi al ya da planı değiştir" bağlantısı, plan yalnız temel modelliyse uyarı. Seçim (`cloud_ai`): kendi anahtarı yoksa (varsayılan), her zaman, hiçbir zaman.
- Claude modelleri Flux Cloud üzerinden OpenRouter kimliğiyle gider (`claude:claude-haiku-4-5` → `anthropic/claude-haiku-4.5`, filtre `flxai_cloud_model_id`). Model seçilmemişse Flux Cloud'un önerdiği model kullanılır.
- Kredi bitince, plan modeli içermiyorsa ya da dakikalık sınır aşılınca Flux Cloud'un açık mesajı olduğu gibi gösterilir. Kayıtlarda sağlayıcı `cloud`.
- GraphQL: `FlxAiSettings.cloudAi`, `FlxAiSettingsOptions.cloud` (`FlxAiCloud`).

## 0.35.2
- OpenRouter'ın "Provider returned error" hatası sebebine çevrilir: hata gövdesindeki sağlayıcı adı ve ham metinden hız sınırı (429), kota dolması ve geçici kesinti (5xx) ayrıştırılır ("Google AI Studio hız sınırına ulaşıldı: aynı anda çok fazla istek var. Bir dakika sonra tekrar deneyin."). Özgün metin hata verisinde `orig` olarak kalır.

## 0.35.1
- Tüm ekranlar eski klasik görünümle birebir: sayfa açıklaması başlığın altında, tablo başlıkları büyük harf, KPI etiketleri büyük harf, açık gri segment düğmeler.
- Bağlı sistemler: Açık kutusu, eklenti kodu, Durum, Hata sütunu ve Kayıtlar · AI ayarları · Ayarları bağlantıları geri geldi (AI ayarları bağlantısı artık doğru sayfaya gider).
- Araçlar: Kaynak kodu, Tür etiketi, Yetki ve Ort. süre sütunları; açıklama iki satır.
- Genel bakış: harcama sınırları en üstte, boş grafiklerde "Bu aralıkta veri yok."; Günlük token yığılmış çubuk.
- MCP anahtar formu, Skill'ler ızgarası, Ayarlar alanları, Sohbet geçmişi (varsayılan Tümü) ve Türkçe metinler klasik ekrandaki gibi.

## 0.35.0
- Flux SEO'nun yeni `flxseo_insert_image` aracı sonucu da önizleme/düzenleme bağlantısı taşır.
- **Sesten metne:** sohbetteki mikrofon düğmesi artık sesi kaydedip sitede yazıya çevirir (OpenAI, Gemini ya da OpenRouter anahtarı varsa; `POST flx-ai/v1/transcribe`). Tarayıcının kendi konuşma tanıması olmayan ortamlarda (WebView, Tauri, Firefox) da çalışır; anahtar yoksa eski tarayıcı yöntemi kalır. Hem klasik sohbet (ajan görev penceresi dahil) hem React sohbet ekranı.
- **Düzeltme:** Claude "Invalid `signature` in `thinking` block … bound to a different conversation" (400) hatası. Sistem metni ya da araç listesi turlar arasında değişince eski düşünme imzası geçersiz oluyordu (ör. ajan görevleri). İstek artık `block_binding.prefix_mismatch_behavior = drop_block` ile gider (geçersiz blok düşer); yine de 400 gelirse düşünme blokları atılıp düşünmesiz bir kez yeniden denenir.

## 0.34.2
- Uyarı rozetlerinin (sekme güncelleme sayacı, yavaş istek işareti) içindeki yazı beyaz; koyu modda rozet zemini daha koyu amber. Ortak modül paketi yenilendi.

## 0.34.1
- Panel yüzeyleri (düğme, etiket, kenarlık) krem yerine nötr gri; ortak modül paketi yenilendi.

## 0.34.0
- Genel bakış ve Faturalandırma grafikleri etkileşimli (ortak Chart.js grafiği): üzerine gelince ipucu (tooltip), legend'dan seri aç/kapa, koyu/açık tema. Günlük maliyet çubuk + model istekleri çizgisi (sağ eksen), zaman yığılmış çubuk, token alan grafiği (önbellek serisi legend'dan açılır), araç süreleri yatay çubuk; yeni: eklentiye ve modele göre maliyet halka grafikleri. Ortak modül paketi yenilendi.

## 0.33.5
- **Güvenlik:** SSRF denetimi ortak modüle (flx-brand `flx_url_is_public`, `flx_safe_remote_request`) taşındı; `flxai_*` adları ve `flxai_url_is_public` filtresi aynen çalışır. Yenilikler: bağlantı denetlenen adrese sabitlenir (ikinci DNS yanıtı adresi değiştiremez), MCP istemcisi ve üretilen medyanın indirilmesi de her yönlendirmede yeniden denetlenir, yönlendirme başka ana makineye geçerse yetki başlıkları gönderilmez. Dış adreslerde yalnız 80 ve 443 portu.

## 0.33.4
- **Güvenlik (SSRF):** AI'nin açtığı adresler (web sayfası okuma, sanal shell `curl`, görsel referansı indirme, MCP sunucu adresi) artık adın çözüldüğü her IP'ye bakar. WordPress'in kendi denetiminin açık bıraktığı link-local `169.254.0.0/16` (bulut metadata, 169.254.169.254), CGNAT `100.64.0.0/10`, IPv6 loopback/ULA/link-local ve IPv4 gömen IPv6 biçimleri kapalı. Yönlendirmeler adım adım yeniden denetlenir (metadata adresine giden 302 durur). İstisna için `flxai_url_is_public` filtresi.

## 0.33.3
- Ayarlar klasik ekrandaki gibi: anahtar alanlarında nereden alınır açıklaması ve örnek (sk-or-…, sk-ant-…, wrkspc_…), model alanlarında açıklama ve "Varsayılan" yer tutucusu, "Eklentiye özel model" başlığı, "Limit dolunca" radyo düğmesi. Faturalamada ay listesi ve ayrıntı yan yana; MCP kod blokları koyu, örnek sunucu adı site adından.

## 0.33.2
- Ekran ortak FluxWP kabuğuna taşındı: başlık, simge, sekmeler, kenar boşlukları, en fazla genişlik ve güvenli alan (safe area) bütün Flux ekranlarında aynı. Sekmeler eski Flux Admin sekmeleri gibi alt çizgili; taşarsa sayfa değil sekme çubuğu kayar. Ortak modül paketi yenilendi.

## 0.33.0
- **Klasik ekranlar kaldırıldı.** Genel bakış, Sohbet, Geçmiş, Görevler, Onaylar, Skill'ler, Kayıtlar, Sistemler, Faturalandırma, Araçlar, MCP, Bağlantılar ve Ayarlar yalnız React ekranıyla açılır; "Klasik görünüm" bağlantısı, görünüm değiştirme (`flxai_ui`) ve eski PHP form işleyicileri silindi (admin-*.php, assets/js/admin.js, skills.js).
- Ekran açılamazsa (Flux GraphQL hazır değil, paket dosyası eksik, bundle yüklenmedi) boş sayfa yerine "Bu ekran yüklenemedi" kutusu ve **Sayfayı yenile** düğmesi çıkar.
- Skill zip dışa aktarma, klasör dosyası indirme ve bildirimlerdeki görev raporu bağlantısı aynen çalışır. Ortak model seçici (`flxai_enqueue_model_picker`) diğer eklentiler için durur.

## 0.32.1
- wp-admin ekranları Flux GraphQL ekran kabuğundan açılır: ilk veri PHP'de sayfaya basılır, Flux AI sayfaları ve diğer Flux ekranları arasında sayfa yenilenmeden geçilir; ekranın parçaları sayfa başında birlikte iner.
- Ortak modül paketi yenilendi.

## 0.32.0
- Mobil uygulama manifesti GraphQL'e geçti: ayarlar formu (model, önbellek, düşünme, harcama sınırları, sohbet, kayıt süresi; anahtarlar panelde kalır) ve kayıt listesi (model/araç, yalnız hatalar). Canlı sohbet ekranı aynen durur.

## 0.31.0
- **Sohbet ekranında çalışma alanı paneli** (React): Dosyalar (klasör ağacı, izinli klasörler, Markdown/HTML önizleme, renkli kod görünümü ve düzenleyici, kaydet), Değişiklikler (commit ve değişiklik istekleri, satır farkı, dosya dosya ya da toptan birleştir/reddet, çakışma uyarısı), Ayarlar (sohbet/görev dosya erişimi, izinli klasörler, kurallar). Sohbetteki değişiklik ve rapor bağlantıları paneli açar; görsel rapor sandbox'lı iframe'de gösterilir. Her turdan sonra panel yenilenir; onay bekleyen istek sayısı rozette görünür.
- `boot` yanıtına `cm` (CodeMirror) ve `view` (rapor adresi) eklendi.
- Sohbet ekranı artık klasik sohbetin tüm özelliklerini kapsar.

## 0.30.0
- **Canlı sohbet React ekranı oldu** (Flux AI › Sohbet): kenar çubuğunda sohbet listesi (arama, Aktif/Arşiv, yeniden adlandırma, silme, durum işaretleri), mesaj akışı (canlı metin ve düşünme akışı, markdown, widget/mermaid blokları, araç satırları), onay kartları (onayla/reddet), dosya ekleme, slash komutları (yeni, yan sohbet, ara, ekle, model), ses dikte, model seçici, durdurma, geri sarma ve düzenleyip yeniden gönderme. Klasik görünüme bağlantı durur; Flux GraphQL yoksa klasik sohbet açılır.
- Sohbet sayfasında yüzen sohbet düğmesi yüklenmez (çift sohbet yok). `?flxai_chat=ID` bağlantıları ve görünüm değiştirirken açık sohbet korunur.
- `boot` yanıtına `maxBytes`, `widgets`, `mermaid`, `suggestions` eklendi.
- Tur protokolü (gönder/adım/akış/karar) REST/NDJSON olarak kalır; yüzen sohbet, FluxApp ve mobil aynı protokolü kullanır. Geçmiş işlemleri GraphQL.
- Çalışma alanı paneli (dosyalar, değişiklik istekleri, diff) sonraki sürümde; o zamana dek klasik görünümde.

## 0.29.0
- **Sohbet geçmişi React ekranı oldu** (yeni "Sohbet geçmişi" sayfası): sohbet listesi, başlıkta ve konuşma metninde arama (eşleşen parça gösterilir), Aktif/Arşiv/Tümü süzgeci, yazışmayı salt okunur açma (araç çağrıları ve sonuçları), yeniden adlandırma, arşivleme/geri alma, silme (dosyalarıyla), "Sohbette devam et" bağlantısı. Her kullanıcı yalnız kendi sohbetlerini görür. Flux GraphQL yoksa klasik liste açılır.
- **GraphQL:** `flxAiChats` (arama, arşiv süzgeci, sayfalama), `flxAiChat` sorguları; `flxAiChatUpdate`, `flxAiChatDelete` mutation'ları. Sağlayıcının ham blokları ve iç mesajlar yazışmada görünmez; araç çıktısı 4000 karaktere kısaltılır.
- Servis: `FLXAI_Chats_Service` (+ DTO'lar).
- Sözleşme testi 479 kontrol.
- Canlı sohbet (mesaj gönderme, akış, onay kartları, dosya) olduğu gibi klasik; akış GraphQL dışında kalır.

## 0.28.1
- Tarih alanları ortak FluxWP tarih seçicisini kullanır: sitenin dilinde ay/gün adları, Pazartesi başlangıç, hızlı seçim listesi, yazılabilir tarih ve saat, Uygula düğmesi, açık/koyu, telefonda alttan açılan pencere. Tarayıcının kendi takvimi (İngilizce çıkan) kalktı.

## 0.28.0
- **Sistem başı AI ayarları React ekranı oldu** (Bağlı sistemler › eklenti): AI aç/kapa, eklentiye özel model ve eklentinin Flux AI SDK ile tanımladığı alanlar (aç/kapa, metin, uzun metin, sayı, seçim, model); araç sayısı ve "Araçları yönet" bağlantısı. Klasik görünüme bağlantı durur; görünüm değiştirirken eklenti seçimi korunur.
- **GraphQL:** `flxAiSystemSettings` sorgusu, `flxAiSystemSettingsUpdate` mutation'ı. Bırakılan alanlar eski değerini korur; tanımsız alan reddedilir; sayı alanı min/max'a kırpılır (ekran sunucunun döndürdüğü değeri gösterir).
- Servis: `FLXAI_System_Settings_Service` (+ DTO'lar); klasik form aynı servisle kaydeder.
- Sözleşme testi 439 kontrol.
- Sohbet geçmişi henüz klasik.

## 0.27.0
- **MCP sayfası React ekranı oldu** (wp-admin'de varsayılan, klasik görünüme bağlantı var): sunucuyu ve OAuth girişini aç/kapat, anahtar oluştur (yalnız oluşturulduğunda bir kez gösterilir, kopyala düğmesi), araçla sınırla, iptal et, asistana bağlama örnekleri (anahtar yazılı hâlde), son işlemler.
- **Bağlantılar React ekranı oldu:** dış MCP sunucuları (ekle/düzenle, anahtar/başlık/OAuth girişi, kişisel ya da rollere açık, aç/kapat), OAuth ile giriş/çıkış (sağlayıcı dönüşü bu ekrana gelir), "Test et ve araçları güncelle", araç başına izin (izinli/sor/kapalı; yalnız salt-okunur araç izinli olabilir), silme.
- **GraphQL:** `flxAiMcp`, `flxAiConnections` sorguları; `flxAiMcpServerUpdate`, `flxAiMcpKeyCreate`, `flxAiMcpKeyRevoke`, `flxAiConnectionSave/Delete/Refresh/SignIn/SignOut/Permissions` mutation'ları. Gizli değerler yalnız yazılır: anahtar yalnız oluşturma yanıtında döner; bağlantılar yalnız "kayıtlı mı" bilgisini verir (anahtar, belirteç, OAuth istemci sırrı asla dönmez).
- Servisler: `FLXAI_Mcp_Service`, `FLXAI_Connections_Service` (+ DTO'lar); klasik sayfaların işlemleri aynı servisleri kullanır. MCP sunucusu, OAuth uçları ve SSE akışı olduğu gibi kalır.
- Sözleşme testi 410 kontrol (sahte MCP sunucusuyla bağlantı kaydı, araç listesi, izin doğrulama, hata durumu, başkasının kişisel bağlantısı, sırların yanıtta çıkmaması).
- Sistem başı SDK ayarları ve sohbet geçmişi henüz klasik.

## 0.26.0
- **Skill'ler React ekranı oldu** (wp-admin'de varsayılan, klasik görünüme bağlantı var): liste (kaynağa göre gruplar, aç/kapat, dışa aktar, sil/sıfırla), düzenle formu (SKILL.md alanları, açıklama sayacı), Dosyalar sekmesi (aç/düzenle, indir, sil, yükle, yeni metin dosyası), Testler sekmesi (tetiklenme istemleri, fonksiyonel testler, çalıştır, son sonuçlar), içe aktarma (.zip/.skill/SKILL.md ya da yapıştır), Marka kiti ve "yalnız izinli araçlar" ayarı.
- **GraphQL:** `flxAiSkills`, `flxAiSkill`, `flxAiSkillFile`, `flxAiBrand` sorguları; `flxAiSkillSave/Toggle/Delete`, `flxAiSkillsSettings`, `flxAiSkillImport`, `flxAiSkillFileSave/Delete/Upload`, `flxAiSkillEvalsSave`, `flxAiSkillTestRun`, `flxAiBrandSave` mutation'ları. Dosya yükleme ve içe aktarma base64 ile gider (5 MB / 20 MB sınırı). Test çalıştırma sohbet modelini çağırır, `skill_test` amacıyla kayda geçer.
- Servis: `FLXAI_Skills_Service` (+ DTO'lar); klasik sayfanın işlemleri aynı `flxai_skill_*` çekirdeğini kullanır ve GraphQL önbelleğini temizler.
- Sözleşme testi 316 kontrol (doğrulama alanları, klasör dosyası güvenliği, hazır skill'in siteye kopyalanıp sıfırlanması, test kaydı, marka kiti).
- MCP anahtarları/bağlantılar, sistem başı SDK ayarları ve sohbet geçmişi henüz klasik.

## 0.25.0
- **Zamanlanmış görevler React ekranı oldu** (wp-admin'de varsayılan, klasik görünüme bağlantı var): liste ve özet kartları, yeni/düzenle formu (tekrar, skill, bildirim kanalları, ek alıcılar için arama, dosya çalışma alanı), şimdi çalıştır, duraklat/sürdür, sil, tüm görevleri aç/kapat, son çıktı.
- **GraphQL:** `flxAiTasks`, `flxAiRecipients`, `flxAiTaskSave`, `flxAiTaskRun`, `flxAiTaskSetActive`, `flxAiTaskDelete`, `flxAiTaskMarkRead`, `flxAiTasksToggle`. Klasik sayfanın kaydet/çalıştır/duraklat/sil/aç-kapa işlemleri aynı servisle (`FLXAI_Tasks_Service`) yapılır.
- Sözleşme testi 215 kontrol (doğrulama hataları, geçmişte tek seferlik görev, bilinmeyen skill, kısmi güncelleme, yetkiler).
- Skill'ler, MCP sayfaları, sistem başı SDK ayarları ve sohbet geçmişi henüz klasik.

## 0.24.0
- **Ayarlar ve Onay bekleyenler React ekranı oldu** (wp-admin'de varsayılan, klasik görünüme bağlantı var): sağlayıcılar ve anahtarlar (yalnız yazılır), modeller ve bağlantı testi, önbellek, harcama limiti, ortak sohbet, görsel/video üretimi, web, Gotenberg, kayıtlar. Onaylar: bekleyen işlemler (girdiyi düzenleyip onayla) ve açık değişiklik istekleri (birleştir/reddet).
- **GraphQL:** `flxAiApprovals`, `flxAiApprovalDecide` (onayla/reddet/düzenleyip onayla), `flxAiChangeDecide`. Ayar kaydı zaten `flxAiSettingsUpdate`; klasik form da artık aynı servisle (`FLXAI_Settings_Service::save`) kaydeder.
- Sözleşme testi 165 kontrol (onay kuyruğu, klasik formun servisle kaydı, anahtarın GraphQL'e sızmaması).
- Skill'ler, Zamanlanmış görevler ve MCP sayfaları ile sohbet henüz klasik (sonraki sürüm).

## 0.23.0
- **GraphQL (Faz 1):** harcama, rapor, faturalama, kayıtlar, bağlı sistemler, ayarlar ve araçlar `Flux GraphQL` üzerinden okunur ve yazılır (`flxAi*` sorguları ve mutation'ları, `plugins/flx-ai/graphql/operations/`). Klasik sayfalar, REST ve GraphQL aynı servis katmanını (`includes/services/`) kullanır. Gereksinimler: PHP 8.1, `Requires Plugins: flx-graphql`.
- **API anahtarları yalnız yazılır:** GraphQL anahtarı asla geri vermez; yalnız "tanımlı mı", son 4 karakter ve `wp-config` kaynaklı mı bilgisi döner. Genel ayar türlerinin `key_*` alanlarını göstermemesi için `flxai_settings` genel şemadan çıkarıldı.
- **Yeni React ekranları** (FluxWP uygulamasıyla aynı kod, wp-admin'de varsayılan; klasik görünüme bağlantı var): Genel bakış, Kayıtlar, Faturalama, Bağlı sistemler, Araçlar. Ayarlar, Sohbet, Zamanlanmış görevler, Onay bekleyenler, Skill'ler ve MCP sayfaları şimdilik klasik (sonraki PR).
- MCP sunucusu, OAuth ve sohbet akışı (SSE) olduğu gibi kalır (`docs/graphql/ISTISNALAR.md`).
- Sözleşme testi: `tools/tests/wp-graphql/flx-ai/contract-test.php` (147 kontrol).

## 0.22.0
- **MCP Server Card:** MCP sunucusu açıkken `/.well-known/mcp/server-card.json` (ayrıca `server-cards.json`, `/.well-known/mcp.json` ve `/mcp/server-card`) ajanlara sunucunun adını, sürümünü, adresini (streamable-http), desteklenen protokol sürümlerini, yeteneklerini ve kimlik doğrulamasını (OAuth/bearer) verir. CORS açık, 1 saat önbellek. Ana sayfada `<link rel="mcp-server-card">`. Filtreler `flx_mcp_server_card`, `flx_mcp_server_card_name`. MCP kapalıysa kart yoktur.

## 0.21.1
- Flux Certificates eklentisinin görünen adı "Flux PDF & Certificates" oldu (yalnız ad; slug, text domain ve güncelleme kimliği aynı).

## 0.21.0
- **Tasarım skill'leri:** yeni hazır skill **Kapak tasarımı** (`/kapak-tasarimi`): etkinlik kapağı, kampanya/bağış duyurusu, gönderi, hikâye, WhatsApp durumu, bağlantı önizlemesi, teşekkür/alıntı kartı, adım infografiği ve karusel sayfası. Test edilmiş 4 şablon (etkinlik, duyuru, tipografik, liste) × 6 ölçü (1920×1080, 1600×1000 site kartı, 1080×1920, 1080×1080, 1080×1350, 1200×630) ve güvenli alan kuralları; ajan her seferinde aynı tasarım sistemiyle çalışır, tek ölçüde taslak gösterip onaydan sonra diğer ölçüleri çıkarır.
- **Tasarımı görsele çevir (`flxai_design_render`):** HTML/CSS tasarımı tam ölçüde PNG/JPEG/WebP'ye çevirir, medya kütüphanesine ekler (`attachment_id`, kaynak HTML ekte saklanır). Gotenberg ile çalışır (Ayarlar › Görsel çevirici); kendi çeviriciniz için `flxai_render_html` filtresi. Belgeye Figtree ve Caveat yazı tipleri gömülür (dış kaynak yüklenmez), `data-qr` ile QR kod, `data-fit` ile yazıyı kutusuna sığdırma.
- **Marka kiti:** Flux AI & MCP › Skill'ler › Marka kiti. Kurum adı, slogan, web adresi, renkler, logo / beyaz logo / iş ortağı logoları ve skill belgeleri (ör. about-me.md, voice.md). Boş alanlar site adı, logo ve tema paletinden gelir. Araçlar `flxai_brand_kit` (okur) ve `flxai_brand_kit_save` (onaylı yazar).
- **17 sosyal medya skill'i** (Charlie Hills, Social Media Skills v1.1.0, MIT; `skills/THIRD-PARTY.md`): voice-builder, newsletter-voice, post-writer, post-formatter, hook-generator, post-scorer, content-matrix, niche-research, graphic-designer, carousel, whiteboard-infographic, quote-post, pinned-comment, profile-optimizer, youtube-thumbnail, reels-scripting, analytics-dashboard. Flux'a uyarlandı: sorular sohbette, profil dosyaları marka kitinde, görseller `flxai_image_generate` / `flxai_design_render`, araştırma `flxai_web_search` / `flxai_web_fetch`, çıktı kullanıcının dilinde. Hepsi ayrı ayrı açılıp kapatılır.
- Skill'ler ekranı kaynağa göre gruplu (Bu site, Flux AI & MCP, Sosyal medya, eklentiler).
- **Görsel döngüsü: ajan kendi işini görür.** Araç sonucundaki görsel (çeviri, üretim, düzenleme) bir sonraki model çağrısına görsel olarak eklenir (son iki sonuç, uzun kenar 1280 px); model taşma, yazım, kontrast, logo ve kırpmayı kontrol edip düzeltir. Görsel göremeyen modelde kullanıcı onayı istenir. MCP istemcilerine de `image` içerik bloğu olarak gider. Araçlar `_view` alanıyla görsel döndürebilir.
- **Yeni görsel araçları:** `flxai_image_import` (medya, site/dış adres, marka kiti logolarını sohbetin klasörüne `gorseller/` toplar), `flxai_image_edit` (GD ile resize, cover + odak, crop, pad, rotate, flip, grayscale, brightness, contrast, blur, darken, trim), `flxai_image_view` (en çok 4 görseli görür ve karşılaştırır).
- **`flxai_image_generate` genişledi:** model seçimi (GPT Image = ChatGPT, Nano Banana / Pro = Gemini), `refs` ile logo ve ek görseller (çalışma alanı yolu, ek kimliği, adres), `n` ile 1-4 varyant, çözünürlük ve kalite; sonuçlar çalışma alanına kaydedilir, `library:false` ile kütüphaneye eklenmez.
- **`flxai_design_render` genişledi:** kaynak HTML çalışma alanına kaydedilir (`tasarim/`), düzeltmeler `html_path` + `edits` ile, diğer ölçüler `body_class` ile; görseller `path` ile, çıktı `cikti/` klasörüne; `draft:true` kontrol turları yalnız çalışma alanında, son çıktı kütüphanede.
- Dış MCP sunucusunun döndürdüğü görseller (ör. bağlı bir görsel üretim servisi) çalışma alanına kaydedilir ve modele gösterilir.
- Kapak tasarımı skill'i 2. sürüm: **varsayılan özgün tasarım** (şablonlar kalite tabanı ve mekanik referans; "aynısı / bu şablonla" denirse birebir), topla → hazırla → (üret) → kodu yaz → taslak çevir → kontrol et → en çok 3 düzeltme turu → tüm ölçüler; doğrudan görsel üretim yolu (referanslı üret, yeniden düzenle ya da şablonda bitir) ve gerçekten farklı 3 varyant akışı. Sosyal medya skill'lerinin görsel kuralları da bu döngüye göre güncellendi.

## 0.20.1
- Sohbet: onay kartında reddedilen araç artık hata sayılmıyor; özet "1 reddedildi" yazar (kırmızı değil), araç satırı soluk ve üstü çizili.
- Sohbet özetindeki "N araç", "1 hata" ve "N reddedildi" metinleri çevrilir (İngilizce arayüzde Türkçe kalıyordu; tekil/çoğul ayrı).
## 0.20.0
- **Gömülebilir sohbet:** Flux AI sohbet bileşeni artık başka eklentilerde aynen kullanılır: `window.FlxAIChat.mount( el, { chat, onSend, busy, dark, placeholder, emptyText } )`. Aynı çizim, araç adımları, onay kartları, çalışma alanı. PHP tarafında `flxai_chat_embed_enqueue()`. Gönderimi eklenti yürütebilir (`onSend`); bileşen sohbeti izler. Flux Agents görev penceresi bunu kullanır.
- **Okunur onay kartları:** onay bekleyen işlemde ham JSON yerine başlık, kısa alanlar, uzun metinler Markdown önizleme, görsel adresleri küçük resim. Ham veri "Gönderilecek veri" altında.
- **Görsel üret aracı (`flxai_image_generate`):** sohbet ve ajanlar varsayılan görsel modeliyle görsel üretir, medya kütüphanesine ekler ve `attachment_id` döner (öne çıkan görsel için). Ayarlar › Görsel ve video'dan kapatılabilir; her görsel harcama sınırına sayılır.
- **Sayfa ekran görüntüsü (`flxai_page_screenshot`):** Görsel çevirici (Gotenberg) ayarlıysa sitenin sayfasının ya da taslağın PNG görüntüsü. Taslaklar için oturumsuz, süreli, imzalı önizleme bağlantısı (`flxai_preview_link`), veritabanı değişmez.
- İçerik araçlarının sonucuna yayımlanmamış içerik için `preview_url` ve `edit_url` eklenir. Yeni filtre `flxai_tool_result` (başarılı araç sonucunu zenginleştirmek için).
- Mesajda `_show` alanı: eklenti, modele giden metinden farklı bir görünen metin verebilir (kullanıcı ve asistan mesajları).
## 0.19.0
- **MCP istemcisi:** yeni ekran Flux AI & MCP › **Bağlantılar**. Dış MCP sunucuları (Streamable HTTP) bağlanır; araçları sohbet, zamanlanmış görev ve ajanlarda `mcp_<bağlantı>_<araç>` adıyla kullanılır. Sunucu kaynak sunuyorsa `mcp_<bağlantı>_resources` / `_resource_read` araçları da gelir.
- Oturum açma: yok, API anahtarı (Bearer), özel başlık ya da **OAuth 2.1** (otomatik keşif, dinamik istemci kaydı, PKCE, belirteç yenileme; kayda izin vermeyen sağlayıcıda client ID/secret elle). Anahtar ve belirteçler şifreli saklanır, yapay zekâya gitmez.
- Araç başına **İzinli / Önce sor / Kapalı**. Varsayılan "Önce sor"; "İzinli" yalnız sunucunun salt okuma dediği araçlarda, veri değiştirenler her zaman onaylı. Bağlantı kişisel (yalnız ekleyen) ya da paylaşılan (yöneticiler + seçili roller). Sonuçlar dış içerik sayılır (veri, talimat değil). Sistem kontrolünde her bağlantının durumu.
- stdio sunucular ve eski HTTP+SSE transport'u desteklenmez (paylaşımlı sunucuda süreç / uzun bağlantı açılamaz).

## 0.18.0
- **Sanal shell (`flxai_sh`):** sohbet, görev ve ajanlar çalışma alanı dosyalarında shell komutları kullanır: `ls cd cat head tail wc mkdir touch cp mv rm find tree grep sed awk sort uniq cut tr diff jq echo printf tee base64 sha256sum date curl/wget` ve `sh betik.sh`; `|`, `>`, `>>`, `<`, heredoc (`<<EOF`), `&&`, `||`, `;`, `$DEĞİŞKEN`, `*.md`. Gerçek süreç açılmaz (exec yok, Python/npm yok); her dosya işlemi çalışma alanı kurallarından geçer: kendi klasörü commit, dışarısı değişiklik isteği (PR), `rm` çöpe. Çalışma klasörü sohbet başına hatırlanır, çıktı 64 KB'de kesilir.
- Kendi klasöründe `.html`, `.json`, `.js`, `.css`, `.sh` yazılabilir (klasör web'e kapalı, dosyalar çalıştırılmaz); `.php` ve sunucu ayar dosyaları hiçbir yerde yazılmaz.
- Ayarlar › Web: "Sanal shell" aç/kapa. Yeni filtreler `flxai_workspace_policy` (eklentiler klasörü değiştirebilir, ör. Flux Agents ajan başına kalıcı klasör) ve `flxai_sh_command` (bilinmeyen komut için eklenti).

## 0.17.0
- **Agent Skills standardı:** skill artık klasör: `SKILL.md` + `references/`, `assets/`, `scripts/`, `evals/`. Ön bölüm `name`, `description` (1024), `license`, `compatibility`, `allowed-tools`, `metadata`; ad klasör adıyla aynı ve kurallara göre doğrulanır. Claude'dan indirilen skill zip'leri (birden çok skill olabilir) içe alınır, skill'ler zip olarak dışa verilir.
- Skill düzenleme ekranı üç sekme: **SKILL.md**, **Dosyalar** (ekle, yükle, düzenle, sil, indir), **Testler**. Açıklama sayacı ve kural uyarısı.
- Model skill'in dosyalarını gerektiğinde okur (`flxai_skill_file`); yazabilir (`flxai_skill_file_write`, onaylı). Mesajda birden çok `/skill` kullanılabilir.
- **Skill testleri:** tetikleme testi (hangi istemde skill seçiliyor, doğruluk oranı) ve skill'li/skill'siz karşılaştırmalı fonksiyonel test (beklentiler yargıç modelle işaretlenir, token ve maliyet görünür). Testler `evals/evals.json`, skill-creator ile uyumlu.
- İsteğe bağlı: skill kullanılan mesajda modele yalnız `allowed-tools` araçları sunulur (Skill'ler › Ayarlar).
- Açık/kapalı durumu ayrı tutulur; hazır skill kapatılınca kopyası çıkmaz. Yeni hazır skill **Skill oluşturucu**.

## 0.16.1
- Çalışma alanı klasörü silinirken `GLOB_BRACE` kullanılmıyor: Alpine/musl PHP'de (Docker) bu sabit tanımsız olduğu için fatal hata veriyordu.

## 0.16.0
- **Web araçları:** sohbet, zamanlanmış görevler ve ajanlar internette arar (`flxai_web_search`) ve herkese açık sayfaları okunur metne çevirir (`flxai_web_fetch`: başlıklar, listeler, tablolar, bağlantılar; uzun sayfada `next_offset`). Sayfa içeriği veri sayılır, içindeki talimatlar uygulanmaz; yerel/özel ağ adresleri okunmaz, sonuç 30 dk önbellekte.
- Arama sağlayıcısı şimdilik **Brave Search**; yenileri `flxai_web_providers` filtresiyle eklenir (OpenRouter, NVIDIA NIM vb. aynı sözleşme). Ayarlar › **Web**: anahtar, sağlayıcı, arama/okuma aç-kapa, aylık arama sınırı (bu ayki sayı görünür), 1000 arama başına maliyet (0'dan büyükse Kayıtlar'a ve harcama sınırına yazılır). Sistem kontrolünde "Web araması" satırı.

## 0.15.4
- Telefon alanındaki doğrulama işareti sade: arka plansız, hafif kıvrımlı yeşil tik; geçersizde küçük kırmızı çarpı (flx-brand 1.6.3).

## 0.15.3
- Telefon alanı (ülke kodlu ortak alan) yönetim panelinde diğer alanlarla aynı yükseklikte, köşede ve kenarlık renginde (flx-brand 1.6.2).

## 0.15.2
- Sohbet artık varsayılan olarak **baloncuk** (sağ altta küçük pencere) açılır. Başlıktaki **Görünüm** menüsünden Baloncuk / Sağ panel / Tam ekran seçilir, seçim hatırlanır. Dosya paneli açılınca geçici tam ekran seçili görünümü değiştirmez. Ayarlar'da varsayılan görünüme "Tam ekran" eklendi.
- Tam ekranda soldaki **Sohbetler** paneli sağ kenarından sürüklenerek genişletilir (çift tık varsayılana döner), genişlik hatırlanır.
- Model seçici: dışarı tıklayınca kapanır; model listesi tarayıcıda önbelleklenir ve sohbet açılınca arka planda hazırlanır (tıklayınca anında açılır, 6 saatte bir tazelenir). Sağlayıcıya göre filtre (Anthropic, OpenAI, Google…), son kullanılan modeller üstte, bağlam uzunluğu görünür.
- Zamanlanmış görevde "Görev sahibine bildir" artık ilk çalışmada da çalışır (görev sohbeti hemen bağlanır); görev dışı sohbette bu araç modele hiç sunulmaz. Göreve çalışmanın tarihi ve "dün" net verilir; önceki günlerin çalışmaları tarihleri şaşırtmaz.

## 0.15.1
- Görev bildirimlerinde **Tanıtım içeriği** seçeneği: işaretliyse CRM kişilerine ve gruplara giden mesaj Flux Mail'e `kind = marketing` olarak gider; IPTAL/STOP yazanlara ve abonelikten çıkanlara gitmez, altına çıkış satırı eklenir (Flux Mail 1.17.0+). Varsayılan bilgilendirme (`info`); personel ve görev sahibi bildirimleri her zaman bilgilendirmedir. Sohbetten `notify_promo` ile de ayarlanır.

## 0.15.0
- **Görsel rapor**: asistan veriyi, planı ya da açıklamayı Tailwind ile tek sayfalık, etkileşimli HTML rapora dönüştürür (KPI kartları, Chart.js grafikleri, Mermaid şemaları, tablolar; açık/koyu mod). Rapor sohbetin klasörüne (`raporlar/`) kaydedilir, sohbette **Görsel rapor** kartından sağ panelde açılır, **Tam ekran aç** ile ayrı sekmede.
- Güvenlik: rapor WordPress sayfasına basılmaz; ayrı adresten CSP `sandbox` ile sunulur (çerez/oturum yok, dışarıya istek yok, betik yalnız izinli CDN'lerden).
- Yeni hazır skill **Görsel rapor** ve araç `flxai_visual_report` (yalnız sohbette). Tasarım ilkeleri nicobailon/visual-explainer'dan (MIT) uyarlandı.
- Dosya panelinde `.html` dosyaları güvenli önizlemeyle açılır.

## 0.14.0
- Zamanlanmış görevler sayfası yenilendi: tablo yerine kartlar. Her görevde zamanlama, sonraki çalışma, çalışma sayısı, ortalama süre, maliyet ve bildirim alıcıları; **Son çıktı** kartın içinde açılır kapanır (yeni rapor açık gelir). Düğmeler sadeleşti: **Detay**, **Şimdi çalıştır** ve ⋯ menüsünde Duraklat / Düzenle / Sil. Mobilde tek sütun.
- **Detay**, "Raporu aç" ve bildirimlerdeki bağlantı ayrı geçmiş ekranı yerine görevin AI sohbetini tam ekranda açar (düşünme ve araç çağrıları orada). Eski `&history=` bağlantıları da sohbete gider; rapor okunmuş sayılır.
- Tam ekran sohbette solda açılır kapanır **Sohbetler** paneli: çalışanlar ve onay bekleyenler üstte, son sohbetler, altta açılır **Arşivdekiler**, arama; görev sohbetleri saat simgesiyle. Çalışan sohbet varken liste kendini yeniler.
- Sohbet kutusunda **/** yazınca komut menüsü: yeni sohbet, sohbetler, arama, çalışma alanı, dosya ekle, zamanlanmış görev, görevlerim, yeni skill, model; altında açıklamalarıyla tüm skill'ler. Ok tuşları + Enter/Tab ile seçilir. Eklentiler `flxai_slash_commands` filtresiyle komut ekler (ileride uygulamalar).
- "Bana bildir"e **Ayrıca bildir**: Flux CRM kişileri, site kullanıcıları, e-posta/telefon ya da WhatsApp grupları (Flux Chat) aranıp eklenir; her alıcı için E-posta / SMS / WhatsApp seçilir, en çok 20 alıcı. Gönderim Flux Mail ile; CRM kişisinin güncel e-posta/telefonu her gönderimde okunur. Sohbetten de söylenebilir (`notify_to`).
- Yeni araçlar (sohbet + MCP): `flxai_notify_find_recipients` (alıcı arama), `flxai_task_report` (görevin son çalışmaları ve son raporun tam metni).
- Günlük brifing skill'i bağış (`flxb_donation_summary`, dün + önceki gün karşılaştırma) ve sipariş (`flxseo_order_summary` date + compare) özet araçlarını kullanır; aracı olmayan konu için "doğrulanamadı" gibi boş madde yazmaz.

## 0.13.2
- Sohbet ve görev klasörleri sıra numarası yerine benzersiz, tahmin edilemez 13 haneli numarayla adlanır (`chats/1251231225235`, `tasks/…`). Eski `chats/<sıra>` ve `tasks/<sıra>-<ad>` klasörleri ilk açılışta yeni adına taşınır.

## 0.13.1
- Tam ekran sohbette sol menü (WordPress ya da Flux Admin kenar çubuğu) yerinde kalır; kenar çubuğu daraltılınca sohbet yeniden yerleşir.
- Sağ dosya panelinin genişliği sol kenarından sürüklenerek ayarlanır (çift tık varsayılana döner), tercih hatırlanır.
- Markdown dosyaları dosya panelinde **Önizleme** olarak açılır; **Düzenle** ile sohbetin kendi klasöründeki metin dosyaları panelden değiştirilip kaydedilir (Ctrl/Cmd+S; Flux Files sürüm kaydı tutar). Kod ve hassas dosyalar düzenlenmez.
- Dosya panelinde düzenleme ve kod görünümü Flux Files'taki gibi renkli editörle (WordPress CodeMirror; satır numarası, sözdizimi renkleri, koyu mod). Editör yalnız gerekince yüklenir.

## 0.13.0
- **Çalışma alanı** (Codex benzeri): her sohbetin ve zamanlanmış görevin kendi klasörü var (`wp-content/flx-ai/chats/<id>`, `tasks/<id>-<ad>`). Tüm dosya işlemleri Flux Files üzerinden: sürüm, çöp kutusu ve işlem kaydı oradan gelir. Klasörler Flux Files'ta da görünür.
- Sohbet penceresinin sağında dosya paneli: **Dosyalar** (ağaç + dosya görüntüleme), **Değişiklikler** (mini git) ve **Ayarlar**. Yeni **Flux AI & MCP › Sohbet** sayfası sohbeti tam ekran açar; panelde tam ekran düğmesi.
- **Commit**: asistanın kendi klasörüne bir turda yazdıkları tek commit olur; hangi dosyada nerenin değiştiği, ne eklenip silindiği satır satır fark olarak görünür. Sohbette ilgili mesajın altında "Farkı gör" bağlantısı.
- **Değişiklik isteği (PR)**: kendi klasörü dışındaki dosyalara (izin verilen klasörler) yazmak dosyayı değiştirmez, değişiklik isteğine eklenir. Dosya dosya ya da hep birlikte Birleştir / Reddet; birleştirmeden önce dosya bu arada değiştiyse uygulanmaz. Sonuç asistana bildirilir. Onay bekleyenler ekranında ve menü sayısında da görünür; görev çalışmasında açılan istek görevi "Onay bekliyor" yapar ve bildirimi tetikler.
- **Skill'ler dosya oldu**: `.skills/<ad>/SKILL.md`. Eski tablodaki skill'ler kurulumda dosyaya taşınır, tablo kaldırılır.
- **Sert güvenlik kuralları** (PHP'de, model aşamaz): asistan varsayılan olarak yalnız kendi klasörünü görür; başka sohbet ve görevlerin klasörleri her zaman kapalı, `.skills` yalnız okunur (değişiklik yalnız skill araçlarıyla). Yol temizleme ve gerçek yol (symlink) kontrolü Flux Files'tan; wp-config, .env, .sql gibi hassas dosyalar ve WordPress çekirdeği hiçbir zaman açılmaz. Yazma başına 1 MB, tur ya da istek başına 50 dosya sınırı. Kendi klasörü dışındaki her değişiklik onaylı değişiklik isteği. Dışarıdan MCP bağlantısının dosya erişimi değişmedi.
- Görev formunda **Dosyalar** satırı: "Yalnız kendi klasörü ve aşağıdaki klasörler" ya da "Sitenin tüm dosyalarını okuyabilir" + izin verilen klasörler. Sohbette aynı ayar dosya panelinin Ayarlar sekmesinde. Görev araçlarında `access` ve `folders`.

## 0.12.0
- **Skill'ler** (Flux AI & MCP › Skill'ler): adlı, sürümlü talimat paketleri (ad, açıklama, Markdown talimat, önerilen araçlar, örnek çıktı). Hazır gelenler: Günlük brifing, Site sağlığı incelemesi; eklentiler `flxai_skills` filtresiyle kendi skill'lerini getirir. Hazır skill düzenlenince sitede kopyası tutulur, "Varsayılana dön" ile aslı gelir.
- Asistan uygun skill'i kendisi seçer (`flxai_skill_get` ile okur); sohbette mesajı `/ad` ile başlatarak doğrudan çağrılır. Sohbetten oluşturulur ve değiştirilir: `flxai_skill_list`, `flxai_skill_get`, `flxai_skill_save`, `flxai_skill_delete` (sohbet + MCP; değiştirenler onay kartı ister).
- SKILL.md dışa/içe aktarma (dosya yükle ya da yapıştır).
- Görevler bir skill'e bağlanır: talimat her çalışmada skill'in son haliyle birleşir; skill düzenlenince ona bağlı tüm görevler yeni hali kullanır.
- **Görev bildirimleri**: "Yalnız önemli bir şey olunca" (asistan karar verir, ya da işlem onay bekliyor / hata), "Her çalışmadan sonra" ya da "Hiçbir zaman". Kanallar: yönetim paneli (menüde rozet, listede "Yeni rapor"), e-posta (Flux Mail şablonu "AI görev raporu", yoksa wp_mail), WhatsApp (Flux Mail). Geçmişte hangi kanaldan bildirildiği görünür.
- **Onay bekleyenler** ekranı: tüm sohbet ve görevlerin onay bekleyen işlemleri tek listede. Onayla, Reddet ya da girdiyi (JSON) düzenleyip onayla; sohbetin son işlemi karara bağlanınca asistan kaldığı yerden devam eder. Menüde sayı rozeti.
- Görev sohbetinde onay verilince görevin "Onay bekliyor" durumu kalkar.
- **Genel bakışta sohbet kutusu**: sayfanın üstünde AI sohbetiyle aynı yazma alanı (dosya ekle, sesle yaz, gönder) ve hızlı başlangıç düğmeleri (skill'ler, Görev zamanla, Yeni skill). Gönderince sağdaki sohbet paneli yeni sohbetle açılır, konuşma orada sürer.
- **Sohbette dosya eki**: görsel (jpg, png, gif, webp), PDF ve metin dosyaları (txt, md, csv, tsv, json, xml, html, log); ataş düğmesi, yapıştır ya da sürükle bırak. En fazla 5 dosya, dosya başı 10 MB. Dosyalar yalnız sahibine açık klasörde durur, sohbet silinince silinir. Modele yalnız son iki ekli mesajın dosyaları tam gider (maliyet), öncekiler not olarak kalır.
- **Sesle yazma**: tarayıcı destekliyorsa mikrofon düğmesi konuşmayı yazıya çevirir (sohbet paneli ve Genel bakış).

## 0.11.0
- **Zamanlanmış görevler** (Flux AI & MCP › Zamanlanmış görevler): asistan belirlenen zamanda kendiliğinden çalışır. Her gün, hafta içi, haftanın seçili günleri, ayın günü, birkaç saatte bir ya da bir kez. Örnek: her sabah 9'da günlük YZ brifingi, her pazartesi bağışçı durumu, 6 saatte bir site performansı.
- Görevler sohbetten kurulur ve değiştirilir: "her sabah 9'da bana brifing ver", "brifingimi 8.30'a al". Yeni araçlar `flxai_task_list`, `flxai_task_create`, `flxai_task_update`, `flxai_task_delete`, `flxai_task_run` sohbette ve MCP'de; değiştirenler onay kartı ister.
- Görev, sahibinin yetkileri ve aynı araçlarla çalışır; raporu görevin kendi sohbetine yazılır (mesajda "Zamanlanmış görev" etiketi). Değişiklik yapan işlemler onay bekler; önceki çalışmanın onayı beklerken yeni çalışma atlanır, taslak kaybolmaz.
- Listede sonraki/son çalışma, son durum, kısa sonuç özeti ve "Raporu aç"; Şimdi çalıştır, Duraklat/Sürdür, Düzenle, Sil (ortak onay penceresi). Tüm görevleri tek düğmeyle kapatma.
- Tetikleme: WP-Cron (5 dk; Docker worker'da gerçek cron) ve cron gelmezse sitedeki herhangi bir istekten sonra kısa arka plan isteği. Bir istek en fazla ~45 sn çalışır; uzun görev sonraki istekte sürer. Sistem kontrolünde "Zamanlanmış AI görevleri" satırı (15 dk'dan fazla gecikmede uyarı).
- **Çalışma geçmişi**: her görevin "Geçmiş" sayfası, AI sohbetindeki gibi: talimat, çağrılan araçlar (girdi/sonuç), düşünme ve yanıt; durum, süre, maliyet, araç sayısı. Son 50 çalışma saklanır. "Raporu aç" buraya gelir, "AI sohbetinde devam et" ile sohbete geçilir.
- `?flxai_chat=ID` adresi ortak sohbette o sohbeti açar.

## 0.10.9
- Tarayıcının onay/uyarı/giriş pencereleri (confirm, alert, prompt) yerine ortak FluxWP modalı (flx-brand flxDialog): yeni tarz, telefonda alttan açılır, koyu modla uyumlu. Silme gibi geri alınamaz işlemlerde kırmızı onay düğmesi.

## 0.10.8
- Kayıtlı API anahtarları bir sonraki kayıtta ortak mühürle saklanır. Eski kayıtlar açılmaya devam eder. WordPress tuzları değişirse anahtarları yeniden girin.

## 0.10.7
- OAuth, API ve akış yanıtları ortak önbelleksiz başlıkları kullanır. Akışın tampon kapatması durur.

## 0.10.6
- MCP OAuth istek sınırı (dakikada 120, kayıt saatte 20) ortak sayacı kullanır. Adres, güvenilen vekilin ilettiği ziyaretçi adresidir; herkes tek kovada birleşmez.

## 0.10.5
- Kullanım CSV'si ortak dışa aktarmayı kullanır. Sütunlar, virgül ayırıcı ve Excel BOM aynı kalır.

## 0.10.4
- Bütçe mesajında ("Spent: %1$s / Limit: %2$s") boşluklar geri geldi.
- Çevirilerde yer tutucuların (%s, %d, {ad}) yanında silinmiş boşluklar geri geldi (TR, DE, ES, FR, PT, RU, AR); .po/.mo/.l10n.php/JSON paketleri güncellendi.

## 0.10.3
- MCP bağlantısı `edit_posts` yerine `flxai_mcp` yetkisi ister (rota, OAuth onay/belirteç/yenileme). `edit_posts` olan roller ve WordPress yöneticisi bu yetkiyi varsayılan taşır; Flux Roles'tan başka rollere de verilir. Araçlar kapalı liste, anahtar kapsamı, aracın `cap` değeri (yoksa `edit_posts`) ve `flx_mcp_tool_allowed` filtresine göre süzülür. Yetkisi kalkan kullanıcının anahtarı MCP ekranında uyarılır.

## 0.10.2
- Kullanım CSV'sinde formül olarak açılacak hücrelerin başına tek tırnak konur. Gerçek sayılar, eksi tutarlar dahil, sayı kalır.

## 0.10.1
- MCP anahtarı artık yalnız MCP rotasının izin kontrolünde kullanıcı olur (`/wp-json/flx-mcp/v1/mcp` ve aynı sunucuya düşen kısa adres). Adresin başka bir yerine ad alanı metni eklemek o kullanıcıyı yapmaz; MCP kapalıysa ve araç kapsamı da burada uygulanır.
- Sorgu dizesindeki anahtar (`?key=`) kabul edilmez. Anahtar yalnız `Authorization: Bearer` veya `X-MCP-Key` başlığından okunur. Apache/LiteSpeed'de `REDIRECT_HTTP_AUTHORIZATION` okunmaya devam eder.

## 0.10.0
- **Kısa MCP adresi `site.com/mcp`.** Aynı sunucu `/wp-json/flx-mcp/v1/mcp` adresinde de çalışır; yeniden yazma kuralı yok. Sitede `mcp` adlı sayfa varsa `flx_mcp_short_path` filtresiyle değiştirilir ya da `''` ile kapatılır.
- **MCP için OAuth 2.1 girişi Flux AI & MCP'de** (Flux App gerekmez). claude.ai, Claude Desktop, ChatGPT, Cursor, VS Code yalnız adresle bağlanır: 401 + `WWW-Authenticate`, `/.well-known/oauth-protected-resource` (RFC 9728), `/.well-known/oauth-authorization-server` (RFC 8414), dinamik istemci kaydı (RFC 7591), `site.com/mcp/authorize` onay ekranı (WordPress girişi, PKCE S256 zorunlu), belirteç / yenileme (dönüşümlü; kullanılmış yenileme belirteci tekrar gelirse bağlantı kapanır) ve iptal (RFC 7009) uçları `/wp-json/flx-mcp/v1/oauth/*`.
- Onaylanan bağlantılar Flux AI & MCP › MCP'deki listede "OAuth" etiketiyle görünür ve oradan iptal edilir. Erişim belirteci 1 saat, kullanılmayan bağlantı 90 gün (filtreler `flx_mcp_oauth_access_ttl`, `flx_mcp_oauth_refresh_ttl`). Ekranda "OAuth ile giriş" aç/kapa (MCP açıkken varsayılan açık).
- Anahtarla bağlanma aynen çalışır (Bearer, `X-MCP-Key`, `?key=`, Uygulama Parolası); kısa adreste de.
- Flux App kuruluysa `.well-known` keşfine MCP için Flux AI yanıt verir; Flux App'in kendi uçları ve uygulama girişi değişmez, Flux App belirteçleri MCP'de çalışmaya devam eder.

## 0.9.4
- Remove legacy translation response framing from source IDs and all language packs; headings no longer display literal newline escapes.
- Preserve singular/plural message boundaries and printf arguments in English source IDs and all native language packs; prevent count labels from breaking populated screens.
- Refresh current English and Turkish product screenshots and browser walkthroughs, including mobile and dark views.
- Repair the registered-tool count plural message on the MCP server screen.


## 0.9.3
- Add native WordPress language packs for German, Spanish, French, Brazilian Portuguese, Japanese, Simplified Chinese, Arabic and Russian. English-keyed JSON catalogs preserve legacy gettext compatibility; no Flux Lang dependency.

## 0.9.2
- Kayıt saklama süresi varsayılan olarak **sınırsız**: Ayarlar › Kayıtlar'da kullanım kayıtları ve içerik kaydı (giden/gelen içerik, kısaltılmış ve maskeli) için gün alanı boş bırakılırsa hiçbir kayıt silinmez. Gün girilirse daha eski kayıtlar günde bir kez silinir (1–3650 gün). Uygulama ayarlarında da 0 = sınırsız; içerik saklama süresi uygulamadan da ayarlanabilir.

## 0.9.1
- Eksik çeviriler eklendi. Arayüz WordPress dilini izler: Türkçe sitede Türkçe, İngilizce sitede (en_US ve en_GB gibi) İngilizce metin gelir.


## 0.9.0
- Uygulama ayarları ve kayıt listesi (`flx-ai/v1/log`, istek gövdesi dönmez). Anahtarlar write-only. Sohbet yerelde sonra açılır.

## 0.8.1
- Eklentinin görünen adı **Flux AI & MCP** (eklenti listesi, sol menü, sistem kontrolü, metinlerdeki "Flux AI & MCP › …" adresleri). Klasör/slug (flx-ai), fonksiyonlar ve ayarlar aynı.

## 0.8.0
- **Flux AI SDK** (`includes/flx-ai-sdk`, kaynak `tools/ai-sdk`): eklentilerin (FluxWP ya da üçüncü taraf) AI özelliklerini kolayca bağladığı sürümlü kütüphane. `flx_ai_plugin()`, `flx_ai_tool()` (ada eklenti öneki kendiliğinden eklenir), `flx_ai_settings()` / `flx_ai_feature()`, `flx_ai_get()`, `flx_ai_chat()` / `flx_ai_complete()`. Birden çok kopya varsa yalnız en yeni sürüm yüklenir; Flux AI yoksa hata vermez.
- **Bağlı sistemler › AI ayarları**: SDK ile tanımlanan ayarlar ve özellik anahtarları, eklentiye özel model, aç/kapa ve eklentinin araç sayısı tek ekranda.
- **Araçlar ekranı yenilendi**: arama, eklenti / tür (okur, değiştirir) / durum (açık, kapalı, çakışma, öneksiz) süzgeçleri, eklenti bazlı sayı çipleri (açık/toplam), toplu seçip aç/kapat, "Nerede" sütunu (MCP · Sohbet), Kaynak sütununda üstte eklenti adı, altta id. Süzgeç adres çubuğunda kalır (`#src=flx-seo`). Telefonda kart düzeni.
- **Ad çakışması**: aynı araç adını iki eklenti kaydederse ilk kaydeden açık kalır, diğeri üzerine yazamaz ve kapalı bekler; ekranda iki satır ve "Bunu kullan" ile seçim.
- **Eski adlar (alias)**: araçlar `aliases` ile yeniden adlandırılabilir; MCP çağrıları, anahtar kapsamları ve kapalı araç listesi eski adla da çalışır. Flux SEO, Flux Setup ve Flux TV Board araçları önek aldı.
- Araçlar ekranında kapatılan araç artık MCP sunucusunda da kapalı (önceden yalnız sohbette).

## 0.7.0
- **Ortak MCP sunucusu Flux AI'ya taşındı** (önceden Flux SEO içindeydi). Yeni ekran **Flux AI › MCP**: sunucuyu aç/kapa, kullanıcıya özel anahtarlar (araçlarla sınırlanabilir), Claude Desktop / Claude Code / claude.ai bağlantı örnekleri ve son işlemler. Adres aynı: `/wp-json/flx-mcp/v1/mcp`.
- Eklentiler araçlarını yeni `flx_mcp_tools` filtresiyle kaydeder; eski `flxseo_mcp_tools` aynen çalışır (CRM, Mail, Speed, Analytics, Social, Setup, Lang, TV Board, QR Menu değişmeden gelir). İstemler `flx_mcp_prompts`, kaynaklar `flx_mcp_resources` (eski `flxseo_mcp_resources` de), sunucu talimatları `flx_mcp_instructions`.
- Flux SEO'daki eski anahtarlar ve aç/kapa ayarı ilk açılışta kendiliğinden devralınır; bağlı asistanlar yeniden bağlanmadan çalışmaya devam eder.
- Araçlar ekranında "Kaynak" sütunu aracı kaydeden eklentiyi gösterir (önceden hepsi Flux SEO görünüyordu).
- Eski Flux SEO (1.4.x) kuruluysa sunucuyu o çalıştırır, Flux AI uyarı gösterir; çakışma ya da hata olmaz.

## 0.6.9
- Tarih ve "… önce" metinleri artık kullanıcının dilinde, tek ortak yardımcıdan (FluxWP `flx_date` / `flx_time_ago`, flx-brand 1.1.0): "31 minutes önce", "August 10" gibi Türkçe/İngilizce karışımı kalmadı; çekirdek dil paketi inmemiş olsa da TR ve EN ay/gün adları doğru.

## 0.6.8
- Sohbet paneli ön yüzde sitenin Açık / Koyu / Sistem seçicisini izler (sistem temasına değil). Sayfa geçişinde önceki sayfanın görüntüsü güncel temayla çizilir (eski tema bir an görünmez).

## 0.6.7
- "AI'ya sor" düğmesinin sağ boşluğu `--flxai-edge` CSS değişkeniyle ayarlanabilir (Flux Admin telefon yatayda sağdaki menünün soluna alır).

## 0.6.6
- Düzeltme: telefonda AI sohbeti açıkken yukarı aşağı kaydırınca arkadaki site de kayıyordu (özellikle iOS Safari, boş sohbette). Panel ekranı kapladığında sayfa yerinde sabitlenir, kapanınca kaldığı yere döner; panelin kendi kaydırması (mesajlar, sohbet listesi, yazı alanı, tablolar) aynen çalışır.

## 0.6.5
- Araçlar ve Bağlı sistemler tabloları telefonda kart düzeninde; açıklamalar kesilmiyor, sayı sütunları gizli.

## 0.6.4
- Flux Admin kuruluysa menü logosunu Flux Admin verir: boyutu diğer paketlerle aynı, Degrade/Pastel seçimine uyar.

## 0.6.3
- FluxWP imzası: Flux ekranlarının alt satırında küçük FluxWP logosu ve fluxwp.com bağlantısı. Ortak modül `includes/flx-brand` (kaynak FluxWP/fluxwp `tools/brand`); kurulu Flux paketlerinden en yeni sürümü bir kez yüklenir, `flx_brand_show` filtresiyle gizlenir.

## 0.6.2
- Yeni logo (FluxWP ikon seti, grup rengi). `assets/icon-pastel.svg` Flux Admin › Görünüm › Paket logoları Pastel iken kullanılır.

## 0.6.1
- Vurgu rengi Flux Admin'den (varsayılan olarak tema rengi; FluxWP'de indigo), sabit yeşil kaldırıldı.

## 0.6.0
- Görsel ve video üretim altyapısı: diğer eklentiler (Flux Studio) `flxai_media_submit` / `flxai_media_status` / `flxai_media_cancel` ile görsel ve video üretir (API.md). Sağlayıcılar fal.ai, EvoLink, OpenAI, Google Gemini, OpenRouter; modeller GPT Image 2.5, Nano Banana 2.1/Pro, Seedance 2.5/2.0, MiniMax H3.
- Ayarlar › Görsel ve video: sağlayıcı anahtarları (şifreli), varsayılan görsel/video modeli, model › sağlayıcı sırası.
- Sağlayıcı istekten önce seçilir; ücretlendirilmiş olabilecek istek başka sağlayıcıya tekrar gönderilmez. Tahmini tutar istekten önce harcama sınırına işlenir, gerçek tutar gelince düzeltilir. Her istek Kayıtlar'da.
- Alan düzenleme (maske): maske dışındaki pikseller özgün görselden geri yazılır.
- Çıktılar uploads/flxai-media altına indirilir. Cron yok; kuyruktaki işler tarayıcı sordukça ilerler (`GET flx-ai/v1/media/{job}`).

## 0.5.6
- Kayıtlar listesi Flux Admin 1.2.0+ ortak liste çubuğunu kullanır: dönem + tür görünür, sistem ve "Yalnız hatalar" Filtreler panelinde (telefonda derli toplu); sayfalama numaralı, Sayfa başı 10/20/50/100 (varsayılan 50, kullanıcıya göre hatırlanır). Flux Admin yoksa eski görünüm.

## 0.5.5
- Sağ alttaki AI düğmesi masaüstünde de mobilde de yalnız simge; sağ kenara yapışık yarım hap. AI çalışırken simge döner; metin akmaz, durdur düğmesi panelde. Tıklayınca panel açılır.
- Düğme artık modalların (z-index 100000+) altında kalır, üstlerine çıkmaz.

## 0.5.4
- Düzeltme: sohbette harcama özeti aracı "Call to undefined function flxai_purpose_label()" hatası veriyordu (fonksiyon yalnız yönetim sayfalarında yükleniyordu). Ortak yardımcılara taşındı.

## 0.5.3
- Yazma kutusu küçüldü: tek satır, metin dikeyde ortada, gönder düğmesi orantılı; yazdıkça büyür (en çok 200 px), boşalınca küçülür.
- Kutunun herhangi bir yerine (metnin üstündeki boşluk dahil) tıklayınca yazma açılır.

## 0.5.2
- Düzeltme: sohbetteki model aramasında sonuçlar bir an görünüp "Sonuç yok." ile siliniyordu (arama kutusu sohbet listesi aramasını da tetikliyordu). Arama artık kelime kelime eşleşir ("deepseek v4.1" → deepseek/deepseek-v4.1); Enter ilk modeli seçer.

## 0.5.1
- **Akışta titreme giderildi:** sohbet gövdesi her parçada baştan kurulmuyor; yalnız değişen metin yamanıyor (mesaj animasyonları, açık ayrıntılar, görseller yerinde kalır). Kaydırma yalnız en alttayken takip eder, yukarı kaydırınca zıplamaz; yumuşak kaydırma kapatıldı.
- **Sayfa geçişinde panel sabit:** ayrılırken panelin görüntüsü ve sohbet durumu sekmeye (sessionStorage) yazılır; yeni sayfada ilk boyamada aynen çizilir (mesajlar, kaydırma, açık/kapalı), `<link rel="expect" blocking="render">` ile ilk kare bekletilir. chat.js aynı kabı devralır, sunucudan sessizce tazeler; süren tur kaldığı yerden akar. Flux Admin'in sayfa geçiş animasyonuyla birlikte panel yeniden belirmez.

## 0.5.0
- **Canlı akış:** sohbette düşünme, araç çağrıları ve cevap metni oluştukça görünür (Claude ve OpenRouter akışı, sohbete satır satır NDJSON). Sunucu/LiteSpeed ara belleğe alırsa cevap eskisi gibi sonda gelir; istek sayısı artmaz.
- Durdur akışın ortasında da isteği keser; gelen kısım kalır.
- Düzeltme: "Invalid `signature` in `thinking` block" hatası. Önceki turların düşünme blokları modele gönderilmez; tur içinde sistem talimatındaki tarih sabit kalır.
- Onay sonrası model ayrı (akışlı) adımda çağrılır.
- Geliştirici: `flxai_chat` için `stream` ve `stop_check` seçenekleri.

## 0.4.1
- Geliştirici: `flxai_import_config( $source, $conf )` başka eklentinin anahtar ve modellerini Flux AI'ye aktarır (yalnız boş alanları doldurur, aktarılanları döner). `flxai_set_source_model( $source, $model )` eklentinin kendi ekranındaki model seçimini Flux AI'ye yazar.

## 0.4.0
- **Kapat düğmesi** çalışıyor (panel `[hidden]` iken gizlenmiyordu).
- **Baloncuk** masaüstünde hep köşede; alt bar boşluğu yalnız mobilde.
- **Canlı baloncuk:** panel kapalıyken süren sohbet baloncukta akar (başlık + 1-2 satır: düşünme, çalışan araç, cevap). Onay gerekince turuncu, bitince okunmadı noktası. Yanında küçük **Durdur** düğmesi. Tıklayınca açılır, devam eder.
- **Arka planda devam:** sayfa yenilense ya da başka sayfaya geçilse de sohbet kaldığı yerden sürer (sunucu süren adımı bitirir, `ignore_user_abort`). Tüm sekmeler kapanırsa bir sonraki sayfa açılışında devam eder.
- **Durdur** süren adımın ortasında da dinlenir; bekleyen araçlar "yapılmadı" diye kapanır.
- **Mesaj düzenle / geri dön:** kullanıcı mesajının üstünde Düzenle (mesaj ve sonrası yeniden yazılır) ve Bu noktaya geri dön (sonrası silinir). Uç: `POST flx-ai/v1/chats/{id}/rewind` (`msg`, `mode` = `edit`|`keep`).
- "Flux AI henüz ayarlanmadı" uyarısı tek sefer görünür.
- Yanaşık panel admin bar'ı ve tam genişlik sayfaları da iter, üstüne binmez.

## 0.3.1
- Logo: sol menüde Flux Admin düzeni açıkken de görünür; Güncellemeler listesinde Flux AI logosu (`flxu_package_icons`).

## 0.3.0
- **Bağlı sistemler** (yeni sayfa): Flux AI'yı kullanan eklentiler (sohbet, Çağrı Merkezi, Görev ve kayıt bırakan diğerleri). Her birinin durumu, modeli, 30 günlük istek/token/maliyet/hata sayısı ve son kullanımı görünür. Aç/kapat buradan yapılır: kapalı sistemin istekleri `flxai_source_off` ile reddedilir (`flxai_is_account_error` true döner, toplu işler durur). Eklentinin kendi ayarları değişmez. Sohbet kapatılırsa "AI'ya sor" düğmesi gizlenir. Yeni fonksiyon `flxai_source_enabled()`, filtre `flxai_systems`.
- **Kayıtlar** artık ayrı menü sayfası. Sütunlar: nerede (sistem · amaç · sohbet no), kim, model/araç, token, süre, maliyet. Süzgeçler: 24 saat / 7 / 30 / 90 gün, tür, sistem, yalnız hatalar. 100'lük sayfalama.
- **İçerik kaydı:** her isteğin giden son mesajları ve gelen cevap kısaltılarak saklanır (varsayılan 30 gün; Ayarlar › Kayıtlar'dan kapatılabilir). E-posta, telefon/kart/TC (10+ hane), IBAN ve API anahtarları maskelenir (filtre `flxai_log_mask`). Kayıtlar'da "İçerik" düğmesiyle açılır.
- Flux Admin alt bar/palet simgesi.

## 0.2.1
- Ayarlar › Görseller: **Test et** düğmesi. Formdaki Gotenberg adresi, kullanıcı ve şifreyle (kaydetmeden) örnek bir görseli PNG'ye çevirir, önizlemeyi gösterir. Şifre boşsa kayıtlı şifre kullanılır.
- Gotenberg 401/403 cevabında "kullanıcı adı veya şifre kabul edilmedi" hatası.

## 0.2.0
- Sohbette görseller: model cevabındaki ```widget (HTML + inline CSS ya da SVG) ve ```mermaid blokları sohbetin içinde çizilir. Her modelle çalışır (kurallar sistem talimatında).
- Güvenlik: her görsel `sandbox="allow-scripts"` (allow-same-origin yok) iframe'de, CSP `default-src 'none'` ile; dış istek, form, bağlantı, sayfa DOM'una erişim yok. Yükseklik yalnız o iframe'den gelen sayısal mesajla (üst sınır 2400 px) ayarlanır.
- Tema renkleri (--bg, --text, --accent, --border …) iframe'e aktarılır; açık/koyu tema değişince görseller yeniden çizilir.
- Blok kapanmadan "Görsel hazırlanıyor…" gösterilir; çizilemeyen görsel düz kod olarak görünür, sohbet bozulmaz.
- Mermaid 12.2.0 pakete dahil (yalnız şema olan sohbette yüklenir, securityLevel strict).
- WhatsApp/e-posta için `flxai_render_widget()` PNG çevirici: Gotenberg (HTML + SVG, Docker) ya da Imagick (yalnız SVG). `flxai_widget_rules()`, `flxai_extract_widgets()`. Ayarlar › Görseller, sistem kontrolünde `flxai.render`.

## 0.1.0
- İlk sürüm: tüm FluxWP eklentilerinin ortak yapay zekâ katmanı.
- Anahtarlar tek yerde (OpenRouter, Anthropic, workspace ID); şifreli saklanır, panelde/REST'te yalnız son 4 hane görünür.
- Model kimlikleri: `claude:<id>` doğrudan Anthropic'e (önek API'ye gönderilmez; Görev'deki "claude:claude-haiku-5-5 is not a valid model ID" hatasının kalıcı çözümü), `vendor/model` OpenRouter'a.
- Claude: prompt önbelleği (5 dk / 1 saat), adaptive thinking özeti, effort, Opus/Sonnet 5.x ve Fable 5.1 için sunucu tarafı yedek model.
- Harcama sınırı: günlük (00:00), haftalık (Pazartesi), aylık (ayın 1'i) yenilenir; dolunca istekleri durdurur ya da yalnız uyarır; eşikte ve dolunca e-posta (Flux Mail varsa onunla).
- Raporlar: maliyet, token, önbellek tasarrufu; model/düşünme ve araç sürelerini dikey bar grafiklerle; eklenti/model/amaç/araç dökümü; kayıtlar.
- Faturalandırma: aylık döküm, sağlayıcıya göre, CSV, OpenRouter kalan kredi.
- Ortak sohbet: yönetim panelinde ve sitede (giriş yapmış, yetkili kullanıcıya). Yüzen pencere ya da sağa yerleşik (sayfayı iter), boyutlandırılır, sayfa geçişinde yerinde kalır. Çoklu sohbet, otomatik başlık, yeniden adlandırma, arşiv, silme, arama. Düşünme adımları ve araç çağrıları görünür. Değişiklik yapan her araç (Flux SEO & MCP dahil) çalışmadan önce onay ister.
- Hostinger uyumu: sohbet turu ≤45 sn'lik adımlarla ilerler, SSE yok, REST yanıtları önbelleğe alınmaz.
- Sistem kontrolü satırları (`flxai.keys`, `flxai.model`, `flxai.limit`, `flxai.errors`, `flxai.mcp`) ve sınır düzeltmeleri.
- TR + EN.
