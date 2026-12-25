/* WebFabrik Yönetim verisi. Şimdilik yalnız bu telefonda durur (yerel mod); veritabanı açılınca aynı işlevler sunucuya bağlanacak.
 * Kayıtlar şifreli saklanır ve uygulama PIN ile açılır.
 * Kayıtlar: apps (uygulamalar), members (üyeler), access (üye + uygulama: deneme ve lisans), log (hareketler), prefs (bildirim tercihleri). */
(function (root) {
  'use strict';
  const KEY = 'wf_yonetim_v2', HOUR = 36e5, DAY = 864e5;
  const PLANS = [['w', tr("haftalik"), 7], ['m', tr("aylik"), 30], ['q', tr("3_aylik"), 91], ['h', tr("6_aylik"), 182], ['y', tr("yillik"), 365]];
  const blank = () => ({ apps: [], members: [], access: [], log: [], prefs: { signup: true, purchase: true, cancel: true, expiring: true }, demo: false });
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
  const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const note = (type, memberId, appId, text) => { db.log.unshift({ at: Date.now(), type, memberId, appId, text }); db.log.length = Math.min(db.log.length, 300); };

  // ---------- Uygulamalar ----------
  const app = i => db.apps.find(a => a.id === i) || null;
  function saveApp(a) {
    if (a.id) Object.assign(app(a.id), a); else { a.id = id(); a.createdAt = Date.now(); db.apps.push(a); }
    save(); return a;
  }
  function removeApp(i) { db.apps = db.apps.filter(a => a.id !== i); db.access = db.access.filter(x => x.appId !== i); save(); }

  // ---------- Üyeler ----------
  const member = i => db.members.find(m => m.id === i) || null;
  function saveMember(m) {
    if (m.id) Object.assign(member(m.id), m); else { m.id = id(); m.createdAt = Date.now(); m.blocked = false; db.members.push(m); }
    save(); return m;
  }
  function removeMember(i) { db.members = db.members.filter(m => m.id !== i); db.access = db.access.filter(x => x.memberId !== i); save(); }
  function block(i, on) { const m = member(i); m.blocked = !!on; note(on ? 'block' : 'unblock', i, null, ''); save(); }

  // ---------- Deneme ve lisans ----------
  const access = (memberId, appId) => db.access.find(x => x.memberId === memberId && x.appId === appId) || null;
  const ensure = (memberId, appId) => { let x = access(memberId, appId); if (!x) { x = { memberId, appId, trialEnd: null, licEnd: null, plan: null, source: null }; db.access.push(x); } return x; };
  /** Durum: blocked, licensed, trial, expired, none. */
  function status(memberId, appId, now) {
    now = now || Date.now(); const m = member(memberId), x = access(memberId, appId);
    if (m && m.blocked) return 'blocked'; if (!x) return 'none';
    if (x.licEnd && x.licEnd > now) return 'licensed'; if (x.trialEnd && x.trialEnd > now) return 'trial';
    return x.licEnd || x.trialEnd ? 'expired' : 'none';
  }
  function startTrial(memberId, appId) { const a = app(appId), x = ensure(memberId, appId); x.trialEnd = Date.now() + (a.trialHours || 24) * HOUR; note('trial', memberId, appId, ''); save(); return x; }
  /** Lisans açar ya da uzatır. Süren lisans varsa bitişine eklenir. until verilirse bitiş o tarih olur. */
  function grant(memberId, appId, planId, until) {
    const x = ensure(memberId, appId), now = Date.now(), p = PLANS.find(q => q[0] === planId), from = x.licEnd && x.licEnd > now ? x.licEnd : now, was = x.licEnd && x.licEnd > now;
    x.licEnd = until || from + p[2] * DAY; x.plan = until ? 'custom' : planId; x.source = 'manual'; note(was ? 'extend' : 'grant', memberId, appId, until ? '' : p[1]); save(); return x;
  }
  function revoke(memberId, appId) { const x = access(memberId, appId); if (!x) return; x.licEnd = Date.now() - 1; note('revoke', memberId, appId, ''); save(); }

  // ---------- Özet ----------
  function counts(appId) {
    const c = { licensed: 0, trial: 0, expired: 0, blocked: 0, none: 0 }, apps = appId ? [appId] : db.apps.map(a => a.id);
    for (const m of db.members) { let best = 'none'; const rank = { blocked: 5, licensed: 4, trial: 3, expired: 2, none: 1 }; for (const a of apps) { const s = status(m.id, a); if (rank[s] > rank[best]) best = s; } c[best]++; }
    return c;
  }
  const expiring = days => db.access.filter(x => x.licEnd && x.licEnd > Date.now() && x.licEnd - Date.now() < days * DAY && member(x.memberId) && app(x.appId)).sort((a, b) => a.licEnd - b.licEnd);

  // ---------- Örnek veri ----------
  function loadDemo() {
    const now = Date.now(), a1 = db.apps.find(a => a.pkg === 'com.buluttaktik.tahtam') || saveApp({ name: tr("bulut_taktik_tahtam"), pkg: 'com.buluttaktik.tahtam', playUrl: '', iosUrl: '', trialHours: 24, prices: { w: 129, m: 299, q: 749, h: 1349, y: 2249 } });
    const rows = [[tr("ornek_uye_1"), 'ornek1@example.com', tr("ornek_spor_kulubu"), tr("izmir"), tr("antrenor"), 'licensed'], [tr("ornek_uye_2"), 'ornek2@example.com', tr("deneme_genclik"), tr("ankara"), tr("antrenor"), 'trial'], [tr("ornek_uye_3"), 'ornek3@example.com', tr("sahil_spor"), tr("antalya"), tr("kulup_yoneticisi"), 'expired'], [tr("ornek_uye_4"), 'ornek4@example.com', tr("tepe_spor"), tr("bursa"), tr("antrenor"), 'soon']];
    for (const r of rows) {
      const m = saveMember({ name: r[0], email: r[1], phone: '', club: r[2], city: r[3], role: r[4] }), x = ensure(m.id, a1.id);
      if (r[5] === 'licensed') { x.licEnd = now + 200 * DAY; x.plan = 'y'; x.source = 'play'; } if (r[5] === 'trial') x.trialEnd = now + 9 * HOUR; if (r[5] === 'expired') x.trialEnd = now - 3 * DAY; if (r[5] === 'soon') { x.licEnd = now + 4 * DAY; x.plan = 'm'; x.source = 'play'; }
      note(r[5] === 'trial' || r[5] === 'expired' ? 'trial' : 'grant', m.id, a1.id, '');
    }
    db.demo = true; save();
  }
  function wipe() { db = blank(); save(); }

  root.wfData = { PLANS, HOUR, DAY, db: () => db, save, app, saveApp, removeApp, member, saveMember, removeMember, block, access, status, startTrial, grant, revoke, counts, expiring, loadDemo, wipe, connected: () => false, hasPin, locked, unlock, setPin, lock, forget, exportBackup, importBackup, lastBackup, flush: () => queue };
})(window);
