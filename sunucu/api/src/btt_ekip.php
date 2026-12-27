<?php
/* Bulut Taktik Tahtam, ekip işleri: oyuncuya ödev (/btt/v1/tasks, /btt/v1/watch) ve canlı ortak tahta (/btt/v1/live).
 *
 * Ödev: hocanın her grubunun gizli bir bağlantısı vardır. Oyuncu üye olmaz; bağlantıyı açar, listeden kısa adını seçer, izler ve yanıtlar.
 * Oyuncular çoğunlukla çocuktur, bu yüzden en az bilgi tutulur: kısa ad ("Ali Y."), izledi mi, yanıtları. Telefon, e-posta, doğum tarihi, fotoğraf
 * ve IP yazılmaz. Bir telefonun yanıtlarını başka telefon göremez. Ödev BTT_ODEV_GUN gün sonra kendiliğinden silinir.
 *
 * Canlı tahta: sunucuda soket yoktur; cihazlar birkaç saniyede bir değişen parçaları gönderip alır. Ayrı oyuncuları aynı anda oynatmak
 * birbirini ezmez, aynı parçada son yazan geçer. Oturum BTT_CANLI_SAAT saat sonra biter ve parçaları silinir. */
declare(strict_types=1);

const BTT_ODEV_GUN = 60;            // ödev ve sonuçları bu kadar gün sonra silinir
const BTT_ODEV_EN = 700000;         // ödevin tahtası (bayt)
const BTT_ODEV_ACIK = 200;          // hoca başına duran ödev
const BTT_CIHAZ_EN = 6;             // oyuncu başına telefon (anne, baba, kendisi…)
const BTT_CANLI_SAAT = 4;
const BTT_CANLI_PARCA = 1500;       // tahtanın parça sayısı
const BTT_CANLI_CIHAZ = 6;          // aynı anda tahtadaki telefon

/** Tablolar eksikse kurar; güncelleme için ayrıca kurulum yapmak gerekmez. */
function btt_ekip_kur(): void
{
    static $oldu = false;
    if ($oldu) return;
    $oldu = true;
    try { Btt::q('SELECT v FROM btt_meta WHERE k = ?', ['ekip'])->fetchColumn(); return; }
    catch (PDOException $e) { if ($e->getCode() !== '42S02') throw $e; }
    $t = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'; $id = 'CHARACTER SET ascii COLLATE ascii_bin'; $db = Btt::db();
    $db->exec("CREATE TABLE IF NOT EXISTS btt_groups (id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, user_id BIGINT UNSIGNED NOT NULL, mark CHAR(64) $id NOT NULL, gid VARCHAR(40) $id NOT NULL,
        token CHAR(32) $id NOT NULL, name VARCHAR(80) NOT NULL, club VARCHAR(80) NOT NULL, color CHAR(7) $id NOT NULL, logo MEDIUMTEXT NULL, coach VARCHAR(80) NOT NULL, people TEXT NOT NULL, updated DATETIME NOT NULL,
        UNIQUE KEY u_grup (user_id, gid), UNIQUE KEY u_token (token)) $t");
    $db->exec("CREATE TABLE IF NOT EXISTS btt_tasks (id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, group_id BIGINT UNSIGNED NOT NULL, uid VARCHAR(70) $id NOT NULL, name VARCHAR(120) NOT NULL, note VARCHAR(300) NOT NULL,
        board MEDIUMTEXT NOT NULL, quiz TEXT NOT NULL, due DATETIME NULL, closed DATETIME NULL, created DATETIME NOT NULL, KEY k_grup (group_id, id), KEY k_tarih (created)) $t");
    $db->exec("CREATE TABLE IF NOT EXISTS btt_task_people (task_id BIGINT UNSIGNED NOT NULL, pid VARCHAR(40) $id NOT NULL, name VARCHAR(60) NOT NULL, opened DATETIME NULL, watched DATETIME NULL, answers TEXT NOT NULL, PRIMARY KEY (task_id, pid)) $t");
    $db->exec("CREATE TABLE IF NOT EXISTS btt_devices (group_id BIGINT UNSIGNED NOT NULL, pid VARCHAR(40) $id NOT NULL, dh CHAR(64) $id NOT NULL, push VARCHAR(700) $id NULL, seen DATETIME NOT NULL, PRIMARY KEY (group_id, pid, dh)) $t");
    $db->exec("CREATE TABLE IF NOT EXISTS btt_live (id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, user_id BIGINT UNSIGNED NOT NULL, uid VARCHAR(70) $id NOT NULL, code CHAR(6) $id NOT NULL, name VARCHAR(120) NOT NULL, owner VARCHAR(80) NOT NULL,
        seq BIGINT UNSIGNED NOT NULL DEFAULT 1, expires DATETIME NOT NULL, KEY k_kod (code), UNIQUE KEY u_tahta (user_id, uid)) $t");
    $db->exec("CREATE TABLE IF NOT EXISTS btt_live_parts (live_id BIGINT UNSIGNED NOT NULL, k VARCHAR(70) $id NOT NULL, v MEDIUMTEXT NULL, seq BIGINT UNSIGNED NOT NULL, cid CHAR(12) $id NOT NULL, PRIMARY KEY (live_id, k), KEY k_seq (live_id, seq)) $t");
    $db->exec("CREATE TABLE IF NOT EXISTS btt_live_users (live_id BIGINT UNSIGNED NOT NULL, cid CHAR(12) $id NOT NULL, user_id BIGINT UNSIGNED NOT NULL, name VARCHAR(80) NOT NULL, sel VARCHAR(400) $id NOT NULL DEFAULT '', seen DATETIME NOT NULL, PRIMARY KEY (live_id, cid), KEY k_uye (user_id)) $t");
    $db->exec("CREATE TABLE IF NOT EXISTS btt_meta (k VARCHAR(20) $id NOT NULL PRIMARY KEY, v TEXT NOT NULL) $t");      // en son kurulur: varsa öbürleri de vardır
    Btt::q('INSERT IGNORE INTO btt_meta (k, v) VALUES (?, ?)', ['ekip', '1']);
}
/** Süresi geçenleri siler. Ayrı zamanlanmış görev gerekmez: hoca ödev açınca ya da canlı tahta başlayınca çalışır. */
function btt_ekip_temizle(): void
{
    $eski = sonra(-86400 * BTT_ODEV_GUN);
    Btt::q('DELETE p FROM btt_task_people p JOIN btt_tasks t ON t.id = p.task_id WHERE t.created < ?', [$eski]);
    Btt::q('DELETE FROM btt_tasks WHERE created < ?', [$eski]);
    // Uzun süredir ödev verilmeyen grubun bağlantısı ve oyuncu adları da kalmaz.
    foreach (Btt::q('SELECT g.id FROM btt_groups g WHERE g.updated < ? AND NOT EXISTS (SELECT 1 FROM btt_tasks t WHERE t.group_id = g.id) LIMIT 50', [sonra(-86400 * 120)])->fetchAll(PDO::FETCH_COLUMN) as $g) btt_grup_sil((int) $g);
    foreach (Btt::q('SELECT id FROM btt_live WHERE expires < ? LIMIT 50', [simdi()])->fetchAll(PDO::FETCH_COLUMN) as $l) btt_canli_sil((int) $l);
}
function btt_grup_sil(int $id): void
{
    Btt::q('DELETE p FROM btt_task_people p JOIN btt_tasks t ON t.id = p.task_id WHERE t.group_id = ?', [$id]);
    foreach (['btt_tasks', 'btt_devices'] as $t) Btt::q("DELETE FROM $t WHERE group_id = ?", [$id]);
    Btt::q('DELETE FROM btt_groups WHERE id = ?', [$id]);
}
function btt_canli_sil(int $id): void
{
    foreach (['btt_live_parts', 'btt_live_users'] as $t) Btt::q("DELETE FROM $t WHERE live_id = ?", [$id]);
    Btt::q('DELETE FROM btt_live WHERE id = ?', [$id]);
}
/** Üyelik silinince: hocanın bütün ödevleri, bağlantıları ve canlı tahtaları gider. */
function btt_ekip_sil(int $uyeId): void
{
    btt_ekip_kur();
    Btt::islem(function () use ($uyeId) {
        foreach (Btt::q('SELECT id FROM btt_groups WHERE user_id = ? FOR UPDATE', [$uyeId])->fetchAll(PDO::FETCH_COLUMN) as $g) btt_grup_sil((int) $g);
        foreach (Btt::q('SELECT id FROM btt_live WHERE user_id = ? FOR UPDATE', [$uyeId])->fetchAll(PDO::FETCH_COLUMN) as $l) btt_canli_sil((int) $l);
        Btt::q('DELETE FROM btt_live_users WHERE user_id = ?', [$uyeId]);
    });
}

