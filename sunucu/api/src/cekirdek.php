<?php
/* WebFabrik API çekirdeği: ayar, veritabanı, yanıt, oturum, hız sınırı, e-posta ve tablo kurulumu. */
declare(strict_types=1);

const WF_SURUM = 2;            // tablo sürümü
const KOD_DAKIKA = 15;
const PLANLAR = ['w' => 7, 'm' => 30, 'q' => 91, 'h' => 182, 'y' => 365];

final class Hata extends Exception
{
    public function __construct(public string $kod, public int $durum = 400, public array $deger = [])
    {
        parent::__construct($kod);
    }
}

final class Wf
{
    public static array $ayar = [];
    public static ?PDO $pdo = null;
    public static array $metin = [];
    public static ?array $uye = null;      // giriş yapmış üye
    public static ?array $oturum = null;
    public static ?string $gunluk = null;  // hata günlüğü dosyası (ayar klasöründe, public_html dışında)
    public static string $postaHata = '';  // son e-posta gönderme hatası

    public static function metin(string $k, ...$a): string
    {
        $s = self::$metin[$k] ?? $k;
        foreach ($a as $i => $v) $s = str_replace('{' . $i . '}', (string) $v, $s);
        return $s;
    }

    public static function db(): PDO
    {
        if (!self::$pdo) {
            $d = self::$ayar['db'];
            self::$pdo = new PDO(
                $d['dsn'] ?? ('mysql:host=' . $d['host'] . ';dbname=' . $d['name'] . ';charset=utf8mb4'),
                $d['user'], $d['pass'],
                [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES => false]
            );
            self::$pdo->exec("SET time_zone = '+00:00'");
        }
        return self::$pdo;
    }

    /** Hazır sorgu: Wf::q('SELECT … WHERE id = ?', [$id])->fetch() */
    public static function q(string $sql, array $p = []): PDOStatement
    {
        $s = self::db()->prepare($sql);
        $s->execute($p);
        return $s;
    }
}

// ---------- Zaman ----------
function simdi(): string { return gmdate('Y-m-d H:i:s'); }
function sonra(int $saniye, ?string $baz = null): string { return gmdate('Y-m-d H:i:s', ($baz ? strtotime($baz . ' UTC') : time()) + $saniye); }
/** Veritabanı zamanını (UTC) milisaniyeye çevirir; boşsa null. */
function ms(?string $t): ?int { return $t ? strtotime($t . ' UTC') * 1000 : null; }
function gelecekte(?string $t): bool { return $t !== null && strtotime($t . ' UTC') > time(); }

