<?php
/* Bulut Taktik Tahtam: hesaba yedekleme ve eşitleme uçları (/btt/v1/...).
 * Kayıtlar merkez veritabanından AYRI bir veritabanında durur (ayar: btt_db). Merkezden yalnız üyenin kimliği ve erişimi okunur.
 * Sunucu kaydın içine bakmaz: gövde uygulamanın gönderdiği JSON metnidir, aynen saklanır ve yalnız sahibine döner.
 *
 * Sürüm kuralı: üyenin her yazması sıra numarasını (seq) bir artırır ve kayda verir (v). Uygulama yazarken elindeki v'yi (base) söyler;
 * sunucudaki v farklıysa yazılmaz, "conflict" döner. Uygulama yeni hâli çekip birleştirir ya da iki hâli de saklar. Böylece hiçbir hâl sessizce ezilmez. */
declare(strict_types=1);

const BTT_SLUG = 'bulut-taktik-tahtam';
const BTT_KAYIT_EN = 3000000;       // tek kayıt (bayt)
const BTT_ISTEK_EN = 8000000;       // tek istek (bayt)
const BTT_SAYFA = 2000000;          // tek yanıtta dönen kayıtların toplamı (bayt)
const BTT_KOTA = 200000000;         // üye başına toplam (bayt); ayarda btt_kota ile değişir
const BTT_ADET = 20000;             // üye başına kayıt sayısı

final class Btt
{
    public static ?PDO $pdo = null;

    public static function var(): bool { return !empty(Wf::$ayar['btt_db']['name']); }
    public static function db(): PDO
    {
        if (!self::var()) throw new Hata('hata.btt_yok', 503);
        return self::$pdo ??= self::baglan(Wf::$ayar['btt_db']);
    }
    public static function baglan(array $d): PDO
    {
        return new PDO('mysql:host=' . ($d['host'] ?? 'localhost') . ';dbname=' . $d['name'] . ';charset=utf8mb4', $d['user'], $d['pass'],
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES => false]);
    }
    public static function q(string $sql, array $p = []): PDOStatement
    {
        $s = self::db()->prepare($sql);
        $s->execute($p);
        return $s;
    }
    /** İşi tek işlem (transaction) içinde yapar; hata olursa hepsi geri alınır. */
    public static function islem(callable $f): mixed
    {
        $db = self::db();
        $db->beginTransaction();
        try { $r = $f(); $db->commit(); return $r; }
        catch (Throwable $e) { if ($db->inTransaction()) $db->rollBack(); throw $e; }
    }
}

/** Tabloları oluşturur. Yeniden çalıştırılabilir; var olan veriye dokunmaz. */
function btt_kur(PDO $db): void
{
    $t = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    $db->exec("CREATE TABLE IF NOT EXISTS btt_accounts (
        user_id BIGINT UNSIGNED NOT NULL PRIMARY KEY, mark CHAR(64) NOT NULL, epoch CHAR(16) NOT NULL, seq BIGINT UNSIGNED NOT NULL DEFAULT 0, bytes BIGINT NOT NULL DEFAULT 0,
        consent_at DATETIME NOT NULL, updated DATETIME NOT NULL) $t");
    $db->exec("CREATE TABLE IF NOT EXISTS btt_records (
        user_id BIGINT UNSIGNED NOT NULL, k VARCHAR(80) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, v BIGINT UNSIGNED NOT NULL, lv VARCHAR(40) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
        body MEDIUMTEXT NULL, size INT UNSIGNED NOT NULL DEFAULT 0, updated DATETIME NOT NULL, PRIMARY KEY (user_id, k), KEY k_v (user_id, v)) $t");
}
/** Hesabın izi: merkez yeniden kurulur da aynı numara başka üyeye verilirse eski kayıtlar ona görünmez. */
function btt_iz(array $u): string { return hash('sha256', $u['id'] . '|' . $u['created']); }

