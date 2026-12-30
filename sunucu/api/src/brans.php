<?php
/* Branş bazlı kulüp lisansı (Bulut Spor Kulübüm). Kulübün hangi branşlara yetkisi olduğu ve her branşta rol başına (sporcu, veli, hoca) kaç kişinin girebileceği burada tutulur.
 * Süre, diğer uygulamalar gibi access tablosundadır; kulüp, panelde bir üyeye bağlıdır. Yalnız işaretli uygulamaları etkiler.
 * Kulüp sunucusuyla konuşma biçimi: bulut-spor-kulubum deposundaki LISANS-API.md. Oradan kişi verisi gelmez. */
declare(strict_types=1);

/** Uygulama panele ilk bağlanana kadar geçerli liste. Bağlanınca branşlar uygulamanın gönderdiği katalogdan gelir. */
const BRANSLAR = ['football' => 'Futbol', 'basketball' => 'Basketbol', 'volleyball' => 'Voleybol', 'handball' => 'Hentbol', 'swimming' => 'Yüzme', 'tennis' => 'Tenis', 'tabletennis' => 'Masa tenisi', 'badminton' => 'Badminton', 'taekwondo' => 'Taekwondo',
    'karate' => 'Karate', 'judo' => 'Judo', 'boxing' => 'Boks ve kick boks', 'wrestling' => 'Güreş', 'gymnastics' => 'Jimnastik', 'athletics' => 'Atletizm', 'archery' => 'Okçuluk', 'cycling' => 'Bisiklet', 'individual' => 'Diğer branş'];
const BRANS_ROLLER = ['athlete' => 'sporcu', 'parent' => 'veli', 'coach' => 'hoca'];
const BRANS_EN_KISI = 100000;

/** Tablolar ilk ihtiyaçta kurulur; var olan veriye dokunmaz. İlk kurulumda adında Spor Kulübüm geçen uygulama işaretlenir; uygulama yoksa eklenmez. */
function brans_kur(): void
{
    static $oldu = false;
    if ($oldu) return;
    $oldu = true; $t = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'; $db = Wf::db();
    if ($db->query("SHOW TABLES LIKE 'branch_apps'")->fetch()) return;
    $db->exec("CREATE TABLE IF NOT EXISTS branch_clubs (id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, app_id INT UNSIGNED NOT NULL, code VARCHAR(40) NULL, name VARCHAR(150) NOT NULL DEFAULT '', user_id BIGINT UNSIGNED NULL, branches TEXT NULL, used TEXT NULL, seen DATETIME NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, UNIQUE KEY u_code (app_id, code), UNIQUE KEY u_user (app_id, user_id)) $t");
    $db->exec("CREATE TABLE IF NOT EXISTS branch_apps (app_id INT UNSIGNED NOT NULL PRIMARY KEY, active TINYINT NOT NULL DEFAULT 1, prices TEXT NOT NULL, catalog TEXT NULL, key_hash CHAR(64) NULL, key_at DATETIME NULL, UNIQUE KEY u_key (key_hash)) $t");     // en son kurulur: varsa öbürü de vardır
    $db->exec("INSERT IGNORE INTO branch_apps (app_id, prices) SELECT id, '{}' FROM apps WHERE slug LIKE '%spor-kulub%' OR name LIKE '%spor kulüb%'");
}
/** @return array<int,array> branş bazlı uygulamalar: id => satır */
function brans_uygulamalari(bool $yenile = false): array
{
    static $l = null;
    if ($l === null || $yenile) { brans_kur(); $l = []; foreach (Wf::q('SELECT * FROM branch_apps WHERE active = 1')->fetchAll() as $r) $l[(int) $r['app_id']] = $r; }
    return $l;
}
function brans_urunu(int $uygId): bool { return isset(brans_uygulamalari()[$uygId]); }
/** @return array<string,string> kod => ad */
function brans_katalogu(int $uygId): array { return json_decode(brans_uygulamalari()[$uygId]['catalog'] ?? '', true) ?: BRANSLAR; }
function brans_adi(int $uygId, string $kod): string { return brans_katalogu($uygId)[$kod] ?? BRANSLAR[$kod] ?? $kod; }
function brans_kodu_mu(mixed $k): bool { return is_string($k) && preg_match('/^[a-z][a-z0-9_-]{0,39}$/', $k) === 1; }

