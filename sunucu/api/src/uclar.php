<?php
/* WebFabrik API uçları: üyelik, profil, uygulama erişimi (deneme ve lisans) ve yönetim. */
declare(strict_types=1);

// ---------- Üyelik ----------
function eposta_al(): string
{
    $e = mb_strtolower(alan('email', 190));
    if (!filter_var($e, FILTER_VALIDATE_EMAIL)) throw new Hata('hata.eposta');
    return $e;
}
function sifre_al(string $ad = 'password'): string
{
    $s = govde()[$ad] ?? '';
    if (!is_string($s) || mb_strlen($s) < 8 || strlen($s) > 200) throw new Hata('hata.sifre_kisa');
    return $s;
}
function giris_yaniti(array $u, array $ek = []): never
{
    yonetici_guncelle($u);
    yanit(['token' => oturum_ac($u), 'user' => uye_gorunum($u)] + $ek);
}

function uc_kayit(): never
{
    hiz('kayit:' . ip(), 10, 60);
    $e = eposta_al(); $s = sifre_al();
    if (Wf::q('SELECT id FROM users WHERE email = ?', [$e])->fetch()) throw new Hata('hata.eposta_kayitli', 409);
    Wf::q('INSERT INTO users (email, pass_hash, name, created) VALUES (?, ?, ?, ?)', [$e, password_hash($s, PASSWORD_DEFAULT), alan('name', 80), simdi()]);
    $u = Wf::q('SELECT * FROM users WHERE email = ?', [$e])->fetch();
    hareket('signup', (int) $u['id'], null);
    giris_yaniti($u, ['codeSent' => kod_gonder($u, 'verify')]);     // e-posta gönderilemese de üyelik açılır; kod yeniden istenebilir
}
function uc_giris(): never
{
    $e = eposta_al();
    hiz('giris:' . ip() . ':' . $e, 10);
    $s = govde()['password'] ?? '';
    $u = Wf::q('SELECT * FROM users WHERE email = ?', [$e])->fetch();
    if (!$u || !$u['pass_hash'] || !is_string($s) || !password_verify($s, $u['pass_hash'])) throw new Hata('hata.giris', 401);
    if ($u['blocked']) throw new Hata('hata.engelli', 403);
    giris_yaniti($u);
}
function uc_dogrula(): never
{
    $u = giris_sart();
    hiz('dogrula:' . $u['id'], 10);
    if (!$u['email_verified']) {
        if (!kod_dogru((int) $u['id'], 'verify', alan('code', 12))) throw new Hata('hata.kod');
        Wf::q('UPDATE users SET email_verified = ? WHERE id = ?', [simdi(), $u['id']]);
        $u = Wf::q('SELECT * FROM users WHERE id = ?', [$u['id']])->fetch();
        yonetici_guncelle($u);
    }
    yanit(['user' => uye_gorunum($u)]);
}
function uc_dogrula_yeniden(): never
{
    $u = giris_sart();
    hiz('kod:' . $u['id'], 4);
    if (!$u['email_verified'] && !kod_gonder($u, 'verify')) throw new Hata('hata.posta', 502);
    yanit();
}
/** Hesap olsa da olmasa da aynı yanıt döner; böylece kimin üye olduğu dışarıdan anlaşılmaz. */
function uc_unuttum(): never
{
    $e = eposta_al();
    hiz('unuttum:' . ip(), 6);
    hiz('unuttum:' . $e, 4);
    $u = Wf::q('SELECT * FROM users WHERE email = ?', [$e])->fetch();
    if ($u && !$u['blocked']) kod_gonder($u, 'reset');
    yanit();
}
function uc_sifirla(): never
{
    $e = eposta_al();
    hiz('sifirla:' . ip() . ':' . $e, 10);
    $s = sifre_al();
    $u = Wf::q('SELECT * FROM users WHERE email = ?', [$e])->fetch();
    if (!$u || !kod_dogru((int) $u['id'], 'reset', alan('code', 12))) throw new Hata('hata.kod');
    // Kodu e-postadan aldığı için adres de doğrulanmış sayılır. Eski oturumların hepsi kapanır.
    Wf::q('UPDATE users SET pass_hash = ?, email_verified = COALESCE(email_verified, ?) WHERE id = ?', [password_hash($s, PASSWORD_DEFAULT), simdi(), $u['id']]);
    Wf::q("UPDATE sessions SET revoked = ?, reason = 'reset' WHERE user_id = ? AND revoked IS NULL", [simdi(), $u['id']]);
    yanit();
}
function uc_cikis(): never
{
    giris_sart();
    Wf::q("UPDATE sessions SET revoked = ?, reason = 'logout' WHERE id = ?", [simdi(), Wf::$oturum['id']]);
    yanit();
}

