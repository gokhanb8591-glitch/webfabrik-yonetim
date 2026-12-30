<?php
/* Google ve Apple ile giriş. Gizli anahtar gerekmez: kimlik belirtecinin imzası Google'ın ve Apple'ın herkese açık anahtarlarıyla denetlenir.
 * Google: uygulama belirteci telefondaki Google hesabından alır, /v1/auth/google ucuna gönderir.
 * Apple: Android'de yalnız tarayıcıyla olur. Uygulama /start ile adres alır, Apple sonucu /return ucuna gönderir, sayfa uygulamaya tek kullanımlık
 * kodla döner, uygulama kodu ve yalnız kendisinin bildiği doğrulayıcıyı /v1/auth/apple ucuna verip oturum açar. */
declare(strict_types=1);

const GIRIS_DAKIKA = 15;       // başlatılan girişin tamamlanma süresi
const GIRIS_ANAHTARLAR = ['google' => 'https://www.googleapis.com/oauth2/v3/certs', 'apple' => 'https://appleid.apple.com/auth/keys'];

function google_acik(): bool { return !empty(Wf::$ayar['google_istemciler']); }
function apple_acik(): bool { return !empty(Wf::$ayar['apple']['servis']) && !empty(Wf::$ayar['apple']['donus']); }

/** Tablolar ilk ihtiyaçta kurulur; var olan veriye dokunmaz, elle kurulum adımı gerektirmez. */
function giris_kur(): void
{
    static $oldu = false;
    if ($oldu) return;
    $t = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'; $db = Wf::db();
    $db->exec("CREATE TABLE IF NOT EXISTS apple_logins (sub VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY, user_id BIGINT UNSIGNED NOT NULL, created DATETIME NOT NULL, KEY k_user (user_id)) $t");
    $db->exec("CREATE TABLE IF NOT EXISTS apple_flows (id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, state_hash CHAR(64) NOT NULL, nonce CHAR(64) NOT NULL, challenge CHAR(64) NOT NULL, app VARCHAR(40) NOT NULL,
        code_hash CHAR(64) NULL, sub VARCHAR(100) NULL, email VARCHAR(190) NULL, name VARCHAR(80) NOT NULL DEFAULT '', expires DATETIME NOT NULL, UNIQUE KEY u_state (state_hash), UNIQUE KEY u_code (code_hash)) $t");
    $oldu = true;
}

// ---------- Kimlik belirteci ----------
function b64url_coz(string $s): string { return (string) base64_decode(strtr($s, '-_', '+/')); }
/** Sağlayıcının imza anahtarları: [kid => ['n' => …, 'e' => …]]. Ayar klasöründe 6 saat saklanır. */
function giris_anahtarlari(string $kim, bool $taze = false): array
{
    $adres = Wf::$ayar[$kim . '_anahtar_adresi'] ?? GIRIS_ANAHTARLAR[$kim];       // ayardaki adres yalnız test içindir
    $dosya = dirname((string) Wf::$gunluk) . "/anahtar-$kim.json";
    if (!$taze && is_file($dosya) && filemtime($dosya) > time() - 21600) { $d = json_decode((string) file_get_contents($dosya), true); if ($d) return $d; }
    $c = curl_init($adres);
    curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10, CURLOPT_SSL_VERIFYPEER => true]);
    $r = curl_exec($c); $kod = curl_getinfo($c, CURLINFO_HTTP_CODE); $neden = curl_error($c); curl_close($c);
    $liste = [];
    foreach (($r && $kod === 200 ? json_decode($r, true)['keys'] ?? [] : []) as $k) if (($k['kty'] ?? '') === 'RSA' && isset($k['kid'], $k['n'], $k['e'])) $liste[$k['kid']] = ['n' => $k['n'], 'e' => $k['e']];
    if (!$liste) { gunluk("giriş: $kim anahtarları alınamadı ($kod $neden)"); throw new Hata('hata.giris_saglayici', 502); }
    @file_put_contents($dosya, json_encode($liste), LOCK_EX); @chmod($dosya, 0600);
    return $liste;
}
function der(int $tur, string $v): string { $n = strlen($v); return chr($tur) . ($n < 128 ? chr($n) : (($b = ltrim(pack('N', $n), "\0")) !== '' ? chr(0x80 | strlen($b)) . $b : '')) . $v; }
/** RSA açık anahtarını (n, e) openssl'in okuduğu PEM biçimine çevirir. */
function rsa_pem(string $n, string $e): string
{
    $sayi = function (string $s): string { $b = ltrim(b64url_coz($s), "\0"); return der(0x02, $b !== '' && ord($b[0]) > 127 ? "\0" . $b : $b); };
    $anahtar = der(0x30, $sayi($n) . $sayi($e));
    return "-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode(der(0x30, der(0x30, hex2bin('06092a864886f70d0101010500')) . der(0x03, "\0" . $anahtar))), 64, "\n") . "-----END PUBLIC KEY-----\n";
}
/** Belirtecin imzasını, kime verildiğini, süresini ve e-postasını denetler; içeriğini döner. Uymazsa null. */
function belirtec_coz(string $kim, string $jeton, array $istemciler, array $verenler): ?array
{
    $p = explode('.', $jeton);
    if (count($p) !== 3) return null;
    $bas = json_decode(b64url_coz($p[0]), true); $d = json_decode(b64url_coz($p[1]), true); $kid = is_array($bas) ? ($bas['kid'] ?? '') : '';
    if (!is_array($d) || ($bas['alg'] ?? '') !== 'RS256' || !is_string($kid) || $kid === '') return null;
    $k = giris_anahtarlari($kim)[$kid] ?? null;
    if (!$k) { try { hiz("anahtar:$kim", 10); } catch (Hata $e) { return null; } $k = giris_anahtarlari($kim, true)[$kid] ?? null; }     // sağlayıcı anahtar değiştirmiş olabilir
    if (!$k || openssl_verify("$p[0].$p[1]", b64url_coz($p[2]), rsa_pem($k['n'], $k['e']), OPENSSL_ALGO_SHA256) !== 1) return null;
    if (!in_array($d['aud'] ?? null, $istemciler, true) || !in_array($d['iss'] ?? null, $verenler, true) || (int) ($d['exp'] ?? 0) < time() - 60) return null;
    if (!is_string($d['sub'] ?? null) || $d['sub'] === '' || strlen($d['sub']) > 100) return null;
    return $d;
}
/** Belirteçteki doğrulanmış e-posta; yoksa boş. */
function belirtec_eposta(array $d): string
{
    $e = mb_strtolower(trim((string) ($d['email'] ?? '')));
    return in_array($d['email_verified'] ?? false, [true, 'true'], true) && strlen($e) <= 190 && filter_var($e, FILTER_VALIDATE_EMAIL) ? $e : '';
}
function ad_temizle(string $s): string { return trim(mb_substr((string) preg_replace('/[\p{C}<>]+/u', '', $s), 0, 80)); }

