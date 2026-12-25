<?php
/* WebFabrik API giriş noktası. Bütün istekler buraya gelir (bkz. .htaccess).
 * Ayar dosyası public_html dışındadır: /home/KULLANICI/webfabrik-ayar/config.php */
declare(strict_types=1);

require __DIR__ . '/src/cekirdek.php';
require __DIR__ . '/src/uclar.php';

Wf::$metin = require __DIR__ . '/src/metin.php';

set_exception_handler(function (Throwable $e) {
    if ($e instanceof Hata) hata_yanit($e);
    error_log('WebFabrik API: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    hata_yanit(new Hata($e instanceof PDOException && kurulu_surum_guvenli() === 0 ? 'hata.kurulum_yok' : 'hata.sunucu', 500));
});
function kurulu_surum_guvenli(): int { try { return kurulu_surum(); } catch (Throwable $e) { return 0; } }

// ---------- Ayar ----------
$ayarYolu = getenv('WF_CONFIG') ?: dirname(__DIR__, 2) . '/webfabrik-ayar/config.php';
if (!is_file($ayarYolu)) hata_yanit(new Hata('hata.kurulum_yok', 503));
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
$yontem = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($yontem === 'OPTIONS') { http_response_code(204); exit; }

// ---------- Yol ----------
$yol = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$taban = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/')), '/');     // örn. /api
if ($taban !== '' && str_starts_with($yol, $taban)) $yol = substr($yol, strlen($taban));
$yol = '/' . trim(preg_replace('#^/index\.php#', '', $yol), '/');

// Kurulum ve durum, tablolar olmadan da çalışır.
if ($yol === '/v1/durum' && $yontem === 'GET') yanit(['surum' => WF_SURUM, 'kurulu' => kurulu_surum_guvenli() === WF_SURUM, 'zaman' => time() * 1000]);
if ($yol === '/v1/kurulum' && $yontem === 'POST') {
    $a = (string) (Wf::$ayar['kurulum_anahtari'] ?? '');
    if (strlen($a) < 16 || str_starts_with($a, 'BURAYA') || !hash_equals($a, (string) (govde()['anahtar'] ?? ''))) throw new Hata('hata.kurulum_anahtari', 403);
    yanit(['surum' => kur()]);
}

$rotalar = [
    ['POST', '#^/v1/auth/register$#', 'uc_kayit'],
    ['POST', '#^/v1/auth/login$#', 'uc_giris'],
    ['POST', '#^/v1/auth/google$#', 'uc_google'],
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
