<?php
/* Web paneli: yetkiler, yöneticiler, işlem kaydı, üye ayrıntısı, lisans takibi, tahsilat, istatistik ve sistem durumu.
 * Superadmin: ayar dosyasındaki yönetici e-postaları (panelden değiştirilemez) ve panelden superadmin yapılanlar. Diğer yöneticiler yalnız seçilen yetkileri kullanır. */
declare(strict_types=1);

const YETKILER = ['uye' => 'Üyeleri görme ve düzenleme', 'uye_sil' => 'Üye hesabı silme', 'lisans' => 'Lisans ve deneme verme', 'odeme' => 'Tahsilatı görme ve girme', 'uygulama' => 'Uygulama ve fiyat düzenleme', 'site' => 'Siteyi düzenleme', 'mesaj' => 'Mesajları okuma ve yanıtlama', 'kayit' => 'İşlem kayıtlarını görme'];
const ODEME_YOLLARI = ['havale' => 'Havale / EFT', 'kart' => 'Kart', 'nakit' => 'Nakit', 'diger' => 'Diğer'];
const SAYFA_BOYU = 50;

/** Tablolar ilk ihtiyaçta kurulur; var olan veriye dokunmaz. */
function yonetim_kur(): void
{
    static $oldu = false;
    if ($oldu) return;
    $t = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'; $db = Wf::db();
    $db->exec("CREATE TABLE IF NOT EXISTS admin_roles (user_id BIGINT UNSIGNED NOT NULL PRIMARY KEY, super TINYINT NOT NULL DEFAULT 0, perms VARCHAR(500) NOT NULL DEFAULT '', created DATETIME NOT NULL, created_by BIGINT UNSIGNED NULL) $t");
    $db->exec("CREATE TABLE IF NOT EXISTS admin_log (id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, at DATETIME NOT NULL, admin_id BIGINT UNSIGNED NULL, action VARCHAR(30) NOT NULL, kind VARCHAR(15) NOT NULL DEFAULT '', target_id BIGINT UNSIGNED NULL, detail VARCHAR(300) NOT NULL DEFAULT '', KEY k_admin (admin_id, id), KEY k_target (kind, target_id)) $t");
    $db->exec("CREATE TABLE IF NOT EXISTS member_notes (user_id BIGINT UNSIGNED NOT NULL PRIMARY KEY, note TEXT NOT NULL, updated DATETIME NOT NULL) $t");
    $db->exec("CREATE TABLE IF NOT EXISTS user_flags (user_id BIGINT UNSIGNED NOT NULL PRIMARY KEY, test TINYINT NOT NULL) $t");
    $db->exec("CREATE TABLE IF NOT EXISTS payments (id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, day DATE NOT NULL, user_id BIGINT UNSIGNED NULL, app_id INT UNSIGNED NULL, plan VARCHAR(10) NULL, amount INT UNSIGNED NOT NULL, method VARCHAR(10) NOT NULL, note VARCHAR(200) NOT NULL DEFAULT '', admin_id BIGINT UNSIGNED NULL, created DATETIME NOT NULL, KEY k_day (day), KEY k_user (user_id)) $t");
    $db->exec("CREATE TABLE IF NOT EXISTS vault (version INT UNSIGNED NOT NULL PRIMARY KEY, body MEDIUMTEXT NOT NULL, at DATETIME NOT NULL, admin_id BIGINT UNSIGNED NULL) $t");
    $oldu = true;
}

// ---------- Yetki ----------
function kok_yonetici(array $u): bool { return in_array(mb_strtolower($u['email']), array_map('mb_strtolower', Wf::$ayar['yoneticiler'] ?? []), true); }
/** @return array{admin:bool,super:bool,root:bool,perms:string[]} Her istekte yeniden hesaplanır; yetki kaldırılınca hemen geçersiz olur. */
function yetkiler(array $u): array
{
    yonetim_kur();
    $kok = kok_yonetici($u); $r = Wf::q('SELECT * FROM admin_roles WHERE user_id = ?', [$u['id']])->fetch();
    $var = (bool) $u['email_verified'] && ($kok || $r); $super = $var && ($kok || $r['super']);
    return ['admin' => $var, 'super' => $super, 'root' => $kok, 'perms' => !$var ? [] : ($super ? array_keys(YETKILER) : yetki_listesi($r['perms']))];
}
function yetki_listesi(mixed $p): array { return array_values(array_intersect(array_keys(YETKILER), is_array($p) ? $p : explode(',', (string) $p))); }
function yetkili(array $ben, string $y): bool { return $ben['super'] || in_array($y, $ben['perms'], true); }
/** Yönetici hesapları üye işlemleriyle engellenemez, silinemez ve düzenlenemez. Davetli olup henüz girmemiş olanlar da korunur. */
function yonetici_degil(int $id): void
{
    if (kok_yonetici(uye_bul($id)) || Wf::q('SELECT 1 FROM admin_roles WHERE user_id = ?', [$id])->fetch()) throw new Hata('hata.uye_yonetici', 409);
}
/** Giriş yapabilen superadmin sayısı; $haric sayılmaz. */
function super_sayisi(int $haric = 0): int
{
    yonetim_kur(); $n = 0;
    foreach (Wf::q('SELECT * FROM users WHERE email_verified IS NOT NULL AND blocked = 0 AND id <> ? AND (is_admin = 1 OR id IN (SELECT user_id FROM admin_roles WHERE super = 1))', [$haric])->fetchAll() as $u) if (yetkiler($u)['super']) $n++;
    return $n;
}
/** İşlem kaydı: kim, ne zaman, ne yaptı. Üye adı yazılmaz; okunurken üye tablosundan gelir, hesap silinince kayıtta kişisel bilgi kalmaz. */
function iz(string $islem, string $tur = '', ?int $hedef = null, string $ayrinti = ''): void
{
    yonetim_kur();
    Wf::q('INSERT INTO admin_log (at, admin_id, action, kind, target_id, detail) VALUES (?, ?, ?, ?, ?, ?)', [simdi(), Wf::$uye['id'] ?? null, $islem, $tur, $hedef, mb_substr($ayrinti, 0, 300)]);
}
function sayfa_no(): int { return max(1, min(100000, (int) ($_GET['page'] ?? 1))); }
function sinir(): string { return ' LIMIT ' . SAYFA_BOYU . ' OFFSET ' . (sayfa_no() - 1) * SAYFA_BOYU; }
function sorgu(string $k, int $en = 60): string { $v = $_GET[$k] ?? ''; return is_string($v) ? mb_substr(trim($v), 0, $en) : ''; }
function benzer(string $s): string { return '%' . addcslashes($s, '\\%_') . '%'; }

