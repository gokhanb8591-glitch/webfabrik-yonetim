/* Panelin ortak parçaları: güvenli HTML, sunucu isteği, pencereler, tablo, sayfa ve çubuk grafik.
 * Ekrana yazılan her değer h`` içinde kaçırılır; ham HTML yalnız yine h`` ile üretilmiş parçalardan gelir. */
/** Ekranların paylaştığı durum. ben: /admin/me yanıtı, S: site şeması ve içeriği, kirli: kaydedilmemiş değişiklik var, uyg: her ekranda geçerli uygulama süzgeci (boşsa hepsi), test: test hesapları görünür mü, sakli: listelerin arama, sekme ve kaydırma yeri (sakla2), geri: üye ayrıntısından dönülecek liste. */
export const st = { ben: null, S: null, kirli: false, eskiYol: '', giris: null, yonlen: null, sayac: null, uyg: '', test: false, apps: [], sakli: {}, geri: null };
export const yetkim = (...y) => !!st.ben && (st.ben.super || y.some(k => st.ben.perms.includes(k)));
export const app = document.getElementById('app'), $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
export class Ham { constructor(s) { this.s = s; } toString() { return this.s; } }
export const kac = v => v instanceof Ham ? v.s : Array.isArray(v) ? v.map(kac).join('') : v == null || v === false || v === true ? '' : String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const h = (p, ...v) => new Ham(p.reduce((a, s, i) => a + kac(v[i - 1]) + s));
export const yaz = (el, i) => { el.innerHTML = kac(i); return el; };
export const IK = {
  ozet: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', site: 'M3 5h18v14H3zM3 9h18M9 9v10', mesaj: 'M4 5h16v11H9l-5 4z', uye: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-4 3-6 6-6s6 2 6 6M16 4.500a3.5 3.5 0 0 1 0 6M18 14.500c2 .7 3 2.5 3 5.5', uyg: 'M7 3h10v18H7zM11 18h2', lis: 'M4 6h16v12H4zM8 11h5M8 14h3M16 14h.01', para: 'M12 3v18M16.5 7.500C16 6 14 5.5 12 5.500c-2.5 0-4.5 1-4.5 3.2 0 4.3 9.2 2.2 9.2 6.6 0 2.2-2.2 3.2-4.7 3.2-2.3 0-4.3-.8-4.8-2.5', kasa: 'M6 11h12v9H6zM8.5 11V7.500a3.5 3.5 0 0 1 7 0V11M12 14.500v2', kayit: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h4', yon: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4', sis: 'M4 5h16v6H4zM4 13h16v6H4zM8 8h.01M8 16h.01', ben: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.5-6 8-6s8 2 8 6', menu: 'M4 7h16M4 12h16M4 17h16', kop: 'M9 9h11v11H9zM5 15H4V4h11v1', in: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  dunya: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', vt: 'M4 6c0-4 16-4 16 0s-16 4-16 0v12c0 4 16 4 16 0V6M4 12c0 4 16 4 16 0', posta: 'M3 5h18v14H3zM3 6l9 7 9-7', klasor: 'M3 6h6l2 2h10v11H3z', anahtar: 'M8 19a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM11 12l9-9M16 7l3 3', tasi: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4',
  cik: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9', ok: 'M9 6l6 6-6 6', geri: 'M15 6l-6 6 6 6', ust: 'M6 14l6-6 6 6', alt: 'M6 10l6 6 6-6', sil: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', kalem: 'M4 20l1-4L16 5l3 3L8 19z', arti: 'M12 5v14M5 12h14', foto: 'M4 7h4l2-2h4l2 2h4v12H4zM12 16a3.2 3.2 0 1 0 0-6.5 3.2 3.2 0 0 0 0 6.500z', wp: 'M4 20l1.3-4A8 8 0 1 1 8.3 18.800zM9 9c0 3 3 6 6 6l1-1.8-2-1-1 1c-1-.5-1.7-1.2-2.2-2.200l1-1-1-2z', goz: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', saat: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2', x: 'M6 6l12 12M18 6L6 18', dis: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6', ara: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.500L21 21', yenile: 'M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5'
};
export const ik = n => new Ham(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${IK[n]}"/></svg>`);
export const gun = t => new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }), an = t => new Date(t).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
export const kalan = t => { const s = (t - Date.now()) / 36e5; return s <= 0 ? 'bitti' : s < 48 ? `${Math.ceil(s)} saat kaldı` : `${Math.floor(s / 24)} gün kaldı`; };
export const tl = n => Number(n).toLocaleString('tr-TR') + ' TL', kucult = s => String(s).toLocaleLowerCase('tr');
export const PLAN = { w: 'Haftalık', m: 'Aylık', q: '3 aylık', h: '6 aylık', y: 'Yıllık' }, DURUM = { licensed: ['Lisanslı', 'iyi'], trial: ['Denemede', 'sari'], expired: ['Süresi bitti', 'gri'], blocked: ['Engelli', 'kotu'], none: ['Kullanmamış', 'gri'] };
export const rozet = d => h`<span class="rz ${DURUM[d][1]}">${DURUM[d][0]}</span>`;

