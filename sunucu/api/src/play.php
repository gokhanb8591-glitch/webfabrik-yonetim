<?php
/* Google Play abonelikleri: satın alma belirtecini Google'a doğrulatır, onaylar ve lisans süresini buna göre tutar.
 * Google'ın hizmet hesabı anahtarı ayar klasöründe durur (public_html dışında): webfabrik-ayar/play-hizmet-hesabi.json */
declare(strict_types=1);

const PLAY_PLANLAR = ['haftalik' => 'w', 'aylik' => 'm', 'uc-aylik' => 'q', 'alti-aylik' => 'h', 'yillik' => 'y'];   // Play'deki temel plan kimlikleri
const PLAY_ACIK = ['ACTIVE', 'IN_GRACE_PERIOD', 'CANCELED'];       // iptal edilen abonelik, ödenen sürenin sonuna kadar açıktır

/** Google'a ulaşılamadı ya da Google hata verdi. $kesin: belirteç artık yok (süresi çoktan bitmiş ya da geçersiz). */
final class PlayHatasi extends RuntimeException
{
    public function __construct(string $m, public bool $kesin = false) { parent::__construct($m); }
}

function play_anahtar_yolu(): string { return Wf::$ayar['play']['anahtar'] ?? dirname((string) Wf::$gunluk) . '/play-hizmet-hesabi.json'; }
/** Uygulamanın satın alırken Play'e bildirdiği hesap kimliğinin (kısa ad ve e-postanın özeti) sahibi; böyle bir üye yoksa null. */
function play_sahip(string $slug, string $kimlik): ?int
{
    if (!preg_match('/^[a-f0-9]{64}$/', $kimlik)) return null;
    $id = Wf::q('SELECT id FROM users WHERE SHA2(CONCAT(?, LOWER(email)), 256) = ?', [$slug . ':', $kimlik])->fetchColumn();
    return $id === false ? null : (int) $id;
}

// ---------- Google ile konuşma ----------
function play_http(string $yontem, string $url, array $baslik, ?string $govde): array
{
    $c = curl_init($url);
    curl_setopt_array($c, [CURLOPT_CUSTOMREQUEST => $yontem, CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_TIMEOUT => 10, CURLOPT_HTTPHEADER => $baslik]);
    if ($govde !== null) curl_setopt($c, CURLOPT_POSTFIELDS, $govde);
    $r = curl_exec($c); $kod = (int) curl_getinfo($c, CURLINFO_HTTP_CODE); $h = curl_error($c);
    if ($r === false || $kod === 0) throw new PlayHatasi('Google\'a ulaşılamadı: ' . $h);
    return [$kod, (string) $r];
}
/** Hizmet hesabı için erişim belirteci; süresi dolana kadar ayar klasöründe saklanır. */
function play_jeton(): string
{
    $yol = play_anahtar_yolu(); $a = is_file($yol) ? json_decode((string) file_get_contents($yol), true) : null;
    if (!is_array($a) || empty($a['client_email']) || empty($a['private_key'])) throw new Hata('hata.play_kapali', 503);
    $sakli = $yol . '.jeton'; $s = is_file($sakli) ? json_decode((string) file_get_contents($sakli), true) : null;
    if (is_array($s) && ($s['hesap'] ?? '') === $a['client_email'] && (int) ($s['bitis'] ?? 0) > time() + 60) return (string) $s['jeton'];
    $b64 = fn(string $x) => rtrim(strtr(base64_encode($x), '+/', '-_'), '=');
    $adres = $a['token_uri'] ?? 'https://oauth2.googleapis.com/token';
    $m = $b64(json_encode(['alg' => 'RS256', 'typ' => 'JWT'])) . '.' . $b64(json_encode(['iss' => $a['client_email'], 'scope' => 'https://www.googleapis.com/auth/androidpublisher', 'aud' => $adres, 'iat' => time(), 'exp' => time() + 3600], JSON_UNESCAPED_SLASHES));
    if (!@openssl_sign($m, $imza, $a['private_key'], OPENSSL_ALGO_SHA256)) throw new PlayHatasi('hizmet hesabı anahtarı okunamadı');
    [$kod, $r] = play_http('POST', $adres, ['Content-Type: application/x-www-form-urlencoded'], http_build_query(['grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer', 'assertion' => $m . '.' . $b64($imza)]));
    $j = json_decode($r, true);
    if ($kod !== 200 || empty($j['access_token'])) throw new PlayHatasi("hizmet hesabı girişi reddedildi ($kod)");
    $eski = umask(0077);
    @file_put_contents($sakli, json_encode(['hesap' => $a['client_email'], 'jeton' => $j['access_token'], 'bitis' => time() + (int) ($j['expires_in'] ?? 0)]), LOCK_EX);
    umask($eski);
    return (string) $j['access_token'];
}
function play_cagir(string $yontem, array $uyg, string $yol, ?string $govde = null): array
{
    if ($uyg['package'] === '') throw new Hata('hata.play_kapali', 503);
    $taban = Wf::$ayar['play']['api'] ?? 'https://androidpublisher.googleapis.com';
    [$kod, $r] = play_http($yontem, $taban . '/androidpublisher/v3/applications/' . rawurlencode($uyg['package']) . '/purchases/' . $yol, ['Authorization: Bearer ' . play_jeton(), 'Content-Type: application/json'], $govde);
    if ($kod < 200 || $kod > 299) throw new PlayHatasi("Google Play $kod: " . mb_substr((string) (json_decode($r, true)['error']['message'] ?? ''), 0, 200), in_array($kod, [400, 404, 410], true));
    return $r === '' ? [] : (json_decode($r, true) ?: []);
}

