/* Fluxograma editável: caixas 'nd' e conectores 'cn' que seguem as caixas quando elas são movidas. */
(function (G) {
  'use strict';
  var U = G.UI, h = U.h, R = G.Render;
  var Fl = G.Fl = {};
  var SHAPES = [['proc', 'Processo'], ['term', 'Início / fim'], ['dec', 'Decisão'], ['data', 'Dados'], ['doc', 'Documento'], ['circ', 'Conector']];
  var COLORS = ['#e8eefc', '#e3f5ec', '#fdf0d5', '#fde4e4', '#efe6fb', '#ffffff'];
  var EDGE = '#3b4559';
  Fl.SHAPES = SHAPES; Fl.COLORS = COLORS;
  function uid() { return G.Store.uid(); }
  var mctx = null;
  function font(fs) { return '600 ' + fs + 'px ' + (R.FONTS ? R.FONTS.sans : 'sans-serif'); }
  function wrap(text, fs, maxw) {
    if (!mctx) mctx = document.createElement('canvas').getContext('2d');
    mctx.font = font(fs); var out = [];
    String(text || '').split('\n').forEach(function (para) {
      var cur = '';
      para.split(/\s+/).forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (cur && mctx.measureText(t).width > maxw) { out.push(cur); cur = w; } else cur = t; });
      out.push(cur);
    });
    return out;
  }
  Fl.node = function (k, txt, x, y) {
    var n = { id: uid(), t: 'nd', k: k || 'proc', x: x || 60, y: y || 60, w: k === 'circ' ? 54 : (k === 'dec' ? 170 : 150), h: k === 'circ' ? 54 : (k === 'dec' ? 100 : 64), txt: txt || '', c: k === 'dec' ? '#fdf0d5' : (k === 'term' ? '#e3f5ec' : '#e8eefc'), fs: 15 };
    return n;
  };
  /* ajusta a altura ao texto */
  Fl.fitText = function (n) {
    if (n.k === 'circ') return;
    var inner = n.k === 'dec' ? n.w * 0.58 : n.w - 22, ls = wrap(n.txt, n.fs, inner), need = ls.length * n.fs * 1.25 + (n.k === 'dec' ? 46 : 26);
    if (need > n.h) n.h = Math.ceil(need);
  };
  Fl.bbox = function (o) { return { x0: o.x, y0: o.y, x1: o.x + o.w, y1: o.y + o.h }; };
  function path(ctx, n) {
    var x = n.x, y = n.y, w = n.w, h = n.h; ctx.beginPath();
    switch (n.k) {
      case 'term': { var r = h / 2; ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2); ctx.lineTo(x + r, y + h); ctx.arc(x + r, y + r, r, Math.PI / 2, Math.PI * 1.5); ctx.closePath(); break; }
      case 'dec': ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w, y + h / 2); ctx.lineTo(x + w / 2, y + h); ctx.lineTo(x, y + h / 2); ctx.closePath(); break;
      case 'data': { var s = Math.min(26, w * 0.18); ctx.moveTo(x + s, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w - s, y + h); ctx.lineTo(x, y + h); ctx.closePath(); break; }
      case 'doc': { var q = h * 0.14; ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h - q); ctx.bezierCurveTo(x + w * 0.75, y + h - q * 2.6, x + w * 0.6, y + h + q * 0.8, x + w / 2, y + h - q); ctx.bezierCurveTo(x + w * 0.35, y + h - q * 2.8, x + w * 0.2, y + h + q * 0.8, x, y + h - q); ctx.closePath(); break; }
      case 'circ': ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); break;
      default: { var rr = 6; ctx.moveTo(x + rr, y); ctx.lineTo(x + w - rr, y); ctx.quadraticCurveTo(x + w, y, x + w, y + rr); ctx.lineTo(x + w, y + h - rr); ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h); ctx.lineTo(x + rr, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - rr); ctx.lineTo(x, y + rr); ctx.quadraticCurveTo(x, y, x + rr, y); ctx.closePath(); }
    }
  }
  Fl.drawNode = function (ctx, n) {
    ctx.save(); path(ctx, n); ctx.fillStyle = n.c || '#e8eefc'; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = EDGE; ctx.stroke();
    if (n.txt) {
      var inner = n.k === 'dec' ? n.w * 0.58 : n.k === 'circ' ? n.w * 0.8 : n.w - 22, ls = wrap(n.txt, n.fs, inner), lh = n.fs * 1.25;
      ctx.font = font(n.fs); ctx.fillStyle = '#1c2230'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      var top = n.y + n.h / 2 - (ls.length - 1) * lh / 2 - (n.k === 'doc' ? n.h * 0.05 : 0);
      ls.forEach(function (t, i) { ctx.fillText(t, n.x + n.w / 2, top + i * lh); });
    }
    ctx.restore();
  };
  /* ---------- conectores ---------- */
  function find(objs, id) { for (var i = 0; i < objs.length; i++) if (objs[i].id === id && objs[i].t === 'nd') return objs[i]; return null; }
  function side(n, s) { return s === 'r' ? { x: n.x + n.w, y: n.y + n.h / 2 } : s === 'l' ? { x: n.x, y: n.y + n.h / 2 } : s === 'b' ? { x: n.x + n.w / 2, y: n.y + n.h } : { x: n.x + n.w / 2, y: n.y }; }
  Fl.route = function (cn, objs) {
    var a = find(objs, cn.from), b = find(objs, cn.to); if (!a || !b) return null;
    var ac = { x: a.x + a.w / 2, y: a.y + a.h / 2 }, bc = { x: b.x + b.w / 2, y: b.y + b.h / 2 }, dx = bc.x - ac.x, dy = bc.y - ac.y;
    var sa, sb, vert;
    if (cn.sa && cn.sb) { sa = cn.sa; sb = cn.sb; vert = sa === 'b' || sa === 't'; }
    else if (Math.abs(dy) * 1.15 >= Math.abs(dx)) { vert = true; sa = dy >= 0 ? 'b' : 't'; sb = dy >= 0 ? 't' : 'b'; }
    else { vert = false; sa = dx >= 0 ? 'r' : 'l'; sb = dx >= 0 ? 'l' : 'r'; }
    var p = side(a, sa), q = side(b, sb), pts;
    if (cn.st === 'straight') pts = [p, q];
    else if (vert) { var my = (p.y + q.y) / 2; pts = Math.abs(p.x - q.x) < 2 ? [p, q] : [p, { x: p.x, y: my }, { x: q.x, y: my }, q]; }
    else { var mx = (p.x + q.x) / 2; pts = Math.abs(p.y - q.y) < 2 ? [p, q] : [p, { x: mx, y: p.y }, { x: mx, y: q.y }, q]; }
    return { pts: pts };
  };
  Fl.bboxCn = function (cn, objs) {
    var r = Fl.route(cn, objs || []); if (!r) return { x0: 0, y0: 0, x1: 0, y1: 0 };
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; r.pts.forEach(function (p) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); });
    return { x0: x0 - 12, y0: y0 - 12, x1: x1 + 12, y1: y1 + 12 };
  };
  Fl.drawCn = function (ctx, cn, objs) {
    var r = Fl.route(cn, objs); if (!r) return; var pts = r.pts, n = pts.length;
    ctx.save(); ctx.strokeStyle = cn.c || EDGE; ctx.fillStyle = cn.c || EDGE; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (cn.dash) ctx.setLineDash([8, 6]);
    var last = pts[n - 1], prev = pts[n - 2], ang = Math.atan2(last.y - prev.y, last.x - prev.x), end = last;
    if (cn.ar !== false) end = { x: last.x - Math.cos(ang) * 8, y: last.y - Math.sin(ang) * 8 };
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (var i = 1; i < n - 1; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.lineTo(end.x, end.y); ctx.stroke(); ctx.setLineDash([]);
    if (cn.ar !== false) { ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(last.x - Math.cos(ang - 0.45) * 13, last.y - Math.sin(ang - 0.45) * 13); ctx.lineTo(last.x - Math.cos(ang + 0.45) * 13, last.y - Math.sin(ang + 0.45) * 13); ctx.closePath(); ctx.fill(); }
    if (cn.lb) {
      var m = pts.length === 2 ? { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 } : { x: (pts[1].x + pts[2].x) / 2, y: (pts[1].y + pts[2].y) / 2 };
      ctx.font = '600 13px ' + (R.FONTS ? R.FONTS.sans : 'sans-serif'); var w = ctx.measureText(cn.lb).width + 10;
      ctx.fillStyle = '#fff'; ctx.fillRect(m.x - w / 2, m.y - 10, w, 20); ctx.fillStyle = '#1c2230'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(cn.lb, m.x, m.y);
    }
    ctx.restore();
  };
  Fl.distCn = function (cn, objs, x, y) {
    var r = Fl.route(cn, objs); if (!r) return 1e9; var best = 1e9;
    for (var i = 0; i < r.pts.length - 1; i++) {
      var a = r.pts[i], b = r.pts[i + 1], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / l2)) : 0;
      best = Math.min(best, Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy)));
    }
    return best;
  };
  Fl.text = function (o) { return o.txt || ''; };

  /* ---------- fluxo a partir de lista ---------- */
  /* cada linha vira uma caixa; "?" no fim vira decisão; primeira e última linha viram início/fim */
  Fl.fromList = function (txt, pw, x0, y0) {
    var lines = String(txt || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean), objs = [], prev = null, y = y0;
    lines.forEach(function (l, i) {
      var k = /\?\s*$/.test(l) ? 'dec' : (i === 0 || i === lines.length - 1) ? 'term' : 'proc';
      var n = Fl.node(k, l.replace(/^[-*•\d.)\s]+/, '') || l, 0, y); n.x = Math.round(Math.min(Math.max(20, (pw - n.w) / 2), pw - n.w - 20)); Fl.fitText(n);
      objs.push(n); if (prev) objs.push({ id: uid(), t: 'cn', from: prev.id, to: n.id, st: 'elbow', ar: true });
      prev = n; y += n.h + 46;
    });
    return objs;
  };

  /* ---------- janelas ---------- */
  function shapePicker(cur, cb) {
    var wrap = h('div', { class: 'fl-shapes' });
    SHAPES.forEach(function (s) { var b = h('button', { class: 'btn small' + (cur === s[0] ? ' primary' : ''), text: s[1] }); b.addEventListener('click', function () { cur = s[0]; Array.prototype.forEach.call(wrap.children, function (x) { x.classList.toggle('primary', x === b); }); cb(cur); }); wrap.appendChild(b); });
    return wrap;
  }
  Fl.nodeDialog = function (n, onOk, title) {
    var k = n.k, c = n.c, ta = h('textarea', { class: 'inp', rows: 3 }); ta.value = n.txt || '';
    var body = h('div', { class: 'form' }, h('label', { class: 'fld' }, h('span', null, 'Texto da caixa'), ta), h('div', { class: 'fld' }, h('span', null, 'Forma'), shapePicker(k, function (v) { k = v; })),
      h('div', { class: 'fld' }, h('span', null, 'Cor'), G.App.swatches(COLORS, c, function (v) { c = v; })));
    U.modal(title || 'Caixa do fluxograma', body, { cls: 'small', buttons: [{ text: 'Cancelar', cls: 'ghost' }, { text: 'Aplicar', cls: 'primary', onclick: function () { onOk({ txt: ta.value, k: k, c: c }); } }] });
    setTimeout(function () { ta.focus(); }, 60);
  };
  Fl.listDialog = function (onOk) {
    var ta = h('textarea', { class: 'inp', rows: 8, placeholder: 'Uma etapa por linha. Exemplo:\nInício\nReceber material\nMaterial conforme?\nArmazenar\nFim' });
    U.modal('Criar fluxo a partir de lista', h('div', { class: 'form' }, h('p', { class: 'msg' }, 'Cada linha vira uma caixa ligada à seguinte. Linhas que terminam em "?" viram decisão; a primeira e a última viram início e fim. Depois dá para mover e ligar de outro jeito.'), ta), { cls: 'small', buttons: [{ text: 'Cancelar', cls: 'ghost' }, { text: 'Criar', cls: 'primary', onclick: function () { if (!ta.value.trim()) { U.toast('Escreva ao menos uma etapa'); return false; } onOk(ta.value); } }] });
  };
  /* ligar a caixa 'n' a outra */
  Fl.connectDialog = function (eng, n, objs) {
    var others = objs.filter(function (o) { return o.t === 'nd' && o.id !== n.id; });
    if (!others.length) { U.toast('Insira outra caixa para poder ligar'); return; }
    var to = others[0].id, st = 'elbow', lb = '', dash = false;
    var sel = h('select', { class: 'inp' }, others.map(function (o, i) { return h('option', { value: o.id, text: (i + 1) + '. ' + (o.txt || '(sem texto)').slice(0, 40) }); }));
    sel.addEventListener('change', function () { to = sel.value; });
    var lbi = h('input', { class: 'inp', type: 'text', placeholder: 'Ex.: Sim / Não (opcional)' }); lbi.addEventListener('input', function () { lb = lbi.value; });
    var body = h('div', { class: 'form' }, h('label', { class: 'fld' }, h('span', null, 'Ligar a'), sel),
      h('div', { class: 'fld' }, h('span', null, 'Linha'), U.seg([{ v: 'elbow', t: 'Em ângulo' }, { v: 'straight', t: 'Reta' }], st, function (v) { st = v; })),
      h('label', { class: 'fld' }, h('span', null, 'Rótulo'), lbi), U.switchRow('Tracejada', false, function (v) { dash = v; }));
    U.modal('Ligar caixas', body, { cls: 'small', buttons: [{ text: 'Cancelar', cls: 'ghost' }, { text: 'Ligar', cls: 'primary', onclick: function () {
      var cn = { id: uid(), t: 'cn', from: n.id, to: to, st: st, ar: true }; if (lb.trim()) cn.lb = lb.trim(); if (dash) cn.dash = true; eng.addObj(cn);
    } }] });
  };
  Fl.editCn = function (eng, cn) {
    var st = cn.st || 'elbow', lb = cn.lb || '', ar = cn.ar !== false, dash = !!cn.dash;
    var lbi = h('input', { class: 'inp', type: 'text', value: lb }); lbi.addEventListener('input', function () { lb = lbi.value; });
    var body = h('div', { class: 'form' }, h('div', { class: 'fld' }, h('span', null, 'Linha'), U.seg([{ v: 'elbow', t: 'Em ângulo' }, { v: 'straight', t: 'Reta' }], st, function (v) { st = v; })),
      h('label', { class: 'fld' }, h('span', null, 'Rótulo'), lbi), U.switchRow('Seta na ponta', ar, function (v) { ar = v; }), U.switchRow('Tracejada', dash, function (v) { dash = v; }));
    U.modal('Ligação', body, { cls: 'small', buttons: [{ text: 'Cancelar', cls: 'ghost' }, { text: 'Aplicar', cls: 'primary', onclick: function () { eng.ckApply(cn, function (t) { t.st = st; t.ar = ar; t.dash = dash; if (lb.trim()) t.lb = lb.trim(); else delete t.lb; }); } }] });
  };
})(window);
