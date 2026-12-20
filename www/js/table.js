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


  /* ---------- tabelas com cálculo automático (FMEA, Pareto, Orçamento) ---------- */
  var KINDS = { blank: 'Em branco', fmea: 'FMEA (RPN automático)', pareto: 'Pareto (% e acumulado automáticos)', budget: 'Orçamento (diferença e total automáticos)' };
  Tb.KINDS = KINDS;
  function fnum(n, d) { return n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  Tb.preset = function (kind) {
    var t;
    if (kind === 'fmea') {
      t = Tb.make(4, 11, [['Etapa', 'Modo de falha', 'Efeito', 'S', 'Causa', 'O', 'Controle atual', 'D', 'RPN', 'Ação recomendada', 'Resp./Prazo']]);
      t.cols = [100, 110, 100, 34, 100, 34, 100, 34, 50, 120, 84]; t.al = ['l', 'l', 'l', 'c', 'l', 'c', 'l', 'c', 'c', 'l', 'l']; t.st.fs = 12; t.st.lim = 100; t.kind = 'fmea';
    } else if (kind === 'pareto') {
      t = Tb.make(7, 4, [['Defeito', 'Qtd', '%', '% acum.']]);
      t.cols = [200, 80, 80, 90]; t.al = ['l', 'r', 'r', 'r']; t.kind = 'pareto'; t.st.total = false;
    } else if (kind === 'budget') {
      t = Tb.make(7, 4, [['Categoria', 'Previsto', 'Realizado', 'Diferença'], ['Moradia'], ['Alimentação'], ['Transporte'], ['Saúde'], ['Lazer'], ['Outros']]);
      t.cols = [190, 100, 100, 100]; t.al = ['l', 'r', 'r', 'r']; t.kind = 'budget'; t.st.total = true;
    } else return Tb.make(4, 3);
    return t;
  };
  Tb.isComputed = function (o, r, c) {
    if (r === 0 && o.st.hdr) return false;
    return (o.kind === 'fmea' && c === 8) || (o.kind === 'pareto' && c >= 2) || (o.kind === 'budget' && c === 3);
  };
  function cellsOf(o) {
    var m = o.cells.map(function (r) { return r.slice(); });
    if (!o.kind) return m;
    var r;
    if (o.kind === 'fmea') {
      for (r = 1; r < m.length; r++) { var S = Tb.num(m[r][3]), O = Tb.num(m[r][5]), D = Tb.num(m[r][7]); m[r][8] = (!isNaN(S) && !isNaN(O) && !isNaN(D)) ? String(Math.round(S * O * D)) : ''; }
    } else if (o.kind === 'pareto') {
      var tot = 0, ac = 0; for (r = 1; r < m.length; r++) { var q = Tb.num(m[r][1]); if (!isNaN(q) && q > 0) tot += q; }
      for (r = 1; r < m.length; r++) { var q2 = Tb.num(m[r][1]); if (!isNaN(q2) && q2 > 0 && tot) { ac += q2; m[r][2] = fnum(q2 / tot * 100, 1) + '%'; m[r][3] = fnum(ac / tot * 100, 1) + '%'; } else { m[r][2] = ''; m[r][3] = ''; } }
    } else if (o.kind === 'budget') {
      for (r = 1; r < m.length; r++) { var a = Tb.num(m[r][1]), b = Tb.num(m[r][2]); m[r][3] = (!isNaN(a) && !isNaN(b)) ? fnum(b - a, 2) : ''; }
    }
    return m;
  }
  Tb.cellsOf = cellsOf;
  /* cor de fundo de células calculadas (null = normal) */
  function tint(o, r, c, val) {
    if (r === 0 && o.st.hdr) return null;
    if (o.kind === 'fmea') {
      var lim = o.st.lim || 100;
      if (c === 8 && val !== '') { var v = +val; return v >= lim ? '#f8c9c4' : v >= lim / 2 ? '#fde6b0' : '#cdeedb'; }
      if (c === 3 && Tb.num(val) >= 9) return '#f8c9c4';
    }
    if (o.kind === 'budget' && c === 3 && val !== '') { var d = Tb.num(val); return d > 0 ? '#f8c9c4' : '#cdeedb'; }
    return null;
  }
  /* depois de editar: Pareto fica sempre em ordem decrescente */
  Tb.normalize = function (o) {
    if (o.kind !== 'pareto') return;
    var head = o.st.hdr ? [o.cells[0]] : [], rest = o.cells.slice(head.length);
    rest.sort(function (a, b) { var x = Tb.num(a[1]), y = Tb.num(b[1]); x = isNaN(x) ? -1 : x; y = isNaN(y) ? -1 : y; return y - x; });
    o.cells = head.concat(rest);
  };
  /* risco resumido para a lista de textos da busca e relatórios */
  Tb.fmeaTop = function (o) { var m = cellsOf(o), best = null; for (var r = 1; r < m.length; r++) { var v = +m[r][8]; if (m[r][8] !== '' && (!best || v > best.v)) best = { v: v, r: r }; } return best; };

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
    var out = [], cells = cellsOf(o);
    for (var c = 0; c < o.cols.length; c++) {
      var sum = 0, n = 0;
      for (var r = (o.st.hdr ? 1 : 0); r < cells.length; r++) { var v = Tb.num(cells[r][c]); if (!isNaN(v)) { sum += v; n++; } }
      out.push(n ? sum.toLocaleString('pt-BR', { maximumFractionDigits: 4 }) : '');
    }
    return out;
  }
  function layout(o) {
    var L = LC.get(o); if (L) return L;
    var sc = o.sc || 1, u = (o.st.fs || 15) * sc, px = u * 0.6, py = u * 0.5, lh = u * 1.3;
    var xs = [0], i; for (i = 0; i < o.cols.length; i++) xs.push(xs[i] + o.cols[i] * sc);
    var rows = [], ys = [0], rs = cellsOf(o);
    if (o.st.total) rs = rs.concat([totals(o).map(function (t, c) { return c === 0 && !t ? 'Total' : t; })]);
    rs.forEach(function (row, r) {
      var head = o.st.hdr && r === 0, tot = o.st.total && r === rs.length - 1, mx = 1, lines = [];
      row.forEach(function (t, c) { var ls = wrap(t, fnt(u, head || tot), o.cols[c] * sc - 2 * px); lines.push(ls); if (ls.length > mx) mx = ls.length; });
      rows.push({ lines: lines, head: head, tot: tot }); ys.push(ys[r] + Math.max(u * 2.3, mx * lh + 2 * py));
    });
    var TH = ys[ys.length - 1];
    L = { u: u, px: px, py: py, lh: lh, xs: xs, ys: ys, rows: rows, W: xs[xs.length - 1], TH: TH, H: TH + (o.kind === 'pareto' ? 250 * sc + 16 : 0) };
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
      if (o.kind) row.lines.forEach(function (ls, c) { var tn = tint(o, r, c, ls.join(' ').trim()); if (tn) { ctx.fillStyle = tn; ctx.fillRect(L.xs[c], y0, L.xs[c + 1] - L.xs[c], y1 - y0); } });
      row.lines.forEach(function (ls, c) {
        ctx.font = fnt(L.u, row.head || row.tot); ctx.fillStyle = row.head ? '#fff' : INK;
        var al = o.al && o.al[c] || 'l', ax = al === 'r' ? L.xs[c + 1] - L.px : al === 'c' ? (L.xs[c] + L.xs[c + 1]) / 2 : L.xs[c] + L.px;
        ctx.textAlign = al === 'r' ? 'right' : al === 'c' ? 'center' : 'left';
        var top = (y0 + y1) / 2 - (ls.length - 1) * L.lh / 2;
        ls.forEach(function (t, q) { ctx.fillText(t, ax, top + q * L.lh); });
      });
    });
    ctx.textAlign = 'left'; ctx.strokeStyle = LINE; ctx.lineWidth = 1.2; ctx.beginPath();
    L.ys.forEach(function (y) { ctx.moveTo(0, y); ctx.lineTo(L.W, y); }); L.xs.forEach(function (x) { ctx.moveTo(x, 0); ctx.lineTo(x, L.TH); }); ctx.stroke();
    ctx.strokeStyle = '#8a94a6'; ctx.lineWidth = 1.8; ctx.strokeRect(0, 0, L.W, L.TH);
    if (o.kind === 'pareto') paretoChart(ctx, o, L);
    ctx.restore();
  };
  
  /* gráfico de Pareto: barras em ordem decrescente + linha de % acumulado + referência de 80% */
  function paretoChart(ctx, o, L) {
    var m = cellsOf(o), data = [], r, tot = 0;
    for (r = 1; r < m.length; r++) { var q = Tb.num(m[r][1]); if (!isNaN(q) && q > 0) { data.push({ n: m[r][0] || ('#' + r), q: q }); tot += q; } }
    var top = L.TH + 18, hgt = L.H - L.TH - 18, W = L.W, pl = 44, pr = 44, pt = 12, pb = 46, cw = W - pl - pr, ch = hgt - pt - pb;
    ctx.save(); ctx.translate(0, top);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, hgt); ctx.strokeStyle = LINE; ctx.lineWidth = 1; ctx.strokeRect(0, 0, W, hgt);
    ctx.font = '600 11px sans-serif'; ctx.fillStyle = '#667085'; ctx.textBaseline = 'middle';
    if (!data.length || !tot) { ctx.textAlign = 'center'; ctx.fillText('Preencha a coluna Qtd para ver o gráfico de Pareto', W / 2, hgt / 2); ctx.restore(); return; }
    var maxq = tot, i;
    ctx.strokeStyle = '#e4e7ec'; ctx.beginPath(); for (i = 0; i <= 5; i++) { var gy = pt + ch * i / 5; ctx.moveTo(pl, gy); ctx.lineTo(pl + cw, gy); } ctx.stroke();
    ctx.textAlign = 'right'; for (i = 0; i <= 5; i++) ctx.fillText(String(Math.round(maxq * (5 - i) / 5 * 10) / 10).replace('.', ','), pl - 6, pt + ch * i / 5);
    ctx.textAlign = 'left'; for (i = 0; i <= 5; i++) ctx.fillText((100 - i * 20) + '%', pl + cw + 6, pt + ch * i / 5);
    var bw = Math.min(70, cw / data.length * 0.7), acc = 0, pts = [];
    data.forEach(function (d, k) {
      var cx = pl + cw * (k + 0.5) / data.length, bh = ch * d.q / maxq;
      ctx.fillStyle = k < 3 ? '#534AB7' : '#9aa6d6'; ctx.fillRect(cx - bw / 2, pt + ch - bh, bw, bh);
      acc += d.q; pts.push([cx, pt + ch * (1 - acc / tot)]);
      ctx.fillStyle = '#344054'; ctx.textAlign = 'center'; ctx.font = '600 10.5px sans-serif';
      var lbl = d.n.length > 12 ? d.n.slice(0, 11) + '…' : d.n; ctx.fillText(lbl, cx, pt + ch + 14);
    });
    ctx.strokeStyle = '#d9534f'; ctx.lineWidth = 2; ctx.beginPath(); pts.forEach(function (p, k) { if (k) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.stroke();
    ctx.fillStyle = '#d9534f'; pts.forEach(function (p) { ctx.beginPath(); ctx.arc(p[0], p[1], 3.5, 0, 6.2832); ctx.fill(); });
    ctx.strokeStyle = '#12908e'; ctx.setLineDash([6, 4]); ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(pl, pt + ch * 0.2); ctx.lineTo(pl + cw, pt + ch * 0.2); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }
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
  Tb.toCsv = function (o) { return '\ufeff' + cellsOf(o).map(function (r) { return r.map(function (c) { c = String(c == null ? '' : c); return /[;"\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(';'); }).join('\r\n'); };
  Tb.text = function (o) { return cellsOf(o).map(function (r) { return r.join(' '); }).join(' \n '); };

  /* ---------- edição ---------- */
  function addRow(o, at) { var row = o.cells[0].map(function () { return ''; }); o.cells.splice(at, 0, row); }
  function addCol(o, at) { o.cols.splice(at, 0, 110); o.al.splice(at, 0, 'l'); o.cells.forEach(function (r) { r.splice(at, 0, ''); }); }
  /* toque numa célula: texto + estrutura */
  Tb.editCell = function (eng, o, z) {
    var comp = Tb.isComputed(o, z.r, z.c);
    if (comp) { U.toast(o.kind === 'fmea' ? 'RPN = S × O × D, calculado automaticamente' : 'Valor calculado automaticamente'); return; }
    var ta = h('textarea', { class: 'inp', rows: 4 }); ta.value = o.cells[z.r][z.c] || '';
    var m;
    function act(fn, close) { return function () { var v = ta.value; eng.ckApply(o, function (t) { t.cells[z.r][z.c] = v; fn(t); Tb.normalize(t); }); if (close !== false) m.close(); }; }
    var bar = h('div', { class: 'tbx-bar' },
      h('button', { class: 'btn small', text: '+ Linha acima', onclick: act(function (t) { addRow(t, z.r); }) }), h('button', { class: 'btn small', text: '+ Linha abaixo', onclick: act(function (t) { addRow(t, z.r + 1); }) }),
      h('button', { class: 'btn small', text: '+ Coluna à esquerda', onclick: act(function (t) { addCol(t, z.c); }) }), h('button', { class: 'btn small', text: '+ Coluna à direita', onclick: act(function (t) { addCol(t, z.c + 1); }) }),
      o.cells.length > 1 ? h('button', { class: 'btn small danger', text: 'Excluir linha', onclick: act(function (t) { t.cells.splice(z.r, 1); }) }) : null,
      o.cols.length > 1 ? h('button', { class: 'btn small danger', text: 'Excluir coluna', onclick: act(function (t) { t.cols.splice(z.c, 1); t.al.splice(z.c, 1); t.cells.forEach(function (r) { r.splice(z.c, 1); }); }) }) : null);
    m = U.modal('Célula ' + (z.r + 1) + ' × ' + (z.c + 1), h('div', { class: 'form' }, h('label', { class: 'fld' }, h('span', null, 'Texto da célula'), ta), bar), { cls: 'small', buttons: [
      { text: 'Cancelar', cls: 'ghost' }, { text: 'Estilo da tabela…', cls: 'ghost', keep: true, onclick: function () { m.close(); Tb.style(eng, o); } }, { text: 'Salvar', cls: 'primary', onclick: function () { var v = ta.value; eng.ckApply(o, function (t) { t.cells[z.r][z.c] = v; Tb.normalize(t); }); } }] });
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
      c.kind === 'fmea' ? U.slider('RPN a partir do qual fica vermelho', 20, 500, 10, c.st.lim || 100, function (v) { c.st.lim = v; }) : null,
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
  Tb.insertDialog = function (onCreate, pw) {
    var kind = 'blank', rows = 4, cols = 3, paste = h('textarea', { class: 'inp', rows: 5, placeholder: 'Ou cole aqui células do Excel (separadas por tabulação)' });
    var body = h('div', { class: 'form' },
      h('div', { class: 'fld' }, h('span', null, 'Tipo'), (function () { var s2 = h('select', { class: 'inp' }, Object.keys(KINDS).map(function (k) { return h('option', { value: k, text: KINDS[k] }); })); s2.addEventListener('change', function () { kind = s2.value; }); return s2; })()),
      h('div', { class: 'tgrid g2' }, h('label', { class: 'fld' }, h('span', null, 'Linhas'), (function () { var i = h('input', { class: 'inp', type: 'number', min: 1, max: 60, value: rows }); i.addEventListener('input', function () { rows = Math.max(1, Math.min(60, +i.value || 1)); }); return i; })()),
        h('label', { class: 'fld' }, h('span', null, 'Colunas'), (function () { var i = h('input', { class: 'inp', type: 'number', min: 1, max: 12, value: cols }); i.addEventListener('input', function () { cols = Math.max(1, Math.min(12, +i.value || 1)); }); return i; })())), paste);
    U.modal('Inserir tabela', body, { cls: 'small', buttons: [{ text: 'Cancelar', cls: 'ghost' }, { text: 'Inserir', cls: 'primary', onclick: function () {
      var m = Tb.parsePaste(paste.value), t = m.length ? Tb.fromMatrix(m) : (kind !== 'blank' ? Tb.preset(kind) : Tb.make(rows, cols));
      if (m.length && kind !== 'blank') { var pr = Tb.preset(kind); t.kind = pr.kind; t.al = t.cols.map(function (_, i) { return pr.al[i] || 'l'; }); t.st.total = pr.st.total; t.st.lim = pr.st.lim; }
      var wsum = t.cols.reduce(function (a, b) { return a + b; }, 0); if (pw && wsum > pw - 70) t.sc = Math.round((pw - 70) / wsum * 100) / 100;
      onCreate(t);
    } }] });
  };
})(window);
