/* Şifre kasasının düzeni: bir projede hangi bölümler olur, eski kayıt yeni düzene nasıl geçer, bilgi bölümler arasında nasıl taşınır. Ekran ve şifreleme kasa.js'te.
 * Kasa (v2): { v: 2, projeler: [{ ad, appId, not, bolumler: [{ tur, etiket, <alanlar>, rows: [{ label, value, secret }] }] }], eski?: { at, kayitlar } }.
 * Eski panel v2 kasada "kayitlar" bulamaz ve açmaz; böylece yeni kayıtların üstüne yanlışlıkla yazamaz. */

/** tur: [ad, simge, açıklama, [[alan, ad, gizli, örnek]]]. İlk alan bölümün başlığında görünür. */
export const TUR = {
  hosting: ['Hosting / cPanel', 'sis', 'Hosting şirketi ve cPanel girişi', [['sirket', 'Hosting şirketi', 0, 'Örneğin Natro'], ['adres', 'Giriş adresi (cPanel)', 0, 'https://'], ['user', 'Kullanıcı adı'], ['pass', 'Şifre', 1], ['ip', 'Sunucu IP adresi'], ['bitis', 'Yenileme tarihi', 0, 'Örneğin 12 Mart 2027']]],
  alan: ['Alan adı', 'dunya', 'Alan adı ve alındığı yer', [['alan', 'Alan adı', 0, 'ornek.com.tr'], ['sirket', 'Alındığı şirket'], ['adres', 'Giriş adresi', 0, 'https://'], ['user', 'Kullanıcı adı'], ['pass', 'Şifre', 1], ['dns', 'Ad sunucuları (DNS)'], ['bitis', 'Yenileme tarihi', 0, 'Örneğin 12 Mart 2027']]],
  vt: ['Veritabanı', 'vt', 'Veritabanı adı, kullanıcısı, şifresi', [['ad', 'Veritabanı adı'], ['user', 'Veritabanı kullanıcısı'], ['pass', 'Veritabanı şifresi', 1], ['sunucu', 'Sunucu', 0, 'Çoğunlukla localhost'], ['adres', 'phpMyAdmin adresi', 0, 'https://']]],
  eposta: ['E-posta hesabı', 'posta', 'Adres, şifre ve posta sunucuları', [['eposta', 'E-posta adresi', 0, 'bilgi@ornek.com.tr'], ['pass', 'Şifre', 1], ['adres', 'Webmail adresi', 0, 'https://'], ['gelen', 'Gelen posta sunucusu (IMAP)'], ['giden', 'Giden posta sunucusu (SMTP)'], ['port', 'Bağlantı noktaları (port)', 0, 'Örneğin 993 ve 465']]],
  ftp: ['FTP', 'klasor', 'Dosya aktarma hesabı', [['sunucu', 'FTP sunucusu'], ['user', 'Kullanıcı adı'], ['pass', 'Şifre', 1], ['port', 'Bağlantı noktası (port)', 0, 'Çoğunlukla 21'], ['klasor', 'Klasör']]],
  giris: ['Uygulama / yönetici girişi', 'ben', 'Uygulamaya ya da yönetim paneline giriş', [['nere', 'Nerenin girişi', 0, 'Örneğin yönetim paneli'], ['adres', 'Giriş adresi', 0, 'https://'], ['user', 'Kullanıcı adı ya da e-posta'], ['pass', 'Şifre', 1], ['pin', 'PIN kodu', 1]]],
  magaza: ['Play Console / App Store', 'uyg', 'Mağaza hesabı ve paket adı', [['magaza', 'Mağaza', 0, 'Play Console ya da App Store'], ['user', 'Hesap (e-posta)'], ['pass', 'Şifre', 1], ['paket', 'Paket adı', 0, 'com.ornek.uygulama'], ['hesapNo', 'Geliştirici hesap numarası'], ['adres', 'Mağaza bağlantısı', 0, 'https://']]],
  imza: ['İmza anahtarı', 'kasa', 'Uygulamayı imzalayan dosya ve şifreleri', [['dosya', 'Dosya adı ve bulunduğu yer', 0, 'Örneğin upload.jks, masaüstü'], ['pass', 'Dosya şifresi (keystore)', 1], ['alias', 'Anahtar adı (alias)'], ['anahtarPass', 'Anahtar şifresi', 1], ['sha1', 'SHA-1'], ['sha256', 'SHA-256']]],
  api: ['API anahtarı', 'anahtar', 'Google, SMS, ödeme gibi hizmetlerin anahtarları', [['servis', 'Hizmet', 0, 'Örneğin Google ile giriş'], ['kimlik', 'Kimlik (Client ID)'], ['anahtar', 'API anahtarı', 1], ['gizli', 'Gizli anahtar (Secret)', 1], ['adres', 'Yönetim adresi', 0, 'https://']]],
  diger: ['Diğer bilgiler', 'kayit', 'Hiçbirine uymayan her şey', []]
};
export const SIRA = Object.keys(TUR), alanlar = b => TUR[b.tur]?.[3] || [];
export const ESKI = [['hosting', 'Hosting şirketi'], ['domain', 'Alan adı'], ['panelUrl', 'Giriş adresi (cPanel)'], ['user', 'Kullanıcı adı'], ['pass', 'Şifre', 1], ['dbName', 'Veritabanı adı'], ['dbUser', 'Veritabanı kullanıcısı'], ['dbPass', 'Veritabanı şifresi', 1]];
const YER = { hosting: ['hosting', 'sirket'], panelUrl: ['hosting', 'adres'], user: ['hosting', 'user'], pass: ['hosting', 'pass'], domain: ['alan', 'alan'], dbName: ['vt', 'ad'], dbUser: ['vt', 'user'], dbPass: ['vt', 'pass'] };
const posta = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s ?? '').trim());
export const bosMu = b => !alanlar(b).some(([k]) => b[k]) && !(b.rows || []).length;
/** Bölümün dolu bilgileri. k: alan adı, r: satır sırası. */
export const dolu = b => [...alanlar(b).filter(([k]) => b[k]).map(([k, ad, gizli]) => ({ k, ad, v: b[k], gizli: !!gizli })), ...(b.rows || []).map((x, r) => ({ r, ad: x.label || 'Diğer', v: x.value, gizli: !!x.secret }))];
export const bolumAdi = b => b.etiket || b[alanlar(b)[0]?.[0]] || '';

