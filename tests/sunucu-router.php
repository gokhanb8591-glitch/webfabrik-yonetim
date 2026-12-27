<?php
// Yalnız test: PHP'nin yerleşik sunucusunda /api/... isteklerini canlıdaki gibi api/index.php'ye yollar.
// Var olan dosyalar (kurulum.html) doğrudan verilir; src klasörü kapalıdır (.htaccess'teki kurallar).
$p = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if (preg_match('#^/api/([\w.-]+\.html)$#', $p, $m) && is_file(__DIR__ . '/../sunucu/api/' . $m[1])) { header('Content-Type: text/html; charset=utf-8'); readfile(__DIR__ . '/../sunucu/api/' . $m[1]); return; }
// Oyuncunun ödev sayfası (site/izle)
if (preg_match('#^/izle/([\w./-]*)$#', $p, $m) && !str_contains($m[1], '..')) {
    $f = __DIR__ . '/../site/izle/' . ($m[1] === '' ? 'index.php' : $m[1]);
    if (!is_file($f)) { http_response_code(404); return; }
    if (str_ends_with($f, '.php')) { require $f; return; }
    header('Content-Type: ' . (['js' => 'text/javascript', 'css' => 'text/css', 'png' => 'image/png'][pathinfo($f, PATHINFO_EXTENSION)] ?? 'text/plain') . '; charset=utf-8'); readfile($f); return;
}
$_SERVER['SCRIPT_NAME'] = '/api/index.php';
require __DIR__ . '/../sunucu/api/index.php';
