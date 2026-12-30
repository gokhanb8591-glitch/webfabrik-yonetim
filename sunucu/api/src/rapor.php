<?php
/* Günlük haber: yeni üyeler ile yeni, yenilenen, iptal edilen ve bitmek üzere olan lisanslar.
 * Yalnız bu uca açılan ayrı bir anahtarla okunur (X-WF-Rapor başlığı). Anahtar yönetici oturumu yerine geçmez, hiçbir kaydı değiştiremez;
 * e-posta ve telefon vermez. Panel > Sistem ekranından oluşturulur, bir kez gösterilir, sunucuda yalnız özeti durur. */
declare(strict_types=1);

const RAPOR_YAKIN_GUN = 7;                          // bu kadar gün içinde biten lisans "bitmek üzere" sayılır
const RAPOR_EN_GUN = 31;                            // geriye dönük en uzun aralık
const RAPOR_TURLERI = ['play' => 'started', 'grant' => 'started', 'renew' => 'renewed', 'extend' => 'renewed', 'cancel' => 'cancelled', 'revoke' => 'cancelled', 'payfail' => 'paymentProblem'];

function rapor_kur(): void
{
    Wf::db()->exec('CREATE TABLE IF NOT EXISTS report_key (id TINYINT NOT NULL PRIMARY KEY, key_hash CHAR(64) NOT NULL, created DATETIME NOT NULL, seen DATETIME NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci');
}
function rapor_anahtari(): ?array { rapor_kur(); return Wf::q('SELECT * FROM report_key WHERE id = 1')->fetch() ?: null; }

// ---------- Panel (yalnız superadmin) ----------
function uc_y_rapor_anahtari(): never
{
    super_sart(); $k = rapor_anahtari();
    yanit(['on' => (bool) $k, 'at' => ms($k['created'] ?? null), 'seen' => ms($k['seen'] ?? null)]);
}
/** Yeni anahtar verir; eskisi hemen geçersiz olur. */
function uc_y_rapor_anahtari_ac(): never
{
    super_sart(); rapor_kur(); $a = 'wfr_' . bin2hex(random_bytes(32));
    Wf::q('REPLACE INTO report_key (id, key_hash, created, seen) VALUES (1, ?, ?, NULL)', [hash('sha256', $a), simdi()]);
    iz('report.key');
    yanit(['key' => $a], 201);
}
function uc_y_rapor_anahtari_kapat(): never
{
    super_sart(); rapor_kur(); Wf::q('DELETE FROM report_key'); iz('report.off');
    yanit();
}

// ---------- Rapor ----------
/** Uygulamayı açmayan üyenin yenilemesi ve iptali de görünsün: bir süredir bakılmayan abonelikler Google'dan okunur (uygulama açılışındaki işin aynısı).
 * @return array{linked:bool,unchecked:int} unchecked: bu turda bakılamayan abonelik */