// ---------- İstek ve yanıt ----------
function govde(): array
{
    static $g = null;
    if ($g !== null) return $g;
    $ham = file_get_contents('php://input', false, null, 0, 262144);
    if ($ham === '' || $ham === false) return $g = [];
    $g = json_decode($ham, true);
    if (!is_array($g)) throw new Hata('hata.govde');
    return $g;
}
/** Gövdeden metin alan okur: kırpar, uzunluğu sınırlar. */
function alan(string $ad, int $en = 200): string
{
    $v = govde()[$ad] ?? '';
    if (!is_string($v) && !is_numeric($v)) return '';
    return mb_substr(trim((string) $v), 0, $en);
}
function yanit(array $veri = [], int $durum = 200): never
{
    http_response_code($durum);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode(['ok' => true] + $veri, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function hata_yanit(Hata $h): never
{
    http_response_code($h->durum);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode(['ok' => false, 'hata' => ['kod' => $h->kod, 'mesaj' => Wf::metin($h->kod, ...$h->deger)]], JSON_UNESCAPED_UNICODE);
    exit;
}
function ip(): string { return substr((string) ($_SERVER['REMOTE_ADDR'] ?? '0'), 0, 45); }

// ---------- Hız sınırı ----------
/** Aynı anahtarla $dakika içinde en çok $en deneme. Aşılırsa hata verir. */
function hiz(string $anahtar, int $en, int $dakika = 15): void
{
    $k = substr(hash('sha256', $anahtar), 0, 40);
    Wf::q('DELETE FROM rate_limits WHERE at < ?', [sonra(-86400)]);
    $n = (int) Wf::q('SELECT COUNT(*) FROM rate_limits WHERE k = ? AND at > ?', [$k, sonra(-60 * $dakika)])->fetchColumn();
    if ($n >= $en) throw new Hata('hata.cok_deneme', 429);
    Wf::q('INSERT INTO rate_limits (k, at) VALUES (?, ?)', [$k, simdi()]);
}

// ---------- E-posta ----------
/** Sunucu hatalarını ayar klasöründeki hata.log dosyasına yazar. Şifre, kod ve belirteç yazılmaz. */
function gunluk(string $m): void
{
    $y = Wf::$gunluk;
    if (!$y) return;
    if ((int) @filesize($y) > 200000) @rename($y, $y . '.eski');
    @file_put_contents($y, gmdate('Y-m-d H:i:s') . ' ' . str_replace(["\r", "\n"], ' ', mb_substr($m, 0, 500)) . "\n", FILE_APPEND | LOCK_EX);
}
/** E-posta gönderir; gönderemezse false döner ve nedeni günlüğe yazar (istek yarıda kalmaz).
 * Ayarda posta.smtp varsa o hesapla (kimlik doğrulamalı SMTP), yoksa PHP mail() ile gönderir. */
function posta(string $kime, string $konu, string $govde): bool
{
    $p = Wf::$ayar['posta'] ?? [];
    if (($p['surucu'] ?? 'mail') === 'dosya') {      // yalnız testte: e-postalar klasöre yazılır
        file_put_contents(rtrim($p['klasor'], '/') . '/' . microtime(true) . '-' . bin2hex(random_bytes(3)) . '.json', json_encode(['kime' => $kime, 'konu' => $konu, 'govde' => $govde], JSON_UNESCAPED_UNICODE));
        return true;
    }
    $gonderen = $p['gonderen'] ?? ('bilgi@' . ($_SERVER['SERVER_NAME'] ?? 'localhost'));
    $ad = '=?UTF-8?B?' . base64_encode($p['ad'] ?? 'WebFabrik') . '?=';
    $baslik = '=?UTF-8?B?' . base64_encode($konu) . '?=';
    try {
        if (!filter_var($kime, FILTER_VALIDATE_EMAIL) || !filter_var($gonderen, FILTER_VALIDATE_EMAIL)) throw new RuntimeException('adres geçersiz');
        if (!empty($p['smtp']['host'])) { smtp_gonder($p['smtp'], $gonderen, $ad, $kime, $baslik, $govde); return true; }
        if (!function_exists('mail')) throw new RuntimeException('PHP mail() bu sunucuda kapalı; SMTP ayarı gerekli');
        $bas = "From: $ad <$gonderen>\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: 8bit";
        if (!@mail($kime, $baslik, $govde, $bas, '-f' . $gonderen)) throw new RuntimeException('PHP mail() gönderemedi: ' . (error_get_last()['message'] ?? 'neden bildirilmedi'));
        return true;
    } catch (Throwable $e) {
        Wf::$postaHata = $e->getMessage();
        gunluk('posta: ' . $e->getMessage());
        return false;
    }
}
/** Kimlik doğrulamalı SMTP ile tek e-posta gönderir. 465: doğrudan TLS; başka port: sunucu sunuyorsa STARTTLS. Hata olursa RuntimeException. */
function smtp_gonder(array $s, string $gonderen, string $ad, string $kime, string $baslik, string $govde): void
{
    $host = (string) $s['host']; $port = (int) ($s['port'] ?? 465); $tls = $port === 465;
    $ssl = ['verify_peer' => true, 'verify_peer_name' => empty($s['ad_denetimsiz']), 'peer_name' => $host, 'SNI_enabled' => true];
    $f = @stream_socket_client(($tls ? 'ssl://' : 'tcp://') . $host . ':' . $port, $no, $msg, 15, STREAM_CLIENT_CONNECT, stream_context_create(['ssl' => $ssl]));
    if (!$f) throw new RuntimeException("SMTP bağlantısı kurulamadı ($host:$port): " . ($msg ?: 'neden bildirilmedi'));
    stream_set_timeout($f, 15);
    $oku = function () use ($f): string { $t = ''; while (($l = fgets($f, 1000)) !== false) { $t .= $l; if (strlen($l) < 4 || $l[3] === ' ') break; } return $t; };
    $bekle = function (string $kod, string $adim) use ($oku): string { $t = $oku(); if (!str_starts_with($t, $kod)) throw new RuntimeException("SMTP $adim adımı reddedildi: " . (trim(mb_substr($t, 0, 200)) ?: 'yanıt yok')); return $t; };
    $yaz = function (string $satir) use ($f): void { fwrite($f, $satir . "\r\n"); };
    try {
        $bekle('220', 'karşılama');
        $ben = preg_replace('/^.*@/', '', $gonderen);
        $yaz("EHLO $ben"); $e = $bekle('250', 'EHLO');
        if (!$tls && stripos($e, 'STARTTLS') !== false) {
            $yaz('STARTTLS'); $bekle('220', 'STARTTLS');
            if (!@stream_socket_enable_crypto($f, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) throw new RuntimeException('SMTP şifreli bağlantı kurulamadı (sertifika adı uyuşmuyor olabilir)');
            $yaz("EHLO $ben"); $bekle('250', 'EHLO');
        }
        if ((string) ($s['user'] ?? '') !== '') {
            $yaz('AUTH LOGIN'); $bekle('334', 'AUTH');
            $yaz(base64_encode((string) $s['user'])); $bekle('334', 'kullanıcı adı');
            $yaz(base64_encode((string) ($s['pass'] ?? ''))); $bekle('235', 'şifre');
        }
        $yaz("MAIL FROM:<$gonderen>"); $bekle('250', 'MAIL FROM');
        $yaz("RCPT TO:<$kime>"); $bekle('25', 'RCPT TO');
        $yaz('DATA'); $bekle('354', 'DATA');
        $metin = preg_replace('/^\./m', '..', str_replace("\n", "\r\n", str_replace(["\r\n", "\r"], "\n", $govde)));
        $yaz("From: $ad <$gonderen>\r\nTo: <$kime>\r\nSubject: $baslik\r\nDate: " . gmdate('D, d M Y H:i:s') . " +0000\r\nMessage-ID: <" . bin2hex(random_bytes(12)) . "@$ben>\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: 8bit\r\n\r\n$metin\r\n.");
        $bekle('250', 'gönderim');
        $yaz('QUIT');
    } finally { fclose($f); }
}
function yoneticilere(string $konu, string $govde): void
{
    foreach (Wf::$ayar['yoneticiler'] ?? [] as $e) posta($e, $konu, $govde);
}

// ---------- Kodlar (e-posta doğrulama, şifre sıfırlama) ----------
function kod_ozet(string $kod, int $uyeId, string $tur): string { return hash_hmac('sha256', $tur . ':' . $uyeId . ':' . $kod, Wf::$ayar['gizli_anahtar']); }
function kod_gonder(array $uye, string $tur): bool
{
    $kod = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
    Wf::q('DELETE FROM codes WHERE user_id = ? AND kind = ?', [$uye['id'], $tur]);
    Wf::q('INSERT INTO codes (user_id, kind, code_hash, expires, tries) VALUES (?, ?, ?, ?, 0)', [$uye['id'], $tur, kod_ozet($kod, (int) $uye['id'], $tur), sonra(60 * KOD_DAKIKA)]);
    $m = $tur === 'verify' ? 'dogrula' : 'sifre';
    return posta($uye['email'], Wf::metin("posta.$m.konu", $kod), Wf::metin("posta.$m.govde", $kod));
}
/** Kod doğruysa siler ve true döner. 5 yanlış denemeden sonra kod geçersiz olur. */
function kod_dogru(int $uyeId, string $tur, string $kod): bool
{
    $r = Wf::q('SELECT * FROM codes WHERE user_id = ? AND kind = ?', [$uyeId, $tur])->fetch();
    if (!$r || !gelecekte($r['expires']) || $r['tries'] >= 5) return false;
    if (!hash_equals($r['code_hash'], kod_ozet(preg_replace('/\D/', '', $kod), $uyeId, $tur))) {
        Wf::q('UPDATE codes SET tries = tries + 1 WHERE id = ?', [$r['id']]);
        return false;
    }
    Wf::q('DELETE FROM codes WHERE id = ?', [$r['id']]);
    return true;
}

// ---------- Oturum ----------
function belirtec(): ?string
{
    $h = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if (preg_match('/^Bearer\s+([a-f0-9]{64})$/i', $h, $m)) return strtolower($m[1]);
    $x = $_SERVER['HTTP_X_WF_TOKEN'] ?? '';
    return preg_match('/^[a-f0-9]{64}$/i', $x) ? strtolower($x) : null;
}
/** Giriş yapmış üyeyi yükler; yoksa 401. */
function giris_sart(): array
{
    if (Wf::$uye) return Wf::$uye;
    $b = belirtec();
    if (!$b) throw new Hata('hata.oturum', 401);
    $o = Wf::q('SELECT * FROM sessions WHERE token_hash = ?', [hash('sha256', $b)])->fetch();
    if (!$o) throw new Hata('hata.oturum', 401);
    if ($o['revoked']) throw new Hata($o['reason'] === 'device' ? 'hata.baska_cihaz' : 'hata.oturum', 401);
    $u = Wf::q('SELECT * FROM users WHERE id = ?', [$o['user_id']])->fetch();
    if (!$u) throw new Hata('hata.oturum', 401);
    if ($u['blocked']) throw new Hata('hata.engelli', 403);
    if (strtotime($o['last_seen'] . ' UTC') < time() - 300) Wf::q('UPDATE sessions SET last_seen = ? WHERE id = ?', [simdi(), $o['id']]);
    Wf::$oturum = $o;
    return Wf::$uye = $u;
}
/** Yöneticiyi doğrular. Yetki adları verilirse en az biri gerekir; superadmin hepsini yapar (bkz. src/yonetim.php). */
function yonetici_sart(string ...$yetki): array
{
    $u = giris_sart(); $y = yetkiler($u);
    if (!$y['admin'] || ($yetki && !$y['super'] && !array_intersect($yetki, $y['perms']))) throw new Hata('hata.yetki', 403);
    return $u + ['super' => $y['super'], 'perms' => $y['perms']];
}
function super_sart(): array
{
    $u = yonetici_sart();
    if (!$u['super']) throw new Hata('hata.super', 403);
    return $u;
}
/** Yeni oturum açar. Uygulamanın cihaz sınırı aşılırsa en eski cihazın oturumları kapanır. */
function oturum_ac(array $uye): string
{
    $c = govde()['device'] ?? [];
    $cid = is_array($c) ? mb_substr(trim((string) ($c['id'] ?? '')), 0, 80) : '';
    $cad = is_array($c) ? mb_substr(trim((string) ($c['name'] ?? '')), 0, 120) : '';
    $uyg = alan('app', 40);
    $b = bin2hex(random_bytes(32));
    Wf::q('INSERT INTO sessions (user_id, token_hash, device_id, device_name, app, created, last_seen) VALUES (?, ?, ?, ?, ?, ?, ?)', [$uye['id'], hash('sha256', $b), $cid, $cad, $uyg, simdi(), simdi()]);
    Wf::q('UPDATE users SET last_login = ? WHERE id = ?', [simdi(), $uye['id']]);
    if ($uyg !== '' && $cid !== '') {
        $a = Wf::q('SELECT max_devices FROM apps WHERE slug = ?', [$uyg])->fetch();
        $sinir = $a ? (int) $a['max_devices'] : 0;
        if ($sinir > 0) {
            $cihazlar = Wf::q('SELECT device_id, MAX(id) AS son FROM sessions WHERE user_id = ? AND app = ? AND revoked IS NULL AND device_id <> ? GROUP BY device_id ORDER BY son DESC', [$uye['id'], $uyg, ''])->fetchAll();
            foreach (array_slice($cihazlar, $sinir) as $eski) Wf::q("UPDATE sessions SET revoked = ?, reason = 'device' WHERE user_id = ? AND app = ? AND device_id = ? AND revoked IS NULL", [simdi(), $uye['id'], $uyg, $eski['device_id']]);
        }
    }
    return $b;
}
/** Ayar dosyasındaki yönetici e-postaları ile panelden yetki verilen hesaplar, e-postaları doğrulanınca yönetici olur. */
function yonetici_guncelle(array &$uye): void
{
    $ol = yetkiler($uye)['admin'] ? 1 : 0;
    if ((int) $uye['is_admin'] !== $ol) { Wf::q('UPDATE users SET is_admin = ? WHERE id = ?', [$ol, $uye['id']]); $uye['is_admin'] = $ol; }
}
function uye_gorunum(array $u): array
{
    $eksik = [];
    if (!$u['email_verified']) $eksik[] = 'verify';
    if (trim((string) $u['name']) === '' || trim((string) $u['club']) === '' || trim((string) $u['city']) === '') $eksik[] = 'profile';
    if (!$u['kvkk_at']) $eksik[] = 'kvkk';
    return ['id' => (int) $u['id'], 'email' => $u['email'], 'name' => $u['name'], 'club' => $u['club'], 'city' => $u['city'], 'role' => $u['role'], 'phone' => $u['phone'],
        'emailVerified' => (bool) $u['email_verified'], 'kvkk' => (bool) $u['kvkk_at'], 'isAdmin' => (bool) $u['is_admin'], 'hasPassword' => (bool) $u['pass_hash'], 'blocked' => (bool) $u['blocked'], 'createdAt' => ms($u['created']), 'needs' => $eksik];
}
function hareket(string $tur, ?int $uyeId, ?int $uygId, string $metin = ''): void
{
    Wf::q('INSERT INTO events (at, kind, user_id, app_id, note) VALUES (?, ?, ?, ?, ?)', [simdi(), $tur, $uyeId, $uygId, mb_substr($metin, 0, 200)]);
}

// ---------- Erişim (deneme ve lisans) ----------
/** blocked, licensed, trial, expired, none */
function durum_hesapla(array $uye, ?array $e): string
{
    if ($uye['blocked']) return 'blocked';
    if (!$e) return 'none';
    if (gelecekte($e['lic_end'])) return 'licensed';
    if (gelecekte($e['trial_end'])) return 'trial';
    return $e['lic_end'] || $e['trial_end'] ? 'expired' : 'none';
}
function erisim(int $uyeId, int $uygId): ?array
{
    $e = Wf::q('SELECT * FROM access WHERE user_id = ? AND app_id = ?', [$uyeId, $uygId])->fetch();
    return $e ? gecerli_lisans($e) : null;
}
/** Elle açılan lisans ile Play aboneliğinden hangisi daha geç bitiyorsa o geçerlidir. */
function gecerli_lisans(array $e): array
{
    if ($e['play_end'] && (!$e['lic_end'] || $e['play_end'] > $e['lic_end'])) $e = ['lic_end' => $e['play_end'], 'plan' => $e['play_plan'], 'source' => 'play'] + $e;
    return $e;
}
/** Listelerde access yerine kullanılır: lic_end, plan ve source, gecerli_lisans() ile aynı kurala göre gelir. */
const ERISIM_SQL = "(SELECT user_id, app_id, trial_end, updated, IF(play_end IS NOT NULL AND (lic_end IS NULL OR play_end > lic_end), play_end, lic_end) AS lic_end,
    IF(play_end IS NOT NULL AND (lic_end IS NULL OR play_end > lic_end), play_plan, plan) AS plan, IF(play_end IS NOT NULL AND (lic_end IS NULL OR play_end > lic_end), 'play', source) AS source FROM access)";
function erisim_gorunum(array $uye, array $uyg, ?array $e): array
{
    return ['app' => $uyg['slug'], 'state' => durum_hesapla($uye, $e), 'trialEnd' => ms($e['trial_end'] ?? null), 'licEnd' => ms($e['lic_end'] ?? null), 'plan' => $e['plan'] ?? null, 'source' => $e['source'] ?? null, 'serverTime' => time() * 1000];
}
function uygulama_gorunum(array $a, bool $tam = false): array
{
    $g = ['slug' => $a['slug'], 'name' => $a['name'], 'playUrl' => $a['play_url'], 'iosUrl' => $a['ios_url'], 'trialHours' => (int) $a['trial_hours'], 'prices' => json_decode($a['prices'] ?: '{}', true) ?: new stdClass(), 'minVersion' => (int) $a['min_version']];
    if ($tam) $g += ['id' => (int) $a['id'], 'pkg' => $a['package'], 'maxDevices' => (int) $a['max_devices'], 'createdAt' => ms($a['created']), 'site' => site_urunu((int) $a['id'])] + brans_uyg_gorunum((int) $a['id']);
    return $g;
}

// ---------- Kurulum: tablolar ----------
function kurulu_surum(): int
{
    try { return (int) Wf::q('SELECT v FROM wf_meta LIMIT 1')->fetchColumn(); } catch (PDOException $e) { return 0; }
}
/** Yeni sürümün dosyaları yüklenince eski tabloları kendiliğinden günceller. */
function tablolari_guncelle(): void
{
    $v = kurulu_surum();
    if ($v === 0 || $v >= WF_SURUM) return;
    Wf::q("SELECT GET_LOCK('wf_kur', 15)")->fetchAll();
    try { if (kurulu_surum() < WF_SURUM) kur(); } finally { Wf::q("SELECT RELEASE_LOCK('wf_kur')")->fetchAll(); }
}
/** Tabloları oluşturur ya da günceller. Yeniden çalıştırılabilir; var olan veriye dokunmaz. */
function kur(): int
{
    $db = Wf::db();
    $t = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    $sql = [
        "CREATE TABLE IF NOT EXISTS wf_meta (v INT NOT NULL) $t",
        "CREATE TABLE IF NOT EXISTS users (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, email VARCHAR(190) NOT NULL, pass_hash VARCHAR(255) NULL, google_sub VARCHAR(64) NULL,
            name VARCHAR(80) NOT NULL DEFAULT '', club VARCHAR(80) NOT NULL DEFAULT '', city VARCHAR(60) NOT NULL DEFAULT '', role VARCHAR(60) NOT NULL DEFAULT '', phone VARCHAR(30) NOT NULL DEFAULT '',
            kvkk_at DATETIME NULL, email_verified DATETIME NULL, blocked TINYINT NOT NULL DEFAULT 0, is_admin TINYINT NOT NULL DEFAULT 0, created DATETIME NOT NULL, last_login DATETIME NULL,
            UNIQUE KEY u_email (email), UNIQUE KEY u_google (google_sub)) $t",
        "CREATE TABLE IF NOT EXISTS sessions (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, user_id BIGINT UNSIGNED NOT NULL, token_hash CHAR(64) NOT NULL, device_id VARCHAR(80) NOT NULL DEFAULT '', device_name VARCHAR(120) NOT NULL DEFAULT '',
            app VARCHAR(40) NOT NULL DEFAULT '', created DATETIME NOT NULL, last_seen DATETIME NOT NULL, revoked DATETIME NULL, reason VARCHAR(20) NULL,
            UNIQUE KEY u_token (token_hash), KEY k_user (user_id, app)) $t",
        "CREATE TABLE IF NOT EXISTS codes (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, user_id BIGINT UNSIGNED NOT NULL, kind VARCHAR(10) NOT NULL, code_hash CHAR(64) NOT NULL, expires DATETIME NOT NULL, tries INT NOT NULL DEFAULT 0,
            KEY k_user (user_id, kind)) $t",
        "CREATE TABLE IF NOT EXISTS apps (
            id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, slug VARCHAR(40) NOT NULL, name VARCHAR(80) NOT NULL, package VARCHAR(120) NOT NULL DEFAULT '', play_url VARCHAR(300) NOT NULL DEFAULT '', ios_url VARCHAR(300) NOT NULL DEFAULT '',
            trial_hours INT NOT NULL DEFAULT 24, prices TEXT NULL, max_devices INT NOT NULL DEFAULT 2, min_version INT NOT NULL DEFAULT 0, created DATETIME NOT NULL,
            UNIQUE KEY u_slug (slug)) $t",
        "CREATE TABLE IF NOT EXISTS access (
            user_id BIGINT UNSIGNED NOT NULL, app_id INT UNSIGNED NOT NULL, trial_end DATETIME NULL, lic_end DATETIME NULL, plan VARCHAR(10) NULL, source VARCHAR(20) NULL, updated DATETIME NOT NULL,
            PRIMARY KEY (user_id, app_id), KEY k_lic (lic_end)) $t",
        "CREATE TABLE IF NOT EXISTS trial_devices (
            app_id INT UNSIGNED NOT NULL, device_id VARCHAR(80) NOT NULL, user_id BIGINT UNSIGNED NOT NULL, created DATETIME NOT NULL,
            PRIMARY KEY (app_id, device_id)) $t",
        "CREATE TABLE IF NOT EXISTS events (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, at DATETIME NOT NULL, kind VARCHAR(20) NOT NULL, user_id BIGINT UNSIGNED NULL, app_id INT UNSIGNED NULL, note VARCHAR(200) NOT NULL DEFAULT '',
            KEY k_at (at)) $t",
        "CREATE TABLE IF NOT EXISTS play_purchases (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, app_id INT UNSIGNED NOT NULL, user_id BIGINT UNSIGNED NOT NULL, token_hash CHAR(64) NOT NULL, token TEXT NOT NULL,
            product VARCHAR(60) NOT NULL DEFAULT '', plan VARCHAR(10) NOT NULL DEFAULT '', state VARCHAR(40) NOT NULL DEFAULT '', expiry DATETIME NULL, acked TINYINT NOT NULL DEFAULT 0, test TINYINT NOT NULL DEFAULT 0,
            checked DATETIME NOT NULL, created DATETIME NOT NULL,
            UNIQUE KEY u_token (token_hash), KEY k_user (user_id, app_id)) $t",
        "CREATE TABLE IF NOT EXISTS rate_limits (k CHAR(40) NOT NULL, at DATETIME NOT NULL, KEY k_k (k, at)) $t",
    ];
    foreach ($sql as $s) $db->exec($s);
    // Sürüm 2: Play aboneliğinin bitişi, elle açılan lisanstan ayrı tutulur.
    foreach (['play_end' => 'DATETIME NULL', 'play_plan' => 'VARCHAR(10) NULL'] as $k => $tur)
        if (!$db->query("SHOW COLUMNS FROM access LIKE '$k'")->fetch()) $db->exec("ALTER TABLE access ADD COLUMN $k $tur");
    // Sürüm 1'den geçerken bir kez: kulüpler aynı anda birkaç maçı ayrı telefonlarla yayınlar. Elle değiştirilmiş sınıra dokunmaz.
    if ((int) $db->query('SELECT COALESCE(MAX(v), 0) FROM wf_meta')->fetchColumn() === 1) $db->exec("UPDATE apps SET max_devices = 4 WHERE slug = 'bulut-live-stream' AND max_devices = 2");
    if ((int) $db->query('SELECT COUNT(*) FROM wf_meta')->fetchColumn() === 0) $db->exec('INSERT INTO wf_meta (v) VALUES (' . WF_SURUM . ')');
    else $db->exec('UPDATE wf_meta SET v = ' . WF_SURUM);
    return WF_SURUM;
}
