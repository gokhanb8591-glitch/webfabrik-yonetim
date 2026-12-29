/* Şifre kasası: hosting, veritabanı ve benzeri altyapı bilgileri. Kasa bu tarayıcıda, kasa şifresinden türetilen anahtarla (PBKDF2 + AES-GCM)
 * şifrelenir; sunucuya yalnız şifreli metin gider. Kasa şifresi hiçbir yere yazılmaz ve gönderilmez, unutulursa kasa açılamaz.
 * Anahtar yalnız bellekte durur: sayfa yenilenince ya da 5 dakika kullanılmayınca kasa kilitlenir. */
import { st, $, $$, h, yaz, ik, an, api, bildir, hata, is, sor, baslik, sayfala, formPenceresi, pencere, girdi } from './cekirdek.js';
import { TUR, SIRA, ESKI, alanlar, bosMu, dolu, bolumAdi, cevir, yukselt, oner, tasi, birlestir } from './kasa-sema.js';

const ITER = 600000, SURE = 5 * 60e3, te = new TextEncoder(), td = new TextDecoder(), ub64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const turet = async (sifre, tuz, tur) => crypto.subtle.deriveKey({ name: 'PBKDF2', salt: tuz, iterations: tur, hash: 'SHA-256' }, await crypto.subtle.importKey('raw', te.encode(sifre), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
const coz = async (anahtar, k) => JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ub64(k.iv) }, anahtar, ub64(k.ct))));
const BOY = 25, gorBos = () => ({ q: '', sayfa: 1, ac: -1 });
let acik = null, z;       // { anahtar, tuz, iter, surum, veri: { v: 2, projeler, eski? }, yeniDuzen: eski düzenden az önce geçti, henüz yazılmadı }
let gor = gorBos();       // Listede yazılan arama, sayfa ve açık kaydın sırası
export function kasaKilitle() { acik = null; clearTimeout(z); }
const say = () => { clearTimeout(z); if (acik) z = setTimeout(() => { kasaKilitle(); $$('dialog.ks').forEach(d => d.close()); if (location.hash.startsWith('#kasa')) { st.yonlen(); bildir('Kasa kilitlendi'); } }, SURE); };
for (const o of ['pointerdown', 'keydown']) addEventListener(o, say, { passive: true });

/** Yeni hâli şifreleyip yazar. Sunucu kabul etmezse bellekteki kasa değişmez. */
async function yazKasa(projeler, yeni, eski = acik?.veri.eski) {
  const a = { ...acik, ...yeni }, veri = { v: 2, projeler, ...(eski ? { eski } : {}) }, iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, a.anahtar, te.encode(JSON.stringify(veri))));
  const r = await api('PUT', '/admin/vault', { version: a.surum, vault: { salt: b64(a.tuz), iv: b64(iv), iter: a.iter, ct: b64(ct) } }); acik = { ...a, surum: r.version, veri, yeniDuzen: false }; say();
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
    try { const tuz = ub64(vault.salt), anahtar = await turet(s, tuz, vault.iter); let veri = null; try { veri = await coz(anahtar, vault); } catch { /* şifre yanlış */ } api('POST', '/admin/vault/log', { ok: !!veri }).catch(() => {}); if (!veri) { $('.ht', f).textContent = 'Kasa şifresi yanlış.'; $('[name=s]', f).select(); b.disabled = false; return; } acik = { anahtar, tuz, iter: vault.iter, surum: version, veri: yukselt(veri, at), yeniDuzen: veri.v !== 2 && veri.kayitlar?.length > 0 }; say(); await liste(ic); }
    catch (x) { hata(x); b.disabled = false; } };
  is($('[data-unut]', f), async () => { if (!await sor('Kasa sıfırlansın mı?', 'Kasa şifresi geri getirilemez. Devam edersen kasadaki bütün kayıtlar kalıcı olarak silinir ve yeni bir kasa kurarsın. Telefonundaki kayıtlar silinmez, onları yeniden aktarabilirsin.', 'Kasayı sil')) return; await api('DELETE', '/admin/vault?version=' + version); bildir('Kasa sıfırlandı'); await kasa(ic); });
}

