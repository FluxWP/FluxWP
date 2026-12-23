# @fluxwp/ui

## 0.13.0
- `SegmentedField`: kapalı seçeneğin yazısı açık temada da okunur.
- `DatePicker` ve `Select`, `Dialog` ya da `Sheet` içinde de çalışır: takvim ve liste tıklamayı, odağı ve kaydırmayı alır, Esc yalnız onları kapatır.
- ReUI parçaları: koyu panelin içinde kendi açık görünümünü kullanan ekran (Tasks, Studio) düğme, alan ve menülerin koyu hallerini almaz. Seçili olmayan sekmenin yazısı her vurgu renginde okunur. `Alert` içindeki kapatma düğmesi telefonda da yazının yanında durur.
- Takvimin hızlı seçim bölümü ekranın renklerini kullanır.
- Aranabilir `Select` alanının klavye odağı halkası açık vurgu renklerinde de görünür.
- `DataTable`: telefonda satır karta dönüştüğünde sütun adı uzun değerin yanında ezilmez. Yeni `onRowClick`: satırın boş yerine basınca kayıt açılır (satırdaki bağlantı, düğme ve kutular kendi işini yapar). İlk sütun kartın başlığıyla aynı hizada başlar.
- `PhoneField`: ReUI düğmesi ve alanı; yeni `placeholder`.
- `confirmDialog`: `Dialog` ya da `Sheet` açıkken sorulan soru tıklamayı ve Esc'i kendisi alır; arkadaki pencere kapanmaz, soru ikinci kez açılmaz.
- `SaveBar`: yeni `disabled` (değişiklik var ama henüz kaydedilemez).
- `DropdownMenuSub`, `DropdownMenuSubTrigger`, `DropdownMenuSubContent`: menü içinde menü. Geniş ekranda yanda açılır; telefonda alttan açılan menünün içinde, başlığının altında açılır.
- `NativeSelect`: ok simgesi ve iç boşluk sağdan sola dillerde doğru tarafta.
- `ColorField`: `pattern` ile formun kabul ettiği renk kodu verilebilir; tarayıcı başka yazıyla kaydı durdurur. Renk kodu sağdan sola dillerde de soldan sağa yazılır.
- `DataTable`: `header` var, arama ve filtre yoksa "Görünüm" ve satır filtresi düğmesi başlıkla aynı satırda, satır sonunda durur (boş bir araç satırı açılmaz). Telefonda ilk sütun da kartın kenarıyla hizalı.
- `Select`: ReUI alanı ve ok simgesi (`NativeSelect` görünümü), arama kutusu `Input`; liste, tema ve odak halkası ekranın belirteçlerinden. `className` ve `style` artık dış kutudadır. Yeni `aria-describedby`, `aria-invalid`, `aria-required` (`Field` içinde doğrudan kullanılabilir).
- `DatePicker` ve `DateCalendar`: gün, ay, yıl ve hızlı seçim düğmeleri ReUI `Button`, elle yazma alanları `Input`. Stil artık `date-picker.css` (`flx-cal__*`); klasik PHP sayfalarının `date.css` dosyasına bağlı değil. Bileşen özellikleri değişmedi.
- `Modal`: içi ReUI `Dialog`: odak pencerede kalır, Esc ve dışarı tıklama kapatır, kapanınca odak açan düğmeye döner, kapatma düğmesi vardır. Yeni `useOpener` (düğmesiz açılan pencereler için odak dönüşü). Yeni ekranlar doğrudan `Dialog` kullanır.
- `@fluxwp/ui/forms`: düğme, alan, metin kutusu ve açılır liste ReUI parçalarıyla çizilir; odak halkası, etiket ve düğmeler aynı görünümde, anahtar sağdan sola dillerde doğru yöne kayar. Sınıflar (`flxff-*`), özellikler ve `--flxff-*` değişkenleri aynı; yeni `--flxff-focus`, `--flxff-star`, `--flxff-knob`.

## 0.12.0
- ReUI görünümünde ortak parçalar (`@fluxwp/ui/reui`): `Field` (etiket, alan, yardım, hata; erişilebilirlik bağları kendiliğinden), `Segmented`, `ColorField`, `SaveBar`, `Stat` / `StatGroup`, `Progress`, `Skeleton`, `useToasts`. Kullanım: `src/reui/README.md`.
- `useWpGlobal( 'wp.media' )`: ekran açıldıktan sonra gelen WordPress betiğini bekler. `WpEditor` düzenleyici gelene kadar düz metin kutusu gösterir.
- Düğme, bağlantı, sekme, satır, kart ve alanlar `@fluxwp/tokens` etkileşim tonlarını kullanır; tek klavye odağı halkası. Pasif anahtarların gizli kutusu görünmez, sistem kontrolleri koyu temaya uyar.
- `DropdownMenu`: dar pencerede menü düğmenin üstünü kapladığında, basılı tutup bırakmak altta kalan öğeyi seçmez.
- `Check`: kutu ile yazının arası eşitlendi, sağdan sola dillerde doğru tarafta durur. Koyu temada `Segmented` seçimi belirgin.

