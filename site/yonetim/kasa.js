/* Şifre kasası: hosting, veritabanı ve benzeri altyapı bilgileri. Kasa bu tarayıcıda, kasa şifresinden türetilen anahtarla (PBKDF2 + AES-GCM)
 * şifrelenir; sunucuya yalnız şifreli metin gider. Kasa şifresi hiçbir yere yazılmaz ve gönderilmez, unutulursa kasa açılamaz.
 * Anahtar yalnız bellekte durur: sayfa yenilenince ya da 5 dakika kullanılmayınca kasa kilitlenir. */
import { st, $, $$, h, yaz, ik, an, api, bildir, hata, is, sor, baslik, sayfala, formPenceresi, girdi } from './cekirdek.js';

const ITER = 600000, SURE = 5 * 60e3, te = new TextEncoder(), td = new TextDecoder(), ub64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const turet = async (sifre, tuz, tur) => crypto.subtle.deriveKey({ name: 'PBKDF2', salt: tuz, iterations: tur, hash: 'SHA-256' }, await crypto.subtle.importKey('raw', te.encode(sifre), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
const coz = async (anahtar, k) => JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ub64(k.iv) }, anahtar, ub64(k.ct))));
const ALAN = [['hosting', 'Hosting şirketi'], ['domain', 'Alan adı'], ['panelUrl', 'Giriş adresi (cPanel)'], ['user', 'Kullanıcı adı'], ['pass', 'Şifre', 1], ['dbName', 'Veritabanı adı'], ['dbUser', 'Veritabanı kullanıcısı'], ['dbPass', 'Veritabanı şifresi', 1]];
const BOY = 25, gorBos = () => ({ q: '', sayfa: 1, ac: -1 });
let acik = null, z;       // { anahtar, tuz, iter, surum, veri: { v, kayitlar } }
let gor = gorBos();       // Listede yazılan arama, sayfa ve açık kaydın sırası
export function kasaKilitle() { acik = null; clearTimeout(z); }
const say = () => { clearTimeout(z); if (acik) z = setTimeout(() => { kasaKilitle(); $$('dialog.ks').forEach(d => d.close()); if (location.hash.startsWith('#kasa')) { st.yonlen(); bildir('Kasa kilitlendi'); } }, SURE); };
for (const o of ['pointerdown', 'keydown']) addEventListener(o, say, { passive: true });

/** Yeni hâli şifreleyip yazar. Sunucu kabul etmezse bellekteki kasa değişmez. */
async function yazKasa(kayitlar, yeni) {
  const a = { ...acik, ...yeni }, veri = { v: 1, kayitlar }, iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, a.anahtar, te.encode(JSON.stringify(veri))));
  const r = await api('PUT', '/admin/vault', { version: a.surum, vault: { salt: b64(a.tuz), iv: b64(iv), iter: a.iter, ct: b64(ct) } }); acik = { ...a, surum: r.version, veri }; say();
}
const yeniAnahtar = async sifre => { const tuz = crypto.getRandomValues(new Uint8Array(16)); return { tuz, iter: ITER, anahtar: await turet(sifre, tuz, ITER) }; };
const sifreAlani = h`${girdi('s1', 'Kasa şifresi', '', { type: 'password', autocomplete: 'new-password', ip: 'En az 10 karakter. Panel şifrenden farklı olsun.' })}${girdi('s2', 'Kasa şifresi, bir daha', '', { type: 'password', autocomplete: 'new-password' })}`, sifreDenet = v => { if (v.s1.length < 10) throw new Error('Kasa şifresi en az 10 karakter olmalı.'); if (v.s1 !== v.s2) throw new Error('Yazdığın iki şifre aynı değil.'); return v.s1; };