// ---------- Kendi hesabım ----------
function uc_y_ben(): never
{
    $u = yonetici_sart();
    $yeni = 0; if (yetkili($u, 'mesaj')) { site_kur(); $yeni = (int) Wf::q("SELECT COUNT(*) FROM site_messages WHERE state = 'new'")->fetchColumn(); }
    yanit(['user' => uye_gorunum($u), 'super' => $u['super'], 'perms' => $u['perms'], 'allPerms' => YETKILER, 'methods' => ODEME_YOLLARI, 'unread' => $yeni, 'sessions' => oturumlar((int) $u['id'])]);
}
function oturumlar(int $id): array
{
    return array_map(fn($o) => ['id' => (int) $o['id'], 'device' => $o['device_name'], 'app' => $o['app'], 'at' => ms($o['created']), 'seen' => ms($o['last_seen']), 'this' => (int) $o['id'] === (int) (Wf::$oturum['id'] ?? 0)],
        Wf::q('SELECT * FROM sessions WHERE user_id = ? AND revoked IS NULL ORDER BY last_seen DESC LIMIT 30', [$id])->fetchAll());
}
function uc_y_sifre(): never
{
    $u = yonetici_sart(); hiz('sifre:' . $u['id'], 8);
    if (!$u['pass_hash']) throw new Hata('hata.sifresiz');
    $e = govde()['current'] ?? '';
    if (!is_string($e) || !password_verify($e, $u['pass_hash'])) throw new Hata('hata.sifre_yanlis', 403);
    Wf::q('UPDATE users SET pass_hash = ? WHERE id = ?', [password_hash(sifre_al(), PASSWORD_DEFAULT), $u['id']]);
    Wf::q("UPDATE sessions SET revoked = ?, reason = 'reset' WHERE user_id = ? AND id <> ? AND revoked IS NULL", [simdi(), $u['id'], Wf::$oturum['id']]);
    iz('me.password');
    yanit();
}
function uc_y_oturum_kapat(): never
{
    $u = yonetici_sart();
    Wf::q("UPDATE sessions SET revoked = ?, reason = 'logout' WHERE user_id = ? AND id <> ? AND revoked IS NULL", [simdi(), $u['id'], Wf::$oturum['id']]);
    iz('me.sessions');
    yanit(['sessions' => oturumlar((int) $u['id'])]);
}

// ---------- Yöneticiler (yalnız superadmin) ----------
function yonetici_gorunum(array $u): array
{
    $r = Wf::q('SELECT * FROM admin_roles WHERE user_id = ?', [$u['id']])->fetch(); $kok = kok_yonetici($u); $super = $kok || ($r && $r['super']);
    return ['id' => (int) $u['id'], 'name' => $u['name'], 'email' => $u['email'], 'super' => $super, 'root' => $kok, 'perms' => $super ? array_keys(YETKILER) : yetki_listesi($r['perms'] ?? ''), 'pending' => !$u['email_verified'], 'blocked' => (bool) $u['blocked'], 'lastLogin' => ms($u['last_login']), 'addedAt' => ms($r['created'] ?? null), 'me' => (int) $u['id'] === (int) Wf::$uye['id']];
}
function uc_y_yoneticiler(): never
{
    super_sart();
    $e = array_map('mb_strtolower', Wf::$ayar['yoneticiler'] ?? []) ?: [''];
    $l = array_map('yonetici_gorunum', Wf::q('SELECT * FROM users WHERE id IN (SELECT user_id FROM admin_roles) OR email IN (' . implode(',', array_fill(0, count($e), '?')) . ') ORDER BY id', $e)->fetchAll());
    yanit(['admins' => $l]);
}
/** @return array{int,string} superadmin mi, yetki listesi */
function rol_al(): array
{
    $g = govde(); $s = !empty($g['super']) ? 1 : 0; $p = yetki_listesi($g['perms'] ?? []);
    if (!$s && !$p) throw new Hata('hata.yetki_sec');
    return [$s, implode(',', $p)];
}
/** Şifresiz hesap açar; kişi şifresini e-postasına gelen kodla kendi belirler. */
function sifresiz_hesap(string $e, string $ad): int
{
    Wf::q('INSERT INTO users (email, name, created) VALUES (?, ?, ?)', [$e, $ad, simdi()]);
    return (int) Wf::db()->lastInsertId();
}
function uc_y_yonetici_ekle(): never
{
    $ben = super_sart(); $e = eposta_al(); $ad = alan('name', 80); [$s, $p] = rol_al();
    $u = Wf::q('SELECT * FROM users WHERE email = ?', [$e])->fetch();
    if (!$u && mb_strlen($ad) < 2) throw new Hata('hata.ad');
    if ($u && ($u['blocked'])) throw new Hata('hata.alan', 400, ['engelli üye']);
    if ($u && (kok_yonetici($u) || Wf::q('SELECT 1 FROM admin_roles WHERE user_id = ?', [$u['id']])->fetch())) throw new Hata('hata.yonetici_var', 409);
    $id = $u ? (int) $u['id'] : sifresiz_hesap($e, $ad);
    if ($u && !$u['email_verified']) {
        // Bu adresle açılıp doğrulanmamış hesap başkasının olabilir: eski şifre ve oturumlar yönetici yetkisine ulaşamasın.
        Wf::q('UPDATE users SET pass_hash = NULL WHERE id = ?', [$id]);
        Wf::q("UPDATE sessions SET revoked = ?, reason = 'reset' WHERE user_id = ? AND revoked IS NULL", [simdi(), $id]);
        Wf::q('DELETE FROM codes WHERE user_id = ?', [$id]);
    }
    Wf::q('INSERT INTO admin_roles (user_id, super, perms, created, created_by) VALUES (?, ?, ?, ?, ?)', [$id, $s, $p, simdi(), $ben['id']]);
    $u = uye_bul($id); yonetici_guncelle($u);
    iz('admin.add', 'member', $id, $s ? 'superadmin' : $p);
    $gitti = posta($e, Wf::metin('posta.yonetici.konu'), Wf::metin('posta.yonetici.govde', $u['name'] ?: $e));
    yanit(['admin' => yonetici_gorunum($u), 'mailSent' => $gitti], 201);
}
/** Yetki değişimi tek sırada yapılır: iki superadmin aynı anda birbirinin yetkisini alamaz. */
function rol_degistir(int $id, callable $f): void
{
    $ben = super_sart(); $u = uye_bul($id);
    if ($id === (int) $ben['id']) throw new Hata('hata.kendi_yetkin', 409);
    if (kok_yonetici($u)) throw new Hata('hata.kok_super', 409);
    $db = Wf::db(); $db->beginTransaction();
    try {
        Wf::q('SELECT user_id FROM admin_roles FOR UPDATE')->fetchAll();
        if (!yetkiler($ben)['super']) throw new Hata('hata.super', 403);
        if (!Wf::q('SELECT 1 FROM admin_roles WHERE user_id = ?', [$id])->fetch()) throw new Hata('hata.uye', 404);
        $f(); $db->commit();
    } catch (Throwable $h) { $db->rollBack(); throw $h; }
}
function uc_y_yonetici_guncelle(int $id): never
{
    super_sart(); [$s, $p] = rol_al();
    rol_degistir($id, fn() => Wf::q('UPDATE admin_roles SET super = ?, perms = ? WHERE user_id = ?', [$s, $p, $id]));
    iz('admin.edit', 'member', $id, $s ? 'superadmin' : $p);
    yanit(['admin' => yonetici_gorunum(uye_bul($id))]);
}
/** Yetkiyi kaldırır; kişinin üye hesabı kalır. */
function uc_y_yonetici_kaldir(int $id): never
{
    super_sart();
    rol_degistir($id, function () use ($id) { Wf::q('DELETE FROM admin_roles WHERE user_id = ?', [$id]); Wf::q('UPDATE users SET is_admin = 0 WHERE id = ?', [$id]); });
    iz('admin.remove', 'member', $id);
    yanit();
}

