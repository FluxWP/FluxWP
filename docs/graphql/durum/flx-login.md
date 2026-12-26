# flx-login 3.0.0

- Faz: 1
- Durum: ✱
- PR:

Yeni paket: 1 sorgu + 2 mutation, 3 kayıtlı işlem, sözleşme testi 15/15. Gizli değerler yalnız yazılır. React ekranı `flxlg-settings`. Klasik ekran hiç olmadı, eşleme dosyası yok.

## İstisnalar

| Uç / akış | Paket | Neden | GraphQL tarafı |
|---|---|---|---|
| `/flx-login/*`, `flx-login/v1/*` | flx-login | Giriş akışı: sağlayıcı form POST'u ve oturumsuz uygulama isteği; Flux App OAuth uçları gibi | — |
