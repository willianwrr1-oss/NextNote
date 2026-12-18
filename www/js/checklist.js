/* Checklist interativo: objeto 'ck' da página, desenhado no próprio caderno e marcado com um toque
   (caneta ou dedo). Inclui o cálculo de resultado, a janela de criação/edição e os modelos. */
(function (G) {
  'use strict';
  var U = G.UI, h = U.h, I = U.icon, R = G.Render;
  var Ck = G.Ck = {};

  var KINDS = [
    { v: 'chk', t: 'Caixa de marcar' }, { v: 'okn', t: 'OK / NOK / NA' }, { v: 'yn', t: 'Sim / Não' },
    { v: 'sc', t: 'Nota de 1 a 5' }, { v: 'num', t: 'Número medido' }, { v: 'txt', t: 'Texto curto' }
  ];
  Ck.KINDS = KINDS;
  var HDR = [['resp', 'Responsável'], ['data', 'Data'], ['local', 'Local / setor'], ['doc', 'Documento / revisão']];
  var GREEN = '#2e9e6b', RED = '#d9534f', GRAY = '#8a94a6', INK = '#1c2230', LINE = '#d5dae4', SOFT = '#f3f5f9';
  function uid() { return G.Store.uid(); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function fnt(sz, bold, ital) { return (ital ? 'italic ' : '') + (bold ? '700 ' : '400 ') + sz + 'px ' + (R.FONTS ? R.FONTS.sans : 'sans-serif'); }

  /* ---------------- modelo de dados ---------------- */
  Ck.blank = function () {
    return { id: uid(), t: 'ck', x: 40, y: 40, w: 700, sc: 1, title: 'Checklist', hdr: { resp: true, data: true, local: false, doc: false }, hv: {},
      st: { box: 'sq', col: '#534AB7', strike: true, prog: true, res: true, num: false, stamp: false, fs: 15, thr: 100, nokNote: false }, items: [], hist: [] };
  };
  Ck.newItem = function (kind, text, lv) { return { id: uid(), x: text || '', k: kind || 'chk', lv: lv ? 1 : 0, crit: 0, req: 0, v: null, note: '', due: '', mn: null, mx: null, un: '', ts: 0 }; };
  function norm(o) { /* garante campos de objetos vindos de versões antigas */
    if (!o.st) o.st = {}; if (!o.hdr) o.hdr = {}; if (!o.hv) o.hv = {}; if (!o.items) o.items = []; if (!o.hist) o.hist = [];
    return o;
  }

  /* ---------------- resultado ---------------- */
  function itemState(it) {
    var v = it.v;
    switch (it.k) {
      case 'chk': return v === 1 ? 'ok' : 'open';
      case 'okn': return v === 'ok' ? 'ok' : v === 'nok' ? 'nok' : v === 'na' ? 'na' : 'open';
      case 'yn': return v === 'y' ? 'ok' : v === 'n' ? 'nok' : 'open';
      case 'sc': return typeof v === 'number' ? ((it.mn != null && v < it.mn) ? 'nok' : 'ok') : 'open';
      case 'num': if (typeof v !== 'number') return 'open'; if ((it.mn != null && v < it.mn) || (it.mx != null && v > it.mx)) return 'nok'; return 'ok';
      case 'txt': return (v && String(v).trim()) ? 'ok' : 'open';
    }
    return 'open';
  }
  Ck.itemState = itemState;
  Ck.stats = function (o) {
    norm(o);
    var s = { total: 0, done: 0, ok: 0, nok: 0, na: 0, critNok: 0, conf: false };
    o.items.forEach(function (it) {
      if (it.k === 'sec') return;
      if (it.k === 'txt' && !it.req) return;
      if (it.k === 'okn' || it.k === 'yn' || it.k === 'num' || it.k === 'sc') s.conf = true;
      s.total++;
      var st = itemState(it);
      if (st === 'open') return;
      s.done++; s[st]++; if (st === 'nok' && it.crit) s.critNok++;
    });
    s.pct = s.total ? Math.round(s.done / s.total * 100) : 0;
    var judged = s.ok + s.nok; s.score = judged ? s.ok / judged * 100 : 100;
    var thr = o.st.thr != null ? o.st.thr : 100;
    if (s.critNok) { s.status = 'bad'; s.label = 'REPROVADO'; }
    else if (!s.total) { s.status = 'open'; s.label = 'SEM ITENS'; }
    else if (s.done < s.total) { s.status = 'open'; s.label = 'EM ANDAMENTO'; }
    else if (!s.conf) { s.status = 'ok'; s.label = 'CONCLUÍDO'; }
    else if (s.score + 1e-9 >= thr) { s.status = 'ok'; s.label = 'APROVADO'; }
    else { s.status = 'bad'; s.label = 'REPROVADO'; }
    return s;
  };

  /* ---------------- layout ---------------- */
  var mctx = null, LC = new WeakMap();
  Ck.drop = function (o) { LC.delete(o); };
  function wrap(text, font, maxw) {
    if (!mctx) mctx = document.createElement('canvas').getContext('2d');
    mctx.font = font; var out = [];
    String(text || '').split('\n').forEach(function (para) {
      var words = para.split(/\s+/), cur = '';
      words.forEach(function (w) {
        var t = cur ? cur + ' ' + w : w;
        if (cur && mctx.measureText(t).width > maxw) { out.push(cur); cur = w; } else cur = t;
      });
      out.push(cur);
    });
    return out;
  }
  function fmtStamp(ts) { var d = new Date(ts), p = function (n) { return (n < 10 ? '0' : '') + n; }; return p(d.getDate()) + '/' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); }
  function fmtDue(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; }
  function todayISO() { var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }

  function layout(o) {
    var c = LC.get(o); if (c) return c;
    norm(o);
    var st = o.st, u = (st.fs || 15) * (o.sc || 1), W = Math.max(u * 14, o.w), p = u * 0.9, y = 0, zones = [], rows = [], n = 0;
    var L = { u: u, W: W, p: p, zones: zones, rows: rows };
    L.title = { y: 0, h: u * 2.6 }; y = L.title.h;
    var fields = HDR.filter(function (f) { return o.hdr[f[0]]; });
    L.fields = [];
    if (fields.length) {
      var cols = fields.length === 1 ? 1 : 2, fw = (W - 2 * p - (cols - 1) * p) / cols, fh = u * 2.6; y += p * 0.7;
      fields.forEach(function (f, i) {
        var cx = p + (i % cols) * (fw + p), cy = y + Math.floor(i / cols) * fh;
        L.fields.push({ k: f[0], t: f[1], x: cx, y: cy, w: fw, h: fh });
        zones.push({ x: cx, y: cy, w: fw, h: fh, z: 'hdr', f: f[0] });
      });
      y += Math.ceil(fields.length / cols) * fh + p * 0.3;
    }
    if (st.prog) { L.prog = { y: y + u * 0.2, h: u * 0.5 }; y += u * 1.2; }
    y += u * 0.2;
    o.items.forEach(function (it, i) {
      var r = { i: i, y: y, it: it }, k = it.k;
      if (k === 'sec') { r.h = u * 2.3; r.lines = [it.x]; y += r.h; rows.push(r); return; }
      var ind = it.lv ? u * 1.7 : 0, left = p + ind, boxW = k === 'chk' ? u * 1.55 : 0;
      var aw = k === 'okn' ? u * 9.9 : k === 'yn' ? u * 6.6 : k === 'sc' ? u * 9.6 : k === 'num' ? u * 7.6 : k === 'txt' ? u * 11 : 0;
      var tx = left + (boxW ? boxW + u * 0.75 : 0), maxw = W - p - tx - (aw ? aw + u * 0.7 : 0);
      var label = (st.num ? (++n) + '. ' : '') + it.x;
      r.lines = wrap(label, fnt(u, k === 'chk' ? false : false), Math.max(u * 5, maxw));
      var th = r.lines.length * u * 1.3, mainH = Math.max(u * 2.3, th + u * 0.9);
      r.meta = [];
      if (it.note) wrap('Obs.: ' + it.note, fnt(u * 0.82, false, true), W - p - tx).forEach(function (t) { r.meta.push({ t: t, c: '#5b6477', f: fnt(u * 0.82, false, true) }); });
      var dueTxt = it.due ? 'Prazo: ' + fmtDue(it.due) : '', over = it.due && it.due < todayISO() && itemState(it) === 'open';
      var stamp = (st.stamp && it.ts && itemState(it) !== 'open') ? fmtStamp(it.ts) : '';
      var tail = [dueTxt, stamp].filter(Boolean).join('   ·   ');
      if (tail) r.meta.push({ t: tail, c: over ? RED : GRAY, f: fnt(u * 0.8, over) });
      r.main = mainH; r.h = mainH + (r.meta.length ? r.meta.length * u * 1.05 + u * 0.15 : 0);
      r.tx = tx; r.aw = aw; r.boxW = boxW; r.left = left;
      var cy = y + mainH / 2, ch = u * 1.75, ax = W - p - aw;
      if (k === 'chk') { zones.push({ x: p, y: y, w: W - 2 * p, h: r.h, z: 'row', i: i }); }
      else {
        zones.push({ x: p, y: y, w: ax - p - u * 0.3, h: r.h, z: 'item', i: i });
        var cells = k === 'okn' ? [['ok', 'OK'], ['nok', 'NOK'], ['na', 'NA']] : k === 'yn' ? [['y', 'Sim'], ['n', 'Não']] : k === 'sc' ? [1, 2, 3, 4, 5].map(function (q) { return [q, String(q)]; }) : null;
        r.cells = [];
        if (cells) {
          var gap = u * 0.35, cw = (aw - gap * (cells.length - 1)) / cells.length;
          cells.forEach(function (cl, q) {
            var cell = { x: ax + q * (cw + gap), y: cy - ch / 2, w: cw, h: ch, v: cl[0], t: cl[1] };
            r.cells.push(cell); zones.push({ x: cell.x, y: y, w: cw + gap, h: mainH, z: 'cell', i: i, v: cl[0] });
          });
        } else {
          r.cells.push({ x: ax, y: cy - ch / 2, w: aw, h: ch, v: 'in', t: '' });
          zones.push({ x: ax, y: y, w: aw, h: mainH, z: 'input', i: i });
        }
      }
      rows.push(r); y += r.h;
    });
    y += u * 0.45;
    if (st.res) { L.foot = { y: y, h: u * 2.5 }; y += L.foot.h; }
    L.H = y + (st.res ? 0 : u * 0.2);
    LC.set(o, L); return L;
  }
  Ck.layout = layout;

  /* ---------------- desenho ---------------- */
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function drawBox(ctx, o, x, y, s, on) {
    var st = o.st, col = st.col, lw = Math.max(1.6, s * 0.1);
    ctx.save(); ctx.lineWidth = lw; ctx.strokeStyle = on ? col : '#7b8499';
    if (st.box === 'rd') { ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, s / 2 - lw / 2, 0, 6.2832); if (on) { ctx.fillStyle = col; ctx.fill(); } ctx.stroke(); }
    else { rr(ctx, x + lw / 2, y + lw / 2, s - lw, s - lw, s * 0.2); if (on && (st.box === 'sq' || !st.box)) { ctx.fillStyle = col; ctx.fill(); } ctx.stroke(); }
    if (on) {
      ctx.strokeStyle = (st.box === 'ck' || st.box === 'x') ? col : '#fff'; ctx.lineWidth = Math.max(2, s * 0.14); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      if (st.box === 'x') { ctx.moveTo(x + s * 0.25, y + s * 0.25); ctx.lineTo(x + s * 0.75, y + s * 0.75); ctx.moveTo(x + s * 0.75, y + s * 0.25); ctx.lineTo(x + s * 0.25, y + s * 0.75); }
      else { ctx.moveTo(x + s * 0.24, y + s * 0.54); ctx.lineTo(x + s * 0.43, y + s * 0.72); ctx.lineTo(x + s * 0.77, y + s * 0.30); }
      ctx.stroke();
    }
    ctx.restore();
  }
  Ck.draw = function (ctx, o) {
    var L = layout(o), st = o.st, u = L.u, W = L.W, p = L.p, S = Ck.stats(o);
    ctx.save(); ctx.translate(o.x, o.y); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    /* cartão */
    ctx.fillStyle = '#ffffff'; rr(ctx, 0, 0, W, L.H, u * 0.6); ctx.fill(); ctx.strokeStyle = LINE; ctx.lineWidth = 1.4; ctx.stroke();
    /* título */
    ctx.save(); rr(ctx, 0, 0, W, L.H, u * 0.6); ctx.clip();
    ctx.fillStyle = st.col; ctx.fillRect(0, 0, W, L.title.h);
    ctx.restore();
    ctx.fillStyle = '#fff'; ctx.font = fnt(u * 1.2, true);
    var tr = S.total ? S.done + '/' + S.total : '';
    ctx.textAlign = 'right'; ctx.font = fnt(u * 0.95, true); ctx.fillText(tr, W - p, L.title.h / 2); var trw = ctx.measureText(tr).width;
    ctx.textAlign = 'left'; ctx.font = fnt(u * 1.2, true);
    var tt = o.title || 'Checklist', maxT = W - 2 * p - trw - u;
    while (ctx.measureText(tt).width > maxT && tt.length > 3) tt = tt.slice(0, -2);
    ctx.fillText(tt === (o.title || 'Checklist') ? tt : tt + '…', p, L.title.h / 2);
    /* cabeçalho */
    L.fields.forEach(function (f) {
      ctx.fillStyle = '#6b7488'; ctx.font = fnt(u * 0.78, true); ctx.fillText(f.t.toUpperCase(), f.x, f.y + u * 0.55);
      ctx.strokeStyle = LINE; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(f.x, f.y + f.h - u * 0.35); ctx.lineTo(f.x + f.w, f.y + f.h - u * 0.35); ctx.stroke();
      var v = o.hv[f.k] || ''; if (v) { ctx.fillStyle = INK; ctx.font = fnt(u * 1.02); while (ctx.measureText(v).width > f.w && v.length > 2) v = v.slice(0, -2); ctx.fillText(v, f.x, f.y + f.h - u * 0.95); }
    });
    /* progresso */
    if (L.prog) {
      ctx.fillStyle = '#e8ebf2'; rr(ctx, p, L.prog.y, W - 2 * p, L.prog.h, L.prog.h / 2); ctx.fill();
      if (S.pct > 0) { ctx.fillStyle = S.pct >= 100 ? GREEN : st.col; rr(ctx, p, L.prog.y, Math.max(L.prog.h, (W - 2 * p) * S.pct / 100), L.prog.h, L.prog.h / 2); ctx.fill(); }
    }
    /* itens */
    L.rows.forEach(function (r) {
      var it = r.it, k = it.k, y = r.y;
      if (k === 'sec') {
        ctx.fillStyle = SOFT; ctx.fillRect(0, y, W, r.h); ctx.fillStyle = st.col; ctx.font = fnt(u * 1.02, true); ctx.fillText((r.lines[0] || '').toUpperCase(), p, y + r.h / 2); return;
      }
      ctx.strokeStyle = '#e8ebf2'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p, y); ctx.lineTo(W - p, y); ctx.stroke();
      var state = itemState(it), done = k === 'chk' && state === 'ok';
      if (it.crit) { ctx.fillStyle = RED; ctx.fillRect(0, y + u * 0.35, u * 0.28, r.main - u * 0.7); }
      if (k === 'chk') drawBox(ctx, o, r.left, y + (r.main - r.boxW) / 2, r.boxW, state === 'ok');
      ctx.font = fnt(u); ctx.fillStyle = (done && st.strike) ? '#8a94a6' : INK;
      var ty = y + r.main / 2 - (r.lines.length - 1) * u * 0.65;
      r.lines.forEach(function (ln, q) {
        var yy = ty + q * u * 1.3; ctx.fillText(ln, r.tx, yy);
        if (done && st.strike) { var w = ctx.measureText(ln).width; ctx.strokeStyle = '#8a94a6'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(r.tx, yy); ctx.lineTo(r.tx + w, yy); ctx.stroke(); }
      });
      /* respostas */
      (r.cells || []).forEach(function (c) {
        var sel = (k === 'okn' && it.v === c.v) || (k === 'yn' && it.v === c.v) || (k === 'sc' && it.v === c.v);
        if (k === 'num' || k === 'txt') {
          var bad = state === 'nok', good = state === 'ok';
          ctx.fillStyle = bad ? 'rgba(217,83,79,.10)' : good ? 'rgba(46,158,107,.10)' : '#fff'; rr(ctx, c.x, c.y, c.w, c.h, u * 0.35); ctx.fill();
          ctx.strokeStyle = bad ? RED : good ? GREEN : '#aab2c3'; ctx.lineWidth = 1.5; ctx.stroke();
          var tx2 = k === 'num' ? (typeof it.v === 'number' ? String(it.v).replace('.', ',') + (it.un ? ' ' + it.un : '') : '') : (it.v || '');
          ctx.font = fnt(u * 0.98, true); ctx.fillStyle = INK;
          if (!tx2) { ctx.fillStyle = '#b3bacb'; ctx.font = fnt(u * 0.88, false, true); tx2 = k === 'num' ? (it.un ? 'valor (' + it.un + ')' : 'valor') : 'texto'; }
          var tw = c.w - u * 0.7; while (ctx.measureText(tx2).width > tw && tx2.length > 2) tx2 = tx2.slice(0, -2);
          ctx.textAlign = 'center'; ctx.fillText(tx2, c.x + c.w / 2, c.y + c.h / 2 + 1); ctx.textAlign = 'left'; return;
        }
        var colr = k === 'okn' ? (c.v === 'ok' ? GREEN : c.v === 'nok' ? RED : GRAY) : k === 'yn' ? (c.v === 'y' ? GREEN : RED) : st.col;
        if (k === 'sc') { ctx.beginPath(); ctx.arc(c.x + c.w / 2, c.y + c.h / 2, Math.min(c.w, c.h) / 2 - 1, 0, 6.2832); if (sel) { ctx.fillStyle = colr; ctx.fill(); } ctx.strokeStyle = sel ? colr : '#aab2c3'; ctx.lineWidth = 1.5; ctx.stroke(); }
        else { rr(ctx, c.x, c.y, c.w, c.h, u * 0.35); if (sel) { ctx.fillStyle = colr; ctx.fill(); } ctx.strokeStyle = sel ? colr : '#aab2c3'; ctx.lineWidth = 1.5; ctx.stroke(); }
        ctx.fillStyle = sel ? '#fff' : (k === 'sc' ? '#5b6477' : colr); ctx.font = fnt(u * 0.88, true); ctx.textAlign = 'center'; ctx.fillText(c.t, c.x + c.w / 2, c.y + c.h / 2 + 1); ctx.textAlign = 'left';
      });
      r.meta.forEach(function (m, q) { ctx.font = m.f; ctx.fillStyle = m.c; ctx.fillText(m.t, r.tx, y + r.main + u * 0.15 + q * u * 1.05 + u * 0.5); });
    });
    /* resultado */
    if (L.foot) {
      var f = L.foot, col = S.status === 'ok' ? GREEN : S.status === 'bad' ? RED : '#5b6477';
      ctx.save(); rr(ctx, 0, 0, W, L.H, u * 0.6); ctx.clip(); ctx.fillStyle = col; ctx.fillRect(0, f.y, W, f.h); ctx.restore();
      ctx.fillStyle = '#fff'; ctx.font = fnt(u * 1.1, true); ctx.fillText('RESULTADO: ' + S.label, p, f.y + f.h / 2);
      var rt = S.total ? (S.conf && S.done ? S.ok + ' OK · ' + S.nok + ' NOK' + (S.na ? ' · ' + S.na + ' NA' : '') : S.done + ' de ' + S.total) : ''; ctx.textAlign = 'right'; ctx.font = fnt(u * 0.9, true); ctx.fillText(rt, W - p, f.y + f.h / 2); ctx.textAlign = 'left';
    }
    ctx.restore();
  };
  Ck.bbox = function (o) { var L = layout(o); return { x0: o.x, y0: o.y, x1: o.x + L.W, y1: o.y + L.H }; };

  /* ---------------- toque ---------------- */
  Ck.hit = function (o, x, y) {
    var L = layout(o), lx = x - o.x, ly = y - o.y;
    if (lx < 0 || ly < 0 || lx > L.W || ly > L.H) return null;
    for (var i = L.zones.length - 1; i >= 0; i--) { var z = L.zones[i]; if (lx >= z.x && lx <= z.x + z.w && ly >= z.y && ly <= z.y + z.h) return z; }
    return null;
  };
  function askNum(title, unit, cur, cb) { U.prompt(title, 'Valor' + (unit ? ' (' + unit + ')' : ''), cur == null ? '' : String(cur).replace('.', ','), 'Salvar', function (v) { var n = G.Calc ? G.Calc.parseNum(v) : parseFloat(String(v).replace(',', '.')); if (isNaN(n)) { U.toast('Digite um número'); return; } cb(n); }); }
  /* aplica o toque. eng.ckApply grava no histórico (desfazer) */
  Ck.tap = function (eng, o, z) {
    var it = z.i != null ? o.items[z.i] : null;
    function set(fn) { eng.ckApply(o, function (c) { fn(c.items[z.i], c); }); }
    function stamp(i) { i.ts = Date.now(); }
    if (z.z === 'row') { set(function (i) { i.v = i.v === 1 ? null : 1; stamp(i); }); return; }
    if (z.z === 'cell') {
      var again = it.v === z.v;
      set(function (i) { i.v = again ? null : z.v; stamp(i); });
      if (!again && it.k === 'okn' && z.v === 'nok' && o.st.nokNote) setTimeout(function () { noteFor(eng, o, z.i, true); }, 60);
      return;
    }
    if (z.z === 'input') {
      if (it.k === 'num') askNum(it.x, it.un, it.v, function (n) { set(function (i) { i.v = n; stamp(i); }); });
      else U.prompt(it.x, 'Texto', it.v || '', 'Salvar', function (v) { set(function (i) { i.v = v.trim() || null; stamp(i); }); });
      return;
    }
    if (z.z === 'item') { itemDetail(eng, o, z.i); return; }
    if (z.z === 'hdr') {
      var cur = o.hv[z.f] || (z.f === 'data' ? (function () { var d = new Date(); return d.toLocaleDateString('pt-BR'); })() : '');
      U.prompt(HDR.filter(function (q) { return q[0] === z.f; })[0][1], 'Texto', cur, 'Salvar', function (v) { eng.ckApply(o, function (c) { c.hv[z.f] = v.trim(); }); });
    }
  };
  function noteFor(eng, o, i, fromNok) {
    U.prompt(fromNok ? 'Observação do NOK' : 'Observação', 'Descreva o que foi encontrado', o.items[i].note || '', 'Salvar', function (v) { eng.ckApply(o, function (c) { c.items[i].note = v.trim(); }); });
  }
  function itemDetail(eng, o, i) {
    var it = o.items[i], note = h('textarea', { class: 'inp', rows: 3, placeholder: 'Observação' }); note.value = it.note || '';
    var due = h('input', { class: 'inp', type: 'date', value: it.due || '' });
    var body = h('div', { class: 'form' }, h('b', null, it.x), h('label', { class: 'fld' }, h('span', null, 'Observação'), note), h('label', { class: 'fld' }, h('span', null, 'Prazo'), due));
    U.modal('Item', body, { cls: 'small', buttons: [
      { text: 'Limpar resposta', cls: 'ghost', onclick: function () { eng.ckApply(o, function (c) { c.items[i].v = null; c.items[i].ts = 0; }); } },
      { text: 'Salvar', cls: 'primary', onclick: function () { eng.ckApply(o, function (c) { c.items[i].note = note.value.trim(); c.items[i].due = due.value || ''; }); } }] });
  }

  /* reinicia o preenchimento guardando o resultado no histórico */
  Ck.restart = function (o) {
    var S = Ck.stats(o); o.hist = o.hist || []; o.hist.unshift({ ts: Date.now(), label: S.label, pct: S.pct, ok: S.ok, nok: S.nok, na: S.na, total: S.total, who: o.hv.resp || '' }); if (o.hist.length > 60) o.hist.length = 60;
    o.items.forEach(function (it) { it.v = null; it.ts = 0; it.note = ''; });
    o.hv.data = '';
  };

  /* ---------------- modelos prontos ---------------- */
  function T(title, specs, extra) {
    var c = Ck.blank(); c.title = title; if (extra) Object.assign(c.st, extra.st || {}); if (extra && extra.hdr) c.hdr = extra.hdr;
    specs.forEach(function (s) {
      if (s[0].charAt(0) === '#') c.items.push(Ck.newItem('sec', s[0].slice(1)));
      else { var it = Ck.newItem(s[1] || 'chk', s[0], s[2] === 1); if (s[3]) it.crit = 1; if (s[4]) { it.un = s[4]; } c.items.push(it); }
    });
    return c;
  }
  Ck.TEMPLATES = [
    { id: 'blank', n: 'Em branco', make: function () { return Ck.blank(); } },
    { id: 'recebimento', n: 'Inspeção de recebimento', make: function () { return T('Inspeção de recebimento', [['#Embalagem e identificação'], ['Embalagem íntegra, sem avarias', 'okn'], ['Etiqueta de identificação legível', 'okn'], ['Quantidade confere com a nota fiscal', 'okn'], ['#Produto'], ['Aspecto visual conforme', 'okn'], ['Dimensão crítica conferida', 'num', 0, 0, 'mm'], ['Certificado de qualidade anexo', 'yn'], ['Observações gerais', 'txt']], { hdr: { resp: true, data: true, local: false, doc: true } }); } },
    { id: '5s', n: 'Auditoria 5S', make: function () { return T('Auditoria 5S', [['#1S Utilização'], ['Só há itens necessários na área', 'okn'], ['Itens desnecessários identificados e removidos', 'okn'], ['#2S Organização'], ['Cada item tem lugar definido e identificado', 'okn'], ['Corredores e saídas livres', 'okn', 0, 1], ['#3S Limpeza'], ['Piso e bancadas limpos', 'okn'], ['Equipamentos sem sujeira ou vazamentos', 'okn'], ['#4S Padronização'], ['Padrões visuais e instruções visíveis', 'okn'], ['#5S Disciplina'], ['Equipe segue os padrões da área', 'okn']], { st: { thr: 85 }, hdr: { resp: true, data: true, local: true, doc: false } }); } },
    { id: 'partida', n: 'Partida de linha', make: function () { return T('Partida de linha', [['Instrução de trabalho disponível e na revisão vigente', 'okn'], ['Instrumentos de medição calibrados', 'okn'], ['Materiais e componentes identificados', 'okn'], ['EPI em uso pelos operadores', 'okn'], ['Primeira peça aprovada', 'okn', 0, 1], ['Liberação da qualidade registrada', 'chk']], { hdr: { resp: true, data: true, local: true, doc: false } }); } },
    { id: 'reuniao', n: 'Reunião', make: function () { return T('Checklist de reunião', [['Pauta enviada com antecedência'], ['Participantes confirmados'], ['Ata registrada'], ['Ações com responsável e prazo'], ['Próxima reunião marcada']], { hdr: { resp: true, data: true, local: false, doc: false }, st: { res: false } }); } },
    { id: 'viagem', n: 'Bagagem de viagem', make: function () { return T('Bagagem de viagem', [['#Documentos'], ['Documento com foto'], ['Passagem ou reserva'], ['Comprovante de hospedagem'], ['#Eletrônicos'], ['Celular e carregador'], ['Notebook ou tablet'], ['#Pessoais'], ['Roupas'], ['Higiene pessoal'], ['Medicamentos de uso pessoal']], { hdr: { resp: false, data: true, local: true, doc: false }, st: { res: false } }); } }
  ];
  Ck.userTemplates = function () { var M = G.App.meta(); if (!M.ckTpl) M.ckTpl = []; return M.ckTpl; };

  /* ---------------- janela de criação e edição ---------------- */
  /* opts: { ck, title, okText, onSave(ck), onRestart }  */
  Ck.builder = function (opts) {
    opts = opts || {};
    var c = norm(clone(opts.ck || Ck.blank())), defKind = 'okn', timer = null;
    var body = h('div', { class: 'ckb' });
    var prevWrap = h('div', { class: 'ckb-prev' }), prev = h('canvas');
    prevWrap.appendChild(prev);
    function drawPrev() {
      var w = Math.max(280, Math.min(640, (prevWrap.clientWidth || 560) - 4)), sc = w / (c.w || 700);
      var tmp = clone(c); tmp.x = 0; tmp.y = 0; tmp.sc = c.sc || 1; Ck.drop(tmp);
      var L = layout(tmp), dpr = Math.min(2, window.devicePixelRatio || 1);
      prev.width = Math.round(w * dpr); prev.height = Math.round(L.H * sc * dpr); prev.style.width = w + 'px'; prev.style.height = (L.H * sc) + 'px';
      var g = prev.getContext('2d'); g.setTransform(dpr * sc, 0, 0, dpr * sc, 0, 0); Ck.draw(g, tmp);
    }
    function upd() { clearTimeout(timer); timer = setTimeout(drawPrev, 120); }
    var itemsBox = h('div', { class: 'ckb-items' });
    function drawItems() {
      itemsBox.innerHTML = '';
      c.items.forEach(function (it, i) {
        var tx = h('input', { class: 'inp', type: 'text', value: it.x, placeholder: it.k === 'sec' ? 'Título da seção' : 'Texto do item' });
        tx.addEventListener('input', function () { it.x = tx.value; upd(); });
        var kindSel = it.k === 'sec' ? h('span', { class: 'ckb-sec' }, 'Seção') : (function () {
          var s = h('select', { class: 'inp sm' }); KINDS.forEach(function (k) { var op = h('option', { value: k.v, text: k.t }); if (k.v === it.k) op.selected = true; s.appendChild(op); });
          s.addEventListener('change', function () { it.k = s.value; it.v = null; drawItems(); upd(); }); return s;
        })();
        function chip(label, on, cb) { var b = h('button', { type: 'button', class: 'tchip sm' + (on ? ' on' : ''), text: label }); b.addEventListener('click', function () { cb(); drawItems(); upd(); }); return b; }
        var tools = h('div', { class: 'ckb-tools' }, kindSel,
          it.k !== 'sec' ? chip('Subitem', !!it.lv, function () { it.lv = it.lv ? 0 : 1; }) : null,
          it.k !== 'sec' && it.k !== 'txt' ? chip('Crítico', !!it.crit, function () { it.crit = it.crit ? 0 : 1; }) : null,
          it.k === 'txt' ? chip('Obrigatório', !!it.req, function () { it.req = it.req ? 0 : 1; }) : null,
          h('span', { class: 'grow' }),
          U.ibtn('back', 'Subir', function () { if (i > 0) { var t = c.items[i - 1]; c.items[i - 1] = it; c.items[i] = t; drawItems(); upd(); } }, 'rot'),
          U.ibtn('fwd', 'Descer', function () { if (i < c.items.length - 1) { var t = c.items[i + 1]; c.items[i + 1] = it; c.items[i] = t; drawItems(); upd(); } }, 'rot'),
          U.ibtn('trash', 'Excluir item', function () { c.items.splice(i, 1); drawItems(); upd(); }, 'danger'));
        var extra = null;
        if (it.k === 'num') {
          var mn = h('input', { class: 'inp sm', type: 'text', inputmode: 'decimal', placeholder: 'mín.', value: it.mn == null ? '' : String(it.mn).replace('.', ',') }), mx = h('input', { class: 'inp sm', type: 'text', inputmode: 'decimal', placeholder: 'máx.', value: it.mx == null ? '' : String(it.mx).replace('.', ',') }), un = h('input', { class: 'inp sm', type: 'text', placeholder: 'unidade', value: it.un || '' });
          var P = function (v) { var n = G.Calc.parseNum(v); return isNaN(n) ? null : n; };
          mn.addEventListener('input', function () { it.mn = P(mn.value); upd(); }); mx.addEventListener('input', function () { it.mx = P(mx.value); upd(); }); un.addEventListener('input', function () { it.un = un.value; upd(); });
          extra = h('div', { class: 'ckb-extra' }, h('small', null, 'Aceitar entre'), mn, h('small', null, 'e'), mx, un);
        } else if (it.k === 'sc') {
          var sm = h('input', { class: 'inp sm', type: 'text', inputmode: 'numeric', placeholder: 'nota mínima', value: it.mn == null ? '' : String(it.mn) });
          sm.addEventListener('input', function () { var n = parseInt(sm.value, 10); it.mn = isNaN(n) ? null : n; upd(); });
          extra = h('div', { class: 'ckb-extra' }, h('small', null, 'Nota mínima aceita'), sm);
        }
        if (it.k !== 'sec') {
          var dueI = h('input', { class: 'inp sm', type: 'date', value: it.due || '' }); dueI.addEventListener('input', function () { it.due = dueI.value; upd(); });
          extra = extra || h('div', { class: 'ckb-extra' }); extra.appendChild(h('small', null, 'Prazo')); extra.appendChild(dueI);
        }
        itemsBox.appendChild(h('div', { class: 'ckb-item' + (it.k === 'sec' ? ' sec' : '') }, tx, tools, extra));
      });
      if (!c.items.length) itemsBox.appendChild(h('p', { class: 'muted' }, 'Nenhum item ainda. Use os botões abaixo ou cole uma lista.'));
    }
    function sectionTitle(t) { return h('h4', { class: 'ckb-h' }, t); }
    var title = h('input', { class: 'inp', type: 'text', value: c.title, placeholder: 'Título do checklist' }); title.addEventListener('input', function () { c.title = title.value; upd(); });
    var tplSel = h('select', { class: 'inp' }, h('option', { value: '', text: 'Começar de um modelo…' }));
    Ck.TEMPLATES.forEach(function (t) { tplSel.appendChild(h('option', { value: 'b:' + t.id, text: t.n })); });
    Ck.userTemplates().forEach(function (t) { tplSel.appendChild(h('option', { value: 'u:' + t.id, text: 'Meu modelo: ' + t.name })); });
    tplSel.addEventListener('change', function () {
      var v = tplSel.value; if (!v) return;
      var src = v.charAt(0) === 'b' ? Ck.TEMPLATES.filter(function (t) { return 'b:' + t.id === v; })[0].make() : clone(Ck.userTemplates().filter(function (t) { return 'u:' + t.id === v; })[0].ck);
      src.items.forEach(function (i) { i.id = uid(); i.v = null; i.ts = 0; i.note = ''; });
      var keep = { x: c.x, y: c.y, w: c.w, id: c.id };
      c = norm(Object.assign(src, keep)); c.hv = {}; c.hist = []; title.value = c.title; drawAll(); tplSel.value = '';
    });
    var hdrChips = h('div', { class: 'tchips' });
    function drawHdr() { hdrChips.innerHTML = ''; HDR.forEach(function (f) { var b = h('button', { type: 'button', class: 'tchip' + (c.hdr[f[0]] ? ' on' : ''), text: f[1] }); b.addEventListener('click', function () { c.hdr[f[0]] = !c.hdr[f[0]]; b.classList.toggle('on', c.hdr[f[0]]); upd(); }); hdrChips.appendChild(b); }); }
    var look = h('div', { class: 'ckb-look' });
    function drawLook() {
      look.innerHTML = '';
      look.appendChild(h('div', { class: 'fld' }, h('span', null, 'Formato da caixa'), U.seg([{ v: 'sq', t: 'Quadrada' }, { v: 'rd', t: 'Redonda' }, { v: 'ck', t: 'Visto' }, { v: 'x', t: 'X' }], c.st.box, function (v) { c.st.box = v; upd(); })));
      look.appendChild(h('div', { class: 'fld' }, h('span', null, 'Cor do checklist'), G.App.swatches(['#534AB7', '#2f6fdb', '#12908e', '#2e9e6b', '#d9534f', '#e0629a', '#f0a02a', '#344054'], c.st.col, function (v) { c.st.col = v; upd(); })));
      look.appendChild(h('div', { class: 'fld' }, h('span', null, 'Tamanho do texto'), U.seg([{ v: 13, t: 'Pequeno' }, { v: 15, t: 'Médio' }, { v: 18, t: 'Grande' }], c.st.fs || 15, function (v) { c.st.fs = +v; upd(); })));
      look.appendChild(U.switchRow('Riscar o item concluído', c.st.strike, function (v) { c.st.strike = v; upd(); }));
      look.appendChild(U.switchRow('Numerar os itens', c.st.num, function (v) { c.st.num = v; upd(); }));
      look.appendChild(U.switchRow('Barra de progresso', c.st.prog, function (v) { c.st.prog = v; upd(); }));
      look.appendChild(U.switchRow('Mostrar o resultado no rodapé', c.st.res, function (v) { c.st.res = v; upd(); }));
      look.appendChild(U.switchRow('Mostrar data e hora de cada marcação', c.st.stamp, function (v) { c.st.stamp = v; upd(); }));
      look.appendChild(U.switchRow('Pedir observação ao marcar NOK', c.st.nokNote, function (v) { c.st.nokNote = v; }));
      look.appendChild(U.slider('Pontuação mínima para aprovar', 50, 100, 5, c.st.thr != null ? c.st.thr : 100, function (v) { c.st.thr = v; upd(); }, function (v) { return v + '% de itens OK (um item crítico NOK reprova sempre)'; }));
    }
    var defSel = h('select', { class: 'inp' }); KINDS.forEach(function (k) { var op = h('option', { value: k.v, text: k.t }); if (k.v === defKind) op.selected = true; defSel.appendChild(op); }); defSel.addEventListener('change', function () { defKind = defSel.value; });
    var addRow = h('div', { class: 'ckb-add' },
      h('button', { class: 'btn small primary', html: I('plus', 16) + ' Item', onclick: function () { c.items.push(Ck.newItem(defKind, '', false)); drawItems(); upd(); var l = itemsBox.querySelectorAll('.ckb-item input[type=text]'); if (l.length) l[l.length - 1].focus(); } }),
      h('button', { class: 'btn small', text: '+ Seção', onclick: function () { c.items.push(Ck.newItem('sec', '')); drawItems(); upd(); } }),
      h('button', { class: 'btn small', html: I('text', 16) + ' Colar lista', onclick: pasteList }));
    function pasteList() {
      var ta = h('textarea', { class: 'inp', rows: 9, placeholder: 'Um item por linha.\n# Título de seção\n- subitem (começa com traço)\nItem comum' });
      U.modal('Colar lista de itens', h('div', { class: 'form' }, h('p', { class: 'note' }, 'Cada linha vira um item com o tipo de resposta escolhido ao lado de “Novo item”. Linha com # no começo vira seção; com - vira subitem.'), ta), { cls: 'small', buttons: [{ text: 'Cancelar', cls: 'ghost' }, { text: 'Adicionar', cls: 'primary', onclick: function () {
        ta.value.split(/\r?\n/).forEach(function (ln) {
          var t = ln.replace(/\s+$/, ''); if (!t.trim()) return;
          if (/^\s*#/.test(t)) c.items.push(Ck.newItem('sec', t.replace(/^\s*#+\s*/, '')));
          else if (/^\s*[-–•*]\s+/.test(t)) c.items.push(Ck.newItem(defKind, t.replace(/^\s*[-–•*]\s+/, ''), true));
          else c.items.push(Ck.newItem(defKind, t.trim(), false));
        }); drawItems(); upd();
      } }] });
    }
    function drawAll() { drawHdr(); drawLook(); drawItems(); upd(); }
    body.appendChild(h('div', { class: 'fld' }, h('span', null, 'Modelo'), tplSel));
    body.appendChild(h('div', { class: 'fld' }, h('span', null, 'Título'), title));
    body.appendChild(sectionTitle('Cabeçalho (campos preenchidos tocando na página)')); body.appendChild(hdrChips);
    body.appendChild(sectionTitle('Itens'));
    body.appendChild(h('div', { class: 'fld' }, h('span', null, 'Tipo de resposta dos novos itens'), defSel));
    body.appendChild(itemsBox); body.appendChild(addRow);
    body.appendChild(sectionTitle('Aparência e regras')); body.appendChild(look);
    if (opts.ck && opts.ck.hist && opts.ck.hist.length) {
      body.appendChild(sectionTitle('Histórico de preenchimentos'));
      var hl = h('div', { class: 'ckb-hist' }); opts.ck.hist.slice(0, 12).forEach(function (q) { var d = new Date(q.ts); hl.appendChild(h('div', null, h('span', null, d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + (q.who ? ' · ' + q.who : '')), h('b', null, q.label + ' · ' + (q.ok + q.nok + q.na) + '/' + q.total))); }); body.appendChild(hl);
    }
    body.appendChild(sectionTitle('Prévia')); body.appendChild(prevWrap);
    drawAll(); setTimeout(drawPrev, 50);
    var buttons = [{ text: 'Cancelar', cls: 'ghost' },
      { text: 'Salvar como modelo', cls: 'ghost', keep: true, onclick: function () {
        U.prompt('Salvar como modelo', 'Nome do modelo', c.title, 'Salvar', function (v) {
          var copy = clone(c); copy.items.forEach(function (i) { i.v = null; i.ts = 0; i.note = ''; }); copy.hv = {}; copy.hist = [];
          Ck.userTemplates().push({ id: uid(), name: v, ck: copy }); G.App.save(); U.toast('Modelo salvo: ' + v);
        });
      } }];
    if (opts.onRestart) buttons.splice(1, 0, { text: 'Reiniciar preenchimento', cls: 'ghost', keep: true, onclick: function () { U.confirm('Reiniciar preenchimento', 'Limpa todas as respostas e guarda o resultado atual no histórico. Dá para desfazer logo em seguida.', 'Reiniciar', function () { m.close(); opts.onRestart(); }); } });
    buttons.push({ text: opts.okText || 'Salvar', cls: 'primary', onclick: function () {
      c.items = c.items.filter(function (i) { return (i.x || '').trim(); });
      c.items.forEach(function (i) { i.x = (i.x || '').trim(); });
      if (!c.items.length) { U.toast('Adicione pelo menos um item'); return false; }
      c.title = (c.title || '').trim() || 'Checklist'; Ck.drop(c); opts.onSave(c);
    } });
    var m = U.modal(opts.title || 'Checklist', body, { cls: 'wide ck-modal', sticky: true, buttons: buttons });
    return m;
  };

  /* cria um checklist com largura e posição adequadas a uma página */
  Ck.fit = function (c, page, below) {
    var mg = Math.round(page.w * 0.06); c.x = mg; c.w = page.w - 2 * mg; c.sc = c.sc || 1; Ck.drop(c);
    var y = mg;
    if (below) { var bot = 0; page.objs.forEach(function (q) { var b = R.bboxOf(q); if (b && b.y1 > bot) bot = b.y1; }); if (bot) y = bot + 24; }
    c.y = y; return c;
  };
  Ck.text = function (o) { return [o.title].concat((o.items || []).map(function (i) { return i.x; })).concat([(o.hv && o.hv.resp) || '']).join(' '); };
})(window);
