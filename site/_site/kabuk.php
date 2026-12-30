<?php /* Bütün sayfaların ortak çerçevesi: üst menü, içerik, alt bilgi. Değişkenler site_goster() içinden gelir. */
$g = $c['genel']; $menu = ['/cozumler/' => 'Çözümler', '/uygulamalar/' => 'Uygulamalar', '/#surec' => 'Nasıl çalışıyoruz', '/iletisim/' => 'İletişim'];
if (!$c['anasayfa']['surec_acik']) unset($menu['/#surec']); if (!gorunen($c['uygulamalar']['liste'])) unset($menu['/uygulamalar/']); ?>
<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= e($baslik) ?></title>
<meta name="description" content="<?= e($tanim) ?>">
<?php if ($c['seo']['gizle'] || $kod === 404): ?><meta name="robots" content="noindex"><?php else: ?><link rel="canonical" href="<?= e(sayfa_adresi($yol)) ?>"><?php endif ?>
<meta property="og:type" content="website"><meta property="og:locale" content="tr_TR"><meta property="og:site_name" content="WebFabrik">
<meta property="og:title" content="<?= e($baslik) ?>"><meta property="og:description" content="<?= e($tanim) ?>"><meta property="og:url" content="<?= e(sayfa_adresi($yol)) ?>">
<?php if ($gorsel): ?><meta property="og:image" content="<?= e(sayfa_adresi($gorsel)) ?>"><meta name="twitter:card" content="summary_large_image"><?php endif ?>
<meta name="theme-color" content="#00a79d">
<link rel="icon" href="<?= varlik('/varlik/ikon-48.png') ?>" sizes="48x48"><link rel="apple-touch-icon" href="<?= varlik('/varlik/ikon-192.png') ?>">
<link rel="preload" href="/varlik/font/onest-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="<?= varlik('/varlik/site.css') ?>">
<script src="<?= varlik('/varlik/site.js') ?>" defer></script>
</head>
<body class="s-<?= e($rota) ?>">
<a class="atla" href="#icerik">İçeriğe geç</a>
<?php if ($g['duyuru_acik'] && $g['duyuru'] !== ''): ?><div class="duyuru"><?= $g['duyuru_link'] ? '<a href="' . e($g['duyuru_link']) . '">' . e($g['duyuru']) . '</a>' : e($g['duyuru']) ?></div><?php endif ?>
<header class="ust"><div class="ic">
<a class="logo" href="/"><img src="<?= varlik('/varlik/logo.png') ?>" alt="WebFabrik" width="720" height="133"></a>
<button class="ac" type="button" aria-expanded="false" aria-controls="menu"><?= ikon('menu') ?><span>Menü</span></button>
<nav id="menu"><?php foreach ($menu as $h => $t): ?><a href="<?= $h ?>"<?= $yol !== '/' && str_starts_with($yol, $h) ? ' aria-current="page"' : '' ?>><?= $t ?></a><?php endforeach ?>
<a class="dg koyu" href="<?= e(wa($c)) ?>"><?= $g['whatsapp'] ? ikon('wa') . 'WhatsApp\'tan yazın' : 'Bize yazın' ?></a></nav>
</div></header>
<main id="icerik"><?php require __DIR__ . '/sayfalar/' . $rota . '.php' ?></main>
<?php if ($rota !== 'iletisim' && $kod === 200): ?>
<section class="son"><div class="ic"><h2><?= e($c['anasayfa']['son_baslik']) ?></h2><div><p><?= e($c['anasayfa']['son_alt']) ?></p><p class="dgl"><a class="dg koyu" href="<?= e(wa($c, isset($x['ad']) && $rota !== 'sayfa-tek' ? "Merhaba, {$x['ad']} hakkında bilgi almak istiyorum." : 'Merhaba, WebFabrik sitesinden yazıyorum.')) ?>"><?= $g['whatsapp'] ? ikon('wa') . 'WhatsApp\'tan yazın' : 'Bize yazın' ?></a><?php if ($g['whatsapp']): ?><a class="dg cizgi" href="/iletisim/">Form doldurun</a><?php endif ?></p></div></div></section>
<?php endif ?>
<footer class="alt"><div class="ic">
<div class="altust"><div><img src="<?= varlik('/varlik/logo-acik.png') ?>" alt="WebFabrik" width="720" height="133" loading="lazy"><p><?= e($g['alt_yazi']) ?></p></div>
<nav aria-label="Çözümler"><h3>Çözümler</h3><?php foreach (array_slice(gorunen($c['cozumler']['liste']), 0, 6) as $s): ?><a href="/cozumler/<?= e($s['slug']) ?>/"><?= e($s['ad']) ?></a><?php endforeach ?><a href="/cozumler/">Hepsini görün</a></nav>
<nav aria-label="WebFabrik"><h3>WebFabrik</h3><?php foreach (gorunen($c['uygulamalar']['liste']) as $s): ?><a href="/uygulamalar/<?= e($s['slug']) ?>/"><?= e($s['ad']) ?></a><?php endforeach ?><?php foreach (gorunen($c['sayfalar']['liste']) as $s): ?><a href="/sayfa/<?= e($s['slug']) ?>/"><?= e($s['ad']) ?></a><?php endforeach ?></nav>
<div><h3>İletişim</h3><?php if ($g['telefon']): ?><a href="tel:<?= e(preg_replace('/[^0-9+]/', '', $g['telefon'])) ?>"><?= e($g['telefon']) ?></a><?php endif ?><?php if ($g['eposta']): ?><a href="mailto:<?= e($g['eposta']) ?>"><?= e($g['eposta']) ?></a><?php endif ?><?php if ($g['whatsapp']): ?><a href="<?= e(wa($c)) ?>">WhatsApp</a><?php endif ?>
<?php foreach (['instagram' => 'Instagram', 'facebook' => 'Facebook', 'youtube' => 'YouTube', 'linkedin' => 'LinkedIn'] as $k => $t) if ($g[$k]) echo '<a href="' . e($g[$k]) . '" rel="noopener">' . $t . '</a>' ?><?php if ($g['adres']): ?><p><?= e($g['adres']) ?></p><?php endif ?></div></div>
<p class="kunye">© <?= date('Y') ?> WebFabrik. Örnek ekranlardaki firma adları ve bilgiler temsilidir.</p>
</div></footer>
</body>
</html>
