/* WebFabrik web yönetim paneli: giriş, menü, özet ve kendi hesabım. Telefondaki yönetim uygulamasıyla aynı sunucuyu (/api/v1/admin) kullanır.
 * Diğer ekranlar: yonetim.js (üyeler, lisanslar, tahsilat, uygulamalar, kayıtlar, yöneticiler, sistem), site.js (site ve mesajlar), kasa.js (altyapı şifreleri). */
import { st, yetkim, app, $, $$, h, yaz, ik, an, gun, kalan, tl, sr, api, sakla, belirtecVar, bildir, is, pencere, sor, baslik, tablo, grafik, gunAy, ayYil, formPenceresi, girdi } from './cekirdek.js';
import { siteEkrani, mesajlar } from './site.js';
import { uyeler, lisanslar, tahsilat, uygulamalar, kayitlar, yoneticiler, sistem, hareketSatiri } from './yonetim.js';
import { kasa, kasaKilitle } from './kasa.js';

/** Oturum listesinde cihazı tanımak için: "Chrome, Windows" gibi. */
const cihazAdi = () => { const u = navigator.userAgent, t = [['Edg/', 'Edge'], ['OPR/', 'Opera'], ['SamsungBrowser', 'Samsung Internet'], ['Firefox/', 'Firefox'], ['Chrome/', 'Chrome'], ['CriOS', 'Chrome'], ['Safari/', 'Safari']].find(([k]) => u.includes(k)), s = [['Android', 'Android'], ['iPhone', 'iPhone'], ['iPad', 'iPad'], ['Windows', 'Windows'], ['Mac OS', 'Mac'], ['Linux', 'Linux']].find(([k]) => u.includes(k)); return 'Web paneli' + (t ? ', ' + t[1] : '') + (s ? ', ' + s[1] : ''); };

// ---------- Giriş ----------
function giris(not = '') {
  yaz(app, h`<main class="giris"><img src="/varlik/logo.png" alt="WebFabrik" width="720" height="133"><form><h1>Yönetim</h1>${not && h`<p class="uy">${not}</p>`}<label>E-posta<input name="email" type="email" autocomplete="username" required></label><label>Şifre<input name="password" type="password" autocomplete="current-password" required></label><label class="tk"><input type="checkbox" name="kal" checked> Bu cihazda açık kalsın</label><p class="ht" role="alert"></p><button class="dg ana">Giriş yap</button><button type="button" class="dg duz" data-unut>Şifremi unuttum</button></form><p class="acik">Telefondaki WebFabrik Yönetim uygulamasına girdiğin e-posta ve şifreyle gir.</p></main>`);
  const f = $('form', app);
  f.onsubmit = async e => { e.preventDefault(); const b = $('.ana', f), d = new FormData(f); b.disabled = true; $('.ht', f).textContent = '';
    try { const r = await api('POST', '/auth/login', { email: d.get('email'), password: d.get('password'), device: { id: 'web-panel', name: cihazAdi() } }); sakla(r.token, !!d.get('kal'));
      if (!r.user.isAdmin) { await api('POST', '/auth/logout').catch(() => {}); sakla(null); throw new Error('Bu hesap yönetici değil.'); } await basla(); }
    catch (x) { const y = $('.ht', app); if (y) y.textContent = x.message; b.disabled = false; } };
  $('[data-unut]', f).onclick = () => unuttum($('[name=email]', f).value);
}
function unuttum(eposta) {
  yaz(app, h`<main class="giris"><img src="/varlik/logo.png" alt="WebFabrik" width="720" height="133"><form><h1>Yeni şifre</h1><label>E-posta<input name="email" type="email" autocomplete="username" value="${eposta}" required></label><div hidden><label>E-postana gelen 6 haneli kod<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></label><label>Yeni şifren (en az 8 karakter)<input name="password" type="password" autocomplete="new-password" minlength="8"></label></div><p class="ht" role="alert"></p><button class="dg ana">Kod gönder</button><button type="button" class="dg duz" data-don>Girişe dön</button></form></main>`);
  const f = $('form', app), g = $('div[hidden]', f), b = $('.ana', f); $('[data-don]', f).onclick = () => giris();
  f.onsubmit = async e => { e.preventDefault(); const d = Object.fromEntries(new FormData(f)); b.disabled = true; $('.ht', f).textContent = '';
    try { if (g.hidden) { await api('POST', '/auth/forgot', { email: d.email }); g.hidden = false; b.textContent = 'Şifreyi değiştir'; $('[name=code]', f).focus(); } else { await api('POST', '/auth/reset', d); return giris('Şifren değişti. Yeni şifrenle gir. Telefondaki uygulama da yeni şifreyi soracak.'); } }
    catch (x) { $('.ht', f).textContent = x.message; } b.disabled = false; };
}