// ---------- Test hesapları ----------
/** Mağaza incelemesi ve denemelerden kalan hesaplar panelde gerçek üyelere karışmasın diye ayrılır (?test=0). Kural e-postaya bakar, yönetici tek tek değiştirebilir (user_flags). Hesaba ve lisansa dokunmaz. */
const TEST_SQL = "COALESCE((SELECT tf.test FROM user_flags tf WHERE tf.user_id = u.id), u.email REGEXP '@example[.](com|org|net)$' OR u.email REGEXP '(^|[._+-])test(er|user)?([0-9._+-][^@]*)?@')";
function test_gizli(): bool { yonetim_kur(); return sorgu('test') === '0'; }
function test_kosul(): string { return test_gizli() ? ' AND NOT ' . TEST_SQL : ''; }
/** @return int[] verilen üyelerden test hesabı olanlar */
function test_olanlar(array $id): array { yonetim_kur(); return $id ? array_map('intval', Wf::q('SELECT u.id FROM users u WHERE u.id IN (' . implode(',', array_map('intval', $id)) . ') AND ' . TEST_SQL)->fetchAll(PDO::FETCH_COLUMN)) : []; }
function uc_y_uye_test(int $id): never
{
    yonetici_sart('uye'); uye_bul($id); $on = !empty(govde()['on']) ? 1 : 0;
    Wf::q('INSERT INTO user_flags (user_id, test) VALUES (?, ?) ON DUPLICATE KEY UPDATE test = VALUES(test)', [$id, $on]);
    iz($on ? 'member.test' : 'member.real', 'member', $id);
    yanit(['test' => (bool) $on]);
}

