/* Günlük haber testi (src/rapor.php): anahtarın yetkisi, üye ve lisans haberleri, Play yenileme ve iptali. Tablolar boş olmalı.
 * Ayarda play = ['anahtar' => PLAY_ANAHTAR dosyası, 'api' => 'http://127.0.0.1:2597'] olmalı. SQL: test veritabanında sorgu çalıştıran komut (sorgu standart girdiden).
 * WF_API=http://127.0.0.1:8771/api WF_MAIL=/yol/posta PLAY_ANAHTAR=/yol/play.json SQL="mysql wf_rapor" node tests/rapor.test.cjs */
const assert = require('assert'), fs = require('fs'), path = require('path'), http = require('http'), crypto = require('crypto'), { execSync } = require('child_process'), E = process.env, API = E.WF_API;
const call = async (m, p, body, t, bas = {}) => { const r = await fetch(API + p, { method: m, headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}), ...bas }, body: body ? JSON.stringify(body) : undefined }); return { s: r.status, j: await r.json() }; };
const ok = async (...a) => { const r = await call(...a); assert(r.j.ok, `${a[0]} ${a[1]} → ${r.s} ${JSON.stringify(r.j)}`); return r.j; };
const fail = async (s, ...a) => { const r = await call(...a); assert.equal(r.s, s, `${a[0]} ${a[1]} → ${JSON.stringify(r.j)}`); };
const code = to => /(\d{6})/.exec(fs.readdirSync(E.WF_MAIL).sort().map(f => JSON.parse(fs.readFileSync(path.join(E.WF_MAIL, f), 'utf8'))).filter(x => x.kime === to).pop().konu)[1];
const uye = async email => { const r = await ok('POST', '/v1/auth/register', { email, password: 'uye-sifre-12' }); await ok('POST', '/v1/auth/verify', { code: code(email) }, r.token); return r.token; };
const sql = q => execSync(E.SQL, { input: q }), eskit = () => sql("UPDATE play_purchases SET checked = DATE_SUB(UTC_TIMESTAMP(), INTERVAL 21 HOUR);"), adlar = l => l.map(x => x.name).sort(), gun = n => new Date(Date.now() + n * 864e5).toISOString();
(async () => {
  fs.writeFileSync(E.PLAY_ANAHTAR, JSON.stringify({ client_email: 'x@y.example', private_key: crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' }), token_uri: 'http://127.0.0.1:2597/token' }));
  const ab = {}, abone = (k, durum, bitis) => { ab[k] = { subscriptionState: 'SUBSCRIPTION_STATE_' + durum, acknowledgementState: 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED', lineItems: [{ productId: 'lisans', expiryTime: bitis, offerDetails: { basePlanId: 'aylik' } }] }; };
  const g = http.createServer((q, r) => { r.setHeader('Content-Type', 'application/json'); const k = decodeURIComponent(q.url.split('/').pop()); if (q.url !== '/token' && !ab[k]) r.statusCode = 503; r.end(JSON.stringify(q.url === '/token' ? { access_token: 'j', expires_in: 3600 } : ab[k] || {})); }).listen(2597, '127.0.0.1');
  try {
    const y = await uye('yonetici@example.com'), a = (await ok('POST', '/v1/admin/apps', { slug: 'haber-deneme', name: 'Haber Deneme', pkg: 'com.ornek.haber', trialHours: 24 }, y)).app;
    // Anahtar: yalnız superadmin açar, yalnız raporda geçer.
    const ali = await uye('ali@kulup.example'); await fail(403, 'POST', '/v1/admin/report-key', {}, ali); await fail(401, 'GET', '/v1/report'); await fail(401, 'GET', '/v1/report', null, y);
    assert.equal((await ok('GET', '/v1/admin/report-key', null, y)).on, false);
    const eskiK = (await ok('POST', '/v1/admin/report-key', {}, y)).key, key = (await ok('POST', '/v1/admin/report-key', {}, y)).key, B = { 'X-WF-Rapor': key };
    assert(/^wfr_[a-f0-9]{64}$/.test(key)); await fail(401, 'GET', '/v1/report', null, null, { 'X-WF-Rapor': eskiK });
    for (const t of [key, key.slice(4)]) { await fail(401, 'GET', '/v1/admin/members', null, t); await fail(401, 'GET', '/v1/admin/members', null, null, { 'X-WF-Token': t, ...B }); }
    await fail(405, 'POST', '/v1/report', {}, null, B);
    const rapor = async s => { await new Promise(c => setTimeout(c, 1100)); return ok('GET', '/v1/report' + (s ? '?since=' + s : ''), null, null, B); };       // aralık saniyeliktir; o saniyenin olayı sonraki habere kalır
    const id = async t => (await ok('GET', '/v1/me', null, t)).user.id, ad = async (t, name) => ok('PUT', '/v1/me', { name, club: name + ' SK', city: 'Edirne', kvkk: true }, t);
    // Yeni üye ve panelden açılan lisans; e-posta ve telefon sızmaz.
    await ad(ali, 'Ali Can'); const veli = await uye('veli@kulup.example'), aliId = await id(ali), veliId = await id(veli);
    await ok('POST', `/v1/admin/members/${aliId}/grant`, { appId: a.id, plan: 'w' }, y);
    let r = await rapor();
    assert.deepEqual(adlar(r.members.filter(x => !x.test)), ['Ali Can', 've***@kulup.example']); assert.deepEqual(r.members.find(x => x.name === 'Ali Can').apps, ['Haber Deneme']); assert.deepEqual([r.totals.members, r.totals.testMembers, r.totals.licensed], [2, 1, 1]);
    assert.deepEqual(adlar(r.licences.started), ['Ali Can']); assert.equal(r.licences.started[0].via, 'panel'); assert.deepEqual(adlar(r.licences.expiring), ['Ali Can'], '7 gün içinde biten');
    assert(!/ali@|veli@|phone|email|token/.test(JSON.stringify(r)), 'kişisel bilgi yok'); assert.equal(r.play.linked, true);
    // Aralık: until, sonraki since olur; aynı haber iki kez gelmez.
    r = await rapor((await rapor()).until); assert.equal(r.members.length + r.licences.started.length, 0);
    const bas = r.until;
    // Play: satın alma, yenileme, iptal. Uygulama yeniden açılmadan görünür.
    abone('belirtec-veli-1', 'ACTIVE', gun(3)); await ad(veli, 'Veli Er'); await ok('POST', '/v1/apps/haber-deneme/play', { purchaseToken: 'belirtec-veli-1' }, veli); await ok('POST', '/v1/apps/haber-deneme/play', { purchaseToken: 'belirtec-veli-1' }, veli);
    r = await rapor(bas); assert.deepEqual(adlar(r.licences.started), ['Veli Er']); assert.equal(r.licences.started[0].via, 'play'); assert.equal(r.licences.renewed.length, 0); assert(!adlar(r.licences.expiring).includes('Veli Er'), 'kendiliğinden yenilenecek');
    abone('belirtec-veli-1', 'ACTIVE', gun(33)); eskit(); r = await rapor(bas); r = await rapor(bas); assert.deepEqual(adlar(r.licences.renewed), ['Veli Er']);
    abone('belirtec-veli-1', 'CANCELED', gun(5)); eskit(); await rapor(bas); r = await rapor(bas); assert.deepEqual(adlar(r.licences.cancelled), ['Veli Er']); assert(adlar(r.licences.expiring).includes('Veli Er'), 'iptal edilen bitmek üzere');
    eskit(); await rapor(bas); const n = String(sql("SELECT COUNT(*) FROM events WHERE kind = 'cancel';")); assert(/\b1\b/.test(n), 'aynı iptal bir kez yazılır');
    // Google'a ulaşılamazsa lisans durur, rapor bunu söyler.
    delete ab['belirtec-veli-1']; eskit(); r = await rapor(bas); assert.equal(r.play.unchecked, 1); assert.equal(r.totals.licensed, 2);
    // Süresi biten ve panelden iptal edilen ayrı listelerdedir.
    await ok('POST', `/v1/admin/members/${aliId}/revoke`, { appId: a.id }, y); r = await rapor(bas); assert(adlar(r.licences.cancelled).includes('Ali Can')); assert(!adlar(r.licences.ended).includes('Ali Can'));
    sql(`UPDATE play_purchases SET state = 'EXPIRED'; UPDATE access SET play_end = DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 SECOND) WHERE user_id = ${veliId};`); r = await rapor(bas); assert.deepEqual(adlar(r.licences.ended), ['Veli Er']);
    r = await rapor(1); assert.equal(r.until - r.since, 31 * 864e5, 'en çok 31 gün');
    assert((await ok('GET', '/v1/admin/report-key', null, y)).seen); await ok('DELETE', '/v1/admin/report-key', null, y); await fail(401, 'GET', '/v1/report', null, null, B);
    console.log('rapor testi geçti');
  } finally { g.close(); }
})().catch(e => { console.log('HATA', e.message); process.exitCode = 1; });
