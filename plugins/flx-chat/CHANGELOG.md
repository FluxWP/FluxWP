# Changelog

## 3.5.0

- Numarası bilinmeyen kişinin bağış makbuzu da, sertifikalarıyla birlikte bağışın açıldığı sohbete PDF olarak gider (Flux Payment 3.1.0 ve Flux Donate 3.4.0 ile, makbuz açıksa).

## 3.4.0

- **Önce ödeyip sonra isim veren kişi için kayıt otomatik açılır.** Kişi bağış kaydı olmadan dekont gönderirse asistan IBAN'ı yeniden göndermez; isimleri alır, uygun bağışı açar ve dekontu o kayda ekler. Kayıt "Dekont onayı bekliyor" olarak düşer; siz onaylayınca sertifikalar gider. Ödenen tutar bağıştan fazla ya da eksikse asistan kişiye sorar, fark ekibe not edilir.
- **Yazı olarak yapıştırılan dekont tanınır.** Banka uygulamasından kopyalanan FAST / EFT / havale metninden işlem no, tutar ("YALNIZ BinTL" gibi yazıyla da), alıcı ve IBAN okunur; tekrar kullanılan ya da başka hesaba yapılan ödeme yine uyarı verir.
- **Numarası gizli kişi otomatik eşleşir.** Kişi numarasını yazınca WhatsApp'a sorulur; numara gerçekten bu kişininse sohbet numarasına bağlanır, eski sohbeti varsa birleşir. Başkasının numarasını yazan eşleşmez ve o kişinin bilgisini göremez. Flux WhatsApp API 0.2.1 gerekir.
- Numarası bilinmeyen kişinin sertifikaları, ödeme onaylanınca bağışın açıldığı sohbete PDF ve bağlantıyla gönderilir.
- Sohbetler birleşince seçilen bağış, açılan kayıt ve dekont bilgisi kaybolmaz.

## 3.3.0

- **Kişi sertifikasını yeniden isteyince asistan PDF'i ve bağlantıyı birlikte gönderir.** Birden çok kişi adına yapılan bağışta "hepsini gönder" derse her ismin sertifikası gider; önceden yalnız ilk sertifikayı buluyordu. PDF için Flux Certificates 3.3.0 gerekir, yoksa bağlantı gider.

## 3.2.1

- Sohbetten güncellenen bağışın eski ödeme linki kişiyi güncel bağışa götürür (Flux Donate 3.2.0 ile).

## 3.2.0

- **Sohbet ⋮ menüsü yeniden tam.** Yeni ekrana geçişte kaybolanlar geri geldi: Asistan kullanımı (günlük sınırı sıfırla), Kişi hafızası (ekle, düzenle, sil, şimdi özetle), Hatırlatıcılar (durdur, yeniden başlat, sil), Kara liste, Sohbeti dışa aktar, Sohbet geçmişini temizle.
- Sohbet listesinin ⋮ menüsünde tüm hatırlatıcılar, kara liste, yapay zekâ asistanı ve otomatik yanıtlar için kısayollar var.

## 3.1.0

- **Ödenmemiş bağış sohbetten güncellenir.** Kişi kayıt açıldıktan sonra "6. kişiyi de ekle", "8 fidan olsun" derse asistan önceki isimleri koruyup yeni özeti hazırlar; onaylanınca eski ödenmemiş kayıt iptal olur, yeni ödeme linki gider. İki ödenecek kayıt açık kalmaz. Dekontu gelmiş ya da ödenmiş kayıt değiştirilmez, eklenen kısım için ayrı kayıt açılır.
- Kişinin sohbette verdiği ve onayladığı e-posta ödenmemiş siparişe de yazılır. Kartla ödemede "mail boş" hatası alan kişi e-postasını yazınca aynı hatayı almaya devam ediyordu.

## 3.0.0

- Sürüm numarası 3.0.0 oldu: bütün FluxWP eklentileri artık aynı numaradan devam ediyor. Ayarlar ve veriler aynen kalır.
- Çeviriler erken yüklenmez; WordPress hata günlüğüne her istekte yazılan uyarı kalktı.
- Eklentinin dosyaları her istekte değil, yalnız gerektiğinde yüklenir; panel ve site daha az bellek kullanır.

## 1.94.0

- **Sohbet, Yapay zekâ asistanı, Ayarlar ve Raporlar yeni görünümde.** Düğmeler, alanlar, sekmeler, pencereler ve menüler diğer Flux ekranlarıyla aynı; açık ve koyu temada, telefonda da düzgün durur. Baloncuklar, sohbet zemini ve yeşil tonlar aynı kaldı.
- Mesaj menüsüne **Yanıtla, tepki ver, herkesten sil ve dekont kontrolü** geri geldi; hızlı ekrana geçişte kaybolmuştu.
- Pencereler klavyeyle kullanılır: Esc kapatır, odak açan düğmeye döner. Kaydedilmemiş belge ya da senaryo kapatılırken sorulan sorunun düğmeleri artık tıklanır.
- Telefonda asistan özetinin başlığı ve senaryo penceresi ekrana sığar; Kaydet düğmesi uzun formlarda altta görünür kalır.
- Sohbet ekranının stil dosyası yarıya indi.

## 1.93.0

- **Yapay zekâ asistanı, Ayarlar ve Raporlar hızlı ekrana geçti.** Çağrı Merkezi menüsündeki dört sayfa arasında geçişte sayfa artık yeniden yüklenmez; sekmeler anında açılır. Adresler, yetkiler ve eski bağlantılar aynı kaldı.
- Ayarlar: sekme değiştirince yazdıklarınız kaybolmaz, değişiklik varken kaydet çubuğu altta sabit durur ve kaydetmeden ayrılırken uyarır. API anahtarları ekrana hiç gelmez; webhook adresi yalnız "Göster" düğmesiyle görünür.
- Raporlar: önizleme kaydetmeden, yazdığınız hâliyle çıkar. "Şimdi herkese gönder" parça parça gider ve ilerlemeyi gösterir; 25 kişi sınırı kalktı.
- Sohbet ekranında soluk yazılar, kişi baş harfleri ve klavye odağı açık ve koyu temada rahat okunur.
- Asistan: test sohbeti, AI ile düzenleme, benchmark, hafıza ve arka plan sekmeleri telefonda da kullanılır. Canlı bilgiler 10 saniyede bir yenilenir, tarayıcı sekmesi gizliyken durur.
- Sohbetler ekranı açıkken arka plan işleri (hafıza özeti, hatırlatıcı) GraphQL üzerinden de dürtülür; önceden yalnız REST istekleri dürtüyordu.
- Sayfalar daha az iş yükler: ayarlar tek sorguda okunur, eklentinin dosyaları her açılışta yeniden taranmaz, ekranın verisi yalnız gereken GraphQL şemasıyla hazırlanır (Flux GraphQL 0.10.0 ile).
- Asistanın WhatsApp'tan gönderdiği görseller, Excel cevapları ve okuduğu ekler yeniden çalışıyor: geçici dosya hazırlanırken hata oluşabiliyordu.

## 1.91.3

- Tarayıcıya gönderilen statik dosyalar artık ortak /assets/ dizininde içerik değişene kadar sabit kalan adlarla yayımlanır. Eski dosya adreslerini kullanan sayfa ve CDN önbelleklerini güncellemeden sonra temizleyin.

## 1.91.2

- Gelen kutusu ve sohbet listesi, süresi dolan doğrulama kodunu diğer açık panel istekleriyle birlikte yeniler.

## 1.91.1

- Boş mesaj kutusundaki gereksiz kaydırma çubukları giderildi. Uzun mesajlar için alan genişliğe göre büyüyor ve 160 pikselden sonra dikey kaydırma açılıyor.
- Hazır yanıtların çerçeveleri belirginleştirildi, açık ve koyu temanın sohbet desenleri geri getirildi. Yükleme simgesi ortalandı ve gün başlıklarının üst üste binmesi önlendi.

## 1.91.0

- Çağrı Merkezi sohbet ekranında ReUI form bileşenleri, durum rozetleri ve sağdan açılan iletişim ayrıntıları kullanılmaya başlandı.

## 1.90.1
- **Güncelleme sırasında ekran çökmez** (Ahmet): site bakımdayken (eklenti güncellemesi) GraphQL'in 503 cevabı artık veri sanılmıyor; ekran "Bu ekran yüklenemedi" diye komple düşmüyor. Okuma ~2,5 dakika kendiliğinden tekrar denenir; bu sırada ekranın üstünde "Site şu an yanıt vermiyor, yeniden deneniyor…" çubuğu görünür, ekran kullanılabilir kalır. Denemeler biterse çubukta "Tekrar dene" düğmesi olur ve arka planda 20 sn'de bir denenmeye devam eder.
- Bir ekran yine de hata verirse "Tekrar dene" ile sayfayı yenilemeden yeniden açılır; site bakımdan çıkınca kendiliğinden geri gelir.

## 1.90.0
- Receipts (dekont) now live in Flux Payment. The duplicate check, the registration of every incoming receipt (WhatsApp, site), the `receipt_check` assistant tool, the bot studio duplicate warning and the receipt-AI record all call `flxpay_receipt_find` / `flxpay_receipt_register` (same sender + receipt number or same file, idempotent per message). Chat no longer answers the `flx_dekont_register` / `flx_dekont_seen` filters; Flux Payment does. Flux Payment is optional: without it a receipt is simply not recorded and no duplicate warning is shown.
- Chat writes nothing to its own `flxc_dekonts` table any more and has no migration of its own. Old rows stay where they are until Flux Migrate moves them to Payment on request. Merging chats and removing a connection's chats also update the receipts' chat/message links in Payment.

## 1.89.3
- WhatsApp assistant requests carry the chat as a `session` (Flux AI 0.38.4 turns it into a hashed OpenRouter `session_id`), so one conversation stays on one provider and the prompt cache is hit. With Flux AI 0.38.4 and Flux Cloud 0.4.7 the fixed prompt and tools are read from the cache on OpenRouter / Flux Cloud too.

