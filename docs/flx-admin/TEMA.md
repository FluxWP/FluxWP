# Flux Admin renk ve etkileşim dili

Panelin bütün hover, basılı, seçili ve odak renkleri tek yerden gelir: `plugins/flx-admin/assets/css/tokens.css`. React ekranları aynı değerleri `packages/tokens` üzerinden (`--flux-*`) alır. Yeni bir ekranda sabit renk (`#000`, `#fff`, `#2271b1`…) yazmayın.

## Durumlar

| Öğe | Normal | Üzerinde | Basılı | Seçili | Odak (klavye) |
|---|---|---|---|---|---|
| Ana düğme | vurgu rengi | vurgunun bir ton yakını; zaten koyuysa bir ton açığı | iki ton | | 2 px halka |
| İkincil / sade düğme, sekme, satır, menü | saydam | yumuşak zemin, yazı aynı okunur | biraz daha koyu zemin | vurgu tonlu zemin | 2 px halka |
| Tehlike | kırmızı | kırmızının koyu tonu | bir ton daha | | 2 px halka |
| Bağlantı | okunur vurgu | aynı ailenin güçlü tonu | | | 2 px halka |
| Alan | kenarlık | kenarlık belirginleşir | | | kenar 2 px odak rengi |
| Pasif | %50-60 opaklık | değişmez | değişmez | | yok |

Renk geçişi 0,14 sn'dir. Hover hiçbir zaman ölçü değiştirmez. `prefers-reduced-motion` geçişleri kapatır, `forced-colors` durumunda çizgi kullanılır.

## Değişkenler

| Anlam | wp-admin (`--flxa-…`) | React (`--flux-…`) |
|---|---|---|
| Sayfa zemini / kart / ikinci ve üçüncü yüzey | `bg` / `card` / `surface-2` / `surface-3` | `bg` / `surface` / `surface2` / `surface3` |
| Kenarlık / yazı / soluk yazı | `border` / `text` / `muted` | `border` / `text` / `text-muted` |
| Vurgu dolgusu / üstündeki yazı | `accent` / `on-accent` | `primary` / `primary-contrast` |
| Dolgu: üzerinde / basılı | `accent-hover` / `accent-active` | `primary-hover` / `primary-active` |
| Vurgu renginde yazı ve simge (4,5:1) | `accent-strong` | `primary-text` |
| Bağlantı: üzerinde | `link-hover` | `link-hover` |
| Yumuşak zemin: üzerinde / basılı | `hover` / `press` | `hover` / `press` |
| Seçili / seçili ve üzerinde | `sel` / `sel-hover` | `selected` / `selected-hover` |
| Odak halkası (3:1) | `focus` | `focus` |
| Tehlike dolgusu / üzerinde / yazısı | `danger` / `danger-hover` / `on-danger` | `danger-solid` / `danger-solid-hover` / `on-danger` |
| WordPress bileşenlerinin dolgusu (beyaz yazı) | `accent-wp` | |
| Geçiş süresi | `t-color` | |

Vurgu rengini **yazı** rengi olarak kullanmayın (açık sarıda okunmaz): `--flxa-accent-strong` / `--flux-primary-text`.

Flux Admin kapalıyken eklenti CSS'i yedek değerle çalışır: `var(--flxa-hover, #f0f0f1)`.

## Sol menü ve üst çubuk

WordPress renk şemaları (`colors.min.css`) menüye `opensub` gibi sınıflarla güçlü seçiciler yazar. Tek tek ezmek yerine:

1. Durum kuralları yalnız değişken yazar (`--m-fg`, `--m-bg`, `--m-ic`…) ve `:where()` içindedir, yani sıraları dışında ağırlıkları yoktur.
2. Rengi boyayan **tek** kural vardır; seçicisi hiçbir şemanın geçemeyeceği ağırlıktadır (`:is(#adminmenu, #_._._…)`).

Yeni durum eklerken yalnız değişken yazın; boya kuralına dokunmayın, `!important` kullanmayın. Üst çubuk aynı düzeni `--b-*` ile kullanır.

React ekranları panelin kendi yüzeylerini giyer (`toCssVars`, `packages/tokens`): kart, alan ve menü, çevresindeki sayfayla aynı tondadır. Kendi açık / koyu anahtarı olan ekran (Görevler, Stüdyo) panelden farklı moddayken `packages/tokens` paletine döner.

## Koyu tema koruması

`admin.js` (`dgScan`) koyu temada klasik sayfalardaki sabit beyaz kutuları koyulaştırır. **React ekranlarına (`.flux-root`) dokunmaz**: orada her renk `--flux-*` değişkeninden gelir, sabit renk koyu temada olduğu gibi kalır. Yalnız ekranın içine gömülen yabancı içerik (`.flx-raw`) düzeltilir. 64 pikselden küçük, rengi satır içinde verilmiş boş kutular renk örneği sayılır ve değişmez. Açık bir vurgu rengiyle (sarı) dolu düğmeyi de beyaz kutu sanır; arka plan resmi olan öğeye dokunmadığı için `admin.css` bu dolgulara boş bir `background-image` verir. Vurgu renginde dolu yeni bir öğe eklerseniz o listeye ekleyin; test eksik kalanı `lost` olarak bildirir.

## Test

`tools/tests/admin-theme/README.md`: 9 renk şeması, 5 vurgu rengi, açık ve koyu.
