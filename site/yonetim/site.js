/* Site içeriği, görseller ve siteden gelen mesajlar. Formlar sunucudan gelen şemadan çizilir (sunucu/api/src/site-sema.php). */
import { st, $, $$, h, yaz, ik, an, Ham, api, bildir, hata, is, pencere, sor, wa, siteMenu, baslik as ustBaslik } from './cekirdek.js';

// ---------- Mesajlar ----------
export async function mesajlar(ic, [id]) {
  const { messages: M } = await api('GET', '/admin/messages'); st.sayac(M.filter(x => x.state === 'new').length); const x = M.find(m => m.id === +id);
  if (id && x) {
    if (x.state === 'new') { x.state = 'read'; api('PUT', '/admin/messages/' + x.id, { state: 'read' }).then(() => st.sayac(M.filter(m => m.state === 'new').length)).catch(hata); }
    const cevap = `Merhaba ${x.name}, WebFabrik sitesinden yazdığınız mesaj için dönüyorum.`;
    yaz(ic, h`<div class="bs"><a class="gr" href="#mesajlar">${ik('geri')}Mesajlar</a><div class="bsu"><div><h1>${x.name}</h1><p>${an(x.at)}${x.topic && `, ${x.topic}`}</p></div></div></div><div class="kart ms"><p class="mt">${x.text}</p><div class="dgl">${x.phone && h`<a class="dg ana" target="_blank" rel="noopener" href="${wa(x.phone, cevap)}">WhatsApp'tan cevapla</a><a class="dg" href="tel:${x.phone.replace(/[^0-9+]/g, '')}">Ara: ${x.phone}</a>`}${x.email && h`<a class="dg" href="mailto:${x.email}?subject=${encodeURIComponent('WebFabrik')}&body=${encodeURIComponent(cevap)}">E-posta: ${x.email}</a>`}</div></div>
      <div class="kart"><label class="al">Kendine not (yalnız sen görürsün)<textarea rows="3" maxlength="1000">${x.note}</textarea></label><div class="dgl"><button type="button" class="dg ana" data-not>Notu kaydet</button><button type="button" class="dg" data-bitti>${x.state === 'done' ? 'Yeniden aç' : 'İşi bitti olarak işaretle'}</button><button type="button" class="dg sil" data-sil>Mesajı sil</button></div></div>`);
    is($('[data-not]', ic), async () => { await api('PUT', '/admin/messages/' + x.id, { note: $('textarea', ic).value }); bildir('Not kaydedildi'); });
    is($('[data-bitti]', ic), async () => { await api('PUT', '/admin/messages/' + x.id, { state: x.state === 'done' ? 'read' : 'done', note: $('textarea', ic).value }); location.hash = 'mesajlar'; });
    is($('[data-sil]', ic), async () => { if (!await sor('Mesaj silinsin mi?', 'Silinen mesaj geri gelmez.', 'Sil')) return; await api('DELETE', '/admin/messages/' + x.id); bildir('Mesaj silindi'); location.hash = 'mesajlar'; });
    return;
  }
  yaz(ic, h`${ustBaslik('Mesajlar', 'Sitedeki iletişim formundan yazanlar. Yeni mesaj gelince sana e-posta da gelir.', '', siteMenu('mesajlar'))}${M.length ? h`<ul class="sr kart">${M.map(m => h`<li><a href="#mesajlar/${m.id}" class="${m.state === 'new' ? 'yeni' : ''}"><span><strong>${m.name}</strong><small>${m.topic && m.topic + ': '}${m.text.slice(0, 120)}</small></span><span class="sg">${m.state !== 'read' && h`<span class="rz ${m.state === 'new' ? 'sari' : 'iyi'}">${m.state === 'new' ? 'Yeni' : 'Bitti'}</span>`}<small>${an(m.at)}</small></span></a></li>`)}</ul>` : h`<div class="kart bos"><p>Henüz mesaj yok.</p><a class="dg" href="/iletisim/" target="_blank" rel="noopener">Formu aç</a></div>`}`);
}

// ---------- Görsel seçme ----------
/** Telefon fotoğrafı yüklenmeden önce küçültülür; açılamazsa olduğu gibi gönderilir ve sunucu karar verir. */
async function yukle(dosya) {
  let veri = dosya;
  try { const b = await createImageBitmap(dosya, { imageOrientation: 'from-image' }), o = Math.min(1, 1920 / Math.max(b.width, b.height)), t = document.createElement('canvas'); t.width = Math.round(b.width * o); t.height = Math.round(b.height * o); t.getContext('2d').drawImage(b, 0, 0, t.width, t.height); veri = await new Promise(c => t.toBlob(c, 'image/webp', .9)) || dosya; } catch { /* tarayıcı açamadı */ }
  return (await api('POST', '/admin/images', null, veri)).url;
}
async function arsiv(sec) {
  const d = pencere('Yüklediğin görseller', h`<p class="bekle">Yükleniyor…</p>`), ciz = async () => { const { images } = await api('GET', '/admin/images');
    yaz($('.pi', d), images.length ? h`<div class="ars">${images.map(g => h`<div><button type="button" data-u="${g.url}"><img src="${g.url}" alt="" loading="lazy"></button>${g.used ? h`<small>Sitede kullanılıyor</small>` : h`<button type="button" class="dg duz" data-s="${g.url}">Sil</button>`}</div>`)}</div>` : h`<p class="yok">Henüz görsel yüklemedin.</p>`);
    $$('[data-u]', d).forEach(b => b.onclick = () => { sec(b.dataset.u); d.close(); }); $$('[data-s]', d).forEach(b => is(b, async () => { if (!await sor('Görsel silinsin mi?', 'Silinen görsel geri gelmez.', 'Sil')) return; await api('DELETE', '/admin/images/' + b.dataset.s.split('/').pop()); await ciz(); })); };
  try { await ciz(); } catch (e) { d.close(); hata(e); }
}

// ---------- Site düzenleme ----------
const SAYFA = { cozumler: '/cozumler/', uygulamalar: '/uygulamalar/', genel: '/iletisim/', sss: '/iletisim/' }, TEK = { cozumler: '/cozumler/', uygulamalar: '/uygulamalar/', sayfalar: '/sayfa/' };
let D = null;       // düzenlenen bölümün kopyası: { k, v }
export async function siteEkrani(ic, [k, sira]) {
  st.S ||= await api('GET', '/admin/site');
  if (!k || !st.S.schema[k]) { D = null; return yaz(ic, h`${ustBaslik('Site içeriği', 'Sitede görünen yazılar, fotoğraflar ve listeler. Kaydedince hemen yayına girer.', h`<a class="dg" href="/" target="_blank" rel="noopener">${ik('dis')}Siteyi aç</a>`, siteMenu('site'))}<ul class="bolum">${Object.entries(st.S.schema).map(([b, s]) => h`<li><a href="#site/${b}"><i class="bi">${ik({ genel: 'posta', anasayfa: 'ozet', cozumler: 'site', uygulamalar: 'uyg', projeler: 'foto', sss: 'mesaj', sayfalar: 'klasor' }[b] || 'dunya')}</i><strong>${s.ad}</strong><span>${s.ipucu}</span></a></li>`)}</ul>`); }
  if (!D || D.k !== k || !st.kirli) D = { k, v: structuredClone(st.S.content[k]) };
  const sema = st.S.schema[k], ana = sema.alanlar.liste, L = D.v.liste;
  let apps = []; if (k === 'uygulamalar') apps = (await api('GET', '/admin/apps')).apps;
  const bosOge = () => Object.fromEntries(Object.entries(ana.alanlar).map(([a, t]) => [a, t.t === 'acik' ? a === 'gorunur' : t.t === 'satirlar' || t.t === 'liste' ? [] : t.t === 'secim' ? Object.keys(t.secenek)[0] : '']));
  let i = sira == null ? -1 : sira === 'yeni' ? L.length : +sira, yeniOge = false; if (sira === 'yeni') { L.push(bosOge()); yeniOge = true; } if (sira != null && !L?.[i]) return void (location.hash = 'site/' + k);
  const oge = i >= 0 ? L[i] : null, onYol = oge && TEK[k] ? (oge.slug && oge.gorunur ? TEK[k] + oge.slug + '/' : TEK[k] === '/sayfa/' ? '/' : TEK[k]) : SAYFA[k] || '/';
  const baslik = oge ? (yeniOge ? ana.tek + ' ekle' : oge.ad) : sema.ad;
  yaz(ic, h`<div class="bs"><a class="gr" href="#site${oge ? '/' + k : ''}">${ik('geri')}${oge ? sema.ad : 'Site içeriği'}</a><div class="bsu"><div><h1>${baslik}</h1>${!oge && h`<p>${sema.ipucu}</p>`}</div></div></div><div class="ds"><form class="kart fr" novalidate></form><div class="on"><div class="onb"><span>Sitedeki hâli</span><a href="${onYol}" target="_blank" rel="noopener">${ik('dis')}Yeni sekmede aç</a></div><iframe title="Sitenin şu anki hâli"></iframe></div></div><div class="kb"><button type="button" class="dg ana" data-kay>Kaydet ve yayınla</button>${!oge && h`<button type="button" class="dg" data-gec>${ik('saat')}Önceki hâller</button>`}<span class="kd" role="status"></span></div>`);
  const f = $('form', ic), on = $('iframe', ic); if (matchMedia('(min-width:1180px)').matches) on.src = onYol;
  const isaret = () => { st.kirli = true; $('.kd', ic).textContent = 'Kaydedilmedi'; }; if (st.kirli) isaret(); if (yeniOge) st.kirli = true;
  form(f, oge ? ana.alanlar : sema.alanlar, oge || D.v, isaret, { k, apps });
  is($('[data-kay]', ic), async () => {
    $('.bildir')?.classList.remove('ac'); const yeniMi = yeniOge, yer = st.eskiYol, r = await api('PUT', '/admin/site/' + k, { data: D.v }); st.S.content[k] = r.data; D.v = structuredClone(r.data); st.kirli = false; bildir('Kaydedildi, sitede yayında');
    if (st.eskiYol !== yer) return;       // kayıt sürerken başka ekrana geçildi
    if (yeniMi) { history.replaceState(null, '', `#site/${k}/${i}`); st.eskiYol = `site/${k}/${i}`; } const y = scrollY; await siteEkrani(ic, oge ? [k, i] : [k]); scrollTo(0, y);
  });
  if ($('[data-gec]', ic)) is($('[data-gec]', ic), async () => {
    const { history: G } = await api('GET', `/admin/site/${k}/history`), d = pencere('Önceki hâller', G.length ? h`<p>Bir tarihe dönersen site o günkü hâline gelir. Şimdiki hâl de bu listeye girer, yani geri dönebilirsin.</p><ul class="sr">${G.map(g => h`<li><span>${an(g.at)} öncesi</span><button type="button" class="dg" data-g="${g.id}">Bu hâle dön</button></li>`)}</ul>` : h`<p class="yok">Bu bölümde henüz değişiklik yapmadın.</p>`);
    $$('[data-g]', d).forEach(b => is(b, async () => { st.S.content[k] = (await api('POST', `/admin/site/${k}/restore`, { id: +b.dataset.g })).data; st.kirli = false; d.close(); bildir('Eski hâline döndü'); await siteEkrani(ic, [k]); }));
  });
}
/** Şemadaki alanları çizer; her değişiklik doğrudan v nesnesine yazılır. */
function form(kap, alanlar, v, isaret, bag) {
  let n = 0; kap.replaceChildren();
  for (const [a, t] of Object.entries(alanlar)) {
    const id = `a${bag.on || ''}-${a}`, el = document.createElement('div'); el.className = 'at t-' + t.t; kap.append(el); n++;
    const ip = t.ipucu && h`<small>${t.ipucu}</small>`, bas = h`<label for="${id}">${t.ad}</label>`, g = (olay = 'input') => { const x = $('#' + id, el); x.addEventListener(olay, () => { v[a] = t.t === 'acik' ? x.checked : t.t === 'satirlar' ? x.value.split('\n').map(s => s.trim()).filter(Boolean) : x.value; isaret(); }); return x; };
    if (t.t === 'acik') { yaz(el, h`<label class="anh"><input type="checkbox" role="switch" id="${id}"><span></span>${t.ad}</label>${ip}`); g('change').checked = !!v[a]; }
    else if (t.t === 'uzun' || t.t === 'satirlar') { yaz(el, h`${bas}<textarea id="${id}" ${t.en ? h`maxlength="${t.en}"` : ''}></textarea>${ip}`); const x = g(), boy = () => { x.style.height = 'auto'; x.style.height = Math.min(x.scrollHeight + 4, 620) + 'px'; }; x.value = t.t === 'satirlar' ? (v[a] || []).join('\n') : v[a] || ''; x.addEventListener('input', boy); requestAnimationFrame(boy); }
    else if (t.t === 'secim' || t.t === 'uygulama') { const s = t.t === 'secim' ? Object.entries(t.secenek) : [['', 'Seç'], ...bag.apps.map(x => [x.slug, x.name])]; if (v[a] && !s.some(([k]) => k === v[a])) s.push([v[a], v[a]]); yaz(el, h`${bas}<select id="${id}">${s.map(([k, m]) => h`<option value="${k}">${m}</option>`)}</select>${ip}`); g('change').value = v[a] ?? ''; }
    else if (t.t === 'gorsel') gorsel(el, t, v, a, isaret, id);
    else if (t.t === 'liste') liste(el, t, v, a, isaret, bag);
    else { yaz(el, h`${bas}<input id="${id}" ${t.en ? h`maxlength="${t.en}"` : ''} ${t.t === 'link' ? h`inputmode="url" placeholder="https://"` : ''}>${ip}`); g().value = v[a] ?? ''; }
  }
}
function gorsel(el, t, v, a, isaret, id) {
  const ciz = () => { yaz(el, h`<span class="et">${t.ad}</span><div class="gs">${v[a] ? h`<img src="${v[a]}" alt="">` : h`<span class="gb">Görsel yok</span>`}<div class="dgl"><label class="dg ana" for="${id}">${ik('foto')}${v[a] ? 'Değiştir' : 'Fotoğraf seç'}</label><input type="file" accept="image/*" id="${id}" class="gz"><button type="button" class="dg" data-ars>Yüklediklerimden seç</button>${v[a] && h`<button type="button" class="dg duz" data-kal>Kaldır</button>`}</div></div>`);
    const koy = u => { v[a] = u; isaret(); ciz(); };
    $('input', el).onchange = async e => { const d = e.target.files[0]; if (!d) return; const b = $('label.dg', el); b.textContent = 'Yükleniyor…'; try { koy(await yukle(d)); } catch (x) { hata(x); ciz(); } };
    $('[data-ars]', el).onclick = () => arsiv(koy); if ($('[data-kal]', el)) $('[data-kal]', el).onclick = () => koy(''); };
  ciz();
}
function liste(el, t, v, a, isaret, bag) {
  const L = v[a] ||= [], sayfali = a === 'liste';       // büyük listelerde her kayıt kendi sayfasında açılır; küçüklerde (adımlar) yerinde düzenlenir
  const ciz = odak => {
    yaz(el, h`<div class="lb"><span class="et">${t.ad}</span>${sayfali ? h`<a class="dg" href="#site/${bag.k}/yeni">${ik('arti')}${t.tek} ekle</a>` : ''}</div>${L.length ? h`<ol class="ls">${L.map((x, i) => h`<li data-i="${i}">${sayfali ? h`<a class="lo" href="#site/${bag.k}/${i}">${('gorsel' in x || 'ikon' in x) && h`<span class="lg">${(x.gorsel || x.ikon) && h`<img src="${x.gorsel || x.ikon}" alt="" loading="lazy">`}</span>`}<span><strong>${x.ad || 'Adsız'}</strong><small>${x.gorunur === false ? 'Sitede gizli' : x.kisa || (x.metin || '').slice(0, 90)}</small></span></a>` : h`<div class="yf"></div>`}<span class="lt">${'gorunur' in x && h`<button type="button" class="ib${x.gorunur ? '' : ' kp'}" data-gor aria-pressed="${String(!!x.gorunur)}" aria-label="${x.ad} sitede görünsün">${ik('goz')}</button>`}<button type="button" class="ib" data-yk aria-label="${x.ad} yukarı" ${i ? '' : new Ham('disabled')}>${ik('ust')}</button><button type="button" class="ib" data-as aria-label="${x.ad} aşağı" ${i < L.length - 1 ? '' : new Ham('disabled')}>${ik('alt')}</button><button type="button" class="ib" data-sl aria-label="${x.ad} sil">${ik('sil')}</button></span></li>`)}</ol>` : h`<p class="yok">Henüz kayıt yok.</p>`}${!sayfali && L.length < t.adet ? h`<button type="button" class="dg" data-ek>${ik('arti')}${t.tek} ekle</button>` : ''}`);
    $$('li[data-i]', el).forEach(li => { const i = +li.dataset.i, x = L[i]; if (!sayfali) form($('.yf', li), t.alanlar, x, isaret, { ...bag, on: a + i });
      const tasi = y => { L.splice(i, 1); L.splice(y, 0, x); isaret(); ciz([y, y < i ? 'yk' : 'as']); };
      $('[data-yk]', li).onclick = () => tasi(i - 1); $('[data-as]', li).onclick = () => tasi(i + 1); if ($('[data-gor]', li)) $('[data-gor]', li).onclick = () => { x.gorunur = !x.gorunur; isaret(); ciz([i, 'gor']); };
      $('[data-sl]', li).onclick = async () => { if (!await sor(`${x.ad || t.tek} silinsin mi?`, 'Kaydettiğinde siteden kalkar. Önceki hâllerden geri getirebilirsin.', 'Sil')) return; L.splice(i, 1); isaret(); ciz(); }; });
    if ($('[data-ek]', el)) $('[data-ek]', el).onclick = () => { L.push(Object.fromEntries(Object.keys(t.alanlar).map(k => [k, '']))); isaret(); ciz(); $('li:last-child input', el)?.focus(); };
    if (odak) $(`li[data-i="${odak[0]}"] [data-${odak[1]}]:not(:disabled)`, el)?.focus();
  };
  ciz();
  // Listede sırası değişen ama kaydedilmeyen hâlden kayda girince değişiklik kaybolmasın: aynı bölüm içinde D korunur.
  if (sayfali) el.addEventListener('click', e => { const b = e.target.closest('a[href^="#site/"]'); if (b && st.kirli) { e.preventDefault(); st.eskiYol = b.hash.slice(1); history.pushState(null, '', b.hash); st.yonlen(); } });
}

