/* Branş bazlı kulüp lisansı (Bulut Spor Kulübüm): kulüpler listesi, lisans verirken branş ve kişi sınırı seçme, branş fiyatları, kulüp sunucusunun anahtarı. Sunucu tarafı: sunucu/api/src/brans.php */
import { st, yetkim, $, $$, h, yaz, ik, an, api, bildir, hata, is, pencere, sor, tl, sr, PLAN, rozet, kalan, gun, formPenceresi, girdi, suzgec, geciktir, kisi } from './cekirdek.js';
import { ad, lisans } from './yonetim.js';
import { once } from './uyelik.js';

const ROL = [['athlete', 'Sporcu'], ['parent', 'Veli'], ['coach', 'Hoca']], sayi = n => Number(n).toLocaleString('tr-TR'), adlari = a => Object.entries(a.branchNames || {});
/** Bir branşın ücreti: [branş, sporcu, veli, hoca]. Branşa özel yazılmamışsa genel fiyat geçerlidir; ikisi de boşsa null. */
const fiyat = (a, b, plan) => [0, 1, 2, 3].map(i => a.branchPrices?.[b]?.[plan]?.[i] ?? a.branchPrices?.['*']?.[plan]?.[i] ?? null);
/** Tutar: Σ (branş ücreti + kişi sayısı × kişi başı ücret). Kişi sayısı satın alınan sınırdır. Fiyatı girilmemiş branş varsa ya da sınırsız rolün kişi başı ücreti varsa tam hesaplanamaz. */
function hesapla(a, l, plan) {
  let t = 0, eksik = 0, sinirsiz = 0;
  for (const x of l) { const f = fiyat(a, x.key, plan); if (f.every(y => y === null)) { eksik++; continue; } t += f[0] || 0; ROL.forEach(([r], i) => { if (!f[i + 1]) return; if (x[r] === null) sinirsiz++; else t += x[r] * f[i + 1]; }); }
  return { t, eksik, sinirsiz };
}
/** "50 sporcu, 100 veli, sınırsız hoca"; kullanım varsa "42 / 50 sporcu" */
const sinirYaz = (x, k) => ROL.map(([r, t]) => `${k ? sayi(k[r] || 0) + ' / ' : ''}${x[r] === null ? 'sınırsız' : sayi(x[r])} ${t.toLowerCase()}`).join(', ');
const asti = (x, k) => k && ROL.some(([r]) => x[r] !== null && (k[r] || 0) > x[r]);
export const bransOzet = x => x.branches ? `${x.branches.length} branş, ${x.branches.map(b => b.name).join(', ')}` : 'Branş seçilmemiş';
export const bransMetin = x => (x.branches || []).map(b => `${b.name} (${sinirYaz(b)})`).join('; ');

