/* WebFabrik web yönetim paneli: giriş, menü, uygulama seçici ve kendi hesabım. Telefondaki yönetim uygulamasıyla aynı sunucuyu (/api/v1/admin) kullanır.
 * Diğer ekranlar: merkez.js (açılış, uygulamanın içi), uyelik.js (üyeler, lisanslar), yonetim.js (tahsilat, uygulamalar, kayıtlar, yöneticiler, sistem), site.js (site ve mesajlar), kasa.js (altyapı şifreleri). */
import { st, yetkim, app, $, $$, h, yaz, ik, an, gun, api, sakla, belirtecVar, bildir, is, pencere, sor, baslik, ayarMenu, uygSimge, yerAnahtari, formPenceresi, girdi } from './cekirdek.js';
import { siteEkrani, mesajlar } from './site.js';
import { tahsilat, uygulamalar, kayitlar, yoneticiler, sistem, uygSec } from './yonetim.js';
import { uyeler, lisanslar, uyeAra } from './uyelik.js';
import { merkez, uygulama } from './merkez.js';
import { kasa, kasaKilitle } from './kasa.js';

/** Oturum listesinde cihazı tanımak için: "Chrome, Windows" gibi. */
const cihazAdi = () => { const u = navigator.userAgent, t = [['Edg/', 'Edge'], ['OPR/', 'Opera'], ['SamsungBrowser', 'Samsung Internet'], ['Firefox/', 'Firefox'], ['Chrome/', 'Chrome'], ['CriOS', 'Chrome'], ['Safari/', 'Safari']].find(([k]) => u.includes(k)), s = [['Android', 'Android'], ['iPhone', 'iPhone'], ['iPad', 'iPad'], ['Windows', 'Windows'], ['Mac OS', 'Mac'], ['Linux', 'Linux']].find(([k]) => u.includes(k)); return 'Web paneli' + (t ? ', ' + t[1] : '') + (s ? ', ' + s[1] : ''); };

// ---------- Giriş ----------
function giris(not = '') {
  yaz(app, h`<main class="giris"><img src="/varlik/logo-acik.png" alt="WebFabrik" width="720" height="133"><form><h1>Yönetim</h1>${not && h`<p class="uy">${not}</p>`}<label>E-posta<input name="email" type="email" autocomplete="username" required></label><label>Şifre<input name="password" type="password" autocomplete="current-password" required></label><label class="tk"><input type="checkbox" name="kal" checked> Bu cihazda açık kalsın</label><p class="ht" role="alert"></p><button class="dg ana">Giriş yap</button><button type="button" class="dg duz" data-unut>Şifremi unuttum</button></form><p class="acik">Telefondaki WebFabrik Yönetim uygulamasına girdiğin e-posta ve şifreyle gir.</p></main>`);
  const f = $('form', app);
  f.onsubmit = async e => { e.preventDefault(); const b = $('.ana', f), d = new FormData(f); b.disabled = true; $('.ht', f).textContent = '';
    try { const r = await api('POST', '/auth/login', { email: d.get('email'), password: d.get('password'), device: { id: 'web-panel', name: cihazAdi() } }); sakla(r.token, !!d.get('kal'));
      if (!r.user.isAdmin) { await api('POST', '/auth/logout').catch(() => {}); sakla(null); throw new Error('Bu hesap yönetici değil.'); } await basla(); }
    catch (x) { const y = $('.ht', app); if (y) y.textContent = x.message; b.disabled = false; } };
  $('[data-unut]', f).onclick = () => unuttum($('[name=email]', f).value);
}
function unuttum(eposta) {
  yaz(app, h`<main class="giris"><img src="/varlik/logo-acik.png" alt="WebFabrik" width="720" height="133"><form><h1>Yeni şifre</h1><label>E-posta<input name="email" type="email" autocomplete="username" value="${eposta}" required></label><div hidden><label>E-postana gelen 6 haneli kod<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></label><label>Yeni şifren (en az 8 karakter)<input name="password" type="password" autocomplete="new-password" minlength="8"></label></div><p class="ht" role="alert"></p><button class="dg ana">Kod gönder</button><button type="button" class="dg duz" data-don>Girişe dön</button></form></main>`);
  const f = $('form', app), g = $('div[hidden]', f), b = $('.ana', f); $('[data-don]', f).onclick = () => giris();
  f.onsubmit = async e => { e.preventDefault(); const d = Object.fromEntries(new FormData(f)); b.disabled = true; $('.ht', f).textContent = '';
    try { if (g.hidden) { await api('POST', '/auth/forgot', { email: d.email }); g.hidden = false; b.textContent = 'Şifreyi değiştir'; $('[name=code]', f).focus(); } else { await api('POST', '/auth/reset', d); return giris('Şifren değişti. Yeni şifrenle gir. Telefondaki uygulama da yeni şifreyi soracak.'); } }
    catch (x) { $('.ht', f).textContent = x.message; } b.disabled = false; };
}