// ---------- Profil ----------
function uc_ben(): never { yanit(['user' => uye_gorunum(giris_sart())]); }
function uc_ben_guncelle(): never
{
    $u = giris_sart(); $g = govde();
    $ad = alan('name', 80); $kulup = alan('club', 80); $sehir = alan('city', 60);
    if (mb_strlen($ad) < 3) throw new Hata('hata.ad');
    if (mb_strlen($kulup) < 2) throw new Hata('hata.kulup');
    if (mb_strlen($sehir) < 2) throw new Hata('hata.sehir');
    if (!$u['kvkk_at'] && empty($g['kvkk'])) throw new Hata('hata.kvkk');
    Wf::q('UPDATE users SET name = ?, club = ?, city = ?, role = ?, phone = ?, kvkk_at = COALESCE(kvkk_at, ?) WHERE id = ?', [$ad, $kulup, $sehir, alan('role', 60), preg_replace('/[^0-9+ ()-]/', '', alan('phone', 30)), simdi(), $u['id']]);
    yanit(['user' => uye_gorunum(Wf::q('SELECT * FROM users WHERE id = ?', [$u['id']])->fetch())]);
}
/** Üye kendi hesabını ve bütün verisini siler. Şifreli hesapta şifre istenir; yalnız Google ya da Apple ile girilen hesapta uygulama ayrıca onay alır. */
function uc_ben_sil(): never
{
    $u = giris_sart();
    if ($u['pass_hash']) { $s = govde()['password'] ?? ''; if (!is_string($s) || !password_verify($s, $u['pass_hash'])) throw new Hata('hata.sifre_yanlis', 403); }
    if (yetkiler($u)['super'] && super_sayisi((int) $u['id']) === 0) throw new Hata('hata.son_super', 409);
    uye_sil((int) $u['id']);
    yanit();
}
function uye_sil(int $id): void
{
    // Önce uygulama verisi: silinemezse hata döner ve hesap kalır; böylece "silindi" denip sunucuda veri bırakılmaz.
    if (Btt::var()) { btt_ekip_sil($id); btt_sil($id); }
    giris_kur(); yonetim_kur(); lisans_kur(); brans_kur();
    foreach (['sessions', 'codes', 'access', 'play_purchases', 'apple_logins', 'admin_roles', 'member_notes', 'user_flags', 'site_keys'] as $t) Wf::q("DELETE FROM $t WHERE user_id = ?", [$id]);
    brans_ayir('user_id = ?', [$id]);
    foreach (['events', 'payments'] as $t) Wf::q("UPDATE $t SET user_id = NULL WHERE user_id = ?", [$id]);
    Wf::q('DELETE FROM users WHERE id = ?', [$id]);
    hareket('delete', null, null);
    // trial_devices kalır: aynı telefonla yeni hesap açıp yeniden deneme alınmasın.
}

