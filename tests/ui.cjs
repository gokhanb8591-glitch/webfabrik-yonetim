/* WebFabrik Yönetim tarayıcı testi (telefon boyutu, dokunmatik).
 * www klasörünü yerel sunucuyla aç, sonra: WF_BASE=http://127.0.0.1:PORT node tests/ui.cjs */
const { chromium } = require('playwright'), assert = require('assert'), B = process.env.WF_BASE, SHOT = process.env.WF_SHOTS;
(async () => {
  const br = await chromium.launch(), cx = await br.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true }), p = await cx.newPage(), errs = [];
  p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const W = ms => p.waitForTimeout(ms), go = async q => { const l = p.locator(q).first(); await l.scrollIntoViewIfNeeded(); await l.tap(); await W(120); }, txt = q => p.locator(q).first().innerText(), shot = async n => { if (SHOT) await p.screenshot({ path: `${SHOT}/${n}.png` }); };
  const db = () => p.evaluate(() => JSON.parse(JSON.stringify(wfData.db()))), step = async (n, f) => { await f(); console.log('PASS ', n); };
  const typePin = async s => { for (const c of s) await p.locator(`.kp2 [data-d="${c}"]`).tap(); await p.locator('.kp2 [data-go]').tap(); await W(150); }, raw = () => p.evaluate(() => localStorage.getItem('wf_yonetim_v2') || '');
  await p.goto(B + '/index.html'); await p.waitForSelector('.lk');
  await step('ilk açılış: PIN belirlenir (en az 4 hane, iki kez aynı), sonra uygulama açılır', async () => {
    assert((await txt('.lk')).includes('PIN belirle')); await typePin('12'); assert((await txt('.lk')).includes('en az 4')); await typePin('2580'); assert((await txt('.lk')).includes('yeniden gir')); await typePin('2581'); assert((await txt('.lk')).includes('aynı değil')); await shot('0-pin');
    await typePin('2580'); await typePin('2580'); await p.waitForSelector('.tb'); assert(await p.evaluate(() => wfData.hasPin() && !wfData.locked()));
  });
  await step('boş açılış: sunucu uyarısı ve örnek veri önerisi', async () => { assert((await txt('.wn')).includes('Sunucu bağlı değil')); assert(await p.$('[data-demo]')); assert.equal((await db()).apps.length, 0); await shot('1-bos'); });
  await step('uygulama eklenir: ad zorunlu, deneme süresi ve fiyatlar kaydedilir', async () => {
    await go('[data-tab=apps]'); await go('[data-add]'); await go('.sh [data-ok]'); assert(await p.$('.sh'), 'adsız kaydedilmez');
    await p.fill('.sh [data-k=name]', 'Bulut Taktik Tahtam'); await p.fill('.sh [data-k=pkg]', 'com.buluttaktik.tahtam'); await p.fill('.sh [data-k=trialHours]', '24'); await p.fill('.sh [data-p=y]', '2249'); await p.fill('.sh [data-p=m]', '299'); await shot('2-uygulama-formu'); await go('.sh [data-ok]'); assert((await txt('.sh h2')).includes('Altyapı'), 'yeni uygulamadan sonra altyapı sayfası açılır'); await go('.sh [data-x]');
    const a = (await db()).apps; assert.equal(a.length, 1); assert.equal(a[0].name, 'Bulut Taktik Tahtam'); assert.equal(a[0].trialHours, 24); assert.deepEqual(a[0].prices, { m: 299, y: 2249 });
  });
  await step('altyapı: hosting, alan adı, veritabanı bilgileri ve kendi satırların kaydedilir; şifre gizli durur, gösterilir, satır silinir', async () => {
    await go('[data-tab=apps]'); assert((await txt('.ac')).includes('Altyapı bilgisi girilmemiş')); await shot('2a-uygulamalar'); await go('[data-inf]'); await p.fill('.sh [data-i=hosting]', 'Örnek Hosting'); await p.fill('.sh [data-i=domain]', 'ornek.com'); await p.fill('.sh [data-i=dbName]', 'ornek_db'); await p.fill('.sh [data-i=dbUser]', 'ornek_kul'); await p.fill('.sh [data-i=dbPass]', ' gizli Şifre 1 ');
    assert.equal(await p.getAttribute('.sh [data-i=dbPass]', 'type'), 'password'); await go('.sh .fd .iv [data-eye]'); assert.equal(await p.getAttribute('.sh [data-i=dbPass]', 'type'), 'text'); await go('.sh .fd .iv [data-eye]');
    await go('.sh [data-addrow]'); await p.fill('.sh [data-row]:nth-child(1) [data-rl]', 'FTP kullanıcı adı'); await p.fill('.sh [data-row]:nth-child(1) [data-rv]', 'ftp_kul'); await go('.sh [data-addrow]'); await p.fill('.sh [data-row]:nth-child(2) [data-rl]', 'FTP şifresi'); await p.fill('.sh [data-row]:nth-child(2) [data-rv]', 'ftp-sifre'); await go('.sh [data-row]:nth-child(2) [data-rs]'); assert.equal(await p.getAttribute('.sh [data-row]:nth-child(2) [data-rv]', 'type'), 'password');
    await go('.sh [data-addrow]'); await p.fill('.sh [data-row]:nth-child(3) [data-rl]', 'Silinecek'); await go('.sh [data-row]:nth-child(3) [data-rm]'); await go('.sh [data-addrow]'); await shot('2b-altyapi'); await go('.sh [data-ok]');
    let a = (await db()).apps[0]; assert.deepEqual(a.infra, { rows: [{ label: 'FTP kullanıcı adı', value: 'ftp_kul', secret: false }, { label: 'FTP şifresi', value: 'ftp-sifre', secret: true }], hosting: 'Örnek Hosting', domain: 'ornek.com', dbName: 'ornek_db', dbUser: 'ornek_kul', dbPass: ' gizli Şifre 1 ' }); assert.deepEqual(a.prices, { m: 299, y: 2249 }, 'öteki alanlar bozulmaz'); assert((await txt('.ac')).includes('ornek.com')); assert((await txt('.ac')).includes('7 bilgi kayıtlı'));
    await go('[data-a]'); await p.fill('.sh [data-k=pkg]', 'com.buluttaktik.tahtam'); await go('.sh [data-ok]'); assert.equal((await db()).apps[0].infra.dbName, 'ornek_db', 'düzenleme altyapıyı silmez'); await go('[data-a]'); await go('.sh [data-toinf]'); assert.equal(await p.inputValue('.sh [data-i=dbPass]'), ' gizli Şifre 1 '); assert.equal(await p.locator('.sh [data-row]').count(), 2); assert.equal(await p.getAttribute('.sh [data-row]:nth-child(2) [data-rv]', 'type'), 'password'); await go('.sh [data-x]');
  });
  let mid, aid;
  await step('üye elle eklenir: ad zorunlu, e-posta denetlenir', async () => {
    await go('[data-tab=members]'); await go('[data-add]'); await p.fill('.sh [data-k=name]', 'Deneme Hoca'); await p.fill('.sh [data-k=email]', 'yanlis'); await go('.sh [data-ok]'); assert.equal((await db()).members.length, 0, 'yanlış e-posta kabul edilmez');
    await p.fill('.sh [data-k=email]', 'hoca@example.com'); await p.fill('.sh [data-k=club]', 'Örnek Spor'); await p.fill('.sh [data-k=city]', 'İzmir'); await p.fill('.sh [data-k=role]', 'Antrenör'); await go('.sh [data-ok]');
    const d = await db(); assert.equal(d.members.length, 1); mid = d.members[0].id; aid = d.apps[0].id; assert((await txt('.sh')).includes('Örnek Spor')); assert((await txt('.sh .ac')).includes('deneme ya da lisans yok'));
  });
  await step('deneme başlar: 24 saat sonra biter, üye "Denemede" görünür', async () => {
    const t0 = Date.now(); await go('.sh [data-trial]'); const x = (await db()).access[0]; assert(Math.abs(x.trialEnd - t0 - 24 * 36e5) < 60000, 'deneme 24 saat'); assert((await txt('.sh .st')).includes('Denemede')); await shot('3-uye-denemede');
    assert.equal(await p.evaluate(([m, a, t]) => wfData.status(m, a, t), [mid, aid, t0 + 25 * 36e5]), 'expired', '25 saat sonra süresi dolmuş sayılır');
  });
  await step('lisans açılır: yıllık 365 gün; uzatınca süre bitişe eklenir; özel tarih seçilir', async () => {
    const t0 = Date.now(); await go('.sh [data-grant]'); await go('.sh [data-ok]'); let x = (await db()).access[0]; assert(Math.abs(x.licEnd - t0 - 365 * 864e5) < 60000); assert.equal(x.plan, 'y'); assert.equal(x.source, 'manual'); assert((await txt('.sh .st')).includes('Lisanslı'));
    const end = x.licEnd; await go('.sh [data-grant]'); await go('.sh [data-pl=m]'); await go('.sh [data-ok]'); x = (await db()).access[0]; assert.equal(x.licEnd, end + 30 * 864e5, 'aylık uzatma bitişe eklenir'); await shot('4-uye-lisansli');
    await go('.sh [data-grant]'); await go('.sh [data-pl=custom]'); await go('.sh [data-ok]'); assert.equal((await db()).access[0].licEnd, x.licEnd, 'tarihsiz özel süre kabul edilmez'); await p.fill('.sh [data-until]', '2031-06-30'); await go('.sh [data-ok]'); x = (await db()).access[0]; assert.equal(new Date(x.licEnd).getFullYear(), 2031); assert.equal(x.plan, 'custom');
  });
  await step('iptal ve engel: lisans kapanır, süren deneme varsa o kalır; engelli üye lisanslı olsa da kullanamaz', async () => {
    await go('.sh [data-revoke]'); await go('.sh [data-yes]'); assert.equal(await p.evaluate(([m, a]) => wfData.status(m, a), [mid, aid]), 'trial', 'süren deneme varsa üye denemeye döner'); assert.equal(await p.evaluate(([m, a, t]) => wfData.status(m, a, t), [mid, aid, Date.now() + 25 * 36e5]), 'expired');
    await go('.sh [data-grant]'); await go('.sh [data-ok]'); assert.equal(await p.evaluate(([m, a]) => wfData.status(m, a), [mid, aid]), 'licensed'); await go('.sh [data-block]'); assert.equal(await p.evaluate(([m, a]) => wfData.status(m, a), [mid, aid]), 'blocked'); await go('.sh [data-block]'); assert.equal(await p.evaluate(([m, a]) => wfData.status(m, a), [mid, aid]), 'licensed');
  });
  await step('özet ve süzgeç: sayılar ve hareketler doğru; kayıtlar yeniden açılınca durur', async () => {
    await go('.sh [data-x]'); await go('[data-tab=home]'); const k = await p.locator('.kp b').allInnerTexts(); assert.deepEqual(k, ['1', '1', '1', '0', '0', '0']); assert((await txt('.mn')).includes('Lisans açıldı')); await shot('5-ozet');
    await go('[data-tab=members]'); await go('[data-f=trial]'); assert.equal(await p.locator('.rw').count(), 0); await go('[data-f=licensed]'); assert.equal(await p.locator('.rw').count(), 1); await p.fill('.sr', 'izmir'); await W(150); assert.equal(await p.locator('.rw').count(), 1); await p.fill('.sr', 'yokboyle'); await W(150); assert.equal(await p.locator('.rw').count(), 0);
    await p.evaluate(() => wfData.flush()); const blob = await raw(); assert(blob.length > 200 && !/Deneme Hoca|Örnek Spor|ornek_db|gizli|ftp-sifre|hoca@example/.test(blob), 'telefondaki kayıt şifreli, düz metin yok');
    await p.reload(); await p.waitForSelector('.lk'); assert.equal(await p.evaluate(() => wfData.db().members.length), 0, 'kilitliyken kayıt bellekte yok'); assert.equal(await p.evaluate(() => wfBack()), false);
    await typePin('1111'); await p.waitForFunction(() => document.querySelector('.lk p').textContent.includes('yanlış')); assert(await p.evaluate(() => wfData.locked())); await shot('5b-kilit');
    await typePin('2580'); await p.waitForSelector('.tb'); const d = await db(); assert.equal(d.members.length, 1); assert.equal(d.apps.length, 1); assert(d.log.length >= 5); assert.equal(d.apps[0].infra.dbPass, ' gizli Şifre 1 ');
  });
  await step('örnek veri, bildirim tercihleri, silme', async () => {
    await go('[data-tab=settings]'); await go('[data-pref=cancel]'); assert.equal((await db()).prefs.cancel, false); await shot('6-ayarlar'); await go('[data-demo]'); let d = await db(); assert.equal(d.members.length, 5); assert.equal(d.apps.length, 1, 'aynı uygulama iki kez eklenmez'); await shot('7-ornek-ozet'); assert((await txt('.mn')).includes('gün kaldı'));
    await go('[data-tab=members]'); await shot('8-uyeler'); await p.locator('.rw', { hasText: 'Deneme Hoca' }).tap(); await go('.sh [data-del]'); await go('.sh [data-yes]'); d = await db(); assert.equal(d.members.length, 4); assert(!d.access.some(x => x.memberId === mid));
    await go('[data-tab=settings]'); await go('[data-wipe]'); await go('.sh [data-yes]'); d = await db(); assert.equal(d.members.length + d.apps.length + d.log.length, 0);
  });
  await step('yedek: şifreli dosya çıkar; boş telefonda geri yüklenir ve eski PIN ile açılır; yanlış dosya ve yanlış PIN kabul edilmez', async () => {
    await go('[data-tab=apps]'); await go('[data-add]'); await p.fill('.sh [data-k=name]', 'Yedek Denemesi'); await go('.sh [data-ok]'); await p.fill('.sh [data-i=dbPass]', 'yedek-sifresi-1'); await go('.sh [data-ok]'); await go('[data-tab=settings]'); assert((await txt('.mn')).includes('Hiç yedek alınmadı'));
    const [dl] = await Promise.all([p.waitForEvent('download'), go('[data-bak]')]), fs = require('fs'), text = fs.readFileSync(await dl.path(), 'utf8'), o = JSON.parse(text); assert(/^webfabrik-yonetim-yedek-\d{4}-\d\d-\d\d\.wfyedek\.json$/.test(dl.suggestedFilename()), dl.suggestedFilename()); assert.equal(o.app, 'webfabrik-yonetim'); assert(o.ct.length > 100 && !/Yedek Denemesi|yedek-sifresi/.test(text), 'yedek dosyası şifreli'); await W(200); assert((await txt('.mn')).includes('Son yedek')); await shot('9-yedek');
    const c2 = await br.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true }), q = await c2.newPage(); q.setDefaultTimeout(8000); await q.goto(B + '/index.html'); await q.waitForSelector('.lk'); const pick = async (file) => { const [fc] = await Promise.all([q.waitForEvent('filechooser'), q.locator('[data-restore]').tap()]); await fc.setFiles(file); await q.waitForTimeout(400); }, qpin = async s => { for (const c of s) await q.locator(`.kp2 [data-d="${c}"]`).tap(); await q.locator('.kp2 [data-go]').tap(); await q.waitForTimeout(150); };
    await pick({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') }); assert((await q.locator('.lk').innerText()).includes('PIN belirle'), 'yanlış dosya kabul edilmez');
    await pick({ name: 'y.json', mimeType: 'application/json', buffer: Buffer.from(text) }); assert((await q.locator('.lk').innerText()).includes('Yedek yüklendi')); await qpin('0000'); await q.waitForFunction(() => document.querySelector('.lk p').textContent.includes('yanlış')); await qpin('2580'); await q.waitForSelector('.tb');
    const r = await q.evaluate(() => wfData.db().apps.map(a => [a.name, a.infra && a.infra.dbPass])); assert.deepEqual(r, [['Yedek Denemesi', 'yedek-sifresi-1']]); await c2.close();
    await go('[data-tab=apps]'); await go('[data-a]'); await go('.sh [data-del]'); await go('.sh [data-yes]');
  });
  await step('PIN değişir; elle kilitlenir; 5 yanlış denemede bekletir; "PIN\'i unuttum" her şeyi siler', async () => {
    await go('[data-tab=apps]'); await go('[data-add]'); await p.fill('.sh [data-k=name]', 'Kalıcı Uygulama'); await go('.sh [data-ok]'); await go('.sh [data-x]'); await go('[data-tab=settings]'); await go('[data-pin]'); await typePin('9090'); await typePin('9090'); await p.waitForSelector('.tb');
    await go('[data-tab=settings]'); await go('[data-lock]'); await p.waitForSelector('.lk'); await typePin('2580'); await p.waitForFunction(() => document.querySelector('.lk p').textContent.includes('yanlış')); assert(await p.evaluate(() => wfData.locked()), 'eski PIN açmaz');
    await typePin('9090'); await p.waitForSelector('.tb'); assert.equal((await db()).apps[0].name, 'Kalıcı Uygulama'); await go('[data-tab=settings]'); await go('[data-lock]'); await p.waitForSelector('.lk');
    for (let i = 0; i < 5; i++) { await typePin('0000'); await p.waitForFunction(() => /yanlış|bekle/.test(document.querySelector('.lk p').textContent)); } assert((await txt('.lk p')).includes('bekle')); await typePin('9090'); await W(300); assert(await p.evaluate(() => wfData.locked()), 'bekleme sürerken doğru PIN de açmaz');
    await go('[data-forgot]'); await go('.sh [data-yes]'); assert((await txt('.lk')).includes('PIN belirle')); assert.equal(await raw(), ''); await typePin('4321'); await typePin('4321'); await p.waitForSelector('.tb'); assert.equal((await db()).apps.length, 0);
  });
  await step('geri tuşu: pencereyi kapatır, özete döner, özette çıkışa izin verir', async () => {
    await go('[data-tab=apps]'); await go('[data-add]'); assert.equal(await p.evaluate(() => wfBack()), true); assert(!(await p.$('.bk'))); assert.equal(await p.evaluate(() => wfBack()), true); assert(await p.$('[data-tab=home].on')); assert.equal(await p.evaluate(() => wfBack()), false);
  });
  assert.deepEqual(errs, [], 'tarayıcı hatası'); console.log('\nHepsi geçti.'); await br.close();
})().catch(e => { console.log('FAIL ', e.message.split('\n').slice(0, 6).join('\n      ')); process.exit(1); });
