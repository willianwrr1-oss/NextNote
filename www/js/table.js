/* Tabela editável: objeto 'tb' da página, desenhado no canvas (sai no PDF e na miniatura).
   Toque numa célula abre a edição do texto e das linhas/colunas. Sobre a tabela ainda dá para escrever à mão. */
(function (G) {
  'use strict';
  var U = G.UI, h = U.h, R = G.Render;
  var Tb = G.Tb = {};
  var INK = '#1c2230', LINE = '#c4cad8';
  function uid() { return G.Store.uid(); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function fnt(sz, bold) { return (bold ? '700 ' : '400 ') + sz + 'px ' + (R.FONTS ? R.FONTS.sans : 'sans-serif'); }

  Tb.make = function (rows, cols, data) {
    var cells = [];
    for (var r = 0; r < rows; r++) { var row = []; for (var c = 0; c < cols; c++) row.push(data && data[r] && data[r][c] != null ? String(data[r][c]) : ''); cells.push(row); }
    var colsW = []; for (var i = 0; i < cols; i++) colsW.push(Math.max(70, Math.min(220, Math.round(640 / cols))));
    return { id: uid(), t: 'tb', x: 40, y: 40, sc: 1, cols: colsW, cells: cells, al: colsW.map(function () { return 'l'; }, 'l'), st: { hdr: true, hc: '#534AB7', zebra: true, fs: 15, total: false } };
  };
  /* texto colado de planilha (tabulações ou ponto e vírgula) → matriz */
  Tb.parsePaste = function (txt) {
    var lines = String(txt || '').replace(/\r/g, '').split('\n').filter(function (l) { return l.trim() !== ''; });
    if (!lines.length) return [];
    var sep = lines.some(function (l) { return l.indexOf('\t') >= 0; }) ? '\t' : (lines.some(function (l) { return l.indexOf(';') >= 0; }) ? ';' : null);
    return lines.map(function (l) { return sep ? l.split(sep).map(function (c) { return c.trim().replace(/^"|"$/g, ''); }) : [l.trim()]; });
  };
  Tb.fromMatrix = function (m) {
    var cols = Math.max.apply(null, m.map(function (r) { return r.length; }).concat([1]));
    var t = Tb.make(m.length, cols, m); Tb.autoWidths(t); return t;
  };
  Tb.num = function (s) { return G.Calc ? G.Calc.parseNum(s) : parseFloat(String(s).replace(',', '.')); };

  var mctx = null, LC = new WeakMap();
  Tb.drop = function (o) { LC.delete(o); };
  function wrap(text, font, maxw) {
    if (!mctx) mctx = document.createElement('canvas').getContext('2d');
    mctx.font = font; var out = [];
    String(text || '').split('\n').forEach(function (para) {
      var words = para.split(/\s+/), cur = '';
      words.forEach(function (w) {
        var t = cur ? cur + ' ' + w : w;
        if (cur && mctx.measureText(t).width > maxw) { out.push(cur); cur = w; } else cur = t;
        while (mctx.measureText(cur).width > maxw && cur.length > 1) { var k = cur.length; while (k > 1 && mctx.measureText(cur.slice(0, k)).width > maxw) k--; out.push(cur.slice(0, k)); cur = cur.slice(k); }
      });
      out.push(cur);
    });
    return out;
  }
  function totals(o) {
    var out = [];
    for (var c = 0; c < o.cols.length; c++) {
      var sum = 0, n = 0;
      for (var r = (o.st.hdr ? 1 : 0); r < o.cells.length; r++) { var v = Tb.num(o.cells[r][c]); if (!isNaN(v)) { sum += v; n++; } }
      out.push(n ? sum.toLocaleString('pt-BR', { maximumFractionDigits: 4 }) : '');
    }
    return out;
  }
  function layout(o) {
    var L = LC.get(o); if (L) return L;
    var sc = o.sc || 1, u = (o.st.fs || 15) * sc, px = u * 0.6, py = u * 0.5, lh = u * 1.3;
    var xs = [0], i; for (i = 0; i < o.cols.length; i++) xs.push(xs[i] + o.cols[i] * sc);
    var rows = [], ys = [0], rs = o.cells.slice();
    if (o.st.total) rs = rs.concat([totals(o).map(function (t, c) { return c === 0 && !t ? 'Total' : t; })]);
    rs.forEach(function (row, r) {
      var head = o.st.hdr && r === 0, tot = o.st.total && r === rs.length - 1, mx = 1, lines = [];
      row.forEach(function (t, c) { var ls = wrap(t, fnt(u, head || tot), o.cols[c] * sc - 2 * px); lines.push(ls); if (ls.length > mx) mx = ls.length; });
      rows.push({ lines: lines, head: head, tot: tot }); ys.push(ys[r] + Math.max(u * 2.3, mx * lh + 2 * py));
    });
    L = { u: u, px: px, py: py, lh: lh, xs: xs, ys: ys, rows: rows, W: xs[xs.length - 1], H: ys[ys.length - 1] };
    LC.set(o, L); return L;
  }
  Tb.layout = layout;
  Tb.bbox = function (o) { var L = layout(o); return { x0: o.x, y0: o.y, x1: o.x + L.W, y1: o.y + L.H }; };
  Tb.draw = function (ctx, o) {
    var L = layout(o), st = o.st; ctx.save(); ctx.translate(o.x, o.y); ctx.textBaseline = 'middle';
    L.rows.forEach(function (row, r) {
      var y0 = L.ys[r], y1 = L.ys[r + 1];
      if (row.head) { ctx.fillStyle = st.hc; ctx.fillRect(0, y0, L.W, y1 - y0); }
      else if (row.tot) { ctx.fillStyle = '#e8ebf2'; ctx.fillRect(0, y0, L.W, y1 - y0); }
      else { ctx.fillStyle = (st.zebra && ((r - (st.hdr ? 1 : 0)) % 2 === 1)) ? '#f3f5f9' : '#ffffff'; ctx.fillRect(0, y0, L.W, y1 - y0); }
      row.lines.forEach(function (ls, c) {
        ctx.font = fnt(L.u, row.head || row.tot); ctx.fillStyle = row.head ? '#fff' : INK;
        var al = o.al && o.al[c] || 'l', ax = al === 'r' ? L.xs[c + 1] - L.px : al === 'c' ? (L.xs[c] + L.xs[c + 1]) / 2 : L.xs[c] + L.px;
        ctx.textAlign = al === 'r' ? 'right' : al === 'c' ? 'center' : 'left';
        var top = (y0 + y1) / 2 - (ls.length - 1) * L.lh / 2;
        ls.forEach(function (t, q) { ctx.fillText(t, ax, top + q * L.lh); });
      });
    });
    ctx.textAlign = 'left'; ctx.strokeStyle = LINE; ctx.lineWidth = 1.2; ctx.beginPath();
    L.ys.forEach(function (y) { ctx.moveTo(0, y); ctx.lineTo(L.W, y); }); L.xs.forEach(function (x) { ctx.moveTo(x, 0); ctx.lineTo(x, L.H); }); ctx.stroke();
    ctx.strokeStyle = '#8a94a6'; ctx.lineWidth = 1.8; ctx.strokeRect(0, 0, L.W, L.H); ctx.restore();
  };
  Tb.hit = function (o, x, y) {
    var L = layout(o), lx = x - o.x, ly = y - o.y; if (lx < 0 || ly < 0 || lx > L.W || ly > L.H) return null;
    var c = 0, r = 0; while (c < L.xs.length - 2 && lx > L.xs[c + 1]) c++; while (r < L.ys.length - 2 && ly > L.ys[r + 1]) r++;
    if (r >= o.cells.length) return null; return { z: 'cell', r: r, c: c };
  };
  Tb.autoWidths = function (o) {
    if (!mctx) mctx = document.createElement('canvas').getContext('2d');
    var u = o.st.fs || 15; mctx.font = fnt(u, true);
    for (var c = 0; c < o.cols.length; c++) {
      var mx = 60; for (var r = 0; r < o.cells.length; r++) { var w = mctx.measureText(String(o.cells[r][c] || '').split('\n').sort(function (a, b) { return b.length - a.length; })[0]).width + u * 1.4; if (w > mx) mx = w; }
      o.cols[c] = Math.min(320, Math.round(mx));
    }
  };
  Tb.toCsv = function (o) { return '\ufeff' + o.cells.map(function (r) { return r.map(function (c) { c = String(c == null ? '' : c); return /[;"\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(';'); }).join('\r\n'); };
  Tb.text = function (o) { return o.cells.map(function (r) { return r.join(' '); }).join(' \n '); };

  /* ---------- edição ---------- */
  function addRow(o, at) { var row = o.cells[0].map(function () { return ''; }); o.cells.splice(at, 0, row); }
  function addCol(o, at) { o.cols.splice(at, 0, 110); o.al.splice(at, 0, 'l'); o.cells.forEach(function (r) { r.splice(at, 0, ''); }); }
  /* toque numa célula: texto + estrutura */
  Tb.editCell = function (eng, o, z) {
    var ta = h('textarea', { class: 'inp', rows: 4 }); ta.value = o.cells[z.r][z.c] || '';
    var m;
    function act(fn, close) { return function () { var v = ta.value; eng.ckApply(o, function (t) { t.cells[z.r][z.c] = v; fn(t); }); if (close !== false) m.close(); }; }
    var bar = h('div', { class: 'tbx-bar' },
      h('button', { class: 'btn small', text: '+ Linha acima', onclick: act(function (t) { addRow(t, z.r); }) }), h('button', { class: 'btn small', text: '+ Linha abaixo', onclick: act(function (t) { addRow(t, z.r + 1); }) }),
      h('button', { class: 'btn small', text: '+ Coluna à esquerda', onclick: act(function (t) { addCol(t, z.c); }) }), h('button', { class: 'btn small', text: '+ Coluna à direita', onclick: act(function (t) { addCol(t, z.c + 1); }) }),
      o.cells.length > 1 ? h('button', { class: 'btn small danger', text: 'Excluir linha', onclick: act(function (t) { t.cells.splice(z.r, 1); }) }) : null,
      o.cols.length > 1 ? h('button', { class: 'btn small danger', text: 'Excluir coluna', onclick: act(function (t) { t.cols.splice(z.c, 1); t.al.splice(z.c, 1); t.cells.forEach(function (r) { r.splice(z.c, 1); }); }) }) : null);
    m = U.modal('Célula ' + (z.r + 1) + ' × ' + (z.c + 1), h('div', { class: 'form' }, h('label', { class: 'fld' }, h('span', null, 'Texto da célula'), ta), bar), { cls: 'small', buttons: [
      { text: 'Cancelar', cls: 'ghost' }, { text: 'Estilo da tabela…', cls: 'ghost', keep: true, onclick: function () { m.close(); Tb.style(eng, o); } }, { text: 'Salvar', cls: 'primary', onclick: function () { var v = ta.value; eng.ckApply(o, function (t) { t.cells[z.r][z.c] = v; }); } }] });
    setTimeout(function () { ta.focus(); }, 60);
  };
  Tb.style = function (eng, o) {
    var c = clone(o), paste = h('textarea', { class: 'inp', rows: 4, placeholder: 'Cole aqui as células copiadas do Excel ou da planilha' });
    var cols = h('div', { class: 'tbx-cols' });
    function drawCols() {
      cols.innerHTML = '';
      c.cols.forEach(function (w, i) {
        var wi = h('input', { class: 'inp sm', type: 'text', inputmode: 'numeric', value: String(w) }); wi.addEventListener('input', function () { var n = parseInt(wi.value, 10); if (n >= 30) c.cols[i] = n; });
        var sel = h('select', { class: 'inp sm' }, [['l', 'Esquerda'], ['c', 'Centro'], ['r', 'Direita']].map(function (a) { var op = h('option', { value: a[0], text: a[1] }); if ((c.al[i] || 'l') === a[0]) op.selected = true; return op; }));
        sel.addEventListener('change', function () { c.al[i] = sel.value; });
        cols.appendChild(h('div', { class: 'tbx-col' }, h('b', null, 'Coluna ' + (i + 1)), wi, sel));
      });
    }
    drawCols();
    var body = h('div', { class: 'form' },
      h('div', { class: 'fld' }, h('span', null, 'Tamanho do texto'), U.seg([{ v: 13, t: 'Pequeno' }, { v: 15, t: 'Médio' }, { v: 18, t: 'Grande' }], c.st.fs || 15, function (v) { c.st.fs = +v; })),
      h('div', { class: 'fld' }, h('span', null, 'Cor do cabeçalho'), G.App.swatches(['#534AB7', '#2f6fdb', '#12908e', '#2e9e6b', '#d9534f', '#344054'], c.st.hc, function (v) { c.st.hc = v; })),
      U.switchRow('Primeira linha é cabeçalho', c.st.hdr, function (v) { c.st.hdr = v; }), U.switchRow('Linhas alternadas', c.st.zebra, function (v) { c.st.zebra = v; }), U.switchRow('Linha de total (soma das colunas numéricas)', c.st.total, function (v) { c.st.total = v; }),
      h('div', { class: 'fld' }, h('span', null, 'Largura (px) e alinhamento das colunas'), cols),
      h('button', { class: 'btn small', text: 'Ajustar colunas ao conteúdo', onclick: function () { Tb.autoWidths(c); drawCols(); } }),
      h('div', { class: 'fld' }, h('span', null, 'Substituir o conteúdo por dados colados'), paste),
      h('button', { class: 'btn small', text: 'Exportar CSV', onclick: async function () { try { var r = await G.Files.save(G.Files.safeName('Tabela', '.csv'), Tb.toCsv(c), 'text/csv'); if (r.how !== 'cancel') U.toast('Arquivo gerado'); } catch (e) { U.toast('Não consegui salvar', 3000); } } }));
    U.modal('Estilo da tabela', body, { cls: 'wide', buttons: [{ text: 'Cancelar', cls: 'ghost' }, { text: 'Aplicar', cls: 'primary', onclick: function () {
      var m = Tb.parsePaste(paste.value);
      eng.ckApply(o, function (t) {
        var keep = { x: t.x, y: t.y, id: t.id, sc: t.sc }; Object.keys(t).forEach(function (k) { delete t[k]; }); Object.assign(t, c, keep);
        if (m.length) { var n = Tb.fromMatrix(m); t.cells = n.cells; t.cols = n.cols; t.al = n.al; }
      });
    } }] });
  };
  /* janela de inserção: tamanho em branco ou colar da planilha */
  Tb.insertDialog = function (onCreate) {
    var rows = 4, cols = 3, paste = h('textarea', { class: 'inp', rows: 5, placeholder: 'Ou cole aqui células do Excel (separadas por tabulação)' });
    var body = h('div', { class: 'form' },
      h('div', { class: 'tgrid g2' }, h('label', { class: 'fld' }, h('span', null, 'Linhas'), (function () { var i = h('input', { class: 'inp', type: 'number', min: 1, max: 60, value: rows }); i.addEventListener('input', function () { rows = Math.max(1, Math.min(60, +i.value || 1)); }); return i; })()),
        h('label', { class: 'fld' }, h('span', null, 'Colunas'), (function () { var i = h('input', { class: 'inp', type: 'number', min: 1, max: 12, value: cols }); i.addEventListener('input', function () { cols = Math.max(1, Math.min(12, +i.value || 1)); }); return i; })())), paste);
    U.modal('Inserir tabela', body, { cls: 'small', buttons: [{ text: 'Cancelar', cls: 'ghost' }, { text: 'Inserir', cls: 'primary', onclick: function () {
      var m = Tb.parsePaste(paste.value); onCreate(m.length ? Tb.fromMatrix(m) : Tb.make(rows, cols));
    } }] });
  };
})(window);
