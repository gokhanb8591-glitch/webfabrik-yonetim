<?php
/* WebFabrik API ayarları.
 * Bu dosyayı config.php adıyla /home/KULLANICI/webfabrik-ayar/ klasörüne koy (public_html DIŞINDA).
 * Şifreleri yalnız bu dosyaya yaz; depoya, e-postaya ya da sohbete yazma. */
return [
    // Merkez veritabanı (cPanel > MySQL Veritabanları)
    'db' => [
        'host' => 'localhost',
        'name' => 'KULLANICI_webfabrik',
        'user' => 'KULLANICI_wfapi',
        'pass' => 'VERITABANI_SIFRESI',
    ],
    // Bulut Taktik Tahtam yedekleri: merkezden AYRI veritabanı. Elle yazmak yerine kurulum sayfasındaki formu kullan (tabloları da o kurar).
    // 'btt_db' => ['host' => 'localhost', 'name' => 'KULLANICI_btt', 'user' => 'KULLANICI_bttapi', 'pass' => 'VERITABANI_SIFRESI'],
    // En az 48 karakterlik rastgele bir metin. Bir kez yaz, sonra değiştirme (değişirse gönderilmiş kodlar geçersiz olur).
    'gizli_anahtar' => 'BURAYA_UZUN_RASTGELE_BIR_METIN',
    // Kurulum ve güncelleme (tabloları oluşturma) için tek kullanımlık anahtar. Kurulumdan sonra boş bırakabilirsin.
    'kurulum_anahtari' => 'BURAYA_BASKA_BIR_RASTGELE_METIN',
    // Yönetici e-postaları: bu adresle üye olup e-postasını doğrulayan hesap yönetici olur; bildirimler de buraya gelir.
    'yoneticiler' => ['yonetici@ornek.com'],
    // Gönderen adres bu hostingde açılmış bir e-posta hesabı olmalı (cPanel > E-posta Hesapları).
    'posta' => ['gonderen' => 'bilgi@webfabrik.com.tr', 'ad' => 'WebFabrik'],
    // Google ve Apple ile giriş. Elle yazmak yerine kurulum sayfasındaki formu kullan. Boş olanın düğmesi uygulamada görünmez.
    // Google: Google Cloud'daki "Web application" türündeki OAuth istemci kimliği. Gizli anahtar (client secret) gerekmez.
    'google_istemciler' => [],
    // Apple: Services ID ve Apple'a yazılan dönüş adresi. Özel anahtar (.p8) gerekmez.
    // 'apple' => ['servis' => 'tr.com.webfabrik.giris', 'donus' => 'https://webfabrik.com.tr/api/v1/auth/apple/return'],
    // Tarayıcıdan (web sitesi) API'ye erişebilecek adresler. Telefon uygulamaları için https://localhost ve capacitor://localhost gerekir.
    'izinli_kaynaklar' => ['https://webfabrik.com.tr', 'https://www.webfabrik.com.tr', 'https://localhost', 'capacitor://localhost'],
];