export async function kasa(ic) {
  if (!globalThis.crypto?.subtle) return yaz(ic, h`${baslik('Şifre kasası')}<p class="yok">Kasa yalnız güvenli bağlantıda açılır. Adresin https:// ile başladığından emin ol.</p>`);
  const bas = 'Hosting, veritabanı ve diğer altyapı şifrelerin.'; gor = gorBos(); if (acik) return liste(ic);
  const { vault, version, at } = await api('GET', '/admin/vault');
  if (!vault) {
    yaz(ic, h`${baslik('Şifre kasası', bas)}<form class="kart fr dar" novalidate><h2>Kasayı kur</h2><p>Kasaya ayrı bir şifre belirle. Her açılışta bu şifre sorulur.</p><p class="uy"><strong>Bu şifreyi bir yere yaz.</strong> Bu şifre hiçbir yerde saklanmaz. Unutursan kasadakiler geri getirilemez.</p>${sifreAlani}<button class="dg ana">Kasayı kur</button></form>`);
    const f = $('form', ic); f.onsubmit = async e => { e.preventDefault(); const b = $('.ana', f); b.disabled = true; try { const s = sifreDenet(Object.fromEntries(new FormData(f))); await yazKasa([], { ...await yeniAnahtar(s), surum: version }); await liste(ic); } catch (x) { hata(x); b.disabled = false; } }; return;
  }
  yaz(ic, h`${baslik('Şifre kasası', bas)}<form class="kart fr dar" novalidate><h2>${ik('kasa')} Kasa kilitli</h2><input type="text" name="k" autocomplete="username" value="WebFabrik kasa" hidden>${girdi('s', 'Kasa şifresi', '', { type: 'password', autocomplete: 'off' })}<p class="ht" role="alert"></p><button class="dg ana">Kasayı aç</button><p class="yok">Son değişiklik ${an(at)}</p><button type="button" class="dg duz" data-unut>Kasa şifremi unuttum</button></form>`);
  const f = $('form', ic);
  f.onsubmit = async e => { e.preventDefault(); const b = $('.ana', f), s = $('[name=s]', f).value; if (!s) return; b.disabled = true; $('.ht', f).textContent = '';
    try { const tuz = ub64(vault.salt), anahtar = await turet(s, tuz, vault.iter); let veri = null; try { veri = await coz(anahtar, vault); } catch { /* şifre yanlış */ } api('POST', '/admin/vault/log', { ok: !!veri }).catch(() => {}); if (!veri) { $('.ht', f).textContent = 'Kasa şifresi yanlış.'; $('[name=s]', f).select(); b.disabled = false; return; } acik = { anahtar, tuz, iter: vault.iter, surum: version, veri }; say(); await liste(ic); }
    catch (x) { hata(x); b.disabled = false; } };
  is($('[data-unut]', f), async () => { if (!await sor('Kasa sıfırlansın mı?', 'Kasa şifresi geri getirilemez. Devam edersen kasadaki bütün kayıtlar kalıcı olarak silinir ve yeni bir kasa kurarsın. Telefonundaki kayıtlar silinmez, onları yeniden aktarabilirsin.', 'Kasayı sil')) return; await api('DELETE', '/admin/vault?version=' + version); bildir('Kasa sıfırlandı'); await kasa(ic); });
}