// ---------- İskelet ve gezinme ----------
/** [adres, ad, simge, gereken yetkiler]. 'super' yalnız superadmine görünür. Sunucu yetkiyi ayrıca denetler. */
const MENU = [
  ['', [['ozet', 'Özet', 'ozet']]],
  ['Üyelik', [['uyeler', 'Üyeler', 'uye', 'uye', 'lisans', 'odeme'], ['lisanslar', 'Lisanslar', 'lis', 'lisans', 'uye'], ['tahsilat', 'Tahsilat', 'para', 'odeme'], ['uygulamalar', 'Uygulamalar', 'uyg', 'uygulama']]],
  ['Web sitesi', [['mesajlar', 'Mesajlar', 'mesaj', 'mesaj'], ['site', 'Site içeriği', 'site', 'site']]],
  ['Yönetim', [['kasa', 'Şifre kasası', 'kasa', 'super'], ['yoneticiler', 'Yöneticiler', 'yon', 'super'], ['kayitlar', 'Kayıtlar', 'kayit', 'kayit'], ['sistem', 'Sistem', 'sis', 'super']]]
];
const acik = ([, , , ...y]) => !y.length || (y[0] === 'super' ? st.ben.super : yetkim(...y));
const EKRAN = { ozet, uyeler, lisanslar, tahsilat, uygulamalar, mesajlar, site: siteEkrani, kasa, yoneticiler, kayitlar, sistem, hesabim };
const oge = m => h`<a href="#${m[0]}" data-m="${m[0]}">${ik(m[2])}<span>${m[1]}</span>${m[0] === 'mesajlar' && h`<b class="sy" hidden></b>`}</a>`;
async function basla() {
  st.ben = await api('GET', '/admin/me'); st.S = null;
  const gr = MENU.map(([b, l]) => [b, l.filter(acik)]).filter(([, l]) => l.length), hepsi = gr.flatMap(([, l]) => l), sik = ['ozet', 'uyeler', 'lisanslar', 'mesajlar', 'site', 'uygulamalar'].map(k => hepsi.find(m => m[0] === k)).filter(Boolean).slice(0, 4), ad = st.ben.user.name || st.ben.user.email;
  yaz(app, h`<aside class="yan"><img src="/varlik/logo-acik.png" alt="WebFabrik" width="720" height="133"><nav aria-label="Panel">${gr.map(([b, l]) => h`${b && h`<p>${b}</p>`}${l.map(oge)}`)}</nav><div class="ya"><a href="#hesabim" data-m="hesabim">${ik('ben')}<span>${ad}<small>${st.ben.super ? 'Superadmin' : 'Yönetici'}</small></span></a><div class="yki"><a href="/" target="_blank" rel="noopener">${ik('dis')}<span>Site</span></a><button type="button" data-cik>${ik('cik')}<span>Çıkış</span></button></div></div></aside><nav class="alt" aria-label="Kısayollar">${sik.map(oge)}<button type="button" data-menu>${ik('menu')}<span>Menü</span></button></nav><main id="ic"></main>`);
  is($('[data-cik]'), cikis); $('[data-menu]').onclick = () => { const d = pencere('Menü', h`<nav class="mn">${gr.map(([b, l]) => h`${b && h`<p>${b}</p>`}${l.map(oge)}`)}<p>Hesap</p><a href="#hesabim">${ik('ben')}<span>Hesabım</span></a><a href="/" target="_blank" rel="noopener">${ik('dis')}<span>Siteyi aç</span></a><button type="button" data-cik>${ik('cik')}<span>Çıkış yap</span></button></nav>`); d.classList.add('mnp'); $$('a', d).forEach(a => a.addEventListener('click', () => d.close())); is($('[data-cik]', d), async () => { d.close(); await cikis(); }); };
  sayac(st.ben.unread); await yonlen();
}
async function cikis() { if (st.kirli && !await birak()) return; st.kirli = false; kasaKilitle(); await api('POST', '/auth/logout').catch(() => {}); sakla(null); giris(); }
const sayac = n => $$('.sy').forEach(b => { b.textContent = n; b.hidden = !n; b.setAttribute('aria-label', n + ' yeni mesaj'); });
const birak = () => sor('Kaydetmediğin değişiklik var', 'Şimdi çıkarsan yaptığın değişiklikler kaybolur.', 'Kaydetmeden çık');
let sira = 0;
async function yonlen() {
  if (!st.ben || !$('#ic')) return;
  const yol = location.hash.slice(1) || 'ozet';
  if (st.kirli && yol !== st.eskiYol) { const hedef = yol; history.replaceState(null, '', '#' + st.eskiYol); if (!await birak()) return; st.kirli = false; location.hash = hedef; if (location.hash.slice(1) !== hedef) return; }
  const [k, ...p] = yol.split('/'), m = MENU.flatMap(([, l]) => l).find(x => x[0] === k), f = EKRAN[k] && (!m || acik(m)) ? EKRAN[k] : ozet, no = ++sira, kap = document.createElement('div'); st.eskiYol = yol;
  $$('[data-m]').forEach(a => a.toggleAttribute('aria-current', a.dataset.m === (f === ozet ? 'ozet' : k)));
  const ic = $('#ic'); ic.classList.add('yuk'); if (!ic.firstElementChild) yaz(ic, h`<p class="bekle">Yükleniyor…</p>`);
  // Ekran ayrı bir kapta hazırlanır: yavaş gelen eski ekran, sonradan açılanın yerine geçemez.
  try { await f(kap, p); } catch (e) { if (e.sessiz) return; yaz(kap, h`<div class="bos"><h1>Açılamadı</h1><p>${e.message}</p><button class="dg ana" type="button">Yeniden dene</button></div>`); $('button', kap).onclick = yonlen; }
  if (no !== sira || !ic.isConnected) return;
  ic.classList.remove('yuk'); ic.replaceChildren(kap); scrollTo(0, 0);
}
Object.assign(st, { giris: m => { kasaKilitle(); st.ben = null; giris(m); }, yonlen, sayac });
addEventListener('hashchange', yonlen); addEventListener('beforeunload', e => { if (st.kirli) e.preventDefault(); });

