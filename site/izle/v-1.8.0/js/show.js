/* Bulut Taktik Tahtam: sunum ekranı ve tahta fotoğrafları. */
(root => {
  'use strict';
  const T = root.bttCore,
    esc = s =>
      String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const IC = {
    share:
      '<circle cx="6" cy="12" r="2.500"/><circle cx="17" cy="5.500" r="2.500"/><circle cx="17" cy="18.500" r="2.500"/><path d="M8.200 10.800l6.600-4M8.200 13.200l6.600 4"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    play: '<path d="M7 4.500l12 7.500-12 7.500z"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    prev: '<path d="M15 5l-7 7 7 7"/>',
    next: '<path d="M9 5l7 7-7 7"/>',
    fprev: '<path d="M17 5l-8 7 8 7M6 5v14"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0013 0M12 18v3"/>',
    talk: '<path d="M4 13v-2a8 8 0 0116 0v2"/><rect x="3" y="13" width="4" height="7" rx="1.500"/><rect x="17" y="13" width="4" height="7" rx="1.500"/>',
    fx: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M18.400 5.600l-2.100 2.100M7.700 16.300l-2.100 2.100"/><circle cx="12" cy="12" r="3.500"/>',
    rep: '<path d="M4 12a8 8 0 108-8H7"/><path d="M10 1L7 4l3 3"/><path d="M10.500 9l5 3-5 3z"/>',
    task: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01" stroke-width="3"/>',
    fnext: '<path d="M7 5l8 7-8 7M18 5v14"/>',
    video: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9l5 3-5 3z"/>',
    eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>',
    cup: '<path d="M7 4h10v5a5 5 0 01-10 0zM7 5H4a3 3 0 003 5M17 5h3a3 3 0 01-3 5M12 14v4M8 20h8"/>',
    loop: '<path d="M5 11a6 6 0 016-5h7M15 3l3 3-3 3M19 13a6 6 0 01-6 5H6M9 21l-3-3 3-3"/>',
  };
  const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;

  // ---------- Tahta fotoğrafları ----------
  const imgs = new Map();
  let source = () => Promise.resolve(null);
  /** Fotoğrafı yükler; bir kez çözülür, bulunamazsa null (sonraki istekte yeniden denenir). */
  function load(uid) {
    let o = imgs.get(uid);
    if (o) return o.p;
    o = { im: null };
    imgs.set(uid, o);
    o.p = Promise.resolve(source(uid))
      .then(src =>
        src
          ? new Promise((ok, no) => {
              const i = new Image();
              i.onload = () => {
                o.im = i;
                ok(i);
              };
              i.onerror = no;
              i.src = src;
            })
          : null,
      )
      .catch(() => null)
      .then(i => {
        if (!i) imgs.delete(uid);
        return i;
      });
    return o.p;
  }
  const get = uid => {
    const o = imgs.get(uid);
    return o && o.im;
  };
  T.setPhotos(get);
  /** Kulüp logosu sahaya ve panolara basılır; hazır olunca cb çağrılır. */
  let logoOk;
  const logo = new Promise(ok => {
    logoOk = ok;
  });
  /** src: kulüp logosu (data URL) ya da boş. */
  const setLogo = src =>
    new Promise(ok => {
      const end = im => {
        T.setLogo(im);
        logoOk();
        ok();
      };
      if (!src) return end(null);
      const i = new Image();
      i.onload = () => end(i);
      i.onerror = () => end(null);
      i.src = src;
    });
  const ready = doc => (doc.pitch.type === 'photo' ? load(doc.pitch.photo) : Promise.resolve(null));

  /** Ekranın biçimine göre yön: geniş ekranda yatay, dikey ekranda dikey saha. */
  const fitOrient = (doc, W, H) => ({
    ...doc,
    pitch: { ...doc.pitch, orient: W > H * 1.05 ? 'h' : H > W * 1.05 ? 'v' : doc.pitch.orient },
  });

  /** YouTube penceresi. Video YouTube'dan açılır; internet ister. */
  function video(v) {
    const b = document.createElement('div');
    b.className = 'bk c vd';
    const u = `https://www.youtube-nocookie.com/embed/${v.id}?start=${v.t || 0}&playsinline=1&rel=0`;
    b.innerHTML = `<div class="sh" role="dialog" aria-modal="true" aria-label="${tr("video")}"><header><b>${esc(v.n || tr("ornek_pozisyon"))}</b><button type="button" class="ib" data-vx aria-label="${tr("uy_kapat")}">${ic('close')}</button></header><div class="vf"><iframe src="${u}" title="${esc(v.n || 'YouTube videosu')}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>${navigator.onLine === false ? `<p class="warn" style="margin:0 18px 8px">${tr("internet_yok_video_youtube_dan_acildigi")}</p>` : ''}<p class="note" style="padding:0 18px 12px">${tr("acilmazsa")} <a href="https://www.youtube.com/watch?v=${v.id}&t=${v.t || 0}s" target="_blank" rel="noopener">${tr("youtube_da_izle")}</a></p></div>`;
    b.onclick = e => {
      if (e.target === b || e.target.closest('[data-vx]')) b.remove();
    };
    document.body.append(b);
    return b;
  }

  // ---------- Ses ----------
  /* Bütün sesler telefonda üretilir, dosya inmez. Tarayıcı sesi ilk dokunuştan sonra açar. */
  const SND = (() => {
    let A = null,
      rec = null,
      noise = null,
      amb = null,
      on = true;
    try {
      on = localStorage.getItem('btt_ses') !== '0';
    } catch (_) {}
    const ctx = () => {
      if (!A) {
        const C = root.AudioContext || root.webkitAudioContext;
        if (!C) return null;
        A = new C();
        noise = A.createBuffer(1, A.sampleRate * 2, A.sampleRate);
        const d = noise.getChannelData(0);
        let b = 0;
        for (let i = 0; i < d.length; i++) {
          b = b * 0.96 + (Math.random() * 2 - 1) * 0.3;
          d[i] = b;
        }
      }
      if (A.state === 'suspended') A.resume().catch(() => {});
      return A;
    };
    const out = () => rec || A.destination; // video hazırlanırken sesler hoparlöre değil videoya gider
    const env = (g, pts) => {
      const t = A.currentTime;
      g.gain.setValueAtTime(0.0001, t);
      for (const [d, v] of pts) g.gain.linearRampToValueAtTime(v, t + d);
    };
    const hiss = (f, q, pts, len) => {
      const s = A.createBufferSource(),
        b = A.createBiquadFilter(),
        g = A.createGain();
      s.buffer = noise;
      s.loop = true;
      b.type = 'bandpass';
      b.frequency.value = f;
      b.Q.value = q;
      s.connect(b).connect(g).connect(out());
      env(g, pts);
      s.start(0, Math.random());
      s.stop(A.currentTime + len);
    };
    const tone = (f0, f1, d, v, type = 'sine') => {
      const w = A.createOscillator(),
        g = A.createGain();
      w.type = type;
      w.frequency.setValueAtTime(f0, A.currentTime);
      w.frequency.exponentialRampToValueAtTime(f1, A.currentTime + d);
      w.connect(g).connect(out());
      env(g, [
        [0.004, v],
        [d, 0.0001],
      ]);
      w.start();
      w.stop(A.currentTime + d + 0.05);
    };
    const S = {
      kick: () => tone(170, 55, 0.11, 0.5),
      catch: () => {
        tone(110, 60, 0.09, 0.3);
        hiss(
          1800,
          0.8,
          [
            [0.005, 0.25],
            [0.07, 0.0001],
          ],
          0.1,
        );
      },
      goal: () => {
        hiss(
          700,
          0.5,
          [
            [0.25, 1.3],
            [1.6, 1.1],
            [4, 0.0001],
          ],
          4.1,
        );
        hiss(
          1500,
          0.7,
          [
            [0.35, 0.8],
            [1.4, 0.7],
            [3.4, 0.0001],
          ],
          3.6,
        );
        for (const [i, f] of [220, 277, 330, 262].entries())
          setTimeout(() => on && A && tone(f, f * 1.25, 1.1, 0.05, 'sawtooth'), 180 + i * 90);
      },
    };
    return {
      ctx,
      get on() {
        return on;
      },
      set(v) {
        on = v;
        try {
          localStorage.setItem('btt_ses', v ? '1' : '0');
        } catch (_) {}
        if (!v) S0();
      },
      wake() {
        if (on) ctx();
      },
      play(k) {
        if (on && ctx() && S[k]) S[k]();
      },
      /** Videoya ses kanalı: { track, stop } ya da ses kapalıysa / açılamıyorsa null. */
      async capture() {
        if (!on || !ctx() || !A.createMediaStreamDestination) return null;
        for (let i = 0; i < 10 && A.state !== 'running'; i++) await new Promise(r => setTimeout(r, 50));
        if (A.state !== 'running') return null;
        S0();
        const d = A.createMediaStreamDestination(),
          v = (rec = A.createGain());
        v.gain.value = 0.6;
        v.connect(d);
        return {
          track: d.stream.getAudioTracks()[0],
          stop() {
            S0();
            if (rec === v) rec = null;
          },
        };
      },
      /** Oynarken alçak tribün uğultusu. */
      crowd(v) {
        if (!v || !on) return S0();
        if (amb || !ctx()) return;
        const s = A.createBufferSource(),
          b = A.createBiquadFilter(),
          g = A.createGain();
        s.buffer = noise;
        s.loop = true;
        b.type = 'lowpass';
        b.frequency.value = 600;
        g.gain.setValueAtTime(0.0001, A.currentTime);
        g.gain.linearRampToValueAtTime(0.12, A.currentTime + 1);
        s.connect(b).connect(g).connect(out());
        s.start();
        amb = { s, g };
      },
    };
    function S0() {
      if (!amb) return;
      const a = amb;
      amb = null;
      a.g.gain.cancelScheduledValues(A.currentTime);
      a.g.gain.setValueAtTime(a.g.gain.value, A.currentTime);
      a.g.gain.linearRampToValueAtTime(0.0001, A.currentTime + 0.4);
      a.s.stop(A.currentTime + 0.5);
    }
  })();

  // ---------- Gol efekti ----------
  /* Ekranda ve videoda aynı çizim; yalnız geçen süreye (sn) bağlıdır. */
  const GOL = 2.8,
    /** Kulüp renginin beyazla birlikte okunan tonu. */
    ink = () => {
      const c = T.club();
      return T.lum(c.c1) < 0.55 ? c.c1 : T.lum(c.c2) < 0.55 ? c.c2 : '#0F1728';
    };
  /** 3D'de saha kenarında duran hocanın adı; yalnız bu telefonda durur. */
  const coach = v => {
    try {
      if (v !== undefined) localStorage.setItem('btt_hoca', String(v).trim().slice(0, 60));
      return localStorage.getItem('btt_hoca') || '';
    } catch (_) {
      return '';
    }
  };
  function burst(g, W, H, t, sub, calm) {
    if (t < 0 || t > GOL) return;
    const m = Math.min(W, H),
      ease = v => 1 - (1 - Math.min(1, Math.max(0, v))) ** 3,
      fade = Math.min(1, (GOL - t) / 0.5),
      k = calm ? 1 : t < 0.22 ? 0.3 + 0.9 * ease(t / 0.22) : 1 + 0.2 * Math.exp(-(t - 0.22) * 9) + 0.03 * Math.sin(t * 7);
    g.save();
    if (!calm) {
      if (t < 0.3) {
        g.globalAlpha = 0.55 * (1 - t / 0.3);
        g.fillStyle = '#FFFFFF';
        g.fillRect(0, 0, W, H);
      }
      g.globalAlpha = 0.2 * fade;
      g.fillStyle = '#FFFFFF';
      g.translate(W / 2, H * 0.36);
      g.rotate(t * 0.25);
      for (let i = 0; i < 12; i++) {
        g.rotate(Math.PI / 6);
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(m * 1.1, -m * 0.07);
        g.lineTo(m * 1.1, m * 0.07);
        g.fill();
      }
      g.restore();
      g.save();
      let q = 9;
      const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647,
        cb = T.club(),
        cl = [cb.c1, '#FFFFFF', cb.c2, '#FFD43B', '#FFFFFF', cb.c1];
      for (let i = 0; i < 110; i++) {
        const s = i % 2 ? 1 : -1,
          vx = s * -(0.25 + rnd() * 0.75) * W * 0.75,
          vy = -(0.75 + rnd() * 0.75) * H,
          a = rnd() * 6,
          w = m * (0.012 + rnd() * 0.014),
          c = cl[Math.floor(rnd() * 6)],
          x = (s < 0 ? 0 : W) + (vx * (1 - Math.exp(-t * 1.3))) / 1.3,
          y = H * 0.95 + (vy * (1 - Math.exp(-t * 1.6))) / 1.1 + H * 0.13 * t * t;
        g.save();
        g.globalAlpha = fade;
        g.translate(x, y);
        g.rotate(a + t * (3 + a));
        g.scale(1, Math.cos(t * 9 + a));
        g.fillStyle = c;
        g.fillRect(-w, -w * 0.55, w * 2, w * 1.1);
        g.restore();
      }
    }
    g.globalAlpha = fade;
    g.translate(W / 2, H * 0.36);
    g.scale(k, k);
    const z = Math.min(W * 0.21, H * 0.3);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.font = `900 ${z}px ${T.FONT}`;
    g.shadowColor = 'rgba(0,0,0,.45)';
    g.shadowBlur = z * 0.2;
    g.strokeStyle = ink();
    g.lineWidth = z * 0.16;
    g.strokeText('GOOOL!', 0, 0);
    g.shadowBlur = 0;
    g.fillStyle = '#FFFFFF';
    g.fillText('GOOOL!', 0, 0);
    if (sub && t > 0.35) {
      const f = z * 0.3;
      g.globalAlpha = fade * Math.min(1, (t - 0.35) / 0.25);
      g.font = `800 ${f}px ${T.FONT}`;
      const w = Math.min(W * 0.9, g.measureText(sub).width + f * 1.4);
      g.fillStyle = '#FFFFFF';
      g.beginPath();
      if (g.roundRect) g.roundRect(-w / 2, z * 0.62, w, f * 1.7, f * 0.85);
      else g.rect(-w / 2, z * 0.62, w, f * 1.7);
      g.fill();
      g.fillStyle = ink();
      g.fillText(sub, 0, z * 0.62 + f * 0.88, w - f);
    }
    g.restore();
  }
  /** Golcünün yazısı: numara ve ad; adlar kapalıysa boş. */
  const scorer = (doc, id) => {
    const i = id && doc.show.names && doc.items.find(x => x.id === id);
    return i && i.name ? [i.no, i.name].filter(x => x !== null && x !== undefined && x !== '').join('  ') : '';
  };

  // ---------- Konuşma kaydı ----------
  /* 12 kHz, 4 bit (IMA ADPCM): her telefonda aynı çalar, tarayıcının ses biçimine bağlı değildir. Dakikası yaklaşık 480 KB. */
  const VOICE = (() => {
    const HZ = 12000,
      ST = Array.from({ length: 89 }, (_, i) => Math.min(32767, Math.round(7 * Math.pow(1.1, i)))),
      IX = [-1, -1, -1, -1, 2, 4, 6, 8],
      step = (s, c) => {
        const st = ST[s.i];
        let d = st >> 3;
        if (c & 4) d += st;
        if (c & 2) d += st >> 1;
        if (c & 1) d += st >> 2;
        s.p = Math.max(-32768, Math.min(32767, s.p + (c & 8 ? -d : d)));
        s.i = Math.max(0, Math.min(88, s.i + IX[c & 7]));
        return s.p;
      };
    return {
      HZ,
      /** Float32 (hz örnek/sn) → veri adresi. */
      enc(x, hz) {
        const k = hz / HZ,
          n = Math.floor(x.length / k),
          y = new Float32Array(n);
        let mx = 0.01;
        for (let i = 0; i < n; i++) {
          let s = 0,
            c = 0;
          for (let j = Math.floor(i * k); j < (i + 1) * k && j < x.length; j++) {
            s += x[j];
            c++;
          }
          y[i] = c ? s / c : 0;
          mx = Math.max(mx, Math.abs(y[i]));
        }
        const g = Math.min(8, 0.9 / mx) * 32767,
          b = new Uint8Array(Math.ceil(n / 2)),
          s = { p: 0, i: 0 };
        for (let i = 0; i < n; i++) {
          let d = Math.round(y[i] * g) - s.p,
            c = 0,
            st = ST[s.i];
          if (d < 0) {
            c = 8;
            d = -d;
          }
          if (d >= st) {
            c |= 4;
            d -= st;
          }
          if (d >= st >> 1) {
            c |= 2;
            d -= st >> 1;
          }
          if (d >= st >> 2) c |= 1;
          step(s, c);
          b[i >> 1] |= c << (i & 1 ? 4 : 0);
        }
        let t = '';
        for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode(...b.subarray(i, i + 8192));
        return 'data:audio/x-sk;base64,' + btoa(t);
      },
      dec(src) {
        const t = atob(String(src).split(',')[1] || ''),
          o = new Float32Array(t.length * 2),
          s = { p: 0, i: 0 };
        for (let i = 0; i < o.length; i++) o[i] = step(s, (t.charCodeAt(i >> 1) >> (i & 1 ? 4 : 0)) & 15) / 32768;
        return o;
      },
    };
  })();

  /** Gol sevinçleri: kümelere ayrılmış düğmeler. */
  const celeList = (doc, at = 'data-z="c:') => {
    const cur = T.celeOf(doc),
      g = {};
    for (const [k, [l, c]] of Object.entries(T.CELES)) (g[c] = g[c] || []).push([k, l]);
    return Object.entries(g)
      .map(
        ([c, l]) =>
          `<h5>${c}</h5><p>${l.map(([k, n]) => `<button type="button" ${at}${k}" class="${k === cur ? 'on' : ''}" aria-pressed="${k === cur}">${esc(n)}</button>`).join('')}</p>`,
      )
      .join('');
  };

  // ---------- 3 boyut ----------
  let lib3 = null;
  const BASE = document.currentScript ? document.currentScript.src.replace(/[^/]*$/, '') : 'js/'; // öbür dosyalar bununla aynı klasörde
  /** 3D dosyaları yalnız ilk 3D açılışında yüklenir (uygulamanın içinden, internetsiz). */
  function load3() {
    const one = f =>
      new Promise((ok, no) => {
        const s = document.createElement('script');
        s.src = BASE + f + '.js';
        s.onload = () => ok();
        s.onerror = () => {
          s.remove();
          no(new Error('3D'));
        };
        document.head.append(s);
      });
    return (
      lib3 ||
      (lib3 = one('three')
        .then(() => one('beden'))
        .then(() => one('figur'))
        .then(() => one('view3d'))
        .then(() => root.btt3d)
        .catch(e => {
          lib3 = null;
          throw e;
        }))
    );
  }

  /**
   * Sunum: list = [{ name, sub, load: () => Promise<data> }]. Sağa sola kaydırınca tahta değişir, dokununca düğmeler gizlenir ya da görünür.
   * o: { start, onClose, players: url → görsel, d3: 3D ile aç, share: (öğe, tahta, 3D bakış açısı) paylaş menüsü }. onClose yoksa kapatma düğmesi çıkmaz (paylaşılan tek tahta).
   */
  function show(list, o = {}) {
    const el = document.createElement('div');
    el.className = 'pz';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', tr("sunum"));
    el.innerHTML = `<canvas></canvas><div class="pt0"><div><b></b><small></small></div>${o.share ? `<button type="button" data-z="share" aria-label="${tr("paylas")}">${ic('share')}</button>` : ''}<button type="button" class="d3" data-z="d3" aria-label="${tr("3_boyutlu_gorunum")}"><i>${tr("3d")}</i></button>${o.onClose ? `<button type="button" data-z="close" aria-label="${tr("sunumu_kapat")}">${ic('close')}</button>` : ''}</div><div class="pw"><div class="pk" hidden></div><div class="pb"></div></div>`;
    document.body.append(el);
    const cv = el.querySelector('canvas'),
      g = cv.getContext('2d'),
      $ = q => el.querySelector(q);
    let i = Math.max(0, Math.min(list.length - 1, o.start || 0)),
      raw = null,
      doc = null,
      P = null,
      W = 0,
      H = 0,
      raf = 0,
      hideT = 0,
      dead = false,
      seq = 0,
      sp = 1,
      loop = true,
      p0 = null,
      lock = null;
    const players = o.players || (() => null);
    // 3D açıkken üstte ayrı bir tuval durur; düz tahta altında hazır bekler.
    let D = null,
      want3 = !!o.d3,
      view3 = null,
      busy3 = false;
    const can3 = () => raw && raw.pitch.type !== 'photo',
      now3 = () => (P && P.t >= 0 ? P.pl.doc : raw);
    const note = t => {
      const n = document.createElement('p');
      n.className = 'pn';
      n.textContent = t;
      el.append(n);
      setTimeout(() => n.remove(), 3500);
    };
    function off3() {
      if (!D) return;
      const d = D;
      D = null;
      d.api.dispose();
      d.cv.remove();
      el.classList.remove('is3');
    }
    /** 3D'yi kurar ya da açık tahtaya geçirir. Açılamazsa düz görünüm kalır ve nedeni söylenir. */
    async function on3() {
      if (!want3 || !can3()) {
        off3();
        return bar();
      }
      if (D) {
        D.api.set(now3());
        look();
        return bar();
      }
      if (busy3) return;
      busy3 = true;
      bar();
      let K;
      try {
        K = await load3();
      } catch (_) {
        busy3 = false;
        want3 = false;
        if (!dead) {
          bar();
          note(tr("3d_gorunumu_acilamadi_yeniden_dene"));
        }
        return;
      }
      busy3 = false;
      if (dead || !want3 || !can3()) return bar();
      const c = document.createElement('canvas');
      c.className = 'c3';
      cv.after(c);
      try {
        const api = K.create(c, {
          players,
          tap: tap3,
          onLost: () => {
            off3();
            want3 = false;
            bar();
            draw();
            note(tr("telefonun_bellegi_yetmedigi_icin_duz_gorunum"));
          },
        });
        D = { api, cv: c };
        view3 = view3 || (W > H ? 'side' : 'goal');
        api.size(W, H);
        api.set(now3());
        look();
        el.classList.add('is3');
        if (P && P.on) api.live(true);
      } catch (_) {
        if (D) off3();
        else c.remove();
        want3 = false;
        note(tr("bu_cihaz_3d_gorunumu_desteklemiyor"));
        draw();
      }
      bar();
    }
    // ---------- Ödev soruları ----------
    let qz = o.quiz || null,
      Q = null,
      base = null;
    const zone = (at, m, c) => ({
      id: 'soru' + c,
      t: 's',
      k: 'circle',
      color: c,
      w: 3,
      fill: 1,
      p: [
        [at[0] - m, at[1] - m],
        [at[0] + m, at[1] + m],
      ],
    });
    /** Tahtaya geçici işaret koyar; kare ve kamera yerinde kalır. */
    function marks(l) {
      base = base || raw;
      const t = P ? P.t : 0;
      raw = l.length ? { ...base, items: [...base.items, ...l] } : base;
      if (!l.length) base = null;
      doc = fitOrient(raw, W, H);
      if (P) {
        P = { ...P, pl: T.player(doc) };
        P.pl.at(t);
      }
      if (D) {
        D.api.set(now3());
        if (ego) D.api.focus(ego.id, true);
      }
      draw();
    }
    function run() {
      const at = P ? P.t : 0,
        q = qz.qs.find(x => !qz.ans[x.id] && (!P || Math.abs(x.k - at) < 0.01));
      if (q) return ask(q);
      if (P && at < n() - 1) return play();
      const left = qz.qs.find(x => !qz.ans[x.id]);
      if (left) {
        if (P) {
          P.t = left.k;
          P.pl.at(P.t);
          draw();
        }
        return ask(left);
      }
      qz.end();
    }
    function ask(q, res) {
      Q = q;
      if (ego && !res && !q.pt) look(true);
      const old = $('.qz');
      if (old) old.remove();
      wake();
      clearTimeout(hideT);
      el.classList.add('asks');
      const d = document.createElement('div');
      d.className = 'qz';
      d.setAttribute('role', 'dialog');
      d.setAttribute('aria-label', tr("soru"));
      const k = qz.qs.indexOf(q) + 1,
        r = res && qz.ans[q.id],
        no = r && r.say ? r.say : q.t === 'spot' ? tr("olmadi_dogru_yer_sari_daire") : r && tr("olmadi_dogrusu", q.o[r.a]);
      d.innerHTML =
        `<small>${tr("soru_2", k, qz.qs.length, ego ? ' · ' + esc(ego.tag) : '')}</small><b>${esc(q.q)}</b>` +
        (r
          ? `<p class="${r.ok ? 'ok' : 'no'}">${r.ok ? tr("dogru") : esc(no)}</p><button type="button" class="btn" data-z="q:go">${tr("devam_et")}</button>`
          : q.t === 'spot'
            ? `<p>${Q.pt ? tr("yerini_degistirmek_icin_yeniden_dokun") : tr("sahada_dogru_yere_dokun")}</p><button type="button" class="btn" data-z="q:send" ${Q.pt ? '' : 'disabled'}>${tr("yanitla")}</button>`
            : q.o.map((x, i) => `<button type="button" class="btn g" data-z="q:${i}">${esc(x)}</button>`).join('')) +
        '<p class="er" role="alert"></p>';
      $('.pw').append(d);
    }
    async function answer(v) {
      const q = Q;
      $('.qz')
        .querySelectorAll('button')
        .forEach(b => {
          b.disabled = true;
        });
      try {
        qz.ans[q.id] = await qz.answer(q, v);
      } catch (e) {
        if (dead) return;
        $('.qz')
          .querySelectorAll('button')
          .forEach(b => {
            b.disabled = false;
          });
        $('.qz .er').textContent = e.message;
        return;
      }
      if (dead) return;
      const r = qz.ans[q.id];
      SND.wake();
      if (r.ok) SND.play(ego ? 'catch' : 'goal');
      if (q.t === 'spot' && r.at) marks([zone(r.at, r.r, '#FFD43B'), zone(v, 1.2, r.ok ? '#35C46A' : '#E5383B')]);
      ask(q, true);
    }
    function spot(p) {
      if (!p || qz.ans[Q.id]) return;
      Q.pt = [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];
      marks([zone(Q.pt, 1.4, '#FFFFFF')]);
      ask(Q);
    }
    function qact(k) {
      if (k === 'again') return meStart(ego.id, ego.ask);
      if (k === 'bye') return meStop();
      if (k === 'go') {
        Q = null;
        $('.qz').remove();
        el.classList.remove('asks');
        if (base) marks([]);
        if (ego) look(true);
        return run();
      }
      answer(k === 'send' ? Q.pt : +k);
    }

    // ---------- Oyuncunun gözünden ----------
    /* Oyuncu kendini seçer, taktiği sahanın içinden kendi gözüyle izler. İsterse her koşusundan önce durur, nereye koşacağını parmağıyla gösterir. Doğru yer tahtadaki kendi hareketidir; yanıt hiçbir yere kaydedilmez. */
    let ego = null,
      asks = true;
    const LINES = ['free', 'line', 'pass', 'run', 'dribble', 'curve', 'dist'],
      WHO = i => ((i.no ?? '') !== '' ? i.no : i.name || '?');
    /** Kamerayı kurar: soru sorulurken oyuncunun üstünden, izlerken gözünden. */
    function look(soft) {
      if (!D) return;
      if (!ego) {
        if (view3 === 'me') view3 = W > H ? 'side' : 'goal';
        return D.api.view(view3);
      }
      const q = Q && qz && qz.me;
      D.api.focus(ego.id, !!q);
      D.api.view(q ? 'ask' : view3, !!soft);
    }
    async function meStart(id, ask) {
      pause();
      panel();
      aim = null;
      abar();
      if (!ego) ego = { raw, view: view3, d3: want3 };
      Object.assign(ego, { id, ask });
      el.classList.add('ego');
      {
        const i = ego.raw.items.find(x => x.id === id);
        ego.tag = [i.no, i.name].filter(v => v !== null && v !== undefined && v !== '').join('  ') || tr("oyuncu_2");
      }
      Q = null;
      base = null;
      const old = $('.qz');
      if (old) old.remove();
      el.classList.remove('asks');
      const l = ask ? T.runsOf(T.cover(ego.raw), id) : [];
      raw = l.length
        ? { ...ego.raw, quiet: true, items: ego.raw.items.filter(x => x.t !== 's' || !LINES.includes(x.k)) }
        : ego.raw; /* çizgi ve komut yazısı yanıtı ele verir */
      doc = fitOrient(raw, W, H);
      P = raw.frames ? { pl: T.player(doc), t: 0, on: false } : null;
      if (P) P.pl.at(0);
      want3 = true;
      view3 = 'me';
      const my = ego;
      qz = null;
      draw();
      await on3();
      if (dead || ego !== my || my.id !== id) return;
      look();
      bar();
      wake();
      if (!P) return;
      if (!l.length) {
        if (ask) note(tr("bu_taktikte_senin_kosun_yok_gozunden"));
        return play();
      }
      qz = {
        me: true,
        ans: {},
        qs: l.map((r, i) => ({
          id: 'kos' + i,
          k: r.k,
          t: 'spot',
          q: r.ball ? tr("simdi_topla_nereye_gidersin") : tr("simdi_nereye_kosarsin"),
          run: r,
        })),
        answer: async (q, v) => {
          const d = Math.hypot(v[0] - q.run.at[0], v[1] - q.run.at[1]),
            ok = d <= q.run.r;
          return {
            ok,
            at: q.run.at,
            r: q.run.r,
            say: ok ? '' : tr("metre_uzakta_kaldin_hocanin_istedigi_yer", Math.round(d)),
          };
        },
        end: () => {
          const n = qz.qs.length,
            k = qz.qs.filter(q => qz.ans[q.id].ok).length;
          Q = { t: 'end' };
          const x = document.createElement('div');
          x.className = 'qz';
          x.setAttribute('role', 'dialog');
          x.setAttribute('aria-label', tr("sonuc"));
          x.innerHTML = `<small>${esc(ego.tag)}</small><b>${tr("kosunun_tanesini_dogru_bildin", n, k)}</b><p>${k === n ? tr("harika_taktigi_biliyorsun") : tr("bir_daha_dene_hepsini_bilebilirsin")}</p><button type="button" class="btn" data-z="q:again">${tr("uy_yeniden_dene")}</button><button type="button" class="btn g" data-z="q:bye">${tr("mg_bitir")}</button>`;
          $('.pw').append(x);
          el.classList.add('asks');
          wake();
          clearTimeout(hideT);
        },
      };
      setTimeout(() => {
        if (!dead && ego === my && qz && qz.me && !Q) run();
      }, 900);
    }
    function meStop(quiet) {
      if (!ego) return;
      const m = ego;
      ego = null;
      el.classList.remove('ego');
      qz = null;
      Q = null;
      base = null;
      const x = $('.qz');
      if (x) x.remove();
      el.classList.remove('asks');
      pause();
      view3 = m.view;
      want3 = m.d3;
      if (quiet) return;
      raw = m.raw;
      doc = fitOrient(raw, W, H);
      P = raw.frames ? { pl: T.player(doc), t: 0, on: false } : null;
      if (P) P.pl.at(0);
      if (D) D.api.focus(null);
      on3();
      draw();
      bar();
      wake();
    }

    // ---------- Sesli anlatım ----------
    let vo = null,
      R = null,
      tmp = null;
    const hush = () => R || vo;
    const src = v => (tmp && tmp.v === v ? Promise.resolve(tmp.src) : Promise.resolve(source(v.a)));
    async function talk() {
      if (vo) {
        pause();
        return bar();
      }
      const v = tmp ? tmp.v : raw.voice;
      pause();
      const A = SND.ctx();
      if (!A) return note(tr("bu_cihaz_ses_calamiyor"));
      const me = (vo = { v });
      bar();
      let x;
      try {
        x = VOICE.dec(await src(v));
        if (!x.length) throw 0;
      } catch (_) {
        if (vo === me) {
          vo = null;
          bar();
          note(tr("ses_su_an_indirilemedi_internetini_kontrol"));
        }
        return;
      }
      if (dead || vo !== me) return;
      const b = A.createBuffer(1, x.length * 2, VOICE.HZ * 2),
        ch = b.getChannelData(0);
      for (let i = 0; i < x.length; i++) {
        ch[i * 2] = x[i];
        ch[i * 2 + 1] = (x[i] + (x[i + 1] ?? x[i])) / 2;
      }
      const s = A.createBufferSource();
      s.buffer = b;
      s.connect(A.destination);
      s.start();
      me.s = s;
      const t0 = A.currentTime;
      let view = null;
      const tick = () => {
        if (dead || vo !== me) return;
        const t = A.currentTime - t0,
          q = T.voiceAt(v.tl, t);
        if (P) {
          P.t = Math.min(n() - 1, q.t);
          P.pl.at(P.t);
        }
        if (D && q.view && q.view !== view) {
          view = view3 = q.view;
          D.api.view(view, true);
          bar();
        }
        draw();
        if (t >= b.duration) {
          pause();
          if (P) {
            P.t = 0;
            P.pl.at(0);
            draw();
          }
          bar();
          return wake();
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }
    const MAXV = 80;
    async function rec() {
      if (R) return recEnd();
      pause();
      panel();
      const inApp = !!(root.Capacitor && root.Capacitor.isNativePlatform && root.Capacitor.isNativePlatform());
      let st;
      try {
        if (!root.MediaRecorder) throw 0;
        st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      } catch (_) {
        return note(
          inApp
            ? tr("mikrofon_acilamadi_telefonun_ayarlarindan_bu")
            : tr("mikrofon_acilamadi_tarayicida_bu_site_icin"),
        );
      }
      if (dead) return st.getTracks().forEach(t => t.stop());
      tmp = null;
      loop = false;
      if (P) {
        P.t = 0;
        P.pl.at(0);
        draw();
      }
      const mr = new MediaRecorder(st),
        parts = [];
      mr.ondataavailable = e => {
        if (e.data.size) parts.push(e.data);
      };
      mr.start(1000);
      el.classList.add('recs');
      const d = document.createElement('div');
      d.className = 'rc';
      d.innerHTML = `<i></i><b>0:00</b><button type="button" data-z="rec">${tr("mg_bitir")}</button>`;
      el.append(d);
      R = { st, mr, parts, d, t0: performance.now(), tl: [], h: setInterval(samp, 100) };
      samp();
      bar();
      note(n() ? tr("konusmaya_basla_hareketi_oynat_tusuyla_sen") : tr("konusmaya_basla"));
    }
    function samp() {
      if (!R) return;
      const s = (performance.now() - R.t0) / 1000,
        p = [Math.round(s * 100) / 100, P ? Math.round(P.t * 1000) / 1000 : 0, D ? view3 : 0],
        l = R.tl,
        a = l[l.length - 2],
        b = l[l.length - 1];
      if (a && b && a[2] === b[2] && b[2] === p[2] && Math.abs(T.voiceAt([a, p], b[0]).t - b[1]) < 0.02) l.pop();
      l.push(p);
      R.d.querySelector('b').textContent = Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
      if (s >= MAXV) recEnd();
    }
    function recStop() {
      if (!R) return null;
      const r = R;
      samp();
      clearInterval(r.h);
      R = null;
      r.d.remove();
      el.classList.remove('recs');
      loop = true;
      const done = new Promise(ok => {
        r.mr.onstop = ok;
      });
      if (r.mr.state !== 'inactive') r.mr.stop();
      return done.then(() => {
        r.st.getTracks().forEach(t => t.stop());
        return r;
      });
    }
    async function recEnd() {
      pause();
      const w = recStop();
      if (!w) return;
      bar();
      try {
        const r = await w,
          A = SND.ctx(),
          ab = await new Blob(r.parts, { type: r.mr.mimeType }).arrayBuffer(),
          b = await new Promise((ok, no) => {
            const p = A.decodeAudioData(ab, ok, no);
            if (p && p.catch) p.catch(no);
          });
        if (dead) return;
        if (b.duration < 1) return note(tr("kayit_cok_kisa_oldu"));
        tmp = { src: VOICE.enc(b.getChannelData(0), b.sampleRate), v: { d: Math.round(b.duration * 10) / 10, tl: r.tl } };
        panel('voice');
      } catch (_) {
        if (!dead) note(tr("ses_kaydi_hazirlanamadi_yeniden_dene"));
      }
    }
    let aim = null;
    const abar = () => {
      const x = $('.am');
      if (x) x.remove();
      if (!aim) return;
      const d = document.createElement('div');
      d.className = 'am';
      d.setAttribute('role', 'status');
      d.innerHTML = `<span><b>${esc(aim.label)}</b>${esc(aim.text)}</span><button type="button" data-z="noaim" aria-label="${tr("uy_vazgec")}">${ic('close')}</button>`;
      el.append(d);
    };
    /** 3D'de dokunma: hoca kendi tahtasında oyuncuya dokununca komut penceresi, izleyicide "Oyuncu" kamerası o oyuncuya geçer. */
    function tap3(x, y) {
      if (Q) return Q.t === 'spot' ? spot(D.api.hit(x, y).p) : undefined;
      const h = D.api.hit(x, y),
        can = o.order && !ego && o.order.ok(list[i]);
      if (aim) {
        if (h.id === aim.id && !aim.place) return;
        const to = h.id && !aim.place ? { id: h.id } : h.p;
        if (!to) return;
        const A = aim;
        aim = null;
        abar();
        return give(A.id, A.key, to);
      }
      if (!h.id || el.classList.contains('hid')) return toggle();
      if (view3 === 'eye') D.api.focus(h.id);
      if (!can) {
        if (view3 !== 'eye') toggle();
        return;
      }
      pause();
      const k = P ? Math.min(Math.floor(Math.max(0, P.t) + 0.001), n() - 1) : 0;
      if (P) {
        P.t = k;
        P.pl.at(k);
      }
      bar();
      draw();
      D.api.focus(h.id, true);
      wake();
      o.order.open(h.id, k, key => {
        const a = key && o.order.aim(h.id, key);
        if (a) {
          aim = { ...a, id: h.id, key };
          return abar();
        }
        give(h.id, key, null);
      });
    }
    function give(id, key, to) {
      const k = P ? P.t : 0,
        d = o.order.run(id, key, to);
      if (!d) return;
      raw = T.cover(d);
      raw.coach = list[i].coach || raw.coach || coach();
      doc = fitOrient(raw, W, H);
      P = raw.frames ? { pl: T.player(doc), t: Math.min(k, raw.frames.length - 1), on: false } : null;
      if (P) P.pl.at(P.t);
      D.api.set(now3());
      D.api.focus(id, true);
      bar();
      if (key && P) play(k + 1);
    }
    const toggle = () => {
      if (Q || R) return;
      if (pan) return panel();
      if (el.classList.contains('hid')) wake();
      else {
        clearTimeout(hideT);
        el.classList.add('hid');
      }
    };
    function draw() {
      if (D && raw) return D.api.sync(now3());
      if (dead || !W) return;
      const k = Math.min(2, devicePixelRatio || 1);
      g.setTransform(k, 0, 0, k, 0, 0);
      if (!raw) {
        g.fillStyle = '#17282C';
        g.fillRect(0, 0, W, H);
        return;
      }
      T.render(g, P && P.t >= 0 ? P.pl.doc : doc, W, H, players);
    }
    function size() {
      const r = el.getBoundingClientRect(),
        k = Math.min(2, devicePixelRatio || 1),
        t = P && P.t;
      W = r.width;
      H = r.height;
      cv.width = Math.round(W * k);
      cv.height = Math.round(H * k);
      if (raw) {
        doc = fitOrient(raw, W, H);
        if (doc.frames) {
          P = { ...P, pl: T.player(doc) };
          if (t >= 0) P.pl.at(t);
        }
      }
      if (D && D.api.size(W, H)) look();
      draw();
    }
    /** Hoca kendi tahtasında, oyun golle bitiyorsa sevinci seçebilir. */
    const cheers = () =>
      D && P && !qz && !ego && !R && o.order && o.order.cele && o.order.ok(list[i]) && !!T.finale({ ...raw, cele: 'kucak' });
    const n = () => (raw && raw.frames ? raw.frames.length : 0);
    function bar() {
      const b = (k, icon, t, dis) =>
          `<button type="button" data-z="${k}" aria-label="${t}" ${dis ? 'disabled' : ''}>${icon.startsWith('<') ? icon : ic(icon)}</button>`,
        m = list.length > 1 && !R;
      $('.pb').innerHTML =
        (m ? b('prev', 'prev', tr("onceki_tahta"), !i) : '') +
        (n()
          ? b('fprev', 'fprev', tr("onceki_kare")) +
            b('play', P && P.on ? 'pause' : 'play', P && P.on ? tr("durdur") : tr("oynat")) +
            b('fnext', 'fnext', tr("sonraki_kare")) +
            b('sp', `<i>${String(sp).replace('.', ',')}x</i>`, tr("hiz")) +
            (D ? b('rep', 'rep', tr("agir_cekim_tekrar")) : '')
          : '') +
        (D ? b('fx', 'fx', tr("isik_hava_ve_ses")) : '') +
        (can3() && !o.quiz && !R && raw.items.some(q => q.t === 'p') ? b('me', 'eye', tr("oyuncunun_gozunden_izle")) : '') +
        (cheers() ? b('cele', 'cup', tr("gol_sevinci_sec")) : '') +
        (raw && raw.items.some(q => q.job) ? b('jobs', 'task', tr("gorevler")) : '') +
        (raw && (raw.voice || tmp) ? b('talk', vo ? 'pause' : 'talk', vo ? tr("anlatimi_durdur") : tr("sesli_anlatimi_dinle")) : '') +
        (raw && o.voice && o.voice.ok(list[i]) ? b('rec', 'mic', tr("sesli_anlatim_kaydet")) : '') +
        (raw && raw.yt ? raw.yt.map((v, q) => b('v' + q, 'video', v.n || tr("video"))).join('') : '') +
        (m ? b('next', 'next', tr("sonraki_tahta"), i === list.length - 1) : '');
      $('.pb').hidden = !$('.pb').innerHTML;
      const t3 = $('.d3'),
        k3 = $('.pk');
      t3.hidden = !can3();
      t3.disabled = busy3;
      t3.classList.toggle('on', !!D);
      t3.setAttribute('aria-pressed', !!D);
      k3.hidden = !D;
      if (D) {
        /* düğmeler yerinde kalır: çubuk yenilenirken basılan görünüm kaybolmaz */ if (!k3.children.length)
          k3.innerHTML = Object.entries(root.btt3d.VIEWS)
            .filter(([k, v]) => !v.hide && (k !== 'me' || !o.quiz))
            .map(([k, v]) => `<button type="button" data-z="k:${k}">${v.label}</button>`)
            .join('');
        for (const e of k3.children) e.classList.toggle('on', e.dataset.z === 'k:' + view3);
      }
      const x = list[i];
      $('.pt0 b').textContent = x.name;
      $('.pt0 small').textContent = [m ? `${i + 1}/${list.length}` : '', x.sub].filter(Boolean).join(' · ');
    }
    /** Tahtadaki oyuncular: önce bizim takım, numara sırasıyla. */
    const meList = () =>
      ['a', 'b']
        .map(t => {
          const l = raw.items.filter(x => x.t === 'p' && x.team === t).sort((x, y) => (x.no ?? 99) - (y.no ?? 99));
          return l.length
            ? `<h5>${esc((raw.teams[t] || {}).name || (t === 'a' ? tr("biz") : tr("rakip")))}</h5><p>${l.map(x => `<button type="button" data-z="me:${esc(x.id)}" class="${ego && ego.id === x.id ? 'on' : ''}"><i>${esc(WHO(x))}</i>${x.name && raw.show.names !== false && (x.no ?? '') !== '' ? esc(x.name) : ''}</button>`).join('')}</p>`
            : '';
        })
        .join('')
        .replace(/^/, '<div class="ce wh">') + '</div>';
    // Görevler ve 3D süsleri: alttan açılan küçük pencere.
    let pan = null;
    function panel(k) {
      const was = pan && pan.k;
      if (pan) {
        pan.el.remove();
        pan = null;
      }
      if (!k || was === k) return;
      clearTimeout(hideT);
      const d = document.createElement('div');
      d.className = 'fx';
      const X = D && root.btt3d.FX,
        t = (x, n, v) => `<button type="button" data-z="x:${x}" class="${v ? 'on' : ''}" aria-pressed="${!!v}">${n}</button>`;
      d.innerHTML =
        k === 'me'
          ? `<b>${tr("sen_hangi_oyuncusun")}</b>${meList()}${raw.frames ? `<div class="ey"><button type="button" data-z="asks" class="${asks ? 'on' : ''}" aria-pressed="${asks}">${tr("nereye_kosacagimi_sor")}</button></div>` : ''}${ego ? `<div class="ey"><button type="button" data-z="mex">${tr("oyuncunun_gozunden_cik")}</button></div>` : ''}`
          : k === 'cele'
            ? `<b>${tr("gol_sevinci")}</b><div class="ce">${celeList(raw)}</div>`
            : k === 'voice'
              ? `<b>${tr("anlatim_hazir_sn", Math.round(tmp.v.d))}</b><div><button type="button" data-z="v:play">${tr("dinle")}</button><button type="button" data-z="rec">${tr("yeniden_kaydet")}</button><button type="button" class="on" data-z="v:save">${tr("kaydet")}</button></div>`
              : k === 'fx'
                ? `<b>${tr("isik_hava_hoca_ve_ses")}</b><div>${t('night', tr("gece_maci"), X.night)}${t('rain', tr("yagmur"), X.rain)}${t('coach', tr("hoca"), X.coach)}${t('near', tr("vurusta_yakin_cekim"), X.near)}${t('ses', tr("ses"), SND.on)}</div>${T.layers && raw.pitch.type !== 'photo' ? `<b>${tr("taktik_cizgileri")}</b><div>${t('pas', tr("pas_menzili"), raw.show.pas)}${t('open', tr("bos_alan"), raw.show.open)}${t('off', tr("ofsayt_cizgisi"), raw.show.off)}</div>` : ''}`
                : `<b>${tr("kim_ne_yapacak")}</b><ul>${raw.items
                    .filter(i => i.job)
                    .sort((a, b) => (a.no ?? 99) - (b.no ?? 99))
                    .map(
                      i =>
                        `<li><i>${esc(i.no ?? '')}</i><span>${i.name ? `<strong>${esc(i.name)}</strong> ` : ''}${esc(i.job)}</span></li>`,
                    )
                    .join('')}</ul>`;
      $('.pw').prepend(d);
      pan = { k, el: d };
    }
    /** Seçilen sevinç tahtaya kaydedilir ve hemen oynar. */
    function setCele(k) {
      const d = o.order.cele(k);
      if (!d) return;
      pause();
      raw = { ...raw, cele: d.cele };
      doc = fitOrient(raw, W, H);
      P = { pl: T.player(doc), t: n() - 1, on: false };
      P.pl.at(P.t);
      D.api.set(now3());
      D.api.view(view3);
      panel();
      bar();
      if (k === 'yok') {
        draw();
        return note(tr("golden_sonra_sevinc_oynamayacak"));
      }
      goal(T.finale(P.pl.doc).p);
      play(null, null, null, true);
    }
    function lnSet(k) {
      const v = raw.show[k] ? 0 : k === 'pas' ? 25 : true;
      for (const d of [raw, doc, P && P.pl.doc])
        if (d) {
          d.show = { ...d.show };
          if (v) d.show[k] = v;
          else delete d.show[k];
        }
      if (D) {
        const p = D.api.pose();
        D.api.set(now3());
        if (!p.f) D.api.setPose(p);
      } else draw();
    }
    function fxSet(k) {
      if (['pas', 'open', 'off'].includes(k)) {
        lnSet(k);
        panel();
        return panel('fx');
      }
      if (k === 'ses') {
        SND.set(!SND.on);
        if (SND.on) {
          SND.play('kick');
          SND.crowd(P && P.on);
        }
      } else {
        const X = root.btt3d.FX;
        X[k] = !X[k];
        if (D) {
          const p = D.api.pose();
          D.api.set(now3());
          if (!p.f) D.api.setPose(p);
        }
      }
      panel();
      panel('fx');
    }
    /** Ağır çekim tekrar: gol, kurtarış ya da son vuruş yakından ve yavaş oynar; sonra eski açıya döner. */
    function replay() {
      if (!P || !D) return;
      const l = T.cues(P.pl.doc),
        m = l.filter(c => c.k === 'goal').pop() || l.filter(c => c.k === 'catch').pop() || l.pop(),
        end = m ? Math.min(n() - 1, Math.max(1, Math.ceil(m.t + 0.01) + (m.t % 1 ? 0 : -1))) : n() - 1,
        back = { v: view3, sp };
      pause();
      P.t = Math.max(0, end - 1);
      P.pl.at(P.t);
      draw();
      D.api.view('ball');
      D.api.cam.d *= 0.62;
      D.api.cam.az = 60;
      play(end, 0.3, () => {
        if (dead || !D) return;
        view3 = back.v;
        if (ego) look(true);
        else D.api.view(view3, true);
        bar();
      });
      el.classList.add('hid');
      const r = document.createElement('p');
      r.className = 'rp';
      r.textContent = 'TEKRAR';
      el.append(r);
      P.rp = r;
    }
    function goal(id) {
      const c = document.createElement('canvas'),
        k = Math.min(2, devicePixelRatio || 1),
        x = c.getContext('2d'),
        sub = scorer(raw, id),
        calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
      el.querySelectorAll('.gol').forEach(e => e.remove());
      c.className = 'gol';
      c.setAttribute('role', 'img');
      c.setAttribute('aria-label', 'GOOOL! ' + sub);
      c.width = W * k;
      c.height = H * k;
      el.append(c);
      let t0 = 0;
      const f = t => {
        if (dead || !c.isConnected) return;
        t0 = t0 || t;
        const s = (t - t0) / 1000;
        if (s > GOL) return c.remove();
        x.setTransform(k, 0, 0, k, 0, 0);
        x.clearRect(0, 0, W, H);
        burst(x, W, H, s, sub, calm);
        requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    }
    function pause() {
      if (P) {
        P.on = false;
        if (D) D.api.live(false);
        if (P.rp) {
          P.rp.remove();
          P.rp = null;
        }
      }
      if (vo) {
        const v = vo;
        vo = null;
        if (v.s)
          try {
            v.s.stop();
          } catch (_) {}
      }
      SND.crowd(false);
      cancelAnimationFrame(raf);
    }
    /** until: komuttan sonra yalnız o adım oynar ve karesine döner. */
    function play(until, slow, after, cheer) {
      if (!n()) return;
      if (vo) pause();
      panel();
      if (!cheer && (P.t < 0 || P.t >= n() - 1)) P.t = 0;
      P.on = true;
      const cu = !hush() && (!qz || qz.me) ? T.cues(P.pl.doc) : [],
        fin = !until && (!qz || qz.me) && T.finale(P.pl.doc);
      if (D && !hush()) {
        SND.wake();
        SND.crowd(true);
      }
      let last = 0,
        hold = 0;
      const me = P;
      if (D && !slow) D.api.live(true);
      const tick = now => {
        if (dead || (P !== me && (!P || !P.on)) || !P.on) return;
        const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
        last = now;
        if (until && P.t >= until) {
          hold += dt;
          if (hold > (slow ? 1.2 : 0.7)) {
            pause();
            if (after) {
              bar();
              wake();
              return after();
            }
            P.t = until - 1;
            P.pl.at(P.t);
            draw();
            bar();
            wake();
            return;
          }
        } else if (P.t >= n() - 1) {
          hold += dt;
          if (D && fin && hold < T.CEL) {
            P.pl.at(P.t, hold);
            draw();
            raf = requestAnimationFrame(tick);
            return;
          }
          if (qz && !until) {
            pause();
            bar();
            return run();
          }
          if (!loop || cheer || ego) {
            pause();
            bar();
            return wake();
          }
          if (hold > 0.8) {
            P.t = 0;
            hold = 0;
          }
        } else {
          const t0 = P.t;
          P.t = Math.min(
            until || n() - 1,
            P.t +
              (dt * (slow || (until ? 1 : ego && view3 === 'me' ? sp * 0.8 : sp) * (D && !hush() ? D.api.rate(P.pl.doc) : 1))) /
                raw.frames[Math.floor(P.t) + 1].s,
          );
          const q = qz && !until && qz.qs.find(x => !qz.ans[x.id] && x.k >= t0 - 0.001 && x.k <= P.t);
          if (q) {
            P.t = q.k;
            P.pl.at(P.t);
            draw();
            pause();
            bar();
            return ask(q);
          }
          for (const c of cu)
            if ((c.t > t0 || (c.t === 0 && t0 === 0)) && c.t <= P.t) {
              if (D) SND.play(c.k);
              if (c.k === 'goal') goal(c.p);
            }
        }
        P.pl.at(P.t);
        draw();
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      bar();
      wake();
    }
    const frame = d => {
      pause();
      const t = P.t < 0 ? 0 : P.t;
      P.t = Math.max(0, Math.min(n() - 1, d > 0 ? Math.floor(t) + 1 : Math.ceil(t) - 1));
      P.pl.at(P.t);
      bar();
      draw();
    };
    async function go(k, dir) {
      if (k < 0 || k >= list.length || R || Q) return;
      pause();
      if (ego) meStop(true);
      tmp = null;
      base = null;
      i = k;
      aim = null;
      abar();
      panel();
      const me = ++seq;
      raw = doc = P = null;
      bar();
      $('.pt0 small').textContent = tr("yukleniyor");
      let d = null;
      try {
        d = await list[k].load();
      } catch (_) {}
      if (dead || me !== seq) return;
      if (!d) {
        draw();
        bar();
        $('.pt0 small').textContent = tr("bu_tahta_acilamadi");
        return;
      }
      raw = T.cover(d);
      raw.coach = list[k].coach || raw.coach || coach();
      if (qz) raw.quiet = true;
      /* komut yazısı yanıtı ele verir */ doc = fitOrient(raw, W, H);
      if (raw.frames) P = { pl: T.player(doc), t: 0, on: false };
      draw();
      bar();
      if (P) P.pl.at(0);
      const up = on3();
      if (o.ego) {
        o.ego = false;
        panel('me');
      }
      if (qz)
        Promise.resolve(up).then(() =>
          setTimeout(() => {
            if (!dead && me === seq) run();
          }, 700),
        );
      if (dir && cv.animate)
        cv.animate(
          [
            { transform: `translateX(${dir * 12}%)`, opacity: 0.3 },
            { transform: 'none', opacity: 1 },
          ],
          { duration: 180, easing: 'ease-out' },
        );
      ready(raw).then(() => me === seq && draw());
      if (raw.show.photos && o.warm)
        o.warm(raw).then(() => {
          if (me !== seq) return;
          if (D) D.api.set(now3());
          draw();
        });
      wake();
    }
    function wake() {
      el.classList.remove('hid');
      clearTimeout(hideT);
      if (P && P.on && !R) hideT = setTimeout(() => el.classList.add('hid'), 3000);
    }
    function close() {
      if (dead) return;
      dead = true;
      if (R) recStop();
      pause();
      clearTimeout(hideT);
      off3();
      ro.disconnect();
      removeEventListener('keydown', key, true);
      if (lock) lock.release().catch(() => {});
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      el.remove();
      if (o.onClose) o.onClose();
    }
    const act = k => {
      if (k === 'close') return close();
      if (k === 'fx' || k === 'jobs' || k === 'cele' || k === 'me') {
        if (k === 'me') (pause(), bar());
        return panel(k);
      }
      if (k === 'asks') {
        asks = !asks;
        panel();
        return panel('me');
      }
      if (k === 'mex') {
        panel();
        return meStop();
      }
      if (k.startsWith('me:')) return meStart(k.slice(3), asks);
      if (k.startsWith('c:')) return setCele(k.slice(2));
      if (k.startsWith('q:')) return qact(k.slice(2));
      if (k === 'talk') return talk();
      if (k === 'rec') return rec();
      if (k === 'v:play') {
        talk();
        return;
      }
      if (k === 'v:save') {
        const x = tmp;
        panel();
        o.voice
          .save(x.src, x.v)
          .then(v => {
            if (dead) return;
            tmp = null;
            raw = { ...raw, voice: v };
            bar();
            note(tr("anlatim_tahtaya_kaydedildi"));
          })
          .catch(e => {
            if (!dead) note(e.message);
          });
        return;
      }
      if (k.startsWith('x:')) return fxSet(k.slice(2));
      if (k === 'rep') return replay();
      if (k === 'noaim') {
        aim = null;
        return abar();
      }
      if (k === 'share') {
        if (!raw) return;
        pause();
        bar();
        wake();
        const d = T.clone(raw);
        if (P) T.setFrame(d, Math.round(Math.max(0, P.t)));
        return o.share(list[i], d, D ? D.api.pose() : null);
      }
      if (k === 'd3') {
        if (ego) return meStop();
        want3 = !D;
        if (want3) on3();
        else {
          aim = null;
          abar();
          panel();
          off3();
          bar();
          draw();
        }
        return wake();
      }
      if (k.startsWith('k:')) {
        if (k === 'k:me' && (!ego || view3 === 'me')) return act('me');
        view3 = k.slice(2);
        if (ego) D.api.focus(ego.id, view3 !== 'me');
        D.api.view(view3, true);
        bar();
        return wake();
      }
      if (k === 'prev') return go(i - 1, -1);
      if (k === 'next') return go(i + 1, 1);
      if (k === 'fprev') return frame(-1);
      if (k === 'fnext') return frame(1);
      if (k === 'sp') {
        sp = { 0.25: 0.5, 0.5: 1, 1: 2, 2: 0.25 }[sp];
        bar();
        return wake();
      }
      if (k === 'play') {
        if (P.on) {
          pause();
          bar();
          wake();
        } else play();
        return;
      }
      if (k[0] === 'v') {
        pause();
        bar();
        video(raw.yt[+k.slice(1)]);
      }
    };
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-z]');
      if (b && !b.disabled) act(b.dataset.z);
    });
    cv.addEventListener('pointerdown', e => {
      p0 = p0 ? null : [e.clientX, e.clientY];
    });
    cv.addEventListener('pointercancel', () => {
      p0 = null;
    });
    cv.addEventListener('pointerup', e => {
      if (!p0) return;
      if (Q) {
        const r = cv.getBoundingClientRect(),
          w = T.makeView(doc, W, H);
        p0 = null;
        return Q.t === 'spot' ? spot(T.fromV(w, e.clientX - r.left, e.clientY - r.top)) : undefined;
      }
      const dx = e.clientX - p0[0],
        dy = e.clientY - p0[1];
      p0 = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) go(i + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
      else if (Math.hypot(dx, dy) < 12) toggle();
    });
    // Kumanda ve klavye: ok tuşları tahta değiştirir, boşluk oynatır.
    const key = e => {
      if (document.querySelector('.bk')) return;
      const k = { ArrowRight: 'next', PageDown: 'next', ArrowLeft: 'prev', PageUp: 'prev', ' ': 'play', Escape: 'close' }[e.key];
      if (!k || (k === 'close' && !o.onClose) || (k === 'play' && !P) || (Q && k !== 'close')) return;
      e.preventDefault();
      e.stopPropagation();
      act(k);
    };
    addEventListener('keydown', key, true);
    const ro = new ResizeObserver(size);
    ro.observe(el);
    size();
    go(i);
    logo.then(() => {
      if (dead) return;
      if (D && raw) D.api.set(now3());
      draw();
    });
    const fe = document.documentElement;
    if (o.full && fe.requestFullscreen)
      fe.requestFullscreen() /* yalnız sunum değil bütün sayfa: paylaş ve video pencereleri de görünsün */
        .catch(() => {});
    if (navigator.wakeLock)
      navigator.wakeLock
        .request('screen')
        .then(l => {
          dead ? l.release() : (lock = l);
        })
        .catch(() => {});
    return { close, el, d3: () => D && D.api };
  }
  root.bttShow = {
    coach,
    ink,
    sound: SND,
    celeList,
    burst,
    scorer,
    GOL,
    load3,
    logo,
    setLogo,
    show,
    video,
    load,
    get,
    ready,
    fitOrient,
    VOICE,
    setSource: f => {
      source = f;
    },
  };
})(window);