/** Eski düzendeki kaydı bölümlere ayırır. Her değer aynı anlamdaki alana gider; yalnız adı bir e-posta adresi olan gizli satır e-posta hesabı olur. Emin olunamayan satır olduğu gibi kalır. */
export function cevir(x) {
  const B = {}, son = [], diger = [];
  for (const [k] of ESKI) if (x[k]) { const [t, a] = YER[k]; (B[t] ||= { tur: t, etiket: '', rows: [] })[a] = x[k]; }
  for (const r of x.rows || []) if (r.secret && r.value && posta(r.label)) son.push({ tur: 'eposta', etiket: '', eposta: r.label.trim(), pass: r.value, rows: [] }); else diger.push({ ...r });
  if (diger.length) son.push({ tur: 'diger', etiket: '', rows: diger });
  return { ad: x.ad, appId: x.appId || null, not: x.not || '', bolumler: [...Object.values(B), ...son] };
}
/** Açılan kasayı yeni düzende verir. Eski kayıtlar değişmeden "eski" içinde saklanır. */
export const yukselt = (veri, at) => veri.v === 2 ? veri : { v: 2, projeler: (veri.kayitlar || []).map(cevir), ...(veri.kayitlar?.length ? { eski: { at, kayitlar: veri.kayitlar } } : {}) };

/** Taşınan bilginin gideceği alan için öneri: aynı alan, e-posta adresi, boş şifre alanı; hiçbiri olmazsa '' (satır olarak eklenir). */
export function oner(bilgi, hedef, alinan = []) {
  const bos = alanlar(hedef).filter(([k]) => !hedef[k] && !alinan.includes(k));
  return (bos.find(([k, , g]) => k === bilgi.k && !!g === bilgi.gizli) || (posta(bilgi.v) && bos.find(([k]) => k === 'eposta')) || (bilgi.gizli && bos.find(([, , g]) => g)) || [''])[0];
}
/** Seçilen bilgileri başka bölüme taşır. hedef: bölüm sırası ya da yeni bölümün türü. secim: [{ n: dolu() sırası, alan: hedef alan ya da '' }]. Boşalan bölüm kalkar. */
export function tasi(kayit, no, hedef, secim) {
  const y = structuredClone(kayit), k = y.bolumler[no], D = dolu(k), h = typeof hedef === 'number' ? y.bolumler[hedef] : { tur: hedef, etiket: '', rows: [] }; h.rows ||= [];
  for (const { n, alan } of secim) { const d = D[n]; if (alan) { if (h[alan]) throw new Error('İki bilgi aynı alana taşınamaz.'); h[alan] = d.v; } else h.rows.push({ label: d.ad, value: d.v, secret: d.gizli }); if (d.k) delete k[d.k]; }
  const giden = secim.map(s => D[s.n].r).filter(r => r != null); k.rows = (k.rows || []).filter((_, r) => !giden.includes(r));
  if (typeof hedef !== 'number') y.bolumler.push(h); if (bosMu(k)) y.bolumler.splice(no, 1);
  return y;
}
/** Telefondan gelen kaydı var olanla birleştirir: boş alan dolar, farklı değer ayrı bölüm olur, aynı bilgi ikinci kez eklenmez. */
export function birlestir(kayit, gelen) {
  const y = structuredClone(kayit);
  for (const g of gelen.bolumler) {
    const A = alanlar(g).filter(([k]) => g[k]), ayni = y.bolumler.filter(b => b.tur === g.tur), h = (g.tur === 'eposta' ? ayni.filter(b => b.eposta === g.eposta) : ayni).find(b => A.every(([k]) => !b[k] || b[k] === g[k]));
    if (!h) { y.bolumler.push({ ...g, etiket: ayni.length ? 'Telefondaki' : '' }); continue; }
    for (const [k] of A) h[k] = g[k]; h.rows ||= []; for (const r of g.rows) if (!h.rows.some(x => x.label === r.label && x.value === r.value)) h.rows.push(r);
  }
  return y;
}