/** Fiyatlar: { "*": { plan: [branş, sporcu, veli, hoca] }, branş: {...} }. İlki branş ücreti, ötekiler kişi başı ücrettir. "*" bütün branşlar içindir; branşta boş (null) bırakılan yerde o geçerlidir. */
function brans_fiyat_al(mixed $g): array
{
    $r = [];
    foreach (is_array($g) ? $g : [] as $b => $planlar) {
        if ($b !== '*' && !brans_kodu_mu($b) || !is_array($planlar)) continue;
        foreach ($planlar as $p => $f) {
            if (!isset(PLANLAR[$p]) || !is_array($f)) continue;
            $f = array_map(fn($i) => is_numeric($f[$i] ?? null) && $f[$i] >= 0 && $f[$i] <= 100000000 ? (int) $f[$i] : null, range(0, 3));
            if (array_filter($f, fn($x) => $x !== null)) $r[$b][$p] = $f;
        }
    }
    return $r;
}
/** Telefondaki yönetim uygulaması bu alanları göndermez; gönderilmeyince işaret ve fiyatlar değişmez. İşaret kaldırılınca fiyat ve kulüp kayıtları silinmez. */
function brans_urunu_yaz(int $uygId): void
{
    brans_kur(); $g = govde();
    if (array_key_exists('branched', $g)) Wf::q(!empty($g['branched']) ? "INSERT INTO branch_apps (app_id, prices) VALUES (?, '{}') ON DUPLICATE KEY UPDATE active = 1" : 'UPDATE branch_apps SET active = 0 WHERE app_id = ?', [$uygId]);
    if (array_key_exists('branchPrices', $g)) Wf::q('UPDATE branch_apps SET prices = ? WHERE app_id = ?', [json_encode(brans_fiyat_al($g['branchPrices']) ?: new stdClass()), $uygId]);
    brans_uygulamalari(true);
}
/** Yalnız yöneticiye giden uygulama bilgisi. */
function brans_uyg_gorunum(int $uygId): array
{
    $u = brans_uygulamalari()[$uygId] ?? null;
    if (!$u) return ['branched' => false];
    return ['branched' => true, 'branchPrices' => json_decode($u['prices'], true) ?: new stdClass(), 'branchNames' => brans_katalogu($uygId), 'clubKeyAt' => ms($u['key_at'])];
}
/** Kulüp sunucusunun anahtarını üretir. Anahtar yalnız bir kez gösterilir, veritabanında özeti durur; yenisi üretilince eskisi geçersizdir. */
function uc_y_kulup_anahtari(int $id): never
{
    yonetici_sart('uygulama'); brans_kur();
    if (!brans_urunu($id)) throw new Hata('hata.brans_urunu');
    $k = bin2hex(random_bytes(24));
    Wf::q('UPDATE branch_apps SET key_hash = ?, key_at = ? WHERE app_id = ?', [hash('sha256', $k), simdi(), $id]);
    iz('club.key', 'app', $id);
    yanit(['key' => $k]);
}