// ---------- Ortak ----------
function btt_metin(mixed $v, int $en): string { return is_string($v) || is_int($v) ? mb_substr(trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', (string) $v) ?? ''), 0, $en) : ''; }
/** İstemciden gelen kimlik: harf, rakam, tire, alt çizgi. */
function btt_kimlik(mixed $v, int $en = 40): string { $v = is_int($v) ? (string) $v : $v; if (!is_string($v) || !preg_match('/^[A-Za-z0-9_-]{1,' . $en . '}$/D', $v)) throw new Hata('hata.govde'); return $v; }
function btt_json(mixed $v): string { return (string) json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION); }
function btt_ekip_uye(bool $yazar = true): array { $u = giris_sart(); if (!Btt::var()) throw new Hata('hata.btt_yok', 503); btt_ekip_kur(); if ($yazar) btt_yazabilir($u); return $u; }

/** Sorular: bilinen alanlar, sınırlı uzunluk. Doğru yanıt (a ya da at) yalnız sunucuda durur. */
function btt_sorular(mixed $l): array
{
    if (!is_array($l) || !array_is_list($l) || count($l) > 10) throw new Hata('hata.govde');
    $o = [];
    foreach ($l as $q) {
        if (!is_array($q)) throw new Hata('hata.govde');
        $x = ['id' => btt_kimlik($q['id'] ?? null), 'k' => max(0, min(200, (int) ($q['k'] ?? 0))), 't' => ($q['t'] ?? '') === 'spot' ? 'spot' : 'mc', 'q' => btt_metin($q['q'] ?? '', 160)];
        if ($x['q'] === '') throw new Hata('hata.govde');
        if ($x['t'] === 'spot') {
            $at = $q['at'] ?? null;
            if (!is_array($at) || !is_numeric($at[0] ?? null) || !is_numeric($at[1] ?? null)) throw new Hata('hata.govde');
            $x += ['at' => [round((float) $at[0], 1), round((float) $at[1], 1)], 'r' => max(1.0, min(20.0, (float) ($q['r'] ?? 6)))];
        } else {
            $s = is_array($q['o'] ?? null) ? array_values(array_map(fn($v) => btt_metin($v, 60), $q['o'])) : []; $a = (int) ($q['a'] ?? 0);
            if (count($s) < 2 || count($s) > 4 || in_array('', $s, true) || !isset($s[$a])) throw new Hata('hata.govde');
            $x += ['o' => $s, 'a' => $a];
        }
        $o[] = $x;
    }
    if (count(array_unique(array_column($o, 'id'))) !== count($o)) throw new Hata('hata.govde');
    return $o;
}
function btt_kisiler(mixed $l): array
{
    if (!is_array($l) || !array_is_list($l) || !$l || count($l) > 80) throw new Hata('hata.btt_oyuncu_yok');
    $o = [];
    foreach ($l as $p) { $ad = btt_metin(is_array($p) ? $p['name'] ?? '' : '', 60); if ($ad === '') throw new Hata('hata.govde'); $o[btt_kimlik($p['id'] ?? null)] = $ad; }
    return $o;
}
function btt_baglanti(): string
{
    $https = ($_SERVER['HTTPS'] ?? '') !== '' && $_SERVER['HTTPS'] !== 'off' || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
    return (Wf::$ayar['btt_izle'] ?? ($https ? 'https' : 'http') . '://' . preg_replace('/[^A-Za-z0-9.:-]/', '', (string) ($_SERVER['HTTP_HOST'] ?? 'localhost')) . '/izle/') . '?g=';
}

// ---------- Ödev: hoca ----------
function btt_odevler(array $u, ?string $gid = null): array
{
    $g = Btt::q('SELECT id, gid, token, name FROM btt_groups WHERE user_id = ? AND mark = ?' . ($gid !== null ? ' AND gid = ?' : '') . ' ORDER BY name', array_merge([$u['id'], btt_iz($u)], $gid !== null ? [$gid] : []))->fetchAll();
    if (!$g) return ['groups' => [], 'tasks' => []];
    $ids = array_column($g, 'gid', 'id'); $in = implode(',', array_map('intval', array_keys($ids)));
    $t = Btt::q("SELECT id, group_id, uid, name, note, quiz, due, closed, created FROM btt_tasks WHERE group_id IN ($in) AND created > ? ORDER BY id DESC LIMIT 200", [sonra(-86400 * BTT_ODEV_GUN)])->fetchAll();
    $kisi = [];
    if ($t) foreach (Btt::q('SELECT task_id, pid, name, opened, watched, answers FROM btt_task_people WHERE task_id IN (' . implode(',', array_map(fn($x) => (int) $x['id'], $t)) . ')')->fetchAll() as $p) {
        $a = json_decode($p['answers'], true) ?: [];
        $kisi[$p['task_id']][] = ['id' => $p['pid'], 'name' => $p['name'], 'opened' => (bool) $p['opened'], 'watched' => (bool) $p['watched'], 'answers' => (object) array_map(fn($x) => ['ok' => (bool) $x['ok']], $a)];
    }
    return ['groups' => array_map(fn($x) => ['gid' => $x['gid'], 'name' => $x['name'], 'url' => btt_baglanti() . $x['token']], $g),
        'tasks' => array_map(fn($x) => ['id' => (int) $x['id'], 'gid' => $ids[$x['group_id']], 'uid' => $x['uid'], 'name' => $x['name'], 'note' => $x['note'], 'due' => ms($x['due']), 'closed' => (bool) $x['closed'], 'created' => ms($x['created']),
            'quiz' => array_map(fn($q) => ['id' => $q['id'], 'q' => $q['q']], json_decode($x['quiz'], true) ?: []), 'people' => $kisi[$x['id']] ?? []], $t)];
}
function uc_btt_odevler(): never { yanit(btt_odevler(btt_ekip_uye(false))); }

/** Ödev açar. Hoca, oyuncuların velilerinden izin aldığını uygulamada onaylar (consent); onaysız yazılmaz. */
function uc_btt_odev_ac(): never
{
    $u = btt_ekip_uye(); $g = btt_govde();
    if (empty($g['consent'])) throw new Hata('hata.btt_veli', 403);
    hiz('btt-odev:' . $u['id'], 40, 60);
    $gid = btt_kimlik($g['group']['id'] ?? null); $grup = btt_metin($g['group']['name'] ?? '', 80); $kisiler = btt_kisiler($g['people'] ?? null); $quiz = btt_sorular($g['quiz'] ?? []);
    $kadro = btt_kisiler($g['roster'] ?? $g['people']) + $kisiler;
    $tahta = $g['board'] ?? null; $uid = btt_kimlik($g['uid'] ?? null, 70); $ad = btt_metin($g['name'] ?? '', 120); $not = btt_metin($g['note'] ?? '', 300);
    if (!is_array($tahta) || !is_array($tahta['items'] ?? null) || $grup === '' || $ad === '') throw new Hata('hata.govde');
    // Doğru yanıtlar, ses ve fotoğraf kimlikleri oyuncunun telefonuna gitmez; uygulama unutsa da burada ayıklanır.
    unset($tahta['quiz'], $tahta['voice'], $tahta['notes']);
    foreach ($tahta['items'] as &$i) if (is_array($i)) unset($i['photo'], $i['pid']);
    unset($i);
    $tahta = btt_json($tahta);
    if (strlen($tahta) > BTT_ODEV_EN) throw new Hata('hata.btt_odev_buyuk', 413);
    $renk = is_string($g['club']['color'] ?? null) && preg_match('/^#[0-9A-Fa-f]{6}$/D', $g['club']['color']) ? $g['club']['color'] : '#0F1728';
    $logo = $g['club']['logo'] ?? null; if (!is_string($logo) || strlen($logo) > 200000 || !preg_match('#^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$#D', $logo)) $logo = null;
    $gun = (int) ($g['days'] ?? 7); $bitis = $gun > 0 ? sonra(86400 * min($gun, BTT_ODEV_GUN)) : null;
    btt_ekip_temizle();
    [$id, $grupId] = Btt::islem(function () use ($u, $g, $gid, $grup, $kisiler, $kadro, $quiz, $tahta, $uid, $ad, $not, $renk, $logo, $bitis) {
        $r = Btt::q('SELECT id, mark FROM btt_groups WHERE user_id = ? AND gid = ? FOR UPDATE', [$u['id'], $gid])->fetch();
        if ($r && !hash_equals($r['mark'], btt_iz($u))) { btt_grup_sil((int) $r['id']); $r = false; }
        $deger = [$grup, btt_metin($g['club']['name'] ?? '', 80), $renk, $logo, btt_metin($g['coach'] ?? '', 80), btt_json((object) $kadro), simdi()];
        if ($r) { $k = (int) $r['id']; Btt::q('UPDATE btt_groups SET name = ?, club = ?, color = ?, logo = ?, coach = ?, people = ?, updated = ? WHERE id = ?', [...$deger, $k]); }
        else { Btt::q('INSERT INTO btt_groups (name, club, color, logo, coach, people, updated, user_id, mark, gid, token) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [...$deger, $u['id'], btt_iz($u), $gid, bin2hex(random_bytes(16))]); $k = (int) Btt::db()->lastInsertId(); }
        if ((int) Btt::q('SELECT COUNT(*) FROM btt_tasks t JOIN btt_groups b ON b.id = t.group_id WHERE b.user_id = ?', [$u['id']])->fetchColumn() >= BTT_ODEV_ACIK) throw new Hata('hata.btt_odev_cok', 409);
        Btt::q('INSERT INTO btt_tasks (group_id, uid, name, note, board, quiz, due, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [$k, $uid, $ad, $not, $tahta, btt_json($quiz), $bitis, simdi()]);
        $t = (int) Btt::db()->lastInsertId();
        foreach ($kisiler as $pid => $n) Btt::q('INSERT INTO btt_task_people (task_id, pid, name, answers) VALUES (?, ?, ?, ?)', [$t, (string) $pid, $n, '{}']);
        return [$t, $k];
    });
    $giden = empty($g['notify']) ? 0 : btt_bildir($grupId, array_map('strval', array_keys($kisiler)));
    yanit(['id' => $id, 'notified' => $giden] + btt_odevler($u), 201);
}
function btt_odev_bul(array $u, int $id): array
{
    $t = Btt::q('SELECT t.* FROM btt_tasks t JOIN btt_groups g ON g.id = t.group_id WHERE t.id = ? AND g.user_id = ? AND g.mark = ?', [$id, $u['id'], btt_iz($u)])->fetch();
    if (!$t) throw new Hata('hata.btt_odev_yok', 404);
    return $t;
}
function uc_btt_odev_kapat(int $id): never { $u = btt_ekip_uye(false); btt_odev_bul($u, $id); Btt::q('UPDATE btt_tasks SET closed = COALESCE(closed, ?) WHERE id = ?', [simdi(), $id]); yanit(btt_odevler($u)); }
function uc_btt_odev_sil(int $id): never
{
    $u = btt_ekip_uye(false); btt_odev_bul($u, $id);
    Btt::islem(function () use ($id) { Btt::q('DELETE FROM btt_task_people WHERE task_id = ?', [$id]); Btt::q('DELETE FROM btt_tasks WHERE id = ?', [$id]); });
    yanit(btt_odevler($u));
}
/** Bağlantı istenmeyen birinin eline geçtiyse: eskisi çalışmaz, kayıtlı telefonlar ve bildirimler silinir. */
function uc_btt_grup_yenile(string|int $gid): never
{
    $u = btt_ekip_uye(false); $g = btt_grubum($u, $gid);
    Btt::q('DELETE FROM btt_devices WHERE group_id = ?', [$g['id']]); Btt::q('UPDATE btt_groups SET token = ? WHERE id = ?', [bin2hex(random_bytes(16)), $g['id']]);
    yanit(btt_odevler($u));
}
/** Grubun bağlantısını, bütün ödevlerini ve sonuçlarını siler. */
function uc_btt_grup_sil(string|int $gid): never { $u = btt_ekip_uye(false); $g = btt_grubum($u, $gid); Btt::islem(fn() => btt_grup_sil((int) $g['id'])); yanit(btt_odevler($u)); }
function btt_grubum(array $u, string|int $gid): array
{
    $g = Btt::q('SELECT id FROM btt_groups WHERE user_id = ? AND gid = ? AND mark = ?', [$u['id'], (string) $gid, btt_iz($u)])->fetch();
    if (!$g) throw new Hata('hata.btt_odev_yok', 404);
    return $g;
}

// ---------- Ödev: oyuncu (üyeliksiz, bağlantıyla) ----------
function btt_izle_grup(mixed $token): array
{
    if (!Btt::var()) throw new Hata('hata.btt_baglanti', 404);
    btt_ekip_kur();
    $g = is_string($token) && preg_match('/^[a-f0-9]{32}$/D', $token) ? Btt::q('SELECT * FROM btt_groups WHERE token = ?', [$token])->fetch() : null;
    if (!$g) { hiz('btt-izle:' . ip(), 60); throw new Hata('hata.btt_baglanti', 404); }
    return $g;
}
/** Telefonun gizli anahtarı (uygulama sayfası üretir); sunucuda yalnız özeti durur. */
function btt_cihaz(mixed $d): string { if (!is_string($d) || !preg_match('/^[a-f0-9]{32}$/D', $d)) throw new Hata('hata.govde'); return hash('sha256', $d); }
function btt_dogru(array $q, mixed $v): ?bool
{
    if ($q['t'] === 'spot') return is_array($v) && is_numeric($v[0] ?? null) && is_numeric($v[1] ?? null) ? hypot($v[0] - $q['at'][0], $v[1] - $q['at'][1]) <= $q['r'] : null;
    return is_int($v) && isset($q['o'][$v]) ? $v === $q['a'] : null;
}
/** Oyuncunun yanıtları. Doğrusu ancak yanıtlanmış soruda görünür; başka telefondan verilen yanıtın yalnız verildiği bilinir. */
function btt_yanitlar(array $quiz, array $yanit, string $dh): object
{
    $o = [];
    foreach ($quiz as $q) if ($y = $yanit[$q['id']] ?? null) $o[$q['id']] = $y['d'] === substr($dh, 0, 16) ? ['v' => $y['v'], 'ok' => $y['ok']] + ($q['t'] === 'spot' ? ['at' => $q['at'], 'r' => $q['r']] : ['a' => $q['a']]) : ['other' => true];
    return (object) $o;
}
/** Bağlantının açtığı sayfa: kulüp, kısa adlar ve (oyuncu seçilmişse) onun ödevleri. */
function uc_btt_izle(): never
{
    $g = btt_izle_grup(govde()['g'] ?? null); $d = govde(); $dh = btt_cihaz($d['d'] ?? null); $pid = is_string($d['p'] ?? null) ? $d['p'] : ''; $ad = json_decode($g['people'], true) ?: [];
    $veri = ['club' => $g['club'], 'color' => $g['color'], 'logo' => $g['logo'], 'coach' => $g['coach'], 'group' => $g['name'], 'days' => BTT_ODEV_GUN,
        'people' => array_map(fn($k, $v) => ['id' => (string) $k, 'name' => $v], array_keys($ad), $ad), 'tasks' => [], 'me' => null, 'push' => null];
    if (isset($ad[$pid])) {
        $veri['me'] = $pid; $veri['push'] = btt_vapid()['pub'] ?? null; $veri['pushOn'] = (bool) Btt::q('SELECT push FROM btt_devices WHERE group_id = ? AND pid = ? AND dh = ?', [$g['id'], $pid, $dh])->fetchColumn();
        foreach (Btt::q('SELECT t.id, t.name, t.note, t.quiz, t.due, t.created, p.watched, p.answers FROM btt_tasks t JOIN btt_task_people p ON p.task_id = t.id AND p.pid = ? WHERE t.group_id = ? AND t.closed IS NULL AND t.created > ? ORDER BY t.id DESC LIMIT 30', [$pid, $g['id'], sonra(-86400 * BTT_ODEV_GUN)])->fetchAll() as $t) {
            $q = json_decode($t['quiz'], true) ?: [];
            $veri['tasks'][] = ['id' => (int) $t['id'], 'name' => $t['name'], 'note' => $t['note'], 'due' => ms($t['due']), 'late' => $t['due'] !== null && !gelecekte($t['due']), 'created' => ms($t['created']), 'watched' => (bool) $t['watched'],
                'quiz' => array_map(fn($x) => ['id' => $x['id'], 'k' => $x['k'], 't' => $x['t'], 'q' => $x['q'], 'o' => $x['o'] ?? []], $q), 'answers' => btt_yanitlar($q, json_decode($t['answers'], true) ?: [], $dh)];
        }
    }
    yanit($veri);
}
function btt_izle_odev(array $g, int $id, string $pid, bool $kilit = false): array
{
    $t = Btt::q('SELECT t.id, t.quiz, t.due, t.board, p.answers FROM btt_tasks t JOIN btt_task_people p ON p.task_id = t.id AND p.pid = ? WHERE t.id = ? AND t.group_id = ? AND t.closed IS NULL' . ($kilit ? ' FOR UPDATE' : ''), [$pid, $id, $g['id']])->fetch();
    if (!$t) throw new Hata('hata.btt_odev_yok', 404);
    return $t;
}
/** open: tahtayı verir ve açıldığını yazar. watched: sonuna kadar izlendi. answer: her sorunun ilk yanıtı geçerlidir. */
function uc_btt_izle_yaz(int $id): never
{
    $d = govde(); $g = btt_izle_grup($d['g'] ?? null); $dh = btt_cihaz($d['d'] ?? null); $pid = btt_kimlik($d['p'] ?? null); $is = $d['action'] ?? '';
    hiz('btt-izle:' . $g['id'] . ':' . $pid, 240);
    if ($is === 'open') {
        $t = btt_izle_odev($g, $id, $pid); Btt::q('UPDATE btt_task_people SET opened = COALESCE(opened, ?) WHERE task_id = ? AND pid = ?', [simdi(), $id, $pid]);
        yanit(['board' => json_decode($t['board'])]);
    }
    if ($is === 'watched') { btt_izle_odev($g, $id, $pid); Btt::q('UPDATE btt_task_people SET opened = COALESCE(opened, ?), watched = COALESCE(watched, ?) WHERE task_id = ? AND pid = ?', [simdi(), simdi(), $id, $pid]); yanit(); }
    if ($is !== 'answer') throw new Hata('hata.govde');
    yanit(['answers' => Btt::islem(function () use ($g, $id, $pid, $d, $dh) {
        $t = btt_izle_odev($g, $id, $pid, true); $quiz = json_decode($t['quiz'], true) ?: []; $y = json_decode($t['answers'], true) ?: []; $q = null;
        foreach ($quiz as $x) if ($x['id'] === ($d['q'] ?? null)) $q = $x;
        $ok = $q ? btt_dogru($q, $d['v'] ?? null) : null;
        if ($ok === null) throw new Hata('hata.govde');
        if (!isset($y[$q['id']])) {
            if ($t['due'] !== null && !gelecekte($t['due'])) throw new Hata('hata.btt_odev_bitti', 409);
            $v = $q['t'] === 'spot' ? [round((float) $d['v'][0], 1), round((float) $d['v'][1], 1)] : $d['v'];
            $y[$q['id']] = ['v' => $v, 'ok' => $ok, 'd' => substr($dh, 0, 16)];
            Btt::q('UPDATE btt_task_people SET answers = ? WHERE task_id = ? AND pid = ?', [btt_json($y), $id, $pid]);
        }
        return btt_yanitlar($quiz, $y, $dh);
    })]);
}
/** Bildirimi açar (sub: tarayıcının verdiği adres) ya da kapatır (sub boş). */
function uc_btt_izle_bildirim(): never
{
    $d = govde(); $g = btt_izle_grup($d['g'] ?? null); $dh = btt_cihaz($d['d'] ?? null); $pid = btt_kimlik($d['p'] ?? null); $s = $d['sub'] ?? null;
    if (!isset((json_decode($g['people'], true) ?: [])[$pid])) throw new Hata('hata.govde');
    hiz('btt-izle:' . $g['id'] . ':' . $pid, 240);
    if ($s === null) { Btt::q('DELETE FROM btt_devices WHERE group_id = ? AND pid = ? AND dh = ?', [$g['id'], $pid, $dh]); yanit(['pushOn' => false]); }
    if (!is_string($s) || !btt_push_adresi($s)) throw new Hata('hata.btt_bildirim');
    Btt::q('INSERT INTO btt_devices (group_id, pid, dh, push, seen) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE push = VALUES(push), seen = VALUES(seen)', [$g['id'], $pid, $dh, $s, simdi()]);
    $l = Btt::q('SELECT dh FROM btt_devices WHERE group_id = ? AND pid = ? ORDER BY seen DESC', [$g['id'], $pid])->fetchAll(PDO::FETCH_COLUMN);
    foreach (array_slice($l, BTT_CIHAZ_EN) as $x) if ($x !== $dh) Btt::q('DELETE FROM btt_devices WHERE group_id = ? AND pid = ? AND dh = ?', [$g['id'], $pid, $x]);
    yanit(['pushOn' => true]);
}

// ---------- Bildirim (Web Push, VAPID). Ücretli servis yoktur; içerik gönderilmez, telefon yalnız "yeni ödev" uyarısı gösterir. ----------
/** Yalnız bilinen bildirim sunucuları: hocanın ödevi sunucuyu başka bir adrese istek atmaya zorlayamaz. */
function btt_push_adresi(string $s): bool
{
    if (strlen($s) > 700 || !preg_match('#^[\x21-\x7E]+$#D', $s)) return false;
    $t = Wf::$ayar['btt_push_test'] ?? null;      // yalnız testte
    if (is_string($t) && $t !== '' && str_starts_with($s, $t)) return true;
    $p = parse_url($s); $h = strtolower((string) ($p['host'] ?? ''));
    return ($p['scheme'] ?? '') === 'https' && !isset($p['port']) && !isset($p['user']) && preg_match('/^(fcm\.googleapis\.com|([a-z0-9-]+\.)+push\.services\.mozilla\.com|([a-z0-9-]+\.)+notify\.windows\.com|([a-z0-9-]+\.)*push\.apple\.com)$/D', $h) === 1;
}
function btt_b64(string $s): string { return rtrim(strtr(base64_encode($s), '+/', '-_'), '='); }
/** Sunucunun bildirim anahtarı: ilk gerektiğinde üretilir, veritabanında durur. Üretilemezse bildirim düğmesi görünmez. */
function btt_vapid(): ?array
{
    static $v = null;
    if ($v !== null) return $v ?: null;
    $r = Btt::q('SELECT v FROM btt_meta WHERE k = ?', ['vapid'])->fetchColumn();
    if (!$r) {
        try {
            $k = openssl_pkey_new(['private_key_type' => OPENSSL_KEYTYPE_EC, 'curve_name' => 'prime256v1']); $pem = '';
            if (!$k || !openssl_pkey_export($k, $pem)) throw new RuntimeException((string) openssl_error_string());
            $e = openssl_pkey_get_details($k)['ec'];
            Btt::q('INSERT IGNORE INTO btt_meta (k, v) VALUES (?, ?)', ['vapid', btt_json(['pem' => $pem, 'pub' => btt_b64("\x04" . str_pad($e['x'], 32, "\0", STR_PAD_LEFT) . str_pad($e['y'], 32, "\0", STR_PAD_LEFT))])]);
            $r = Btt::q('SELECT v FROM btt_meta WHERE k = ?', ['vapid'])->fetchColumn();
        } catch (Throwable $e) { gunluk('bildirim anahtarı: ' . $e->getMessage()); $v = []; return null; }
    }
    return $v = json_decode((string) $r, true) ?: [];
}
/** ES256 imzalı kimlik. OpenSSL imzayı DER verir; başlıkta r ve s yan yana 64 bayt olmalıdır. */
function btt_vapid_baslik(array $v, string $adres): string
{
    $p = parse_url($adres); $kim = Wf::$ayar['posta']['gonderen'] ?? '';
    $m = btt_b64('{"typ":"JWT","alg":"ES256"}') . '.' . btt_b64(btt_json(['aud' => $p['scheme'] . '://' . $p['host'] . (isset($p['port']) ? ':' . $p['port'] : ''), 'exp' => time() + 43200, 'sub' => $kim ? 'mailto:' . $kim : 'https://webfabrik.com.tr']));
    if (!openssl_sign($m, $der, $v['pem'], OPENSSL_ALGO_SHA256)) throw new RuntimeException('imza');
    $i = 2; $ham = '';
    foreach ([0, 1] as $_) { $n = ord($der[$i + 1]); $ham .= str_pad(ltrim(substr($der, $i + 2, $n), "\0"), 32, "\0", STR_PAD_LEFT); $i += 2 + $n; }
    return 'vapid t=' . $m . '.' . btt_b64($ham) . ', k=' . $v['pub'];
}
/** Seçilen oyuncuların bildirimi açık telefonlarına haber verir. Dönen: haber giden oyuncu sayısı. */
function btt_bildir(int $grupId, array $pidler): int
{
    try {
        $l = array_filter(Btt::q('SELECT pid, push FROM btt_devices WHERE group_id = ? AND push IS NOT NULL', [$grupId])->fetchAll(), fn($x) => in_array((string) $x['pid'], $pidler, true) && btt_push_adresi($x['push']));
        if (!$l || !function_exists('curl_multi_init') || !($v = btt_vapid())) return 0;
        $m = curl_multi_init(); $c = []; $oldu = [];
        foreach (array_unique(array_column($l, 'push')) as $a) {
            $h = curl_init($a);
            curl_setopt_array($h, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => '', CURLOPT_HTTPHEADER => ['TTL: 172800', 'Urgency: normal', 'Topic: odev', 'Authorization: ' . btt_vapid_baslik($v, $a)], CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_TIMEOUT => 8, CURLOPT_FOLLOWLOCATION => false]);
            curl_multi_add_handle($m, $h); $c[$a] = $h;
        }
        do { $s = curl_multi_exec($m, $acik); if ($acik) curl_multi_select($m, 0.5); } while ($acik && $s === CURLM_OK);
        foreach ($c as $a => $h) {
            $k = (int) curl_getinfo($h, CURLINFO_RESPONSE_CODE); curl_multi_remove_handle($m, $h);
            if ($k >= 200 && $k < 300) $oldu[$a] = true;
            elseif ($k === 404 || $k === 410) Btt::q('DELETE FROM btt_devices WHERE group_id = ? AND push = ?', [$grupId, $a]);      // telefon bildirimi kapatmış
            else gunluk('bildirim: ' . parse_url($a, PHP_URL_HOST) . ' ' . $k);
        }
        return count(array_unique(array_column(array_filter($l, fn($x) => isset($oldu[$x['push']])), 'pid')));
    } catch (Throwable $e) { gunluk('bildirim: ' . $e->getMessage()); return 0; }      // ödev açıldı; bildirim gidemese de iş yarıda kalmaz
}

// ---------- Canlı ortak tahta ----------
function btt_canli_parca(mixed $l): array
{
    if (!is_array($l) || !array_is_list($l) || count($l) > BTT_CANLI_PARCA) throw new Hata('hata.govde');
    $o = []; $top = 0;
    foreach ($l as $x) {
        if (!is_array($x) || !is_string($x[0] ?? null) || !preg_match('/^(i:[A-Za-z0-9_-]{1,60}|f:[A-Za-z0-9]{1,20})$/D', $x[0])) throw new Hata('hata.govde');
        $v = isset($x[1]) ? btt_json($x[1]) : null; $top += strlen((string) $v);
        if ($top > 1500000) throw new Hata('hata.btt_canli_buyuk', 413);
        $o[$x[0]] = $v;
    }
    return $o;
}
function btt_canli_yaz(int $id, array $l, int $seq, string $cid): void
{
    foreach ($l as $k => $v) Btt::q('INSERT INTO btt_live_parts (live_id, k, v, seq, cid) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE v = VALUES(v), seq = VALUES(seq), cid = VALUES(cid)', [$id, $k, $v, $seq, $cid]);
}
function btt_canli_burada(array $r, array $u, string $cid, string $sec = ''): void
{
    Btt::q('INSERT INTO btt_live_users (live_id, cid, user_id, name, sel, seen) VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE sel = VALUES(sel), seen = VALUES(seen)', [$r['id'], $cid, $u['id'], btt_canli_ad($u), $sec, simdi()]);
}
function btt_canli_ad(array $u): string { return trim((string) $u['name']) !== '' ? mb_substr(trim((string) $u['name']), 0, 80) : Wf::metin('btt.hoca'); }
/** Başka telefonda değişen parçalar ve şu an tahtada olanlar. JSON'a dokunmadan döner: boş nesne ve ondalıklar olduğu gibi kalır. */
function btt_canli_durum(array $r, string $cid, int $since, bool $hepsi): array
{
    $p = Btt::q('SELECT k, v FROM btt_live_parts WHERE live_id = ? AND seq > ?' . ($hepsi ? '' : ' AND cid <> ?') . ' ORDER BY seq, k', $hepsi ? [$r['id'], $since] : [$r['id'], $since, $cid])->fetchAll();
    $k = Btt::q('SELECT cid, name, sel FROM btt_live_users WHERE live_id = ? AND cid <> ? AND seen > ? ORDER BY name', [$r['id'], $cid, sonra(-14)])->fetchAll();
    return ['live' => (int) $r['id'], 'seq' => (int) $r['seq'], 'ops' => array_map(fn($x) => [$x['k'], $x['v'] === null ? null : json_decode($x['v'])], $p), 'who' => array_map(fn($x) => ['id' => $x['cid'], 'name' => $x['name'], 'sel' => $x['sel'] === '' ? [] : explode(',', $x['sel'])], $k)];
}
/** Süren oturum; yalnız sahibi ya da kodla katılmış üye. */
function btt_canli_satir(int $id, array $u, bool $kilit = false): ?array
{
    $r = Btt::q('SELECT * FROM btt_live WHERE id = ? AND expires > ?' . ($kilit ? ' FOR UPDATE' : ''), [$id, simdi()])->fetch();
    if (!$r || (int) $r['user_id'] === (int) $u['id']) return $r ?: null;
    return Btt::q('SELECT 1 FROM btt_live_users WHERE live_id = ? AND user_id = ? LIMIT 1', [$id, $u['id']])->fetchColumn() ? $r : null;
}
function uc_btt_canli(string $is): never
{
    // Açmak için deneme ya da lisans gerekir; katılan hoca kendi e-postası doğrulanmış üyeliğiyle girer.
    $u = btt_ekip_uye($is === 'start'); $g = btt_govde(); $cid = $g['cid'] ?? '';
    if (!is_string($cid) || !preg_match('/^[a-z0-9]{12}$/D', $cid)) throw new Hata('hata.govde');
    if ($is === 'start') {
        $uid = btt_kimlik($g['uid'] ?? null, 70); $ad = btt_metin($g['name'] ?? '', 120); $l = btt_canli_parca($g['ops'] ?? null);
        hiz('btt-canli-ac:' . $u['id'], 40, 60); btt_ekip_temizle();
        $var = Btt::q('SELECT * FROM btt_live WHERE user_id = ? AND uid = ? AND expires > ?', [$u['id'], $uid, simdi()])->fetch();
        if ($var) { btt_canli_burada($var, $u, $cid); yanit(['code' => $var['code'], 'resumed' => true] + btt_canli_durum($var, $cid, 0, true)); }
        $r = Btt::islem(function () use ($u, $uid, $ad, $l, $cid) {
            foreach (Btt::q('SELECT id FROM btt_live WHERE user_id = ? AND uid = ? FOR UPDATE', [$u['id'], $uid])->fetchAll(PDO::FETCH_COLUMN) as $eski) btt_canli_sil((int) $eski);
            do { $kod = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT); } while (Btt::q('SELECT 1 FROM btt_live WHERE code = ? AND expires > ?', [$kod, simdi()])->fetchColumn());
            Btt::q('INSERT INTO btt_live (user_id, uid, code, name, owner, seq, expires) VALUES (?, ?, ?, ?, ?, 1, ?)', [$u['id'], $uid, $kod, $ad, btt_canli_ad($u), sonra(3600 * BTT_CANLI_SAAT)]);
            $id = (int) Btt::db()->lastInsertId(); btt_canli_yaz($id, $l, 1, $cid);
            return Btt::q('SELECT * FROM btt_live WHERE id = ?', [$id])->fetch();
        });
        btt_canli_burada($r, $u, $cid);
        yanit(['code' => $r['code'], 'resumed' => false, 'live' => (int) $r['id'], 'seq' => 1, 'ops' => [], 'who' => []], 201);
    }
    if ($is === 'join') {
        if (!$u['email_verified']) throw new Hata('hata.btt_erisim', 403);
        hiz('btt-canli:' . $u['id'], 15); $kod = preg_replace('/\D/', '', (string) (is_string($g['code'] ?? null) ? $g['code'] : ''));
        $r = strlen($kod) === 6 ? Btt::q('SELECT * FROM btt_live WHERE code = ? AND expires > ? ORDER BY id DESC LIMIT 1', [$kod, simdi()])->fetch() : null;
        if (!$r) throw new Hata('hata.btt_kod', 404);
        if ((int) Btt::q('SELECT COUNT(*) FROM btt_live_users WHERE live_id = ? AND seen > ?', [$r['id'], sonra(-14)])->fetchColumn() >= BTT_CANLI_CIHAZ) throw new Hata('hata.btt_canli_dolu', 409);
        btt_canli_burada($r, $u, $cid);
        yanit(['name' => $r['name'], 'owner' => $r['owner']] + btt_canli_durum($r, $cid, 0, true));
    }
    $id = (int) ($g['live'] ?? 0);
    if ($is === 'sync') {
        $l = btt_canli_parca($g['ops'] ?? []); $sec = implode(',', array_slice(array_filter((array) ($g['sel'] ?? []), fn($x) => is_string($x) && preg_match('/^[A-Za-z0-9_-]{1,40}$/D', $x)), 0, 8));
        $d = Btt::islem(function () use ($id, $u, $l, $g, $cid, $sec) {
            $r = btt_canli_satir($id, $u, (bool) $l);
            if (!$r) return ['ended' => true];
            if ($l) {
                if ((int) Btt::q('SELECT COUNT(*) FROM btt_live_parts WHERE live_id = ?', [$id])->fetchColumn() + count($l) > BTT_CANLI_PARCA * 3) throw new Hata('hata.btt_canli_buyuk', 413);
                $r['seq'] = (int) $r['seq'] + 1; btt_canli_yaz($id, $l, $r['seq'], $cid); Btt::q('UPDATE btt_live SET seq = ? WHERE id = ?', [$r['seq'], $id]);
            }
            btt_canli_burada($r, $u, $cid, $sec);
            return btt_canli_durum($r, $cid, max(0, (int) ($g['since'] ?? 0)), false);
        });
        yanit($d);
    }
    // end: açan bitirirse oturum silinir; katılan yalnız kendisi çıkar.
    $r = Btt::q('SELECT user_id FROM btt_live WHERE id = ?', [$id])->fetch();
    if ($r && !empty($g['close']) && (int) $r['user_id'] === (int) $u['id']) Btt::islem(fn() => btt_canli_sil($id));
    else Btt::q('DELETE FROM btt_live_users WHERE live_id = ? AND cid = ? AND user_id = ?', [$id, $cid, $u['id']]);
    yanit(['ended' => true]);
}
