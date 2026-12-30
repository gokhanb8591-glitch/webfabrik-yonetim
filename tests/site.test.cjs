/* Web sitesi, içerik yönetimi ve iletişim formu testi. Gerekenler: tests/sunucu.test.cjs ile aynı sunucu; tablolar boş olmalı.
 * WF_SITE=http://127.0.0.1:8780 WF_MAIL=/yol/posta-klasoru WF_KURULUM=kurulum-anahtari node tests/site.test.cjs
 * Site sayfaları Apache ister (.htaccess yönlendirmeleri); zip açılmış bir public_html üzerinde çalıştırılır. */
const assert = require('assert'), fs = require('fs'), path = require('path'), zlib = require('zlib'), S = process.env.WF_SITE, API = S + '/api', MAIL = process.env.WF_MAIL;
const call = async (method, p, body, token, ham) => { const r = await fetch(API + p, { method, headers: { ...(ham ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: ham || (body ? JSON.stringify(body) : undefined) }); let j = null; try { j = await r.json(); } catch (_) {} return { s: r.status, j }; };
const ok = async (...a) => { const r = await call(...a); assert(r.j && r.j.ok, `${a[0]} ${a[1]} → ${r.s} ${JSON.stringify(r.j)}`); return r.j; };
const fail = async (status, kod, ...a) => { const r = await call(...a); assert.equal(r.s, status, `${a[0]} ${a[1]} → ${r.s} ${JSON.stringify(r.j)}`); if (kod) assert.equal(r.j.hata.kod, kod); assert(!r.j.hata.mesaj.startsWith('hata.'), 'mesaj metni var'); return r.j; };
const sayfa = async (p, durum = 200) => { const r = await fetch(S + p, { redirect: 'manual' }), t = await r.text(); assert.equal(r.status, durum, p + ' → ' + r.status); assert(!/<b>(Warning|Notice|Deprecated|Fatal error)<\/b>/.test(t), 'PHP uyarısı: ' + p); return t; };
/** Tek renk PNG üretir. */
const png = (w, h) => { const crc = b => { let c = ~0; for (const x of b) { c ^= x; for (let i = 0; i < 8; i++) c = c >>> 1 ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; }, p = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), u = Buffer.alloc(4), c = Buffer.alloc(4); u.writeUInt32BE(d.length); c.writeUInt32BE(crc(b)); return Buffer.concat([u, b, c]); }, i = Buffer.alloc(13); i.writeUInt32BE(w, 0); i.writeUInt32BE(h, 4); i[8] = 8; i[9] = 2; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), p('IHDR', i), p('IDAT', zlib.deflateSync(Buffer.alloc((w * 3 + 1) * h))), p('IEND', Buffer.alloc(0))]); };
const postalar = () => fs.readdirSync(MAIL).sort().map(f => JSON.parse(fs.readFileSync(path.join(MAIL, f), 'utf8')));
const T = [], test = (n, f) => T.push([n, f]); let y, u;

