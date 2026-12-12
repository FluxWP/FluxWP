# FluxWP içinde ReUI

Bu dizin [ReUI 2.8.1'in ücretsiz kaynaklarını](https://github.com/keenthemes/reui/tree/34c839ca20c576c99b1eb16739509431f1e5e1aa)
kullanır. ReUI bileşenleri kaynak kod olarak dağıtılır. WordPress sayfası açılırken bir CDN'e bağlanmaz.
Lisans metinleri [LICENSE.md](LICENSE.md) dosyasındadır. Eklenti derlemesi bunları
`assets/flux/ReUI-LICENSE.txt` olarak da taşır.

| Kaynak dizin | Kullanılan dosyalar |
| --- | --- |
| `registry-reui/bases/radix/reui` | Badge ve Alert |
| `registry/bases/radix/ui` | Button, Card, Dialog, Input, Label, NativeSelect, Sheet, Table ve Textarea |
| `registry/bases/radix/ui/sidebar.tsx` ve mobil ekran kancası | `apps/wp-embed/src/sidebar.tsx` içindeki SidebarProvider, mobil Sheet ve menü denetimleri |
| `registry/styles/style-nova.css` | `nova.source.css` içindeki ilgili bileşenlerin Nova stilleri |

## WordPress uyarlamaları

- Yeni ekranlarda bileşenleri `@fluxwp/ui/reui` üzerinden alın ve ekran köküne `flx-reui` sınıfını ekleyin.
  Renkler ve köşe yarıçapları Flux temasından gelir. Tailwind Preflight kapalıdır.
- ReUI üreticisinin simge yer tutucuları Lucide simgelerine bağlandı. Sınıflar için `clsx`,
  davranış için Radix'in tekil paketleri kullanılır. NativeSelect, sınıfı doğrudan seçim alanına aktarır.
- Sheet ve Dialog en yakın ekranın içinde açılır. Menü kendi kapsayıcısını verir.
  Böylece iki ekranın kısa süre birlikte göründüğü geçişlerde tema ve odak korunur.
- Sol menü WordPress'in oluşturduğu bağlantıları, yetkileri ve kullanıcının daraltma tercihini korur.
  Klasik yönetim sayfalarında ve React paketi yüklenemezse WordPress menüsü çalışmaya devam eder.
- Bağışlar ReUI Table ile mevcut sunucu sayfalamasını, filtrelerini ve toplu işlemlerini kullanır.
  Sağ panelde yalnızca izin verilen işlemler sunulur. PHP formları ve diğer eklentilerin kutuları
  tam kayıt sayfasında kalır. Çağrı Merkezi pilotu React sohbet ekranını kapsar.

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