// ---------- Kulüp kayıtları ----------
/** Kayıtlar bir kez okunur; listelerde satır başına sorgu yapılmaz. */
function brans_kaydi(int $uyeId, int $uygId, bool $yenile = false): ?array
{
    static $l = null;
    if ($l === null || $yenile) { brans_kur(); $l = []; foreach (Wf::q('SELECT * FROM branch_clubs WHERE user_id IS NOT NULL')->fetchAll() as $r) $l[$r['user_id'] . '-' . $r['app_id']] = $r; }
    return $l["$uyeId-$uygId"] ?? null;
}
/** null: branş seçilmemiş. Sayı null: o rolde sınır yok. */
function brans_listesi(?array $k): ?array
{
    $b = $k ? json_decode($k['branches'] ?? '', true) : null;
    if (!$b) return null;
    $kod = array_unique([...array_intersect(array_keys(brans_katalogu((int) $k['app_id'])), array_keys($b)), ...array_keys($b)]);
    return array_values(array_map(fn($x) => ['key' => (string) $x, 'name' => brans_adi((int) $k['app_id'], (string) $x)] + $b[$x], $kod));
}
/** Yönetici ekranlarındaki erişim bilgisine eklenir. Branş bazlı olmayan uygulamada hiçbir şey eklemez. */
function brans_eki(int $uyeId, int $uygId): array
{
    if (!brans_urunu($uygId)) return [];
    $k = brans_kaydi($uyeId, $uygId);
    return ['branches' => brans_listesi($k), 'clubCode' => $k['code'] ?? null, 'clubSeen' => ms($k['seen'] ?? null), 'usage' => json_decode($k['used'] ?? '', true) ?: null];
}
/** İstekteki kulüp kodu ve branşları denetler; hiçbiri yoksa null. Lisans yazılmadan önce çağrılır ki hatalı istekte süre de değişmesin. */
function brans_al(int $uyeId, int $uygId, array $g): ?array
{
    if (!array_key_exists('branches', $g) && !array_key_exists('clubCode', $g)) return null;
    if (!brans_urunu($uygId)) throw new Hata('hata.brans_urunu');
    $k = brans_kaydi($uyeId, $uygId); $b = json_decode($k['branches'] ?? '', true) ?: []; $kod = $k['code'] ?? null;
    if (array_key_exists('branches', $g)) {
        $eski = $b; $b = [];
        foreach (is_array($g['branches']) ? $g['branches'] : [] as $x) {
            $a = is_array($x) ? $x['key'] ?? null : null;
            if (!brans_kodu_mu($a) || !isset(brans_katalogu($uygId)[$a]) && !isset($eski[$a])) throw new Hata('hata.brans');
            foreach (BRANS_ROLLER as $r => $ad) {
                $n = $x[$r] ?? null;
                if ($n !== null && (!is_int($n) || $n < 0 || $n > BRANS_EN_KISI)) throw new Hata('hata.brans_sayi', 400, [brans_adi($uygId, $a), $ad]);
                $b[$a][$r] = $n;
            }
        }
        if (!$b) throw new Hata('hata.brans');
    }
    if (array_key_exists('clubCode', $g)) {
        $kod = is_string($g['clubCode']) ? strtolower(trim($g['clubCode'])) : '';
        if ($kod !== '' && !preg_match('/^[a-z0-9-]{3,40}$/', $kod)) throw new Hata('hata.kulup_kodu');
        if ($kod !== '' && Wf::q('SELECT 1 FROM branch_clubs WHERE app_id = ? AND code = ? AND user_id IS NOT NULL AND user_id <> ?', [$uygId, $kod, $uyeId])->fetch()) throw new Hata('hata.kulup_kodu_var', 409);
    }
    return [$kod ?: null, $b];
}
/** Uygulamadan gelmiş kulüp kaydı, üyeden ayrılınca silinmez: branşları varsa kulüp kapanır, yoksa yeniden "lisans bekliyor" görünür. */
function brans_ayir(string $kosul, array $p): void
{
    Wf::q("DELETE FROM branch_clubs WHERE seen IS NULL AND $kosul", $p);
    Wf::q("UPDATE branch_clubs SET user_id = NULL, updated = ? WHERE $kosul", [simdi(), ...$p]);
}
function brans_yaz(int $uyeId, array $uyg, array $v): void
{
    [$kod, $b] = $v; $aid = (int) $uyg['id']; $s = simdi(); $bj = $b ? json_encode($b) : null; $k = brans_kaydi($uyeId, $aid, true);
    if ($k && $k['code'] !== $kod && ($k['seen'] || ($kod !== null && Wf::q('SELECT 1 FROM branch_clubs WHERE app_id = ? AND code = ?', [$aid, $kod])->fetch()))) { brans_ayir('id = ?', [$k['id']]); $k = null; }
    if ($k) Wf::q('UPDATE branch_clubs SET code = ?, branches = ?, updated = ? WHERE id = ?', [$kod, $bj, $s, $k['id']]);
    else Wf::q('INSERT INTO branch_clubs (app_id, code, user_id, branches, created, updated) VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), branches = VALUES(branches), updated = VALUES(updated)', [$aid, $kod, $uyeId, $bj, $s, $s]);
    $yaz = fn($x) => $x['name'] . ' (' . implode(', ', array_map(fn($r, $ad) => ($x[$r] ?? 'sınırsız') . " $ad", array_keys(BRANS_ROLLER), BRANS_ROLLER)) . ')';
    iz('lic.branch', 'member', $uyeId, ($kod ? "$kod: " : '') . implode(', ', array_map($yaz, brans_listesi(brans_kaydi($uyeId, $aid, true)) ?? [])));
}
/** Süreye dokunmadan branşları, kişi sınırlarını ve kulüp kodunu değiştirir. */
function uc_y_brans(int $id): never
{
    yonetici_sart('lisans'); uye_bul($id); $a = uygulama_id_al(); $v = brans_al($id, (int) $a['id'], govde());
    if (!$v) throw new Hata('hata.brans');
    brans_yaz($id, $a, $v);
    yanit(['access' => brans_eki($id, (int) $a['id'])]);
}
/** Uygulamanın bütün kulüpleri: önce lisans bekleyenler. */
function uc_y_kulupler(int $id): never
{
    yonetici_sart('lisans', 'uye'); brans_kur(); if (!brans_urunu($id)) throw new Hata('hata.brans_urunu');
    $l = Wf::q('SELECT b.*, u.name AS uye, u.email, u.club, u.phone, u.blocked, x.lic_end, x.trial_end, x.plan, x.source, x.user_id AS var FROM branch_clubs b LEFT JOIN users u ON u.id = b.user_id LEFT JOIN ' . ERISIM_SQL . ' x ON x.user_id = b.user_id AND x.app_id = b.app_id WHERE b.app_id = ? ORDER BY (b.user_id IS NULL AND b.branches IS NULL) DESC, b.name, b.id LIMIT 2000', [$id])->fetchAll();
    yanit(['clubs' => array_map(fn($r) => ['id' => (int) $r['id'], 'code' => $r['code'], 'name' => $r['name'] ?: ($r['club'] ?: ($r['uye'] ?? '')), 'memberId' => $r['user_id'] ? (int) $r['user_id'] : null, 'member' => $r['uye'] ?: $r['email'], 'phone' => $r['phone'] ?? '',
        'state' => $r['user_id'] ? durum_hesapla($r, $r['var'] ? $r : null) : ($r['branches'] ? 'closed' : 'waiting'), 'licEnd' => ms($r['lic_end']), 'trialEnd' => ms($r['trial_end']), 'plan' => $r['plan'], 'branches' => brans_listesi($r), 'usage' => json_decode($r['used'] ?? '', true) ?: null, 'seen' => ms($r['seen'])], $l)]);
}
/** Uygulama başına lisans bekleyen kulüp sayısı; merkezdeki uyarı için. */
function brans_bekleyen(): array { brans_kur(); return Wf::q('SELECT app_id, COUNT(*) FROM branch_clubs WHERE user_id IS NULL AND branches IS NULL GROUP BY app_id')->fetchAll(PDO::FETCH_KEY_PAIR); }

