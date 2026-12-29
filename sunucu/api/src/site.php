<?php
/* Web sitesi: panelden düzenlenen içerik, geçmişi, görseller ve iletişim mesajları.
 * İçerik bölüm bölüm JSON olarak merkez veritabanında durur. Kaydı olmayan bölüm site-varsayilan.php dosyasından gelir;
 * veritabanına ulaşılamazsa site yine bu ilk hâliyle açılır. */
declare(strict_types=1);

const SITE_GECMIS = 40;                 // bölüm başına saklanan eski hâl
const SITE_GORSEL_EN = 8000000;         // yüklenen dosya (bayt)
const SITE_GORSEL_PIKSEL = 40000000;    // en × boy

function site_sema(): array { static $s = null; return $s ??= require __DIR__ . '/site-sema.php'; }
function site_varsayilan(): array { static $s = null; return $s ??= require __DIR__ . '/site-varsayilan.php'; }
/** public_html klasörü: api'nin bir üstü. */
function site_kok(): string { return dirname(__DIR__, 2); }

/** Site tabloları ilk ihtiyaçta kurulur; var olan veriye dokunmaz, elle kurulum adımı gerektirmez. */
function site_kur(): void
{
    static $oldu = false;
    if ($oldu) return;
    $t = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'; $db = Wf::db();
    $db->exec("CREATE TABLE IF NOT EXISTS site_content (k VARCHAR(30) NOT NULL PRIMARY KEY, body MEDIUMTEXT NOT NULL, updated DATETIME NOT NULL) $t");
    $db->exec("CREATE TABLE IF NOT EXISTS site_history (id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, k VARCHAR(30) NOT NULL, body MEDIUMTEXT NOT NULL, at DATETIME NOT NULL, KEY k_k (k, id)) $t");
    $db->exec("CREATE TABLE IF NOT EXISTS site_messages (id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, at DATETIME NOT NULL, name VARCHAR(80) NOT NULL, phone VARCHAR(30) NOT NULL DEFAULT '', email VARCHAR(190) NOT NULL DEFAULT '',
        topic VARCHAR(90) NOT NULL DEFAULT '', body TEXT NOT NULL, state VARCHAR(10) NOT NULL DEFAULT 'new', note VARCHAR(1000) NOT NULL DEFAULT '', KEY k_at (at)) $t");
    $oldu = true;
    site_gecici_kaldir();
}
/** Kurulumdan kalan "Sitemiz hazırlanıyor" sayfası index.php'nin önüne geçmesin. Yalnız o dosya silinir; başka index.html'e dokunulmaz. */
function site_gecici_kaldir(): void
{
    $y = site_kok() . '/index.html';
    if (is_file($y) && is_file(site_kok() . '/index.php') && filesize($y) < 1000 && str_contains((string) file_get_contents($y), 'Sitemiz hazırlanıyor')) @unlink($y);
}
/** Bütün bölümler: kayıtlı hâl, yoksa ilk hâl. */
function site_icerik(): array
{
    $r = site_varsayilan();
    try {
        foreach (Wf::q('SELECT k, body FROM site_content')->fetchAll() as $s) if (isset($r[$s['k']]) && is_array($j = json_decode($s['body'], true))) $r[$s['k']] = array_replace($r[$s['k']], $j);
    } catch (Throwable $e) { /* tablo yok ya da veritabanına ulaşılamıyor: ilk hâl gösterilir */ }
    // Google Play'e yazılan adresler hep açık kalmalı: "Sayfalar" bölümü bunlar eklenmeden önce kaydedildiyse sona eklenir. Panelden gizlenebilir.
    foreach (site_varsayilan()['sayfalar']['liste'] as $s) if (str_starts_with($s['slug'], 'taktik-tahtam-') && !in_array($s['slug'], array_column($r['sayfalar']['liste'], 'slug'), true)) $r['sayfalar']['liste'][] = $s;
    return $r;
}

