<?php
// Yalnız test: PHP'nin yerleşik sunucusunda /api/... isteklerini canlıdaki gibi api/index.php'ye yollar.
// Var olan dosyalar (kurulum.html) doğrudan verilir; src klasörü kapalıdır (.htaccess'teki kurallar).
$p = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if (preg_match('#^/api/([\w.-]+\.html)$#', $p, $m) && is_file(__DIR__ . '/../sunucu/api/' . $m[1])) { header('Content-Type: text/html; charset=utf-8'); readfile(__DIR__ . '/../sunucu/api/' . $m[1]); return; }
$_SERVER['SCRIPT_NAME'] = '/api/index.php';
require __DIR__ . '/../sunucu/api/index.php';