// ---------- Sunucu ----------
const DEPO = 'wf-panel', oku = () => { try { return localStorage.getItem(DEPO) || sessionStorage.getItem(DEPO); } catch { return null; } };
let belirtec = oku();
export const belirtecVar = () => !!belirtec;
export const sakla = (b, kalici) => { belirtec = b; try { localStorage.removeItem(DEPO); sessionStorage.removeItem(DEPO); if (b) (kalici ? localStorage : sessionStorage).setItem(DEPO, b); } catch { /* gizli pencere: oturum yalnız bu sayfada kalır */ } };
export async function api(yontem, yol, govde, ham) {
  let r, j;
  try { r = await fetch('/api/v1' + yol, { method: yontem, headers: { ...(ham ? {} : { 'Content-Type': 'application/json' }), ...(belirtec ? { Authorization: 'Bearer ' + belirtec, 'X-WF-Token': belirtec } : {}) }, body: ham || (govde ? JSON.stringify(govde) : undefined) }); j = await r.json(); }
  catch { throw new Error('Sunucuya ulaşılamadı. İnternetini kontrol edip yeniden dene.'); }
  if (!j.ok) { const e = new Error(j.hata?.mesaj || 'Bir sorun oluştu.'); if (r.status === 401 && belirtec && !yol.startsWith('/auth/login')) { sakla(null); st.kirli = false; st.giris(e.message); e.sessiz = true; } throw e; }
  return j;
}

// ---------- Pencere ve bildirim ----------
let bz; export const bildir = (m, kotu) => { let b = $('.bildir'); if (!b) { b = document.createElement('div'); b.className = 'bildir'; b.setAttribute('role', 'status'); document.body.append(b); } if (b.showPopover) { b.popover = 'manual'; try { b.hidePopover(); } catch { /* kapalıydı */ } b.showPopover(); } b.textContent = m; b.classList.toggle('kotu', !!kotu); b.classList.add('ac'); clearTimeout(bz); bz = setTimeout(() => b.classList.remove('ac'), kotu ? 6000 : 3000); };
export const hata = e => { if (!e.sessiz) bildir(e.message, true); };
/** Düğmeye basılınca çalışan iş: bitene kadar düğme kapalı kalır, hata ekranda yazar. */
export const is = (el, f) => { el.onclick = async e => { e.preventDefault(); if (el.disabled) return; el.disabled = true; try { await f(e); } catch (x) { hata(x); } finally { el.disabled = false; } }; };
export function pencere(baslik, icerik, alt) {
  const d = document.createElement('dialog'); d.className = 'pn'; d.setAttribute('aria-label', baslik);
  yaz(d, h`<div class="pb"><h2>${baslik}</h2><button type="button" class="ib" data-kapat aria-label="Kapat">${ik('x')}</button></div><div class="pi">${icerik}</div>${alt ? h`<div class="pa">${alt}</div>` : ''}`);
  document.body.append(d); d.addEventListener('close', () => d.remove()); d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-kapat]')) d.close(); }); d.showModal(); return d;
}
export const sor = (baslik, metin, evet, tehlike = true) => new Promise(c => { const d = pencere(baslik, h`<p>${metin}</p>`, h`<button type="button" class="dg" data-kapat>Vazgeç</button><button type="button" class="dg ${tehlike ? 'sil' : 'ana'}" data-evet>${evet}</button>`); let r = false; $('[data-evet]', d).onclick = () => { r = true; d.close(); }; d.addEventListener('close', () => c(r)); });


