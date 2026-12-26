/* WebFabrik API testi. Gerekenler: PHP 8.1+, boş bir MySQL/MariaDB veritabanı.
 * WF_CONFIG=/yol/test-config.php php -S 127.0.0.1:8770 tests/sunucu-router.php
 * WF_API=http://127.0.0.1:8770/api WF_MAIL=/yol/posta-klasoru node tests/sunucu.test.cjs */
const assert = require('assert'), fs = require('fs'), path = require('path'), API = process.env.WF_API, MAIL = process.env.WF_MAIL;
const call = async (method, p, body, token, headers = {}) => { const r = await fetch(API + p, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined }); let j = null; try { j = await r.json(); } catch (_) {} return { s: r.status, j, h: r.headers }; };
const ok = async (...a) => { const r = await call(...a); assert(r.j && r.j.ok, `${a[0]} ${a[1]} → ${r.s} ${JSON.stringify(r.j)}`); return r.j; };
const fail = async (status, kod, ...a) => { const r = await call(...a); assert.equal(r.s, status, `${a[0]} ${a[1]} → ${r.s} ${JSON.stringify(r.j)}`); assert.equal(r.j.ok, false); if (kod) assert.equal(r.j.hata.kod, kod); assert(r.j.hata.mesaj && !r.j.hata.mesaj.startsWith('hata.'), 'mesaj metni var'); return r.j; };
const mails = () => fs.readdirSync(MAIL).sort().map(f => JSON.parse(fs.readFileSync(path.join(MAIL, f), 'utf8')));
const code = to => { const m = mails().filter(x => x.kime === to).pop(); assert(m, 'e-posta gitti: ' + to); return /(\d{6})/.exec(m.konu)[1]; };
const near = (ms, hours) => Math.abs(ms - Date.now() - hours * 36e5) < 120000, dev = (id, app = 'btt') => ({ device: { id, name: 'Test ' + id }, app });
const T = []; const test = (n, f) => T.push([n, f]);
let admin, u1, u2, appId;