// ---------- Üyeler ----------
/** Üye ve uygulama başına ayrıntı: ilk kullanım, lisansın başlangıcı, açık cihaz, uygulamadaki son giriş ve (yetki varsa) alınan ödeme. Anahtar "üye-uygulama". */
function erisim_ayrintisi(array $ciftler, bool $odeme): array
{
    if (!$ciftler) return [];
    $uye = implode(',', array_unique(array_map(fn($c) => (int) $c[0], $ciftler))); $r = [];
    foreach ($ciftler as [$u, $a]) $r["$u-$a"] = ['since' => null, 'licStart' => null, 'devices' => 0, 'lastSeen' => null] + ($odeme ? ['paid' => 0, 'paidDay' => null] : []);
    foreach (Wf::q("SELECT user_id, app_id, MIN(at) AS ilk, MAX(IF(kind IN ('grant', 'play'), at, NULL)) AS lis FROM events WHERE app_id IS NOT NULL AND user_id IN ($uye) GROUP BY user_id, app_id")->fetchAll() as $x)
        if (isset($r[$k = $x['user_id'] . '-' . $x['app_id']])) { $r[$k]['since'] = ms($x['ilk']); $r[$k]['licStart'] = ms($x['lis']); }
    foreach (Wf::q("SELECT s.user_id, p.id AS app_id, COUNT(DISTINCT IF(s.revoked IS NULL, s.device_id, NULL)) AS n, MAX(s.last_seen) AS son FROM sessions s JOIN apps p ON p.slug = s.app WHERE s.user_id IN ($uye) GROUP BY s.user_id, p.id")->fetchAll() as $x)
        if (isset($r[$k = $x['user_id'] . '-' . $x['app_id']])) { $r[$k]['devices'] = (int) $x['n']; $r[$k]['lastSeen'] = ms($x['son']); }
    if ($odeme) foreach (Wf::q("SELECT user_id, app_id, SUM(amount) AS t, MAX(day) AS g FROM payments WHERE app_id IS NOT NULL AND user_id IN ($uye) GROUP BY user_id, app_id")->fetchAll() as $x)
        if (isset($r[$k = $x['user_id'] . '-' . $x['app_id']])) { $r[$k]['paid'] = (int) $x['t']; $r[$k]['paidDay'] = $x['g']; }
    return $r;
}
/** Üye satırlarına uygulama erişimlerini tek sorguyla ekler. */
function uyeler_gorunum(array $rows): array
{
    if (!$rows) return [];
    $id = array_map(fn($u) => (int) $u['id'], $rows); $u2 = array_combine($id, $rows); $er = array_fill_keys($id, []);
    foreach (Wf::q('SELECT a.*, p.slug, p.name AS app_name FROM ' . ERISIM_SQL . ' a JOIN apps p ON p.id = a.app_id WHERE a.user_id IN (' . implode(',', $id) . ')')->fetchAll() as $e) $er[(int) $e['user_id']][] = ['appId' => (int) $e['app_id'], 'appName' => $e['app_name']] + erisim_gorunum($u2[(int) $e['user_id']], ['slug' => $e['slug']], $e) + brans_eki((int) $e['user_id'], (int) $e['app_id']);
    $test = test_olanlar($id);
    return array_map(fn($u) => uye_gorunum($u) + ['test' => in_array((int) $u['id'], $test, true), 'access' => $er[(int) $u['id']], 'lastLogin' => ms($u['last_login'])], $rows);
}
/** Arama ve durum süzgeci: [WHERE parçası, değerler]. Durum, durum_hesapla() ile aynı önceliği izler. */
function uye_suzgeci(): array
{
    $s = simdi(); $k = ['1 = 1']; $p = []; $q = sorgu('q');
    if ($q !== '') { $k[] = '(u.name LIKE ? OR u.club LIKE ? OR u.city LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)'; $p = array_fill(0, 5, benzer($q)); }
    $lis = "EXISTS (SELECT 1 FROM " . ERISIM_SQL . " x WHERE x.user_id = u.id AND x.lic_end > '$s')"; $den = "EXISTS (SELECT 1 FROM " . ERISIM_SQL . " x WHERE x.user_id = u.id AND x.trial_end > '$s')"; $var = 'EXISTS (SELECT 1 FROM ' . ERISIM_SQL . ' x WHERE x.user_id = u.id)';
    $d = ['blocked' => 'u.blocked = 1', 'licensed' => "u.blocked = 0 AND $lis", 'trial' => "u.blocked = 0 AND NOT $lis AND $den", 'expired' => "u.blocked = 0 AND NOT $lis AND NOT $den AND $var", 'none' => "u.blocked = 0 AND NOT $var", 'unverified' => 'u.email_verified IS NULL'][sorgu('state')] ?? null;
    if ($d) $k[] = $d;
    if ((int) sorgu('app')) { $k[] = 'EXISTS (SELECT 1 FROM ' . ERISIM_SQL . ' x WHERE x.user_id = u.id AND x.app_id = ?)'; $p[] = (int) sorgu('app'); }
    return [implode(' AND ', $k) . test_kosul(), $p];
}
/** Telefondaki uygulama sayfasız çağırır ve son 500 üyeyi alır; panel sayfa sayfa ister (page). */
function uc_y_uyeler(): never
{
    yonetici_sart('uye', 'lisans', 'odeme'); [$k, $p] = uye_suzgeci();
    $sira = ['name' => 'u.name, u.id', 'login' => 'u.last_login DESC, u.id DESC'][sorgu('sort')] ?? 'u.created DESC, u.id DESC';
    $rows = Wf::q("SELECT u.* FROM users u WHERE $k ORDER BY $sira" . (isset($_GET['page']) ? sinir() : ' LIMIT 500'), $p)->fetchAll();
    yanit(['members' => uyeler_gorunum($rows), 'total' => (int) Wf::q("SELECT COUNT(*) FROM users u WHERE $k", $p)->fetchColumn(), 'pageSize' => SAYFA_BOYU] + (test_gizli() ? ['hiddenTest' => (int) Wf::q('SELECT COUNT(*) FROM users u WHERE ' . TEST_SQL)->fetchColumn()] : []));
}
function uc_y_uye_disa(): never
{
    yonetici_sart('uye'); [$k, $p] = uye_suzgeci();
    $rows = Wf::q("SELECT u.* FROM users u WHERE $k ORDER BY u.id LIMIT 20000", $p)->fetchAll();
    iz('member.export', '', null, count($rows) . ' üye');
    yanit(['members' => uyeler_gorunum($rows)]);
}
function uc_y_uye(int $id): never
{
    $ben = yonetici_sart('uye', 'lisans', 'odeme'); $u = uye_bul($id); $r = yetkiler($u); giris_kur();
    $m = uyeler_gorunum([$u])[0] + ['admin' => $r['root'] || (bool) Wf::q('SELECT 1 FROM admin_roles WHERE user_id = ?', [$id])->fetch(), 'google' => (bool) $u['google_sub'], 'apple' => (bool) Wf::q('SELECT 1 FROM apple_logins WHERE user_id = ?', [$id])->fetch(), 'verifiedAt' => ms($u['email_verified']), 'kvkkAt' => ms($u['kvkk_at'])];
    $ay = erisim_ayrintisi(array_map(fn($a) => [$id, $a['appId']], $m['access']), yetkili($ben, 'odeme')); foreach ($m['access'] as &$a) $a += $ay[$id . '-' . $a['appId']]; unset($a);
    $ek = ['events' => hareket_listesi('e.user_id = ?', [$id], ' LIMIT 100')];
    if (yetkili($ben, 'uye')) $ek += ['note' => (string) (Wf::q('SELECT note FROM member_notes WHERE user_id = ?', [$id])->fetchColumn() ?: ''), 'sessions' => oturumlar($id), 'backup' => uye_yedegi($u)];
    if (yetkili($ben, 'lisans')) $ek += ['siteKeys' => uye_anahtarlari($id)];
    if (yetkili($ben, 'odeme')) $ek += ['payments' => odeme_listesi('o.user_id = ?', [$id], ' LIMIT 100')];
    yanit(['member' => $m] + $ek);
}
/** Bulut Taktik Tahtam yedeğinin yalnız durumu ve boyutu; içeriği yöneticiye gösterilmez. */
function uye_yedegi(array $u): ?array
{
    if (!Btt::var()) return null;
    try { $h = btt_gorunum(btt_hesap($u)); return ['on' => $h['on'], 'bytes' => $h['bytes'], 'at' => $h['consentAt']]; } catch (Throwable $e) { gunluk('panel yedek durumu: ' . $e->getMessage()); return null; }
}
function uye_alanlari(): array { return [alan('name', 80), alan('club', 80), alan('city', 60), alan('role', 60), preg_replace('/[^0-9+ ()-]/', '', alan('phone', 30))]; }
function uc_y_uye_ekle(): never
{
    yonetici_sart('uye'); $e = eposta_al(); [$ad, $kulup, $sehir, $gorev, $tel] = uye_alanlari();
    if (mb_strlen($ad) < 3) throw new Hata('hata.ad');
    if (Wf::q('SELECT id FROM users WHERE email = ?', [$e])->fetch()) throw new Hata('hata.eposta_kayitli', 409);
    $id = sifresiz_hesap($e, $ad);
    Wf::q('UPDATE users SET club = ?, city = ?, role = ?, phone = ? WHERE id = ?', [$kulup, $sehir, $gorev, $tel, $id]);
    hareket('signup', $id, null); iz('member.add', 'member', $id);
    yanit(['member' => uye_gorunum(uye_bul($id))], 201);
}
/** Yöneticinin kendi bilgisi ya da superadmin değilse başka yöneticinin hesabı düzenlenemez. */
function uye_islemi(int $id): array
{
    $ben = yonetici_sart('uye'); $u = uye_bul($id);
    if (!$ben['super'] && $id !== (int) $ben['id']) yonetici_degil($id);
    return $u;
}
function uc_y_uye_guncelle(int $id): never
{
    uye_islemi($id); $a = uye_alanlari();
    if (mb_strlen($a[0]) < 2) throw new Hata('hata.ad');
    Wf::q('UPDATE users SET name = ?, club = ?, city = ?, role = ?, phone = ? WHERE id = ?', [...$a, $id]);
    iz('member.edit', 'member', $id);
    yanit(['member' => uye_gorunum(uye_bul($id))]);
}
function uc_y_uye_not(int $id): never
{
    yonetici_sart('uye'); uye_bul($id); $n = alan('note', 4000);
    if ($n === '') Wf::q('DELETE FROM member_notes WHERE user_id = ?', [$id]);
    else Wf::q('INSERT INTO member_notes (user_id, note, updated) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE note = VALUES(note), updated = VALUES(updated)', [$id, $n, simdi()]);
    iz('member.note', 'member', $id);
    yanit(['note' => $n]);
}
function uc_y_uye_oturum_kapat(int $id): never
{
    uye_islemi($id);
    Wf::q("UPDATE sessions SET revoked = ?, reason = 'logout' WHERE user_id = ? AND id <> ? AND revoked IS NULL", [simdi(), $id, Wf::$oturum['id']]);
    iz('member.sessions', 'member', $id);
    yanit(['sessions' => oturumlar($id)]);
}
/** Üyeye şifre belirleme kodu gönderir. Yönetici kodu da şifreyi de görmez. */
function uc_y_uye_sifre_kodu(int $id): never
{
    $u = uye_islemi($id); hiz('kod-panel:' . $id, 4);
    if ($u['blocked']) throw new Hata('hata.alan', 400, ['engelli üye']);
    if (!kod_gonder($u, 'reset')) throw new Hata('hata.posta', 502);
    iz('member.reset', 'member', $id);
    yanit();
}
/** E-postası ulaşmayan üyeyi elle doğrular. Ayardaki yönetici adresleri de doğrulamayla yetki aldığı için yalnız superadmin yapar; yönetici hesapları elle doğrulanamaz. */
function uc_y_uye_dogrula(int $id): never
{
    super_sart(); yonetici_degil($id);
    Wf::q('UPDATE users SET email_verified = COALESCE(email_verified, ?) WHERE id = ?', [simdi(), $id]);
    iz('member.verify', 'member', $id);
    yanit(['member' => uye_gorunum(uye_bul($id))]);
}

