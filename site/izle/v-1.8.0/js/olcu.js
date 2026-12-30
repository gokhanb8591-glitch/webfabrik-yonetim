/* Taktik çizgileri: pas menzili, boş alan, ofsayt çizgisi ve mesafe. Hepsi oyuncuların o anki yerinden hesaplanır; oynarken kendiliğinden yenilenir.
 * Düz tahtada, 3D zeminde, sunumda, videoda aynı çizim kullanılır (taktik-core.js katmanları çağırır).
 * doc.show.pas: menzil (metre, 0 kapalı), doc.show.open: boş alan, doc.show.off: ofsayt çizgisi. Mesafe ise "dist" çizimidir; ucu oyuncuya bağlanabilir. */
(root => {
  'use strict';
  const T = root.bttCore || require('./core.js'), { toV, fromV, clamp } = T, gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  // Yaklaşık değerler: koşu 6 m/sn, tepki 0,3 sn, yerden pas 13 m/sn. Çocukla yetişkin arasında oran değiştiği için sonuç kural değil, yol göstericidir.
  const RUN = 6, REACT = .3, BALL = 13, real = doc => ['foot', 'futsal', 'blank'].includes(T.PITCH[doc.pitch.type].world);
  const players = (doc, t) => doc.items.filter(i => i.t === 'p' && (!t || i.team === t)), metre = v => (v < 10 ? (Math.round(v * 10) / 10).toFixed(1) : String(Math.round(v))).replace('.', ',') + ' m';
  /** Topu ayağında tutan oyuncu. Top havadaysa ya da yoksa null. */
  function carrier(doc) {
    let best = null, d = Math.max(2.2, T.radius(doc) * 1.9); for (const b of doc.items) if (b.t === 'e' && b.k === 'ball') for (const p of players(doc)) { const g = gap(p, b); if (g < d) { d = g; best = p; } } return best;
  }
  /** Bir pasın durumu: rakip topa yetişir mi. s: rakibin geç kaldığı süre (sn), en dar yerde. */
  function lane(a, b, foes) {
    const L = gap(a, b) || .01, ux = (b.x - a.x) / L, uy = (b.y - a.y) / L; let s = 9; for (const f of foes) { const px = f.x - a.x, py = f.y - a.y, k = clamp(px * ux + py * uy, 0, L); if (k < 1 && px * ux + py * uy < 0) continue; const h = Math.hypot(px - ux * k, py - uy * k); s = Math.min(s, REACT + Math.max(0, h - .7) / RUN - k / BALL); } return { d: L, s, k: s > .35 ? 'ok' : s > 0 ? 'zor' : 'yok' };
  }
  /** Pas seçenekleri: [{ p, d, k }] k: ok (açık), zor (riskli), yok (kapalı), uzak (menzil dışı). */
  function passes(doc, from, range) { const foes = players(doc, from.team === 'a' ? 'b' : 'a'); return players(doc, from.team).filter(p => p !== from && p.id !== from.id).map(p => { const l = lane(from, p, foes); return { p, d: l.d, k: l.d > range ? 'uzak' : l.k }; }); }
  /** Ofsayt çizgisi: sondan ikinci savunmacı, top ya da orta çizgi; hangisi kaleye yakınsa. dir: hücum yönü. */
  function offside(doc) {
    if (T.PITCH[doc.pitch.type].world !== 'foot') return null; const c = carrier(doc), att = c ? c.team : 'a', def = att === 'a' ? 'b' : 'a', D = players(doc, def), A = players(doc, att); if (!D.length) return null;
    const mean = l => l.reduce((s, p) => s + p.x, 0) / l.length, gk = D.find(p => p.gk), own = A.find(p => p.gk); let dir = gk ? (gk.x > 52.5 ? 1 : -1) : own ? (own.x < 52.5 ? 1 : -1) : att === 'a' ? 1 : -1; if (!gk && !own && T.area(doc)[2] > 60 && A.length) dir = mean(D) >= mean(A) ? 1 : -1;
    const xs = D.map(p => p.x * dir).sort((a, b) => b - a), sec = gk ? xs[1] : xs[0], b = doc.items.filter(i => i.t === 'e' && i.k === 'ball').map(i => i.x * dir), X = Math.max(sec ?? -1e9, b.length ? Math.max(...b) : -1e9, 52.5 * dir);
    return { x: X * dir, dir, att, out: A.filter(p => !p.gk && p.id !== (c && c.id) && p.x * dir > X + .3) };
  }
  const tag = (g, x, y, t, px, bg, ink = '#fff') => { g.font = `800 ${px}px ${T.FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(t).width + px * .9, h = px * 1.5; g.fillStyle = bg; g.beginPath(); g.roundRect ? g.roundRect(x - w / 2, y - h / 2, w, h, h / 2) : g.rect(x - w / 2, y - h / 2, w, h); g.fill(); g.fillStyle = ink; g.fillText(t, x, y + px * .06); };
  const PX = (doc, w) => clamp(T.radius(doc) * w.s * .85, 9, 44), COL = { ok: '#7CF29A', zor: '#FFD43B', yok: '#FF6B5E', uzak: 'rgba(255,255,255,.5)' };

  let grid = null;
  /** Boş alan: her noktaya hangi takım önce yetişir. Turkuaz bizim, turuncu rakibin; renk koyuldukça alan rahattır. */
  function space(g, doc, w) {
    const A = players(doc, 'a'), B = players(doc, 'b'); if (!A.length || !B.length || !root.document) return; const [cx, cy, cw, ch] = w.crop, p = toV(w, cx, cy), q = toV(w, cx + cw, cy + ch), x0 = Math.min(p[0], q[0]), y0 = Math.min(p[1], q[1]), W = Math.abs(p[0] - q[0]), H = Math.abs(p[1] - q[1]), k = 72 / Math.max(W, H), n = Math.max(2, Math.round(W * k)), m = Math.max(2, Math.round(H * k));
    grid = grid || document.createElement('canvas'); grid.width = n; grid.height = m; const c = grid.getContext('2d'), im = c.createImageData(n, m), d = im.data, near = (l, x, y) => { let s = 1e9; for (const i of l) { const e = (i.x - x) ** 2 + (i.y - y) ** 2; if (e < s) s = e; } return Math.sqrt(s); };
    for (let j = 0, o = 0; j < m; j++) for (let i = 0; i < n; i++, o += 4) { const [x, y] = fromV(w, x0 + (i + .5) / n * W, y0 + (j + .5) / m * H), v = near(B, x, y) - near(A, x, y), s = clamp(Math.abs(v) / 9, 0, 1), us = v > 0; d[o] = us ? 22 : 255; d[o + 1] = us ? 225 : 120; d[o + 2] = us ? 235 : 40; d[o + 3] = 40 + 150 * s; }
    c.putImageData(im, 0, 0); g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(grid, x0, y0, W, H); g.restore();
  }
  function passLines(g, doc, w, from, range) {
    const c = toV(w, from.x, from.y), R = T.radius(doc) * w.s, lw = Math.max(3.6, R * .34); g.save(); g.beginPath(); { const [cx, cy, cw, ch] = w.crop, p = toV(w, cx, cy), q = toV(w, cx + cw, cy + ch); g.rect(Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1])); g.clip(); }
    g.beginPath(); g.arc(c[0], c[1], range * w.s, 0, 7); g.fillStyle = 'rgba(255,255,255,.1)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = Math.max(1.5, lw * .4); g.setLineDash([lw * 1.6, lw * 1.6]); g.stroke(); g.setLineDash([]); g.lineCap = 'round';
    for (const o of passes(doc, from, range).sort((a, b) => (a.k === 'ok') - (b.k === 'ok'))) { const e = toV(w, o.p.x, o.p.y), l = Math.hypot(e[0] - c[0], e[1] - c[1]) || 1, u = [(e[0] - c[0]) / l, (e[1] - c[1]) / l], a = [c[0] + u[0] * R * 1.15, c[1] + u[1] * R * 1.15], b = [e[0] - u[0] * R * 1.2, e[1] - u[1] * R * 1.2]; if (l < R * 2.4) continue; g.setLineDash(o.k === 'ok' ? [] : o.k === 'zor' ? [lw * 2.4, lw * 1.8] : [lw * .1, lw * 1.7]); for (const [col, f] of [['rgba(10,40,36,.4)', 1.7], [COL[o.k], 1]]) { g.strokeStyle = col; g.lineWidth = lw * (o.k === 'uzak' ? .5 : 1) * f; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); } }
    g.restore();
  }
  function offLine(g, doc, w, o) {
    const [cx, cy, cw, ch] = w.crop, far = o.dir > 0 ? cx + cw : cx; if (o.x < cx || o.x > cx + cw) return; const a = toV(w, o.x, cy), b = toV(w, o.x, cy + ch), f = toV(w, far, cy + ch), px = PX(doc, w); g.save(); g.fillStyle = 'rgba(255,90,80,.16)'; g.fillRect(Math.min(a[0], f[0]), Math.min(a[1], f[1]), Math.abs(a[0] - f[0]), Math.abs(a[1] - f[1]));
    g.strokeStyle = '#FF5A50'; g.lineWidth = Math.max(2.5, px * .24); g.setLineDash([px * .9, px * .5]); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); g.setLineDash([]); g.restore();
  }
  /** Oyuncuların altında kalan katmanlar. */
  function under(g, doc, w) {
    if (!real(doc)) return; const s = doc.show; if (s.open) space(g, doc, w); const o = s.off && offside(doc); if (o) offLine(g, doc, w, o);
    if (s.pas) { const c = (T.lens.id && players(doc).find(p => p.id === T.lens.id)) || carrier(doc); if (c) passLines(g, doc, w, c, s.pas); }
  }
  /** Oyuncuların üstündeki yazılar. */
  function over(g, doc, w) {
    if (!real(doc)) return; const o = doc.show.off && offside(doc), px = PX(doc, w); if (!o) return; const [cx, cy, cw, ch] = w.crop; if (o.x < cx || o.x > cx + cw) return; g.save(); const v = w.v, e = toV(w, o.x, cy + (v ? ch - 7 * px / 12 : 2.4)); g.globalAlpha = .95; tag(g, clamp(e[0], px * 2.5, w.W - px * 2.5), e[1], tr("ofsayt"), px * .8, '#C9352C');
    for (const p of o.out) { const q = toV(w, p.x, p.y), r = T.radius(doc) * w.s * 1.35; g.strokeStyle = '#FF5A50'; g.lineWidth = Math.max(2.5, px * .26); g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.stroke(); tag(g, q[0], q[1] - r - px * .8, tr("ofsayt_2", metre(Math.abs(p.x - o.x))), px * .8, '#C9352C'); } g.restore();
  }
  /** Mesafe çizimi: iki ucu çentikli çizgi, ortasında metre. */
  function dist(g, doc, it, w) {
    const a = toV(w, ...it.p[0]), b = toV(w, ...it.p[1]), l = Math.hypot(b[0] - a[0], b[1] - a[1]), px = PX(doc, w); if (l < 2) return; const n = [-(b[1] - a[1]) / l * px * .5, (b[0] - a[0]) / l * px * .5]; g.save(); g.lineCap = 'round';
    for (const [c, k] of [['rgba(10,40,44,.55)', .42], [it.color || '#FFFFFF', .2]]) { g.strokeStyle = c; g.lineWidth = Math.max(2, px * k); g.beginPath(); g.moveTo(...a); g.lineTo(...b); for (const p of [a, b]) { g.moveTo(p[0] - n[0], p[1] - n[1]); g.lineTo(p[0] + n[0], p[1] + n[1]); } g.stroke(); }
    if (real(doc)) tag(g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, metre(Math.hypot(it.p[0][0] - it.p[1][0], it.p[0][1] - it.p[1][1])), px * .95, '#17323A'); g.restore();
  }
  const live = doc => !!(doc.show.pas || doc.show.open || doc.show.off || doc.items.some(i => i.pin));
  T.layers = { under, over, dist, live };
  const G = { carrier, lane, passes, offside, metre, real }; root.bttOlcu = G; if (typeof module !== 'undefined') module.exports = G;
})(typeof window !== 'undefined' ? window : globalThis);
