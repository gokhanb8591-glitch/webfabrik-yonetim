/* WebFabrik Yönetim ekranları: özet, uygulamalar, üyeler, ayarlar. Veri işleri data.js içindedir. */
(function () {
  'use strict';
  const D = window.wfData, root = document.getElementById('app'), VERSION = '0.6.0';
  const $ = (q, el) => (el || document).querySelector(q), $$ = (q, el) => [...(el || document).querySelectorAll(q)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const day = t => new Date(t).toLocaleDateString(WF_LOCALE, { day: 'numeric', month: 'long', year: 'numeric' }), stamp = t => new Date(t).toLocaleString(WF_LOCALE, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const left = t => { const ms = t - Date.now(), d = Math.floor(ms / D.DAY), h = Math.ceil(ms / D.HOUR); return d >= 2 ? tr("gun_kaldi", d) : tr("saat_kaldi", h); };
  const ICONS = {
    home: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z"/>', apps: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 5a3.5 3.5 0 0 1 0 6.5M18 14.5c2.2.7 3.5 2.6 3.5 5.5"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.500v2.5M3 12h2.5M18.500 12H21M5.600 5.600l1.800 1.800M16.600 16.600l1.800 1.800M5.600 18.400l1.800-1.800M16.600 7.400l1.800-1.800"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', eye: '<path d="M2 12s3.600-7 10-7 10 7 10 7-3.600 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>', copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>', cam: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.500" r="3.500"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', sync: '<path d="M20 12a8 8 0 0 1-14.300 4.900M4 12a8 8 0 0 1 14.300-4.900"/><path d="M18.500 3v4.500H14M5.500 21v-4.500H10"/>', back: '<path d="M14 6l-6 6 6 6"/>', next: '<path d="M10 6l6 6-6 6"/>'
  };
  const ic = n => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;
  const STATUS = { licensed: [tr("lisansli"), 'ok'], trial: [tr("denemede"), 'try'], expired: [tr("suresi_doldu"), 'old'], blocked: [tr("engelli"), 'bad'], none: [tr("kayitli"), 'no'] };
  const chip = s => `<span class="st ${STATUS[s][1]}">${STATUS[s][0]}</span>`;
  const LOG = { trial: tr("deneme_basladi"), grant: tr("lisans_acildi"), extend: tr("lisans_uzatildi"), revoke: tr("lisans_iptal_edildi"), block: tr("uye_engellendi"), unblock: tr("engel_kaldirildi") };
  const V = { tab: 'home', q: '', flt: 'all', app: '' };

  // ---------- Ortak ----------
  let toastT;
  function toast(m) { let t = $('.ts'); if (!t) { t = document.createElement('div'); t.className = 'ts'; t.setAttribute('role', 'status'); document.body.append(t); } t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }
  function closeSheet() { wfFoto.close(); const b = $('.bk'); if (b) b.remove(); }
  function sheet(title, html, footer) {
    closeSheet(); const b = document.createElement('div'); b.className = 'bk';
    b.innerHTML = `<div class="sh" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="shh"><h2>${esc(title)}</h2><button type="button" class="ib" data-x aria-label="${tr("kapat")}">${ic('x')}</button></div><div class="shb">${html}</div>${footer ? `<div class="shf">${footer}</div>` : ''}</div>`;
    b.addEventListener('click', e => { if (e.target === b) closeSheet(); }); $('[data-x]', b).onclick = closeSheet; document.body.append(b); return $('.sh', b);
  }
  function confirmBox(title, text, yes, ok) { const s = sheet(title, `<p class="tx">${esc(text)}</p>`, `<button type="button" class="btn g" data-no>${tr("vazgec")}</button><button type="button" class="btn d" data-yes>${esc(yes)}</button>`); $('[data-no]', s).onclick = closeSheet; $('[data-yes]', s).onclick = () => { closeSheet(); ok(); }; }
  const field = (label, key, val, attr) => `<label class="fd"><span>${label}</span><input data-k="${key}" value="${esc(val)}" ${attr || ''}></label>`;
  const read = s => { const o = {}; $$('[data-k]', s).forEach(i => { o[i.dataset.k] = i.value.trim(); }); return o; };

  // ---------- Fotoğraftan doldurma ----------
  const photoBox = () => `<div class="fbx"><button type="button" class="btn" data-foto>${ic('cam')} ${tr("foto_doldur")}</button><p class="nt">${tr("foto_doldur_notu")}</p></div>`;
  /** Formdaki düğmeyi kameraya bağlar. inputs: { alan anahtarı: giriş kutusu }; addRow yalnız ek satırı olan formda verilir. */
  function photoFill(s, kind, inputs, labels, addRow) {
    $('[data-foto]', s).onclick = () => wfFoto.open({ kind, rows: !!addRow, toast, fields: Object.keys(inputs).map(k => ({ k, label: labels[k], secret: k === 'dbPass', cur: inputs[k].value })), done: res => {
      for (const r of res) { if (r.to === 'row') { if (!addRow(r)) { toast(tr("en_fazla_40_satir")); return; } } else { const i = inputs[r.to]; i.value = r.to === 'dbPass' ? r.value : r.value.trim(); if (i.maxLength > 0) i.value = i.value.slice(0, i.maxLength); } }
      toast(tr("forma_yazildi"));
    } });
  }

  // ---------- Yedek ----------
  const NATIVE = () => { const c = window.Capacitor; return c && c.isNativePlatform && c.isNativePlatform() && c.Plugins && c.Plugins.Filesystem && c.Plugins.Share ? c.Plugins : null; };
  /** Şifreli yedek dosyası: telefonda paylaşma penceresi açılır (Drive, e-posta, WhatsApp…); tarayıcıda indirilir. */
  async function backup() {
    const text = await D.exportBackup(); if (!text) return toast(tr("yedeklenecek_kayit_yok")); const d = new Date(), name = `webfabrik-yonetim-yedek-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.wfyedek.json`, P = NATIVE();
    try {
      if (P) { const path = 'yedek/' + name; await P.Filesystem.writeFile({ path, data: text, directory: 'CACHE', encoding: 'utf8', recursive: true }); const { uri } = await P.Filesystem.getUri({ path, directory: 'CACHE' }); try { await P.Share.share({ title: name, files: [uri] }); } catch (e) { if (!/cancel/i.test(String(e && e.message))) throw e; } }
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
      toast(tr("yedek_hazir")); if (!D.locked()) render();
    } catch (_) { toast(tr("yedek_alinamadi")); }
  }
  /** Yedek dosyası seçilir; kayıtların yerine geçer ve yedeğin PIN'i sorulur. */
  function restore() {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'application/json,.json'; i.style.display = 'none'; document.body.append(i);
    i.onchange = async () => { const f = i.files[0]; i.remove(); if (!f) return; try { await D.importBackup(await f.text()); localStorage.removeItem(LOCK_KEY); lockScreen(); $('[data-note]').textContent = tr("yedek_yuklendi_pin_gir"); } catch (_) { toast(tr("yedek_dosyasi_degil")); } };
    i.click();
  }

  // ---------- Kilit ----------
  const LOCK_KEY = 'wf_kilit_bekle';
  /** PIN tuş takımı. done(pin) çağrılır; yanlışsa pad.fail(mesaj). */
  function pinPad(title, note, done, extra) {
    closeSheet(); let pin = '';
    root.innerHTML = `<div class="lk"><img src="img/wf-mark.png" alt="" width="120"><h1>${esc(title)}</h1><p data-note>${esc(note)}</p><div class="dots" role="status" aria-live="polite" data-dots></div><div class="kp2">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-d="${n}">${n}</button>`).join('')}<button type="button" data-bs aria-label="${tr("sil")}">${ic('back')}</button><button type="button" data-d="0">0</button><button type="button" class="go" data-go>${tr("tamam")}</button></div>${extra || ''}</div>`;
    const dots = () => { $('[data-dots]').innerHTML = Array.from({ length: Math.max(4, pin.length) }, (_, i) => `<i class="${i < pin.length ? 'on' : ''}"></i>`).join(''); $('[data-dots]').setAttribute('aria-label', tr("pin_hane_sayisi", pin.length)); };
    const pad = { fail: m => { pin = ''; dots(); $('[data-note]').textContent = m; $('[data-note]').classList.add('er'); }, busy: on => $$('.kp2 button').forEach(b => { b.disabled = on; }) };
    $$('[data-d]').forEach(b => b.onclick = () => { if (pin.length < 8) { pin += b.dataset.d; dots(); } });
    $('[data-bs]').onclick = () => { pin = pin.slice(0, -1); dots(); };
    $('[data-go]').onclick = () => { if (pin.length < 4) return pad.fail(tr("pin_en_az_4")); done(pin, pad); };
    dots(); return pad;
  }
  /** İlk açılışta ya da değiştirirken: PIN iki kez girilir. */
  function pinSetup(after, change) {
    pinPad(change ? tr("yeni_pin") : tr("pin_belirle"), tr("pin_belirle_notu"), first => pinPad(tr("pin_tekrar"), tr("pin_tekrar_notu"), (again, pad) => {
      if (again !== first) return pinSetup(after, change), $('[data-note]').classList.add('er'), $('[data-note]').textContent = tr("pinler_ayni_degil");
      pad.busy(true); D.setPin(first).then(() => { after(); toast(change ? tr("pin_degisti") : tr("pin_kaydedildi")); }, () => pad.fail(tr("pin_kaydedilemedi")));
    }), change ? `<button type="button" class="lnk" data-cancel>${tr("vazgec")}</button>` : `<button type="button" class="lnk" data-restore>${tr("yedekten_yukle")}</button>`);
    const c = $('[data-cancel]'); if (c) c.onclick = after; const rs = $('[data-restore]'); if (rs) rs.onclick = restore;
  }
  function lockScreen() {
    const wait = () => Math.ceil(((+localStorage.getItem(LOCK_KEY) || 0) - Date.now()) / 1000); let fails = 0;
    const pad = pinPad(tr("webfabrik_yonetim"), tr("pin_gir"), (pin, pd) => {
      if (wait() > 0) return pd.fail(tr("cok_deneme_bekle", wait()));
      pd.busy(true); D.unlock(pin).then(ok => { pd.busy(false); if (ok) { localStorage.removeItem(LOCK_KEY); return enterApp(); } if (++fails >= 5) { fails = 0; localStorage.setItem(LOCK_KEY, Date.now() + 30000); return pd.fail(tr("cok_deneme_bekle", 30)); } pd.fail(tr("yanlis_pin")); });
    }, `<button type="button" class="lnk" data-forgot>${tr("pini_unuttum")}</button>`);
    if (wait() > 0) pad.fail(tr("cok_deneme_bekle", wait()));
    $('[data-forgot]').onclick = () => confirmBox(tr("pini_unuttum"), tr("pin_unutma_aciklama"), tr("hepsini_sil"), () => { D.forget(); localStorage.removeItem(LOCK_KEY); start(); });
  }
  const start = () => D.hasPin() ? (D.locked() ? lockScreen() : enterApp()) : pinSetup(enterApp);
  // Uygulama 60 saniyeden uzun arka planda kalırsa yeniden PIN ister.
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => { if (document.hidden) hiddenAt = Date.now(); else if (hiddenAt && Date.now() - hiddenAt > 60000 && !D.locked() && !wfFoto.picking()) D.lock().then(lockScreen); else if (hiddenAt && Date.now() - hiddenAt > 20000 && !D.locked()) refresh(true); });

  // ---------- Sunucu oturumu ----------
  let syncing = false;
  /** Sunucudaki kayıtları çeker ve ekranı yeniler. quiet: bağlantı yoksa uyarı göstermez (üstteki bant yeter). */
  function refresh(quiet) {
    if (syncing || !D.isAdmin()) return; syncing = true;
    D.sync().then(() => { syncing = false; if (!D.locked() && !$('.bk')) render(); if (!quiet) toast(tr("kayitlar_yenilendi")); }, e => { syncing = false; if (D.locked()) return; if (!e.net || !quiet) toast(e.message); if (!$('.bk') || !D.signedIn()) { closeSheet(); render(); } });
  }
  function enterApp() { render(); refresh(true); }
  /** Sunucuya yazan işlemler: olursa after(sonuç), olmazsa sunucunun mesajı gösterilir. Oturum düştüyse giriş ekranına dönülür. */
  const act = (p, after, failed) => p.then(after, e => { toast(e.message); if (failed) failed(); if (!D.signedIn()) { closeSheet(); render(); } });
  function authShell(title, note, inner, submit) {
    closeSheet(); root.innerHTML = `<div class="lk au"><img src="img/wf-mark.png" alt="" width="96"><h1>${esc(title)}</h1><p data-note>${esc(note)}</p><form class="af" novalidate>${inner}</form></div>`;
    const f = $('.af'), fail = m => { const n = $('[data-note]'); n.textContent = m; n.classList.add('er'); }, busy = on => $$('button', f).forEach(b => { b.disabled = on; });
    f.onsubmit = e => { e.preventDefault(); const o = read(f), p = submit(o, fail); if (p) { busy(true); p.then(null, er => { busy(false); fail(er.message); }); } };
    return { f, fail, busy };
  }
  const mailOk = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
  const pass = (label, key, ac) => `<label class="fd"><span>${label}</span><input data-k="${key}" type="password" maxlength="200" autocomplete="${ac}" autocapitalize="none"></label>`;
  const mail = v => field(tr("e_posta"), 'email', v || '', 'type="email" maxlength="190" inputmode="email" autocomplete="username" autocapitalize="none"');
  function authScreen(mode, email) {
    if (mode === 'signup') {
      const a = authShell(tr("uye_ol"), tr("uyelik_notu"), `${field(tr("ad_soyad"), 'name', '', 'maxlength="80" autocomplete="name"')}${mail(email)}${pass(tr("sifre"), 'password', 'new-password')}<button type="submit" class="btn wide">${tr("uye_ol")}</button><button type="button" class="lnk" data-login>${tr("girise_don")}</button>`, (o, fail) => {
        const pw = $('[data-k=password]', a.f).value; if (o.name.length < 2) return fail(tr("uyenin_adini_yaz")); if (!mailOk(o.email)) return fail(tr("e_posta_adresi_gecerli_gorunmuyor")); if (pw.length < 8) return fail(tr("sifre_en_az_8"));
        return D.register(o.name, o.email, pw).then(enterApp);
      }); $('[data-login]', a.f).onclick = () => authScreen('login'); return;
    }
    if (mode === 'forgot') {
      const a = authShell(tr("sifre_sifirla"), tr("sifirlama_notu"), `${mail(email)}<button type="submit" class="btn wide">${tr("kod_gonder")}</button><button type="button" class="lnk" data-login>${tr("girise_don")}</button>`, (o, fail) => { if (!mailOk(o.email)) return fail(tr("e_posta_adresi_gecerli_gorunmuyor")); return D.forgot(o.email).then(() => authScreen('reset', o.email)); });
      $('[data-login]', a.f).onclick = () => authScreen('login'); return;
    }
    if (mode === 'reset') {
      const a = authShell(tr("sifre_sifirla"), tr("sifirlama_kod_notu"), `${field(tr("kodu_gir"), 'code', '', 'inputmode="numeric" maxlength="6" autocomplete="one-time-code"')}${pass(tr("yeni_sifre"), 'password', 'new-password')}<button type="submit" class="btn wide">${tr("sifre_sifirla")}</button><button type="button" class="lnk" data-login>${tr("girise_don")}</button>`, (o, fail) => {
        const pw = $('[data-k=password]', a.f).value; if (o.code.length < 6) return fail(tr("kod_6_hane")); if (pw.length < 8) return fail(tr("sifre_en_az_8"));
        return D.reset(email, o.code, pw).then(() => { authScreen('login', email); toast(tr("sifre_degisti")); });
      }); $('[data-login]', a.f).onclick = () => authScreen('login'); return;
    }
    const a = authShell(tr("yonetici_girisi"), tr("giris_notu"), `${mail(email)}${pass(tr("sifre"), 'password', 'current-password')}<button type="submit" class="btn wide">${tr("giris_yap")}</button><button type="button" class="lnk" data-signup>${tr("hesabim_yok")}</button><button type="button" class="lnk" data-forgot>${tr("sifremi_unuttum")}</button>`, (o, fail) => {
      const pw = $('[data-k=password]', a.f).value; if (!mailOk(o.email)) return fail(tr("e_posta_adresi_gecerli_gorunmuyor")); if (!pw) return fail(tr("sifreni_yaz"));
      return D.login(o.email, pw).then(enterApp);
    });
    $('[data-signup]', a.f).onclick = () => authScreen('signup', read(a.f).email); $('[data-forgot]', a.f).onclick = () => authScreen('forgot', read(a.f).email);
  }
  const signOut = () => D.logout().then(render);
  function verifyScreen() {
    const a = authShell(tr("kodu_gir"), tr("kod_notu", D.user().email), `${field(tr("kodu_gir"), 'code', '', 'inputmode="numeric" maxlength="6" autocomplete="one-time-code"')}<button type="submit" class="btn wide">${tr("dogrula")}</button><button type="button" class="lnk" data-again>${tr("kodu_yeniden_gonder")}</button><button type="button" class="lnk" data-out>${tr("cikis_yap")}</button>`, (o, fail) => { if (o.code.length < 6) return fail(tr("kod_6_hane")); return D.verify(o.code).then(enterApp); });
    $('[data-again]', a.f).onclick = () => { a.busy(true); D.resend().then(() => { a.busy(false); toast(tr("kod_gonderildi")); }, e => { a.busy(false); a.fail(e.message); if (!D.signedIn()) render(); }); }; $('[data-out]', a.f).onclick = signOut;
  }
  function notAdminScreen() {
    const a = authShell(tr("yonetici_degil"), tr("yonetici_degil_notu", D.user().email), `<button type="submit" class="btn wide">${tr("yeniden_dene")}</button><button type="button" class="lnk" data-out>${tr("cikis_yap")}</button>`, () => D.me().then(enterApp));
    $('[data-out]', a.f).onclick = signOut;
  }

  // ---------- Çatı ----------
  function render() {
    if (D.locked()) return start();
    if (!D.signedIn()) return authScreen('login');
    if (!D.user().emailVerified) return verifyScreen();
    if (!D.user().isAdmin) return notAdminScreen();
    const tabs = [['home', tr("ozet"), 'home'], ['apps', tr("uygulamalar"), 'apps'], ['members', tr("uyeler"), 'people'], ['settings', tr("ayarlar"), 'gear']];
    root.innerHTML = `<header class="hd"><img src="img/wf-wordmark.png" alt="${tr("webfabrik")}"><span>${tr("yonetim")}</span><button type="button" class="ib hs" data-sync aria-label="${tr("yenile")}">${ic('sync')}</button></header>\n${D.online() ? '' : `<div class="wn" role="note"><b>${tr("cevrimdisi_baslik")}</b> ${tr("cevrimdisi_not")}</div>`}\n<main class="mn" data-main></main>\n<nav class="tb" aria-label="${tr("bolumler")}">${tabs.map(t => `<button type="button" data-tab="${t[0]}" class="${V.tab === t[0] ? 'on' : ''}" aria-current="${V.tab === t[0] ? 'page' : 'false'}">${ic(t[2])}<span>${t[1]}</span></button>`).join('')}</nav>`;
    $$('[data-tab]').forEach(b => b.onclick = () => { V.tab = b.dataset.tab; render(); }); $('[data-sync]').onclick = () => refresh(false);
    ({ home, apps, members, settings }[V.tab])($('[data-main]'));
  }
  const empty = (text, btn, key) => `<div class="em"><p>${text}</p>${btn ? `<button type="button" class="btn" ${key}>${ic('plus')} ${btn}</button>` : ''}</div>`;

  // ---------- Özet ----------
  function home(el) {
    const db = D.db(), c = D.counts(), soon = D.expiring(7);
    if (!db.apps.length) { el.innerHTML = empty(tr("henuz_uygulama_yok_sunucu"), tr("uygulama_ekle"), 'data-add'); $('[data-add]', el).onclick = () => appForm(); return; }
    const stale = Object.keys(db.infra).length && Date.now() - D.lastBackup() > 7 * D.DAY;
    el.innerHTML = `${stale ? `<button type="button" class="wn bkw" data-bak><b>${D.lastBackup() ? tr("yedek_eski") : tr("hic_yedek_alinmadi")}.</b> ${tr("yedek_hatirlatma")}</button>` : ''}<div class="kp"><div><b>${db.apps.length}</b><span>${tr("uygulama")}</span></div><div><b>${db.members.length}</b><span>${tr("uye")}</span></div><div class="ok"><b>${c.licensed}</b><span>${tr("lisansli")}</span></div><div class="try"><b>${c.trial}</b><span>${tr("denemede")}</span></div><div class="old"><b>${c.expired}</b><span>${tr("suresi_doldu")}</span></div><div class="bad"><b>${c.blocked}</b><span>${tr("engelli")}</span></div></div>\n<h3>${tr("7_gun_icinde_bitecek_lisanslar")}</h3>${soon.length ? soon.map(x => { const m = D.member(x.memberId); return `<button type="button" class="rw" data-m="${m.id}"><span><b>${esc(m.name)}</b><small>${esc(D.app(x.appId).name)} · ${day(x.licEnd)}</small></span><em>${left(x.licEnd)}</em></button>`; }).join('') : `<p class="nt">${tr("yakinda_biten_lisans_yok")}</p>`}\n<h3>${tr("son_hareketler")}</h3>${db.log.length ? db.log.slice(0, 12).map(l => { const m = D.member(l.memberId); return `<div class="lg"><b>${LOG[l.type] || esc(l.label || l.type)}${l.text ? ' · ' + esc(l.text) : ''}</b><small>${esc(l.member || (m && m.name) || tr("silinmis_uye"))}${l.app ? ' · ' + esc(l.app) : ''} · ${stamp(l.at)}</small></div>`; }).join('') : `<p class="nt">${tr("henuz_hareket_yok")}</p>`}`;
    $$('[data-m]', el).forEach(b => b.onclick = () => memberCard(b.dataset.m)); const bk = $('[data-bak]', el); if (bk) bk.onclick = backup;
  }

  // ---------- Uygulamalar ----------
  function apps(el) {
    const db = D.db();
    el.innerHTML = `<div class="tl"><h3>${tr("uygulamalar")}</h3><button type="button" class="btn" data-add>${ic('plus')} ${tr("ekle")}</button></div>${db.apps.length ? db.apps.map(a => { const c = D.counts(a.id), inf = a.infra || {}, n = ['hosting', 'domain', 'dbName', 'dbUser', 'dbPass'].filter(k => inf[k]).length + (inf.rows || []).length; return `<div class="ac" data-card="${a.id}"><div class="ach"><b>${esc(a.name)}</b></div><p>${esc([a.pkg || tr("paket_adi_girilmemis"), inf.domain].filter(Boolean).join(' · '))}<br>${esc(tr("kisa_ad", a.slug))}<br>${tr("lisansli_denemede_suresi_dolmus", c.licensed, c.trial, c.expired)}<br>${n ? tr("altyapi_kayit_sayisi", n) : tr("altyapi_girilmemis")}</p><div class="cx"><button type="button" class="btn" data-inf="${a.id}">${tr("altyapi_bilgileri")}</button><button type="button" class="btn g" data-a="${a.id}">${tr("duzenle")}</button></div></div>`; }).join('') : empty(tr("lisansini_buradan_yonetecegin_uygulamalari_e"))}`;
    $('[data-add]', el).onclick = () => appForm(); $$('[data-a]', el).forEach(b => b.onclick = () => appForm(b.dataset.a)); $$('[data-inf]', el).forEach(b => b.onclick = () => infraForm(b.dataset.inf));
  }
  function appForm(id) {
    const a = id ? D.app(id) : { name: '', pkg: '', playUrl: '', iosUrl: '', trialHours: 24, prices: {} }, p = a.prices || {};
    const s = sheet(id ? tr("uygulamayi_duzenle") : tr("uygulama_ekle"), `${photoBox()}${field(tr("uygulama_adi"), 'name', a.name, 'maxlength="60"')}${field(tr("paket_adi"), 'pkg', a.pkg, `maxlength="120" placeholder="${tr("com_ornek_uygulama")}" autocapitalize="none"`)}${field(tr("play_store_baglantisi"), 'playUrl', a.playUrl, `maxlength="300" inputmode="url" placeholder="${tr("https_play_google_com_store_apps")}" autocapitalize="none"`)}${field(tr("app_store_baglantisi"), 'iosUrl', a.iosUrl, `maxlength="300" inputmode="url" placeholder="${tr("https_apps_apple_com_app")}" autocapitalize="none"`)}${field(tr("ucretsiz_deneme_suresi_saat"), 'trialHours', a.trialHours, 'inputmode="numeric" maxlength="4"')}\n<h3>${tr("lisans_fiyatlari_tl")}</h3><p class="nt">${tr("yalniz_kayit_icindir_magazada_gecerli_fiyati")}</p><div class="pr">${D.PLANS.map(q => `<label class="fd"><span>${q[1]}</span><input data-p="${q[0]}" inputmode="numeric" maxlength="7" value="${esc(p[q[0]] ?? '')}"></label>`).join('')}</div>${id ? `<button type="button" class="btn g wide" data-toinf>${tr("altyapi_bilgileri")}</button><button type="button" class="btn d wide" data-del>${tr("uygulamayi_sil")}</button>` : `<p class="nt">${tr("altyapi_sonra_notu")}</p>`}`, `<button type="button" class="btn g" data-no>${tr("vazgec")}</button><button type="button" class="btn" data-ok>${tr("kaydet")}</button>`);
    $('[data-no]', s).onclick = closeSheet;
    $('[data-ok]', s).onclick = () => { const o = read(s); if (o.name.length < 2) return toast(tr("uygulamanin_adini_yaz")); const h = parseInt(o.trialHours, 10); o.trialHours = h > 0 && h <= 8760 ? h : 24; o.prices = {}; $$('[data-p]', s).forEach(i => { const n = parseInt(i.value, 10); if (n > 0) o.prices[i.dataset.p] = n; }); if (id) o.id = id; const ok = $('[data-ok]', s); ok.disabled = true; act(D.saveApp(o), r => { closeSheet(); render(); toast(tr("uygulama_kaydedildi")); if (!id) infraForm(r.id); }, () => { ok.disabled = false; }); };
    const names = { name: tr("uygulama_adi"), pkg: tr("paket_adi"), playUrl: tr("play_store_baglantisi"), iosUrl: tr("app_store_baglantisi"), trialHours: tr("ucretsiz_deneme_suresi_saat") }, inputs = {}; Object.keys(names).forEach(k => { inputs[k] = $(`[data-k=${k}]`, s); }); D.PLANS.forEach(q => { inputs['p:' + q[0]] = $(`[data-p=${q[0]}]`, s); names['p:' + q[0]] = q[1]; }); photoFill(s, 'app', inputs, names);
    const ti = $('[data-toinf]', s); if (ti) ti.onclick = () => infraForm(id);
    const del = $('[data-del]', s); if (del) del.onclick = () => confirmBox(tr("uygulamayi_sil"), tr("ve_bu_uygulamaya_ait_deneme_ile", a.name), tr("sil"), () => act(D.removeApp(id), () => { render(); toast(tr("uygulama_silindi")); }));
  }
  /** Uygulamanın altyapı bilgileri: hosting, alan adı, veritabanı ve serbest satırlar. Yalnız bu telefonda durur. */
  function infraForm(id) {
    const a = D.app(id), inf = a.infra || {};
    const tools = rm => `<button type="button" class="ib" data-eye aria-label="${tr("goster_ya_da_gizle")}">${ic('eye')}</button><button type="button" class="ib" data-cp aria-label="${tr("kopyala")}">${ic('copy')}</button>${rm ? `<button type="button" class="ib" data-rm aria-label="${tr("satiri_sil")}">${ic('x')}</button>` : ''}`;
    const rowHtml = r => `<div class="ir" data-row><input data-rl maxlength="60" autocomplete="off" aria-label="${tr("satir_basligi")}" placeholder="${tr("satir_basligi_ornek")}" value="${esc(r.label || '')}"><div class="iv"><input data-rv type="${r.secret ? 'password' : 'text'}" maxlength="500" autocomplete="off" autocapitalize="none" aria-label="${tr("satir_degeri")}" placeholder="${tr("satir_degeri")}" value="${esc(r.value || '')}">${tools(true)}</div><label class="ck"><input type="checkbox" data-rs ${r.secret ? 'checked' : ''}><span>${tr("gizli_alan")}</span></label></div>`;
    const s = sheet(tr("altyapi_baslik", a.name), `${photoBox()}<p class="nt">${tr("altyapi_notu")}</p>${[['hosting', tr("hosting_sirketi"), ''], ['domain', tr("alan_adi"), 'inputmode="url" autocapitalize="none" placeholder="ornek.com"'], ['dbName', tr("veritabani_adi"), 'autocapitalize="none"'], ['dbUser', tr("veritabani_kullanici_adi"), 'autocapitalize="none"']].map(f => `<label class="fd"><span>${f[1]}</span><input data-i="${f[0]}" maxlength="200" autocomplete="off" value="${esc(inf[f[0]] || '')}" ${f[2]}></label>`).join('')}<div class="fd"><span id="dbp">${tr("veritabani_sifresi")}</span><div class="iv"><input data-i="dbPass" type="password" maxlength="300" autocomplete="off" autocapitalize="none" aria-labelledby="dbp" value="${esc(inf.dbPass || '')}">${tools(false)}</div></div>
<h3>${tr("ek_satirlar")}</h3><p class="nt">${tr("ek_satirlar_notu")}</p><div data-rows>${(inf.rows || []).map(rowHtml).join('')}</div><button type="button" class="btn g" data-addrow>${ic('plus')} ${tr("satir_ekle")}</button>`, `<button type="button" class="btn g" data-no>${tr("vazgec")}</button><button type="button" class="btn" data-ok>${tr("kaydet")}</button>`);
    const inputs = {}; $$('[data-i]', s).forEach(i => { inputs[i.dataset.i] = i; });
    photoFill(s, 'infra', inputs, { hosting: tr("hosting_sirketi"), domain: tr("alan_adi"), dbName: tr("veritabani_adi"), dbUser: tr("veritabani_kullanici_adi"), dbPass: tr("veritabani_sifresi") }, r => { if ($$('[data-row]', s).length >= 40) return false; $('[data-rows]', s).insertAdjacentHTML('beforeend', rowHtml(r)); return true; });
    // Göster/gizle, kopyala, satır sil: tek dinleyici (sonradan eklenen satırlar için de geçerli)
    $('.shb', s).addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const inp = b.closest('.iv') && $('input', b.closest('.iv'));
      if (b.dataset.eye !== undefined) inp.type = inp.type === 'password' ? 'text' : 'password';
      else if (b.dataset.cp !== undefined) { if (!inp.value) return toast(tr("kopyalanacak_deger_yok")); const done = () => toast(tr("kopyalandi")); if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(inp.value).then(done, () => toast(tr("kopyalanamadi"))); else toast(tr("kopyalanamadi")); }
      else if (b.dataset.rm !== undefined) b.closest('[data-row]').remove();
    });
    $('.shb', s).addEventListener('change', e => { if (e.target.dataset.rs !== undefined) $('[data-rv]', e.target.closest('[data-row]')).type = e.target.checked ? 'password' : 'text'; });
    $('[data-addrow]', s).onclick = () => { if ($$('[data-row]', s).length >= 40) return toast(tr("en_fazla_40_satir")); $('[data-rows]', s).insertAdjacentHTML('beforeend', rowHtml({})); const l = $$('[data-rl]', s); l[l.length - 1].focus(); };
    $('[data-no]', s).onclick = closeSheet;
    $('[data-ok]', s).onclick = () => { const o = { rows: [] }; $$('[data-i]', s).forEach(i => { o[i.dataset.i] = i.dataset.i === 'dbPass' ? i.value : i.value.trim(); }); $$('[data-row]', s).forEach(r => { const label = $('[data-rl]', r).value.trim(), secret = $('[data-rs]', r).checked, value = secret ? $('[data-rv]', r).value : $('[data-rv]', r).value.trim(); if (label || value) o.rows.push({ label, value, secret }); }); D.saveInfra(id, o); closeSheet(); render(); toast(tr("altyapi_kaydedildi")); };
  }

  // ---------- Üyeler ----------
  function best(m) { const rank = { blocked: 5, licensed: 4, trial: 3, expired: 2, none: 1 }, ids = V.app ? [V.app] : D.db().apps.map(a => a.id); let b = m.blocked ? 'blocked' : 'none'; for (const a of ids) { const s = D.status(m.id, a); if (rank[s] > rank[b]) b = s; } return b; }
  function members(el) {
    const db = D.db(), flt = [['all', tr("hepsi")], ['trial', tr("denemede")], ['licensed', tr("lisansli")], ['expired', tr("suresi_doldu")], ['blocked', tr("engelli")]];
    el.innerHTML = `<div class="tl"><h3>${tr("uyeler")}</h3></div><input class="sr" type="search" placeholder="${tr("ad_kulup_sehir_ya_da_e")}" aria-label="${tr("uye_ara")}" value="${esc(V.q)}">\n<div class="cx">${flt.map(f => `<button type="button" class="ch ${V.flt === f[0] ? 'on' : ''}" data-f="${f[0]}" aria-pressed="${V.flt === f[0]}">${f[1]}</button>`).join('')}</div>${db.apps.length > 1 ? `<label class="fd"><span>${tr("uygulama")}</span><select data-app><option value="">${tr("butun_uygulamalar")}</option>${db.apps.map(a => `<option value="${a.id}" ${V.app === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></label>` : ''}<div data-list></div>`;
    const list = () => { const q = V.q.toLocaleLowerCase(WF_LC), rows = db.members.filter(m => (!q || [m.name, m.club, m.city, m.email].join(' ').toLocaleLowerCase(WF_LC).includes(q)) && (V.flt === 'all' || best(m) === V.flt)).sort((a, b) => b.createdAt - a.createdAt); $('[data-list]', el).innerHTML = rows.length ? rows.map(m => `<button type="button" class="rw" data-m="${m.id}"><span><b>${esc(m.name)}</b><small>${esc([m.club, m.city].filter(Boolean).join(' · ') || tr("kulup_girilmemis"))}</small></span>${chip(best(m))}</button>`).join('') : `<p class="nt">${db.members.length ? tr("bu_suzgece_uyan_uye_yok") : tr("henuz_uye_yok_sunucu")}</p>`; $$('[data-m]', el).forEach(b => b.onclick = () => memberCard(b.dataset.m)); };
    $('.sr', el).oninput = e => { V.q = e.target.value; list(); }; $$('[data-f]', el).forEach(b => b.onclick = () => { V.flt = b.dataset.f; render(); }); const sel = $('[data-app]', el); if (sel) sel.onchange = () => { V.app = sel.value; list(); };
    list();
  }
  function memberCard(id) {
    const m = D.member(id), db = D.db(); if (!m) return closeSheet();
    const rows = db.apps.map(a => { const st = D.status(id, a.id), x = D.access(id, a.id), plan = x && x.plan && (D.PLANS.find(q => q[0] === x.plan) || [0, tr("ozel_sure")])[1], src = x && { play: tr("google_play"), appstore: tr("app_store"), manual: tr("elle_acildi") }[x.source];
      const line = st === 'licensed' ? `${[plan, src].filter(Boolean).join(' · ')}<br>${tr("bitis", day(x.licEnd), left(x.licEnd))}` : st === 'trial' ? tr("deneme_bitisi", stamp(x.trialEnd), left(x.trialEnd)) : st === 'expired' ? tr("bitti", day(Math.max(x.licEnd || 0, x.trialEnd || 0))) : st === 'blocked' ? tr("uye_engelli_oldugu_icin_kullanamaz") : tr("bu_uygulamada_deneme_ya_da_lisans");
      return `<div class="ac"><div class="ach"><b>${esc(a.name)}</b>${chip(st)}</div><p>${line}</p><div class="cx"><button type="button" class="btn" data-grant="${a.id}">${st === 'licensed' ? tr("lisansi_uzat") : tr("lisans_ac")}</button>${st === 'licensed' ? `<button type="button" class="btn d" data-revoke="${a.id}">${tr("iptal_et")}</button>` : ''}${st === 'none' || st === 'expired' ? `<button type="button" class="btn g" data-trial="${a.id}">${tr("deneme_baslat")}</button>` : ''}</div></div>`; }).join('');
    const s = sheet(m.name, `<dl class="inf"><dt>${tr("kulup")}</dt><dd>${esc(m.club || tr("girilmemis"))}</dd><dt>${tr("sehir")}</dt><dd>${esc(m.city || tr("girilmemis"))}</dd><dt>${tr("gorevi")}</dt><dd>${esc(m.role || tr("girilmemis"))}</dd><dt>${tr("e_posta")}</dt><dd>${esc(m.email || tr("girilmemis"))}</dd><dt>${tr("telefon")}</dt><dd>${esc(m.phone || tr("girilmemis"))}</dd><dt>${tr("uyelik")}</dt><dd>${day(m.createdAt)}</dd></dl>\n<h3>${tr("uygulamalar")}</h3>${rows || `<p class="nt">${tr("once_bir_uygulama_ekle_lisans_uygulamaya")}</p>`}\n<div class="cx end"><button type="button" class="btn g" data-block>${m.blocked ? tr("engeli_kaldir") : tr("engelle")}</button><button type="button" class="btn d" data-del>${tr("uyeyi_sil")}</button></div>`);
    $$('[data-grant]', s).forEach(b => b.onclick = () => grantForm(id, b.dataset.grant));
    $$('[data-revoke]', s).forEach(b => b.onclick = () => confirmBox(tr("lisansi_iptal_et"), tr("icin_lisansi_hemen_kapanir_suren_ucretsiz", m.name, D.app(b.dataset.revoke).name), tr("iptal_et"), () => act(D.revoke(id, b.dataset.revoke), () => { render(); memberCard(id); toast(tr("lisans_iptal_edildi_2")); })));
    $$('[data-trial]', s).forEach(b => b.onclick = () => { b.disabled = true; act(D.startTrial(id, b.dataset.trial), () => { render(); memberCard(id); toast(tr("deneme_baslatildi")); }, () => { b.disabled = false; }); });
    $('[data-block]', s).onclick = () => { const was = m.blocked; act(D.block(id, !was), () => { render(); memberCard(id); toast(was ? tr("engel_kaldirildi_2") : tr("uye_engellendi_2")); }); };
    $('[data-del]', s).onclick = () => confirmBox(tr("uyeyi_sil"), tr("ve_butun_deneme_ile_lisans_kayitlari", m.name), tr("sil"), () => act(D.removeMember(id), () => { render(); toast(tr("uye_silindi")); }));
  }
  function grantForm(memberId, appId) {
    const m = D.member(memberId), a = D.app(appId), x = D.access(memberId, appId), active = x && x.licEnd > Date.now(); let plan = 'y';
    const s = sheet(active ? tr("lisansi_uzat") : tr("lisans_ac"), `<p class="tx"><b>${esc(m.name)}</b> · ${esc(a.name)}</p>${active ? `<p class="nt">${tr("suren_lisans_tarihinde_bitiyor_sectigin_sure", day(x.licEnd))}</p>` : ''}<h3>${tr("sure")}</h3><div class="cx">${D.PLANS.map(q => `<button type="button" class="ch ${q[0] === plan ? 'on' : ''}" data-pl="${q[0]}" aria-pressed="${q[0] === plan}">${q[1]}</button>`).join('')}<button type="button" class="ch" data-pl="custom" aria-pressed="false">${tr("ozel_tarih")}</button></div><label class="fd" data-cw hidden><span>${tr("bitis_tarihi")}</span><input type="date" data-until min="${new Date(Date.now() + D.DAY).toISOString().slice(0, 10)}"></label>`, `<button type="button" class="btn g" data-no>${tr("vazgec")}</button><button type="button" class="btn" data-ok>${active ? tr("uzat") : tr("lisansi_ac")}</button>`);
    $$('[data-pl]', s).forEach(b => b.onclick = () => { plan = b.dataset.pl; $$('[data-pl]', s).forEach(c => { c.classList.toggle('on', c === b); c.setAttribute('aria-pressed', c === b); }); $('[data-cw]', s).hidden = plan !== 'custom'; });
    $('[data-no]', s).onclick = () => memberCard(memberId);
    $('[data-ok]', s).onclick = () => { let until = null; if (plan === 'custom') { const v = $('[data-until]', s).value; until = v ? new Date(v + 'T23:59:59').getTime() : 0; if (!(until > Date.now())) return toast(tr("ileri_bir_bitis_tarihi_sec")); } const ok = $('[data-ok]', s); ok.disabled = true; act(D.grant(memberId, appId, plan, until), r => { render(); memberCard(memberId); toast(tr("lisans_tarihine_kadar_acik", day(r.licEnd))); }, () => { ok.disabled = false; }); };
  }

  // ---------- Ayarlar ----------
  function settings(el) {
    const db = D.db();
    el.innerHTML = `<h3>${tr("sunucu")}</h3><div class="ac"><div class="ach"><b>webfabrik.com.tr</b><span class="st ${D.online() ? 'ok' : 'old'}">${D.online() ? tr("bagli") : tr("ulasilamiyor")}</span></div><p>${esc(tr("sunucu_karti", D.user().email, db.syncAt ? stamp(db.syncAt) : tr("henuz_yok")))}</p><div class="cx"><button type="button" class="btn" data-sync2>${tr("yenile")}</button><button type="button" class="btn g" data-out>${tr("cikis_yap")}</button></div></div>\n<h3>${tr("bildirimler")}</h3><p class="nt">${tr("bildirim_notu")}</p>\n<h3>${tr("guvenlik")}</h3><p class="nt">${tr("guvenlik_notu")}</p><div class="cx"><button type="button" class="btn g" data-pin>${tr("pini_degistir")}</button><button type="button" class="btn g" data-lock>${tr("simdi_kilitle")}</button></div>
<h3>${tr("yedek")}</h3><div class="ac"><div class="ach"><b>${tr("sifreli_yedek")}</b><span class="st ${D.lastBackup() ? 'ok' : 'try'}">${D.lastBackup() ? tr("son_yedek", day(D.lastBackup())) : tr("hic_yedek_alinmadi")}</span></div><p>${tr("yedek_notu")}</p><div class="cx"><button type="button" class="btn" data-bak>${tr("yedek_al")}</button><button type="button" class="btn g" data-res>${tr("yedekten_yukle")}</button></div></div>\n<h3>${tr("hakkinda")}</h3><div class="ab"><img src="img/wf-mark.png" alt="" width="96"><b>${tr("webfabrik_yonetim")}</b><small>${tr("surum", VERSION)}</small><p>${tr("webfabrik_uygulamalarinin_uyelik_ve_lisans_y")}</p></div>`;
    $('[data-sync2]', el).onclick = () => refresh(false);
    $('[data-out]', el).onclick = () => confirmBox(tr("cikis_yap"), tr("cikis_uyari"), tr("cikis_yap"), () => { V.tab = 'home'; signOut(); });
    $('[data-pin]', el).onclick = () => pinSetup(render, true);
    $('[data-bak]', el).onclick = backup;
    $('[data-res]', el).onclick = () => confirmBox(tr("yedekten_yukle"), tr("yedekten_yukle_uyari"), tr("dosya_sec"), restore);
    $('[data-lock]', el).onclick = () => D.lock().then(lockScreen);
  }

  // Telefonun geri tuşu: açık pencereyi kapatır, yoksa özete döner, özetteyse uygulamadan çıkar.
  window.wfBack = () => { if (wfFoto.isOpen()) { wfFoto.close(); return true; } if ($('.bk')) { closeSheet(); return true; } if (D.locked() || !D.isAdmin()) return false; if (V.tab !== 'home') { V.tab = 'home'; render(); return true; } return false; };
  const cap = window.Capacitor, capApp = cap && cap.Plugins && cap.Plugins.App;
  if (capApp && cap.isNativePlatform && cap.isNativePlatform()) capApp.addListener('backButton', () => { if (!window.wfBack()) capApp.exitApp(); });
  start();
})();
