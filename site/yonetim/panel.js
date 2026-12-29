/* WebFabrik web yönetim paneli: giriş, menü, uygulama seçici ve kendi hesabım. Telefondaki yönetim uygulamasıyla aynı sunucuyu (/api/v1/admin) kullanır.
 * Diğer ekranlar: uyelik.js (özet, uygulama sayfası, üyeler, lisanslar), yonetim.js (tahsilat, uygulamalar, kayıtlar, yöneticiler, sistem), site.js (site ve mesajlar), kasa.js (altyapı şifreleri). */
import { st, yetkim, app, $, $$, h, yaz, ik, an, gun, api, sakla, belirtecVar, bildir, is, pencere, sor, baslik, ayarMenu, uygSimge, formPenceresi, girdi } from './cekirdek.js';
import { siteEkrani, mesajlar } from './site.js';
import { tahsilat, uygulamalar, kayitlar, yoneticiler, sistem, uygSec } from './yonetim.js';
import { ozet, uygulama, uyeler, lisanslar } from './uyelik.js';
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
  ['ozet', 'Özet', 'ozet', []], ['uyeler', 'Üyeler', 'uye', ['uye', 'lisans', 'odeme']], ['lisanslar', 'Lisanslar', 'lis', ['lisans', 'uye']], ['tahsilat', 'Tahsilat', 'para', ['odeme']], ['uygulamalar', 'Uygulamalar', 'uyg', ['uygulama']],
  ['mesajlar', 'Web sitesi', 'site', ['mesaj', 'site'], ['site']], ['kasa', 'Şifre kasası', 'kasa', ['super']]
];
const YETKI = { site: ['site'], mesajlar: ['mesaj'], uygulama: ['uye', 'lisans'], yoneticiler: ['super'], kayitlar: ['kayit'], sistem: ['super'], hesabim: [] };
const acikY = y => !y.length || (y[0] === 'super' ? st.ben.super : yetkim(...y)), acik = k => acikY(YETKI[k] || MENU.find(m => m[0] === k)?.[3] || []);
const EKRAN = { ozet, uygulama, uyeler, lisanslar, tahsilat, uygulamalar, mesajlar, site: siteEkrani, kasa, yoneticiler, kayitlar, sistem, hesabim };
/** Menüde işaretlenecek başlık: alt sayfalar ana başlığını, ayar sayfaları Ayarlar'ı işaretler. */
const baslikOf = k => k === 'uygulama' ? 'ozet' : MENU.find(m => m[0] === k || m[4]?.includes(k))?.[0] || 'hesabim';
const SUZULEN = ['ozet', 'uygulama', 'uyeler', 'lisanslar', 'tahsilat'], suzulur = (k, p) => SUZULEN.includes(k) && !(k === 'uyeler' && /^\d+$/.test(p[0] || '')) || k === 'kayitlar' && p[0] === 'uyeler';
const oge = m => h`<a href="#${m[0] === 'mesajlar' && !yetkim('mesaj') ? 'site' : m[0]}" data-m="${m[0]}">${ik(m[2])}<span>${m[1]}</span>${m[0] === 'mesajlar' && h`<b class="sy" hidden></b>`}</a>`;
async function basla() {
  st.ben = await api('GET', '/admin/me'); st.S = null; try { st.test = localStorage.getItem('wf-test') === '1'; } catch { /* gizli pencere */ } await uygSec();
  const l = MENU.filter(m => acikY(m[3])), ad = st.ben.user.name || st.ben.user.email, hesap = [['hesabim', 'ben', ad]];
  yaz(app, h`<header class="yan"><a class="lg1" href="#ozet"><img src="/varlik/logo-acik.png" alt="WebFabrik" width="720" height="133"></a><nav aria-label="Panel">${l.map(oge)}</nav><div class="ya">${hesap.map(([y, s, t]) => h`<a href="#${y}" data-m="${y}" title="${t}">${ik('sis')}<span>Ayarlar</span></a>`)}<a href="/" target="_blank" rel="noopener" title="Siteyi aç">${ik('dis')}<span>Site</span></a><button type="button" data-cik title="Çıkış">${ik('cik')}<span>Çıkış</span></button></div></header><nav class="alt" aria-label="Kısayollar">${l.slice(0, 4).map(oge)}<button type="button" data-menu>${ik('menu')}<span>Menü</span></button></nav><div class="usb" hidden></div><main id="ic"></main>`);
  is($('[data-cik]'), cikis); $('[data-menu]').onclick = () => { const d = pencere('Menü', h`<nav class="mn">${l.map(oge)}<a href="#hesabim">${ik('sis')}<span>Ayarlar ve hesabım</span></a><a href="/" target="_blank" rel="noopener">${ik('dis')}<span>Siteyi aç</span></a><button type="button" data-cik>${ik('cik')}<span>Çıkış yap</span></button></nav>`); sayac(st.okunmamis); $$('a', d).forEach(a => a.addEventListener('click', () => d.close())); is($('[data-cik]', d), async () => { d.close(); await cikis(); }); };
  sayac(st.ben.unread); await yonlen();
}
/** Üstteki uygulama seçici. Özet ve uygulama sayfasında o uygulamanın sayfasını açar, diğer ekranlarda listeyi süzer. */
function secici(k, p) {
  const u = $('.usb'), goster = suzulur(k, p) && st.apps.length && acik('uygulama'); u.hidden = !goster; $$('[data-m=ozet]').forEach(a => { a.hash = st.uyg ? 'uygulama/' + st.uyg : 'ozet'; }); if (!goster) return;
  const sayfa = k === 'ozet' || k === 'uygulama';
  yaz(u, h`<nav aria-label="Uygulama seç">${[{ id: '', name: 'Bütün uygulamalar' }, ...st.apps].map(a => h`<a href="#${sayfa ? a.id ? 'uygulama/' + a.id : 'ozet' : location.hash.slice(1)}" data-uy="${a.id}" ${String(a.id) === String(st.uyg) ? h`aria-current="true"` : ''}>${a.id && uygSimge(a)}<span>${a.name}</span></a>`)}</nav>`);
  $$('[data-uy]', u).forEach(a => { a.onclick = e => { if (sayfa) return; e.preventDefault(); uygSecildi(a.dataset.uy); yonlen(); }; }); $('[aria-current]', u)?.scrollIntoView({ block: 'nearest', inline: 'center' });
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
  const [k0, ...p] = yol.split('/'), k = EKRAN[k0] && acik(k0) ? k0 : 'ozet', f = EKRAN[k], no = ++sira, kap = document.createElement('div'); st.eskiYol = yol;
  if (k === 'uygulama') uygSecildi(p[0]); else if (k === 'ozet') st.uyg = '';
  $$('[data-m]').forEach(a => a.toggleAttribute('aria-current', a.dataset.m === baslikOf(k))); secici(k, p);
  const ic = $('#ic'); ic.classList.add('yuk'); if (!ic.firstElementChild) yaz(ic, h`<p class="bekle">Yükleniyor…</p>`);
  // Ekran ayrı bir kapta hazırlanır: yavaş gelen eski ekran, sonradan açılanın yerine geçemez.
  try { await f(kap, p); } catch (e) { if (e.sessiz) return; yaz(kap, h`<div class="bos"><h1>Açılamadı</h1><p>${e.message}</p><button class="dg ana" type="button">Yeniden dene</button></div>`); $('button', kap).onclick = yonlen; }
  if (no !== sira || !ic.isConnected) return;
  ic.classList.remove('yuk'); ic.replaceChildren(kap); scrollTo(0, 0);
}
Object.assign(st, { giris: m => { kasaKilitle(); st.ben = null; giris(m); }, yonlen, sayac });
addEventListener('hashchange', yonlen); addEventListener('beforeunload', e => { if (st.kirli) e.preventDefault(); });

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