/** Lisans ve branş pencerelerinin ortak alanı. on: kulüp listesinden gelindiyse { code, usage }. */
export function bransAlani(d, a, e, on, degisti = () => {}) {
  const kul = on?.usage || e?.usage, ilk = new Map((e?.branches || Object.entries(on?.usage || {}).filter(([, k]) => k.members > 0).map(([key]) => ({ key, athlete: null, parent: null, coach: null }))).map(b => [b.key, b])), A = adlari(a); for (const b of ilk.values()) if (b.name && !a.branchNames[b.key]) A.push([b.key, b.name]); A.sort((x, y) => ilk.has(y[0]) - ilk.has(x[0]));
  yaz(d, h`<label class="al">Kulüp kodu<input name="clubCode" maxlength="40" autocomplete="off" autocapitalize="none" value="${on?.code || e?.clubCode || ''}"><small>Kulübün uygulamaya girerken yazdığı kod. Bilmiyorsan boş bırak, sonra eklersin.</small></label>
    <fieldset class="brs"><legend>Açılacak branşlar</legend><p class="yok">İşaretlemediğin branşa kulüp giremez. Her branşta kaç sporcu, veli ve hocanın giriş yapabileceğini yaz. Boş bırakırsan sınır olmaz, 0 yazarsan o rolden kimse giremez.</p><ul>${A.map(([k, t]) => { const v = ilk.get(k); return h`<li data-b="${k}"><label class="tk"><input type="checkbox" name="b-${k}" ${v ? h`checked` : ''}><strong>${t}</strong>${kul?.[k]?.members > 0 && h`<small>Şu an ${ROL.map(([r, x]) => `${sayi(kul[k][r] || 0)} ${x.toLowerCase()}`).join(', ')}</small>`}</label><div class="rol">${ROL.map(([r, x]) => h`<label>${x}<input type="number" min="0" max="100000" inputmode="numeric" data-r="${r}" placeholder="Sınırsız" value="${v?.[r] ?? ''}"></label>`)}</div></li>`; })}</ul></fieldset>`);
  const L = $$('[data-b]', d), oku = () => L.filter(l => $('[type=checkbox]', l).checked).map(l => ({ key: l.dataset.b, ...Object.fromEntries($$('[data-r]', l).map(i => [i.dataset.r, i.value === '' ? null : Math.trunc(+i.value)])) })), ciz = () => { L.forEach(l => { $('.rol', l).hidden = !$('[type=checkbox]', l).checked; }); degisti(); };
  L.forEach(l => { l.oninput = ciz; $('[type=checkbox]', l).addEventListener('change', x => { if (x.target.checked) $('[data-r]', l).focus(); }); }); L.forEach(l => { $('.rol', l).hidden = !$('[type=checkbox]', l).checked; });
  return { oku, degerler() { const branches = oku(), k = $('[name=clubCode]', d).value.trim(); if (!branches.length) throw new Error('En az bir branş seç.'); for (const b of branches) for (const [r, t] of ROL) if (b[r] !== null && !(b[r] >= 0 && b[r] <= 100000)) throw new Error(`${a.branchNames[b.key] || b.key} için ${t.toLowerCase()} sayısını kontrol et.`); return { branches, clubCode: k }; },
    tutar: plan => hesapla(a, oku(), plan) };
}
/** Süreye dokunmadan branşları değiştirir. */
export function bransDuzenle(u, a, e, bitti) {
  let alan; const d = formPenceresi('Branşları değiştir', h`<p>${ad(u)}, ${a.name}. Lisansın bitiş tarihi değişmez.</p><div data-br></div>`, 'Kaydet', async () => { await api('PUT', `/admin/members/${u.id}/branches`, { appId: a.id, ...alan.degerler() }); await bitti('Branşlar kaydedildi'); }); d.classList.add('gn'); alan = bransAlani($('[data-br]', d), a, e);
}
/** Üye sayfasındaki lisans kartının altı. */
export const bransKarti = e => h`<div class="sa brk"><div class="kbs"><h4>Branşları</h4>${yetkim('lisans') && h`<button type="button" class="dg kc" data-brd>Branşları değiştir</button>`}</div>${e.branches ? h`<ul>${e.branches.map(b => { const k = e.usage?.[b.key]; return h`<li><strong>${b.name}</strong><span class="${asti(b, k) ? 'dkt' : ''}">${sinirYaz(b, k)}</span></li>`; })}</ul>` : h`<p class="uy">Branş seçilmemiş. Seçene kadar kulüpte kısıtlama uygulanmaz.</p>`}<p class="yok">${e.clubCode ? `Kulüp kodu ${e.clubCode}. ${e.clubSeen ? `Uygulama lisansı en son ${an(e.clubSeen)} sordu.` : 'Uygulama henüz bu kodla bağlanmadı.'}` : 'Kulüp kodu yazılmamış. Kod olmadan sınırlar uygulamaya ulaşmaz.'}</p></div>`;

