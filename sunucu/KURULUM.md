# WebFabrik API kurulumu

Gerekenler: PHP 8.1 ya da üstü (pdo_mysql, curl, mbstring, sodium gerekmez), MySQL 5.7+ ya da MariaDB 10.3+, https.

## Dosyalar nereye

| Depoda | Sunucuda |
| --- | --- |
| `sunucu/api/` içindeki her şey (`.htaccess` dahil) | `public_html/api/` |
| `sunucu/ayar/config.ornek.php` | `/home/KULLANICI/webfabrik-ayar/config.php` (public_html DIŞINDA) |

## Adımlar

1. cPanel > MySQL Veritabanları: merkez veritabanını ve kullanıcısını oluştur, kullanıcıya TÜM AYRICALIKLAR ver.
2. `config.php` dosyasını doldur: veritabanı şifresi, yönetici e-postası, iki rastgele anahtar, gönderen e-posta adresi.
3. Dosyaları yükle.
4. Tarayıcıda `https://ALANADI/api/kurulum.html` adresini aç, kurulum anahtarını gir, "Tabloları kur"a bas.
5. `https://ALANADI/api/v1/durum` adresi `"kurulu": true` göstermeli.
6. Kurulumdan sonra `config.php` içindeki `kurulum_anahtari` değerini boşalt (`''`). Güncelleme gerektiğinde yeniden doldurursun.

## Güvenlik notları

- Şifreler yalnız `config.php` içinde durur; bu dosya web'den erişilemeyen klasördedir.
- Üye şifreleri özetlenerek (password_hash), oturum belirteçleri SHA-256 özetiyle saklanır.
- Giriş, kayıt, kod ve şifre sıfırlama uçlarında hız sınırı vardır.
- `api/src/` klasörü `.htaccess` ile dışarıya kapalıdır.
- cPanel > Yedekleme'den otomatik veritabanı yedeğini aç.

## Test

`tests/sunucu.test.cjs` dosyasının başındaki komutlarla, boş bir veritabanına karşı çalışır.