/** Üyenin yedek hesabı; yedeklemeyi açmamışsa null. $kilit: işlem bitene kadar aynı üyenin diğer yazmaları bekler. */
function btt_hesap(array $u, bool $kilit = false): ?array
{
    $h = Btt::q('SELECT * FROM btt_accounts WHERE user_id = ?' . ($kilit ? ' FOR UPDATE' : ''), [$u['id']])->fetch();
    return $h && hash_equals($h['mark'], btt_iz($u)) ? $h : null;
}
function btt_sil(int $uyeId): void
{
    Btt::islem(function () use ($uyeId) {
        Btt::q('SELECT user_id FROM btt_accounts WHERE user_id = ? FOR UPDATE', [$uyeId])->fetch();     // süren yazma bitsin
        Btt::q('DELETE FROM btt_records WHERE user_id = ?', [$uyeId]);
        Btt::q('DELETE FROM btt_accounts WHERE user_id = ?', [$uyeId]);
    });
}
/** Yazmak için e-posta doğrulanmış ve deneme ya da lisans açık olmalı. */
function btt_yazabilir(array $u): void
{
    $a = uygulama_bul(BTT_SLUG);
    if (!$u['email_verified'] || !in_array(durum_hesapla($u, erisim((int) $u['id'], (int) $a['id'])), ['licensed', 'trial'], true)) throw new Hata('hata.btt_erisim', 403);
}
function btt_govde(): array
{
    if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > BTT_ISTEK_EN) throw new Hata('hata.btt_buyuk', 413);
    $ham = (string) file_get_contents('php://input', false, null, 0, BTT_ISTEK_EN + 1);
    if (strlen($ham) > BTT_ISTEK_EN) throw new Hata('hata.btt_buyuk', 413);
    $g = json_decode($ham, true);
    if (!is_array($g)) throw new Hata('hata.govde');
    return $g;
}
function btt_gorunum(?array $h): array
{
    return ['on' => (bool) $h, 'epoch' => $h['epoch'] ?? null, 'seq' => (int) ($h['seq'] ?? 0), 'bytes' => (int) ($h['bytes'] ?? 0), 'consentAt' => ms($h['consent_at'] ?? null)];
}

// ---------- Uçlar ----------
function uc_btt_durum(): never { $u = giris_sart(); yanit(['backup' => btt_gorunum(btt_hesap($u))]); }

/** Yedeklemeyi açar. Üye, kayıtların sunucuda saklanacağını uygulamada okuyup onaylar (consent). */
function uc_btt_ac(): never
{
    $u = giris_sart();
    btt_yazabilir($u);
    if (empty(govde()['consent'])) throw new Hata('hata.btt_onay', 403);
    if (!btt_hesap($u)) {
        btt_sil((int) $u['id']);        // aynı numarayla kalmış, bu üyeye ait olmayan kayıt varsa
        Btt::q('INSERT IGNORE INTO btt_accounts (user_id, mark, epoch, consent_at, updated) VALUES (?, ?, ?, ?, ?)', [$u['id'], btt_iz($u), bin2hex(random_bytes(8)), simdi(), simdi()]);
    }
    yanit(['backup' => btt_gorunum(btt_hesap($u))]);
}
/** Onayı geri alır: sunucudaki bütün kayıtlar silinir, telefondakiler kalır. */
function uc_btt_kapat(): never { $u = giris_sart(); btt_sil((int) $u['id']); yanit(['backup' => btt_gorunum(null)]); }

/** since'ten sonra değişen kayıtlar, sıra numarasına göre. body null ise kayıt silinmiştir. */
function uc_btt_cek(): never
{
    $u = giris_sart();
    $h = btt_hesap($u);
    if (!$h) throw new Hata('hata.btt_onay', 403);
    $since = max(0, (int) ($_GET['since'] ?? 0));
    $son = $since; $top = 0; $n = 0;
    $liste = Btt::q('SELECT v, size FROM btt_records WHERE user_id = ? AND v > ? ORDER BY v LIMIT 301', [$u['id'], $since])->fetchAll();
    foreach ($liste as $r) {
        if ($n >= 300 || ($n && $top + $r['size'] > BTT_SAYFA)) break;
        $n++; $top += (int) $r['size']; $son = (int) $r['v'];
    }
    $kayit = $n ? Btt::q('SELECT k, v, lv, body FROM btt_records WHERE user_id = ? AND v > ? AND v <= ? ORDER BY v', [$u['id'], $since, $son])->fetchAll() : [];
    yanit(['epoch' => $h['epoch'], 'seq' => (int) $h['seq'], 'cursor' => $son, 'more' => count($liste) > $n,
        'records' => array_map(fn($r) => ['k' => $r['k'], 'v' => (int) $r['v'], 'lv' => $r['lv'], 'body' => $r['body']], $kayit)]);
}

