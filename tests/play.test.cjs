/* Google Play aboneliği testi: sahte Google sunucusuyla satın alma, panelde görünme, iptal ve silme.
 * Ayarda play = ['anahtar' => PLAY_ANAHTAR dosyası, 'api' => 'http://127.0.0.1:2598'] olmalı.
 * WF_API=http://127.0.0.1:8770/api WF_MAIL=/yol/posta PLAY_ANAHTAR=/yol/play.json node tests/play.test.cjs */
const assert = require('assert'), fs = require('fs'), path = require('path'), http = require('http'), crypto = require('crypto'), E = process.env, API = E.WF_API;
const call = async (m, p, body, t) => { const r = await fetch(API + p, { method: m, headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { s: r.status, j: await r.json() }; };
const ok = async (...a) => { const r = await call(...a); assert(r.j.ok, `${a[0]} ${a[1]} → ${r.s} ${JSON.stringify(r.j)}`); return r.j; };
const fail = async (s, kod, ...a) => { const r = await call(...a); assert.equal(r.s, s, JSON.stringify(r.j)); assert.equal(r.j.hata.kod, kod); assert(!/^(hata|play)\./.test(r.j.hata.mesaj)); };
const code = to => /(\d{6})/.exec(fs.readdirSync(E.WF_MAIL).sort().map(f => JSON.parse(fs.readFileSync(path.join(E.WF_MAIL, f), 'utf8'))).filter(x => x.kime === to).pop().konu)[1];
const uye = async email => { const r = await ok('POST', '/v1/auth/register', { email, password: 'uye-sifre-12' }); await ok('POST', '/v1/auth/verify', { code: code(email) }, r.token); return r.token; };
(async () => {
  fs.writeFileSync(E.PLAY_ANAHTAR, JSON.stringify({ client_email: 'x@y.example', private_key: crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' }), token_uri: 'http://127.0.0.1:2598/token' }));
  const son = new Date(Date.now() + 30 * 864e5).toISOString(), istek = [];
  const g = http.createServer((q, r) => { istek.push(q.method + ' ' + q.url); r.setHeader('Content-Type', 'application/json'); r.end(JSON.stringify(q.url === '/token' ? { access_token: 'j', expires_in: 3600 } : q.method === 'POST' ? {} : { subscriptionState: 'SUBSCRIPTION_STATE_ACTIVE', acknowledgementState: 'ACKNOWLEDGEMENT_STATE_PENDING', testPurchase: {}, lineItems: [{ productId: 'lisans', expiryTime: son, offerDetails: { basePlanId: 'aylik' } }] })); }).listen(2598, '127.0.0.1');
  try {
    const y = await uye('yonetici@example.com'), t = await uye('play@example.com'), t2 = await uye('baska@example.com');
    const app = (await ok('POST', '/v1/admin/apps', { slug: 'play-deneme', name: 'Play Deneme', pkg: 'com.ornek.play', trialHours: 24 }, y)).app;
    const satin = { purchaseToken: 'satin-alma-belirteci-1' }, r = await ok('POST', '/v1/apps/play-deneme/play', satin, t);
    assert.deepEqual([r.access.state, r.access.source, r.access.plan], ['licensed', 'play', 'm']); assert(istek.some(x => x.endsWith(':acknowledge')), 'satın alma onaylanır');
    await fail(409, 'play.baska_hesap', 'POST', '/v1/apps/play-deneme/play', satin, t2);
    const id = r.user.id ?? (await ok('GET', '/v1/me', null, t)).user.id, l = (await ok('GET', '/v1/admin/licences?state=active&app=' + app.id, null, y));
    assert.equal(l.rows.length, 1); assert.equal(l.rows[0].plan, 'm'); assert.equal(l.rows[0].memberId, id);
    const u = (await ok('GET', '/v1/admin/members?state=licensed', null, y)).members; assert(u.some(x => x.id === id && x.access[0].source === 'play'), 'üye listesinde lisanslı görünür');
    const st = await ok('GET', '/v1/admin/stats', null, y); assert.equal(st.apps.find(a => a.id === app.id).licensed, 1); assert.deepEqual(Object.keys(st.previous), ['signups', 'trials', 'licences']); assert(st.apps.every(a => Number.isInteger(a.newTrials) && Number.isInteger(a.newLicences))); assert.equal((await ok('GET', '/v1/admin/summary', null, y)).counts.licensed, 1);
    await fail(409, 'hata.play_iptal', 'POST', `/v1/admin/members/${id}/revoke`, { appId: app.id }, y);
    await ok('DELETE', '/v1/me', { password: 'uye-sifre-12' }, t); await ok('POST', '/v1/apps/play-deneme/play', satin, t2);
    console.log('play testi geçti');
  } finally { g.close(); }
})().catch(e => { console.log('HATA', e.message); process.exitCode = 1; });