// ---------- Lisans takibi ----------
/** Üye ve uygulama başına bir satır. all bütün satırları, engelli üyeler dahil verir; export=1 sayfasızdır (Excel). */
function uc_y_lisanslar(): never
{
    $ben = yonetici_sart('lisans', 'uye'); $s = simdi(); $ay = sonra(30 * 86400); $disa = sorgu('export') === '1'; if ($disa) yonetici_sart('uye');
    $d = ['active' => "u.blocked = 0 AND a.lic_end > '$s'", 'expiring' => "u.blocked = 0 AND a.lic_end > '$s' AND a.lic_end < '$ay' AND COALESCE(a.source, '') <> 'play'", 'trial' => "u.blocked = 0 AND a.trial_end > '$s' AND (a.lic_end IS NULL OR a.lic_end <= '$s')", 'lost' => "u.blocked = 0 AND a.lic_end IS NULL AND a.trial_end <= '$s'", 'expired' => "u.blocked = 0 AND a.lic_end <= '$s' AND (a.trial_end IS NULL OR a.trial_end <= '$s')", 'play' => "u.blocked = 0 AND a.lic_end > '$s' AND a.source = 'play'", 'all' => '1 = 1'];
    $don = isset($d[sorgu('state')]) ? sorgu('state') : 'active'; $ek = test_kosul(); $p = [];
    if ((int) sorgu('app')) { $ek .= ' AND a.app_id = ?'; $p[] = (int) sorgu('app'); }
    if (($q = sorgu('q')) !== '') { $ek .= ' AND (u.name LIKE ? OR u.club LIKE ? OR u.city LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)'; array_push($p, ...array_fill(0, 5, benzer($q))); }
    $kay = ' FROM ' . ERISIM_SQL . ' a JOIN users u ON u.id = a.user_id JOIN apps p ON p.id = a.app_id WHERE 1 = 1' . $ek;
    $say = Wf::q('SELECT ' . implode(', ', array_map(fn($k, $kos) => "COALESCE(SUM($kos), 0) AS `$k`", array_keys($d), $d)) . $kay, $p)->fetch(PDO::FETCH_ASSOC); $say = array_map('intval', $say);
    $sira = ['name' => 'u.name, u.id', 'seen' => 'u.last_login DESC, u.id'][sorgu('sort')] ?? ['active' => 'a.lic_end', 'expiring' => 'a.lic_end', 'play' => 'a.lic_end', 'trial' => 'a.trial_end', 'lost' => 'a.trial_end DESC', 'expired' => 'a.lic_end DESC', 'all' => "(a.lic_end > '$s') DESC, (a.trial_end > '$s') DESC, IF(a.lic_end > '$s', a.lic_end, a.trial_end)"][$don];
    $rows = Wf::q("SELECT a.*, u.name, u.email, u.phone, u.club, u.city, u.role, u.blocked, u.last_login, p.name AS app_name, p.slug, p.max_devices$kay AND {$d[$don]} ORDER BY $sira, a.user_id" . ($disa ? ' LIMIT 20000' : sinir()), $p)->fetchAll();
    $ay = erisim_ayrintisi(array_map(fn($r) => [$r['user_id'], $r['app_id']], $rows), yetkili($ben, 'odeme')); $test = test_olanlar(array_column($rows, 'user_id'));
    if ($disa) iz('lic.export', '', null, count($rows) . ' satır');
    yanit(['counts' => $say, 'total' => $say[$don], 'pageSize' => SAYFA_BOYU, 'rows' => array_map(fn($r) => ['memberId' => (int) $r['user_id'], 'name' => $r['name'], 'email' => $r['email'], 'phone' => $r['phone'], 'club' => $r['club'], 'city' => $r['city'], 'role' => $r['role'], 'appId' => (int) $r['app_id'], 'app' => $r['app_name'], 'plan' => $r['plan'], 'source' => $r['source'], 'state' => durum_hesapla($r, $r),
        'licEnd' => ms($r['lic_end']), 'trialEnd' => ms($r['trial_end']), 'lastLogin' => ms($r['last_login']), 'maxDevices' => (int) $r['max_devices'], 'test' => in_array((int) $r['user_id'], $test, true)] + brans_eki((int) $r['user_id'], (int) $r['app_id']) + $ay[$r['user_id'] . '-' . $r['app_id']], $rows)]);
}
/** Seçilen lisansları aynı süreyle açar ya da uzatır. Play aboneliği ve süresiz lisans atlanır; ödeme yazılmaz. */
function uc_y_lisans_toplu(): never
{
    $ben = yonetici_sart('lisans'); $g = govde(); $l = is_array($g['items'] ?? null) ? $g['items'] : []; $plan = is_string($g['plan'] ?? null) ? $g['plan'] : '';
    if (!$l || count($l) > 200 || !isset(PLANLAR[$plan])) throw new Hata('hata.alan', 400, ['plan']);
    $n = 0; $atla = 0; $gor = []; $db = Wf::db(); $db->beginTransaction();
    try {
        foreach ($l as $x) {
            $u = Wf::q('SELECT * FROM users WHERE id = ?', [(int) ($x['memberId'] ?? 0)])->fetch(); $a = Wf::q('SELECT * FROM apps WHERE id = ?', [(int) ($x['appId'] ?? 0)])->fetch(); $k = ($u['id'] ?? '') . '-' . ($a['id'] ?? '');
            if (!$u || !$a || isset($gor[$k])) { $atla++; continue; }
            $gor[$k] = 1; $e = erisim((int) $u['id'], (int) $a['id']);
            if ($e && gelecekte($e['lic_end']) && ($e['source'] === 'play' || $e['plan'] === 'life')) { $atla++; continue; }
            lisans_ver($ben, $u, $a, ['plan' => $plan]); $n++;
        }
        $db->commit();
    } catch (Throwable $h) { $db->rollBack(); throw $h; }
    yanit(['done' => $n, 'skipped' => $atla]);
}