/** Değişen kayıtları yazar. Her kayıt için sonuç: ok (yeni v), conflict (sunucudaki v farklı), big ya da full. */
function uc_btt_yaz(): never
{
    $u = giris_sart();
    btt_yazabilir($u);
    $g = btt_govde();
    $liste = $g['records'] ?? null;
    if (!is_array($liste) || !array_is_list($liste) || count($liste) > 300) throw new Hata('hata.govde');
    foreach ($liste as $r) {
        if (!is_array($r) || !is_string($r['k'] ?? null) || !preg_match('/^[a-z]:[A-Za-z0-9_-]{0,70}$/', $r['k']) || !is_string($r['lv'] ?? null) || !preg_match('/^[A-Za-z0-9_-]{1,40}$/', $r['lv'])
            || !is_int($r['base'] ?? null) || !array_key_exists('body', $r) || !(is_null($r['body']) || is_string($r['body']))) throw new Hata('hata.govde');
        if (is_string($r['body']) && !is_array(json_decode($r['body'], true))) throw new Hata('hata.govde');
    }
    $kota = (int) (Wf::$ayar['btt_kota'] ?? BTT_KOTA);
    [$h, $sonuc, $once] = Btt::islem(function () use ($u, $g, $liste, $kota) {
        $h = btt_hesap($u, true);
        if (!$h || !hash_equals($h['epoch'], (string) ($g['epoch'] ?? ''))) throw new Hata('hata.btt_onay', 403);
        $once = (int) $h['seq']; $sonuc = []; $donen = 0;
        $adet = (int) Btt::q('SELECT COUNT(*) FROM btt_records WHERE user_id = ?', [$u['id']])->fetchColumn();
        foreach ($liste as $r) {
            $var = Btt::q('SELECT v, lv, size FROM btt_records WHERE user_id = ? AND k = ?', [$u['id'], $r['k']])->fetch();
            $boy = $r['body'] === null ? 0 : strlen($r['body']);
            if ($var && $var['lv'] === $r['lv']) { $sonuc[] = ['k' => $r['k'], 's' => 'ok', 'v' => (int) $var['v']]; continue; }      // yanıtı kaybolmuş aynı yazma
            if (($var ? (int) $var['v'] : 0) !== $r['base']) {
                // Sunucudaki hâl de döner; uygulama birleştirip yeniden yazar. Yanıt çok büyürse kalanların içeriği sonraki denemede gelir.
                $s = ['k' => $r['k'], 's' => 'conflict'];
                if (!$var) $s['record'] = ['k' => $r['k'], 'v' => 0, 'lv' => '', 'body' => null];
                elseif (!$donen || $donen + $var['size'] <= BTT_SAYFA) {
                    $donen += (int) $var['size'];
                    $s['record'] = ['k' => $r['k'], 'v' => (int) $var['v'], 'lv' => $var['lv'], 'body' => Btt::q('SELECT body FROM btt_records WHERE user_id = ? AND k = ?', [$u['id'], $r['k']])->fetchColumn()];
                }
                $sonuc[] = $s; continue;
            }
            if ($boy > BTT_KAYIT_EN) { $sonuc[] = ['k' => $r['k'], 's' => 'big']; continue; }
            $fark = $boy - ($var ? (int) $var['size'] : 0);
            if (($fark > 0 && $h['bytes'] + $fark > $kota) || (!$var && $adet >= BTT_ADET)) { $sonuc[] = ['k' => $r['k'], 's' => 'full']; continue; }
            $h['seq']++; $h['bytes'] += $fark; if (!$var) $adet++;
            Btt::q('INSERT INTO btt_records (user_id, k, v, lv, body, size, updated) VALUES (?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE v = VALUES(v), lv = VALUES(lv), body = VALUES(body), size = VALUES(size), updated = VALUES(updated)',
                [$u['id'], $r['k'], $h['seq'], $r['lv'], $r['body'], $boy, simdi()]);
            $sonuc[] = ['k' => $r['k'], 's' => 'ok', 'v' => (int) $h['seq']];
        }
        Btt::q('UPDATE btt_accounts SET seq = ?, bytes = ?, updated = ? WHERE user_id = ?', [$h['seq'], $h['bytes'], simdi(), $u['id']]);
        return [$h, $sonuc, $once];
    });
    yanit(['results' => $sonuc, 'before' => $once, 'seq' => (int) $h['seq']]);
}

/** Kurulum sayfası: uygulamanın ayrı veritabanını dener, tabloları kurar ve ayar dosyasına yazar. */
function btt_ayarla(string $yol): never
{
    kurulum_sahibi();
    $ad = alan('bttName', 64); $kul = alan('bttUser', 64); $sifre = govde()['bttPass'] ?? '';
    if (!preg_match('/^[A-Za-z0-9_]+$/', $ad) || $ad === (Wf::$ayar['db']['name'] ?? '')) throw new Hata('hata.btt_db_ad');
    if (!preg_match('/^[A-Za-z0-9_]+$/', $kul)) throw new Hata('hata.alan', 400, ['bttUser']);
    if (!is_string($sifre) || $sifre === '' || strlen($sifre) > 200) throw new Hata('hata.alan', 400, ['bttPass']);
    $d = ['host' => Wf::$ayar['db']['host'] ?? 'localhost', 'name' => $ad, 'user' => $kul, 'pass' => $sifre];
    try { btt_kur(Btt::baglan($d)); } catch (PDOException $e) { gunluk('btt kurulum: ' . $e->getMessage()); throw new Hata('hata.db_baglanti'); }
    Wf::$ayar['btt_db'] = $d;
    ayar_yaz($yol);
    yanit(['name' => $ad]);
}
