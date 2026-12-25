<?php
/* Web sitesinin panelden düzenlenen alanları. Hem sunucudaki denetim hem paneldeki formlar bu listeden çıkar:
 * yeni bir alan eklemek için buraya bir satır, site-varsayilan.php dosyasına ilk değerini yazmak yeter.
 * t: metin | uzun | acik (aç/kapat) | link | gorsel | secim | satirlar (her satır bir madde) | uygulama | liste | kisa_ad */
$sira = ['ad' => 'Başlık', 't' => 'metin', 'en' => 90];
return [
    'genel' => ['ad' => 'İletişim ve sosyal medya', 'ipucu' => 'Sitenin her sayfasında görünen bilgiler.', 'alanlar' => [
        'whatsapp' => ['ad' => 'WhatsApp numarası', 't' => 'metin', 'en' => 20, 'ipucu' => 'Ülke koduyla, örnek: 905001112233. Boş bırakırsan WhatsApp düğmeleri kalkar.'],
        'telefon' => ['ad' => 'Telefon', 't' => 'metin', 'en' => 30, 'ipucu' => 'Boşsa sitede görünmez.'],
        'eposta' => ['ad' => 'E-posta', 't' => 'metin', 'en' => 120],
        'adres' => ['ad' => 'Adres', 't' => 'metin', 'en' => 200, 'ipucu' => 'Boşsa sitede görünmez.'],
        'instagram' => ['ad' => 'Instagram bağlantısı', 't' => 'link'], 'facebook' => ['ad' => 'Facebook bağlantısı', 't' => 'link'],
        'youtube' => ['ad' => 'YouTube bağlantısı', 't' => 'link'], 'linkedin' => ['ad' => 'LinkedIn bağlantısı', 't' => 'link'],
        'alt_yazi' => ['ad' => 'Sitenin en altındaki kısa yazı', 't' => 'metin', 'en' => 200],
        'duyuru_acik' => ['ad' => 'Üstte duyuru şeridi göster', 't' => 'acik'],
        'duyuru' => ['ad' => 'Duyuru yazısı', 't' => 'metin', 'en' => 160], 'duyuru_link' => ['ad' => 'Duyuruya basınca açılacak adres', 't' => 'link'],
    ]],
    'anasayfa' => ['ad' => 'Ana sayfa yazıları', 'ipucu' => 'Ana sayfadaki başlıklar ve bölümler.', 'alanlar' => [
        'baslik' => ['ad' => 'Büyük başlık', 't' => 'metin', 'en' => 90, 'sart' => true], 'alt' => ['ad' => 'Başlığın altındaki yazı', 't' => 'uzun', 'en' => 300],
        'cozum_baslik' => ['ad' => 'Çözümler başlığı', 't' => 'metin', 'en' => 90], 'cozum_alt' => ['ad' => 'Çözümler açıklaması', 't' => 'uzun', 'en' => 300],
        'panel_acik' => ['ad' => 'Yönetim paneli bölümünü göster', 't' => 'acik'],
        'panel_baslik' => ['ad' => 'Yönetim paneli başlığı', 't' => 'metin', 'en' => 90], 'panel_alt' => ['ad' => 'Yönetim paneli açıklaması', 't' => 'uzun', 'en' => 400],
        'panel_maddeler' => ['ad' => 'Yönetim paneli maddeleri', 't' => 'satirlar', 'adet' => 8],
        'surec_acik' => ['ad' => '"Nasıl çalışıyoruz" bölümünü göster', 't' => 'acik'], 'surec_baslik' => ['ad' => 'Nasıl çalışıyoruz başlığı', 't' => 'metin', 'en' => 90],
        'surec' => ['ad' => 'Adımlar', 't' => 'liste', 'adet' => 6, 'tek' => 'Adım', 'alanlar' => ['ad' => $sira, 'metin' => ['ad' => 'Açıklama', 't' => 'uzun', 'en' => 300]]],
        'son_baslik' => ['ad' => 'Sayfa sonundaki çağrı', 't' => 'metin', 'en' => 90], 'son_alt' => ['ad' => 'Çağrının altındaki yazı', 't' => 'uzun', 'en' => 300],
    ]],
    'cozumler' => ['ad' => 'Çözümler', 'ipucu' => 'Emlak, spor kulübü gibi hazır site türleri. Oklarla sırasını değiştirebilirsin.', 'alanlar' => [
        'liste' => ['ad' => 'Çözümler', 't' => 'liste', 'adet' => 60, 'tek' => 'Çözüm', 'alanlar' => [
            'ad' => ['ad' => 'Adı', 't' => 'metin', 'en' => 60, 'sart' => true], 'gorunur' => ['ad' => 'Sitede göster', 't' => 'acik'],
            'durum' => ['ad' => 'Durumu', 't' => 'secim', 'secenek' => ['hazirlaniyor' => 'Hazırlanıyor', 'hazir' => 'Hazır']],
            'grup' => ['ad' => 'Grubu', 't' => 'secim', 'secenek' => ['isletme' => 'İşletme sitesi', 'platform' => 'Üyelik ve ilan platformu']],
            'kisa' => ['ad' => 'Tek cümlelik tanıtım', 't' => 'metin', 'en' => 160], 'gorsel' => ['ad' => 'Görsel', 't' => 'gorsel'],
            'aciklama' => ['ad' => 'Ayrıntılı açıklama', 't' => 'uzun', 'en' => 3000], 'site' => ['ad' => 'Sitede neler var (her satır bir madde)', 't' => 'satirlar', 'adet' => 16],
            'panel' => ['ad' => 'Yönetim panelinde neler var (her satır bir madde)', 't' => 'satirlar', 'adet' => 16],
            'demo' => ['ad' => 'Demo adresi', 't' => 'link', 'ipucu' => 'Yazarsan "Demoyu aç" düğmesi çıkar.'],
            'slug' => ['ad' => 'Sayfa adresi', 't' => 'kisa_ad', 'ipucu' => 'Boş bırak, addan kendisi oluşur.'],
        ]],
        'diger' => ['ad' => 'Sıradaki işler (her satır bir ad)', 't' => 'satirlar', 'adet' => 30],
    ]],
    'uygulamalar' => ['ad' => 'Uygulamaların tanıtımı', 'ipucu' => 'Uygulamanın adı, fiyatı ve mağaza bağlantısı "Uygulamalar" ekranından gelir; burada tanıtımını yazarsın.', 'alanlar' => [
        'liste' => ['ad' => 'Uygulamalar', 't' => 'liste', 'adet' => 40, 'tek' => 'Uygulama tanıtımı', 'alanlar' => [
            'slug' => ['ad' => 'Hangi uygulama', 't' => 'uygulama', 'sart' => true], 'ad' => ['ad' => 'Sitede görünen adı', 't' => 'metin', 'en' => 60, 'sart' => true],
            'gorunur' => ['ad' => 'Sitede göster', 't' => 'acik'], 'fiyat' => ['ad' => 'Fiyatları sitede göster', 't' => 'acik'],
            'kisa' => ['ad' => 'Tek cümlelik tanıtım', 't' => 'metin', 'en' => 200], 'ikon' => ['ad' => 'Simge', 't' => 'gorsel'],
            'aciklama' => ['ad' => 'Ayrıntılı açıklama', 't' => 'uzun', 'en' => 3000], 'ozellikler' => ['ad' => 'Özellikler (her satır bir madde)', 't' => 'satirlar', 'adet' => 16],
            'ekran1' => ['ad' => 'Ekran görüntüsü 1', 't' => 'gorsel'], 'ekran2' => ['ad' => 'Ekran görüntüsü 2', 't' => 'gorsel'], 'ekran3' => ['ad' => 'Ekran görüntüsü 3', 't' => 'gorsel'],
        ]],
    ]],
    'projeler' => ['ad' => 'Yaptığım işler', 'ipucu' => 'Teslim ettiğin siteler. En az bir iş ekleyince ana sayfada bölüm kendiliğinden açılır.', 'alanlar' => [
        'liste' => ['ad' => 'İşler', 't' => 'liste', 'adet' => 60, 'tek' => 'İş', 'alanlar' => [
            'ad' => ['ad' => 'Adı', 't' => 'metin', 'en' => 80, 'sart' => true], 'gorunur' => ['ad' => 'Sitede göster', 't' => 'acik'],
            'metin' => ['ad' => 'Ne yapıldı', 't' => 'uzun', 'en' => 400], 'gorsel' => ['ad' => 'Görsel', 't' => 'gorsel'], 'link' => ['ad' => 'Adresi', 't' => 'link'],
        ]],
    ]],
    'sss' => ['ad' => 'Sık sorulan sorular', 'ipucu' => 'Ana sayfada ve iletişim sayfasında görünür.', 'alanlar' => [
        'liste' => ['ad' => 'Sorular', 't' => 'liste', 'adet' => 40, 'tek' => 'Soru', 'alanlar' => [
            'ad' => ['ad' => 'Soru', 't' => 'metin', 'en' => 160, 'sart' => true], 'metin' => ['ad' => 'Cevap', 't' => 'uzun', 'en' => 1500], 'gorunur' => ['ad' => 'Sitede göster', 't' => 'acik'],
        ]],
    ]],
    'sayfalar' => ['ad' => 'Sayfalar', 'ipucu' => 'Hakkımızda, gizlilik ve kendi açacağın sayfalar. Satır başına ## yazarsan ara başlık, - yazarsan madde olur.', 'alanlar' => [
        'liste' => ['ad' => 'Sayfalar', 't' => 'liste', 'adet' => 40, 'tek' => 'Sayfa', 'alanlar' => [
            'ad' => ['ad' => 'Başlık', 't' => 'metin', 'en' => 90, 'sart' => true], 'gorunur' => ['ad' => 'Sitede göster', 't' => 'acik'],
            'metin' => ['ad' => 'Yazı', 't' => 'uzun', 'en' => 30000], 'gorsel' => ['ad' => 'Görsel', 't' => 'gorsel'],
            'slug' => ['ad' => 'Sayfa adresi', 't' => 'kisa_ad', 'ipucu' => 'Boş bırak, başlıktan kendisi oluşur.'],
        ]],
    ]],
    'seo' => ['ad' => 'Google ve paylaşım', 'ipucu' => 'Google sonuçlarında ve WhatsApp ile paylaşınca görünen başlık, yazı ve görsel.', 'alanlar' => [
        'baslik' => ['ad' => 'Google başlığı', 't' => 'metin', 'en' => 70, 'sart' => true], 'aciklama' => ['ad' => 'Google açıklaması', 't' => 'uzun', 'en' => 170],
        'gorsel' => ['ad' => 'Paylaşım görseli', 't' => 'gorsel'], 'gizle' => ['ad' => 'Siteyi Google aramalarında gizle', 't' => 'acik'],
    ]],
];
