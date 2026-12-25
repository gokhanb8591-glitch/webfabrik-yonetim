/* WebFabrik Yönetim verisi. Şimdilik yalnız bu telefonda durur (yerel mod); veritabanı açılınca aynı işlevler sunucuya bağlanacak.
 * Kayıtlar: apps (uygulamalar), members (üyeler), access (üye + uygulama: deneme ve lisans), log (hareketler), prefs (bildirim tercihleri). */
(function (root) {
  'use strict';
  const KEY = 'wf_yonetim_v1', HOUR = 36e5, DAY = 864e5;
  const PLANS = [['w', tr("haftalik"), 7], ['m', tr("aylik"), 30], ['q', tr("3_aylik"), 91], ['h', tr("6_aylik"), 182], ['y', tr("yillik"), 365]];
  const blank = () => ({ apps: [], members: [], access: [], log: [], prefs: { signup: true, purchase: true, cancel: true, expiring: true }, demo: false });
  let db = blank();
  try { const s = localStorage.getItem(KEY); if (s) db = Object.assign(blank(), JSON.parse(s)); } catch (_) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch (_) { return false; } };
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

  root.wfData = { PLANS, HOUR, DAY, db: () => db, save, app, saveApp, removeApp, member, saveMember, removeMember, block, access, status, startTrial, grant, revoke, counts, expiring, loadDemo, wipe, connected: () => false };
})(window);
