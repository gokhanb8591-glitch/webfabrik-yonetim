/* Taktik Tahtası 3D oyuncu: eklemli birim figür, komut hareketleri ve topun uçuşu. view3d.js kullanır.
 * Figür +X'e bakar, sağı +Z'dir; yarıçap 1, boy ~2.3. Her şey yalnız t'nin işlevidir: ileri geri sarma ve video aynı görüntüyü verir. */
(root => {
  'use strict';
  const T = root.bttCore, H = root.bttThree, RAD = Math.PI / 180, clamp = T.clamp, smooth = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }, BALL = .22;
  const HIP = 1.08, THIGH = .5, SHIN = .5, CHEST = .6, ARM = .36, FORE = .36, SH = .265, HP = .11, ANK = .46;

  // ---------- Duruşlar ----------
  /* Açılar derece. r: kök (rx ileri, ry yukarı, rp öne, rr sağa yatma), t: gövde (tp öne, tt sola dönme), hp baş öne,
   * h: kalça (f ileri, a yana), k: diz, s: omuz (f ileri, a yana), e: dirsek, w: kolun kendi çevresinde dönmesi (R +, L - içe), f: ayak bileği (+ parmak ucu aşağı; verilmezse kendiliğinden), o: bacağın dışa dönmesi. R sağ, L sol. */
  const KEYS = ['rx', 'ry', 'rp', 'rr', 'tp', 'tt', 'hp', 'hRf', 'hRa', 'kR', 'hLf', 'hLa', 'kL', 'sRf', 'sRa', 'eR', 'sLf', 'sLa', 'eL', 'wR', 'wL', 'fR', 'fL', 'oR', 'oL'];
  const legs = (h, k, a = 6) => ({ hRf: h, hLf: h, kR: k, kL: k, hRa: a, hLa: a }), arms = (f, a, e) => ({ sRf: f, sLf: f, sRa: a, sLa: a, eR: e, eL: e });
  const HOLD = { ...arms(38, -10, 82) }, LOW = { ...legs(48, 82, 8), tp: 26 };
  // Vuruş: adım alır, destek ayağı topun yanına basar, geriye açar, topa vurur (0) ve bacak hedefe doğru uzanır.
  const swing = (back, knee, hit, up, lean) => L => [[-L - .1, null], [-L * .62, { hLf: 38, kL: 26, hRf: -26, kR: 40, hLa: 4, tp: lean + 6, tt: 8, sRf: 34, sRa: 16, eR: 40, sLf: -20, sLa: 24, eL: 40 }], [-.15, { hRf: -back, kR: knee, hRa: 12, hLf: 12, kL: 22, hLa: 4, tp: lean + 4, tt: 24, sLf: 52, sLa: 56, eL: 20, sRf: -46, sRa: 30, eR: 26 }],
    [0, { hRf: hit, kR: 10, hRa: 6, hLf: -8, kL: 16, hLa: 4, tp: lean, tt: -6, sLf: 6, sLa: 62, eL: 20, sRf: 12, sRa: 30, eR: 26 }], [.2, { hRf: up, kR: 5, hRa: 0, hLf: -14, kL: 8, hLa: 4, tp: lean, tt: -26, sLf: -38, sLa: 46, eL: 20, sRf: 46, sRa: 28, eR: 26 }], [.34, { hRf: up * .88, kR: 16, hRa: 0, hLf: -12, kL: 10, hLa: 4, tp: lean + 2, tt: -24, sLf: -34, sLa: 42, eL: 24, sRf: 40, sRa: 26, eR: 30 }], [.72, null]];
  const jump = (top, hit, cock = {}) => () => [[-.62, null], [-.4, { ...LOW, ...arms(-40, 18, 30) }], [-.14, { ry: .5, ...legs(-14, 62), tp: -16, hp: -14, ...top, ...cock }], [0, { ry: .6, ...legs(6, 34), ...top, ...hit }], [.1, { ry: .52, ...legs(10, 30), ...top, ...hit }], [.34, { ry: 0, ...legs(34, 60), tp: 14, ...arms(40, 25, 50) }], [.66, null]];
  const hold = t => [t, HOLD], SLIDE = { rp: -52, rr: 12, hRf: 36, kR: 2, hLf: 34, kL: 105, hLa: 26, hRa: 2, sRf: -30, sRa: 45, sLf: 20, sLa: 65, eR: 15, eL: 20, tp: 10, hp: 24 };
  // İç ayakla vuruş: bacak dışa döner, bilek kilitlidir; üst vuruşta ayak ucu aşağı bakar.
  const inside = (...a) => L => swing(...a)(L).map(([t, p]) => p && t > -.2 ? [t, { ...p, oR: t < .3 ? 64 : 40, hRa: 9, tt: (p.tt || 0) * .4, fR: -8, eR: 34, eL: 34 }] : [t, p]), laces = (...a) => L => swing(...a)(L).map(([t, p]) => p && t > -.2 ? [t, { ...p, fR: t < 0 ? 20 : 36, fL: t > .1 ? 24 : 0 }] : [t, p]);
  /** Komut → (hazırlık sn, yön, süre sn) → [vuruş anına göre sn, duruş | null (o anki koşu ya da bekleme) | işlev(sn)] */
  const MOVES = {
    pas: inside(40, 52, 22, 48, 7), plase: inside(46, 62, 24, 58, 6), hava: laces(54, 88, 30, 80, -8), orta: laces(56, 92, 32, 86, -8), uzak: laces(60, 100, 34, 102, -12), sut: laces(64, 112, 30, 94, 14), asirt: laces(34, 50, 26, 66, -16),
    topuk: L => [[-L - .05, null], [-.16, { hRf: 52, kR: 18, hLf: -4, kL: 18, tp: 0, tt: 10, hp: 10, ...arms(14, 40, 30) }], [0, { hRf: -20, kR: 44, hLf: 8, kL: 20, tp: 14, tt: -12, hp: 6, ...arms(4, 52, 30) }], [.2, { hRf: -40, kR: 92, hLf: 8, kL: 16, tp: 20, tt: -26, ...arms(4, 52, 30) }], [.6, null]],
    vole: () => [[-.6, null], [-.34, { hLf: 30, kL: 24, hRf: -20, kR: 40, tp: 2, ...arms(20, 50, 30), hp: -14 }], [-.14, { rr: -20, hRf: -26, hRa: 40, kR: 108, hLf: 4, kL: 22, tp: -4, sLa: 84, sRa: 50, sLf: 26, eL: 16, eR: 30, tt: 28, hp: 6 }], [0, { rr: -34, hRf: 62, hRa: 30, kR: 8, hLf: 4, kL: 16, tp: -4, sLa: 88, sRa: 40, sLf: 0, eL: 16, eR: 30, tt: -10, hp: 10 }], [.2, { rr: -28, hRf: 104, hRa: 14, kR: 4, hLf: 2, kL: 12, tp: 2, sLa: 74, sRa: 44, eL: 16, eR: 30, tt: -30 }], [.7, null]],
    rovesata: () => [[-.86, null], [-.6, { ...LOW, ...arms(-36, 24, 30), hp: -30 }], [-.34, { rp: -46, ry: .55, hLf: 72, kL: 62, hRf: -8, kR: 88, ...arms(20, 60, 20), hp: 10 }], [-.13, { rp: -88, ry: 1.05, hLf: 62, kL: 58, hRf: 6, kR: 100, ...arms(-24, 66, 15), hp: 20 }], [0, { rp: -104, ry: 1.2, hRf: 104, kR: 2, hLf: 24, kL: 58, ...arms(-46, 62, 12), hp: 26 }], [.14, { rp: -108, ry: .95, hRf: 122, kR: 8, hLf: 18, kL: 66, ...arms(-60, 54, 14), hp: 30 }], [.4, { rp: -92, ry: 0, hRf: 62, kR: 40, hLf: 48, kL: 60, ...arms(-64, 44, 16), hp: 34 }], [.62, { rp: -86, ry: 0, hRf: 48, kR: 66, hLf: 40, kL: 74, ...arms(-30, 50, 20), hp: 25 }], [1.15, { rp: -30, ...legs(80, 110), tp: 30, ...arms(-20, 30, 10) }], [1.55, null]],
    kafa: jump({ ...arms(35, 50, 55) }, { tp: 26, hp: 30, ...arms(-28, 44, 60) }, { tp: -26, hp: -24 }), kafapas: jump({ ...arms(35, 50, 55) }, { tp: 14, hp: 22, ...arms(-10, 44, 60) }, { tp: -18, hp: -18 }), yumruk: jump({ ...arms(60, 20, 95), sRf: 150, sRa: 4, eR: 60 }, { sRf: 146, eR: 4, tp: 10, tt: 20 }, { tt: -24, sRf: 120, eR: 118 }),
    elat: L => [hold(-L), [-.2, { tt: -34, tp: -6, sRf: 205, sRa: 22, eR: 48, sLf: 75, sLa: 12, eL: 8, hLf: 26, kL: 16, hRf: -18, kR: 18 }], [0, { tt: 14, tp: 8, sRf: 140, sRa: 12, eR: 14, sLf: 10, sLa: 25, eL: 40, hLf: 24, kL: 22, hRf: -24, kR: 22 }], [.2, { tt: 30, tp: 18, sRf: 40, sRa: 0, eR: 14, sLf: -30, sLa: 25, eL: 40, hLf: 20, kL: 24, hRf: -20, kR: 30 }], [.6, null]],
    yuvarla: L => [hold(-L), [-.18, { tp: 48, hLf: 66, kL: 74, hRf: -14, kR: 52, sRf: -20, sRa: 6, eR: 6, sLf: 60, sLa: 20, eL: 20, hp: -25 }], [0, { tp: 66, hLf: 86, kL: 92, hRf: -22, kR: 74, sRf: 74, sRa: 2, eR: 6, sLf: 50, sLa: 25, eL: 20, hp: -35 }], [.2, { tp: 58, hLf: 80, kL: 86, hRf: -22, kR: 70, sRf: 120, sRa: 0, eR: 10, sLf: 40, sLa: 30, eL: 20, hp: -30 }], [.7, null]],
    degaj: L => [hold(-L), [-.3, { ...arms(62, -6, 26), hLf: 22, kL: 20, hRf: -20, kR: 30, tp: 6 }], [-.12, { hRf: -46, kR: 82, hLf: 6, kL: 16, tp: 4, ...arms(40, 40, 20) }], [0, { rx: .3, hRf: 46, kR: 8, hLf: -6, kL: 12, tp: -4, sLf: 50, sLa: 50, sRf: -20, sRa: 40, eR: 20, eL: 20 }], [.18, { ry: .12, hRf: 108, kR: 6, hLf: -12, kL: 6, tp: -10, sLf: 60, sLa: 40, sRf: -35, sRa: 40, eR: 20, eL: 20 }], [.7, null]],
    tac: L => [hold(-L), [-.2, { ...arms(212, -4, 66), tp: -20, hp: 12, hLf: 24, kL: 14, hRf: -22, kR: 20 }], [0, { ...arms(152, -4, 14), tp: 10, hLf: 18, kL: 16, hRf: -28, kR: 18 }], [.2, { ...arms(92, -2, 12), tp: 26, hLf: 14, kL: 16, hRf: -32, kR: 24 }], [.6, null]],
    koy: () => [hold(-.5), [-.02, { ...legs(66, 72, 8), tp: 66, ...arms(70, -6, 6), hp: -25 }], [.12, { ...legs(66, 72, 8), tp: 64, ...arms(68, 4, 6), hp: -25 }], [.5, null]],
    kontrol: () => [[-.42, null], [-.08, { oR: 58, hRf: 48, kR: 14, hRa: 8, hLf: 4, kL: 24, tp: -2, hp: 22, ...arms(8, 46, 30) }], [0, { oR: 58, hRf: 40, kR: 18, hRa: 8, hLf: 6, kL: 26, tp: 4, hp: 22, ...arms(8, 46, 30) }], [.2, { hRf: 14, kR: 34, hRa: 8, hLf: 8, kL: 24, tp: 12, hp: 22, ...arms(4, 40, 30) }], [.5, null]],
    gogus: () => [[-.55, null], [-.12, { ...legs(18, 34, 9), tp: -30, hp: 26, ...arms(16, 78, 50) }], [0, { ...legs(20, 38, 9), tp: -26, hp: 30, ...arms(8, 82, 46) }], [.16, { ...legs(28, 54, 9), tp: -4, hp: 30, ...arms(0, 64, 46) }], [.4, { ...legs(12, 24, 7), tp: 14, hp: 30, ...arms(0, 34, 40) }], [.75, null]],
    yakala: () => [[-.45, null], [-.1, { ...legs(22, 34, 8), tp: 8, ...arms(92, -8, 12) }], [0, { ...legs(24, 38, 8), tp: 10, ...arms(78, -10, 30) }], [.24, { ...legs(18, 30, 8), tp: 16, ...HOLD }], [.8, { ...legs(8, 14, 7), tp: 6, ...HOLD }], [1.2, null]],
    egil: () => [[-.55, null], [-.08, { ...legs(70, 72, 9), hLf: 52, tp: 70, hp: -34, ...arms(74, -8, 4) }], [.14, { ...legs(70, 74, 9), hLf: 52, tp: 60, hp: -26, ...arms(70, -10, 34) }], [.5, { ...legs(16, 26, 7), tp: 12, ...HOLD }], [.7, null]],
    zipal: jump({ ...arms(168, -8, 8), tp: -4 }, { tp: 0, hp: -18, hRf: 56, kR: 78 }),
    uc: (L, s) => { const d = s > 0 ? 'R' : 'L', q = s > 0 ? 'L' : 'R', far = { ['h' + d + 'f']: 4, ['k' + d]: 12, ['h' + q + 'f']: 34, ['k' + q]: 62, ['h' + d + 'a']: 2, ['h' + q + 'a']: 14, ...arms(166, -6, 6), hp: -14 }; return [[-.72, null], [-.5, { ...LOW, rr: s * 14, ...arms(30, 30, 40) }], [-.2, { ...far, rr: s * 58, ry: .4 }], [0, { ...far, rr: s * 86, ry: .5 }], [.26, { ...far, rr: s * 92, ry: 0 }], [.6, { ...far, rr: s * 90, ry: 0, ...arms(120, -8, 50) }], [1.05, { ...legs(70, 105), tp: 40, ...HOLD }], [1.45, null]]; },
    kay: () => [[-.75, null], [-.42, SLIDE], [.35, SLIDE], [.8, { ...legs(66, 100), tp: 36, ...arms(20, 30, 30) }], [1.15, null]],
    pres: () => [[-.4, null], [0, { ...legs(36, 52, 14), hLf: 8, tp: 22, ...arms(15, 48, 40) }], [.6, null]],
    // Çalım: omuz düşürüp ayağını topun üstünden geçirir (s: aldattığı yan), dış ayağıyla basıp öbür yana keser, alçalıp hızlanır.
    calim: (L, s, D) => { const d = s > 0 ? 'R' : 'L', q = s > 0 ? 'L' : 'R', A = { ['s' + d + 'f']: 8, ['s' + d + 'a']: 62, ['e' + d]: 34, ['s' + q + 'f']: -26, ['s' + q + 'a']: 48, ['e' + q]: 50 }, B2 = { ['s' + d + 'f']: -30, ['s' + d + 'a']: 46, ['e' + d]: 46, ['s' + q + 'f']: 22, ['s' + q + 'a']: 66, ['e' + q]: 30 }; return [[D * .1, null],
      [D * .22, { rr: s * 16, tp: 18, tt: -s * 16, hp: 12, ['h' + d + 'f']: 46, ['h' + d + 'a']: -8, ['k' + d]: 34, ['h' + q + 'f']: 4, ['h' + q + 'a']: 10, ['k' + q]: 34, ...A }], [D * .33, { rr: s * 27, tp: 22, tt: -s * 24, hp: 8, ['h' + d + 'f']: 26, ['h' + d + 'a']: 42, ['k' + d]: 22, ['h' + q + 'f']: 14, ['h' + q + 'a']: 4, ['k' + q]: 52, ...A }],
      [D * .47, { rr: -s * 14, tp: 26, tt: s * 14, hp: 4, ['h' + d + 'f']: 4, ['h' + d + 'a']: 40, ['k' + d]: 26, ['h' + q + 'f']: 40, ['h' + q + 'a']: 16, ['k' + q]: 62, ...B2 }], [D * .6, { rr: -s * 26, tp: 28, tt: s * 24, hp: -6, ['h' + d + 'f']: -22, ['h' + d + 'a']: 24, ['k' + d]: 20, ['h' + q + 'f']: 52, ['h' + q + 'a']: 12, ['k' + q]: 58, ...B2 }], [D * .82, null]]; },
    // Çalımı yiyen rakip: aldatılan yana yatar, dengesi bozulur.
    aldan: (L, s, D) => [[D * .08, null], [D * .25, { ...legs(34, 54, 18), tp: 20, hp: -8, ...arms(18, 46, 40) }], [D * .45, { rr: s * 24, ...legs(30, 60, 20), tp: 20, ...arms(10, 62, 30) }], [D * .62, { rr: s * 34, ['h' + (s > 0 ? 'R' : 'L') + 'f']: 20, ['h' + (s > 0 ? 'R' : 'L') + 'a']: 44, ['k' + (s > 0 ? 'R' : 'L')]: 40, ['h' + (s > 0 ? 'L' : 'R') + 'f']: 4, ['k' + (s > 0 ? 'L' : 'R')]: 84, tp: 26, ...arms(24, 74, 16) }], [D + .25, null]],
    sakla: (L, s, D) => [[0, null], [.3, t => ({ ...legs(30, 46, 16), tp: 18, rr: 5 * Math.sin(t * 5), sRf: -10, sRa: 72, eR: 30, sLf: -20, sLa: 60, eL: 40 })], [D, t => ({ ...legs(30, 46, 16), tp: 18, rr: 5 * Math.sin(t * 5), sRf: -10, sRa: 72, eR: 30, sLf: -20, sLa: 60, eL: 40 })], [D + .3, null]],
    sektir: (L, s, D) => { const f = t => { const b = Math.max(0, Math.cos(t / JUG * 2 * Math.PI)) ** 3, r = Math.round(t / JUG) % 2 === 0; return { ...legs(4, 12), [r ? 'hRf' : 'hLf']: 12 + 40 * b, [r ? 'kR' : 'kL']: 16 + 24 * b, tp: 8, hp: 22, ...arms(10, 42, 40) }; }; return [[0, null], [.15, f], [D, f], [D + .25, null]]; },
    blok: (L, s, D) => { const p = { ...legs(24, 40, 20), tp: 8, ...arms(-42, -4, 66) }; return [[0, null], [.3, p], [D, p], [D + .3, null]]; },
    zipla: (L, s, D) => { const m = Math.min(.9, D * .5) + .1; return jump({ ...arms(150, -14, 20) }, {})().map(([t, p]) => [t + m, p]); },
    bekle: (L, s, D) => { const f = t => ({ ...legs(38 + 4 * Math.sin(t * 8), 58 + 6 * Math.sin(t * 8), 14), tp: 20, hp: -12, ...arms(34, 30, 60) }); return [[0, null], [.3, f], [D, f], [D + .3, null]]; },
    iste: (L, s, D) => { const f = t => ({ sRf: 162, sRa: 14 + 16 * Math.sin(t * 10), eR: 12, hp: -6 }); return [[0, null], [.25, f], [D, f], [D + .3, null]]; },
    goster: (L, s, D) => { const p = { sRf: 88, sRa: 8, eR: 2, tt: 10, sLf: -8, sLa: 30, eL: 80 }; return [[0, null], [.25, p], [D, p], [D + .3, null]]; },
    dus: (L, s, D) => { const p = { rp: -86, hRf: 6, kR: 8, hLf: 38, kL: 74, ...arms(6, 40, 16), hp: 10 }; return [[0, null], [.18, { ...LOW, rp: -20 }], [.42, p], [D + .2, p], [D + .8, { ...legs(80, 112), tp: 34, ...arms(-10, 30, 10) }], [D + 1.2, null]]; },
    sevin: (L, s, D) => { const f = t => { const j = Math.abs(Math.sin(t * 5)); return { ry: .42 * j, ...legs(20 - 24 * j, 36 - 10 * j, 10), ...arms(164, -24, 12), hp: -12 }; }; return [[0, null], [.25, f], [D, f], [D + .35, null]]; },
  };
  const JUG = .72;
  /* Temas: komut → [eklem, yer, topun o noktaya göre yönü (ileri, yukarı), havada mı]. Gövde, bu nokta topa tam değecek kadar kayar. */
  const KICK = ['footR', [.1, -.036, 0], [1, .12]], IN = ['footR', [.07, -.068, -.045], [1, 0]], TOUCH = { pas: IN, plase: IN, kontrol: IN, hava: KICK, orta: KICK, uzak: KICK, sut: KICK, asirt: KICK, degaj: KICK, vole: ['footR', [.09, -.034, 0], [1, .1]], topuk: ['footR', [-.08, -.07, 0], [-1, .1]], rovesata: ['footR', [.09, -.034, 0], [-1, .25], 1], kafa: ['head', [.128, .3, 0], [.93, .36], 1], kafapas: ['head', [.128, .3, 0], [.93, .36], 1], yumruk: ['foreR', [.02, -.44, 0], [.95, .3], 1], gogus: ['torso', [.15, .4, 0], [.9, .42]], yakala: [], egil: [], zipal: [[], 0, 0, 1], uc: [[], 0, 0, 1] };
  /* Ağır çekim ve kameranın yaklaşması: [en düşük hız, yaklaşma 0-1]. */
  const SLOW = { vole: [.3, 1], rovesata: [.26, 1], kafa: [.32, 1], kafapas: [.36, 1], gogus: [.36, 1], topuk: [.4, 1], sut: [.4, 1], asirt: [.42, 1], plase: [.45, 1], uc: [.36, .9], zipal: [.4, .9], yumruk: [.38, .9], degaj: [.5, .7], tac: [.55, .7], kay: [.45, .8], hava: [.6, 0], orta: [.6, 0], uzak: [.6, 0], pas: [.7, 0], kontrol: [.6, 0], yakala: [.65, 0], egil: [.65, 0], elat: [.65, 0], yuvarla: [.65, 0] };

  // ---------- Gol sevinci ----------
  const JOY = f => t => MOVES.sevin(0, 1, 9)[1][1](t + f), PLANE = t => ({ ...arms(0, 86, 5), rr: 15 * Math.sin(t * 4), hp: -10, tp: 8 }), KNEES = t => ({ ...legs(14, 104, 14), tp: -10 + 5 * Math.sin(t * 6), hp: -12, ...arms(0, 138 + 12 * Math.sin(t * 6), 8) });
  const LIFT = f => t => ({ ...legs(6, 14, 8), ...arms(172, 8, 4), hp: -8, ry: .1 * Math.abs(Math.sin(t * 4 + f)) }), SPREAD = t => ({ ...legs(6, 14, 10), ...arms(0, 146, 4), hp: -8, ry: .16 * Math.abs(Math.sin(t * 4)) });
  const SAD = [{ ...legs(4, 10), tp: 16, hp: 34, ...arms(6, 8, 10) }, { ...legs(4, 10, 8), tp: -4, hp: 6, ...arms(118, 34, 128) }, { ...legs(98, 126, 12), tp: 36, hp: 22, ...arms(52, 6, 40) }];
  const sn = Math.sin, CAP = 99, stay = p => (e, f = 0) => [[e - .15, null], [e + .3, t => p(t - e - f, f)], [CAP, t => p(t - e - f, f)]], side1 = (f, a, e, w = 0) => ({ sRf: f, sRa: a, eR: e, wR: w }), side2 = (f, a, e, w = 0) => ({ sLf: f, sLa: a, eL: e, wL: -w }), fold = (f, a, e, w) => ({ ...side1(f, a, e, w), ...side2(f, a, e, w) }), JOG = (t, v = 11, a = 40) => ({ hRf: a * sn(t * v), kR: 14 + 62 * Math.max(0, Math.cos(t * v)), hLf: -a * sn(t * v), kL: 14 + 62 * Math.max(0, -Math.cos(t * v)), ry: .07 * Math.abs(Math.cos(t * v)) });
  const LAND = { hRa: 26, hLa: 26, hRf: 8, hLf: 8, kR: 14, kL: 14, tp: 4, hp: -14, ...arms(-26, 40, 4) };
  /* Sevinçler: me golcünün, mate yanındakilerin hareketi (yoksa zıplarlar); (varış sn, gecikme) → duruşlar. form: diziliş (line yan yana, ring halka, row arka arkaya, arc arkada). */
  const CELE = {
    kucak: { form: 'ring', me: stay(t => ({ ...legs(12, 22, 10), tp: 24, hp: 14, ...arms(26, 72, 12), ry: .2 * Math.abs(sn(t * 5)) })) },
    uclu: { form: 'line', me: stay(t => { const b = t % 2.4, h = b < 1.5 ? Math.abs(sn(b * Math.PI * 2)) : 0; return { ...legs(6 + 10 * h, 10 + 20 * h, 8), ...arms(b < 1.5 ? 128 + 44 * h : 158, b < 1.5 ? -8 : -26, 14), hp: -14, ry: b < 1.5 ? .24 * h : .4 * Math.abs(sn((b - 1.5) * Math.PI / .45)) }; }) },
    tren: { form: 'row', gap: 1.15, me: stay(t => ({ ...JOG(t, 7, 32), tp: 10, ...side1(70 + 30 * sn(t * 7), 8, 80), ...side2(70 - 30 * sn(t * 7), 8, 80) })), mate: stay(t => ({ ...JOG(t, 7, 32), tp: 12, ...arms(82, 6, 8) })), mv: (c, S, N) => [S[0] * c * .8, S[1] * c * .8] },
    kurek: { form: 'row', gap: 1.45, same: 1, sync: 1, me: stay(t => { const f = .5 + .5 * sn(t * 3.4); return { hRf: 84 + 12 * f, hLf: 84 + 12 * f, kR: 22 + 44 * f, kL: 22 + 44 * f, hRa: 8, hLa: 8, tp: -26 + 54 * f, hp: 6, ...arms(58 + 26 * f, 4, 84 - 78 * f) }; }) },
    halay: { form: 'line', gap: 1.35, same: 1, me: stay((t, f) => { const k = Math.max(0, sn(t * 4)), q = Math.max(0, -sn(t * 4)); return { hRf: 48 * k, kR: 10 + 44 * k, hLf: 48 * q, kL: 10 + 44 * q, tp: 4, hp: -4, ry: .1 * Math.abs(sn(t * 4)), ...arms(8 + 12 * sn(t * 4), 32, 10) }; }), end: t => side1(160, -16 + 18 * sn(t * 9), 10), mv: (c, S) => [S[0] * .55 * sn(c * 2), S[1] * .55 * sn(c * 2)], sync: 1 },
    hoca: { form: 'coach', me: stay(t => ({ ...legs(4, 10, 8), tp: 16, hp: 8, ...arms(84, -14, 44), ry: .05 * Math.abs(sn(t * 5)) })) },
    kollar: { form: 'arc', me: stay(t => ({ ...JOG(t, 10, 42), ...arms(0, 88, 4), rr: 16 * sn(t * 1.4 + 1.2), tp: 14, hp: -8 })), loop: 1 },
    diz: { form: 'arc', me: e => [[e - .5, null], [e - .15, KNEES], [CAP, KNEES]], run: PLANE },
    yumruk: { form: 'arc', me: stay(t => { const b = t % 1.3, j = b > .3 && b < .9 ? sn((b - .3) / .6 * Math.PI) : 0, c = b < .3 ? sn(b / .3 * Math.PI) : 0; return { ry: .85 * j, ...legs(8 + 44 * c, 14 + 70 * c + 34 * j, 8), tp: 26 * c - 6 * j, hp: -10, ...side1(60 + 118 * j, -6 * j, 96 - 90 * j), ...side2(20, 24, 90) }; }) },
    besik: { form: 'line', gap: 1.8, max: 2, same: 1, me: stay(t => ({ ...legs(6, 12, 9), ...side1(26, 12, 92, 58), ...side2(16, 12, 88, 58), tt: 24 * sn(t * 3.4), rr: 7 * sn(t * 3.4), tp: 6, hp: 16 })), sync: 1 },
    dans: { form: 'line', gap: 2, same: 1, me: stay(t => { const q = sn(t * 5.5); return { ...legs(12, 24, 12), kR: 24 + 26 * Math.max(0, q), kL: 24 + 26 * Math.max(0, -q), rr: 9 * q, tt: 16 * q, tp: 4, ...side1(100 + 50 * q, -20 * q, 56 - 36 * q), ...side2(100 - 50 * q, 20 * q, 56 + 36 * q), ry: .08 * Math.abs(q) }; }), sync: 1 },
    ronaldo: { form: 'line', gap: 2.05, back: -1.2, same: 1, lag: .18, run: () => side1(120, -20, 16), me: (e, f = 0) => { const l = [[e - .1, null]]; for (const o of [0, 2.7]) { const z = e + f + o; l.push([z + .2, { ...LOW, ...arms(-44, 24, 20) }], [z + .52, { ry: 1.15, ...legs(8, 26), ...arms(150, -26, 12), hp: -10 }], [z + .86, { ...LAND, kR: 30, kL: 30, hRf: 20, hLf: 20, tp: 12 }], [z + 1.05, LAND], [z + 2.65, LAND]); } l.push([CAP, LAND]); return l; }, spin: (c, e, f) => { let a = 0; for (const o of [0, 2.7]) a += 2 * Math.PI * smooth((c - e - f - o - .24) / .56); return a; } },
    messi: { form: 'arc', me: stay(t => ({ ...legs(4, 8, 7), ...arms(166 + 4 * sn(t * 2), -14, 4), hp: -34, tp: -7 })), run: () => arms(166, -14, 4) },
    mbappe: { form: 'line', gap: 2, same: 1, lag: .15, me: stay(t => ({ hRa: 16, hLa: 16, kR: 4, kL: 4, tp: -5, hp: -4 + 3 * sn(t * 2.4), ...side1(34, 12, 96, 82), ...side2(20, 12, 92, 82) })) },
    haaland: { form: 'arc', me: stay(t => ({ hRf: 78, hRa: 50, kR: 128, hLf: 78, hLa: 50, kL: 128, tp: 2 + 1.5 * sn(t * 1.8), hp: 4, ...arms(32, 40, 34) })) },
    palmer: { form: 'line', gap: 2, same: 1, lag: .2, me: stay(t => ({ ...legs(6, 14, 4), tp: 10, hp: 8, rr: 1.6 * sn(t * 34), ...side1(46 + 7 * sn(t * 11), 8, 118, 62), ...side2(34 - 7 * sn(t * 11), 8, 118, 62) })) },
    dimaria: { form: 'arc', me: stay(t => ({ ...legs(4, 8, 8), tp: -4, hp: -2, rr: 5 * sn(t * 2.4), ...fold(84, 34, 66, 56) })), heart: 1 },
    dybala: { form: 'arc', me: stay(t => ({ ...legs(3, 8, 8), tp: 2, hp: 6, tt: 8 * sn(t * 1.6), ...side1(92, 8, 122, 24), ...side2(-6, 16, 22) })) },
    bellingham: { form: 'arc', me: stay(t => ({ hRa: 10, hLa: 10, kR: 4, kL: 4, tp: -7, hp: -12, ...arms(-4, 82 + 3 * sn(t * 2), 5) })), run: PLANE },
    toni: { form: 'arc', me: stay(t => ({ ...legs(6, 12, 9), tp: 6, rr: 10, tt: 12 * sn(t * 2), hp: 6, ...side1(6, 84, 118 + 8 * sn(t * 14), -78), ...side2(-10, 24, 30) })) },
    milla: { form: 'corner', same: 1, lag: .1, me: stay(t => { const q = sn(t * 6.5); return { ...legs(18, 40, 14), rr: 12 * q, tt: -22 * q, tp: 10, hp: -6, ...side1(158, -14 + 8 * q, 34), ...side2(16, 10, 92, 66) }; }), sync: 1 },
    klinsmann: { form: 'arc', me: e => [[e - .3, null], [e, { ry: .45, rp: 62, ...arms(168, -8, 4), hRf: -6, hLf: -6, hp: -40 }], [e + .35, { rp: 88, ...arms(168, -12, 4), kR: 14, kL: 14, hp: -52 }], [e + 2, { rp: 88, ...arms(168, -12, 4), kR: 14, kL: 14, hp: -52 }], [e + 2.7, { ...legs(80, 112), tp: 30, ...arms(20, 30, 10) }], [e + 3.4, SPREAD], [CAP, SPREAD]], slide: 2.6 },
    crouch: { form: 'line', gap: 2, same: 1, me: stay(t => { const z = t * 2.6, k = Math.floor(z), w = smooth((z - k) / .35), g = v => v % 2 ? 1 : -1, q = g(k) + (g(k + 1) - g(k)) * w - 0, a = -q; return { ...legs(6, 12, 8), kR: 12 + 14 * Math.max(0, q), kL: 12 + 14 * Math.max(0, a), tt: 14 * q, tp: 3, hp: 0, ...side1(8, 74, 90, -84 * q), ...side2(8, 74, 90, -84 * a) }; }), sync: 1 },
  };
  /**
   * Golle biten oyunun sonrası: hocanın seçtiği sevinç (doc.cele). Bayrakta golcü diz üstü kayar, takım arkadaşları arkasında kulüp bayrağını açar; öbürleri CELE'dedir. Rakip hep üzülür.
   * az: kameranın yönü (radyan), bayrak ona döner. Dönen: { m: oyuncu → yol ve duruş, hold: bayrağı tutanlar, q: orta nokta, open: açılma anı }.
   */
  function finale(sc, doc, az, box, coach) {
    const F = T.finale(doc), it = F && doc.items.find(i => i.id === F.p); if (!it || !sc) return null; const n = sc.pl.n, r = sc.pl.r, end = sc.pl.S[n - 1], ps = doc.items.filter(i => i.t === 'p' && i.tr), at = i => i.tr[n - 1], N = [Math.cos(az), Math.sin(az)], S = [-N[1], N[0]], gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const team = ps.filter(i => i.team === it.team && i !== it), foes = ps.filter(i => i.team !== it.team), run = team.filter(i => !i.gk), A = at(it), mx = r * (2.6 + 4.2 * Math.abs(S[0])), my = r * (2.6 + 4.2 * Math.abs(S[1])), fitIn = (v, a, l, m) => l > 2 * m ? clamp(v, a + m, a + l - m) : a + l / 2;
    let q = A, best = -1e9; for (let k = 0; k < 16; k++) for (const d of [5, 8]) { const c = [fitIn(A[0] + Math.cos(k * Math.PI / 8) * d * r, box[0], box[2], mx), fitIn(A[1] + Math.sin(k * Math.PI / 8) * d * r, box[1], box[3], my)], free = foes.reduce((s, f) => s + Math.min(0, gap(at(f), c) / r - 7), 0), far = run.map(i => gap(at(i), c) / r).sort((a, b) => a - b).slice(0, 2).reduce((a, b) => a + b, 0), g = gap(A, c) / r, v = free * .6 - far * .12 - Math.max(0, 3.5 - g) * 2 - Math.max(0, g - 9); if (v > best) { best = v; q = c; } }
    let key = T.celeOf(doc), hug = null; const near = [...run].sort((x, y) => gap(at(x), A) - gap(at(y), A)); if (key === 'hoca') { const h = coach && coachAt(sc, { ...doc, cel: 0 }, n - 1, 0, box, doc.items.filter(i => i.t === 'e' && i.k === 'ball').map(i => [i.x, i.y])); if (h) { hug = [h.x, h.y]; q = [h.x, h.y + r * 1.15]; } else key = 'kucak'; } const K = CELE[key];
    if (K && K.form === 'corner') { const c = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => [box[0] + x * box[2], box[1] + y * box[3]]).sort((a, b) => gap(a, A) - gap(b, A))[0], m = [box[0] + box[2] / 2, box[1] + box[3] / 2]; q = [c[0] + Math.sign(m[0] - c[0]) * r * 1.5, c[1] + Math.sign(m[1] - c[1]) * r * 1.5]; }
    const lid = p => [clamp(p[0], box[0] - r * .6, box[0] + box[2] + r * .6), clamp(p[1], box[1] - r * .1, box[1] + box[3] + r * .6)], spot = (s, f) => lid([q[0] + S[0] * s * r + N[0] * f * r, q[1] + S[1] * s * r + N[1] * f * r]), side = p => (p[0] - q[0]) * S[0] + (p[1] - q[1]) * S[1], m = new Map(), late = i => Math.max(.25, ...(sc.ev.get(i.id) || []).filter(e => e.k < n - 1).map(e => Math.min(1.3, e.t1 - end - .15)));
    const go = (i, z, tr, o = {}) => { const a = at(i), d = gap(a, z), d0 = o.d0 ?? late(i), D = d < .01 ? 0 : clamp(d / (r * (o.v || 4.6)), .5, o.max || 2.6); m.set(i.id, { a, z, d, d0, D, mv: o.mv, spin: o.spin, face: o.face ?? az, f0: poseAt(sc, doc, i, n - 1, null).a, tr: tr(d0 + D, d0) }); return d0 + D; };
    let hold = [], solo = false, open = 0;
    if (!K) {
      run.sort((x, y) => gap(at(x), q) - gap(at(y), q)); const near = run.slice(0, 6); hold = near.slice(0, 2); if (hold.length === 1) hold.push(it); solo = !hold.length; if (solo) hold.push(it); hold.sort((x, y) => side(at(x)) - side(at(y)));
      if (!solo) hold.forEach((i, k) => { open = Math.max(open, go(i, spot(k ? 3.1 : -3.1, 0), e => [[e - .15, null], [e + .3, LIFT(k * 1.3)], [99, LIFT(k * 1.3)]])); });
      if (solo) open = go(it, q, (e, d0) => [[d0, null], [d0 + .4, PLANE], [e - .2, PLANE], [e + .25, SPREAD], [99, SPREAD]]); else if (!hold.includes(it)) go(it, spot(0, 2.9), (e, d0) => [[d0, null], [d0 + .4, PLANE], [e - .5, PLANE], [e - .2, KNEES], [99, KNEES]]);
      const L = near.slice(2).sort((x, y) => side(at(x)) - side(at(y))), half = Math.floor(L.length / 2); L.forEach((i, k) => { const s = k < half ? -(4.9 + 1.7 * (half - 1 - k)) : 4.9 + 1.7 * (k - half); go(i, spot(s, .5), e => [[e - .15, null], [e + .25, JOY(k * .37)], [99, JOY(k * .37)]]); });
    } else {
      // Golcü yerine koşar, yakındaki arkadaşları dizilir; koşarken kendine has kol hareketi varsa onu yapar.
      const mates = near.slice(0, K.max || (K.form === 'ring' ? 5 : 6)), own = (e, d0, f) => { const l = K.me(e, f); return K.run ? [[d0, null], [d0 + .35, K.run], [Math.max(d0 + .36, l[0][0]), K.run], ...l.slice(1)] : l; }, t0 = gap(A, q) / (r * 4.6), lag = K.lag || 0;
      const mvOf = e => K.mv && (c => { const [x, y] = K.mv(Math.max(0, c - e), S, N); return [x * r, y * r]; }), sp = f => K.spin && ((c, e) => K.spin(c, e, f)), joy = k => e => [[e - .15, null], [e + .25, JOY(k * .37)], [CAP, JOY(k * .37)]], mate = (k, f) => e => (K.mate ? K.mate(e, f) : K.same ? K.me(e, f) : joy(k)(e));
      // Aynı anda oynanan sevinçlerde herkes en geç gelene göre başlar.
      const all = Math.min(2.6, Math.max(t0, ...mates.map(i => gap(at(i), q) / (r * 4.6)), .5)) + .5, sync = f => K.sync || K.mv ? all : null;
      const place = (i, z, tr, o = {}) => { const e0 = go(i, z, tr, o), x = m.get(i.id), s0 = sync(); if (s0 !== null && s0 > e0) { x.D = Math.max(.5, s0 - x.d0); x.tr = tr(x.d0 + x.D, x.d0); return x.d0 + x.D; } return e0; };
      if (K.form === 'ring') { const l = [it, ...mates], R0 = Math.max(.92, l.length * .27), th = i => Math.atan2(at(i)[1] - q[1], at(i)[0] - q[0]); l.sort((x, y) => th(x) - th(y)); l.forEach((i, k) => { const a = az + Math.PI + k / l.length * 2 * Math.PI, z = lid([q[0] + Math.cos(a) * R0 * r, q[1] + Math.sin(a) * R0 * r]); open = Math.max(open, place(i, z, (e, d0) => own(e, d0, 0), { face: a + Math.PI })); }); }
      else if (K.form === 'row') { const l = [it, ...mates], w = K.gap * (l.length - 1) / 2; l.forEach((i, k) => { open = Math.max(open, place(i, spot(w - k * K.gap - (K.mv ? 2 : 0), 0), e => (k ? mate(k, 0) : K.me)(e, 0), { face: az + Math.PI / 2, mv: mvOf(all) })); }); }
      else if (K.form === 'coach') { const a0 = Math.PI / 2; open = go(it, q, e => K.me(e), { face: -a0 }); mates.forEach((i, k) => { const a = a0 + (k % 2 ? 1 : -1) * (.5 + .55 * (k >> 1)), z = [hug[0] + Math.cos(a) * r * 2.7, hug[1] + Math.sin(a) * r * 2.7]; go(i, lid(z), joy(k), { face: a + Math.PI }); }); }
      else {
        const g = K.gap || 1.9, line = K.form === 'line', f0 = line ? 0 : 1.1, circle = K.loop && (c => { const w = Math.max(0, c - all) * 1.5; return [(N[0] * Math.sin(w) + S[0] * (1 - Math.cos(w))) * r * 2.1, (N[1] * Math.sin(w) + S[1] * (1 - Math.cos(w))) * r * 2.1]; }), slide = K.slide && ((c, e) => { const w = K.slide * r * (1 - (1 - clamp((c - e + .1) / 1.3, 0, 1)) ** 2); return [N[0] * w, N[1] * w]; });
        open = (K.loop ? place : place)(it, K.loop ? spot(-2.1, f0) : spot(0, K.slide ? -1 : f0), (e, d0) => own(e, d0, 0), { mv: circle || slide || mvOf(all), spin: K.loop ? c => Math.max(0, c - all) * 1.5 : sp(0) }); if (K.loop) { const x = m.get(it.id); x.D = Math.max(.5, all - x.d0); x.tr = own(x.d0 + x.D, x.d0, 0); }
        const L = mates.sort((x, y) => side(at(x)) - side(at(y))), half = L.length >> 1; L.forEach((i, k) => { const j = k < half ? -(half - k) : k - half + 1, wide = line ? g : K.loop ? 0 : 1.75, s1 = K.loop ? (j < 0 ? j * 1.7 - 3.2 : j * 1.7 + 3.2) : j * wide + (line ? 0 : Math.sign(j) * .5), f = lag * Math.abs(j); place(i, spot(s1, line ? K.back || 0 : -.7 - .15 * Math.abs(j)), mate(k, f), { mv: line ? mvOf(all) : null, spin: line && K.same ? sp(f) : null }); });
        if (K.end) { const l = [it, ...L].map(i => m.get(i.id)).sort((x, y) => side(y.z) - side(x.z))[0], tr = l.tr; l.tr = tr.map(([t, p]) => [t, typeof p === 'function' ? x => ({ ...p(x), ...K.end(x) }) : p]); }
      }
    }
    for (const i of team) if (!m.has(i.id)) { const f = (hash(i.id) % 10) / 10; go(i, at(i), (e, d0) => [[d0 + f * .4, null], [d0 + .3 + f * .4, JOY(f)], [99, JOY(f)]]); }
    foes.forEach((i, k) => { const a = at(i), s = side(a), f = (a[0] - q[0]) * N[0] + (a[1] - q[1]) * N[1], away = Math.abs(s) < 7.6 * r && Math.abs(f) < 3.6 * r, p = SAD[i.gk ? 2 : hash(i.id) % 3]; go(i, away ? spot(s / r + (s < 0 ? -1 : 1), -4.4) : a, e => [[e, null], [e + .6, p], [99, p]], { v: 2.4, max: 2.4, face: away ? az + Math.PI : poseAt(sc, doc, i, n - 1, null).a }); });
    return { m, hold: hold.map(i => i.id), solo, q: K && K.slide ? spot(0, .8) : hug ? [q[0], q[1] + r * .4] : q, open: open + .2, z: K && K.form !== 'row' && !K.loop ? .74 : K ? .9 : 1, hug: hug && open, heart: K && K.heart ? it.id : null };
  }

  // ---------- Yürüyüş ve koşu ----------
  /* Bir adım çifti, sağ ayağın yere değmesiyle başlar: [an, kalça, diz, bilek]. */
  const WALK = [[0, 27, 4, -9], [.14, 17, 17, 0], [.34, 0, 8, 0], [.5, -15, 10, 0], [.6, -17, 34, 24], [.73, 4, 62, 16], [.88, 25, 30, -6]], RUN = [[0, 34, 16, -4], [.12, 18, 38, -14], [.3, -19, 17, 30], [.42, -19, 60, 32], [.57, 14, 106, 20], [.74, 47, 86, 8], [.89, 47, 32, -4]];
  /** Çevrimin v anındaki değeri; noktalar arası yumuşaktır. */
  function cyc(T1, v, c) { const n = T1.length; v -= Math.floor(v); let i = n - 1; while (i && T1[i][0] > v) i--; const q = j => { const a = T1[(j + n) % n]; return [a[0] + Math.floor(j / n), a[c]]; }, [t0, a] = q(i - 1), [t1, b] = q(i), [t2, d] = q(i + 1), [t3, e] = q(i + 2), h = t2 - t1, w = (v - t1) / h, m1 = (d - a) / (t2 - t0) * h, m2 = (e - b) / (t3 - t1) * h, w2 = w * w, w3 = w2 * w; return (2 * w3 - 3 * w2 + 1) * b + (w3 - 2 * w2 + w) * m1 + (3 * w2 - 2 * w3) * d + (w3 - w2) * m2; }
  /** Bir adım çiftinin boyu (yarıçap birimi); hız da saniyede yarıçaptır. */
  const stride = v => 1.5 + 1.6 * clamp(v / 2.6, 0, 1) + .8 * clamp((v - 2.6) / 4, 0, 1);
  /** Bacaklar: ph adım (çift sayısı), run 0 yürüyüş 1 koşu, go hareket payı, f ileri/geri. */
  function gait(ph, run, go, f) { const o = {}, g = go * Math.min(1, Math.abs(f) + .15); for (const [s, d] of [['R', 0], ['L', .5]]) { const v = (f < -.2 ? -ph : ph) + d, at = c => cyc(WALK, v, c) * (1 - run) + cyc(RUN, v, c) * run; o['h' + s + 'f'] = at(1) * g; o['k' + s] = Math.max(2, at(2)) * go * (.4 + .6 * Math.min(1, Math.abs(f) + .15)); o['f' + s] = at(3) * g; } return o; }

  // ---------- Zaman ----------
  /** Her oyuncunun olayları: komut, vuruş anı, bakacağı yön. Plan tahta kurulurken bir kez çıkar. */
  function script(doc) {
    const pl = doc.plan || T.plan(doc), n = pl.n, r = pl.r, ev = new Map(), way = new Map(), acts = [], byId = new Map(doc.items.map(i => [i.id, i])), ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
    for (const p of doc.items) {
      if (p.t !== 'p' || !p.tr) continue; const l = [], d = [0]; for (let k = 1; k < n; k++) { const g = Math.hypot(p.tr[k][0] - p.tr[k - 1][0], p.tr[k][1] - p.tr[k - 1][1]) / r; d.push(d[k - 1] + g / stride(g / doc.frames[k].s)); } way.set(p.id, d);
      for (let k = 0; k < n; k++) {
        const key = p.ac && p.ac[k], a = T.ACTS[key], mv = MOVES[key]; if (!a || !mv) continue; const D = k < n - 1 ? doc.frames[k + 1].s : 1.2; let dir = null, side = 1, tc = pl.S[k], lead = 0, ball = null;
        for (const [id, B] of pl.balls) if (B.kick[k] === p || B.kick[k]?.id === p.id || B.take[k]?.id === p.id) ball = byId.get(id);
        if (a.k === 'kick') { lead = Math.min(.4 * D, a.lead || 0); tc += lead; if (ball && k < n - 1) dir = ang(ball.tr[k], ball.tr[k + 1]); if (key === 'topuk' || key === 'rovesata') dir = dir === null ? null : dir + Math.PI; }
        else if (key === 'calim') { const f = pl.feint.get(p.id + k); if (f) side = f.s; }
        else if (a.k === 'drop') tc += Math.min(.5, D * .6);
        else if (a.k === 'take' || key === 'pres' || key === 'kay') { tc = pl.S[Math.min(n - 1, k + 1)] + (k < n - 1 ? -T.rest(a, D) : D); const b = ball || doc.items.find(i => i.tr && i.t === 'e' && i.k === 'ball'); if (b && k < n - 1) { const me = p.tr[k + 1]; dir = a.k === 'take' && Math.hypot(b.tr[k][0] - me[0], b.tr[k][1] - me[1]) > r * 1.5 ? ang(me, b.tr[k]) : ang(me, b.tr[k + 1]); if (key === 'uc') { const q = b.tr[k + 1], x = Math.cos(dir), y = Math.sin(dir); side = -(q[0] - me[0]) * y + (q[1] - me[1]) * x >= 0 ? 1 : -1; } } }
        const tr = mv(lead, side, D), e = { key, a, k, tc, dir, tr, t0: tc + tr[0][0], t1: tc + tr[tr.length - 1][0] }; l.push(e);
        // Topun temas anındaki yeri: gövde ona göre hizalanır.
        if (ball && k < n - 1 && TOUCH[key]) { const q = ball.tr[a.k === 'take' ? k + 1 : k]; e.at = [q[0], q[1], Math.max(BALL, a.h || 0)]; }
        if (SLOW[key] && k < n - 1 && (ball || key === 'kay')) { const q = e.at || (ball || p).tr[k]; acts.push({ key, x: tc, v: SLOW[key][0], z: SLOW[key][1], p: q, dir: dir === null ? null : key === 'topuk' || key === 'rovesata' ? dir + Math.PI : dir, b: ball ? ball.id : null, hit: a.k !== 'run' && key !== 'tac' && key !== 'elat' && key !== 'yuvarla' }); }
      }
      ev.set(p.id, l);
    }
    for (const p of doc.items) if (p.ac && p.tr) for (let k = 0; k < n - 1; k++) { const f = p.ac[k] === 'calim' && pl.feint.get(p.id + k), o = f && f.foe; if (!o || (o.ac && o.ac[k]) || Math.hypot(o.tr[k][0] - o.tr[k + 1][0], o.tr[k][1] - o.tr[k + 1][1]) > r * .2) continue; const D = doc.frames[k + 1].s, dir = ang(o.tr[k], [(p.tr[k][0] + p.tr[k + 1][0]) / 2, (p.tr[k][1] + p.tr[k + 1][1]) / 2]), back = ang(o.tr[k], p.tr[k]), tr = MOVES.aldan(0, (-Math.sin(back) * f.N[0] + Math.cos(back) * f.N[1]) * f.s > 0 ? 1 : -1, D), tc = pl.S[k]; ev.get(o.id).push({ key: 'aldan', a: null, k, tc, dir: back, tr, t0: tc + tr[0][0], t1: tc + tr[tr.length - 1][0] }); }
    // Golden sonra oyun sürüyorsa golcü, bitiyorsa takımı; işi olmayan durduğu yerde sevinir.
    const fin = T.finale(doc); for (const c of T.cues(doc)) if (c.k === 'goal' && c.t < n - 1) { const g = byId.get(c.p); for (const p of doc.items) if (g && p.t === 'p' && p.tr && (p.id === g.id || (fin && p.team === g.team)) && !(p.ac && p.ac[c.t]) && Math.hypot(p.tr[c.t][0] - p.tr[c.t + 1][0], p.tr[c.t][1] - p.tr[c.t + 1][1]) < r * .2) { const D = Math.min(1.8, doc.frames[c.t + 1].s), tr = MOVES.sevin(0, 1, D), tc = pl.S[c.t] + (p.id === g.id ? .35 : .1); ev.get(p.id).push({ key: 'sevin', a: T.ACTS.sevin, k: c.t, tc, dir: null, tr, t0: tc, t1: tc + tr[tr.length - 1][0] }); } }
    return { pl, ev, way, acts: acts.sort((a, b) => a.x - b.x) };
  }
  const secs = (sc, doc, t) => { const n = sc.pl.n, k = Math.min(Math.floor(t), n - 2); return sc.pl.S[k] + (t - k) * doc.frames[k + 1].s; };
  function track(tr, x, base) {
    let j = 0; while (j < tr.length - 2 && tr[j + 1][0] <= x) j++; const [ta, a] = tr[j], [tb, b] = tr[j + 1], w0 = clamp((x - ta) / Math.max(.001, tb - ta), 0, 1), w = tb === 0 && j ? w0 ** 1.7 : ta === 0 && j ? 1 - (1 - w0) ** 1.7 : smooth(w0), pa = typeof a === 'function' ? a(x) : a, pb = typeof b === 'function' ? b(x) : b, o = {};
    for (const k of KEYS) { const f = pa && k in pa ? pa[k] : pa && !ARMS.has(k) && k[0] !== 'h' && k[0] !== 'k' ? 0 : base[k], g = pb && k in pb ? pb[k] : pb && !ARMS.has(k) && k[0] !== 'h' && k[0] !== 'k' ? 0 : base[k]; o[k] = f + (g - f) * w; } return o;
  }
  const ARMS = new Set(['sRf', 'sRa', 'eR', 'sLf', 'sLa', 'eL', 'wR', 'wL']);
  /** Temas noktası topa değsin diye gövdenin kayması [x, yukarı, z] (yarıçap birimi); her hareket için bir kez bulunur. */
  function fix(sc, doc, it, e) {
    if (e.fix) return e.fix; e.fix = [0, 0, 0]; const T0 = TOUCH[e.key], n = sc.pl.n; let k = 0; while (k < n - 2 && sc.pl.S[k + 1] <= e.tc) k++; const u = sc.pl.r * .98, q = poseAt(sc, doc, it, Math.min(n - 1, k + (e.tc - sc.pl.S[k]) / doc.frames[k + 1].s), null, e); solve(q, u);
    const hand = !T0[0] || !T0[0].length, v = hand ? hands(false) : new H.Vector3(...T0[1]).applyMatrix4(J[T0[0]]), f = hand ? [0, 0] : T0[2], g = BALL * u, d = [e.at[0] - Math.cos(q.a) * f[0] * g - v.x, e.at[2] * u - f[1] * g - v.y, e.at[1] - Math.sin(q.a) * f[0] * g - v.z], l = Math.hypot(d[0], d[2]) / u, c = l > 4.5 ? 4.5 / l : 1;
    return (e.fix = [d[0] / u * c, T0[3] ? d[1] / u : 0, d[2] / u * c]);
  }
  /** Oynatma hızı (1 = olağan): vuruş anlarında ağırlaşır. x: sn. */
  const slow = (sc, x) => sc.acts.reduce((m, e) => Math.min(m, 1 - (1 - e.v) * smooth((x - e.x + .42) / .2) * smooth((e.x + .3 - x) / .2)), 1);
  /** Ağırlaşmanın oyuna eklediği süre (sn). */
  function extra(sc) { const e = sc.pl.S[sc.pl.n - 1]; let s = 0; for (let x = .02; x < e; x += .04) s += .04 * (1 / slow(sc, x) - 1); return s; }
  /** Kameranın yaklaşacağı an: { w: 0-1, p: yer, dir } ya da null. */
  function focus(sc, x) { let W = 0, m = 0, px = 0, py = 0, b = null; for (const e of sc.acts) { const w = e.z * smooth((x - e.x + 1) / .55) * smooth((e.x + .85 - x) / .5); if (w <= 0) continue; W += w; px += e.p[0] * w; py += e.p[1] * w; if (w > m) { m = w; b = e; } } return b ? { w: m, p: [px / W, py / W], dir: b.dir } : null; }
  const turn = (a, b, w) => a + (((b - a) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI) * w;

  /** Oyuncunun t anındaki duruşu: { p, a (bakış, radyan) }. balls: bekleyen oyuncu en yakın topa bakar. */
  function poseAt(sc, doc, it, t, balls, raw) {
    const r = T.radius(doc), cel = doc.cel && sc && sc.fin ? sc.fin.m.get(it.id) : null, C = cel ? doc.cel : 0, own = Number.isFinite(it.dir) && !cel ? it.dir * RAD : null, def = T.dirOf(it) * RAD; let pos = sc ? T.posAt(sc.pl, doc.frames, it, t) : [it.x, it.y], face = own ?? def, vx = 0, vy = 0, ph = 0, x = 0, ax = 0, ay = 0;
    // Top eldeyken (yakaladığı andan sonra da) kendi elindeki topa dönmez.
    const held = sc && [...sc.pl.balls.values()].some(B => { const n = sc.pl.n, k = Math.min(Math.floor(t), n - 2), D = doc.frames[k + 1].s, tk = B.take[k], a = tk && T.actOf(tk, k); return (B.hold[t >= n - 1 ? n - 1 : k] || {}).id === it.id || (a && a.hand && tk.id === it.id && (t - k) * D >= D - T.rest(a, D)); });
    if (own === null && !held && balls && balls.length) { let b = null, d = 1e9; for (const q of balls) { const g = Math.hypot(q[0] - pos[0], q[1] - pos[1]); if (g < d) { d = g; b = q; } } if (d > r * .6) face = Math.atan2(b[1] - pos[1], b[0] - pos[0]); }
    if (sc) {
      x = secs(sc, doc, t); const n = sc.pl.n, k = Math.min(Math.floor(t), n - 2), h = .14 / doc.frames[k + 1].s, t0 = Math.max(0, t - h), t1 = Math.min(n - 1, t + h), a = T.posAt(sc.pl, doc.frames, it, t0), b = T.posAt(sc.pl, doc.frames, it, t1), dt = secs(sc, doc, t1) - secs(sc, doc, t0) || 1; vx = (b[0] - a[0]) / dt; vy = (b[1] - a[1]) / dt; if (t0 > 0 && t1 < n - 1 && !cel) { ax = (b[0] - 2 * pos[0] + a[0]) / .02; ay = (b[1] - 2 * pos[1] + a[1]) / .02; }
      const w = sc.way.get(it.id), L = w[k + 1] - w[k], q = it.tr[k], e = it.tr[k + 1], c = Math.hypot(e[0] - q[0], e[1] - q[1]); ph = (w[k] + (c ? Math.min(1, Math.hypot(pos[0] - q[0], pos[1] - q[1]) / c) * L : 0));
      if (cel) { const u = cel.D ? clamp((C - cel.d0) / cel.D, 0, 1) : 0, e = u * u * (3 - 2 * u), V = cel.D ? cel.d / cel.D : 0, w1 = V * 6 * u * (1 - u), l = cel.d || 1; x = sc.pl.S[n - 1] + C; pos = [cel.a[0] + (cel.z[0] - cel.a[0]) * e, cel.a[1] + (cel.z[1] - cel.a[1]) * e]; vx = (cel.z[0] - cel.a[0]) / l * w1; vy = (cel.z[1] - cel.a[1]) / l * w1; ph += cel.d * e / (r * 3.1) * Math.min(1, 6 * r / (V || 1)); face = turn(cel.f0, cel.face, smooth((C - cel.d0) / .5)); if (cel.mv) { const o = cel.mv(C, cel.d0 + cel.D); pos = [pos[0] + o[0], pos[1] + o[1]]; } }
    }
    let sx = 0, sy = 0, sz = 0; const v = Math.hypot(vx, vy), run = clamp(v / (r * 2.6), 0, 1), go = smooth(v / (r * .9)); if (own === null && go > 0) face = turn(face, Math.atan2(vy, vx), go);
    const f = go ? Math.cos(Math.atan2(vy, vx) - face) : 1, sd = go ? Math.sin(Math.atan2(vy, vx) - face) : 0, s = Math.sin(ph * 2 * Math.PI), arm = Math.cos((ph - .3) * 2 * Math.PI) * (f < -.2 ? -1 : 1), gk = it.gk && !go ? 1 : 0, st = 1 - go, h = hash(it.id), st2 = (h % 2 ? 1 : -1) * (3 + h % 5) * st * (1 - gk), fly = ((ph - Math.floor(ph)) % .5 - .3) / .2, G1 = gait(ph, run, go, f);
    // Hızlanırken öne, yavaşlarken arkaya, dönerken içeri yatar; dururken soluk alır, ağırlığını değiştirir.
    const cf = Math.cos(face), sf = Math.sin(face), la = clamp((ax * cf + ay * sf) / (r * 16), -1, 1) * go, ls = clamp((ay * cf - ax * sf) / (r * 16), -1, 1) * go, br = Math.sin(x * 2.2 + h % 7) * st, sw = Math.sin(x * .9 + h % 5) * st;
    let P = { rx: 0, ry: .1 * run * go * (fly > 0 ? Math.sin(Math.PI * fly) : 0), rp: 0, rr: sd * 7 * run + ls * 13 + sw * 1.2, tp: 5 + 9 * run * f * go + la * 11 + gk * 9 + br * .8, tt: -(4 + 7 * run) * arm * go * f + sw * 3, hp: -6 * run * go - la * 5, hRf: G1.hRf + (8 + st2) * st + gk * 14, hRa: 5 + 12 * Math.abs(sd) * go * s + gk * 6 + 2 * st, kR: G1.kR + 13 * st + gk * 25, hLf: G1.hLf + (8 - st2) * st + gk * 14, hLa: 5 - 12 * Math.abs(sd) * go * s + gk * 6 + 2 * st, kL: G1.kL + 13 * st + gk * 25,
      sRf: (20 + 26 * run) * arm * go * f + (5 + sw * 2) * st + gk * 18, sRa: 9 + 3 * st + br + gk * 14, eR: (16 + 72 * run + 12 * run * arm) * go + 24 * st + gk * 34, sLf: -(20 + 26 * run) * arm * go * f + (5 - sw * 2) * st + gk * 18, sLa: 9 + 3 * st + br + gk * 14, eL: (16 + 72 * run - 12 * run * arm) * go + 24 * st + gk * 34, wR: 12 * run * go, wL: 12 * run * go, fR: G1.fR, fL: G1.fL, oR: 8 * st, oL: 8 * st };
    if (held && !cel) P = { ...P, ...HOLD }; const evs = sc ? sc.ev.get(it.id) : null;
    if (evs) for (const e of evs) if (x > e.t0 && x < e.t1 && !(cel && e.k === sc.pl.n - 1)) { P = track(e.tr, x - e.tc, P); if (e.dir !== null) face = turn(face, e.dir, smooth(Math.min((x - e.t0) / .22, (e.t1 - x) / .3))); if (e.at && e !== raw) { const o = fix(sc, doc, it, e), w = smooth((x - e.t0) / Math.max(.1, e.tc - .05 - e.t0)) * smooth((e.t1 - x) / Math.max(.1, e.t1 - e.tc - .12)), h = smooth((x - e.tc + .3) / .28) * smooth((e.tc + .34 - x) / .26); sx += o[0] * w; sz += o[2] * w; sy += o[1] * h; } }
    if (cel && C > cel.tr[0][0]) P = track(cel.tr, C, P); if (cel && cel.spin) face += cel.spin(C, cel.d0 + cel.D);
    if (sy) P.ry = Math.max(0, P.ry + sy); const R1 = r * .98; return { p: P, a: face, x: pos[0] + sx * R1, y: pos[1] + sz * R1 };
  }

  // ---------- Saha kenarındaki hoca ----------
  const TALK = { ...arms(18, 12, 70), sLf: 34, sLa: 4, eL: 84 }, w8 = (t, v) => Math.sin(t * v);
  const TEACH = [
    [3, t => ({ ...TALK, tp: 6, tt: 14, sRf: 92 + 5 * w8(t, 5), sRa: 6 + 14 * w8(t, 2.4), eR: 4 })], // gösterir
    [2.6, t => ({ ...TALK, tp: 12, hp: -8, hRf: 16, kR: 22, hLf: -8, kL: 10, sRf: 62 + 34 * w8(t, 7), sRa: 16, eR: 26 - 20 * w8(t, 7) })], // çıkın, ileri
    [2.4, t => ({ ...TALK, tp: 10 + 3 * w8(t, 9), hp: -12, sRf: 112, sRa: -18, eR: 118 })], // seslenir
    [2.6, t => ({ ...TALK, tp: 16, hp: 24, sRf: 52 + 6 * w8(t, 6), sRa: -26, eR: 74 + 8 * w8(t, 6), sLf: 48, eL: 76 })], // tahtasında anlatır
    [2.4, t => ({ ...TALK, tp: 8, ...legs(10, 20, 8), sRf: 58 + 12 * w8(t, 6), sRa: 24, eR: 14 })], // sakin olun
    [2.2, t => ({ ...TALK, tt: -10, sRf: 70, sRa: 58 + 30 * w8(t, 5), eR: 30 })], // açılın
  ], CYC = TEACH.reduce((a, q) => a + q[0], 0);
  /** Hoca topun hizasında çizgi boyunca yürür, oyuna döner ve anlatır. clock: gerçek saniye (duran tahtada da canlıdır). */
  function coachAt(sc, doc, t, clock, box, balls) {
    const r = T.radius(doc), y = box[1] - r * 1.05, mid = box[0] + box[2] / 2, bl = doc.items.find(i => i.t === 'e' && i.k === 'ball' && i.tr), lim = Math.min(box[2] * .3, r * 11), X = q => { if (!sc || !bl) return mid + (balls.length ? clamp(balls[0][0] - mid, -lim, lim) * .6 : 0); let s = 0; const e = sc.pl.S[sc.pl.n - 1], c = Math.min(e, secs(sc, doc, q)); for (let j = 0; j < 9; j++) { const z = clamp(c + (j - 5) * .45, 0, e); let k = 0; while (k < sc.pl.n - 2 && sc.pl.S[k + 1] < z) k++; s += T.posAt(sc.pl, doc.frames, bl, k + (z - sc.pl.S[k]) / doc.frames[k + 1].s)[0]; } return mid + clamp(s / 9 - mid, -lim, lim) * .6; };
    const x = X(t); let v = 0; if (sc && bl && !doc.cel) { const k = Math.min(Math.floor(t), sc.pl.n - 2), h = .1 / doc.frames[k + 1].s, a = Math.max(0, t - h), b = Math.min(sc.pl.n - 1, t + h); v = (X(b) - X(a)) / (secs(sc, doc, b) - secs(sc, doc, a) || 1); }
    const to = balls[0] || [mid, box[1] + box[3] / 2], look = Math.atan2(to[1] - y, to[0] - x), go = smooth(Math.abs(v) / (r * .9)), f = Math.cos((v < 0 ? Math.PI : 0) - look), G1 = gait(x / (r * 1.5) * (v < 0 ? -1 : 1), 0, go, f);
    const base = { wR: 0, wL: 0, oR: 8 * (1 - go), oL: 8 * (1 - go), rx: 0, ry: 0, rp: 0, rr: 0, tp: 4, tt: 0, hp: 0, hRa: 6, hLa: 6, ...G1, kR: G1.kR + 6 * (1 - go), kL: G1.kL + 6 * (1 - go), ...TALK };
    let P; if (doc.cel && sc && sc.fin) P = track([[0, null], [.3, JOY(.2)], [99, JOY(.2)]], doc.cel, base); else { let q = clock % CYC, j = 0; while (q > TEACH[j][0]) { q -= TEACH[j][0]; j++; } const D = TEACH[j][0], g = TEACH[j][1]; P = track([[0, null], [.4, g], [D - .35, g], [D, null]], q, base); if (go > .1) for (const k of ['hRf', 'hRa', 'kR', 'hLf', 'hLa', 'kL', 'fR', 'fL']) P[k] = base[k]; }
    if (doc.cel && sc && sc.fin && sc.fin.hug) { const h = sc.fin.hug, e = smooth((doc.cel - .1) / .5); P = track([[0, null], [Math.max(.3, h - .5), { ...arms(40, 62, 20), hp: -6 }], [h + .25, { tp: 12, hp: 8, ...arms(82, -16, 46) }], [99, { tp: 12, hp: 8, ...arms(82, -16, 46) }]], doc.cel, base); return { p: P, a: turn(look, Math.PI / 2, e), x, y }; }
    return { p: P, a: look, x, y };
  }
  /** Hocanın eşofmanı ve kulüp beresi (cut 5); ten rengi ada göre dağılan rastgele tondur. */
  /** Kulüp rengi: beyaz üstünde de okunan ton. */
  const clubInk = () => { const c = T.club ? T.club() : { c1: '#0F1728', c2: '#0CAEC8' }; return T.lum(c.c1) > .72 ? (T.lum(c.c2) > .72 ? '#28474E' : c.c2) : c.c1; };
  const coachColors = n => { const s = SKIN[hash(n) % 5], k = clubInk(), d = T.tone(k, .55); return { cut: 5, type: 1, kit: '#FFFFFF', trim: k, short: d, skin: s, hair: k, dark: '#1B2A2E', hand: s, sock: d, boot: '#FFFFFF', elbow: '#FFFFFF', fore: '#FFFFFF', knee: d }; };

  // ---------- Eklemler ----------
  const eu = { x: 0, y: 0, z: 0, order: 'YXZ' }, tmp = new H.Matrix4(), spin = new H.Matrix4(), M = () => new H.Matrix4(), J = { root: M(), pelvis: M(), torso: M(), head: M(), armR: M(), armL: M(), foreR: M(), foreL: M(), thighR: M(), thighL: M(), shinR: M(), shinL: M(), footR: M(), footL: M() }, pt = new H.Vector3();
  function jnt(out, par, x, y, z, rz, rx = 0, ry = 0) { eu.x = rx * RAD; eu.y = ry * RAD; eu.z = rz * RAD; tmp.makeRotationFromEuler(eu); tmp.setPosition(x, y, z); return out.multiplyMatrices(par, tmp); }
  const SOLE = [[-.05, -.07, .04], [.06, -.075, .036], [.19, -.082, .03]], LOWP = [...['footR', 'footL'].flatMap(f => SOLE.map(([x, y, r]) => [f, x, y, 0, r])), ['shinR', .02, 0, 0, .075], ['shinL', .02, 0, 0, .075], ['pelvis', -.05, -.07, .08, .12], ['pelvis', -.05, -.07, -.08, .12], ['torso', 0, CHEST - .05, SH, .09], ['torso', 0, CHEST - .05, -SH, .09], ['torso', -.02, .2, 0, .13], ['foreR', 0, -FORE - .04, 0, .03], ['foreL', 0, -FORE - .04, 0, .03], ['head', 0, .25, 0, .15]];
  const I = M(), basis = M();
  /** Duruşu eklem matrislerine çevirir; en alttaki nokta yere değer, zıplama (ry) üstüne eklenir. Dünya: ölçek u. */
  function solve(q, u) {
    const p = q.p, build = y => { eu.x = p.rr * RAD; eu.y = 0; eu.z = -p.rp * RAD; tmp.makeRotationFromEuler(eu); tmp.setPosition(p.rx, y, 0); J.root.copy(basis).multiply(tmp); };
    basis.copy(I); build(HIP); limbs(p); let lo = 9; for (const [j, x, y, z, r] of LOWP) lo = Math.min(lo, pt.set(x, y, z).applyMatrix4(J[j]).y - r);
    eu.x = eu.z = 0; eu.y = -q.a; basis.makeRotationFromEuler(eu); pt.set(u, u, u); basis.scale(pt); basis.setPosition(q.x, 0, q.y); build(HIP - lo + p.ry); limbs(p); return J;
  }
  function limbs(p) {
    J.pelvis.copy(J.root); jnt(J.torso, J.root, 0, .06, 0, -p.tp, 0, p.tt); jnt(J.head, J.torso, 0, CHEST + .075, 0, -p.hp + p.tp * .35, 0, -p.tt * .7);
    jnt(J.armR, J.torso, 0, CHEST - .05, SH, p.sRf, -p.sRa); jnt(J.armL, J.torso, 0, CHEST - .05, -SH, p.sLf, p.sLa); jnt(J.foreR, J.armR, 0, -ARM, 0, p.eR, 0, p.wR || 0); jnt(J.foreL, J.armL, 0, -ARM, 0, p.eL, 0, p.wL || 0);
    leg('R', 1, p.hRf, p.hRa, p.kR, p.fR || 0, p.oR || 0, p); leg('L', -1, p.hLf, p.hLa, p.kL, p.fL || 0, p.oL || 0, p);
  }
  /** Bacak: ayak basarken yere paralel kalmaya çalışır, havadaki bacakta gevşer. */
  function leg(s, q, hf, ha, k, f, o, p) {
    const th = J['thigh' + s], sh = J['shin' + s]; jnt(th, J.root, 0, 0, q * HP, hf, -q * ha); if (o) th.multiply(spin.makeRotationY(-q * o * RAD)); jnt(sh, th, 0, -THIGH, 0, -k, q * ha * .8);
    const lean = hf - k - p.rp, air = smooth((k - 45) / 45) + smooth((p.ry - .12) / .3), auto = clamp(-lean, -32, 16) * (1 - Math.min(1, air)) - 24 * Math.min(1, air), w = Math.min(1, Math.abs(f) / 12); jnt(J['foot' + s], sh, 0, -ANK, 0, auto * (1 - w) - f * w);
  }
  /** Son çözülen figürün elleri arası (iki el) ya da sağ avucu, dünya konumu. */
  function hands(one) { const a = new H.Vector3(.1, -FORE - .06, 0).applyMatrix4(J.foreR); return one ? a : a.lerp(pt.set(.1, -FORE - .06, 0).applyMatrix4(J.foreL), .5); }

  // ---------- Top ----------
  const endH = (B, k, n) => { const tk = B.take[k], nk = k + 1 < n ? B.kick[k + 1] : null, a = tk && T.actOf(tk, k), b = nk && T.actOf(nk, k + 1); if (a) return a.h; if (b && b.pre) return b.h; const kk = B.kick[k], c = kk && T.actOf(kk, k); return c && c.to === 'goal' && c.z !== 'yer' ? .85 : 0; };
  /** Topun t anındaki dünya konumu [x, yükseklik, z]. Alınan top adım bitmeden gelir, kalan sürede yere iner. */
  function ballAt(sc, doc, b, t, u) {
    const g = BALL * u, xy = [b.x, b.y]; if (!sc || !b.tr) return [xy[0], g, xy[1]]; const pl = sc.pl, B = pl.balls.get(b.id), n = pl.n; if (!B) return [xy[0], g, xy[1]];
    const k = Math.min(Math.floor(t), n - 2), D = doc.frames[k + 1].s, v = (t - k) * D, by = i => doc.items.find(p => p.id === i.id), grip = (p, tt, one) => { solve(poseAt(sc, doc, by(p), tt, null), u); return hands(one); };
    const kp = B.kick[k], ka = kp && T.actOf(kp, k), h0 = B.hold[k], tk = B.take[k], ta = tk && T.actOf(tk, k), Z = T.rest(ta, D), nk = B.kick[k + 1], na = k + 1 < n && nk && T.actOf(nk, k + 1), low = na && na.pre ? na.h * u : 0, lead = ka ? ka.k === 'drop' ? Math.min(.5, D * .6) : Math.min(.4 * D, ka.lead || 0) : 0, one = kp && (kp.ac[k] === 'elat' || kp.ac[k] === 'yuvarla'), rel = kp && kp.ac[k] === 'degaj' ? Math.max(0, lead - .3) : lead;
    let p; if (h0 && (!ka || v < rel)) { const q = grip(h0, t, one && v > rel * .45); return [q.x, Math.max(g, q.y), q.z]; }
    const z1 = endH(B, k, n) * u;
    if (ka && ka.k === 'kick') {
      const w = clamp((v - lead) / Math.max(.01, D - Z - lead), 0, 1), z0 = (ka.h || 0) * u, a = b.tr[k], e = b.tr[k + 1], len = Math.hypot(a[0] - e[0], a[1] - e[1]), top = ka.z === 'hava' ? clamp(len * .16, u * .9, u * 3.4) : ka.z === 'kisa' ? len * .05 : ka.z === 'sut' ? len * .025 : 0;
      p = [xy[0], z0 + (z1 - z0) * w + 4 * top * w * (1 - w), xy[1]];
      if (h0) { const from = grip(h0, k + rel / D, one), s = rel < lead && v < lead ? smooth((v - rel) / (lead - rel)) : 1 - (1 - smooth(w / .22)) * (rel < lead ? 0 : 1); p = [from.x + (p[0] - from.x) * s, from.y + (p[1] - from.y) * s, from.z + (p[2] - from.z) * s]; }
    } else {
      const pz = k && !B.take[k - 1] ? endH(B, k - 1, n) * u : 0, held = k && B.take[k - 1] && T.actOf(B.take[k - 1], k - 1).hand; p = [xy[0], held ? 0 : Math.max(0, pz * (1 - (v / .4) ** 2)), xy[1]]; if (ka && h0) { const from = grip(h0, k + rel / D, false), s = smooth((v - rel) / .15); p = [from.x + (p[0] - from.x) * s, from.y * (1 - s) + g * s, from.z + (p[2] - from.z) * s]; } if (ta) p[1] = Math.max(p[1], z1 * smooth((v - (D - Z) * .7) / (D * .3)));
      const jp = doc.items.find(i => i.t === 'p' && i.ac && i.ac[k] === 'sektir' && Math.hypot(i.x - xy[0], i.y - xy[1]) < u * 3); if (jp) { const f = (v / JUG) % 1, s = smooth(v / .2) * smooth((D - v) / .15); p[1] = (.5 + 1.1 * 4 * f * (1 - f)) * u * s; }
    }
    // Göğüsten ya da ayaktan aşağı düşer, küçük bir kez seker.
    if (ta && !ta.hand && v > D - Z) { const w = (v - D + Z) / Z; p[1] = Math.max(g, low + (z1 - low) * Math.max(0, 1 - (w / .7) ** 2) + (low ? 0 : u * .16 * Math.sin(Math.PI * clamp((w - .7) / .3, 0, 1)))); }
    if (ta && ta.hand) { const s = smooth((v - D + Z + .16) / .16); if (s > 0) { const q = grip(tk, t, false); p = [p[0] + (q.x - p[0]) * s, p[1] + (q.y - p[1]) * s, p[2] + (q.z - p[2]) * s]; } }
    p[1] = Math.max(g, p[1]); return p;
  }

  // ---------- Görünüş ----------
  const SKIN = ['#E8B995', '#D9A27A', '#F0C8A8', '#C98F64', '#E3AE87'], HAIR = ['#2A1D17', '#1B1512', '#3E2A1E', '#54382A', '#241A18'], BOOT = ['#FFFFFF', '#16282C', '#FF8A3D', '#FFD43B'], hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  /** Oyuncunun renkleri. Ten ve saç kişiye göre değil, öğe kimliğine göre dağıtılan rastgele tonlardır. */
  function colors(doc, it) { const t = doc.teams[it.team] || doc.teams.a, kit = it.vest || (it.gk ? t.gk : t.color), h = hash(it.id), light = T.lum(kit) > .75, skin = SKIN[h % 5]; return { cut: (h >>> 9) % 5, kit, trim: light ? clubInk() : '#FFFFFF', short: light ? '#28474E' : '#F4F8F9', skin, hair: HAIR[(h >>> 3) % 5], dark: '#1B2A2E', hand: it.gk ? '#F4F8F9' : skin, sock: kit, fore: it.gk ? kit : skin, elbow: it.gk ? kit : skin, knee: skin, boot: BOOT[(h >>> 6) % 4] }; }
  /** Gövde yüzeyinin örüldüğü duruş: kollar ve bacaklar açık, kök başlangıçta. */
  function bind() { const p = { rx: 0, ry: 0, rp: 0, rr: 0, tp: 0, tt: 0, hp: 0, ...legs(0, 0, 13), ...arms(0, 52, 0), fR: 0, fL: 0 }; J.root.identity(); limbs(p); return Object.fromEntries(Object.entries(J).map(([k, m]) => [k, m.clone()])); }
  root.bttFigur = { secs, slow, extra, focus, MOVES, BALL, K: { THIGH, SHIN, CHEST, ARM, FORE, SH }, FORE, finale, coachAt, coachColors, script, poseAt, solve, hands, ballAt, bind, colors, J };
})(window);
