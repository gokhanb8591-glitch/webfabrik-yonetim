/* WebFabrik Yönetim verisi. Uygulamalar, üyeler, deneme ve lisanslar WebFabrik sunucusunda durur (webfabrik.com.tr/api); bu dosya onları çeker,
 * telefonda şifreli bir kopyasını tutar ve değişiklikleri sunucuya yazar. Altyapı bilgileri (hosting, veritabanı şifreleri) sunucuya gönderilmez:
 * yalnız bu telefonda, şifreli durur. Uygulama PIN ile açılır.
 * Kayıtlar: apps, members, access (üye + uygulama: deneme ve lisans), log (hareketler), infra (uygulama kimliği -> altyapı), token + user (oturum). */
(function (root) {
  'use strict';
  const KEY = 'wf_yonetim_v2', HOUR = 36e5, DAY = 864e5;
  const PLANS = [['w', tr("haftalik"), 7], ['m', tr("aylik"), 30], ['q', tr("3_aylik"), 91], ['h', tr("6_aylik"), 182], ['y', tr("yillik"), 365]];
  const blank = () => ({ apps: [], members: [], access: [], log: [], prefs: { signup: true, purchase: true, cancel: true, expiring: true }, infra: {}, token: null, user: null, syncAt: 0 });
  // Kayıtlar telefonda şifreli durur: PIN'den türetilen anahtarla (PBKDF2 + AES-GCM). PIN hiçbir yere yazılmaz; unutulursa kayıtlar açılamaz.
  const OLD = 'wf_yonetim_v1', ITER = 310000, te = new TextEncoder(), td = new TextDecoder();
  let db = blank(), key = null, salt = null, queue = Promise.resolve();
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); }, ub64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const derive = async (pin, s) => crypto.subtle.deriveKey({ name: 'PBKDF2', salt: s, iterations: ITER, hash: 'SHA-256' }, await crypto.subtle.importKey('raw', te.encode(pin), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const stored = () => { try { const o = JSON.parse(localStorage.getItem(KEY)); return o && o.ct ? o : null; } catch (_) { return null; } };
  const hasPin = () => !!stored(), locked = () => !key;
  const write = async () => { const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(JSON.stringify(db)))); localStorage.setItem(KEY, JSON.stringify({ v: 2, salt: b64(salt), iv: b64(iv), ct: b64(ct) })); };
  const save = () => { if (!key) return false; queue = queue.then(write).catch(() => {}); return true; };
  /** PIN doğruysa kayıtları açar. */
  async function unlock(pin) { const s = stored(); if (!s) return false; try { const sl = ub64(s.salt), k = await derive(pin, sl), pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ub64(s.iv) }, k, ub64(s.ct)); db = Object.assign(blank(), JSON.parse(td.decode(pt))); key = k; salt = sl; return true; } catch (_) { return false; } }
  /** İlk PIN'i koyar ya da (kilit açıkken) PIN'i değiştirir. Eski sürümün şifresiz kaydı varsa içeri alır ve siler. */
  async function setPin(pin) {
    if (hasPin() && !key) throw new Error('locked');
    if (!hasPin()) { try { const s = localStorage.getItem(OLD); if (s) db = Object.assign(blank(), JSON.parse(s)); } catch (_) {} }
    await queue; salt = crypto.getRandomValues(new Uint8Array(16)); key = await derive(pin, salt); await write(); localStorage.removeItem(OLD);
  }
  async function lock() { await queue; key = null; salt = null; db = blank(); }
  /** Yedek: telefondaki şifreli kaydın aynısı. Açmak için yedeğin alındığı andaki PIN gerekir. */
  async function exportBackup() { await queue; const s = stored(); if (!s) return null; localStorage.setItem('wf_son_yedek', String(Date.now())); return JSON.stringify({ app: 'webfabrik-yonetim', at: Date.now(), v: s.v, salt: s.salt, iv: s.iv, ct: s.ct }); }
  /** Yedeği bu telefondaki kaydın yerine koyar ve kilitler; ardından yedeğin PIN'i ile açılır. */
  async function importBackup(text) { let o; try { o = JSON.parse(text); } catch (_) { o = null; } if (!o || o.app !== 'webfabrik-yonetim' || !o.salt || !o.iv || !o.ct) throw new Error('bad'); await queue; localStorage.setItem(KEY, JSON.stringify({ v: o.v || 2, salt: o.salt, iv: o.iv, ct: o.ct })); localStorage.removeItem(OLD); key = null; salt = null; db = blank(); }
  const lastBackup = () => +localStorage.getItem('wf_son_yedek') || 0;
  /** PIN unutulunca: her şey silinir. */
  function forget() { localStorage.removeItem(KEY); localStorage.removeItem(OLD); key = null; salt = null; db = blank(); }
  // ---------- Sunucu ----------
  const BASE = () => (root.WF_API || 'https://webfabrik.com.tr/api') + '/v1';
  let online = true;
  const device = () => { let d = localStorage.getItem('wf_cihaz'); if (!d) { d = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem('wf_cihaz', d); } return { id: d, name: 'WebFabrik Yönetim' }; };
  /** Sunucuya istek. Hata olursa Error fırlatır: e.net (ulaşılamadı), e.status, e.code. Oturum düşmüşse (401) telefondaki oturum da kapanır. */
  async function api(method, path, body) {
    let r, j = null; const h = { 'Content-Type': 'application/json' }, sent = db.token; if (sent) { h.Authorization = 'Bearer ' + sent; h['X-WF-Token'] = sent; }
    try { r = await fetch(BASE() + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }); } catch (_) { online = false; const e = new Error(tr("sunucuya_ulasilamadi")); e.net = true; throw e; }
    try { j = await r.json(); } catch (_) {}
    online = true;
    if (!r.ok || !j || !j.ok) { const e = new Error(j && j.hata && j.hata.mesaj ? j.hata.mesaj : tr("sunucu_hatasi", r.status)); e.status = r.status; e.code = j && j.hata && j.hata.kod; if (r.status === 401 && sent && db.token === sent) { db.token = null; db.user = null; save(); } throw e; }
    return j;
  }
  // ---------- Oturum ----------
  const user = () => db.user, signedIn = () => !!(db.token && db.user), isAdmin = () => signedIn() && !!db.user.emailVerified && !!db.user.isAdmin;
  const enter = j => { db.token = j.token; db.user = j.user; save(); return j.user; };
  const login = async (email, password) => enter(await api('POST', '/auth/login', { email, password, app: 'yonetim', device: device() }));
  const register = async (name, email, password) => enter(await api('POST', '/auth/register', { name, email, password, app: 'yonetim', device: device() }));
  const verify = async code => { db.user = (await api('POST', '/auth/verify', { code })).user; save(); return db.user; };
  const me = async () => { db.user = (await api('GET', '/me')).user; save(); return db.user; };
  const resend = () => api('POST', '/auth/verify/resend');
  const forgot = email => api('POST', '/auth/forgot', { email });
  const reset = (email, code, password) => api('POST', '/auth/reset', { email, code, password });
  /** Çıkış: sunucudaki oturum kapanır, telefondaki üye kopyası silinir. Altyapı bilgileri kalır. */
  async function logout() { try { if (db.token) await api('POST', '/auth/logout'); } catch (_) {} db.token = null; db.user = null; db.members = []; db.access = []; db.log = []; save(); }

  // ---------- Eşitleme ----------
  const slugify = s => { const m = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u' }; let t = String(s).toLocaleLowerCase('tr').replace(/[çğıöşü]/g, c => m[c]).normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 38).replace(/-+$/, ''); if (!/^[a-z]/.test(t)) t = 'u-' + t; return t.length < 2 ? 'uygulama' : t.slice(0, 39); };
  const prices = o => { const r = {}; for (const q of PLANS) if (o && o[q[0]] > 0) r[q[0]] = +o[q[0]]; return r; };
  const fromApp = a => ({ id: String(a.id), slug: a.slug, name: a.name, pkg: a.pkg || '', playUrl: a.playUrl || '', iosUrl: a.iosUrl || '', trialHours: a.trialHours, prices: prices(a.prices), maxDevices: a.maxDevices, minVersion: a.minVersion, createdAt: a.createdAt, infra: db.infra[String(a.id)] });
  const toApp = a => ({ name: a.name, pkg: a.pkg || '', playUrl: a.playUrl || '', iosUrl: a.iosUrl || '', trialHours: a.trialHours || 24, prices: prices(a.prices), maxDevices: a.maxDevices == null ? 2 : a.maxDevices, minVersion: a.minVersion || 0 });
  const fromAccess = (memberId, x) => ({ memberId, appId: String(x.appId), trialEnd: x.trialEnd || null, licEnd: x.licEnd || null, plan: x.plan || null, source: x.source || null });
  const planName = code => { const q = PLANS.find(x => x[0] === code); return q ? q[1] : (code === 'custom' ? tr("ozel_sure") : ''); };
  /** Eski sürümde telefona elle girilmiş uygulamalar sunucuya taşınır; altyapı bilgileri telefonda kalır. Aynı paket adı ya da ad sunucuda varsa ona bağlanır. */
  async function migrate(list) {
    for (const o of db.apps.filter(a => !a.slug)) {
      let s = list.find(a => (o.pkg && a.pkg === o.pkg) || a.name === o.name);
      if (!s) { let slug = slugify(o.name), n = 2; while (list.some(a => a.slug === slug)) slug = slugify(o.name).slice(0, 35) + '-' + n++; s = (await api('POST', '/admin/apps', Object.assign({ slug }, toApp(o)))).app; list.push(s); }
      if (o.infra && !db.infra[String(s.id)]) db.infra[String(s.id)] = o.infra;
      o.slug = s.slug; save();
    }
  }
  /** Sunucudaki uygulamaları, üyeleri ve hareketleri çeker; telefondaki şifreli kopyayı yeniler. */
  async function sync() {
    const [a, m, e] = await Promise.all([api('GET', '/admin/apps'), api('GET', '/admin/members'), api('GET', '/admin/events')]);
    await migrate(a.apps);
    db.apps = a.apps.map(fromApp); db.members = []; db.access = [];
    for (const u of m.members) { const mid = String(u.id); db.members.push({ id: mid, name: u.name || u.email, email: u.email, phone: u.phone || '', club: u.club || '', city: u.city || '', role: u.role || '', blocked: !!u.blocked, createdAt: u.createdAt, emailVerified: !!u.emailVerified, isAdmin: !!u.isAdmin }); for (const x of (u.access || [])) db.access.push(fromAccess(mid, x)); }
    db.log = e.events.map(l => ({ at: l.at, type: l.type, label: l.text, memberId: l.memberId == null ? null : String(l.memberId), member: l.member, app: l.app, text: planName(l.note) }));
    for (const k of Object.keys(db.infra)) if (!db.apps.some(x => x.id === k)) delete db.infra[k];
    db.demo = false; db.syncAt = Date.now(); save();
  }

  // ---------- Uygulamalar ----------
  const app = i => db.apps.find(a => a.id === i) || null;
  /** Uygulamayı sunucuya yazar (yeni ya da düzenleme). Yeni uygulamanın kısa adı addan türetilir. */
  async function saveApp(o) {
    let r;
    if (o.id) r = (await api('PUT', '/admin/apps/' + o.id, toApp(Object.assign({}, app(o.id), o)))).app;
    else { let slug = slugify(o.name), n = 2; while (db.apps.some(a => a.slug === slug)) slug = slugify(o.name).slice(0, 35) + '-' + n++; r = (await api('POST', '/admin/apps', Object.assign({ slug }, toApp(o)))).app; }
    const a = fromApp(r), i = db.apps.findIndex(x => x.id === a.id); if (i < 0) db.apps.push(a); else db.apps[i] = a; save(); return a;
  }
  /** Altyapı bilgileri: yalnız bu telefonda, şifreli. */
  function saveInfra(i, infra) { db.infra[i] = infra; const a = app(i); if (a) a.infra = infra; save(); }
  async function removeApp(i) { await api('DELETE', '/admin/apps/' + i); db.apps = db.apps.filter(a => a.id !== i); db.access = db.access.filter(x => x.appId !== i); delete db.infra[i]; save(); }

  // ---------- Üyeler ----------
  const member = i => db.members.find(m => m.id === i) || null;
  async function removeMember(i) { await api('DELETE', '/admin/members/' + i); db.members = db.members.filter(m => m.id !== i); db.access = db.access.filter(x => x.memberId !== i); save(); }
  async function block(i, on) { await api('POST', '/admin/members/' + i + '/block', { on: !!on }); member(i).blocked = !!on; save(); }

  // ---------- Deneme ve lisans ----------
  const access = (memberId, appId) => db.access.find(x => x.memberId === memberId && x.appId === appId) || null;
  const put = (memberId, appId, v) => { const x = fromAccess(memberId, Object.assign({ appId }, v)), i = db.access.findIndex(y => y.memberId === memberId && y.appId === appId); if (i < 0) db.access.push(x); else db.access[i] = x; save(); return x; };
  /** Durum: blocked, licensed, trial, expired, none. */
  function status(memberId, appId, now) {
    now = now || Date.now(); const m = member(memberId), x = access(memberId, appId);
    if (m && m.blocked) return 'blocked'; if (!x) return 'none';
    if (x.licEnd && x.licEnd > now) return 'licensed'; if (x.trialEnd && x.trialEnd > now) return 'trial';
    return x.licEnd || x.trialEnd ? 'expired' : 'none';
  }
  const act = async (memberId, appId, what, extra) => put(memberId, appId, (await api('POST', '/admin/members/' + memberId + '/' + what, Object.assign({ appId: +appId }, extra))).access);
  const startTrial = (memberId, appId) => act(memberId, appId, 'trial');
  /** Lisans açar ya da uzatır. Süren lisans varsa bitişine eklenir. until verilirse bitiş o tarih olur. */
  const grant = (memberId, appId, planId, until) => act(memberId, appId, 'grant', until ? { until } : { plan: planId });
  const revoke = (memberId, appId) => act(memberId, appId, 'revoke');

  // ---------- Özet ----------
  function counts(appId) {
    const c = { licensed: 0, trial: 0, expired: 0, blocked: 0, none: 0 }, apps = appId ? [appId] : db.apps.map(a => a.id);
    for (const m of db.members) { let best = 'none'; const rank = { blocked: 5, licensed: 4, trial: 3, expired: 2, none: 1 }; for (const a of apps) { const s = status(m.id, a); if (rank[s] > rank[best]) best = s; } c[best]++; }
    return c;
  }
  const expiring = days => db.access.filter(x => x.licEnd && x.licEnd > Date.now() && x.licEnd - Date.now() < days * DAY && member(x.memberId) && app(x.appId)).sort((a, b) => a.licEnd - b.licEnd);

  root.wfData = { PLANS, HOUR, DAY, db: () => db, save, app, saveApp, saveInfra, removeApp, member, removeMember, block, access, status, startTrial, grant, revoke, counts, expiring, sync, login, register, verify, me, resend, forgot, reset, logout, user, signedIn, isAdmin, online: () => online, connected: isAdmin, hasPin, locked, unlock, setPin, lock, forget, exportBackup, importBackup, lastBackup, flush: () => queue };
})(window);
