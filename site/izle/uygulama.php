<?php
/* Ana ekrana eklenen sayfanın tanımı. iPhone bildirimi yalnız ana ekrana eklenen sayfada verir; başlangıç adresi grubun bağlantısını taşır. */
declare(strict_types=1);
$g = is_string($_GET['g'] ?? null) && preg_match('/^[a-f0-9]{32}$/D', $_GET['g']) ? $_GET['g'] : '';
header('Content-Type: application/manifest+json; charset=utf-8');
echo json_encode(['name' => 'Taktik ödevi', 'short_name' => 'Taktik ödevi', 'lang' => 'tr', 'id' => '/izle/', 'scope' => '/izle/', 'start_url' => '/izle/' . ($g ? '?g=' . $g : ''), 'display' => 'standalone', 'background_color' => '#F4F7F2', 'theme_color' => '#0F1728',
    'icons' => [['src' => '/izle/ikon-192.png', 'sizes' => '192x192', 'type' => 'image/png'], ['src' => '/izle/ikon-512.png', 'sizes' => '512x512', 'type' => 'image/png']]], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
