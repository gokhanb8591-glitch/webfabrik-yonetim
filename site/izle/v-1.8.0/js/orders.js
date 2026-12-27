/* Bulut Taktik Tahtam: komutların tahtadaki kolaylıkları. DOM'a bağlı değildir; bttCore'a eklenir.
 *
 * Komutun kendisi core.js'dedir: oyuncunun k. karedeki komutu ac[k]'da durur (T.ACTS) ve k → k+1 adımında yapılır.
 * Burada: komuta not (cn[k]), birden çok komutu birlikte verme, takım komutları, okların çizimi ve komut listesi. */
(function (root) {
  'use strict';
  const T = root.bttCore || require('./core.js'),
    { round, clamp, gap, isBall, ACTS } = T;
  const COLOR = { ayak: '#FFFFFF', top: '#FFD43B', el: '#FFD43B', bos: '#7CF29A' },
    OWN = {
      orta: '#8BE9FF',
      hava: '#8BE9FF',
      kafapas: '#FF9F43',
      kafa: '#FF9F43',
      depar: '#2EE6A6',
      pres: '#FF5A4F',
      kay: '#FF9F43',
      blok: '#FF9F43',
      tut: '#C9A2FF',
    };
  const colorOf = key =>
    OWN[key] || (ACTS[key].to === 'goal' ? '#FF5A4F' : ACTS[key].k === 'body' ? '#DDE7E9' : COLOR[ACTS[key].g]);
  /** Komut topla mı yapılır (top o oyuncuda olmalı). */
  const needsBall = key => ['kick', 'carry', 'drop'].includes(ACTS[key].k) || !!ACTS[key].ball;
  const at = (i, k) => (i.tr && i.tr[k] ? [i.tr[k][0], i.tr[k][1]] : [i.x, i.y]);

  // ---------- Top ----------
  /** k. karede ayağında ya da elinde bu oyuncunun olduğu top; yoksa null. */
  function ballOf(doc, id, k) {
    const ps = doc.items.filter(i => i.t === 'p');
    let best = null,
      bd = T.radius(doc) * 2.6;
    for (const b of doc.items)
      if (isBall(b)) {
        const q = at(b, k);
        let near = null,
          nd = bd,
          ns = 1e9;
        for (const p of ps) {
          const d = gap(q, at(p, k));
          if (d >= bd) continue;
          // Basan rakip topa daha yakın olabilir; top onu oynayacak olanın, sonra basmayanındır.
          const own = p.ac && ACTS[p.ac[k]] && needsBall(p.ac[k]),
            on = k && p.ac && ['pres', 'kay', 'blok'].includes(p.ac[k - 1]),
            s = d + (own ? 0 : on ? 200 : 100);
          if (s < ns) {
            ns = s;
            nd = d;
            near = p;
          }
        }
        if (near && near.id === id) {
          bd = nd;
          best = b;
        }
      }
    return best;
  }
  function holderOf(doc, k) {
    for (const p of doc.items) if (p.t === 'p' && ballOf(doc, p.id, k)) return p;
    return null;
  }
  /** Topu açık karede oyuncunun ayağına koyar; tahtada top yoksa yenisini ekler. */
  function giveBall(doc, id) {
    const p = doc.items.find(i => i.id === id),
      R = T.radius(doc) * 1.2,
      a = (T.dirOf(p) * Math.PI) / 180,
      to = [round(p.x + Math.cos(a) * R), round(p.y + Math.sin(a) * R)];
    let b = doc.items.filter(isBall).sort((x, y) => gap([x.x, x.y], to) - gap([y.x, y.y], to))[0];
    if (!b) {
      b = { id: T.iid(), t: 'e', k: 'ball', x: to[0], y: to[1], dir: 0, sc: 1, color: '#FFFFFF' };
      doc.items.push(b);
    }
    [b.x, b.y] = to;
    if (doc.frames) T.syncFrames(doc);
    return b;
  }

  // ---------- Kayıt ----------
  /** k → k+1 adımının komutları: [{ it, k: tür, n: not }]. */
  const ordersOf = (doc, k) =>
    doc.items.flatMap(i =>
      i.t === 'p' && i.ac && ACTS[i.ac[k]] ? [{ it: i, id: i.id, k: i.ac[k], n: (i.cn && i.cn[k]) || '' }] : [],
    );
  const orderAt = (doc, k, id) => ordersOf(doc, k).find(o => o.id === id) || null;
  function setNote(doc, k, id, n) {
    const i = doc.items.find(x => x.id === id),
      N = doc.frames.length;
    i.cn = Array.from({ length: N }, (_, j) => (i.cn && i.cn[j]) || null);
    i.cn[k] =
      String(n || '')
        .trim()
        .slice(0, 60) || null;
    if (i.cn.every(v => !v)) delete i.cn;
  }
  /**
   * Birden çok komutu açık karede birlikte verir: [{ id, k, to: [x, y] ya da tg: oyuncu, m: yolun geçtiği nokta }].
   * Önce koşular yazılır ki pas, arkadaşın varacağı yere gitsin. Dönen: { ok } ya da { err }.
   */
  function giveOrders(doc, list) {
    const rank = o =>
        ({
          run: ACTS[o.k].to === 'opp' ? 1 : ['pres', 'kay'].includes(o.k) ? 4 : 0,
          carry: 0,
          drop: 2,
          kick: 2,
          take: 3,
          body: 3,
        })[ACTS[o.k].k],
      f = doc.fi || 0;
    let added = false;
    for (const o of list.slice().sort((a, b) => rank(a) - rank(b))) {
      let key = o.k,
        to = o.tg ? { id: o.tg } : o.to || null;
      // Topu almayan bir rakibe basmak: oyuncu topa değil o rakibe koşar.
      if (key === 'pres' && o.tg && doc.frames && f + 1 < doc.frames.length && !ballOf(doc, o.tg, f + 1)) {
        const a = at(
            doc.items.find(i => i.id === o.id),
            f,
          ),
          g = at(
            doc.items.find(i => i.id === o.tg),
            f + 1,
          ),
          l = gap(a, g) || 1,
          d = Math.min(l, T.radius(doc) * 2.6);
        key = 'kos';
        to = [round(g[0] + ((a[0] - g[0]) / l) * d), round(g[1] + ((a[1] - g[1]) / l) * d)];
      }
      const r = T.command(doc, o.id, key, to);
      if (r.err) return r;
      added = added || r.added;
      if (o.m && doc.frames[f + 1]) {
        const p = doc.items.find(i => i.id === o.id),
          b = ACTS[o.k].k === 'carry' && ballOf(doc, o.id, f + 1);
        for (const i of [p, b]) if (i) i.tr[f + 1] = [...i.tr[f + 1].slice(0, 3), round(o.m[0]), round(o.m[1])];
      }
    }
    T.autoTime(doc, f + 1);
    return { ok: true, added };
  }
  /** k → k+1 adımındaki komutu kaldırır; açık kare değişmez. */
  function cancelOrder(doc, k, id) {
    const fi = doc.fi || 0,
      i = doc.items.find(x => x.id === id);
    if (!i || !doc.frames) return;
    T.still(doc, [i], k + 1);
    T.setFrame(doc, Math.min(fi, doc.frames.length - 1));
  }

  // ---------- Takım komutları ----------
  const TEAMS = {
    up: tr("km_one_cik"),
    down: tr("km_geri_cekil"),
    left: tr("km_sola"),
    right: tr("km_saga"),
    narrow: tr("km_daral"),
    wide: tr("km_genisle"),
    press: tr("km_takim_pres"),
    mark: tr("km_adam_adama"),
    home: tr("km_don"),
  };
  /** Takımın tek komutla yapacağı iş, oyuncu komutlarına dönüşür. Kaleci ve kilitli oyuncu yerinde kalır. Topa preste top rakipte değilse null. */
  function teamOrders(doc, team, kind) {
    const k = doc.fi || 0,
      us = doc.items.filter(i => i.t === 'p' && !i.gk && i.team === team && !i.lock),
      foes = doc.items.filter(i => i.t === 'p' && i.team !== team),
      them = foes.filter(i => !i.gk),
      fw = team === 'b' ? -1 : 1,
      [ax, ay, aw, ah] = T.area(doc),
      P = i => at(i, k);
    if (!us.length) return [];
    const go = (i, x, y) => ({
        id: i.id,
        k: 'kos',
        to: [round(clamp(x, ax + aw * 0.02, ax + aw * 0.98)), round(clamp(y, ay + ah * 0.03, ay + ah * 0.97))],
      }),
      mean = n => us.reduce((s, i) => s + P(i)[n], 0) / us.length;
    if (kind === 'home') return us.map(i => ({ id: i.id, k: 'don' }));
    if (kind === 'up' || kind === 'down') {
      const d = aw * 0.1 * fw * (kind === 'up' ? 1 : -1);
      return us.map(i => go(i, P(i)[0] + d, P(i)[1]));
    }
    if (kind === 'left' || kind === 'right') {
      const d = ah * 0.13 * fw * (kind === 'right' ? 1 : -1);
      return us.map(i => go(i, P(i)[0], P(i)[1] + d));
    }
    if (kind === 'narrow' || kind === 'wide') {
      const f = kind === 'narrow' ? [0.85, 0.66] : [1.1, 1.4],
        cx = mean(0),
        cy = mean(1);
      return us.map(i => go(i, cx + (P(i)[0] - cx) * f[0], cy + (P(i)[1] - cy) * f[1]));
    }
    if (!them.length) return [];
    const pairs = (ps, gs) => {
      const l = [],
        a = new Set(),
        b = new Set();
      for (const [, p, g] of ps.flatMap(p => gs.map(g => [gap(P(p), P(g)), p, g])).sort((x, y) => x[0] - y[0]))
        if (!a.has(p) && !b.has(g)) {
          a.add(p);
          b.add(g);
          l.push({ id: p.id, k: 'tut', tg: g.id });
        }
      return l;
    };
    if (kind === 'mark') return pairs(us, them);
    // Takım presi: en yakın oyuncu topa basar, sıradakiler yakın pas yollarını kapatır, kalanlar top tarafına kayar.
    const ball = holderOf(doc, k);
    if (!ball || ball.team === team) return null;
    const q = P(ball),
      near = us.slice().sort((a, b) => gap(P(a), q) - gap(P(b), q)),
      opts = foes
        .filter(g => g !== ball && !g.gk)
        .sort((a, b) => gap(P(a), q) - gap(P(b), q))
        .slice(0, 3),
      mk = pairs(near.slice(1, 6), opts),
      used = new Set([near[0].id, ...mk.map(o => o.id)]);
    return [
      { id: near[0].id, k: 'pres' },
      ...mk,
      ...us
        .filter(i => !used.has(i.id))
        .map(i => {
          const p = P(i),
            l = gap(p, q) || 1,
            d = Math.min(ah * 0.1, l * 0.4);
          return go(i, p[0] + ((q[0] - p[0]) / l) * d, p[1] + ((q[1] - p[1]) / l) * d);
        }),
    ];
  }

  // ---------- Çizim ----------
  const quadAt = (a, m, b, u) => (m ? T.quad(a, T.ctrl(a, m, b), b, u) : [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
  /** Açık karedeki komutlar, çizilmeye hazır: { it, color, label, pts, at, arc, dash }. */
  function orderPaths(doc) {
    const k = doc.fi || 0;
    if (!doc.frames || doc.quiet || k >= doc.frames.length - 1 || (doc.show && doc.show.cmds === false)) return [];
    const os = ordersOf(doc, k),
      R = T.radius(doc),
      many = os.length > 4; // kalabalıkta koşunun yazısı değil yalnız oku görünür
    return os.flatMap(o => {
      const it = o.it,
        A = ACTS[o.k];
      if (!it.tr) return [];
      const a = k === (doc.fi || 0) ? [it.x, it.y] : at(it, k),
        z = at(it, k + 1),
        b = A.k === 'kick' || A.k === 'drop' ? ballOf(doc, o.id, k) : null,
        t = b ? at(b, k + 1) : z,
        q = !b && it.tr[k + 1],
        m = q && q.length > 3 ? [q[3], q[4]] : null,
        l = m ? gap(a, m) + gap(m, t) : gap(a, t),
        r = {
          it,
          color: colorOf(o.k),
          label: many && A.k === 'run' && !o.n ? '' : A.l + (o.n ? ': ' + o.n : ''),
          pts: [],
          at: a,
          arc: A.z === 'hava' ? clamp(l * 0.2, 2, 11) : A.z === 'kisa' ? clamp(l * 0.1, 1, 4) : 0,
          dash: A.k === 'run',
        };
      if (l > R * 1.2) {
        const u0 = (R * 1.05) / l;
        for (let i = 0; i <= 24; i++) r.pts.push(quadAt(a, m, t, u0 + ((1 - u0) * i) / 24));
      }
      return [r];
    });
  }
  function pill(g, text, x, y, px, color) {
    g.font = `800 ${px}px ${T.FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const w = g.measureText(text).width + px * 1.1,
      h = px * 1.6;
    g.fillStyle = 'rgba(12,24,34,.86)';
    g.beginPath();
    if (g.roundRect) g.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
    else g.rect(x - w / 2, y - h / 2, w, h);
    g.fill();
    g.strokeStyle = color;
    g.lineWidth = Math.max(1, px * 0.12);
    g.stroke();
    g.fillStyle = '#fff';
    g.fillText(text, x, y + px * 0.05);
  }
  /** Düz tahtada komut okları; part: 'text' yalnız yazılar (oyuncuların üstünde), değilse yalnız oklar. Oynarken çizilmez. */
  function drawOrders(g, doc, w, part) {
    const l = doc.plan ? [] : orderPaths(doc);
    if (!l.length) return;
    const R = T.radius(doc) * w.s,
      px = clamp(R * 0.62, 8, 15);
    if (part === 'text') {
      if (R > 7)
        for (const r of l)
          if (r.label) {
            const q = T.toV(w, r.at[0], r.at[1]);
            pill(g, r.label, q[0], q[1] - R - px * 0.95, px, r.color);
          }
      return;
    }
    for (const r of l) {
      const c = r.pts.map(q => T.toV(w, q[0], q[1]));
      if (!c.length) continue;
      const e = c[c.length - 1],
        d = c[c.length - 3],
        a = Math.atan2(e[1] - d[1], e[0] - d[0]),
        H = Math.max(8, R * 0.62),
        stop = [e[0] - Math.cos(a) * H * 0.8, e[1] - Math.sin(a) * H * 0.8];
      g.save();
      g.lineCap = 'round';
      g.lineJoin = 'round';
      for (const [col, lw] of [
        ['rgba(8,22,30,.55)', R * 0.3 + 2],
        [r.color, R * 0.2],
      ]) {
        g.strokeStyle = g.fillStyle = col;
        g.lineWidth = Math.max(col === r.color ? 2 : 4, lw);
        if (r.dash) g.setLineDash([R * 0.42, R * 0.46]);
        g.beginPath();
        c.slice(0, -2).forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
        g.lineTo(stop[0], stop[1]);
        g.stroke();
        g.setLineDash([]);
        g.beginPath();
        g.moveTo(e[0], e[1]);
        for (const s of [-1, 1]) g.lineTo(e[0] - H * Math.cos(a + s * 0.5), e[1] - H * Math.sin(a + s * 0.5));
        g.closePath();
        if (col === r.color) g.fill();
        else g.stroke();
      }
      g.restore();
    }
  }
  /** Komutun yazıyla hâli: "7 Ali: Pas ver → 9 Mehmet". */
  function orderText(doc, o, k) {
    const n = i => [i.no, i.name].filter(x => x !== null && x !== undefined && x !== '').join(' ') || tr("oyuncu_2");
    let to = '';
    if (ACTS[o.k].k === 'kick') {
      const h = doc.items.find(i => i.t === 'p' && i.id !== o.id && ballOf(doc, i.id, k + 1));
      to = ACTS[o.k].to === 'goal' && !(h && h.team === o.it.team) ? ' → kale' : h ? ' → ' + n(h) : '';
    }
    return `${n(o.it)}: ${ACTS[o.k].l}${to}${o.n ? ` (${o.n})` : ''}`;
  }

  Object.assign(T, {
    TEAMS,
    colorOf,
    needsBall,
    ordersOf,
    orderAt,
    setNote,
    giveOrders,
    cancelOrder,
    teamOrders,
    ballOf,
    holderOf,
    giveBall,
    orderPaths,
    drawOrders,
    orderText,
    pill,
  });
  if (typeof module !== 'undefined' && module.exports) module.exports = T;
})(typeof window !== 'undefined' ? window : globalThis);