// ---------- Kulüpler ----------
const DUR = { waiting: ['Lisans bekliyor', 'sari'], closed: ['Lisansı kaldırıldı', 'kotu'] };
export async function kulupler(ic, a) {
  const { clubs: K } = await api('GET', `/admin/apps/${a.id}/clubs`), bagli = !!a.clubKeyAt, bek = K.filter(k => k.state === 'waiting').length;
  yaz(ic, h`${bek > 0 && h`<p class="uy">${bek} kulüp lisans bekliyor. Lisans verene kadar uygulamaları şimdiki gibi çalışır.</p>`}${!bagli && yetkim('uygulama') && h`<a class="uy msj" href="#uygulama/${a.id}/ayarlar">${ik('kasa')}<span><strong>Uygulama henüz panele bağlanmadı</strong><small>Fiyat ve ayarlar bölümünden anahtar oluştur. O zamana kadar burada seçtiklerin uygulamaya ulaşmaz.</small></span>${ik('ok')}</a>`}
    ${K.length ? h`<div class="kart tbk"><table class="tb klp"><thead><tr><th>Kulüp</th><th>Durum</th><th>Branşları</th><th>Bitiş</th><th>Son bağlantı</th><th></th></tr></thead><tbody>${K.map((k, i) => { const t = k.state === 'licensed' ? k.licEnd : k.state === 'trial' ? k.trialEnd : k.licEnd || k.trialEnd, D = DUR[k.state]; return h`<tr><td class="uh">${k.memberId ? h`<a class="ha" href="#uyeler/${k.memberId}"><strong>${k.name || k.code}</strong><small>${[k.code, k.member].filter(Boolean).join(', ')}</small></a>` : h`<span><strong>${k.name || k.code}</strong><small>${k.code}</small></span>`}</td><td data-l="Durum">${D ? h`<span class="rz ${D[1]}">${D[0]}</span>` : rozet(k.state)}</td>
      <td data-l="Branşları">${k.branches ? h`<ul class="brl">${k.branches.map(b => { const u = k.usage?.[b.key]; return h`<li><strong>${b.name}</strong><small class="${asti(b, u) ? 'dkt' : ''}">${sinirYaz(b, u)}</small></li>`; })}</ul>` : k.state === 'waiting' ? h`<ul class="brl">${Object.entries(k.usage || {}).map(([b, u]) => h`<li><strong>${a.branchNames[b] || b}</strong><small>${ROL.map(([r, x]) => `${sayi(u[r] || 0)} ${x.toLowerCase()}`).join(', ')}</small></li>`)}</ul>` : h`<span class="rz sari">Branş seçilmemiş</span>`}</td>
      <td data-l="Bitiş">${t ? h`<span>${gun(t)}<small>${kalan(t)}</small></span>` : ''}</td><td data-l="Son bağlantı">${k.seen ? once(k.seen) : h`<span class="sf">Bağlanmadı</span>`}</td><td>${yetkim('lisans') && (k.memberId ? h`<button type="button" class="dg kc" data-dz="${i}">Branşlar</button>` : h`<button type="button" class="dg ana kc" data-kv="${i}">Lisans ver</button>`)}</td></tr>`; })}</tbody></table></div>` : h`<div class="kart bst"><p>Henüz kulüp yok. Uygulama panele bağlanınca kulüpler buraya kendiliğinden gelir. Beklemeden "Üyeye lisans ver" ile de başlayabilirsin.</p></div>`}`);
  const tamam = async m => { bildir(m); await st.yonlen(); };
  $$('[data-dz]', ic).forEach(b => is(b, async () => { const k = K[+b.dataset.dz], { member: u } = await api('GET', '/admin/members/' + k.memberId); bransDuzenle(u, a, u.access.find(x => x.appId === a.id) || k, tamam); }));
  $$('[data-kv]', ic).forEach(b => { b.onclick = () => kulubeLisans(a, K[+b.dataset.kv], tamam); });
}
/** Lisans bekleyen kulüp için: önce kulübün yetkilisi (panelde bir üye) seçilir ya da eklenir, sonra lisans penceresi açılır. */
function kulubeLisans(a, k, bitti) {
  const ac = u => { d.close(); lisans(u, a, u.access?.find(x => x.appId === a.id), bitti, k); };
  const d = pencere(`${k.name || k.code} için lisans`, h`<p>Lisans, kulübün yetkilisine açılır. Yetkili kim?</p><form class="fr" id="ky" novalidate>${yetkim('uye') && h`<fieldset><legend>Yeni kişi</legend><div class="fy">${girdi('name', 'Ad soyad', '', { maxlength: 80 })}${girdi('phone', 'Telefon', '', { type: 'tel', maxlength: 30 })}${girdi('email', 'E-posta', '', { type: 'email', maxlength: 190 })}</div><button class="dg ana">Ekle ve devam et</button></fieldset>`}</form><h3>Kayıtlı üyelerden seç</h3>${girdi('q', 'Ad, kulüp, telefon ya da e-posta', k.name || '', { type: 'search', autocomplete: 'off' })}<div data-so></div>`);
  const ara = async () => { const { members: M } = await api('GET', '/admin/members' + sr({ q: $('[name=q]', d).value.trim(), page: 1, test: suzgec().test })); if (!d.isConnected) return; yaz($('[data-so]', d), M.length ? h`<ul class="sr">${M.slice(0, 6).map(u => h`<li><button type="button" data-id="${u.id}">${kisi(u)}<span><strong>${ad(u)}</strong><small>${u.club || u.email}</small></span></button></li>`)}</ul>` : h`<p class="yok">Bu aramaya uyan üye yok.</p>`); $$('[data-id]', d).forEach(b => { b.onclick = () => ac(M.find(x => x.id === +b.dataset.id)); }); };
  $('[name=q]', d).oninput = geciktir(() => ara().catch(hata)); ara().catch(hata);
  $('form', d).onsubmit = async e => { e.preventDefault(); const b = $('.ana', d); if (!b || b.disabled) return; b.disabled = true; try { const v = Object.fromEntries(new FormData(e.target)); ac((await api('POST', '/admin/members', { ...v, club: (k.name || '').slice(0, 80) })).member); } catch (x) { hata(x); b.disabled = false; } };
}

