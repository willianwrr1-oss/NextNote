/* Exportação profissional: PDF (com marcadores, cabeçalho/rodapé, numeração, papel, margens, qualidade) e PNG. */
(function (G) {
  'use strict';
  var U = G.UI, h = U.h;
  var MM = 3.7795275591; // px por mm (96 dpi)

  /* ---------- salvar / compartilhar arquivo ---------- */
  function safeName(n, ext) {
    n = String(n || 'Anotacoes').normalize('NFC').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Anotacoes';
    return n + (ext || '');
  }
  function toB64(bytes) {
    var s = '', CH = 0x8000;
    for (var i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return btoa(s);
  }
  async function saveFile(name, data, mime) {
    var bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
    if (G.Native && G.Native.isApp()) {
      try { var r = await G.Native.saveFile(name, bytes, mime, true); return { how: 'native', where: r.where || ('Documentos/NextNote/' + name) }; } catch (e) { /* tenta os outros */ }
    }
    var C = G.Capacitor, P = C && C.Plugins;
    if (P && P.Filesystem) {
      try {
        var w = await P.Filesystem.writeFile({ path: 'AnotacoesPro/' + name, data: toB64(bytes), directory: 'DOCUMENTS', recursive: true });
        if (P.Share) { try { await P.Share.share({ title: name, url: w.uri, dialogTitle: 'Compartilhar ' + name }); } catch (e) {} }
        return { how: 'native', where: 'Documentos/AnotacoesPro/' + name };
      } catch (e) { /* tenta os outros */ }
    }
    var blob = new Blob([bytes], { type: mime });
    try {
      var dl = G.claude && G.claude.use ? await G.claude.use('downloads') : null;
      if (dl) { await dl.save({ filename: name, data: blob }); return { how: 'download' }; }
    } catch (e) { if (e && e.code === 'declined') return { how: 'cancel' }; }
    try {
      var f = new File([blob], name, { type: mime });
      if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: name }); return { how: 'share' }; }
    } catch (e) { if (e && e.name === 'AbortError') return { how: 'cancel' }; }
    var url = URL.createObjectURL(blob), a = h('a', { href: url, download: name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
    return { how: 'download', url: url };
  }

  /* ---------- composição de uma página no papel ---------- */
  var QUAL = [{ v: 1.25, t: 'Rascunho (~120 dpi)' }, { v: 2, t: 'Padrão (~190 dpi)' }, { v: 3, t: 'Alta (~290 dpi)' }, { v: 4, t: 'Máxima (~380 dpi)' }];
  var PAPER_OPTS = [{ v: 'orig', t: 'Tamanho original da página' }, { v: 'A4', t: 'A4' }, { v: 'A5', t: 'A5' }, { v: 'A3', t: 'A3' }, { v: 'LETTER', t: 'Carta' }, { v: 'LEGAL', t: 'Ofício' }];

  function paperFor(page, o) {
    if (o.paper === 'orig') return { w: page.w, h: page.h };
    var pp = G.Tpl.PAPERS[o.paper], w = pp.w, hh = pp.h, land = page.w > page.h;
    if (o.orient === 'portrait') land = false; else if (o.orient === 'landscape') land = true;
    return land ? { w: Math.max(w, hh), h: Math.min(w, hh) } : { w: Math.min(w, hh), h: Math.max(w, hh) };
  }

  function renderPaper(item, o, idx, total, q) {
    var page = item.page, pp = paperFor(page, o);
    var maxPx = 40e6, scale = q;
    if (pp.w * scale * pp.h * scale > maxPx) scale = Math.sqrt(maxPx / (pp.w * pp.h));
    var cv = document.createElement('canvas');
    cv.width = Math.round(pp.w * scale); cv.height = Math.round(pp.h * scale);
    var c = cv.getContext('2d');
    c.fillStyle = o.whiteBg ? '#ffffff' : (page.bg || '#ffffff');
    if (o.paper !== 'orig' && !o.whiteBg) c.fillStyle = '#ffffff';
    c.fillRect(0, 0, cv.width, cv.height);
    var m = o.margin * MM, head = o.header ? 22 : 0, foot = o.footer ? 22 : 0;
    var cx = m, cy = m + head, cw = pp.w - 2 * m, ch = pp.h - 2 * m - head - foot;
    var k = o.fit === 'orig' ? 1 : (o.fit === 'width' ? cw / page.w : Math.min(cw / page.w, ch / page.h));
    if (o.paper === 'orig') { k = 1; cx = 0; cy = 0; }
    var dw = page.w * k, dh = page.h * k;
    var ox = cx + (o.paper === 'orig' ? 0 : (cw - dw) / 2), oy = cy + (o.paper === 'orig' || o.fit === 'width' ? 0 : (ch - dh) / 2);
    var pg = page;
    if (o.whiteBg && !G.Tpl.isDark(page.bg)) pg = Object.assign({}, page, { bg: '#ffffff' });
    c.save();
    c.translate(ox * scale, oy * scale); c.scale(k * scale, k * scale);
    G.Render.drawPage(c, pg, { extras: item.extras, noTemplate: !o.tpl });
    c.restore();
    if (o.frame && o.paper !== 'orig') { c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1 * scale; c.strokeRect(ox * scale, oy * scale, dw * scale, dh * scale); }
    var font = '500 ' + (10.5 * scale) + 'px system-ui, Arial, sans-serif';
    c.fillStyle = '#555'; c.font = font; c.textBaseline = 'middle';
    if (o.header) {
      c.textAlign = 'left'; c.fillText(o.title || '', m * scale, (m + 8) * scale);
      c.textAlign = 'right'; c.fillText(item.label || '', (pp.w - m) * scale, (m + 8) * scale);
    }
    if (o.footer) {
      c.textAlign = 'left'; c.fillText(o.author || '', m * scale, (pp.h - m - 8) * scale);
      c.textAlign = 'right'; c.fillText('Página ' + (idx + 1) + ' de ' + total, (pp.w - m) * scale, (pp.h - m - 8) * scale);
    }
    if (o.gray) {
      var c2 = document.createElement('canvas'); c2.width = cv.width; c2.height = cv.height;
      var x2 = c2.getContext('2d'); x2.filter = 'grayscale(1)'; x2.drawImage(cv, 0, 0);
      cv = c2;
    }
    return { cv: cv, pw: pp.w, ph: pp.h, x: ox, y: oy, w: dw, h: dh };
  }

  function toJpeg(cv, qual) {
    return new Promise(function (res) { cv.toBlob(function (b) { b.arrayBuffer().then(function (ab) { res(new Uint8Array(ab)); }); }, 'image/jpeg', qual); });
  }

  async function buildPDF(items, o, progress) {
    var pages = [];
    for (var i = 0; i < items.length; i++) {
      var r = renderPaper(items[i], o, i, items.length, o.q);
      var jpg = await toJpeg(r.cv, o.jpegQ || 0.9);
      var K = 0.75; // px (96dpi) -> pt
      pages.push({
        pw: r.pw * K, ph: r.ph * K, x: r.x * K, y: (r.ph - r.y - r.h) * K, w: r.w * K, h: r.h * K,
        jpeg: jpg, iw: r.cv.width, ih: r.cv.height, bg: '#ffffff', title: o.bookmarks ? items[i].title : ''
      });
      r.cv.width = 1; // libera memória
      if (progress) progress((i + 1) / items.length);
      await new Promise(function (res) { setTimeout(res, 0); });
    }
    return G.PDF.build(pages, { title: o.title, author: o.author, subject: o.subject, keywords: o.keywords, creator: 'NextNote' });
  }

  /* ---------- janela de exportação ---------- */
  var last = { paper: 'A4', orient: 'auto', fit: 'fit', margin: 10, q: 2, tpl: true, whiteBg: false, gray: false, header: false, footer: true, bookmarks: true, frame: false, scope: 'all' };

  function open(ctx) {
    // ctx: { title, items:[{page, extras, label, title}], index, kind }
    var o = Object.assign({}, last, { title: ctx.title, author: ctx.author || '', subject: '', keywords: '' });
    var n = ctx.items.length;
    var scopeSel = 'all', range = '1-' + n;
    var prev = h('canvas', { class: 'exp-prev' });
    var info = h('div', { class: 'exp-info' });
    var timer = 0;

    function chosen() {
      if (scopeSel === 'cur') return [ctx.items[ctx.index]];
      if (scopeSel === 'range') {
        var set = new Set();
        range.split(/[,;]/).forEach(function (part) {
          var m = /^\s*(\d+)\s*(?:-\s*(\d+))?\s*$/.exec(part);
          if (!m) return;
          var a = +m[1], b = m[2] ? +m[2] : a;
          for (var i = Math.min(a, b); i <= Math.max(a, b); i++) if (i >= 1 && i <= n) set.add(i - 1);
        });
        return Array.from(set).sort(function (a, b) { return a - b; }).map(function (i) { return ctx.items[i]; });
      }
      return ctx.items;
    }
    function refreshPrev() {
      clearTimeout(timer);
      timer = setTimeout(function () {
        var list = chosen();
        if (!list.length) { info.textContent = 'Nenhuma página selecionada.'; prev.width = 10; prev.height = 10; return; }
        var r = renderPaper(list[0], o, 0, list.length, 0.55);
        prev.width = r.cv.width; prev.height = r.cv.height;
        prev.getContext('2d').drawImage(r.cv, 0, 0);
        var pp = paperFor(list[0].page, o);
        info.textContent = list.length + (list.length === 1 ? ' página' : ' páginas') + ' · ' + Math.round(pp.w * 0.2646) + ' × ' + Math.round(pp.h * 0.2646) + ' mm';
      }, 120);
    }
    function sel(label, opts, key, extra) {
      var s = h('select', { class: 'inp' });
      opts.forEach(function (op) { var e = h('option', { value: op.v, text: op.t }); if (String(op.v) === String(o[key])) e.selected = true; s.appendChild(e); });
      s.addEventListener('change', function () { var v = s.value; o[key] = isNaN(+v) || key === 'paper' || key === 'orient' || key === 'fit' ? v : +v; if (extra) extra(); refreshPrev(); });
      return h('label', { class: 'fld' }, h('span', null, label), s);
    }
    function chk(label, key, hint) {
      return U.switchRow(label, o[key], function (v) { o[key] = v; refreshPrev(); }, hint);
    }
    var rangeInp = h('input', { class: 'inp', value: range, placeholder: 'ex.: 1-3, 5, 8-10' });
    rangeInp.addEventListener('input', function () { range = rangeInp.value; refreshPrev(); });
    var rangeBox = h('div', { class: 'fld', style: { display: 'none' } }, h('span', null, 'Páginas'), rangeInp);

    var scope = h('div', { class: 'fld' }, h('span', null, 'O que exportar'),
      U.seg([{ v: 'all', t: 'Tudo (' + n + ')' }, { v: 'cur', t: 'Só esta página' }, { v: 'range', t: 'Intervalo' }], 'all', function (v) {
        scopeSel = v; rangeBox.style.display = v === 'range' ? '' : 'none'; refreshPrev();
      }));

    var titleInp = h('input', { class: 'inp', value: o.title }); titleInp.addEventListener('input', function () { o.title = titleInp.value; refreshPrev(); });
    var authInp = h('input', { class: 'inp', value: o.author, placeholder: 'Nome (aparece no rodapé e nas propriedades)' }); authInp.addEventListener('input', function () { o.author = authInp.value; });

    var left = h('div', { class: 'exp-form' },
      scope, rangeBox,
      sel('Papel', PAPER_OPTS, 'paper'),
      sel('Orientação', [{ v: 'auto', t: 'Automática (como a página)' }, { v: 'portrait', t: 'Retrato' }, { v: 'landscape', t: 'Paisagem' }], 'orient'),
      sel('Ajuste da página no papel', [{ v: 'fit', t: 'Caber inteira' }, { v: 'width', t: 'Preencher a largura' }, { v: 'orig', t: 'Tamanho real (sem escala)' }], 'fit'),
      sel('Margem', [{ v: 0, t: 'Sem margem' }, { v: 5, t: '5 mm' }, { v: 10, t: '10 mm' }, { v: 15, t: '15 mm' }, { v: 20, t: '20 mm' }], 'margin'),
      sel('Qualidade da imagem', QUAL.map(function (x) { return { v: x.v, t: x.t }; }), 'q'),
      chk('Incluir linhas/quadriculado do modelo', 'tpl'),
      chk('Fundo branco (economiza tinta)', 'whiteBg', 'Só em páginas claras'),
      chk('Escala de cinza', 'gray'),
      chk('Moldura fina ao redor da página', 'frame'),
      chk('Cabeçalho (título + data)', 'header'),
      chk('Rodapé (autor + número da página)', 'footer'),
      chk('Marcadores de navegação (índice)', 'bookmarks', 'Um marcador por página no leitor de PDF'),
      h('label', { class: 'fld' }, h('span', null, 'Título do documento'), titleInp),
      h('label', { class: 'fld' }, h('span', null, 'Autor'), authInp)
    );
    var right = h('div', { class: 'exp-right' }, h('div', { class: 'exp-paper' }, prev), info);
    var prog = h('div', { class: 'progress', style: { display: 'none' } }, h('i'));
    var out = h('div', { class: 'exp-out' });
    var body = h('div', { class: 'exp-wrap' }, left, right);

    var m = U.modal('Exportar PDF', [body, prog, out], {
      cls: 'wide',
      buttons: [
        { text: 'Fechar', cls: 'ghost' },
        { text: 'PNG da página', cls: '', keep: true, onclick: async function () {
          var it = ctx.items[ctx.index], r = renderPaper(it, Object.assign({}, o, { paper: 'orig', header: false, footer: false, margin: 0 }), 0, 1, 2);
          var blob = await new Promise(function (res) { r.cv.toBlob(res, 'image/png'); });
          var ab = new Uint8Array(await blob.arrayBuffer());
          var rs = await saveFile(safeName(ctx.title + ' pagina ' + (ctx.index + 1), '.png'), ab, 'image/png');
          report(rs, 'PNG', ab.length);
        } },
        { text: 'Gerar PDF', cls: 'primary', keep: true, onclick: async function () {
          var list = chosen();
          if (!list.length) { U.toast('Selecione ao menos uma página'); return; }
          Object.assign(last, o); delete last.title; delete last.author;
          prog.style.display = ''; out.textContent = '';
          try {
            var bytes = await buildPDF(list, o, function (f) { prog.firstChild.style.width = Math.round(f * 100) + '%'; });
            G.__lastPDF = bytes;
            var rs = await saveFile(safeName(o.title, '.pdf'), bytes, 'application/pdf');
            report(rs, 'PDF', bytes.length);
          } catch (e) { out.textContent = 'Erro ao gerar o PDF: ' + e.message; }
          prog.style.display = 'none'; prog.firstChild.style.width = '0';
        } }
      ],
      onclose: function () { G.__lastPDF = null; }
    });
    function report(rs, kind, size) {
      var mb = size > 1048576 ? (size / 1048576).toFixed(1) + ' MB' : Math.round(size / 1024) + ' KB';
      if (rs.how === 'cancel') { out.textContent = ''; return; }
      out.textContent = kind + ' pronto (' + mb + ')' + (rs.how === 'native' ? ' — salvo em ' + rs.where : rs.how === 'share' ? ' — enviado para o menu de compartilhar' : ' — download iniciado');
    }
    refreshPrev();
    return m;
  }

  G.Files = { save: saveFile, safeName: safeName };
  G.Exporter = { open: open, buildPDF: buildPDF, renderPaper: renderPaper };
})(window);
