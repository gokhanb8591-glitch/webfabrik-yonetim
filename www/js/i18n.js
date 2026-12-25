/* Dil: bütün arayüz metinleri lang/<dil>.js dosyasında durur. tr('anahtar', a, b) metindeki {0}, {1} yerlerine a, b koyar. */
(function (root) {
  'use strict';
  var L = root.WF_LANG || { locale: 'tr-TR', code: 'tr', text: {} };
  root.tr = function (key) { var a = arguments, s = L.text[key]; if (s == null) s = key; return s.replace(/\{(\d+)\}/g, function (_, i) { var v = a[+i + 1]; return v == null ? '' : v; }); };
  root.WF_LOCALE = L.locale; root.WF_LC = L.code;
  if (typeof document !== 'undefined') document.documentElement.lang = L.code;
})(typeof window !== 'undefined' ? window : globalThis);