// ---------- Fiyatlar ve bağlantı ----------
const SUT = ['Branş ücreti', 'Sporcu başı', 'Veli başı', 'Hoca başı'];
/** Uygulama ayarlarındaki branş fiyatları. Dönen işlev, kaydedilecek fiyatları verir. */
export function bransFiyatlari(kap, a) {
  const F = structuredClone(a.branchPrices || {}); let plan = F['*']?.y || !F['*'] ? 'y' : Object.keys(F['*'])[0] || 'y';
  const satir = (k, t) => h`<tr data-k="${k}"><th scope="row">${t}</th>${SUT.map((s, i) => h`<td data-l="${s}"><input type="number" min="0" inputmode="numeric" data-i="${i}" aria-label="${t}, ${s}" value="${F[k]?.[plan]?.[i] ?? ''}" placeholder="${k === '*' ? '' : F['*']?.[plan]?.[i] ?? ''}"></td>`)}</tr>`;
  const ciz = () => { const acik = $('details', kap)?.open; yaz(kap, h`<fieldset><legend>Branş fiyatları (TL)</legend><p class="yok">Tutar, seçilen her branş için branş ücreti ile kişi sayısı çarpı kişi başı ücretin toplamıdır. Ücret almadığın yeri boş bırak.</p><div class="sz kck" role="group" aria-label="Lisans süresi">${Object.entries(PLAN).map(([p, t]) => h`<button type="button" data-pl="${p}" aria-pressed="${String(p === plan)}">${t}</button>`)}</div><table class="bft"><thead><tr><th></th>${SUT.map(s => h`<th scope="col">${s}</th>`)}</tr></thead><tbody>${satir('*', 'Bütün branşlar')}</tbody></table><details ${acik || Object.keys(F).some(k => k !== '*') ? h`open` : ''}><summary>Branşa özel fiyat</summary><p class="yok">Boş bıraktığın yerde yukarıdaki fiyat geçerlidir.</p><table class="bft"><tbody>${adlari(a).map(([k, t]) => satir(k, t))}</tbody></table></details></fieldset>`);
    $$('[data-pl]', kap).forEach(b => { b.onclick = () => { plan = b.dataset.pl; ciz(); }; });
    $$('[data-i]', kap).forEach(g => { g.oninput = () => { const k = g.closest('tr').dataset.k, i = +g.dataset.i; ((F[k] ??= {})[plan] ??= [null, null, null, null])[i] = g.value === '' ? null : Math.max(0, Math.trunc(+g.value)); if (k === '*') $$(`[data-i="${i}"]`, kap).forEach(x => { if (x !== g) x.placeholder = g.value; }); }; }); };
  ciz(); return () => F;
}
export function kulupBaglantisi(kap, a) {
  yaz(kap, h`<h2>Uygulamayla bağlantı</h2><p>${a.clubKeyAt ? `Anahtar ${an(a.clubKeyAt)} oluşturuldu.` : 'Uygulama, kulüplerin hangi branşlara yetkisi olduğunu bu anahtarla sorar. Anahtarı oluşturup Bulut Spor Kulübüm kurulum sayfasına (kur.php) yapıştır.'}</p><button type="button" class="dg" data-anh>${a.clubKeyAt ? 'Yeni anahtar oluştur' : 'Anahtar oluştur'}</button>`);
  is($('[data-anh]', kap), async () => { if (a.clubKeyAt && !await sor('Yeni anahtar oluşturulsun mu?', 'Eski anahtar geçersiz olur. Yenisini uygulamanın kurulum sayfasına yazana kadar kulüpler son bilinen yetkiyle çalışır.', 'Oluştur')) return;
    const { key } = await api('POST', `/admin/apps/${a.id}/club-key`), d = pencere('Lisans anahtarı', h`<p>Bu anahtar yalnız şimdi görünür. Kopyalayıp uygulamanın kurulum sayfasına yapıştır.</p><p class="ank">${key}</p>`, h`<button type="button" class="dg" data-kapat>Kapat</button><button type="button" class="dg ana" data-kp>${ik('kop')}Kopyala</button>`); is($('[data-kp]', d), async () => { await navigator.clipboard.writeText(key); bildir('Anahtar kopyalandı'); }); a.clubKeyAt = Date.now(); kulupBaglantisi(kap, a); });
}
