# WebFabrik API kurulumu

Gerekenler: PHP 8.1 ya da üstü (pdo_mysql, curl, mbstring, sodium gerekmez), MySQL 5.7+ ya da MariaDB 10.3+, https.

## Adımlar

1. cPanel > MySQL Veritabanları: merkez veritabanını ve kullanıcısını oluştur, kullanıcıya TÜM AYRICALIKLAR ver.
2. `sunucu/api/` içindeki her şeyi (`.htaccess` dahil) `public_html/api/` içine yükle.
3. Tarayıcıda `https://ALANADI/api/kurulum.html` adresini aç; veritabanı adı, kullanıcı adı, şifresi ve yönetici e-postasını gir, **Kur**'a bas.
   Sayfa ayar dosyasını `public_html` dışına (`/home/KULLANICI/webfabrik-ayar/config.php`) yazar, rastgele anahtarları üretir ve tabloları kurar. Bu form yalnız ayar dosyası yokken çalışır.
`tests/btt.test.cjs` yedek uçlarını aynı sunucuda sınar.
`tests/btt-ekip.test.cjs` ödev, bildirim ve canlı tahta uçlarını, `tests/izle.cjs` oyuncu sayfasını tarayıcıda sınar (ayarda `btt_push_test`; canlı sunucuya yazılmaz).
4. `https://ALANADI/api/v1/durum` adresi `"kurulu": true` göstermeli.

Ayar dosyasını elle hazırlamak istersen örneği `sunucu/ayar/config.ornek.php`. Sonraki sürümlerde tablolar değişirse aynı sayfa kurulum anahtarını (config.php içindeki `kurulum_anahtari`) sorar.

## Bulut Taktik Tahtam yedekleri (ayrı veritabanı)

Üyelerin tahtaları, seansları, kadrosu ve kulüp bilgisi merkezden ayrı bir veritabanında durur (`src/btt.php`, uçlar `/api/btt/v1/...`).

1. `sunucu/api/` içindeki dosyaları `public_html/api/` üstüne yükle. `webfabrik-ayar/config.php` dosyasına dokunma.
2. cPanel > MySQL Veritabanları: yeni bir veritabanı ve yeni bir kullanıcı oluştur, kullanıcıya bu veritabanında TÜM AYRICALIKLAR ver.
3. `https://ALANADI/api/kurulum.html` sayfasında **Bulut Taktik Tahtam yedekleri** bölümünü doldur, **Yedek veritabanını kur**'a bas. Ayar dosyasına kendisi yazar, tabloları kurar.

Bu adım yapılana kadar uygulama eskisi gibi yalnız telefonda çalışır. Üye başına sınır 200 MB'tır (ayarda `btt_kota`, bayt). Üye hesabını ya da yedeğini silince kayıtları bu veritabanından da silinir; silinemezse hesap da silinmez ve hata döner.
cPanel yedeğine yeni veritabanını da ekle.

## Bulut Taktik Tahtam: ödev ve canlı ortak tahta

Yedek veritabanı kuruluysa ayrıca bir şey yapmak gerekmez; dosyalar yüklenince tablolar ilk kullanımda kendiliğinden eklenir (`src/btt_ekip.php`).

- **Oyuncu sayfası** `https://ALANADI/izle/?g=...` adresindedir. Oyuncu üye olmaz. 3D dosyaları (`site/izle/v-SÜRÜM`) uygulama deposundaki `araclar/izle-paketi.sh` ile gelir; uygulama sürümü değişince yeniden çalıştırılır.
- **Saklama:** ödevler ve sonuçları 60 gün, canlı tahta en çok 4 saat durur. Hesap silinince hepsi gider. Oyuncudan yalnız kısa ad ("Ali Y."), izleyip izlemediği ve yanıtları tutulur.
- **Bildirim:** tarayıcı bildirimi (Web Push) kullanılır, ücretli hizmet ve hesap gerekmez. İmza anahtarı ilk kullanımda üretilir, `btt_meta` tablosundadır; silinirse oyuncular bildirimi yeniden açmalıdır. PHP'de `curl` ve `openssl` açık olmalıdır. Uyarının içinde ad ya da ödev yazmaz.
- **Yük:** canlı tahtada her telefon 1-3 saniyede bir istek atar. Paylaşımlı barındırmada aynı anda onlarca canlı tahta beklenirse daha güçlü bir sunucu gerekir.

## Web sitesi ve yönetim paneli

1. `sunucu/paketle.sh` ile üretilen zip'i `public_html` içine yükle, **Extract / Çıkart** de, var olan dosyaların üzerine yazılmasını onayla. Pakette ayar dosyası yoktur; `webfabrik-ayar` klasörü ve veritabanı değişmez.
2. `https://ALANADI/yonetim/` adresini aç, telefondaki uygulamanın e-posta ve şifresiyle gir. Site ve panel tabloları kendiliğinden kurulur; kurulumdan kalan geçici "Sitemiz hazırlanıyor" sayfası da bu açılışta kalkar.

Yüklenen görseller `public_html/medya/` klasöründe durur; dosya yedeğine ekle.

## Web sitesi lisansları

Kod: `src/lisans.php`. Müşterinin sitesi (ör. haber sitesi) lisansını alan adına bağlı bir anahtarla sorar. Tablolar (`site_keys`, `site_apps`) ve "Haber sitesi" ürünü ilk kullanımda kendiliğinden eklenir; `haber-sitesi` ya da `trakya360` kısa adlı bir ürün varsa o işaretlenir. Başka bir ürün için Uygulamalar ekranında **Bu ürün bir web sitesi** açılır.