test('kurulum ve oturumlar', async () => {
  await ok('POST', '/v1/kurulum', { anahtar: process.env.WF_KURULUM });
  y = (await ok('POST', '/v1/auth/register', { email: 'yonetici@example.com', password: 'yonetici-sifre-1', name: 'Yönetici' })).token; u = (await ok('POST', '/v1/auth/register', { email: 'uye@example.com', password: 'uye-sifre-123', name: 'Ali Üye', phone: '0532 000 00 00' })).token;
  assert.equal((await ok('GET', '/v1/me', null, y)).user.isAdmin, false, 'e-postası doğrulanmamış yönetici yetki almaz');
  const kod = /(\d{6})/.exec(postalar().filter(x => x.kime === 'yonetici@example.com').pop().konu)[1]; await ok('POST', '/v1/auth/verify', { code: kod }, y); assert.equal((await ok('GET', '/v1/me', null, y)).user.isAdmin, true);
});
test('içerik yönetimi yalnız yöneticiye açık', async () => {
  for (const [m, p] of [['GET', '/v1/admin/site'], ['PUT', '/v1/admin/site/genel'], ['GET', '/v1/admin/site/genel/history'], ['POST', '/v1/admin/site/genel/restore'], ['GET', '/v1/admin/images'], ['POST', '/v1/admin/images'], ['DELETE', '/v1/admin/images/20250101-abcdefabcdef.webp'], ['GET', '/v1/admin/messages'], ['PUT', '/v1/admin/messages/1'], ['DELETE', '/v1/admin/messages/1']]) { assert.equal((await call(m, p, m === 'GET' ? null : { data: {} })).s, 401, m + p); assert.equal((await call(m, p, m === 'GET' ? null : { data: {} }, u)).s, 403, m + p); }
});
test('kayıt sitede hemen görünür; tehlikeli metin kaçırılır, bozuk bağlantı reddedilir, tanımsız alan atılır', async () => {
  const { content: c } = await ok('GET', '/v1/admin/site', null, y), g = { ...c.genel, duyuru_acik: true };
  const k = structuredClone(c.cozumler); k.liste[0].ad = '<img src=x onerror=alert(1)>'; k.liste[0].fazladan = 'x'; const r = (await ok('PUT', '/v1/admin/site/cozumler', { data: k }, y)).data;
  assert.equal(r.liste[0].fazladan, undefined); const t = await sayfa('/cozumler/'); assert(!t.includes('<img src=x')); assert(t.includes('&lt;img src=x'));
  await fail(400, 'hata.link', 'PUT', '/v1/admin/site/genel', { data: { ...g, instagram: 'javascript:alert(1)' } }, y); await fail(404, null, 'PUT', '/v1/admin/site/yok', { data: {} }, y);
});
test('geçmiş: eski hâle dönülür, dönüş de geri alınabilir', async () => {
  let h = (await ok('GET', '/v1/admin/site/cozumler/history', null, y)).history; assert.equal(h.length, 1); const r = (await ok('POST', '/v1/admin/site/cozumler/restore', { id: h[0].id }, y)).data; assert(!r.liste[0].ad.includes('<')); assert(!(await sayfa('/cozumler/')).includes('&lt;img src=x'));
  h = (await ok('GET', '/v1/admin/site/cozumler/history', null, y)).history; assert.equal(h.length, 2); await fail(404, null, 'POST', '/v1/admin/site/genel/restore', { id: h[0].id }, y);
});
test('gizlenen kayıt sitede ve site haritasında yok; aynı adlar ayrı adres alır', async () => {
  const { content: c } = await ok('GET', '/v1/admin/site', null, y), k = structuredClone(c.cozumler), slug = k.liste[0].slug; await sayfa(`/cozumler/${slug}/`); k.liste[0].gorunur = false; k.liste.push({ ...k.liste[1], slug: '' }, { ...k.liste[1], slug: '' });
  const r = (await ok('PUT', '/v1/admin/site/cozumler', { data: k }, y)).data, s = r.liste.map(x => x.slug); assert.equal(new Set(s).size, s.length); await sayfa(`/cozumler/${slug}/`, 404); assert(!(await sayfa('/sitemap.php')).includes(`/${slug}/`)); await ok('PUT', '/v1/admin/site/cozumler', { data: c.cozumler }, y); await sayfa(`/cozumler/${slug}/`);
});
test('görsel: küçültülür, resim olmayan reddedilir, kullanılan silinemez', async () => {
  const r = await ok('POST', '/v1/admin/images', null, y, png(2400, 1200)); assert.equal(r.width, 1920); const g = await fetch(S + r.url); assert.equal(g.status, 200); assert(/image/.test(g.headers.get('content-type')));
  await fail(400, 'hata.medya_tur', 'POST', '/v1/admin/images', null, y, Buffer.from('<?php echo 1; ?>')); const { content: c } = await ok('GET', '/v1/admin/site', null, y), ad = r.url.split('/').pop();
  await ok('PUT', '/v1/admin/site/seo', { data: { ...c.seo, gorsel: r.url } }, y); assert.equal((await ok('GET', '/v1/admin/images', null, y)).images[0].used, true); await fail(409, 'hata.medya_kullanimda', 'DELETE', '/v1/admin/images/' + ad, null, y);
  await ok('PUT', '/v1/admin/site/seo', { data: c.seo }, y); await ok('DELETE', '/v1/admin/images/' + ad, null, y); assert.equal((await fetch(S + r.url)).status, 404);
  fs.existsSync('/srv/wf/public_html/medya') && (fs.writeFileSync('/srv/wf/public_html/medya/deneme.php', '<?php echo "calisti";'), assert(!(await (await fetch(S + '/medya/deneme.php')).text()).includes('calisti'), 'medya içinde PHP çalışmaz'), fs.unlinkSync('/srv/wf/public_html/medya/deneme.php'));
});
test('iletişim formu: eksikler söylenir, robot kaydı açılmaz, mesaj panele ve yöneticiye e-postayla gelir', async () => {
  const m = { name: 'Ayşe Müşteri', phone: '0532 111 22 33', topic: 'Emlak', text: 'Merhaba, fiyat alabilir miyim?' };
  await fail(400, 'hata.mesaj_ad', 'POST', '/v1/site/message', { ...m, name: '' }); await fail(400, 'hata.mesaj_iletisim', 'POST', '/v1/site/message', { ...m, phone: '12' }); await fail(400, 'hata.eposta', 'POST', '/v1/site/message', { ...m, email: 'bozuk' }); await fail(400, 'hata.mesaj_bos', 'POST', '/v1/site/message', { ...m, text: '' });
  await ok('POST', '/v1/site/message', { ...m, website: 'http://spam' }); assert.equal((await ok('GET', '/v1/admin/messages', null, y)).messages.length, 0); await ok('POST', '/v1/site/message', m);
  const l = (await ok('GET', '/v1/admin/messages', null, y)).messages; assert.equal(l.length, 1); assert.equal(l[0].state, 'new'); assert.equal((await ok('GET', '/v1/admin/site', null, y)).unread, 1);
  const p = postalar().filter(x => x.kime === 'yonetici@example.com' && JSON.stringify(x).includes('Ayşe')); assert.equal(p.length, 1, 'yöneticiye bir e-posta');
  assert.equal((await ok('PUT', '/v1/admin/messages/' + l[0].id, { state: 'done', note: 'arandı' }, y)).message.note, 'arandı'); await ok('DELETE', '/v1/admin/messages/' + l[0].id, null, y); for (let i = 0; i < 4; i++) await ok('POST', '/v1/site/message', m); assert.equal((await call('POST', '/v1/site/message', m)).s, 429);
});
test('sayfalar açılır, iç dosyalar kapalı', async () => {
  for (const p of ['/', '/cozumler/', '/uygulamalar/', '/uygulamalar/bulut-taktik-tahtam/', '/iletisim/', '/sayfa/gizlilik/', '/yonetim/', '/robots.txt']) await sayfa(p); for (const p of ['/_site/site.php', '/api/src/site.php', '/medya/']) await sayfa(p, 403); await sayfa('/sayfa/yok/', 404);
});
(async () => { let k = 0; for (const [n, f] of T) { try { await f(); console.log('ok   ' + n); } catch (e) { k++; console.log('HATA ' + n + '\n     ' + (e.stack || e)); if (n === T[0][0]) break; } } console.log(k ? k + ' test kaldı' : T.length + ' testin hepsi geçti'); process.exit(k ? 1 : 0); })();
