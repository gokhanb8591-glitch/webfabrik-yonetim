/* Fotoğraftan okunan satırları alanlara dağıtır. Ekran ve kamera burada yok (foto.js); bu dosya yalnız metinle çalışır, tests/oku.test.cjs ile denenir.
 * Girdi: [{ text, x, y, w, h }] (piksel). Çıktı: [{ to, label, value, secret, box }]; to: alan anahtarı, 'row' (ek satır) ya da 'skip' (kullanıcı seçer). */
(function (root) {
  'use strict';
  /** Karşılaştırma için: küçük harf, Türkçe harfler sade, noktalama boşluk. */
  const fold = s => String(s).replace(/[İIı]/g, 'i').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const PASS = '(?:sifre|sifresi|parola|parolasi|password|passwd|pass|pwd)', USER = '(?:kullanici(?: adi| ismi)?|user(?: ?name)?|login)', DB = '(?:veri ?tabani|mysql|mariadb|database|db|vt)';
  const F = s => new RegExp('^(?:' + s + ')$');
  // Sıra önemli: ilk uyan kazanır. [anahtar, kalıp, tek kelimelik değer mi]
  const INFRA = [
    ['dbPass', F(`${DB} (?:${USER} )?${PASS}`), 1], ['dbUser', F(`${DB} ${USER}`), 1], ['dbName', F(`${DB}(?: adi| ismi| name| database)?`), 1],
    ['domain', F('(?:ana )?alan adi|(?:primary |main )?domain(?: adi| name)?|web ?sitesi|web site|website|site(?: adresi| adi)?'), 1],
    ['hosting', F('hosting(?: sirketi| firmasi| adi| saglayici| saglayicisi| provider)?|barindirma(?: sirketi| firmasi)?|(?:sunucu|host) (?:sirketi|firmasi)|firma(?: adi)?'), 0],
  ];
  const APP = [
    ['name', F('uygulama(?: adi| ismi)?|app(?: name)?'), 0], ['pkg', F('paket(?: adi| ismi)?|package(?: name)?|application id|app id|bundle id'), 1],
    ['playUrl', F('(?:google )?play(?: store)?(?: baglantisi| linki| adresi| link| url)?'), 1], ['iosUrl', F('app ?store(?: baglantisi| linki| adresi| link| url)?'), 1],
    ['trialHours', F('(?:ucretsiz )?deneme(?: suresi)?(?: saat)?|trial(?: hours)?'), 0],
    ['p:w', F('haftalik(?: fiyat| lisans)?|weekly'), 0], ['p:q', F('(?:3|uc) aylik(?: fiyat| lisans)?'), 0], ['p:h', F('(?:6|alti) aylik(?: fiyat| lisans)?'), 0], ['p:m', F('(?:1 )?aylik(?: fiyat| lisans)?|monthly'), 0], ['p:y', F('(?:1 )?yillik(?: fiyat| lisans)?|yearly|annual'), 0],
  ];
  // Kendi alanı olmayan ama başlık olduğu bilinenler: ek satır olur.
  const GEN = F(`(?:(?:ftp|sftp|ssh|smtp|imap|pop3|e ?posta|e ?mail|mail|c ?panel|panel|plesk|directadmin|wordpress|wp|admin|yonetici|yonetim|hosting|sunucu|server|musteri|hesap|api|wifi) )?(?:${USER}|${PASS}|adresi?|address|host(?: ?name)?|sunucu(?:su)?|server|port(?:u)?|url|link|giris(?: adresi)?|no|numarasi|anahtari?|key|secret|token|ip(?: adresi| address)?)|e ?posta|e ?mail|c ?panel|name ?server ?[0-9]?|ns ?[0-9]|pin(?: kodu)?|not|notlar|telefon`);
  const SECRET = /(^| )(sifre|sifresi|parola|parolasi|password|passwd|pass|pwd|key|anahtar|anahtari|secret|token|pin|pin kodu)$/;
  const isUser = f => new RegExp(`^${USER}$`).test(f), isPass = f => new RegExp(`^${PASS}$`).test(f);
  /** Bölüm başlığı: altındaki yalın "Kullanıcı adı" ve "Şifre" satırlarının neye ait olduğunu söyler. */
  const SECT = [['db', /veri ?tabani|mysql|mariadb|database/], ['FTP', /(^| )s?ftp( |$)/], ['Panel', /(^| )(c ?panel|panel|plesk|directadmin)( |$)/], ['E-posta', /smtp|e ?posta|e ?mail/], ['WordPress', /wordpress/]];
  const section = f => { const s = SECT.find(x => x[1].test(f)); return s ? s[0] : null; };

  const HEAD = /(^| )(bilgileri|bilgisi|hesabi|hesaplari|ayarlari|detaylari|account|details|settings|info|information|credentials)$/;

  const known = (f, defs) => defs.find(d => d[1].test(f)) || (GEN.test(f) ? ['row', GEN, /(^| )(not|notlar)$/.test(f) ? 0 : 1] : null);
  const unquote = s => { const m = /^(["'“”‘’`])(.*)(["'“”‘’`])$/.exec(s); return m ? m[2] : s; };
  /** Satırı başlık ve değer diye böler. Değer yoksa value ''. Başlık yoksa null. */
  function split(text, defs) {
    const t = text.trim();
    let m = /define\s*\(\s*["'“”‘’]([^"'“”‘’]+)["'“”‘’]\s*,\s*["'“”‘’](.*)["'“”‘’]\s*\)\s*;?$/i.exec(t); if (m) return { label: m[1], value: m[2], def: known(fold(m[1]), defs) };
    m = /^["'$]?([\w ]+?)["']?\s*=>?\s*["'“”‘’](.*)["'“”‘’]\s*[;,]?$/.exec(t); if (m) return { label: m[1], value: m[2], def: known(fold(m[1]), defs) };
    m = /^(.{1,60}?)\s*(?:[:=：]|\s[-–—>→]+\s)\s*(.*)$/.exec(t);
    if (m && !/^["'(]*(https?|ftp)$/i.test(m[1]) && fold(m[1])) return { label: m[1].replace(/^[\s•·*\-–—\d.)]+(?=\p{L})/u, '').trim(), value: unquote(m[2].trim()), def: known(fold(m[1].replace(/^[\s•·*\-–—]+/, '')), defs), sep: true };
    const w = t.split(/\s+/);
    for (let n = Math.min(w.length, 5); n > 0; n--) { const label = w.slice(0, n).join(' '), def = known(fold(label), defs); if (!def) continue; const rest = w.slice(n); if (!rest.length) return { label, value: '', def }; if (!def[2] || rest.length === 1) return { label, value: unquote(rest.join(' ')), def }; return null; }
    return null;
  }
  const HOST = /^(?:https?:\/\/)?(?:www\.)?((?:[a-z0-9çğıöşü](?:[a-z0-9çğıöşü-]*[a-z0-9çğıöşü])?\.)+[a-z]{2,})(?:\/\S*)?$/i, PKG = /^(?:com|net|org|app|io|tr)(?:\.[a-z][a-z0-9_]*){2,}$/i;
  const number = v => { const m = /\d[\d.,]*/.exec(v); return m ? m[0].replace(/[.,]\d{1,2}$/, '').replace(/\D/g, '') : ''; };
  /** Okuyucu olmayan boşluk koyabilir, klavyede bulunmayan benzer işaret yazabilir: boşluk taşımayan alanlarda düzeltilir. */
  function clean(to, v, secret) {
    v = v.trim(); if (to === 'name' || to === 'hosting') return v; if (to !== 'skip' && (to !== 'row' || secret)) v = v.replace(/×/g, 'x').replace(/[–—]/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'"); const tight = v.replace(/\s+/g, '');
    if (to === 'dbName' || to === 'dbUser') return v.replace(/\s*_\s*/g, '_').replace(/\s+/g, '_'); // okuyucu alt çizgiyi boşluk sanır
    if (to === 'domain') { const m = HOST.exec(tight); return (m ? m[1] : tight).toLowerCase(); }
    if (to === 'trialHours') { const n = number(v); return n && /g[uü]n|day/i.test(v) ? String(n * 24) : n; }
    if (to.slice(0, 2) === 'p:') return number(v);
    return (to === 'row' && !secret) || to === 'skip' ? v : tight;
  }
  function parse(input, kind) {
    const app = kind === 'app', defs = app ? APP : INFRA;
    const L = input.filter(l => l.text && l.text.trim()).map(l => ({ ...l, text: l.text.trim(), cy: l.y + l.h / 2 })).sort((a, b) => Math.abs(a.cy - b.cy) < Math.min(a.h, b.h) * 0.5 ? a.x - b.x : a.cy - b.cy);
    L.forEach(l => { l.head = HEAD.test(fold(l.text)) && l.text.split(/\s+/).length <= 5; l.s = l.head ? null : split(l.text, defs); }); const free = l => !l.used && !l.head && !(l.s && (l.s.def || (l.s.sep && l.s.value)));
    const box = (...ls) => { const x = Math.min(...ls.map(l => l.x)), y = Math.min(...ls.map(l => l.y)); return { x, y, w: Math.max(...ls.map(l => l.x + l.w)) - x, h: Math.max(...ls.map(l => l.y + l.h)) - y }; };
    // Değeri yanında ya da altında duran başlıklar (panel ekranları, tablolar)
    const right = l => L.filter(o => o !== l && free(o) && o.x >= l.x + l.w * 0.8 && Math.abs(o.cy - l.cy) < Math.max(o.h, l.h) * 0.6).sort((a, b) => a.x - b.x)[0];
    const below = l => L.filter(o => o !== l && free(o) && o.y > l.cy && o.y - (l.y + l.h) < Math.max(o.h, l.h) * 1.5 && o.x < l.x + l.w && o.x + o.w > l.x).sort((a, b) => a.y - b.y)[0];
    const wants = L.filter(l => l.s && !l.s.value && (l.s.def || l.s.sep));
    const take = (l, v) => { if (v) { v.used = true; l.s.value = unquote(v.text); l.src = [l, v]; } };
    wants.forEach(l => take(l, right(l)));
    wants.forEach(l => { if (!l.s.value) take(l, below(l)); });
    const out = [], has = k => out.some(o => o.to === k), hasDb = L.some(l => l.s && l.s.def && l.s.def[0] === 'dbName' && l.s.value);
    let sect = null;
    for (const l of L) {
      if (l.used) continue; const s = l.s, f = fold(s ? s.label : l.text);
      if (l.head || (s && !s.value)) { sect = section(f) || (l.head ? null : sect); continue; } // bölüm başlığı ya da değeri bulunamayan başlık
      let to = 'skip', label = '', value = l.text, secret = false;
      if (s && s.value) {
        value = s.value; label = s.label; to = s.def ? s.def[0] : app ? 'skip' : 'row'; secret = SECRET.test(f);
        if (!app && (isUser(f) || isPass(f))) { const sc = sect || (hasDb ? 'db' : null); if (sc === 'db') to = isUser(f) ? 'dbUser' : 'dbPass'; else if (sc) label = sc + ' ' + label.toLocaleLowerCase('tr'); }
        else if (!app && to.slice(0, 2) === 'db') sect = 'db'; else if (!app && section(f) && to === 'row') sect = section(f);
        if (to === 'domain' && !HOST.test(value.replace(/\s/g, ''))) to = 'row';
        if (app && to === 'row') to = 'skip';
      } else {
        const t = value.replace(/\s/g, '');
        if (app) { if (/play\.google\.com/i.test(t)) to = 'playUrl'; else if (/apps\.apple\.com/i.test(t)) to = 'iosUrl'; else if (PKG.test(t)) to = 'pkg'; }
        else if (HOST.test(t) && !/^(ns|ftp|mail|smtp)\d*\./i.test(t) && t.length > 5) to = 'domain';
      }
      if (to === 'dbPass') secret = true;
      if (to !== 'row' && to !== 'skip' && has(to)) { label = label || l.text; to = app ? 'skip' : s ? 'row' : 'skip'; }
      const raw = value.trim().split(/\s+/), gap = raw.length > 1 ? raw : null; // boşluk görünen yerler: orada alt çizgi olabilir
      value = clean(to, value, secret); if (!value) continue;
      out.push({ to, label, value, secret, gap, box: box(...(l.src || [l])) });
    }
    if (app && !has('pkg')) { const u = out.find(o => o.to === 'playUrl'), m = u && /[?&]id=([\w.]+)/.exec(u.value); if (m) out.push({ to: 'pkg', label: '', value: m[1], secret: false, box: u.box }); }
    return out;
  }
  root.wfOku = { parse, fold, clean, SECRET };
})(typeof window !== 'undefined' ? window : globalThis);
