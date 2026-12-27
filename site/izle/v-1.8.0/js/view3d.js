/* Taktik Tahtası 3 boyutlu sahne. Kitaplık three.js'te, gövde beden.js'te, hareketler figur.js'tedir; hepsi 3D ilk açılınca yüklenir.
 * Saha, çizimler, yazılar, merdiven ve çember düz tahtanın kendi çizimidir ve yere kaplanır; böylece iki görünüm birbirinden ayrılmaz.
 * Dünya: tahtanın x'i sağa (X), y'si öne (Z), yükseklik Y; hepsi metre.
 * edit: çizim ekranı 3D'de çalışırken sahne parça parça yenilenir (stage saha ve tribün, equips malzeme, team oyuncu ve top); dokunmayı ekran yönetir. */
(root => {
  'use strict';
  const T = root.bttCore, H = root.bttThree, G = root.bttFigur, RAD = Math.PI / 180, FLAT = ['ladder', 'ring'], clamp = T.clamp, mix = (a, b, w) => a + (b - a) * w;
  /** Kulüp renkleri: c1 ana renk, k koyusu, a açığı, on üstündeki yazı, ink beyaz zeminde okunan renk. */
  const club = () => { const c = T.club(), white = T.lum(c.c1) > .72, ink = white ? (T.lum(c.c2) > .72 ? '#17323A' : c.c2) : c.c1; return { name: (c.name || tr("bulut_taktik_tahtam")).toLocaleUpperCase(BTT_LC), c1: c.c1, c2: c.c2, k: T.tone(c.c1, .8), kk: T.tone(c.c1, .62), a: T.tone(c.c1, 1.62), on: white ? '#17323A' : '#FFFFFF', ink }; };
  const VIEWS = { side: { label: tr("tribun"), az: 90, po: 52 }, tv: { label: tr("yayin"), az: 90, po: 70, f: 1, fov: 23 }, goal: { label: tr("kale_arkasi"), az: 180, po: 52 }, top: { label: tr("tepeden"), az: 90, po: 2 }, ball: { label: tr("u3_top"), az: 90, po: 70, f: 1, fov: 34 }, eye: { label: tr("oyuncu_2"), az: 180, po: 74, f: 1 }, me: { label: tr("gozunden"), po: 84, f: 1 }, ask: { hide: 1, po: 40, f: 1 } };
  const mat = c => new H.MeshLambertMaterial({ color: c }), m4 = new H.Matrix4(), q4 = new H.Quaternion(), v3 = new H.Vector3(), s3 = new H.Vector3(), UP = new H.Vector3(0, 1, 0);

  /** Hava ve ışık: ekranda ve dışa aktarmada ortak. */
  const FX = { night: false, rain: false, coach: true, near: true };
  /** o: { players: adres → hazır görsel, onLost: görüntü düşerse, tap: tek dokunuş (olay), out: dışa aktarma (sabit boyut, düğme payı yok), edit: çizim ekranı, after: her çizimden sonra } */
  function create(cv, o = {}) {
    const R = new H.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'low-power' }), sc = new H.Scene(), cam = new H.PerspectiveCamera(40, 1, .5, 900), BD = root.bttBeden, body = BD.build(G.bind(), G.K);
    const amb = new H.HemisphereLight('#FFFFFF', '#6F9A86', 1.75); sc.add(amb); const sun = new H.DirectionalLight('#FFF6E6', 2.2); sc.add(sun, sun.target); R.shadowMap.enabled = true; R.shadowMap.type = H.PCFShadowMap; sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const C = { az: 90, po: 52, d: 100, x: 0, y: 0, z: 0, d0: 100, f: null, oa: 0, op: 0, go: null, span: 20 }; let W = 1, HH = 1, dpr = o.out ? 1 : Math.min(2, root.devicePixelRatio || 1), box = [0, 0, 105, 68], grp = null, tm = null, eq = null, into = null, sig = {}, notes = [], B = null, raf = 0, dead = false, low = !o.out && ((root.navigator.hardwareConcurrency || 8) < 5 || (root.navigator.deviceMemory || 8) < 4), slow = 0, last = 0, anim = 0, snap = true, live = false;
    const free = g => { if (g === tm && B && B.bones) { for (const e of B.lod) e.dispose(); B.bones.dispose(); B.nums.dispose(); B.bones = null; } if (g === grp && B && B.blades) B.blades.dispose(); g.traverse(m => { if (m.geometry) m.geometry.dispose(); for (const k of [].concat(m.material || [])) { if (k.map && !(k.map.userData && k.map.userData.keep)) k.map.dispose(); k.dispose(); } if (m.isInstancedMesh) m.dispose(); }); };
    const paint = () => { if (!raf && !dead) raf = requestAnimationFrame(now); };
    const tex = c => { const t = new H.CanvasTexture(c); t.colorSpace = H.SRGBColorSpace; t.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy()); return t; };

    // ---------- Yer ----------
    function ground(doc) {
      const [, , w, h] = T.area(doc), c = B.gc, g = c.getContext('2d'), d = { ...doc, pitch: { ...doc.pitch, orient: 'h' }, mark: false, full: doc, items: doc.items.filter(i => i.t === 's' || (i.t === 'e' && FLAT.includes(i.k))) };
      const v = T.render(g, d, c.width, c.height); B.fi = doc.fi; B.gd = doc.t; B.ga = performance.now(); B.gt.needsUpdate = true; return { v, w, h };
    }
    // ---------- Oyuncu etiketi: düz tahtadaki daire, numara ve ad ----------
    function label(doc, it, name) {
      const c = document.createElement('canvas'); c.width = 320; c.height = 160; const g = c.getContext('2d'), d = { ...doc, show: { ...doc.show, dirs: false } }, w = { v: false, s: 36 / T.radius(doc), crop: [it.x, it.y, 1, 1], ox: 160, oy: 44 };
      const run = p => { g.clearRect(0, 0, 320, 160); T.drawPlayer(g, d, it, w, name, p); }; run(doc.show.photos && it.photo && o.players ? o.players(it.photo) : null); try { g.getImageData(0, 0, 1, 1); } catch (_) { c.width = 320; run(null); }
      const s = new H.Sprite(new H.SpriteMaterial({ map: tex(c), depthTest: false, transparent: true })); s.center.set(.5, String(name).includes('\n') ? .06 : .328); s.renderOrder = 5; return s;
    }
    /** Hocanın adı: beyaz kutuda ad soyad, altında "Hoca". */
    function plate(name) {
      const c = document.createElement('canvas'), g = c.getContext('2d'); c.height = 104; const f = `800 46px ${T.FONT}`; g.font = f; const w = c.width = Math.ceil(Math.min(620, Math.max(120, g.measureText(name || tr("hoca")).width)) + 56); g.fillStyle = '#FFFFFF'; g.strokeStyle = club().ink; g.lineWidth = 6; g.beginPath(); if (g.roundRect) g.roundRect(4, 4, w - 8, 96, 26); else g.rect(4, 4, w - 8, 96); g.fill(); g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = club().ink; g.font = f; g.fillText(name || tr("hoca"), w / 2, name ? 40 : 54, w - 40); if (name) { g.font = `700 25px ${T.FONT}`; g.fillText('HOCA', w / 2, 79); } const s = new H.Sprite(new H.SpriteMaterial({ map: tex(c), depthTest: false, transparent: true })); s.center.set(.5, 0); s.renderOrder = 6; s.userData.w = w; return s;
    }
    /** Elindeki taktik tahtası. */
    function clip() { const c = document.createElement('canvas'); c.width = 96; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, 96, 128); g.fillStyle = '#2F8F4E'; g.fillRect(9, 16, 78, 103); g.strokeStyle = '#FFFFFF'; g.lineWidth = 3; g.strokeRect(15, 22, 66, 91); g.beginPath(); g.moveTo(15, 67); g.lineTo(81, 67); g.arc(48, 67, 13, 0, 7); g.stroke(); const e = new H.Mesh(new H.PlaneGeometry(.36, .48), new H.MeshBasicMaterial({ map: tex(c), side: 2 })); e.matrixAutoUpdate = false; e.frustumCulled = false; return e; }
    const rod = (a, b, r, m) => { const p = new H.Vector3(...a), q = new H.Vector3(...b), e = new H.Mesh(new H.CylinderGeometry(r, r, p.distanceTo(q), 8), m); e.position.copy(p).lerp(q, .5); e.quaternion.setFromUnitVectors(UP, q.sub(p).normalize()); return e; };
    /** Kale: ağzı +X'e bakar. d derinlik, w yarı genişlik, h yükseklik. Ağın noktaları saklanır; top girince ağ gerilir. */
    function goal(d, w, h, r, color, x0 = -d / 2, big) {
      const g = new H.Group(), m = mat(color), x1 = x0 + d, l = [], n = big ? 22 : 8, k = big ? 9 : 5, q = big ? 12 : 4, top = x0 + d * (big ? .5 : .35), back = mat('#C9D6D8');
      for (const e of [rod([x1, 0, -w], [x1, h, -w], r, m), rod([x1, 0, w], [x1, h, w], r, m), rod([x1, h, -w - r], [x1, h, w + r], r, m)]) { e.castShadow = big; g.add(e); } g.add(rod([x0, r * .6, -w], [x0, r * .6, w], r * .5, back)); for (const z of [-w, w]) g.add(rod([x0, r * .6, z], [x1, r * .6, z], r * .5, back), rod([x1, h, z], [top, h, z], r * .45, back), rod([top, h, z], [x0, 0, z], r * .45, back));
      const seg = (a, b, c = 1) => { for (let i = 0; i < c; i++) for (const v of [i / c, (i + 1) / c]) l.push(...a.map((p, t) => p + (b[t] - p) * v)); }, bx = f => top + (x0 - top) * f;
      for (let i = 0; i <= n; i++) { const z = -w + 2 * w * i / n; seg([x1, h, z], [top, h, z], 2); seg([top, h, z], [x0, 0, z], q); } for (let i = 0; i <= k; i++) { const f = i / k; seg([bx(f), h * (1 - f), -w], [bx(f), h * (1 - f), w], big ? 24 : 4); for (const z of [-w, w]) seg([bx(f), h * (1 - f), z], [x1, h * (1 - f), z]); } for (let i = 1; i < 4; i++) { const x = x1 + (top - x1) * i / 4; seg([x, h, -w], [x, h, w]); for (const z of [-w, w]) seg([x, h, z], [x, 0, z]); }
      const e = new H.BufferGeometry(), p = new H.Float32BufferAttribute(l, 3); e.setAttribute('position', p); const net = new H.LineSegments(e, new H.LineBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: big ? .42 : .55 })); net.frustumCulled = false; g.add(net); g.userData = { net: p, rest: new Float32Array(l), d, w, h, x0, x1, hot: false }; return g;
    }
    /** Topun değdiği ağ arkaya doğru gerilir. */
    function stretch() {
      for (const g of B.goals) { const u = g.userData, c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y); let hit = null; for (const b of B.bp) { const x = b[0] - g.position.x, z = b[2] - g.position.z, X = x * c - z * s, Z = x * s + z * c; if (X < u.x1 && X > u.x0 - u.d && Math.abs(Z) < u.w && b[1] < u.h) hit = [X, b[1], Z]; }
        if (!hit && !u.hot) continue; const a = u.net.array, o = u.rest, R2 = (B.U * .85) ** 2; a.set(o); if (hit) { const lim = hit[0] - B.U * G.BALL * 1.05; for (let i = 0; i < a.length; i += 3) { if (o[i] > lim && o[i] < u.x1 - .01 && Math.abs(o[i + 2]) < u.w - .01) { const w = Math.exp(-((o[i + 1] - hit[1]) ** 2 + (o[i + 2] - hit[2]) ** 2) / R2); a[i] += (lim - o[i]) * w; } } } u.net.needsUpdate = true; u.hot = !!hit; }
    }
    function equip(it, U) {
      const g = new H.Group(), c = it.color || T.EQUIP[it.k].color, add = (geo, col, y, x = 0) => { const e = new H.Mesh(geo, mat(col)); e.position.set(x, y, 0); g.add(e); };
      if (it.k === 'cone') { add(new H.CylinderGeometry(.5, .55, .1, 14), c, .05); add(new H.ConeGeometry(.4, 1.2, 14), c, .7); add(new H.CylinderGeometry(.2, .28, .24, 14), '#FFFFFF', .72); }
      else if (it.k === 'disc') add(new H.CylinderGeometry(.2, .55, .22, 16, 1), c, .11);
      else if (it.k === 'pole') { add(new H.CylinderGeometry(.3, .34, .12, 12), '#3B4A4E', .06); add(new H.CylinderGeometry(.07, .07, 2.3, 8), c, 1.2); }
      else if (it.k === 'hurdle') { const m = mat(c); g.add(rod([0, .62, -.92], [0, .62, .92], .08, m)); for (const z of [-.92, .92]) g.add(rod([0, 0, z], [0, .62, z], .07, m), rod([-.3, .05, z], [.3, .05, z], .07, m)); }
      else if (it.k === 'dummy') { add(new H.CylinderGeometry(.45, .5, .1, 14), '#3B4A4E', .05); add(new H.CylinderGeometry(.42, .2, 1.6, 12), c, .9); add(new H.SphereGeometry(.28, 12, 9), c, 1.98); }
      else if (it.k === 'goal' || it.k === 'mini') g.add(it.k === 'goal' ? goal(.9, 1.5, 1.35, .06, '#FFFFFF') : goal(.55, .7, .7, .05, '#FFFFFF'));
      g.scale.setScalar(U * (it.sc || 1)); g.position.set(it.x, 0, it.y); g.rotation.y = -(it.dir || 0) * RAD; return g;
    }
    /** Kulüp panosu: kulüp renginde logo ve ad. +Z'ye bakar. */
    function sign(h) {
      const cl = club(), mk = T.clubMark(cl.on); if (!mk) return null; const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); g.fillStyle = cl.k; g.fillRect(0, 0, 1024, 512); g.fillStyle = cl.c1; for (let i = -1; i < 6; i += 2) { g.beginPath(); g.moveTo(i * 200, 512); g.lineTo(i * 200 + 200, 512); g.lineTo(i * 200 + 420, 0); g.lineTo(i * 200 + 220, 0); g.fill(); } g.strokeStyle = cl.c2; g.lineWidth = 14; g.strokeRect(7, 7, 1010, 498); g.drawImage(mk, 276, 28, 472, 472);
      const s = new H.Group(), p = new H.Mesh(new H.PlaneGeometry(h * 2, h), new H.MeshBasicMaterial({ map: tex(c), side: H.DoubleSide })); p.position.y = h * .62; s.add(p); for (const x of [-.8, .8]) s.add(rod([x * h, 0, -.05], [x * h, h * .13, -.05], h * .03, mat('#FFFFFF'))); return s;
    }
    const fitLogo = (g, im, x, y, z) => { const k = z / Math.max(im.naturalWidth || im.width, im.naturalHeight || im.height), w = (im.naturalWidth || im.width) * k, h = (im.naturalHeight || im.height) * k; g.drawImage(im, x - w / 2, y - h / 2, w, h); };
    /** Kenar panoları: kulüp adı ve arması yan yana döner. */
    function board() {
      const c = document.createElement('canvas'); c.width = 1024; c.height = 96; const g = c.getContext('2d'), cl = club(), logo = T.logoImg(), q = g.createLinearGradient(0, 0, 1024, 0); [[cl.k, 0], [cl.c1, .25], [cl.k, .5], [cl.k, 1]].forEach(([k, a]) => q.addColorStop(a, k)); g.fillStyle = q; g.fillRect(0, 0, 1024, 96); g.fillStyle = '#FFFFFF'; g.fillRect(512, 0, 512, 96); g.textBaseline = 'middle'; g.textAlign = 'center';
      for (const [x, k] of [[0, cl.on], [512, cl.ink]]) { g.fillStyle = k; g.font = `900 58px ${T.FONT}`; g.fillText(cl.name, x + (logo ? 296 : 256), 51, logo ? 400 : 470); if (logo) { g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(x + 52, 48, 42, 0, 7); g.fill(); fitLogo(g, logo, x + 52, 48, 72); } } const t = tex(c); t.wrapS = 1000; return t;
    }
    /** Çim dokusu: ince yapraklar; uzaklaştıkça düz renge döner. */
    function grass() {
      const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); let q = 7; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647; g.fillStyle = '#7C7C7C'; g.fillRect(0, 0, 256, 256); g.lineWidth = 1.6;
      for (let i = 0; i < 5200; i++) { const x = rnd() * 256, y = rnd() * 256, a = -Math.PI / 2 + (rnd() - .5) * 1.7, l = 5 + rnd() * 9, v = Math.round(70 + rnd() * 122); g.strokeStyle = `rgba(${v},${v},${v},.75)`; for (const ox of [0, x < 16 ? 256 : x > 240 ? -256 : 0]) for (const oy of [0, y < 16 ? 256 : y > 240 ? -256 : 0]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke(); } }
      const t = new H.CanvasTexture(c); t.wrapS = t.wrapT = 1000; t.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy()); return t;
    }
    /** Çim: verilen malzemeye yaprak dokusu ve hafif renk dalgası ekler. */
    function turf(m, t, U) { m.onBeforeCompile = s => { s.uniforms.gT = { value: t }; s.uniforms.gS = { value: .62 / U }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = (modelMatrix * vec4(position, 1.)).xz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vG; uniform sampler2D gT; uniform float gS;').replace('#include <map_fragment>', '#include <map_fragment>\nfloat gd = texture2D(gT, vG * gS).r, gw = texture2D(gT, vG * gS * .043 + .3).r, gb = texture2D(gT, vG * gS * .31 + .6).r; diffuseColor.rgb *= (.52 + gd) * (.86 + .3 * gw) * (.9 + .2 * gb);'); }; return m; }
    /** Gök kubbesi: bulutlar ve ufukta ağaçlar. */
    function dome(l, dark) {
      const c = document.createElement('canvas'); c.width = 2048; c.height = 512; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 512); let z = 9; const rnd = () => (z = (z * 16807) % 2147483647) / 2147483647; l.forEach((k, i) => q.addColorStop([.1, .72, 1][i], k)); g.fillStyle = q; g.fillRect(0, 0, 2048, 512);
      if (dark) { g.fillStyle = '#FFFFFF'; for (let i = 0; i < 260; i++) { g.globalAlpha = .2 + rnd() * .7; g.fillRect(rnd() * 2048, rnd() * 400, 1.6, 1.6); } g.globalAlpha = 1; } else for (let i = 0; i < 16; i++) { const x = rnd() * 2048, y = 250 + rnd() * 170, w = 50 + rnd() * 120; for (let k = 0; k < 26; k++) { const a = x + (rnd() - .5) * w * 2, b = y + (rnd() - .7) * w * .22, r0 = w * (.1 + rnd() * .2); for (const o of [-2048, 0, 2048]) { const e = g.createRadialGradient(a + o, b, 0, a + o, b, r0); e.addColorStop(0, 'rgba(255,255,255,.34)'); e.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = e; g.fillRect(a + o - r0, b - r0, r0 * 2, r0 * 2); } } }
      for (const [col, h] of [[dark ? '#0B3B40' : '#7FB9A2', 26], [dark ? '#062A2A' : '#3F8F6B', 15]]) { g.fillStyle = col; for (let x = 0; x < 2048; x += 9) { const b = h * (.55 + .45 * Math.sin(x * .0123 * (h > 20 ? 1 : 2) + h) ** 2) + rnd() * 6; g.beginPath(); g.ellipse(x, 512, 11, b, 0, 0, 7); g.fill(); } }
      const m = new H.Mesh(new H.SphereGeometry(1, 48, 12, 0, 2 * Math.PI, 0, Math.PI / 2 + .02), new H.MeshBasicMaterial({ map: tex(c), side: 1, fog: false, depthWrite: false })); m.renderOrder = -2; m.frustumCulled = false; m.scale.setScalar(700); return m;
    }
    let fanGeo = null;
    /** Seyirci: omuzlu gövde ve baş; forma rengi kişiye göre. */
    const fan = () => fanGeo || (fanGeo = [H.mergeGeometries([[new H.CylinderGeometry(.13, .2, .5, 6, 1), 0, .3, 0], [new H.CylinderGeometry(.055, .05, .34, 5, 1), 0, .34, .22], [new H.CylinderGeometry(.055, .05, .34, 5, 1), 0, .34, -.22]].map(([g, x, y, z]) => g.translate(x, y, z).toNonIndexed())), new H.IcosahedronGeometry(.13, 1).translate(0, .7, 0)]);
    /** Dört yanda basamaklı, çatılı tribün, kenar panoları, ışık direkleri. Kameranın önünü kapatan tribün gizlenir. */
    function stadium(bx, by, bw, bh, m, U) {
      const N = 8, dp = U * .92, up = U * .46, y0 = U * .95, D = N * dp, top = y0 + N * up, off = m + U * 3.2, night = FX.night, cl = club(), wall = mat(cl.k), step = mat(night ? cl.kk : cl.k), seat = mat(cl.c1), rail = mat('#FFFFFF'), roof = new H.MeshLambertMaterial({ color: night ? T.tone(cl.a, .62) : cl.a, side: 2 }), ads = board(), sum = 2 * (bw + bh), all = o.out || !low ? 1100 : 600, col = new H.Color(), KIT = [cl.c1, '#FFFFFF', cl.k, cl.c2, cl.c1, '#F4F8F9'], SK = ['#E8B995', '#DDA97F', '#C99470', '#F0C8A8']; let z = 11; const rnd = () => (z = (z * 16807) % 2147483647) / 2147483647, box3 = (w, h, d, x, y, q) => new H.BoxGeometry(w, h, d).translate(x, y, q);
      for (const [x, y, a, L, mark] of [[bx + bw / 2, by - off, 0, bw, 1], [bx + bw + off, by + bh / 2, -90, bh], [bx + bw / 2, by + bh + off, 180, bw, 1], [bx - off, by + bh / 2, 90, bh]]) {
        const g = new H.Group(), w = L + U * 1.5, add = (geo, mt) => { const e = new H.Mesh(geo, mt); g.add(e); return e; };
        add(H.mergeGeometries([...Array(N).keys()].map(i => box3(w, y0 + i * up, dp, 0, (y0 + i * up) / 2, -(i + .5) * dp))), step); add(H.mergeGeometries([...Array(N).keys()].map(i => box3(w, up * .34, dp * .3, 0, y0 + i * up + up * .17, -(i + .72) * dp))), seat);
        add(box3(w, U * .12, U * .12, 0, y0 + U * .42, U * .02), rail); add(H.mergeGeometries([...Array(Math.max(2, Math.round(w / (U * 3)))).keys()].map((i, _, l) => box3(U * .05, U * .45, U * .05, -w / 2 + w * i / (l.length - 1), y0 + U * .2, U * .02))), rail); add(box3(w, top + U * 1.9, U * .2, 0, (top + U * 1.9) / 2, -D - U * .1), wall);
        for (const q of [-1, 1]) add(box3(U * .16, top + U * .5, D, q * (w / 2 + U * .08), (top + U * .5) / 2, -D / 2), wall);
        // Çatı ve direkleri
        const rf = add(new H.BoxGeometry(w + U * .6, U * .1, D * .78), roof); rf.position.set(0, top + U * 2.15, -D * .64); rf.rotation.x = -.1; add(box3(w + U * .6, U * .3, U * .1, 0, top + U * 2.3, -D * .255), wall); const nP = Math.max(2, Math.round(w / (U * 9))); add(H.mergeGeometries([...Array(nP + 1).keys()].map(i => new H.CylinderGeometry(U * .06, U * .06, U * 2.2, 6).translate(-w / 2 + w * i / nP, top + U * 1.05, -D * .93))), rail);
        // Seyirciler: iki küme, golde sırayla zıplar
        const cnt = Math.round(all * L / sum), [gb, gh] = fan(); for (const q of [0, 1]) { const pack = new H.Group(), n2 = cnt >> 1, b = new H.InstancedMesh(gb, new H.MeshLambertMaterial({ color: '#FFFFFF' }), n2), h = new H.InstancedMesh(gh, new H.MeshLambertMaterial({ color: '#FFFFFF' }), n2); for (let k = 0; k < n2; k++) { const i = Math.floor(rnd() * N), gap = U * .56, cols2 = Math.floor(w / gap) - 1, cx = Math.floor(rnd() * cols2), px = -w / 2 + gap * (cx + .75) + (rnd() - .5) * gap * .2; m4.compose(v3.set(px, y0 + i * up + up * .12, -(i + .5) * dp + (rnd() - .5) * U * .1), q4.setFromAxisAngle(UP, -Math.PI / 2 + (rnd() - .5) * .7), s3.setScalar(U * (.92 + rnd() * .16))); b.setMatrixAt(k, m4); h.setMatrixAt(k, m4); b.setColorAt(k, col.set(KIT[Math.floor(rnd() * 6)])); h.setColorAt(k, col.set(SK[Math.floor(rnd() * 4)]).multiplyScalar(rnd() < .75 ? .92 : .4)); } for (const e of [b, h]) { e.frustumCulled = false; e.userData.keep = true; pack.add(e); } g.add(pack); B.fans.push(pack); }
        // Kulüp panosu tribünün üstünde
        if (mark && T.clubMark('#FFFFFF')) { const sg = sign(U * 3.6); sg.position.set(0, top + U * 2.2, -D * .55); g.add(sg); }
        g.position.set(x, 0, y); g.rotation.y = a * RAD; g.userData.n = [Math.sin(a * RAD), Math.cos(a * RAD)]; grp.add(g); B.signs.push(g);
        // Kenar panosu
        const aw = L + 2 * m - U * .4, ah = U * .62, ag = new H.PlaneGeometry(aw, ah), uv = ag.attributes.uv, rep = Math.max(1, Math.round(aw / (ah * 10.67))); for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * rep); const ad = new H.Mesh(ag, new H.MeshBasicMaterial({ map: ads, side: 2, color: night ? '#FFFFFF' : '#F2F8F8' })), of2 = m + U * .75; ad.position.set(x + Math.sin(a * RAD) * (off - of2), ah / 2 + U * .06, y + Math.cos(a * RAD) * (off - of2)); ad.rotation.y = a * RAD; ad.userData.n = g.userData.n; grp.add(ad); B.signs.push(ad);
      }
      const lamp = new H.MeshBasicMaterial({ color: '#FFFDF0' }), pole = mat('#DCE8EA'); for (const [x, y] of [[bx - off, by - off], [bx + bw + off, by - off], [bx - off, by + bh + off], [bx + bw + off, by + bh + off]]) { const H1 = U * 11.5; grp.add(rod([x, 0, y], [x, H1, y], U * .14, pole)); const p = new H.Mesh(H.mergeGeometries([0, 1, 2].flatMap(i => [0, 1, 2, 3].map(k => box3(U * .5, U * .38, U * .2, (k - 1.5) * U * .6, (i - 1) * U * .48, 0)))), lamp), fr = new H.Mesh(new H.BoxGeometry(U * 2.6, U * 1.6, U * .12), pole); fr.position.z = -U * .12; p.add(fr); p.position.set(x, H1, y); p.lookAt(bx + bw / 2, 0, by + bh / 2); grp.add(p); if (night) { const s = new H.Sprite(new H.SpriteMaterial({ map: glow(), transparent: true, depthWrite: false })); s.scale.setScalar(U * 9); s.position.set(x, H1, y); grp.add(s); } }
    }
    /** Kulüp bayrağı: kulüp renginde, iki uçta logo, ortada kulüp adı. İki yüzünden de düz okunur. */
    function banner() {
      const c = document.createElement('canvas'); c.width = 1280; c.height = 400; const g = c.getContext('2d'), logo = T.logoImg(), cl = club(); g.fillStyle = cl.c2 === cl.c1 ? '#FFFFFF' : cl.c2; g.fillRect(0, 0, 1280, 400); g.fillStyle = cl.c1; g.fillRect(16, 16, 1248, 368); g.fillStyle = cl.k; g.fillRect(16, 292, 1248, 24); g.fillRect(16, 332, 1248, 52);
      g.fillStyle = cl.on; g.font = `900 132px ${T.FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(cl.name, 640, 158, logo ? 740 : 1160); if (logo) { g.fillStyle = '#FFFFFF'; for (const x of [146, 1134]) { g.beginPath(); g.arc(x, 200, 122, 0, 7); g.fill(); fitLogo(g, logo, x, 200, 196); } }
      const geo = new H.PlaneGeometry(1, 1, 28, 6), t2 = tex(c), q = new H.Group(); t2.wrapS = 1000; t2.repeat.x = -1; for (const [t, side] of [[tex(c), 0], [t2, 1]]) { const e = new H.Mesh(geo, new H.MeshBasicMaterial({ map: t, side })); e.frustumCulled = false; q.add(e); } q.visible = false; q.userData.geo = geo; return q;
    }
    /** Bayrağı tutanların elleri arasına asar; açılırken yukarıdan aşağı iner ve dalgalanır. */
    function hang(c, u) {
      const f = B.fin, b = B.flag, k = f ? T.clamp((c - f.open) / .7, 0, 1) : 0; b.visible = k > 0 && B.grip.length === 2; if (!b.visible) return; let [a, z] = B.grip; const mid = a.clone().add(z).multiplyScalar(.5), d = z.clone().sub(a), L = d.length() || 1, h = u * (f.solo ? 1.25 : 1.95) * (1 - (1 - k) ** 3), ex = f.solo ? Math.max(1, u * 2.7 / L) : 1.06, nx = -d.z / L, nz = d.x / L, p = b.userData.geo.attributes.position, w = 29, back = f.solo ? u * .22 : 0, cx = Math.cos(f.az), cz = Math.sin(f.az);
      for (let i = 0; i < p.count; i++) { const s = i % w / 28, y = Math.floor(i / w) / 6, o = u * (.05 + .15 * y) * Math.sin(s * 9 - c * 7 + y * 1.5), sag = u * .1 * 4 * s * (1 - s); p.setXYZ(i, mid.x + d.x * (s - .5) * ex + nx * o - cx * back, Math.max(u * .06, mid.y + d.y * (s - .5) + u * .04 - sag - h * y), mid.z + d.z * (s - .5) * ex + nz * o - cz * back); } p.needsUpdate = true;
    }
    /** Gece ışık direğinin parıltısı. */
    function glow() { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 2, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,240,.95)'); q.addColorStop(.18, 'rgba(235,255,250,.5)'); q.addColorStop(1, 'rgba(200,255,250,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return tex(c); }
    const inst = (geo, material, n) => { const e = new H.InstancedMesh(geo, material, Math.max(1, n)); e.count = n; e.frustumCulled = false; into.add(e); return e; };

    /** Saha, tribün, hava ve ışık: yalnız saha, renk ya da kulüp değişince kurulur. */
    function stage(doc) {
      if (tm) { sc.remove(tm); free(tm); tm = null; } if (eq) { sc.remove(eq); free(eq); eq = null; } if (grp) { sc.remove(grp); free(grp); } into = grp = new H.Group(); sc.add(grp); sig = {}; box = T.area(doc); const [bx, by, bw, bh] = box, m = bh * .045, GW = Math.min(2048, R.capabilities.maxTextureSize), gc = document.createElement('canvas'); gc.width = GW; gc.height = Math.round(GW * (bh + 2 * m) / (bw + 2 * m));
      B = { gc, fans: [], goals: [], bp: [], grip: [], fin: null, cel: 0, signs: [], gt: null, fi: 0, pl: doc.items.filter(i => i.t === 'p').map(i => i.id), balls: doc.items.filter(i => i.t === 'e' && i.k === 'ball').map(i => i.id), multi: doc.items.some(i => i.t === 's' && i.fr !== undefined) }; B.gt = tex(gc); ground(doc);
      const th = T.THEMES[doc.pitch.theme] || T.THEMES.green, out = new H.Color(th.b).multiplyScalar(.82); const dark = FX.night, wet = FX.rain, sk = dark ? ['#021A1E', '#07363D', '#0E4F58'] : wet ? ['#8FB9BF', '#B9D3D6', '#D3E3E5'] : ['#4FC3D9', '#BDEAF1', '#DDF3F5'], hor = new H.Color(sk[2]), blades = grass(); amb.intensity = dark ? .95 : wet ? 1.7 : 1.75; sun.intensity = dark ? 2.5 : wet ? 1.1 : 2.2; sun.color.set(dark ? '#F2FFFF' : '#FFF6E6'); if (dark) out.multiplyScalar(.45); B.sky = dome(sk, dark); grp.add(B.sky); sc.background = hor; B.blades = blades; const pg = new H.PlaneGeometry(bw + 2 * m, bh + 2 * m).rotateX(-Math.PI / 2), pm = new H.Mesh(pg, turf(new H.MeshBasicMaterial({ map: B.gt, color: dark ? '#B4CDC6' : wet ? '#CBD8D5' : '#FFFFFF' }), blades, T.unit(doc))); pm.position.set(bx + bw / 2, 0, by + bh / 2); grp.add(pm);
      const far = new H.Mesh(new H.CircleGeometry(bw * 4, 40).rotateX(-Math.PI / 2), turf(new H.MeshBasicMaterial({ color: out, depthWrite: false }), blades, T.unit(doc))); far.renderOrder = -1; /* en önce çizilir, sahayla çakışmaz */ far.position.set(pm.position.x, -.12 * bh / 68, pm.position.z); grp.add(far); sc.fog = new H.Fog(hor, bw * 1.6, bw * 4);
      const r = T.radius(doc), U = T.unit(doc), world = T.PITCH[doc.pitch.type].world, gl = world === 'foot' ? [[0, 34, 3.66, 105], [105, 34, 3.66, 105]] : world === 'futsal' ? [[0, 10, 1.6, 40], [40, 10, 1.6, 40]] : []; B.r = r; B.U = U;
      for (const [x, y, w] of gl) if (x >= bx - .1 && x <= bx + bw + .1) { const g = goal(w * .55, w, U * 1.45, U * .055, '#FFFFFF', -w * .55, true); B.goals.push(g); g.position.set(x, 0, y); if (x) g.rotation.y = Math.PI; grp.add(g); }
      if (gl.length) stadium(bx, by, bw, bh, m, U); if (world === 'foot' || world === 'futsal') { const pm2 = mat('#FFFFFF'), fm = new H.MeshLambertMaterial({ color: club().c1, side: H.DoubleSide }); for (const x of gl.map(q => q[0])) for (const y of [by, by + bh]) if (world === 'futsal' || y === 0 || y === 68) { grp.add(rod([x, 0, y], [x, U * .95, y], U * .03, pm2)); const f = new H.Mesh(new H.PlaneGeometry(U * .5, U * .32), fm); f.position.set(x + (x > bx + 1 ? -U * .25 : U * .25), U * .78, y); grp.add(f); } }
      const mk = T.clubRing(th.line); B.mark = null;
      if (mk) {
        const [zx, zy, z] = T.ringAt(doc); B.mark = new H.Mesh(new H.PlaneGeometry(z, z).rotateX(-Math.PI / 2), new H.MeshBasicMaterial({ map: tex(mk), transparent: true, depthWrite: false })); B.mark.position.set(zx, .015 * r, zy); grp.add(B.mark);
if (!gl.length) { const h = U * 4.4, off = m + U * 1.5, d2 = [bx + bw / 2, by - off]; const e = sign(h); e.position.set(d2[0], 0, d2[1]); e.userData.n = [0, 1]; grp.add(e); B.signs.push(e); }
      }
      const fl = new H.Mesh(new H.PlaneGeometry(bw + 2 * m + U * 6, bh + 2 * m + U * 6).rotateX(-Math.PI / 2), new H.ShadowMaterial({ opacity: .34 })); fl.position.set(pm.position.x, .012 * r, pm.position.z); fl.receiveShadow = true; fl.renderOrder = 1; grp.add(fl);
      const q = Math.max(bw, bh) * .56 + U * 3; sun.target.position.set(pm.position.x, 0, pm.position.z); sun.position.set(pm.position.x - q * .55, q * 1.5, pm.position.z + q * .5); Object.assign(sun.shadow.camera, { left: -q, right: q, top: q, bottom: -q, near: 1, far: q * 3.4 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.bias = -.0006; sun.shadow.normalBias = r * .02;
      // Topa dokunulan anda büyüyüp sönen halka.
      { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 10, 64, 64, 62); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.62, 'rgba(255,255,255,.1)'); q.addColorStop(.82, 'rgba(255,255,255,1)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); B.spark = new H.Sprite(new H.SpriteMaterial({ map: tex(c), transparent: true, depthWrite: false })); B.spark.visible = false; B.spark.renderOrder = 4; grp.add(B.spark); }
      // Kalp sevincinde eller arasında büyüyen kalp.
      { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.beginPath(); g.moveTo(64, 114); g.bezierCurveTo(-24, 58, 20, -8, 64, 34); g.bezierCurveTo(108, -8, 152, 58, 64, 114); g.fillStyle = '#E5383B'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#FFFFFF'; g.stroke(); B.heart = new H.Sprite(new H.SpriteMaterial({ map: tex(c), transparent: true, depthTest: false })); B.heart.visible = false; B.heart.renderOrder = 4; grp.add(B.heart); }
      B.zw = 0; B.act = null; B.rain = null; if (wet) { const N = 700, l = [], e = new H.BufferGeometry(); B.rh = U * 16; let z = 5; const rnd = () => (z = (z * 16807) % 2147483647) / 2147483647; for (let i = 0; i < N; i++) { const x = (rnd() - .5) * U * 46, y = rnd() * B.rh, w = (rnd() - .5) * U * 46; l.push(x, y, w, x + U * .05, y + U * .75, w); } e.setAttribute('position', new H.Float32BufferAttribute(l, 3)); B.rain = [0, 1].map(() => { const m = new H.LineSegments(e, new H.LineBasicMaterial({ color: dark ? '#BFE3E6' : '#FFFFFF', transparent: true, opacity: .42, depthWrite: false })); m.frustumCulled = false; grp.add(m); return m; }); }
      B.ring = new H.Mesh(new H.LatheGeometry([[.74, .04], [.98, .04]].map(v => new H.Vector2(...v)), 36), new H.MeshBasicMaterial({ color: '#FFD43B', side: H.DoubleSide, depthWrite: false })); B.ring.scale.setScalar(r); B.ring.visible = false; B.ring.renderOrder = 3; grp.add(B.ring);
      snap = true; B.flag = banner(); grp.add(B.flag);
    }
    /** Oyuncular, top, etiketler ve bağlar: kadro ya da görünüş değişince kurulur. */
    function team(doc) {
      if (tm) { sc.remove(tm); free(tm); } into = tm = new H.Group(); sc.add(tm); const r = B.r, U = B.U; B.pl = doc.items.filter(i => i.t === 'p').map(i => i.id); B.balls = doc.items.filter(i => i.t === 'e' && i.k === 'ball').map(i => i.id); B.bp = []; B.act = null;
      const n = B.pl.length, ps = doc.items.filter(i => i.t === 'p'), cols = ps.map(i => G.colors(doc, i)), col = new H.Color(), hc = FX.coach && !o.edit && T.PITCH[doc.pitch.type].world !== 'photo', nf = n + (hc ? 1 : 0); if (hc) cols.push(G.coachColors(doc.coach || '')); B.hoca = hc ? { tag: plate(doc.coach || ''), clip: clip() } : null; if (hc) tm.add(B.hoca.tag, B.hoca.clip);
      // Oyuncular tek çizimdir: eklemler ve renkler dokuda, forma numarası ve arma tek tabloda durur.
      const cw = 8, ch = Math.ceil((n + 1) / cw), cell = 128, cn = T.club().name.toLocaleUpperCase(BTT_LC).slice(0, 16), nc = document.createElement('canvas'); nc.width = cell * cw; nc.height = cell * ch; const ng = nc.getContext('2d'); ng.textAlign = 'center'; ng.textBaseline = 'middle'; ng.lineJoin = 'round';
      ps.forEach((i, k) => { const x = (k % cw + .5) * cell, y = Math.floor(k / cw) * cell, no = String(i.no ?? ''), nm = doc.show.names === false ? '' : (i.name || '').trim().split(/\s+/).pop().toLocaleUpperCase(BTT_LC); const lit = T.lum(cols[k].kit) > .72; ng.fillStyle = lit ? '#17323A' : '#FFFFFF'; ng.strokeStyle = lit ? 'rgba(255,255,255,.6)' : 'rgba(6,50,58,.55)'; ng.lineWidth = 5; ng.font = `800 21px ${T.FONT}`; ng.fillText(nm || (i.team === 'b' ? '' : cn), x, y + 17, 116); ng.font = `900 ${no.length > 2 ? 62 : 98}px ${T.FONT}`; ng.strokeText(no, x, y + 84); ng.fillText(no, x, y + 84); cols[k].cell = k; if (i.team !== 'b') cols[k].crest = cw; });
      const lg2 = T.logoImg(); if (lg2) { const x = cell * (cw - .5), y = cell * (ch - .5); ng.fillStyle = '#FFFFFF'; ng.beginPath(); ng.arc(x, y, 61, 0, 7); ng.fill(); fitLogo(ng, lg2, x, y, 100); } else cols.forEach(c => { delete c.crest; });
      B.bones = BD.texture(nf); cols.forEach((c, k) => BD.dress(B.bones.image.data, k, c)); B.nums = tex(nc); const [bm, bd] = BD.skin(B.bones, B.nums, [cw, ch], G.K), men = inst(body.geo.clone(), bm, nf); for (let k = 0; k < nf; k++) men.setMatrixAt(k, m4.identity()); men.customDepthMaterial = bd; B.men = men; B.lod = [men.geometry, body.far.clone()]; men.castShadow = true;
      B.ball = inst(new H.SphereGeometry(G.BALL, 20, 14), new H.MeshLambertMaterial({ map: skin() }), B.balls.length); B.ball.castShadow = true;
      B.sh = inst(new H.CircleGeometry(1, 20).rotateX(-Math.PI / 2), new H.MeshBasicMaterial({ color: '#06251A', transparent: true, opacity: .2, depthWrite: false }), nf + B.balls.length); B.sh.renderOrder = 1; B.dir = doc.show.dirs ? inst(new H.CircleGeometry(.34, 3).rotateX(-Math.PI / 2), new H.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: .9, depthWrite: false }), n) : null; if (B.dir) B.dir.renderOrder = 2;
      B.link = inst(new H.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new H.MeshBasicMaterial({ color: T.LINK, transparent: true, opacity: .9, depthWrite: false }), T.linkSegs(doc).length); B.link.renderOrder = 2;
      const lab = T.labels(doc); B.tags = ps.map((it, k) => { if (B.dir) B.dir.setColorAt(k, col.set(cols[k].kit)); const s = label(doc, it, lab(it)); tm.add(s); return s; }); B.ps = new Map(); B.key = null;
    }
    const solid = doc => doc.items.filter(i => i.t === 'e' && i.k !== 'ball' && !FLAT.includes(i.k));
    function equips(doc) { if (eq) { sc.remove(eq); free(eq); } eq = new H.Group(); sc.add(eq); for (const it of solid(doc)) eq.add(equip(it, B.U)); }
    /** Yeni tahta: bütün nesneler baştan kurulur. */
    function set(doc) { stage(doc); equips(doc); team(doc); Object.assign(sig, sigs(doc)); if (o.edit) orders(doc); sync(doc); }
    const live0 = doc => !!(T.layers && T.layers.live(doc));
    const sigs = doc => ({
      stage: JSON.stringify([doc.pitch.type, doc.pitch.theme, doc.size, T.club(), !!T.logoImg(), FX.night, FX.rain]), equip: JSON.stringify(solid(doc)),
      team: JSON.stringify([doc.items.filter(i => i.t === 'p').map(i => [i.id, i.no, i.name, i.team, i.gk, i.vest, i.job, i.photo && doc.show.photos && o.players && o.players(i.photo) ? 1 : 0]), doc.items.filter(i => i.t === 'e' && i.k === 'ball').map(i => i.id), doc.teams, doc.show, doc.links]),
      ground: JSON.stringify([doc.items.filter(i => i.t === 's' || (i.t === 'e' && FLAT.includes(i.k))), doc.fi, doc.show, live0(doc) ? doc.items.filter(i => i.t === 'p' || i.k === 'ball').map(i => [i.x, i.y, i.team]) : 0]) });
    /** Çizim ekranı: yalnız değişen bölüm yeniden kurulur. lazy: sürüklerken yere kaplanan çizimler beklesin. */
    function update(doc, lazy) {
      const n = sigs(doc); if (!B || sig.stage !== n.stage) return set(doc); if (sig.equip !== n.equip) equips(doc); if (sig.team !== n.team) team(doc); const g = sig.ground !== n.ground; if (g && (!lazy || (live0(doc) && performance.now() - B.ga > 60))) ground(doc); else n.ground = g ? sig.ground : n.ground; Object.assign(sig, n);
      if (!doc.plan) B.key = null; orders(doc); sync(doc);
    }

    // ---------- Komut okları ----------
    let og = null; const pills = new Map(); function pill(text, color) { const k = text + color; let t = pills.get(k); if (!t) { const c = document.createElement('canvas'); c.width = 512; c.height = 72; T.pill(c.getContext('2d'), text, 256, 36, 36, color); t = tex(c); t.userData.keep = true; if (pills.size > 80) { for (const x of pills.values()) x.dispose(); pills.clear(); } pills.set(k, t); } return t; }
    /** Yerde (ortada havada) uzanan şerit ok. */
    function ribbon(pts, w, y0, arc, dash) {
      const pos = [], n = pts.length, at = i => { const u = i / (n - 1); return [pts[i][0], y0 + 4 * u * (1 - u) * arc, pts[i][1]]; }, quad = (a, b, sx, sy, sz) => pos.push(a[0] - sx, a[1] - sy, a[2] - sz, a[0] + sx, a[1] + sy, a[2] + sz, b[0] + sx, b[1] + sy, b[2] + sz, a[0] - sx, a[1] - sy, a[2] - sz, b[0] + sx, b[1] + sy, b[2] + sz, b[0] - sx, b[1] - sy, b[2] - sz), e = at(n - 1), d = at(n - 4), L = Math.hypot(e[0] - d[0], e[2] - d[2]) || 1, ux = (e[0] - d[0]) / L, uz = (e[2] - d[2]) / L, hd = w * 3.4; let run = 0;
      for (let i = 1; i < n; i++) { let a = at(i - 1), b = at(i); const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || .001, rest = Math.hypot(e[0] - a[0], e[2] - a[2]); if (rest < hd * .8) break; const parts = dash ? Math.max(1, Math.ceil(l / (w * 1.2))) : 1; for (let j = 0; j < parts; j++) { run += l / parts; if (dash && Math.floor(run / (w * 2.4)) % 2) continue; const p = [0, 1, 2].map(x => mix(a[x], b[x], j / parts)), q = [0, 1, 2].map(x => mix(a[x], b[x], (j + 1) / parts)), nx = -(b[2] - a[2]) / l * w / 2, nz = (b[0] - a[0]) / l * w / 2; quad(p, q, nx, 0, nz); if (arc) quad(p, q, 0, w / 2, 0); } }
      const dy = arc ? (d[1] - e[1]) / L : 0; pos.push(e[0], e[1], e[2], e[0] - ux * hd - uz * hd * .55, e[1] + dy * hd, e[2] - uz * hd + ux * hd * .55, e[0] - ux * hd + uz * hd * .55, e[1] + dy * hd, e[2] - uz * hd - ux * hd * .55); const g = new H.BufferGeometry(); g.setAttribute('position', new H.Float32BufferAttribute(pos, 3)); return g;
    }
    /** Açık karedeki komutlar yerde ok, oyuncunun üstünde yazı olur. Oynarken görünmez. */
    function orders(doc) {
      const l = doc.plan || !T.orderPaths ? [] : T.orderPaths(doc), key = JSON.stringify([B.pl, l.map(p => [p.it.id, p.label, p.color, p.pts.length ? [p.pts[0], p.pts[p.pts.length - 1], p.pts[12]] : p.at, p.arc])]); if (sig.orders === key) return; sig.orders = key; if (og) { sc.remove(og); free(og); } og = new H.Group(); sc.add(og); notes = []; const r = B.r;
      for (const p of l) { if (p.pts.length) for (const [w, c, a, y] of [[.36, '#06151C', .4, .04], [.22, p.color, .95, .05]]) { const e = new H.Mesh(ribbon(p.pts, w * r, y * r, p.arc, p.dash), new H.MeshBasicMaterial({ color: c, transparent: true, opacity: a, side: H.DoubleSide, depthWrite: false })); e.renderOrder = w > .3 ? 3 : 4; og.add(e); } if (!p.label) continue; const s = new H.Sprite(new H.SpriteMaterial({ map: pill(p.label, p.color), depthTest: false, transparent: true })); s.center.set(.5, -1.42); s.renderOrder = 7; og.add(s); notes.push([s, p.it.id]); }
    }
    /** Topun dokusu: beyaz üstünde on iki koyu beşgen. */
    function skin() {
      const c = document.createElement('canvas'), w = c.width = 160, h = c.height = 80, g = c.getContext('2d'), im = g.createImageData(w, h), p = (1 + Math.sqrt(5)) / 2, vs = []; for (const a of [-1, 1]) for (const b of [-p, p]) vs.push([0, a, b], [a, b, 0], [b, 0, a]); const l = Math.hypot(1, p);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const f = x / w * 2 * Math.PI, e = y / h * Math.PI, d = [-Math.cos(f) * Math.sin(e), Math.cos(e), Math.sin(f) * Math.sin(e)], ds = vs.map(v => (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / l).sort((a, b) => b - a), k = ds[0] > .935 ? 30 : ds[0] - ds[1] < .018 ? 150 : 250; im.data.set([k, k + (k < 50 ? 8 : 0), k + (k < 50 ? 12 : 0), 255], (y * w + x) * 4); }
      g.putImageData(im, 0, 0); return tex(c);
    }
    /** Oynatırken yalnız yerler ve duruşlar yenilenir; bir kareye ait çizim varsa yer de kare değişince çizilir. */
    function sync(doc) {
      if (!B) return; if ((B.multi && B.fi !== doc.fi) || (T.layers && T.layers.live(doc) && B.gd !== doc.t && (o.out || !live || performance.now() - B.ga > 90))) ground(doc); const r = B.r, u = r * .98, by = new Map(doc.items.map(i => [i.id, i])), key = doc.plan || doc.frames || null; if (key !== B.key) { B.key = key; B.sc = doc.frames ? G.script(doc) : null; B.fin = null; }
      // Gol sevinci: yerleşim başladığı andaki kamera yönüne göre bir kez kurulur.
      const cel = B.cel = B.sc && doc.cel || 0; if (!cel) B.fin = null; else if (!B.fin) { B.fin = G.finale(B.sc, doc, C.az * RAD, box, !!B.hoca); if (B.fin) B.fin.az = C.az * RAD; } if (B.sc) B.sc.fin = B.fin; B.grip = []; B.heart.visible = false;
      B.doc = doc; B.wake = performance.now(); let sh = 0; const t = doc.t ?? doc.fi ?? 0, put = (e, k, x, y, z, a, s) => e.setMatrixAt(k, m4.compose(v3.set(x, y, z), q4.setFromAxisAngle(UP, a), s3.setScalar(s))), balls = B.balls.map(id => by.get(id)), at = balls.map(b => [b.x, b.y]), J = G.J;
      B.pl.forEach((id, k) => {
        const i = by.get(id), q = G.poseAt(B.sc, doc, i, t, at); G.solve(q, u); if (B.fin && B.fin.heart === id) { const h = G.hands(false), w = T.clamp((cel - B.fin.open) / .4, 0, 1); B.heart.visible = w > 0; B.heart.position.set(h.x, h.y + u * .14, h.z); B.heart.scale.setScalar(u * w * (.56 + .07 * Math.sin(cel * 7))); } if (B.fin && B.fin.hold.includes(id)) { const h = G.hands(false); if (B.fin.solo) { const R1 = G.hands(true); B.grip = [h.clone().multiplyScalar(2).sub(R1), R1]; } else B.grip.push(h.clone()); } BD.write(B.bones.image.data, k, J);
        v3.set(0, .1, 0).applyMatrix4(J.pelvis); const gx = v3.x, gz = v3.z; put(B.sh, sh++, gx, .02 * r, gz, 0, r * .55); if (B.dir) put(B.dir, k, q.x + Math.cos(q.a) * r * 1.02, .03 * r, q.y + Math.sin(q.a) * r * 1.02, -q.a, B.fin ? 0 : r * .8);
        v3.set(0, .62, 0).applyMatrix4(J.head); B.tags[k].position.set(v3.x, Math.max(v3.y, r * 1.1), v3.z); B.ps.set(id, [gx, gz, q.a]); if (id === B.focus) { v3.set(0, .16, 0).applyMatrix4(J.head); B.eyes = [v3.x, v3.y, v3.z]; } if (id === B.hid) { BD.hide(B.bones.image.data, k); B.tags[k].visible = false; } else B.tags[k].visible = true; B.tags[k].material.opacity = B.fin ? T.clamp(1.6 - cel * 1.6, 0, 1) : 1;
      }); hang(cel, u); B.fans.forEach((f, k) => { f.position.y = B.fin ? B.U * .26 * Math.abs(Math.sin(cel * 5 + k * 1.3)) : 0; }); B.bones.needsUpdate = true;
      B.bp = balls.map((i, k) => {
        const g = B.U * (i.sc || 1), p = G.ballAt(B.sc, doc, i, t, u), l = B.lp && B.lp[k]; put(B.sh, sh++, p[0], .02 * r, p[2], 0, g * .24 * Math.max(.5, 1.4 - p[1] / g * .2)); let an = 0, ax = [0, 0, 1];
        if (i.tr) { const f = Math.min(Math.floor(t), doc.frames.length - 2), a = i.tr[f], b = i.tr[f + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d > .05) { ax = [(b[1] - a[1]) / d, 0, -(b[0] - a[0]) / d]; an = Math.hypot(i.x - a[0], i.y - a[1]) / (G.BALL * g); } } m4.compose(v3.set(...p), q4.setFromAxisAngle(s3.set(...ax), an), s3.setScalar(g)); B.ball.setMatrixAt(k, m4); return p;
      });
      stretch(); const X = B.sc && !cel ? G.secs(B.sc, doc, t) : -9, ht = B.sc && !cel ? B.sc.acts.find(e => e.hit && X >= e.x && X < e.x + .3) : null; B.act = B.sc && !cel ? G.focus(B.sc, X) : null; B.spark.visible = !!ht; if (ht) { const w = (X - ht.x) / .3; B.spark.position.set(ht.p[0], Math.max(G.BALL, ht.p[2]) * u, ht.p[1]); B.spark.scale.setScalar(u * (.5 + 1.9 * Math.sqrt(w))); B.spark.material.opacity = .95 * (1 - w) ** 1.4; }
      B.at = at; B.shc = sh; if (B.focus && B.ps.has(B.focus)) { const f = B.ps.get(B.focus); B.ring.position.set(f[0], .01 * r, f[1]); B.ring.visible = !!B.mark3; } else B.ring.visible = false;
      T.linkSegs(doc).forEach(([a, b], k) => B.link.setMatrixAt(k, m4.compose(v3.set((a.x + b.x) / 2, .035 * r, (a.y + b.y) / 2), q4.setFromAxisAngle(UP, -Math.atan2(b.y - a.y, b.x - a.x)), s3.set(Math.hypot(b.x - a.x, b.y - a.y), 1, B.fin ? 0 : r * .2))));
      for (const e of [B.sh, B.link, B.ball, B.dir]) if (e) e.instanceMatrix.needsUpdate = true; paint();
    }
    /** Hoca her çizimde yenilenir; tahta dururken de anlatmayı sürdürür. */
    function hoca(ms) {
      const h = B.hoca, k = B.pl.length, u = B.r * 1.2, doc = B.doc, q = G.coachAt(B.sc, doc, doc.t ?? doc.fi ?? 0, ms / 1000, box, B.at), J = G.J; G.solve(q, u); BD.write(B.bones.image.data, k, J); B.bones.needsUpdate = true;
      B.sh.setMatrixAt(B.shc, m4.compose(v3.set(q.x, .02 * B.r, q.y), q4.setFromAxisAngle(UP, 0), s3.setScalar(B.r * .6))); B.sh.instanceMatrix.needsUpdate = true;
      h.clip.matrix.makeRotationFromEuler({ x: -1.2, y: 0, z: .5, order: 'XYZ' }).setPosition(.14, -G.FORE - .12, .02).premultiply(J.foreL); h.tag.position.set(q.x, u * 2.75, q.y); h.tag.material.opacity = B.fin ? T.clamp(1.6 - B.cel * 1.6, 0, 1) : 1;
    }

    // ---------- Kamera ----------
    function place() { const fv = C.fv || 40; if (cam.fov !== fv) { cam.fov = fv; cam.updateProjectionMatrix(); } const p = C.po * RAD, a = C.az * RAD, R0 = C.d * Math.sin(p); cam.position.set(C.x + R0 * Math.cos(a), C.y + C.d * Math.cos(p), C.z + R0 * Math.sin(a)); cam.up.set(0, 1, 0); cam.lookAt(C.x, C.y, C.z); cam.updateMatrixWorld(); }

    /** Sahanın dört köşesi de ekrana sığacak en yakın bakış; saha, düğmelerden kalan yerde ortalanır. */
    function fit() {
      const k = { ...C }; Object.assign(C, { fv: 40, y: 0 }); const [x, y, w, h] = box, pts = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]], hi = o.out ? .94 : 1 - 124 / HH, lo = o.out ? -.94 : -1 + (o.edit ? 132 : 244) / HH, tall = B ? B.r * 2.6 : 5, a = C.az * RAD, ux = Math.cos(a), uz = Math.sin(a); let off = 0, d = 100;
      const aim = () => { C.x = x + w / 2 + ux * off; C.z = y + h / 2 + uz * off; place(); }, span = () => { let u = -9, v = 9, side = 0; for (const [p, q] of pts) for (const t of [0, tall]) { v3.set(p, t, q).project(cam); if (v3.z >= 1) return null; u = Math.max(u, v3.y); v = Math.min(v, v3.y); side = Math.max(side, Math.abs(v3.x)); } return [u, v, side]; };
      for (let n = 0; n < 7; n++) { let p = 5, q = 1000; for (let i = 0; i < 20; i++) { C.d = d = (p + q) / 2; aim(); const s = span(); if (s && s[2] < .97 && s[0] - s[1] < hi - lo) q = d; else p = d; } C.d = d = q; aim(); const s = span(); if (!s) break; off += ((hi + lo) - (s[0] + s[1])) / 2 * d * Math.tan(cam.fov / 2 * RAD) / Math.max(.3, Math.cos(C.po * RAD)); }
      aim(); const r = { d, x: C.x, z: C.z }; Object.assign(C, k); return r;
    }
    const reach = () => fit().d;
    /** İzleyen kamera: top ya da oyuncu nereye giderse oraya döner. dt sn; ilk karede doğrudan yerine oturur. */
    function follow(dt) {
      const r = B.r, k = snap ? 1 : 1 - Math.exp(-dt * 5), b = B.bp[B.sc ? Math.max(0, B.balls.findIndex(id => B.sc.pl.balls.get(id)?.kick.some(Boolean))) : 0]; let x = C.x, y = r, z = C.z, az = C.az, id = B.focus;
      if (C.f === 'eye') { if (!B.ps.has(id)) { let d = 1e9; for (const [q, p] of B.ps) { const g = b ? Math.hypot(p[0] - b[0], p[1] - b[2]) : 0; if (g < d) { d = g; id = q; } } if (!B.eye) B.eye = id; id = B.eye; } const p = B.ps.get(id); if (!p) return false; x = p[0] + Math.cos(p[2]) * r * 2.6; z = p[1] + Math.sin(p[2]) * r * 2.6; y = r * 1.5; az = p[2] / RAD + 180 + C.oa; }
      if (C.f === 'me') {
        // Oyuncunun kendi gözü: baş hizasında durur, topa bakar; parmakla sağa sola çevrilir.
        const p = B.ps.get(id), e = B.eyes; if (!p || !e) return false; x = e[0]; y = e[1]; z = e[2]; let a = p[2] / RAD, up = 0; if (b) { const dx = b[0] - x, dz = b[2] - z, g = Math.hypot(dx, dz); if (g > r * 1.4) { a += T.clamp(((Math.atan2(dz, dx) / RAD - a) % 360 + 540) % 360 - 180, -100, 100); up = T.clamp(Math.atan2(b[1] - y, g) / RAD * .6, -14, 16); } else up = -11; } az = a + 180 + C.oa; C.po += (T.clamp(84 + up + C.op, 50, 112) - C.po) * (snap ? 1 : 1 - Math.exp(-dt * 4));
      } else if (C.f === 'ask') { const p = B.ps.get(id); if (!p) return false; const me = B.doc.items.find(i => i.id === id), gk = B.doc.items.find(i => i.t === 'p' && i.gk && i.team === me.team), left = gk ? gk.x > box[0] + box[2] / 2 : me.team === 'b', s = left ? -1 : 1; x = p[0] + s * C.span * .28; z = p[1]; y = 0; az = (left ? 0 : 180) + C.oa; }
      else if (C.f !== 'eye') {
        // Topun az öncesiyle az sonrasının ortalamasına bakar: ani vuruşta sıçramaz, oyunun önünü gösterir.
        if (!b) return false; x = b[0]; z = b[2]; const bi = B.sc && !B.fin && B.doc.items.find(i => i.tr && i.t === 'e' && i.k === 'ball' && B.sc.pl.balls.get(i.id)?.kick.some(Boolean)); if (bi) { const S = B.sc.pl.S, n = S.length, c = G.secs(B.sc, B.doc, B.doc.t || 0); let sx = 0, sz = 0, sw = 0; for (let j = -4; j <= 7; j++) { const q = T.clamp(c + j * .16, 0, S[n - 1]); let i = 0; while (i < n - 2 && S[i + 1] <= q) i++; const p = T.posAt(B.sc.pl, B.doc.frames, bi, i + (q - S[i]) / B.doc.frames[i + 1].s), w = 1 - Math.abs(j - 1.5) / 7; sx += p[0] * w; sz += p[1] * w; sw += w; } x = sx / sw; z = sz / sw; }
        // Yayın: kamera tribünde sabit durur, oyuna döner.
        if (C.f === 'tv') { const [bx, by, bw, bh] = box; z = z * .55 + (by + bh / 2) * .45; y = r * .6; az = 90 + T.clamp((x - bx - bw / 2) / bw * 46, -24, 24) + C.oa; } }
      const da = ((az - C.az) % 360 + 540) % 360 - 180, mv = Math.hypot(x - C.x, z - C.z) + Math.abs(da) * .1 + Math.abs(y - C.y); C.x += (x - C.x) * k; C.y += (y - C.y) * k; C.z += (z - C.z) * k; if (C.f !== 'ball') C.az += da * (snap ? 1 : 1 - Math.exp(-dt * (C.f === 'me' ? 4.5 : 3)));
      let gl = false; if (C.go) { const q = 1 - Math.exp(-dt * 5); gl = true; for (const n in C.go) C[n] += (C.go[n] - C[n]) * q; if (Math.abs(C.go.d - C.d) < r * .05) { Object.assign(C, C.go); C.go = null; } }
      snap = false; return gl || mv > r * (C.f === 'me' ? .004 : .02);
    }
    /** Hazır bakış. id: çizim ekranında gözünden bakılacak oyuncu (yoksa topa en yakın oyuncu). Dönen: açıldı mı. */
    function view(name, soft, id) {
      if (o.edit && (name === 'me' || name === 'eye')) { const b = B.bp[0] || [box[0] + box[2] / 2, 0, box[1] + box[3] / 2], n = id || [...B.ps].sort((p, q) => Math.hypot(p[1][0] - b[0], p[1][1] - b[2]) - Math.hypot(q[1][0] - b[0], q[1][1] - b[2])).map(p => p[0])[0]; if (!n) return false; focus(n); } else if (o.edit && B.focus) focus(null);
      look(name, soft); return true;
    }
    function look(name, soft) {
      const V = VIEWS[name] || VIEWS.side; B.eye = null; C.oa = C.op = 0; C.go = null;
      if (name === 'me' || name === 'ask') {
        cancelAnimationFrame(anim); const tall = HH > W; C.span = T.clamp(Math.max(0, ...T.runsOf(B.doc, B.focus).map(q => q.d)) * 1.25, B.r * 9, B.r * 26); const to = name === 'me' ? { d: B.r * .02, fv: tall ? 78 : 56 } : { d: C.span / (Math.tan(20 * RAD) * Math.min(1, cam.aspect * 1.25)), po: V.po, fv: 40 };
        C.f = name; C.d0 = Math.max(to.d, B.r); if (soft) C.go = to; else Object.assign(C, to); snap = !soft; return paint();
      } if (V.f) { cancelAnimationFrame(anim); C.f = null; C.d0 = reach(); C.f = name; C.fv = V.fov; C.po = V.po; if (name !== 'eye') C.az = V.az; C.d = B.r * (name === 'tv' ? Math.max(33, 6.2 / (.2035 * cam.aspect)) : name === 'ball' ? HH > W ? 22 : 17 : HH > W ? 11 : 9); snap = !soft; return paint(); } C.f = null; C.fv = 40; C.y = 0; const az = name === 'top' && HH > W ? 180 : V.az, from = { ...C }, [x, y, w, h] = box; cancelAnimationFrame(anim); C.az = az; C.po = V.po; const to = { az, po: V.po, ...fit() }; C.d0 = to.d; if (!soft) { Object.assign(C, to); return paint(); }
      const da = ((to.az - from.az) % 360 + 540) % 360 - 180, t0 = performance.now(), step = t => { if (dead) return; const u = Math.min(1, (t - t0) / 450), e = u * u * (3 - 2 * u); C.az = from.az + da * e; for (const k of ['po', 'd', 'x', 'z']) C[k] = from[k] + (to[k] - from[k]) * e; paint(); if (u < 1) anim = requestAnimationFrame(step); }; Object.assign(C, from); anim = requestAnimationFrame(step);
    }
    /** Ekranda (a, b) piksel kaydırma → yerde kaydırma. */
    function pan(a, b) { if (C.f) return; const k = 2 * C.d * Math.tan(cam.fov / 2 * RAD) / HH, s = C.az * RAD, fx = -Math.cos(s), fz = -Math.sin(s), [x, y, w, h] = box, q = b * k / Math.max(.35, Math.cos(C.po * RAD)); C.x = T.clamp(C.x + fz * a * k + fx * q, x, x + w); C.z = T.clamp(C.z - fx * a * k + fz * q, y, y + h); }
    function zoom(f) { if (C.f === 'me') return; C.go = null; C.d = T.clamp(C.d * f, Math.min(C.d0 * .18, B.r * 5), C.d0 * 1.4); }
    function orbit(dx, dy) { cancelAnimationFrame(anim); if (C.f && C.f !== 'ball') C.oa += dx * .35; C.az += dx * .35; if (C.f === 'me') C.op = clamp(C.op - dy * .25, -34, 28); else C.po = clamp(C.po - dy * .3, 2, 84); paint(); }
    const pinch = (f, dx, dy) => { cancelAnimationFrame(anim); zoom(f); pan(dx, dy); paint(); };
    const pts = new Map(); let moved = 0, multi = false; const mid = () => { const [a, b] = [...pts.values()]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1])]; };
    if (!o.edit) cv.addEventListener('pointerdown', e => { if (B) B.wake = performance.now(); cancelAnimationFrame(anim); try { cv.setPointerCapture(e.pointerId); } catch (_) {} if (!pts.size) { moved = 0; multi = false; } if (pts.size < 2) pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size > 1) multi = true; });
    cv.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1];
      if (pts.size > 1) { const a = mid(); pts.set(e.pointerId, [e.clientX, e.clientY]); const b = mid(); pinch(a[2] > 10 && b[2] > 10 ? a[2] / b[2] : 1, b[0] - a[0], b[1] - a[1]); }
      else { moved += Math.hypot(dx, dy); pts.set(e.pointerId, [e.clientX, e.clientY]); if (moved < 8) return; orbit(dx, dy); }
    });
    const up = e => { if (!pts.delete(e.pointerId)) return; if (e.type === 'pointerup' && !pts.size && !multi && moved < 8 && o.tap) { const b = cv.getBoundingClientRect(); o.tap(e.clientX - b.left, e.clientY - b.top); } }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    if (!o.edit) cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(e.deltaY * .001)); paint(); }, { passive: false });
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!dead && o.onLost) o.onLost(); });

    // ---------- Ekran ile saha arasında ----------
    const px = (x, h, z) => { v3.set(x, h, z).project(cam); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * HH, v3.z]; }, to = (x, y) => { const p = px(x, 0, y); if (p[2] < 1) return [p[0], p[1]]; return [-1e4, -1e4]; };
    /** Ekran noktasının yerdeki karşılığı; ufkun üstünde sahanın çok ötesi. */
    function from(a, b) { v3.set(a / W * 2 - 1, 1 - b / HH * 2, .5).unproject(cam).sub(cam.position).normalize(); const y = Math.min(v3.y, -.012), t = cam.position.y / -y; return [cam.position.x + v3.x * t, cam.position.z + v3.z * t]; }
    /** Noktadaki piksel/metre. */
    const scale = (x, y) => { const c = Math.cos(C.az * RAD), s = Math.sin(C.az * RAD), p = px(x - s * .5, 0, y + c * .5), q = px(x + s * .5, 0, y - c * .5); return Math.max(.5, Math.hypot(p[0] - q[0], p[1] - q[1])); };
    /** Düz tahtanın dokunma ve çizim hesaplarının 3D'de de çalışması için görünüm. */
    const lens = () => { place(); return { v: false, s: scale(C.f ? box[0] + box[2] / 2 : C.x, C.f ? box[1] + box[3] / 2 : C.z), at: scale, W, H: HH, crop: box, ox: 0, oy: 0, vw: box[2], vh: box[3], to, from, d3: true }; };
    /** Dokunulan oyuncu, top ya da malzeme. Oyuncunun ayağından başına kadar her yeri tutulur. */
    function pick(p, only) {
      let best = null, bd = 1e9; const seg = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t); };
      for (const i of B.doc.items) { if (i.t === 's' || (only === 'p' && i.t !== 'p') || i.id === B.hid) continue; const isP = i.t === 'p', h = isP ? B.r * 2.5 : i.k === 'ball' ? B.U * .4 : FLAT.includes(i.k) || i.k === 'disc' ? .1 : B.U * (i.sc || 1), a = px(i.x, 0, i.y), b = px(i.x, h, i.y); if (a[2] >= 1) continue; const s = scale(i.x, i.y), w = isP ? B.r * .6 * s : i.k === 'ball' ? 0 : Math.min(...T.EQUIP[i.k].box) * B.U * (i.sc || 1) * s, d = Math.max(0, seg(a, b) - w); if (d > Math.max(20 - w, 8)) continue; const z = d + (isP ? 0 : i.k === 'ball' ? -3 : 4) + a[2] * 2; if (z < bd) { bd = z; best = i; } }
      return best;
    }

    let idle = 0, rest = false; const tickIdle = () => { idle = 0; if (!raf && !dead) { rest = true; paint(); } };
    function now(t) {
      raf = 0; if (dead || !B) return; const still = rest; rest = false; if (B.hoca) hoca(t); const keep = B.fin ? { ...C } : null; if (C.f && !keep && follow(Math.min(.1, Math.max(.001, (t - last) / 1000)))) paint();
      // Sevinçte kamera olduğu yönden golcüye ve bayrağa yaklaşır.
      if (keep) { const w = T.clamp((B.cel - .3) / 1.9, 0, 1), e = w * w * (3 - 2 * w), d = B.r * B.fin.z * Math.max(5.6 / (Math.tan(cam.fov / 2 * RAD) * cam.aspect), 12.5), mix = (k, v) => { C[k] += (v - C[k]) * e; }; mix('x', B.fin.q[0]); mix('z', B.fin.q[1]); mix('y', B.r * 1.2); mix('d', d); mix('po', 70); C.fv = 40; }
      // Oynarken önemli vuruşta kamera oyuncuya yaklaşır ve hareketi yandan gösterir; durunca eski yerine döner.
      const A = !keep && !C.f && FX.near && live && B.act, zt = A ? A.w : 0, zk = o.out ? 1 : 1 - Math.exp(-Math.min(.1, Math.max(.001, (t - last) / 1000)) * 12); B.zw += (zt - B.zw) * zk; if (A) B.za = A; let back = null;
      if (B.zw > .004 && B.za) {
        const e = B.zw * .94, z = B.za; back = { ...C }; const mix = (k, v) => { C[k] += (v - C[k]) * e; }; mix('x', z.p[0]); mix('z', z.p[1]); mix('y', B.r * 1.25); mix('fv', 40); mix('d', Math.min(C.d, B.r * Math.max(2.5 / (Math.tan(cam.fov / 2 * RAD) * cam.aspect), 7))); mix('po', Math.max(C.po, 72));
        if (z.dir !== null) { const n = q => ((q % 360) + 540) % 360 - 180, a = z.dir / RAD, p = n(a + 90 - C.az), q = n(a - 90 - C.az), s = Math.abs(p) < Math.abs(q) ? p : q; C.az += T.clamp(s, -62, 62) * e; } if (!A) paint();
      } else B.zw = zt ? B.zw : 0;
      // Kendi gözünden bakarken kendi gövdesi ve etiketi görüntüyü kapatmaz.
      const hid = C.f === 'me' && !keep && C.d < B.r * 2 ? B.focus : null; if (hid !== B.hid) { B.hid = hid; sync(B.doc); }
      place(); B.sky.position.set(cam.position.x, -8, cam.position.z); sc.fog.near = C.d + box[2] * .9; sc.fog.far = C.d + box[2] * 3.2;
      // Saha ortasındaki işaret bakan kişiye düz durur; arkası dönük pano görüntüyü kapatmaz.
      if (B.mark) B.mark.rotation.y = -(Math.round(C.az / 90) * 90 - 90) * RAD; for (const s of B.signs) s.visible = (cam.position.x - s.position.x) * s.userData.n[0] + (cam.position.z - s.position.z) * s.userData.n[1] > 0;
      // Etiket uzakta da okunur: ekranda en az 13 piksellik numara.
      const px = 2 * Math.tan(cam.fov / 2 * RAD) / HH; for (const s of B.tags) { const q = (o.out ? Math.min(W, HH) / 30 : 13) * px * s.position.distanceTo(cam.position), k = T.clamp(B.r * .72, q, q * 1.25) / 36; s.scale.set(320 * k, 160 * k, 1); }
      if (!B.fin) for (const s of B.tags) s.material.opacity = 1 - .7 * B.zw; /* yakın çekimde numara hareketi örtmez */
      if (B.hoca) { const s = B.hoca.tag, q = (o.out ? Math.min(W, HH) / 34 : 12) * px * s.position.distanceTo(cam.position), k = T.clamp(B.r * .62, q, q * 1.3) / 46; s.scale.set(s.userData.w * k, 104 * k, 1); /* dar ekranda ad kenardan taşmaz */ const hw = s.userData.w * k / (px * s.position.distanceTo(cam.position)) / 2, X = (v3.copy(s.position).project(cam).x + 1) / 2 * W; s.center.x = X > -hw && X < W + hw ? .5 - (Math.max(0, hw + 6 - X) - Math.max(0, X + hw + 6 - W)) / (2 * hw) : .5; }
      if (B.rain) { const f = (t / 1000 * B.U * 17) % B.rh; B.rain.forEach((m, i) => m.position.set(C.x, i * B.rh - f, C.z)); if (!o.out) paint(); }
      // Uzaktaki oyuncu seyrek ağla çizilir; göz farkı görmez, telefon rahatlar.
      B.men.geometry = B.lod[low || B.r * 2.3 / (px * Math.max(C.d, C.f === 'me' ? B.r * 9 : 0)) * dpr < 130 ? 1 : 0];
      for (const [s, id] of notes) { const k = B.pl.indexOf(id), q = Math.max((o.out ? Math.min(W, HH) / 46 : 10) * px * B.tags[k].position.distanceTo(cam.position), B.r * .3) / 36; s.position.copy(B.tags[k].position); s.visible = B.tags[k].visible; s.scale.set(512 * q, 72 * q, 1); }
      R.render(sc, cam); if (keep || back) { Object.assign(C, keep || back); } if (o.after) o.after();
      // Telefon yetişemiyorsa çözünürlük bir kademe düşer.
      const dt = t - last; last = t; if (B.hoca && !o.out && !raf && !idle && t - B.wake < 90000) idle = setTimeout(tickIdle, 45); // hoca dururken saniyede ~20 kare; dokunulmazsa bir buçuk dakikada dinlenir
      if (!o.out && !still && dt > 0 && dt < 250) { slow = slow * .93 + dt * .07; if (slow > 34 && dpr <= 1 && sun.castShadow) { sun.castShadow = false; slow = 16; } if (slow > 30 && dpr > 1) { dpr = Math.max(1, dpr - .5); slow = 16; R.setPixelRatio(dpr); R.setSize(W, HH, false); } }
    }
    function size(w, h) { const first = W === 1, turn = (w > h) !== (W > HH); W = w; HH = h; R.setPixelRatio(dpr); R.setSize(w, h, false); cam.aspect = w / h; cam.setViewOffset(w, h, 0, o.out || o.edit ? 0 : 30, w, h); /* alttaki düğmelere yer */ if (first || turn) return true; C.d0 = reach(); paint(); return false; }
    /** Bakış açısı: dışa aktarma, ekranda görülen açıyı başka boyutta kurar. */
    const pose = () => C.f ? ({ f: C.f, k: C.d / B.r, az: C.az, po: C.po, id: B.focus || B.eye }) : ({ az: C.az, po: C.po, k: C.d / reach(), x: C.x, z: C.z });
    function setPose(p) { if (p.f) { view(p.f); C.po = p.po; C.az = p.az; C.d = p.k * B.r; focus(p.id); return; } C.az = p.az; C.po = p.po; C.d0 = reach(); C.d = C.d0 * p.k; C.x = p.x; C.z = p.z; paint(); }
    /** Kareyi hemen çizer; ardından tuval aynı anda kopyalanabilir. */
    function frame(doc, lazy) { if (o.edit) update(doc, lazy); else sync(doc); cancelAnimationFrame(raf); now(performance.now()); }
    /** Ekrandaki noktada ne var: { id: oyuncu, p: yerdeki [x, y] }. */
    function hit(a, b) {
      place(); let id = null, d = 1e9; for (const [k, p] of B.ps) { v3.set(p[0], B.r * 1.15, p[1]).project(cam); if (v3.z > 1) continue; const x = (v3.x + 1) / 2 * W, y = (1 - v3.y) / 2 * HH; v3.set(p[0], B.r * 2.3, p[1]).project(cam); const lim = Math.max(26, Math.abs((1 - v3.y) / 2 * HH - y) * 1.1), g = Math.hypot(x - a, y - b); if (g < lim && g < d) { d = g; id = k; } }
      v3.set(a / W * 2 - 1, 1 - b / HH * 2, .5).unproject(cam).sub(cam.position); const k = v3.y < 0 ? -cam.position.y / v3.y : 0; return { id, p: k ? [T.clamp(cam.position.x + v3.x * k, box[0], box[0] + box[2]), T.clamp(cam.position.z + v3.z * k, box[1], box[1] + box[3])] : null };
    }
    /** Komut verilecek ya da izlenecek oyuncu; ring: yerde halka. */
    function focus(id, ring) { const nw = B.focus !== id; B.focus = id; if (nw && id && B.doc) sync(B.doc); B.mark3 = ring && id; B.ring.visible = !!B.mark3; if (id && B.ps.has(id)) { const f = B.ps.get(id); B.ring.position.set(f[0], .01 * B.r, f[1]); } paint(); }
    /** Oynatma hızı: önemli hareketlerde ağırlaşır. live: şimdi oynuyor mu (kamera yalnız oynarken yaklaşır). */
    const rate = doc => (FX.near && B && B.sc ? G.slow(B.sc, G.secs(B.sc, doc, doc.t || 0)) : 1), setLive = on => { if (live !== on) { live = on; paint(); } };
    function dispose() { if (dead) return; dead = true; clearTimeout(idle); cancelAnimationFrame(raf); cancelAnimationFrame(anim); for (const g of [tm, eq, og, grp]) if (g) free(g); for (const t of pills.values()) t.dispose(); R.dispose(); R.forceContextLoss(); }
    return { rate, live: setLive, hit, focus, set, sync, update, orbit, pinch, lens, pick, view, pose, setPose, frame, size, dispose, cam: C, info: () => ({ shadow: sun.castShadow, calls: R.info.render.calls, tri: R.info.render.triangles, dpr }) };
  }
  root.btt3d = { create, VIEWS, FX };
})(window);