// ---------- Kulüp sunucusu ----------
/** Adresteki kısa ad değil anahtar belirleyicidir; uygulama panelde başka kısa adla açılmış olsa da çalışır.
 * Lisansı olmayan ya da branşı seçilmemiş kulübe known: false döner; kulüp sunucusu bu durumda elindeki yetkiyi değiştirmez, kimse kendiliğinden kapanmaz. */
function uc_kulup_esitle(string $slug): never
{
    $h = trim((string) ($_SERVER['HTTP_X_WF_KEY'] ?? '')); brans_kur();
    $u = strlen($h) >= 32 ? Wf::q('SELECT * FROM branch_apps WHERE key_hash = ? AND active = 1', [hash('sha256', $h)])->fetch() : null;
    if (!$u) { hiz('kulup-anahtar:' . ip(), 60); throw new Hata('hata.kulup_anahtari', 401); }
    $g = govde(); $aid = (int) $u['app_id']; $c = is_array($g['club'] ?? null) ? $g['club'] : []; $kod = is_string($c['code'] ?? null) ? strtolower(trim($c['code'])) : ''; $ad = is_string($c['name'] ?? null) ? mb_substr(trim($c['name']), 0, 150) : '';
    if (!preg_match('/^[a-z0-9-]{3,40}$/', $kod)) throw new Hata('hata.kulup_kodu');
    hiz("kulup:$aid:$kod", 60);
    $kat = [];
    foreach (array_slice(is_array($g['catalog'] ?? null) ? $g['catalog'] : [], 0, 100) as $x) if (is_array($x) && brans_kodu_mu($x['key'] ?? null) && is_string($x['label'] ?? null) && trim($x['label']) !== '') $kat[$x['key']] = mb_substr(trim($x['label']), 0, 60);
    if ($kat && ($kj = json_encode($kat, JSON_UNESCAPED_UNICODE)) !== $u['catalog']) { Wf::q('UPDATE branch_apps SET catalog = ? WHERE app_id = ?', [$kj, $aid]); brans_uygulamalari(true); }
    $kul = [];
    foreach (array_slice(is_array($g['usage'] ?? null) ? $g['usage'] : [], 0, 100) as $x) if (is_array($x) && brans_kodu_mu($x['sport'] ?? null)) foreach (['members', ...array_keys(BRANS_ROLLER)] as $r) $kul[$x['sport']][$r] = is_int($x[$r] ?? null) ? max(0, min(10000000, $x[$r])) : 0;
    Wf::q('INSERT INTO branch_clubs (app_id, code, name, used, seen, created, updated) VALUES (?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE name = VALUES(name), used = VALUES(used), seen = VALUES(seen)', [$aid, $kod, $ad, $kul ? json_encode($kul) : null, simdi(), simdi(), simdi()]);
    $k = Wf::q('SELECT * FROM branch_clubs WHERE app_id = ? AND code = ?', [$aid, $kod])->fetch(); $l = brans_listesi($k); $e = $k['user_id'] ? erisim((int) $k['user_id'], $aid) : null;
    if (!$l || ($k['user_id'] && !$e)) yanit(['known' => false]);
    $d = $e ? durum_hesapla(uye_bul((int) $k['user_id']), $e) : 'closed';
    yanit(['known' => true, 'active' => in_array($d, ['licensed', 'trial'], true), 'until' => ms($e ? (max($e['lic_end'] ?? '', $e['trial_end'] ?? '') ?: null) : $k['updated']),
        'sports' => array_map(fn($x) => ['key' => $x['key'], 'limits' => ['athlete' => $x['athlete'], 'parent' => $x['parent'], 'coach' => $x['coach']]], $l)]);
}
