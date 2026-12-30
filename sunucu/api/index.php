<?php
/* WebFabrik API giriş noktası. Bütün istekler buraya gelir (bkz. .htaccess).
 * Ayar dosyası public_html dışındadır: /home/KULLANICI/webfabrik-ayar/config.php */
declare(strict_types=1);

require __DIR__ . '/src/cekirdek.php';
require __DIR__ . '/src/uclar.php';
require __DIR__ . '/src/giris.php';
require __DIR__ . '/src/btt.php';
require __DIR__ . '/src/btt_ekip.php';
require __DIR__ . '/src/site.php';
require __DIR__ . '/src/yonetim.php';
require __DIR__ . '/src/lisans.php';
require __DIR__ . '/src/brans.php';
require __DIR__ . '/src/play.php';
require __DIR__ . '/src/rapor.php';

Wf::$metin = require __DIR__ . '/src/metin.php';

set_exception_handler(function (Throwable $e) {
    if ($e instanceof Hata) hata_yanit($e);
    error_log('WebFabrik API: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    gunluk(get_class($e) . ': ' . $e->getMessage() . ' @ ' . basename($e->getFile()) . ':' . $e->getLine());
    hata_yanit(new Hata($e instanceof PDOException && kurulu_surum_guvenli() === 0 ? 'hata.kurulum_yok' : 'hata.sunucu', 500));
});
function kurulu_surum_guvenli(): int { try { return kurulu_surum(); } catch (Throwable $e) { return 0; } }

/** Wf::$ayar içeriğini ayar dosyasına yazar (public_html dışında, yalnız sahibine açık). */
function ayar_yaz(string $yol): void
{
    $icerik = "<?php\n/* WebFabrik API ayarları. Kurulum sayfası oluşturdu. Bu dosya public_html dışında durur; kimseyle paylaşma.\n * Alanların açıklaması: depodaki sunucu/ayar/config.ornek.php */\nreturn " . var_export(Wf::$ayar, true) . ";\n";
    if (@file_put_contents($yol, $icerik, LOCK_EX) === false) throw new Hata('hata.ayar_yazilamadi', 500, [dirname($yol)]);
    @chmod($yol, 0600);
    if (function_exists('opcache_invalidate')) @opcache_invalidate($yol, true);
}
/** Kurulum sayfasındaki tanı ve e-posta ayarı: sahibi olduğunu veritabanı şifresini yazarak kanıtlar. */
function kurulum_sahibi(): void
{
    try { hiz('kurulum:' . ip(), 12); } catch (PDOException $e) {}
    $s = govde()['dbPass'] ?? '';
    if (!is_string($s) || $s === '' || !hash_equals((string) (Wf::$ayar['db']['pass'] ?? ''), $s)) throw new Hata('hata.kurulum_sifre', 403);
}
function tani(): array
{
    $p = Wf::$ayar['posta'] ?? []; $g = Wf::$gunluk;
    $satirlar = $g && is_file($g) ? array_slice(file($g, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [], -15) : [];
    return ['php' => PHP_VERSION, 'mail' => function_exists('mail'), 'openssl' => extension_loaded('openssl'), 'gonderen' => $p['gonderen'] ?? '', 'yoneticiler' => Wf::$ayar['yoneticiler'] ?? [],
        'smtp' => empty($p['smtp']['host']) ? null : ['host' => $p['smtp']['host'], 'port' => (int) ($p['smtp']['port'] ?? 465), 'user' => $p['smtp']['user'] ?? ''], 'kurulu' => kurulu_surum_guvenli() >= WF_SURUM, 'btt' => Wf::$ayar['btt_db']['name'] ?? null, 'giris' => ['google' => Wf::$ayar['google_istemciler'][0] ?? '', 'apple' => Wf::$ayar['apple']['servis'] ?? ''], 'gunluk' => $satirlar];
}
/** E-posta ayarını yazar ve yöneticiye deneme e-postası gönderir. smtpHost boşsa PHP mail() kullanılır. Şifre boş bırakılırsa eskisi kalır. */
function posta_ayarla(string $yol): never
{
    kurulum_sahibi();
    $g = govde(); $gon = mb_strtolower(alan('sender', 190)); $host = strtolower(alan('smtpHost', 190)); $kul = alan('smtpUser', 190); $port = (int) ($g['smtpPort'] ?? 465); $sifre = $g['smtpPass'] ?? '';
    if (!filter_var($gon, FILTER_VALIDATE_EMAIL)) throw new Hata('hata.eposta');
    if ($host !== '' && !preg_match('/^[a-z0-9.-]+$/', $host)) throw new Hata('hata.alan', 400, ['smtpHost']);
    if ($host !== '' && ($port < 1 || $port > 65535)) throw new Hata('hata.alan', 400, ['smtpPort']);
    if (!is_string($sifre) || strlen($sifre) > 300) throw new Hata('hata.alan', 400, ['smtpPass']);
    $eski = Wf::$ayar['posta']['smtp'] ?? [];
    $posta = ['gonderen' => $gon, 'ad' => Wf::$ayar['posta']['ad'] ?? 'WebFabrik'];
    foreach (['surucu', 'klasor'] as $k) if (isset(Wf::$ayar['posta'][$k])) $posta[$k] = Wf::$ayar['posta'][$k];
    if ($host !== '') $posta['smtp'] = ['host' => $host, 'port' => $port, 'user' => $kul !== '' ? $kul : $gon, 'pass' => $sifre !== '' ? $sifre : (string) ($eski['pass'] ?? '')] + (!empty($g['looseName']) ? ['ad_denetimsiz' => true] : []);
    Wf::$ayar['posta'] = $posta;
    ayar_yaz($yol);
    $kime = (string) (Wf::$ayar['yoneticiler'][0] ?? '');
    $oldu = posta($kime, Wf::metin('posta.deneme.konu'), Wf::metin('posta.deneme.govde'));
    yanit(['sent' => $oldu, 'to' => $kime, 'error' => $oldu ? null : Wf::$postaHata, 'tani' => tani()]);
}

/** İlk kurulum: veritabanı bilgisi denenir, ayar dosyası public_html dışına yazılır, tablolar kurulur. Ayar dosyası varken çalışmaz. */
function ilk_kurulum(string $yol): never
{
    $ad = alan('dbName', 64); $kul = alan('dbUser', 64); $sifre = govde()['dbPass'] ?? ''; $yon = mb_strtolower(alan('adminEmail', 190)); $gon = mb_strtolower(alan('sender', 190));
    if (!preg_match('/^[A-Za-z0-9_]+$/', $ad)) throw new Hata('hata.alan', 400, ['dbName']);
    if (!preg_match('/^[A-Za-z0-9_]+$/', $kul)) throw new Hata('hata.alan', 400, ['dbUser']);
    if (!is_string($sifre) || $sifre === '' || strlen($sifre) > 200) throw new Hata('hata.alan', 400, ['dbPass']);
    if (!filter_var($yon, FILTER_VALIDATE_EMAIL)) throw new Hata('hata.eposta');
    $alan_adi = preg_replace('/^www\./', '', strtolower((string) ($_SERVER['HTTP_HOST'] ?? 'localhost')));
    $alan_adi = preg_match('/^[a-z0-9.-]+(:\d+)?$/', $alan_adi) ? preg_replace('/:\d+$/', '', $alan_adi) : 'localhost';
    if (!filter_var($gon, FILTER_VALIDATE_EMAIL)) $gon = 'bilgi@' . $alan_adi;
    Wf::$ayar = [
        'db' => ['host' => 'localhost', 'name' => $ad, 'user' => $kul, 'pass' => $sifre],
        'gizli_anahtar' => bin2hex(random_bytes(32)),
        'kurulum_anahtari' => bin2hex(random_bytes(12)),
        'yoneticiler' => [$yon],
        'posta' => ['gonderen' => $gon, 'ad' => 'WebFabrik'],
        'google_istemciler' => [],
        'izinli_kaynaklar' => ['https://' . $alan_adi, 'https://www.' . $alan_adi, 'https://localhost', 'capacitor://localhost'],
    ];
    try { Wf::db(); } catch (PDOException $e) { Wf::$pdo = null; throw new Hata('hata.db_baglanti'); }
    $klasor = dirname($yol);
    if (!is_dir($klasor) && !@mkdir($klasor, 0700, true)) throw new Hata('hata.ayar_yazilamadi', 500, [$klasor]);
    ayar_yaz($yol);
    yanit(['surum' => kur(), 'gonderen' => $gon, 'kurulumAnahtari' => Wf::$ayar['kurulum_anahtari']], 201);
}

$yontem = $_SERVER['REQUEST_METHOD'] ?? 'GET';
// ---------- Yol ----------
$yol = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$taban = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/')), '/');     // örn. /api
if ($taban !== '' && str_starts_with($yol, $taban)) $yol = substr($yol, strlen($taban));
$yol = '/' . trim(preg_replace('#^/index\.php#', '', $yol), '/');

// ---------- Ayar ----------
$ayarYolu = getenv('WF_CONFIG') ?: dirname(__DIR__, 2) . '/webfabrik-ayar/config.php';
Wf::$gunluk = dirname($ayarYolu) . '/hata.log';
if (!is_file($ayarYolu)) {
    // İlk kurulum: ayar dosyası yokken yalnız durum ve ayar yazma uçları çalışır (bkz. kurulum.html).
    if ($yol === '/v1/durum' && $yontem === 'GET') yanit(['surum' => WF_SURUM, 'ayar' => false, 'kurulu' => false, 'zaman' => time() * 1000]);
    if ($yol === '/v1/kurulum/ayar' && $yontem === 'POST') ilk_kurulum($ayarYolu);
    hata_yanit(new Hata('hata.kurulum_yok', 503));
}
Wf::$ayar = require $ayarYolu;
if (strlen((string) (Wf::$ayar['gizli_anahtar'] ?? '')) < 32 || str_starts_with((string) Wf::$ayar['gizli_anahtar'], 'BURAYA')) hata_yanit(new Hata('hata.kurulum_yok', 503));

// ---------- Tarayıcı izinleri (CORS) ----------
$kaynak = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($kaynak !== '' && in_array($kaynak, Wf::$ayar['izinli_kaynaklar'] ?? [], true)) {
    header('Access-Control-Allow-Origin: ' . $kaynak);
    header('Vary: Origin');
    header('Access-Control-Allow-Headers: Content-Type, Authorization, X-WF-Token');
    header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
    header('Access-Control-Max-Age: 600');
}
if ($yontem === 'OPTIONS') { http_response_code(204); exit; }

tablolari_guncelle();

// Kurulum ve durum, tablolar olmadan da çalışır.
if ($yol === '/v1/durum' && $yontem === 'GET') { site_gecici_kaldir(); yanit(['surum' => WF_SURUM, 'ayar' => true, 'kurulu' => kurulu_surum_guvenli() >= WF_SURUM, 'zaman' => time() * 1000]); }
if ($yol === '/v1/kurulum/tani' && $yontem === 'POST') { kurulum_sahibi(); yanit(['tani' => tani()]); }
if ($yol === '/v1/kurulum/posta' && $yontem === 'POST') posta_ayarla($ayarYolu);
if ($yol === '/v1/kurulum/btt' && $yontem === 'POST') btt_ayarla($ayarYolu);
if ($yol === '/v1/kurulum/giris' && $yontem === 'POST') giris_ayarla($ayarYolu);
if ($yol === '/v1/kurulum' && $yontem === 'POST') {
    $a = (string) (Wf::$ayar['kurulum_anahtari'] ?? '');
    if (strlen($a) < 16 || str_starts_with($a, 'BURAYA') || !hash_equals($a, (string) (govde()['anahtar'] ?? ''))) throw new Hata('hata.kurulum_anahtari', 403);
    yanit(['surum' => kur()]);
}

$rotalar = [
    ['POST', '#^/v1/auth/register$#', 'uc_kayit'],
    ['POST', '#^/v1/auth/login$#', 'uc_giris'],
    // Google ve Apple ile giriş (src/giris.php)
    ['GET', '#^/v1/auth/options$#', 'uc_giris_secenekleri'],
    ['POST', '#^/v1/auth/google/start$#', 'uc_google_basla'],
    ['POST', '#^/v1/auth/google$#', 'uc_google'],
    ['POST', '#^/v1/auth/apple/start$#', 'uc_apple_basla'],
    ['POST', '#^/v1/auth/apple/return$#', 'uc_apple_donus'],
    ['POST', '#^/v1/auth/apple$#', 'uc_apple'],
    ['POST', '#^/v1/auth/verify$#', 'uc_dogrula'],
    ['POST', '#^/v1/auth/verify/resend$#', 'uc_dogrula_yeniden'],
    ['POST', '#^/v1/auth/forgot$#', 'uc_unuttum'],
    ['POST', '#^/v1/auth/reset$#', 'uc_sifirla'],
    ['POST', '#^/v1/auth/logout$#', 'uc_cikis'],
    ['GET', '#^/v1/me$#', 'uc_ben'],
    ['PUT', '#^/v1/me$#', 'uc_ben_guncelle'],
    ['DELETE', '#^/v1/me$#', 'uc_ben_sil'],
    ['GET', '#^/v1/apps/([a-z0-9-]+)$#', 'uc_uygulama'],
    ['GET', '#^/v1/apps/([a-z0-9-]+)/status$#', 'uc_erisim'],
    ['POST', '#^/v1/apps/([a-z0-9-]+)/start$#', 'uc_basla'],
    ['POST', '#^/v1/apps/([a-z0-9-]+)/play$#', 'uc_play'],
    ['GET', '#^/v1/admin/summary$#', 'uc_y_ozet'],
    ['GET', '#^/v1/admin/apps$#', 'uc_y_uygulamalar'],
    ['POST', '#^/v1/admin/apps$#', 'uc_y_uygulama_ekle'],
    ['PUT', '#^/v1/admin/apps/(\d+)$#', 'uc_y_uygulama_guncelle'],
    ['DELETE', '#^/v1/admin/apps/(\d+)$#', 'uc_y_uygulama_sil'],
    ['GET', '#^/v1/admin/members$#', 'uc_y_uyeler'],
    ['GET', '#^/v1/admin/members/(\d+)$#', 'uc_y_uye'],
    ['DELETE', '#^/v1/admin/members/(\d+)$#', 'uc_y_uye_sil'],
    ['POST', '#^/v1/admin/members/(\d+)/grant$#', 'uc_y_lisans'],
    ['POST', '#^/v1/admin/members/(\d+)/revoke$#', 'uc_y_iptal'],
    ['POST', '#^/v1/admin/members/(\d+)/trial$#', 'uc_y_deneme'],
    ['POST', '#^/v1/admin/members/(\d+)/block$#', 'uc_y_engel'],
    ['GET', '#^/v1/admin/events$#', 'uc_y_hareketler'],
    // Panel: yetkiler, yöneticiler, istatistik, lisans takibi, tahsilat, kayıtlar, sistem (src/yonetim.php)
    ['GET', '#^/v1/admin/me$#', 'uc_y_ben'],
    ['PUT', '#^/v1/admin/me/password$#', 'uc_y_sifre'],
    ['POST', '#^/v1/admin/me/sessions/close$#', 'uc_y_oturum_kapat'],
    ['GET', '#^/v1/admin/stats$#', 'uc_y_istatistik'],
    ['POST', '#^/v1/admin/members$#', 'uc_y_uye_ekle'],
    ['PUT', '#^/v1/admin/members/(\d+)$#', 'uc_y_uye_guncelle'],
    ['PUT', '#^/v1/admin/members/(\d+)/note$#', 'uc_y_uye_not'],
    ['POST', '#^/v1/admin/members/(\d+)/sessions/close$#', 'uc_y_uye_oturum_kapat'],
    ['POST', '#^/v1/admin/members/(\d+)/reset$#', 'uc_y_uye_sifre_kodu'],
    ['POST', '#^/v1/admin/members/(\d+)/verify$#', 'uc_y_uye_dogrula'],
    ['GET', '#^/v1/admin/export/members$#', 'uc_y_uye_disa'],
    ['PUT', '#^/v1/admin/members/(\d+)/test$#', 'uc_y_uye_test'],
    ['GET', '#^/v1/admin/licences$#', 'uc_y_lisanslar'],
    ['POST', '#^/v1/admin/licences/bulk$#', 'uc_y_lisans_toplu'],
    // Web sitesi lisansları: alan adına bağlı anahtar (src/lisans.php)
    ['POST', '#^/v1/admin/members/(\d+)/site-key$#', 'uc_y_site_anahtari'],
    ['POST', '#^/v1/site-licence/check$#', 'uc_site_lisansi'],
    // Branş bazlı lisans (src/brans.php)
    ['PUT', '#^/v1/admin/members/(\d+)/branches$#', 'uc_y_brans'],
    ['POST', '#^/v1/admin/members/(\d+)/extra$#', 'uc_y_ek_paket'],
    ['GET', '#^/v1/admin/apps/(\d+)/clubs$#', 'uc_y_kulupler'],
    ['POST', '#^/v1/admin/apps/(\d+)/club-key$#', 'uc_y_kulup_anahtari'],
    ['POST', '#^/v1/apps/([a-z0-9-]+)/clubs/sync$#', 'uc_kulup_esitle'],
    ['GET', '#^/v1/admin/payments$#', 'uc_y_odemeler'],
    ['POST', '#^/v1/admin/payments$#', 'uc_y_odeme_ekle'],
    ['DELETE', '#^/v1/admin/payments/(\d+)$#', 'uc_y_odeme_sil'],
    ['GET', '#^/v1/admin/log$#', 'uc_y_kayitlar'],
    ['GET', '#^/v1/admin/admins$#', 'uc_y_yoneticiler'],
    ['POST', '#^/v1/admin/admins$#', 'uc_y_yonetici_ekle'],
    ['PUT', '#^/v1/admin/admins/(\d+)$#', 'uc_y_yonetici_guncelle'],
    ['DELETE', '#^/v1/admin/admins/(\d+)$#', 'uc_y_yonetici_kaldir'],
    ['GET', '#^/v1/admin/vault$#', 'uc_y_kasa'],
    ['PUT', '#^/v1/admin/vault$#', 'uc_y_kasa_yaz'],
    ['DELETE', '#^/v1/admin/vault$#', 'uc_y_kasa_sil'],
    ['POST', '#^/v1/admin/vault/log$#', 'uc_y_kasa_iz'],
    ['GET', '#^/v1/admin/system$#', 'uc_y_sistem'],
    ['POST', '#^/v1/admin/system/mail$#', 'uc_y_sistem_posta'],
    // Günlük haber: yalnız okuyan ayrı anahtar (src/rapor.php)
    ['GET', '#^/v1/report$#', 'uc_rapor'],
    ['GET', '#^/v1/admin/report-key$#', 'uc_y_rapor_anahtari'],
    ['POST', '#^/v1/admin/report-key$#', 'uc_y_rapor_anahtari_ac'],
    ['DELETE', '#^/v1/admin/report-key$#', 'uc_y_rapor_anahtari_kapat'],
    // Web sitesi: içerik, görseller, mesajlar (src/site.php)
    ['POST', '#^/v1/site/message$#', 'uc_mesaj'],
    ['GET', '#^/v1/admin/site$#', 'uc_s_icerik'],
    ['PUT', '#^/v1/admin/site/([a-z]+)$#', 'uc_s_kaydet'],
    ['GET', '#^/v1/admin/site/([a-z]+)/history$#', 'uc_s_gecmis'],
    ['POST', '#^/v1/admin/site/([a-z]+)/restore$#', 'uc_s_geri'],
    ['GET', '#^/v1/admin/images$#', 'uc_s_gorseller'],
    ['POST', '#^/v1/admin/images$#', 'uc_s_gorsel_yukle'],
    ['DELETE', '#^/v1/admin/images/([0-9a-f-]+\.(?:webp|png|jpg))$#', 'uc_s_gorsel_sil'],
    ['GET', '#^/v1/admin/messages$#', 'uc_s_mesajlar'],
    ['PUT', '#^/v1/admin/messages/(\d+)$#', 'uc_s_mesaj_guncelle'],
    ['DELETE', '#^/v1/admin/messages/(\d+)$#', 'uc_s_mesaj_sil'],
    // Bulut Taktik Tahtam: hesaba yedekleme (src/btt.php)
    ['GET', '#^/btt/v1/backup$#', 'uc_btt_durum'],
    ['POST', '#^/btt/v1/backup$#', 'uc_btt_ac'],
    ['DELETE', '#^/btt/v1/backup$#', 'uc_btt_kapat'],
    ['GET', '#^/btt/v1/records$#', 'uc_btt_cek'],
    ['POST', '#^/btt/v1/records$#', 'uc_btt_yaz'],
    // Bulut Taktik Tahtam: oyuncuya ödev ve canlı ortak tahta (src/btt_ekip.php)
    ['GET', '#^/btt/v1/tasks$#', 'uc_btt_odevler'],
    ['POST', '#^/btt/v1/tasks$#', 'uc_btt_odev_ac'],
    ['POST', '#^/btt/v1/tasks/(\d+)/close$#', 'uc_btt_odev_kapat'],
    ['DELETE', '#^/btt/v1/tasks/(\d+)$#', 'uc_btt_odev_sil'],
    ['POST', '#^/btt/v1/task-groups/([\w-]{1,40})/renew$#', 'uc_btt_grup_yenile'],
    ['DELETE', '#^/btt/v1/task-groups/([\w-]{1,40})$#', 'uc_btt_grup_sil'],
    ['POST', '#^/btt/v1/watch$#', 'uc_btt_izle'],
    ['POST', '#^/btt/v1/watch/(\d+)$#', 'uc_btt_izle_yaz'],
    ['POST', '#^/btt/v1/watch/push$#', 'uc_btt_izle_bildirim'],
    ['POST', '#^/btt/v1/live/(start|join|sync|end)$#', 'uc_btt_canli'],
];
$yolVar = false;
foreach ($rotalar as [$y, $desen, $islev]) {
    if (!preg_match($desen, $yol, $m)) continue;
    $yolVar = true;
    if ($y !== $yontem) continue;
    $p = array_slice($m, 1);
    if (isset($p[0]) && ctype_digit($p[0])) $p[0] = (int) $p[0];
    $islev(...$p);
}
throw new Hata($yolVar ? 'hata.yontem' : 'hata.bulunamadi', $yolVar ? 405 : 404);