// ---------- Hesap ----------
/** Google ya da Apple kimliğiyle oturum açar. Kimlik tanınmıyorsa aynı e-postadaki hesaba bağlanır; o da yoksa hesap açılır. */
function dis_giris(string $kim, string $sub, string $e, string $ad): never
{
    giris_kur();
    $u = ($kim === 'google' ? Wf::q('SELECT * FROM users WHERE google_sub = ?', [$sub]) : Wf::q('SELECT u.* FROM users u JOIN apple_logins a ON a.user_id = u.id WHERE a.sub = ?', [$sub]))->fetch();
    if (!$u) {
        if ($e === '') throw new Hata('hata.giris_eposta_yok');
        $u = Wf::q('SELECT * FROM users WHERE email = ?', [$e])->fetch();
        if ($u && $u['blocked']) throw new Hata('hata.engelli', 403);
        if (!$u) {
            Wf::q('INSERT INTO users (email, name, email_verified, created) VALUES (?, ?, ?, ?)', [$e, ad_temizle($ad), simdi(), simdi()]);
            $id = (int) Wf::db()->lastInsertId(); hareket('signup', $id, null);
        } else {
            $id = (int) $u['id'];
            if (!$u['email_verified']) {
                // Bu e-postayla açılıp doğrulanmamış hesap başkasının olabilir: eski şifre ve oturumlar geçersiz olur, onay yeniden istenir.
                Wf::q('UPDATE users SET pass_hash = NULL, kvkk_at = NULL, email_verified = ? WHERE id = ?', [simdi(), $id]);
                Wf::q("UPDATE sessions SET revoked = ?, reason = 'reset' WHERE user_id = ? AND revoked IS NULL", [simdi(), $id]);
                Wf::q('DELETE FROM codes WHERE user_id = ?', [$id]);
            }
        }
        if ($kim === 'google') Wf::q('UPDATE users SET google_sub = ? WHERE id = ?', [$sub, $id]);
        else Wf::q('INSERT INTO apple_logins (sub, user_id, created) VALUES (?, ?, ?)', [$sub, $id, simdi()]);
        $u = Wf::q('SELECT * FROM users WHERE id = ?', [$id])->fetch();
    }
    if ($u['blocked']) throw new Hata('hata.engelli', 403);
    giris_yaniti($u);
}

/** Uygulama hangi düğmeleri göstereceğini buradan öğrenir; tanımı yapılmamış olan görünmez. */
function uc_giris_secenekleri(): never { yanit(['google' => google_acik(), 'apple' => apple_acik()]); }

