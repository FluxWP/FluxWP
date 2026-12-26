# Değişiklikler

## 3.0.0

- İlk sürüm. Google, Apple ve e-posta koduyla giriş: WordPress giriş ekranında, WooCommerce giriş ve kayıt formlarında, "Giriş düğmeleri" bloğunda ve `[flx_login]` kısa kodunda.
- Profilde ve WooCommerce hesabında "Bağlı hesaplar": Google ya da Apple bağlanır, kaldırılır. Hesaba girmenin son yolu kaldırılamaz.
- E-postası eşleşen mevcut hesap yalnız adresin sahibi Google ya da Apple ise kendiliğinden bağlanır; yönetim yetkisi olan hesaplardan her zaman bir kez parola istenir.
- Yeni hesap, kullanım şartları ve gizlilik ilkesi kabul edildikten sonra açılır (ayardan kapatılabilir).
- Mobil uygulamalar kendi Google / Apple girişini siteye doğrulatıp Flux App oturumu alabilir (Flux App 3.1.0+).
- Hesap silinince Apple'daki izin de geri alınır (.p8 anahtarı girildiyse).