// ---------- Denetim ----------
function kisa_ad(string $s): string
{
    $s = strtr(mb_strtolower(strtr($s, ['I' => 'ı', 'İ' => 'i'])), ['ı' => 'i', 'ğ' => 'g', 'ü' => 'u', 'ş' => 's', 'ö' => 'o', 'ç' => 'c', 'â' => 'a', 'î' => 'i', 'û' => 'u']);
    return trim(substr(trim(preg_replace('/[^a-z0-9]+/', '-', $s), '-'), 0, 60), '-');
}
/** Yalnız https/http, site içi, e-posta ve telefon adresleri geçer; "www.ornek.com" yazılırsa https eklenir. */
function link_temizle(string $s): string
{
    $s = trim($s);
    if ($s === '') return '';
    if (preg_match('#^(https?://[^\s"\'<>\\\\]+|mailto:[^\s"\'<>]+|tel:[0-9+ ()-]+|/(?![/\\\\])[^\s"\'<>\\\\]*|\#[\w-]+)$#iu', $s)) return $s;
    return preg_match('#^[a-z0-9-]+(\.[a-z0-9-]+)+(/[^\s"\'<>\\\\]*)?$#i', $s) ? 'https://' . $s : '';
}
/** @param array $alanlar şema @param mixed $v gelen veri. Tanımsız alanlar atılır, uzunluklar sınırlanır. */
function site_temizle(array $alanlar, mixed $v): array
{
    $v = is_array($v) ? $v : []; $r = [];
    foreach ($alanlar as $k => $a) {
        $x = $v[$k] ?? null; $m = is_string($x) || is_numeric($x) ? trim(str_replace(["\r\n", "\r"], "\n", (string) $x)) : '';
        $r[$k] = match ($a['t']) {
            'acik' => (bool) $x,
            'metin' => mb_substr(preg_replace('/\s+/u', ' ', $m), 0, $a['en']),
            'uzun' => mb_substr($m, 0, $a['en']),
            'link' => link_temizle(mb_substr($m, 0, 400)),
            'gorsel' => preg_match('#^/(medya|varlik)/[\w./-]{1,150}\.(webp|jpe?g|png)$#', $m) && !str_contains($m, '..') ? $m : '',
            'secim' => isset($a['secenek'][$m]) ? $m : array_key_first($a['secenek']),
            'satirlar' => array_slice(array_values(array_filter(array_map(fn($s) => is_string($s) ? mb_substr(trim($s), 0, 200) : '', is_array($x) ? $x : explode("\n", $m)), fn($s) => $s !== '')), 0, $a['adet']),
            'kisa_ad', 'uygulama' => kisa_ad($m),
            'liste' => array_map(fn($s) => site_temizle($a['alanlar'], $s), array_slice(is_array($x) ? array_values($x) : [], 0, $a['adet'])),
        };
        if ($a['t'] === 'link' && $m !== '' && $r[$k] === '') throw new Hata('hata.link', 400, [$a['ad']]);
        if (!empty($a['sart']) && $r[$k] === '') throw new Hata('hata.bos', 400, [$a['ad']]);
        if ($a['t'] === 'liste' && isset($a['alanlar']['slug']) && $a['alanlar']['slug']['t'] === 'kisa_ad') {      // adresler boşsa addan üretilir, aynı olanlara sayı eklenir
            $var = [];
            foreach ($r[$k] as $i => $s) { $t = $s['slug'] ?: (kisa_ad($s['ad']) ?: 'sayfa'); $d = $t; for ($n = 2; isset($var[$d]); $n++) $d = $t . '-' . $n; $var[$d] = 1; $r[$k][$i]['slug'] = $d; }
        }
    }
    return $r;
}