// ---------- Tablo, sayfa, grafik ----------
export const waNo = t => { let n = t.replace(/\D/g, ''); if (n.startsWith('00')) n = n.slice(2); if (n.length === 11 && n[0] === '0') n = '9' + n; else if (n.length === 10) n = '90' + n; return n; };
export const wa = (tel, metin = '') => `https://wa.me/${waNo(tel)}${metin && '?text=' + encodeURIComponent(metin)}`;
export const boyut = b => b < 1024 ? b + ' B' : b < 1048576 ? Math.round(b / 1024) + ' KB' : (b / 1048576).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' MB';
export const sr = o => '?' + new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v != null));
/** Sayfanın koyu üst bandı: ad, açıklama, düğmeler; ek, bandın altına gelen sayılar ya da sekmeler. */
export const baslik = (ad, alt, sag, ek) => h`<div class="bs"><div class="bsu"><div><h1>${ad}</h1>${alt && h`<p>${alt}</p>`}</div>${sag && h`<div class="dgl">${sag}</div>`}</div>${ek}</div>`;
/** Üst bandın içindeki sayılar. l: [[sayı, ad, adres?, uyarı?]] */
export const sayilar = l => h`<div class="sayi">${l.filter(Boolean).map(([n, ad, yol, uyari]) => yol ? h`<a href="#${yol}" class="${uyari ? 'dkt' : ''}"><b>${n}</b>${ad}</a>` : h`<span class="${uyari ? 'dkt' : ''}"><b>${n}</b>${ad}</span>`)}</div>`;
/** Bir menü başlığının alt sayfaları. l: [[adres, ad, görünür mü]] */
export const altMenu = (l, secili) => h`<nav class="am">${l.filter(x => x[2]).map(([y, t]) => h`<a href="#${y}" ${y === secili ? h`aria-current="page"` : ''}>${t}</a>`)}</nav>`;
export const ayarMenu = secili => altMenu([['hesabim', 'Hesabım', 1], ['yoneticiler', 'Yöneticiler', st.ben.super], ['kayitlar', 'Yapılan işlemler', yetkim('kayit')], ['kayitlar/uyeler', 'Üye hareketleri', yetkim('kayit')], ['sistem', 'Sistem', st.ben.super]], secili);
export const siteMenu = secili => altMenu([['mesajlar', 'Mesajlar', yetkim('mesaj')], ['site', 'Site içeriği', yetkim('site')]], secili);
const RENK = ['#3b4a54', '#2c5bd1', '#6b3fa8', '#b3392f', '#a85500', '#1f7a3d', '#0f6f8c', '#a12f6b'], IKON = { 'bulut-taktik-tahtam': '/varlik/uygulama/btt-ikon.webp' };
/** Kendi simgesi olmayan uygulamaya adından anlaşılan bir işaret ve renk verilir: [ad kalıbı, renk, çizim]. Hiçbiri uymazsa baş harfleri görünür. */
const ISARET = [[/taktik/, '#0a6d6a', ''], [/stream|yayin|canli/, '#c2362b', 'M3 7h12v10H3zM15 11l6-3v8l-6-3'], [/turnuva|kupa/, '#a85500', 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1 4 3 4M17 6h3c0 3-1 4-3 4M12 14v3M8 20h8M10 17h4v3h-4z'], [/lig/, '#2c5bd1', 'M4 20v-8h5v8M9.5 20V6h5v14M15 20v-6h5v6M3 20h18'], [/haber|trakya|gazete/, '#6b3fa8', 'M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 12.500h7M7 16h4'], [/spor|kulup|kulub/, '#1f7a3d', 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5']];
const isaret = a => ISARET.find(([k]) => k.test(a?.slug || '')), harf = ad => { const k = ad.split(/\s+/).filter(x => /^\p{L}/u.test(x) && x !== 'Bulut'); return (k.length > 1 ? k[0][0] + k[1][0] : (k[0] || ad).slice(0, 2)).toLocaleUpperCase('tr'); };
export const uygRenk = a => isaret(a)?.[1] || RENK[(a?.id || 0) % RENK.length];
/** Uygulamanın simgesi. Renk uygulamaya bağlıdır, sıraya göre değişmez. */
export const uygSimge = a => { const g = IKON[a?.slug], c = isaret(a)?.[2]; return h`<span class="us" style="background:${g ? '#fff' : uygRenk(a)}" aria-hidden="true">${g ? h`<img src="${g}" alt="">` : c ? new Ham(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${c}"/></svg>`) : harf(a?.name || '?')}</span>`; };
/** Listenin süzgeçleri adres ve uygulama başına hatırlanır: üyeye girip dönünce ya da işlemden sonra yer kaybolmaz. Menüden açılınca sıfırlanır. */
export const yerAnahtari = () => (location.hash.slice(1) || 'ozet') + '|' + st.uyg, yerim = ilk => (st.sakli[yerAnahtari()] ||= { q: ilk }).q ||= ilk;
/** Üyeye WhatsApp'tan gidecek hazır hatırlatma. Mesaj yalnız kullanıcı WhatsApp'ta Gönder derse gider. */
export const hatirlat = x => { const lis = x.licEnd && x.plan !== 'life', t = lis ? x.licEnd : x.trialEnd, ne = lis ? 'lisansınız' : 'ücretsiz denemeniz', bitti = t < Date.now(); return wa(x.phone, `Merhaba ${x.name || ''}, ${x.app} ${ne} ${gun(t)} günü ${bitti ? 'bitti' : 'bitiyor'}. ${lis ? 'Uzatmak' : 'Lisansla devam etmek'} ister misiniz?`.replace(' ,', ',')); };
export const kisi = u => h`<span class="ki" aria-hidden="true">${(u.name || u.email).split(/\s+/).map(x => x[0]).slice(0, 2).join('').toLocaleUpperCase('tr')}</span>`;
/** Seçili uygulama ve test hesapları süzgeci; bütün listelere aynı biçimde eklenir. */
export const suzgec = () => ({ app: st.uyg, test: st.test ? '' : '0' });
const egriYolu = l => { const en = Math.max(1, ...l), al = Math.min(...l), a = Math.max(0, al - (en - al) * .6); return l.map((n, i) => en === al ? `${i / (l.length - 1) * 100},50` : `${(i / (l.length - 1) * 100).toFixed(2)},${(97 - (n - a) / (en - a || 1) * 90).toFixed(2)}`).join(' L'); };
/** Kartlardaki küçük eğri: yalnız gidişi gösterir, sayılar yanında yazar. */
export const miniEgri = l => new Ham(`<svg class="mini" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0,100 L${egriYolu(l)} L100,100Z" class="ea"/><path d="M${egriYolu(l)}" class="ec" vector-effect="non-scaling-stroke"/></svg>`);
/** Üzerine gelince değeri yazan eğri. s: [{ k, n }], n birikmiş toplam. */
export const egri = (s, etiket, ad) => h`<figure class="eg"><figcaption>${ad}</figcaption><div>${miniEgri(s.map(x => x.n))}<div class="ek">${s.map(p => h`<span class="cb" data-t="${etiket(p.k)}: ${p.n}"></span>`)}</div></div><div class="eks"><span>${etiket(s[0].k)}</span><span>Bugün</span></div></figure>`;
/** Bilgisayarda tablo, telefonda kart olur; hücre başlıkları telefonda data-l ile görünür. */
export const tablo = (bas, satir, bos, sinif = '') => satir.length ? h`<div class="kart tbk ${sinif}"><table class="tb"><thead><tr>${bas.map(b => h`<th scope="col">${b}</th>`)}</tr></thead><tbody>${satir.map(s => h`<tr>${s.map((x, i) => h`<td data-l="${bas[i]}">${x}</td>`)}</tr>`)}</tbody></table></div>` : h`<div class="kart bst"><p class="yok">${bos}</p></div>`;
export const sayfala = (no, toplam, boy) => toplam > boy ? h`<div class="syf"><button type="button" class="dg" data-syf="${no - 1}" ${no > 1 ? '' : new Ham('disabled')}>${ik('geri')}Önceki</button><span>${(no - 1) * boy + 1}-${Math.min(no * boy, toplam)} / ${toplam}</span><button type="button" class="dg" data-syf="${no + 1}" ${no * boy < toplam ? '' : new Ham('disabled')}>Sonraki${ik('ok')}</button></div>` : '';
/** Tek serili çubuk grafik. s: [{ k, n }]; etiket(k) ekranda yazan ad, deger(n) biçimli sayı. Üstüne gelince değer, altında tablo görünümü. */
export function grafik(ad, s, etiket, deger = String, ozet = null) {
  const en = Math.max(...s.map(x => x.n)), top = s.reduce((a, x) => a + x.n, 0);
  return h`<figure class="gr1"><figcaption><span>${ad}</span><b>${ozet ?? deger(top)}</b></figcaption>${top ? h`<div class="cbk" data-en="${deger(en)}">${s.map(x => h`<span class="cb" data-t="${etiket(x.k)}: ${deger(x.n)}"><i style="height:${x.n ? Math.max(3, x.n / en * 100) : 0}%"></i></span>`)}</div><div class="eks"><span>${etiket(s[0].k)}</span><span>${etiket(s.at(-1).k)}</span></div><details><summary>Tablo olarak gör</summary><table class="tb"><tbody>${s.filter(x => x.n).map(x => h`<tr><td>${etiket(x.k)}</td><td>${deger(x.n)}</td></tr>`)}</tbody></table></details>` : h`<p class="yok">Bu sürede kayıt yok.</p>`}</figure>`;
}
addEventListener('pointerover', e => { const c = e.target.closest?.('.cb'); let b = $('.ipc'); if (!c) return void b?.remove(); if (!b) { b = document.createElement('div'); b.className = 'ipc'; document.body.append(b); } b.textContent = c.dataset.t; const r = c.getBoundingClientRect(); b.style.left = Math.max(8, Math.min(innerWidth - b.offsetWidth - 8, r.left + r.width / 2 - b.offsetWidth / 2)) + 'px'; b.style.top = r.top - b.offsetHeight - 6 + 'px'; });
export const gunAy = k => new Date(k + 'T12:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }), ayYil = k => new Date(k + '-15T12:00').toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' });
/** Yazarken arama: son tuştan 300 ms sonra çalışır. */
export const geciktir = (f, ms = 300) => { let z; return (...a) => { clearTimeout(z); z = setTimeout(() => f(...a), ms); }; };
/** Excel'in Türkçe sürümünde doğru açılan CSV. Formül gibi başlayan hücreler metne çevrilir. */
export function csv(ad, satir) { const g = v => '"' + String(v ?? '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""') + '"', a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + satir.map(r => r.map(g).join(';')).join('\r\n')], { type: 'text/csv' })); a.download = ad; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
/** Alanlı pencere. alanlar: [ad, etiket, ek nitelik nesnesi]; kaydet(veri, form) hata fırlatırsa pencere açık kalır. */
export function formPenceresi(bas, icerik, dugme, kaydet) {
  const d = pencere(bas, h`<form class="fr" id="pf" novalidate>${icerik}</form>`, h`<button type="button" class="dg" data-kapat>Vazgeç</button><button class="dg ana" form="pf">${dugme}</button>`), f = $('form', d), b = $('.pa .ana', d);
  f.onsubmit = async e => { e.preventDefault(); if (b.disabled) return; b.disabled = true; try { await kaydet(Object.fromEntries(new FormData(f)), f); d.close(); } catch (x) { hata(x); } finally { b.disabled = false; } };
  return d;
}
export const girdi = (ad, etiket, deger = '', o = {}) => h`<label class="al">${etiket}<input name="${ad}" value="${deger}" ${Object.entries(o).filter(([k]) => k !== 'ip').map(([k, v]) => h` ${new Ham(k)}="${v}"`)}>${o.ip && h`<small>${o.ip}</small>`}</label>`;