// ---------- Satın alma ----------
/** Google'ın yanıtından bize gerekenler: durum, bitiş, ürün, plan, onay. */
function play_oku(array $g): array
{
    $bitis = null; $urun = ''; $plan = 'custom';
    foreach ($g['lineItems'] ?? [] as $s) {
        $t = strtotime(preg_replace('/\.\d+/', '', (string) ($s['expiryTime'] ?? '')));
        if ($t === false || ($bitis !== null && $t <= $bitis)) continue;
        $bitis = $t; $urun = (string) ($s['productId'] ?? ''); $plan = PLAY_PLANLAR[$s['offerDetails']['basePlanId'] ?? ''] ?? 'custom';
    }
    return ['state' => str_replace('SUBSCRIPTION_STATE_', '', (string) ($g['subscriptionState'] ?? 'UNSPECIFIED')), 'expiry' => $bitis === null ? null : gmdate('Y-m-d H:i:s', $bitis), 'product' => mb_substr($urun, 0, 60), 'plan' => $plan,
        'acked' => ($g['acknowledgementState'] ?? '') === 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED' ? 1 : 0, 'test' => isset($g['testPurchase']) ? 1 : 0];
}
function play_acik(array $s): bool { return in_array($s['state'], PLAY_ACIK, true) && gelecekte($s['expiry']); }
/** Yeni satın alma üç gün içinde onaylanmazsa Google parayı geri verir. Onaylanamazsa sonraki kontrolde yeniden denenir. */
function play_onayla(array $uyg, string $jeton, array $s): int
{
    if ($s['acked'] || !play_acik($s)) return $s['acked'];
    try { play_cagir('POST', $uyg, 'subscriptions/' . rawurlencode($s['product']) . '/tokens/' . rawurlencode($jeton) . ':acknowledge', '{}'); return 1; }
    catch (PlayHatasi $e) { gunluk('play onay: ' . $e->getMessage()); return 0; }
}
/** Üyenin satın almalarından erişim süresini yeniden hesaplar. Elle açılan lisansa dokunmaz. */
function play_erisim_yaz(int $uyeId, int $uygId): void
{
    $son = null;
    foreach (Wf::q('SELECT * FROM play_purchases WHERE user_id = ? AND app_id = ?', [$uyeId, $uygId])->fetchAll() as $s)
        if (play_acik($s) && (!$son || $s['expiry'] > $son['expiry'])) $son = $s;
    if ($son) Wf::q('INSERT INTO access (user_id, app_id, play_end, play_plan, updated) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE play_end = VALUES(play_end), play_plan = VALUES(play_plan), updated = VALUES(updated)', [$uyeId, $uygId, $son['expiry'], $son['plan'], simdi()]);
    else Wf::q('UPDATE access SET play_end = LEAST(play_end, ?), updated = ? WHERE user_id = ? AND app_id = ? AND play_end IS NOT NULL', [sonra(-1), simdi(), $uyeId, $uygId]);
}
/** Aboneliğin eski ve yeni hâlinden üye hareketini yazar: başladı, yenilendi, iptal edildi, ödeme alınamadı. Aynı hâl yeniden okununca kayıt oluşmaz. */
function play_hareketi(int $uyeId, int $uygId, ?array $eski, array $yeni): void
{
    $once = $eski['state'] ?? 'PENDING'; $son = $yeni['state']; $sorun = ['IN_GRACE_PERIOD', 'ON_HOLD'];
    if ($once === 'PENDING') $tur = play_acik($yeni) ? 'play' : null;
    elseif ($son === 'ACTIVE') $tur = $once === 'CANCELED' || $yeni['expiry'] > $eski['expiry'] ? 'renew' : null;
    elseif (in_array($son, $sorun, true)) $tur = in_array($once, $sorun, true) ? null : 'payfail';
    else $tur = in_array($son, ['CANCELED', 'EXPIRED'], true) && !in_array($once, ['CANCELED', 'EXPIRED', 'REPLACED'], true) ? 'cancel' : null;
    if ($tur) hareket($tur, $uyeId, $uygId, $yeni['plan'] . ($yeni['test'] ? ' (deneme satın alması)' : ''));
}
/** Uygulama her satın almada ve açılışta bulduğu her abonelikte çağırır. Aynı belirteç yeniden gönderilebilir. */
function uc_play(string $slug): never
{
    $u = giris_sart(); $a = uygulama_bul($slug); $uid = (int) $u['id']; $aid = (int) $a['id'];
    hiz('play:' . $uid, 30);
    $jeton = alan('purchaseToken', 4000);
    if (strlen($jeton) < 10) throw new Hata('hata.alan', 400, ['purchaseToken']);
    $ozet = hash('sha256', $jeton);
    $var = Wf::q('SELECT * FROM play_purchases WHERE token_hash = ?', [$ozet])->fetch();
    if ($var && (int) $var['user_id'] !== $uid) throw new Hata('play.baska_hesap', 409);
    try { $g = play_cagir('GET', $a, 'subscriptionsv2/tokens/' . rawurlencode($jeton)); }
    catch (PlayHatasi $e) { gunluk('play: ' . $e->getMessage()); throw $e->kesin ? new Hata('play.gecersiz') : new Hata('hata.play_ulasilamadi', 502); }
    // Satın alma başka bir üyenin hesabında yapıldıysa ona aittir. O hesap silinmişse yeni hesaba geçebilir.
    $kimlik = $g['externalAccountIdentifiers']['obfuscatedExternalAccountId'] ?? $g['outOfAppPurchaseContext']['expiredExternalAccountIdentifiers']['obfuscatedExternalAccountId'] ?? '';
    $sahip = play_sahip($slug, (string) $kimlik);
    if ($sahip !== null && $sahip !== $uid) throw new Hata('play.baska_hesap', 409);
    $s = play_oku($g);
    Wf::q('INSERT INTO play_purchases (app_id, user_id, token_hash, token, product, plan, state, expiry, acked, test, checked, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE product = VALUES(product), plan = VALUES(plan), state = VALUES(state), expiry = VALUES(expiry), acked = VALUES(acked), checked = VALUES(checked)',
        [$aid, $uid, $ozet, $jeton, $s['product'], $s['plan'], $s['state'], $s['expiry'], $s['acked'], $s['test'], simdi(), simdi()]);
    // Aynı anda iki hesaptan gönderildiyse kayıt ilk yazanındır.
    if ((int) Wf::q('SELECT user_id FROM play_purchases WHERE token_hash = ?', [$ozet])->fetchColumn() !== $uid) throw new Hata('play.baska_hesap', 409);
    play_hareketi($uid, $aid, $var ?: null, $s);
    if (!empty($g['linkedPurchaseToken'])) {      // plan değişikliği: eski abonelik yenisine dönüştü
        $eski = Wf::q('SELECT * FROM play_purchases WHERE token_hash = ?', [hash('sha256', (string) $g['linkedPurchaseToken'])])->fetch();
        if ($eski) { Wf::q("UPDATE play_purchases SET state = 'REPLACED' WHERE id = ?", [$eski['id']]); if ((int) $eski['user_id'] !== $uid) play_erisim_yaz((int) $eski['user_id'], $aid); }
    }
    play_erisim_yaz($uid, $aid);
    Wf::q('UPDATE play_purchases SET acked = ? WHERE token_hash = ?', [play_onayla($a, $jeton, $s), $ozet]);
    if ($s['state'] === 'PENDING') throw new Hata('play.beklemede', 409);      // kaydı duruyor; ödeme gelince /start açar
    if (!play_acik($s)) throw new Hata('play.gecersiz');
    yanit(['access' => erisim_gorunum($u, $a, erisim($uid, $aid)), 'user' => uye_gorunum($u), 'app' => uygulama_gorunum($a)]);
}
/** Yenilenme, iptal, iade ve ödeme sorunu: süresi biten ya da bir gündür bakılmayan abonelik Google'dan yeniden okunur.
 * $enCok: açık aboneliğe en geç kaç saniyede bir bakılır.
 * Google'a ulaşılamazsa yeni biten abonelik kısa süre açık tutulur; böylece maç günü arızası yayını kilitlemez. */
function play_tazele(array $u, array $a, int $enCok = 86400): void
{
    $uid = (int) $u['id']; $aid = (int) $a['id']; $degisti = false;
    foreach (Wf::q("SELECT * FROM play_purchases WHERE user_id = ? AND app_id = ? AND state NOT IN ('EXPIRED', 'REPLACED', 'PENDING_PURCHASE_CANCELED') ORDER BY id DESC LIMIT 5", [$uid, $aid])->fetchAll() as $s) {
        $bakilmayan = time() - strtotime($s['checked'] . ' UTC');
        $sinir = play_acik($s) ? ($s['acked'] ? $enCok : 60) : (in_array($s['state'], PLAY_ACIK, true) ? 30 : 600);
        if ($bakilmayan < $sinir) continue;
        try { $y = play_oku(play_cagir('GET', $a, 'subscriptionsv2/tokens/' . rawurlencode($s['token']))); }
        catch (PlayHatasi | Hata $e) {
            gunluk('play yenileme: ' . $e->getMessage());
            if ($e instanceof PlayHatasi && $e->kesin) { Wf::q("UPDATE play_purchases SET state = 'EXPIRED', checked = ? WHERE id = ?", [simdi(), $s['id']]); play_hareketi($uid, $aid, $s, ['state' => 'EXPIRED'] + $s); $degisti = true; }
            elseif (in_array($s['state'], ['ACTIVE', 'IN_GRACE_PERIOD'], true) && !gelecekte($s['expiry']) && strtotime($s['expiry'] . ' UTC') > time() - 2 * 86400)
                Wf::q('UPDATE access SET play_end = ? WHERE user_id = ? AND app_id = ?', [sonra(3 * 3600), $uid, $aid]);
            continue;
        }
        Wf::q('UPDATE play_purchases SET product = ?, plan = ?, state = ?, expiry = ?, acked = ?, checked = ? WHERE id = ?', [$y['product'], $y['plan'], $y['state'], $y['expiry'], play_onayla($a, $s['token'], $y), simdi(), $s['id']]);
        play_hareketi($uid, $aid, $s, $y);
        $degisti = true;
    }
    if ($degisti) play_erisim_yaz($uid, $aid);
}