function rapor_play_tazele(): array
{
    if (!is_file(play_anahtar_yolu())) return ['linked' => false, 'unchecked' => 0];
    $basla = time();
    $kosul = "FROM play_purchases s JOIN users u ON u.id = s.user_id WHERE s.state NOT IN ('EXPIRED', 'REPLACED', 'PENDING_PURCHASE_CANCELED') AND s.checked < ?"; $sinir = sonra(-20 * 3600);
    foreach (Wf::q("SELECT s.user_id, s.app_id, MIN(s.checked) AS c $kosul GROUP BY s.user_id, s.app_id ORDER BY c LIMIT 200", [$sinir])->fetchAll() as $x) {
        if (time() - $basla > 20) break;
        play_tazele(uye_bul((int) $x['user_id']), Wf::q('SELECT * FROM apps WHERE id = ?', [$x['app_id']])->fetch(), 20 * 3600);
    }
    return ['linked' => true, 'unchecked' => (int) Wf::q("SELECT COUNT(*) $kosul", [$sinir])->fetchColumn()];
}
/** Ad yazılmamışsa e-postanın yalnız baş harfleri: "go***@ornek.com" */
function rapor_adi(array $u): string
{
    if (trim((string) $u['name']) !== '') return $u['name'];
    [$a, $b] = explode('@', $u['email'], 2) + ['', ''];
    return mb_substr($a, 0, 2) . '***@' . $b;
}
function rapor_satiri(array $r): array
{
    return ['name' => rapor_adi($r), 'club' => $r['club'], 'app' => $r['app_name'], 'test' => (bool) $r['test']];
}
/** ?since= (ms): önceki yanıttaki until. Verilmezse son 24 saat. Aralık [since, until). */
function uc_rapor(): never
{
    hiz('rapor:' . ip(), 30);
    $v = $_SERVER['HTTP_X_WF_RAPOR'] ?? ''; $k = rapor_anahtari();
    if (!$k || !is_string($v) || !hash_equals($k['key_hash'], hash('sha256', $v))) throw new Hata('hata.rapor_anahtari', 401);
    Wf::q('UPDATE report_key SET seen = ? WHERE id = 1', [simdi()]);
    yonetim_kur(); $play = rapor_play_tazele();
    $son = time(); $since = sorgu('since'); $bas = ctype_digit($since) ? intdiv((int) $since, 1000) : $son - 86400;
    $bas = min($son, max($bas, $son - RAPOR_EN_GUN * 86400)); $t0 = gmdate('Y-m-d H:i:s', $bas); $t1 = gmdate('Y-m-d H:i:s', $son);
    $kisi = 'u.id AS uid, u.name, u.email, u.club, ' . TEST_SQL . ' AS test';

    $uyeler = array_map(fn($u) => ['name' => rapor_adi($u), 'club' => $u['club'], 'city' => $u['city'], 'at' => ms($u['created']), 'verified' => (bool) $u['email_verified'], 'test' => (bool) $u['test'],
        'apps' => Wf::q('SELECT p.name FROM access a JOIN apps p ON p.id = a.app_id WHERE a.user_id = ? ORDER BY p.name', [$u['uid']])->fetchAll(PDO::FETCH_COLUMN)],
        Wf::q("SELECT $kisi, u.city, u.created, u.email_verified FROM users u WHERE u.created >= ? AND u.created < ? ORDER BY u.created", [$t0, $t1])->fetchAll());

    $lis = ['started' => [], 'renewed' => [], 'cancelled' => [], 'paymentProblem' => [], 'ended' => [], 'expiring' => []]; $gor = [];
    $tur = "'" . implode("', '", array_keys(RAPOR_TURLERI)) . "'";
    foreach (Wf::q("SELECT e.kind, e.at, e.note, e.app_id, a.lic_end, a.plan, $kisi, p.name AS app_name FROM events e JOIN users u ON u.id = e.user_id JOIN apps p ON p.id = e.app_id LEFT JOIN " . ERISIM_SQL . " a ON a.user_id = e.user_id AND a.app_id = e.app_id
        WHERE e.kind IN ($tur) AND e.at >= ? AND e.at < ? ORDER BY e.id DESC", [$t0, $t1])->fetchAll() as $r) {
        $x = $r['uid'] . '-' . $r['app_id'] . '-' . $r['kind'];
        if (isset($gor[$x])) continue;              // aynı üyenin aynı hareketi bir kez yazılır; en yenisi
        $gor[$x] = 1;
        $lis[RAPOR_TURLERI[$r['kind']]][] = rapor_satiri($r) + ['at' => ms($r['at']), 'via' => in_array($r['kind'], ['grant', 'extend', 'revoke'], true) ? 'panel' : 'play', 'plan' => $r['plan'], 'end' => $r['plan'] === 'life' ? null : ms($r['lic_end']), 'note' => $r['note']];
    }
    // Kendiliğinden yenilenecek Play aboneliği "bitmek üzere" sayılmaz; iptal edilmiş olan sayılır.
    $surer = "a.source = 'play' AND EXISTS (SELECT 1 FROM play_purchases s WHERE s.user_id = a.user_id AND s.app_id = a.app_id AND s.state = 'ACTIVE' AND s.expiry >= a.lic_end)";
    $sec = fn(string $kosul, array $p) => Wf::q("SELECT a.app_id, a.lic_end, a.plan, a.source, $kisi, p.name AS app_name FROM " . ERISIM_SQL . " a JOIN users u ON u.id = a.user_id JOIN apps p ON p.id = a.app_id WHERE u.blocked = 0 AND $kosul ORDER BY a.lic_end", $p)->fetchAll();
    $satir = fn($r) => rapor_satiri($r) + ['via' => $r['source'] === 'play' ? 'play' : 'panel', 'plan' => $r['plan'], 'end' => ms($r['lic_end'])];
    $lis['expiring'] = array_map($satir, $sec("a.lic_end > ? AND a.lic_end <= ? AND NOT ($surer)", [$t1, gmdate('Y-m-d H:i:s', $son + RAPOR_YAKIN_GUN * 86400)]));
    foreach ($sec("a.lic_end >= ? AND a.lic_end <= ? AND NOT ($surer)", [$t0, $t1]) as $r) if (!isset($gor[$r['uid'] . '-' . $r['app_id'] . '-revoke'])) $lis['ended'][] = $satir($r);

    $say = Wf::q('SELECT COUNT(*) AS n, COALESCE(SUM(' . TEST_SQL . '), 0) AS t FROM users u')->fetch();
    yanit(['since' => $bas * 1000, 'until' => $son * 1000, 'members' => $uyeler, 'licences' => $lis, 'totals' => ['members' => (int) $say['n'] - (int) $say['t'], 'testMembers' => (int) $say['t'],
        'licensed' => (int) Wf::q('SELECT COUNT(*) FROM ' . ERISIM_SQL . ' a JOIN users u ON u.id = a.user_id WHERE u.blocked = 0 AND a.lic_end > ? AND NOT ' . TEST_SQL, [$t1])->fetchColumn()], 'play' => $play]);
}
