<?php
/* WebFabrik vitrin sitesi. İçerik api/src/site.php üzerinden merkez veritabanından okunur; panelden kaydedilen anında görünür. */
declare(strict_types=1);

const API = __DIR__ . '/../api/src/';
require_once API . 'cekirdek.php';
require_once API . 'site.php';

function e(mixed $s): string { return htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
/** Dosya değişince adresi de değişir; ziyaretçide eski görünüm kalmaz. */
function varlik(string $y): string { $t = @filemtime(site_kok() . $y); return $y . ($t ? '?v=' . dechex($t) : ''); }
/** 1280 piksellik örnek ekranın küçük hâli varsa listelerde o kullanılır. */
function kucuk(string $y): string { $k = preg_replace('#^(/varlik/ekran/[\w-]+)\.webp$#', '$1-k.webp', $y); return is_file(site_kok() . $k) ? $k : $y; }
function resim(string $y, string $alt, string $sinif = '', bool $hemen = false, string $sizes = '(max-width: 700px) 92vw, 600px'): string
{
    if ($y === '') return '';
    $k = kucuk($y); $ek = $k !== $y ? ' srcset="' . e(varlik($k)) . ' 640w, ' . e(varlik($y)) . ' 1280w" sizes="' . e($sizes) . '" width="1280" height="800"' : '';
    return '<img src="' . e(varlik($y)) . '"' . $ek . ' alt="' . e($alt) . '"' . ($sinif ? ' class="' . $sinif . '"' : '') . ($hemen ? '' : ' loading="lazy"') . ' decoding="async">';
}
/** Paneldeki düz yazı: boş satır paragraf, "## " ara başlık, "- " madde olur; adresler bağlantıya dönüşür. HTML çalışmaz. */
function yazi(string $m): string
{
    $satir = fn(string $s) => preg_replace_callback('#(https?://[^\s<]+[^\s<.,;:!?)])|([\w.+-]+@[\w-]+(?:\.[\w-]+)+)#u', fn($x) => !empty($x[2]) ? "<a href=\"mailto:$x[2]\">$x[2]</a>" : "<a href=\"$x[1]\" rel=\"noopener\">$x[1]</a>", e($s));
    $r = '';
    foreach (preg_split('/\n\s*\n/', trim($m)) as $blok) {
        $madde = []; $par = [];
        $bosalt = function () use (&$r, &$madde, &$par) { if ($madde) $r .= '<ul>' . implode('', $madde) . '</ul>'; if ($par) $r .= '<p>' . implode('<br>', $par) . '</p>'; $madde = $par = []; };
        foreach (explode("\n", $blok) as $s) {
            if (preg_match('/^##\s*(.+)$/u', $s, $x)) { $bosalt(); $r .= '<h2>' . $satir($x[1]) . '</h2>'; }
            elseif (preg_match('/^-\s+(.+)$/u', $s, $x)) { if ($par) $bosalt(); $madde[] = '<li>' . $satir($x[1]) . '</li>'; }
            elseif (trim($s) !== '') { if ($madde) $bosalt(); $par[] = $satir($s); }
        }
        $bosalt();
    }
    return $r;
}
function wa(array $c, string $m = 'Merhaba, WebFabrik sitesinden yazıyorum.'): string { $n = preg_replace('/\D/', '', $c['genel']['whatsapp']); return $n ? "https://wa.me/$n?text=" . rawurlencode($m) : '/iletisim/'; }
function gorunen(array $l): array { return array_values(array_filter($l, fn($x) => !empty($x['gorunur']))); }
function bul(array $l, string $slug): ?array { foreach (gorunen($l) as $x) if ($x['slug'] === $slug) return $x; return null; }
const IKON = [
    'ok' => '<path d="M5 12h14M13 6l6 6-6 6"/>', 'tik' => '<path d="M5 12.500l4.500 4.500L19 7.500"/>', 'menu' => '<path d="M4 7h16M4 12h16M4 17h16"/>', 'arti' => '<path d="M12 5v14M5 12h14"/>',
    'wa' => '<path d="M4 20l1.200-4.200A8 8 0 1 1 8.300 19z"/><path d="M9 8.500c-.5 3 3.500 7 6.500 6.500l.5-1.800-2.200-1-1 1c-1-.5-1.800-1.300-2.300-2.300l1-1-1-2.200z" fill="currentColor" stroke="none"/>',
];
function ikon(string $n): string { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . IKON[$n] . '</svg>'; }
function sayfa_adresi(string $yol): string { return 'https://webfabrik.com.tr' . $yol; }

function site_hazirla(): array
{
    $y = getenv('WF_CONFIG') ?: dirname(site_kok()) . '/webfabrik-ayar/config.php';
    if (is_file($y)) Wf::$ayar = require $y;
    return site_icerik();
}
/** Uygulamanın fiyatı, deneme süresi ve mağaza bağlantıları yönetimdeki uygulama kaydından gelir. */
function uygulama_kaydi(string $slug): ?array { try { return Wf::q('SELECT * FROM apps WHERE slug = ?', [$slug])->fetch() ?: null; } catch (Throwable $e) { return null; } }

function site_goster(string $rota): void
{
    $host = strtolower((string) ($_SERVER['HTTP_HOST'] ?? ''));
    $guvenli = ($_SERVER['HTTPS'] ?? 'off') !== 'off' || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
    if (in_array($host, ['webfabrik.com.tr', 'www.webfabrik.com.tr'], true) && (!$guvenli || $host !== 'webfabrik.com.tr') && ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'GET') { header('Location: https://webfabrik.com.tr' . ($_SERVER['REQUEST_URI'] ?? '/'), true, 301); return; }
    $c = site_hazirla(); $ad = (string) ($_GET['ad'] ?? ''); $x = null; $yol = $rota === 'ana' ? '/' : "/$rota/"; $kod = 200;
    if ($ad !== '' && $rota !== 'ana') {
        $x = isset($c[$rota === 'sayfa' ? 'sayfalar' : $rota]['liste']) ? bul($c[$rota === 'sayfa' ? 'sayfalar' : $rota]['liste'], $ad) : null;
        if ($x) { $yol .= $ad . '/'; $rota .= '-tek'; } else $rota = 'yok';
    } elseif ($rota === 'sayfa') $rota = 'yok';
    if ($rota === 'yok') { $kod = 404; http_response_code(404); }
    $marka = 'WebFabrik';
    [$baslik, $tanim, $gorsel] = match ($rota) {
        'cozumler' => ["Çözümler | $marka", $c['anasayfa']['cozum_alt'], ''], 'cozumler-tek' => [$x['ad'] . " | $marka", $x['kisa'], $x['gorsel']],
        'uygulamalar' => ["Uygulamalar | $marka", 'WebFabrik tarafından geliştirilen uygulamalar.', ''], 'uygulamalar-tek' => [$x['ad'] . " | $marka", $x['kisa'], $x['ekran1']],
        'iletisim' => ["İletişim | $marka", $c['anasayfa']['son_alt'], ''], 'sayfa-tek' => [$x['ad'] . " | $marka", mb_substr(preg_replace('/\s+/u', ' ', str_replace(['##', '- '], '', $x['metin'])), 0, 160), $x['gorsel']],
        'yok' => ["Sayfa bulunamadı | $marka", '', ''], default => [$c['seo']['baslik'], $c['seo']['aciklama'], ''],
    };
    $gorsel = $gorsel ?: $c['seo']['gorsel'];
    header('Content-Type: text/html; charset=utf-8'); header('Cache-Control: no-cache');
    header('X-Content-Type-Options: nosniff'); header('Referrer-Policy: strict-origin-when-cross-origin');
    header("Content-Security-Policy: default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'; base-uri 'self'; form-action 'self'");
    require __DIR__ . '/kabuk.php';
}
function site_haritasi(): void
{
    $c = site_hazirla(); header('Content-Type: application/xml; charset=utf-8');
    $y = ['/', '/cozumler/', '/uygulamalar/', '/iletisim/'];
    foreach (['cozumler' => 'cozumler', 'uygulamalar' => 'uygulamalar', 'sayfalar' => 'sayfa'] as $b => $k) foreach (gorunen($c[$b]['liste']) as $x) $y[] = "/$k/{$x['slug']}/";
    echo '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . implode('', array_map(fn($u) => '<url><loc>' . e(sayfa_adresi($u)) . '</loc></url>', $y)) . '</urlset>';
}
