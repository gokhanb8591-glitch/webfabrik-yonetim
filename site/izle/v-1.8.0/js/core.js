/* Bulut Taktik Tahtam çekirdeği: saha ölçüleri, dizilişler, çizim ve dokunma hesapları. DOM'a bağlı değildir.
 * Bütün konumlar metre cinsindendir ve sahanın yatay hâline göre saklanır (x: hücum yönü, y: genişlik);
 * yatay/dikey çevirme yalnız görünümü değiştirir, veriyi değiştirmez. */
(function (root) {
  'use strict';
  const FOOT = { w: 105, h: 68 };
  const PITCH = {
    full: { label: tr("tam_saha"), world: 'foot', crop: [0, 0, 105, 68] },
    half: { label: tr("yari_saha"), world: 'foot', crop: [52.5, 0, 52.5, 68] },
    box: { label: tr("ceza_sahasi_cevresi"), world: 'foot', crop: [68, 8, 37, 52] },
    blank: { label: tr("bos_alan"), world: 'blank', crop: [0, 0, 60, 40] },
    futsal: { label: tr("futsal_sahasi"), world: 'futsal', crop: [0, 0, 40, 20] },
    photo: { label: tr("fotograf"), world: 'photo', crop: [0, 0, 90, 60] },
  };
  /** Tahtanın görünen alanı [x, y, en, boy]; fotoğrafta resmin en boy oranına göre. */
  const area = doc => {
    const p = doc.pitch;
    if (p.type !== 'photo') return PITCH[p.type].crop;
    const r = p.ar || 1.5;
    return r >= 1 ? [0, 0, 60 * r, 60] : [0, 0, 60, 60 / r];
  };
  const base = doc => (doc.pitch.type === 'photo' ? 42 : PITCH[doc.pitch.type].crop[3]),
    pad = doc => (doc.pitch.type === 'photo' ? 0 : PITCH[doc.pitch.type].crop[3] * 0.045);
  /** Kulüp işareti: logo, altında kulübün adı (logo yoksa yalnız ad). Kare tuval; yazı saha çizgisinin renginde. */
  let marks = {},
    markLogo = null,
    clubInfo = { name: '', c1: '#0F1728', c2: '#0CAEC8' };
  function clubMark(line) {
    if (typeof document === 'undefined' || (!markLogo && !clubInfo.name)) return null;
    if (marks[line]) return marks[line];
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d');
    if (markLogo) {
      const k = Math.min(360 / markLogo.naturalWidth, 360 / markLogo.naturalHeight),
        w = markLogo.naturalWidth * k,
        h = markLogo.naturalHeight * k;
      g.drawImage(markLogo, 256 - w / 2, 180 - h / 2, w, h);
    }
    let px = markLogo ? 74 : 96;
    g.font = `800 ${px}px ${FONT}`;
    while (px > 30 && g.measureText(clubInfo.name).width > 492) {
      px -= 4;
      g.font = `800 ${px}px ${FONT}`;
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = line;
    g.fillText(clubInfo.name, 256, markLogo ? 430 : 256);
    return (marks[line] = c);
  }
  /** İki renk birbirine yakın mı (rakip forması kulübünkiyle karışmasın). */
  const near = (a, b) => {
    const x = parseInt(String(a).slice(1), 16),
      y = parseInt(String(b).slice(1), 16);
    return Math.hypot((x >> 16) - (y >> 16), ((x >> 8) & 255) - ((y >> 8) & 255), (x & 255) - (y & 255)) < 110;
  };
  const setClub = c => {
    clubInfo = { name: (c && c.name) || '', c1: (c && c.c1) || '#0F1728', c2: (c && c.c2) || '#0CAEC8' };
    marks = {};
    rings = {};
  };
  /** Orta yuvarlağın içine tam sığan arma: ortada logo, altta yay boyunca kulübün adı, iki yanda defne dalı. Kenar = yuvarlağın çapı. */
  let rings = {};
  /** Rengin koyusu (f < 1) ya da açığı (f > 1; 2 beyaz). */
  const tone = (c, f) => {
    const n = parseInt(String(c).slice(1), 16),
      k = v => Math.round(f <= 1 ? v * f : v + (255 - v) * (f - 1));
    return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(v => k(v).toString(16).padStart(2, '0')).join('');
  };
  const initials = n =>
    n
      .split(/\s+/)
      .map(q => q[0] || '')
      .join('')
      .slice(0, 3)
      .toLocaleUpperCase(BTT_LC);
  function clubRing(line) {
    if (typeof document === 'undefined' || (!markLogo && !clubInfo.name)) return null;
    if (rings[line]) return rings[line];
    const c = document.createElement('canvas'),
      g = c.getContext('2d'),
      R = 512;
    c.width = c.height = R * 2;
    g.translate(R, R);
    g.globalAlpha = 0.5;
    if (markLogo) {
      const k = Math.min(636 / markLogo.naturalWidth, 636 / markLogo.naturalHeight),
        lw = markLogo.naturalWidth * k,
        lh = markLogo.naturalHeight * k;
      g.drawImage(markLogo, -lw / 2, -lh / 2, lw, lh);
    }
    g.fillStyle = g.strokeStyle = line;
    g.globalAlpha = 0.8;
    // Yazı: alttaki yayda soldan sağa, harfler merkeze dik.
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const r = 408,
      tx = [...clubInfo.name];
    let px = 112,
      ws,
      half;
    // Uzun ad küçülür; yazı yuvarlağın yarısından çoğunu kaplamaz.
    do {
      g.font = `800 ${px}px ${FONT}`;
      ws = tx.map(q => g.measureText(q).width + 5);
      half = ws.reduce((a, b) => a + b, 0) / r / 2;
      px -= 4;
    } while (half > 1.75 && px > 40);
    if (!markLogo) {
      let f = 260;
      const t = initials(clubInfo.name);
      do g.font = `900 ${f}px ${FONT}`;
      while (g.measureText(t).width > 520 && (f -= 10) > 60);
      g.fillText(t, 0, 0);
      g.font = `800 ${px + 4}px ${FONT}`;
    }
    let a = Math.PI / 2 + half;
    tx.forEach((q, i) => {
      a -= ws[i] / r / 2;
      g.save();
      g.rotate(a - Math.PI / 2);
      g.fillText(q, 0, r);
      g.restore();
      a -= ws[i] / r / 2;
    });
    // Defne dalları: yazının iki ucundan tepeye.
    const a0 = Math.PI / 2 - half - 0.16,
      a1 = -Math.PI / 2 + 0.2,
      N = 11;
    g.lineCap = 'round';
    for (const sx of [1, -1]) {
      g.save();
      g.scale(sx, 1);
      g.lineWidth = 9;
      g.beginPath();
      g.arc(0, 0, r, a1, a0);
      g.stroke();
      for (let i = 0; i < N; i++)
        for (const o of [1, -1]) {
          const t = a0 + ((a1 - a0) * (i + 0.35)) / N;
          g.save();
          g.rotate(t);
          g.translate(r, 0);
          g.rotate(-Math.PI / 2 + o * 0.62);
          g.beginPath();
          g.moveTo(0, 0);
          g.quadraticCurveTo(40, -24, 78, 0);
          g.quadraticCurveTo(40, 24, 0, 0);
          g.fill();
          g.restore();
        }
      g.restore();
    }
    g.beginPath();
    g.arc(0, -r, 17, 0, 7);
    g.fill();
    return (rings[line] = c);
  }
  /** Armanın yeri ve çapı [x, y, çap] (metre): orta yuvarlağın içi; yarı saha ve ceza sahasında çizgilere değmeyen boşluk. */
  function ringAt(doc) {
    const [x, y, w, h] = area(doc),
      k = doc.pitch.type;
    if (k === 'half') return [73.25, 34, 17.6];
    if (k === 'box') return [76.4, 34, 14.5];
    return [x + w / 2, y + h / 2, (k === 'full' ? 18.3 : k === 'futsal' ? 6 : h * 0.27) * 0.97];
  }
  let photoOf = () => null; // uid → hazır görsel; ekran tarafı verir
  const THEMES = {
    green: { label: tr("yesil"), a: '#2F8F4E', b: '#2A8447', line: '#FFFFFF' },
    dark: { label: tr("koyu_yesil"), a: '#1C5A37', b: '#195031', line: '#E9F5EE' },
    turq: { label: tr("turkuaz"), a: '#0A8794', b: '#097D89', line: '#FFFFFF' },
    light: { label: tr("acik_guneste"), a: '#FFFFFF', b: '#F1F7F8', line: '#17323A' },
    black: { label: tr("siyah_tahta"), a: '#20282A', b: '#1C2426', line: '#DDE7E9' },
  };
  const FORMS = [
    [tr("11_e_11"), ['4-4-2', '4-3-3', '4-2-3-1', '3-5-2', '3-4-3', '5-3-2', '4-1-4-1']],
    [tr("8_e_8"), ['3-3-1', '2-3-2', '3-2-2', '2-4-1', '3-1-3']],
    [tr("7_ye_7"), ['2-3-1', '3-2-1', '2-2-2', '3-1-2', '1-3-2']],
    [tr("futsal"), ['1-2-1', '2-2', '3-1']],
  ];
  // Alışılmış forma numaraları (savunmadan hücuma, soldan sağa). Listede olmayan diziliş sırayla numaralanır.
  const NUMS = {
    '4-4-2': [1, 3, 5, 4, 2, 11, 8, 6, 7, 10, 9],
    '4-3-3': [1, 3, 5, 4, 2, 8, 6, 10, 11, 9, 7],
    '4-2-3-1': [1, 3, 5, 4, 2, 8, 6, 11, 10, 7, 9],
    '3-5-2': [1, 5, 4, 2, 3, 8, 6, 10, 7, 11, 9],
    '3-4-3': [1, 5, 4, 2, 3, 8, 6, 7, 11, 9, 10],
    '5-3-2': [1, 3, 5, 4, 6, 2, 8, 10, 7, 11, 9],
    '4-1-4-1': [1, 3, 5, 4, 2, 6, 11, 8, 10, 7, 9],
  };
  const COLORS = ['#FFFFFF', '#111820', '#FFD43B', '#E5383B', '#16C7D9', '#FF8A3D', '#7ED957', '#C77DFF'];
  const TEAM_COLORS = ['#16C7D9', '#FFFFFF', '#E5383B', '#FF8A3D', '#FFD43B', '#1B9E5A', '#8E44AD', '#111820'];
  const DRAW = {
    free: tr("serbest_cizim"),
    line: tr("duz_cizgi"),
    pass: tr("pas"),
    run: tr("topsuz_kosu"),
    dribble: tr("top_surme"),
    curve: tr("egri_ok"),
    circle: tr("daire"),
    rect: tr("dikdortgen"),
    poly: tr("bolge"),
    text: tr("yazi"),
    dist: tr("mesafe"),
  };
  // Malzemeler. up: ekranda hep dik çizilir (saha çevrilse de); diğerleri sahayla döner. box: yarı en ve boy (birim: malzeme ölçüsü).
  const EQUIP = {
    ball: { label: tr("top"), color: '#FFFFFF', up: 1, box: [0.5, 0.5] },
    cone: { label: tr("huni"), color: '#FF8A3D', up: 1, box: [0.7, 0.8] },
    disc: { label: tr("canak"), color: '#FFD43B', up: 1, box: [0.6, 0.36] },
    pole: { label: tr("slalom_cubugu"), color: '#E5383B', up: 1, box: [0.35, 1.2] },
    hurdle: { label: tr("engel"), color: '#FFD43B', box: [0.35, 1] },
    ladder: { label: tr("merdiven"), color: '#FFD43B', box: [2.5, 0.55] },
    ring: { label: tr("cember"), color: '#16C7D9', up: 1, box: [0.75, 0.75] },
    dummy: { label: tr("manken"), color: '#16C7D9', up: 1, box: [0.6, 1.25] },
    goal: { label: tr("buyuk_kale"), color: '#FFFFFF', box: [0.5, 1.55] },
    mini: { label: tr("mini_kale"), color: '#FFFFFF', box: [0.32, 0.75] },
  };
  const TOPICS = [
    tr("pas"),
    tr("pres"),
    tr("bitiricilik"),
    tr("duran_top"),
    tr("dar_alan"),
    tr("cikis"),
    tr("top_surme"),
    tr("savunma"),
    tr("gecis"),
    tr("kaleci"),
    tr("koordinasyon"),
    tr("kondisyon"),
    tr("isinma"),
    tr("oyun"),
  ];
  const AGES = ['U7', 'U8', 'U9', 'U10', 'U11', 'U12', 'U13', 'U14', 'U15', 'U16', 'U17', 'U18', 'U19', tr("a_takim")];
  const MAX_FRAMES = 40,
    FRAME_S = 1.5;
  const LINK = '#FFD43B';
  const ARROW = ['line', 'pass', 'run', 'dribble', 'curve'];
  const round = v => Math.round(v * 100) / 100;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const clone = o => JSON.parse(JSON.stringify(o));
  function uid() {
    const a = new Uint8Array(16);
    (root.crypto || require('crypto').webcrypto).getRandomValues(a);
    return Array.from(a, x => x.toString(16).padStart(2, '0')).join('');
  }
  const iid = () => Math.random().toString(36).slice(2, 9) + Math.random().toString(36).slice(2, 5);

  function newDoc(o) {
    return {
      v: 1,
      pitch: { type: (o && o.type) || 'full', orient: (o && o.orient) || 'v', theme: 'green' },
      teams: {
        a: {
          name: clubInfo.name || tr("bizim_takim"),
          color: clubInfo.c1 === '#0F1728' && !clubInfo.name ? '#16C7D9' : clubInfo.c1,
          gk: '#FFD43B',
        },
        b: { name: tr("rakip"), color: near(clubInfo.c1, '#E5383B') ? '#FFFFFF' : '#E5383B', gk: '#7ED957' },
      },
      show: { names: true, photos: false, dirs: true },
      size: 1,
      items: [],
      bench: { a: [], b: [] },
    };
  }
  /** Çalışma bilgileri: konu, yaş, oyuncu sayısı, süre, alan, hedef, notlar. Boşsa null (boş nesne sunucuda diziye dönüşür). */
  function cleanMeta(m) {
    if (!m || typeof m !== 'object') return null;
    const o = {},
      num = v => {
        const n = Math.round(Number(v));
        return n > 0 && n < 1000 ? n : 0;
      };
    const tp = (Array.isArray(m.topics) ? m.topics : []).filter(t => TOPICS.includes(t)),
      ag = (Array.isArray(m.ages) ? m.ages : []).filter(a => AGES.includes(a));
    if (tp.length) o.topics = tp;
    if (ag.length) o.ages = ag;
    let a = num(m.pmin),
      b = num(m.pmax);
    if (a && b && a > b) [a, b] = [b, a];
    if (a) o.pmin = a;
    if (b) o.pmax = b;
    if (num(m.min)) o.min = num(m.min);
    for (const [k, n] of [
      ['area', 40],
      ['goal', 300],
      ['notes', 3000],
    ]) {
      const t = String(m[k] || '')
        .trim()
        .slice(0, n);
      if (t) o[k] = t;
    }
    return Object.keys(o).length ? o : null;
  }
  /** Taktik ödevi soruları: k. karede sorulur; mc şıklı (a doğru şık), spot sahada yer işaretleme (at doğru yer, r kabul mesafesi). */
  function cleanQuiz(l, N) {
    return (Array.isArray(l) ? l : [])
      .map(q => {
        if (!q || !/^[a-z0-9]{1,24}$/i.test(q.id) || !String(q.q || '').trim()) return null;
        const o = {
          id: String(q.id),
          k: clamp(Math.round(Number(q.k)) || 0, 0, Math.max(0, N - 1)),
          t: q.t === 'spot' ? 'spot' : 'mc',
          q: String(q.q).trim().slice(0, 160),
        };
        if (o.t === 'spot') {
          if (!Array.isArray(q.at) || !Number.isFinite(q.at[0]) || !Number.isFinite(q.at[1])) return null;
          o.at = [q.at[0], q.at[1]];
          o.r = clamp(Number(q.r) || 6, 2, 15);
          return o;
        }
        o.o = (Array.isArray(q.o) ? q.o : [])
          .map(x =>
            String(x ?? '')
              .trim()
              .slice(0, 60),
          )
          .filter(Boolean)
          .slice(0, 4);
        if (o.o.length < 2) return null;
        o.a = clamp(Math.round(Number(q.a)) || 0, 0, o.o.length - 1);
        return o;
      })
      .filter(Boolean)
      .slice(0, 10)
      .sort((a, b) => a.k - b.k);
  }
  /** Sesli anlatım: a ses kaydı, d süre (sn), tl [[sn, kare, 3D açısı]] konuşurken tahtanın nerede olduğu. */
  function cleanVoice(v) {
    if (!v || !/^[a-f0-9]{32}$/.test(v.a) || !(v.d > 0) || !Array.isArray(v.tl)) return null;
    const tl = v.tl
      .filter(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]))
      .slice(0, 1500)
      .map(p => (p[2] ? [p[0], p[1], String(p[2])] : [p[0], p[1]]));
    return tl.length ? { a: v.a, d: Math.min(300, Number(v.d)), tl } : null;
  }
  /** Anlatımın s. saniyesinde tahta hangi karede. */
  function voiceAt(tl, s) {
    let i = 0;
    while (i < tl.length - 1 && tl[i + 1][0] <= s) i++;
    const a = tl[i],
      b = tl[i + 1];
    return { t: b && b[0] > a[0] ? a[1] + (b[1] - a[1]) * clamp((s - a[0]) / (b[0] - a[0]), 0, 1) : a[1], view: a[2] || null };
  }
  /** Kare eklenince ya da silinince sorular ve anlatım aynı ana bağlı kalır. */
  function shiftMarks(doc, k, d) {
    for (const q of doc.quiz || []) if (d > 0 ? q.k >= k : q.k > k) q.k += d;
    if (doc.voice) for (const p of doc.voice.tl) if (d > 0 ? p[1] >= k : p[1] > k) p[1] = Math.max(0, p[1] + d);
  }
  /** Duran top defterinin bölümleri. */
  const SETPIECES = {
    korner: tr("korner"),
    serbest: tr("serbest_vurus"),
    tac: tr("tac"),
    penalti: tr("penalti"),
    baslama: tr("baslama_vurusu"),
    kalevurusu: tr("kale_vurusu"),
    savunma: tr("duran_topta_savunma"),
  };
  function cleanMatch(m) {
    if (!m || typeof m !== 'object') return null;
    const o = {};
    for (const [k, n] of [
      ['title', 60],
      ['opp', 60],
      ['date', 10],
      ['time', 5],
      ['place', 80],
    ]) {
      const t = String(m[k] || '')
        .trim()
        .slice(0, n);
      if (t) o[k] = t;
    }
    return Object.keys(o).length ? o : null;
  }
  /** YouTube adresinden video kimliği ve başlangıç saniyesi; tanınmazsa null. */
  function parseYt(url) {
    const s = String(url || '').trim(),
      m =
        /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})(?![\w-])/.exec(
          s,
        );
    if (!m) return null;
    const q = /[?&#](?:t|start)=(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?/.exec(s);
    return { id: m[1], t: q ? (+q[1] || 0) * 3600 + (+q[2] || 0) * 60 + (+q[3] || 0) : 0 };
  }
  /** Eski ya da eksik kaydı tamamlar; bilinmeyen öğeyi atar (bozuk veri ekranı kilitlemesin). */
  /** 1.5 ve öncesinin komutları (frames[k].c) yeni biçime çevrilir: k-1 → k adımının komutu oyuncunun ac[k-1]'inde durur. Yerler zaten karelerde yazılıdır. */
  const OLD_ACT = {
    pass: 'pas',
    cross: 'orta',
    dribble: 'sur',
    shoot: 'sut',
    header: 'kafa',
    run: 'kos',
    sprint: 'depar',
    press: 'pres',
    mark: 'tut',
    tackle: 'kay',
    save: 'uc',
    back: 'don',
    hold: 'bekle',
  };
  function oldOrders(doc, frames) {
    const by = new Map(doc.items.map(i => [i.id, i])),
      N = doc.frames.length;
    for (let k = 1; k < N; k++)
      for (const o of Array.isArray(frames[k] && frames[k].c) ? frames[k].c : []) {
        const p = o && by.get(o.id),
          key = o && Object.hasOwn(OLD_ACT, o.k) && OLD_ACT[o.k];
        if (!p || p.t !== 'p' || !p.tr || !key) continue;
        if (!Array.isArray(p.ac)) p.ac = Array(N).fill(null);
        if (!p.ac[k - 1]) p.ac[k - 1] = key;
        if (o.n) {
          if (!Array.isArray(p.cn)) p.cn = Array(N).fill(null);
          p.cn[k - 1] = String(o.n).slice(0, 60);
        }
      }
  }
  /** Başka telefondan gelen tahta: metinlerdeki HTML işaretleri ayıklanır, tuhaf kimlikli öğeler atılır. Böylece gelen yazı ekranda komut olarak çalışamaz. */
  function clean(v, deep = 0) {
    if (typeof v === 'string') return v.replace(/[<>"`]/g, '').slice(0, 4000);
    if (Array.isArray(v)) return deep > 8 ? [] : v.map(x => clean(x, deep + 1));
    if (!v || typeof v !== 'object') return v;
    const o = {};
    if (deep < 9) for (const k of Object.keys(v)) if (/^\w{1,30}$/.test(k) && k !== '__proto__') o[k] = clean(v[k], deep + 1);
    return o;
  }
  function normalize(d) {
    const n = newDoc();
    d = d && typeof d === 'object' ? d : {};
    const p = d.pitch || {},
      ph = p.type === 'photo';
    if (PITCH[p.type] && !ph) n.pitch.type = p.type;
    if (ph) {
      if (/^[a-f0-9]{32}$/.test(p.photo) && p.ar > 0.2 && p.ar < 5)
        Object.assign(n.pitch, { type: 'photo', photo: p.photo, ar: Number(p.ar) });
      else n.pitch.type = 'blank';
    }
    if (p.orient === 'h' || p.orient === 'v') n.pitch.orient = p.orient;
    if (THEMES[p.theme]) n.pitch.theme = p.theme;
    for (const t of ['a', 'b']) {
      Object.assign(n.teams[t], (d.teams || {})[t] || {});
      if (d.bench && Array.isArray(d.bench[t])) n.bench[t] = d.bench[t];
    }
    Object.assign(n.show, d.show || {});
    n.size = [0.8, 1, 1.25].includes(d.size) ? d.size : 1;
    const ok = q => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1]);
    n.items = (Array.isArray(d.items) ? d.items : []).filter(
      i =>
        i &&
        i.id &&
        ((i.t === 'p' && ok([i.x, i.y])) ||
          (i.t === 'e' && EQUIP[i.k] && ok([i.x, i.y])) ||
          (i.t === 's' && DRAW[i.k] && Array.isArray(i.p) && i.p.length && i.p.every(ok))),
    );
    const mt = cleanMeta(d.meta),
      ma = cleanMatch(d.match),
      yt = (Array.isArray(d.yt) ? d.yt : [])
        .filter(v => v && /^[\w-]{11}$/.test(v.id))
        .slice(0, 5)
        .map(v => ({ id: v.id, t: clamp(Math.round(Number(v.t)) || 0, 0, 36000), n: String(v.n || '').slice(0, 80) }));
    if (mt) n.meta = mt;
    if (ma) n.match = ma;
    if (yt.length) n.yt = yt;
    if (SETPIECES[d.sp]) n.sp = d.sp;
    if (typeof d.cele === 'string' && Object.hasOwn(CELES, d.cele)) n.cele = d.cele;
    // Eski kayıtta 0 yazan oyuncular sıradaki numarayı alır.
    for (const t of ['a', 'b'])
      for (const p of [...n.items.filter(i => i.t === 'p' && i.team === t), ...n.bench[t]])
        if (p && p.no !== null && Number(p.no) === 0) {
          p.no = null;
          giveNo(n, t, p);
        }
    if (Array.isArray(d.links)) {
      n.links = d.links;
      cleanLinks(n);
    }
    if (Array.isArray(d.frames) && d.frames.length > 1) {
      n.frames = d.frames.slice(0, MAX_FRAMES).map((f, k) => {
        const o = { s: clamp(Number(f && f.s) || FRAME_S, 0.25, 10) },
          a = k && f && f.a;
        if (a) o.a = 1;
        return o;
      });
      const N = n.frames.length;
      n.fi = clamp(Math.round(Number(d.fi)) || 0, 0, N - 1);
      for (const i of n.items)
        if (animated(i)) {
          if (!Array.isArray(i.tr) || i.tr.length !== N || !i.tr.every(ok))
            i.tr = Array.from({ length: N }, () => [i.x, i.y, i.dir ?? null]);
          else place(i, n.fi);
        }
      oldOrders(n, d.frames);
    } else
      for (const i of n.items) {
        delete i.tr;
        delete i.fr;
      }
    const qz = cleanQuiz(d.quiz, (n.frames || [0]).length),
      vo = cleanVoice(d.voice);
    if (qz.length) n.quiz = qz;
    if (vo) n.voice = vo;
    if (d.coach) n.coach = String(d.coach).slice(0, 80);
    return n;
  }

  // ---------- Oyuncu bağları ----------
  /* doc.links = [{ id, ids: [oyuncu…], move: 1 birlikte hareket, loop: 1 uçlar da birleşir }]. Bir oyuncu tek bağdadır. */
  function cleanLinks(doc) {
    if (!doc.links) return;
    const has = new Set(doc.items.filter(i => i.t === 'p').map(i => i.id)),
      l = [];
    for (const k of doc.links) {
      if (!k || !k.id || !Array.isArray(k.ids)) continue;
      const ids = k.ids.filter(i => has.delete(i));
      if (ids.length > 1) l.push({ id: String(k.id), ids, move: k.move ? 1 : 0, loop: k.loop && ids.length > 2 ? 1 : 0 });
    }
    if (l.length) doc.links = l;
    else delete doc.links;
  }
  const linkOf = (doc, id) => (doc.links || []).find(l => l.ids.includes(id)) || null;
  /** Oyuncuları bağlar; daha önce başka bağda olan oradan çıkar. Sıra, hattın uzandığı yöne göredir; çizgi çaprazlaşmaz. */
  function link(doc, its) {
    const ps = its.filter(i => i.t === 'p');
    if (ps.length < 2) return null;
    const X = ps.map(i => i.x),
      Y = ps.map(i => i.y),
      ax = Math.max(...X) - Math.min(...X) > Math.max(...Y) - Math.min(...Y) ? 'x' : 'y',
      ids = ps
        .slice()
        .sort((a, b) => a[ax] - b[ax])
        .map(i => i.id);
    for (const l of doc.links || []) l.ids = l.ids.filter(i => !ids.includes(i));
    const l = { id: iid(), ids, move: 1, loop: 0 };
    doc.links = [...(doc.links || []), l];
    cleanLinks(doc);
    return doc.links.find(q => q.id === l.id);
  }
  /** Seçilenlerle birlikte hareket edecek oyuncular da eklenir. */
  function movers(doc, its) {
    const s = new Set(its.map(i => i.id));
    for (const l of doc.links || []) if (l.move && l.ids.some(i => s.has(i))) l.ids.forEach(i => s.add(i));
    return doc.items.filter(i => s.has(i.id));
  }
  /** Bağ çizgileri: [oyuncu a, oyuncu b] çiftleri. */
  function linkSegs(doc) {
    if (!doc.links) return [];
    const by = new Map(doc.items.map(i => [i.id, i])),
      o = [];
    for (const l of doc.links) {
      const p = l.ids.map(i => by.get(i)).filter(Boolean);
      for (let k = 1; k < p.length; k++) o.push([p[k - 1], p[k]]);
      if (l.loop && p.length > 2) o.push([p[p.length - 1], p[0]]);
    }
    return o;
  }

  // ---------- Animasyon ----------
  /* doc.frames[k].s: k. kareye geçiş süresi (sn). Oyuncu ve topun her karedeki yeri kendi üstünde durur: tr[k] = [x, y, yön, ox, oy];
   * ox, oy önceki kareden buraya gelen yolun geçtiği orta nokta (yoksa düz yol). x, y, dir her zaman açık olan karenin (doc.fi) yeridir.
   * Diğer malzemeler bütün karelerde sabittir. Çizimde fr varsa yalnız o karede görünür. */
  const animated = i => i.t === 'p' || (i.t === 'e' && i.k === 'ball');
  const visible = (doc, i) => i.fr === undefined || !doc.frames || i.fr === doc.fi;
  function place(i, k) {
    const q = i.tr[k];
    i.x = q[0];
    i.y = q[1];
    if (q[2] === null && i.dir === undefined) return;
    i.dir = q[2];
  }
  function setFrame(doc, k) {
    if (!doc.frames) return;
    doc.fi = clamp(k, 0, doc.frames.length - 1);
    for (const i of doc.items) if (i.tr) place(i, doc.fi);
    pins(doc);
  }
  /** Mesafe çiziminin oyuncuya bağlı uçları oyuncuyla gider. Bağlı oyuncu kalktıysa uç olduğu yerde kalır. */
  function pins(doc) {
    for (const it of doc.items)
      if (it.pin) {
        it.p = it.p.map((q, k) => {
          const o = it.pin[k] && doc.items.find(i => i.id === it.pin[k]);
          return o ? [round(o.x), round(o.y)] : q;
        });
        if (!it.pin.some(id => id && doc.items.some(i => i.id === id))) delete it.pin;
      }
  }
  function pinTo(doc, it) {
    const R = radius(doc) * 1.4,
      id = it.p.map(q => {
        const l = doc.items
          .filter(i => i.t === 'p' || (i.t === 'e' && i.k === 'ball'))
          .map(i => [Math.hypot(i.x - q[0], i.y - q[1]), i.id])
          .filter(x => x[0] < R)
          .sort((a, b) => a[0] - b[0])[0];
        return l ? l[1] : null;
      });
    if (id[0] === id[1]) id[1] = null;
    if (id.some(Boolean)) it.pin = id;
    else delete it.pin;
    pins(doc);
  }
  /** Ekranda yapılan değişikliği açık kareye yazar. Sonraki karelerde hiç kımıldamamış olan öğe birlikte kayar. */
  function syncFrames(doc) {
    pins(doc);
    cleanLinks(doc);
    const n = (doc.frames || []).length;
    if (n < 2) {
      delete doc.frames;
      delete doc.fi;
      for (const i of doc.items) {
        delete i.tr;
        delete i.fr;
        delete i.ac;
        delete i.cn;
      }
      return;
    }
    const k = doc.fi;
    for (const i of doc.items) {
      if (!animated(i)) continue;
      const dir = i.dir ?? null,
        tr = i.tr;
      for (const f of ['ac', 'cn'])
        if (i[f] && !Array.isArray(i[f])) delete i[f];
        else if (i[f] && i[f].length !== n) i[f] = Array.from({ length: n }, (_, j) => i[f][j] ?? null);
      if (!Array.isArray(tr) || tr.length !== n) {
        i.tr = Array.from({ length: n }, () => [i.x, i.y, dir]);
        continue;
      }
      const [ox, oy, od] = tr[k],
        dx = i.x - ox,
        dy = i.y - oy,
        bend = q => {
          if (q.length > 3) {
            q[3] = round(q[3] + dx / 2);
            q[4] = round(q[4] + dy / 2);
          }
        };
      if (dx || dy) {
        bend(tr[k]);
        tr[k][0] = i.x;
        tr[k][1] = i.y;
        let j = k + 1;
        for (; j < n && tr[j].length < 4 && tr[j][0] === ox && tr[j][1] === oy; j++) {
          tr[j][0] = i.x;
          tr[j][1] = i.y;
        }
        if (j < n) bend(tr[j]);
      }
      if (dir !== od) for (let j = k; j < n && tr[j][2] === od; j++) tr[j][2] = dir;
    }
  }
  function addFrame(doc) {
    if ((doc.frames || []).length >= MAX_FRAMES) return false;
    if (!doc.frames) {
      doc.frames = [{ s: FRAME_S }, { s: FRAME_S }];
      doc.fi = 0;
      syncFrames(doc);
    } else {
      syncFrames(doc);
      const k = doc.fi + 1;
      doc.frames.splice(k, 0, { s: FRAME_S });
      for (const i of doc.items) {
        if (i.tr) i.tr.splice(k, 0, i.tr[k - 1].slice(0, 3));
        if (i.ac) i.ac.splice(k, 0, null);
        if (i.cn) i.cn.splice(k, 0, null);
        if (i.fr >= k) i.fr++;
      }
      shiftMarks(doc, k, 1);
    }
    setFrame(doc, doc.fi + 1);
    return true;
  }
  function delFrame(doc, k) {
    if (!doc.frames) return;
    syncFrames(doc);
    doc.frames.splice(k, 1);
    doc.items = doc.items.filter(i => i.fr !== k);
    for (const i of doc.items) {
      if (i.fr > k) i.fr--;
      if (i.ac) i.ac.splice(k, 1);
      if (i.cn) i.cn.splice(k, 1);
      if (i.tr) {
        i.tr.splice(k, 1);
        if (i.tr[k]) i.tr[k].length = 3;
      }
    }
    shiftMarks(doc, k, -1);
    setFrame(doc, Math.min(doc.fi > k ? doc.fi - 1 : doc.fi, doc.frames.length - 1));
    syncFrames(doc);
  }
  /** Öğenin önceki kareden açık kareye yolu; kımıldamadıysa null. */
  function trail(doc, i) {
    if (!doc.frames || !doc.fi || !i.tr) return null;
    const a = i.tr[doc.fi - 1],
      q = i.tr[doc.fi];
    if (Math.hypot(a[0] - i.x, a[1] - i.y) < 0.05 && q.length < 4) return null;
    return { a: [a[0], a[1]], b: [i.x, i.y], m: q.length > 3 ? [q[3] + (i.x - q[0]) / 2, q[4] + (i.y - q[1]) / 2] : null };
  }
  // ---------- Komutlar ----------
  /* Oyuncunun k. karedeki komutu ac[k]'da durur ve k → k+1 geçişinde yapılır: vuruşlar geçişin başında, topu alma geçişin sonunda.
   * k: kick topu yollar, take gelen topu alır, carry topla gider, run topsuz gider, drop eldeki topu bırakır, body yerinde yapar.
   * to: any oyuncuya ya da boş yere, goal kaleye. z: topun uçuşu. lead: vuruştan önceki hazırlık (sn). h: vuruş ya da alış yüksekliği (oyuncu yarıçapı).
   * hand: top elde; pre: hazırlık önceki geçişin sonunda (hava topları). */
  const act = (l, g, k, o = {}) => ({ l, g, k, ...o });
  const ACT_GROUPS = { ayak: tr("pas_ve_sut"), top: tr("topla"), el: tr("elle_kaleci_tac"), bos: tr("topsuz") };
  const ACTS = {
    pas: act(tr("pas_ver"), 'ayak', 'kick', { to: 'any', z: 'yer', lead: 0.42 }),
    hava: act(tr("havadan_pas"), 'ayak', 'kick', { to: 'any', z: 'hava', lead: 0.5 }),
    orta: act(tr("orta_yap"), 'ayak', 'kick', { to: 'any', z: 'hava', lead: 0.5 }),
    topuk: act(tr("topuk_pasi"), 'ayak', 'kick', { to: 'any', z: 'yer', lead: 0.42 }),
    sut: act(tr("sut_cek"), 'ayak', 'kick', { to: 'goal', z: 'sut', lead: 0.56 }),
    plase: act(tr("yerden_plase"), 'ayak', 'kick', { to: 'goal', z: 'yer', lead: 0.48 }),
    asirt: act(tr("asirtma"), 'ayak', 'kick', { to: 'goal', z: 'hava', lead: 0.48 }),
    vole: act(tr("vole"), 'ayak', 'kick', { to: 'goal', z: 'sut', lead: 0, h: 0.85, pre: 1 }),
    rovesata: act(tr("rovesata"), 'ayak', 'kick', { to: 'goal', z: 'sut', lead: 0, h: 2.1, pre: 1 }),
    kafa: act(tr("kafa_sutu"), 'ayak', 'kick', { to: 'goal', z: 'sut', lead: 0, h: 2.75, pre: 1 }),
    kafapas: act(tr("kafa_pasi"), 'ayak', 'kick', { to: 'any', z: 'kisa', lead: 0, h: 2.75, pre: 1 }),
    uzak: act(tr("uzaklastir"), 'ayak', 'kick', { to: 'any', z: 'hava', lead: 0.5 }),
    kontrol: act(tr("topu_kontrol_et"), 'top', 'take', { h: 0.2, rest: 0.3 }),
    gogus: act(tr("gogusle_al"), 'top', 'take', { h: 1.5, rest: 0.55 }),
    sur: act(tr("topu_sur"), 'top', 'carry', { to: 'any' }),
    calim: act(tr("calim_at"), 'top', 'carry', { to: 'any' }),
    sakla: act(tr("topu_sakla"), 'top', 'body', { ball: 1 }),
    sektir: act(tr("top_sektir"), 'top', 'body', { ball: 1 }),
    yakala: act(tr("elle_yakala"), 'el', 'take', { h: 1.45, hand: 1, rest: 0.25 }),
    egil: act(tr("egilerek_al"), 'el', 'take', { h: 0.22, hand: 1, rest: 0.5 }),
    zipal: act(tr("ziplayarak_al"), 'el', 'take', { h: 2.95, hand: 1, rest: 0.5 }),
    uc: act(tr("ucarak_kurtar"), 'el', 'take', { h: 1, hand: 1, rest: 0.55 }),
    yumruk: act(tr("yumrukla"), 'el', 'kick', { to: 'any', z: 'kisa', lead: 0, h: 2.8, pre: 1 }),
    elat: act(tr("elle_at"), 'el', 'kick', { to: 'any', z: 'kisa', lead: 0.5, h: 2.2, hand: 1 }),
    yuvarla: act(tr("yuvarlayarak_at"), 'el', 'kick', { to: 'any', z: 'yer', lead: 0.45, h: 0.25, hand: 1 }),
    degaj: act(tr("degaj_vur"), 'el', 'kick', { to: 'any', z: 'hava', lead: 0.55, h: 0.5, hand: 1 }),
    koy: act(tr("topu_yere_koy"), 'el', 'drop', { hand: 1 }),
    tac: act(tr("tac_at"), 'el', 'kick', { to: 'any', z: 'kisa', lead: 0.5, h: 2.7, hand: 1 }),
    kos: act(tr("km_kos"), 'bos', 'run', { to: 'any' }),
    depar: act(tr("depar_at"), 'bos', 'run', { to: 'any' }),
    pres: act(tr("pres_yap"), 'bos', 'run'),
    kay: act(tr("kayarak_mudahale"), 'bos', 'run'),
    tut: act(tr("km_adam"), 'bos', 'run', { to: 'opp' }),
    don: act(tr("km_don"), 'bos', 'run'),
    blok: act(tr("sutu_kapat"), 'bos', 'body'),
    zipla: act(tr("zipla"), 'bos', 'body'),
    bekle: act(tr("hazir_bekle"), 'bos', 'body'),
    iste: act(tr("top_iste"), 'bos', 'body'),
    goster: act(tr("eliyle_goster"), 'bos', 'body'),
    dus: act(tr("yerde_kal"), 'bos', 'body'),
    sevin: act(tr("sevin"), 'bos', 'body'),
  };
  /** Topu alan oyuncunun toparlanma payı (sn): top adımın sonundan bu kadar önce gelir; göğüsten ayağa iner, zıplayan kaleci yere basar. */
  const rest = (a, s) => (a && a.k === 'take' ? Math.min(a.rest || 0.3, s * 0.34) : 0);
  const actOf = (i, k) => (i.ac && ACTS[i.ac[k]]) || null,
    gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]),
    isBall = i => i.t === 'e' && i.k === 'ball';
  /** Komutların zaman planı: her top için adım adım kim vuruyor, kim alıyor, kimin elinde; S saniye olarak kare başlangıçları. */
  function plan(doc) {
    const n = doc.frames.length,
      r = radius(doc),
      S = [0],
      ps = doc.items.filter(i => i.t === 'p' && i.tr),
      all = new Map();
    for (let k = 1; k < n; k++) S.push(S[k - 1] + doc.frames[k].s);
    const near = (b, k, at, ok) => {
      let o = null,
        d = r * 3;
      for (const p of ps) {
        const a = actOf(p, k);
        if (!a || !ok(a)) continue;
        const q = gap(p.tr[at], b.tr[at]);
        if (q < d) {
          d = q;
          o = p;
        }
      }
      return o;
    };
    for (const b of doc.items) {
      if (!isBall(b) || !b.tr) continue;
      const kick = [],
        take = [],
        hold = [null];
      for (let k = 0; k < n; k++) {
        kick[k] = near(b, k, k, a => a.k === 'kick' || a.k === 'drop');
        take[k] = k < n - 1 ? near(b, k, k + 1, a => a.k === 'take') : null;
        if (kick[k] && actOf(kick[k], k).hand) hold[k] = kick[k];
        const h = hold[k];
        hold[k + 1] =
          take[k] && actOf(take[k], k).hand
            ? take[k]
            : h && kick[k] !== h && k < n - 1 && gap(h.tr[k + 1], b.tr[k + 1]) < r * 2.6
              ? h
              : null;
      }
      all.set(b.id, { kick, take, hold });
    }
    // Çalım: oyuncu önce rakibin üstüne aldatır, sonra öbür yana keser. s: aldatmanın yanı, m: yana açılma, foe: aldanan rakip.
    const feint = new Map();
    for (const p of ps)
      for (let k = 0; k < n - 1; k++)
        if (p.ac && p.ac[k] === 'calim') {
          const a = p.tr[k],
            b = p.tr[k + 1],
            l = gap(a, b);
          if (l < r * 0.5) continue;
          const N = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
          let foe = null,
            d = r * 6;
          for (const f of ps)
            if (f.team !== p.team) {
              const q = f.tr[k],
                u = clamp(((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / (l * l), 0, 1),
                g = gap(q, [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
              if (g < d) {
                d = g;
                foe = f;
              }
            }
          const s = foe && (foe.tr[k][0] - a[0]) * N[0] + (foe.tr[k][1] - a[1]) * N[1] < 0 ? -1 : 1,
            o = { s, N, foe, m: s * r * 1.75 * Math.min(1, l / (r * 5)) };
          feint.set(p.id + k, o);
          for (const c of doc.items)
            if (isBall(c) && c.tr && !all.get(c.id).kick[k] && gap(c.tr[k], a) < r * 2.6 && gap(c.tr[k + 1], b) < r * 2.6)
              feint.set(c.id + k, { ...o, ball: 1 });
        }
    return { n, r, S, balls: all, feint };
  }
  /** Öğenin t anındaki yeri. Vurulan top hazırlık bitene kadar bekler, sonra hızlı çıkar; uçan kaleci son anda atılır. */
  function posAt(pl, frames, i, t) {
    const n = frames.length,
      tr = i.tr;
    t = clamp(t, 0, n - 1);
    const k = Math.min(Math.floor(t), n - 2),
      u = t - k,
      a = tr[k],
      b = tr[k + 1],
      moved = j => j >= 0 && j < n - 1 && (tr[j][0] !== tr[j + 1][0] || tr[j][1] !== tr[j + 1][1]);
    if (!moved(k) && b.length < 4) return [b[0], b[1]];
    const s = frames[k + 1].s,
      B = pl.balls.get(i.id),
      z = rest(actOf((B && B.take[k]) || i, k), s) / s,
      kp = B && B.kick[k],
      ka = kp && actOf(kp, k);
    let e;
    if (ka) {
      const c = Math.min(0.4, ka.lead / s || 0),
        v = clamp((u - c) / (1 - c - z), 0, 1),
        q = ka.z === 'yer' ? 0.45 : ka.z === 'sut' ? 0.15 : 0;
      e = v * (1 + q - q * v);
    } else if (i.ac && i.ac[k] === 'uc') {
      const c = Math.max(0, 1 - z - 0.6 / s),
        v = clamp((u - c) / (1 - c - z), 0, 1);
      e = v * v * (3 - 2 * v);
    } else {
      // Duran öğe yumuşak kalkar ve durur; hareketi süren öğe kare aralarında yavaşlamaz.
      const s0 = moved(k - 1) ? 1 : 0,
        s1 = !z && moved(k + 1) && !(B && B.kick[k + 1]) ? 1 : 0,
        w = Math.min(1, u / (1 - z));
      e = (w * w * w - 2 * w * w + w) * s0 + (3 - 2 * w) * w * w + (w * w * w - w * w) * s1;
    }
    const F = pl.feint.get(i.id + k);
    if (F) {
      // Yavaş yaklaşır, keser, hızlanıp çıkar; top yana oyuncudan az önce gider ve ayağa küçük dokunuşlarla sürülür.
      const w = Math.sin(Math.PI * u),
        v = clamp(u + (F.ball ? 0.07 * w : 0), 0, 1),
        z = F.m * Math.sin(2 * Math.PI * v) * Math.sin(Math.PI * v);
      e = clamp(e - 0.1 * w * w + (F.ball ? 0.035 * w * Math.abs(Math.sin(u * Math.PI * 4)) : 0), 0, 1);
      const q = b.length > 3 ? quad(a, ctrl(a, [b[3], b[4]], b), b, e) : [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e];
      return [q[0] + F.N[0] * z, q[1] + F.N[1] * z];
    }
    return b.length > 3 ? quad(a, ctrl(a, [b[3], b[4]], b), b, e) : [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e];
  }
  /** Oyuncunun hücum ettiği kale: [ağız x, orta y, yarı genişlik, içeri yönü]. Kale yoksa null. */
  function goalFor(doc, p) {
    const w = PITCH[doc.pitch.type].world,
      [ax, , aw] = area(doc),
      gl = (
        w === 'foot'
          ? [
              [0, 34, 3.66, -1],
              [105, 34, 3.66, 1],
            ]
          : w === 'futsal'
            ? [
                [0, 10, 1.6, -1],
                [40, 10, 1.6, 1],
              ]
            : []
      ).filter(g => g[0] >= ax - 0.1 && g[0] <= ax + aw + 0.1);
    for (const i of doc.items)
      if (i.t === 'e' && (i.k === 'goal' || i.k === 'mini')) {
        const a = ((i.dir || 0) * Math.PI) / 180;
        if (Math.abs(Math.cos(a)) > 0.5)
          gl.push([i.x, i.y, unit(doc) * (i.sc || 1) * (i.k === 'goal' ? 1.5 : 0.7), -Math.sign(Math.cos(a))]);
      }
    if (!gl.length) return null;
    const sx = Math.cos((dirOf(p) * Math.PI) / 180) >= 0 ? 1 : -1,
      ahead = gl.filter(g => (g[0] - p.x) * sx > 0);
    return (ahead.length ? ahead : gl).sort((g, h) => gap([p.x, p.y], g) - gap([p.x, p.y], h))[0];
  }
  /**
   * Açık karede oyuncuya komut verir; gerekirse sonraki kareyi ekler, topu ve oyuncuyu gideceği yere koyar. Açık kare değişmez.
   * to: { id } oyuncu ya da [x, y] boş yer. Dönen: { ok, added } ya da { err: 'max' | 'to' | 'lock' }.
   */
  function command(doc, id, key, to = null) {
    const p = doc.items.find(i => i.id === id && i.t === 'p'),
      a = ACTS[key];
    if (!p) return { err: 'to' };
    const drop = i => {
      if (i.ac && i.ac.every(v => !v)) delete i.ac;
    };
    if (!key) {
      cancel(doc, p, drop);
      return { ok: true };
    }
    if (!a) return { err: 'to' };
    const r = radius(doc),
      goal = a.to === 'goal' && !to ? goalFor(doc, p) : null;
    if ((a.to === 'any' || (a.to === 'goal' && !goal)) && !to) return { err: 'to' };
    if (a.to === 'opp') {
      const g = to && to.id && doc.items.find(i => i.id === to.id);
      if (!g || g.team === p.team) return { err: 'to' };
    }
    if (to && to.id && !doc.items.some(i => i.id === to.id && i.id !== id)) return { err: 'to' };
    const k = doc.fi || 0;
    let added = false;
    if (!doc.frames || k === doc.frames.length - 1) {
      if (!addFrame(doc)) return { err: 'max' };
      added = true;
      doc.frames[k + 1].a = 1; // süre mesafeye göre kendiliğinden ayarlanır; hoca elle yazınca kalkar
    } else syncFrames(doc);
    setFrame(doc, k);
    const n = doc.frames.length,
      at = (i, f) => [i.tr[f][0], i.tr[f][1]],
      set = (i, f, q) => {
        setFrame(doc, f);
        i.x = round(q[0]);
        i.y = round(q[1]);
        syncFrames(doc);
        if (i.tr[f].length > 3) {
          i.tr[f].length = 3;
        }
        setFrame(doc, k);
      },
      toward = (q, b, d) => {
        const l = gap(q, b);
        return l < 0.01
          ? [q[0] + Math.cos((dirOf(p) * Math.PI) / 180) * d, q[1] + Math.sin((dirOf(p) * Math.PI) / 180) * d]
          : [q[0] + ((b[0] - q[0]) / l) * d, q[1] + ((b[1] - q[1]) / l) * d];
      };
    const me = at(p, k),
      needs = (a.k !== 'run' && !(a.k === 'body' && !a.ball)) || key === 'pres' || key === 'kay';
    let ball = doc.items.filter(isBall).sort((x, y) => gap(at(x, k), me) - gap(at(y, k), me))[0];
    if (!ball && needs) {
      const f = toward(me, me, r * 1.25);
      ball = { id: iid(), t: 'e', k: 'ball', x: round(f[0]), y: round(f[1]), dir: 0, sc: 1, color: '#FFFFFF' };
      doc.items.push(ball);
      syncFrames(doc);
    }
    const target =
        to && to.id
          ? at(
              doc.items.find(i => i.id === to.id),
              k + 1,
            )
          : to,
      had = ball && gap(at(ball, k), me) < r * 2.4,
      taker = a.k === 'kick' && doc.items.find(i => i !== p && i.t === 'p' && actOf(i, k)?.k === 'take');
    let end = target;
    if (goal) {
      const gk = doc.items
          .filter(i => i.t === 'p' && i.team !== p.team && gap(at(i, k), goal) < r * 4 + 4)
          .sort((x, y) => gap(at(x, k), goal) - gap(at(y, k), goal))[0],
        sd = gk && Math.abs(gk.tr[k][1] - goal[1]) > 0.2 ? -Math.sign(gk.tr[k][1] - goal[1]) : me[1] > goal[1] ? -1 : 1;
      end = taker ? at(ball, k + 1) : [goal[0] + goal[3] * goal[2] * 0.22, goal[1] + sd * goal[2] * 0.6];
    }
    const held = ball && ball.tr && plan(doc).balls.get(ball.id).hold[k] === p; // eldeki top yerinden oynatılmaz
    if (a.k === 'kick') {
      if (!held) set(ball, k, toward(me, end, r * 1.2));
      set(ball, k + 1, to && to.id ? toward(end, me, r * 1.2) : end);
    } else if (a.k === 'take') {
      const b0 = at(ball, k),
        b1 = at(ball, k + 1),
        fly = gap(b0, b1) > r;
      if (key === 'uc') {
        // Kaleci topun geçeceği noktaya yandan uzanır.
        const from = had ? toward(me, me, r * 4) : b0,
          q = fly ? b1 : toward(me, from, r),
          l = gap(from, q) || 1,
          dx = (q[0] - from[0]) / l,
          dy = (q[1] - from[1]) / l,
          m = clamp((me[0] - from[0]) * dx + (me[1] - from[1]) * dy, 0, l),
          hit = fly ? [from[0] + dx * m, from[1] + dy * m] : [me[0] - dy * r * 2.6, me[1] + dx * r * 2.6],
          sd = (hit[0] - me[0]) * -dy + (hit[1] - me[1]) * dx >= 0 ? 1 : -1;
        set(p, k + 1, [hit[0] + dy * sd * r * 1.45, hit[1] - dx * sd * r * 1.45]);
        set(ball, k + 1, hit);
      } else set(ball, k + 1, toward(at(p, k + 1), b0, r * (a.hand ? 0.9 : 1.2)));
    } else if (a.k === 'drop') {
      if (!held) set(ball, k, toward(me, at(ball, k), r * 0.9));
      set(ball, k + 1, toward(at(p, k + 1), at(ball, k), r * 1.25));
    } else if (key === 'tut') {
      // Rakip ile korunan kale arasına girer.
      const g = doc.items.find(i => i.id === to.id),
        own = goalFor(doc, { x: target[0], y: target[1], dir: dirOf(g) }) || [me[0], me[1]],
        d = Math.min(r * 2.4, gap(target, own) * 0.8);
      set(p, k + 1, toward(target, own, d));
    } else if (key === 'don') {
      set(p, k + 1, at(p, 0));
      if (held) set(ball, k + 1, toward(at(p, 0), me, r * 0.9));
    } else if (a.k === 'carry' || (a.k === 'run' && a.to)) {
      set(p, k + 1, target);
      if (a.k === 'carry') {
        if (!had) set(ball, k, toward(me, target, r * 1.2));
        set(ball, k + 1, [
          target[0] + toward(me, target, r * 1.2)[0] - me[0],
          target[1] + toward(me, target, r * 1.2)[1] - me[1],
        ]);
      } else if (held) set(ball, k + 1, toward(target, me, -r * 0.9));
    } else if (key === 'pres' || key === 'kay') {
      const b1 = at(ball, k + 1),
        d = r * (key === 'kay' ? 1.5 : 2.3);
      if (gap(me, b1) > d) set(p, k + 1, toward(b1, me, d));
    } else if (a.ball) {
      if (!had) set(ball, k, toward(me, at(ball, k), r * 1.2));
      set(ball, k + 1, toward(at(p, k + 1), at(ball, k), r * 1.2));
    }
    p.ac = Array.from({ length: n }, (_, j) => (p.ac && p.ac[j]) || null);
    p.ac[k] = key;
    autoTime(doc, k + 1);
    return { ok: true, added, ball: ball && ball.id };
  }
  /** Adımın doğal süresi: en uzun iş ne kadar sürerse (hızlar m/sn; küçük sahada oyuncu gibi yol da küçülür). */
  function timeOf(doc, k) {
    const r = radius(doc);
    let s = 0.8;
    for (const p of doc.items) {
      const a = p.t === 'p' && p.tr && actOf(p, k - 1);
      if (!a) continue;
      const key = p.ac[k - 1],
        d = gap(p.tr[k - 1], p.tr[k]);
      let t =
        key === 'calim'
          ? Math.max(1.8, d / 4)
          : a.k === 'carry'
            ? d / 4.6 + 0.3
            : a.k === 'run'
              ? d / (key === 'depar' ? 7.6 : key === 'kos' || key === 'tut' ? 5.4 : key === 'don' ? 4.8 : 6.2) +
                (key === 'kay' ? 0.7 : 0.25)
              : a.k === 'body'
                ? 1.2
                : 1;
      if (a.k === 'kick') {
        const b = doc.items
            .filter(i => isBall(i) && i.tr)
            .sort((x, y) => gap(x.tr[k - 1], p.tr[k - 1]) - gap(y.tr[k - 1], p.tr[k - 1]))[0],
          l = b && gap(b.tr[k - 1], p.tr[k - 1]) < r * 4 ? gap(b.tr[k - 1], b.tr[k]) : 0;
        t =
          a.lead +
          (a.z === 'sut' ? Math.max(0.42, l / 24) : a.z === 'hava' ? Math.max(1.05, l / 15 + 0.35) : l / 12 + 0.45) +
          0.1;
      }
      s = Math.max(s, t);
    }
    return Math.round(clamp(s, 0.8, 8) * 10) / 10;
  }
  const autoTime = (doc, k) => {
    if (doc.frames && doc.frames[k] && doc.frames[k].a) doc.frames[k].s = timeOf(doc, k);
  };
  /** Açık karedeki komutu geri alır: oyuncu ve top o adımda yerinde kalır, komutun eklediği son kare boşaldıysa kalkar. */
  function cancel(doc, p, drop, keep) {
    const k = doc.fi || 0,
      a = actOf(p, k);
    if (!a) return;
    if (!doc.frames || k >= doc.frames.length - 1) {
      p.ac[k] = null;
      return drop(p);
    }
    syncFrames(doc);
    const n = doc.frames.length,
      B = plan(doc).balls;
    const stay = i => {
      const old = i.tr[k + 1].slice(0, 2),
        q = i.tr[k];
      for (let j = k + 1; j < n && i.tr[j][0] === old[0] && i.tr[j][1] === old[1]; j++)
        i.tr[j] = [q[0], q[1], i.tr[j][2] ?? null];
      if (i.tr[k + 1]) i.tr[k + 1].length = Math.min(3, i.tr[k + 1].length);
    };
    if (a.k === 'run' || a.k === 'carry' || p.ac[k] === 'uc') stay(p);
    for (const b of doc.items)
      if (isBall(b) && b.tr) {
        const x = B.get(b.id),
          other = x.kick[k] && x.kick[k] !== p;
        if (
          x.kick[k] === p ||
          (x.take[k] === p && !other) ||
          ((a.k === 'carry' || a.ball) && !other && gap(b.tr[k], p.tr[k]) < radius(doc) * 2.4)
        )
          stay(b);
      }
    p.ac[k] = null;
    if (p.cn) p.cn[k] = null;
    drop(p);
    autoTime(doc, k + 1);
    if (
      !keep &&
      k === n - 2 &&
      !doc.items.some(
        i =>
          i.fr === k + 1 ||
          (i.ac && (i.ac[k] || i.ac[k + 1])) ||
          (i.tr && (i.tr[k][0] !== i.tr[k + 1][0] || i.tr[k][1] !== i.tr[k + 1][1])),
      )
    ) {
      if (n > 2) delFrame(doc, k + 1);
      else {
        delete doc.frames;
        for (const i of doc.items) {
          delete i.tr;
          delete i.ac;
          delete i.cn;
          delete i.fr;
        }
        delete doc.fi;
      }
    } else setFrame(doc, k);
  }
  /** Öğenin açık kareyle ilgili hareketi hangi kareye geçerken: önce bu kareye geliş, yoksa sonrakine gidiş. Hareket yoksa 0. */
  function stepOf(doc, i) {
    if (!doc.frames || !i.tr) return 0;
    const k = doc.fi || 0,
      has = j =>
        j > 0 && j < doc.frames.length && (gap(i.tr[j - 1], i.tr[j]) > 0.01 || i.tr[j].length > 3 || !!(i.ac && i.ac[j - 1]));
    return has(k) ? k : has(k + 1) ? k + 1 : 0;
  }
  /** Yalnız bu öğelerin j. kareye geçerken yaptığını siler (komutu, komutla giden top); kare ve öteki oyuncular kalır. */
  function still(doc, its, j) {
    const at = doc.fi || 0;
    syncFrames(doc);
    const n = doc.frames.length;
    if (j < 1 || j >= n) return;
    setFrame(doc, j - 1);
    for (const i of its) {
      if (!i.tr) continue;
      if (actOf(i, j - 1))
        cancel(
          doc,
          i,
          q => {
            if (q.ac && q.ac.every(v => !v)) delete q.ac;
          },
          true,
        );
      const old = i.tr[j].slice(0, 2),
        q = i.tr[j - 1];
      for (let m = j; m < n && i.tr[m][0] === old[0] && i.tr[m][1] === old[1]; m++) i.tr[m] = [q[0], q[1], i.tr[m][2] ?? null];
    }
    setFrame(doc, at);
  }
  // ---------- Hazır oyunlar ----------
  /* Komutlarla kurulmuş örnekler. ps: [takım, numara, x, y, kaleci]; steps: her kare için [takım+numara, komut, hedef takım+numara ya da yer]. */
  const PLAYS = [
    {
      n: tr("verkac_sut_ve_kurtaris"),
      ps: [
        ['a', 8, 72, 22],
        ['a', 9, 86, 30],
        ['a', 11, 78, 48],
        ['b', 4, 90, 27],
        ['b', 5, 90, 41],
        ['b', 6, 79, 27],
        ['b', 1, 102.5, 34, 1],
      ],
      steps: [
        [
          ['a8', 'pas', 'a9'],
          ['a11', 'iste'],
        ],
        [
          ['a8', 'kos', [90, 17]],
          ['b4', 'bekle'],
          ['a9', 'pas', [89, 19.5]],
        ],
        [
          ['a8', 'sut'],
          ['b1', 'uc'],
          ['b4', 'blok'],
        ],
        [['b1', 'sevin']],
      ],
    },
    {
      n: tr("kanattan_orta_kafa_golu"),
      ps: [
        ['a', 7, 84, 60],
        ['a', 9, 88, 30],
        ['a', 10, 82, 40],
        ['b', 3, 90, 56],
        ['b', 4, 94, 28],
        ['b', 5, 95, 40],
        ['b', 1, 103, 34, 1],
      ],
      steps: [
        [
          ['a7', 'calim', [95, 61]],
          ['b3', 'pres'],
          ['a9', 'kos', [92, 34]],
        ],
        [
          ['a7', 'orta', 'a9'],
          ['b4', 'kos', [97, 31]],
        ],
        [
          ['a9', 'kafa'],
          ['b1', 'zipla'],
        ],
        [
          ['a9', 'sevin'],
          ['a7', 'sevin'],
          ['a10', 'sevin'],
          ['b1', 'dus'],
        ],
      ],
    },
    {
      n: tr("korner_ve_rovesata"),
      sp: 'korner',
      ps: [
        ['a', 7, 104, 66.5],
        ['a', 9, 93, 31],
        ['a', 4, 95, 39],
        ['a', 8, 84, 36],
        ['b', 4, 98, 30],
        ['b', 5, 98, 39],
        ['b', 6, 91, 38],
        ['b', 1, 103.5, 34, 1],
      ],
      steps: [
        [
          ['a7', 'orta', 'a9'],
          ['a4', 'kos', [99, 36]],
          ['b6', 'zipla'],
        ],
        [
          ['a9', 'rovesata'],
          ['b5', 'blok'],
        ],
        [
          ['a9', 'sevin'],
          ['a8', 'sevin'],
        ],
      ],
    },
    {
      n: tr("kaleciden_oyun_kurma"),
      type: 'full',
      ps: [
        ['a', 1, 6, 34, 1],
        ['a', 4, 18, 22],
        ['a', 5, 18, 46],
        ['a', 6, 36, 34],
        ['a', 10, 54, 30],
        ['a', 11, 66, 56],
        ['b', 9, 26, 32],
        ['b', 10, 44, 38],
        ['b', 6, 62, 32],
        ['b', 1, 100, 34, 1],
      ],
      ball: [24, 33],
      steps: [
        [
          ['b9', 'plase', 'a1'],
          ['a1', 'egil'],
        ],
        [
          ['a1', 'yuvarla', 'a5'],
          ['b9', 'pres'],
        ],
        [
          ['a5', 'pas', 'a6'],
          ['a10', 'iste'],
        ],
        [
          ['a6', 'hava', 'a11'],
          ['a11', 'gogus'],
        ],
        [['a11', 'sur', [84, 48]]],
      ],
    },
    {
      n: tr("serbest_vurus"),
      sp: 'serbest',
      ps: [
        ['a', 10, 82, 24],
        ['a', 9, 92, 44],
        ['a', 8, 80, 28],
        ['b', 4, 91, 26.5],
        ['b', 5, 91, 30.5],
        ['b', 6, 91, 34.5],
        ['b', 3, 94, 45],
        ['b', 1, 103, 38, 1],
      ],
      ball: [84.5, 25],
      steps: [
        [
          ['b1', 'bekle'],
          ['a10', 'goster'],
          ['b4', 'bekle'],
          ['b5', 'bekle'],
          ['b6', 'bekle'],
        ],
        [
          ['a10', 'sut', [105.8, 31]],
          ['b4', 'zipla'],
          ['b5', 'zipla'],
          ['b6', 'zipla'],
        ],
        [
          ['a10', 'sevin'],
          ['a8', 'sevin'],
          ['b1', 'dus'],
        ],
      ],
    },
    {
      n: tr("tac_atisi_ve_vole"),
      sp: 'tac',
      ps: [
        ['a', 2, 86, 67.4],
        ['a', 9, 90, 48],
        ['a', 10, 86, 34],
        ['b', 4, 95, 46],
        ['b', 5, 93, 34],
        ['b', 1, 103, 35, 1],
      ],
      steps: [
        [
          ['a2', 'tac', 'a9'],
          ['b4', 'pres'],
        ],
        [['a9', 'kafapas', 'a10']],
        [
          ['a10', 'vole'],
          ['b1', 'uc'],
          ['b5', 'kay'],
        ],
        [['b1', 'degaj', [64, 20]]],
      ],
    },
  ];
  function buildPlay(p, orient) {
    const d = newDoc({ type: p.type || 'half', orient }),
      find = c => d.items.find(i => i.t === 'p' && i.team === c[0] && i.no === +c.slice(1));
    for (const [team, no, x, y, gk] of p.ps)
      d.items.push({
        id: iid(),
        t: 'p',
        team,
        gk: !!gk,
        role: gk ? 'GK' : null,
        no,
        name: '',
        pid: null,
        photo: null,
        x,
        y,
        dir: null,
      });
    const st = p.steps[0] && p.steps[0].map(x => find(x[0])).filter(Boolean)[0],
      balls = p.balls || (p.ball ? [p.ball] : st ? [[st.x + 2, st.y]] : []);
    for (const [x, y] of balls) d.items.push({ id: iid(), t: 'e', k: 'ball', x, y, dir: 0, sc: 1, color: '#FFFFFF' });
    for (const [k, x, y, dir] of p.eq || [])
      if (EQUIP[k]) d.items.push({ id: iid(), t: 'e', k, x, y, dir: dir || 0, sc: 1, color: EQUIP[k].color });
    p.steps.forEach((l, k) => {
      if (d.frames) setFrame(d, Math.min(k, d.frames.length - 1));
      for (const [w, key, to] of l) {
        const o = find(w),
          t = typeof to === 'string' ? find(to) : null;
        if (o) command(d, o.id, key, t ? { id: t.id } : Array.isArray(to) ? to : null);
      }
    });
    if (d.frames) setFrame(d, 0);
    return normalize(d);
  }
  /** Oynarken duyulacak ve gösterilecek anlar: [{ t (kare birimi), k: 'kick' | 'catch' | 'goal' }], sıralı. */
  function cues(doc) {
    if (!doc.frames) return [];
    const pl = doc.plan || plan(doc),
      l = [];
    for (const b of doc.items) {
      const B = pl.balls.get(b.id);
      if (B)
        for (let k = 0; k < pl.n - 1; k++) {
          const p = B.kick[k],
            a = p && actOf(p, k),
            s = doc.frames[k + 1].s;
          if (a && a.k === 'kick') l.push({ t: k + Math.min(0.4, a.lead / s || 0), k: 'kick', at: b.tr[k] });
          if (B.take[k]) {
            l.push({ t: k + 1 - rest(actOf(B.take[k], k), s) / s, k: 'catch', at: b.tr[k + 1] });
            continue;
          }
          const e = b.tr[k + 1],
            q = b.tr[k],
            g = goalFor(doc, { x: q[0], y: q[1], dir: (Math.atan2(e[1] - q[1], e[0] - q[0]) * 180) / Math.PI });
          if (g && gap(q, e) > 0.5 && (e[0] - g[0]) * g[3] > 0 && (q[0] - g[0]) * g[3] <= 0 && Math.abs(e[1] - g[1]) < g[2]) {
            const near = doc.items
                .filter(i => i.t === 'p' && i.tr)
                .sort((x, y) => (x.gk ? 1 : 0) - (y.gk ? 1 : 0) || gap(x.tr[k], q) - gap(y.tr[k], q))[0],
              by = (a && a.k === 'kick' && p) || near;
            l.push({ t: k + 1, k: 'goal', p: by ? by.id : null });
          }
        }
    }
    return l.sort((x, y) => x.t - y.t);
  }
  /** Oyun golle bitiyorsa o gol: { t, p: golcü }. Golden sonra yalnız sevinme gibi topsuz komutlar varsa da sayılır; oyun sürüyorsa null. */
  function finale(doc) {
    if (celeOf(doc) === 'yok') return null;
    const c = cues(doc)
      .filter(x => x.k === 'goal')
      .pop();
    if (!c || !c.p) return null;
    for (const i of doc.items)
      for (let k = c.t; k < doc.frames.length; k++) {
        const a = i.t === 'p' && actOf(i, k);
        if (a && (a.k !== 'body' || a.ball) && k < doc.frames.length - 1) return null;
      }
    return c;
  }
  /** Hocanın seçebileceği gol sevinçleri: anahtar → [ad, küme]. Seçilmemişse ilk sıradaki oynar. Hareketleri figur.js'dedir. */
  const CELES = {
    kucak: [tr("toplu_kucaklasma"), tr("takimca")],
    bayrak: [tr("kulup_bayragini_ac"), tr("takimca")],
    uclu: [tr("tribune_uclu"), tr("takimca")],
    tren: [tr("tren"), tr("takimca")],
    kurek: [tr("kurek_cekme"), tr("takimca")],
    halay: [tr("halay"), tr("takimca")],
    hoca: [tr("hocaya_kos"), tr("takimca")],
    kollar: [tr("kollar_acik_kosu"), tr("tek_basina")],
    diz: [tr("diz_ustu_kayma"), tr("tek_basina")],
    yumruk: [tr("ziplayip_yumruk"), tr("tek_basina")],
    besik: [tr("besik_sallama"), tr("tek_basina")],
    dans: [tr("dans"), tr("tek_basina")],
    ronaldo: [tr("siuuu_ronaldo"), tr("unlu_sevincler")],
    messi: [tr("gokyuzune_isaret_messi"), tr("unlu_sevincler")],
    mbappe: [tr("kollar_bagli_mbappe"), tr("unlu_sevincler")],
    haaland: [tr("meditasyon_haaland"), tr("unlu_sevincler")],
    palmer: [tr("usume_palmer"), tr("unlu_sevincler")],
    dimaria: [tr("kalp_di_maria"), tr("unlu_sevincler")],
    dybala: [tr("maske_dybala"), tr("unlu_sevincler")],
    bellingham: [tr("iki_kol_acik_bellingham"), tr("unlu_sevincler")],
    toni: [tr("el_kulakta_toni"), tr("unlu_sevincler")],
    milla: [tr("kose_bayraginda_dans_milla"), tr("unlu_sevincler")],
    klinsmann: [tr("cimde_kayma_klinsmann"), tr("unlu_sevincler")],
    crouch: [tr("robot_dansi_crouch"), tr("unlu_sevincler")],
    yok: [tr("sevinc_yok"), tr("uy_kapali")],
  };
  const celeOf = doc => (Object.hasOwn(CELES, doc.cele || '') ? doc.cele : 'kucak');
  const CEL = 7; // gol sevincinin süresi (sn)
  /** Oyuncunun taktikteki koşuları: [{ k: hangi karede başlar, at: varacağı yer, d: metre, r: kabul mesafesi, ball: topla mı }]. Kısa yer değiştirmeler sayılmaz. */
  function runsOf(doc, id) {
    const i = doc.items.find(x => x.id === id && x.tr),
      l = [];
    if (!i || !doc.frames) return l;
    const min = unit(doc) * 1.2;
    for (let k = 0; k < doc.frames.length - 1; k++) {
      const d = gap(i.tr[k], i.tr[k + 1]),
        a = actOf(i, k);
      if (d >= min)
        l.push({ k, at: i.tr[k + 1].slice(0, 2), d, r: clamp(d * 0.4, min, min * 2.4), ball: !!a && a.k === 'carry' });
    }
    return l.slice(0, 10);
  }
  /** Oynatıcı: cel, son kareden sonra 3D'de oynayan gol sevincinin saniyesidir. at(t) ile kopya belgedeki öğeleri t anına taşır (t: 0 … kare sayısı-1). Asıl belge değişmez. */
  function player(doc) {
    const n = doc.frames.length,
      pl = plan(doc),
      pd = { ...doc, plan: pl, t: 0, items: doc.items.map(i => (i.tr || i.pin ? { ...i } : i)) },
      mv = pd.items.filter(i => i.tr);
    return {
      doc: pd,
      n,
      at(t, cel = 0) {
        pd.cel = cel;
        t = clamp(t, 0, n - 1);
        const k = Math.min(Math.floor(t), n - 2),
          u = t - k;
        pd.fi = Math.floor(t);
        pd.t = t;
        for (const i of mv) {
          const a = i.tr[k],
            b = i.tr[k + 1];
          [i.x, i.y] = posAt(pl, doc.frames, i, t);
          if (a[2] === b[2]) i.dir = a[2];
          else {
            const d = i.t === 'p' && i.team === 'b' ? 180 : 0,
              f = a[2] ?? d,
              g = b[2] ?? d,
              df = ((((g - f) % 360) + 540) % 360) - 180;
            i.dir = f + df * u;
          }
        }
        pins(pd);
        return pd;
      },
    };
  }
  /** Küçük resim ve kapak: ilk kare. */
  const cover = data => {
    const d = normalize(clone(data)); // kopya: kaydın kendisi başka kareye kaymasın
    setFrame(d, 0);
    return d;
  };

  // ---------- Görünüm ----------
  /** Tuval boyutuna göre görünüm. z/px/py: kullanıcının yakınlaştırması ve kaydırması. */
  function makeView(doc, W, H, cam) {
    const [cx, cy, cw, ch] = area(doc),
      m = pad(doc),
      v = doc.pitch.orient === 'v' && doc.pitch.type !== 'photo';
    const vw = (v ? ch : cw) + 2 * m,
      vh = (v ? cw : ch) + 2 * m,
      z = cam ? cam.z : 1;
    const s = Math.min(W / vw, H / vh) * z;
    return {
      v,
      s,
      W,
      H,
      crop: [cx, cy, cw, ch],
      ox: (W - vw * s) / 2 + m * s + (cam ? cam.x : 0),
      oy: (H - vh * s) / 2 + m * s + (cam ? cam.y : 0),
      vw,
      vh,
    };
  }
  const toV = (w, x, y) =>
    w.to
      ? w.to(x, y)
      : w.v
        ? [(y - w.crop[1]) * w.s + w.ox, (w.crop[0] + w.crop[2] - x) * w.s + w.oy]
        : [(x - w.crop[0]) * w.s + w.ox, (y - w.crop[1]) * w.s + w.oy];
  const fromV = (w, a, b) =>
    w.from
      ? w.from(a, b)
      : w.v
        ? [w.crop[0] + w.crop[2] - (b - w.oy) / w.s, (a - w.ox) / w.s + w.crop[1]]
        : [(a - w.ox) / w.s + w.crop[0], (b - w.oy) / w.s + w.crop[1]];
  /** Oyuncu yarıçapı (metre): saha türüne göre ekranda benzer büyüklükte kalır. */
  const radius = doc => base(doc) * 0.036 * (doc.size || 1);

  /** 3D figürün ölçeği: boyu 1,8 katı. Saha büyüdükçe figür de büyür ki uzaktan seçilsin; gerçek boyun altına inmez. */
  const figure = doc => Math.max(radius(doc) * 0.95, 1);

  /** Malzeme birimi (metre). */
  const unit = doc => base(doc) * 0.036;
  const equipBox = (doc, it, w) => EQUIP[it.k].box.map(v => v * unit(doc) * (it.sc || 1) * w.s);
  const equipAngle = (w, it) =>
    EQUIP[it.k].up && !w.d3 ? ((it.dir || 0) * Math.PI) / 180 : viewAngle(w, it.dir || 0, w.d3 ? it.x : 0, w.d3 ? it.y : 0);

  // ---------- Saha ----------
  function drawPitch(g, doc, w) {
    const T = THEMES[doc.pitch.theme] || THEMES.green,
      [cx, cy, cw, ch] = w.crop,
      kind = PITCH[doc.pitch.type].world,
      m = pad(doc);
    const rect = (x0, y0, x1, y1) => {
      const a = toV(w, x0, y0),
        b = toV(w, x1, y1);
      return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])];
    };
    if (kind === 'photo') {
      const im = photoOf(doc.pitch.photo),
        q = rect(0, 0, cw, ch);
      g.fillStyle = '#17282C';
      g.fillRect(0, 0, w.W, w.H);
      if (im) return void g.drawImage(im, ...q);
      g.fillStyle = '#22383D';
      g.fillRect(...q);
      g.fillStyle = '#DDE7E9';
      g.font = `700 ${Math.max(11, Math.min(18, q[2] / 16))}px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(tr("fotograf_yukleniyor"), q[0] + q[2] / 2, q[1] + q[3] / 2);
      return;
    }
    g.fillStyle = T.a;
    g.fillRect(0, 0, w.W, w.H);
    const step = kind === 'foot' ? 105 / 20 : cw / 12;
    g.fillStyle = T.b;
    for (let x = Math.floor(cx / step) * step, i = Math.round(x / step); x < cx + cw; x += step, i++)
      if (i % 2) {
        const r = rect(Math.max(x, cx), cy - m, Math.min(x + step, cx + cw), cy + ch + m);
        g.fillRect(...r);
      }
    // Kulüp işareti saha ortasında, oyuncu ve çizimleri bastırmayacak kadar soluk; küçük resimlerde yok.
    const mk = doc.mark !== false && Math.min(w.W, w.H) > 260 && clubRing(T.line);
    if (mk) {
      const q = ringAt(doc),
        p = toV(w, q[0], q[1]),
        z = q[2] * w.s;
      g.imageSmoothingQuality = 'high';
      g.drawImage(mk, p[0] - z / 2, p[1] - z / 2, z, z);
    }
    g.strokeStyle = g.fillStyle = T.line;
    g.lineWidth = Math.max(1.2, ch * 0.0026 * w.s);
    g.lineJoin = 'round';
    g.lineCap = 'butt';
    g.save();
    g.beginPath();
    g.rect(...rect(cx - m, cy - m, cx + cw + m, cy + ch + m));
    g.clip();
    const box = (x0, y0, x1, y1) => g.strokeRect(...rect(x0, y0, x1, y1));
    const line = (x0, y0, x1, y1) => {
      g.beginPath();
      g.moveTo(...toV(w, x0, y0));
      g.lineTo(...toV(w, x1, y1));
      g.stroke();
    };
    const arc = (x, y, r, a0, a1) => {
      g.beginPath();
      for (let i = 0; i <= 40; i++) {
        const a = a0 + ((a1 - a0) * i) / 40;
        g.lineTo(...toV(w, x + r * Math.cos(a), y + r * Math.sin(a)));
      }
      g.stroke();
    };
    const dot = (x, y, r) => {
      const p = toV(w, x, y);
      g.beginPath();
      g.arc(p[0], p[1], Math.max(1.6, r * w.s), 0, 7);
      g.fill();
    };
    if (kind === 'foot') {
      box(0, 0, 105, 68);
      line(52.5, 0, 52.5, 68);
      arc(52.5, 34, 9.15, 0, 2 * Math.PI);
      dot(52.5, 34, 0.35);
      for (const f of [0, 1]) {
        const X = v => (f ? 105 - v : v),
          th = Math.acos(5.5 / 9.15);
        box(X(0), 13.84, X(16.5), 54.16);
        box(X(0), 24.84, X(5.5), 43.16);
        dot(X(11), 34, 0.35);
        box(X(0), 30.34, X(-2), 37.66);
        f ? arc(94, 34, 9.15, Math.PI - th, Math.PI + th) : arc(11, 34, 9.15, -th, th);
        const q = Math.PI / 2;
        f ? (arc(105, 0, 1, q, 2 * q), arc(105, 68, 1, 2 * q, 3 * q)) : (arc(0, 0, 1, 0, q), arc(0, 68, 1, 3 * q, 4 * q));
      }
      if (doc.pitch.type === 'box') {
        g.setLineDash([6, 6]);
        g.globalAlpha = 0.45;
        box(cx, cy, cx + cw, cy + ch);
        g.setLineDash([]);
        g.globalAlpha = 1;
      }
    } else if (kind === 'futsal') {
      box(0, 0, 40, 20);
      line(20, 0, 20, 20);
      arc(20, 10, 3, 0, 2 * Math.PI);
      dot(20, 10, 0.15);
      for (const f of [0, 1]) {
        const X = v => (f ? 40 - v : v),
          q = Math.PI / 2;
        box(X(0), 8.5, X(-0.9), 11.5);
        dot(X(6), 10, 0.12);
        dot(X(10), 10, 0.12);
        line(X(6), 8.42, X(6), 11.58);
        if (f) {
          arc(40, 8.42, 6, 2 * q, 3 * q);
          arc(40, 11.58, 6, q, 2 * q);
        } else {
          arc(0, 8.42, 6, 3 * q, 4 * q);
          arc(0, 11.58, 6, 0, q);
        }
      }
    } else box(cx, cy, cx + cw, cy + ch);
    g.restore();
  }

  // ---------- Öğeler ----------
  const lum = c => {
    const n = parseInt(String(c).slice(1), 16);
    return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  };
  const inkOn = c => (lum(c) > 0.58 ? '#17323A' : '#FFFFFF');
  const quad = (a, c, b, t) => {
    const u = 1 - t;
    return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
  };
  /** Okun orta noktası m verilir; eğri tam bu noktadan geçer. */
  const ctrl = (a, m, b) => [2 * m[0] - (a[0] + b[0]) / 2, 2 * m[1] - (a[1] + b[1]) / 2];
  /** Şeklin dünya koordinatında çokgen çizgisi. */
  function path(it) {
    const p = it.p;
    if (ARROW.includes(it.k)) {
      if (!it.m) return [p[0], p[1]];
      const c = ctrl(p[0], it.m, p[1]),
        o = [];
      for (let i = 0; i <= 28; i++) o.push(quad(p[0], c, p[1], i / 28));
      return o;
    }
    if (it.k === 'rect') return [p[0], [p[1][0], p[0][1]], p[1], [p[0][0], p[1][1]], p[0]];
    if (it.k === 'circle') {
      const cx = (p[0][0] + p[1][0]) / 2,
        cy = (p[0][1] + p[1][1]) / 2,
        rx = Math.abs(p[1][0] - p[0][0]) / 2,
        ry = Math.abs(p[1][1] - p[0][1]) / 2,
        o = [];
      for (let i = 0; i <= 48; i++) {
        const a = (i / 24) * Math.PI;
        o.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
      }
      return o;
    }
    if (it.k === 'poly' && p.length > 2) return [...p, p[0]];
    return p;
  }
  const textPx = (doc, it, w) => Math.max(9, (radius(doc) / (doc.size || 1)) * [0.95, 1.35, 2][(it.size || 2) - 1] * w.s);
  const FONT = 'Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
  let measure = null;
  function textBox(g, doc, it, w) {
    const px = textPx(doc, it, w),
      lines = String(it.text || '').split('\n');
    g = g || measure;
    let W = px;
    if (g) {
      g.font = `800 ${px}px ${FONT}`;
      W = Math.max(...lines.map(l => g.measureText(l).width));
    }
    const c = toV(w, ...it.p[0]),
      h = px * 1.22 * lines.length;
    return { x: c[0] - W / 2, y: c[1] - h / 2, w: W, h, px, lines, c };
  }
  const strokePx = (doc, it, w) => Math.max(1.6, base(doc) * [0.004, 0.0072, 0.012][(it.w || 2) - 1] * w.s);

  function drawShape(g, doc, it, w) {
    if (it.k === 'dist') return api.layers && api.layers.dist(g, doc, it, w);
    g.save();
    g.lineJoin = g.lineCap = 'round';
    g.strokeStyle = g.fillStyle = it.color || '#FFFFFF';
    if (it.k === 'text') {
      const b = textBox(g, doc, it, w);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = b.px * 0.2;
      g.strokeStyle = lum(it.color) > 0.45 ? 'rgba(10,30,34,.75)' : 'rgba(255,255,255,.85)';
      b.lines.forEach((l, i) => {
        const y = b.y + b.px * 1.22 * (i + 0.5);
        g.strokeText(l, b.c[0], y);
        g.fillText(l, b.c[0], y);
      });
      g.restore();
      return;
    }
    const lw = strokePx(doc, it, w),
      pts = path(it).map(q => toV(w, q[0], q[1]));
    g.lineWidth = lw;
    if (['circle', 'rect', 'poly'].includes(it.k)) {
      g.beginPath();
      pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
      if (it.fill && it.p.length > 1) {
        g.globalAlpha = 0.28;
        g.fill();
        g.globalAlpha = 1;
      }
      g.stroke();
      g.restore();
      return;
    }
    if (it.k === 'free') {
      g.beginPath();
      g.moveTo(...pts[0]);
      if (pts.length === 1) g.lineTo(pts[0][0] + 0.1, pts[0][1]);
      for (let i = 1; i < pts.length - 1; i++)
        g.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
      if (pts.length > 1) g.lineTo(...pts[pts.length - 1]);
      g.stroke();
      g.restore();
      return;
    }
    // Oklar: gövde ucun içinde biter ki kalın çizgide uç sivri kalsın.
    const head = it.k === 'line' ? 0 : Math.max(9, lw * 3.6);
    let len = 0;
    const seg = [0];
    for (let i = 1; i < pts.length; i++) seg.push((len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])));
    if (len < 1) {
      g.restore();
      return;
    }
    const at = d => {
      d = clamp(d, 0, len);
      let i = 1;
      while (i < seg.length - 1 && seg[i] < d) i++;
      const k = (d - seg[i - 1]) / (seg[i] - seg[i - 1] || 1),
        a = pts[i - 1],
        b = pts[i];
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, Math.atan2(b[1] - a[1], b[0] - a[0])];
    };
    const end = Math.max(0, len - head * 0.8);
    if (it.k === 'run') g.setLineDash([lw * 3.2, lw * 2.6]);
    g.beginPath();
    if (it.k === 'dribble') {
      const wave = Math.max(9, lw * 4.2),
        amp = wave * 0.32,
        n = Math.max(1, Math.round((end - wave * 0.5) / wave)),
        L = n * wave;
      for (let d = 0; d <= L; d += 1.5) {
        const q = at(d * Math.min(1, end / L)),
          o = Math.sin((d / wave) * 2 * Math.PI) * amp;
        g.lineTo(q[0] - Math.sin(q[2]) * o, q[1] + Math.cos(q[2]) * o);
      }
      g.lineTo(...at(end).slice(0, 2));
    } else
      for (let d = 0, n = it.m ? 40 : 1; d <= n; d++) {
        const q = at((end * d) / n);
        g.lineTo(q[0], q[1]);
      }
    g.stroke();
    g.setLineDash([]);
    if (head) {
      const t = pts[pts.length - 1],
        q = at(len - head),
        a = Math.atan2(t[1] - q[1], t[0] - q[0]);
      g.beginPath();
      g.moveTo(t[0], t[1]);
      for (const k of [-1, 1]) g.lineTo(t[0] - head * Math.cos(a + k * 0.48), t[1] - head * Math.sin(a + k * 0.48));
      g.closePath();
      g.fill();
    }
    g.restore();
  }
  const dirOf = it => (Number.isFinite(it.dir) ? it.dir : it.team === 'b' ? 180 : 0);
  const viewAngle = (w, deg, x = 0, y = 0) => {
    const a = (deg * Math.PI) / 180,
      p = toV(w, x, y),
      q = toV(w, x + Math.cos(a), y + Math.sin(a));
    return Math.atan2(q[1] - p[1], q[0] - p[0]);
  };
  /** Sahadaki yazı: üstte ad, altta soyad. Soyadı kısaltılmış paylaşımda ("Ali Y.") tek satır kalır. */
  function nameLines(n) {
    const p = String(n || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (p.length < 2) return p;
    const l = p.pop();
    return l.replace('.', '').length < 2 ? [[...p, l].join(' ')] : [p.join(' '), l];
  }
  const labels = () => i => nameLines(i.name).join('\n');
  const nameH = (label, r) => (label ? Math.max(9.5, r * 0.8) * 1.08 * label.split('\n').length : 0);
  function drawPlayer(g, doc, it, w, label, photo) {
    const T = doc.teams[it.team] || doc.teams.a,
      col = it.vest || (it.gk ? T.gk : T.color),
      r = radius(doc) * w.s,
      [x, y] = toV(w, it.x, it.y);
    if (doc.show.dirs) {
      const a = viewAngle(w, dirOf(it));
      g.beginPath();
      g.moveTo(x + Math.cos(a) * r * 1.62, y + Math.sin(a) * r * 1.62);
      g.lineTo(x + Math.cos(a + 0.62) * r * 1.02, y + Math.sin(a + 0.62) * r * 1.02);
      g.lineTo(x + Math.cos(a - 0.62) * r * 1.02, y + Math.sin(a - 0.62) * r * 1.02);
      g.closePath();
      g.fillStyle = col;
      g.fill();
      g.strokeStyle = 'rgba(12,34,38,.55)';
      g.lineWidth = Math.max(1, r * 0.08);
      g.stroke();
    }
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fillStyle = col;
    g.fill();
    if (photo) {
      g.save();
      g.clip();
      const k = Math.max((2 * r) / photo.width, (2 * r) / photo.height),
        W = photo.width * k;
      g.drawImage(photo, x - W / 2, y - r, W, photo.height * k);
      g.restore();
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.strokeStyle = col;
      g.lineWidth = r * 0.2;
      g.stroke();
    } else {
      g.strokeStyle = lum(col) > 0.58 ? 'rgba(12,34,38,.7)' : 'rgba(255,255,255,.9)';
      g.lineWidth = Math.max(1.2, r * 0.11);
      g.stroke();
    }
    if (it.no !== null && it.no !== undefined && it.no !== '') {
      const s = String(it.no);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      if (photo) {
        const q = r * 0.52;
        g.beginPath();
        g.arc(x + r * 0.74, y - r * 0.74, q, 0, 7);
        g.fillStyle = col;
        g.fill();
        g.fillStyle = inkOn(col);
        g.font = `800 ${q * 1.15}px ${FONT}`;
        g.fillText(s, x + r * 0.74, y - r * 0.72);
      } else {
        g.fillStyle = inkOn(col);
        g.font = `800 ${r * (s.length > 2 ? 0.8 : 1.08)}px ${FONT}`;
        g.fillText(s, x, y + r * 0.06);
      }
    }
    if (doc.show.names && label) {
      const base = Math.max(9.5, r * 0.8),
        max = Math.max(58, r * 5.2),
        light = doc.pitch.theme === 'light';
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.lineJoin = 'round';
      g.strokeStyle = light ? 'rgba(255,255,255,.95)' : 'rgba(8,28,32,.8)';
      g.fillStyle = light ? '#17323A' : '#FFFFFF';
      label.split('\n').forEach((t, i) => {
        let px = base;
        g.font = `700 ${px}px ${FONT}`;
        let W = g.measureText(t).width;
        if (W > max) {
          px = Math.max(base * 0.72, (px * max) / W);
          g.font = `700 ${px}px ${FONT}`;
          W = g.measureText(t).width;
        }
        const X = x > 0 && x < w.W ? clamp(x, W / 2 + 3, Math.max(W / 2 + 3, w.W - W / 2 - 3)) : x,
          Y = y + r * 1.16 + i * base * 1.04;
        g.lineWidth = px * 0.28;
        g.strokeText(t, X, Y);
        g.fillText(t, X, Y);
      });
    }
  }
  /** Görev etiketi: oyuncuların üstüne çizilir, sahanın kenarında kesilmez. */
  function drawJob(g, doc, it, w, label) {
    const [x, y] = toV(w, it.x, it.y),
      r = radius(doc) * w.s,
      px = Math.max(9, r * 0.66),
      Y = y + r * 1.16 + nameH(label, r) + (label ? r * 0.06 : 0),
      t = it.job.length > 22 ? it.job.slice(0, 21) + '…' : it.job;
    g.font = `700 ${px}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    const W = g.measureText(t).width + px,
      X = x > 0 && x < w.W ? Math.max(W / 2 + 3, Math.min(w.W - W / 2 - 3, x)) : x;
    g.fillStyle = 'rgba(255,255,255,.94)';
    g.beginPath();
    if (g.roundRect) g.roundRect(X - W / 2, Y, W, px * 1.5, px * 0.5);
    else g.rect(X - W / 2, Y, W, px * 1.5);
    g.fill();
    g.fillStyle = '#0F1728';
    g.fillText(t, X, Y + px * 0.28);
  }
  /** Oyuncunun o karedeki komutu: üstünde küçük etiket. */
  function drawOrder(g, doc, it, w, text) {
    const r = radius(doc) * w.s,
      [x, y] = toV(w, it.x, it.y),
      px = Math.max(10, r * 0.72);
    g.font = `800 ${px}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const W = g.measureText(text).width + px * 1.1,
      h = px * 1.6,
      X = clamp(x - W / 2, 2, Math.max(2, w.W ? w.W - W - 2 : x)),
      Y = y - r * 1.25 - h;
    g.beginPath();
    g.roundRect ? g.roundRect(X, Y, W, h, h / 2) : g.rect(X, Y, W, h);
    g.fillStyle = '#FFD43B';
    g.fill();
    g.strokeStyle = 'rgba(12,34,38,.75)';
    g.lineWidth = Math.max(1, px * 0.1);
    g.stroke();
    g.fillStyle = '#17323A';
    g.fillText(text, X + W / 2, Y + h * 0.54);
  }
  /** Malzeme çizimi: birim ölçekte, koyu dış çizgiyle (her saha renginde seçilsin). */
  function drawEquip(g, doc, it, w) {
    const U = unit(doc) * (it.sc || 1) * w.s,
      [x, y] = toV(w, it.x, it.y),
      c = it.color || EQUIP[it.k].color,
      dark = 'rgba(12,34,38,.8)';
    g.save();
    g.translate(x, y);
    g.rotate(equipAngle(w, it));
    g.scale(U, U);
    g.lineJoin = g.lineCap = 'round';
    const poly = p => {
        g.beginPath();
        p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
        g.closePath();
      },
      oval = (a, b, rx, ry) => {
        g.beginPath();
        g.ellipse(a, b, rx, ry, 0, 0, 7);
      };
    const face = (f, l = 0.1) => {
      g.lineWidth = l * 2;
      g.strokeStyle = dark;
      g.stroke();
      g.fillStyle = f;
      g.fill();
    };
    const bars = (ls, l) => {
      for (const [col, k] of [
        [dark, l + 0.14],
        [c, l],
      ]) {
        g.strokeStyle = col;
        g.lineWidth = k;
        g.beginPath();
        for (const [a, b, d, e] of ls) {
          g.moveTo(a, b);
          g.lineTo(d, e);
        }
        g.stroke();
      }
    };
    if (it.k === 'ball') {
      oval(0, 0, 0.46, 0.46);
      face('#FFFFFF', 0.07);
      g.fillStyle = '#17262A';
      poly(
        [0, 1, 2, 3, 4].map(i => {
          const a = i * 1.2566 - 1.5708;
          return [0.19 * Math.cos(a), 0.19 * Math.sin(a)];
        }),
      );
      g.fill();
      g.strokeStyle = '#17262A';
      g.lineWidth = 0.06;
      g.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = i * 1.2566 - 1.5708;
        g.moveTo(0.19 * Math.cos(a), 0.19 * Math.sin(a));
        g.lineTo(0.42 * Math.cos(a), 0.42 * Math.sin(a));
      }
      g.stroke();
    } else if (it.k === 'cone') {
      oval(0, 0.55, 0.66, 0.2);
      face(c);
      poly([
        [-0.44, 0.55],
        [-0.1, -0.74],
        [0.1, -0.74],
        [0.44, 0.55],
      ]);
      face(c);
      g.fillStyle = '#FFFFFF';
      poly([
        [-0.32, 0.1],
        [-0.21, -0.3],
        [0.21, -0.3],
        [0.32, 0.1],
      ]);
      g.fill();
    } else if (it.k === 'disc') {
      oval(0, 0, 0.58, 0.33);
      face(c);
      oval(0, -0.07, 0.22, 0.11);
      g.fillStyle = dark;
      g.fill();
    } else if (it.k === 'pole') {
      oval(0, 1, 0.32, 0.14);
      face('#3B4A4E');
      poly([
        [-0.09, 1],
        [-0.09, -1.15],
        [0.09, -1.15],
        [0.09, 1],
      ]);
      face(c, 0.08);
      g.fillStyle = '#FFFFFF';
      for (const q of [-0.75, -0.05]) g.fillRect(-0.09, q, 0.18, 0.35);
    } else if (it.k === 'hurdle')
      bars(
        [
          [0, -0.92, 0, 0.92],
          [-0.28, -0.92, 0.28, -0.92],
          [-0.28, 0.92, 0.28, 0.92],
        ],
        0.16,
      );
    else if (it.k === 'ladder') {
      const l = [
        [-2.45, -0.48, 2.45, -0.48],
        [-2.45, 0.48, 2.45, 0.48],
      ];
      for (let i = 0; i <= 8; i++) l.push([-2.45 + i * 0.6125, -0.48, -2.45 + i * 0.6125, 0.48]);
      bars(l, 0.09);
    } else if (it.k === 'ring') {
      for (const [col, k] of [
        [dark, 0.26],
        [c, 0.14],
      ]) {
        oval(0, 0, 0.62, 0.62);
        g.strokeStyle = col;
        g.lineWidth = k;
        g.stroke();
      }
    } else if (it.k === 'dummy') {
      oval(0, 1.08, 0.5, 0.13);
      face('#3B4A4E');
      g.beginPath();
      g.moveTo(-0.2, 1.05);
      g.lineTo(-0.48, -0.25);
      g.quadraticCurveTo(-0.5, -0.62, -0.16, -0.62);
      g.lineTo(0.16, -0.62);
      g.quadraticCurveTo(0.5, -0.62, 0.48, -0.25);
      g.lineTo(0.2, 1.05);
      g.closePath();
      face(c);
      oval(0, -0.9, 0.27, 0.27);
      face(c);
    } else {
      // Kale: ağzı dönük olduğu yöne (sağ) bakar.
      const [d, h] = it.k === 'goal' ? [0.9, 1.5] : [0.55, 0.7],
        a = -d / 2,
        b = d / 2;
      g.fillStyle = 'rgba(255,255,255,.22)';
      g.fillRect(a, -h, d, 2 * h);
      g.strokeStyle = doc.pitch.theme === 'light' ? 'rgba(12,34,38,.45)' : 'rgba(255,255,255,.6)';
      g.lineWidth = 0.035;
      g.beginPath();
      for (let q = -h; q <= h + 0.01; q += h / 5) {
        g.moveTo(a, q);
        g.lineTo(b, q);
      }
      for (let q = a; q < b; q += d / 3) {
        g.moveTo(q, -h);
        g.lineTo(q, h);
      }
      g.stroke();
      bars(
        [
          [b, -h, a, -h],
          [a, -h, a, h],
          [a, h, b, h],
        ],
        0.07,
      );
      bars([[b, -h, b, h]], 0.15);
    }
    g.restore();
  }
  function drawLock(g, x, y) {
    g.fillStyle = '#17323A';
    g.beginPath();
    g.arc(x, y, 8, 0, 7);
    g.fill();
    g.fillStyle = '#fff';
    g.fillRect(x - 3.5, y - 1, 7, 5);
    g.strokeStyle = '#fff';
    g.lineWidth = 1.4;
    g.beginPath();
    g.arc(x, y - 1, 2.3, Math.PI, 0);
    g.stroke();
  }

  /** Bütün öğeler. photos: url → hazır görsel. */
  function drawItems(g, doc, w, photos) {
    const lab = labels(doc),
      LY = api.layers,
      all = doc.full || doc;
    if (LY) LY.under(g, all, w);
    for (const it of doc.items) if (it.t === 's' && it.k !== 'text' && visible(doc, it)) drawShape(g, doc, it, w);
    for (const it of doc.items) if (it.t === 'e' && it.k !== 'ball') drawEquip(g, doc, it, w);
    const sg = linkSegs(doc);
    if (sg.length) {
      const r = radius(doc) * w.s;
      g.lineCap = 'round';
      for (const [c, k] of [
        ['rgba(12,34,38,.55)', 0.42],
        [LINK, 0.24],
      ]) {
        g.strokeStyle = c;
        g.lineWidth = Math.max(1.5, r * k);
        g.beginPath();
        for (const [a, b] of sg) {
          g.moveTo(...toV(w, a.x, a.y));
          g.lineTo(...toV(w, b.x, b.y));
        }
        g.stroke();
      }
    }
    if (api.drawOrders) api.drawOrders(g, doc, w, false);
    for (const it of doc.items)
      if (it.t === 'p') drawPlayer(g, doc, it, w, lab(it), doc.show.photos && it.photo && photos ? photos(it.photo) : null);
    for (const it of doc.items) if (it.t === 'e' && it.k === 'ball') drawEquip(g, doc, it, w);
    if (LY) LY.over(g, all, w);
    if (doc.show.jobs) for (const it of doc.items) if (it.t === 'p' && it.job) drawJob(g, doc, it, w, doc.show.names && lab(it));
    // Topa dokunulan an: büyüyüp sönen halka.
    if (doc.plan && doc.t > 0) {
      const pl = doc.plan,
        l = pl.cu || (pl.cu = cues(doc)),
        sec = t => {
          const k = Math.min(Math.floor(t), pl.n - 2);
          return pl.S[k] + (t - k) * doc.frames[k + 1].s;
        },
        x = sec(doc.t);
      for (const c of l)
        if (c.at) {
          const q = (x - sec(c.t)) / 0.35;
          if (q < 0 || q >= 1) continue;
          const [a, b] = toV(w, ...c.at),
            z = radius(doc) * w.s;
          g.save();
          g.globalAlpha = 1 - q;
          g.strokeStyle = '#FFFFFF';
          g.lineWidth = Math.max(2, z * 0.22 * (1 - q * 0.5));
          g.beginPath();
          g.arc(a, b, z * (0.6 + 1.5 * Math.sqrt(q)), 0, 7);
          g.stroke();
          g.restore();
        }
    }
    if (doc.frames && !doc.quiet && (doc.plan || !api.drawOrders))
      for (const it of doc.items) {
        const a = it.t === 'p' && actOf(it, doc.fi);
        if (a) drawOrder(g, doc, it, w, a.l);
      }
    for (const it of doc.items) if (it.t === 's' && it.k === 'text' && visible(doc, it)) drawShape(g, doc, it, w);
    if (api.drawOrders) api.drawOrders(g, doc, w, 'text');
  }
  function render(g, doc, W, H, photos) {
    const w = makeView(doc, W, H);
    drawPitch(g, doc, w);
    drawItems(g, doc, w, photos);
    return w;
  }

  // ---------- Dokunma ----------
  const segDist = (p, a, b) => {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      l = dx * dx + dy * dy,
      t = l ? clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l, 0, 1) : 0;
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
  };
  const inside = (p, poly) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i],
        b = poly[j];
      if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  };
  function shapeDist(g, doc, it, w, p) {
    if (it.k === 'text') {
      const b = textBox(g, doc, it, w);
      return Math.hypot(Math.max(b.x - p[0], 0, p[0] - b.x - b.w), Math.max(b.y - p[1], 0, p[1] - b.y - b.h));
    }
    const pts = path(it).map(q => toV(w, q[0], q[1]));
    if (pts.length === 1) return Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1]);
    let d = 1e9;
    for (let i = 1; i < pts.length; i++) d = Math.min(d, segDist(p, pts[i - 1], pts[i]));
    return d;
  }
  /** p: ekran noktası. Oyuncu > yazı/çizgi > bölge içi. Dokunma alanı en az 44 px (yarıçap 22). */
  function hit(g, doc, w, p, only) {
    let best = null,
      bd = 1e9;
    if (only !== 's')
      for (const it of doc.items)
        if (it.t !== 's' && (only !== 'p' || it.t === 'p')) {
          const c = toV(w, it.x, it.y);
          let d = Math.hypot(p[0] - c[0], p[1] - c[1]),
            lim = Math.max(22, radius(doc) * w.s);
          if (it.t === 'e') {
            const a = -equipAngle(w, it),
              dx = p[0] - c[0],
              dy = p[1] - c[1],
              b = equipBox(doc, it, w),
              o = Math.hypot(
                Math.max(0, Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) - b[0]),
                Math.max(0, Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) - b[1]),
              );
            lim = 22;
            if (o <= 6) d = Math.min(d, 12 + o);
          }
          if (d <= lim && d <= bd) {
            bd = d;
            best = it;
          }
        }
    if (best || only === 'p') return best;
    if (only === 's') {
      const e = hit(g, { ...doc, items: doc.items.filter(i => i.t === 'e') }, w, p);
      if (e) return e;
    } // silgi malzemeyi de siler
    for (const it of doc.items)
      if (it.t === 's' && visible(doc, it)) {
        const d = shapeDist(g, doc, it, w, p);
        if (d <= 18 && d <= bd) {
          bd = d;
          best = it;
        }
      }
    if (best) return best;
    for (let i = doc.items.length - 1; i >= 0; i--) {
      const it = doc.items[i];
      if (
        it.t === 's' &&
        visible(doc, it) &&
        it.fill &&
        ['circle', 'rect', 'poly'].includes(it.k) &&
        inside(
          p,
          path(it).map(q => toV(w, q[0], q[1])),
        )
      )
        return it;
    }
    return null;
  }
  const ptsOf = it => (it.t !== 's' ? [[it.x, it.y]] : it.m ? [...it.p, it.m] : it.p);
  function bbox(it) {
    const p = it.t !== 's' ? ptsOf(it) : path(it),
      x = p.map(q => q[0]),
      y = p.map(q => q[1]);
    return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)];
  }
  const center = it => {
    const b = bbox(it);
    return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  };
  function move(it, dx, dy) {
    if (it.t !== 's') {
      it.x = round(it.x + dx);
      it.y = round(it.y + dy);
    } else {
      it.p = it.p.map(q => [round(q[0] + dx), round(q[1] + dy)]);
      if (it.m) it.m = [round(it.m[0] + dx), round(it.m[1] + dy)];
    }
  }
  /** Öğelerin merkezi sahanın görünen alanından (küçük pay ile) çıkmasın. */
  function clampMove(doc, its, dx, dy) {
    const [cx, cy, cw, ch] = area(doc),
      m = pad(doc) * 0.8;
    let x0 = 1e9,
      y0 = 1e9,
      x1 = -1e9,
      y1 = -1e9;
    for (const it of its) {
      const c = center(it);
      x0 = Math.min(x0, c[0]);
      x1 = Math.max(x1, c[0]);
      y0 = Math.min(y0, c[1]);
      y1 = Math.max(y1, c[1]);
    }
    const lim = (d, lo, hi, a, b) => (hi - lo > b - a ? d : clamp(d, Math.min(0, a - lo), Math.max(0, b - hi)));
    return [lim(dx, x0, x1, cx - m, cx + cw + m), lim(dy, y0, y1, cy - m, cy + ch + m)];
  }
  /** Serbest çizgiyi sadeleştirir (Ramer–Douglas–Peucker). */
  function simplify(pts, eps) {
    if (pts.length < 3) return pts;
    const keep = new Uint8Array(pts.length);
    keep[0] = keep[pts.length - 1] = 1;
    const st = [[0, pts.length - 1]];
    while (st.length) {
      const [a, b] = st.pop();
      let m = 0,
        k = -1;
      for (let i = a + 1; i < b; i++) {
        const d = segDist(pts[i], pts[a], pts[b]);
        if (d > m) {
          m = d;
          k = i;
        }
      }
      if (m > eps) {
        keep[k] = 1;
        st.push([a, k], [k, b]);
      }
    }
    return pts.filter((_, i) => keep[i]);
  }

  // ---------- Hizalama (ekranda görünen yöne göre) ----------
  function align(items, mode, orient) {
    const v = orient === 'v',
      S = it => {
        const c = center(it);
        return v ? [c[1], -c[0]] : c;
      },
      put = (it, dx, dy) => (v ? move(it, -dy, dx) : move(it, dx, dy));
    const cs = items.map(it => ({ it, c: S(it) })),
      xs = cs.map(o => o.c[0]),
      ys = cs.map(o => o.c[1]),
      mid = a => (Math.min(...a) + Math.max(...a)) / 2;
    if (mode === 'dx' || mode === 'dy') {
      const k = mode === 'dx' ? 0 : 1;
      cs.sort((a, b) => a.c[k] - b.c[k]);
      const lo = cs[0].c[k],
        st = (cs[cs.length - 1].c[k] - lo) / (cs.length - 1 || 1);
      cs.forEach((o, i) => {
        const d = lo + st * i - o.c[k];
        k ? put(o.it, 0, d) : put(o.it, d, 0);
      });
      return;
    }
    const t = {
      left: Math.min(...xs),
      right: Math.max(...xs),
      cx: mid(xs),
      top: Math.min(...ys),
      bottom: Math.max(...ys),
      cy: mid(ys),
    }[mode];
    cs.forEach(o => (['left', 'right', 'cx'].includes(mode) ? put(o.it, t - o.c[0], 0) : put(o.it, 0, t - o.c[1])));
  }

  // ---------- Diziliş ----------
  const sizeOf = f => f.split('-').reduce((a, b) => a + Number(b), 0) + 1;
  /** Dizilişin yerleri; spread: 'half' takım kendi yarısında, 'full' sahaya yayılmış. */
  function slots(form, type, team, spread, crop) {
    if (type === 'half' || type === 'box') spread = 'full'; // dar alanda yarıya sığmaz, oyuncular üst üste biner
    const rows = form.split('-').map(Number),
      R = rows.length,
      [cx, cy, cw, ch] = crop || PITCH[type].crop,
      nums = NUMS[form],
      far = spread === 'full' ? 0.82 : 0.45,
      near = spread === 'full' ? 0.2 : 0.155;
    const out = [{ role: 'GK', d: spread === 'full' ? 0.05 : 0.045, u: 0.5 }];
    rows.forEach((n, r) => {
      const d = R === 1 ? (near + far) / 2 : near + ((far - near) * r) / (R - 1),
        span = [0, 0.36, 0.58, 0.74, 0.8, 0.84][n - 1] ?? 0.84;
      for (let i = 0; i < n; i++) {
        const u = n === 1 ? 0.5 : 0.5 - span / 2 + (span * i) / (n - 1),
          wide = n >= 4 && (i === 0 || i === n - 1) ? (far - near) * 0.07 : 0;
        out.push({ role: r === 0 ? 'D' : r === R - 1 ? 'F' : 'M', d: d + (r === R - 1 ? 0 : wide), u });
      }
    });
    return out.map((s, i) => ({
      role: s.role,
      gk: i === 0,
      no: nums ? nums[i] : i + 1,
      x: round(cx + cw * (team === 'b' ? 1 - s.d : s.d)),
      y: round(cy + ch * (team === 'b' ? 1 - s.u : s.u)),
    }));
  }
  /** Forma numarası: 0, boş ya da bozuk değer numara sayılmaz. */
  const num = v => {
    const n = Number(v);
    return v !== null && v !== '' && Number.isInteger(n) && n > 0 && n < 1000 ? n : null;
  };
  /** Oyuncuya numara verir. want kadrodaki gerçek numaradır; yoksa takımda kullanılmayan sıradaki numara verilir (an: 1, kendiliğinden verildi). */
  function giveNo(doc, team, it, want) {
    const others = [...doc.items.filter(i => i.t === 'p' && i.team === team), ...doc.bench[team]].filter(p => p !== it),
      w = num(want),
      used = new Set(others.map(p => num(p.no)));
    if (w) {
      it.no = w;
      delete it.an;
      const o = others.find(p => num(p.no) === w && (p.an || !p.name));
      if (o) {
        o.no = null;
        giveNo(doc, team, o);
      }
      return it;
    }
    if (!num(it.no) || used.has(num(it.no))) {
      let n = 1;
      while (used.has(n)) n++;
      it.no = n;
    }
    if (it.name) it.an = 1;
    else delete it.an;
    return it;
  }
  const person = p => ({
    no: num(p.no),
    name: p.name || '',
    pid: p.pid || null,
    photo: p.photo || null,
    role: p.role || null,
    ...(p.an ? { an: 1 } : {}),
  });
  /** Dizilişi uygular: sahadaki isimler en yakın yere geçer, artan isimler yedeğe iner, boş yerler numarayla dolar. */
  function applyFormation(doc, team, form, spread) {
    const S = slots(form, doc.pitch.type, team, spread, area(doc)),
      old = doc.items.filter(i => i.t === 'p' && i.team === team),
      used = new Set(),
      got = Array(S.length).fill(null);
    const take = (i, p) => {
      got[i] = p;
      used.add(p);
    };
    const gk = old.find(p => p.gk);
    if (gk) take(0, gk);
    const pairs = [];
    old.forEach(p => {
      if (!used.has(p) && !p.gk)
        S.forEach((s, i) => {
          if (i) pairs.push([Math.hypot(p.x - s.x, p.y - s.y) - (p.name ? 1000 : 0), i, p]);
        });
    });
    pairs.sort((a, b) => a[0] - b[0]);
    for (const [, i, p] of pairs) if (!got[i] && !used.has(p)) take(i, p);
    const rest = old.filter(p => !used.has(p));
    for (const p of rest) if (p.name) doc.bench[team].push(person(p));
    // Adsız oyuncular yeni dizilişin numarasını alır; adı olanlar kendi numarasını korur.
    const taken = new Set(got.filter(p => p && p.name && num(p.no)).map(p => num(p.no)));
    let next = 1;
    const free = n => {
      if (n && !taken.has(n)) {
        taken.add(n);
        return n;
      }
      while (taken.has(next)) next++;
      taken.add(next);
      return next;
    };
    const neu = S.map((s, i) => {
      const p = got[i];
      return p
        ? Object.assign(p, { x: s.x, y: s.y, role: s.role, gk: s.gk, no: p.name ? p.no : free(s.no) })
        : {
            id: iid(),
            t: 'p',
            team,
            gk: s.gk,
            role: s.role,
            no: free(s.no),
            name: '',
            pid: null,
            photo: null,
            x: s.x,
            y: s.y,
            dir: null,
          };
    });
    doc.items = [...doc.items.filter(i => !(i.t === 'p' && i.team === team)), ...neu];
    doc.teams[team].form = form;
    for (const p of neu) if (!num(p.no)) giveNo(doc, team, p);
    return rest.filter(p => p.name).length;
  }
  const POS_ROLE = { goalkeeper: 'GK', defender: 'D', midfielder: 'M', forward: 'F' };
  /** Kadrodan oyuncuyu sahaya alır: mevkisine uyan ilk adsız yer, yoksa herhangi adsız yer, o da yoksa yeni oyuncu. */
  function placePlayer(doc, team, pl) {
    const role = POS_ROLE[pl.pos] || pl.role || null,
      empty = doc.items.filter(i => i.t === 'p' && i.team === team && !i.name);
    const slot = empty.find(i => i.role === role) || empty.find(i => (role === 'GK' ? i.gk : !i.gk)) || (role ? null : empty[0]);
    const who = { name: pl.name, pid: pl.pid ?? pl.id ?? null, photo: pl.photo || null };
    if (slot) {
      Object.assign(slot, who);
      return giveNo(doc, team, slot, pl.an ? null : pl.no);
    }
    // Boş yer kalmadıysa kenarda, kimsenin üstüne binmeyen ilk noktaya konur.
    const [cx, cy, cw, ch] = area(doc),
      R = radius(doc) * 2.6,
      us = doc.items.filter(i => i.t === 'p'),
      q = [cx + cw * (team === 'b' ? 0.7 : 0.3), cy + ch * 0.06];
    for (let n = 0; n < 60 && us.some(i => Math.hypot(i.x - q[0], i.y - q[1]) < R); n++) {
      q[1] += ch * 0.08;
      if (q[1] > cy + ch * 0.95) {
        q[1] = cy + ch * 0.06;
        q[0] += cw * 0.07 * (team === 'b' ? -1 : 1);
      }
    }
    const it = {
      id: iid(),
      t: 'p',
      team,
      gk: role === 'GK' && !doc.items.some(i => i.t === 'p' && i.team === team && i.gk),
      role,
      no: num(pl.no),
      x: round(q[0]),
      y: round(q[1]),
      dir: null,
      ...who,
    };
    doc.items.push(it);
    return giveNo(doc, team, it, pl.an ? null : pl.no);
  }
  /** Saha türü değişimi: farklı sahaya geçince oranla taşır; aynı sahanın başka kesitinde yerinde bırakır. */
  function setPitch(doc, type, photo) {
    const from = area(doc),
      w = PITCH[doc.pitch.type].world,
      to = PITCH[type];
    if (type === doc.pitch.type && !photo) return 0;
    doc.pitch.type = type;
    if (photo) {
      doc.pitch.photo = photo.uid;
      doc.pitch.ar = photo.ar;
    } else {
      delete doc.pitch.photo;
      delete doc.pitch.ar;
    }
    if (w !== to.world || photo) fit(doc, from, area(doc));
    const [x, y, W, H] = area(doc);
    return doc.items.filter(i => {
      const c = center(i);
      return c[0] < x - 1 || c[0] > x + W + 1 || c[1] < y - 1 || c[1] > y + H + 1;
    }).length;
  }
  function fit(doc, a, b) {
    const f = q => [round(b[0] + ((q[0] - a[0]) / a[2]) * b[2]), round(b[1] + ((q[1] - a[1]) / a[3]) * b[3])];
    for (const i of doc.items)
      if (i.t !== 's') {
        [i.x, i.y] = f([i.x, i.y]);
        if (i.tr) i.tr = i.tr.map(q => [...f(q), q[2], ...(q.length > 3 ? f([q[3], q[4]]) : [])]);
      } else {
        i.p = i.p.map(f);
        if (i.m) i.m = f(i.m);
      }
  }

  const api = {
    layers: null,
    lens: { id: null },
    pins,
    pinTo,
    cleanQuiz,
    voiceAt,
    SETPIECES,
    ACTS,
    ACT_GROUPS,
    actOf,
    plan,
    posAt,
    command,
    stepOf,
    still,
    cues,
    finale,
    rest,
    runsOf,
    CELES,
    celeOf,
    CEL,
    goalFor,
    autoTime,
    tone,
    gap,
    isBall,
    PLAYS,
    buildPlay,
    LINK,
    link,
    linkOf,
    linkSegs,
    movers,
    clubMark,
    setClub,
    club: () => clubInfo,
    clubRing,
    ringAt,
    setLogo: im => {
      markLogo = im;
      marks = {};
      rings = {};
    },
    logoImg: () => markLogo,
    labels,
    area,
    cleanMatch,
    parseYt,
    setPhotos: f => {
      photoOf = f;
    },
    FONT,
    lum,
    drawPlayer,
    EQUIP,
    TOPICS,
    AGES,
    MAX_FRAMES,
    FRAME_S,
    cleanMeta,
    animated,
    visible,
    setFrame,
    syncFrames,
    addFrame,
    delFrame,
    trail,
    player,
    cover,
    figure,
    unit,
    equipBox,
    equipAngle,
    drawEquip,
    drawShape,
    quad,
    ctrl,
    FOOT,
    PITCH,
    THEMES,
    FORMS,
    COLORS,
    TEAM_COLORS,
    DRAW,
    ARROW,
    POS_ROLE,
    round,
    clamp,
    clone,
    uid,
    iid,
    newDoc,
    normalize,
    clean,
    makeView,
    toV,
    fromV,
    radius,
    drawPitch,
    drawItems,
    drawLock,
    render,
    hit,
    shapeDist,
    textBox,
    path,
    bbox,
    center,
    move,
    clampMove,
    simplify,
    align,
    sizeOf,
    slots,
    applyFormation,
    placePlayer,
    person,
    num,
    giveNo,
    setPitch,
    fit,
    dirOf,
    viewAngle,
    inkOn,
    setMeasure: g => {
      measure = g;
    },
  };
  root.bttCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
