/* Fotoğraftan bilgi girişi: uygulamanın içindeki kamera (ya da seçilen resim) → telefonun içinde yazı okuma → kontrol ekranı → form.
 * Fotoğraf yalnız bellekte durur; dosyaya yazılmaz, bir yere gönderilmez, pencere kapanınca bırakılır. */
(function () {
  'use strict';
  const O = window.wfOku, MAX = 2600, $ = (q, el) => el.querySelector(q), $$ = (q, el) => [...el.querySelectorAll(q)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const X = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  let box = null, stream = null, opt = null, run = 0, picking = 0;
  const reader = () => { const c = window.Capacitor; return c && c.Plugins && c.Plugins.YaziOku; };
  const stop = () => { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; };
  function close() { run++; picking = 0; stop(); if (box) { $$('canvas', box).forEach(c => { c.width = c.height = 0; }); box.remove(); } box = null; opt = null; }
  function shell(title, body, foot, cls) {
    stop(); run++; if (!box) { box = document.createElement('div'); document.body.append(box); }
    box.className = 'fo ' + (cls || ''); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', title);
    box.innerHTML = `<div class="foh"><h2>${esc(title)}</h2><button type="button" class="ib" data-fx aria-label="${tr("kapat")}">${X}</button></div>${body}<div class="fof">${foot}</div>`;
    $('[data-fx]', box).onclick = close;
  }

  // ---------- Kamera ----------
  async function camera(note) {
    shell(tr("foto_cek"), `<div class="fov"><video playsinline muted autoplay></video><p data-fn role="status">${esc(note || tr("foto_cek_notu"))}</p></div>`, `<button type="button" class="btn g" data-pick>${tr("foto_sec")}</button><button type="button" class="shut" data-shot disabled aria-label="${tr("foto_cek")}"></button><button type="button" class="btn g" data-torch hidden aria-pressed="false">${tr("isik")}</button><span data-sp></span>`, 'dark');
    const id = run, b = box, v = $('video', b), say = m => { $('[data-fn]', b).textContent = m; };
    $('[data-pick]', b).onclick = pick;
    let s; try { s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 2560 }, height: { ideal: 1440 } } }); }
    catch (e) { if (id === run) say(e && e.name === 'NotAllowedError' ? tr("kamera_izni_yok") : tr("kamera_acilamadi")); return; }
    if (id !== run) return s.getTracks().forEach(t => t.stop()); // bu arada kapatıldı
    stream = s; v.srcObject = s; const t = s.getVideoTracks()[0], cap = t.getCapabilities ? t.getCapabilities() : {};
    if ((cap.focusMode || []).includes('continuous')) t.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
    if (cap.torch) { const l = $('[data-torch]', b); l.hidden = false; $('[data-sp]', b).hidden = true; l.onclick = () => { const on = l.getAttribute('aria-pressed') !== 'true'; t.applyConstraints({ advanced: [{ torch: on }] }).then(() => l.setAttribute('aria-pressed', on), () => {}); }; }
    const shot = $('[data-shot]', b), ready = () => { if (v.videoWidth) shot.disabled = false; }; v.onloadeddata = ready; ready();
    shot.onclick = () => { const c = draw(v, v.videoWidth, v.videoHeight, 0); work(c); };
  }
  function pick() {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.style.display = 'none'; document.body.append(i); picking = Date.now();
    i.oncancel = () => { picking = 0; i.remove(); };
    i.onchange = async () => { picking = 0; const f = i.files[0]; i.remove(); if (!f || !box) return; const id = run; try { const m = await createImageBitmap(f); if (id !== run) return m.close(); const c = draw(m, m.width, m.height, 0); m.close(); work(c); } catch (_) { if (id === run) camera(tr("resim_acilamadi")); } };
    i.click();
  }
  /** Kaynağı en çok MAX piksele küçültüp deg derece döndürerek yeni bir tuvale çizer. */
  function draw(src, w, h, deg) {
    const k = Math.min(1, MAX / Math.max(w, h)), a = deg * Math.PI / 180, sw = w * k, sh = h * k, c = document.createElement('canvas');
    c.width = Math.round(Math.abs(sw * Math.cos(a)) + Math.abs(sh * Math.sin(a))); c.height = Math.round(Math.abs(sw * Math.sin(a)) + Math.abs(sh * Math.cos(a)));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.translate(c.width / 2, c.height / 2); g.rotate(a); g.drawImage(src, -sw / 2, -sh / 2, sw, sh); return c;
  }

  // ---------- Okuma ----------
  const ocr = async c => ((await reader().oku({ data: c.toDataURL('image/jpeg', 0.92).split(',')[1] })) || {}).lines || [];
  /** Yazının eğimi: uzun satırlar daha çok sayılır. */
  function tilt(lines) { const l = lines.filter(x => x.text.length > 2).sort((a, b) => (a.angle || 0) - (b.angle || 0)); let n = l.reduce((s, x) => s + x.text.length, 0) / 2; for (const x of l) { n -= x.text.length; if (n <= 0) return x.angle || 0; } return 0; }
  async function work(c) {
    shell(tr("okunuyor"), `<div class="fow"><i class="spin"></i><p role="status">${tr("okunuyor_notu")}</p></div>`, ''); const id = run;
    try {
      if (!reader()) throw new Error('yok');
      await new Promise(r => setTimeout(r, 30)); let lines = await ocr(c); const a = tilt(lines);
      if (Math.abs(a) > 2) { const d = draw(c, c.width, c.height, -a), again = await ocr(d); if (again.length) { c.width = 0; c = d; lines = again; } }
      if (id !== run) { c.width = 0; return; }
      const items = O.parse(lines, opt.kind); if (!items.length) { c.width = 0; return camera(tr("yazi_bulunamadi")); }
      review(c, items);
    } catch (_) { c.width = 0; if (id === run) camera(tr(reader() ? "yazi_okunamadi" : "okuma_yalniz_telefonda")); }
  }

  // ---------- Kontrol ----------
  /** Şifre harf harf: rakam, büyük ve küçük harf ayrı renkte; kolay karışanların altı çizili. */
  const chars = v => [...v].map(c => { const k = /\d/.test(c) ? 'd' : /\p{Lu}/u.test(c) ? 'u' : /\p{Ll}/u.test(c) ? 'l' : 's'; return `<i class="${k}${/[0OoQ1lIi|!5S8B2Z6G9gqıİ.,'`;:]/.test(c) ? ' q' : ''}"><b>${c === ' ' ? '␣' : esc(c)}</b><small>${{ d: tr("rakam"), u: tr("buyuk"), l: tr("kucuk"), s: tr("isaret") }[k]}</small></i>`; }).join('');
  function review(c, items) {
    const F = opt.fields, dest = it => `<select data-to aria-label="${tr("nereye")}">${F.map(f => `<option value="${f.k}" ${it.to === f.k ? 'selected' : ''}>${esc(f.label)}</option>`).join('')}${opt.rows ? `<option value="row" ${it.to === 'row' ? 'selected' : ''}>${tr("ek_satir")}</option>` : ''}<option value="skip" ${it.to === 'skip' ? 'selected' : ''}>${tr("kullanma")}</option></select>`;
    const card = (it, i) => `<div class="foi" data-it="${i}"><canvas aria-hidden="true"></canvas>${dest(it)}<input data-il maxlength="60" autocomplete="off" aria-label="${tr("satir_basligi")}" placeholder="${tr("satir_basligi")}" value="${esc(it.label)}"><input data-iv maxlength="500" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" aria-label="${tr("satir_degeri")}" value="${esc(it.value)}"><div class="foc" data-ch></div><p class="nt" data-gap hidden>${it.gap ? esc(tr("alt_cizgi_olabilir", it.gap.join(' ▯ '))) : ''}</p><p class="nt" data-old hidden></p></div>`;
    const idx = items.map((it, i) => [it, i]), sure = idx.filter(x => x[0].to !== 'skip'), rest = idx.filter(x => x[0].to === 'skip');
    shell(tr("okunani_kontrol_et"), `<div class="fob"><p class="nt">${tr("kontrol_notu")}</p>${sure.map(x => card(...x)).join('') || `<p class="nt">${tr("alan_bulunamadi")}</p>`}${rest.length ? `<details ${sure.length ? '' : 'open'}><summary>${tr("diger_yazilar", rest.length)}</summary><p class="nt">${tr("diger_yazilar_notu")}</p>${rest.map(x => card(...x)).join('')}</details>` : ''}</div>`, `<button type="button" class="btn g" data-again>${tr("yeniden_cek")}</button><button type="button" class="btn" data-use>${tr("forma_yaz")}</button>`);
    const b = box;
    $$('[data-it]', b).forEach(el => {
      const it = items[+el.dataset.it], cv = $('canvas', el), p = it.box.h * 0.35, x = Math.max(0, it.box.x - p), y = Math.max(0, it.box.y - p), w = Math.min(c.width - x, it.box.w + 2 * p), h = Math.min(c.height - y, it.box.h + 2 * p);
      cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h)); cv.getContext('2d').drawImage(c, x, y, w, h, 0, 0, cv.width, cv.height);
      const sel = $('[data-to]', el), lab = $('[data-il]', el), val = $('[data-iv]', el), old = $('[data-old]', el);
      const show = () => { const to = sel.value, f = F.find(q => q.k === to); it.to = to; it.secret = f ? !!f.secret : to === 'row' && O.SECRET.test(O.fold(lab.value)); lab.hidden = to !== 'row'; $('[data-gap]', el).hidden = !(it.gap && (it.secret || to === 'dbName' || to === 'dbUser')); $('[data-ch]', el).innerHTML = it.secret ? chars(val.value) : ''; old.hidden = !(f && f.cur && f.cur !== val.value); if (!old.hidden) old.textContent = f.secret ? tr("formda_sifre_var") : tr("formda_var", f.cur); };
      sel.onchange = () => { if (sel.value !== 'skip' && sel.value !== 'row') val.value = O.clean(sel.value, val.value, sel.value === 'dbPass'); show(); }; lab.oninput = val.oninput = show; show();
    });
    c.width = c.height = 0; // fotoğrafın kendisi bırakılır; yalnız küçük satır görüntüleri kalır
    $('[data-again]', b).onclick = () => camera();
    $('[data-use]', b).onclick = () => {
      const res = $$('[data-it]', b).map(el => ({ to: $('[data-to]', el).value, label: $('[data-il]', el).value.trim(), value: $('[data-iv]', el).value, secret: items[+el.dataset.it].secret })).filter(r => r.to !== 'skip' && r.value.trim());
      if (!res.length) return opt.toast(tr("aktarilacak_yok")); const twice = res.find((r, i) => r.to !== 'row' && res.findIndex(q => q.to === r.to) !== i);
      if (twice) return opt.toast(tr("ayni_alan_iki_kez", F.find(f => f.k === twice.to).label)); const o = opt; close(); o.done(res);
    };
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && stream && !picking) { stop(); run++; } else if (!document.hidden && box && $('video', box) && !stream && !picking) camera(); });
  /** o: { kind: 'infra' | 'app', fields: [{ k, label, secret, cur }], rows, toast, done(sonuçlar) } */
  window.wfFoto = { open: o => { close(); opt = o; camera(); }, close, isOpen: () => !!box, picking: () => picking && Date.now() - picking < 300000 };
})();
