# Değişiklikler

## 1.11.1
- **Güncelleme sırasında ekran çökmez** (Ahmet): site bakımdayken (eklenti güncellemesi) GraphQL'in 503 cevabı artık veri sanılmıyor; ekran "Bu ekran yüklenemedi" diye komple düşmüyor. Okuma ~2,5 dakika kendiliğinden tekrar denenir; bu sırada ekranın üstünde "Site şu an yanıt vermiyor, yeniden deneniyor…" çubuğu görünür, ekran kullanılabilir kalır. Denemeler biterse çubukta "Tekrar dene" düğmesi olur ve arka planda 20 sn'de bir denenmeye devam eder.
- Bir ekran yine de hata verirse "Tekrar dene" ile sayfayı yenilemeden yeniden açılır; site bakımdan çıkınca kendiliğinden geri gelir.

## 1.11.0
- **Hesap aktif / pasif** (Ahmet): kullanıcı silinmeden pasif yapılır, verisi kalır, tekrar aktif yapılabilir. Pasif hesabın **hiçbir erişimi olmaz**: giriş (giriş formu, WooCommerce, e-posta, sosyal / Site Kit) "Bu hesap pasif" der; açık oturumlar hemen kapanır; çerez, uygulama parolası, Flux App belirteci ve diğer belirteçlerle gelen istek "kimse" olur; doğrudan kullanıcı atayan kod (MCP anahtarı, zamanlanmış görev, imzalı bağlantı) hiçbir yetki bulamaz; Flux App belirteçleri iptal edilir; parola sıfırlama kapalı. WhatsApp asistanı numarayı personel olarak tanımaz, müşteri gibi davranır. Rol ya da yetkiyle kişi seçen listelerden (görev atama, sohbet personel bağlama, bildirim hedefleri) düşer.
- Kendi hesabınızı ve son aktif yöneticiyi pasif yapamazsınız.
- **Kullanıcılar ekranı**: Durum süzgeci (Tüm durumlar / Aktif / Pasif + sayı), pasif satır soluk ve "Pasif" rozetli, yeni **Durum** ve **Son giriş** sütunları, toplu **Pasif yap / Aktif yap** (pasif yapmadan önce ortak onay penceresi).
- **Kullanıcı penceresi**: üstte durum şeridi (Aktif/Pasif, ne zamandan beri, son giriş, son görülme) ve **Pasif yap / Aktif yap**. Başlık, profil kartı ve durum şeridi sabit; altındaki bilgiler pencere içinde kayar. **Etkinlik** düğmesi profil sayfasının Etkinlik sekmesini açar.
- **Etkinlik kaydı** (yeni tablo `{prefix}flx_activity`, 365 gün): giriş, çıkış, başarısız / reddedilen giriş, parola sıfırlama, içerik ekleme / değiştirme / yayımlama / çöpe atma / silme, kullanıcı ekleme / değiştirme / silme / rol / durum, eklenti açma/kapama, tema; Flux Donate bağış değişikliği ve bağış türü, Flux CRM kişi ekleme/değiştirme/silme, etkinlik kaydetme/silme, WhatsApp'tan personel ödeme bildirimi. Aynı kaydı 2 dk içinde tekrar kaydetmek tek satır. Paketler `do_action( 'flx_activity', $action, $args )` ile kendi satırlarını ekler.
- Profil (user-edit.php): **Etkinlik** sekmesi (durum seçimi, son giriş, son görülme, son 30 işlem), özet kartında Pasif ve Son giriş rozetleri.
- **WordPress paneli erişimi** (Ahmet): Roller ve erişim › Genel'de yeni yetki `flx_panel_access`, kişiye özel Açık / Kapalı / Role göre. Kapalıyken wp-admin kişiyi kendi hesabına (WooCommerce Hesabım, yoksa site) gönderir, yönetim çubuğu gizlenir; kendi hesabı, uygulama (içindeki ekranlar dahil) ve WhatsApp asistanı çalışır. Varsayılan: Yönetici ve İdareci açık; Personel, Faaliyet Mesulü, Muhasebe, İş Ortağı kapalı (güncellemede bir kez); panelden eklenen roller açık kalır. Site yöneticisi (administrator) her zaman açık.
- **Uygulama erişimi**: yeni yetki `flx_app_access` (tüm FluxWP rolleri açık), kişiye özel ayar. Kapalıyken uygulama girişi (şifre, kod) reddedilir, uygulama oturumları biter. FluxWP rolü olmayan kullanıcılar (müşteri) etkilenmez.
- **Geçici şifre**: yönetici basit bir şifre (ör. 123456) belirler; kullanıcı ilk girişte (site ya da uygulama) "Şifrenizi belirleyin" ekranına düşer, kendi şifresini (en az 8 karakter, geçiciden farklı) belirlemeden başka sayfa açılmaz. Profil sayfasında yönetici "Yeni şifre" ile şifre koyarsa "geçici" kutusu işaretliyse aynısı olur.
- **Giriş bilgilerini gönder**: WhatsApp (Flux Chat, gizli gönderim: sohbette tutulmaz) ya da e-postayla kullanıcı adı + geçici şifre, ya da şifre belirleme bağlantısı (WordPress sıfırlama bağlantısı). Mesaj kullanıcının dilinde.
- Kullanıcı penceresi **Erişim** bölümü (panel, uygulama, şifre durumu, "Şifre ve giriş bilgileri"); Kullanıcılar ekranı toplu **Erişim…** ve **Şifre…**; profilde panel/uygulama seçimi. Etkinlik kaydı: erişim değişikliği, geçici şifre, giriş bilgisi gönderimi, kullanıcının yeni şifresi.
- GraphQL: `FlxRoleMember.active / inactiveSince / lastLogin / lastSeen / statusBlock / panelAccess / appAccess / mustChangePassword / accessBlock`, `FlxUserAccess`, `flxUsers(status:)`, `flxUserInactiveCount`, `flxUserActivity`, `flxUsersSetActive`, `flxUsersSetAccess`, `flxUsersPassword`.