// ---------- Uygulama erişimi ----------
function uygulama_bul(string $slug): array
{
    $a = Wf::q('SELECT * FROM apps WHERE slug = ?', [$slug])->fetch();
    if (!$a) throw new Hata('hata.uygulama', 404);
    return $a;
}
function uc_uygulama(string $slug): never { yanit(['app' => uygulama_gorunum(uygulama_bul($slug))]); }
function uc_erisim(string $slug): never
{
    $u = giris_sart(); $a = uygulama_bul($slug); play_tazele($u, $a);
    yanit(['access' => erisim_gorunum($u, $a, erisim((int) $u['id'], (int) $a['id'])), 'user' => uye_gorunum($u)]);
}
/** Uygulama her açılışta çağırır. Üyenin denemesi yoksa ve şartlar tamamsa 24 saatlik deneme burada başlar. */
function uc_basla(string $slug): never
{
    $u = giris_sart(); $a = uygulama_bul($slug); play_tazele($u, $a); $e = erisim((int) $u['id'], (int) $a['id']);
    if (site_urunu((int) $a['id'])) throw new Hata('hata.uygulama', 404);     // site ürünlerinin süresini yalnız yönetici açar
    $gor = uye_gorunum($u); $neden = null;
    if (!$e && !$u['blocked']) {
        if ($gor['needs']) $neden = 'needs';
        else {
            $cid = Wf::$oturum['device_id'];
            $kullanan = $cid !== '' ? Wf::q('SELECT user_id FROM trial_devices WHERE app_id = ? AND device_id = ?', [$a['id'], $cid])->fetch() : null;
            if ($kullanan && (int) $kullanan['user_id'] !== (int) $u['id']) {
                // Bu telefonda başka hesapla deneme kullanılmış: yeni deneme verilmez.
                Wf::q('INSERT INTO access (user_id, app_id, trial_end, updated) VALUES (?, ?, ?, ?)', [$u['id'], $a['id'], sonra(-1), simdi()]);
                $neden = 'device';
            } else {
                $bitis = sonra(3600 * (int) $a['trial_hours']);
                Wf::q('INSERT INTO access (user_id, app_id, trial_end, updated) VALUES (?, ?, ?, ?)', [$u['id'], $a['id'], $bitis, simdi()]);
                if ($cid !== '') Wf::q('INSERT IGNORE INTO trial_devices (app_id, device_id, user_id, created) VALUES (?, ?, ?, ?)', [$a['id'], $cid, $u['id'], simdi()]);
                hareket('trial', (int) $u['id'], (int) $a['id']);
                $tr = (new DateTime($bitis, new DateTimeZone('UTC')))->setTimezone(new DateTimeZone('Europe/Istanbul'))->format('d.m.Y H:i');
                yoneticilere(Wf::metin('posta.yeni_uye.konu', $u['name'], $u['club']), Wf::metin('posta.yeni_uye.govde', $a['name'], $u['name'], $u['club'], $u['city'], $u['role'] ?: '-', $u['email'], $u['phone'] ?: '-', $tr));
            }
            $e = erisim((int) $u['id'], (int) $a['id']);
        }
    }
    yanit(['access' => erisim_gorunum($u, $a, $e), 'user' => $gor, 'app' => uygulama_gorunum($a), 'trialDenied' => $neden]);
}