1. Panel > Üyeler > müşteri > ürünün kartı: **Lisans aç** (süreli ya da süresiz), sonra **Anahtar oluştur** ve sitenin alan adı.
2. Anahtar müşterinin sitesinde panelin Lisans sekmesine yazılır.

`POST /api/v1/site-licence/check` `{key, domain}` → `{state, end, lifetime, lockAt}`. `state`: `active`, `trial`, `expired`, `none`, `blocked`, `domain` (başka alan adı), `unknown`. Süre bitince ya da lisans iptal edilince `lockAt` 15 gün sonrasıdır; üye engellenirse hemen. Site yalnız kendi panelini kilitler, ziyaretçi sayfaları açık kalır.

## Günlük haber anahtarı

Kod: `src/rapor.php`. Yeni üyeleri ve yeni, yenilenen, iptal edilen, biten ve 7 gün içinde bitecek lisansları veren tek uç. Kendi anahtarıyla okunur; bu anahtar başka hiçbir uçta geçmez, kayıt değiştiremez, e-posta ve telefon vermez.

1. Panel > Ayarlar > Sistem > **Günlük haber anahtarı** > **Anahtar oluştur**. Yalnız superadmin yapar, anahtar bir kez görünür; sunucuda özeti durur. Yenisi oluşturulunca eskisi geçersiz olur.
2. Anahtar, haberi okuyan yerin gizli ayarına yazılır. Depoya ve sohbete yazılmaz.

`GET /api/v1/report?since=MS`, başlık `X-WF-Rapor: wfr_...`. `since`, önceki yanıttaki `until` değeridir; verilmezse son 24 saat, en çok 31 gün. Uç çağrılınca sunucu, 20 saattir bakılmayan Play aboneliklerini Google'dan tazeler; böylece uygulamayı açmayan üyenin yenilemesi ve iptali de görünür. Bakılamayan varsa sayısı `play.unchecked` alanındadır.

## Google ve Apple ile giriş

Kod: `src/giris.php`. Gizli anahtar tutulmaz; kimlik belirtecinin imzası Google'ın ve Apple'ın herkese açık anahtarlarıyla denetlenir. Sunucunun `www.googleapis.com` ve `appleid.apple.com` adreslerine çıkabilmesi ve PHP'de `openssl` ile `curl` gerekir. Tablolar ilk kullanımda kendiliğinden kurulur.

Google (Google Cloud > Google Auth Platform):

1. Branding: uygulama adı, destek e-postası. Audience: External, sonra **Publish app**.
2. Clients > Create client > **Android**: paket adı `com.buluttaktik.tahtam` ve APK'yı imzalayan sertifikanın SHA-1 değeri (`keytool -printcert -jarfile uygulama.apk`). Play Store'dan dağıtılırsa Play App Signing sertifikası için ikinci bir Android istemcisi gerekir.
3. Clients > Create client > **Web application**: yönlendirme adresi boş kalabilir. Bu istemcinin kimliği kurulum sayfasına yazılır.

Apple (Certificates, Identifiers & Profiles):

1. App ID: **Sign in with Apple** açık, "primary App ID".
2. Services ID: **Sign in with Apple** > Configure; alan adı `webfabrik.com.tr`, dönüş adresi `https://webfabrik.com.tr/api/v1/auth/apple/return`.
3. Services > Sign in with Apple for Email Communication: `webfabrik.com.tr` ve gönderen adres. E-postasını gizleyen üyelere giden e-postalar bu olmadan ulaşmaz.

Sonra `https://ALANADI/api/kurulum.html` > **Google ve Apple ile giriş** formuna iki kimlik yazılır. Boş olan taraf kapalı kalır ve uygulamada düğmesi görünmez. Panelde uygulamanın paket adı yazılı olmalıdır; Apple dönüşü onu kullanır.

- Aynı e-postadaki üyeliğe bağlanır. O üyelik doğrulanmamışsa eski şifresi ve oturumları geçersiz olur.
- Apple'da "E-postamı gizle" seçen kişi gerçek adresiyle eşleştirilemez, ayrı hesap açılır.
- Hesap silinince Apple tarafındaki izin iptal edilmez (bunun için özel anahtar gerekir). App Store'a iOS uygulaması konacaksa eklenmelidir.

## Güvenlik notları

- Şifreler yalnız `config.php` içinde durur; bu dosya web'den erişilemeyen klasördedir.
- Üye şifreleri özetlenerek (password_hash), oturum belirteçleri SHA-256 özetiyle saklanır.
- Giriş, kayıt, kod ve şifre sıfırlama uçlarında hız sınırı vardır.
- `api/src/` klasörü `.htaccess` ile dışarıya kapalıdır.
- cPanel > Yedekleme'den otomatik veritabanı yedeğini aç.

## Test

`tests/sunucu.test.cjs` dosyasının başındaki komutlarla, boş bir veritabanına karşı çalışır.
`tests/rapor.test.cjs` günlük haber ucunu boş bir veritabanında, sahte Google sunucusuyla sınar.
`tests/btt.test.cjs` yedek uçlarını aynı sunucuda sınar.
`tests/btt-ekip.test.cjs` ödev, bildirim ve canlı tahta uçlarını, `tests/izle.cjs` oyuncu sayfasını tarayıcıda sınar (ayarda `btt_push_test`; canlı sunucuya yazılmaz).
Google ve Apple girişini `tests/sahte-kimlik.cjs` taklit eder; test ayarında `google_anahtar_adresi` ve `apple_anahtar_adresi` `http://127.0.0.1:2527/` olmalıdır. Bu iki ayar canlı sunucuya yazılmaz.
