<?php
/* Oyuncunun ödev sayfası. Hocanın gönderdiği bağlantı buraya açılır: /izle/?g=GRUP. Yalnız arayüzdür; içerik /api/btt/v1/watch'tan gelir.
 * 3D saha ve tahta dosyaları uygulamadan gelir (v-SÜRÜM klasörü): Bulut Taktik Tahtam deposunda araclar/izle-paketi.sh hazırlar. */
declare(strict_types=1);
$v = require __DIR__ . '/surum.php';
$g = is_string($_GET['g'] ?? null) && preg_match('/^[a-f0-9]{32}$/D', $_GET['g']) ? $_GET['g'] : '';
$n = @filemtime(__DIR__ . '/odev.js') ?: 1;
header('Content-Type: text/html; charset=utf-8');
// Bazı barındırma ayarlarında .htaccess'teki başlıklar PHP sayfalarına uygulanmaz; burada da yazılır.
foreach (["Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    'Referrer-Policy: no-referrer', 'X-Content-Type-Options: nosniff', 'X-Frame-Options: DENY', 'X-Robots-Tag: noindex, nofollow', 'Cache-Control: no-cache'] as $b) header($b);
?><!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow">
<meta name="theme-color" content="#0F1728">
<title>Taktik ödevi</title>
<meta property="og:title" content="Taktik ödevi">
<meta property="og:description" content="Hareketi 3D izle, soruları yanıtla.">
<link rel="icon" href="/izle/v-<?= $v ?>/img/logo.png">
<link rel="apple-touch-icon" href="/izle/ikon-180.png">
<?php if ($g): ?><link rel="manifest" href="/izle/uygulama.php?g=<?= $g ?>">
<?php endif; ?>
<link rel="stylesheet" href="/izle/v-<?= $v ?>/css/taktik.css">
<link rel="stylesheet" href="/izle/odev.css?<?= $n ?>">
</head>
<body>
<div id="izle"><div class="tk-load"><img src="/izle/v-<?= $v ?>/img/logo.png" alt="" width="112" height="112"><b>Taktik ödevi</b><span>Açılıyor…</span></div></div>
<noscript><p class="tk-msg">Bu sayfa için tarayıcında JavaScript açık olmalı.</p></noscript>
<?php foreach (['lang/tr', 'js/i18n', 'js/core', 'js/orders', 'js/olcu', 'js/show'] as $s): ?>
<script src="/izle/v-<?= $v ?>/<?= $s ?>.js"></script>
<?php endforeach; ?>
<script src="/izle/odev.js?<?= $n ?>"></script>
</body>
</html>
