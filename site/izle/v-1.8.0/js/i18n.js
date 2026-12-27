/* Dil: bütün arayüz metinleri lang/<dil>.js dosyasında durur. tr('anahtar', a, b) metindeki {0}, {1} yerlerine a, b koyar. */
(function (root) {
  'use strict';
  var L = root.BTT_LANG || { locale: 'tr-TR', code: 'tr', text: {} };
  root.tr = function (key) { var a = arguments, s = L.text[key]; if (s == null) s = key; return s.replace(/\{(\d+)\}/g, function (_, i) { var v = a[+i + 1]; return v == null ? '' : v; }); };
  root.BTT_LOCALE = L.locale; root.BTT_LC = L.code;
  if (typeof document !== 'undefined') { var l = document.querySelector('[data-l]'); if (l) l.textContent = root.tr('aciliyor'); document.documentElement.lang = L.code; }
  if (typeof module !== 'undefined' && module.exports) module.exports = root.tr;
})(typeof window !== 'undefined' ? window : globalThis);
