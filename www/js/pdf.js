/* Gerador de PDF próprio (sem dependências): uma imagem JPEG por página, com marcadores (bookmarks) e metadados. */
(function (G) {
  'use strict';

  function enc(s) {
    var u = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255;
    return u;
  }
  function pdfStr(s) { // string de texto PDF (UTF-16BE com BOM quando preciso)
    s = String(s == null ? '' : s);
    if (/^[\x20-\x7e]*$/.test(s)) return '(' + s.replace(/([\\()])/g, '\\$1') + ')';
    var h = 'FEFF';
    for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i).toString(16); h += ('0000' + c).slice(-4); }
    return '<' + h + '>';
  }
  function num(n) { return (Math.round(n * 1000) / 1000).toString(); }
  function pdfDate(d) {
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return 'D:' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
  }

  /*
   pages: [{ pw, ph, x, y, w, h (pt, origem no canto inferior esquerdo), jpeg: Uint8Array, iw, ih, bg:'#rrggbb', title }]
   meta: { title, author, subject, keywords, creator }
  */
  function build(pages, meta) {
    meta = meta || {};
    var n = pages.length, chunks = [], offs = [], pos = 0;
    function push(x) { if (typeof x === 'string') x = enc(x); chunks.push(x); pos += x.length; }
    function obj(id, body) { offs[id] = pos; push(id + ' 0 obj\n' + body + '\nendobj\n'); }
    function objStream(id, dict, bytes) {
      offs[id] = pos;
      push(id + ' 0 obj\n<< ' + dict + ' /Length ' + bytes.length + ' >>\nstream\n');
      push(bytes); push('\nendstream\nendobj\n');
    }
    var outlinesId = 4 + n * 3, hasOutline = pages.some(function (p) { return p.title; });
    var titled = []; pages.forEach(function (p, i) { if (p.title) titled.push(i); });
    var total = 3 + n * 3 + (hasOutline ? 1 + titled.length : 0);

    push('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R' + (hasOutline ? ' /Outlines ' + outlinesId + ' 0 R /PageMode /UseOutlines' : '') + ' >>');
    var kids = [];
    for (var i = 0; i < n; i++) kids.push((6 + i * 3) + ' 0 R');
    obj(2, '<< /Type /Pages /Count ' + n + ' /Kids [' + kids.join(' ') + '] >>');
    var now = new Date();
    obj(3, '<< /Title ' + pdfStr(meta.title || 'Anotações') + ' /Author ' + pdfStr(meta.author || '') +
      ' /Subject ' + pdfStr(meta.subject || '') + ' /Keywords ' + pdfStr(meta.keywords || '') +
      ' /Creator ' + pdfStr(meta.creator || 'NextNote') + ' /Producer ' + pdfStr('NextNote') +
      ' /CreationDate (' + pdfDate(now) + ') /ModDate (' + pdfDate(now) + ') >>');

    pages.forEach(function (p, i) {
      var im = 4 + i * 3, ct = 5 + i * 3, pg = 6 + i * 3;
      objStream(im, '/Type /XObject /Subtype /Image /Width ' + p.iw + ' /Height ' + p.ih +
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode', p.jpeg);
      var c = 'q\n';
      if (p.bg) {
        var m = /^#?([0-9a-f]{6})$/i.exec(p.bg);
        if (m) {
          var v = parseInt(m[1], 16);
          c += num((v >> 16) / 255) + ' ' + num(((v >> 8) & 255) / 255) + ' ' + num((v & 255) / 255) + ' rg 0 0 ' + num(p.pw) + ' ' + num(p.ph) + ' re f\n';
        }
      }
      c += num(p.w) + ' 0 0 ' + num(p.h) + ' ' + num(p.x) + ' ' + num(p.y) + ' cm\n/Im0 Do\nQ';
      objStream(ct, '', enc(c));
      obj(pg, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + num(p.pw) + ' ' + num(p.ph) + '] /Resources << /XObject << /Im0 ' + im + ' 0 R >> /ProcSet [/PDF /ImageC] >> /Contents ' + ct + ' 0 R >>');
    });

    if (hasOutline) {
      var first = outlinesId + 1, last = outlinesId + titled.length;
      obj(outlinesId, '<< /Type /Outlines /First ' + first + ' 0 R /Last ' + last + ' 0 R /Count ' + titled.length + ' >>');
      titled.forEach(function (pi, k) {
        var id = first + k;
        obj(id, '<< /Title ' + pdfStr(pages[pi].title) + ' /Parent ' + outlinesId + ' 0 R' +
          (k > 0 ? ' /Prev ' + (id - 1) + ' 0 R' : '') + (k < titled.length - 1 ? ' /Next ' + (id + 1) + ' 0 R' : '') +
          ' /Dest [' + (6 + pi * 3) + ' 0 R /Fit] >>');
      });
    }

    var xref = pos;
    var x = 'xref\n0 ' + (total + 1) + '\n0000000000 65535 f \n';
    for (var k = 1; k <= total; k++) x += ('0000000000' + offs[k]).slice(-10) + ' 00000 n \n';
    x += 'trailer\n<< /Size ' + (total + 1) + ' /Root 1 0 R /Info 3 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
    push(x);

    var out = new Uint8Array(pos), o = 0;
    chunks.forEach(function (c) { out.set(c, o); o += c.length; });
    return out;
  }

  G.PDF = { build: build };
  if (typeof module !== 'undefined') module.exports = G.PDF;
})(typeof window !== 'undefined' ? window : globalThis);