const adres = v => /^(https?:\/\/)?[\w-]+(\.[\w-]+)*\.[a-z]{2,}(:\d+)?(\/\S*)?$/i.test(v) ? (/^https?:/i.test(v) ? v : 'https://' + v) : '';
/** Bir bilgi satırı: göster, kopyala, varsa sayfasını aç. D, ekrandaki değerlerin sırayla tutulduğu dizi; gizli değer HTML'e yazılmaz. */
const deger = (D, ad, v, gizli, ac) => h`<div data-n="${D.push(v) - 1}"><dt>${ad}</dt><dd><span class="kd1" ${gizli ? h`data-giz="1"` : ''}>${gizli ? '••••••••••' : v}</span><span class="kdd">${gizli && h`<button type="button" class="ib" data-goz aria-label="${ad} göster">${ik('goz')}</button>`}<button type="button" class="ib" data-kop aria-label="${ad} kopyala">${ik('kop')}</button>${ac && h`<a class="ib" href="${ac}" target="_blank" rel="noopener noreferrer" aria-label="${ad} sayfasını aç">${ik('dis')}</a>`}</span></dd></div>`;
const kopyala = async (v, m) => { try { await navigator.clipboard.writeText(v); bildir(m); } catch { throw new Error('Kopyalanamadı. Göster düğmesine basıp elle kopyala.'); } };
const degerBagla = (kap, D) => $$('[data-n]', kap).forEach(s => { const v = D[+s.dataset.n], y = $('.kd1', s), g = $('[data-goz]', s); if (g) g.onclick = () => { const kapali = y.dataset.giz === '1'; y.textContent = kapali ? v : '••••••••••'; y.dataset.giz = kapali ? '0' : '1'; }; is($('[data-kop]', s), () => kopyala(v, `${$('dt', s).textContent} kopyalandı`)); });
/** Aramada büyük küçük harf ve Türkçe harf farkı gözetilmez: "sifre" yazan "Şifre"yi de bulur. */
const duz = s => String(s ?? '').toLocaleLowerCase('tr').replace(/[ışğüöçâîû]/g, c => 'isguocaiu'['ışğüöçâîû'.indexOf(c)]);
async function liste(ic) {
  const K = acik.veri.projeler, E = acik.veri.eski; let apps = []; try { apps = (await api('GET', '/admin/apps')).apps; } catch { /* uygulama adları görünmez, kayıtlar yine açılır */ } if (!acik) return;
  yaz(ic, h`${baslik('Şifre kasası', 'Her proje için bir kayıt. 5 dakika kullanmazsan ya da sayfayı yenilersen kasa kilitlenir.', h`<button type="button" class="dg" data-kil>${ik('kasa')}Kilitle</button><button type="button" class="dg ana" data-ek>${ik('arti')}Proje ekle</button>`)}
    ${acik.yeniDuzen && h`<div class="uy ydz"><p><strong>Kayıtların bölümlere ayrıldı, hiçbir bilgi silinmedi.</strong> Yanlış yerde duran bir bilgi varsa bölümün Düzenle düğmesinden başka bölüme taşı. Eski hâli de sayfanın altında duruyor.</p></div>`}
    ${K.length ? h`<div class="arc"><label class="ar">${ik('ara')}<input type="search" placeholder="Proje, alan adı, kullanıcı adı ara" aria-label="Kasada ara" value="${gor.q}"></label></div><div data-liste></div>` : h`<div class="kart"><p>Kasa boş. Bir proje ekle ya da telefonundaki altyapı bilgilerini aktar.</p></div>`}
    <details class="kart" ${K.length ? '' : h`open`}><summary>Telefondaki bilgileri aktar</summary><ol class="ad"><li>Telefonda WebFabrik Yönetim'i aç, <strong>Ayarlar</strong> bölümünden <strong>Yedek al</strong> de ve dosyayı kaydet ya da bu bilgisayara gönder.</li><li>Dosyayı burada seç ve telefondaki uygulamanın PIN'ini yaz.</li></ol><p class="yok">Dosya bu tarayıcıda açılır, sunucuya gönderilmez. Telefondaki kayıtlar değişmez. Sonradan telefonda yaptığın değişiklik kasaya kendiliğinden gelmez.</p><div class="dgl"><button type="button" class="dg" data-akt>${ik('in')}Yedek dosyası seç</button><input type="file" accept=".json,application/json" hidden></div></details>
    ${E && h`<details class="kart" data-eski><summary>Kayıtların eski düzendeki hâli</summary><div data-ei></div></details>`}
    <div class="dgl"><button type="button" class="dg duz" data-sif>Kasa şifresini değiştir</button></div>`);
  $('[data-kil]', ic).onclick = () => { kasaKilitle(); kasa(ic).catch(hata); }; $('[data-ek]', ic).onclick = () => proje(ic, -1, apps);
  if (K.length) kayitlar(ic, apps);
  if (E) $('[data-eski]', ic).ontoggle = e => { if (e.target.open && acik) eskiler(ic, $('[data-ei]', ic), E); };
  const dosya = $('[type=file]', ic); $('[data-akt]', ic).onclick = () => dosya.click(); dosya.onchange = async () => { const d = dosya.files[0]; dosya.value = ''; if (d) try { await aktar(ic, await d.text()); } catch (e) { hata(e); } };
  $('[data-sif]', ic).onclick = () => formPenceresi('Kasa şifresini değiştir', h`<p>Yeni şifreyi bir yere yaz. Unutursan kasa açılamaz.</p>${sifreAlani}`, 'Değiştir', async v => { await yazKasa(acik.veri.projeler, await yeniAnahtar(sifreDenet(v))); bildir('Kasa şifresi değişti'); }).classList.add('ks');
}
/** Yeni düzene geçmeden önceki kayıtlar, olduğu gibi. */
function eskiler(ic, kap, E) {
  const D = [];
  yaz(kap, h`<p class="yok">Bu kopya ${an(E.at)} tarihindeki hâlidir ve değişmez. Yeni düzende her şeyin yerinde olduğundan emin olunca silebilirsin.</p>${E.kayitlar.map(x => h`<div class="esk"><h3>${x.ad}</h3><dl class="ksd ksi">${ESKI.filter(([k]) => x[k]).map(([k, t, g]) => deger(D, t, x[k], g))}${(x.rows || []).map(r => deger(D, r.label || 'Diğer', r.value, r.secret))}</dl>${x.not && h`<p class="mt2">${x.not}</p>`}</div>`)}<div class="dgl"><button type="button" class="dg" data-edon>Kayıtları bu hâline döndür</button><button type="button" class="dg sil" data-esil>Bu eski kopyayı sil</button></div>`);
  degerBagla(kap, D);
  is($('[data-edon]', kap), async () => { if (!await sor('Kayıtlar eski hâline dönsün mü?', 'Yeni düzende yaptığın bütün değişiklikler ve sonradan eklediğin projeler silinir. Eski kayıtlar yeniden bölümlere ayrılır.', 'Eski hâline döndür')) return; await degistir(E.kayitlar.map(cevir), acik?.surum); gor = gorBos(); bildir('Kayıtlar eski hâline döndü'); await liste(ic); });
  is($('[data-esil]', kap), async () => { if (!await sor('Eski kopya silinsin mi?', 'Yeni düzendeki kayıtların kalır.', 'Eski kopyayı sil')) return; if (!acik) throw new Error(KILIT); await yazKasa(acik.veri.projeler, {}, null); bildir('Eski kopya silindi'); await liste(ic); });
}
const KILIT = 'Kasa kilitlenmiş. Yeniden aç.';
/** Pencere açıkken kasa kilitlendiyse ya da başka bir kayıtla değiştiyse eski hâlin üstüne yazılmaz. */
async function degistir(projeler, surum) { if (!acik || acik.surum !== surum) throw new Error(KILIT); await yazKasa(projeler); }