// ---------- Google ----------
function google_imza(string $s): string { return hash_hmac('sha256', 'google:' . $s, Wf::$ayar['gizli_anahtar']); }
function uc_google_basla(): never
{
    if (!google_acik()) throw new Hata('hata.google_kapali', 503);
    hiz('google-basla:' . ip(), 60);
    $s = time() . '-' . bin2hex(random_bytes(16));
    yanit(['clientId' => Wf::$ayar['google_istemciler'][0], 'nonce' => $s . '-' . google_imza($s)]);
}
function uc_google(): never
{
    if (!google_acik()) throw new Hata('hata.google_kapali', 503);
    hiz('google:' . ip(), 30);
    $d = belirtec_coz('google', alan('idToken', 5000), Wf::$ayar['google_istemciler'], ['accounts.google.com', 'https://accounts.google.com']);
    $n = $d ? (string) ($d['nonce'] ?? '') : '';
    // Belirteç bu sunucunun az önce verdiği sayıyı taşımalı ve yalnız bir kez kullanılmalı.
    if (!preg_match('/^((\d+)-[a-f0-9]{32})-([a-f0-9]{64})$/', $n, $m) || !hash_equals(google_imza($m[1]), $m[3]) || (int) $m[2] < time() - 60 * (GIRIS_DAKIKA - 1)) throw new Hata('hata.google', 401);
    try { hiz('google-sayi:' . $m[1], 1, GIRIS_DAKIKA); } catch (Hata $e) { throw new Hata('hata.google', 401); }
    dis_giris('google', $d['sub'], belirtec_eposta($d), (string) ($d['name'] ?? ''));
}