const deger = (ad, v, gizli) => v ? h`<div><dt>${ad}</dt><dd><span class="kd1" ${gizli ? h`data-giz="1"` : ''}>${gizli ? '••••••••••' : v}</span>${gizli && h`<button type="button" class="ib" data-goz aria-label="${ad} göster">${ik('goz')}</button>`}<button type="button" class="ib" data-kop aria-label="${ad} kopyala">${ik('kop')}</button></dd></div>` : '';
/** Aramada büyük küçük harf ve Türkçe harf farkı gözetilmez: "sifre" yazan "Şifre"yi de bulur. */
const duz = s => String(s ?? '').toLocaleLowerCase('tr').replace(/[ışğüöçâîû]/g, c => 'isguocaiu'['ışğüöçâîû'.indexOf(c)]);
async function liste(ic) {
  const K = acik.veri.kayitlar; let apps = []; try { apps = (await api('GET', '/admin/apps')).apps; } catch { /* uygulama adları görünmez, kayıtlar yine açılır */ } if (!acik) return;
  yaz(ic, h`${baslik('Şifre kasası', 'Açık. 5 dakika kullanmazsan ya da sayfayı yenilersen kilitlenir.', h`<button type="button" class="dg" data-kil>${ik('kasa')}Kilitle</button><button type="button" class="dg ana" data-ek>${ik('arti')}Kayıt ekle</button>`)}
    ${K.length ? h`<div class="arc"><label class="ar">${ik('ara')}<input type="search" placeholder="Ad, alan adı, kullanıcı adı ara" aria-label="Kasada ara" value="${gor.q}"></label></div><div data-liste></div>` : h`<div class="kart"><p>Kasa boş. Bir kayıt ekle ya da telefonundaki altyapı bilgilerini aktar.</p></div>`}
    <details class="kart" ${K.length ? '' : h`open`}><summary>Telefondaki bilgileri aktar</summary><ol class="ad"><li>Telefonda WebFabrik Yönetim'i aç, <strong>Ayarlar</strong> bölümünden <strong>Yedek al</strong> de ve dosyayı kaydet ya da bu bilgisayara gönder.</li><li>Dosyayı burada seç ve telefondaki uygulamanın PIN'ini yaz.</li></ol><p class="yok">Dosya bu tarayıcıda açılır, sunucuya gönderilmez. Telefondaki kayıtlar değişmez. Sonradan telefonda yaptığın değişiklik kasaya kendiliğinden gelmez.</p><div class="dgl"><button type="button" class="dg" data-akt>${ik('in')}Yedek dosyası seç</button><input type="file" accept=".json,application/json" hidden></div></details>
    <div class="dgl"><button type="button" class="dg duz" data-sif>Kasa şifresini değiştir</button></div>`);
  $('[data-kil]', ic).onclick = () => { kasaKilitle(); kasa(ic).catch(hata); }; $('[data-ek]', ic).onclick = () => duzenle(ic, -1, apps);
  if (K.length) kayitlar(ic, apps);
  const dosya = $('[type=file]', ic); $('[data-akt]', ic).onclick = () => dosya.click(); dosya.onchange = async () => { const d = dosya.files[0]; dosya.value = ''; if (d) try { await aktar(ic, await d.text()); } catch (e) { hata(e); } };
  $('[data-sif]', ic).onclick = () => formPenceresi('Kasa şifresini değiştir', h`<p>Yeni şifreyi bir yere yaz. Unutursan kasa açılamaz.</p>${sifreAlani}`, 'Değiştir', async v => { await yazKasa(acik.veri.kayitlar, await yeniAnahtar(sifreDenet(v))); bildir('Kasa şifresi değişti'); }).classList.add('ks');
}
const kopyala = async (v, m) => { try { await navigator.clipboard.writeText(v); bildir(m); } catch { throw new Error('Kopyalanamadı. Göster düğmesine basıp elle kopyala.'); } };
/** Arama kutusunun altındaki kısa liste: ada göre sıralı, sayfalı; ayrıntı yalnız tıklanan kayıtta açılır. */
function kayitlar(ic, apps) {
  const L = $('[data-liste]', ic), ara = $('[type=search]', ic), uyg = x => apps.find(a => a.id === x.appId)?.name;
  // Gizli değerler aramaya girmez: ekranda görünmeyen bir şifre yüzünden kayıt çıkması yanıltır.
  const l = acik.veri.kayitlar.map((x, i) => ({ x, i, m: duz([x.ad, uyg(x), ...ALAN.filter(a => !a[2]).map(([k]) => x[k]), x.not, ...(x.rows || []).flatMap(r => [r.label, r.secret ? '' : r.value])].join(' ')) })).sort((a, b) => a.x.ad.localeCompare(b.x.ad, 'tr', { numeric: true }));
  const bul = () => { const q = duz(gor.q).split(/\s+/).filter(Boolean); return l.filter(k => q.every(s => k.m.includes(s))); };
  const ayrinti = x => h`<div class="ksa"><dl class="bl ksd">${ALAN.map(([k, t, g]) => deger(t, x[k], g))}${(x.rows || []).map(r => deger(r.label || 'Diğer', r.value, r.secret))}</dl>${x.not && h`<p class="mt2">${x.not}</p>`}<button type="button" class="dg" data-duz>${ik('kalem')}Düzenle</button></div>`;
  const ciz = () => {
    const s = bul(); gor.sayfa = Math.max(1, Math.min(gor.sayfa, Math.ceil(s.length / BOY)));
    yaz(L, h`<p class="tp" role="status">${gor.q.trim() ? `${s.length} sonuç` : `${l.length} kayıt`}</p>${s.length ? h`<div class="kart ksl">${s.slice((gor.sayfa - 1) * BOY, gor.sayfa * BOY).map(({ x, i }) => { const ac = i === gor.ac, u = uyg(x); return h`<article class="${ac ? 'ac' : ''}" data-i="${i}"><div class="ksb"><button type="button" class="ksk" data-ac aria-expanded="${String(ac)}">${ik(ac ? 'alt' : 'ok')}<span><strong>${x.ad}</strong>${u && u !== x.ad && h`<small>${u}</small>`}</span><span class="ks2"><small>${x.domain}</small><small>${x.user}</small></span></button>${x.pass && h`<button type="button" class="dg" data-hk aria-label="${x.ad} şifresini kopyala">${ik('kop')}<span>Şifre</span></button>`}</div>${ac && ayrinti(x)}</article>`; })}</div>${sayfala(gor.sayfa, s.length, BOY)}` : h`<p class="yok">Bu aramaya uyan kayıt yok.</p>`}`);
    $$('[data-syf]', L).forEach(b => { b.onclick = () => { gor.sayfa = +b.dataset.syf; gor.ac = -1; ciz(); ic.scrollIntoView(); }; });
    $$('[data-i]', L).forEach(k => {
      const i = +k.dataset.i, x = acik.veri.kayitlar[i]; $('[data-ac]', k).onclick = () => { gor.ac = gor.ac === i ? -1 : i; ciz(); const y = $(`[data-i="${i}"]`, L); $('[data-ac]', y).focus({ preventScroll: true }); y.scrollIntoView({ block: 'nearest' }); };
      if ($('[data-hk]', k)) is($('[data-hk]', k), () => kopyala(x.pass, `${x.ad}: şifre kopyalandı`)); if (i !== gor.ac) return;
      $('[data-duz]', k).onclick = () => duzenle(ic, i, apps); const degerler = [...ALAN.map(([a]) => x[a]), ...(x.rows || []).map(r => r.value)].filter(Boolean);
      $$('dl > div', k).forEach((s, n) => { const y = $('.kd1', s), g = $('[data-goz]', s); if (g) g.onclick = () => { const kapali = y.dataset.giz === '1'; y.textContent = kapali ? degerler[n] : '••••••••••'; y.dataset.giz = kapali ? '0' : '1'; }; is($('[data-kop]', s), () => kopyala(degerler[n], 'Kopyalandı')); });
    });
  };
  if (gor.ac >= 0) { let n = bul().findIndex(k => k.i === gor.ac); if (n < 0) { gor.q = ara.value = ''; n = bul().findIndex(k => k.i === gor.ac); } gor.sayfa = Math.floor(n / BOY) + 1; }
  ara.oninput = () => { gor.q = ara.value; gor.sayfa = 1; gor.ac = -1; ciz(); }; ara.onkeydown = e => { const k = bul()[0]; if (e.key === 'Enter' && k) { gor.ac = k.i; gor.sayfa = 1; ciz(); } };
  ciz(); if (gor.ac >= 0) $(`[data-i="${gor.ac}"]`, L)?.scrollIntoView({ block: 'nearest' });
}
const satir = r => h`<div class="ksr" data-r><input data-rl placeholder="Adı, örneğin FTP şifresi" aria-label="Bilginin adı" maxlength="80" value="${r.label}"><input data-rv placeholder="Değeri" aria-label="Değeri" maxlength="2000" autocomplete="off" value="${r.value}"><label class="tk"><input type="checkbox" data-rs ${r.secret ? h`checked` : ''}>Gizli</label><button type="button" class="ib" data-rk aria-label="Satırı sil">${ik('sil')}</button></div>`;
function duzenle(ic, i, apps) {
  const x = i < 0 ? { ad: '', rows: [] } : acik.veri.kayitlar[i], surum = acik.surum, eski = structuredClone(acik.veri.kayitlar);
  const d = formPenceresi(i < 0 ? 'Kayıt ekle' : x.ad, h`<div class="fy">${girdi('ad', 'Kaydın adı', x.ad, { maxlength: 80, placeholder: 'Örneğin webfabrik.com.tr hosting' })}<label class="al">Hangi uygulama<select name="appId"><option value="">Uygulamaya bağlı değil</option>${apps.map(a => h`<option value="${a.id}" ${a.id === x.appId ? h`selected` : ''}>${a.name}</option>`)}</select></label></div><div class="fy">${ALAN.map(([k, t]) => girdi(k, t, x[k] || '', { maxlength: 500, autocomplete: 'off', spellcheck: 'false' }))}</div><div class="et">Diğer bilgiler</div><div data-rows>${(x.rows || []).map(satir)}</div><button type="button" class="dg" data-re>${ik('arti')}Satır ekle</button><label class="al">Not<textarea name="not" rows="3" maxlength="4000">${x.not}</textarea></label>${i >= 0 && h`<button type="button" class="dg sil" data-sil>Bu kaydı sil</button>`}`, 'Kaydet', async (v, f) => {
    if (!v.ad.trim()) throw new Error('Kayda bir ad ver.'); const y = { ad: v.ad.trim(), appId: +v.appId || null, not: v.not.trim(), rows: $$('[data-r]', f).map(r => ({ label: $('[data-rl]', r).value.trim(), value: $('[data-rv]', r).value, secret: $('[data-rs]', r).checked })).filter(r => r.label || r.value) }; for (const [k, , g] of ALAN) y[k] = g ? v[k] : v[k].trim();
    await kaydet(i < 0 ? [...eski, y] : eski.map((e, n) => n === i ? y : e), i < 0 ? eski.length : i); });
  const kaydet = async (l, ac) => { if (!acik || acik.surum !== surum) throw new Error('Kasa kilitlenmiş. Yeniden aç.'); await yazKasa(l); gor.ac = ac; bildir('Kasa kaydedildi'); await liste(ic); };
  d.classList.add('ks', 'gn'); const R = $('[data-rows]', d); R.onclick = e => e.target.closest('[data-rk]')?.closest('[data-r]').remove(); $('[data-re]', d).onclick = () => { R.insertAdjacentHTML('beforeend', String(satir({ label: '', value: '', secret: true }))); R.lastElementChild.querySelector('input').focus(); };
  if ($('[data-sil]', d)) is($('[data-sil]', d), async () => { if (!await sor(`${x.ad} silinsin mi?`, 'Bu kayıt kasadan silinir.', 'Sil')) return; await kaydet(eski.filter((_, n) => n !== i), -1); d.close(); });
}
/** Telefon uygulamasının şifreli yedeğinden (www/js/data.js, exportBackup) altyapı bilgilerini alır. Kasada dolu olan alanın üstüne yazmaz; farklı değeri ayrı satır olarak ekler. */
async function aktar(ic, metin) {
  let o; try { o = JSON.parse(metin); } catch { /* aşağıda söylenir */ } if (o?.app !== 'webfabrik-yonetim' || !o.salt || !o.iv || !o.ct) throw new Error('Bu dosya bir WebFabrik Yönetim yedeği değil.');
  formPenceresi('Telefondan aktar', h`<p>Yedeği aldığın sıradaki PIN'i yaz.</p>${girdi('pin', 'Telefondaki uygulamanın PIN kodu', '', { type: 'password', inputmode: 'numeric', autocomplete: 'off' })}`, 'Aktar', async v => {
    let db; try { db = await coz(await turet(v.pin, ub64(o.salt), 310000), o); } catch { throw new Error('PIN yanlış ya da dosya bozuk.'); }
    const l = structuredClone(acik.veri.kayitlar); let n = 0;
    for (const [id, inf] of Object.entries(db.infra || {})) {
      if (!Object.entries(inf).some(([k, d]) => k === 'rows' ? d?.length : d)) continue; n++;
      let k = l.find(x => x.appId === +id); if (!k) l.push(k = { ad: (db.apps || []).find(a => String(a.id) === id)?.name || 'Telefondan gelen kayıt', appId: +id, rows: [] }); k.rows ||= []; const ekle = r => { if (!k.rows.some(x => x.label === r.label && x.value === r.value)) k.rows.push(r); };
      for (const [a, t, g] of ALAN) if (inf[a]) { if (!k[a]) k[a] = inf[a]; else if (k[a] !== inf[a]) ekle({ label: t + ' (telefondaki)', value: inf[a], secret: !!g }); }
      for (const r of inf.rows || []) ekle({ label: r.label || '', value: r.value || '', secret: !!r.secret });
    }
    if (!n) throw new Error('Bu yedekte altyapı bilgisi yok.'); await yazKasa(l); bildir(`${n} kayıt telefondan aktarıldı`); await liste(ic);
  }).classList.add('ks');
}