## 1.89.2
- Assistant: a contact card sent on its own whose name matches the selected donation's "on behalf of" name ("Ömer Bey" ↔ Ömer Ali Bellikli) is that person's card. The assistant no longer asks "payer or reference?"; it calls set_order again with the card's name and number, and the new summary and confirmation go out. It asks only when it is unclear (no matching name, or a second card).
- Staff chats: the donor "Donation and payment" rules (set_order flow, about 3k characters) are no longer sent when the donor registration tools are hidden; one line points to staff_create_donation instead (benchmark 4, p11).
- Benchmark: the judge sees up to 900 characters of each tool result (was 360; an event address was cut) and knows that site links in the reply are the opened [[linkN]] placeholders. The sample paid donation uses a type that issues certificates; on a site where no type issues certificates (Qurban sites) certificate_resend expectations are not checked. cq criterion: addressing by name is not required in every message.
- Live context breakdown: every live assistant turn now measures what its input was made of (character counts only, no extra AI call). One "Context" line is stored in the turn's trace (Background jobs › trace, compressed, no new table) and added to the trace message.
- Conversation summaries: each new summary appears in the panel as a note in the chat (🧠 Conversation summary). The assistant does not see this note, and it is not sent to WhatsApp.
- Rolling memory: only the last 2 summaries go into the assistant's context; older ones are folded by the same summary call into one "eski konuşmalar" fact (at most 2 sentences). Summaries are now kept up to 40 per person (`flxc_mem_summary_keep`) instead of 3.
- Working style per person: the background summary also keeps a short "working style" for each person (at most 500 characters, `flxc_mem_profile_max`). For staff it covers priorities, frequent jobs, preferred report and answer format, and what they always give together; for donors, communication preference, usual type and payment habit. It goes at the top of the assistant's context on every reply. Required confirmations (record, cancel, payment, proxy) are never skipped because of it. A change shows in the panel as a 🧭 note. It can be deleted with forget ("çalışma tarzı").
- New assistant tool `search_history`: when a person refers to something said or sent before ("I told you", "I sent it last time") and it isn't in context, the assistant searches this person's old summaries, facts and messages by keyword (rough Turkish stemming) and gets at most 6 short snippets. It only searches this person's records.
- Assistant: a bare contact card before anyone is named ("1 kurban" → card → "nafile") is the "on behalf of" person, and also the payer when the chat has no full name yet. The assistant calls set_order with the card's name and number and the summary and confirmation go out, without "whose name?" (benchmark b10).
- Double reply fixed: a message that arrived while the assistant waited after a contact card was read in the same turn but answered again in a second turn ("Sorry, I didn't quite understand…"). The turn now marks every message it saw as answered.
- Writing rule: no self-correction in the reply ("… ah, I mean …"), one question, the same question is not repeated in a second message.
- Tokens: reminder tools and the long "Reminders" section go to the model only when needed: the person has an active reminder, or the last messages mention a later time or a reminder ("next month", "remind me", payday, holiday; the assistant's own offer counts too). Otherwise one short line remains (about 2k tokens less per request). `flxc_rem_lazy` false turns this off. reminder_set / reminder_cancel descriptions no longer repeat the section's rules.

## 1.89.1
- Benchmark cost estimate: uses only the last 3 results of each scenario (old runs with a longer prompt no longer inflate it) and the real/uncached cost ratio of earlier runs with the same model, so prompt caching and the provider's real price are counted.

## 1.89.0
- Context breakdown: under every assistant message in the test chat and benchmark, a "Context" button shows what the model input was made of (instructions, rules, known facts, staff, memory, tool definitions, chat history, tool results) as % and tokens, plus the largest instruction sections and tool definitions. It is also in the benchmark report (.md) and the downloaded JSON (`context`). Not measured on live chats.
- Currency: the assistant no longer asks for the currency. It gives prices in the language's default currency and, in other languages, adds one line offering the other currencies. Settings › AI › "Default currency by language" (`tr=TRY`, `en=USD`, `*=…`); empty = Turkish → TRY, other languages → site currency if not TRY, else USD. Filter `flxc_bot_lang_currency`.
- Assistant: when a person wants to donate and there are several types it sends the price list right away instead of offering it. A laughing emoji or gibberish is not a goodbye (no close_chat); "I'll think about it" leaves the door open.
- Staff assistant: donor tools (set_order, create_donation, cancel_donation, payment_link, give_proxy) are hidden when staff_create_donation is offered (`flxc_staff_hidden_donor_tools`); a donor tool call gets "use X instead". The first contact card is the payer, later ones are references, never asked. A repeated unconfirmed call keeps the confirmation gate, so the next turn's confirm works. Bulk cancel in one turn is refused.
- Order: a single beneficiary with no count gets all units.
- Benchmark: judge answers are no longer cut (larger limit, salvage of a cut JSON); rate limits are retried instead of pausing the run; duplicate built-in ids fixed (closing-group r1–r3/e1 → rk1–rk3/ek1); unedited built-in scenarios follow the current defaults on update; the test donor's name and phone reach the sandbox; donor outbox checks are skipped when donor messages go to staff. Scenario criteria updated (k5, g3, dk, ek1, i7, cb, cu, p7) and one added (k6, another currency).

## 1.88.1
- Assistant studio: when the site's Flux Cloud connection ended, the notice says so with a "Sign in again" link (Flux AI 0.38.3 `lost` state) instead of "No AI key or model has been entered".

## 1.88.0

- Same number, one chat: when a person writes to more than one WhatsApp account (Evolution, GOWA, OpenWA…), their messages appear in one chat. Every message keeps the account it came through. Existing duplicates merge in the background (Settings › General › "One chat per phone number", on by default). Groups and site chats are not merged.
- Reply account: by default the reply goes from the account the person last wrote to. With more than one account the composer shows a "From" row; an agent can pin another account or go back to automatic (`flxChatUpdate(replyConnection:)`, `FlxChat.replyConnectionId`).
- A disconnected account is not tried: if the reply account is archived, deleted, logged out or its instance answers 404, the reply goes from the latest connected account the person used, else the default connected account. When no account is connected the send fails at once with a clear message.
- Merge an account (Settings › Connections › line › "Merge this account"): "Merge into" moves its chats to another account (the same person's chats become one chat); "Add to general inbox" keeps them where they are. History stays; the account is no longer shown as a separate account, synced or sent from. "Merged accounts" lists them with "Show separately again".
- Deleting a Flux Mail WhatsApp connection without "Also delete this account's Flux Chat data" now adds the account to the general inbox instead of leaving it as a separate, broken account.
- Deleting an account's data keeps chats that also hold the same person's messages from another account (only that account's messages go).

## 1.87.3

- Disappearing messages now leave a note in the panel chat:
  - when the timer is turned on for a staff chat;
  - when anyone turns it on or off in WhatsApp (any chat, like WhatsApp's own notice);
  - when it is set back in a staff chat;
  - once per chat when the connection cannot set it in one-to-one chats (Evolution API, OpenWA, Cloud API).

## 1.87.2
- **"Kendi numaramıza yazılanlara cevap ver (test)" kutusu Ayarlar › Bağlantılar'da hattın altında** (Ahmet; Flux Mail'deki kutu 1.34.4'te kalktı). Varsayılan kapalı, hat başına; bağlantı kaydındaki `self_chat` alanı. `flxc_conn_self_chat` artık Flux Mail'e bağlı değil.
- **Düzeltme: kendine yazınca asistan hemen susuyordu** (Ahmet): asistanın kendi cevabının yankısı "telefondan yazılan mesaj" sayılıp asistanı bu sohbette susturuyordu. Kendine yazma testinde yankı artık hiç kaydedilmez ve asistanı susturmaz; köprünün giden mesajı bir de gelen kopya olarak yollaması da elenir (döngü koruması).

## 1.87.1
- Assistant studio: the "No AI key or model has been entered" notice no longer shows when a site is signed in to Flux Cloud (Flux AI 0.38.1 keeps the last good Flux Cloud answer when Flux Cloud does not reply). Flux Cloud cases get their own notice: credits run out (with a "Buy credits" link), AI turned off for the site in the account, Flux Cloud not reachable.

## 1.87.0

- Staff voice messages over the limit (Settings › Assistant › Longest voice message, default 60 seconds) are not listened to and the assistant is not called: a fixed warning is sent ("longer than N seconds, send a shorter one or write it") and a note is left in the chat. It applies when the staff member's latest message is the long voice message; others keep the old behaviour (the assistant says it could not listen).
- Voice messages on GOWA and OpenWA now carry their length (wa-bridge 0.7.0), so the limit also works there. Evolution and Flux WhatsApp API already reported it.
- Voice sending through GOWA works (wa-bridge 0.7.0 sends the real audio type instead of `application/octet-stream`).

## 1.86.0

- Disappearing messages in staff chats (Settings › Staff, default 24 hours; also 7 days or off):
  - Turned on only in one-to-one chats with staff numbers. Donor, partner and group chats are not touched.
  - Messages stay in the panel and disappear only from the WhatsApp app.
  - If a staff member turns it off or changes it, it is set back when WhatsApp reports the change.
  - Works with Flux WhatsApp API 0.2.0 and GOWA through wa-bridge 0.6.0 (`/chat/updateDisappearing`). Evolution API and OpenWA have no such setting for one-to-one chats; on a connection that lacks it, nothing is tried for a day.
- Staff can change the requested date of an opened record, paid ones included, with `staff_edit_record` `target_date` (summary first, then confirmation). Work items that are already done are not changed.
- Bench: p27 (change the requested date of a record).

## 1.85.0

- Staff safety checks run on the server, whatever the model says:
  - Duplicate records: a second unpaid record of the same type for the same donor, opened by the same staff member within 30 minutes, is refused from the database (also across group and direct chats). A short lock stops two records being opened at the same moment.
  - "Separate record" and "replaces #N" are now part of the confirmed summary. The summary shows them, and the model cannot add them at confirmation time.
  - Recording a proxy ("I took the proxy") now goes through the same confirmation gate as cancel and payment.
  - Contact names from another staff member's contacts are no longer shown or used. Only the staff member's own contacts are shown; managers see all. Another staff member's contact cannot be renamed.

## 1.84.0
Personel asistanı denetiminin kalan 3 maddesi (Ahmet).
- **Kaçan webhook mesajları geri alınır** (`includes/sync-gap.php`): sunucu yoğunken webhook düşerse mesaj panele de asistana da gelmiyordu. İş kuyruğu dürtüldükçe (en çok 3 dk'da bir) her bağlantının son 40 mesajı tek istekle çekilir, panelde olmayan eklenir; son 15 dk'daki gelen mesaj canlı gibi işlenir ve asistan cevaplar, eskisi yalnız geçmişe yazılır. Ayarlar › "Kaçan mesajları geri al" (`sync_gap_on`, vars. açık).
- **Bağışçı numarası denetimi** (`includes/staff-guard.php`): personelin yazdığı numara WhatsApp'ta yoksa ödeme/vekâlet mesajı gönderilmez, personele gelir ve özet uyarır; WhatsApp adı gelirse özette teyit için gösterilir (7 gün önbellek, sohbeti olan numara için dış istek yok). Personel başına günde en çok `staff_new_numbers` (vars. 50) yeni numaraya mesaj gider; aşılınca kayıt açılır ama mesajlar personele gelir (hat ban riskine karşı).
- **Personel araç grupları (token tasarrufu)** (`includes/staff-tool-groups.php`, Ahmet): her çağrıda yalnız temel araçlar gider (kayıt aç, kendi bağışları, sorgu, kişi). İptal, ödeme/link, taksit, düzeltme/devir/yeniden gönder/sertifika/vekâlet, toplu liste ve rapor grupları personelin mesajındaki kelimeyle kendiliğinden ya da `staff_tools_open` ile açılır ve sohbette 30 dk açık kalır; kapalı grupların araç tanımları ve talimat satırları modele gitmez. Kapalı araç çağrılırsa grup açılıp tekrar denenir. Ölçüm: personel araç tanımları 13,8 KB → 6,7 KB (tüm gruplar kapalıyken). Filtreler `flxc_staff_tool_groups`, `flxc_staff_tool_groups_on`, `flxc_staff_tg_ttl`. Yeni benchmark p25.
- **AI bütçesi bitince ekibe devir** (Ahmet: bütçenin tamamı kullanılır): Flux AI'ın gün/hafta/ay sınırlarından biri dolunca model hiç çağrılmaz; kişiye "mesajınızı aldık, en kısa sürede dönüş yapacağız" mesajı (günde bir kez) gider ve sohbet ekibe devredilir. Eskiden istek hata verip yedek özür mesajı gidiyordu. Filtre `flxc_ai_budget_status`.

## 1.83.0
Personel asistanı denetimi sonrası düzeltmeler (Ahmet; rapor `/mnt/project-files/flux-chat/personel-asistani-denetim-2026-12-02.md`).
- **Personele günlük 150 cevap**: personel sohbetinde ayrı sınır (`bot_staff_daily_limit`, vars. 150; bağışçıda eski sınır). Ayarlar › Asistan.
- **Onay sunucuda denetlenir**: `confirmed=true` artık yalnız model sözü değil. Özet gösterilince imzası (tür, adet, tutar, adlar, dua, ödeyen, plan, tarih) saklanır; onay ancak aynı iş için, başka bir turda, özetten sonra gelen personel mesajıyla ve grupta aynı kişiden geçer. Değişen iş yeniden özetlenir. Yeni iptal/ödeme/düzeltme/devir araçları da aynı kapıdan geçer.
- **Atomik sohbet kilidi**: `INSERT IGNORE` ile alınan kilit (`flxc_lock_acquire/refresh/release`); aynı anda gelen webhook'lar aynı sohbete iki tur başlatamaz, cevap çift gitmez. Kilit bırakılırken araya giren mesaj kontrol edilir, kimse cevapsız kalmaz. Asistan durumunun kontrol alanları (kapalı, susma) eski kopyayla ezilmez.
- **Temsilci yazınca asistan susar, sonra devam eder**: temsilci mesajından sonra `bot_pause_minutes` (vars. 30 dk) susar, her temsilci mesajı süreyi yeniler; süre bitince cevapsız kalan mesaj varsa asistan kendiliğinden cevaplar. Devir susması ayrı (saat).
- **Kapasite**: eş zamanlı cevap sayısı sunucunun PHP işçi sayısına göre sınırlanır (`PHP_FPM_MAX_CHILDREN` / `FLXC_PHP_WORKERS`, panel ve webhook için pay bırakılır); personel cevabı sırada öne geçer; 3 dk sırada bekleyen kişiye kısa "aldık" mesajı gider ve iş bir kez yeniden sıraya girer. Paylaşımlı hostingde "yazıyor…" olayları kapatılabilir (`presence_on`).
- **Yeni personel araçları** (`includes/staff-actions.php`): `staff_cancel` (bekleyen kaydı iptal; vekâlet alınmış kayıt yalnız yönetici), `staff_payment` (nakit/havale bildirimi; nakit güvenilir ayarıyla tam ödenince kayıt tamamlanır, havale dekontu ekip onayına), `staff_installments` (taksit takibi + günlük hatırlatma), `staff_edit_record` (ad/dua düzeltme), `staff_transfer` (kaydı başka personele devret), `staff_resend` (vekâlet sorusu, ödeme linki, dua PDF'i yeniden gönder). Taksitlerde vade tarihleri (`dues`).
- **Fotoğraf/PDF'ten toplu liste**: Excel yoksa son fotoğraf ya da PDF görsel modelle okunur; okunamayan ad "?" ile işaretlenir ve kayıt açılmaz.
- **Zamanlanmış kişisel rapor**: `staff_report_send` `schedule` (günlük/haftalık/aylık, saat) ile kayıtlı raporu personele düzenli gönderir.
- **Benchmark**: personel işlemleri için 11 yeni senaryo (iptal onaylı/aynı mesajda/toplu, nakit ödeme, taksit, ad düzeltme, devir, link yeniden gönderme, zamanlanmış rapor, talimat saldırısı, kapsam dışı istek).
- **Asistan gruplarda**: Ayarlar › Asistan › "Asistan gruplarda"dan grup seçilir; her grup için yetki (yalnız sorgu ve rapor / tam personel yetkisi) ve ne zaman cevap vereceği (sorulunca: hattın etiketi, "asistan" diye başlayan mesaj, asistanın mesajına yanıt / her personel mesajı). Yalnız personel numaralarına cevap verilir, kişinin kendi rol yetkileri geçerlidir; grup sohbeti asistana gitmez, temsilci yazması grubu susturmaz. "Grupları göster" kapalı olsa da asistanın grupları panelde görünür. Ekip (yansıtma) grubu asistan grubu olamaz.

## 1.82.0
- **Başlangıç fiyatı üstü ve ek zekât** (Ahmet; Flux Donate 2.61.0): Başlangıç fiyatlı türde bağışçı ya da personel adet başına daha yüksek tutar söylerse ("kurban 7.000 olsun", "20.000'den yaz") asistan `set_order` / `staff_create_donation` `unit_price` ile kaydeder; başlangıç fiyatının altını kabul etmez. "6.000 + 1.000 zekât" gibi istekte birim fiyat değişmez, `extras=[{key, amount}]` ile ek bağış olarak eklenir; toplam ödemeye girer, kayıtta ayrı izlenir.
- Özet ve kısa özet "Birim fiyat: 7.000 ₺ (başlangıç fiyatı 6.000 ₺)" ve "Ek bağış: Zekât 1.000 ₺" satırlarını gösterir; 3+ kurban tablosunda birim tutar ek bağışsız. Fiyat listesinin altına "fiyatlar başlangıç fiyatıdır / üstüne zekât ekleyebilirsiniz" notu; `donation_options` `price_is_starting` ve `extras` döndürür. Dua düzenleme ve özet yenilemede fiyat ve ek bağış korunur.

## 1.81.0
- **Kendi numarana yazıp asistanı test et** (Ahmet): Flux Mail'deki WhatsApp bağlantısında **"Kendi numaramıza yazılanlara cevap ver (test)"** kutusu (varsayılan KAPALI). Açıkken WhatsApp'ta "Kendinize mesaj"a yazdığın (fromMe, remoteJid = hattın kendi numarası) mesaj gelen mesaj gibi işlenir: asistan, kayıt ve diğer akışlar tek telefonla denenir. Asistanın kendi mesajına attığın 👍/👎 tepkisi de onay/vazgeç sayılır.
- **Döngü koruması**: asistanın/panelin gönderdiği mesajın yankısı gelen sayılmaz: bekleyen giden mesajla ve kayıtlı wa_id ile eşleşme, son 10 dakikada aynı sohbete giden aynı metin elenir; son çare sohbet başına dakikada en çok 10 mesaj (`flxc_self_chat_rate`). Geçmiş içe aktarımı etkilenmez.
- Hattın numarası webhook'taki `sender` alanından, yoksa Flux Mail hat durumundan alınır. API: `flxc_conn_self_chat( $conn )`, `flxc_conn_own_phone( $conn )`, filtreler `flxc_conn_self_chat`, `flxc_conn_own_phone`.

## 1.80.1
- **Bağlantıyı test et gerçek sağlayıcıyı gösterir** (Ahmet): OpenWA ya da GOWA seçiliyken "Evolution API sürümü 2.3.0" yazmaz; "Sağlayıcı: OpenWA (Flux köprüsü 0.5.0)" yazar. Flux köprüleri için köprünün son webhook teslimi de görünür ("... teslim etti" ya da "gönderemedi: HTTP 403"), böylece "Henüz webhook gelmedi" gerçekten olay olmadığından mı yoksa teslim edilemediğinden mi bellidir.
- Kanal kartında bağlantı adının yanında tür rozeti (OpenWA, GOWA, Evolution API…), Flux Mail Bağlantılar listesindeki gibi.
- "Henüz webhook gelmedi" mesajı neyi yapman gerektiğini söyler.

## 1.80.0
- **Her WhatsApp hesabının verisi kendi bağlantısına bağlı** (Ahmet): sohbet, mesaj, medya dosyası, iş, hatırlatıcı, kişi günlüğü ve dekont kaydı bağlantı kimliğiyle ayrı tutulur. Flux Mail'de bir bağlantı **Sil** ya da **Sunucudan da sil** ile silinirken **"Bu hesabın Flux Chat verisini de sil"** kutusu işaretlenirse o hesabın Flux Chat verisi de gider; işaretlenmezse hesap veriyle kalır (sohbetler, mesajlar, başka mesajın kullanmadığı medya dosyaları, avatarlar, hat durumu, kişi hafızası; başka hesapta da sohbeti olan kişinin hafızası kalır, bağış kaydına bağlı dekontlar kalır). Diğer hesaplar etkilenmez. CRM'e dokunulmaz.
- Flux Mail'deki silme onayı kaç sohbet, mesaj ve medya dosyasının gideceğini gösterir (`flxi_connection_delete_notice` filtresi).
- Gelen kutusunda birden çok hesap varsa **hesap süzgeci** (Tüm hesaplar / hesap adı) çıkar; `flxChats(connection:)` GraphQL argümanı ve REST `conn`.
- API: `flxc_conn_data_counts( $conn )`, `flxc_purge_connection_data( $conn )`, `flxc_conn_ids_for_mail( $mail_id )`, eylem `flxc_connection_purged`.

## 1.79.0
- **WhatsApp kişileri CRM'e kendiliğinden akmaz** (Ahmet): `flxc_conn_crm_import( $conn )` bağlantının Flux Mail'deki "Kişileri CRM'e aktar" anahtarını okur (varsayılan kapalı). Test ya da kişisel telefon bağlanınca rehber ve sohbet kişileri CRM'e girmez; bağış, sertifika, form ve asistan kaydından gelen kişiler eskisi gibi oluşur.
- **CRM kişi kartında "WhatsApp mesajları" bölümü**: mesajlar CRM'e kopyalanmaz; kart açılınca kişinin son 40 mesajı numaraya göre Flux Chat'ten okunur ve kartın içinde gösterilir (WhatsApp'a yönlendirmez). Temsilci kısıtı aynen uygulanır.

## 1.78.0
- **Hat sağlığı webhook'tan** (Ahmet): Evolution / Flux WPAPI / OpenWA / GOWA hattının kopması, telefondan çıkış yapılması, hesabın sunucudan silinmesi ve QR beklemesi webhook olaylarıyla (`CONNECTION_UPDATE` sebebiyle, `QRCODE_UPDATED`, `LOGOUT_INSTANCE`, `REMOVE_INSTANCE`) anında tespit edilir; Flux Mail'deki hat durumu da güncellenir.
- **Kendiliğinden toparlama**: çıkış dışındaki kopmada hat 45 sn sonra hâlâ kapalıysa bir kez yeniden başlatılır (10 dk'da en çok bir).
- **Uyarı**: düzelmeyen sorun (çıkış, silinme, QR bekliyor, yeniden başlatmayla düzelmeyen kopma) 2 dk sonra wp-admin'in başında "WhatsApp hattında sorun" uyarısı olur; "Yeniden bağla" bağlantısı Flux Mail'de QR penceresini açar.
- Yeni olaylar için daha önce kurulmuş webhook'lar güncellemeden sonra bir kez kendiliğinden yeniden kurulur.

## 1.77.0
- Flux Mail 1.28.0'daki **WhatsApp · GOWA** bağlantısı Çağrı Merkezi'nde Evolution gibi kullanılır; ayarlardaki bağlantı listesinde "GOWA" olarak görünür.

## 1.76.0
- Flux Mail 1.27.0'daki **WhatsApp · OpenWA** bağlantısı Çağrı Merkezi'nde Evolution gibi kullanılır (gelen mesaj, gönderim, gruplar, son sohbetleri içe alma); ayarlardaki bağlantı listesinde "OpenWA" olarak görünür.

## 1.75.2
- **Dar ekranda sohbet başlığı düğmeleri ⋮ menüsüne taşınır** (Ahmet): Orta genişlikte "Asistan açık" rozeti, Ata ve Kapat düğmeleri üstteki yönetim barıyla üst üste biniyordu. Başlık 720 px'den daralınca (ResizeObserver ile ölçülür, ekran breakpoint'i değil; üç sütunlu görünümde de çalışır) bu üçü ⋮ menüsünün içine girer.
## 1.75.1
- **Gelen mesaj sohbet ekranına anında düşer** (Ahmet): Redis / Flux Realtime olmayan sitelerde (Hostinger) ekran yeni mesajı yalnız 10 sn'lik GraphQL yoklamasında görüyordu; bir istek hata verince yoklama 2 dakikaya kadar yavaşlıyor, takılan bir istek ise canlı güncellemeyi sayfa yenilenene kadar durduruyordu. Artık her sohbet / mesaj değişikliği `uploads/flx-chat-pulse/` altındaki küçük bir dosyaya (yalnız revizyon numarası, adı site gizli anahtarından) yazılır; açık ekran bu dosyayı 2,5 sn'de bir okur (PHP / WordPress çalışmaz, sunucuya yük yok) ve değişince hemen senkron yapar. Dosya çalışırken GraphQL yoklaması 30 sn güvenlik ağıdır. Klasör yazılamazsa ekran eskisi gibi yoklar. `flxChatInbox.pulse`, filtre `flxc_pulse_enabled`.
- **Kaçan mesaj yok**: `flxChatUpdates` bir sonraki yoklamada 3 sn geriye bakar (`FLXC_SYNC_OVERLAP_MS`). Revizyonu sorgudan hemen önce alınıp sorgudan hemen sonra yazılan satır önceden kalıcı olarak atlanıyordu (sohbet yenilenene kadar görünmüyordu). İki kez gelen satır istemcide düşer, bildirim tek sefer çıkar.
- Takılan senkron isteği 25 sn'de kesilir; hata sonrası yoklama en çok 60 sn'ye yavaşlar (eskiden 120 sn) ve sekmeye dönünce normal hıza iner.
## 1.75.0
- **Durum / zaman sorusunda devir yok, ekibe not** (Ahmet): Kişi "gönderdiğim kurbanları bugün yaptırırsanız memnun olurum", "videolar ne zaman gelir?" deyince asistan sohbeti hemen ekibe devrediyordu. Yeni `team_note` aracı sohbeti DEVRETMEDEN ekibe bilgi notu bırakır: asistan kişiye kısa ve güven veren bir cevap yazar ("ilgili arkadaşlarımıza iletiyorum, en kısa sürede videolarınızı ulaştıracağız"), not panelde seçili ekip grubuna ya da bildirim numaralarına gider, sohbet asistanda kalır. Kişi başına 6 saatte en çok 3 not, aynı not tekrar gitmez. Eklentiler `flxc_team_note_numbers` ile ek alıcı (ör. kaydın uygulama yeri sorumlusu), `flxc_team_note_extra` ile nota ek satır ekler; `flxc_bot_team_note` eylemi notu duyurur. Kural: gün / saat sözü verilmez, kişi sinirle tekrarlar ya da yetkili isterse yine handoff.
- Ekip bildirimi tek fonksiyonda (`flxc_notify_team`): devir bildirimi ve not aynı grubu / numaraları kullanır; ek alıcılar gruba ek olarak tek tek gider.
- **Numaralı kimin adına**: "Sahibi niyetine 10 tane" gibi aynı isimde birden çok adet, kayıtlarda "Sahibi niyetine 1 … 10" olarak ayrı izlenir; özette "Sahibi niyetine 1–10 · 10 adet" görünür. `beneficiaries[].numbered` (adında "niyet" geçen çok adetli isimde kendiliğinden). Personel `staff_create_donation` aynı.
- **Satır başına dua** (Ahmet): Çok adetli kayıtta her kurbanın duası ayrı olabilir. `set_order` / `staff_create_donation` yeni `row_duas` (satır no → dua anahtarı ya da kendi metni) ve `beneficiaries[].dua_key` alır; seçilmeyen satırlar siparişin duasını kullanır. Özette dualar satır gruplarıyla yazılır ("Dua (1–11, 13) · Genel"). Kişi "12. kurbanın duasını şifa yap", "alttaki kurbanın duasına annesini ekle" deyince `edit_dua` yeni `rows` ve `mode=type` ile yalnız o satırları değiştirir (ekleme satır başına ayrı AI çağrısı, en çok 5 satır). Kayıt açılınca satır duaları bağış meta'sına `dua_rows` olarak yazılır; kurban eklentisi bunu takip kayıtlarına dağıtır.
- **3+ kurbanda özet tablosu görseli**: Onay özetinden hemen önce 1200 px PNG tablo gider (#, kimin adına, tür, dua, dua metni (her satırda tam), tutar; üstte ödeyen ve referanslar tam numarayla, altta toplam). Flux AI görsel çizici (`flxai_render_widget`) gerekir, yoksa yalnız metin gider. Renkler tema paletinden. Filtreler: `flxc_bot_order_table` (en az adet, vars. 3), `flxc_bot_order_table_title`, `flxc_bot_order_table_rows`, `flxc_bot_order_table_svg`, `flxc_bot_order_rows`. Test sohbetinde görsel gönderilmez.
- **Personel toplu kaydı Excel ile** (Ahmet): Yeni `staff_bulk` aracı. `action=sample` örnek Excel gönderir (Kimin adına, Adet, Dua, Kendi dua metni; açıklamada dua adları). Personel doldurup atınca `action=read` dosyayı sunucuda okur ve denetler: boş isim, geçersiz adet, bilinmeyen dua, çok kısa dua metni hata (hiçbir satır eklenmez, satır numaralarıyla düzeltme istenir); aynı isim birden çok satırda uyarı. Tür ve ödeyecek kişi belliyse önizleme hemen yeniden hazırlanır, özet + tablo görseli gider. İkinci dosya `mode=append` ile listeye eklenir. Onayda `staff_create_donation(bulk=true)`; satır duası değişikliği yine `edit_dua rows`. Satırlar modelden geçmez (en çok 500, `flxc_bulk_max_rows`). Dua adları eklentiden: `flxc_bot_dua_choices`, `flxc_bot_dua_match`.
- Tablo görseli 25 satırda bir sayfalanır (en çok 10 görsel, `flxc_bot_order_table_per_page`); 11+ adette metin özeti kısalır (isimler ve dua metinleri tabloda, dualar satır aralıklarıyla; `flxc_bot_order_table_compact`). Aynı metinli satır duaları özette tek başlıkta birleşir.
- **Referans kişilere kopya (altyapı, varsayılan kapalı)** (Ahmet): Ayarlar › Personel › "Bağışçıya giden mesajların kopyasını kaydın referans kişilerine de gönder". Açıkken personel kaydında bağışçıya giden ödeme mesajları ve Flux Donate 2.60.0 ile takip kaydından giden mesaj / video kaydın referans kişilerine de gider; başta "📤 Referans bilgisi: bağışçı · #no" yazar. Vekâlet sorusu gitmez. Ortak fonksiyonlar `flxc_ref_msg_targets()`, `flxc_send_to_refs()`; filtre `flxc_ref_msg_targets`.
- `flxc_widget_send()` / `flxc_widget_png()` çizici ayarlarını (genişlik, dosya adı) alır.
- Benchmark: `d6` (ne zaman yapılır: devir yok, team_note), `p13` (satır duası).
- **Personelin kişi havuzu** (Ahmet): Ödeyecek kişi (cari) ve referans kişiler aynı kişi tablosunda (ortak Flux kişileri); kişinin bir kurbanda cari mi referans mı olduğu kayda göre belli olur, sonraki kurbanda roller değişebilir. Her personelin havuzu kişi bağlantısıyla tutulur, bir numarada tek kişi vardır. Kayıtlı numara başka bir adla gelirse kayıtlı ad kullanılır ve personele söylenir; cari aynı kayıtta referans olamaz; numarasız referans havuzda tek kişiyle eşleşirse numarası eklenir. Yeni `staff_person` aracı: `find` (ad / numara ile ara), `rename` (personel söyleyerek adı düzeltir; açık özet yeni adla yenilenir). Havuza ekleme ve ad değişikliği kişinin Flux CRM zaman tüneline not olarak yazılır, sohbete sistem satırı düşer. Özette referans kişiler her zaman görünür.

## 1.74.0
- **Personel sorguları, Aşama 2**: Referans kişiler (kayda eklenen, cari değil; `ref_contacts`, 1.72.0) sorgulanır: `staff_query referral=` ad ya da numara, `group_by=referral`, rapor sütunu "Referans"; `match` ve Excel eşleştirmesi cari, kimin adına ve referans kişiye birlikte bakar. Önizlemede referansın yalnız adı görünür.
- **Kayıtlı raporlar**: `staff_report_send save_as="haftalık kurban"` sorguyu + şablonu personelin kayıtlı raporu yapar (kullanıcı meta'sı `flxc_sq_saved`, en çok 20). Sonra "haftalık raporumu at" denince `saved=` ile sorgu bugüne göre yeniden çalışır; `forget=` siler. Talimata yalnız kayıtlı raporların adları girer. Test sohbetinde kayıtlar sandbox durumunda kalır.
- **PDF rapor**: `format=pdf`; tablo Flux PDF & Certificates'in TCPDF'i ve Arimo fontuyla (Türkçe harfler) üretilir, 5'ten çok sütunda yatay sayfa, en çok 2000 satır. Eklenti yoksa asistan Excel ya da metin önerir.
- **Kurum kapsamı**: yeni yetki `flxc_staff_org_data` (Flux Roles 1.8.2'de etiketli): personel Flux Roles'taki kurumundaki herkesin kayıtlarını sorgular ve raporlar; `staff` süzgeci bu listenin içinde çalışır. Yetki yoksa yalnız kendi kayıtları.

## 1.73.0
- **Dua düzenleme ayrı çağrıyla, metin korunur** (Ahmet): Kişi "duada kardeşlerini ve teyzelerini de belirt" deyince sohbet modeli duayı baştan yazıyordu. Yeni `edit_dua` aracı: `mode=add` isteği ayrı bir AI çağrısına kendi sistem talimatıyla (mevcut metni kelimesi kelimesine koru, yalnız eklemeyi uygun yere yedir, uydurma yok) mevcut dua + istek olarak gönderir. Sonuç denetlenir: eski metnin kelimelerinin en az %85'i yerinde olmalı ve metin kısalmamalı; değilse bir kez daha denenir, olmazsa kişiden net ekleme ya da tam metin istenir. `mode=replace`: kişinin / personelin yazdığı tam dua metni aynen kullanılır. Yeni özet sistemden gider. Talimat `flxc_bot_dua_edit_prompt` filtresiyle değiştirilebilir.
- Düzenlenen ya da kendi yazılan dua, aynı tür ve niyette özet yeniden hazırlanınca (ör. referans eklenince) kaybolmaz; kayıt açılınca sonraki kayda taşınmaz. Personel özeti için son önizleme sohbet durumunda tutulur (`staff_preview`), `edit_dua` onu yeni duayla yeniden üretir.
- PHPStan (legacy): referans kişi listesinde `array_filter` geri çağrısı ve dönüş tipi düzeltildi; davranış aynı.

## 1.72.0
- **Referans kişi**: Personel (ya da bağışçı) kişi kartını veya ad + numarayı "bu da referans" diye gönderince asistan o kişiyi kayda **referans kişi** olarak ekler; "bunun adına mı kurban, iletişim kişisi mi?" diye sormaz. `set_order` ve `staff_create_donation` yeni `refs` (ad + numara) alır; onay özetinde "Referans: Ad Soyad (+90 …)" satırı görünür. Kayıt açılınca kişiler bağış meta'sına `ref_contacts` olarak yazılır, numaralı kişi Flux CRM'e eklenir (`flx_person_ensure`) ve bağış notunda da listelenir.
- **Ödeyecek kişi (cari)**: Özette her zaman önce ad soyad, sonra numara. Kişi kartı "ödeyecek kişi bu" diye gelirse personel asistanı kartı bağışçı (cari) yapar, kimin adına değil. Ad bilinmiyorsa sohbetteki ad kullanılır, o da yoksa "ad soyad bekleniyor" yazar. Personel kişi vermeden yalnız tür yazarsa ("1 kurban nafile") asistan cari için özet hazırlayıp ödeyecek kişiyi ister (kendi bağışı akışına geçmez).
- **Kimin adına serbest metin**: Kurban gibi sertifikasız türde "Kimin adına" satırında artık numara / yakınlık parantezi yok ("Peygamber Efendimiz adına" gibi her şey yazılabilir). Ayrıca belirtilmezse ödeyecek kişinin (cari) adı yazılır.
- **Yazarken yeni mesaj gelirse dur ve yeniden düşün**: Asistan cevap hazırlarken kişiden yeni mesaj, kart ya da dosya gelirse tur kesilir; hazırlanan taslak ve özet gönderilmez, tüm yeni girdiyle tur baştan çalışır (en çok 3 kesme, son turda kesme yok). Yalnız geri alınabilir araçlar (bilgi okuma, özet hazırlama, onaysız önizleme) çalıştıysa kesilir; kayıt açan / mesaj gönderen bir araç çalıştıysa tur tamamlanır, yeni mesaj sonraki turda cevaplanır. Filtreler: `flxc_bot_tool_soft`, `flxc_bot_interrupt_max`. Aynı özetin iki üç kez gitmesi ve araya bozuk mesaj düşmesi bununla biter.
- Yalnız kişi kartı gelince asistan açıklamayı (ör. "ödeyecek kişi bu") kısa süre (vars. 8 sn, `flxc_bot_card_wait`) bekler, sonra ikisini birlikte okur.
- Benchmark: `p11` (kişi kartından ödeyecek kişi + referans), `p12` (kimin adına serbest metin).
## 1.71.1
- **WhatsApp hat durumu otomatik algılanır**: Ayarlar › Bağlantılar'da hattın yanındaki nokta, "Bağlantıyı test et"e basılana kadar turuncu (bağlanıyor) kalıyordu. Artık sayfa açılınca her hat için Evolution durumu arka planda yoklanır ve nokta güncellenir; ilk çizimde PHP'den bilinen son durum hazır basılır. Son 10 dakikada webhook geldiyse (ve sonrasında "kapandı" bildirimi yoksa) hat bağlı sayılır. Sohbet ekranındaki hat durumu da aynı kuralı kullanır.

## 1.71.0
- **Personel veri sorguları, token dostu (Aşama 1)**: Personel asistana "kaç kurbanım ödenmedi", "Afrika'daki hisseler", "Ali'nin carisi", "bu numaralar bağış yapmış mı" gibi sorular sorabilir. Yeni `staff_query` aracı kayıtları **sunucuda** süzer, sayar ve gruplar (bağış / hisse (kimin adına, pano aşaması, uygulama yeri) / cari); modele yalnız sayı, toplam, grup özeti ve en çok 5 önizleme satırı (telefon maskeli) döner. Sonuç kümesi sohbet durumunda `R1, R2…` tutamacıyla kalır (satırlar değil süzgeç; her kullanımda taze).
- **Excel / CSV ile eşleştirme**: `staff_file_read` personelin attığı .xlsx / .csv dosyasının yalnız başlıklarını, satır sayısını ve 2 örnek satırı okur (`F1`); telefon sütunu tahmin edilir. `staff_query match_file=F1` listedeki numara / adları bağışçı ya da kimin adına ile eşleştirir; `not_in` "listeden kim bağış yapmamış" cevabını verir. Mesajda yazılan numara / ad listesi `match` ile verilir. Test sohbetine eklenen Excel de okunur.
- **Rapor şablonları**: `staff_report_send` bir sonuç kümesini şablona göre sunucuda doldurup personele doğrudan gönderir: metin (satır kalıbı `{no}. {donor} – {amount}`, başlık / altlık, gruplu ara toplam, sıralama; uzun rapor mesajlara bölünür, en çok 300 satır), Excel (.xlsx) ya da CSV. Satırlar modelden geçmez. Şablon `T1` olarak kalır; "telefonu çıkar", "tutara göre sırala", "Excel olsun" denince aynı şablon güncellenip rapor yeniden üretilir. Talimata bu sohbetteki tutamaçlar tek satır özetle eklenir.
- **Yetki sunucuda**: personel yalnız referansı olduğu kayıtları görür; `flx_reports_view` / `flx_bagis_view` yetkisi olan yönetici hepsini (ve `staff` süzgecini). `flxc_staff_query_scope_users` filtresi "kendi"yi bir kullanıcı listesine genişletir (ör. aynı kurum).
- Ayarlar › Personel: sorgu araçları aç/kapa (`staff_query_on`), modelin gördüğü önizleme satırı (`staff_query_preview`, vars. 5), bir sorgunun en çok satırı (`staff_query_max`, vars. 5000).

## 1.70.0
- **Sohbetler ekranı ilk açılışta dolu gelir**: Ekran her yenilemede önce boş liste, avatarsız başlık ve bağlantı durumu olmadan açılıp bir an sonra doluyordu. Neden: sohbet ekranı Flux GraphQL ekran kabuğunun ön yüklemesini kullanmıyordu; motor sayfa açıldıktan sonra gelen kutusunu, o bitince sohbet listesini sırayla istiyordu. Artık gelen kutusu (bağlantı durumu, hazır cevaplar, etiketler) ve ilk 50 sohbet sayfaya PHP'den basılır, ekran ilk çizimde bunlarla açılır; canlı güncelleme kaldığı yerden devam eder (ek istek yok).
- Ön yükleme yoksa (yavaş sunucu, uygulama) gelen kutusu ve liste paralel istenir; beklerken boş liste yerine iskelet satırlar görünür.

## 1.69.0
- **İstenen tarih**: Personel kaydında istenen tarih (bugün ya da ileri tarih) `target_date` ile verilebilir; onay özetinde "İstenen tarih" satırı her zaman sistemden görünür (verilmediyse "belirtilmedi"), asistan tarihi personel söylemedikçe sormaz. Tarih kaydın takip kartlarına hedef tarih olarak yazılır (Flux Donate).

## 1.68.0
- **Personel kaydında ödeme yöntemi + peşin/taksit**: `staff_create_donation` artık ödeme yöntemini (nakit / kart / havale) ve taksit sayısını (peşin ya da en çok 3) alır. Personel ödeyecek kişi, yöntem ve taksiti tek mesajda yazabilir; söylenmeyen yöntem "ödeyen seçer", söylenmeyen taksit "peşin" olarak özete yazılır (sorulmaz). Yalnız "taksitli" deyip sayı vermezse asistan kaç taksit olduğunu sorar; 3'ten fazlası reddedilir.
- Onay özetindeki "Ödeme" satırı sistemden üretilir (model yazmaz): "Nakit · 3 taksit (2.000 ₺ + 2.000 ₺ + 2.000 ₺)". Taksit tutarları eşit bölünür, kalan son taksittedir.
- Nakitte ödeme linki / IBAN gönderilmez, bağışçıya mesaj gitmez; kayıt `cash` yöntemiyle açılır. Plan bağış meta'sına `pay_plan` olarak yazılır (Flux Donate ödeme planı kayıtları bunu okur).
- Benchmark: personel grubuna 3 senaryo (p8–p10).

## 1.67.1
- Personelin kendi IBAN'ında alıcı adı boşsa havale mesajında kurumun (derneğin) hesap sahibi adı yazılır.

## 1.67.0
- Kart ödeme linkinin altına da havale bilgileri (alıcı, IBAN, açıklama) ayrı mesajlarla gider; bağışçı isterse doğrudan havale yapar (Ayarlar › Ödeme bilgileri, varsayılan açık).
- Personelin açtığı bağışta personele giden ödeme mesajlarında kurum IBAN'ı yerine personelin kendi IBAN'ı (Flux Roles 1.8.0 › Kişiler) gider; açıklama siparişin kodu olarak aynı kalır. Bağışçıya doğrudan gönderildiğinde varsayılan kurum IBAN'ı; ayarla personelin IBAN'ı da seçilebilir. Personelin IBAN'ı yoksa kurum IBAN'ı gider.

## 1.66.0
- **Bağışçı mesajları personele (ayar)**: Çağrı Merkezi ayarları > Personel'e "Bağışçıya giden mesajlar" seçimi eklendi (`donor_msgs_to`, varsayılan **Personele gönder**) ve personeli olmayan kayıtlar için yedek numara (`donor_msgs_phone`). Ödeme linki, bağış kaydı bildirimi, kurban videosu ve dosyalar bağışçıya değil, bağışı getiren personele bağışçının adı/kodu üstte olacak şekilde gider. `flxc_donor_redirect()` / `flxc_donor_msgs_to_staff()` ortak yardımcı; Flux Donate takip gönderimleri de bunu kullanır.
- Asistan bu ayarı bilmez: `staff_create_donation` / `staff_payment_link` araçlarındaki `send_to_donor` parametresi ve talimattaki açıklaması kaldırıldı; gönderim kararı yalnız ayardan verilir.

## 1.65.0
- **PDF ön izleme**: Sohbetteki PDF ekine tıklayınca dosya inmez, aynı ekranda ön izleme açılır (tarayıcının PDF görüntüleyicisi). Sağ üstte İndir ve Yeni sekmede aç düğmeleri var; `Esc` ya da Kapat ile hızlıca kapanır. Görsel ve video ön izlemesine de Yeni sekmede aç eklendi. PDF dışındaki belgeler eskisi gibi iner.
- **PDF ön izleme kartı**: PDF mesajı WhatsApp'taki gibi ilk sayfanın küçük resmiyle kart olarak görünür. Telefondan gelen PDF'te WhatsApp'ın küçük resmi kullanılır (`documentMessage.jpegThumbnail`); yoksa sunucu ilk sayfayı WordPress resim düzenleyicisiyle (Imagick + Ghostscript) bir kez üretip saklar (`GET /media/{id}?thumb=1`, `flxc_pdf_thumb()`). Sunucuda Imagick yoksa kart simgeli haliyle kalır.

## 1.64.3
- **Güvenlik: yalnız sunulan araçlar çalışır (`includes/bot.php`)**: Model bu turda kendisine sunulmayan (rolü ya da yetkisi dışındaki, kapalı) bir aracın adını çağırırsa araç çalışmaz, "Bu araç şu an kullanılamaz." döner. Eklenti araçları (`flxc_bot_tool_call`) da artık yalnız `flxc_bot_tools` / `flxc_bot_role_tools` listesindeyse çalışır.
- **Güvenlik: gizli numara (@lid) birleştirmesi (`includes/ingest.php`)**: `deviceSentMessage.destinationJid` mesaj içeriğinden geldiği için yalnız bizim gönderdiğimiz (`fromMe`) mesajda numara kaynağı sayılır. Gelen bir mesaja bu alan elle yazılarak başkasının numarası sahiplenilemez, sohbeti ve kayıtlarıyla birleştirilemez.
- **Güvenlik: araç dosyaları (`_files`)**: Yerel dosya yolu yalnız geçici klasör ya da yüklemeler klasöründeyse gönderilir; `data:` içerik en fazla 16 MB. Test sohbetinin yanıtında sunucu dosya yolu dönmez.
- **Düzeltme**: `data:text/csv;charset=utf-8;base64,…` gibi parametreli `data:` adresleri ayrıştırılamadığı için araçların ürettiği Excel/CSV dosyaları canlı hatta gönderilmiyordu.
- **Sohbet birleştirme onayı**: Kişi panelinde gizli numaralı sohbeti mevcut bir sohbete birleştirmek geri alınamaz (kaynak sohbet silinir); "Birleştir" artık önce onay penceresi açar.
- Benchmark örneğindeki firma adı genel bir örnekle değiştirildi.

## 1.64.2
- **Genel ve güncel benchmark senaryoları (`includes/bench-default.php`, `includes/bench.php`)**:
  - Tek bir kuruma özel eski ölçütler (selamlamada kurum adı/yönlendirme zorunluluğu, sabit "fidan/dikim/sertifika" ifadeleri, liste dışı tür olarak "kurban" örneği) kaldırıldı; tüm senaryolar güncel bot kuralları ve çok seçenekli bağış türleriyle (ör. kurban) uyumlu hâle getirildi.
  - Fiyat/bağış sorularında yalnız `send_price_list` değil `donation_options` çağrısı da geçerli sayılıyor.
  - `{tur}` yer tutucusu çok seçenekli türlerde ilk seçenek etiketini de içerir (ör. `nafile küçükbaş kurban`), böylece bağış akışı senaryoları niyet sorusunda takılmaz.
  - Personel senaryoları (`p4`, `p7`) varsayılan `send_to_donor=false` davranışıyla uyumlu hâle getirildi.

## 1.64.1
- Test sohbeti mesaj kutusundaki `Write as {r}…` yer tutucusu Türkçeleştirildi (`{r} gibi yazın…`).

## 1.64.0
- **Rol bazlı araçlar, talimatlar ve Studio eklenti altyapısı**: Eklentiler artık `flxc_bot_role_tools` ve `flxc_bot_role_prompt` ile yalnız ilgili role özel araç/talimat ekleyebilir; `flxc_bot_tool_call` yanıtında `_state`, `_after` ve `_files` ile durum güncelleyebilir, sistem mesajı veya indirilebilir dosya (Excel/CSV/PDF) gönderebilir.
- **Studio test verisi (seed) ve rol bazlı hızlı aksiyonlar**: `flxc_studio_seeds` / `flxc_studio_seed_run` (`/bot/seed`) ile test sohbetine tek tıkla örnek veri ve rol sekmeleri yüklenebilir; `flxc_studio_actions` ile aktif role özel hazır aksiyon düğmeleri sohbet kutusunun üstünde görünür; `flxc_bot_sandbox_out` artık hedef rol (`$role`) destekler.

## 1.63.4
- **Token optimizasyonu — özet, dua ve vekâlet metni sistemden gönderilir (`includes/bot.php`, `includes/staff.php`)**: `set_order` ve `staff_create_donation(confirmed=false)` tam onay özetini (Kimin adına, Ödeyecek kişi isim/telefon, Dua metni ve Vekâlet metni) artık doğrudan `$ctx['after']` ile sistem mesajı olarak gönderir; modele yalnız tek satırlık `flxc_bot_order_brief()` döner. Sistem talimatındaki `Seçili bağış` satırı da artık her turda dua/vekâlet metnini tekrarlamadan tek satırlık özeti kullanır.

## 1.63.3
- **Daha kısa `donation_options` yanıtı (`includes/bot-info.php`)**: Ortak fiyat ve birim tür seviyesine taşındı, boş `link`/`options` ve tekrar eden uzun açıklama notları (`delivery_note`, `unit_note`, `on_behalf`, kök `note`) kaldırıldı. Ortak üst veri (ör. dua anahtarları) her türde tekrar etmek yerine kök düzeyinde `flxc_bot_info_options_result` filtresiyle tek kez eklenebilir.

## 1.63.2
- **Onay özetinde doğrudan akış ve ödeyecek kişi telefonu**: Adet belirtilmediyse asistan artık "kaç kurban / kaç adet?" diye sormadan 1 adet varsayar; kişi (veya kişi kartı) ve tür belliyse ek soru sormadan doğrudan onay özetini sunar. Onay özetinde (`flxc_bot_order_summary`) dua metninden önce `Kimin adına` ve `Ödeyecek kişi` (isim + telefon) birlikte gösterilir.

## 1.63.1
- **Çağrı merkezi giden mesajları ve geçmiş senkronu**: Telefondan / WhatsApp Web'den gönderilen `deviceSentMessage` (ve `associatedChildMessage`) sarmalayıcıları artık açılıyor; `deviceSentMessage.destinationJid` de JID çözümlemesine eklendi. Ayrıca `remoteJidAlt` takma ad olarak kaydediliyor ve geçmiş içe aktarmada aynı kişi için `@lid` / `@s.whatsapp.net` birleşiminde `hist.done` erken kapanmıyor.
- **Web arayüzünde kişi kartları (vCard)**: `FlxChatMessage` GraphQL şemasına ve istemcisine `vcardPhone` ile `vcards` alanları eklendi; tekli ve çoklu kişi kartları (`contactMessage` / `contactsArrayMessage`) isim, telefon ve "Mesaj gönder" düğmesiyle görünür.
- **Test sohbetinde örnek kişi kartları**: Dosya ekleme düğmesinin sağına 3 hazır örnek kişi kartı (isim + numara) seçici eklendi; tek tıkla kişi kartı gönderilip asistan test edilebilir.

## 1.63.0
- Test sohbetinde "Rol / Kişi" seçimi ikiye ayrıldı: **Rol** listesinde bütün roller var; rol seçip istediğiniz isim ve telefonla rastgele kişi oluşturabilirsiniz. **Kayıtlı kişi** listesinden bir personel seçilirse rolü, ismi ve telefonu o kişiden gelir (bu alanlar kilitlenir; seçim kaldırılınca yeniden düzenlenebilir). Personel rolü artık kayıtlı kişi olmadan da seçilebilir. Eksik "İsim" çevirisi eklendi.

## 1.62.2
- Personel akışında (`staff_create_donation`, `staff_payment_link`) ödeme mesajları (`flxc_bot_payment_messages`: IBAN / havale ve ödeme linki) varsayılan olarak (`send_to_donor=false`) bağışçıdakiyle birebir aynı biçimde ayrı mesajlar olarak doğrudan personelin sohbetine gönderilir. `send_to_donor` parametresi korunur; personel açıkça bağışçıya gönderilmesini isterse `send_to_donor=true` ile doğrudan bağışçının WhatsApp numarasına iletilir. Test sohbetindeki `send_to_donor=false` yanıtı da düzeltildi.

## 1.62.1
- `set_order` ve `staff_create_donation` akışlarında `donor_name` ve `dua_custom` bilgileri sipariş/bağış verisine aktarılır; böylece dua şablonlarındaki `{name}` / `{donor}` yer tutucuları bağışçı kendi adına bağış açarken de dolar ve şablon metni çoklu kayıtlar için her satıra kendi adıyla dinamik işlenir.

## 1.62.0
- Bağış özeti ve sipariş kurma (`set_order`, `staff_create_donation`, `flxc_bot_build_order`, `flxc_bot_order_summary`): dua metni olan türlerde (ör. kurban) dua şablonu ve özel/revize dua metni (`dua_key`, `dua_text`) desteklenir, onay özetinde `*Dua metni (…):*` bloğu gösterilir ve bağış kaydına (`meta.dua`) aktarılır. `flxc_bot_info_option`, `flxc_bot_build_order`, `flxc_bot_order_summary` ve `flxc_create_donation_meta` filtreleri eklendi.
- Personel akışında `staff_create_donation` onaysız çağrıldığında önizleme özeti (`summary`) döndürülür; böylece personel kurban açarken dua metnini görüp onaylayabilir veya revize ettirebilir.
- Türkçe çevirideki bozuk `"WhatsApp kez"` ifadesi `"WhatsApp"` olarak düzeltildi.

## 1.61.0
- Test sohbeti sağ panelinde **Kim gibi yazıyorsunuz?** bölümü artık her zaman görünür: her sekme için **Rol / Kişi** (Bağışçı, yetkili personel ve yöneticiler, eklentilerin eklediği roller), **İsim** ve **Telefon** girilip düzenlenebilir.
- Test sohbetinde girilen rol, isim ve telefon doğrudan test sohbetine aktarılır (`flxc_bot_sandbox_chat`, `flxc_bot_role`, `flxc_staff_identity`): asistan cevaplarken, kayıt sorgularken (`my_records`), düşünme seviyesini belirlerken ve başka birine giden mesajları (outbox) doğru sekmeye yönlendirirken bu bilgileri kullanır.
- Test sohbeti personel listesi (`flxc_staff_test_users`) artık site yöneticilerini (`manage_options`) ve kayıtlı telefon numaralarını da içerir; "Tam metni gör" önizlemesi aktif sekmenin rol, isim ve telefon durumunu yansıtır.
- Selamlama ve yanıt kuralı güçlendirildi: kişi açıkça sormadıkça dernek/kurum adı mesajlarda (selamlama, özet etrafı vb.) geçirilmez ("Aleyküm selam, size nasıl yardımcı olabilirim?" gibi sade karşılama; yalnız sistemin verdiği hukuki vekâlet metni aynen korunur).
- Bağış özeti (`flxc_bot_order_summary`, `flxc_bot_build_order`): sertifika vermeyen türlerde (ör. kurban) "Sertifika:" yerine "Kimin adına:" yazılır, "Bağışçı:" satırı "Ödeyecek kişi:" olarak güncellendi, küçükbaş kurbanda birim `hisse` gelse bile `adet` gösterilir.
- Vekâlet onay cümlesi "Bu şekilde uygunsa vekâletinizi verebilirsiniz. \"Vekâleti verdim\" demeniz yeterli." olarak güncellendi; asistan "vekâleti verdim", "onaylıyorum", "evet", "tamam" gibi tüm açık onayları kabul eder.
- Bağış türü bazlı teslimat bilgisi (`delivers`: `certificate` / `video` / `status` / `none`) `donation_options` ve `flxc_ai_types_base` çıktısına eklendi: asistan sertifikalı, videolu ve videosuz (yalnız tamamlandı bildirimi) kategorileri birbirine karıştırmaz; personel akışında da kimin adına, ödeyecek kişi ve referans bilgisi netleştirildi.

## 1.60.0
- Yerleşik asistan talimatı (`bot-prompt.md`) sade ve kuruma özel olmayan standart dile alındı: ilk karşılamada dernek adı uzun uzun tekrarlanmaz, sabit `🌱` ikonu ve "Örneğin Fidan bağışı yapmak istiyorum" kalıbı dayatılmaz; "sen kimsin?" sorusuna "dernek faaliyetlerinde görevli biriyim" diye cevap verilir.
- Ön ayarlar (`flx-preset-*`) kendi varsayılan asistan dilini `flxc_bot_default_prompt` filtresiyle belirleyebilir (yöneticinin Asistan Stüdyosu'nda kaydettiği özel talimat sürümünün üstüne yazmaz).
- Varsayılan sistem/yedek mesajlarından sabit `🌱` simgesi temizlendi (`flxc_bot_clean_default_emoji`); fidan odaklı ön ayarlar `flxc_bot_sapling_emoji` filtresiyle açık tutabilir.
- Fiyat listesi (`send_price_list` / `flxc_bot_price_text`) sadeleştirildi: aynı fiyatta birden fazla seçenek (ör. kurban niyetleri: Nafile, Adak, Akika, Şifa) artık her seçenek için 1/3/5/10 diye tekrarlanmaz, tek özet satırda gösterilir (`• *Küçükbaş Kurban* – *6.000 ₺* / hisse (Nafile, Adak, Akika, Şifa)`).

## 1.59.0
- Gizli numaralı (`@lid`) sohbetlerde sağdaki Kişi bilgisi panelinden doğrudan telefon numarası eklenebilir ya da mevcut bir sohbetle birleştirilebilir (yönetici yetkisiyle; `flxChatUpdate` `phone` / `mergeInto`, `flxc_link_chat_phone`, `flxc_merge_chats`).
- Girilen numara aynı bağlantıda başka bir sohbette zaten kayıtlıysa iki sohbet otomatik birleşir; mesajlar, notlar, etiketler, kişi hafızası, dekont/hatırlatıcı kayıtları ve `@lid` takma adı kalan sohbete taşınır, yinelenen sohbet kaldırılır. Sonraki `@lid` mesajları doğrudan o sohbete düşer.
- WhatsApp bir `@lid` mesajında gerçek numarayı (`remoteJidAlt`) sonradan gönderdiğinde aynı numaranın sohbeti zaten varsa iki sohbet kendiliğinden birleşir (`flxc_lid_chat_learn_phone`).
- Asistan test modu (`bot_test_only`): gizli numaralı bir sohbet personele bağlandıysa (`Personel` seçimi), bağlı kullanıcının profilindeki telefon numarası test numaralarıyla eşleştiğinde asistan o sohbette de çalışır.

## 1.58.0
- Kurban vekâleti kayıttan sonra da verilebilir (Flux Donate 2.49.0 `flxb_proxy_missing` / `flxb_proxy_consent_add`). Bağışçı vekâleti şimdi vermezse ("sonra", "önce soracağım") asistan kaydı yine açar (`create_donation` proxy_consent=false); kayıt vekâlet verilene kadar uygulama yerine gönderilmez.
- Yeni araç `give_proxy`: confirmed=false vekâlet metnini ve "kabul ediyorum" sorusunu gönderir, kişi kabul edince confirmed=true kaydeder (kaynak flx-chat, sohbete sistem notu düşer). Vekâleti eksik bağış "Bilinenler"de görünür; asistan uygun anda bir kez sorar, ısrar etmez. Panelden ya da personelce eklenen vekâlet listeden kendiliğinden düşer.
- Personel: `staff_create_donation` kurban türünde "vekâleti aldınız mı?" sorusuyla `proxy_taken` alır. Aldıysa vekâlet personel adına kaydedilir; almadıysa kayıt açılır ve bağışçıya ödeme mesajlarından sonra vekâlet sorusu gider, bağışçının "kabul ediyorum" cevabı doğrudan kaydedilir. Yeni araç `staff_proxy_taken` (önce onay, sonra kayıt): personel sonradan "X'in vekâletini aldım" der.
- Paneldeki bağış açma (`flxc_create_donation`) vekâletsiz kurban kaydını reddetmez.

## 1.57.1
- Test sohbetindeki iz kutusu gri ve kesik çerçeveli görünür (asistan mesajının yeşilini almaz); Benchmark mesaj düzenleyicisindeki "kim yazıyor" seçicisi satır içinde küçük kalır.
- Asistan ekranı dar ekranda (≤960 px) yana taşmaz: tek sütunlu yerleşimde içerik genişliği ekranı aşmaz.

## 1.57.0
- Test sohbetinde kişi sekmeleri: her sekme bir kişi (bağışçı ya da "Kim gibi yazıyorsunuz?" listesindeki personel), "+ Kişi" ile yenisi açılır. Kayıtlar (test bağışları, dekont izleri, test saati; `flxc_bot_sandbox_shared_keys`) sekmeler arasında ortak sandbox'ta durur; bir sekmede ödendi/iptal yapılan bağışı diğerleri de görür.
- Test sırasında başka birine giden mesajlar (personelin açtığı bağışın bağışçıya giden ödeme mesajları, sertifika yeniden gönderimi) gönderilmez, alıcının numarasıyla eşleşen sekmeye "Otomasyon · X sekmesinden" etiketiyle düşer; o kişinin sekmesi yoksa açılır, okunmamış sayısı görünür. Eklentiler sandbox dalında `flxc_send` yerine `flxc_bot_sandbox_out( $state, $numara, $ad, $metin, $tür )` çağırır.
- Sekme başına düşünme seviyesi (rol varsayılanı / kapalı / düşük / orta / yüksek) ve "Her turdan sonra iz mesajı": açıkken turun izi (düşünme, araç girdi → sonuç, süre, token) sohbette ayrı bir kutu olarak görünür, modele gitmez.
- Benchmark çok kişili senaryolar: "Diğer kişiler" (anahtar, staff/donor, ad, numara) ve her müşteri mesajında "kim yazıyor" seçimi. Kişiler ortak kayıtları görür, birine giden mesaj onun geçmişine düşer ve transkriptte "→ kişi (giden mesaj)" olarak görünür. Yeni beklenti "Giden mesaj": `kişi`, `kişi: ifade|ifade`, `!kişi`.
- Benchmark'ta "⏩ İleri sar" mesajı (30m, 12h, 2d): model çağrılmaz, ortak test saati (`clock`, `flxc_bot_sandbox_now()`) ilerler ve eklentiler `flxc_bench_advance` filtresiyle zamanı gelen otomasyon mesajlarını döndürür. Durum beklentileri `flxc_bench_state_keys` / `flxc_bench_state_has` filtreleriyle genişletilebilir (kurban aşamaları gibi).
- Hazır senaryo p7: personel bağışı açar, ödeme mesajı bağışçının sohbetine düşer, bağışçı oradan devam eder.

## 1.56.0
- Asistanın bir turdaki adım sayısı artık sabit 5 değil: sınırı süre bütçesi belirler, yalnız yüksek bir emniyet tavanı var (Ayarlar › Asistan "Bir cevaptaki adım için emniyet tavanı", varsayılan 40). Aynı araç aynı girdiyle üçüncü kez çağrılırsa döngü durdurulur.
- Süre dolduğunda araçlar çalıştıysa iş yarıda bırakılmaz: kişiye "Biraz uzun sürüyor, devam ediyorum" gider, yapılanların özeti saklanır ve iş arka planda yeni bir turla (yeni istek) kaldığı yerden sürer. Üst üste en çok 3 devam (`flxc_bot_cont_max`).
- Düşünme (reasoning) seviyesi rol başına seçilir: Bağışçı, Personel ve eklentilerin `flxc_bot_roles` / `flxc_bot_role` ile eklediği roller; kapalı / düşük / orta / yüksek, varsayılan herkes düşük. Düşünme açıkken cevap sınırı seviyeye göre büyür.
- Kişi bazında kurallar: numara, düşünme seviyesi ve "trace". trace açıkken her asistan turundan sonra ayrı bir WhatsApp mesajı düşünme özetini ve her araç çağrısını (girdi → sonuç, süre, token, maliyet) gösterir. Bu mesajlar `source = trace` ile kaydedilir; asistanın geçmişine, kişi hafızası özetine ve kapanış kontrollerine girmez (`flxc_bot_hidden_sources`).
- Her asistan turunun izi (model, düşünme özeti, araç adı + girdi + sonuç, süre, token, hata) arka plan işi kaydına sıkıştırılmış olarak yazılır (jobs.trace, DB 11) ve silinmez. Asistan › Arka plan'da "İz" düğmesiyle adım adım açılır, metni kopyalanabilir. REST `GET flx-chat/v1/jobs/{id}/trace`. Kart numarası, IBAN, şifre/kod alanları maskelenir.
- Asistanın onay bekleyen son mesajına bırakılan 👍 / ✅ / ❤️ / 👌 / 🤲 tepkisi "evet", 👎 / ❌ "hayır" sayılır ve asistan turu başlar (önceden tepki yalnız mesaja işleniyordu). Eski (24 saat), onay beklemeyen ya da sonrasında yazılmış mesaja tepki yok sayılır. Ayar: "Asistanın sorusuna 👍 / ✅ tepkisi evet sayılır" (varsayılan açık).

## 1.55.4
- Asistan eski bir şikâyet yüzünden yeni ve normal isteği ekibe devretmez. Uzun aradan (6 saat, `flxc_bot_session_gap_hours`) sonra gelen mesajın ya da ekibin asistanı yeniden açmasının ardından modele "önceki konuşma kapandı, eski şikâyet/devir yeni isteği devretme nedeni değil" notu gider. Şikâyet istisnası yalnız kişinin şu anki mesajlarına bakar. "Asistan açıldı" sistem notu artık `bot_on` meta'sı taşır (eskiler metinden tanınır).
- "X adına N adet sertifika oluştur" yeni bağış isteği sayılır: asistan set_order ile X adına N adet özet çıkarır, onay alıp bağışı açar; mevcut kaydı değiştirme isteği sanıp ekibe aktarmaz.
- Ekip grubuna devir bildirimi Evolution'da 400 "[object Object]" ile reddedilirse etiketsiz bir kez daha denenir, yine olmazsa bildirim numaralarına tek tek gider. Ayrıntısız hata okunur bir sebeple yazılır.

## 1.55.3
- Yönetim ekranları için dil katalogları güncellendi.


## 1.55.2
- AI asistan ve öneriler, sitede kendi anahtarı yokken FluxWP hesabının Flux Cloud AI kredisiyle çalışır (Flux AI 0.36+): "Yapay zekâ anahtarı ya da modeli girilmemiş" uyarısı kredi açıkken çıkmaz. `flxc_ai_provider_usable()`.

## 1.55.1
- Asistanın kart ödeme bağlantısı Flux POS "Kart ile öde" yöntemini kullanır (Flux Donate'in iyzico yöntemi kaldırıldı). Yöntem kapalıysa kart bağlantısı verilmez; `flxc_pay_card_gateway` filtresi değişmedi.

## 1.55.0
- Asistan kişinin para birimini hatırlar: Türkçe yazana TL gösterilir; yabancı dilde yazana (site birden fazla para birimi sunuyorsa: Flux Donate'ta bağışçının seçebildiği ve türde elle fiyatı girilmiş TL/USD/EUR) fiyattan önce hangisini istediği sorulur. Seçim kişide kalıcı saklanır (yeni `set_currency` aracı, kişi hafızasında "para birimi"), sonraki fiyat listesi, özet, bağış kaydı ve ödeme o para biriminde olur. Kur çevrimi yok; fiyatı o para biriminde girilmemiş seçenek sunulmaz. Para birimi değişirse seçili bağış yeniden hesaplanır.
- Kişinin son konuşma dili kişi hafızasına da yazılır ("konuşma dili"). Hatırlatıcı artık kişinin son dilinde ve para biriminde gider; hatırlatıcıdaki hazır mesajlar (fiyat listesi vb.) da o dile çevrilir. Başka modüller için `flxc_chat_lang( $chat )` ve `flxc_chat_currency( $chat )`.
- `flxc_create_donation` `currency` alır (Flux Donate'taki elle fiyat). Birden fazla para biriminde `donation_options` önbelleğe girmez.

## 1.54.3
- Asistan kişinin dilinde kalır: sohbet sitenin dilinden farklıysa (ör. İngilizce) talimata "yalnız bu dilde yaz; belirsiz ya da çok kısa mesajda ("no", "ok") da bu dilde kal; site dilinde kelime ya da parantez içinde karşılık ekleme" satırı eklendi. Model "no no no" gibi mesajda Türkçeye dönüyor ve "tree donations (fidan bağışı)" yazıyordu.

## 1.54.2
- Sesli mesaja çift cevap giderdi: dil tespiti tur başında okunmuş eski sohbet kaydını geri yazıp "son işlenen mesaj" işaretini geri sarıyordu, aynı mesaj ikinci kez cevaplanıyordu ("mesajınızın tamamı ulaşmadı"). Dil artık güncel kayıttan okunur; ayrıca bir çalıştırma aynı gelen mesajı iki kez işlemez.
- Ses çevirisi hız sınırında (429) ve geçici sağlayıcı hatasında (5xx) en fazla 2 kez yeniden denenir (1 sn, 2 sn bekleyerek); düzelmezse yedek ses modeline geçer. Toplam süre ~35 sn ile sınırlı.
- Sohbetteki sistem notu "Provider returned error" yerine sebebi söyler (ör. "Google AI Studio hız sınırına ulaşıldı…"); metin Flux AI 0.35.2'den gelir.

## 1.54.1
- Sol menü daraltma (uygulama şeridi) kapalıyken sohbet ekranı sol menünün ve üst çubuğun üstüne taşmaz, içerik alanında kalır.

## 1.54.0
- Sohbetler ekranı klasik WhatsApp düzeninin birebir aynısı: sohbet listesi, filtre çipleri, açık sohbet, balonlar, yazma alanı (emoji, hızlı yanıt çipleri, ek, ses kaydı), kişi bilgisi paneli, koyu tema ve mobil görünüm.
- Liste önizlemesi son mesajı gösterir (telefon numarası yerine). Hızlı yanıt çipleri kullanım sayısına göre sıralanır.
- Kişi bilgisinde personel bağlantısı ve hızlı yanıt çipleri ayarı GraphQL üzerinden.

## 1.53.0
- Sohbetler sayfası artık her zaman yeni React ekranı (masaüstü ve mobil uygulamayla aynı) ve Flux GraphQL ekran kabuğunda açılıyor; diğer Flux ekranlarından tıklayınca yerinde açılır.
- Eski klasik sohbet arayüzü (app.js) ve Ayarlar'daki "Yeni arayüz (deneysel)" seçeneği kaldırıldı. Flux GraphQL yoksa uyarı gösterilir.

## 1.52.2
- Uyarı rozetlerinin (sekme güncelleme sayacı, yavaş istek işareti) içindeki yazı beyaz; koyu modda rozet zemini daha koyu amber. Ortak modül paketi yenilendi.

## 1.52.1
- Panel yüzeyleri (düğme, etiket, kenarlık) krem yerine nötr gri; ortak modül paketi yenilendi.

## 1.52.0
- WhatsApp asistanı kişinin dilinde: kişinin dili gelen mesajdan ücretsiz tespit edilir (yazı sistemi + sık kelimeler) ya da model araçta `lang` verir; sohbette saklanır. Sistemin gönderdiği hazır mesajlar (fiyat/fidan listesi, bağış özeti, ödeme ve IBAN mesajları, iptal, devir, günlük sınır, dekont cevabı, yedek mesaj) artık site dilinde değil kişinin dilinde gider. Personelin gördüğü sistem notları site dilinde kalır.
- Değişkenli çeviri şablonu: rakam, tutar, IBAN, link, e-posta, `{değişken}` ve isimler çeviriden önce `{{n}}` olur; şablon dil başına bir kez AI ile çevrilip saklanır (`flxc_tr_<dil>`, Redis gerekmez), gönderirken güncel değerler yerine konur. Fiyat değişince yeni çeviri gerekmez. Yer tutucusu eksik ya da fazladan rakam/link içeren çeviri kullanılmaz, kaynak metin gider: fiyatı model yazmaz. Yedek mesaj yalnız saklanan çeviriyi kullanır (AI hatasında beklemez).
- Bağış kaydına sohbetin dili yazılır (Flux Donate `meta.lang`): sertifika ve bilgilendirmeler de o dilde gider.
- Araç sonucu önbelleği: `donation_options`, `payment_info`, `search_site`, `read_doc` 10 dk saklanır (kalıcı nesne önbelleği varsa orada); tür, ayar, ödeme ayarı, vekâlet metni ya da yazı kaydedilince boşalır. Test sohbetinde kullanılmaz.
- Özetteki sabit Türkçe kelimeler ("Toplam", "adet", "Bağışçı", "en az") çeviri dosyasına alındı. Sistem kontrolünde "Asistanın dilleri" satırı (dil başına şablon sayısı).
- Filtreler: `flxc_bot_lang`, `flxc_bot_lang_tools`, `flxc_tr_skip`, `flxc_bot_tool_cacheable`; yardımcılar `flxc_tr()`, `flxc_tr_many()`, `flxc_in_lang()` (docs/cagri-merkezi/KURULUM.md §11).

## 1.51.0
- Canlı akış (Docker siteler, Flux Realtime): sohbet, mesaj ya da durum değişince açık WhatsApp ekranı sıradaki yoklamayı beklemeden hemen güncellenir (`chat.inbox` sinyali, yalnız `flxc_use` olanlara; sinyalde sohbet numarası, ad ya da metin yok, veri yine yetkili GraphQL'den gelir). Bağlıyken yoklama 120 sn güvenlik ağına iner, bağlantı koparsa eski aralığa döner. Flux Realtime yoksa (Hostinger, Redis'siz) hiçbir şey değişmez.

## 1.50.1
- Güvenlik: bağlantı önizlemesi ve profil fotoğrafı indirme, ortak denetimli istekten (flx-brand `flx_safe_remote_get`) geçer. Mesajdaki adres iç ağa, bulut metadata adresine (169.254.169.254) ya da IPv6 özel aralıklarına çözülüyorsa ve yönlendirme oraya gidiyorsa istek atılmaz.

## 1.50.0
- WhatsApp asistanı vekâlet isteyen türlerde (kurban) bağışı artık kendisi açar: özetin sonunda sitedeki vekâlet metni çıkar, kişi açıkça onaylayınca kayıt açılır ve onay bağışa yazılır (`create_donation` yeni `proxy_consent`). Onay yoksa kayıt açılmaz; sitede vekâlet metni yoksa eskisi gibi ekibe devreder.
- Eklentiler asistana kendi araçlarını ekleyebilir: `flxc_bot_tools`, `flxc_bot_tool_call`, `flxc_bot_rules` (docs/cagri-merkezi/KURULUM.md §11).

## 1.49.0
- Sohbet, mesaj ve canlı güncelleme GraphQL'de (`flxChats`, `flxChat`, `flxChatMessages`, `flxChatUpdates`). Temsilci başkasının sohbetine liste, sayım, `node`, güncelleme veya mesaj sorgusuyla ulaşamaz.
- `flxChatUpdates` kesilince `rev` artan sırayla devam rev'i verir. İstemci 10 saniyede bir sorar, sekme gizliyken durur.
- React WhatsApp ekranı bu sorguları kullanır. wp-admin varsayılanı klasik sayfadır. Gömülü ekran paketi yeniden üretildi; eski paket ham metin anahtarları (`inbox.title`) gösteriyordu.
- Gizli sohbet: numarayla sohbet açan mutation başkasının sohbetini döndürmez ve adını değiştirmez. Sesli not da dosya türü ve boyut denetiminden geçer.
- Bağış ve sertifika kaydı mevcut PHP'yi çağırır. Rapor, ayar ve asistan sayfası sonraki bölüm.

## 1.48.1
- Düzeltme: AI asistan benchmark ekranındaki (Gruplar) ve diğer onay kutuları tiksiz dolu kare görünüyordu; ekranın kendi sıfırlama kuralları ortak onay kutusu stilini eziyordu. Artık hepsi ortak görünümde.

## 1.48.0
- Düzeltme: kişi bilgisinde fotoğrafın üzerine gelince çıkan halka tam daire değildi (alttaki boşluk yüzünden aşağı kayıyordu).
- Toplu gönderimden (Flux Mail kampanyası, CRM etkinlik gönderimi) gelen mesajın balonunun üstünde gönderim başlığı küçük bir etiket olarak görünür; uzunsa "…" ile kesilir, tamamı üzerine gelince görünür. Tıklayınca gönderim detayı yeni sekmede açılır.
- Kaynağı veren paket için yeni filtre `flxc_message_origin` (`null`, `array( wa_id, phone, body, source, ts )`) → `array( label, url, kind )`; WhatsApp kimliği sonradan öğrenilirse `flxc_set_message_origin( $wa_id, $origin )`. Eski toplu mesajlarda etiket ilk görüntülemede bir kez sorulup saklanır (`flxc_origin_source`).

## 1.47.2
- Düzeltme: sohbete sürükle-bırakla atılan dosya, o oturumda kaç sohbet açıldıysa o kadar kez ekleniyor ve gönderiliyordu (3 sohbet açınca 1 video 3 kez gidiyordu). Bırakma dinleyicisi artık bir kez bağlanıyor.

## 1.47.1
- Fotoğraf, video ve belge indirme yeni sekme açmıyor; indirme aynı sayfada arka planda başlıyor (mesaj menüsü, önizleme penceresi, belge balonu). Kişi fotoğrafı da kişinin adıyla iniyor.

## 1.47.0
- Kişi profil fotoğrafları sunucuda önbelleklenir. WhatsApp'ın fotoğraf adresi tarayıcıya hiç gitmez; fotoğrafı sunucu indirir, panel yalnız sitenin kendi adresinden alır (süresi dolan WhatsApp adresi yüzünden kırık fotoğraf da kalmaz). Adres fotoğrafın özetini taşır, tarayıcı uzun süre önbellekte tutar.
- Sohbet açılınca fotoğrafın güncelliği sunucuda kontrol edilir (sohbet başına en sık 10 dakikada bir); değiştiyse listede, başlıkta ve kişi bilgisinde hemen yenilenir.
- Sayfa açıkken arka planda hafif kontrol: listedeki sohbetlerden en eski kontrol edilen birkaçı (istekte en fazla 6, kullanıcı başına 20 sn'de bir, sekme gizliyken beklenir, sayfa başına en fazla 20 tur). Yeni uç nokta `POST /avatars/check`, fotoğraf `GET /chats/{id}/photo`.
- Kişi bilgisinde fotoğrafa basınca büyük önizleme açılır.
- Medya tek kopya saklanır: dosya adı içeriğin özeti (`files/<ab>/<sha1>.<uzantı>`). Aynı video Çağrı Merkezi'nden ya da kampanyadan yüzlerce kişiye gitse de diskte bir dosya olur; gelen medyada da aynı. Sohbet geçmişi temizlenince dosya, başka mesaj kullanmıyorsa silinir.
- Eski medya (her mesaja ayrı kopya) yönetici sayfaları açıldıkça arka planda küçük parçalarla tek kopyaya taşınır (30 sn'de bir, parça başına en fazla 150 mesaj / 8 sn). Kopya ancak hiçbir mesaj artık onu göstermiyorsa silinir; sonuç `flxc_media_dedupe` seçeneğinde (taşınan, birleşen, kazanılan bayt).
- Giden mesaj ulaşınca / okununca zamanı mesaj meta'sına `delivered_at` / `read_at` (Unix sn) olarak yazılır (Flux Mail gönderim panosu için).
- Yeni filtreler `flxc_avatar_open_ttl`, `flxc_avatar_stale_ttl`, `flxc_chat_avatar_url`.

## 1.46.0
- Açık sohbet adreste görünür (`admin.php?page=flx-chat&chat=123`). Sayfayı yenileyince aynı sohbet açılır; bağlantıyı ekip arkadaşına gönderince doğrudan o sohbet açılır.
- Tarayıcının geri/ileri düğmeleri sohbetler arasında gezer. Telefonda geri önce listeye döner, adresle açılan sohbette de.
- Silinmiş ya da yetkisiz bir sohbetin bağlantısı açılırsa hata gösterilir ve adres listeye döner.
- Kayıtlar › Sertifikalar: satıra tıklayınca menü yerine sertifika penceresi açılır (Bağışlar gibi): görsel (büyütülür), numara, ad, durum, tarih, görüntülenme, kaydı açan, bağlı bağış (tıklayınca bağış penceresi), tüm gönderimler (kanal, alıcı, kim, hata), kişi/referans ve sertifika bilgileri. Altta sohbete ekleme düğmeleri, sohbeti/sertifikayı/listeyi açma.
- Sertifika satırında gönderim durumu (gönderildi/gönderilemedi sayısı) ve bağlı bağış özeti görünür.
- Açılır menüler artık sol menü genişliği kadar sağa kaymaz; düğmenin yanında açılır, ekrandan taşmaz.
- Mesaja sağ tıklayınca mesaj menüsü imlecin yanında açılır (metin seçiliyse ya da bağlantıdaysa tarayıcı menüsü kalır).
- Düzenle artık fotoğraf, video ve belge açıklamasında da var (WhatsApp açıklamayı da düzenletir). Kampanya, Flux Mail ve asistan üzerinden giden mesajları yönetici düzenleyebilir.
- Dosya sürükle-bırak / yapıştır / seç: tam ekran pencere yerine yazma alanının üstünde küçük ek kartları (fotoğraf, videonun ilk karesi, belge adı). Her kartta kaldır düğmesi ve altında yükleme çubuğu; dosya eklenir eklenmez sunucuya yüklenir. Hepsi yüklenmeden Gönder pasif; yüklenemeyen kartta "Yüklenemedi", tıklayınca yeniden dener. Yazılan metin ilk eke açıklama olarak gider. En fazla 10 dosya.
- Yeni uç noktalar `POST /uploads` (ön yükleme, token 1 saat, yalnız yükleyen kullanır) ve `DELETE /uploads/{token}`; `POST /chats/{id}/messages` `upload` token'ı kabul eder. Gönderilmeyen ön yüklemeler 2 saat sonra silinir.

## 1.45.0
- Fotoğraflı ve videolu mesajlarda balon medya genişliğinde (WhatsApp gibi): uzun açıklama metni artık balonu genişletmez, medyanın altına sarılır. Gelen ve giden mesajlarda, masaüstü ve mobilde aynı.
- Video balonda oynamaz: ilk kare (ya da WhatsApp küçük resmi), oynat simgesi ve süre görünür. Tıklayınca önizleme penceresi açılır ve video orada oynar. Fotoğraf da aynı pencerede tam boy açılır.
- Önizleme penceresinde üstte gönderen ve tarih, altta mesaj metni (kaydırılabilir), indir ve kapat düğmeleri. Esc ya da boşluğa tıklama kapatır.
- Gelen videolarda WhatsApp'ın verdiği en/boy ve küçük resim saklanır; önizleme video yüklenmeden doğru oranda görünür.
- Mesaj düzenleme: giden metin mesajında menüde "Düzenle" (WhatsApp gibi gönderimden sonra 15 dakika; süre dolunca seçenek görünmez). Pencerede kalan süre sayılır, Ctrl/Cmd+Enter kaydeder. Mesaj kişinin telefonunda da değişir; panelde "düzenlendi" yazar. Yalnız gönderen ya da yönetici düzenleyebilir; Evolution hattında çalışır (Cloud API ve site sohbetinde yok). İlk metin sunucuda saklanır.
- Karşıdan gelen düzenlemeler `messages.update` ve `messages.edited` olaylarıyla da yansır. "düzenlendi" etiketi artık metnin üstüne binmez.
- Yeni filtre `flxc_edit_minutes` (0 = düzenleme kapalı), yeni olay `flxc_message_edited`.

## 1.44.0
- Flux Mail IPTAL uyumu (Flux Mail 1.17.0+). Kişi yalnız IPTAL / BAŞLA yazarsa asistan, karşılama ve mesai dışı yanıtı cevap yazmaz; onayı Flux Mail gönderir. Komutun yanında soru da varsa ya da "bağışımı iptal etmek istiyorum" gibi bir cümleyse asistan normal cevap verir.
- Flux Mail gönderimleri (kampanya, IPTAL onayı; kaynak `flx-mail`) asistanı susturmaz. Onay mesajının bildirimi Flux Mail kimliği kaydetmeden gelse de (2 dk içinde, metin aynıysa) telefondan yazılmış sayılmaz.
- IPTAL yazmış kişiye hatırlatıcı gitmez (iş "atlandı" olur, hatırlatıcı silinmez; BAŞLA yazınca yeniden gider). Kişi kendisi yazarsa asistan cevap verir ama kendiliğinden kampanya / bağış çağrısı önermez.
- `flxc_external_source` filtresi numara ve metni de alır (`$source, $wa_id, $phone, $body`). Flux Mail gönderimin yankısı kimlik kaydından önce gelse de mesajı tanır, kampanya mesajları da asistanı susturmaz. Eski 2 argümanlı filtreler çalışır.
- Kişi bilgisinde "Tanıtım mesajları: Kapalı (kişi IPTAL yazdı)" satırı, Flux Mail IPTAL listesine bağlantıyla.
- Flux Mail kurulu değilse ya da eski sürümse hiçbir şey değişmez.

## 1.43.3
- Flux Donate içe aktarımındaki eski bağışlar için referans personele "bağış ödendi" ve adına bağış yapılan kişiye sertifika WhatsApp'ı gitmez (`flx_silent`).

## 1.43.2
- Hatırlatıcıyı kapatma: kişi "kapat", "kapat istemiyorum", "istemiyorum", "iptal", "vazgeçtim", "gerek yok" gibi kısa bir sözle hatırlatıcıyı istemediğini söyleyince asistan onay sormadan hemen kapatır ve tek cümleyle bildirir. Az önce kurulan hatırlatıcıdan sonra gelen "kapat" artık "kapatma" diye okunmaz; gerçekten belirsizse tek kısa soru sorar, itirazda ("niye kapatmadın") açıklama yapmadan kapatır. `reminder_cancel` aracında `id` zorunlu değil, verilmezse en son kurulan durdurulur.
- 🙏 yasak: asistan tepki olarak yalnız 👍 ve 🤲 kullanır (önceden 🙏 ❤️ 🌱 de vardı). 🙏 asistanın hiçbir mesajında gitmez; metinde kalırsa gönderimden önce 🤲 olur. Yeni filtre `flxc_bot_banned_emojis` (yalnız ekler; 🙏 hep yasak). `flxc_bot_react_emojis` filtresiyle yasaklı emoji eklenemez.
- Benchmark: 4 yeni senaryo (r1 "Kapat istemiyorum", r2 "vazgeçtim", r3 yanlış anlamadan sonra itiraz, e1 veda tepkisinde 🙏 yok), yeni başlangıç durumu "Etkin hatırlatıcı", yeni durum kontrolleri "Hatırlatıcı durduruldu" ve "🙏 yok".

## 1.43.1
- Tarayıcının onay/uyarı/giriş pencereleri (confirm, alert, prompt) yerine ortak FluxWP modalı (flx-brand flxDialog): yeni tarz, telefonda alttan açılır, koyu modla uyumlu. Silme gibi geri alınamaz işlemlerde kırmızı onay düğmesi.

## 1.43.0
- Contact names come from the shared FluxWP people table (one record across Flux CRM, Certificates, Donate and Commerce). Without it the old order stays: Certificates person, CRM contact, Donate donor.
## 1.42.1
- Kendi WhatsApp hattının API anahtarı ve webhook gizli anahtarı artık şifreli saklanır. Eski kayıtlar çalışır ve bir sonraki kayıtta mühürlenir. WordPress tuzları değişirse anahtarı yeniden girin.
- Sertifika eklentisi yokken telefon kuralı onunla aynıdır. Geçerli numaralar aynı kalır; eksik ya da bozuk Türkiye numarası artık kabul edilmez.
- Sohbet API yanıtları ve dışa aktarma ortak önbelleksiz başlıkları kullanır. Kendi önbellek başlığı olan uçlar aynı kalır.

## 1.42.0
- Hatırlatıcı sormadan kurulur: kişi "önümüzdeki ay hatırlatın", "ayın 15'inde hatırlat" deyince asistan onay ve gün sormaz, hatırlatıcıyı hemen kurar ve hangi gün yazacağını söyler. Gün verilmemişse ayın 1'i (tek seferlikte gelecek ayın 1'i). Kişi sonradan farklı gün/saat/sıklık söylerse yeni hatırlatıcı açılmaz, aynı kayıt güncellenir. `reminder_set` aracında `confirmed` kalktı.
- Sohbet tamamlandı durumu (yumuşak kapanış): vedalaşma bitince asistan sohbeti "tamamlandı" işaretler (`close_chat`). Sonraki "iyi günler", "her zaman", "Allah razı olsun" gibi mesajlara yeniden veda yazmaz; ilk ikisine emoji tepkisi bırakır, sonra sessiz kalır. Kişi soru ya da yeni bir konu yazarsa durum kalkar, asistan normal devam eder. Sohbete asistan dışı bir mesaj gidince de (sertifika, bağış onayı, temsilci ya da telefondan yazılan mesaj) durum sıfırlanır. Ek olarak 12 saat sonra kendiliğinden kalkar. Sonraki kapanış mesajlarında model çağrılmaz (maliyet yok).
- Emoji tepkisi: asistan mesaja tepki bırakabilir (`react`): "tamam" için 👍, teşekkür ve dua için 🤲. Ayarlar › AI asistan'da açılıp kapanır (varsayılan açık). İzinli emojiler 👍 🤲 🙏 ❤️ 🌱 (1.43.2: yalnız 👍 🤲).
- Etkinlik konumu: site aramasında etkinlik sonuçları artık Flux Certificates etkinlik kaydından tarih, saat, konum adı, adres ve harita linkiyle gelir. Konum girilmemişse asistan "henüz açıklanmadı" der, uydurmaz. Önceden konum yazı içeriğinde olmadığı için soru cevapsız kalıyordu.
- Dekont: kişinin siteden yüklediği dekontu WhatsApp'tan yeniden göndermesi artık "daha önce yüklenmiş" uyarısı vermez (aynı kişi, aynı bağış). Sohbette bağış seçili değilse kişinin ödeme bekleyen kendi bağışı esas alınır, tutar onunla karşılaştırılır. Aynı dekont başka bir bağış ya da başka kişi için gelirse uyarı sürer.
- Asistan her mesajda hitabı tekrarlamaz; etkinlik tarih/saat/konum sorularında site aramasını kullanır.
- Benchmark: yeni grup "Kapanış, tepki ve hatırlatıcı" ve 12 yeni senaryo (veda döngüsü, sessiz kapanış, dua/tamam tepkisi, kapanıştan sonra yeni soru, sormadan hatırlatıcı, gün güncelleme, etkinlik konumu, kendi dekontu). Eski `t7` yerine `t9`. Test sohbeti ve benchmark tepkiyi ve kapanışı gösterir.
- Yeni filtreler: `flxc_bot_react_emojis`, `flxc_bot_closed_ttl`, `flxc_bot_closer_emoji`, `flxc_site_item`. Yeni ayar `bot_reactions`.

## 1.41.0
- İsimsiz sohbetlere ad: sohbet açılırken ya da daha önce isimsiz açılmış sohbete bağış/sertifika gönderilirken ad otomatik dolar (gönderen kaydın adı; yoksa numaraya göre Flux Certificates kişi kaydı, Flux CRM kişisi, Flux Donate bağışçısı). Elle girilmiş ad ezilmez.
- Tek seferlik güncelleme: adı boş, numarası bağış/sertifika kayıtlarında olan mevcut sohbetler 200'erli parçalarla adlandırılır (admin sayfası açılınca ve arka plan işinde).
- Asistan: kişi "benim adım X" derse ad kayda geçer (boşsa doldurur, yalnız ad varsa "Selma" → "Selma Öztürk" tamamlar). Kayıttaki ad yalnız kişi kendi adını açıkça düzeltirse değişir (`save_details` `correct_name`). Hitap/lakap (Hacı Abi, Ayşe Hanım) kişi adı olmaz; başkası adına verilen isimler yazılmaz; personel sohbetinde ad değişmez.
- Kişi değişiklik geçmişi: ad, notlar, etiketler, atanan temsilci, telefon, personel bağlantısı, kara liste ve asistan hafızasındaki her değişiklik kim (personel adı / Asistan / Sistem), ne zaman, eski → yeni olarak kaydedilir; Kişi bilgisi panelinde "Değişiklik geçmişi" bölümünde görünür. Not yazarken aynı kişinin 10 dk içindeki düzeltmeleri tek satırda birleşir.
- Yeni tablo `flxc_contact_log` (DB sürümü 10), eylem `flxc_contact_changed( $chat_id, $field, $old, $new, $by )`; `flxc_update_chat()` üçüncü parametre `$by` (source staff|ai|system|contact, user_id, note).

## 1.40.1
- Çevirilerde yer tutucuların (%s, %d, {ad}) yanında silinmiş boşluklar geri geldi (TR, DE, ES, FR, PT, RU, AR); .po/.mo/.l10n.php/JSON paketleri güncellendi.

## 1.40.0
- Assistant stays on for new contacts: certificates, donation approval messages, tracking files and other plugin sends no longer pause the assistant. Only a message an agent writes (typed, quick reply, AI suggestion, record message) or a message typed on the phone pauses it. Blocklist, handoff and the per-chat off switch work as before.
- Chats that were paused only by such automatic sends are turned back on once after the update.
- New filter `flxc_bot_pause_sources` (default `agent`, `quick`, `ai`, `record`).

## 1.39.0
- Call centre: clicking a donation record opens a detailed donation window: amount and status (receipt awaiting approval and awaiting payment shown apart), date, order, confirmation code, source, who entered it, items (on behalf of), receipts, certificates, donor and referral, note. From there you can open the chat, open the donation record or mark it paid.
- Donation rows show a referral chip; when the gift has none, the donor's earlier referral is shown dimmed.
- New REST route: GET /flx-chat/v1/records/donations/<id>. The chat screen opens straight to a chat when called with ?phone=.

## 1.38.2
- Experimental Flux panel: when `assets/flux/chunks.json` marks a chunk build, the chat screen loads `flux-modules.js` as an ES module and each module screen as its own hashed file. Mount options are stored before the module runs and the screen mounts once. Without the manifest, the page still loads the single classic script.

## 1.38.1
- Live inbox polling still checks once a minute in a background tab (so new-message notifications keep working) and checks immediately when the tab is visible again. The 3 s interval stays only while a reply is changing; otherwise the wait steps up to 15 s. Errors and HTTP 429 back off exponentially up to 60 s, and a sync never overlaps the previous request.

## 1.38.0
- Message deletion: every message menu now has "Delete". Sent messages can be deleted for everyone (WhatsApp turns them into "This message was deleted" on the contact's phone) within WhatsApp's limit of about 2 days and 12 hours. After the limit, for received messages, on channels without support (Cloud API, site chat) or for agents deleting someone else's message, the dialog says why and offers "Hide in the panel only"; the message stays on the contact's phone.
- New setting (General › Behavior): "Delete for everyone time limit (hours)", default and maximum 60, 0 turns delete for everyone off.
- Nothing is hard-deleted: the row and its media file stay in the database, the original type/text are kept in the message meta with `deleted_scope` (contact, phone, everyone, panel), `deleted_by` and `deleted_at`. Notes deleted from now on keep their text too.
- Chat view: deleted messages (by the contact, from the phone or from the panel) are folded into a single "This message was deleted · Show" line; clicking it opens the original content with who/when it was deleted, the header folds it back. AI still never reads deleted messages.
- Developer: REST `DELETE messages/{id}?scope=everyone|panel`, `flxc_soft_delete_message()`, `flxc_evo_delete_for_everyone()`, filter `flxc_conn_can_revoke`, action `flxc_message_deleted`; messages carry `del` ({scope, by, at, atText, ago}) and `revokeUntil` (ms).

## 1.37.4
- Remove legacy translation response framing from source IDs and all language packs; headings no longer display literal newline escapes.
- Refresh current English and Turkish product screenshots and browser walkthroughs, including mobile and dark views.


## 1.37.3
- Add native WordPress language packs for German, Spanish, French, Brazilian Portuguese, Japanese, Simplified Chinese, Arabic and Russian. English-keyed JSON catalogs preserve legacy gettext compatibility; no Flux Lang dependency.

## 1.37.2
- Mesajlar: hiç kanal kurulu değilken WhatsApp'a özel uyarı yerine genel not ("Henüz iletişim kanalı kurulmadı — iletişim ayarlarından bir kanal kurun"). WhatsApp koptuysa eski uyarı kalır.

## 1.37.1
- Güvenlik (CodeQL): stüdyo sekmesi `switch` ile seçilir.

## 1.37.0
- Site sohbeti kanalı: Flux AI Chatbot'ta asistan ziyaretçiyi temsilciye devredince sohbet gelen kutusuna "Site sohbeti" olarak düşer; temsilcinin cevabı, dosyası, "yazıyor…" ve okundu bilgisi sitedeki sohbet penceresine gider. Ekip bildirimi ve grup aynası bu sohbetlerde ilk WhatsApp hattını kullanır; çağrı merkezi asistanı site sohbetlerine karışmaz.
- Tek gelen kutusu: çağrı merkezi tüm kanalları (WhatsApp, site sohbeti, ileride Instagram, e-posta…) aynı listede gösterir. Birden çok kanal açıkken her sohbetin avatarında kanal ikonu, sohbet başlığında ve kişi bilgisinde kanal etiketi, süzgeç şeridinde kanal düğmeleri (yalnız WhatsApp / yalnız site sohbeti) var. WhatsApp kurulmamış ama site sohbeti açıksa "WhatsApp bağlantısı kurulmadı" uyarısı çıkmaz; boş ekran metni kanallara göre.
- Geliştirici: yeni kanallar `flxc_channels` filtresiyle kaydolur (label, icon, color, active, conns); `flxc_channels()`, `flxc_chat_channel()`, bootstrap'te `channels`, `chats` ucunda `channel` süzgeci.
- Geliştirici: sanal kanallar için `flxc_virtual_conn` (bağlantı id'si sanal mı) , `flxc_virtual_request` (Evolution v2 isteğini kanal eklentisi cevaplar) ve `flxc_virtual_label` (listede numara yerine görünen etiket) filtreleri, `flxc_is_virtual_conn()`; sohbet satırında `channel` (whatsapp | web).

## 1.36.1
- Personel bağlama: sohbet personele bağlansa da asistan önceki "personel olarak tanınmıyor" cevaplarına bakıp yine reddediyor, ekibe devrediyordu. Bağlama anı artık konuşma geçmişinde asistana not olarak görünür; personel talimatı önceki ret cevaplarının geçersiz olduğunu, yetki sorgulayıp devretmemesini ve yarım kalan isteğe (ör. başkası adına bağış) devam etmesini söyler.
- Sohbet ekranı: yapışkan tarih etiketi ("Bugün") altındaki balonun başlığını örtüyordu. Etiket artık yalnız kaydırırken görünür (WhatsApp gibi), durunca kaybolur.

## 1.36.0
- Personel tanıma: WhatsApp numarayı gizlediğinde (gizli numara, @lid) asistan personeli numaradan tanıyamıyordu; rol güncellense de "bu numara personel olarak tanınmıyor" deyip duruyordu. Kişi bilgisi panelinde yeni "Personel" alanı: yönetici sohbeti bir personele bağlar, asistan personel araçlarını (başkası adına bağış, bağışçılarım, rapor) açar. Numarası bilinen sohbette numara önceliklidir. Bağlama/kaldırma sohbete sistem satırı olarak yazılır.
- Gizli numaralı sohbette asistan sebebi söyler (WhatsApp numarayı gizliyor), "tekrar dene" denince aynı cümleyi tekrarlamaz; kişi mesajında numara yazarsa hemen o numaraya doğrulama kodu gönderir.
- Normal bağış akışı: ödeme linki ve havale bilgileri yalnız o sohbete gider; asistan artık "X'in numarasına gönderilecek" demez. Özette "Bağışçı" satırı korunur (kayıt ve havale açıklaması bu adla açılır).

## 1.35.10
- Eksik çeviriler eklendi. Arayüz WordPress dilini izler: Türkçe sitede Türkçe, İngilizce sitede (en_US ve en_GB gibi) İngilizce metin gelir.


## 1.35.9
- Güvenlik (CodeQL): Asistan stüdyosunda sekme adı yalnız bilinen sekmelerden seçilir.

## 1.35.8
- Metinler: MCP sunucusu artık Flux AI & MCP eklentisinde; "Flux SEO & MCP" ve "Flux AI ›" adresleri "Flux AI & MCP" oldu.

## 1.35.7
- Tarih ve "… önce" metinleri artık kullanıcının dilinde, tek ortak yardımcıdan (FluxWP `flx_date` / `flx_time_ago`, flx-brand 1.1.0): "31 minutes önce", "August 10" gibi Türkçe/İngilizce karışımı kalmadı; çekirdek dil paketi inmemiş olsa da TR ve EN ay/gün adları doğru.

## 1.35.6
- Ayarlar: etkin sekme açık zeminde okunur koyu WhatsApp yeşili.

## 1.35.5
- Ayarlar › Bağlantılar: Flux Mail veya Flux Certificates bağlantısı seçilince bağlantı kimliği yanlış okunuyordu (`flxi:`/`flxs:` önek uzunluğu), kaydetmede bağlantı boşa düşüyordu; düzeltildi.

## 1.35.4
- Koyu modda yenilemede açık tema yanıp sönmesi giderildi: kayıtlı tema, uygulama kabı çizilir çizilmez (app.js beklenmeden) uygulanır.

## 1.35.3
- Görevler modülünün varsayılan rengi yeşil yerine tema vurgusu.

## 1.35.2
- FluxWP imzası: Flux ekranlarının alt satırında küçük FluxWP logosu ve fluxwp.com bağlantısı. Ortak modül `includes/flx-brand` (kaynak FluxWP/fluxwp `tools/brand`); kurulu Flux paketlerinden en yeni sürümü bir kez yüklenir, `flx_brand_show` filtresiyle gizlenir.

## 1.35.1
- Yeni logo (FluxWP ikon seti, grup rengi). `assets/icon-pastel.svg` Flux Admin › Görünüm › Paket logoları Pastel iken kullanılır.

## Yayımlanmamış

- Benchmark'a başka eklentinin senaryoları için filtreler: `flxc_bench_groups`, `flxc_bench_default_scenarios`, `flxc_bench_turn` (senaryoda `runner`). Filtreler boşken davranış aynı; Qurban, ön ayar açık sitede kendi WhatsApp grubu senaryolarını buradan çalıştırır.

## 1.35.0

- **Yeni arayüz (deneysel):** Ayarlar › Genel'de seçilince Sohbetler sayfası eski app.js yerine masaüstü/mobil uygulamayla aynı React ekranını (`assets/flux/flux-modules.js` + `.css`, `tools/fluxapp/embed-sync.sh flx-chat` üretir) açar: `FluxModules.mount(el, { module: 'flxc-inbox', rest, nonce, locale })`. WP menüsü ve üst çubuk görünür kalır. Kapalıyken ya da dosyalar yoksa eski arayüz; filtre `flxc_flux_ui`.
- **Sohbeti dışa aktar REST'i:** `POST flx-chat/v1/chats/{id}/export` `{ format: md|json, mask, notes }` dosya döndürür (panel indirmesiyle aynı içerik; mask ve notes varsayılan açık; sohbeti görme yetkisi gerekir).

## 1.34.0

- **WhatsApp hesapları Flux Mail'de (Ahmet):** Flux Mail etkinken hat yalnız oradaki hesaptan seçilir; "Ayrı Evolution API bilgisi gir" seçeneği yalnız zaten öyle kurulmuş hatta kalır. İletişim hesabı seçili hatta "QR ile bağla" yerine İletişim › Bağlantılar bağlantısı çıkar (QR, durum, yeniden başlat, çıkış ve çoklu hesap orada). Webhook kurma, test ve içe aktarma burada kalır.
- Hat seçiminde İletişim 1.9.0 hesabının türü (Evolution API / Flux WPAPI) numarası ve durumu (bağlı, bağlanıyor, bağlı değil, sunucuda yok, ulaşılamıyor) görünür.
- İletişim'deki `flxwpapi` türündeki hesap da Evolution gibi hat olarak kullanılır (`flxi_is_evo_type` varsa ona da sorulur; ek tür için `flxc_evo_compatible_types` filtresi).
- **Resmi WhatsApp Cloud API hattı:** İletişim'de `wacloud` türünde eklenen hesap Çağrı Merkezi'nde hat olarak seçilebilir. Gelen mesajlar İletişim'in Meta webhook'undan (`flxi_whatsapp_event`) gelir, ayrıca webhook kurulmaz. Metin, alıntı, belge/fotoğraf/video (Meta'nın indirdiği 1 saatlik geçici adresle), ses, tepki, okundu ve "yazıyor…" Graph'a çevrilir. 24 saat penceresi kapalıyken anlaşılır hata yazılır. Cloud'da olmayan QR, geçmişi içe aktarma, numara kontrolü, profil fotoğrafı ve grup yansıtma bu hatta kapalı; ekip grubu yansıtması varsa ilk Evolution/Flux WPAPI hattından gider.

## 1.33.0

- **Flux App'da yerel WhatsApp ekranı:** Çağrı Merkezi `flxapp_modules` ile `flxc-inbox` olarak kaydolur (menü flx-chat, yetki flxc_use); uygulama WhatsApp menüsünü panel görünümü yerine kendi ekranıyla açar. Yeni uçlar `flx-chat/v1/app/*`: sohbet listesi (open/mine/all/unread, arama, sayfalama), sohbet + not + bağışçı özeti, mesajlar (önceki sayfa ve poll için after), gönder, okundu, asistanı aç/kapat. Sohbet görme kuralı paneldekiyle aynı (temsilci kısıtı).
- Medya (fotoğraf, ses, belge) uygulamada başlık gönderemeyen <img>/<audio> ile açılabilsin diye 1-2 saatlik imzalı adresle gelir.

## 1.32.0

- **Gizli metin gönderimi (Flux App girişi için):** yeni `flxc_send_private_text( $telefon, $metin, array( 'source' => '...' ) )`. Giriş/doğrulama kodu doğrudan WhatsApp'a gider: panelde sohbet açılmaz, mesaj kaydedilmez, telefondan dönen yankısı da kaydedilmez, asistan susturulmaz. `flxc_send_text` ile giden kod panelde herkesin göreceği bir mesaj olurdu ve o sohbette asistanı "temsilci yazdı" diye susturuyordu.
- Asistanın kendi doğrulama kodlarının yankısı da artık panelde mesaj olarak görünmez.
- Yeni filtre `flxc_bot_auto_sources`: asistanı susturmayan giden mesaj kaynakları (varsayılan bot, auto, system, api).

## 1.31.0

- **Personel @lid sohbette tanınmıyordu (Ahmet, sohbet-31):** numarası WhatsApp gizliliğiyle saklanan sohbette personel araçları açılmıyordu; WhatsApp sonradan gerçek numarayı bildirmişse de kullanılmıyordu. Artık sohbetin öğrenilen gerçek numarası personel tanımada kullanılır. Numara hiç görünmüyorsa ve kişi "personelim / referansım" derse asistan normal akışla başkası adına kayıt açmaz: Flux Roles'deki numarasını ister, kodla doğrular (verify_send/verify_check); doğrulanınca personel araçları aynı turda açılır ve staff_create_donation ile devam eder.
- **Yanlış vaat yok:** personel araçları yokken asistan "ödeme mesajları bağışçının numarasına gidecek" demez (ödeme mesajları yalnız o sohbete gider), bağışçının adını yazan kişinin adı gibi kaydetmez.
- **"Tamamı X adına" dağılımı uydurulmuyordu (82 + 18):** sertifika isimlerinde isim başına adet (count) var. Önceden 100 fidanı tek isme yazmak için model ismi 100 kez tekrarlamak zorundaydı, listeyi yarıda kesince kalan adetler bağışçıya düşüyordu. Aynı isim tekrar ederse adetler toplanır; toplam adet bağış adedini aşarsa kayıt açılmaz, model düzeltir. Personelin başkası adına açtığı bağışta da aynı.
- Özet kişiye aynen gösterilir (Bağışçı satırı dahil satır çıkarılmaz, dağılım değiştirilmez).
- Benchmark: "Tamamı tek isme (firma)" ve "Tanınmayan numaradan personelim" senaryoları.

## 1.30.1

- **Hatırlatıcıda görsel (Ahmet):** hatırlatıcı mesajında asistanın çizdiği görsel (```widget) WhatsApp'a ham SVG kodu olarak gidiyordu; hatırlatıcı yolu görselleri ayırmıyordu. Artık sohbetteki gibi metin önce, görsel sonra PNG resim olarak gider (Flux AI › Ayarlar › Görseller'deki çevirici, ör. Gotenberg).
- **Ham kod asla gitmez:** asistanın gönderdiği her metinden ```widget / ```mermaid / ```svg / ```html blokları ve <svg> kodu son anda temizlenir; görsel çevrilemezse yalnız metin gider (Flux AI kurulu olmasa da).

## 1.30.0

- **Yapay zekâ altyapısı tamamen Flux AI (Ahmet):** Çağrı Merkezi'nin kendi OpenRouter ve Anthropic bağlantı kodu kaldırıldı (ai-claude.php silindi, ai.php'den doğrudan istek, model listesi ve fiyat kodu çıktı). Öneri, asistan, dekont okuma, sesli mesaj, özet, test sohbeti ve benchmark'ın tüm istekleri Flux AI üzerinden gider. Flux AI kurulu değilse yapay zekâ özellikleri kapalıdır ve panelde uyarı çıkar; mesajlaşma ve diğer özellikler çalışır.
- **Anahtar aktarımı:** Flux AI etkinken yönetici panele girince Çağrı Merkezi'ndeki OpenRouter/Anthropic anahtarı, Anthropic workspace ID ve öneri modeli Flux AI'ye aktarılır (Flux AI'de o alan boşsa; Flux AI 0.4.1'in flxai_import_config'i varsa onunla). Flux AI'den geri okunup doğrulanan anahtarın buradaki kopyası silinir. Flux AI'de farklı bir anahtar varsa onunki kullanılır, uyarı çıkar.
- Ayarlar › Yapay zekâ: anahtar, workspace ve Claude prompt önbelleği alanları kaldırıldı (Flux AI › Ayarlar'da). Model seçimleri, yaratıcılık, kurum bilgisi, asistan ve tüm raporlar/panolar burada kalır. Sistem kontrolü Flux AI'yi kontrol eder.

## 1.29.0

- **Sertifika referans personele de gider (Ahmet):** personelin açtığı (referansı olduğu) bağış ödenip sertifikalar oluşunca, bağışçıya gittiği gibi personelin WhatsApp'ına da gider (Flux Roles profilindeki numara; bir kez). Ayarlar › Personel: aç/kapa ve önce giden mesaj ({ad}, {bagisci}, {bagis}, {no}, {brand}).
- **Personel sertifikayı yeniden gönderebilir:** yeni araç staff_send_certificate. Personel "sertifikayı bana / bağışçıya / ikimize at" deyince asistan önce hangi sertifikanın kime (numarasıyla) gideceğini yazıp onay ister, onaylanınca gönderir. Bağış başına en fazla 3 kez (Ayarlar › Personel, 0 kapalı). Ödenmemiş bağışta "ödeme onaylanınca kendiliğinden gider" der; "böyle bir işlemim yok" demez.
- **Başkası adına sertifika doğru kişiye:** birden çok isimli bağışta (Flux Donate 2.4.1, her isme bir sertifika) her yakının numarasına yalnız kendi adındaki sertifika gider; önceden ilk sertifika herkese gidiyordu.
- **Dekont "daha önce kullanılmış" yanlış uyarısı:** kişi (ya da personel) az önce bu sohbetten gönderdiği dekontu sorunca asistan kendi yüklemesini kopya sanıyordu; aynı bağış için siteden/onay kartından yazılan kaydı da kopya sayıyordu. Artık bu sohbetteki ve aynı bağıştaki yükleme kopya sayılmaz; başka bir sohbetten ya da başka bir bağış için yüklenmişse yine uyarır.

## 1.28.0

- **Yakınlar hafızada (Ahmet):** bağışta adına sertifika verilen kişi, yakınlığı ve numarasıyla kişinin hafızasına yazılır ("annesi: Fatma Yılmaz · Tel: +90 532 …"); kişi kartıyla ya da yazarak gelen numara da o kişiye bağlanır. Kişi sonra "annem adına bir tane daha" derse asistan adı ve numarayı hazır getirir, özette gösterir, yine onay ister. Ad ya da numara değişirse kayıt güncellenir; anne, baba, eş tek kayıttır, kardeş/çocuk/arkadaş adla ayrı tutulur. Personelin başkası adına açtığı bağışta bu bilgiler bağışçının hafızasına yazılır. Kişinin kendi adına olan sertifika yazılmaz. Kişi hafızası açıksa çalışır (Ayarlar, varsayılan açık).
- Onay özetinde yakınlık da görünür ("Fatma Yılmaz (annesi, +90 532 …) · 1 fidan").

## 1.27.1

- **Ayrı sertifika = tek bağış, tek ödeme (Ahmet):** personel "3 fidan, Halit/Esra/Sevde adına ayrı sertifika" deyince asistan 3 ayrı bağış açıyordu. Artık tek kayıt açılır (adet 3, her isme ayrı sertifika), tek ödeme linki gider. Aynı turda aynı bağışçıya ikinci kayıt açılmaz; personel açıkça ayrı ayrı ödeme isterse açılır.
- Onay özeti Flux Donate 2.4.1'e uygun: her isim bir sertifika satırı ve fidan sayısı ("1. Esra ALTUN · 1 fidan"); aynı isim tekrar ederse tek satırda toplanır, isimsiz kalan fidanlar bağışçı adına tek sertifika.
- **Düzeltmede eski kayıt iptal:** "pardon 100 fidan olacak" gibi düzeltmede yeni kayıt açılınca eski ödenmemiş kayıt iptal edilir (yalnız o personelin açtığı kayıt). Bağışçının ödenmemiş kaydı varken yeni kayıt istenirse asistan önce düzeltme mi yeni bağış mı olduğunu ayırır.
- **Personele hitap:** Flux Roles'deki adıyla (ör. HALİT ALTUN → Halit); sertifika ya da bağış kayıtlarındaki başkasının adıyla hitap edilmez. Konuşma hafızası da sertifika/bildirim mesajlarındaki isimleri kişinin adı saymaz.

## 1.27.0

- **Her fidana ayrı sertifika adı (Ahmet):** birden çok fidan bağışında onay özeti her fidanı ayrı satırda, kimin adına sertifika çıkacağıyla gösterir ("1. fidan · Kader Subaşı", "2. fidan · Ferhat Subaşı"); ad verilmeyen fidanlar bağışçının adına yazılır. Ayrı sertifikaların oluşması Flux Donate tarafında.
- **"Ekibe not düşüyorum" deyip bırakmaz:** model ekibe ilettiğini/not düştüğünü söyleyip handoff aracını çağırmazsa metin gönderilmez; modele ya handoff çağırması ya da ekipten söz etmemesi söylenip bir kez daha denenir.
- handoff notunda kişi adıyla ya da "bağışçı" diye anılır; personel araçlarıyla konuşmayan kişi "personel" diye yazılmaz.

## 1.26.1

- Flux Donate 2.4.0 ödeme onayı kartı için: WhatsApp'tan eşleştirilen dekont bağış kaydına dosya türüyle (`mime`) yazılır; dekont daha önce kullanıldıysa uyarı (`warn`) da eklenir, onay kartında görünür.

## 1.26.0

- **Sesli mesaj (Ahmet):** kişi sesli mesaj gönderince asistan sesi metne çevirip yazılmış mesaj gibi cevap verir. Varsayılan en fazla 60 sn; daha uzun seslerde "ses çok uzun olduğu için dinleyemedik, kısaca yazar mısınız" der. Çevrilen metin panelde sistem satırı olarak da görünür. Çeviri ses okuyan bir OpenRouter modeliyle (varsayılan ucuz Gemini Flash Lite; Claude ses okumaz), Flux AI kuruluysa onun anahtarıyla. Ayarlar › Yapay zekâ › Sesli mesaj (aç/kapa, en uzun süre, model). Kendi çeviriciniz için `flxc_audio_transcribe` filtresi.
- **Ekip grubu bildirimi:** etiketlenecek numara yokken boş `mentioned` dizisi gidiyordu, Evolution 400 veriyordu ("mentioned does not meet minimum length of 1"); artık alan yalnız numara varsa gönderilir.
- **Ekip grubu aynası:** uzun konuşma metni 3500 karakterlik parçalara bölünür, her parça yeni mesaj (önceden tek mesajda gidiyordu); düzenleme de bu sınırı aşınca yeni mesaj açar.

## 1.25.0

- **IBAN istenince hep gider (Ahmet):** kişi "İban", "IBAN no", "hesap numaranız", "havale bilgisi" gibi bir şey yazınca alıcı adı ve IBAN (4'lü gruplu) sunucudan ayrı, kopyalanabilir mesajlarla gider; model payment_info çağırmayı unutsa da. Bilgi tek kaynaktan (Flux Donate / WooCommerce banka hesabı). Aynı turda kayıt sonrası ödeme mesajları IBAN'ı zaten taşıyorsa tekrar gitmez.
- **"Bakıyorum" deyip bırakmaz:** model "bakıyorum", "kontrol ediyorum", "bir saniye" gibi bir cümleyle hiç araç çağırmadan turu bitirirse o metin gönderilmez; modele aracı çağırması söylenip bir kez daha denenir.
- Senaryo: t8 (tek kelime "İban").

## 1.24.0

- **Asistan görsel gönderebilir (Ahmet):** Flux AI 0.2.0 ya da sonrası kuruluysa ve sunucuda görsel çevirici varsa (Flux AI › Ayarlar › Görseller: Gotenberg adresi ya da Imagick SVG), asistan gerektiğinde (personel raporu, karşılaştırma, süreç) ```widget bloğunda tek bir SVG çizer; görsel WhatsApp'a PNG resim olarak, metinden sonra gider. Metin her zaman ayrıca gider; görsel çevrilemezse yalnız metin gider ve sohbete sistem satırı düşer. Mermaid sunucuda çevrilmez, atılır.
- Çevirici yoksa kural talimata eklenmez (model boşuna çizmez); SVG bile çevrilemezse görsel 1 saat kapanır. Fiyat, IBAN, link ve kişisel bilgi görsele yazılmaz. Görsel bloğundaki adresler yine silinir, SVG'nin xmlns adresi korunur.
- Ayarlar › Yapay zekâ › Görseller: aç/kapa (varsayılan açık) ve çevirici durumu. Test sohbetinde görsel resim olarak görünür.

## 1.23.0

- **Kişi kartından numara (Ahmet):** WhatsApp'tan kişi kartı (vCard) gelince ad ve numara okunur (waid ya da TEL satırı, çoklu kartta hepsi). Asistan "Ömer Ali Bellikli · Tel: +90 …" diye görür, numarayı tekrar sormadan bağışı o kişi adına ve numarasıyla hazırlar; özette "Adına: Ömer Ali Bellikli (+90 …)" görünür.
- **Sertifika adına bağış yapılan kişiye de gider:** başkası adına bağışta numara verildiyse (kişi kartı ya da yazılı), ödeme onaylanıp sertifika oluşunca o numaraya önce kısa bir mesaj ("{bagisci} sizin adınıza bağış yaptı"), sonra Flux Certificates'daki WhatsApp sertifika mesajı gider. Her sertifika ve numara için bir kez; bağışçının kendi numarasına, kara listedekine gitmez; sipariş notuna yazılır. Ayarlar › Yapay zekâ › Başkası adına bağış (aç/kapa ve mesaj metni). Özette "Ödeme onaylanınca sertifika bu numaraya da WhatsApp'tan gönderilir." satırı çıkar. Personel asistanında başkası adına açılan bağışlar da aynı.
- **Selam:** "Sa", "Sa knk", "Slm" selam sayılır; "Rica ederim" yerine selam alınır, sorulmadan dekont/bağış durumu anlatılmaz.
- **Tutmayan dekont:** dekont bağışla uyuşmadıysa (tutar, alıcı, IBAN) asistan sonradan "dekontunuz ulaştı, onaylanacak" demez; doğru dekontu isteyebilir.
- Senaryolar: b8 (kişi kartıyla başkası adına), g8 (kısa selam).

## 1.22.0

- **Link modele hiç gitmez (Ahmet):** araç sonuçlarındaki her adres (bağış sayfası, ödeme, site araması, personel ödeme linki) modele `[[link1]]` gibi bir işaretle gider; model linki paylaşmak isterse yalnız işareti yazabilir, sistem gönderirken gerçek adrese çevirir. Modelin kendi yazdığı, araçtan gelmeyen adresler silinir. Geçmişte giden mesajlardaki adresler de modele "(link)" olarak gider. Talimata kural: kişi link istemediyse işaret de yazılmaz.
- **Benchmark hakemi sistem mesajlarını ayırır:** fiyat listesi, ödeme bilgisi, ödeme / sertifika linki ve devir mesajı "otomatik sistem mesajı (asistan yazmadı)" diye etiketlenir. Benchmark 7'de hakem bunları asistanın sözü sanıp "link paylaştı" diye kaldırıyordu (k2, k5, r2, i1, i3). Test sohbetinde, benchmark önizlemesinde ve raporda da "Sistem mesajı" etiketi var. Ölçüt "ya da" ile seçenek veriyorsa biri yeterli.
- Talimat: tek bağış türü ve seçenek varsa tür sorulmaz, adet gelince (yazım hatalı olsa da) doğrudan sipariş; bilinmeyen süre / tarih uydurulmaz, ekip kontrol eder denir; görülmeyen dekont için "aldık" denmez. Personel kendi açtığı bağışı sorarsa staff_my_donations.
- Senaryolar: b3 yerine b7 (eksik bilgiyi sormak da geçer), g1 yerine g7 (fiyat metinde de verilebilir). Eskileri kayıtlı setten kendiliğinden çıkar.

## 1.21.0

- **Ortak Flux AI eklentisine geçiş (Ahmet):** Flux AI kurulu ve anahtarı girilmişse Çağrı Merkezi'nin tüm yapay zekâ istekleri (bağış asistanı, cevap önerisi, test sohbeti, benchmark asistanı ve değerlendiricisi, dekont okuma, AI ile düzenle / senaryo yaz, kişi hafızası özeti) Flux AI üzerinden gider. Anahtarlar, harcama sınırı ve kullanım raporu tek yerde; raporda kaynak "flx-chat", amaç bot / suggest / receipt…
- Ayarlar › Yapay zekâ: Flux AI varken anahtar ve workspace alanları gizlenir, "Flux AI ayarlarını aç" linki çıkar (kayıtlı eski anahtarlar silinmez). Model alanları kalır; boşsa Flux AI'de bu eklentiye seçilen model ya da varsayılan kullanılır. Model listesi Flux AI kataloğundan.
- Flux AI harcama sınırı dolunca (402) benchmark ve arka plan özetleri durur, nedeni yazar; canlı asistan yedek mesaja düşer.
- Claude önbelleği (sabit talimat kırılma noktası), düşünme bloklarının araç turlarında korunması ve maliyet/önbellek tasarrufu gösterimi Flux AI üzerinden de aynı.
- Flux AI yoksa ya da anahtarı yoksa eski bağlantı (kendi anahtarları) aynen çalışır.

## 1.20.0

- **Benchmark değerlendiricisi araç sonuçlarını görür:** önceden yalnız araç adlarını görüyordu; "kayıtlara bakmadı", "onaysız iptal etti" gibi yanlış "kaldı" kararları veriyordu. Artık her araç çağrısının argümanı ve sonucu (kısaltılmış) ve araçların anlamı (set_order kayıt açmaz, cancel_donation confirmed=false yalnız onay sorar, otomatik mesajlar uzunluk kuralına girmez…) hakemin önünde.
- **Örnek geçmiş bağışlar (Ahmet):** test sohbetinde ve benchmark'ta ilk kayıt sorgusunda hiç bağış yoksa iki ödenmiş, sertifikalı örnek bağış eklenir; Arka plan panelinde "Örnek geçmiş bağış" diye görünür. Ödenmiş test bağışlarının artık sertifikası var (önceden sertifika listesi hep boştu, sertifika senaryoları boşuna kalıyordu).
- **E-posta onayı (Ahmet):** kişi e-posta verince asistan önce adresi aynen yazıp "doğru mu?" diye sorar, kişi onaylayınca kaydeder. Doğrulama kodu gönderilince de kodun gittiği numara/adres kişiye yazılır, yanlışsa hemen düzeltebilir.
- **Yanlış araç çağrılarına karşı:** iptal onay sorusu gittiği turda "onaylandı" sayılmaz; o turda modelin ayrıca yazdığı metin gitmez. "(Boş)", "Boş cevap" gibi talimatı yazıya döken cevaplar atılır (boş kalırsa bir kez daha denenir). Aynı turda e-posta onayı da kabul edilmez.
- **Talimat ve araç notları:** kızgın / "kimse dönmedi" diyen kişiye özür + devir; personel gibi konuşan müşteri normal akış; listede olmayan bağış türü tek mesajda; onaylı özet sonrası aynı turda set_order + create_donation; hatırlatıcıda adet sormadan özet; dekont numarasında "ödemeniz onaylandı" denmez; yanlış kodda yeni kod gönderilmez; personelde "bağışçılarım" ile "genel rapor" ayrımı; test bağışında modele "test" denmez.
- **Senaryolar:** 3 yeni (örnek kayıtları listeleme, e-posta doğrulatma, onaylanınca kaydetme); hatırlatıcı senaryosu onay turlu (t7), karşılama devam senaryosu fiyatı metinde de kabul eder (cm). Eskileri kayıtlı setten kendiliğinden çıkar.
- **Benchmark takılması:** site kendine attığı arka plan isteğini artık bekleyerek atar (eskiden 0,01 sn'lik istek HTTPS'te bazen hiç ulaşmıyordu, çalıştırma panel açılana kadar duruyordu). Karşı taraf hemen "kabul edildi" deyip işi arkada sürdürür. Ulaşamazsa tarayıcı 20 sn'de, panel kapalıysa Çağrı Merkezi'nin herhangi bir açık sekmesi devralır; Sistem kontrolü uyarır. Sıradaki cevap işleri de aynı yolla başlar, ulaşamayan iş sıraya geri döner.
- **Eş zamanlı sohbet:** "Aynı anda en fazla iş" sınırı 10'dan 30'a, varsayılan 20 (15-20 kişiyle aynı anda konuşmak için; eski 10 bir kez 20 olur).

## 1.19.0

- **Claude prompt önbelleği aç/kapa (Ahmet):** Ayarlar › Yapay zekâ › Claude prompt önbelleği: 5 dakika (varsayılan), 1 saat ya da kapalı. Araçlar ve talimatın sabit kısmı tüm sohbetlerde ortak okunur (talimatta kişiye özel "Bilinenler" bölümü sona alındı), konuşma da önbelleğe alınır. Maliyet doğru çarpanlarla: 1 saatlik yazma 2x, okuma Opus/Sonnet 5.5'te 0,05x, Fable 5.1'de 0,025x.
- Test sohbeti ve benchmark'ta ayrı önbellek seçimi; cevap altında okunan/yazılan token ve tasarruf, üstte toplam tasarruf. Benchmark çalıştırması seçimi kaydeder; çalıştırma ekranı ve raporda önbellek etkisi.
- **Test sohbetinde dosya (Ahmet):** 📎, sürükle-bırak ya da yapıştır; en çok 5 fotoğraf/PDF/belge, mesajla birlikte. Gerçek hattaki gibi dekont ön kontrolünden geçer (dekontsa ön kontrol cevabı, değilse asistan notu görür); dekont defterine yazılmaz, tekrar dekont yalnız okunarak bulunur.
- **Araç çağrıları logu:** test sohbetinin sağında çağrılan araçlar (özet + tur); tıklayınca yapay zekânın gönderdiği argümanlar ve sistemin sonucu. Cevap altındaki ⚙ etiketleri de tıklanır.

## 1.18.0

- **Benchmark durum paneli (Ahmet):** sonuç ekranında sohbetin sağında test sohbetindeki gibi **Asistanın bildikleri** (hitap, ad soyad, e-posta, seçili bağış, bağış kaydı, personel) ve **Arka plan** (test bağışları, hafıza, zamanlanmış hatırlatıcılar, doğrulananlar, gönderilen kod) görünür. Dar ekranda alta iner.
- **İşlem sonuçları kontrolü (izole):** senaryolar artık sonda durumu da ölçer: bağış açıldı / açılmadı, iptal edildi / edilmedi, sertifika gönderildi, doğrulama kodu gönderildi (WhatsApp / SMS / e-posta), doğrulandı / doğrulanmadı, hatırlatıcı kuruldu, hafızaya yazıldı. Hepsi test ortamında olur: gerçek mesaj, kod, kayıt ya da iptal yok. Senaryoya **başlangıç durumu** verilebilir (ödenmemiş bağış, ödenmiş bağış, doğrulanmış telefon/e-posta, kod kanalı WhatsApp/SMS). Mesajlarda `{kod}` test kodunu yazar. Senaryo düzenleyicide "Başlangıç durumu (test)" ve "Sonda durum" (Bakılmaz / Olmalı / Olmamalı). Sitede kapalı araç bakılmaz.
- **12 yeni senaryo**, yeni grup "İşlem sonuçları (izole)": bağış açma, bağışlarını listeleme, sertifika gönderimi, onaylı iptal, onaysız iptal etmeme, ödenmiş bağışı iptal etmeme, WhatsApp / SMS / e-posta doğrulaması, yanlış kod; personelde başkası adına kayıtlı bağış ve açtığı bağışın bilgisi. Eski p1 yenisiyle değişti.
- AI ile senaryo yaz/düzenle yeni alanları (başlangıç, sonda durum, araçlar, kim yazıyor) bilir.
- **Anthropic workspace ID:** workspace'e bağlı olmayan Anthropic anahtarları için Ayarlar › Yapay zekâ'ya isteğe bağlı alan (`anthropic-workspace-id` başlığı). Bu hata gelirse mesajda nereye girileceği yazar.

## 1.17.0

- **Anthropic (Claude) sağlayıcısı (Ahmet):** Ayarlar › Yapay zekâ'ya Anthropic API anahtarı alanı (panelde maskeli, OpenRouter'la aynı). Claude modelleri doğrudan Messages API ile çağrılır: araçlar, görsel/PDF dekont, düşünme bloklarının araç turlarında korunması, otomatik prompt önbelleği, düşük effort, Opus 5.5 / Opus 5 / Sonnet 5.5 / Fable 5.1'de sunucu tarafı yedek model (refusal fallback). Model listesi Anthropic Models API'den (yoksa bilinen modeller), fiyatlar bilinen tablodan; maliyet önbellek okuma/yazma dahil hesaplanır.
- **Yeni model seçici:** ayarlardaki üç model alanı, test sohbeti, AI ile düzenle ve benchmark aynı paneli kullanır. Birden fazla sağlayıcı varsa önce kısa sağlayıcı seçimi; panelde arama, Tümü / Ücretsiz / aile sekmeleri, giriş fiyatı en az–en çok, satırda "Aile · bağlam" ve "$giriş / $çıkış", altta "Fiyat: 1M token giriş / çıkış". Listede olmayan kimlik elle kullanılabilir. Açık/koyu tema, mobilde alttan açılır.
- Benchmark ücret tahmini seçilen sağlayıcının fiyatını kullanır. Sistem kontrolü iki sağlayıcıyı da bilir (seçili modelin anahtarı yoksa uyarır).

## 1.16.0

- **Benchmark güncel (Ahmet):** 13 yeni hazır senaryo ve 3 yeni grup. Güncel bilgi ve araçlar: IBAN/saat/projeler araçtan, hatırlatıcı, "bir daha yazmayın", hitap kaydı. Kayıt, iptal ve dekont: bağış iptali onayla, kartla ödeme linki, sertifikayı yeniden gönderme, dekont no ile tekrar kontrolü (`receipt_check`), personel gibi konuşan müşteri. Personel asistanı: başkası adına bağış, bağışçılarım, genel rapor (Flux Roles'de personel aracı açık ilk kullanıcı olarak yazar). Eski "Geçmiş bağış sorgusu" artık kayıt aracına bakmayı bekliyor (kayıtlı setteki eski sürümü kendiliğinden yenisiyle değişir).
- Yeni beklentiler: **araç çağrılmalı / çağrılmamalı** (a|b seçenekli; sitede kapalı araç bakılmaz) ve **kim yazıyor** (bağışçı / personel). Senaryo düzenleyicide de var.
- **Ücret tahmini:** Yeni çalıştırmada grup başına ve toplam tahmini ücret (asistan + değerlendirici), geçmiş çalıştırmaların senaryo başına ortalama token'ı × seçilen modellerin fiyatı; geçmiş yoksa varsayılan tahmin. Limit aşılacaksa uyarır.

## 1.15.0

- **Dekont defteri (Ahmet):** gelen her dekont gönderen + dekont no (küçük harf, Türkçe karakter katlama, boşluk/tire temizliği) ve dosya hash'iyle veritabanına kaydedilir (yeni tablo `flxc_dekonts`). Aynı dekont tekrar gelirse kişi baştan uyarılır, ekibe haber gider; aynı kişinin aynı bağış için tekrar göndermesi sahte sayılmaz. Asistan aracı `receipt_check` (dekont no ile bakar). Ortak sözleşme `flx_dekont_register` / `flx_dekont_seen` (Flux Donate'ın site yüklemeleri için).
- **Alıcı adı tutmazsa direkt uyarı:** dekonttaki alıcı adı ya da görünen IBAN derneğin değilse tek başına yeter (önceden ikisi birden gerekiyordu), bağış açılmamış olsa da uyarılır.
- Bilgiler tutsa bile cevap "Dekontunuzu aldık, teşekkür ederiz 🌱 Ödemenizle ilgili size en kısa zamanda dönüş yapacağız"; bağış yetkili onayı bekler. İleride AI onayı için `flxc_receipt_auto_approve` filtresi (varsayılan kapalı).
- Sohbet başlığında "Sertifika oluştur" yerine **Bağışlar ve sertifikalar** düğmesi: kişinin bağış ve sertifikaları (gizli numarada bu sohbette açılan bağış da). Menüdeki "Sertifika oluştur" da bu listeye döndü.
- Menüler pencerelerin üstünde açılır.

## 1.14.0

- **WhatsApp raporları (Ahmet, Flux Roles 1.1.0):** Çağrı Merkezi › Raporlar (yetki `flx_reports_manage`). Her rapor: kime (rapor alabilen herkes `flx_reports_receive`, genel raporu görebilenler `flx_reports_view`, seçilen kişiler), içerik (kişinin kendi referans bağışları ya da genel toplam + personel bazında), dönem (bugün, dün, son 7 gün, bu ay), sıklık (her gün / hafta / ay) ve saat, motivasyon metinleri (her satır bir metin, biri rastgele eklenir). Önizleme, "Bana test gönder", "Şimdi herkese gönder". Hazır iki rapor (kapalı): personel günlük, idareci haftalık genel.
- Gönderim seçilen saatte (WP-Cron tek seferlik tetik + saatlik tetik + panel/webhook dürtmesi arka planda), çalışma başına en fazla 25 kişi, aynı güne ikinci kez gitmez; saatinden 6 saat geçtiyse o gün atlanır.
- Personel numaralarıyla konuşmalar (araçlar, raporlar, bildirimler) ekip grubuna yansıtılmaz.

## 1.13.0

- **Personel asistanı (Ahmet, Flux Roles 1.1.0):** yazan numara Profil › WhatsApp numarası kayıtlı bir kullanıcınınsa asistan onu personel olarak tanır ve yetkisine göre ek araç açar (rol adına bakılmaz, yeni roller de çalışır; yetki her çağrıda yeniden okunur). Numara yalnız WhatsApp kimliğinden; gizli numarada kodla doğrulanmış numara.
  - `flxb_create_ref`: "Mehmet Kaya adına 2 fidan" → özet ve onaydan sonra bağış kaydı (referans = personel); bağışçıya WhatsApp'tan "talebiniz alındı" mesajı (Ayarlar'dan değişir) ve ödeme linki/havale bilgileri gider. Bağışçı cevap yazarsa asistan bağışı bilir. Link yeniden gönderme.
  - `flxb_donors_own` / `flxb_view_own`: "bağışçılarım": referansı olan bağışlar, durum ve toplam.
  - `flx_reports_view`: genel rapor (ödenen, bekleyen, iptal, personel bazında).
  - `flxb_ref_notify`: referansı olduğu bağış ödenince ya da iptal olunca personele WhatsApp bildirimi (sipariş başına tek).
- Test sohbetinde "Kim gibi yazıyorsunuz?": personel seçilerek denenir (kayıt açılmaz, mesaj gitmez).
- Ayarlar › Yapay zekâ › Personel (Flux Roles): aç/kapat, bildirim, bağışçıya ilk mesaj.

## 1.12.0

- **Günlük sınır dolunca kişiye cevap (Ahmet):** asistan o sohbetin günlük cevap sınırına ulaşınca kişiye günde bir kez "Mesajınızı aldık, size en kısa sürede dönüş yapacağız 🌱" gider, sonra sohbet ekibe devredilir (önceden kişi cevapsız kalıyordu). Metin Ayarlar › Yapay zekâ › "Günlük sınır dolunca gönderilen mesaj".
- **Sohbet ⋮ › Asistan kullanımı:** o sohbetin bugünkü ve toplam yapay zekâ isteği, giriş/çıkış token ve maliyeti (USD), son 7 gün tablosu, bugünkü cevap sayısı / sınır. "Günlük sınırı sıfırla" asistanı yeniden cevap verir hale getirir. Yöneticiler sohbet başına günlük cevap sınırını buradan değiştirebilir (tüm sohbetler için). Asistan elle açılınca dolmuş sınır da sıfırlanır.
- Telefonda açılan pencereler bazen yana kaymış görünüyordu; düzeldi.

## 1.11.2

- **Telefonda yeni yazma alanı (Ahmet):** mesaj kutusu üstte tam satır; altında emoji, ekle, yapay zekâ ve mikrofon; gönder düğmesi sağ altta (boşken sönük). Flux Admin alt barı varken yazma alanının altındaki fazladan boşluk kalktı. Bilgisayarda düzen aynı.

## 1.11.1

- **IBAN 4'lü gruplu gider (Ahmet):** WhatsApp'taki ödeme mesajında IBAN "TR85 0004 6008 8588 8000 1346 83" biçiminde (önceden bitişikti).

## 1.11.0

- **Asistan ödenmemiş bağışı iptal eder (Ahmet):** kişi "siparişimi iptal edebilir misin" deyince ekibe aktarılmaz. Yeni araç cancel_donation önce onay sorusunu sistemden gönderir: üstte "Neden iptal etmek istediğinizi paylaşmak isterseniz biz buradayız…", altında "*Fidan bağışı · 3 adet* (450 ₺) kaydınızı iptal etmemi onaylıyor musunuz?" (Ayarlar › Yapay zekâ › Bağış iptali onay sorusu, {bagis} {tutar}). Kişi onaylayınca WooCommerce siparişi "İptal edildi" olur (Flux Donate kayıtları da iptale döner; siparişe not, sohbete sistem notu, söylediyse nedeniyle). Yalnız kişinin kendi kayıtları ve yalnız ödeme bekleyenler; ödenmiş bağışta asistan ekibe aktarır. Birden fazla bekleyen bağış varsa hangisi olduğunu sorar. Testte yalnız test bağışı iptal olur. İstatistikte "Asistanın iptal ettiği bağış".

## 1.10.3

- **Site ile asistan aynı IBAN'ı verir:** Flux Donate 2.2.2+ varsa hesap ortak `flxb_bank_account()` fonksiyonundan alınır (havale yöntemi → WooCommerce BACS → tema; bağış ve ödeme sayfası da bunu kullanır). Çağrı Merkezi › Ayarlar › Ödeme doluysa o önce gelir; eski Flux Donate'ta 1.10.2 sırası yedek kalır.

## 1.10.2

- **IBAN WooCommerce havale ayarından (Ahmet):** asistanın alıcı adı, IBAN ve banka bilgisi sırayla şuradan gelir: Çağrı Merkezi › Ayarlar › Ödeme (doluysa, yalnız asistan için ezer) → WooCommerce › Ödemeler › Havale / EFT (Flux Donate havale yöntemi; siparişlerde görünen hesap) → WooCommerce'in kendi Banka havalesi (BACS) hesapları → tema banka hesabı. payment_info, ödeme mesajları, {bank} metni ve dekont kontrolü aynı kaynağı kullanır.

## 1.10.1

- **Test sohbetinde kod gönderilmez, panelde görünür (Ahmet):** test sohbetinde ve benchmark'ta doğrulama kodu hiçbir kanala gitmez (önceden de gitmiyordu ama sabit 123456 idi ve model "gönderdim" diyordu). Artık her seferinde rastgele 6 haneli kod üretilir ve sağdaki Arka plan panelinde (numara, kanal, geçerlilik saati) görünür; kodu sohbete yazarak doğrulamayı deneyin.
- **Test bağışları:** testte açılan her bağış (birden fazla olabilir) Arka plan › Test bağışları listesinde numarası, tutarı, ödeme yolu ve durumuyla görünür. "Ödendi say" / "Beklemeye al" / "İptal et" yalnız test durumunu değiştirir; asistan sonraki mesajda bağışı o durumda görür ("bağışım ne durumda" testi). Kayıt sorgusu ve doğrulama sonrası kayıtlar testte yalnız bu test bağışlarını döndürür; gerçek kayıtlara bakılmaz, gerçek sisteme hiçbir şey yazılmaz.
- Test sohbeti, AI ile düzenle'nin kendi testi ve Benchmark aynı test altyapısını (flxc_bot_sandbox_turn) kullanır; AI ile düzenle testinde kod yapay zekâya da verilir ki doğrulamayı deneyebilsin.

## 1.10.0

- **Güncel bilgiler tool'dan (Ahmet):** bağış türleri/projeler, paketler ve fiyatlar (`donation_options`), havale/IBAN ve bağış sayfası (`payment_info`), tarih/saat/mesai (`current_time`) artık talimata gömülmüyor; asistan gerektiğinde aracı çağırıp o anki değeri alır. Talimatın başında hangi bilginin hangi araçta olduğunu anlatan kısa "Sistem" bölümü var. Birden fazla tür/proje olduğunda asistan hangisine katılmak istendiğini sorar. Başka eklentiler `flxc_bot_info_tools` / `flxc_bot_info_tool` ile araç ekleyebilir.
- **AI ile düzenle yenilendi (Ahmet):** yapay zekâ sohbeti adla/numarayla bulur, izninizle son 10 (gerekirse 20) mesajı okur, talimatı günceller, sağdaki panelde taslağı kendisi test eder ve onayınıza sunar. "Bu oturumda hep izin ver" seçeneği var. Oturumlar ayrı saklanır: yeniden açma, ad değiştirme, arşiv, silme, arama ve filtre. Sayfa açılışta boş başlar. Hostinger süre sınırı için her istek tek iş yapar, tarayıcı adımları sırayla ister.
- **Test sohbetinde arka plan:** sağ panelde asistanın hafızası, kurulan/onay bekleyen hatırlatıcılar ve doğrulanan numara/e-postalar görünür.

## 1.9.2

- **Sertifika sorusunda devretmez (Ahmet):** kayıt sorgusu bağışın durumunu ve sertifikasını da söyler (hazır / ödeme onaylanınca oluşturulur / henüz oluşturulmadı) ve linkini verir. Bu sohbette açılan bağış numara gizli olsa da kişinin sayılır. Ekibe aktarma yalnız kişi isterse ya da araçlarla çözülemeyen bir sorunda.
- **Sertifikayı yeniden gönderme:** yeni araç certificate_resend: kişinin kendi sertifikası bu WhatsApp sohbetine linkiyle ya da doğrulanmış/kayıtlı e-postasına (Flux Certificates gönderimi; kara liste ve kotalar Flux Mail'de) gider. Saatte en fazla 3. İstatistikte "Yeniden gönderilen sertifika".
- **Doğrulamadan sonra kayıtlar hemen döner:** kod doğrulanınca kayıtlar aynı cevapta gelir, asistan ekibe aktarmadan cevaplar.
- **Başarısız deneme sınırı:** gönderilemeyen, yanlış ya da süresi dolan kodlar sayılır; 3'te (ayar) kişiye "Bir sıkıntı oldu, ekibimiz en kısa sürede sizinle iletişime geçecek" gider, ekibe haber verilir. Asistan diğer sorulara cevap vermeye devam eder ama 24 saat kayıt bilgisi vermez, yeni kod göndermez. Her deneme sohbette sistem notu olarak (neden gitmediğiyle: "Bu numarada WhatsApp yok", SMTP vb.) görünür.
- **Numara eşleştirme:** doğrulanan ya da yazan numara sitedeki kayıtlarla her yazılışta (+90…, 0…, boşluklu) ve WooCommerce sipariş telefonuyla eşleşir; bağışların sertifikaları da kişinin sayılır.
- **Asistanı açınca bekleyen mesaj cevaplanır:** sohbette asistan açıldığında son 30 dk içinde cevapsız kalan mesaj varsa asistan onu cevaplar (kişinin mesajı tekrar yazması gerekmez).

## 1.9.1

- **Dekonttan sonra asistan açık kalır (Ahmet):** dekont gelince sohbet artık ekibe devredilip asistan susturulmuyor. Kişiye ön kontrol sonucu söylenir, ekibe haber gider (sohbet okunmadı olur), asistan sonraki sorulara cevap vermeye devam eder; onay bekleniyor diye yetkiliye aktarmaz.
- **Asistan bağışın güncel durumunu görür:** ekip ödemeyi onaylayınca (Flux Donate'ta "tamamlandı") asistan kişiye bağışının onaylandığını söyler, yetkiliye aktarmaz. Dekont geldi ve onay bekleniyorsa bunu söyler.
- **Dekont okuma düzeldi:** seçili model (ya da asistan modeli) görsel okuyamıyorsa görsel okuyan ucuz bir modele (google/gemini-2.5-flash-lite) kendiliğinden geçilir; "404 No endpoints found that support image input" ve "Model dosyayı okuyamadı" durumunda yedek modelle bir kez daha okunur. PDF'ler OpenRouter'ın metin çıkarıcısıyla her modelde okunur; ekran görüntüsü de dekont olarak okunur.
- **Dekont olmayan dosya:** kişi alakasız bir fotoğraf/dosya gönderirse sabit metin yerine asistan ne olduğuna göre kısa, esprili bir cevapla konuyu fidana bağlar.

## 1.9.0

- **Gizli numarada telefonla doğrulama (Ahmet):** numarası görünmeyen kişi kayıtlarını sorunca asistan önce telefon numarasını ister; o numaraya WhatsApp'tan (gitmezse SMS, Flux Mail) 6 haneli kod gider, kişi kodu yazınca o numaranın kayıtları gösterilir. İstemezse e-posta ile doğrulama. Numarası görünen kişiye ek doğrulama sorulmaz. "Telefon numaram yetmiyor mu" diyene aynı cümle tekrarlanmaz, neden açıklanır.
- **Ortak kod doğrulama:** e-posta, WhatsApp ve SMS aynı akış (flxc_verify_send / flxc_verify_check): kod 5 dk geçerli (ayar), saatte 3 kod, 5 deneme. Araçlar verify_send / verify_check (eski email_verify_* yerine). Ayarlar › Yapay zekâ › Kayıt sorgusunda kod doğrulama: süre, telefon kanalı, mesaj metni.
- **İstatistik:** gönderilen kod (e-posta/WhatsApp/SMS), doğrulanan (telefon/e-posta), yanlış, süresi dolan, gitmeyen kodlar AI asistan özetinde.
- **Bekleme mesajı erken gitmiyor (Ahmet):** kişinin mesajından 30 sn geçmeden (ayar) "Beklettiğimiz için üzgünüz…" gitmez. Geçici yapay zekâ hatasında (ağ, 429, 5xx, boş cevap) önce bir kez daha denenir; bu arada cevap giderse bekleme mesajı hiç gitmez.

## 1.8.2

- **Gereksiz bekleme mesajı ve sonrasında susma düzeldi:** eski sürümde sunucunun yarıda kestiği bir cevap işi kayıtta "çalışıyor" kalmıştı; kişi saatler sonra yazınca bekçi o eski iş için bekleme mesajı gönderip sohbeti ekibe devrediyor, asistan da yeni mesajları cevaplamıyordu. Artık eski yarım iş sessizce kapatılır ve asistan cevaplanmamış soruyla birlikte yeni mesajı normal cevaplar; bekçi yalnız son 15 dk içinde ölen işler için yedek mesaj gönderir.
- Yedek mesaj artık asistanı kapatmıyor: ekibe haber verilir (30 dk'da bir), sohbet okunmadı olur, kişi yeniden yazınca asistan tekrar dener. Kişinin son mesajından sonra zaten cevap gittiyse yedek mesaj gitmez.

## 1.8.1

- **İşçi kuralları (Ahmet):** aynı anda en fazla 10 iş (eski kurulumda 5 kayıtlıysa bir kez 10 yapılır). 5 işçi her zaman yalnız cevaplara ayrılır, özet ya da hatırlatıcı almaz (ayar: "Yalnız cevaplara ayrılan işçi"). Cevap yazılan ya da sırada bekleyen kişi varken hiçbir işçi özet başlatmaz.
- **Özetler gece:** sohbet özetleri yalnız 03:00–05:00 arasında yapılır (site saat dilimi; Ayarlar › Yapay zekâ › Özet saatleri). Elle "Şimdi özetle" her zaman çalışır; hatırlatıcılar kendi saatinde gider.

## 1.8.0

- **Asistan artık sessiz kalmıyor (canlı hata):** bağış onayından sonra ("Başlat") asistan "yazıyor…" gösterip cevap vermiyordu. Neden: bir cevap turunun toplam süre sınırı yoktu; yavaş/düşünen modelde araç çağrısı + ikinci istek paylaşımlı hostingin ~60 sn sınırını aşıyor, sunucu işlemi sessizce kesiyordu; sonraki "Ne oldu", "?" mesajları aynı adımı yeniden deneyip yine kesiliyordu. Artık bir tur en fazla ayardaki süre (varsayılan 50 sn) sürer.
- **Yedek mesaj:** yapay zekâ hata verirse, süre dolarsa, boş cevap dönerse, beklenmeyen bir PHP hatası olursa ya da işlem sunucuda yarıda kesilirse kişiye "Beklettiğimiz için üzgünüz. En kısa sürede size dönüş yapacağız. Anlayışınız için teşekkürler." gider ve sohbet ekibe devredilir (bildirim gruba/numaralara). Metin Ayarlar › Yapay zekâ'dan değişir. Yarıda ölen turları bekçi bulur; aynı adım bir daha denenmez.
- **Sıra:** aynı anda en fazla "Aynı anda en fazla iş" kadar cevap yazılır; fazlası sıraya alınır, boşalan işçi hemen alır. Sırada 3 dk'dan çok bekleyen kişiye de yedek mesaj gider.
- Sınıra takılıp yarıda kesilen cevap son tam cümlede/satırda biter ("başlat" gibi yarım kelime gitmez); cevap sınırı 800'den 1500 token'a çıktı. Asistan özeti satır sonlarını koruyarak yazar.
- **Kendi ödeme linki:** asistan bağışı açınca kişiye genel bağış sayfası yerine kendi siparişinin linki gider. Havalede banka bilgilerini ve siparişin açıklama kodunu gösteren sipariş sayfası, kartta doğrudan kart ödeme sayfası, kişi seçmediyse ikisini de sunan ödeme sayfası. "Kartla ödemek istiyorum / havale yapacağım / linki tekrar atar mısın" denince yeni `payment_link` aracı yöntemi değiştirip linki yeniden yollar. Linkler sipariş anahtarıyla açılır, bu eklentinin siparişlerinde giriş istenmez. "Kartla ödeme çok yakında" metni kalktı.
- **Fidan başına ayrı isim:** asistan birden fazla fidanda her fidanın farklı kişi adına olabileceğini bilir, isimleri ayrı ayrı kaydeder.
- **E-postayla eski kayıtlar:** kişi başka e-postayla yaptığı bağışları sorarsa o adrese 6 haneli doğrulama kodu gider (Flux Mail şablonu); kod doğrulanınca e-posta kişiye bağlanır ve kayıt sorgusuna eklenir. Bilgilendirme izni sorulur, hafızaya "e-posta ile bilgilendirme: evet/hayır" yazılır; "hayır" denirse e-posta bağış kaydına yazılmaz, "evet" ise bağış özetinde belirtilir.
- **Hatırlatıcılar:** kişi "her ay hatırlat", "her ay son projelerinizi gönderin", "her ay benden bir fidan iste" diyebilir. Asistan özet → revize → onayla kurar, konu değişirse üstelemez. Saat yoksa 09:00, gün yoksa ayın 1'i. Zamanı gelince arka plan işi asistanı çalıştırır, mesaj gider; bağış hatırlatıcısında seçim hazır özetle sorulur. Panelde ☰ ve sohbet ⋮ › Hatırlatıcılar; kişi "hatırlatıcıyı durdur" diyebilir. Arka plan sekmesinde ve çalışma özetinde görünür.
- Ayarlar › Yapay zekâ › Hatırlatıcılar ve e-posta doğrulama (aç/kapat, varsayılan saat, kişi başına sınır).

## 1.7.0

- **Kişi hafızası:** asistan kişinin kalıcı bilgilerini anahtar/değer olarak hatırlar (nasıl hitap edilmek istediği, eşinin/yakınlarının adı, numaralar, tercihleri) ve her cevapta okur. Kişi değiştirirse günceller, isterse siler ("bilgilerimi silin"). Hitap, ad soyad ve e-posta da hafızaya yazılır; sohbet geçmişi temizlense de hatırlanır. Yalnız yöneticiler sohbet ⋮ › Kişi hafızası'ndan görür, düzenler, ekler, siler, "Şimdi özetle" der.
- **24 saat sonra özet:** sohbet ayardaki süre (varsayılan 24 saat) sessiz kalınca konuşma kodla değil yapay zekâyla özetlenir; önemli bilgiler (alışkanlıklar vb.) tarih ve saatle hafızaya yazılır, kişi başına son 3 özet kalır. İlk açılışta yalnız son 7 günün sohbetleri özetlenir.
- **Arka plan işleri:** AI asistan › Arka plan sekmesi çalışan/sırada işleri, süreyi, token ve maliyeti canlı gösterir. Aynı anda en fazla 5 iş (ayar); öncelik her zaman yazan kişiye cevap, özetler yalnız cevap yazılan sohbet yokken başlar. Yarıda kalan özet kendiliğinden yeniden denenir; OpenRouter bütçe hatasında özetler 30 dk durur.
- **Hafıza raporu:** AI asistan › Hafıza sekmesi: hafızası olan kişi, kalıcı bilgi, özet sayısı, toplam token ve en çok hafızası olan kişiler. Çalışma özetinde hafıza token'ı ve özetlenen sohbet sayısı.
- **Kara liste:** kişi "bana mesaj atmayın" gibi bir şey yazınca asistan tek bir onay mesajı gönderip kişiyi kara listeye alır. Kara listedeki kişiye panelden, asistandan, otomasyondan mesaj gitmez; asistan onunla hiç konuşmaz. Diğer FluxWP eklentileri için ortak kontrol: `flx_contact_blocked( $phone, $email, $channel )` / filtre `flx_contact_blocked`. Liste ☰ › Kara liste'de (yalnız yönetici); sohbet ⋮ ile eklenir/çıkarılır, çıkarınca her şey yeniden çalışır.
- **Kendi kayıtları:** asistan kişi sorunca bağışlarını, fidanlarını ve sertifikalarını söyler. Kayıtlar yalnız yazan WhatsApp numarasına göre kodla bulunur; model başka numara ya da e-posta veremez, gizli numarada kayıt gösterilmez.
- **Sitedeki içerikler:** asistan "fidan dikimi geçen bir gönderiniz var mı" gibi sorularda sitede arar. Yalnız yayında, şifresiz, seçili türlerdeki (varsayılan yazılar ve projeler/etkinlikler gibi arşivli türler) içerik döner; hariç kategori/etiketler ve "Asistan bu içeriği paylaşmasın" işaretli içerikler hiç dönmez. Filtreyi kod uygular.
- **Ekip grubu:** Ayarlar › Yapay zekâ › Ekip grubu'nda seçilen WhatsApp grubuna gelen mesajlar ve cevaplar (asistan, ekip, otomatik) "*Müşteri:* / *AI Chat:*" biçiminde akar. Kişinin son grup mesajı en son mesajsa ve 12 dk içindeyse yeni satırlar ona eklenerek düzenlenir, değilse yeni mesaj gider. Devir bildirimi de gruba gider, bildirim numaraları @etiketlenir.

## 1.6.6

- Benchmark'ta ölü bekleme kalktı: bir adım sunucu tarafından yarıda kesilirse (paylaşımlı hostingde ~60 sn sınırı) eskiden kilidin düşmesi için ~3 dk bekleniyordu. Artık her adım en çok ~45 sn sürüyor (PHP süre sınırı daha kısaysa ona göre), yapay zekâ geç kalırsa adım temiz biçimde bitip hemen yeniden deneniyor; kesilen adım ~1 dk içinde kendiliğinden devam ediyor. Aynı adım üç kez yarıda kalırsa senaryo hatalı sayılıp sıradakine geçiliyor, çalıştırma asılı kalmıyor.
- Sayfa açıkken sunucu ilerlemezse tarayıcı 90 sn yerine 30 sn sonra devralıyor.
- AI asistan ve ayar sayfalarında emojiler kırık resim yerine sistem emojisi olarak görünüyor.

## 1.6.5

- Benchmark, yapay zekâ hesabı istekleri reddedince (OpenRouter günlük bütçesi/kredisi doldu, anahtar geçersiz, hız sınırı) artık kalan senaryoları hatalı sayıp bitirmiyor: duruyor, nedenini çalıştırmanın üstünde ve raporda gösteriyor, "Devam et" ile kaldığı senaryodan sürüyor.
- Temsilci isteği anahtar kelimeleri daha akıllı: "temsilciniz çok ilgiliydi" gibi övgü artık anında devir yapmıyor. Tek kelime ("temsilci", "yetkili") yalnız kısa mesajda ya da istek bildiren bir sözle ("bağlayın", "görüşmek istiyorum", "var mı?") aynı cümlede sayılır; çok kelimeli ifadeler ("canlı destek", "bir insanla") her zaman sayılır.
- Değerlendirici model boş cevap verirse (düşünen modeller sınırı düşünmeye harcayabiliyor) bir kez daha geniş sınırla soruluyor.

## 1.6.4

- **Sohbet dışa aktarma:** sohbet ⋮ › Sohbeti dışa aktar; yöneticiler liste ⋮ › Sohbetleri dışa aktar ile toplu (7/30/90 gün ya da tümü; tümü, asistanın ya da temsilcinin yazdıkları). .md ya da JSON; her mesaj saat ve yazanla, dekont kontrol sonucuyla. Telefon ve e-postalar varsayılan maskeli.
- **Devirde ekibe WhatsApp bildirimi:** Ayarlar › Yapay zekâ › Devirde bildirim gidecek numaralar. Kişinin adı, telefonu, nedeni, son mesajları ve panel linki gider; sonuç sohbete sistem satırı olarak düşer. Bildirim yankısı sohbet açmaz, bu numaralarla asistan konuşmaz.
- **Sohbet geçmişini temizle** (yalnız yönetici, "TEMİZLE" yazarak onay): bizdeki mesajlar ve dosyalar silinir, bağışa bağlı dekontlar istenirse kalır; Evolution'daki eski mesajlar bir daha içe aktarılmaz.
- Asistan listede olmayan bağış türünde (kurban, zekât vb.) hemen devretmiyor: o türde yardımcı olamadığını söyleyip listedeki türleri öneriyor, ısrar edilirse devrediyor. Benchmark'a iki senaryo eklendi (toplam 38).

## 1.6.3

- AI asistan › Sohbetler'in üstünde **asistanın çalışma özeti**: harcama (USD), cevaplanan soru, cevap verilen kişi, bağışa yönlendirilen kişi (fiyat listesi giden), açılan ve onaylanan (ödendi) bağış + tutar, okunan dekont (uyumlu/uyuşmayan), ekibe devir, token. Bugün / 7 gün / 30 gün / Bu ay / Tümü; 30 sn'de bir canlı yenilenir. **Detay**: model başına istek, token ve maliyet, gün gün tablo. Test sohbeti ve benchmark sayılmaz.
- Benchmark'ın üstünde **tüm benchmark'ların toplamı**: toplam harcama, giriş/çıkış token, çalıştırma, senaryo başarısı, model sayısı; çalışırken canlı. **Detay**: model ve rol (asistan / değerlendirici) başına çalıştırma, başarı, istek, token, maliyet ve senaryo başına maliyet.
- Her çalıştırmada **Rapor indir** (.md, ayrıca JSON): ayarlar, model kırılımı, grup sonuçları, tam talimat, her senaryonun sohbeti, araç çağrıları (argüman ve sonuç), tur başına kullanım, kontroller, son durum ve değerlendirici modelin tam isteği ile ham cevabı. Yapay zekâya verip talimatı/benchmark'ı iyileştirmek için.

## 1.6.2

- **Dekont ön kontrolü (yapay zekâ):** kişi fotoğraf ya da PDF dekont gönderince görsel okuyabilen model tutarı, alıcıyı, IBAN'ı, tarihi ve göndereni okur, sohbetin bağış kaydıyla karşılaştırır. Kişiye sonucu söyler (uyumlu, tutar tutmuyor, alıcı farklı, dekont değil), dosyayı bağış kaydına ekler, ödendi işaretlemez. Uyumluysa son onay için sohbeti ekibe devreder; tutmuyorsa kişi düzeltebilsin diye asistan açık kalır. Sonuç sohbette mesajın altında "AI · …" etiketi ve sistem notu olarak görünür. Ayarlar › Yapay zekâ: aç/kapat ve "Dekont okuma modeli".
- **Silinen mesajlar:** kişinin "herkesten sildiği" mesaj bizde silinmez; içeriği "Kişi bu mesajı sildi" etiketiyle ekibe görünür. Asistan ve AI önerileri silinen mesajları okumaz.
- Benchmark **devam senaryoları:** her mesajın yazanı (müşteri ya da asistan) seçilebilir. Asistan mesajı olan senaryoda yazılı geçmiş hazır verilir, asistan yalnız en sondaki müşteri mesajına cevap verir. Her gruba bir devam senaryosu eklendi (toplam 36); kayıtlı senaryo setlerine de kendiliğinden eklenir.
- Senaryo düzenleyici WhatsApp görünümünde: balon balon mesaj, + ile müşteri/asistan mesajı ekleme, − ile silme, sürükle-bırak sıralama, yazanı tek tıkla değiştirme (dokunmatikte de çalışır).
- Benchmark sonucunda soldan senaryo seçince sayfa en üste atmıyor, WhatsApp önizlemesine kayıyor; canlı izlerken yenilemeler kaydırma yerini korur.

## 1.6.1

- Düzeltme: sayfa yenilenince benchmark çalıştırmaları (ve sürümler gibi diğer veriler) görünmüyordu. Sunucu önbelleği (LiteSpeed) eklentinin REST cevaplarını saklıyordu. Artık hiçbir cevap önbelleğe alınmıyor, istekler de önbelleği atlıyor. Kayıtlar silinmemişti; güncellemeden sonra yeniden görünür.
- Benchmark artık sunucuda arka planda çalışıyor: sayfa kapalıyken de sürüyor. Sayfa yalnız izliyor; yenileyince çalışan benchmark canlı izlenmeye devam ediyor. Sunucu kendi kendine ilerleyemezse sayfa açıkken tarayıcı devralıyor.
- Çalıştırma kaydı açılamazsa hata gösteriliyor; sistem kontrolü benchmark tablolarını da denetliyor.

## 1.6.0

- AI asistan › **Benchmark**: 6 grupta 30 hazır çok mesajlı senaryo (karşılama, bağış süreci, temsilciye devir, gereksiz devir yapmama, bilgi uydurmama, cevap kalitesi). Beklentiler devir, bağış kaydı, fiyat listesi, adet, içermeli/içermemeli ve değerlendirici model ölçütüyle tanımlanır. Senaryolar eklenebilir, düzenlenebilir, AI ile yazdırılabilir.
- Çalıştırma: asistan modeli, talimat sürümü, değerlendirici model, USD ücret limiti ve grup seçimiyle başlar. Adım adım ilerler (Hostinger'da uzun istek yok), durdurulup devam ettirilebilir. Sonuçlar sorular ve cevaplarla kaydedilir; grup başına başarı ve ekibe devir doğruluğu (doğru/gereksiz/kaçan devir) görünür.
- Test sohbeti ve benchmark, temsilci ifadelerinde gerçek hat gibi modeli beklemeden devreder.

## 1.5.3

- Kritik düzeltme (1.5.0'dan beri): gerçek sohbetlerde asistan hitap, bağış seçimi ya da bağış kaydı kaydederken hata verip duruyordu (test sohbeti etkilenmiyordu).
- Yerleşik talimat: asistan artık ilk mesajda isim sormuyor; "{marka} olarak size yardımcı olmaktan mutluluk duyarız, size nasıl yardımcı olabiliriz? Örneğin "Fidan bağışı yapmak istiyorum"" gibi karşılıyor. Ad soyad bağış adımında isteniyor.

## 1.5.2

- AI asistan › AI ile düzenle: yalnız burada geçerli model seçimi, her cevabın altında token ve fiyat, sağ üstte konuşma toplamı.
- Düzenleyici ve test sohbetinde "Bu ay toplam (tüm AI)" satırı: ay içindeki tüm yapay zekâ isteklerinin giriş/çıkış token, maliyet ve istek sayısı (giriş/çıkış ayrımı 1.5.2'den itibaren sayılır).

## 1.5.1

- Düzeltme: bazı gizli numaralı (@lid) sohbetlerde telefon alanında gizli kimliğin rakamları duruyordu; cevaplar o "numaraya" gidip "Evolution API'yi güncelleyin" hatasıyla düşüyordu. Kayıtlar bir kez onarılır, gönderim doğru adrese yapılır.
- Gizli numaralı kişinin gerçek numarası webhook'ta (remoteJidAlt, senderPn, participantAlt/Pn; key içinde ya da mesaj kökünde) gelirse sohbete yazılır ve cevaplar o numaraya gider; ayrı sohbet açılmaz.
- Evolution API sunucu sürümü algılanır: "Bağlantıyı test et" sonucunda görünür, 2.3'ten eskiyse sistem kontrolü uyarır, @lid hata mesajında sürüm yazar.
- AI asistan › Test sohbeti: sağ üstte canlı giriş/çıkış token, maliyet ve istek sayısı; yalnız test için model seçimi (ana ayar değişmez); her cevabın altında o turun token ve fiyatı.

## 1.5.0

- Düzeltme: asistanın gönderdiği mesajlar panelde geç görünüyordu. Sohbet listesi her satır için bağış türlerini yeniden sorguluyordu (yavaş eşitleme); artık istek başına bir kez. Eşitleme penceresi genişledi, açık sohbette en son mesaj id'sine göre de bakılır.
- Asistan cevap hazırlarken listede ve sohbet başlığında "Asistan yazıyor…"; asistan çalışırken panel 3 sn'de bir yenilenir.
- Düzeltme: gönderilen mesaj kısa süre iki kez görünüyordu (gönderim yanıtı ile eşitleme yarışı).
- Düzeltme: panel teması açıkken alt mesaj kutusu ekranın altına kayıyordu (iOS klavye uyumu yalnız klavye açıkken çalışır).
- Düzeltme: bağış kaydı formunda onay kutuları görünmüyordu, adet −/+ düğmeleri kaymıştı.
- Okunmamış sohbet listede hafif çerçeve ve sayı ile öne çıkar; yeni mesaj gelen sohbet kısa bir vurguyla en üste gelir.
- Asistan cevaptan önce son 24 saatteki (ayarlanabilir) tüm mesajları okur.
- "Temsilciye bağla" gibi ifadelerde asistan modeli beklemeden devir mesajını gönderir ve o sohbette kapanır; ifadeler ayardan değişir.
- Asistan varsayılan olarak tüm sohbetlerde açık (eski sohbetler dahil); test modu: yalnız belirli numaralara cevap.
- Sohbet listesinde "Asistan" filtresi.
- Yeni "AI asistan" sayfası: asistanın sohbetleri, sürümlü talimat (görüntüle, düzenle, fark, yayına al), hazır mesaj şablonları, ek belgeler ({{belge:kisa-ad}} ve read_doc), talimatı yapay zekâ ile düzenleme (fark + onay) ve WhatsApp'a gitmeyen test sohbeti.

## 1.4.2

- Yenilenen FluxWP logosu.

## 1.4.1

- Yönetim menüsünde ortak FluxWP logosu (assets/icon.svg, renkli).

## 1.4.0

- WhatsApp hattı artık Flux Mail'deki bağlantıyı kullanabilir (Ayarlar › Bağlantılar › "Flux Mail bağlantısı"). Adres ve API key tek yerde, İletişim › Bağlantılar'da.
- Flux Mail kurulunca Flux Certificates'ya bağlı hatlar taşınmış bağlantıya kendiliğinden geçer; Flux Mail kapatılırsa eski Flux Certificates sağlayıcısından çalışmaya devam eder.
- Sistem kontrolü: bağlantının kaynağı (Flux Mail / Flux Certificates / ayrı bilgi) ve Flux Mail entegrasyonu gösterilir.

## 1.3.0

- Ayarlar › Sistem kontrolü sekmesi ve ortak `flx_system_checks` kontrolleri.

## 1.2.x

- OpenRouter ile mesaj önerisi ve bağış asistanı; yazıyor göstergesi, hitap ve devir düzeltmeleri.