// ---------- Tahsilat ----------
/** @return array{string,int,string,string} gün, tutar (TL), yol, not */
function odeme_alanlari(mixed $g): array
{
    $g = is_array($g) ? $g : []; $t = $g['amount'] ?? 0; $t = is_numeric($t) ? (int) $t : 0;
    if ($t < 1 || $t > 100000000) throw new Hata('hata.alan', 400, ['tutar']);
    $gun = is_string($g['day'] ?? null) ? $g['day'] : ''; $gun = $gun === '' ? gmdate('Y-m-d', time() + 10800) : $gun;
    if (!preg_match('/^(\d{4})-(\d\d)-(\d\d)$/', $gun, $m) || !checkdate((int) $m[2], (int) $m[3], (int) $m[1])) throw new Hata('hata.alan', 400, ['tarih']);
    $y = is_string($g['method'] ?? null) && isset(ODEME_YOLLARI[$g['method']]) ? $g['method'] : 'havale';
    return [$gun, $t, $y, mb_substr(trim(is_string($g['note'] ?? null) ? $g['note'] : ''), 0, 200)];
}
function odeme_yaz(array $o, ?int $uye, ?int $uyg, ?string $plan, int $yonetici): int
{
    Wf::q('INSERT INTO payments (day, amount, method, note, user_id, app_id, plan, admin_id, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [...$o, $uye, $uyg, $plan, $yonetici, simdi()]);
    return (int) Wf::db()->lastInsertId();
}
function odeme_listesi(string $k, array $p, string $sinir): array
{
    return array_map(fn($r) => ['id' => (int) $r['id'], 'day' => $r['day'], 'amount' => (int) $r['amount'], 'method' => $r['method'], 'plan' => $r['plan'], 'note' => $r['note'], 'memberId' => $r['user_id'] ? (int) $r['user_id'] : null, 'member' => $r['uye'], 'appId' => $r['app_id'] ? (int) $r['app_id'] : null, 'app' => $r['uyg'], 'by' => $r['yon']],
        Wf::q("SELECT o.*, u.name AS uye, p.name AS uyg, y.name AS yon FROM payments o LEFT JOIN users u ON u.id = o.user_id LEFT JOIN apps p ON p.id = o.app_id LEFT JOIN users y ON y.id = o.admin_id WHERE $k ORDER BY o.day DESC, o.id DESC$sinir", $p)->fetchAll());
}
function uc_y_odemeler(): never
{
    yonetici_sart('odeme'); $k = '1 = 1'; $p = [];
    if (preg_match('/^\d{4}-\d\d$/', sorgu('month'))) { $k .= " AND DATE_FORMAT(o.day, '%Y-%m') = ?"; $p[] = sorgu('month'); }
    if ((int) sorgu('app')) { $k .= ' AND o.app_id = ?'; $p[] = (int) sorgu('app'); }
    $t = Wf::q("SELECT COUNT(*) AS n, COALESCE(SUM(o.amount), 0) AS s FROM payments o WHERE $k", $p)->fetch();
    yanit(['payments' => odeme_listesi($k, $p, sinir()), 'total' => (int) $t['n'], 'sum' => (int) $t['s'], 'pageSize' => SAYFA_BOYU, 'months' => ay_toplamlari((int) sorgu('app'))]);
}
/** Son 12 ay; ödeme girilmeyen ay 0 görünür. */
function ay_toplamlari(int $uyg = 0): array
{
    $bas = new DateTimeImmutable('first day of this month', new DateTimeZone('Europe/Istanbul')); $r = [];
    for ($i = 11; $i >= 0; $i--) $r[$bas->modify("-$i months")->format('Y-m')] = 0;
    foreach (Wf::q("SELECT DATE_FORMAT(day, '%Y-%m') AS ay, SUM(amount) AS s FROM payments WHERE day >= ?" . ($uyg ? ' AND app_id = ?' : '') . ' GROUP BY ay', [array_key_first($r) . '-01', ...($uyg ? [$uyg] : [])])->fetchAll() as $x) if (isset($r[$x['ay']])) $r[$x['ay']] = (int) $x['s'];
    return array_map(fn($k, $v) => ['k' => $k, 'n' => $v], array_keys($r), $r);
}
function uc_y_odeme_ekle(): never
{
    $ben = yonetici_sart('odeme'); $g = govde(); $o = odeme_alanlari($g); $uye = !empty($g['memberId']) ? (int) uye_bul((int) $g['memberId'])['id'] : null; $uyg = !empty($g['appId']) ? (int) uygulama_id_al()['id'] : null;
    $id = odeme_yaz($o, $uye, $uyg, null, (int) $ben['id']);
    iz('pay.add', $uye ? 'member' : '', $uye, number_format($o[1], 0, ',', '.') . ' TL');
    yanit(['id' => $id], 201);
}
function uc_y_odeme_sil(int $id): never
{
    yonetici_sart('odeme'); $o = Wf::q('SELECT * FROM payments WHERE id = ?', [$id])->fetch();
    if (!$o) throw new Hata('hata.bulunamadi', 404);
    Wf::q('DELETE FROM payments WHERE id = ?', [$id]);
    iz('pay.delete', $o['user_id'] ? 'member' : '', $o['user_id'] ? (int) $o['user_id'] : null, number_format((int) $o['amount'], 0, ',', '.') . ' TL, ' . $o['day']);
    yanit();
}

// ---------- İstatistik ----------
/** Günler Türkiye saatine göre sayılır. Yalnız veritabanındaki gerçek kayıtlar. */
function uc_y_istatistik(): never
{
    $ben = yonetici_sart(); $gun = in_array((int) sorgu('days'), [7, 30, 90], true) ? (int) sorgu('days') : 30; $s = simdi(); $r = ['days' => $gun];
    $bas = (new DateTimeImmutable('today', new DateTimeZone('Europe/Istanbul')))->modify('-' . ($gun - 1) . ' days'); $utc = $bas->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
    $seri = function (string $sql, array $p) use ($gun, $bas): array {
        $g = []; for ($i = 0; $i < $gun; $i++) $g[$bas->modify("+$i days")->format('Y-m-d')] = 0;
        foreach (Wf::q($sql, $p)->fetchAll() as $x) if (isset($g[$x['g']])) $g[$x['g']] = (int) $x['n'];
        return array_map(fn($k, $v) => ['k' => $k, 'n' => $v], array_keys($g), $g);
    };
    $g3 = fn(string $a) => "DATE(DATE_ADD($a, INTERVAL 3 HOUR)) AS g, COUNT(*) AS n";
    if (yetkili($ben, 'uye') || yetkili($ben, 'lisans')) {
        // app verilirse her sayı o uygulamanındır: "yeni üye", uygulamayı o gün ilk kez kullanan kişidir. test=0 test hesaplarını saymaz.
        $uyg = (int) sorgu('app'); $t = test_kosul(); $olay = fn(string $tur) => "SELECT e.at AS z FROM events e LEFT JOIN users u ON u.id = e.user_id WHERE e.kind IN ($tur)" . ($uyg ? " AND e.app_id = $uyg" : '') . $t;
        $kay = ['signups' => $uyg ? "SELECT MIN(e.at) AS z FROM events e JOIN users u ON u.id = e.user_id WHERE e.app_id = $uyg$t GROUP BY e.user_id" : "SELECT u.created AS z FROM users u WHERE 1 = 1$t", 'trials' => $olay("'trial'"), 'licences' => $olay("'grant', 'extend', 'play'")];
        $once = $bas->modify("-$gun days")->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
        foreach ($kay as $k => $sql) { $r[$k] = $seri('SELECT ' . $g3('k.z') . " FROM ($sql) k WHERE k.z >= ? GROUP BY g", [$utc]); $r['previous'][$k] = (int) Wf::q("SELECT COUNT(*) FROM ($sql) k WHERE k.z >= ? AND k.z < ?", [$once, $utc])->fetchColumn(); }
        $ay = sonra(30 * 86400); $lis = "a.lic_end > '$s'"; $den = "a.trial_end > '$s' AND NOT COALESCE($lis, 0)";
        $r['apps'] = array_map(fn($x) => ['id' => (int) $x['id'], 'name' => $x['name'], 'slug' => $x['slug']] + array_map('intval', array_diff_key($x, ['id' => 1, 'name' => 1, 'slug' => 1])), Wf::q("SELECT p.id, p.name, p.slug, COUNT(a.user_id) AS members, COALESCE(SUM($lis), 0) AS licensed, COALESCE(SUM($den), 0) AS trial, COALESCE(SUM(a.user_id IS NOT NULL AND NOT COALESCE($lis, 0) AND NOT COALESCE(a.trial_end > '$s', 0)), 0) AS ended,
            COALESCE(SUM($lis AND a.lic_end < '$ay' AND COALESCE(a.source, '') <> 'play'), 0) AS expiring, COALESCE(SUM($lis AND a.source = 'play'), 0) AS play FROM apps p LEFT JOIN (SELECT x.* FROM " . ERISIM_SQL . " x JOIN users u ON u.id = x.user_id AND u.blocked = 0$t) a ON a.app_id = p.id GROUP BY p.id, p.name, p.slug ORDER BY members DESC, p.name")->fetchAll(PDO::FETCH_ASSOC));
        $yeni = []; foreach (Wf::q("SELECT e.app_id, SUM(e.kind = 'trial') AS t, SUM(e.kind IN ('grant', 'extend', 'play')) AS l FROM events e LEFT JOIN users u ON u.id = e.user_id WHERE e.at >= ? AND e.app_id IS NOT NULL$t GROUP BY e.app_id", [$utc])->fetchAll() as $x) $yeni[(int) $x['app_id']] = $x;
        foreach ($r['apps'] as &$a) { $a['newTrials'] = (int) ($yeni[$a['id']]['t'] ?? 0); $a['newLicences'] = (int) ($yeni[$a['id']]['l'] ?? 0); } unset($a);
        // Uygulama başına son 12 haftanın yeni üyeleri (son öge bu hafta); merkezdeki küçük eğriler için
        $hafta = []; foreach (Wf::q("SELECT k.app_id, FLOOR(DATEDIFF(DATE(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 3 HOUR)), DATE(DATE_ADD(k.z, INTERVAL 3 HOUR))) / 7) AS h, COUNT(*) AS n FROM (SELECT e.app_id, MIN(e.at) AS z FROM events e JOIN users u ON u.id = e.user_id WHERE e.app_id IS NOT NULL AND u.blocked = 0$t GROUP BY e.app_id, e.user_id) k GROUP BY k.app_id, h HAVING h BETWEEN 0 AND 11")->fetchAll() as $x) $hafta[(int) $x['app_id']][11 - (int) $x['h']] = (int) $x['n'];
        $bek = brans_bekleyen(); $dol = brans_dolan(); foreach ($r['apps'] as &$a) if (brans_urunu($a['id'])) $a += ['waiting' => (int) ($bek[$a['id']] ?? 0), 'full' => (int) ($dol[$a['id']] ?? 0)];
        unset($a);
        foreach ($r['apps'] as &$a) $a['weeks'] = array_map(fn($i) => $hafta[$a['id']][$i] ?? 0, range(0, 11));
        unset($a);
        if ($uyg) $r['plans'] = array_map('intval', Wf::q("SELECT COALESCE(a.plan, 'custom'), COUNT(*) FROM " . ERISIM_SQL . " a JOIN users u ON u.id = a.user_id WHERE a.app_id = ? AND u.blocked = 0 AND $lis$t GROUP BY 1", [$uyg])->fetchAll(PDO::FETCH_KEY_PAIR)) ?: new stdClass();
        $r['members'] = (int) Wf::q("SELECT COUNT(*) FROM users u WHERE 1 = 1$t")->fetchColumn();
        $r['unverified'] = (int) Wf::q("SELECT COUNT(*) FROM users u WHERE u.email_verified IS NULL$t")->fetchColumn();
        $r['active'] = (int) Wf::q('SELECT COUNT(DISTINCT user_id) FROM sessions WHERE last_seen >= ?', [$utc])->fetchColumn();
        $r['testAccounts'] = (int) Wf::q('SELECT COUNT(*) FROM users u WHERE ' . TEST_SQL)->fetchColumn();
    }
    if (yetkili($ben, 'odeme')) $r['revenue'] = ay_toplamlari((int) sorgu('app'));
    if (isset($r['revenue'], $r['apps'])) {
        $ay = Wf::q('SELECT app_id, SUM(amount) FROM payments WHERE app_id IS NOT NULL AND day >= ? GROUP BY app_id', [(new DateTimeImmutable('today', new DateTimeZone('Europe/Istanbul')))->format('Y-m-01')])->fetchAll(PDO::FETCH_KEY_PAIR);
        foreach ($r['apps'] as &$a) $a['month'] = (int) ($ay[$a['id']] ?? 0);
        unset($a);
    }
    yanit($r);
}

// ---------- Kayıtlar ----------
function hareket_listesi(string $k, array $p, string $sinir): array
{
    return array_map(fn($r) => ['at' => ms($r['at']), 'type' => $r['kind'], 'text' => Wf::metin('hareket.' . $r['kind']), 'note' => $r['note'], 'memberId' => $r['user_id'] ? (int) $r['user_id'] : null, 'member' => $r['user_name'], 'appId' => $r['app_id'] ? (int) $r['app_id'] : null, 'app' => $r['app_name']],
        Wf::q("SELECT e.*, u.name AS user_name, p.name AS app_name FROM events e LEFT JOIN users u ON u.id = e.user_id LEFT JOIN apps p ON p.id = e.app_id WHERE $k ORDER BY e.id DESC$sinir", $p)->fetchAll());
}
/** Üye hareketleri. Telefondaki uygulama sayfasız çağırır, son 100 kaydı alır. */
function uc_y_hareketler(): never
{
    yonetici_sart('kayit', 'uye', 'lisans'); $k = '1 = 1'; $p = [];
    if (sorgu('kind') !== '') { $k .= ' AND e.kind = ?'; $p[] = sorgu('kind'); }
    if ((int) sorgu('app')) { $k .= ' AND e.app_id = ?'; $p[] = (int) sorgu('app'); }
    if (test_gizli()) $k .= ' AND (u.id IS NULL OR NOT ' . TEST_SQL . ')';
    yanit(['events' => hareket_listesi($k, $p, isset($_GET['page']) ? sinir() : ' LIMIT 100'), 'total' => (int) Wf::q("SELECT COUNT(*) FROM events e LEFT JOIN users u ON u.id = e.user_id WHERE $k", $p)->fetchColumn(), 'pageSize' => SAYFA_BOYU]);
}
function uc_y_kayitlar(): never
{
    yonetici_sart('kayit'); $k = '1 = 1'; $p = [];
    if ((int) sorgu('admin')) { $k .= ' AND l.admin_id = ?'; $p[] = (int) sorgu('admin'); }
    $rows = Wf::q("SELECT l.*, y.name AS yon, y.email AS yon_e, u.name AS uye, p.name AS uyg FROM admin_log l LEFT JOIN users y ON y.id = l.admin_id LEFT JOIN users u ON l.kind = 'member' AND u.id = l.target_id LEFT JOIN apps p ON l.kind = 'app' AND p.id = l.target_id WHERE $k ORDER BY l.id DESC" . sinir(), $p)->fetchAll();
    yanit(['log' => array_map(fn($r) => ['at' => ms($r['at']), 'admin' => $r['yon'] ?: $r['yon_e'], 'action' => $r['action'], 'kind' => $r['kind'], 'targetId' => $r['target_id'] ? (int) $r['target_id'] : null, 'target' => $r['uye'] ?? $r['uyg'], 'detail' => $r['detail']], $rows),
        'total' => (int) Wf::q("SELECT COUNT(*) FROM admin_log l WHERE $k", $p)->fetchColumn(), 'pageSize' => SAYFA_BOYU,
        'admins' => array_map(fn($r) => ['id' => (int) $r['id'], 'name' => $r['name'] ?: $r['email']], Wf::q('SELECT id, name, email FROM users WHERE id IN (SELECT DISTINCT admin_id FROM admin_log) ORDER BY name')->fetchAll())]);
}

// ---------- Kasa (altyapı bilgileri) ----------
/* Kasa tarayıcıda, kasa şifresinden türetilen anahtarla şifrelenir (PBKDF2 + AES-GCM; site/yonetim/kasa.js). Kasa şifresi sunucuya hiç gelmez;
 * burada yalnız şifreli metin durur, sunucu onu açamaz. Son 10 hâl saklanır. */
const KASA_GECMIS = 10;
function kasa_son(): ?array { return Wf::q('SELECT * FROM vault ORDER BY version DESC LIMIT 1')->fetch() ?: null; }
function uc_y_kasa(): never
{
    super_sart(); $k = kasa_son();
    yanit(['vault' => $k && $k['body'] !== '' ? json_decode($k['body'], true) : null, 'version' => (int) ($k['version'] ?? 0), 'at' => ms($k['at'] ?? null)]);
}
function kasa_yaz(string $govde, int $surum): int
{
    $son = (int) (kasa_son()['version'] ?? 0);
    if ($son !== $surum) throw new Hata('hata.kasa_eski', 409);
    try { Wf::q('INSERT INTO vault (version, body, at, admin_id) VALUES (?, ?, ?, ?)', [$son + 1, $govde, simdi(), Wf::$uye['id']]); }
    catch (PDOException $e) { if ($e->getCode() === '23000') throw new Hata('hata.kasa_eski', 409); throw $e; }     // aynı anda iki kayıt
    return $son + 1;
}
/** Eski sürümün üstüne yazılmaz: başka cihazda değiştiyse 409 döner. */
function uc_y_kasa_yaz(): never
{
    super_sart(); $g = govde(); $k = $g['vault'] ?? null;
    if (!is_array($k)) throw new Hata('hata.govde');
    foreach (['salt' => 16, 'iv' => 12, 'ct' => 17] as $a => $en) { $c = is_string($k[$a] ?? null) ? base64_decode($k[$a], true) : false; if ($c === false || strlen($c) < $en) throw new Hata('hata.govde'); }
    $it = (int) ($k['iter'] ?? 0); if ($it < 300000 || $it > 5000000) throw new Hata('hata.govde');
    $s = kasa_yaz(json_encode(['v' => 1, 'salt' => $k['salt'], 'iv' => $k['iv'], 'iter' => $it, 'ct' => $k['ct']]), (int) ($g['version'] ?? 0));
    Wf::q('DELETE FROM vault WHERE version <= ?', [$s - KASA_GECMIS]);
    iz('vault.save');
    yanit(['version' => $s]);
}
/** Kasa şifresi unutulunca: şifreli hâllerin hepsi silinir, kasa yeniden kurulur. */
function uc_y_kasa_sil(): never
{
    super_sart(); $s = kasa_yaz('', (int) ($_GET['version'] ?? 0));
    Wf::q('DELETE FROM vault WHERE version < ?', [$s]);
    iz('vault.reset');
    yanit(['version' => $s]);
}
/** Kasa açıldı ya da açılmak istendi: yalnız işlem kaydı. */
function uc_y_kasa_iz(): never { super_sart(); iz(!empty(govde()['ok']) ? 'vault.open' : 'vault.fail'); yanit(); }

// ---------- Sistem ----------
/** Sunucunun durumu. Şifre ve gizli anahtar içermez. */
function uc_y_sistem(): never
{
    super_sart(); $t = tani(); $b = 0; $n = 0;
    foreach (glob(site_kok() . '/medya/*.{webp,png,jpg}', GLOB_BRACE) ?: [] as $y) { $b += (int) filesize($y); $n++; }
    $db = Wf::q('SELECT table_name AS t, table_rows AS n, data_length + index_length AS b FROM information_schema.tables WHERE table_schema = DATABASE()')->fetchAll();
    $btt = null; if (Btt::var()) try { $x = Btt::q('SELECT COUNT(*) AS n, COALESCE(SUM(bytes), 0) AS b FROM btt_accounts')->fetch(); $btt = ['ok' => true, 'accounts' => (int) $x['n'], 'bytes' => (int) $x['b']]; } catch (Throwable $e) { $btt = ['ok' => false]; }
    yanit(['php' => $t['php'], 'mysql' => (string) Wf::q('SELECT VERSION()')->fetchColumn(), 'dbBytes' => array_sum(array_map(fn($x) => (int) $x['b'], $db)), 'images' => ['n' => $n, 'bytes' => $b], 'https' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off' || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https',
        'mail' => ['from' => $t['gonderen'], 'smtp' => (bool) $t['smtp']], 'google' => google_acik(), 'apple' => apple_acik(), 'backup' => $btt, 'log' => array_reverse($t['gunluk']), 'time' => time() * 1000]);
}
function uc_y_sistem_posta(): never
{
    $u = super_sart(); hiz('deneme-posta:' . $u['id'], 5);
    $ok = posta($u['email'], Wf::metin('posta.deneme.konu'), Wf::metin('posta.deneme.govde'));
    iz('system.mail');
    yanit(['sent' => $ok, 'to' => $u['email'], 'error' => $ok ? null : Wf::$postaHata]);
}