## 1.10.0
- **Kullanıcılar Excel ile** (Ahmet): Kullanıcılar ekranında **Kişileri indir** (listedeki süzgeçlerle, Excel .xlsx), **Toplu aktar** ve penceredeki **Şablon indir**. İndirilen dosya aktarmanın okuduğu sütunlarla aynıdır (ID, Ad, Soyad, E-posta, WhatsApp numarası, Kullanıcı adı, Rol, Kurum, IBAN, Hesap sahibi); indirip düzenleyip geri yüklemek o kullanıcıları günceller. Şablonda Yardım sayfası var (kurallar, verebileceğiniz roller, sitedeki kurumlar). CSV de yüklenir.
- **Önce önizleme, sonra yazma**: dosya okunur, her satır yeni / güncelle / değişmeyen / çakışma olarak sınıflanır; hiçbir şey yazılmaz. Sonuç sayılarına basınca satırlar süzülür. Çakışan satırlar dışarıda kalır, kalanlar küçük adımlarla (40'ar) yazılır; bitince eklenen ve güncellenen sayısı ile kaydedilemeyen satırlar listelenir.
- **Eşleştirme**: var olan kullanıcı sırayla ID, e-posta, WhatsApp numarası, kullanıcı adıyla bulunur. Başka kullanıcıya ait e-posta, numara ya da IBAN, dosyada aynı kişinin iki kez geçmesi çakışmadır. Var olan kullanıcının boş hücrelerine dokunulmaz.
- **Kurum adı** büyük/küçük harf ve Türkçe harf farkı gözetmeden eşleşir (`YEŞİL derneği` = `yesil Derneği`); sitede yoksa eklenir (kurum veren paket varsa). **Numara** ülke kodu yoksa sitenin dilindeki ülkenin koduyla tamamlanır. Rolü boş yeni kullanıcılar pencerede seçilen rolü alır; isteğe bağlı parola belirleme e-postası.
- **IBAN tek kullanıcıya ait olabilir**: Kullanıcı penceresinde de aynı IBAN başka kullanıcıdaysa kaydedilmez.
- REST: `flx-roles/v1/users/export`, `users/template`, `users/import/preview`, `users/import/apply`.

## 1.9.4
- **Kullanıcı bilgi görünümü yeniden tasarlandı** (Ahmet): üstte avatar (baş harfler), ad, @kullanıcı adı ve rol rozeti; altında ikonlu **İletişim** (e-posta, WhatsApp, kullanıcı adı) ve **Kurum ve ödeme** (kurum, IBAN, alıcı adı) grupları; e-posta, numara ve IBAN yanında Kopyala düğmesi.
- Telefon ülke kodu varsayılanı kullanıcının diline göre (flx-brand 1.10.2): Türkçe → Türkiye +90, İngilizce → ABD +1, bölgeli dil (en_GB) → kendi ülkesi. Yönetim panelinde giriş yapan kullanıcının diline bakar; panel dışında WooCommerce mağaza ülkesi / site dili eskisi gibi.

## 1.9.3
- **Kullanıcı penceresi önce bilgi görünümüyle açılır** (Ahmet): satıra basınca form yerine e-posta, kullanıcı adı, WhatsApp, rol, kurum ve IBAN salt okunur görünür; **Düzenle** forma geçirir, **Vazgeç** görünüme döndürür. "Kullanıcı ekle" doğrudan formda açılır.
- Yönetici ya da kendi hesabınızın rol alanı artık soluk (kapalı) görünür ve altında nedeni yazar; önceden normal alan gibi görünüp basınca açılmıyordu.
- Ortak telefon alanı (flx-brand 1.10.1): alan kodu listesi pencereyi büyütmez, her şeyin üstünde açılır; yer yoksa alanın üstüne açılır.

## 1.9.2
- **Muhasebe** ve **İş Ortağı** personelin yapabildiği her şeyi yapar (Ahmet): bağış açar (kendi referansıyla), kendi bağışçılarını ve kayıtlarını görür, görevler, sertifika, WhatsApp personel araçları. Muhasebe ayrıca tüm bağışları, bağış özetini ve genel raporları görür. İş Ortağı = ortak kurumun ya da uygulama yerinin rol bazında yetkilisi. Kurulu sitelerde güncellemede bir kez eklenir; panelde sonradan kapatılan yetkiye dokunulmaz.

## 1.9.1
- Roller tablosunda kilitli "Yönetim paneline girer" anahtarlarının üstünde WordPress'in onay işareti görünüyordu (bozuk görünüm); artık düz anahtar (Ahmet).

## 1.9.0
- **Tek kullanıcı ekranı** (Ahmet): WordPress'in Kullanıcılar listesinin yerine Flux'un kendi tablosu (Kullanıcılar › Tüm kullanıcılar). Sitedeki **tüm** WordPress kullanıcıları görünür; WordPress'ten, WooCommerce'ten ya da başka yerden eklenen kullanıcı da hemen listede. Rol süzgeci (sayılarıyla), arama (ad, e-posta, kullanıcı adı, numara), kurum süzgeci, sıralanabilir sütunlar, sayfalama.
- **Sütun seçimi**: Kullanıcı adı, E-posta, WhatsApp numarası, Rol, Kurum, IBAN, Kayıt tarihi, Referans linki (kopyala). Seçim tarayıcıda hatırlanır. Telefonda satırlar kart olur.
- **Toplu rol değiştirme**: seçili kullanıcılara tek rol (yöneticiler ve kendiniz atlanır).
- **Tek "Kullanıcı ekle" penceresi**: listedeki düğme, satıra basınca açılan düzenleme ve WordPress'in user-new.php sayfası aynı ortak pencereyi açar (ad, kullanıcı adı, e-posta, WhatsApp, her WordPress rolü; personel rollerinde kurum + kendi IBAN'ı; yeni kullanıcıya WordPress'in "parolanı belirle" e-postası isteğe bağlı). Silme WordPress'in kendi onay sayfasıyla (içeriği kime aktarılacağını sorar).
- **Roller ve erişim → Roller**: Kişiler sekmesi ve rol altındaki kişi listeleri kalktı (Kullanıcılar ekranında). Rol kartındaki kişi sayısı o rolün süzülmüş kullanıcı listesini açar.
- **Yeni hazır roller** (Ahmet): **Faaliyet Mesulü** (Personel + süreç panosu `flxb_track`, bağış özeti, genel raporlar, WhatsApp asistanında kurumunun kayıtlarını iptal/devir), **Muhasebe** (tüm bağış ve bağışçılar, bağış özeti, genel ve dönemsel raporlar; bağış açmaz, referans olmaz), **İş Ortağı** (ortak kurum ya da uygulama yeri kişisi; yalnız giriş, kurumu Kullanıcılar ekranında seçilir; kurban yaptırılan yer ile diğer kurum ayrımı Bağışlar › Ortaklar'daki türle). Mevcut sitelerde güncellemede bir kez eklenir; Müdür yeni süreç panosu yetkisini alır. Yetkiler Roller sayfasından değişir.
- users.php yalnız yöneticide ve ekran açılabiliyorsa yönlenir; silme onayı gibi WordPress adımları ve yönetici olmayanlar WordPress'te kalır. Ekran açılamazsa WordPress'in kendi sayfaları çalışır.
- GraphQL: `flxUsers`, `flxUserRoles`, `flxUserCount`, `flxUsersSetRole`; `FlxRoleMember` alanları `login`, `registered`, `wpRole`, `roleNames`, `deleteUrl`, `isSelf`; `flxRolePersonSave` girdileri `login`, `notify` ve her WordPress rolü.

## 1.8.3
- Türkçede Director rolünün adı "Yönetici" yerine "Müdür": Roller tablosunda hem bu rol hem WordPress yöneticisi (Administrator) "Yönetici" görünüyordu. Rol anahtarı (`flx_yonetici`), yetkileri ve atanmış kullanıcılar değişmedi. Eksik Türkçe metin tamamlandı.

## 1.8.2
- Çağrı Merkezi yetkilerine "Asistanda kurumunun tüm kayıtlarını sorgular ve raporlar" (`flxc_staff_org_data`, Flux Chat 1.74.0) eklendi; verilmezse personel yalnız kendi kayıtlarını görür.

## 1.8.1
- Kişiler formundaki telefon alanı, ekran uygulama içinden (sayfa yenilenmeden) açıldığında da ülke kodlu ortak alan olarak yüklenir; betik yoksa düz telefon kutusu görünür.
- Banka hesabında alıcı adı kişinin adıyla otomatik doldurulmaz; boş kalırsa mesajda kurumun (derneğin) hesap sahibi adı kullanılır.

## 1.8.0
- **Kişiler sekmesi** (Kullanıcılar › Roller ve erişim): FluxWP rolü olan herkes kurumlarına göre gruplu; ad, e-posta ya da numarayla arama, kurum ve rol süzgeci. "Yeni kişi" ya da bir satır tek formu açar: ad soyad, WhatsApp numarası, e-posta, rol, kurum (formdan yeni kurum da eklenir) ve kişinin kendi IBAN'ı + alıcı adı. Yeni kişi e-posta gönderilmeden site kullanıcısı olur (ileride şifre sıfırlayıp giriş yapabilir). Rol tablosu "Roller ve yetkiler" sekmesine taşındı.
- Formdaki WhatsApp numarası ortak telefon alanı (ülke kodu seçimi + doğrulama); listede numara okunur biçimde (+90 555 111 22 33). "+ Yeni kişi" sekme satırının sağında; mobilde süzgeçler yan yana.
- Kişinin kurumu (`flx_org`) ve kendi banka hesabı (`flx_iban`, `flx_iban_holder`); IBAN mod-97 ile doğrulanır. Kurum listesi `flxr_orgs` filtresinden (Flux Donate kaynak ortakları), yeni kurum `flxr_org_create` ile. Diğer paketler `flxr_user_bank()` / `flxr_user_org()` ile okur.
- Profil sayfasında "Kurum ve banka hesabı" bölümü (Flux Admin profilinde Personel sekmesi; özet kartında yalnız kurum rozeti). Yalnız kullanıcı yetkisi olan yönetici değiştirir.
- GraphQL: `flxRolePeople`, `flxRoleOrgs`, `flxRolePersonSave`, `flxRoleOrgCreate`; `FlxRoleMember`'a ad, soyad, rol, kurum, IBAN alanları.

## 1.7.6
- Hazır rollerin (Director, Manager, Staff) veritabanındaki adı İngilizce; her dilde kullanıcının diliyle görünür, eski Türkçe adlar bir kez yeniden adlandırılır.

## 1.7.5
- Yönetim ekranları için dil katalogları güncellendi. Uzun rol eylemleri mobilde satır kırar.


## 1.7.4
- Uyarı rozetlerinin (sekme güncelleme sayacı, yavaş istek işareti) içindeki yazı beyaz; koyu modda rozet zemini daha koyu amber. Ortak modül paketi yenilendi.

## 1.7.3
- Panel yüzeyleri (düğme, etiket, kenarlık) krem yerine nötr gri; ortak modül paketi yenilendi.

## 1.7.2
- Rol ekranının altındaki notta bağlantılar düz HTML yazısı yerine tıklanabilir bağlantı olarak görünür.
- Telefon genişliğinde içerik ekranın dışına taşmıyor (grid sütunları minmax(0,1fr)).

## 1.7.1
- Ekran ortak FluxWP kabuğuna taşındı: başlık, simge, sekmeler, kenar boşlukları, en fazla genişlik ve güvenli alan (safe area) bütün Flux ekranlarında aynı. Sekmeler eski Flux Admin sekmeleri gibi alt çizgili; taşarsa sayfa değil sekme çubuğu kayar. Ortak modül paketi yenilendi.

## 1.7.0
- Klasik (PHP) "Roller ve erişim" sayfası kaldırıldı; wp-admin'de yalnız React ekranı açılır. "Klasik görünüm" bağlantısı, kullanıcı başına görünüm tercihi (`flxr_ui`), eski `admin-post` uçları (`flxr_save`, `flxr_user`, `flxr_reset`, `flxr_role`) ve `assets/admin.css` silindi. Ekran ortak kabukla (`flx_admin_screen`) açılır; açılamazsa boş sayfa yerine "Bu ekran yüklenemedi" uyarısı ve yenile düğmesi görünür.

## 1.6.1
- wp-admin ekranı Flux GraphQL ekran kabuğundan açılır: ilk veri PHP'de sayfaya basılır (yükleniyor göstergesi yok), menüden diğer Flux ekranlarına sayfa yenilenmeden geçilir. Ekranın parçaları sayfa başında birlikte iner (modulepreload).
- Ortak modül paketi yenilendi.

## 1.6.0
- FluxWP mobil uygulamasında Roller ve erişim native çizilir (ortak manifest `app/manifest.json`, GraphQL): rol listesi, yeni rol, sıfırla/sil, roldeki kişiler (ekle, çıkar, ara). Yetki tablosu panelde açılır. Masaüstü panel React ekranını kullanmaya devam eder.

## 1.5.0
- Roller ve erişim ekranı yenilendi: aynı özellikler (rol kartları, yeni rol, yetki tablosu, giriş sonrası ekran, referans süresi, kişiler) ortak FluxWP ekranında, açık/koyu temaya uyar ve FluxWP uygulamasında da açılır. wp-admin'de varsayılan budur; eski görünüm sayfadaki "Klasik görünüm" bağlantısıyla açılır (kullanıcı başına hatırlanır).
- Tüm işlemler GraphQL'de (`flxRoles`, `flxRolesSave`, `flxRoleCreate`, `flxRoleDelete`, `flxRoleReset`, `flxRoleMemberAdd`, `flxRoleMemberRemove`); kaydetme önce her şeyi doğrular, hata varsa hiçbir şey yazılmaz. Belge: docs/flx-roles/GRAPHQL.md.
- Giriş yapan kişinin rolü ve referans linki `flxViewer` ile okunur; yetki kataloğu Flux GraphQL'e bildirilir.
- Gereksinim: Flux GraphQL, PHP 8.1, WordPress 6.5.

## 1.4.1
- Tarayıcının onay/uyarı/giriş pencereleri (confirm, alert, prompt) yerine ortak FluxWP modalı (flx-brand flxDialog): yeni tarz, telefonda alttan açılır, koyu modla uyumlu. Silme gibi geri alınamaz işlemlerde kırmızı onay düğmesi.

## 1.4.0
- Personel telefonu kaydedilince kişi ortak FluxWP kişi tablosuna da yazılır (site kullanıcısına bağlı, `roles / user:<id>` bağı): Flux CRM, Chat ve diğerleri personeli tek kayıtta görür. Personel araçlarına kimin girebileceği yine yalnız kullanıcıdaki numaradan belirlenir; aynı numaralı bir bağışçı personel yetkisi almaz.
## 1.3.5
- Telefon numaraları tüm eklentilerde aynı kuralla okunur: `+90 0532…` yazımındaki fazla sıfır atılır, ülke kodu ve baştaki sıfır olmadan yazılan 10 haneli sabit hat (212…) 90 ile tamamlanır, hane sayısı ya da alan kodu tutmayan Türkiye numarası geçersiz sayılır.

## 1.3.4
- Çevirilerde yer tutucuların (%s, %d, {ad}) yanında silinmiş boşluklar geri geldi (TR, DE, ES, FR, PT, RU, AR); .po/.mo/.l10n.php/JSON paketleri güncellendi.

## 1.3.3
- Telefon kimliği son 10 haneyle değil, ülke kodlu tam numarayla eşleşir. Ülke kodu yazılmayan yerel numara varsayılan 90 ile tamamlanır; iki farklı tam numara aynı kullanıcıya bağlanmaz.

## 1.3.2
- Remove legacy translation response framing from source IDs and all language packs; headings no longer display literal newline escapes.
- Refresh current English and Turkish product screenshots and browser walkthroughs, including mobile and dark views.


## 1.3.1
- Add native WordPress language packs for German, Spanish, French, Brazilian Portuguese, Japanese, Simplified Chinese, Arabic and Russian. English-keyed JSON catalogs preserve legacy gettext compatibility; no Flux Lang dependency.

## 1.3.0
- Uygulama menüsü rol matrisini web görünümünde açar.

## 1.2.2
- FluxWP imzası: Flux ekranlarının alt satırında küçük FluxWP logosu ve fluxwp.com bağlantısı. Ortak modül `includes/flx-brand` (kaynak FluxWP/fluxwp `tools/brand`); kurulu Flux paketlerinden en yeni sürümü bir kez yüklenir, `flx_brand_show` filtresiyle gizlenir.

## 1.2.1
- Yeni logo (FluxWP ikon seti, grup rengi). `assets/icon-pastel.svg` Flux Admin › Görünüm › Paket logoları Pastel iken kullanılır.

## 1.2.0
- Roller ve erişim sayfasına Flux Studio yetkileri: Stüdyo'yu kullanır (`flxst_use`), Stüdyo'yu yönetir (`flxst_manage`).
- Yönetici rolü bu iki yetkiyi bir kez alır; Personel ve İdareci için sayfadan açılır.

## 1.1.0
- Yeni rol: Yönetici (bu sayfadaki her yetki; WordPress yöneticisi değil).
- Panelden yeni rol ekleme ve silme (ör. Gönüllü); yeni rol yalnız panele girme yetkisiyle başlar.
- Kullanıcıya WhatsApp numarası (yalnız yönetici yazar, bir numara tek kişide); asistan için numaradan kişi ve yetki bulma.
- Yeni yetkiler: başkası adına bağış (referans kendisi), kendi bağışçıları, referans bildirimi, WhatsApp asistanında personel araçları, raporlar (alır / görür / zamanlar), Görev/Sertifika/Çağrı yönetimi.
- Personel ve İdareci'ye yeni varsayılan yetkiler bir kez eklenir.

## 1.0.0
- Yeni roller: Personel ve İdareci.
- Kullanıcılar › Roller ve erişim: iki rolün Görev, Sertifika, Bağış ve Çağrı Merkezi erişimini aç/kapat; kişileri ekle/çıkar; girişte açılan ekran.
- Kişisel referans linki (?ref=): linkle gelen ziyaretçinin bağış siparişine referans kişi yazılır. Profil ve Roller sayfasında kopyalanabilir link.
- Görev yetkileri Flux Tasks'in rol ayarıyla eşitlenir; Personel görevlerde atanabilir kişi olur.
- Sistem kontrolü: roller ve henüz uygulanmayan yetkiler.
