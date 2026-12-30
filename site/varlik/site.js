/* Vitrin: menü, çözüm süzgeci, iletişim formu. */
{
  const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const ac = $('.ac'), nav = $('#menu');
  const menu = a => { nav.classList.toggle('acik', a); ac.setAttribute('aria-expanded', a); };
  ac.onclick = () => menu(!nav.classList.contains('acik'));
  nav.addEventListener('click', e => { if (e.target.closest('a')) menu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('acik')) { menu(false); ac.focus(); } });

  $$('.suz button').forEach(b => b.onclick = () => {
    $$('.suz button').forEach(x => x.setAttribute('aria-pressed', x === b));
    $('.cozler').classList.toggle('suzulu', !!b.dataset.g);
    $$('.cozler .coz').forEach(c => { c.hidden = !!b.dataset.g && c.dataset.g !== b.dataset.g; });
  });

  const f = $('#form');
  if (f) f.onsubmit = async e => {
    e.preventDefault();
    const d = $('.durum', f), b = $('button', f); d.textContent = ''; b.disabled = true; b.textContent = 'Gönderiliyor';
    try {
      const r = await fetch('/api/v1/site/message', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(f))) }), j = await r.json();
      if (!j.ok) throw new Error(j.hata.mesaj);
      const t = document.createElement('div'); t.className = 'tamam'; t.tabIndex = -1; t.innerHTML = '<h2>Mesajınız geldi</h2><p>Teşekkürler. Yazdığınız telefon ya da e-postadan size döneceğiz.</p>';
      f.replaceChildren(t); t.focus();
    } catch (x) {
      d.textContent = x instanceof TypeError || x instanceof SyntaxError ? 'Mesaj gönderilemedi. İnternetinizi kontrol edip yeniden deneyin.' : x.message;
      b.disabled = false; b.textContent = 'Mesajı gönderin';
    }
  };
}