// ---------- İskelet ve gezinme ----------
/** [adres, ad, simge, gereken yetkiler]. 'super' yalnız superadmine görünür. Sunucu yetkiyi ayrıca denetler. Son sütun: başlığın altındaki diğer adresler. */
const MENU = [
  ['ozet', 'Merkez', 'ozet', []], ['uyeler', 'Bütün üyeler', 'uye', ['uye', 'lisans', 'odeme']], ['lisanslar', 'Bütün lisanslar', 'lis', ['lisans', 'uye']], ['tahsilat', 'Tahsilat', 'para', ['odeme']],
  ['mesajlar', 'Web sitesi', 'site', ['mesaj', 'site'], ['site']], ['kasa', 'Şifre kasası', 'kasa', ['super']]
], KISA = { uyeler: 'Üyeler', lisanslar: 'Lisanslar' };
const YETKI = { site: ['site'], mesajlar: ['mesaj'], uygulama: ['uye', 'lisans', 'odeme', 'uygulama'], uygulamalar: ['uygulama'], yoneticiler: ['super'], kayitlar: ['kayit'], sistem: ['super'], hesabim: [] };
const acikY = y => !y.length || (y[0] === 'super' ? st.ben.super : yetkim(...y)), acik = k => acikY(YETKI[k] || MENU.find(m => m[0] === k)?.[3] || []);
const EKRAN = { ozet: merkez, uygulama, uyeler, lisanslar, tahsilat, uygulamalar, mesajlar, site: siteEkrani, kasa, yoneticiler, kayitlar, sistem, hesabim };
/** Menüde işaretlenecek satır: uygulamanın içi ve oradan açılan üye, o uygulamayı işaretler. */
const baslikOf = (k, p) => k === 'uygulama' ? 'u' + p[0] : k === 'uyeler' && /^\d+$/.test(p[0] || '') && st.geri?.[0].startsWith('uygulama/') ? 'u' + st.geri[0].split('/')[1] : k === 'uygulamalar' ? 'uygulamalar' : MENU.find(m => m[0] === k || m[4]?.includes(k))?.[0] || 'hesabim';
const SUZULEN = ['uyeler', 'lisanslar', 'tahsilat'], suzulur = (k, p) => SUZULEN.includes(k) && !(k === 'uyeler' && /^\d+$/.test(p[0] || '')) || k === 'kayitlar' && p[0] === 'uyeler';
const oge = m => h`<a href="#${m[0] === 'mesajlar' && !yetkim('mesaj') ? 'site' : m[0]}" data-m="${m[0]}">${ik(m[2])}<span>${m[1]}</span>${m[0] === 'mesajlar' && h`<b class="sy" hidden></b>`}</a>`;
const uygListe = () => acik('uygulama') ? h`<div class="ulb"><span>Uygulamalar</span>${acik('uygulamalar') && h`<a href="#uygulamalar/yeni" title="Uygulama ekle" aria-label="Uygulama ekle">${ik('arti')}</a>`}</div>${st.apps.map(a => h`<a href="#uygulama/${a.id}" data-m="u${a.id}">${uygSimge(a)}<span>${a.name}</span></a>`)}` : '';
/** Uygulama eklenince, silinince ya da adı değişince yandaki liste yenilenir. */
const uygCiz = () => { const u = $('.yan .ul'), y = st.apps.map(a => a.id + a.name).join(); if (u && u.dataset.y !== y) { u.dataset.y = y; yaz(u, uygListe()); menuBagla(u); } };
const menuBagla = kap => $$('a', kap).forEach(a => a.addEventListener('click', () => { st.sakli = {}; st.uyg = ''; }));
async function basla() {
  st.ben = await api('GET', '/admin/me'); st.S = null; try { st.test = localStorage.getItem('wf-test') === '1'; } catch { /* gizli pencere */ } await uygSec();
  const l = MENU.filter(m => acikY(m[3])), dip = h`<a href="#hesabim" data-m="hesabim">${ik('sis')}<span>Ayarlar</span></a><a href="/" target="_blank" rel="noopener">${ik('dis')}<span>Siteyi aç</span></a><button type="button" data-cik>${ik('cik')}<span>Çıkış</span></button>`, kisaOge = m => oge([m[0], KISA[m[0]] || m[1], ...m.slice(2)]);
  yaz(app, h`<header class="yan"><a class="lg1" href="#ozet"><img src="/varlik/logo-acik.png" alt="WebFabrik" width="720" height="133"></a>${acik('uyeler') && h`<button type="button" class="uar" data-uara title="Üye ara ( / )">${ik('ara')}<span>Üye ara</span></button>`}<nav aria-label="Panel">${oge(l[0])}<div class="ul"></div>${l.length > 1 && h`<div class="ulb"><span>Genel</span></div>`}${l.slice(1).map(oge)}</nav><div class="ya">${dip}</div></header><nav class="alt" aria-label="Kısayollar">${l.slice(0, 4).map(kisaOge)}<button type="button" data-menu>${ik('menu')}<span>Menü</span></button></nav><div class="sag1"><div class="usb" hidden></div><main id="ic"></main></div>`);
  uygCiz(); menuBagla($('.yan')); menuBagla($('.alt')); if ($('[data-uara]')) $('[data-uara]').onclick = uyeAra;
  is($('[data-cik]'), cikis); $('[data-menu]').onclick = () => { const d = pencere('Menü', h`<nav class="mn">${uygListe()}<div class="ulb"><span>Genel</span></div>${l.map(oge)}${dip}</nav>`); sayac(st.okunmamis); menuBagla(d); $$('a', d).forEach(a => a.addEventListener('click', () => d.close())); is($('[data-cik]', d), async () => { d.close(); await cikis(); }); };
  sayac(st.ben.unread); await yonlen();
}
/** Bütün uygulamaları gösteren listelerde tek uygulamaya süzme. */
function secici(k, p) {
  const u = $('.usb'); u.hidden = !(suzulur(k, p) && st.apps.length && acik('uygulama')); if (u.hidden) return;
  yaz(u, h`<label>Uygulama<select><option value="">Hepsi</option>${st.apps.map(a => h`<option value="${a.id}" ${a.id === +st.uyg ? h`selected` : ''}>${a.name}</option>`)}</select></label>`); $('select', u).onchange = e => { uygSecildi(e.target.value); yonlen(); };
}
const uygSecildi = id => { st.uyg = id && st.apps.some(a => a.id === +id) ? +id : ''; };
async function cikis() { if (st.kirli && !await birak()) return; st.kirli = false; kasaKilitle(); await api('POST', '/auth/logout').catch(() => {}); sakla(null); giris(); }
const sayac = n => { st.okunmamis = n; $$('.sy').forEach(b => { b.textContent = n; b.hidden = !n; b.setAttribute('aria-label', n + ' yeni mesaj'); }); };
const birak = () => sor('Kaydetmediğin değişiklik var', 'Şimdi çıkarsan yaptığın değişiklikler kaybolur.', 'Kaydetmeden çık');
let sira = 0;
async function yonlen() {
  if (!st.ben || !$('#ic')) return;
  const yol = location.hash.slice(1) || 'ozet';
  if (st.kirli && yol !== st.eskiYol) { const hedef = yol; history.replaceState(null, '', '#' + st.eskiYol); if (!await birak()) return; st.kirli = false; location.hash = hedef; if (location.hash.slice(1) !== hedef) return; }
  const [k0, ...p] = yol.split('/'), k = EKRAN[k0] && acik(k0) ? k0 : 'ozet', f = EKRAN[k], no = ++sira, kap = document.createElement('div'), onceki = st.eskiYol; if (st.yer && st.sakli[st.yer]) st.sakli[st.yer].y = scrollY;
  if (k === 'uyeler' && /^\d+$/.test(p[0] || '') && onceki !== yol && !/^uyeler\/\d/.test(onceki)) { const e = onceki.split('/'), a = e[0] === 'uygulama' && st.apps.find(x => x.id === +e[1]); st.geri = a ? [onceki, a.name] : ['ozet', 'lisanslar', 'tahsilat'].includes(e[0]) ? [onceki, KISA[e[0]] || MENU.find(m => m[0] === e[0])[1]] : ['uyeler' === e[0] ? onceki : 'uyeler', 'Üyeler']; }
  st.eskiYol = yol;
  if (k === 'uygulama') uygSecildi(p[0]); else if (k === 'ozet') st.uyg = '';
  $$('[data-m]').forEach(a => a.toggleAttribute('aria-current', a.dataset.m === baslikOf(k, p))); secici(k, p);
  st.yer = yerAnahtari(); const ic = $('#ic'); ic.classList.add('yuk'); if (!ic.firstElementChild) yaz(ic, h`<p class="bekle">Yükleniyor…</p>`);
  // Ekran ayrı bir kapta hazırlanır: yavaş gelen eski ekran, sonradan açılanın yerine geçemez.
  try { await f(kap, p); } catch (e) { if (e.sessiz) return; yaz(kap, h`<div class="bos"><h1>Açılamadı</h1><p>${e.message}</p><button class="dg ana" type="button">Yeniden dene</button></div>`); $('button', kap).onclick = yonlen; }
  if (no !== sira || !ic.isConnected) return;
  ic.classList.remove('yuk'); ic.replaceChildren(kap); uygCiz(); $$('[data-m]').forEach(a => a.toggleAttribute('aria-current', a.dataset.m === baslikOf(k, p))); scrollTo(0, st.sakli[st.yer]?.y || 0);
}
Object.assign(st, { giris: m => { kasaKilitle(); st.ben = null; giris(m); }, yonlen, sayac });
addEventListener('hashchange', yonlen); addEventListener('keydown', e => { if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.target.closest('input, textarea, select, dialog') && $('[data-uara]')) { e.preventDefault(); uyeAra(); } }); addEventListener('beforeunload', e => { if (st.kirli) e.preventDefault(); });