const CFG = process.env.WF_FIRST_CONFIG;
if (CFG) test('ilk kurulum: ayar dosyası yokken form çalışır; yanlış şifreyle yazmaz; dosyayı web dışına yazar, tabloları kurar; ikinci kez çalışmaz', async () => {
  const s = await ok('GET', '/v1/durum'); assert.equal(s.ayar, false); assert.equal(s.kurulu, false); await fail(503, 'hata.kurulum_yok', 'POST', '/v1/auth/login', { email: 'a@b.co', password: 'x' });
  const v = { dbName: process.env.WF_DB_NAME, dbUser: 'wf', dbPass: 'yanlis', adminEmail: 'Yonetici@example.com' }; await fail(400, 'hata.db_baglanti', 'POST', '/v1/kurulum/ayar', v); assert(!fs.existsSync(CFG), 'yanlış şifreyle dosya yazılmaz');
  await fail(400, 'hata.alan', 'POST', '/v1/kurulum/ayar', { ...v, dbName: "x'; DROP" }); await fail(400, 'hata.eposta', 'POST', '/v1/kurulum/ayar', { ...v, dbPass: process.env.WF_DB_PASS, adminEmail: 'yok' });
  const r = await call('POST', '/v1/kurulum/ayar', { ...v, dbPass: process.env.WF_DB_PASS }); assert.equal(r.s, 201, JSON.stringify(r.j)); assert.equal(r.j.surum, 1); assert.equal(r.j.gonderen, 'bilgi@127.0.0.1');
  const txt = fs.readFileSync(CFG, 'utf8'); assert(txt.startsWith('<?php') && txt.includes("'yonetici@example.com'")); assert.equal(fs.statSync(CFG).mode & 0o777, 0o600, 'dosya yalnız sahibine açık');
  await fail(404, null, 'POST', '/v1/kurulum/ayar', { ...v, dbPass: process.env.WF_DB_PASS }); const d = await ok('GET', '/v1/durum'); assert.equal(d.ayar, true); assert.equal(d.kurulu, true);
  const reg = await ok('POST', '/v1/auth/register', { email: 'ilk@example.com', password: 'ilk-sifre-123' }); assert(reg.token, 'kurulumdan sonra üyelik çalışır');
});
if (CFG) test('e-posta: gönderilemese de üyelik açılır ve neden günlüğe yazılır; tanı ve ayar veritabanı şifresi ister; SMTP hesabıyla kod ve deneme e-postası gider', async () => {
  const net = require('net'), got = [], PASS = process.env.WF_DB_PASS, LOG = path.join(path.dirname(CFG), 'hata.log');
  // Sahte SMTP sunucusu: kimlik doğrulama ister, gelen e-postaları toplar.
  const srv = net.createServer(c => { let st = 0, buf = '', m = {}; c.write('220 sahte ESMTP\r\n'); c.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\r\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 2);
    if (st === 3) { if (l === '.') { got.push(m); m = {}; st = 0; c.write('250 alindi\r\n'); } else m.data = (m.data || '') + l + '\n'; continue; }
    if (st === 1) { m.user = Buffer.from(l, 'base64').toString(); st = 2; c.write('334 UGFzc3dvcmQ6\r\n'); continue; }
    if (st === 2) { m.pass = Buffer.from(l, 'base64').toString(); st = 0; c.write(m.pass === 'posta-sifresi' ? '235 tamam\r\n' : '535 kimlik dogrulanamadi\r\n'); continue; }
    if (/^EHLO/.test(l)) c.write('250-sahte\r\n250 AUTH LOGIN\r\n'); else if (l === 'AUTH LOGIN') { st = 1; c.write('334 VXNlcm5hbWU6\r\n'); } else if (/^MAIL FROM/.test(l)) { m.from = l; c.write('250 ok\r\n'); } else if (/^RCPT TO/.test(l)) { m.to = l; c.write('250 ok\r\n'); } else if (l === 'DATA') { st = 3; c.write('354 yaz\r\n'); } else if (l === 'QUIT') { c.write('221 hosca kal\r\n'); c.end(); } else c.write('500 bilinmiyor\r\n'); } }); c.on('error', () => {}); });
  await new Promise(r => srv.listen(2526, '127.0.0.1', r));
  try {
    await fail(403, 'hata.kurulum_sifre', 'POST', '/v1/kurulum/tani', { dbPass: 'yanlis' }); await fail(403, 'hata.kurulum_sifre', 'POST', '/v1/kurulum/posta', { dbPass: '', sender: 'a@b.co' });
    const base = { dbPass: PASS, sender: 'bilgi@example.com', smtpHost: '127.0.0.1', smtpPort: 1, smtpUser: '', smtpPass: 'posta-sifresi' };
    let r = await ok('POST', '/v1/kurulum/posta', base); assert.equal(r.sent, false); assert(/bağlantısı kurulamadı/.test(r.error), r.error); assert.deepEqual(r.tani.smtp, { host: '127.0.0.1', port: 1, user: 'bilgi@example.com' }); assert(!JSON.stringify(r).includes('posta-sifresi'), 'yanıtta şifre yok');
    r = await ok('POST', '/v1/auth/register', { email: 'kodsuz@example.com', password: 'kodsuz-sifre-1' }); assert.equal(r.codeSent, false, 'e-posta gitmese de üyelik açılır'); assert(r.token); await fail(502, 'hata.posta', 'POST', '/v1/auth/verify/resend', null, r.token);
    const log = fs.readFileSync(LOG, 'utf8'); assert(/posta: SMTP bağlantısı kurulamadı/.test(log)); assert(!/posta-sifresi|kodsuz-sifre/.test(log), 'günlükte şifre yok');
    r = await ok('POST', '/v1/kurulum/posta', { ...base, smtpPort: 2526, smtpPass: 'yanlis-sifre' }); assert.equal(r.sent, false); assert(/şifre adımı reddedildi: 535/.test(r.error), r.error);
    r = await ok('POST', '/v1/kurulum/posta', { ...base, smtpPort: 2526 }); assert.equal(r.sent, true, r.error); assert.equal(r.to, 'yonetici@example.com'); assert.equal(got.length, 1); assert.equal(got[0].user, 'bilgi@example.com'); assert.equal(got[0].from, 'MAIL FROM:<bilgi@example.com>'); assert.equal(got[0].to, 'RCPT TO:<yonetici@example.com>'); assert(/^Subject: =\?UTF-8\?B\?/m.test(got[0].data) && got[0].data.includes('deneme e-postasıdır'));
    r = await ok('POST', '/v1/kurulum/posta', { ...base, smtpPort: 2526, smtpPass: '' }); assert.equal(r.sent, true, 'şifre boş bırakılınca kayıtlı şifre kalır'); assert.equal(fs.statSync(CFG).mode & 0o777, 0o600);
    const u = await ok('POST', '/v1/auth/register', { email: 'kodlu@example.com', password: 'kodlu-sifre-12' }); assert.equal(u.codeSent, true); const m = got[got.length - 1]; assert.equal(m.to, 'RCPT TO:<kodlu@example.com>'); const kod = /kodun: (\d{6})/.exec(m.data)[1]; assert.equal((await ok('POST', '/v1/auth/verify', { code: kod }, u.token)).user.emailVerified, true);
    r = await ok('POST', '/v1/kurulum/tani', { dbPass: PASS }); assert.equal(r.tani.kurulu, true); assert(r.tani.gunluk.length >= 2 && r.tani.gunluk.every(l => !/sifre-1|posta-sifresi/.test(l))); assert.equal(typeof r.tani.mail, 'boolean');
    assert.equal((await ok('GET', '/v1/durum')).kurulu, true, 'ayar yeniden yazılınca sunucu çalışmaya devam eder');
  } finally { srv.close(); }
});
else test('kurulum: anahtarsız olmaz; anahtarla tablolar kurulur; yeniden çalıştırılabilir', async () => {
  assert.equal((await ok('GET', '/v1/durum')).kurulu, false); await fail(500, 'hata.kurulum_yok', 'POST', '/v1/auth/login', { email: 'a@b.co', password: 'x' });
  await fail(403, 'hata.kurulum_anahtari', 'POST', '/v1/kurulum', { anahtar: 'yanlis' }); assert.equal((await ok('POST', '/v1/kurulum', { anahtar: 'test-kurulum-anahtari-123' })).surum, 1); await ok('POST', '/v1/kurulum', { anahtar: 'test-kurulum-anahtari-123' }); assert.equal((await ok('GET', '/v1/durum')).kurulu, true);
});
test('yol ve yetki: olmayan adres 404, yanlış yöntem 405, girişsiz 401, kaynak klasörü kapalı', async () => {
  await fail(404, 'hata.bulunamadi', 'GET', '/v1/yok'); const k = await fetch(API + '/kurulum.html'); assert.equal(k.status, 200); assert((await k.text()).includes('WebFabrik API kurulumu')); await fail(405, 'hata.yontem', 'GET', '/v1/auth/login'); await fail(401, 'hata.oturum', 'GET', '/v1/me'); await fail(401, 'hata.oturum', 'GET', '/v1/admin/members', null, 'f'.repeat(64));
});
test('kayıt: e-posta ve şifre denetlenir; aynı e-posta ikinci kez olmaz; doğrulama kodu e-postayla gider', async () => {
  await fail(400, 'hata.eposta', 'POST', '/v1/auth/register', { email: 'yanlis', password: '12345678' }); await fail(400, 'hata.sifre_kisa', 'POST', '/v1/auth/register', { email: 'hoca@example.com', password: '123' });
  const r = await ok('POST', '/v1/auth/register', { email: 'Hoca@Example.com', password: 'gizli-sifre-1', ...dev('d1') }); u1 = r.token; assert.equal(r.user.email, 'hoca@example.com'); assert.deepEqual(r.user.needs, ['verify', 'profile', 'kvkk']); assert.equal(r.user.isAdmin, false); assert(/^[a-f0-9]{64}$/.test(u1));
  await fail(409, 'hata.eposta_kayitli', 'POST', '/v1/auth/register', { email: 'hoca@example.com', password: 'baska-sifre-1' }); assert(/^\d{6}$/.test(code('hoca@example.com')));
  await fail(401, 'hata.giris', 'POST', '/v1/auth/login', { email: 'hoca@example.com', password: 'yanlis-sifre' }); await fail(401, 'hata.giris', 'POST', '/v1/auth/login', { email: 'yok@example.com', password: 'gizli-sifre-1' });
});
test('yönetici: ayardaki e-posta ancak doğrulanınca yönetici olur; uygulama ekler', async () => {
  const r = await ok('POST', '/v1/auth/register', { email: 'yonetici@example.com', password: 'yonetici-sifre-1', ...dev('adm', 'yonetim') }); admin = r.token; assert.equal(r.user.isAdmin, false, 'doğrulanmadan yönetici değil'); await fail(403, 'hata.yetki', 'GET', '/v1/admin/apps', null, admin);
  await fail(400, 'hata.kod', 'POST', '/v1/auth/verify', { code: '000000' }, admin); assert.equal((await ok('POST', '/v1/auth/verify', { code: code('yonetici@example.com') }, admin)).user.isAdmin, true);
  await fail(403, 'hata.yetki', 'GET', '/v1/admin/apps', null, u1); await fail(400, 'hata.alan', 'POST', '/v1/admin/apps', { slug: 'Büyük Harf', name: 'X' }, admin);
  const a = (await ok('POST', '/v1/admin/apps', { slug: 'btt', name: 'Bulut Taktik Tahtam', pkg: 'com.buluttaktik.tahtam', trialHours: 24, prices: { m: 299, y: 2249, zz: 5 }, maxDevices: 2 }, admin)).app; appId = a.id; assert.deepEqual(a.prices, { m: 299, y: 2249 }); assert.equal(a.maxDevices, 2);
  await fail(409, 'hata.kisa_ad_kayitli', 'POST', '/v1/admin/apps', { slug: 'btt', name: 'Yine' }, admin); assert.equal((await ok('PUT', '/v1/admin/apps/' + appId, { name: 'Bulut Taktik Tahtam', pkg: 'com.buluttaktik.tahtam', playUrl: 'https://play.google.com/x', trialHours: 24, prices: { m: 299, y: 2249 } }, admin)).app.playUrl, 'https://play.google.com/x');
  const pub = (await ok('GET', '/v1/apps/btt')).app; assert.equal(pub.name, 'Bulut Taktik Tahtam'); assert.equal(pub.id, undefined, 'herkese açık görünümde iç bilgiler yok'); await fail(404, 'hata.uygulama', 'GET', '/v1/apps/yok');
});
test('deneme: e-posta doğrulanmadan, form ve KVKK onayı olmadan başlamaz; başlayınca 24 saat sürer ve yöneticiye e-posta gider', async () => {
  let r = await ok('POST', '/v1/apps/btt/start', {}, u1); assert.equal(r.access.state, 'none'); assert.equal(r.trialDenied, 'needs');
  await ok('POST', '/v1/auth/verify', { code: code('hoca@example.com') }, u1); await fail(400, 'hata.ad', 'PUT', '/v1/me', { name: 'A', club: 'Örnek Spor', city: 'İzmir', kvkk: true }, u1); await fail(400, 'hata.kulup', 'PUT', '/v1/me', { name: 'Ali Kaya', club: '', city: 'İzmir', kvkk: true }, u1); await fail(400, 'hata.kvkk', 'PUT', '/v1/me', { name: 'Ali Kaya', club: 'Örnek Spor', city: 'İzmir' }, u1);
  r = await ok('PUT', '/v1/me', { name: "Ali O'Kaya", club: 'Örnek Spor', city: 'İzmir', role: 'Antrenör', phone: '+90 (555) 111 22 33<script>', kvkk: true }, u1); assert.deepEqual(r.user.needs, []); assert.equal(r.user.phone, '+90 (555) 111 22 33'); assert.equal(r.user.name, "Ali O'Kaya");
  const before = mails().length; r = await ok('POST', '/v1/apps/btt/start', {}, u1); assert.equal(r.access.state, 'trial'); assert(near(r.access.trialEnd, 24)); assert.equal(r.trialDenied, null); assert(Math.abs(r.access.serverTime - Date.now()) < 60000);
  const m = mails().slice(before); assert.equal(m.length, 1); assert.equal(m[0].kime.toLowerCase(), 'yonetici@example.com'); assert(m[0].konu.includes("Ali O'Kaya") && m[0].govde.includes('Örnek Spor') && m[0].govde.includes('İzmir') && m[0].govde.includes('hoca@example.com'));
  const end = r.access.trialEnd; r = await ok('POST', '/v1/apps/btt/start', {}, u1); assert.equal(r.access.trialEnd, end, 'yeniden açınca deneme uzamaz'); assert.equal(mails().length, before + 1, 'bildirim bir kez gider'); assert.equal((await ok('GET', '/v1/apps/btt/status', null, u1)).access.state, 'trial');
});
test('deneme tekrarı: aynı telefonda başka hesap yeni deneme alamaz', async () => {
  const r = await ok('POST', '/v1/auth/register', { email: 'ikinci@example.com', password: 'ikinci-sifre-1', ...dev('d1') }); u2 = r.token; await ok('POST', '/v1/auth/verify', { code: code('ikinci@example.com') }, u2); await ok('PUT', '/v1/me', { name: 'Can Demir', club: 'Deneme Gençlik', city: 'Ankara', kvkk: true }, u2);
  const s = await ok('POST', '/v1/apps/btt/start', {}, u2); assert.equal(s.trialDenied, 'device'); assert.equal(s.access.state, 'expired');
});
test('yönetim: üyeler aranır; lisans açılır, uzatılır, özel tarih verilir, iptal edilir; deneme başlatılır', async () => {
  let l = (await ok('GET', '/v1/admin/members', null, admin)).members; assert.equal(l.length, 3); const m1 = l.find(x => x.email === 'hoca@example.com'), m2 = l.find(x => x.email === 'ikinci@example.com'); assert.equal(m1.access[0].state, 'trial'); assert.equal(m1.club, 'Örnek Spor');
  assert.equal((await ok('GET', '/v1/admin/members?q=' + encodeURIComponent("O'Kaya"), null, admin)).members.length, 1); assert.equal((await ok('GET', '/v1/admin/members?q=' + encodeURIComponent('%'), null, admin)).members.length, 0, 'joker karakter aramayı açmaz'); assert.equal((await ok('GET', '/v1/admin/members?q=ankara', null, admin)).members.length, 1);
  await fail(400, 'hata.alan', 'POST', `/v1/admin/members/${m1.id}/grant`, { appId, plan: 'zz' }, admin); await fail(404, 'hata.uygulama', 'POST', `/v1/admin/members/${m1.id}/grant`, { appId: 999, plan: 'y' }, admin); await fail(404, 'hata.uye', 'POST', '/v1/admin/members/999/grant', { appId, plan: 'y' }, admin);
  let a = (await ok('POST', `/v1/admin/members/${m1.id}/grant`, { appId, plan: 'y' }, admin)).access; assert.equal(a.state, 'licensed'); assert(near(a.licEnd, 365 * 24)); assert.equal(a.source, 'manual'); const end = a.licEnd;
  a = (await ok('POST', `/v1/admin/members/${m1.id}/grant`, { appId, plan: 'm' }, admin)).access; assert.equal(a.licEnd, end + 30 * 864e5, 'uzatma bitişe eklenir'); assert.equal((await ok('GET', '/v1/apps/btt/status', null, u1)).access.state, 'licensed');
  const until = Date.UTC(2031, 5, 30, 20, 59, 59); a = (await ok('POST', `/v1/admin/members/${m1.id}/grant`, { appId, until }, admin)).access; assert.equal(a.licEnd, until); assert.equal(a.plan, 'custom'); await fail(400, 'hata.alan', 'POST', `/v1/admin/members/${m1.id}/grant`, { appId, until: Date.now() - 1000 }, admin);
  const s = (await ok('GET', '/v1/admin/summary', null, admin)).counts; assert.deepEqual(s, { apps: 2, members: 3, licensed: 1, trial: 0, blocked: 0 });     // ikincisi kendiliğinden eklenen "Haber sitesi" ürünü
  a = (await ok('POST', `/v1/admin/members/${m1.id}/revoke`, { appId }, admin)).access; assert.equal(a.state, 'trial', 'süren deneme varsa üye denemeye döner'); a = (await ok('POST', `/v1/admin/members/${m2.id}/trial`, { appId }, admin)).access; assert.equal(a.state, 'trial'); assert(near(a.trialEnd, 24));
  a = (await ok('POST', `/v1/admin/members/${m2.id}/grant`, { appId, plan: 'w' }, admin)).access; assert(near(a.licEnd, 7 * 24)); const ex = (await ok('GET', '/v1/admin/summary', null, admin)).expiring; assert.equal(ex.length, 1); assert.equal(ex[0].name, 'Can Demir');
  const ev = (await ok('GET', '/v1/admin/events', null, admin)).events; assert(ev.length >= 8); assert.equal(ev[0].text, 'Lisans açıldı'); assert.equal(ev[0].member, 'Can Demir'); assert.equal((await ok('GET', `/v1/admin/members/${m1.id}`, null, admin)).member.access.length, 1);
});
test('engel: engellenen üyenin oturumu kapanır, giremez; engel kalkınca girer; yönetici kendini engelleyemez', async () => {
  const l = (await ok('GET', '/v1/admin/members', null, admin)).members, m1 = l.find(x => x.email === 'hoca@example.com'), me = l.find(x => x.email === 'yonetici@example.com');
  await ok('POST', `/v1/admin/members/${m1.id}/block`, { on: true }, admin); await fail(401, null, 'GET', '/v1/me', null, u1); await fail(403, 'hata.engelli', 'POST', '/v1/auth/login', { email: 'hoca@example.com', password: 'gizli-sifre-1' });
  await ok('POST', `/v1/admin/members/${m1.id}/block`, { on: false }, admin); u1 = (await ok('POST', '/v1/auth/login', { email: 'hoca@example.com', password: 'gizli-sifre-1', ...dev('d1') })).token; await fail(403, 'hata.yetki', 'POST', `/v1/admin/members/${me.id}/block`, { on: true }, admin); await fail(403, 'hata.yetki', 'DELETE', `/v1/admin/members/${me.id}`, null, admin);
});
test('cihaz sınırı: üçüncü cihaz girince en eski cihazın oturumu kapanır', async () => {
  const t2 = (await ok('POST', '/v1/auth/login', { email: 'hoca@example.com', password: 'gizli-sifre-1', ...dev('d2') })).token; await ok('GET', '/v1/me', null, u1);
  const t3 = (await ok('POST', '/v1/auth/login', { email: 'hoca@example.com', password: 'gizli-sifre-1', ...dev('d3') })).token; await fail(401, 'hata.baska_cihaz', 'GET', '/v1/me', null, u1); await ok('GET', '/v1/me', null, t2); await ok('GET', '/v1/me', null, t3); u1 = t3;
});
test('şifre sıfırlama: kod e-postayla gelir; yanlış kod olmaz; eski oturumlar kapanır; olmayan e-posta belli edilmez', async () => {
  await ok('POST', '/v1/auth/forgot', { email: 'kimse@example.com' }); assert(!mails().some(m => m.kime === 'kimse@example.com')); await ok('POST', '/v1/auth/forgot', { email: 'hoca@example.com' }); const c = code('hoca@example.com');
  await fail(400, 'hata.kod', 'POST', '/v1/auth/reset', { email: 'hoca@example.com', code: '111111', password: 'yeni-sifre-12' }); await fail(400, 'hata.sifre_kisa', 'POST', '/v1/auth/reset', { email: 'hoca@example.com', code: c, password: 'kisa' }); await ok('POST', '/v1/auth/reset', { email: 'hoca@example.com', code: c, password: 'yeni-sifre-12' });
  await fail(400, 'hata.kod', 'POST', '/v1/auth/reset', { email: 'hoca@example.com', code: c, password: 'baska-sifre-12' }); await fail(401, 'hata.oturum', 'GET', '/v1/me', null, u1); await fail(401, 'hata.giris', 'POST', '/v1/auth/login', { email: 'hoca@example.com', password: 'gizli-sifre-1' });
  u1 = (await ok('POST', '/v1/auth/login', { email: 'hoca@example.com', password: 'yeni-sifre-12', ...dev('d1') })).token; await ok('POST', '/v1/auth/logout', {}, u1); await fail(401, 'hata.oturum', 'GET', '/v1/me', null, u1); u1 = (await ok('POST', '/v1/auth/login', { email: 'hoca@example.com', password: 'yeni-sifre-12', ...dev('d1') })).token;
});
const gir = require('./sahte-kimlik.cjs'), sha = s => require('crypto').createHash('sha256').update(s).digest('hex'), KURPASS = process.env.WF_DB_PASS || 'testwf';
const gnonce = async () => (await ok('POST', '/v1/auth/google/start', {})).nonce, gbody = (t, id) => ({ idToken: t, ...dev(id) });
const astart = async v => { const u = new URL((await ok('POST', '/v1/auth/apple/start', { app: 'btt', challenge: sha(v) })).url); return { u, state: u.searchParams.get('state'), nonce: u.searchParams.get('nonce') }; };
const aback = async f => { const r = await fetch(API + '/v1/auth/apple/return', { method: 'POST', headers: { Origin: 'https://appleid.apple.com' }, body: new URLSearchParams(f) }), t = await r.text(); return { s: r.status, t, kod: (/kod=([a-f0-9]{64})/.exec(t) || [])[1], h: r.headers }; };
test('Google ve Apple ayarı: tanım yokken kapalı; kurulum sayfası şifre ister, yanlış biçimi almaz, kaydedince açılır', async () => {
  assert.deepEqual(await ok('GET', '/v1/auth/options'), { ok: true, google: false, apple: false }); await fail(503, 'hata.google_kapali', 'POST', '/v1/auth/google/start', {}); await fail(503, 'hata.google_kapali', 'POST', '/v1/auth/google', { idToken: 'x' }); await fail(503, 'hata.apple_kapali', 'POST', '/v1/auth/apple/start', { app: 'btt', challenge: sha('x') });
  await fail(403, 'hata.kurulum_sifre', 'POST', '/v1/kurulum/giris', { dbPass: 'yanlis', googleClient: gir.GOOGLE }); await fail(400, 'hata.google_kimlik', 'POST', '/v1/kurulum/giris', { dbPass: KURPASS, googleClient: 'GOCSPX-gizli' }); await fail(400, 'hata.apple_kimlik', 'POST', '/v1/kurulum/giris', { dbPass: KURPASS, appleService: 'TEAM123456' });
  let r = await ok('POST', '/v1/kurulum/giris', { dbPass: KURPASS, googleClient: gir.GOOGLE }); assert.deepEqual([r.google, r.apple, r.unreachable], [true, false, []]); r = await ok('POST', '/v1/kurulum/giris', { dbPass: KURPASS, appleService: gir.APPLE }); assert.deepEqual([r.google, r.apple, r.unreachable], [true, true, []], 'boş alan değişmez');
  assert.deepEqual(await ok('GET', '/v1/auth/options'), { ok: true, google: true, apple: true }); assert.equal((await ok('POST', '/v1/kurulum/tani', { dbPass: KURPASS })).tani.giris.google, gir.GOOGLE);
});
test('Google ile giriş: yeni hesap açar, var olan e-postaya bağlanır; e-posta doğrulanmış sayılır', async () => {
  let n = await gnonce(), t = gir.google(n, 'sub-1', 'Yeni@example.com', 'Efe <b>Şahin'), r = await ok('POST', '/v1/auth/google', gbody(t, 'g1')); assert.equal(r.user.email, 'yeni@example.com'); assert.equal(r.user.name, 'Efe bŞahin'); assert.equal(r.user.hasPassword, false); assert.deepEqual(r.user.needs, ['profile', 'kvkk']);
  await fail(401, 'hata.google', 'POST', '/v1/auth/google', gbody(t, 'g1'));      // aynı belirteç ikinci kez geçmez
  r = await ok('POST', '/v1/auth/google', gbody(gir.google(await gnonce(), 'sub-2', 'ikinci@example.com', 'Can'), 'g2')); assert.equal(r.user.club, 'Deneme Gençlik', 'aynı e-postadaki hesaba bağlanır'); assert.equal((await ok('POST', '/v1/auth/google', gbody(gir.google(await gnonce(), 'sub-2', 'degisti@example.com', 'Can'), 'g2'))).user.email, 'ikinci@example.com', 'Google kimliği hesabı bulur');
});
test('Google: sahte, başkasına verilmiş, süresi geçmiş ya da sayısı uymayan belirteç geçmez', async () => {
  const bad = async (x, o, n) => fail(401, 'hata.google', 'POST', '/v1/auth/google', gbody(gir.google(n || await gnonce(), 'sub-9', 'kotu@example.com', 'K', x, o), 'g9'));
  await fail(401, 'hata.google', 'POST', '/v1/auth/google', gbody('gecersiz', 'g9')); await bad({}, { forged: true }); await bad({}, { alg: 'none' }); await bad({}, { kid: 'yok' }); await bad({ aud: 'baska.apps.googleusercontent.com' }); await bad({ iss: 'https://kotu.example' }); await bad({ exp: 1000 }); await bad({}, {}, 'uydurma'); await bad({}, {}, (await gnonce()).replace(/.$/, c => c === '0' ? '1' : '0'));
  await fail(400, 'hata.giris_eposta_yok', 'POST', '/v1/auth/google', gbody(gir.google(await gnonce(), 'sub-9', 'kotu@example.com', 'K', { email_verified: false }), 'g9'));
});
test('doğrulanmamış hesap: gerçek sahibi Google ile girince önceden konmuş şifre ve oturum geçersiz olur', async () => {
  const kotu = await ok('POST', '/v1/auth/register', { email: 'kurban@example.com', password: 'saldirgan-1', ...dev('s1') }); await ok('PUT', '/v1/me', { name: 'Biri', club: 'Kulüp', city: 'İl', kvkk: true }, kotu.token);
  const r = await ok('POST', '/v1/auth/google', gbody(gir.google(await gnonce(), 'sub-k', 'kurban@example.com', 'Kurban'), 'g5')); assert.equal(r.user.id, kotu.user.id, 'ikinci hesap açılmaz'); assert(r.user.needs.includes('kvkk')); await fail(401, 'hata.oturum', 'GET', '/v1/me', null, kotu.token); await fail(401, 'hata.giris', 'POST', '/v1/auth/login', { email: 'kurban@example.com', password: 'saldirgan-1' });
});
test('Apple ile giriş: adres, dönüş sayfası ve tek kullanımlık kod; ad ilk girişte alınır; aynı kişi aynı hesaba girer', async () => {
  let a = await astart('dogrulayici-1'); assert.equal(a.u.origin + a.u.pathname, 'https://appleid.apple.com/auth/authorize'); assert.equal(a.u.searchParams.get('client_id'), gir.APPLE); assert.equal(a.u.searchParams.get('response_mode'), 'form_post'); assert(/^https:\/\/.*\/api\/v1\/auth\/apple\/return$/.test(a.u.searchParams.get('redirect_uri')));
  let b = await aback({ state: a.state, code: 'x', id_token: gir.apple(a.nonce, 'a.1', 'elma@example.com'), user: JSON.stringify({ name: { firstName: 'Elif', lastName: '<script>Kaya' }, email: 'yalan@example.com' }) }); assert.equal(b.s, 200); assert(b.kod, b.t); assert(b.t.includes('scheme=com.buluttaktik.tahtam;package=com.buluttaktik.tahtam;end')); assert(/default-src 'none'/.test(b.h.get('content-security-policy')));
  await fail(401, 'hata.apple', 'POST', '/v1/auth/apple', { code: b.kod, verifier: 'baskasi', ...dev('a1') }); let r = await ok('POST', '/v1/auth/apple', { code: b.kod, verifier: 'dogrulayici-1', ...dev('a1') }); assert.equal(r.user.email, 'elma@example.com'); assert.equal(r.user.name, 'Elif scriptKaya'); assert.deepEqual(r.user.needs, ['profile', 'kvkk']); const id = r.user.id;
  await fail(401, 'hata.apple', 'POST', '/v1/auth/apple', { code: b.kod, verifier: 'dogrulayici-1', ...dev('a1') }); assert.equal((await aback({ state: a.state, id_token: gir.apple(a.nonce, 'a.1', 'elma@example.com') })).kod, undefined, 'aynı giriş ikinci kez tamamlanmaz');
  a = await astart('v2'); b = await aback({ state: a.state, id_token: gir.apple(a.nonce, 'a.1', 'baska@privaterelay.appleid.com') }); r = await ok('POST', '/v1/auth/apple', { code: b.kod, verifier: 'v2', ...dev('a1') }); assert.equal(r.user.id, id); assert.equal(r.user.email, 'elma@example.com');
  a = await astart('v3'); b = await aback({ state: a.state, id_token: gir.apple(a.nonce, 'a.2', 'ikinci@example.com') }); assert.equal((await ok('POST', '/v1/auth/apple', { code: b.kod, verifier: 'v3', ...dev('a2') })).user.club, 'Deneme Gençlik', 'aynı e-posta: Google, Apple ve şifre tek hesap');
});
test('Apple: vazgeçme, sahte belirteç ve bilinmeyen dönüş hesap açmaz', async () => {
  let a = await astart('v4'), b = await aback({ state: a.state, error: 'user_cancelled_authorize' }); assert(b.t.includes('durum=iptal') && !b.kod); b = await aback({ state: 'yok', id_token: 'x' }); assert.equal(b.s, 400); assert(!b.t.includes('intent:'));
  for (const f of [n => gir.apple(n, 'a.9', 'kotu@example.com', {}, { forged: true }), () => gir.apple('baska', 'a.9', 'kotu@example.com'), n => gir.apple(n, 'a.9', 'kotu@example.com', { aud: 'baska' }), n => gir.google(n, 'a.9', 'kotu@example.com')]) { a = await astart('v5'); b = await aback({ state: a.state, id_token: f(a.nonce) }); assert.equal(b.s, 400); assert(!b.kod && b.t.includes('durum=hata')); }
  assert(!(await ok('GET', '/v1/admin/members', null, admin)).members.some(m => m.email === 'kotu@example.com'));
});
test('Google ya da Apple ile açılan hesap şifresiz silinir; yeniden girince yeni hesap açılır', async () => {
  let a = await astart('v6'), b = await aback({ state: a.state, id_token: gir.apple(a.nonce, 'a.1', 'elma@example.com') }), r = await ok('POST', '/v1/auth/apple', { code: b.kod, verifier: 'v6', ...dev('a1') }); const id = r.user.id; await ok('DELETE', '/v1/me', {}, r.token);
  a = await astart('v7'); b = await aback({ state: a.state, id_token: gir.apple(a.nonce, 'a.1', 'elma@example.com') }); assert.notEqual((await ok('POST', '/v1/auth/apple', { code: b.kod, verifier: 'v7', ...dev('a1') })).user.id, id);
});
test('hesap silme: şifre ister; her şey silinir; aynı telefonda yeni hesap yine deneme alamaz', async () => {
  await fail(403, 'hata.sifre_yanlis', 'DELETE', '/v1/me', { password: 'yanlis' }, u1); await ok('DELETE', '/v1/me', { password: 'yeni-sifre-12' }, u1); await fail(401, 'hata.oturum', 'GET', '/v1/me', null, u1); await fail(401, 'hata.giris', 'POST', '/v1/auth/login', { email: 'hoca@example.com', password: 'yeni-sifre-12' });
  assert(!(await ok('GET', '/v1/admin/members', null, admin)).members.some(m => m.email === 'hoca@example.com')); const r = await ok('POST', '/v1/auth/register', { email: 'hoca@example.com', password: 'yeniden-sifre-1', ...dev('d1') }); await ok('POST', '/v1/auth/verify', { code: code('hoca@example.com') }, r.token); await ok('PUT', '/v1/me', { name: 'Ali Kaya', club: 'Örnek Spor', city: 'İzmir', kvkk: true }, r.token);
  assert.equal((await ok('POST', '/v1/apps/btt/start', {}, r.token)).trialDenied, 'device');
});
test('hız sınırı ve tarayıcı izinleri: çok yanlış giriş bekletir; izinli kaynak dışındakine başlık verilmez', async () => {
  let last; for (let i = 0; i < 11; i++) last = await call('POST', '/v1/auth/login', { email: 'kaba@example.com', password: 'yanlis-sifre-' + i }); assert.equal(last.s, 429); assert.equal(last.j.hata.kod, 'hata.cok_deneme');
  let r = await call('GET', '/v1/durum', null, null, { Origin: 'https://localhost' }); assert.equal(r.h.get('access-control-allow-origin'), 'https://localhost'); r = await call('GET', '/v1/durum', null, null, { Origin: 'https://kotu.example' }); assert.equal(r.h.get('access-control-allow-origin'), null); r = await call('OPTIONS', '/v1/me', null, null, { Origin: 'https://localhost' }); assert.equal(r.s, 204);
  r = await fetch(API + '/v1/auth/login', { method: 'POST', body: '{bozuk' }); assert.equal(r.status, 400);
});
(async () => { const keys = await require('./sahte-kimlik.cjs').start(); let p = 0; if (CFG) T.length = 2; for (const [n, f] of T) { try { await f(); p++; console.log('PASS ', n); } catch (e) { console.log('FAIL ', n, '\n      ', String(e.message).split('\n')[0].slice(0, 400), (String(e.stack).match(/sunucu\.test\.cjs:\d+:\d+/) || [''])[0]); break; } } console.log(`\nToplam: ${T.length}  Geçti: ${p}`); process.exit(p === T.length ? 0 : 1); })();