// ---------- Apple ----------
function uc_apple_basla(): never
{
    if (!apple_acik()) throw new Hata('hata.apple_kapali', 503);
    hiz('apple-basla:' . ip(), 30);
    $a = uygulama_bul(alan('app', 40)); $c = alan('challenge', 64);
    if (!preg_match('/^[a-f0-9]{64}$/', $c)) throw new Hata('hata.alan', 400, ['challenge']);
    if ($a['package'] === '') throw new Hata('hata.apple_paket', 503);       // paket adı olmadan uygulamaya dönülemez
    giris_kur();
    Wf::q('DELETE FROM apple_flows WHERE expires < ?', [simdi()]);
    $durum = bin2hex(random_bytes(32)); $sayi = bin2hex(random_bytes(32));
    Wf::q('INSERT INTO apple_flows (state_hash, nonce, challenge, app, expires) VALUES (?, ?, ?, ?, ?)', [hash('sha256', $durum), $sayi, $c, $a['slug'], sonra(60 * GIRIS_DAKIKA)]);
    yanit(['url' => 'https://appleid.apple.com/auth/authorize?' . http_build_query(['client_id' => Wf::$ayar['apple']['servis'], 'redirect_uri' => Wf::$ayar['apple']['donus'], 'response_type' => 'code id_token', 'response_mode' => 'form_post', 'scope' => 'name email', 'state' => $durum, 'nonce' => $sayi], '', '&', PHP_QUERY_RFC3986)]);
}
/** Apple girişten sonra tarayıcıyla buraya form gönderir. Yanıt, uygulamaya dönen küçük bir sayfadır. */
function uc_apple_donus(): never
{
    $al = fn(string $k): string => is_string($_POST[$k] ?? null) ? $_POST[$k] : '';
    hiz('apple-donus:' . ip(), 60); giris_kur();
    $f = $al('state') !== '' ? Wf::q('SELECT * FROM apple_flows WHERE state_hash = ? AND code_hash IS NULL AND expires > ?', [hash('sha256', $al('state')), simdi()])->fetch() : null;
    if (!$f) giris_sayfasi('', '', 'hata');
    $paket = (string) uygulama_bul($f['app'])['package']; $d = null;
    if ($al('error') === '' && apple_acik()) try { $d = belirtec_coz('apple', $al('id_token'), [Wf::$ayar['apple']['servis']], ['https://appleid.apple.com']); } catch (Hata $e) {}
    if (!$d || !is_string($d['nonce'] ?? null) || !hash_equals($f['nonce'], $d['nonce'])) {
        Wf::q('DELETE FROM apple_flows WHERE id = ?', [$f['id']]);
        giris_sayfasi($paket, '', $al('error') === 'user_cancelled_authorize' ? 'iptal' : 'hata');
    }
    $n = json_decode($al('user'), true); $n = is_array($n) && is_array($n['name'] ?? null) ? $n['name'] : [];      // ad yalnız ilk girişte gelir
    $ad = implode(' ', array_filter([$n['firstName'] ?? '', $n['lastName'] ?? ''], 'is_string'));
    $kod = bin2hex(random_bytes(32));
    $s = Wf::q('UPDATE apple_flows SET code_hash = ?, sub = ?, email = ?, name = ? WHERE id = ? AND code_hash IS NULL', [hash('sha256', $kod), $d['sub'], belirtec_eposta($d), ad_temizle($ad), $f['id']]);
    if ($s->rowCount() !== 1) giris_sayfasi($paket, '', 'hata');
    giris_sayfasi($paket, $kod, 'tamam');
}
/** Uygulamaya dönüş sayfası. intent adresi paket adını taşır; aynı adresi dinleyen başka uygulama açılamaz. */
function giris_sayfasi(string $paket, string $kod, string $durum): never
{
    $t = fn(string $k): string => htmlspecialchars(Wf::metin($k), ENT_QUOTES); $s = base64_encode(random_bytes(16));
    http_response_code($durum === 'hata' ? 400 : 200);
    header('Content-Type: text/html; charset=utf-8'); header('Cache-Control: no-store');
    header("Content-Security-Policy: default-src 'none'; style-src 'nonce-$s'; script-src 'nonce-$s'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
    $adres = preg_match('/^[A-Za-z][A-Za-z0-9_.]+$/', $paket) ? "intent://giris?durum=$durum" . ($kod !== '' ? "&kod=$kod" : '') . "#Intent;scheme=$paket;package=$paket;end" : '';
    echo '<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>WebFabrik</title><style nonce="' . $s . '">body{font:17px/1.5 system-ui,sans-serif;max-width:420px;margin:18vh auto 0;padding:0 22px;text-align:center;color:#353A40}a{display:block;padding:15px;border-radius:12px;background:#353A40;color:#fff;font-weight:700;text-decoration:none}</style></head><body><p>' . $t("giris.sayfa.$durum") . '</p>'
        . ($adres !== '' ? '<a id="don" href="' . htmlspecialchars($adres, ENT_QUOTES) . '">' . $t('giris.sayfa.don') . '</a><script nonce="' . $s . '">location.replace(document.getElementById("don").href)</script>' : '') . '</body></html>';
    exit;
}
/** Uygulama, dönüş kodunu ve girişi başlatırken ürettiği doğrulayıcıyı verir. Kod tek kullanımlıktır. */
function uc_apple(): never
{
    hiz('apple:' . ip(), 30); giris_kur();
    $f = Wf::q('SELECT * FROM apple_flows WHERE code_hash = ? AND expires > ?', [hash('sha256', alan('code', 64)), simdi()])->fetch();
    if (!$f || !hash_equals($f['challenge'], hash('sha256', alan('verifier', 200)))) throw new Hata('hata.apple', 401);
    if (Wf::q('DELETE FROM apple_flows WHERE id = ?', [$f['id']])->rowCount() !== 1) throw new Hata('hata.apple', 401);
    dis_giris('apple', $f['sub'], (string) $f['email'], $f['name']);
}

// ---------- Ayar ----------
/** Kurulum sayfası: Google istemci kimliği ve Apple Services ID. Boş alan değişmez, "-" kapatır. Bu iki değer gizli değildir. */
function giris_ayarla(string $yol): never
{
    kurulum_sahibi();
    $g = alan('googleClient', 200); $a = alan('appleService', 200);
    if ($g !== '' && $g !== '-' && !preg_match('/^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/', $g)) throw new Hata('hata.google_kimlik');
    if ($a !== '' && $a !== '-' && !preg_match('/^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/', $a)) throw new Hata('hata.apple_kimlik');
    if ($g !== '') Wf::$ayar['google_istemciler'] = $g === '-' ? [] : [$g];
    if ($a !== '') Wf::$ayar['apple'] = $a === '-' ? [] : ['servis' => $a, 'donus' => apple_donus_adresi()];
    ayar_yaz($yol);
    $uyari = [];
    foreach (['google' => google_acik(), 'apple' => apple_acik()] as $k => $acik) if ($acik) try { giris_anahtarlari($k, true); } catch (Hata $e) { $uyari[] = $k; }
    yanit(['google' => google_acik(), 'apple' => apple_acik(), 'unreachable' => $uyari]);
}
/** Apple'a yazılacak dönüş adresi: bu sunucunun www'siz https adresi. */
function apple_donus_adresi(): string
{
    $h = preg_replace('/^www\./', '', strtolower((string) ($_SERVER['HTTP_HOST'] ?? '')));
    if (!preg_match('/^[a-z0-9.-]+(:\d+)?$/', $h)) throw new Hata('hata.alan', 400, ['host']);
    return "https://$h/api/v1/auth/apple/return";
}