// ---------- Hesabım ----------
async function hesabim(ic) {
  st.ben = await api('GET', '/admin/me'); const b = st.ben, u = b.user, diger = b.sessions.filter(x => !x.this).length;
  yaz(ic, h`${baslik('Hesabım', b.super ? 'Superadmin: paneldeki her şeyi yapabilirsin.' : 'Yönetici: ' + b.perms.map(p => b.allPerms[p]).join(', ') + '.', '', ayarMenu('hesabim'))}
    <div class="iki"><section class="kart"><h2>Bilgilerim</h2><dl class="bl"><div><dt>Ad</dt><dd>${u.name || 'Yazılmamış'}</dd></div><div><dt>E-posta</dt><dd>${u.email}</dd></div><div><dt>Üyelik</dt><dd>${gun(u.createdAt)}</dd></div></dl><div class="dgl"><button type="button" class="dg ana" data-sif>Şifremi değiştir</button></div></section>
    <section class="kart"><h2>Açık oturumlarım</h2><p>Tanımadığın bir cihaz görürsen diğer oturumları kapat ve şifreni değiştir.</p><ul class="sr">${b.sessions.map(o => h`<li><span><strong>${o.device || 'Bilinmeyen cihaz'}</strong><small>${an(o.at)} girildi</small></span><span class="sg">${o.this ? h`<span class="rz iyi">Bu cihaz</span>` : h`<small>Son kullanım ${an(o.seen)}</small>`}</span></li>`)}</ul>${diger ? h`<div class="dgl"><button type="button" class="dg sil" data-kap>Diğer ${diger} oturumu kapat</button></div>` : ''}</section></div>`);
  $('[data-sif]', ic).onclick = () => formPenceresi('Şifremi değiştir', h`<p>Diğer cihazlardaki oturumların kapanır. Telefondaki uygulama da yeni şifreyi sorar.</p>${girdi('current', 'Şimdiki şifren', '', { type: 'password', autocomplete: 'current-password' })}${girdi('password', 'Yeni şifren', '', { type: 'password', autocomplete: 'new-password', ip: 'En az 8 karakter.' })}${girdi('tekrar', 'Yeni şifren, bir daha', '', { type: 'password', autocomplete: 'new-password' })}`, 'Değiştir', async v => { if (v.password !== v.tekrar) throw new Error('Yeni şifreler aynı değil.'); await api('PUT', '/admin/me/password', { current: v.current, password: v.password }); bildir('Şifren değişti'); await hesabim(ic); });
  if ($('[data-kap]', ic)) is($('[data-kap]', ic), async () => { await api('POST', '/admin/me/sessions/close'); bildir('Diğer oturumlar kapandı'); await hesabim(ic); });
}

// ---------- Açılış ----------
fetch('/api/v1/durum').catch(() => {});       // zip yeni açıldıysa kurulumdan kalan geçici ana sayfayı kaldırır (site_gecici_kaldir)
if (!belirtecVar()) giris();
else basla().catch(e => { if (!e.sessiz) giris(e.message); });
