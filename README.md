# WebFabrik Yönetim

WebFabrik uygulamalarının üyelik ve lisans yönetimi. Yalnız yöneticinin telefonunda çalışır; mağazalarda yayınlanmaz.

## Durum: yerel mod (0.4.0)

Veritabanı henüz bağlı değil. Uygulamalar, üyeler, deneme ve lisans kayıtları yalnız bu telefonda (tarayıcı deposunda) durur. Ekranlar ve işlemler gerçek sistemde olacağı gibidir; veritabanı bağlanınca `www/js/data.js` içindeki işlevler sunucuya bağlanacak, ekran kodu aynı kalacak.

Şu an çalışanlar:

- Uygulama ekleme: ad, paket adı, mağaza bağlantıları, ücretsiz deneme süresi, lisans fiyatları
- Altyapı kaydı: hosting şirketi, alan adı, veritabanı adı, kullanıcı adı, şifresi ve serbest ek satırlar. Yalnız telefonda durur; Android bulut yedeğine girmez (`allowBackup=false`), sunucuya gönderilmez
- Üye ekleme ve düzenleme: ad soyad, kulüp, şehir, görev, e-posta, telefon
- Deneme başlatma; haftalık, aylık, 3 aylık, 6 aylık, yıllık ya da özel tarihli lisans açma ve uzatma; iptal; engelleme
- Özet: sayılar, 7 gün içinde bitecek lisanslar, son hareketler
- Bildirim tercihleri (kaydedilir; bildirimler sunucu bağlanınca gelir)
- Şifreli yedek: bütün kayıtlar tek dosyaya çıkar, yeni telefonda geri yüklenir; dosya yalnız yedeğin alındığı andaki PIN ile açılır
- PIN kilidi: uygulama PIN ile açılır; kayıtlar telefonda PIN'den türetilen anahtarla şifreli durur (PBKDF2 + AES-GCM). PIN unutulursa kayıtlar geri getirilemez

Henüz olmayanlar: gerçek üyelerin gelmesi, mağaza ödemelerinin işlenmesi, bildirimler, yönetici girişi.

## Yapı

| Yer | Ne |
| --- | --- |
| `app.config.json` | Paket adı, uygulama adı, sürüm |
| `www/js/data.js` | Veri ve lisans kuralları |
| `www/js/app.js` | Ekranlar |
| `www/lang/tr.js` | Bütün arayüz metinleri |
| `android/` | Capacitor Android projesi |
| `tests/ui.cjs` | Arayüz testi (Playwright) |

## Derleme

```
npm ci
npx cap sync android
cd android && ./gradlew assembleRelease
```

İmza için `android/keystore.properties` gerekir (depoya girmez). Depoya her gönderimde GitHub imzasız APK'yı derler ve `apk-build` dalına koyar.

## Sunucuya bağlı çalışma (0.5.0)

Uygulama `https://webfabrik.com.tr/api` adresindeki WebFabrik merkezine bağlanır (kodu `sunucu/` klasöründe).

- PIN'den sonra yönetici hesabıyla giriş yapılır (e-posta + şifre; ilk seferde üye ol ve e-postaya gelen kodu gir). Sunucunun ayarındaki yönetici e-postası dışındaki hesaplar giremez.
- Uygulamalar, üyeler, deneme ve lisanslar sunucuda durur; telefon şifreli bir kopyasını tutar. Bağlantı yokken son kopya görünür, değişiklik yapılamaz.
- Altyapı bilgileri (hosting, veritabanı şifreleri, ek satırlar) sunucuya gönderilmez; yalnız telefonda şifreli durur ve yedek dosyasına girer.
- Üyeler elle eklenmez; uygulamalara üye olanlar kendiliğinden görünür.
- Test: `tests/ui.cjs` gerçek API'ye karşı çalışır (başlıktaki açıklamaya bak).

## Web sitesi ve web yönetim paneli

- `site/`: `public_html` köküne çıkan vitrin site (PHP, derleme yok). Sayfalar `site/_site/` altındadır, dışarıya kapalıdır.
- `site/yonetim/`: web paneli (`https://ALANADI/yonetim/`). Telefondaki uygulamayla aynı API'yi ve aynı yönetici hesabını kullanır. Ekranlar: `panel.js` (giriş, yan menü, uygulama süzme), `merkez.js` (açılış ekranı ve tek uygulamanın içi), `uyelik.js` (üyeler, üye ayrıntısı, lisanslar), `brans.js` (branş bazlı kulüp lisansı, branş paketi ve ek paket; sunucu tarafı `sunucu/api/src/brans.php`, bağlantı biçimi `bulut-spor-kulubum` deposundaki `LISANS-API.md`), `yonetim.js` (lisans penceresi, tahsilat, uygulamalar, kayıtlar, yöneticiler, sistem), `site.js`, `kasa.js`. Görünümün tamamı `panel.css` içindedir; renkler ve köşeler `:root` satırlarından değişir. Üstte seçilen uygulama `st.uyg` olarak bütün listelere süzgeç olur. Test hesapları (`TEST_SQL`) listelerde gizlidir, silinmez.
- Yetkiler: `sunucu/api/src/yonetim.php`. Ayar dosyasındaki `yoneticiler` ana superadmindir, panelden düşürülemez; diğer yöneticiler panelden eklenir ve seçilen yetkileri kullanır.
- Şifre kasası tarayıcıda, kasa şifresinden türetilen anahtarla şifrelenir; sunucuda yalnız şifreli metin durur. Kasa şifresi unutulursa kayıtlar açılamaz. Telefondaki altyapı bilgileri, uygulamanın yedek dosyasıyla aktarılır. Her projede hosting, veritabanı, e-posta gibi bölümler vardır (`kasa-sema.js`); eski düzendeki kayıtlar kasa açılınca tarayıcıda bölümlere ayrılır, eski hâlleri kasanın içinde kalır.
- `sunucu/api/src/site-sema.php`: panelden düzenlenebilen alanlar. Buraya eklenen alan panelde kendiliğinden çıkar. İlk içerik `site-varsayilan.php` dosyasındadır; kaydedilen içerik veritabanında durur, yeni zip atınca silinmez.
- `site-kaynak/ekranlar.mjs`: sektör örnek ekranlarını üretir.
- Paket: `sunucu/paketle.sh CIKTI.zip`
- Testler: `tests/kasa.test.cjs` (kasa düzeni, sunucusuz), `tests/site.test.cjs` (API ve sayfalar), `tests/yonetim.test.cjs` (yetkiler, kasa, tahsilat), ardından `tests/panel.cjs` (tarayıcı).
