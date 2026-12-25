# WebFabrik API kurulumu

Gerekenler: PHP 8.1 ya da üstü (pdo_mysql, curl, mbstring, sodium gerekmez), MySQL 5.7+ ya da MariaDB 10.3+, https.

## Adımlar

1. cPanel > MySQL Veritabanları: merkez veritabanını ve kullanıcısını oluştur, kullanıcıya TÜM AYRICALIKLAR ver.
2. `sunucu/api/` içindeki her şeyi (`.htaccess` dahil) `public_html/api/` içine yükle.
3. Tarayıcıda `https://ALANADI/api/kurulum.html` adresini aç; veritabanı adı, kullanıcı adı, şifresi ve yönetici e-postasını gir, **Kur**'a bas.
   Sayfa ayar dosyasını `public_html` dışına (`/home/KULLANICI/webfabrik-ayar/config.php`) yazar, rastgele anahtarları üretir ve tabloları kurar. Bu form yalnız ayar dosyası yokken çalışır.
4. `https://ALANADI/api/v1/durum` adresi `"kurulu": true` göstermeli.

Ayar dosyasını elle hazırlamak istersen örneği `sunucu/ayar/config.ornek.php`. Sonraki sürümlerde tablolar değişirse aynı sayfa kurulum anahtarını (config.php içindeki `kurulum_anahtari`) sorar.

## Güvenlik notları

- Şifreler yalnız `config.php` içinde durur; bu dosya web'den erişilemeyen klasördedir.
- Üye şifreleri özetlenerek (password_hash), oturum belirteçleri SHA-256 özetiyle saklanır.
- Giriş, kayıt, kod ve şifre sıfırlama uçlarında hız sınırı vardır.
- `api/src/` klasörü `.htaccess` ile dışarıya kapalıdır.
- cPanel > Yedekleme'den otomatik veritabanı yedeğini aç.

## Test

`tests/sunucu.test.cjs` dosyasının başındaki komutlarla, boş bir veritabanına karşı çalışır.