// ---------- Yönetim ----------
function uc_y_ozet(): never
{
    yonetici_sart('uye', 'lisans');
    $s = simdi(); $son = 'GREATEST(COALESCE(a.lic_end, a.play_end), COALESCE(a.play_end, a.lic_end))';     // elle açılan lisans ya da Play aboneliği
    $say = fn(string $sql, array $p = []) => (int) Wf::q($sql, $p)->fetchColumn();
    $yakin = Wf::q("SELECT a.user_id, a.app_id, $son AS lic_end, u.name, p.name AS app_name FROM access a JOIN users u ON u.id = a.user_id JOIN apps p ON p.id = a.app_id WHERE $son > ? AND $son < ? ORDER BY $son LIMIT 50", [$s, sonra(7 * 86400 + 3600)])->fetchAll();
    yanit(['counts' => [
        'apps' => $say('SELECT COUNT(*) FROM apps'), 'members' => $say('SELECT COUNT(*) FROM users'),
        'licensed' => $say("SELECT COUNT(DISTINCT a.user_id) FROM access a JOIN users u ON u.id = a.user_id WHERE u.blocked = 0 AND $son > ?", [$s]),
        'trial' => $say("SELECT COUNT(DISTINCT a.user_id) FROM access a JOIN users u ON u.id = a.user_id WHERE u.blocked = 0 AND a.trial_end > ? AND a.user_id NOT IN (SELECT user_id FROM access WHERE lic_end > ? OR play_end > ?)", [$s, $s, $s]),
        'blocked' => $say('SELECT COUNT(*) FROM users WHERE blocked = 1'),
    ], 'expiring' => array_map(fn($r) => ['memberId' => (int) $r['user_id'], 'appId' => (int) $r['app_id'], 'name' => $r['name'], 'app' => $r['app_name'], 'licEnd' => ms($r['lic_end'])], $yakin)]);
}
function uc_y_uygulamalar(): never
{
    yonetici_sart();
    yanit(['apps' => array_map(fn($a) => uygulama_gorunum($a, true), Wf::q('SELECT * FROM apps ORDER BY name')->fetchAll()), 'branchNames' => BRANSLAR]);
}
function uygulama_alanlari(): array
{
    $g = govde(); $ad = alan('name', 80);
    if (mb_strlen($ad) < 2) throw new Hata('hata.alan', 400, ['name']);
    $fiyat = [];
    foreach ((is_array($g['prices'] ?? null) ? $g['prices'] : []) as $k => $v) if (isset(PLANLAR[$k]) && (int) $v > 0) $fiyat[$k] = (int) $v;
    $saat = (int) ($g['trialHours'] ?? 24);
    return [$ad, alan('pkg', 120), alan('playUrl', 300), alan('iosUrl', 300), $saat > 0 && $saat <= 8760 ? $saat : 24, json_encode($fiyat ?: new stdClass()), max(0, min(20, (int) ($g['maxDevices'] ?? 2))), max(0, (int) ($g['minVersion'] ?? 0))];
}
function uc_y_uygulama_ekle(): never
{
    yonetici_sart('uygulama'); lisans_kur();
    $slug = strtolower(alan('slug', 40));
    if (!preg_match('/^[a-z][a-z0-9-]{1,38}$/', $slug)) throw new Hata('hata.alan', 400, ['slug']);
    if (Wf::q('SELECT id FROM apps WHERE slug = ?', [$slug])->fetch()) throw new Hata('hata.kisa_ad_kayitli', 409);
    Wf::q('INSERT INTO apps (name, package, play_url, ios_url, trial_hours, prices, max_devices, min_version, slug, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [...uygulama_alanlari(), $slug, simdi()]);
    site_urunu_yaz((int) uygulama_bul($slug)['id']); brans_urunu_yaz((int) uygulama_bul($slug)['id']);
    iz('app.add', 'app', (int) uygulama_bul($slug)['id'], $slug);
    yanit(['app' => uygulama_gorunum(uygulama_bul($slug), true)], 201);
}
function uc_y_uygulama_guncelle(int $id): never
{
    yonetici_sart('uygulama');
    $a = Wf::q('SELECT * FROM apps WHERE id = ?', [$id])->fetch();
    if (!$a) throw new Hata('hata.uygulama', 404);
    Wf::q('UPDATE apps SET name = ?, package = ?, play_url = ?, ios_url = ?, trial_hours = ?, prices = ?, max_devices = ?, min_version = ? WHERE id = ?', [...uygulama_alanlari(), $id]);
    site_urunu_yaz($id); brans_urunu_yaz($id);
    iz('app.edit', 'app', $id);
    yanit(['app' => uygulama_gorunum(uygulama_bul($a['slug']), true)]);
}
function uc_y_uygulama_sil(int $id): never
{
    yonetici_sart('uygulama'); lisans_kur(); brans_kur();
    $slug = (string) Wf::q('SELECT slug FROM apps WHERE id = ?', [$id])->fetchColumn();
    foreach (['access', 'trial_devices', 'play_purchases', 'site_keys', 'site_apps', 'branch_clubs', 'branch_apps'] as $t) Wf::q("DELETE FROM $t WHERE app_id = ?", [$id]);
    Wf::q('DELETE FROM apps WHERE id = ?', [$id]);
    iz('app.delete', 'app', $id, $slug);
    yanit();
}
function uye_bul(int $id): array
{
    $u = Wf::q('SELECT * FROM users WHERE id = ?', [$id])->fetch();
    if (!$u) throw new Hata('hata.uye', 404);
    return $u;
}
function uygulama_id_al(): array
{
    $a = Wf::q('SELECT * FROM apps WHERE id = ?', [(int) (govde()['appId'] ?? 0)])->fetch();
    if (!$a) throw new Hata('hata.uygulama', 404);
    return $a;
}
/** Lisans açar ya da uzatır: süren lisans varsa seçilen süre bitişine eklenir. until (ms) verilirse bitiş o an olur. */
function lisans_ver(array $ben, array $u, array $a, array $g): void
{
    $id = (int) $u['id'];
    $e = erisim($id, (int) $a['id']); $suruyor = $e && gelecekte($e['lic_end']);
    if (($g['plan'] ?? '') === 'life') {
        if (!site_urunu((int) $a['id'])) throw new Hata('hata.alan', 400, ['plan']);
        $bitis = SURESIZ; $plan = 'life';
    } elseif (!empty($g['until'])) {
        $bitis = gmdate('Y-m-d H:i:s', intdiv((int) $g['until'], 1000)); $plan = 'custom';
        if (!gelecekte($bitis)) throw new Hata('hata.alan', 400, ['until']);
    } else {
        $plan = (string) ($g['plan'] ?? '');
        if (!isset(PLANLAR[$plan])) throw new Hata('hata.alan', 400, ['plan']);
        $bitis = sonra(PLANLAR[$plan] * 86400, $suruyor && $e['plan'] !== 'life' ? $e['lic_end'] : null);     // süresizden süreliye geçince süre bugün başlar
    }
    $odeme = !empty($g['payment']) ? odeme_alanlari($g['payment']) : null;
    if ($odeme && !yetkili($ben, 'odeme')) throw new Hata('hata.yetki', 403);
    $brans = brans_al($id, (int) $a['id'], $g);
    Wf::q('INSERT INTO access (user_id, app_id, lic_end, plan, source, updated) VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE lic_end = VALUES(lic_end), plan = VALUES(plan), source = VALUES(source), updated = VALUES(updated)', [$id, $a['id'], $bitis, $plan, 'manual', simdi()]);
    hareket($suruyor ? 'extend' : 'grant', $id, (int) $a['id'], $plan);
    if ($odeme) odeme_yaz($odeme, $id, (int) $a['id'], $plan, (int) $ben['id']);
    iz($suruyor ? 'lic.extend' : 'lic.grant', 'member', $id, $a['name'] . ($plan === 'life' ? ', süresiz' : ', bitiş ' . gmdate('d.m.Y', strtotime($bitis . ' UTC') + 10800)));
    if ($brans) brans_yaz($id, $a, $brans);
}
function uc_y_lisans(int $id): never
{
    $ben = yonetici_sart('lisans'); $u = uye_bul($id); $a = uygulama_id_al(); lisans_ver($ben, $u, $a, govde());
    yanit(['access' => erisim_gorunum($u, $a, erisim($id, (int) $a['id']))]);
}
function uc_y_iptal(int $id): never
{
    yonetici_sart('lisans'); $u = uye_bul($id); $a = uygulama_id_al(); $e = erisim($id, (int) $a['id']);
    if ($e && $e['source'] === 'play' && gelecekte($e['lic_end'])) throw new Hata('hata.play_iptal', 409);     // Play aboneliği buradan kapanmaz, ödeme sürerdi
    Wf::q('UPDATE access SET lic_end = ?, updated = ? WHERE user_id = ? AND app_id = ? AND lic_end IS NOT NULL', [sonra(-1), simdi(), $id, $a['id']]);
    hareket('revoke', $id, (int) $a['id']);
    iz('lic.revoke', 'member', $id, $a['name']);
    yanit(['access' => erisim_gorunum($u, $a, erisim($id, (int) $a['id']))]);
}
function uc_y_deneme(int $id): never
{
    yonetici_sart('lisans'); $u = uye_bul($id); $a = uygulama_id_al();
    Wf::q('INSERT INTO access (user_id, app_id, trial_end, updated) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE trial_end = VALUES(trial_end), updated = VALUES(updated)', [$id, $a['id'], sonra(3600 * (int) $a['trial_hours']), simdi()]);
    hareket('trial', $id, (int) $a['id']);
    iz('trial', 'member', $id, $a['name']);
    yanit(['access' => erisim_gorunum($u, $a, erisim($id, (int) $a['id']))]);
}
function uc_y_engel(int $id): never
{
    $ben = yonetici_sart('uye'); uye_bul($id);
    if ($id === (int) $ben['id']) throw new Hata('hata.yetki', 403);     // yönetici kendini engelleyemez
    yonetici_degil($id);
    $ac = !empty(govde()['on']) ? 1 : 0;
    Wf::q('UPDATE users SET blocked = ? WHERE id = ?', [$ac, $id]);
    if ($ac) Wf::q("UPDATE sessions SET revoked = ?, reason = 'blocked' WHERE user_id = ? AND revoked IS NULL", [simdi(), $id]);
    hareket($ac ? 'block' : 'unblock', $id, null);
    iz($ac ? 'member.block' : 'member.unblock', 'member', $id);
    yanit(['member' => uye_gorunum(uye_bul($id))]);
}
function uc_y_uye_sil(int $id): never
{
    $ben = yonetici_sart('uye_sil'); uye_bul($id);
    if ($id === (int) $ben['id']) throw new Hata('hata.yetki', 403);
    yonetici_degil($id);
    uye_sil($id);
    iz('member.delete', 'member', $id);
    yanit();
}
