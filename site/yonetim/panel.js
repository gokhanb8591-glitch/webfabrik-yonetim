/* WebFabrik web yönetim paneli. Telefondaki yönetim uygulamasıyla aynı sunucuyu (/api/v1/admin) kullanır.
 * Ekrana yazılan her değer h`` içinde kaçırılır; ham HTML yalnız yine h`` ile üretilmiş parçalardan gelir.
 * Site formları sunucudan gelen şemadan çizilir (sunucu/api/src/site-sema.php). */
{
  const app = document.getElementById('app'), $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
  class Ham { constructor(s) { this.s = s; } toString() { return this.s; } }
  const kac = v => v instanceof Ham ? v.s : Array.isArray(v) ? v.map(kac).join('') : v == null || v === false || v === true ? '' : String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const h = (p, ...v) => new Ham(p.reduce((a, s, i) => a + kac(v[i - 1]) + s));
  const yaz = (el, i) => { el.innerHTML = kac(i); return el; };
  const IK = {
    ozet: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', site: 'M3 5h18v14H3zM3 9h18M9 9v10', mesaj: 'M4 5h16v11H9l-5 4z', uye: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM3 20c0-4 3-6 6-6s6 2 6 6M16 4.500a3.500 3.500 0 0 1 0 6M18 14.500c2 .7 3 2.500 3 5.500', uyg: 'M7 3h10v18H7zM11 18h2',
    cik: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9', ok: 'M9 6l6 6-6 6', geri: 'M15 6l-6 6 6 6', ust: 'M6 14l6-6 6 6', alt: 'M6 10l6 6 6-6', sil: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', kalem: 'M4 20l1-4L16 5l3 3L8 19z', arti: 'M12 5v14M5 12h14', foto: 'M4 7h4l2-2h4l2 2h4v12H4zM12 16a3.200 3.200 0 1 0 0-6.500 3.200 3.200 0 0 0 0 6.500z', goz: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', saat: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2', x: 'M6 6l12 12M18 6L6 18', dis: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6', ara: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.500 15.500L21 21', yenile: 'M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5'
  };
  const ik = n => new Ham(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${IK[n]}"/></svg>`);
  const gun = t => new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }), an = t => new Date(t).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const kalan = t => { const s = (t - Date.now()) / 36e5; return s <= 0 ? 'bitti' : s < 48 ? `${Math.ceil(s)} saat kaldı` : `${Math.floor(s / 24)} gün kaldı`; };
  const tl = n => Number(n).toLocaleString('tr-TR') + ' TL', kucult = s => String(s).toLocaleLowerCase('tr');
  const PLAN = { w: 'Haftalık', m: 'Aylık', q: '3 aylık', h: '6 aylık', y: 'Yıllık' }, DURUM = { licensed: ['Lisanslı', 'iyi'], trial: ['Denemede', 'sari'], expired: ['Süresi doldu', 'gri'], blocked: ['Engelli', 'kotu'], none: ['Kayıtlı', 'gri'] };
  const rozet = d => h`<span class="rz ${DURUM[d][1]}">${DURUM[d][0]}</span>`;

  // ---------- Sunucu ----------
  const DEPO = 'wf-panel', oku = () => { try { return localStorage.getItem(DEPO) || sessionStorage.getItem(DEPO); } catch { return null; } };
  let belirtec = oku();
  const sakla = (b, kalici) => { belirtec = b; try { localStorage.removeItem(DEPO); sessionStorage.removeItem(DEPO); if (b) (kalici ? localStorage : sessionStorage).setItem(DEPO, b); } catch { /* gizli pencere: oturum yalnız bu sayfada kalır */ } };
  async function api(yontem, yol, govde, ham) {
    let r, j;
    try { r = await fetch('/api/v1' + yol, { method: yontem, headers: { ...(ham ? {} : { 'Content-Type': 'application/json' }), ...(belirtec ? { Authorization: 'Bearer ' + belirtec, 'X-WF-Token': belirtec } : {}) }, body: ham || (govde ? JSON.stringify(govde) : undefined) }); j = await r.json(); }
    catch { throw new Error('Sunucuya ulaşılamadı. İnternetini kontrol edip yeniden dene.'); }
    if (!j.ok) { const e = new Error(j.hata?.mesaj || 'Bir sorun oluştu.'); if (r.status === 401 && belirtec && !yol.startsWith('/auth/login')) { sakla(null); kirli = false; giris(e.message); e.sessiz = true; } throw e; }
    return j;
  }

  // ---------- Pencere ve bildirim ----------
  let bz; const bildir = (m, kotu) => { let b = $('.bildir'); if (!b) { b = document.createElement('div'); b.className = 'bildir'; b.setAttribute('role', 'status'); document.body.append(b); } if (b.showPopover) { b.popover = 'manual'; try { b.hidePopover(); } catch { /* kapalıydı */ } b.showPopover(); } b.textContent = m; b.classList.toggle('kotu', !!kotu); b.classList.add('ac'); clearTimeout(bz); bz = setTimeout(() => b.classList.remove('ac'), kotu ? 6000 : 3000); };
  const hata = e => { if (!e.sessiz) bildir(e.message, true); };
  /** Düğmeye basılınca çalışan iş: bitene kadar düğme kapalı kalır, hata ekranda yazar. */
  const is = (el, f) => { el.onclick = async e => { e.preventDefault(); if (el.disabled) return; el.disabled = true; try { await f(e); } catch (x) { hata(x); } finally { el.disabled = false; } }; };
  function pencere(baslik, icerik, alt) {
    const d = document.createElement('dialog'); d.className = 'pn'; d.setAttribute('aria-label', baslik);
    yaz(d, h`<div class="pb"><h2>${baslik}</h2><button type="button" class="ib" data-kapat aria-label="Kapat">${ik('x')}</button></div><div class="pi">${icerik}</div>${alt ? h`<div class="pa">${alt}</div>` : ''}`);
    document.body.append(d); d.addEventListener('close', () => d.remove()); d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-kapat]')) d.close(); }); d.showModal(); return d;
  }
  const sor = (baslik, metin, evet, tehlike = true) => new Promise(c => { const d = pencere(baslik, h`<p>${metin}</p>`, h`<button type="button" class="dg" data-kapat>Vazgeç</button><button type="button" class="dg ${tehlike ? 'sil' : 'ana'}" data-evet>${evet}</button>`); let r = false; $('[data-evet]', d).onclick = () => { r = true; d.close(); }; d.addEventListener('close', () => c(r)); });

  // ---------- Giriş ----------
  function giris(not = '') {
    yaz(app, h`<main class="giris"><img src="/varlik/logo.png" alt="WebFabrik" width="720" height="133"><form><h1>Yönetim</h1>${not && h`<p class="uy">${not}</p>`}<label>E-posta<input name="email" type="email" autocomplete="username" required></label><label>Şifre<input name="password" type="password" autocomplete="current-password" required></label><label class="tk"><input type="checkbox" name="kal" checked> Bu cihazda açık kalsın</label><p class="ht" role="alert"></p><button class="dg ana">Giriş yap</button><button type="button" class="dg duz" data-unut>Şifremi unuttum</button></form><p class="acik">Telefondaki WebFabrik Yönetim uygulamasına girdiğin e-posta ve şifreyle gir.</p></main>`);
    const f = $('form', app);
    f.onsubmit = async e => { e.preventDefault(); const b = $('.ana', f), d = new FormData(f); b.disabled = true; $('.ht', f).textContent = '';
      try { const r = await api('POST', '/auth/login', { email: d.get('email'), password: d.get('password'), device: { id: 'web-panel', name: 'Web paneli' } }); if (!r.user.isAdmin) { belirtec = r.token; api('POST', '/auth/logout').catch(() => {}); belirtec = null; throw new Error('Bu hesap yönetici değil.'); } sakla(r.token, !!d.get('kal')); await basla(); }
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
  let S = null, kirli = false, eskiYol = '';       // S: site şeması ve içeriği
  const MENU = [['ozet', 'Özet'], ['site', 'Site'], ['mesajlar', 'Mesajlar', 'mesaj'], ['uyeler', 'Üyeler', 'uye'], ['uygulamalar', 'Uygulamalar', 'uyg']];
  async function basla() {
    S = await api('GET', '/admin/site');
    yaz(app, h`<aside class="yan"><img src="/varlik/logo-acik.png" alt="WebFabrik" width="720" height="133"><nav aria-label="Panel">${MENU.map(([k, t, i]) => h`<a href="#${k}" data-m="${k}">${ik(i || k)}<span>${t}</span>${k === 'mesajlar' && h`<b class="sy" hidden></b>`}</a>`)}</nav><div class="ya"><a href="/" target="_blank" rel="noopener">${ik('dis')}<span>Siteyi aç</span></a><button type="button" data-cik>${ik('cik')}<span>Çıkış yap</span></button></div></aside><main id="ic"></main>`);
    $('[data-cik]').onclick = async () => { if (kirli && !await birak()) return; kirli = false; await api('POST', '/auth/logout').catch(() => {}); sakla(null); giris(); };
    sayac(S.unread); await yonlen();
  }
  const sayac = n => { const b = $('.sy'); if (b) { b.textContent = n; b.hidden = !n; b.setAttribute('aria-label', n + ' yeni mesaj'); } };
  const birak = () => sor('Kaydetmediğin değişiklik var', 'Şimdi çıkarsan yaptığın değişiklikler kaybolur.', 'Kaydetmeden çık');
  const EKRAN = { ozet, site: siteEkrani, mesajlar, uyeler, uygulamalar };
  async function yonlen() {
    if (!S || !$('#ic')) return;
    const yol = location.hash.slice(1) || 'ozet';
    if (kirli && yol !== eskiYol) { const hedef = yol; history.replaceState(null, '', '#' + eskiYol); if (!await birak()) return; kirli = false; location.hash = hedef; if (location.hash.slice(1) !== hedef) return; }
    eskiYol = yol; const [k, ...p] = yol.split('/'), f = EKRAN[k] || ozet;
    $$('[data-m]').forEach(a => a.toggleAttribute('aria-current', a.dataset.m === (EKRAN[k] ? k : 'ozet')));
    const ic = $('#ic'); ic.className = 'e-' + k; if (!ic.firstElementChild) yaz(ic, h`<p class="bekle">Yükleniyor…</p>`);
    try { await f(ic, p); scrollTo(0, 0); } catch (e) { if (e.sessiz) return; yaz(ic, h`<div class="bos"><h1>Açılamadı</h1><p>${e.message}</p><button class="dg ana" type="button">Yeniden dene</button></div>`); $('button', ic).onclick = yonlen; }
  }
  addEventListener('hashchange', yonlen); addEventListener('beforeunload', e => { if (kirli) e.preventDefault(); });

  // ---------- Özet ----------
  const OLAY = { signup: 'üye oldu', trial: 'denemeye başladı', grant: 'için lisans açıldı', extend: 'lisansı uzatıldı', revoke: 'lisansı iptal edildi', block: 'engellendi', unblock: 'engeli kaldırıldı' };
  async function ozet(ic) {
    const [o, m, e] = await Promise.all([api('GET', '/admin/summary'), api('GET', '/admin/messages'), api('GET', '/admin/events')]), yeni = m.messages.filter(x => x.state === 'new'); sayac(yeni.length); const c = o.counts;
    yaz(ic, h`<div class="bs"><h1>${new Date().getHours() < 12 ? 'Günaydın' : new Date().getHours() < 18 ? 'İyi günler' : 'İyi akşamlar'}</h1></div>
      <div class="kisa"><a href="#site/cozumler">${ik('kalem')}Çözümleri düzenle</a><a href="#site/genel">${ik('mesaj')}İletişim bilgileri</a><a href="#site/projeler/yeni">${ik('foto')}Yaptığım işi ekle</a><a href="#site/genel">${ik('site')}Duyuru yayınla</a></div>
      <div class="sayi"><a href="#mesajlar"><b>${yeni.length}</b>yeni mesaj</a><a href="#uyeler"><b>${c.members}</b>üye</a><a href="#uyeler/durum/trial"><b>${c.trial}</b>denemede</a><a href="#uyeler/durum/licensed"><b>${c.licensed}</b>lisanslı</a></div>
      <div class="iki"><section><h2>Yeni mesajlar</h2>${yeni.length ? h`<ul class="sr">${yeni.slice(0, 5).map(x => h`<li><a href="#mesajlar/${x.id}"><span><strong>${x.name}</strong><small>${x.text.slice(0, 90)}</small></span><small>${an(x.at)}</small></a></li>`)}</ul>` : h`<p class="yok">Okunmamış mesaj yok. Siteden biri yazınca burada görünür, sana e-posta da gelir.</p>`}
      <h2>7 gün içinde bitecek lisanslar</h2>${o.expiring.length ? h`<ul class="sr">${o.expiring.map(x => h`<li><a href="#uyeler/${x.memberId}"><span><strong>${x.name}</strong><small>${x.app}</small></span><small>${kalan(x.licEnd)}</small></a></li>`)}</ul>` : h`<p class="yok">Yakında biten lisans yok.</p>`}</section>
      <section><h2>Son hareketler</h2>${e.events.length ? h`<ul class="sr dz">${e.events.slice(0, 12).map(x => h`<li><span>${x.type === 'delete' ? 'Bir hesap silindi' : h`<strong>${x.member || 'Silinmiş üye'}</strong> ${OLAY[x.type] || x.text}`}${x.app && h`<small>${x.app}</small>`}</span><small>${an(x.at)}</small></li>`)}</ul>` : h`<p class="yok">Henüz hareket yok.</p>`}</section></div>`);
  }

  // ---------- Mesajlar ----------
  const waNo = t => { let n = t.replace(/\D/g, ''); if (n.startsWith('00')) n = n.slice(2); if (n.length === 11 && n[0] === '0') n = '9' + n; else if (n.length === 10) n = '90' + n; return n; };
  async function mesajlar(ic, [id]) {
    const { messages: M } = await api('GET', '/admin/messages'); sayac(M.filter(x => x.state === 'new').length); const x = M.find(m => m.id === +id);
    if (id && x) {
      if (x.state === 'new') { x.state = 'read'; api('PUT', '/admin/messages/' + x.id, { state: 'read' }).then(() => sayac(M.filter(m => m.state === 'new').length)).catch(hata); }
      const cevap = `Merhaba ${x.name}, WebFabrik sitesinden yazdığınız mesaj için dönüyorum.`;
      yaz(ic, h`<a class="gr" href="#mesajlar">${ik('geri')}Mesajlar</a><div class="bs"><div><h1>${x.name}</h1><p>${an(x.at)}${x.topic && `, ${x.topic}`}</p></div></div><div class="kart ms"><p class="mt">${x.text}</p><div class="dgl">${x.phone && h`<a class="dg ana" target="_blank" rel="noopener" href="https://wa.me/${waNo(x.phone)}?text=${encodeURIComponent(cevap)}">WhatsApp'tan cevapla</a><a class="dg" href="tel:${x.phone.replace(/[^0-9+]/g, '')}">Ara: ${x.phone}</a>`}${x.email && h`<a class="dg" href="mailto:${x.email}?subject=${encodeURIComponent('WebFabrik')}&body=${encodeURIComponent(cevap)}">E-posta: ${x.email}</a>`}</div></div>
        <div class="kart"><label class="al">Kendine not (yalnız sen görürsün)<textarea rows="3" maxlength="1000">${x.note}</textarea></label><div class="dgl"><button type="button" class="dg ana" data-not>Notu kaydet</button><button type="button" class="dg" data-bitti>${x.state === 'done' ? 'Yeniden aç' : 'İşi bitti olarak işaretle'}</button><button type="button" class="dg sil" data-sil>Mesajı sil</button></div></div>`);
      is($('[data-not]', ic), async () => { await api('PUT', '/admin/messages/' + x.id, { note: $('textarea', ic).value }); bildir('Not kaydedildi'); });
      is($('[data-bitti]', ic), async () => { await api('PUT', '/admin/messages/' + x.id, { state: x.state === 'done' ? 'read' : 'done', note: $('textarea', ic).value }); location.hash = 'mesajlar'; });
      is($('[data-sil]', ic), async () => { if (!await sor('Mesaj silinsin mi?', 'Silinen mesaj geri gelmez.', 'Sil')) return; await api('DELETE', '/admin/messages/' + x.id); bildir('Mesaj silindi'); location.hash = 'mesajlar'; });
      return;
    }
    yaz(ic, h`<div class="bs"><h1>Mesajlar</h1></div>${M.length ? h`<ul class="sr kart">${M.map(m => h`<li><a href="#mesajlar/${m.id}" class="${m.state === 'new' ? 'yeni' : ''}"><span><strong>${m.name}</strong><small>${m.topic && m.topic + ': '}${m.text.slice(0, 120)}</small></span><span class="sg">${m.state !== 'read' && h`<span class="rz ${m.state === 'new' ? 'sari' : 'iyi'}">${m.state === 'new' ? 'Yeni' : 'Bitti'}</span>`}<small>${an(m.at)}</small></span></a></li>`)}</ul>` : h`<div class="bos"><p>Henüz mesaj yok. Sitedeki iletişim formundan yazanlar burada görünür, sana e-posta da gelir.</p><a class="dg" href="/iletisim/" target="_blank" rel="noopener">Formu aç</a></div>`}`);
  }

  // ---------- Üyeler ----------
  const enIyi = m => m.blocked ? 'blocked' : ['licensed', 'trial', 'expired'].find(d => m.access.some(a => a.state === d)) || 'none';
  async function uyeler(ic, [id, d]) {
    if (id && id !== 'durum') return uye(ic, +id);
    const { members: U } = await api('GET', '/admin/members'), sz = [['', 'Hepsi'], ['licensed', 'Lisanslı'], ['trial', 'Denemede'], ['expired', 'Süresi doldu'], ['blocked', 'Engelli']]; let durum = d || '';
    yaz(ic, h`<div class="bs"><h1>Üyeler</h1></div><div class="arc"><label class="ar">${ik('ara')}<input type="search" placeholder="Ad, kulüp, şehir, telefon ya da e-posta" aria-label="Üye ara"></label><div class="sz">${sz.map(([k, t]) => h`<button type="button" data-d="${k}">${t}</button>`)}</div></div><div data-l></div>`);
    const ciz = () => { const q = kucult($('input', ic).value.trim()); $$('[data-d]', ic).forEach(b => b.setAttribute('aria-pressed', b.dataset.d === durum));
      const l = U.filter(u => (!durum || enIyi(u) === durum) && (!q || kucult([u.name, u.club, u.city, u.email, u.phone].join(' ')).includes(q)));
      yaz($('[data-l]', ic), l.length ? h`<ul class="sr kart">${l.map(u => { const s = enIyi(u), a = u.access.find(x => x.state === s), b = a && (s === 'licensed' ? a.licEnd : a.trialEnd); return h`<li><a href="#uyeler/${u.id}"><span><strong>${u.name || u.email}</strong><small>${[u.club, u.city].filter(Boolean).join(', ') || u.email}</small></span><span class="sg">${rozet(s)}${(s === 'licensed' || s === 'trial') && h`<small>${kalan(b)}</small>`}</span></a></li>`; })}</ul>` : h`<p class="yok">${U.length ? 'Bu aramaya uyan üye yok.' : 'Henüz üye yok. Uygulamalarına üye olanlar burada kendiliğinden görünür.'}</p>`); };
    $('input', ic).oninput = ciz; $$('[data-d]', ic).forEach(b => b.onclick = () => { durum = b.dataset.d; ciz(); }); ciz();
  }
  async function uye(ic, id) {
    const [{ member: u }, { apps }] = await Promise.all([api('GET', '/admin/members/' + id), api('GET', '/admin/apps')]);
    const yenile = async m => { if (m) bildir(m); await uye(ic, id); };
    yaz(ic, h`<a class="gr" href="#uyeler">${ik('geri')}Üyeler</a><div class="bs"><div><h1>${u.name || u.email}</h1><p>${[u.club, u.city, u.role].filter(Boolean).join(', ')}</p></div>${u.blocked && rozet('blocked')}</div>
      <div class="kart"><dl class="bl"><div><dt>E-posta</dt><dd><a href="mailto:${u.email}">${u.email}</a></dd></div><div><dt>Telefon</dt><dd>${u.phone ? h`<a href="tel:${u.phone.replace(/[^0-9+]/g, '')}">${u.phone}</a>` : 'Yazmamış'}</dd></div><div><dt>Üyelik</dt><dd>${gun(u.createdAt)}</dd></div><div><dt>Son giriş</dt><dd>${u.lastLogin ? an(u.lastLogin) : 'Yok'}</dd></div></dl>${u.phone && h`<div class="dgl"><a class="dg" target="_blank" rel="noopener" href="https://wa.me/${waNo(u.phone)}">WhatsApp'tan yaz</a></div>`}</div>
      ${apps.map(a => { const e = u.access.find(x => x.appId === a.id), s = e ? e.state : 'none'; return h`<div class="kart ua" data-a="${a.id}"><div class="ub"><h2>${a.name}</h2>${rozet(s)}</div><p>${s === 'licensed' ? `Lisans ${gun(e.licEnd)} günü bitiyor, ${kalan(e.licEnd)}.` : s === 'trial' ? `Deneme ${an(e.trialEnd)} bitiyor, ${kalan(e.trialEnd)}.` : s === 'expired' ? 'Süresi doldu, uygulama kilitli.' : 'Bu uygulamayı henüz kullanmadı.'}</p><div class="dgl"><button type="button" class="dg ana" data-lis>${s === 'licensed' ? 'Lisansı uzat' : 'Lisans aç'}</button>${s === 'licensed' ? h`<button type="button" class="dg sil" data-ipt>Lisansı iptal et</button>` : h`<button type="button" class="dg" data-den>${a.trialHours} saat deneme ver</button>`}</div></div>`; })}
      ${!u.isAdmin && h`<div class="kart"><h2>Hesap</h2><p>Engellenen üye uygulamalara giremez, bilgileri silinmez. Silinen hesap geri gelmez.</p><div class="dgl"><button type="button" class="dg" data-eng>${u.blocked ? 'Engeli kaldır' : 'Üyeyi engelle'}</button><button type="button" class="dg sil" data-sil>Hesabı sil</button></div></div>`}`);
    apps.forEach(a => { const k = $(`[data-a="${a.id}"]`, ic), e = u.access.find(x => x.appId === a.id), yol = '/admin/members/' + id;
      $('[data-lis]', k).onclick = () => lisans(u, a, e, yenile);
      if ($('[data-ipt]', k)) is($('[data-ipt]', k), async () => { if (!await sor('Lisans iptal edilsin mi?', `${u.name || u.email} için ${a.name} hemen kilitlenir.`, 'İptal et')) return; await api('POST', yol + '/revoke', { appId: a.id }); await yenile('Lisans iptal edildi'); });
      if ($('[data-den]', k)) is($('[data-den]', k), async () => { await api('POST', yol + '/trial', { appId: a.id }); await yenile('Deneme başladı'); }); });
    if ($('[data-eng]', ic)) is($('[data-eng]', ic), async () => { if (!u.blocked && !await sor('Üye engellensin mi?', 'Bütün cihazlarda oturumu kapanır. İstediğin zaman geri açabilirsin.', 'Engelle')) return; await api('POST', `/admin/members/${id}/block`, { on: !u.blocked }); await yenile(u.blocked ? 'Engel kaldırıldı' : 'Üye engellendi'); });
    if ($('[data-sil]', ic)) is($('[data-sil]', ic), async () => { if (!await sor('Hesap silinsin mi?', `${u.name || u.email} hesabı, lisansları ve sunucudaki yedekleri silinir. Geri gelmez.`, 'Hesabı sil')) return; await api('DELETE', '/admin/members/' + id); bildir('Hesap silindi'); location.hash = 'uyeler'; });
  }
  function lisans(u, a, e, bitti) {
    const surer = e?.state === 'licensed', d = pencere(surer ? 'Lisansı uzat' : 'Lisans aç', h`<p>${u.name || u.email}, ${a.name}. ${surer ? 'Seçtiğin süre, mevcut bitiş tarihine eklenir.' : 'Süre bugün başlar.'}</p><div class="pl">${Object.entries(PLAN).map(([k, t]) => h`<button type="button" data-p="${k}"><strong>${t}</strong>${a.prices[k] && tl(a.prices[k])}</button>`)}</div><label class="al">Ya da bitiş tarihini kendin seç<input type="date"></label><button type="button" class="dg" data-tar>Bu tarihe kadar aç</button>`);
    const g = async v => { await api('POST', `/admin/members/${u.id}/grant`, { appId: a.id, ...v }); d.close(); await bitti(surer ? 'Lisans uzatıldı' : 'Lisans açıldı'); };
    $$('[data-p]', d).forEach(b => is(b, () => g({ plan: b.dataset.p })));
    is($('[data-tar]', d), async () => { const v = $('input', d).value; if (!v) throw new Error('Önce bir tarih seç.'); const t = new Date(v + 'T23:59:59').getTime(); if (t < Date.now()) throw new Error('Bitiş tarihi bugünden sonra olmalı.'); await g({ until: t }); });
  }

  // ---------- Uygulamalar ----------
  async function uygulamalar(ic, [id]) {
    const { apps } = await api('GET', '/admin/apps');
    if (!id) return yaz(ic, h`<div class="bs"><h1>Uygulamalar</h1><a class="dg ana" href="#uygulamalar/yeni">${ik('arti')}Uygulama ekle</a></div>${apps.length ? h`<ul class="sr kart">${apps.map(a => h`<li><a href="#uygulamalar/${a.id}"><span><strong>${a.name}</strong><small>${a.trialHours} saat deneme, ${Object.keys(a.prices).length ? 'yıllık ' + (a.prices.y ? tl(a.prices.y) : 'fiyatı yok') : 'fiyat girilmemiş'}</small></span><span class="sg"><small>${a.playUrl || a.iosUrl ? 'Mağazada' : 'Mağaza bağlantısı yok'}</small>${ik('ok')}</span></a></li>`)}</ul>` : h`<p class="yok">Henüz uygulama yok.</p>`}<p class="yok">Hosting ve veritabanı şifreleri burada görünmez; onlar yalnız telefonundaki uygulamada şifreli durur.</p>`);
    const yeni = id === 'yeni', a = yeni ? { name: '', slug: '', pkg: '', playUrl: '', iosUrl: '', trialHours: 24, prices: {}, maxDevices: 2, minVersion: 0 } : apps.find(x => x.id === +id); if (!a) throw new Error('Bu uygulama silinmiş.');
    yaz(ic, h`<a class="gr" href="#uygulamalar">${ik('geri')}Uygulamalar</a><div class="bs"><h1>${yeni ? 'Uygulama ekle' : a.name}</h1></div><form class="kart fr"><label class="al">Adı<input name="name" maxlength="80" value="${a.name}"></label>${yeni && h`<label class="al">Kısa adı<input name="slug" maxlength="39" placeholder="ornek-uygulama"><small>Küçük harf ve tire. Sonradan değişmez.</small></label>`}<label class="al">Google Play bağlantısı<input name="playUrl" type="url" maxlength="300" value="${a.playUrl}"></label><label class="al">App Store bağlantısı<input name="iosUrl" type="url" maxlength="300" value="${a.iosUrl}"></label>
      <fieldset><legend>Lisans fiyatları (TL)</legend><div class="fy">${Object.entries(PLAN).map(([k, t]) => h`<label class="al">${t}<input name="p-${k}" type="number" min="0" inputmode="numeric" value="${a.prices[k] || ''}"></label>`)}</div></fieldset><div class="fy"><label class="al">Ücretsiz deneme (saat)<input name="trialHours" type="number" min="1" max="8760" value="${a.trialHours}"></label><label class="al">Bir üyenin kullanabileceği cihaz<input name="maxDevices" type="number" min="0" max="20" value="${a.maxDevices}"></label></div>
      <details><summary>Gelişmiş</summary><label class="al">Paket adı<input name="pkg" maxlength="120" value="${a.pkg}"></label><label class="al">En düşük sürüm numarası<input name="minVersion" type="number" min="0" value="${a.minVersion}"></label></details>
      <div class="dgl"><button class="dg ana">Kaydet</button>${!yeni && h`<a class="dg" href="#site/uygulamalar">Sitedeki tanıtımını düzenle</a><button type="button" class="dg sil" data-sil>Uygulamayı sil</button>`}</div></form>`);
    const f = $('form', ic); f.oninput = () => { kirli = true; };
    f.onsubmit = async e => { e.preventDefault(); const b = $('.ana', f), d = Object.fromEntries(new FormData(f)), prices = {}; for (const k in PLAN) { if (+d['p-' + k] > 0) prices[k] = +d['p-' + k]; delete d['p-' + k]; } b.disabled = true;
      try { await api(yeni ? 'POST' : 'PUT', '/admin/apps' + (yeni ? '' : '/' + a.id), { ...d, trialHours: +d.trialHours, maxDevices: +d.maxDevices, minVersion: +d.minVersion, prices }); kirli = false; bildir('Kaydedildi'); location.hash = 'uygulamalar'; } catch (x) { hata(x); b.disabled = false; } };
    if ($('[data-sil]', f)) is($('[data-sil]', f), async () => { if (!await sor(`${a.name} silinsin mi?`, 'Bu uygulamanın bütün deneme ve lisans kayıtları da silinir, kullananlar uygulamaya giremez. Geri gelmez.', 'Uygulamayı sil')) return; await api('DELETE', '/admin/apps/' + a.id); kirli = false; bildir('Uygulama silindi'); location.hash = 'uygulamalar'; });
  }

  // ---------- Görsel seçme ----------
  /** Telefon fotoğrafı yüklenmeden önce küçültülür; açılamazsa olduğu gibi gönderilir ve sunucu karar verir. */
  async function yukle(dosya) {
    let veri = dosya;
    try { const b = await createImageBitmap(dosya, { imageOrientation: 'from-image' }), o = Math.min(1, 1920 / Math.max(b.width, b.height)), t = document.createElement('canvas'); t.width = Math.round(b.width * o); t.height = Math.round(b.height * o); t.getContext('2d').drawImage(b, 0, 0, t.width, t.height); veri = await new Promise(c => t.toBlob(c, 'image/webp', .9)) || dosya; } catch { /* tarayıcı açamadı */ }
    return (await api('POST', '/admin/images', null, veri)).url;
  }
  async function arsiv(sec) {
    const d = pencere('Yüklediğin görseller', h`<p class="bekle">Yükleniyor…</p>`), ciz = async () => { const { images } = await api('GET', '/admin/images');
      yaz($('.pi', d), images.length ? h`<div class="ars">${images.map(g => h`<div><button type="button" data-u="${g.url}"><img src="${g.url}" alt="" loading="lazy"></button>${g.used ? h`<small>Sitede kullanılıyor</small>` : h`<button type="button" class="dg duz" data-s="${g.url}">Sil</button>`}</div>`)}</div>` : h`<p class="yok">Henüz görsel yüklemedin.</p>`);
      $$('[data-u]', d).forEach(b => b.onclick = () => { sec(b.dataset.u); d.close(); }); $$('[data-s]', d).forEach(b => is(b, async () => { if (!await sor('Görsel silinsin mi?', 'Silinen görsel geri gelmez.', 'Sil')) return; await api('DELETE', '/admin/images/' + b.dataset.s.split('/').pop()); await ciz(); })); };
    try { await ciz(); } catch (e) { d.close(); hata(e); }
  }

  // ---------- Site düzenleme ----------
  const SAYFA = { cozumler: '/cozumler/', uygulamalar: '/uygulamalar/', genel: '/iletisim/', sss: '/iletisim/' }, TEK = { cozumler: '/cozumler/', uygulamalar: '/uygulamalar/', sayfalar: '/sayfa/' };
  let D = null;       // düzenlenen bölümün kopyası: { k, v }
  async function siteEkrani(ic, [k, sira]) {
    if (!k || !S.schema[k]) { D = null; return yaz(ic, h`<div class="bs"><h1>Site</h1><a class="dg" href="/" target="_blank" rel="noopener">${ik('dis')}Siteyi aç</a></div><ul class="bolum">${Object.entries(S.schema).map(([b, s]) => h`<li><a href="#site/${b}"><strong>${s.ad}</strong><span>${s.ipucu}</span></a></li>`)}</ul>`); }
    if (!D || D.k !== k || !kirli) D = { k, v: structuredClone(S.content[k]) };
    const sema = S.schema[k], ana = sema.alanlar.liste, L = D.v.liste;
    let apps = []; if (k === 'uygulamalar') apps = (await api('GET', '/admin/apps')).apps;
    const bosOge = () => Object.fromEntries(Object.entries(ana.alanlar).map(([a, t]) => [a, t.t === 'acik' ? a === 'gorunur' : t.t === 'satirlar' || t.t === 'liste' ? [] : t.t === 'secim' ? Object.keys(t.secenek)[0] : '']));
    let i = sira == null ? -1 : sira === 'yeni' ? L.length : +sira, yeniOge = false; if (sira === 'yeni') { L.push(bosOge()); yeniOge = true; } if (sira != null && !L?.[i]) return void (location.hash = 'site/' + k);
    const oge = i >= 0 ? L[i] : null, onYol = oge && TEK[k] ? (oge.slug && oge.gorunur ? TEK[k] + oge.slug + '/' : TEK[k] === '/sayfa/' ? '/' : TEK[k]) : SAYFA[k] || '/';
    const baslik = oge ? (yeniOge ? ana.tek + ' ekle' : oge.ad) : sema.ad;
    yaz(ic, h`<a class="gr" href="#site${oge ? '/' + k : ''}">${ik('geri')}${oge ? sema.ad : 'Site'}</a><div class="bs"><div><h1>${baslik}</h1>${!oge && h`<p>${sema.ipucu}</p>`}</div></div><div class="ds"><form class="kart fr" novalidate></form><div class="on"><div class="onb"><span>Sitedeki hâli</span><a href="${onYol}" target="_blank" rel="noopener">${ik('dis')}Yeni sekmede aç</a></div><iframe title="Sitenin şu anki hâli"></iframe></div></div><div class="kb"><button type="button" class="dg ana" data-kay>Kaydet ve yayınla</button>${!oge && h`<button type="button" class="dg" data-gec>${ik('saat')}Önceki hâller</button>`}<span class="kd" role="status"></span></div>`);
    const f = $('form', ic), on = $('iframe', ic); if (matchMedia('(min-width:1180px)').matches) on.src = onYol;
    const isaret = () => { kirli = true; $('.kd', ic).textContent = 'Kaydedilmedi'; }; if (kirli) isaret(); if (yeniOge) kirli = true;
    form(f, oge ? ana.alanlar : sema.alanlar, oge || D.v, isaret, { k, apps });
    is($('[data-kay]', ic), async () => {
      $('.bildir')?.classList.remove('ac'); const yeniMi = yeniOge, yer = eskiYol, r = await api('PUT', '/admin/site/' + k, { data: D.v }); S.content[k] = r.data; D.v = structuredClone(r.data); kirli = false; bildir('Kaydedildi, sitede yayında');
      if (eskiYol !== yer) return;       // kayıt sürerken başka ekrana geçildi
      if (yeniMi) { history.replaceState(null, '', `#site/${k}/${i}`); eskiYol = `site/${k}/${i}`; } const y = scrollY; await siteEkrani(ic, oge ? [k, i] : [k]); scrollTo(0, y);
    });
    if ($('[data-gec]', ic)) is($('[data-gec]', ic), async () => {
      const { history: G } = await api('GET', `/admin/site/${k}/history`), d = pencere('Önceki hâller', G.length ? h`<p>Bir tarihe dönersen site o günkü hâline gelir. Şimdiki hâl de bu listeye girer, yani geri dönebilirsin.</p><ul class="sr">${G.map(g => h`<li><span>${an(g.at)} öncesi</span><button type="button" class="dg" data-g="${g.id}">Bu hâle dön</button></li>`)}</ul>` : h`<p class="yok">Bu bölümde henüz değişiklik yapmadın.</p>`);
      $$('[data-g]', d).forEach(b => is(b, async () => { S.content[k] = (await api('POST', `/admin/site/${k}/restore`, { id: +b.dataset.g })).data; kirli = false; d.close(); bildir('Eski hâline döndü'); await siteEkrani(ic, [k]); }));
    });
  }
  /** Şemadaki alanları çizer; her değişiklik doğrudan v nesnesine yazılır. */
  function form(kap, alanlar, v, isaret, bag) {
    let n = 0; kap.replaceChildren();
    for (const [a, t] of Object.entries(alanlar)) {
      const id = `a${bag.on || ''}-${a}`, el = document.createElement('div'); el.className = 'at t-' + t.t; kap.append(el); n++;
      const ip = t.ipucu && h`<small>${t.ipucu}</small>`, bas = h`<label for="${id}">${t.ad}</label>`, g = (olay = 'input') => { const x = $('#' + id, el); x.addEventListener(olay, () => { v[a] = t.t === 'acik' ? x.checked : t.t === 'satirlar' ? x.value.split('\n').map(s => s.trim()).filter(Boolean) : x.value; isaret(); }); return x; };
      if (t.t === 'acik') { yaz(el, h`<label class="anh"><input type="checkbox" role="switch" id="${id}"><span></span>${t.ad}</label>${ip}`); g('change').checked = !!v[a]; }
      else if (t.t === 'uzun' || t.t === 'satirlar') { yaz(el, h`${bas}<textarea id="${id}" ${t.en ? h`maxlength="${t.en}"` : ''}></textarea>${ip}`); const x = g(), boy = () => { x.style.height = 'auto'; x.style.height = Math.min(x.scrollHeight + 4, 620) + 'px'; }; x.value = t.t === 'satirlar' ? (v[a] || []).join('\n') : v[a] || ''; x.addEventListener('input', boy); requestAnimationFrame(boy); }
      else if (t.t === 'secim' || t.t === 'uygulama') { const s = t.t === 'secim' ? Object.entries(t.secenek) : [['', 'Seç'], ...bag.apps.map(x => [x.slug, x.name])]; if (v[a] && !s.some(([k]) => k === v[a])) s.push([v[a], v[a]]); yaz(el, h`${bas}<select id="${id}">${s.map(([k, m]) => h`<option value="${k}">${m}</option>`)}</select>${ip}`); g('change').value = v[a] ?? ''; }
      else if (t.t === 'gorsel') gorsel(el, t, v, a, isaret, id);
      else if (t.t === 'liste') liste(el, t, v, a, isaret, bag);
      else { yaz(el, h`${bas}<input id="${id}" ${t.en ? h`maxlength="${t.en}"` : ''} ${t.t === 'link' ? h`inputmode="url" placeholder="https://"` : ''}>${ip}`); g().value = v[a] ?? ''; }
    }
  }
  function gorsel(el, t, v, a, isaret, id) {
    const ciz = () => { yaz(el, h`<span class="et">${t.ad}</span><div class="gs">${v[a] ? h`<img src="${v[a]}" alt="">` : h`<span class="gb">Görsel yok</span>`}<div class="dgl"><label class="dg ana" for="${id}">${ik('foto')}${v[a] ? 'Değiştir' : 'Fotoğraf seç'}</label><input type="file" accept="image/*" id="${id}" class="gz"><button type="button" class="dg" data-ars>Yüklediklerimden seç</button>${v[a] && h`<button type="button" class="dg duz" data-kal>Kaldır</button>`}</div></div>`);
      const koy = u => { v[a] = u; isaret(); ciz(); };
      $('input', el).onchange = async e => { const d = e.target.files[0]; if (!d) return; const b = $('label.dg', el); b.textContent = 'Yükleniyor…'; try { koy(await yukle(d)); } catch (x) { hata(x); ciz(); } };
      $('[data-ars]', el).onclick = () => arsiv(koy); if ($('[data-kal]', el)) $('[data-kal]', el).onclick = () => koy(''); };
    ciz();
  }
  function liste(el, t, v, a, isaret, bag) {
    const L = v[a] ||= [], sayfali = a === 'liste';       // büyük listelerde her kayıt kendi sayfasında açılır; küçüklerde (adımlar) yerinde düzenlenir
    const ciz = odak => {
      yaz(el, h`<div class="lb"><span class="et">${t.ad}</span>${sayfali ? h`<a class="dg" href="#site/${bag.k}/yeni">${ik('arti')}${t.tek} ekle</a>` : ''}</div>${L.length ? h`<ol class="ls">${L.map((x, i) => h`<li data-i="${i}">${sayfali ? h`<a class="lo" href="#site/${bag.k}/${i}">${('gorsel' in x || 'ikon' in x) && h`<span class="lg">${(x.gorsel || x.ikon) && h`<img src="${x.gorsel || x.ikon}" alt="" loading="lazy">`}</span>`}<span><strong>${x.ad || 'Adsız'}</strong><small>${x.gorunur === false ? 'Sitede gizli' : x.kisa || (x.metin || '').slice(0, 90)}</small></span></a>` : h`<div class="yf"></div>`}<span class="lt">${'gorunur' in x && h`<button type="button" class="ib${x.gorunur ? '' : ' kp'}" data-gor aria-pressed="${String(!!x.gorunur)}" aria-label="${x.ad} sitede görünsün">${ik('goz')}</button>`}<button type="button" class="ib" data-yk aria-label="${x.ad} yukarı" ${i ? '' : new Ham('disabled')}>${ik('ust')}</button><button type="button" class="ib" data-as aria-label="${x.ad} aşağı" ${i < L.length - 1 ? '' : new Ham('disabled')}>${ik('alt')}</button><button type="button" class="ib" data-sl aria-label="${x.ad} sil">${ik('sil')}</button></span></li>`)}</ol>` : h`<p class="yok">Henüz kayıt yok.</p>`}${!sayfali && L.length < t.adet ? h`<button type="button" class="dg" data-ek>${ik('arti')}${t.tek} ekle</button>` : ''}`);
      $$('li[data-i]', el).forEach(li => { const i = +li.dataset.i, x = L[i]; if (!sayfali) form($('.yf', li), t.alanlar, x, isaret, { ...bag, on: a + i });
        const tasi = y => { L.splice(i, 1); L.splice(y, 0, x); isaret(); ciz([y, y < i ? 'yk' : 'as']); };
        $('[data-yk]', li).onclick = () => tasi(i - 1); $('[data-as]', li).onclick = () => tasi(i + 1); if ($('[data-gor]', li)) $('[data-gor]', li).onclick = () => { x.gorunur = !x.gorunur; isaret(); ciz([i, 'gor']); };
        $('[data-sl]', li).onclick = async () => { if (!await sor(`${x.ad || t.tek} silinsin mi?`, 'Kaydettiğinde siteden kalkar. Önceki hâllerden geri getirebilirsin.', 'Sil')) return; L.splice(i, 1); isaret(); ciz(); }; });
      if ($('[data-ek]', el)) $('[data-ek]', el).onclick = () => { L.push(Object.fromEntries(Object.keys(t.alanlar).map(k => [k, '']))); isaret(); ciz(); $('li:last-child input', el)?.focus(); };
      if (odak) $(`li[data-i="${odak[0]}"] [data-${odak[1]}]:not(:disabled)`, el)?.focus();
    };
    ciz();
    // Listede sırası değişen ama kaydedilmeyen hâlden kayda girince değişiklik kaybolmasın: aynı bölüm içinde D korunur.
    if (sayfali) el.addEventListener('click', e => { const b = e.target.closest('a[href^="#site/"]'); if (b && kirli) { e.preventDefault(); eskiYol = b.hash.slice(1); history.pushState(null, '', b.hash); yonlen(); } });
  }

  // ---------- Açılış ----------
  fetch('/api/v1/durum').catch(() => {});       // zip yeni açıldıysa kurulumdan kalan geçici ana sayfayı kaldırır (site_gecici_kaldir)
  (async () => { if (!belirtec) return giris(); try { const { user } = await api('GET', '/me'); if (!user.isAdmin) throw new Error('Bu hesap yönetici değil.'); await basla(); } catch (e) { if (!e.sessiz) { giris(e.message); } } })();
}
