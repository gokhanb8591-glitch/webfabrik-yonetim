/* Oyuncunun ödev sayfası: adını seçer, hareketi 3D izler, soruda durur ve yanıtlar. Üyelik istemez.
 * Bu telefonda yalnız seçilen oyuncu ve rastgele bir telefon anahtarı saklanır. Doğru yanıt sunucudan ancak yanıt verildikten sonra gelir. */
(() => {
  'use strict';
  const M = {
    eksik: 'Bu bağlantı eksik ya da hatalı. Hocanın gönderdiği bağlantıya yeniden dokun.', baglanti: 'İnternet bağlantısı yok. Bağlanınca yeniden dene.', acilamadi: 'Sayfa açılamadı. Biraz sonra yeniden dene.', yeniden: 'Yeniden dene',
    kimsin: 'Sen kimsin?', kimsinNot: 'Adına dokun. Bu telefon seni hatırlar.', degis: 'Değiştir', yok: 'Şu an bekleyen ödevin yok. Hocan yenisini gönderince burada görünür.', odevler: 'Ödevlerin',
    soru: n => `${n} soru`, izlendi: 'İzledin', bitti: (n, k) => `Bitirdin: ${n} sorudan ${k} doğru`, baskaBitti: 'Başka bir telefondan bitirildi', sonGun: g => `Son gün ${g}`, doldu: 'Süresi doldu, yalnız izleyebilirsin',
    basla: 'Başla', devam: 'Devam et', izle: 'İzle', yenidenIzle: 'Yeniden izle', goz: 'Oyuncunun gözünden', geri: 'Ödevlere dön', yanitlar: 'Yanıtların', dogru: 'Doğru', baska: 'Başka telefondan yanıtlandı', yer: 'Doğru yer sahada gösterildi', dogrusu: x => `Doğrusu: ${x}`,
    izleNot: 'Hareketi sonuna kadar izle.', soruNot: 'Hareket durunca yanıtını ver. İlk yanıtın geçerlidir.', hoca: 'Hoca',
    bilAc: 'Yeni ödev gelince haber verelim mi?', bilDugme: 'Bildirimleri aç', bilAcik: 'Bildirimler açık. Yeni ödev gelince bu telefon haber verir.', bilKapat: 'Kapat', bilRed: 'Bildirime izin verilmedi. Telefonunun ayarlarından bu site için bildirimi açabilirsin.', bilOlmadi: 'Bildirim açılamadı. Sonra yeniden dene.',
    iphone: 'iPhone’da bildirim almak için bu sayfayı ana ekrana ekle: Paylaş düğmesine, sonra “Ana Ekrana Ekle”ye dokun ve sayfayı oradan aç.',
    kvBaslik: 'Bilgilerin nasıl kullanılıyor?', kv: (kulup, gun) => `Bu sayfa ${kulup} hocasının verdiği taktik ödevleri içindir. Yalnız kısa adın, ödevi izleyip izlemediğin ve soru yanıtların tutulur; bunları hocan görür. Telefon numarası, e-posta, konum ya da fotoğraf istenmez, reklam gösterilmez. Her ödev ${gun} gün sonra kendiliğinden silinir. 18 yaşından küçüksen bu sayfayı velinle birlikte kullan. Bilgilerinin silinmesini hocandan isteyebilirsin.`,
  };
  const app = document.getElementById('izle'), T = window.bttCore, SH = window.bttShow, esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const g = new URLSearchParams(location.search).get('g') || '', K = 'btt_izle_', mem = {}, get = k => { try { return localStorage.getItem(K + k); } catch (_) { return mem[k] || null; } }, set = (k, v) => { mem[k] = v; try { localStorage.setItem(K + k, v); } catch (_) {} };
  let d = get('telefon'); if (!/^[a-f0-9]{32}$/.test(d || '')) { d = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''); set('telefon', d); }
  let D = null, me = get('ben_' + g) || '', SHOW = null, cur = null; const boards = new Map();
  const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>', PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>';

  async function api(path, body) {
    let r, j; try { r = await fetch('/api/btt/v1/watch' + path, { method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ g, d, p: me || undefined, ...body }) }); } catch (_) { throw Object.assign(new Error(M.baglanti), { net: true }); }
    try { j = await r.json(); } catch (_) { throw new Error(M.acilamadi); }
    if (!r.ok || !j.ok) throw Object.assign(new Error((j.hata && j.hata.mesaj) || M.acilamadi), { status: r.status }); return j;
  }
  let ht; function say(m) { let e = document.querySelector('.hat'); if (!e) { e = document.createElement('div'); e.className = 'hat'; e.setAttribute('role', 'status'); document.body.append(e); } e.textContent = m; clearTimeout(ht); ht = setTimeout(() => e.remove(), 5000); }
  function msg(t, again) { app.innerHTML = `<div class="iz m"><b>Taktik ödevi</b><p>${esc(t)}</p>${again ? `<button type="button" class="btn" data-r>${M.yeniden}</button>` : ''}</div>`; const b = app.querySelector('[data-r]'); if (b) b.onclick = open; }
  const day = t => new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' });
  const head = (t, s) => `<header>${D.logo ? `<img src="${esc(D.logo)}" alt="" width="52" height="52">` : ''}<div><h1>${esc(t)}</h1><p>${esc(s)}</p></div></header>`;
  const kv = () => `<details class="kv"><summary>${M.kvBaslik}</summary>${esc(M.kv(D.club || D.group, D.days))}</details>`;
  const page = (cls, html) => { app.innerHTML = `<div class="iz ${cls}">${html}</div>`; };
  const done = t => t.quiz.filter(q => t.answers[q.id]).length, right = t => t.quiz.filter(q => t.answers[q.id] && t.answers[q.id].ok).length, mine = t => t.quiz.every(q => !(t.answers[q.id] || {}).other), fin = t => (t.quiz.length ? done(t) === t.quiz.length : t.watched);

  async function open() {
    if (!/^[a-f0-9]{32}$/.test(g)) return msg(M.eksik);
    try { D = await api('', {}); } catch (e) { return msg(e.message, e.status !== 404); }
    if (!D.me) me = '';
    T.setClub({ name: D.club, c1: D.color, c2: null }); SH.setLogo(D.logo); document.title = 'Taktik ödevi' + (D.club ? ' · ' + D.club : '');
    try { const c = await caches.open('btt-izle'); await c.put('/izle/son', new Response('/izle/?g=' + g)); } catch (_) {}
    me ? home() : who(); if (me && D.pushOn) push(true);
  }
  function who() {
    cur = null; page('', head(M.kimsin, [D.club, D.group].filter(Boolean).join(' · ')) + `<p class="note">${M.kimsinNot}</p><div class="kim">${D.people.map((p, i) => `<button type="button" data-w="${i}">${esc(p.name)}</button>`).join('')}</div>` + kv());
    app.querySelectorAll('[data-w]').forEach(b => { b.onclick = () => { me = D.people[+b.dataset.w].id; set('ben_' + g, me); open(); }; });
  }
  function home() {
    cur = null; const p = D.people.find(x => x.id === me), l = D.tasks.slice().sort((a, b) => fin(a) - fin(b) || b.id - a.id);
    page('', head(M.odevler, [D.club, D.group, D.coach].filter(Boolean).join(' · ')) + `<div class="ben"><b>${esc(p ? p.name : '')}</b><button type="button" class="ch" data-dg>${M.degis}</button></div>` +
      (l.map(t => { const f = fin(t); return `<button type="button" class="od" data-o="${t.id}"><i class="${f ? 'ok' : ''}">${f ? TICK : PLAY}</i><span><b>${esc(t.name)}</b><small>${esc(f ? t.quiz.length ? mine(t) ? M.bitti(t.quiz.length, right(t)) : M.baskaBitti : M.izlendi : [t.quiz.length ? M.soru(t.quiz.length) : '', t.late ? M.doldu : t.due ? M.sonGun(day(t.due)) : ''].filter(Boolean).join(' · ') || M.izleNot)}</small></span></button>`; }).join('') || `<p class="note">${M.yok}</p>`) + bell() + kv());
    app.querySelector('[data-dg]').onclick = who; app.querySelectorAll('[data-o]').forEach(b => { b.onclick = () => task(D.tasks.find(t => t.id === +b.dataset.o)); }); bellOn();
  }
  async function task(t) {
    cur = t; let b = boards.get(t.id); if (!b) { try { b = (await api('/' + t.id, { action: 'open' })).board; } catch (e) { say(e.message); if (e.status === 404) open(); return; } b = T.normalize(T.clean(b)); boards.set(t.id, b); } if (cur !== t) return;
    const n = t.quiz.length, k = done(t), all = k === n, photo = b.pitch && b.pitch.type === 'photo';
    page('dz', head(t.name, [D.coach, D.group].filter(Boolean).join(' · ')) + (t.note ? `<p class="gl">${esc(t.note)}</p>` : '') + `<canvas role="img" aria-label="${esc(t.name)}"></canvas><p class="note">${esc([t.late && !all ? M.doldu : n ? all ? mine(t) ? M.bitti(n, right(t)) : M.baskaBitti : M.soruNot.replace(/\.$/, '') : t.watched ? M.izlendi : M.izleNot.replace(/\.$/, ''), !t.late && t.due && !all ? M.sonGun(day(t.due)) : ''].filter(Boolean).join('. '))}</p><div class="dzb"><button type="button" class="btn" data-go>${n && !all && !t.late ? k ? M.devam : M.basla : t.watched ? M.yenidenIzle : M.izle}</button>${(!n || all || t.late) && !photo ? `<button type="button" class="btn g" data-eye>${M.goz}</button>` : ''}</div>` +
      (n && k ? `<h2>${M.yanitlar}</h2><ol class="ans">${t.quiz.map(q => { const a = t.answers[q.id]; return a ? `<li><i class="${a.other ? '' : a.ok ? 'ok' : 'no'}" aria-hidden="true">${a.other ? '·' : a.ok ? '✓' : '✕'}</i><span><b>${esc(q.q)}</b><small>${esc(a.other ? M.baska : a.ok ? M.dogru : q.t === 'spot' ? M.yer : M.dogrusu(q.o[a.a]))}</small></span></li>` : ''; }).join('')}</ol>` : '') + `<div class="dzb"><button type="button" class="btn g" data-bk>${M.geri}</button></div>`);
    const cv = app.querySelector('canvas'), doc = { ...T.cover(b), quiet: true }, draw = () => { const w = cv.clientWidth, h = Math.round(Math.min(w * 1.2, innerHeight * .5)); if (!w) return; cv.style.height = h + 'px'; const z = Math.min(2, devicePixelRatio || 1); cv.width = w * z; cv.height = h * z; const c = cv.getContext('2d'); c.scale(z, z); T.render(c, SH.fitOrient(doc, w, h), w, h); }; draw(); SH.logo.then(draw);
    app.querySelector('[data-go]').onclick = cv.onclick = () => start(t, b); app.querySelector('[data-bk]').onclick = home; const ey = app.querySelector('[data-eye]'); if (ey) ey.onclick = () => show(t, b, { d3: true, ego: true });
  }
  function show(t, b, o) {
    history.pushState({ s: 1 }, ''); SHOW = SH.show([{ id: 't' + t.id, name: t.name, coach: D.coach, sub: D.coach, load: () => Promise.resolve(T.clone(b)) }], { ...o, onClose: () => { SHOW = null; task(t); if (history.state && history.state.s) history.back(); } });
  }
  function start(t, b) {
    const seen = () => { t.watched = true; return api('/' + t.id, { action: 'watched' }).catch(e => { t.watched = false; say(e.message); }); };
    show(t, b, { d3: !(b.pitch && b.pitch.type === 'photo'), quiz: { qs: t.late ? [] : t.quiz, ans: { ...t.answers }, answer: async (q, v) => { const a = (await api('/' + t.id, { action: 'answer', q: q.id, v })).answers; t.answers = { ...t.answers, ...a }; return a[q.id]; }, end: () => { seen().then(() => { if (SHOW) SHOW.close(); }); } } });
  }
  addEventListener('popstate', () => { if (SHOW) SHOW.close(); });

  // ---------- Bildirim ----------
  const can = () => !!D.push && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window, apple = () => /iPhone|iPad/.test(navigator.userAgent) && !(navigator.standalone || matchMedia('(display-mode: standalone)').matches);
  const bell = () => (!D.push ? '' : !can() ? (apple() ? `<div class="bil"><p>${M.iphone}</p></div>` : '') : D.pushOn ? `<div class="bil"><p>${M.bilAcik}</p><button type="button" class="ch" data-bk0>${M.bilKapat}</button></div>` : `<div class="bil"><p>${M.bilAc}</p><button type="button" class="btn" data-ba>${M.bilDugme}</button></div>`);
  function bellOn() { const a = app.querySelector('[data-ba]'), k = app.querySelector('[data-bk0]'); if (a) a.onclick = async () => { a.disabled = true; if (await push()) home(); else a.disabled = false; }; if (k) k.onclick = async () => { k.disabled = true; try { await api('/push', { sub: null }); D.pushOn = false; home(); } catch (e) { say(e.message); k.disabled = false; } }; }
  /** quiet: daha önce açılmış; adres değiştiyse sessizce yenilenir. */
  async function push(quiet) {
    if (!can()) return false;
    try {
      if (quiet ? Notification.permission !== 'granted' : (await Notification.requestPermission()) !== 'granted') { if (!quiet) say(M.bilRed); return false; }
      const r = await navigator.serviceWorker.register('/izle/bildirim.js', { scope: '/izle/' }); await navigator.serviceWorker.ready; const key = Uint8Array.from(atob(D.push.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), o = { userVisibleOnly: true, applicationServerKey: key };
      let s = await r.pushManager.getSubscription(); if (s && s.options && s.options.applicationServerKey && String(new Uint8Array(s.options.applicationServerKey)) !== String(key)) { await s.unsubscribe(); s = null; } if (!s) s = await r.pushManager.subscribe(o);
      if (quiet && get('adres_' + me) === s.endpoint) return true; await api('/push', { sub: s.endpoint }); set('adres_' + me, s.endpoint); D.pushOn = true; return true;
    } catch (_) { if (!quiet) say(M.bilOlmadi); return false; }
  }
  open();
})();
