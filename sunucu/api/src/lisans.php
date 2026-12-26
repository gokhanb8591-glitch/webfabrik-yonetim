<?php
/* Web sitesi lisansları: müşterinin sitesine yazılan, alan adına bağlı anahtar ve sitenin lisansını sorduğu uç.
 * Süre, diğer uygulamalar gibi access tablosundadır; panelden aynı yerden açılır ve uzatılır. Bir üyenin bir üründe tek anahtarı olur, anahtar birkaç alan adında çalışabilir. */
declare(strict_types=1);

const SITE_EK_GUN = 15;                             // süre bitince sitenin panelinin kilitlenmesine kadar geçen gün
const SURESIZ = '2099-12-31 20:59:59';              // süresiz lisansın bitişi (plan: life)
const SITE_ILK_URUN = ['haber-sitesi', 'Haber sitesi'];

/** Tablolar ilk ihtiyaçta kurulur; var olan veriye dokunmaz. İlk kurulumda haber sitesi ürünü işaretlenir, yoksa eklenir. */
function lisans_kur(): void
{
    static $oldu = false;
    if ($oldu) return;
    $t = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'; $db = Wf::db();
    $db->exec("CREATE TABLE IF NOT EXISTS site_keys (user_id BIGINT UNSIGNED NOT NULL, app_id INT UNSIGNED NOT NULL, licence_key CHAR(22) NOT NULL, domains VARCHAR(500) NOT NULL, created DATETIME NOT NULL, seen DATETIME NULL, seen_domain VARCHAR(190) NOT NULL DEFAULT '', PRIMARY KEY (user_id, app_id), UNIQUE KEY u_key (licence_key)) $t");
    if (!$db->query("SHOW TABLES LIKE 'site_apps'")->fetch()) {
        $db->exec("CREATE TABLE IF NOT EXISTS site_apps (app_id INT UNSIGNED NOT NULL PRIMARY KEY) $t");
        // Ürün panelden daha önce eklenmiş olabilir.
        $id = Wf::q("SELECT id FROM apps WHERE slug IN (?, 'trakya360') ORDER BY slug LIMIT 1", [SITE_ILK_URUN[0]])->fetchColumn();
        if (!$id) {
            Wf::q("INSERT IGNORE INTO apps (slug, name, prices, max_devices, created) VALUES (?, ?, '{}', 0, ?)", [...SITE_ILK_URUN, simdi()]);
            $id = Wf::q('SELECT id FROM apps WHERE slug = ?', [SITE_ILK_URUN[0]])->fetchColumn();
        }
        Wf::q('INSERT IGNORE INTO site_apps (app_id) VALUES (?)', [$id]);
    }
    $oldu = true;
}
function site_urunu(int $uygId): bool
{
    static $l = null;
    if ($l === null) { lisans_kur(); $l = array_map('intval', Wf::q('SELECT app_id FROM site_apps')->fetchAll(PDO::FETCH_COLUMN)); }
    return in_array($uygId, $l, true);
}
/** Telefondaki yönetim uygulaması bu alanı göndermez; gönderilmeyince işaret değişmez. */
function site_urunu_yaz(int $uygId): void
{
    lisans_kur();
    if (!array_key_exists('site', govde())) return;
    Wf::q(!empty(govde()['site']) ? 'INSERT IGNORE INTO site_apps (app_id) VALUES (?)' : 'DELETE FROM site_apps WHERE app_id = ?', [$uygId]);
}