// ---------- Yönetim: içerik ----------
function site_bolum(string $k): array { return site_sema()[$k] ?? throw new Hata('hata.bulunamadi', 404); }
function uc_s_icerik(): never
{
    yonetici_sart('site'); site_kur();
    yanit(['schema' => site_sema(), 'content' => site_icerik(), 'unread' => (int) Wf::q("SELECT COUNT(*) FROM site_messages WHERE state = 'new'")->fetchColumn()]);
}
function site_yaz(string $k, array $v): void
{
    $j = json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    $eski = Wf::q('SELECT body FROM site_content WHERE k = ?', [$k])->fetchColumn();
    if ($eski === $j) return;
    Wf::q('INSERT INTO site_history (k, body, at) VALUES (?, ?, ?)', [$k, $eski !== false ? $eski : json_encode(site_varsayilan()[$k], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), simdi()]);
    Wf::q('INSERT INTO site_content (k, body, updated) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE body = VALUES(body), updated = VALUES(updated)', [$k, $j, simdi()]);
    $sinir = Wf::q('SELECT id FROM site_history WHERE k = ? ORDER BY id DESC LIMIT 1 OFFSET ' . SITE_GECMIS, [$k])->fetchColumn();
    if ($sinir) Wf::q('DELETE FROM site_history WHERE k = ? AND id <= ?', [$k, $sinir]);
}
function uc_s_kaydet(string $k): never
{
    yonetici_sart('site'); $b = site_bolum($k); site_kur();
    $g = govde()['data'] ?? null;
    if (!is_array($g)) throw new Hata('hata.govde');
    site_yaz($k, site_temizle($b['alanlar'], $g));
    iz('site.save', 'site', null, $b['ad']);
    yanit(['data' => site_icerik()[$k]]);
}
function uc_s_gecmis(string $k): never
{
    yonetici_sart('site'); site_bolum($k); site_kur();
    yanit(['history' => array_map(fn($r) => ['id' => (int) $r['id'], 'at' => ms($r['at'])], Wf::q('SELECT id, at FROM site_history WHERE k = ? ORDER BY id DESC', [$k])->fetchAll())]);
}
/** Eski hâle döner. Şimdiki hâl de geçmişe girer; geri dönüş de geri alınabilir. */
function uc_s_geri(string $k): never
{
    yonetici_sart('site'); $b = site_bolum($k); site_kur();
    $j = Wf::q('SELECT body FROM site_history WHERE k = ? AND id = ?', [$k, (int) (govde()['id'] ?? 0)])->fetchColumn();
    if ($j === false) throw new Hata('hata.bulunamadi', 404);
    site_yaz($k, site_temizle($b['alanlar'], json_decode($j, true)));
    iz('site.restore', 'site', null, $b['ad']);
    yanit(['data' => site_icerik()[$k]]);
}

// ---------- Yönetim: görseller ----------
function medya_klasoru(): string
{
    $k = site_kok() . '/medya';
    if (!is_dir($k) && !@mkdir($k, 0755, true)) throw new Hata('hata.medya_yazilamadi', 500);
    return $k;
}
/** Görsel, isteğin gövdesi olarak gelir. Yeniden kodlanır: içindeki konum ve cihaz bilgisi silinir, resim dışında bir şey saklanamaz. */
function uc_s_gorsel_yukle(): never
{
    yonetici_sart('site');
    $ham = (string) file_get_contents('php://input', false, null, 0, SITE_GORSEL_EN + 1);
    if (strlen($ham) > SITE_GORSEL_EN) throw new Hata('hata.medya_buyuk', 413);
    $b = @getimagesizefromstring($ham);
    if (!$b || !in_array($b[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP], true)) throw new Hata('hata.medya_tur');
    if ($b[0] * $b[1] > SITE_GORSEL_PIKSEL) throw new Hata('hata.medya_buyuk', 413);
    if (!function_exists('imagecreatefromstring') || !($r = @imagecreatefromstring($ham))) throw new Hata('hata.medya_tur');
    $w = imagesx($r); $o = min(1, 1920 / max($w, imagesy($r)));
    imagepalettetotruecolor($r);
    if ($o < 1) { $r2 = imagescale($r, max(1, (int) round($w * $o)), max(1, (int) round(imagesy($r) * $o)), IMG_BICUBIC); if ($r2) $r = $r2; }
    imagealphablending($r, false); imagesavealpha($r, true);
    $webp = function_exists('imagewebp'); $ad = gmdate('Ymd') . '-' . bin2hex(random_bytes(6)) . ($webp ? '.webp' : '.png'); $yol = medya_klasoru() . '/' . $ad;
    if (!($webp ? @imagewebp($r, $yol, 84) : @imagepng($r, $yol))) throw new Hata('hata.medya_yazilamadi', 500);
    @chmod($yol, 0644);
    iz('image.add', 'site', null, $ad);
    yanit(['url' => '/medya/' . $ad, 'width' => imagesx($r), 'height' => imagesy($r)], 201);
}
function uc_s_gorseller(): never
{
    yonetici_sart('site');
    $f = glob(medya_klasoru() . '/*.{webp,png,jpg}', GLOB_BRACE) ?: []; usort($f, fn($a, $b) => filemtime($b) <=> filemtime($a));
    $kul = json_encode(site_icerik(), JSON_UNESCAPED_SLASHES);
    yanit(['images' => array_map(fn($y) => ['url' => '/medya/' . basename($y), 'size' => filesize($y), 'at' => filemtime($y) * 1000, 'used' => str_contains($kul, '/medya/' . basename($y))], array_slice($f, 0, 500))]);
}
function uc_s_gorsel_sil(string $ad): never
{
    yonetici_sart('site'); $y = medya_klasoru() . '/' . $ad;
    if (!is_file($y)) throw new Hata('hata.bulunamadi', 404);
    if (str_contains(json_encode(site_icerik(), JSON_UNESCAPED_SLASHES), '/medya/' . $ad)) throw new Hata('hata.medya_kullanimda', 409);
    if (!@unlink($y)) throw new Hata('hata.medya_yazilamadi', 500);
    iz('image.delete', 'site', null, $ad);
    yanit();
}