## 0.11.1
- `Select`: telefondaki alttan pencerenin başlığı yalnız etiket metni (etiket select'i sarıyorsa seçeneklerin metni başlığa karışıyordu: "DurumTüm durumlar").

## 0.11.0
- `Select`: ortak aranabilir açılır liste (tarayıcının `<select>`'i yerine). `options` `{ value, label, group?, hint?, disabled? }`; `group` aynı başlık altında toplar. Arama kutusu 8'den çok seçenekte kendiliğinden (`search`), büyük/küçük harf ve aksan fark etmez, grup adı eşleşirse grubun tamamı görünür. Liste portal ile açılır, ekranda yer varsa aşağı yoksa yukarı, en çok 380 px ve kaydırılır; telefonda (600 px ve altı) alttan açılan pencere, başlığı select'in etiketi; klavye (oklar, Enter, Esc, Home/End, harf), dokunmatik, koyu tema. Tetikleyici sarmalayıcısız gerçek `<select>` olduğu için ekranın select stilini, `name`/`required` ve fieldset disabled'ı aynen alır. Stil `select.css` (styles.css içinde).
- `ListBar`: arama kutusunun sol üstünde küçük başlık (varsayılan kutunun `aria-label`'ı; `searchLabel` ile değişir, `false` kapatır). Arama, select ve tarih alanları aynı yükseklikte (`--flux-control-h`).

## 0.10.0
- `Screen`: yeni `tabsEnd`; `Tabs`: yeni `end`. Sekme satırının sağ ucuna düğme (ör. "+ Yeni kişi") konur (`flx-tabs__end`).

## 0.9.0
- `Screen`: yeni `backButton` ({ label, href?, onClick? }). Alt/düzenleme ekranlarında geri düğmesi başlıktaki modül simgesinin yerine geçer (`flx-page__backbtn`); içerikte ayrı geri bağlantısı yazılmaz. `back` (içerik üstü bağlantı) eski ekranlar için durur.

## 0.8.1
- `Screen`: ürün adıyla verilen başlık ("Flux Performance") `ScreenDefaults.title` (paketin sol menüdeki adı, ör. "Performans") ile gösterilir; kayıt ve alt sayfa başlıkları aynen kalır.

## 0.8.0
- `SystemChecks`: klasik Sistem Kontrolü ekranı (durum çipleri ve filtresi, "Kontrol: SS:DD", grup başına özet, Durum/Kontrol/Ayrıntı/Kaynak/İşlem tablosu). Metinler 10 dilde içinde (`lang`); stil styles.css'te (`flxsc-*`).

## 0.7.0
- `WpEditor`: klasik WordPress editörü (TinyMCE + Metin sekmesi) React ekranında; sayfa `wp_enqueue_editor()` ile yükler. WordPress dışında (uygulama, headless) düz metin alanına düşer.

## 0.6.0
- `ListBar` ve `ListPages`: klasik Flux Admin liste çubuğu (arama, birincil filtreler, "Filtreler" paneli, Temizle) ve sayfalama (sayfa numaraları, "Sayfa başı"). `listPerPage(id)` kayıtlı sayfa başını okur.
- `Screen`: `back` (başlığın üstünde geri bağlantısı); `ScreenDefaults` bağlamı ile alt başlığı olmayan ekrana varsayılan alt başlık.

## 0.5.0
- `@fluxwp/ui/forms`: Flux Forms formları React'te (headless siteler için). `FluxForm` flxForm verisini çizer, adımları, doğrulamayı (zorunlu, e-posta, telefon, URL, uzunluk, sayı/tarih sınırı, seçim sayısı), alan genişliklerini, toplam tutarı ve sunucu hatalarını yönetir; flxFormSubmit girdisini (`formId`, `fields`, `honeypot`, `captchaToken`) verir. Her alan türünün kendi bileşeni var (metin, seçim, çoklu seçim, görselli seçim, evet/hayır, anahtar, dosya, yıldız, 1-5, 0-10, başlık, bağlantı, HTML, toplam); `components` ile değiştirilebilir. Metinler EN + TR. Stil `@fluxwp/ui/forms.css`, açık ve koyu.

## 0.3.4
- `Screen` and `Tabs` (shared screen shell: title, tabs, padding, max width, safe area) are exported, so external plugin screens look like the Flux screens.

## 0.3.3
- npm: README with install and usage, description and keywords.

## 0.3.2
- Modal penceresi ve bildirim (toast) wp-admin'de sol menünün ve üst çubuğun üstünde açılır (z-index 100100). Önceden sol menü pencerenin üstünde kalıyordu.

## 0.3.1
- `sanitizeHtml` drops scripts, event handlers, forms and unsafe URLs. Image `data:` URLs are limited to png, jpeg, gif and webp. Links get `rel="noopener noreferrer"` and open outside the app.

## 0.3.0

- Figtree, Nunito ve Nunito Sans gömülü. Başlıklar heading ailesi ve 800 ağırlık. Birincil düğme 40px, ağırlık 700.