/** "https://www.Ornek.com/haber" → "ornek.com"; geçersizse boş. */
function alan_adi(string $s): string
{
    $s = preg_replace(['#^[a-z]+://#', '#[/:?\#].*$#s', '#^www\.#'], '', strtolower(trim($s)));
    return strlen($s) <= 190 && preg_match('/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z0-9-]{2,}$/', $s) ? $s : '';
}
/** Karışan harf ve rakamlar (0 O 1 I) kullanılmaz: WF-XXXX-XXXX-XXXX-XXXX */
function anahtar_uret(): string
{
    $h = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; $s = '';
    for ($i = 0; $i < 16; $i++) $s .= ($i % 4 ? '' : '-') . $h[random_int(0, 31)];
    return 'WF' . $s;
}
function anahtar_gorunum(array $k): array
{
    return ['appId' => (int) $k['app_id'], 'key' => $k['licence_key'], 'domains' => explode(',', $k['domains']), 'seen' => ms($k['seen']), 'seenDomain' => $k['seen_domain'], 'seenOk' => in_array($k['seen_domain'], explode(',', $k['domains']), true)];
}
function uye_anahtarlari(int $id): array
{
    lisans_kur();
    return array_map('anahtar_gorunum', Wf::q('SELECT * FROM site_keys WHERE user_id = ?', [$id])->fetchAll());
}

/** Anahtar oluşturur ya da alan adlarını değiştirir. renew: eski anahtar geçersiz olur, yenisi verilir. */
function uc_y_site_anahtari(int $id): never
{
    yonetici_sart('lisans'); uye_bul($id); $a = uygulama_id_al(); $g = govde();
    if (!site_urunu((int) $a['id'])) throw new Hata('hata.site_urunu');
    $ham = array_filter(preg_split('/[\s,;]+/', alan('domains', 1000)), 'strlen'); $l = array_values(array_unique(array_map('alan_adi', $ham)));
    if (!$l || in_array('', $l, true) || count($l) > 5 || strlen(implode(',', $l)) > 500) throw new Hata('hata.alan_adi');
    $eski = Wf::q('SELECT * FROM site_keys WHERE user_id = ? AND app_id = ?', [$id, $a['id']])->fetch(); $yeni = !$eski || !empty($g['renew']);
    Wf::q('INSERT INTO site_keys (user_id, app_id, licence_key, domains, created) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE licence_key = VALUES(licence_key), domains = VALUES(domains)',
        [$id, $a['id'], $yeni ? anahtar_uret() : $eski['licence_key'], implode(',', $l), simdi()]);
    iz($yeni ? 'site.key' : 'site.domain', 'member', $id, $a['name'] . ', ' . implode(', ', $l));
    yanit(['keys' => uye_anahtarlari($id)]);
}

/** Müşterinin sitesi sorar. state: active, trial, expired, none (süre verilmemiş), blocked, domain (başka alan adı), unknown (anahtar yok).
 * lockAt: sitenin paneli bu andan sonra kilitlenir. domain ve unknown için null döner; site kendi ek süresini sayar. */
function uc_site_lisansi(): never
{
    hiz('site-lisans:' . ip(), 120);
    lisans_kur(); $d = alan_adi(alan('domain', 250));
    $k = Wf::q('SELECT * FROM site_keys WHERE licence_key = ?', [strtoupper(alan('key', 40))])->fetch();
    if (!$k) yanit(['state' => 'unknown', 'end' => null, 'lifetime' => false, 'lockAt' => null]);
    Wf::q('UPDATE site_keys SET seen = ?, seen_domain = ? WHERE licence_key = ?', [simdi(), $d, $k['licence_key']]);
    if (!in_array($d, explode(',', $k['domains']), true)) yanit(['state' => 'domain', 'end' => null, 'lifetime' => false, 'lockAt' => null]);
    $e = erisim((int) $k['user_id'], (int) $k['app_id']); $durum = durum_hesapla(uye_bul((int) $k['user_id']), $e);
    $bitis = max($e['lic_end'] ?? '', $e['trial_end'] ?? '') ?: null; $suresiz = $durum === 'licensed' && $e['plan'] === 'life';
    $kilit = $durum === 'blocked' ? simdi() : ($suresiz ? null : sonra(SITE_EK_GUN * 86400, $bitis ?? $k['created']));
    yanit(['state' => $durum === 'licensed' ? 'active' : $durum, 'end' => $suresiz ? null : ms($bitis), 'lifetime' => $suresiz, 'lockAt' => ms($kilit)]);
}
