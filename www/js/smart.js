/* Objetos inteligentes: cronograma Gantt ('gt') e carta de controle ('cc').
   Tudo é calculado ao desenhar: mudou uma data, duração ou medição, as barras, limites e pontos fora de controle se atualizam sozinhos. */
(function (G) {
  'use strict';
  var U = G.UI, h = U.h, C = G.Calc;
  var S = G.Smart = {};
  var INK = '#1c2230', SOFT = '#667085', LINE = '#d5dae5', ACC = '#534AB7';
  var FONT = function (sz, b) { return (b ? '700 ' : '400 ') + sz + 'px sans-serif'; };
  var MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var LC = new WeakMap();
  S.is = function (t) { return t === 'gt' || t === 'cc'; };
  S.drop = function (o) { LC.delete(o); };
  function uid() { return G.Store.uid(); }
  function num(s) { var v = parseFloat(String(s).trim().replace(',', '.')); return isNaN(v) ? NaN : v; }
  function fmt(v, d) { return isFinite(v) ? v.toLocaleString('pt-BR', { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d }) : '–'; }

  /* =================== GANTT =================== */
  var isWeekend = function (j) { return j % 7 >= 5; }; /* JDN: 0 = segunda */
  function nextWork(j) { while (isWeekend(j)) j++; return j; }
  function endOf(s, d, wd) { if (d <= 0) return s; if (!wd) return s + d - 1; var j = nextWork(s), n = 1; while (n < d) { j++; if (!isWeekend(j)) n++; } return j; }
  function schedule(o) {
    var wd = o.st.wd, base = C.parseISO(o.start) || C.todayJDN(), out = [], i;
    for (i = 0; i < o.tasks.length; i++) {
      var t = o.tasks[i], s;
      if (t.dep != null && t.dep >= 0 && t.dep < i && out[t.dep]) { var p = out[t.dep]; s = p.e + 1 + (t.lag || 0); } /* término → início */
      else s = C.parseISO(t.s) || base;
      if (wd && !t.ms) s = nextWork(s);
      var e = t.ms ? s : endOf(s, Math.max(1, t.d | 0), wd);
      out.push({ s: s, e: e });
    }
    /* caminho crítico: cadeia de dependências coladas que termina no fim do projeto */
    var crit = {}, last = -1, mx = -1;
    out.forEach(function (q, k) { if (q.e >= mx) { mx = q.e; last = k; } });
    var k = last; while (k >= 0) { crit[k] = true; var tt = o.tasks[k]; if (tt.dep != null && tt.dep >= 0 && tt.dep < k && out[tt.dep].e + 1 + (tt.lag || 0) === out[k].s) k = tt.dep; else break; }
    return { r: out, crit: crit, min: out.length ? Math.min.apply(null, out.map(function (q) { return q.s; })) : base, max: mx };
  }
  S.schedule = schedule;
  function gLayout(o) {
    var c = LC.get(o); var key = JSON.stringify([o.tasks, o.start, o.st]); if (c && c.key === key) return c;
    var sc = schedule(o), nw = 190, cw = 540, rowH = 26, headH = 44, n = o.tasks.length;
    var d0 = Math.min(sc.min, C.parseISO(o.start) || sc.min), d1 = Math.max(sc.max, d0 + 13) + 2, span = d1 - d0 + 1;
    var pd = Math.max(5, Math.min(30, cw / span)), W = nw + span * pd, H = headH + n * rowH + 28;
    c = { key: key, sc: sc, nw: nw, rowH: rowH, headH: headH, d0: d0, d1: d1, pd: pd, W: W, H: H }; LC.set(o, c); return c;
  }
  S.gtMake = function () {
    var t = C.todayJDN(); t = nextWork(t);
    return { id: uid(), t: 'gt', x: 40, y: 40, sc: 1, title: 'Cronograma do projeto', start: C.toISO(t), st: { wd: true, today: true },
      tasks: [{ n: 'Levantamento', s: C.toISO(t), d: 3, p: 100 }, { n: 'Planejamento', d: 4, p: 60, dep: 0 }, { n: 'Execução', d: 8, p: 20, dep: 1 }, { n: 'Validação', d: 3, p: 0, dep: 2 }, { n: 'Entrega', d: 1, p: 0, dep: 3, ms: true }] };
  };
  function gBbox(o) { var L = gLayout(o), sc = o.sc || 1; return { x0: o.x, y0: o.y, x1: o.x + L.W * sc, y1: o.y + L.H * sc }; }
  function gDraw(ctx, o) {
    var L = gLayout(o), sc = o.sc || 1, tk = o.tasks, s = L.sc, i, x;
    ctx.save(); ctx.translate(o.x, o.y); ctx.scale(sc, sc); ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, L.W, L.H);
    ctx.fillStyle = ACC; ctx.fillRect(0, 0, L.W, L.headH - 2);
    ctx.fillStyle = '#fff'; ctx.font = FONT(12, true); ctx.textAlign = 'left'; ctx.fillText(o.title || 'Cronograma', 8, 12);
    ctx.font = FONT(10, true); ctx.fillText('Tarefa', 8, 33);
    /* meses e dias */
    var dstr = function (j) { var p = C.toISO(j).split('-'); return { y: +p[0], m: +p[1], d: +p[2] }; };
    var step = L.pd >= 14 ? 1 : (L.pd >= 8 ? 2 : 7);
    for (var j = L.d0; j <= L.d1; j++) {
      var g = dstr(j), px = L.nw + (j - L.d0) * L.pd;
      if (g.d === 1 || j === L.d0) { ctx.textAlign = 'left'; ctx.font = FONT(10, true); ctx.fillText(MES[g.m - 1] + '/' + String(g.y).slice(2), px + 3, 12); }
      if (step === 7 ? j % 7 === 0 : (j - L.d0) % step === 0) { ctx.textAlign = 'center'; ctx.font = FONT(9, false); ctx.fillText(String(g.d), px + L.pd * (step === 7 ? 0.5 : 0.5), 33); }
    }
    /* fundo: fins de semana, linhas */
    for (i = 0; i < tk.length; i++) { var ry = L.headH + i * L.rowH; ctx.fillStyle = i % 2 ? '#f7f8fc' : '#fff'; ctx.fillRect(0, ry, L.W, L.rowH); }
    ctx.fillStyle = 'rgba(100,110,140,0.08)'; for (j = L.d0; j <= L.d1; j++) if (isWeekend(j)) ctx.fillRect(L.nw + (j - L.d0) * L.pd, L.headH, L.pd, tk.length * L.rowH);
    ctx.strokeStyle = LINE; ctx.lineWidth = 1; ctx.beginPath();
    for (i = 0; i <= tk.length; i++) { var yy = L.headH + i * L.rowH; ctx.moveTo(0, yy); ctx.lineTo(L.W, yy); }
    ctx.moveTo(L.nw, L.headH); ctx.lineTo(L.nw, L.headH + tk.length * L.rowH); ctx.stroke();
    /* barras */
    var pos = [];
    tk.forEach(function (t, k) {
      var q = s.r[k], x0 = L.nw + (q.s - L.d0) * L.pd, x1 = L.nw + (q.e - L.d0 + 1) * L.pd, cy = L.headH + k * L.rowH + L.rowH / 2;
      pos.push({ x0: x0, x1: x1, cy: cy });
      ctx.fillStyle = INK; ctx.font = FONT(11, !!s.crit[k]); ctx.textAlign = 'left';
      var nm = (k + 1) + '. ' + (t.n || ''); if (ctx.measureText(nm).width > L.nw - 12) { while (nm.length > 3 && ctx.measureText(nm + '…').width > L.nw - 12) nm = nm.slice(0, -1); nm += '…'; }
      ctx.fillText(nm, 6, cy);
      if (t.ms) { ctx.fillStyle = '#d9534f'; ctx.beginPath(); ctx.moveTo(x0 + L.pd / 2, cy - 9); ctx.lineTo(x0 + L.pd / 2 + 9, cy); ctx.lineTo(x0 + L.pd / 2, cy + 9); ctx.lineTo(x0 + L.pd / 2 - 9, cy); ctx.closePath(); ctx.fill(); pos[k].x0 = x0 + L.pd / 2 - 9; pos[k].x1 = x0 + L.pd / 2 + 9; return; }
      var bh = 15, p = Math.max(0, Math.min(100, t.p || 0)) / 100, bc = s.crit[k] ? '#d9534f' : ACC;
      ctx.fillStyle = s.crit[k] ? '#f5c6c3' : '#c9c5ee'; ctx.fillRect(x0, cy - bh / 2, x1 - x0, bh);
      ctx.fillStyle = bc; ctx.fillRect(x0, cy - bh / 2, (x1 - x0) * p, bh);
      ctx.strokeStyle = bc; ctx.lineWidth = 1; ctx.strokeRect(x0 + .5, cy - bh / 2 + .5, x1 - x0 - 1, bh - 1);
      if (x1 - x0 > 30) { ctx.fillStyle = p > 0.5 ? '#fff' : INK; ctx.font = FONT(9, true); ctx.textAlign = 'center'; ctx.fillText(Math.round(p * 100) + '%', (x0 + x1) / 2, cy + .5); }
    });
    /* setas de dependência */
    ctx.strokeStyle = '#4b5565'; ctx.lineWidth = 1.2; ctx.fillStyle = '#4b5565';
    tk.forEach(function (t, k) {
      if (t.dep == null || t.dep < 0 || t.dep >= k) return; var a = pos[t.dep], b = pos[k], mx = a.x1 + 5;
      ctx.beginPath(); ctx.moveTo(a.x1, a.cy); ctx.lineTo(mx, a.cy); ctx.lineTo(mx, b.cy); ctx.lineTo(b.x0 - 1, b.cy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(b.x0, b.cy); ctx.lineTo(b.x0 - 5, b.cy - 3.5); ctx.lineTo(b.x0 - 5, b.cy + 3.5); ctx.closePath(); ctx.fill();
    });
    /* hoje */
    var td = C.todayJDN();
    if (o.st.today && td >= L.d0 && td <= L.d1) { var tx = L.nw + (td - L.d0 + 0.5) * L.pd; ctx.strokeStyle = '#12908e'; ctx.setLineDash([5, 3]); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(tx, L.headH); ctx.lineTo(tx, L.headH + tk.length * L.rowH); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = '#12908e'; ctx.font = FONT(9, true); ctx.textAlign = 'center'; ctx.fillText('hoje', tx, L.headH + tk.length * L.rowH + 8); }
    /* rodapé */
    var prog = 0, dur = 0; tk.forEach(function (t, k) { var du = s.r[k].e - s.r[k].s + 1; prog += (t.p || 0) / 100 * du; dur += du; });
    ctx.fillStyle = SOFT; ctx.font = FONT(10, false); ctx.textAlign = 'left';
    if (tk.length) ctx.fillText('Início ' + C.fmtDate(s.min) + '   ·   Término ' + C.fmtDate(s.max) + '   ·   Avanço geral ' + Math.round(prog / dur * 100) + '%   ·   Em vermelho: caminho crítico', 6, L.H - 8);
    ctx.strokeStyle = '#8a94a6'; ctx.lineWidth = 1.8; ctx.strokeRect(0, 0, L.W, L.H);
    ctx.restore();
  }
  function gHit(o, x, y) {
    var L = gLayout(o), sc = o.sc || 1, lx = (x - o.x) / sc, ly = (y - o.y) / sc; if (lx < 0 || ly < 0 || lx > L.W || ly > L.H) return null;
    if (ly < L.headH) return { z: 'head' };
    var k = Math.floor((ly - L.headH) / L.rowH); return k < o.tasks.length ? { z: 'row', i: k } : { z: 'head' };
  }
  function gTaskDialog(eng, o, i) {
    var t = o.tasks[i], nameI = h('input', { class: 'inp', value: t.n || '' }), dep = h('select', { class: 'inp' }), s = schedule(o).r[i];
    dep.appendChild(h('option', { value: '-1', text: 'Nenhuma (data própria)' }));
    for (var k = 0; k < o.tasks.length; k++) if (k !== i && k < i) dep.appendChild(h('option', { value: String(k), text: (k + 1) + '. ' + (o.tasks[k].n || '') }));
    dep.value = String(t.dep != null && t.dep < i ? t.dep : -1);
    var st = h('input', { class: 'inp', type: 'date', value: C.toISO(s.s) }), du = h('input', { class: 'inp', type: 'number', min: 1, value: t.d || 1 }), lag = h('input', { class: 'inp', type: 'number', value: t.lag || 0 });
    var pr = h('input', { class: 'inp', type: 'number', min: 0, max: 100, value: t.p || 0 }), ms = h('input', { type: 'checkbox' }); ms.checked = !!t.ms;
    var note = h('div', { class: 'muted', style: 'font-size:12px' });
    function sync() { var d = dep.value !== '-1'; st.disabled = d; lag.disabled = !d; note.textContent = d ? 'O início segue o término da tarefa anterior: se ela mudar, esta se desloca sozinha.' : 'Início fixo. As tarefas que dependem desta acompanham.'; }
    dep.addEventListener('change', sync); sync();
    function mv(dir) { return function () { var j = i + dir; if (j < 0 || j >= o.tasks.length) return; eng.ckApply(o, function (g) { var a = g.tasks; var tmp = a[i]; a[i] = a[j]; a[j] = tmp; fixDeps(g, i, j); }); }; }
    var body = h('div', { class: 'form' }, h('label', { class: 'fld' }, h('span', null, 'Tarefa'), nameI),
      h('label', { class: 'fld' }, h('span', null, 'Depende de'), dep), note,
      h('div', { class: 'tgrid g2' }, h('label', { class: 'fld' }, h('span', null, 'Início'), st), h('label', { class: 'fld' }, h('span', null, 'Folga após a anterior (dias)'), lag)),
      h('div', { class: 'tgrid g2' }, h('label', { class: 'fld' }, h('span', null, 'Duração (dias)'), du), h('label', { class: 'fld' }, h('span', null, 'Avanço (%)'), pr)),
      h('label', { class: 'fld row' }, ms, h('span', null, 'Marco (sem duração)')));
    U.modal('Tarefa ' + (i + 1), body, { cls: 'small', buttons: [
      { text: 'Excluir', cls: 'ghost', onclick: function () { eng.ckApply(o, function (g) { g.tasks.splice(i, 1); g.tasks.forEach(function (q) { if (q.dep === i) q.dep = -1; else if (q.dep > i) q.dep--; }); }); } },
      { text: '↑', cls: 'ghost', onclick: mv(-1) }, { text: '↓', cls: 'ghost', onclick: mv(1) },
      { text: 'Cancelar', cls: 'ghost' },
      { text: 'Aplicar', cls: 'primary', onclick: function () {
        eng.ckApply(o, function (g) { var q = g.tasks[i]; q.n = nameI.value.trim() || 'Tarefa'; q.dep = +dep.value; if (q.dep < 0) q.s = st.value || q.s; q.lag = +lag.value || 0; q.d = Math.max(1, +du.value | 0); q.p = Math.max(0, Math.min(100, +pr.value || 0)); q.ms = ms.checked; });
      } }] });
  }
  function fixDeps(g, a, b) { g.tasks.forEach(function (q) { if (q.dep === a) q.dep = b; else if (q.dep === b) q.dep = a; }); g.tasks.forEach(function (q, k) { if (q.dep != null && q.dep >= k) q.dep = -1; }); }
  function gSettings(eng, o) {
    var title = h('input', { class: 'inp', value: o.title || '' }), st = h('input', { class: 'inp', type: 'date', value: o.start }), wd = h('input', { type: 'checkbox' }), td = h('input', { type: 'checkbox' });
    wd.checked = !!o.st.wd; td.checked = !!o.st.today;
    var body = h('div', { class: 'form' }, h('label', { class: 'fld' }, h('span', null, 'Título'), title), h('label', { class: 'fld' }, h('span', null, 'Data inicial do projeto'), st),
      h('label', { class: 'fld row' }, wd, h('span', null, 'Contar só dias úteis (seg–sex)')), h('label', { class: 'fld row' }, td, h('span', null, 'Mostrar linha de hoje')),
      h('div', { class: 'muted', style: 'font-size:12px' }, 'Toque numa linha do cronograma para editar a tarefa. Mudou uma data ou duração, as barras e as tarefas dependentes se movem sozinhas.'));
    U.modal('Cronograma', body, { cls: 'small', buttons: [
      { text: '+ Nova tarefa', cls: 'ghost', onclick: function () { eng.ckApply(o, function (g) { var k = g.tasks.length; g.tasks.push({ n: 'Nova tarefa', d: 3, p: 0, dep: k ? k - 1 : -1, s: g.start }); }); } },
      { text: 'Cancelar', cls: 'ghost' },
      { text: 'Aplicar', cls: 'primary', onclick: function () { eng.ckApply(o, function (g) { g.title = title.value; g.start = st.value || g.start; g.st.wd = wd.checked; g.st.today = td.checked; }); } }] });
  }

  /* =================== CARTA DE CONTROLE =================== */
  var A2 = { 2: 1.880, 3: 1.023, 4: 0.729, 5: 0.577, 6: 0.483, 7: 0.419, 8: 0.373, 9: 0.337, 10: 0.308 }, D3 = { 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0.076, 8: 0.136, 9: 0.184, 10: 0.223 };
  var D4 = { 2: 3.267, 3: 2.574, 4: 2.282, 5: 2.114, 6: 2.004, 7: 1.924, 8: 1.864, 9: 1.816, 10: 1.777 }, D2 = { 2: 1.128, 3: 1.693, 4: 2.059, 5: 2.326, 6: 2.534, 7: 2.704, 8: 2.847, 9: 2.970, 10: 3.078 };
  S.parseData = function (txt) {
    return String(txt || '').replace(/\r/g, '').split('\n').map(function (l) { return l.split(/[\t;\s]+/).map(num).filter(function (v) { return !isNaN(v); }); }).filter(function (a) { return a.length; });
  };
  S.ccStats = function (o) {
    var d = o.data || [], r = { pts: [], rng: [], n: 0 }, i;
    if (o.kind === 'imr') {
      var xs = []; d.forEach(function (a) { a.forEach(function (v) { xs.push(v); }); });
      if (xs.length < 2) return null;
      var mr = []; for (i = 1; i < xs.length; i++) mr.push(Math.abs(xs[i] - xs[i - 1]));
      var xb = xs.reduce(function (a, b) { return a + b; }, 0) / xs.length, mb = mr.reduce(function (a, b) { return a + b; }, 0) / mr.length;
      r.pts = xs; r.rng = [NaN].concat(mr); r.cl = xb; r.ucl = xb + 2.66 * mb; r.lcl = xb - 2.66 * mb; r.rcl = mb; r.rucl = 3.267 * mb; r.rlcl = 0; r.sigma = mb / 1.128; r.n = 1; r.names = ['I', 'MR'];
    } else {
      var g = d.filter(function (a) { return a.length >= 2; }); if (g.length < 2) return null;
      var n = Math.min(10, Math.max(2, Math.round(g.reduce(function (a, b) { return a + b.length; }, 0) / g.length)));
      r.pts = g.map(function (a) { return a.reduce(function (x, y) { return x + y; }, 0) / a.length; });
      r.rng = g.map(function (a) { return Math.max.apply(null, a) - Math.min.apply(null, a); });
      var xb2 = r.pts.reduce(function (a, b) { return a + b; }, 0) / r.pts.length, rb = r.rng.reduce(function (a, b) { return a + b; }, 0) / r.rng.length;
      r.cl = xb2; r.ucl = xb2 + A2[n] * rb; r.lcl = xb2 - A2[n] * rb; r.rcl = rb; r.rucl = D4[n] * rb; r.rlcl = D3[n] * rb; r.sigma = rb / D2[n]; r.n = n; r.names = ['X̄', 'R'];
    }
    r.oot = r.pts.map(function (v) { return v > r.ucl || v < r.lcl; });
    r.root = r.rng.map(function (v) { return !isNaN(v) && (v > r.rucl || v < r.rlcl - 1e-12); });
    r.run = r.pts.map(function () { return false; }); /* 7 seguidos do mesmo lado da linha central */
    var run = 0, side = 0; r.pts.forEach(function (v, k) { var sd = v > r.cl ? 1 : (v < r.cl ? -1 : 0); if (sd && sd === side) run++; else { run = sd ? 1 : 0; side = sd; } if (run >= 7) for (var q = k; q > k - run; q--) r.run[q] = true; });
    r.nOot = r.oot.filter(Boolean).length + r.root.filter(Boolean).length; r.nRun = r.run.filter(Boolean).length;
    if (o.lsl != null && o.usl != null && r.sigma > 0) { r.cp = (o.usl - o.lsl) / (6 * r.sigma); r.cpk = Math.min(o.usl - r.cl, r.cl - o.lsl) / (3 * r.sigma); }
    return r;
  };
  S.ccMake = function (data, kind) {
    return { id: uid(), t: 'cc', x: 40, y: 40, sc: 1, kind: kind || 'xr', title: 'Carta de controle', unit: '', lsl: null, usl: null, data: data || [] };
  };
  var CW = 600, CH = 190;
  function cBbox(o) { var sc = o.sc || 1; return { x0: o.x, y0: o.y, x1: o.x + CW * sc, y1: o.y + (CH * 2 + 120) * sc }; }
  function panel(ctx, y, name, pts, cl, ucl, lcl, bad, run, unit, sp) {
    var pl = 50, pr = 70, w = CW - pl - pr, hgt = CH - 36, top = y + 24;
    var lo = Math.min(lcl, Math.min.apply(null, pts.filter(isFinite))), hi = Math.max(ucl, Math.max.apply(null, pts.filter(isFinite)));
    if (sp) { if (sp.lsl != null) lo = Math.min(lo, sp.lsl); if (sp.usl != null) hi = Math.max(hi, sp.usl); }
    var pad = (hi - lo) * 0.08 || 1; lo -= pad; hi += pad;
    var Y = function (v) { return top + hgt * (1 - (v - lo) / (hi - lo)); };
    ctx.fillStyle = INK; ctx.font = FONT(12, true); ctx.textAlign = 'left'; ctx.fillText('Carta ' + name + (unit ? ' (' + unit + ')' : ''), 8, y + 10);
    ctx.strokeStyle = '#e4e7ec'; ctx.lineWidth = 1; ctx.strokeRect(pl, top, w, hgt);
    var lim = function (v, col, lbl, dash) { var yy = Y(v); ctx.strokeStyle = col; ctx.lineWidth = 1.4; ctx.setLineDash(dash ? [7, 4] : []); ctx.beginPath(); ctx.moveTo(pl, yy); ctx.lineTo(pl + w, yy); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = col; ctx.font = FONT(9.5, true); ctx.textAlign = 'left'; ctx.fillText(lbl + ' ' + fmt(v, 3), pl + w + 5, yy); };
    lim(ucl, '#d9534f', 'LSC', true); lim(cl, '#12908e', 'LM', false); if (lcl > lo) lim(lcl, '#d9534f', 'LIC', true);
    if (sp) { if (sp.usl != null) lim(sp.usl, '#b7791f', 'LSE', true); if (sp.lsl != null) lim(sp.lsl, '#b7791f', 'LIE', true); }
    var n = pts.length, X = function (k) { return pl + w * (n === 1 ? 0.5 : k / (n - 1)) * 0.96 + w * 0.02; };
    ctx.strokeStyle = '#475467'; ctx.lineWidth = 1.5; ctx.beginPath(); var st = false; pts.forEach(function (v, k) { if (!isFinite(v)) return; if (!st) { ctx.moveTo(X(k), Y(v)); st = true; } else ctx.lineTo(X(k), Y(v)); }); ctx.stroke();
    ctx.textAlign = 'center'; pts.forEach(function (v, k) {
      if (!isFinite(v)) return; ctx.fillStyle = bad[k] ? '#d9534f' : (run && run[k] ? '#f0a020' : '#534AB7'); ctx.beginPath(); ctx.arc(X(k), Y(v), bad[k] ? 4.6 : 3.2, 0, 6.2832); ctx.fill();
      if (n <= 40 || k % Math.ceil(n / 40) === 0) { ctx.fillStyle = SOFT; ctx.font = FONT(8.5, false); ctx.fillText(String(k + 1), X(k), top + hgt + 10); }
    });
  }
  function cDraw(ctx, o) {
    var sc = o.sc || 1, r = S.ccStats(o); ctx.save(); ctx.translate(o.x, o.y); ctx.scale(sc, sc); ctx.textBaseline = 'middle';
    var H = CH * 2 + 120; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, CW, H);
    ctx.fillStyle = ACC; ctx.fillRect(0, 0, CW, 24); ctx.fillStyle = '#fff'; ctx.font = FONT(12.5, true); ctx.textAlign = 'left'; ctx.fillText((o.title || 'Carta de controle') + (o.kind === 'imr' ? '  ·  Individuais e amplitude móvel' : '  ·  X̄-R'), 8, 12);
    if (!r) { ctx.fillStyle = SOFT; ctx.font = FONT(12, false); ctx.textAlign = 'center'; ctx.fillText('Toque aqui e cole as medições (um subgrupo por linha)', CW / 2, H / 2); }
    else {
      var sp = (o.lsl != null || o.usl != null) ? { lsl: o.lsl, usl: o.usl } : null;
      panel(ctx, 28, r.names[0], r.pts, r.cl, r.ucl, r.lcl, r.oot, r.run, o.unit, sp);
      panel(ctx, 28 + CH, r.names[1], r.rng, r.rcl, r.rucl, r.rlcl, r.root, null, o.unit, null);
      var y0 = 28 + CH * 2 + 6;
      ctx.fillStyle = r.nOot ? '#fbe3e1' : (r.nRun ? '#fdf0d5' : '#dff3e8'); ctx.fillRect(8, y0, CW - 16, 70);
      ctx.fillStyle = INK; ctx.font = FONT(11.5, true); ctx.textAlign = 'left';
      var msg = r.nOot ? 'PROCESSO FORA DE CONTROLE: ' + r.nOot + ' ponto(s) além dos limites (vermelho)' : (r.nRun ? 'ATENÇÃO: sequência de 7 ou mais pontos do mesmo lado da linha central (laranja)' : 'Processo estável: nenhum ponto fora dos limites');
      ctx.fillText(msg, 16, y0 + 14);
      ctx.font = FONT(10.5, false); ctx.fillStyle = '#344054';
      ctx.fillText('Subgrupos: ' + r.pts.length + (r.n > 1 ? '   n = ' + r.n : '') + '   ·   LM ' + fmt(r.cl, 3) + '   LSC ' + fmt(r.ucl, 3) + '   LIC ' + fmt(r.lcl, 3) + '   ·   σ estimado ' + fmt(r.sigma, 4), 16, y0 + 33);
      ctx.fillText(r.cp != null ? 'Cp ' + fmt(r.cp, 2) + '   ·   Cpk ' + fmt(r.cpk, 2) + (r.cpk < 1.33 ? '   (abaixo de 1,33)' : '   (atende 1,33)') : 'Informe LIE e LSE nas configurações para calcular Cp e Cpk.', 16, y0 + 52);
    }
    ctx.strokeStyle = '#8a94a6'; ctx.lineWidth = 1.8; ctx.strokeRect(0, 0, CW, H); ctx.restore();
  }
  function cDialog(eng, o, onOk) {
    var data = o ? o.data : exampleData(), kind = o ? o.kind : 'xr';
    var ta = h('textarea', { class: 'inp', rows: 8, style: 'font-family:monospace' }); ta.value = data.map(function (a) { return a.join(' ').replace(/\./g, ','); }).join('\n');
    var title = h('input', { class: 'inp', value: o ? o.title : 'Carta de controle' }), unit = h('input', { class: 'inp', value: o ? o.unit || '' : 'mm' });
    var lsl = h('input', { class: 'inp', value: o && o.lsl != null ? String(o.lsl).replace('.', ',') : '' }), usl = h('input', { class: 'inp', value: o && o.usl != null ? String(o.usl).replace('.', ',') : '' });
    var sel = h('select', { class: 'inp' }, h('option', { value: 'xr', text: 'X̄-R (subgrupos de 2 a 10 medições)' }), h('option', { value: 'imr', text: 'Individuais I-MR (uma medição por ponto)' })); sel.value = kind;
    var body = h('div', { class: 'form' }, h('label', { class: 'fld' }, h('span', null, 'Título'), title), h('label', { class: 'fld' }, h('span', null, 'Tipo'), sel),
      h('label', { class: 'fld' }, h('span', null, 'Medições: um subgrupo por linha (separe por espaço, tab ou ponto e vírgula; dá para colar do Excel)'), ta),
      h('div', { class: 'tgrid g3' }, h('label', { class: 'fld' }, h('span', null, 'Unidade'), unit), h('label', { class: 'fld' }, h('span', null, 'LIE (opcional)'), lsl), h('label', { class: 'fld' }, h('span', null, 'LSE (opcional)'), usl)),
      h('div', { class: 'muted', style: 'font-size:12px' }, 'Limites de controle calculados com as constantes A2, D3, D4 e d2 (X̄-R) ou 2,66 e 3,267 (I-MR). Regra de sequência: 7 pontos do mesmo lado.'));
    U.modal(o ? 'Dados da carta de controle' : 'Inserir carta de controle', body, { cls: 'wide', buttons: [{ text: 'Cancelar', cls: 'ghost' }, { text: o ? 'Aplicar' : 'Inserir', cls: 'primary', onclick: function () {
      var d = S.parseData(ta.value), a = num(lsl.value), b = num(usl.value);
      onOk({ data: d, kind: sel.value, title: title.value.trim() || 'Carta de controle', unit: unit.value.trim(), lsl: isNaN(a) ? null : a, usl: isNaN(b) ? null : b });
    } }] });
  }
  function exampleData() {
    var v = [[10.02, 10.05, 9.98, 10.01, 10.04], [10.00, 9.97, 10.03, 10.02, 9.99], [10.06, 10.04, 10.01, 10.03, 10.05], [9.96, 10.00, 9.99, 10.02, 9.98], [10.01, 10.03, 10.00, 9.99, 10.02], [10.04, 10.02, 10.05, 10.01, 10.03], [9.99, 10.01, 10.00, 9.97, 10.02], [10.03, 10.05, 10.02, 10.04, 10.06], [10.00, 10.02, 9.98, 10.01, 10.00], [10.02, 10.00, 10.03, 10.01, 9.99], [10.05, 10.07, 10.04, 10.06, 10.08], [10.01, 9.99, 10.02, 10.00, 10.03], [9.98, 10.00, 10.01, 9.99, 10.02], [10.03, 10.01, 10.04, 10.02, 10.00], [10.00, 10.02, 9.99, 10.01, 10.03], [10.12, 10.10, 10.14, 10.11, 10.13]];
    return v;
  }

  /* =================== entradas =================== */
  S.bbox = function (o) { return o.t === 'gt' ? gBbox(o) : cBbox(o); };
  S.draw = function (ctx, o) { if (o.t === 'gt') gDraw(ctx, o); else cDraw(ctx, o); };
  S.hit = function (o, x, y) {
    var b = S.bbox(o); if (x < b.x0 || y < b.y0 || x > b.x1 || y > b.y1) return null;
    return o.t === 'gt' ? gHit(o, x, y) : { z: 'all' };
  };
  S.edit = function (eng, o, z) {
    if (o.t === 'gt') { if (z && z.z === 'row') gTaskDialog(eng, o, z.i); else gSettings(eng, o); }
    else cDialog(eng, o, function (v) { eng.ckApply(o, function (g) { g.data = v.data; g.kind = v.kind; g.title = v.title; g.unit = v.unit; g.lsl = v.lsl; g.usl = v.usl; }); });
  };
  S.insert = function (kind, eng, place) {
    if (kind === 'gt') { var g = S.gtMake(); place(g); }
    else cDialog(eng, null, function (v) { var c = S.ccMake(v.data, v.kind); c.title = v.title; c.unit = v.unit; c.lsl = v.lsl; c.usl = v.usl; place(c); });
  };
  S.text = function (o) {
    if (o.t === 'gt') return (o.title || '') + ' ' + o.tasks.map(function (t) { return t.n; }).join(' ');
    var r = S.ccStats(o); return (o.title || '') + ' carta de controle' + (r ? ' ' + (r.nOot ? 'fora de controle' : 'estável') : '');
  };
})(window);
