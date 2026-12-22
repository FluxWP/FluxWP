# FluxWP içinde ReUI

Bu dizin [ReUI 2.8.1'in ücretsiz kaynaklarını](https://github.com/keenthemes/reui/tree/34c839ca20c576c99b1eb16739509431f1e5e1aa)
kullanır. ReUI bileşenleri kaynak kod olarak dağıtılır. WordPress sayfası açılırken bir CDN'e bağlanmaz.
Lisans metinleri [LICENSE.md](LICENSE.md) dosyasındadır. Eklenti derlemesi bunları
`assets/flux/ReUI-LICENSE.txt` olarak da taşır.

| Kaynak dizin | Kullanılan dosyalar |
| --- | --- |
| `registry-reui/bases/radix/reui` | Badge ve Alert |
| `registry/bases/radix/ui` | Button, Card, Dialog, DropdownMenu, Input, Label, NativeSelect, Select, Sheet, Table, Tabs ve Textarea |
| `registry/bases/radix/ui/sidebar.tsx` ve mobil ekran kancası | `apps/wp-embed/src/sidebar.tsx` içindeki SidebarProvider, mobil Sheet ve menü denetimleri |
| `registry/styles/style-nova.css` | `nova.source.css` içindeki ilgili bileşenlerin Nova stilleri |

## WordPress uyarlamaları

- Yeni ekranlarda bileşenleri `@fluxwp/ui/reui` üzerinden alın ve ekran köküne `flx-reui` sınıfını ekleyin.
  Renkler ve köşe yarıçapları Flux temasından gelir. Tailwind Preflight kapalıdır.
- ReUI üreticisinin simge yer tutucuları Lucide simgelerine bağlandı. Sınıflar için `clsx`,
  davranış için Radix'in tekil paketleri kullanılır. NativeSelect, sınıfı doğrudan seçim alanına aktarır.
- Tek seçimli alanlarda `SelectField` ve `SelectOption` kullanın. `value` sayı veya metin olabilir.
  `onValueChange` her zaman metin döndürür. Boş filtre için `<SelectOption value="">Tümü</SelectOption>`
  tanımlayın. Forma gönderilecek alanın `name` değerini ve görünür bir etiket veya `aria-label` ekleyin.
  Yalnız simge gösteren `iconOnly` alanlarında `aria-label` kullanın.
- Eylem menüleri için `DropdownMenuTrigger` ile düğmeyi, `DropdownMenuContent` içinde
  `DropdownMenuItem` ile her eylemi tanımlayın. Fare ve klavye işlemlerini `onSelect` ile yönetin.
- Select, DropdownMenu, Sheet ve Dialog en yakın ekranın içinde açılır. Sol menü kendi kapsayıcısını verir.
  Böylece iki ekranın kısa süre birlikte göründüğü geçişlerde tema ve odak korunur.
- Aynı ekrandaki içerik panelleri için `@fluxwp/ui/reui` içinden `Tabs` ve `TabsList` kullanın.
  Her `TabsTrigger` öğesini aynı `value` değerine sahip bir `TabsContent` ile eşleştirin.
  İçerik ağdan yükleniyorsa `activationMode="manual"` ile ok tuşları yalnızca odağı taşır.
  Sayfa bağlantıları ve filtreler için mevcut gezinme ve düğme davranışlarını koruyun.
- Sol menü WordPress'in oluşturduğu bağlantıları, yetkileri ve kullanıcının daraltma tercihini korur.
  Klasik yönetim sayfalarında ve React paketi yüklenemezse WordPress menüsü çalışmaya devam eder.
- Bağışlar ReUI Table ile mevcut sunucu sayfalamasını, filtrelerini ve toplu işlemlerini kullanır.
  Sağ panelde yalnızca izin verilen işlemler sunulur. PHP formları ve diğer eklentilerin kutuları
  tam kayıt sayfasında kalır. Çağrı Merkezi pilotu React sohbet ekranını kapsar.

## Eklentiler için ortak bileşenler

CRM örneği için `packages/modules/src/crm/CrmScreen.tsx` ve `Contacts.tsx` dosyalarına bakın.
Ekranlar `Screen` ve `DataTable` bileşenlerini `@fluxwp/ui` üzerinden alır.

- Araç çubukları, tablo ve işlem düğmeleri için `Button` kullanın. Varsayılan boyut
  (`md`) giriş alanlarıyla aynı yüksekliği kullanır. Simgeli kare düğmelerde `size="icon"`
  seçin. Diğer boyutlar `xs`, `sm`, `lg`, `xl` ve bunların `icon-` karşılıklarıdır.
  Temadan bir boyutu değiştirmek için ilgili değişkeni ayarlayın (örneğin `--flux-button-h-md`).
  `size={null}` sıralama başlığı veya küçük resim gibi içeriğe göre boyutlanan öğeler içindir.
- Ana bölümleri `Screen.sections` ile tanımlayın. `items` dizisinde sabit bir kimlik, çevrilmiş etiket
  ve isteğe bağlı simge kullanın. `current` değerini rotadan okuyun. `onChange` bölümü değiştirir.
  Detaydan listeye dönmek için `onReselect`, ön yükleme için `onIntent` kullanılabilir.
  WordPress menüsünde kendi bağlantıları olan sekmeleri `bindSections` ile eşleyin.
- Sekme görünümünü uygulama kökünde `SectionStyleContext.Provider` ile seçin.
  `line` varsayılan görünümdür. `segmented` ve `tiles` aynı bölüm tanımlarını kullanır.
  Liste filtrelerini ayrı tutun.
- Her tabloya benzersiz ve sabit bir `id` verin. `columns` içinde ilk sütun her zaman görünür.
  Diğer sütunların hangi görünümden itibaren açılacağını `minPreset` belirler
  (`simple`, `standard`, `detailed`). Kullanıcı tercihleri tarayıcıda tabloya göre saklanır.
- `features` ve sağlanan işlevler arama, filtreleme, sıralama, seçim ve sayfalama araçlarını belirler.
  Veriyi ve yetki kontrollerini eklenti yönetir. Aktif sorguları temizleme olanağını korumak
  için `searchActive` ve `filtersActive` değerlerini geçin. Sayfalama araçları kapatıldığında
  diğer kayıtlara ulaşmak için gerekirse önceki ve sonraki sayfa düğmeleri görünür kalır.
- `toolbar` içinde `ListFilters` kullanın. `search` ile aramayı, `chips` ile hızlı filtreleri,
  `children` ile panel alanlarını ve `options` ile onay kutularını tanımlayın.
  Paneli temizlerken aramayı ve hızlı filtreleri koruyun. `active` yalnızca paneldeki filtreleri sayar.
- `features` listesinde `resizing` ve `reordering` bağımsızdır. Sade görünümde ikisi de
  kapalı başlar. Başlık kenarını sürükleyerek veya odaklayıp ok tuşlarıyla genişliği değiştirin.
  Çift tıklama veya Enter ile otomatik genişliğe dönün. Başlıktaki veya Görünüm'deki
  sütun menüsü kilitsiz sütunları taşır. Kilitli sütunlar konumlarını korur.

## Flux parçaları

ReUI görünümündeki bu parçaların kaynağı bu depodadır (`parts.css`). Bir modülde aynı işi yapan yeni bir bileşen yazmayın.
Örnek ekran: `packages/modules/src/graphql/GraphqlSettingsScreen.tsx`.

| Parça | Ne için | Not |
| --- | --- | --- |
| `Field` | Etiket, alan, yardım ve hata | Tek alanı kendisi bağlar (`id`, `aria-describedby`, `aria-invalid`). Birden çok alan ya da seçenek grubu için `group`. Ayar sayfasında `layout="row"`. |
| `Segmented` | Yan yana birkaç seçenekten biri | Gerçek radyo düğmeleridir. Yalnız simgeli seçeneğe `title` verin. Sayfa bölümleri için `Screen.sections` kullanın. |
| `ColorField` | Renk örneği ve kodu | Boş değer "varsayılan" demektir; `fallback` o rengi gösterir, `resetLabel` boşa döndürür. |
| `SaveBar` | Ayar formunun kaydet düğmesi | `dirty` iken ekranda kalır. `onSave` yoksa formu gönderir. |
| `StatGroup`, `Stat` | Ekranın üstündeki özet sayılar | `onClick` verilirse süzgeç düğmesi olur; `active` seçili süzgeci gösterir. |
| `Progress` | İlerleme | Değer yoksa yalnız "sürüyor" der. |
| `Skeleton` | Gelmekte olan içeriğin yeri | Boyutu `className` ya da `style` ile verin. |
| `useToasts` | İşlem sonrası kısa ileti | `{toasts}` ekran kökünde bir kez basılır. Üzerindeyken kapanmaz; hata daha uzun kalır. |

Onay kutusu, radyo ve anahtar için `@fluxwp/ui` içindeki `Check` kullanılır (`radio`, `switch`, `note`, `error`).
Renkler yalnız ortak tonlardan gelir: `docs/flx-admin/TEMA.md`.

## Derleme ve kontrol

Kök dizinde `bun install --frozen-lockfile` çalıştırın. ReUI kaynaklarını veya tema dosyalarını
değiştirince `bun run --filter @fluxwp/ui reui:css` ile `nova.css` dosyasını üretin.
Otomatik kontrol için komuta `--check` ekleyin.

```sh
bun run --filter @fluxwp/ui test
bash tools/fluxapp/embed-sync.sh flx-chat
bash tools/fluxapp/embed-sync.sh flx-donate --no-build
bash tools/fluxapp/embed-sync.sh flx-admin --no-build
node tools/fluxapp/verify-bundle.mjs --strict plugins/{flx-chat,flx-donate,flx-admin}/assets/flux
```

Flux Admin diğer eklentilerin sürüm ve dosya özetlerini okuduğu için en son derlenir.
