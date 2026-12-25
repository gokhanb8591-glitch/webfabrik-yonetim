# WebFabrik API kurulumu

Gerekenler: PHP 8.1 ya da üstü (pdo_mysql, curl, mbstring, sodium gerekmez), MySQL 5.7+ ya da MariaDB 10.3+, https.

## Adımlar

1. cPanel > MySQL Veritabanları: merkez veritabanını ve kullanıcısını oluştur, kullanıcıya TÜM AYRICALIKLAR ver.
2. `sunucu/api/` içindeki her şeyi (`.htaccess` dahil) `public_html/api/` içine yükle.
3. Tarayıcıda `https://ALANADI/api/kurulum.html` adresini aç; veritabanı adı, kullanıcı adı, şifresi ve yönetici e-postasını gir, **Kur**'a bas.
   Sayfa ayar dosyasını `public_html` dışına (`/home/KULLANICI/webfabrik-ayar/config.php`) yazar, rastgele anahtarları üretir ve tabloları kurar. Bu form yalnız ayar dosyası yokken çalışır.
`tests/btt.test.cjs` yedek uçlarını aynı sunucuda sınar.
4. `https://ALANADI/api/v1/durum` adresi `"kurulu": true` göstermeli.

Ayar dosyasını elle hazırlamak istersen örneği `sunucu/ayar/config.ornek.php`. Sonraki sürümlerde tablolar değişirse aynı sayfa kurulum anahtarını (config.php içindeki `kurulum_anahtari`) sorar.

## Bulut Taktik Tahtam yedekleri (ayrı veritabanı)

Üyelerin tahtaları, seansları, kadrosu ve kulüp bilgisi merkezden ayrı bir veritabanında durur (`src/btt.php`, uçlar `/api/btt/v1/...`).

1. `sunucu/api/` içindeki dosyaları `public_html/api/` üstüne yükle. `webfabrik-ayar/config.php` dosyasına dokunma.
2. cPanel > MySQL Veritabanları: yeni bir veritabanı ve yeni bir kullanıcı oluştur, kullanıcıya bu veritabanında TÜM AYRICALIKLAR ver.
3. `https://ALANADI/api/kurulum.html` sayfasında **Bulut Taktik Tahtam yedekleri** bölümünü doldur, **Yedek veritabanını kur**'a bas. Ayar dosyasına kendisi yazar, tabloları kurar.

Bu adım yapılana kadar uygulama eskisi gibi yalnız telefonda çalışır. Üye başına sınır 200 MB'tır (ayarda `btt_kota`, bayt). Üye hesabını ya da yedeğini silince kayıtları bu veritabanından da silinir; silinemezse hesap da silinmez ve hata döner.
cPanel yedeğine yeni veritabanını da ekle.

## Web sitesi ve yönetim paneli

1. `sunucu/paketle.sh` ile üretilen zip'i `public_html` içine yükle, **Extract / Çıkart** de, var olan dosyaların üzerine yazılmasını onayla. Pakette ayar dosyası yoktur; `webfabrik-ayar` klasörü ve veritabanı değişmez.
2. `https://ALANADI/yonetim/` adresini aç, telefondaki uygulamanın e-posta ve şifresiyle gir. Site tabloları kendiliğinden kurulur; kurulumdan kalan geçici "Sitemiz hazırlanıyor" sayfası da bu açılışta kalkar.

Yüklenen görseller `public_html/medya/` klasöründe durur; dosya yedeğine ekle.

## Güvenlik notları

- Şifreler yalnız `config.php` içinde durur; bu dosya web'den erişilemeyen klasördedir.
- Üye şifreleri özetlenerek (password_hash), oturum belirteçleri SHA-256 özetiyle saklanır.
- Giriş, kayıt, kod ve şifre sıfırlama uçlarında hız sınırı vardır.
- `api/src/` klasörü `.htaccess` ile dışarıya kapalıdır.
- cPanel > Yedekleme'den otomatik veritabanı yedeğini aç.

## Test

`tests/sunucu.test.cjs` dosyasının başındaki komutlarla, boş bir veritabanına karşı çalışır.
`tests/btt.test.cjs` yedek uçlarını aynı sunucuda sınar.