// ---------- Özet ----------
let donem = 30, egri = 'signups';
/** Bu dönemin sayısını önceki aynı uzunluktaki dönemle yan yana söyler. Yüzde yazılmaz: küçük sayılarda yanıltır. */
const fark = (n, once) => n === once ? `önceki ${donem} günde de ${once}` : `önceki ${donem} günde ${once}`;
const kutu = (yol, simge, ad, sayi, alt, uyari) => h`<a href="#${yol}"><span class="kt1">${ik(simge)}${ad}${ik('ok')}</span><b>${sayi}</b><small class="${uyari ? 'dkt' : ''}">${alt}</small></a>`;
async function ozet(ic) {
  const uyelik = yetkim('uye', 'lisans'), [s, o, l, d, m, e] = await Promise.all([api('GET', '/admin/stats' + sr({ days: donem })), uyelik && api('GET', '/admin/summary'), uyelik && api('GET', '/admin/licences?state=expiring'), uyelik && api('GET', '/admin/licences?state=trial'), yetkim('mesaj') && api('GET', '/admin/messages'), yetkim('uye', 'lisans', 'kayit') && api('GET', '/admin/events?page=1')]);
  const yeni = m ? m.messages.filter(x => x.state === 'new') : [], c = o?.counts, yakin = (r, k, g) => r ? r.rows.filter(x => x[k] - Date.now() < g * 864e5) : [], top = x => x.reduce((a, y) => a + y.n, 0), R = s.revenue; if (m) sayac(yeni.length);
  const satir = (yol, simge, bas, alt, sag) => h`<li><a href="#${yol}">${ik(simge)}<span><strong>${bas}</strong><small>${alt}</small></span><small>${sag}</small></a></li>`;
  const isler = [...yeni.slice(0, 5).map(x => satir('mesajlar/' + x.id, 'mesaj', `${x.name} mesaj yazdı`, x.text.slice(0, 80), an(x.at))), ...yakin(l, 'licEnd', 7).slice(0, 6).map(x => satir('uyeler/' + x.memberId, 'lis', `${x.name || x.email}: lisansı bitiyor`, x.app, kalan(x.licEnd))), ...yakin(d, 'trialEnd', 3).slice(0, 6).map(x => satir('uyeler/' + x.memberId, 'saat', `${x.name || x.email}: denemesi bitiyor`, x.app, kalan(x.trialEnd))), ...(s.unverified && uyelik ? [satir('uyeler/durum/unverified', 'uye', `${s.unverified} üye e-postasını doğrulamadı`, 'Gelen kodu girmediler, üyelikleri yarım kaldı.', '')] : [])];
  const EGRI = [...(s.signups ? [['signups', 'Yeni üye', s.signups, gunAy, String], ['trials', 'Başlayan deneme', s.trials, gunAy, String], ['licences', 'Açılan ve uzatılan lisans', s.licences, gunAy, String]] : []), ...(R ? [['revenue', 'Tahsilat', R, ayYil, tl]] : [])]; if (!EGRI.some(x => x[0] === egri)) egri = EGRI[0]?.[0];
  const T = (s.apps || []).reduce((a, x) => { for (const k of ['licensed', 'trial', 'ended', 'newTrials', 'newLicences']) a[k] = (a[k] || 0) + x[k]; return a; }, {}), sayi = n => n ? h`<strong>${n}</strong>` : h`<span class="sf">0</span>`;
  yaz(ic, h`${baslik('Özet', `${new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' })}. ${s.signups ? `Bütün uygulamaların toplamı, son ${donem} gün.` : ''}`, s.signups && h`<div class="sz" role="group" aria-label="Dönem">${[[7, 'Son 7 gün'], [30, 'Son 30 gün'], [90, 'Son 90 gün']].map(([g, t]) => h`<button type="button" data-g="${g}" aria-pressed="${String(g === donem)}">${t}</button>`)}</div>`)}
    <div class="sayi">${c && h`${kutu('uyeler', 'uye', 'Toplam üye', c.members, `${top(s.signups)} yeni üye, ${fark(top(s.signups), s.previous.signups)}`)}${kutu('lisanslar/active', 'lis', 'Lisansı süren', c.licensed, l.counts.expiring ? `${l.counts.expiring} lisans 30 gün içinde bitiyor` : '30 gün içinde biten yok', l.counts.expiring)}${kutu('lisanslar/trial', 'saat', 'Deneme yapan', c.trial, `${top(s.trials)} deneme başladı, ${fark(top(s.trials), s.previous.trials)}`)}`}${R && kutu('tahsilat', 'para', 'Bu ay tahsilat', tl(R.at(-1).n), `Geçen ay ${tl(R.at(-2).n)}`)}${m && kutu('mesajlar', 'mesaj', 'Yeni mesaj', yeni.length, yeni.length ? 'Okunmayı bekliyor' : m.messages.length ? 'Hepsi okundu' : 'Siteden henüz yazan yok', yeni.length)}</div>
    <div class="ozg"><div>
      ${s.apps && h`<section class="kart kt2"><div class="kb1"><h2>Uygulamalar</h2><p>Bir uygulamaya tıklayınca üyeleri açılır.</p></div>${tablo(['Uygulama', 'Lisansı süren', 'Deneme yapan', 'Süresi biten', `Yeni deneme (${donem} gün)`, `Yeni lisans (${donem} gün)`], s.apps.length ? [...s.apps.map(a => [h`<a class="ha" href="#uyeler/uygulama/${a.id}"><strong>${a.name}</strong></a>`, sayi(a.licensed), sayi(a.trial), sayi(a.ended), sayi(a.newTrials), sayi(a.newLicences)]), ...(s.apps.length > 1 ? [['Toplam', T.licensed, T.trial, T.ended, T.newTrials, T.newLicences]] : [])] : [], 'Henüz uygulama yok.', s.apps.length > 1 ? 'syt tpl' : 'syt')}</section>`}
      ${EGRI.length ? h`<section class="kart kt2"><div class="kb1"><h2>Gelişim</h2>${EGRI.length > 1 && h`<div class="sz kck" role="group" aria-label="Grafikte gösterilen">${EGRI.map(([k, t]) => h`<button type="button" data-e="${k}" aria-pressed="${String(k === egri)}">${t}</button>`)}</div>`}</div><div data-gr></div></section>` : ''}
    </div><div>
      ${(m || l) && h`<section class="kart"><h2>İlgilenmen gerekenler${isler.length ? h` <span class="rz sari">${isler.length}</span>` : ''}</h2>${isler.length ? h`<ul class="sr is">${isler}</ul>` : h`<p class="yok">Bekleyen iş yok. Yeni mesajlar, bitmek üzere olan lisanslar ve denemeler burada çıkar.</p>`}</section>`}
      <section class="kart hzl"><h2>Hızlı işlemler</h2><div>${yetkim('uye') && h`<a href="#uyeler">${ik('ara')}Üye bul</a>`}${yetkim('odeme') && h`<a href="#tahsilat">${ik('para')}Ödeme gir</a>`}${yetkim('site') && h`<a href="#site/genel">${ik('site')}Duyuru yayınla</a><a href="#site/projeler/yeni">${ik('foto')}Yaptığım işi ekle</a>`}${st.ben.super && h`<a href="#kasa">${ik('kasa')}Şifre kasası</a>`}<a href="/" target="_blank" rel="noopener">${ik('dis')}Siteyi aç</a></div></section>
      ${e && h`<section class="kart"><div class="ub"><h2>Son hareketler</h2>${yetkim('kayit') && h`<a class="lk" href="#kayitlar/uyeler">Hepsi</a>`}</div>${e.events.length ? h`<ul class="sr">${e.events.slice(0, 7).map(hareketSatiri)}</ul>` : h`<p class="yok">Henüz hareket yok.</p>`}</section>`}
    </div></div>`);
  const ciz = () => { const g = EGRI.find(x => x[0] === egri); if (!g) return; yaz($('[data-gr]', ic), grafik(g[0] === 'revenue' ? 'Son 12 ay' : `Son ${donem} gün`, g[2], g[3], g[4])); $$('[data-e]', ic).forEach(b => b.setAttribute('aria-pressed', b.dataset.e === egri)); }; ciz();
  $$('[data-e]', ic).forEach(b => { b.onclick = () => { egri = b.dataset.e; ciz(); }; }); $$('[data-g]', ic).forEach(b => is(b, async () => { donem = +b.dataset.g; await ozet(ic); }));
}

// ---------- Hesabım ----------
async function hesabim(ic) {
  st.ben = await api('GET', '/admin/me'); const b = st.ben, u = b.user, diger = b.sessions.filter(x => !x.this).length;
  yaz(ic, h`${baslik('Hesabım', b.super ? 'Superadmin: paneldeki her şeyi yapabilirsin.' : 'Yönetici: ' + b.perms.map(p => b.allPerms[p]).join(', ') + '.')}
    <section class="kart"><h2>Bilgilerim</h2><dl class="bl"><div><dt>Ad</dt><dd>${u.name || 'Yazılmamış'}</dd></div><div><dt>E-posta</dt><dd>${u.email}</dd></div><div><dt>Üyelik</dt><dd>${gun(u.createdAt)}</dd></div></dl><div class="dgl"><button type="button" class="dg ana" data-sif>Şifremi değiştir</button></div></section>
    <section class="kart"><h2>Açık oturumlarım</h2><p>Tanımadığın bir cihaz görürsen diğer oturumları kapat ve şifreni değiştir.</p><ul class="sr">${b.sessions.map(o => h`<li><span><strong>${o.device || 'Bilinmeyen cihaz'}</strong><small>${an(o.at)} girildi</small></span><span class="sg">${o.this ? h`<span class="rz iyi">Bu cihaz</span>` : h`<small>Son kullanım ${an(o.seen)}</small>`}</span></li>`)}</ul>${diger ? h`<div class="dgl"><button type="button" class="dg sil" data-kap>Diğer ${diger} oturumu kapat</button></div>` : ''}</section>`);
  $('[data-sif]', ic).onclick = () => formPenceresi('Şifremi değiştir', h`<p>Diğer cihazlardaki oturumların kapanır. Telefondaki uygulama da yeni şifreyi sorar.</p>${girdi('current', 'Şimdiki şifren', '', { type: 'password', autocomplete: 'current-password' })}${girdi('password', 'Yeni şifren', '', { type: 'password', autocomplete: 'new-password', ip: 'En az 8 karakter.' })}${girdi('tekrar', 'Yeni şifren, bir daha', '', { type: 'password', autocomplete: 'new-password' })}`, 'Değiştir', async v => { if (v.password !== v.tekrar) throw new Error('Yeni şifreler aynı değil.'); await api('PUT', '/admin/me/password', { current: v.current, password: v.password }); bildir('Şifren değişti'); await hesabim(ic); });
  if ($('[data-kap]', ic)) is($('[data-kap]', ic), async () => { await api('POST', '/admin/me/sessions/close'); bildir('Diğer oturumlar kapandı'); await hesabim(ic); });
}

// ---------- Açılış ----------
fetch('/api/v1/durum').catch(() => {});       // zip yeni açıldıysa kurulumdan kalan geçici ana sayfayı kaldırır (site_gecici_kaldir)
if (!belirtecVar()) giris();
else basla().catch(e => { if (!e.sessiz) giris(e.message); });