// ---------- İletişim mesajları ----------
function mesaj_gorunum(array $r): array { return ['id' => (int) $r['id'], 'at' => ms($r['at']), 'name' => $r['name'], 'phone' => $r['phone'], 'email' => $r['email'], 'topic' => $r['topic'], 'text' => $r['body'], 'state' => $r['state'], 'note' => $r['note']]; }
/** Sitedeki iletişim formu. Gizli "website" alanını yalnız robotlar doldurur; onlara da "gönderildi" denir ama kayıt açılmaz. */
function uc_mesaj(): never
{
    if (alan('website') !== '') yanit([], 201);
    $ad = alan('name', 80); $tel = preg_replace('/[^0-9+ ()-]/', '', alan('phone', 30)); $e = mb_strtolower(alan('email', 190)); $m = alan('text', 4000); $konu = alan('topic', 90);
    if (mb_strlen($ad) < 2) throw new Hata('hata.mesaj_ad');
    if ($e !== '' && !filter_var($e, FILTER_VALIDATE_EMAIL)) throw new Hata('hata.eposta');
    if (strlen(preg_replace('/\D/', '', $tel)) < 10 && $e === '') throw new Hata('hata.mesaj_iletisim');
    if (mb_strlen($m) < 5) throw new Hata('hata.mesaj_bos');
    hiz('mesaj:' . ip(), 5, 60); hiz('mesaj:hepsi', 60, 60); site_kur();
    Wf::q('INSERT INTO site_messages (at, name, phone, email, topic, body) VALUES (?, ?, ?, ?, ?, ?)', [simdi(), $ad, $tel, $e, $konu, $m]);
    yoneticilere(Wf::metin('posta.mesaj.konu', $ad), Wf::metin('posta.mesaj.govde', $ad, $tel ?: '-', $e ?: '-', $konu ?: '-', $m));
    yanit([], 201);
}
function uc_s_mesajlar(): never
{
    yonetici_sart('mesaj'); site_kur();
    yanit(['messages' => array_map('mesaj_gorunum', Wf::q('SELECT * FROM site_messages ORDER BY id DESC LIMIT 500')->fetchAll())]);
}
function mesaj_bul(int $id): array { return Wf::q('SELECT * FROM site_messages WHERE id = ?', [$id])->fetch() ?: throw new Hata('hata.bulunamadi', 404); }
function uc_s_mesaj_guncelle(int $id): never
{
    yonetici_sart('mesaj'); site_kur(); $r = mesaj_bul($id); $g = govde();
    $d = in_array($g['state'] ?? '', ['new', 'read', 'done'], true) ? $g['state'] : $r['state'];
    Wf::q('UPDATE site_messages SET state = ?, note = ? WHERE id = ?', [$d, array_key_exists('note', $g) ? alan('note', 1000) : $r['note'], $id]);
    yanit(['message' => mesaj_gorunum(mesaj_bul($id))]);
}
function uc_s_mesaj_sil(int $id): never
{
    yonetici_sart('mesaj'); site_kur(); mesaj_bul($id);
    Wf::q('DELETE FROM site_messages WHERE id = ?', [$id]);
    iz('message.delete', 'message', $id);
    yanit();
}