/** Arama kutusunun altındaki kısa liste: ada göre sıralı, sayfalı; bölümler yalnız tıklanan projede açılır. */
function kayitlar(ic, apps) {
  const L = $('[data-liste]', ic), ara = $('[type=search]', ic), uyg = x => apps.find(a => a.id === x.appId)?.name, sirali = x => x.bolumler.map((b, n) => ({ b, n })).sort((p, q) => SIRA.indexOf(p.b.tur) - SIRA.indexOf(q.b.tur) || p.n - q.n);
  // Gizli değerler aramaya girmez: ekranda görünmeyen bir şifre yüzünden kayıt çıkması yanıltır.
  const l = acik.veri.projeler.map((x, i) => ({ x, i, m: duz([x.ad, uyg(x), x.not, ...x.bolumler.flatMap(b => [TUR[b.tur]?.[0], b.etiket, ...dolu(b).map(d => d.k ? (d.gizli ? '' : d.v) : d.ad + ' ' + (d.gizli ? '' : d.v))])].join(' ')) })).sort((a, b) => a.x.ad.localeCompare(b.x.ad, 'tr', { numeric: true }));
  const bul = () => { const q = duz(gor.q).split(/\s+/).filter(Boolean); return l.filter(k => q.every(s => k.m.includes(s))); };
  const ozet = x => { const s = {}; for (const { b } of sirali(x)) s[b.tur] = (s[b.tur] || 0) + 1; return Object.entries(s).map(([t, n]) => h`<span class="cip">${TUR[t]?.[0]}${n > 1 && ` (${n})`}</span>`); };
  const ayrinti = (x, D) => h`<div class="ksa">${x.not && h`<p class="mt2 uy">${x.not}</p>`}${x.bolumler.length ? h`<div class="bol">${sirali(x).map(({ b, n }) => h`<section class="bl1" data-b="${n}"><div class="bb">${ik(TUR[b.tur][1])}<h3>${TUR[b.tur][0]}${b.etiket && h`<small>${b.etiket}</small>`}</h3><button type="button" class="dg duz kc" data-bd aria-label="${TUR[b.tur][0]} ${bolumAdi(b)} bölümünü düzenle">${ik('kalem')}Düzenle</button></div><dl class="ksd">${dolu(b).map(d => deger(D, d.ad, d.v, d.gizli, !d.gizli && ['adres', 'alan'].includes(d.k) && adres(d.v)))}</dl></section>`)}</div>` : h`<p class="yok">Bu projede henüz bilgi yok. Hosting, veritabanı, e-posta gibi bölümleri tek tek ekle.</p>`}<div class="dgl"><button type="button" class="dg ana" data-be>${ik('arti')}Bölüm ekle</button><button type="button" class="dg" data-duz>${ik('kalem')}Proje adı ve notu</button></div></div>`;
  const ciz = () => {
    const s = bul(), D = []; gor.sayfa = Math.max(1, Math.min(gor.sayfa, Math.ceil(s.length / BOY)));
    yaz(L, h`<p class="tp" role="status">${gor.q.trim() ? `${s.length} sonuç` : `${l.length} proje`}</p>${s.length ? h`<div class="kart ksl">${s.slice((gor.sayfa - 1) * BOY, gor.sayfa * BOY).map(({ x, i }) => { const ac = i === gor.ac, u = uyg(x), alan = x.bolumler.find(b => b.tur === 'alan' && b.alan)?.alan; return h`<article class="${ac ? 'ac' : ''}" data-i="${i}"><button type="button" class="ksk" data-ac aria-expanded="${String(ac)}">${ik(ac ? 'alt' : 'ok')}<span><strong>${x.ad}</strong><small>${[alan, u !== x.ad && u].filter(Boolean).join(', ')}</small></span><span class="cps">${ozet(x)}</span></button>${ac && ayrinti(x, D)}</article>`; })}</div>${sayfala(gor.sayfa, s.length, BOY)}` : h`<p class="yok">Bu aramaya uyan kayıt yok.</p>`}`);
    degerBagla(L, D); $$('[data-syf]', L).forEach(b => { b.onclick = () => { gor.sayfa = +b.dataset.syf; gor.ac = -1; ciz(); ic.scrollIntoView(); }; });
    $$('[data-i]', L).forEach(k => {
      const i = +k.dataset.i; $('[data-ac]', k).onclick = () => { gor.ac = gor.ac === i ? -1 : i; ciz(); const y = $(`[data-i="${i}"]`, L); $('[data-ac]', y).focus({ preventScroll: true }); y.scrollIntoView({ block: 'nearest' }); }; if (i !== gor.ac) return;
      $('[data-duz]', k).onclick = () => proje(ic, i, apps); $('[data-be]', k).onclick = () => bolumSec(ic, i); $$('[data-b]', k).forEach(s => { $('[data-bd]', s).onclick = () => bolum(ic, i, +s.dataset.b); });
    });
  };
  if (gor.ac >= 0) { let n = bul().findIndex(k => k.i === gor.ac); if (n < 0) { gor.q = ara.value = ''; n = bul().findIndex(k => k.i === gor.ac); } gor.sayfa = Math.floor(n / BOY) + 1; }
  ara.oninput = () => { gor.q = ara.value; gor.sayfa = 1; gor.ac = -1; ciz(); }; ara.onkeydown = e => { const k = bul()[0]; if (e.key === 'Enter' && k) { gor.ac = k.i; gor.sayfa = 1; ciz(); } };
  ciz(); if (gor.ac >= 0) $(`[data-i="${gor.ac}"]`, L)?.scrollIntoView({ block: 'nearest' });
}
/** Projenin kendisi: adı, bağlı uygulama ve not. Bilgiler bölümlerde durur. */
function proje(ic, i, apps) {
  const P = acik.veri.projeler, x = P[i] || { ad: '', not: '', bolumler: [] }, surum = acik.surum, bitti = async (l, ac) => { await degistir(l, surum); gor.ac = ac; bildir('Kasa kaydedildi'); await liste(ic); };
  const d = formPenceresi(i < 0 ? 'Proje ekle' : 'Proje adı ve notu', h`${girdi('ad', 'Projenin adı', x.ad, { maxlength: 80, placeholder: 'Örneğin Turnuva 360' })}<label class="al">Hangi uygulama<select name="appId"><option value="">Uygulamaya bağlı değil</option>${apps.map(a => h`<option value="${a.id}" ${a.id === x.appId ? h`selected` : ''}>${a.name}</option>`)}</select></label><label class="al">Not<textarea name="not" rows="3" maxlength="4000">${x.not}</textarea></label>${i < 0 ? h`<p class="yok">Hosting, veritabanı, e-posta gibi bilgileri sonraki adımda bölüm bölüm eklersin.</p>` : h`<button type="button" class="dg sil" data-sil>Projeyi sil</button>`}`, i < 0 ? 'Devam et' : 'Kaydet', async v => {
    if (!v.ad.trim()) throw new Error('Projeye bir ad ver.'); const y = { ...x, ad: v.ad.trim(), appId: +v.appId || null, not: v.not.trim() }; await bitti(i < 0 ? [...P, y] : P.map((e, n) => n === i ? y : e), i < 0 ? P.length : i); if (i < 0) setTimeout(() => acik && bolumSec(ic, P.length)); });
  d.classList.add('ks'); if (i >= 0) is($('[data-sil]', d), async () => { if (!await sor(`${x.ad} silinsin mi?`, 'Projenin bütün bölümleri kasadan silinir.', 'Sil')) return; await bitti(P.filter((_, n) => n !== i), -1); d.close(); });
}
function bolumSec(ic, i) {
  const d = pencere('Ne eklemek istiyorsun?', h`<div class="tsc">${SIRA.map(t => h`<button type="button" data-t="${t}">${ik(TUR[t][1])}<span><strong>${TUR[t][0]}</strong><small>${TUR[t][2]}</small></span></button>`)}</div>`); d.classList.add('ks', 'gn');
  $$('[data-t]', d).forEach(b => { b.onclick = () => { d.close(); if (acik) bolum(ic, i, -1, b.dataset.t); }; });
}
const satir = r => h`<div class="ksr" data-r><input data-rl placeholder="Adı" aria-label="Bilginin adı" maxlength="80" value="${r.label}"><input data-rv placeholder="Değeri" aria-label="Değeri" maxlength="2000" autocomplete="off" value="${r.value}"><label class="tk"><input type="checkbox" data-rs ${r.secret ? h`checked` : ''}>Gizli</label><button type="button" class="ib" data-rk aria-label="Satırı sil">${ik('sil')}</button></div>`;
/** Tek bölümün formu. no < 0 ise yeni bölüm eklenir. */
function bolum(ic, i, no, tur) {
  const P = acik.veri.projeler, x = P[i], b = x.bolumler[no] || { tur, etiket: '', rows: tur === 'diger' ? [{ label: '', value: '', secret: false }] : [] }, A = alanlar(b), surum = acik.surum;
  const bitti = async (y, m) => { await degistir(P.map((e, n) => n === i ? y : e), surum); gor.ac = i; bildir(m); await liste(ic); };
  const d = formPenceresi(TUR[b.tur][0], h`<p class="yok">${x.ad}. Yalnız bildiklerini doldur, boş alanlar görünmez.</p>${A.length ? h`<div class="fy">${A.map(([k, t, , o]) => girdi(k, t, b[k] || '', { maxlength: 1000, autocomplete: 'off', spellcheck: 'false', ...(o ? { placeholder: o } : {}) }))}</div><div class="et">Başka bilgi</div>` : ''}<div data-rows>${(b.rows || []).map(satir)}</div><button type="button" class="dg" data-re>${ik('arti')}Satır ekle</button>${girdi('etiket', 'Bölümün adı (isteğe bağlı)', b.etiket || '', { maxlength: 60, autocomplete: 'off', ip: 'Aynı türden birkaç bölümü ayırmak için. Örneğin: yedek hesap.' })}${no >= 0 && h`<div class="dgl">${dolu(b).length ? h`<button type="button" class="dg" data-tas>${ik('tasi')}Başka bölüme taşı</button>` : ''}<button type="button" class="dg sil" data-sil>Bölümü sil</button></div>`}`, 'Kaydet', async (v, f) => {
    const y = { tur: b.tur, etiket: v.etiket.trim(), rows: $$('[data-r]', f).map(r => ({ label: $('[data-rl]', r).value.trim(), value: $('[data-rv]', r).value, secret: $('[data-rs]', r).checked })).filter(r => r.label || r.value) }; for (const [k, , g] of A) { const s = g ? v[k] : v[k].trim(); if (s) y[k] = s; }
    if (bosMu(y)) throw new Error('En az bir bilgi yaz.'); await bitti({ ...x, bolumler: no < 0 ? [...x.bolumler, y] : x.bolumler.map((e, n) => n === no ? y : e) }, 'Kasa kaydedildi'); });
  d.classList.add('ks', 'gn'); const R = $('[data-rows]', d); R.onclick = e => e.target.closest('[data-rk]')?.closest('[data-r]').remove(); $('[data-re]', d).onclick = () => { R.insertAdjacentHTML('beforeend', String(satir({ label: '', value: '', secret: false }))); R.lastElementChild.querySelector('input').focus(); };
  if (no < 0) return; if ($('[data-tas]', d)) $('[data-tas]', d).onclick = () => { d.close(); if (acik) tasiPenceresi(x, no, bitti); };
  is($('[data-sil]', d), async () => { if (!await sor('Bölüm silinsin mi?', `${x.ad} projesindeki "${[TUR[b.tur][0], bolumAdi(b)].filter(Boolean).join(', ')}" bölümü kasadan silinir.`, 'Sil')) return; await bitti({ ...x, bolumler: x.bolumler.filter((_, n) => n !== no) }, 'Bölüm silindi'); d.close(); });
}
/** Yanlış yere yazılmış bilgiyi, yeniden yazmadan doğru bölüme geçirir. */
function tasiPenceresi(x, no, bitti) {
  const b = x.bolumler[no], D = dolu(b), hedefler = x.bolumler.map((y, n) => ({ y, n })).filter(({ n }) => n !== no), hedef = v => /^\d+$/.test(v) ? +v : v;
  const d = formPenceresi('Başka bölüme taşı', h`<div class="et">Hangi bilgiler?</div><div class="tsl">${D.map((e, n) => h`<div><label class="tk"><input type="checkbox" data-c="${n}">${h`<span>${e.ad}<small>${e.gizli ? '••••••' : e.v}</small></span>`}</label><select data-h="${n}" aria-label="${e.ad} hangi alana yazılsın" hidden></select></div>`)}</div><label class="al">Nereye?<select name="hedef"><option value="">Seç</option>${hedefler.length ? h`<optgroup label="Bu projedeki bölümler">${hedefler.map(({ y, n }) => h`<option value="${n}">${[TUR[y.tur][0], bolumAdi(y)].filter(Boolean).join(': ')}</option>`)}</optgroup>` : ''}<optgroup label="Yeni bölüm aç">${SIRA.map(t => h`<option value="${t}">Yeni: ${TUR[t][0]}</option>`)}</optgroup></select></label>`, 'Taşı', async v => {
    const s = $$('[data-c]:checked', d).map(c => ({ n: +c.dataset.c, alan: $(`[data-h="${c.dataset.c}"]`, d).value })); if (!s.length) throw new Error('Taşınacak bilgiyi seç.'); if (!v.hedef) throw new Error('Nereye taşınacağını seç.'); await bitti(tasi(x, no, hedef(v.hedef), s), 'Taşındı'); });
  d.classList.add('ks'); const H = $('[name=hedef]', d);
  d.onchange = e => { if (e.target.matches('[data-h]')) return; const v = hedef(H.value), y = typeof v === 'number' ? x.bolumler[v] : { tur: v }, alinan = [];
    $$('[data-c]', d).forEach(c => { const n = +c.dataset.c, s = $(`[data-h="${n}"]`, d); s.hidden = !c.checked || v === ''; if (s.hidden) return; const o = oner(D[n], y, alinan); if (o) alinan.push(o); yaz(s, h`${alanlar(y).filter(([k]) => !y[k]).map(([k, t]) => h`<option value="${k}" ${k === o ? h`selected` : ''}>${t}</option>`)}<option value="" ${o ? '' : h`selected`}>Ayrı satır olarak</option>`); }); };
}
/** Telefon uygulamasının şifreli yedeğinden (www/js/data.js, exportBackup) altyapı bilgilerini alır. Kasadaki bilginin üstüne yazmaz; farklı olan ayrı bölüm olur. */
async function aktar(ic, metin) {
  let o; try { o = JSON.parse(metin); } catch { /* aşağıda söylenir */ } if (o?.app !== 'webfabrik-yonetim' || !o.salt || !o.iv || !o.ct) throw new Error('Bu dosya bir WebFabrik Yönetim yedeği değil.');
  formPenceresi('Telefondan aktar', h`<p>Yedeği aldığın sıradaki PIN'i yaz.</p>${girdi('pin', 'Telefondaki uygulamanın PIN kodu', '', { type: 'password', inputmode: 'numeric', autocomplete: 'off' })}`, 'Aktar', async v => {
    let db; try { db = await coz(await turet(v.pin, ub64(o.salt), 310000), o); } catch { throw new Error('PIN yanlış ya da dosya bozuk.'); } if (!acik) throw new Error(KILIT);
    const l = structuredClone(acik.veri.projeler); let n = 0;
    for (const [id, inf] of Object.entries(db.infra || {})) {
      const g = cevir({ ...inf, ad: (db.apps || []).find(a => String(a.id) === id)?.name || 'Telefondan gelen kayıt', appId: +id, not: '' }); if (!g.bolumler.length) continue; n++;
      const k = l.findIndex(x => x.appId === +id); if (k < 0) l.push(g); else l[k] = birlestir(l[k], g);
    }
    if (!n) throw new Error('Bu yedekte altyapı bilgisi yok.'); await yazKasa(l); bildir(`${n} kayıt telefondan aktarıldı`); await liste(ic);
  }).classList.add('ks');
}
