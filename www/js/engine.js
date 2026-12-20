/* Motor de escrita: canvas, canetas, borracha, laço, formas, texto, zoom/pan, rejeição de palma e histórico. */
(function (G) {
  'use strict';

  var R = G.Render;
  var PALM_MS = 1200;

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function r1(v) { return Math.round(v * 10) / 10; }
  function distSeg(px, py, x1, y1, x2, y2) {
    var dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
    var t = l2 ? clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1) : 0;
    var qx = x1 + t * dx, qy = y1 + t * dy;
    return Math.hypot(px - qx, py - qy);
  }
  function clone(o) {
    var c = Object.assign({}, o);
    if (o.pts) c.pts = o.pts.slice();
    if (o.t === 'ck' || o.t === 'tb' || (G.Smart && G.Smart.is(o.t))) return JSON.parse(JSON.stringify(o));
    return c;
  }
  function pointInPoly(x, y, poly) {
    var inside = false;
    for (var i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) {
      var xi = poly[i], yi = poly[i + 1], xj = poly[j], yj = poly[j + 1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }

  var PEN_TOOLS = { pen: 1, fountain: 1, calli: 1, pencil: 1, brush: 1, marker: 1 };

  function Engine(host) {
    var self = this;
    var dpr = Math.max(1, G.devicePixelRatio || 1);
    var W = 0, H = 0;
    var page = null, extras = null;
    var view = { s: 1, tx: 0, ty: 0 }, rv = { s: 1, tx: 0, ty: 0 };
    var hists = new WeakMap();
    var listeners = {};
    var tool = 'pen';
    var act = null;             // ação em curso
    var touches = new Map();    // toques usados como gesto
    var gest = null;
    var palmUntil = 0, penHover = false, penDown = false, penLast = 0, penTimer = 0;
    var hover = null;
    var sel = null;             // { ids:[], bb:{x0,y0,x1,y1}, orig, bb0 }
    var skipIds = new Set();
    var raf = 0, topDirty = false, baseDirty = false, idleTimer = 0;
    var tapInfo = null;

    var cfg = self.cfg = {
      pen: { c: '#1a1a1a', w: 2.2, a: 1 },
      fountain: { c: '#1b2a6b', w: 3.2, a: 1 },
      calli: { c: '#222222', w: 6, a: 1, na: 40 },
      pencil: { c: '#3a3a3a', w: 3.2, a: 1 },
      brush: { c: '#b3261e', w: 9, a: 1 },
      marker: { c: '#ffe14d', w: 18, a: 0.45 },
      eraser: { w: 22, mode: 'stroke' },
      shape: { kind: 'line', c: '#1a1a1a', w: 2.2, a: 1, f: null },
      text: { fs: 20, c: '#1a1a1a', ff: 'sans', b: false, i: false },
      stab: 0.3, pressure: 1, straighten: true,
      fingerNav: 'smart',     // no modo 'só caneta': 'smart' = dedos movem e dão zoom, palma ignorada; 'hand' = dedos só com a ferramenta Mão
      palm: 'pen',            // 'pen' = só a caneta escreve; 'smart' = dedo escreve com rejeição de palma
      palmSize: 34,
      barrel: 'eraser',       // botão da caneta: eraser | lasso | none
      gestures: true,
      lockWidth: false,       // zoom mínimo = largura da página, sempre centralizada
      scribbleDel: true,      // rabisco em cima de texto/forma/imagem apaga o objeto
      snapShapes: true
    };

    /* ---------- DOM ---------- */
    host.classList.add('eng-host');
    var base = document.createElement('canvas'), top = document.createElement('canvas');
    base.className = 'eng-cv'; top.className = 'eng-cv eng-top';
    host.appendChild(base); host.appendChild(top);
    var bctx = base.getContext('2d'), tctx = top.getContext('2d');
    var ta = document.createElement('textarea');
    ta.className = 'eng-text'; ta.spellcheck = false; ta.style.display = 'none';
    host.appendChild(ta);
    host.style.touchAction = 'none';
    host.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    /* ---------- eventos internos ---------- */
    self.on = function (n, fn) { (listeners[n] = listeners[n] || []).push(fn); };
    function emit(n, a, b) { (listeners[n] || []).forEach(function (f) { f(a, b); }); }

    /* ---------- histórico ---------- */
    function Hs() {
      var h = hists.get(page);
      if (!h) { h = { u: [], r: [] }; hists.set(page, h); }
      return h;
    }
    function removeIds(ids) {
      var set = new Set(ids), os = page.objs;
      for (var i = os.length - 1; i >= 0; i--) if (set.has(os[i].id)) { R.invalidate(os[i]); os.splice(i, 1); }
    }
    function insertAt(list) {
      list.slice().sort(function (a, b) { return a.i - b.i; }).forEach(function (e) {
        page.objs.splice(Math.min(e.i, page.objs.length), 0, e.o);
      });
    }
    function applyMods(mods, key) {
      mods.forEach(function (m) {
        var o = null;
        for (var i = 0; i < page.objs.length; i++) if (page.objs[i].id === m.id) { o = page.objs[i]; break; }
        if (!o) return;
        var src = m[key];
        Object.keys(o).forEach(function (k) { delete o[k]; });
        Object.assign(o, clone(src));
        R.invalidate(o);
      });
    }
    function applyAct(a, dir) {
      if (dir === 'undo') {
        if (a.add) removeIds(a.add.map(function (e) { return e.o.id; }));
        if (a.rm) insertAt(a.rm);
        if (a.mod) applyMods(a.mod, 'b');
      } else {
        if (a.rm) removeIds(a.rm.map(function (e) { return e.o.id; }));
        if (a.add) insertAt(a.add);
        if (a.mod) applyMods(a.mod, 'a');
      }
    }
    function commit(a) {
      var h = Hs(); h.u.push(a); h.r.length = 0;
      if (h.u.length > 400) h.u.shift();
      changed();
    }
    function changed() { page.mod = Date.now(); emit('change', page); emit('hist'); }

    self.undo = function () {
      if (!page) return; endText(true);
      var h = Hs(), a = h.u.pop(); if (!a) return;
      applyAct(a, 'undo'); h.r.push(a); clearSel(); renderBase(); changed();
    };
    self.redo = function () {
      if (!page) return; endText(true);
      var h = Hs(), a = h.r.pop(); if (!a) return;
      applyAct(a, 'redo'); h.u.push(a); clearSel(); renderBase(); changed();
    };
    self.canUndo = function () { return page ? Hs().u.length > 0 : false; };
    self.canRedo = function () { return page ? Hs().r.length > 0 : false; };

    /* ---------- tamanho / renderização ---------- */
    function resize() {
      var r = host.getBoundingClientRect();
      var nw = Math.max(50, Math.round(r.width)), nh = Math.max(50, Math.round(r.height));
      if (nw === W && nh === H) return;
      var first = W === 0, ow = W, oh = H, oldView = { s: view.s, tx: view.tx, ty: view.ty };
      W = nw; H = nh;
      dpr = Math.max(1, G.devicePixelRatio || 1);
      [base, top].forEach(function (c) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); c.style.width = W + 'px'; c.style.height = H + 'px'; });
      if (page && first) self.fit();
      else if (page && fitMode) self.fit(fitMode === 'page' ? 'page' : undefined);
      else if (page && ow && oh) { view.tx = oldView.tx + (W - ow) / 2; view.ty = oldView.ty + (H - oh) / 2; clampView(); renderBase(); }
      else renderBase();
    }
    if (G.ResizeObserver) new ResizeObserver(resize).observe(host); else G.addEventListener('resize', resize);

    function setT(ctx) { ctx.setTransform(dpr * view.s, 0, 0, dpr * view.s, dpr * view.tx, dpr * view.ty); }

    function renderBase() {
      baseDirty = false;
      if (!page || !W) return;
      var ctx = bctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, base.width, base.height);
      setT(ctx);
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.38)'; ctx.shadowBlur = 16 * dpr; ctx.shadowOffsetY = 3 * dpr;
      ctx.fillStyle = page.bg || '#fff'; ctx.fillRect(0, 0, page.w, page.h);
      ctx.restore();
      var v = { x0: -view.tx / view.s, y0: -view.ty / view.s, x1: (W - view.tx) / view.s, y1: (H - view.ty) / view.s };
      R.drawPage(ctx, page, { extras: extras, view: v, skip: skipIds });
      rv = { s: view.s, tx: view.tx, ty: view.ty };
      base.style.transform = ''; top.style.transform = '';
      topDirty = true; schedule();
    }
    function cssTransform() {
      var k = view.s / rv.s;
      var t = 'translate(' + (view.tx - k * rv.tx) + 'px,' + (view.ty - k * rv.ty) + 'px) scale(' + k + ')';
      base.style.transformOrigin = '0 0'; top.style.transformOrigin = '0 0';
      base.style.transform = t; top.style.transform = t;
    }
    var fitMode = null;
    function viewChanged(quick) {
      if (quick) fitMode = null;
      emit('view', view);
      if (quick) {
        cssTransform();
        clearTimeout(idleTimer);
        idleTimer = setTimeout(function () { renderBase(); }, 90);
      } else renderBase();
    }
    function schedule() { if (!raf) raf = requestAnimationFrame(frame); }
    function frame() {
      raf = 0;
      if (baseDirty) renderBase();
      if (topDirty) drawTop();
    }
    self.refresh = function () { baseDirty = true; schedule(); };
    R.setImageLoadHandler(function () { self.refresh(); });

    /* camada superior: traço em andamento, previews, seleção, cursor da borracha */
    function drawTop() {
      topDirty = false;
      if (!page) return;
      var ctx = tctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, top.width, top.height);
      if (base.style.transform) return;
      setT(ctx);
      var light = !G.Tpl.isDark(page.bg);
      if (act && act.obj) {
        ctx.save();
        ctx.beginPath(); ctx.rect(0, 0, page.w, page.h); ctx.clip();
        R.drawObj(ctx, act.obj, light);
        ctx.restore();
      }
      if (act && act.type === 'lasso') {
        var p = act.poly;
        ctx.save();
        ctx.lineWidth = 1.6 / view.s; ctx.setLineDash([6 / view.s, 5 / view.s]); ctx.strokeStyle = '#2f6fdb';
        ctx.fillStyle = 'rgba(47,111,219,0.08)';
        ctx.beginPath(); ctx.moveTo(p[0], p[1]);
        for (var i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
        ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
      }
      if (sel) drawSel(ctx);
      var showEraser = (tool === 'eraser' || (act && act.type === 'erase')) && hover;
      if (showEraser) {
        ctx.save();
        ctx.lineWidth = 1.4 / view.s; ctx.strokeStyle = light ? 'rgba(0,0,0,0.65)' : 'rgba(255,255,255,0.8)';
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.beginPath(); ctx.arc(hover.x, hover.y, cfg.eraser.w / 2, 0, 6.2832); ctx.fill(); ctx.stroke(); ctx.restore();
      }
    }
    function drawSel(ctx) {
      var b = sel.bb, pad = 6 / view.s;
      ctx.save();
      ctx.lineWidth = 1.5 / view.s; ctx.setLineDash([6 / view.s, 4 / view.s]); ctx.strokeStyle = '#2f6fdb';
      ctx.fillStyle = 'rgba(47,111,219,0.06)';
      ctx.beginPath(); ctx.rect(b.x0 - pad, b.y0 - pad, b.x1 - b.x0 + 2 * pad, b.y1 - b.y0 + 2 * pad); ctx.fill(); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2f6fdb'; ctx.lineWidth = 2 / view.s;
      ctx.beginPath(); ctx.arc(b.x1 + pad, b.y1 + pad, 9 / view.s, 0, 6.2832); ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    /* ---------- vista ---------- */
    self.fit = function (mode) {
      if (!page || !W) return;
      var m = 20;
      if (mode === 'page') view.s = Math.min((W - m * 2) / page.w, (H - m * 2) / page.h);
      else view.s = (W - m * 2) / page.w;
      view.s = clamp(view.s, minScale(), 6);
      view.tx = (W - page.w * view.s) / 2;
      view.ty = mode === 'page' ? (H - page.h * view.s) / 2 : m;
      viewChanged(false);
      fitMode = mode === 'page' ? 'page' : 'width';
    };
    self.zoomBy = function (f, cx, cy) {
      if (cx == null) { cx = W / 2; cy = H / 2; }
      var s2 = clamp(view.s * f, minScale(), 8), px = (cx - view.tx) / view.s, py = (cy - view.ty) / view.s;
      view.s = s2; view.tx = cx - px * s2; view.ty = cy - py * s2;
      clampView(); viewChanged(true);
    };
    self.getZoom = function () { return view.s; };
    var LOCK_M = 8;
    function minScale() { return cfg.lockWidth && page && W ? Math.max(0.15, (W - 2 * LOCK_M) / page.w) : 0.15; }
    self.applyLock = function () {
      if (!page || !W) return;
      if (view.s < minScale()) view.s = minScale();
      clampView(); viewChanged(true);
    };
    function clampView() {
      if (!page) return;
      if (cfg.lockWidth) {
        var pw = page.w * view.s, ph = page.h * view.s;
        view.tx = pw <= W - 2 * LOCK_M + 0.5 ? (W - pw) / 2 : clamp(view.tx, W - pw - LOCK_M, LOCK_M);
        view.ty = ph <= H - 2 * LOCK_M ? (H - ph) / 2 : clamp(view.ty, H - ph - 24, 24);
        return;
      }
      view.tx = clamp(view.tx, 70 - page.w * view.s, W - 70);
      view.ty = clamp(view.ty, 70 - page.h * view.s, H - 70);
    }
    function toPage(e) {
      var r = host.getBoundingClientRect();
      return { x: (e.clientX - r.left - view.tx) / view.s, y: (e.clientY - r.top - view.ty) / view.s };
    }
    function toScreen(x, y) { return { x: x * view.s + view.tx, y: y * view.s + view.ty }; }

    /* ---------- página ---------- */
    self.setPage = function (p, ex, opts) {
      endText(true);
      page = p; extras = ex || null; act = null; touches.clear(); gest = null; sel = null; skipIds.clear();
      emit('select', null);
      if (!W) resize();
      if (W) { if (!opts || !opts.keepView) self.fit(); else renderBase(); }
      emit('hist');
    };
    self.setExtras = function (ex) { extras = ex; self.refresh(); };
    self.getPage = function () { return page; };
    self.setTool = function (t) {
      endText(true);
      if (t !== 'lasso') clearSel();
      tool = t; topDirty = true; schedule(); emit('tool', t);
    };
    self.getTool = function () { return tool; };

    /* ---------- seleção ---------- */
    function objsByIds(ids) {
      if (page) R.setCur(page.objs);
      var set = new Set(ids);
      return page.objs.filter(function (o) { return set.has(o.id); });
    }
    function unionBB(list) {
      var b = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
      list.forEach(function (o) {
        var q = R.bboxOf(o);
        var pad = o.t === 's' ? o.w * 0.5 : 0; // sem folga extra
        b.x0 = Math.min(b.x0, q.x0 + (o.t === 's' ? o.w * 0.7 : 0) - pad * 0); b.y0 = Math.min(b.y0, q.y0 + (o.t === 's' ? o.w * 0.7 : 0));
        b.x1 = Math.max(b.x1, q.x1 - (o.t === 's' ? o.w * 0.7 : 0)); b.y1 = Math.max(b.y1, q.y1 - (o.t === 's' ? o.w * 0.7 : 0));
      });
      return b;
    }
    function setSel(list) {
      if (!list.length) { clearSel(); return; }
      sel = { ids: list.map(function (o) { return o.id; }), bb: unionBB(list) };
      topDirty = true; schedule(); emit('select', selInfo());
    }
    function clearSel() {
      if (!sel) return;
      sel = null; topDirty = true; schedule(); emit('select', null);
    }
    function selInfo() {
      if (!sel) return null;
      var a = toScreen(sel.bb.x0, sel.bb.y0), b = toScreen(sel.bb.x1, sel.bb.y1);
      var objs = objsByIds(sel.ids);
      return { n: sel.ids.length, x0: a.x, y0: a.y, x1: b.x, y1: b.y, single: objs.length === 1 ? objs[0].t : null, hasInk: objs.some(function (o) { return o.t === 's' && o.k !== 'marker'; }) };
    }
    self.selInfo = selInfo;
    /* escrita à mão: da seleção ou, sem seleção, da página toda */
    self.getInkStrokes = function () {
      if (!page) return [];
      var list = sel ? objsByIds(sel.ids) : page.objs;
      return list.filter(function (o) { return o.t === 's' && o.k !== 'marker'; }).map(function (o) { return { id: o.id, pts: o.pts.slice() }; });
    };
    /* troca traços por uma caixa de texto (um único passo no histórico) */
    self.replaceWithText = function (ids, sp) {
      if (!page) return null;
      endText(true);
      var objs = objsByIds(ids), rm = objs.map(function (o) { return { o: clone(o), i: page.objs.indexOf(o) }; }).sort(function (a, b) { return a.i - b.i; });
      var n = { id: uid(), t: 'tx', x: sp.x, y: sp.y, w: sp.w, txt: sp.txt, fs: sp.fs, c: sp.c, ff: sp.ff, b: !!sp.b, i: !!sp.i };
      R.invalidate(n);
      if (rm.length) removeIds(ids);
      page.objs.push(n);
      var a = { add: [{ o: n, i: page.objs.length - 1 }] };
      if (rm.length) a.rm = rm;
      commit(a);
      var bb = R.bboxOf(n); n.h = n.h || (bb ? bb.y1 - bb.y0 : 60);
      clearSel(); renderBase(); self.reveal(n);
      return n;
    };
    self.clearSelection = clearSel;
    self.selDelete = function () {
      if (!sel) return;
      var objs = objsByIds(sel.ids), rm = objs.map(function (o) { return { o: clone(o), i: page.objs.indexOf(o) }; });
      removeIds(sel.ids); commit({ rm: rm }); clearSel(); renderBase();
    };
    self.selDuplicate = function () {
      if (!sel) return;
      var objs = objsByIds(sel.ids), add = [], news = [];
      objs.forEach(function (o) {
        var c = clone(o); c.id = uid(); moveObj(c, 24, 24);
        page.objs.push(c); news.push(c); add.push({ o: c, i: page.objs.length - 1 });
      });
      commit({ add: add }); setSel(news); renderBase();
    };
    self.selColor = function (col) {
      if (!sel) return;
      var objs = objsByIds(sel.ids), mods = [];
      objs.forEach(function (o) {
        if (o.t === 'im') return;
        var b = clone(o); o.c = col; if (o.f) o.f = col; R.invalidate(o);
        mods.push({ id: o.id, b: b, a: clone(o) });
      });
      if (mods.length) { commit({ mod: mods }); renderBase(); }
    };
    self.selOrder = function (front) {
      if (!sel) return;
      var objs = objsByIds(sel.ids), rm = [], add = [];
      objs.forEach(function (o) { rm.push({ o: o, i: page.objs.indexOf(o) }); });
      removeIds(sel.ids);
      objs.forEach(function (o) { if (front) page.objs.push(o); else page.objs.unshift(o); });
      objs.forEach(function (o) { add.push({ o: o, i: page.objs.indexOf(o) }); });
      commit({ rm: rm, add: add }); renderBase();
    };
    self.selEditText = function () {
      if (!sel) return;
      var o = objsByIds(sel.ids)[0];
      if (o && o.t === 'tx') { clearSel(); editText(o); }
    };
    /* ---------- checklist ---------- */
    function ckTapAt(x, y, fromPen) {
      if (!page) return false;
      for (var i = page.objs.length - 1; i >= 0; i--) {
        var o = page.objs[i], z = null;
        if (o.t === 'ck') z = G.Ck.hit(o, x, y);
        else if (!fromPen && o.t === 'tb') z = G.Tb.hit(o, x, y);
        else if (!fromPen && G.Smart && G.Smart.is(o.t)) z = G.Smart.hit(o, x, y);
        else if (!fromPen && o.t === 'nd') { var nb = R.bboxOf(o); if (x >= nb.x0 && x <= nb.x1 && y >= nb.y0 && y <= nb.y1) z = { z: 'node' }; }
        if (z) { emit('cktap', o, z); return true; }
      }
      return false;
    }
    /* altera o checklist registrando no histórico (desfazer/refazer) */
    self.ckApply = function (o, fn) {
      var before = clone(o); fn(o); R.invalidate(o);
      commit({ mod: [{ id: o.id, b: before, a: clone(o) }] }); renderBase(); topDirty = true; schedule();
    };
    self.addObj = function (o) {
      page.objs.push(o); commit({ add: [{ o: o, i: page.objs.length - 1 }] }); renderBase();
      self.reveal(o); return o;
    };
    self.toScreen = function (x, y) { var r = host.getBoundingClientRect(), q = toScreen(x, y); return { x: q.x + r.left, y: q.y + r.top }; };
    self.selectedIds = function () { return sel ? sel.ids.slice() : []; };
    self.selectObj = function (o) { tool = 'lasso'; emit('tool', 'lasso'); setSel([o]); };
    self.selectAll = function () { if (page) { tool = 'lasso'; emit('tool', 'lasso'); setSel(page.objs.slice()); } };

    function moveObj(o, dx, dy) {
      if (o.t === 's') { for (var i = 0; i < o.pts.length; i += 3) { o.pts[i] += dx; o.pts[i + 1] += dy; } }
      else if (o.t === 'sh') { o.x1 += dx; o.x2 += dx; o.y1 += dy; o.y2 += dy; }
      else if (o.t === 'cn') { /* acompanha as caixas */ }
      else { o.x += dx; o.y += dy; }
      R.invalidate(o);
    }
    function xformObj(o, orig, ax, ay, s, dx, dy) {
      function X(x) { return (x - ax) * s + ax + dx; }
      function Y(y) { return (y - ay) * s + ay + dy; }
      if (o.t === 's') {
        for (var i = 0; i < orig.pts.length; i += 3) { o.pts[i] = X(orig.pts[i]); o.pts[i + 1] = Y(orig.pts[i + 1]); }
        o.w = orig.w * s;
      } else if (o.t === 'sh') {
        o.x1 = X(orig.x1); o.x2 = X(orig.x2); o.y1 = Y(orig.y1); o.y2 = Y(orig.y2); o.w = orig.w * s;
      } else if (o.t === 'tx') {
        o.x = X(orig.x); o.y = Y(orig.y); o.fs = orig.fs * s; o.w = orig.w * s;
      } else if (o.t === 'cn') {
        /* ligação: segue as caixas */
      } else if (G.Smart && G.Smart.is(o.t)) {
        o.x = X(orig.x); o.y = Y(orig.y); o.sc = (orig.sc || 1) * s;
      } else if (o.t === 'tb') {
        o.x = X(orig.x); o.y = Y(orig.y); o.sc = (orig.sc || 1) * s;
      } else if (o.t === 'nd') {
        o.x = X(orig.x); o.y = Y(orig.y); o.w = orig.w * s; o.h = orig.h * s; o.fs = Math.max(8, orig.fs * s);
      } else if (o.t === 'ck') {
        o.x = X(orig.x); o.y = Y(orig.y); o.w = orig.w * s; o.sc = (orig.sc || 1) * s;
      } else { o.x = X(orig.x); o.y = Y(orig.y); o.w = orig.w * s; o.h = orig.h * s; }
      R.invalidate(o);
    }

    /* ---------- acerto ---------- */
    function hitObj(o, x, y, tol) {
      R.setCur(page.objs);
      if (o.t === 'cn') return G.Fl.distCn(o, page.objs, x, y) <= tol + 8;
      var b = R.bboxOf(o);
      if (x < b.x0 - tol || x > b.x1 + tol || y < b.y0 - tol || y > b.y1 + tol) return false;
      if (o.t === 's') {
        var p = o.pts, n = p.length / 3, r = tol + o.w * 0.5;
        if (n === 1) return Math.hypot(x - p[0], y - p[1]) <= r;
        for (var i = 0; i < n - 1; i++) if (distSeg(x, y, p[i * 3], p[i * 3 + 1], p[i * 3 + 3], p[i * 3 + 4]) <= r) return true;
        return false;
      }
      if (o.t === 'sh') {
        var r2 = tol + o.w * 0.5, x1 = o.x1, y1 = o.y1, x2 = o.x2, y2 = o.y2;
        if (o.k === 'line' || o.k === 'dline' || o.k === 'arrow') return distSeg(x, y, x1, y1, x2, y2) <= r2;
        if (o.k === 'rect') {
          var a = Math.min(x1, x2), c = Math.max(x1, x2), d = Math.min(y1, y2), e = Math.max(y1, y2);
          if (o.f) return x >= a - r2 && x <= c + r2 && y >= d - r2 && y <= e + r2;
          return distSeg(x, y, a, d, c, d) <= r2 || distSeg(x, y, c, d, c, e) <= r2 || distSeg(x, y, c, e, a, e) <= r2 || distSeg(x, y, a, e, a, d) <= r2;
        }
        if (o.k === 'ell') {
          var cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, rx = Math.abs(x2 - x1) / 2 + 0.01, ry = Math.abs(y2 - y1) / 2 + 0.01;
          var q = Math.sqrt(Math.pow((x - cx) / rx, 2) + Math.pow((y - cy) / ry, 2));
          if (o.f) return q <= 1 + r2 / Math.min(rx, ry);
          return Math.abs(q - 1) * Math.min(rx, ry) <= r2;
        }
        return true; // tri
      }
      return x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
    }
    function topHit(x, y, tol) {
      for (var i = page.objs.length - 1; i >= 0; i--) if (hitObj(page.objs[i], x, y, tol)) return page.objs[i];
      return null;
    }

    /* ---------- borracha ---------- */
    function eraseBegin() {
      act.er = { orig: page.objs.slice(), removed: new Map(), added: new Map() };
    }
    function eraseAt(x, y) {
      var r = cfg.eraser.w / 2, er = act.er, mode = cfg.eraser.mode, os = page.objs, changedAny = false;
      for (var idx = os.length - 1; idx >= 0; idx--) {
        var o = os[idx];
        if (!hitObj(o, x, y, r)) continue;
        if (o.t === 'ck' || o.t === 'tb' || o.t === 'nd' || o.t === 'cn' || (G.Smart && G.Smart.is(o.t))) continue; /* a borracha não apaga o checklist (use a seleção) */
        if (o.t !== 's' || mode === 'stroke') {
          os.splice(idx, 1); changedAny = true;
          if (er.added.has(o.id)) er.added.delete(o.id); else er.removed.set(o.id, o);
          continue;
        }
        // apagar por partes: divide o traço
        var p = o.pts, n = p.length / 3, pieces = [], cur = [], rr = r + o.w * 0.35, i;
        // densifica para precisão
        var pts = [];
        for (i = 0; i < n; i++) {
          if (i > 0) {
            var dx = p[i * 3] - p[i * 3 - 3], dy = p[i * 3 + 1] - p[i * 3 - 2], d = Math.hypot(dx, dy), stp = Math.max(2, Math.min(5, rr * 0.7)), k = d > stp * 1.6 ? Math.floor(d / stp) : 0;
            for (var j = 1; j <= k; j++) {
              var t = j / (k + 1);
              pts.push([p[i * 3 - 3] + dx * t, p[i * 3 - 2] + dy * t, p[i * 3 - 1] + (p[i * 3 + 2] - p[i * 3 - 1]) * t]);
            }
          }
          pts.push([p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]);
        }
        for (i = 0; i < pts.length; i++) {
          if (Math.hypot(pts[i][0] - x, pts[i][1] - y) <= rr) { if (cur.length) { pieces.push(cur); cur = []; } }
          else cur.push(pts[i]);
        }
        if (cur.length) pieces.push(cur);
        var news = pieces.map(function (pc, q) {
          var c = clone(o); c.id = uid(); c.sd = (o.sd || 1) + q * 7;
          c.pts = []; pc.forEach(function (pt) { c.pts.push(r1(pt[0]), r1(pt[1]), pt[2]); });
          return c;
        });
        os.splice.apply(os, [idx, 1].concat(news));
        changedAny = true;
        if (er.added.has(o.id)) er.added.delete(o.id); else er.removed.set(o.id, o);
        news.forEach(function (c) { er.added.set(c.id, c); });
      }
      if (changedAny) { baseDirty = true; schedule(); }
    }
    function eraseEnd() {
      var er = act.er, rm = [], add = [];
      er.removed.forEach(function (o) { rm.push({ o: o, i: er.orig.indexOf(o) }); });
      er.added.forEach(function (o) { add.push({ o: o, i: page.objs.indexOf(o) }); });
      if (rm.length || add.length) commit({ rm: rm, add: add });
    }

    /* ---------- entrada: caneta ---------- */
    function widthMul(e, o, speed) {
      var tl = o.k, pr = e.pointerType === 'pen' ? (e.pressure || 0.5) : null, m = 1, amt = cfg.pressure;
      if (tl === 'marker') return 1;
      var sp = clamp(1.25 - speed * 0.55, 0.4, 1.25);
      if (tl === 'pen') m = pr != null ? 0.65 + 0.7 * pr : 1;
      else if (tl === 'fountain') m = pr != null ? 0.45 + 1.1 * pr : sp;
      else if (tl === 'brush') m = pr != null ? 0.3 + 1.35 * Math.pow(pr, 1.1) : 0.45 + 0.7 * sp;
      else if (tl === 'calli') m = pr != null ? 0.75 + 0.5 * pr : 1;
      else if (tl === 'pencil') m = pr != null ? 0.55 + 0.9 * pr : 1;
      return 1 + (m - 1) * amt;
    }
    function startDraw(e, t, temp) {
      var pt = toPage(e), c = cfg[t];
      var o = { id: uid(), t: 's', k: t, c: c.c, w: c.w, a: c.a, pts: [], sd: (Math.random() * 1e9) | 0 };
      if (t === 'calli') o.na = c.na;
      o.v = (t === 'brush' || t === 'fountain' || t === 'calli') || (t === 'pen' && e.pointerType === 'pen' && cfg.pressure > 0);
      act = { type: 'draw', pid: e.pointerId, obj: o, last: pt, lastT: e.timeStamp, sm: pt, mEma: 1, hold: 0, snapped: false, start: pt, temp: temp };
      o.pts.push(r1(pt.x), r1(pt.y), widthMul(e, o, 0));
      if (o.k === 'fountain' || o.k === 'brush') act.mEma = o.pts[2];
      topDirty = true; schedule();
    }
    function moveDraw(e) {
      var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
      if (!evs || !evs.length) evs = [e];
      for (var q = 0; q < evs.length; q++) addPoint(evs[q], e);
      armHold(e);
      topDirty = true; schedule();
    }
    function addPoint(ev, e) {
      if (act.snapped) return;
      var raw = toPage(ev), o = act.obj, k = 1 - cfg.stab * 0.86;
      var sm = { x: act.sm.x + (raw.x - act.sm.x) * k, y: act.sm.y + (raw.y - act.sm.y) * k };
      var d = Math.hypot(sm.x - act.last.x, sm.y - act.last.y);
      if (d < 0.7 / view.s) return;
      var dt = Math.max(1, ev.timeStamp - act.lastT), speed = d * view.s / dt; // px/ms
      var m = widthMul(ev, o, speed);
      if (o.k === 'fountain' || o.k === 'brush') { act.mEma += (m - act.mEma) * 0.28; m = act.mEma; }
      var steps = Math.floor(d / 4);
      var pm = o.pts[o.pts.length - 1];
      for (var j = 1; j <= steps; j++) {
        var t = j / (steps + 1);
        o.pts.push(r1(act.last.x + (sm.x - act.last.x) * t), r1(act.last.y + (sm.y - act.last.y) * t), pm + (m - pm) * t);
      }
      o.pts.push(r1(sm.x), r1(sm.y), Math.round(m * 100) / 100);
      act.sm = sm; act.last = sm; act.lastT = ev.timeStamp; act.rawLast = raw;
    }
    function armHold(e) {
      clearTimeout(act.hold);
      if (!cfg.snapShapes || act.snapped) return;
      var o = act.obj;
      if (o.pts.length < 18) return;
      act.hold = setTimeout(function () {
        if (!act || act.type !== 'draw' || act.snapped) return;
        if (snapStroke(act.obj)) { act.snapped = true; topDirty = true; schedule(); if (navigator.vibrate) try { navigator.vibrate(12); } catch (_) {} }
      }, 620);
    }
    function snapStroke(o) {
      var p = o.pts, n = p.length / 3, i, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (i = 0; i < n; i++) { x0 = Math.min(x0, p[i * 3]); x1 = Math.max(x1, p[i * 3]); y0 = Math.min(y0, p[i * 3 + 1]); y1 = Math.max(y1, p[i * 3 + 1]); }
      var sx = p[0], sy = p[1], ex = p[(n - 1) * 3], ey = p[(n - 1) * 3 + 1], chord = Math.hypot(ex - sx, ey - sy);
      var diag = Math.hypot(x1 - x0, y1 - y0);
      var dens = function (list) {
        var out = [];
        for (var k = 0; k < list.length - 1; k++) {
          var a = list[k], b = list[k + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]), c = Math.max(1, Math.ceil(d / 4));
          for (var j = 0; j < c; j++) out.push(r1(a[0] + (b[0] - a[0]) * j / c), r1(a[1] + (b[1] - a[1]) * j / c), 1);
        }
        var l = list[list.length - 1]; out.push(r1(l[0]), r1(l[1]), 1);
        return out;
      };
      var maxDev = 0;
      for (i = 0; i < n; i++) maxDev = Math.max(maxDev, distSeg(p[i * 3], p[i * 3 + 1], sx, sy, ex, ey));
      if (chord > 30 && maxDev / chord < 0.07 && chord > diag * 0.85) {
        var ex2 = ex, ey2 = ey;
        var ang = Math.atan2(ey - sy, ex - sx), q = Math.round(ang / (Math.PI / 12)) * (Math.PI / 12);
        if (Math.abs(ang - q) < 0.06) { ex2 = sx + Math.cos(q) * chord; ey2 = sy + Math.sin(q) * chord; }
        o.pts = dens([[sx, sy], [ex2, ey2]]); o.v = false; return true;
      }
      if (chord < diag * 0.28 && diag > 40) {
        var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, a = (x1 - x0) / 2, b = (y1 - y0) / 2, errE = 0, errR = 0;
        for (i = 0; i < n; i++) {
          var px = p[i * 3], py = p[i * 3 + 1];
          errE += Math.abs(Math.sqrt(Math.pow((px - cx) / a, 2) + Math.pow((py - cy) / b, 2)) - 1);
          var dl = Math.min(px - x0, x1 - px) / a, dt2 = Math.min(py - y0, y1 - py) / b;
          errR += Math.min(dl, dt2);
        }
        errE /= n; errR /= n;
        if (Math.min(errE, errR) < 0.16) {
          if (errE <= errR) {
            var list = [];
            for (var t = 0; t <= 72; t++) list.push([cx + a * Math.cos(t / 72 * 6.2832), cy + b * Math.sin(t / 72 * 6.2832)]);
            o.pts = dens(list);
          } else o.pts = dens([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]);
          o.v = false; return true;
        }
      }
      return false;
    }
    /* rabisco de vai-e-vem sobre texto, forma ou imagem apaga o objeto */
    function isScribble(o) {
      var p = o.pts, n = p.length / 3;
      if (n < 12) return false;
      var sc = view.s, pts = [], lx = p[0], ly = p[1], i;
      pts.push([lx * sc, ly * sc]);
      for (i = 1; i < n; i++) {
        var x = p[i * 3] * sc, y = p[i * 3 + 1] * sc;
        if (Math.hypot(x - lx, y - ly) >= 5) { pts.push([x, y]); lx = x; ly = y; }
      }
      if (pts.length < 10) return false;
      var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, len = 0;
      for (i = 0; i < pts.length; i++) {
        x0 = Math.min(x0, pts[i][0]); x1 = Math.max(x1, pts[i][0]); y0 = Math.min(y0, pts[i][1]); y1 = Math.max(y1, pts[i][1]);
        if (i) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      }
      var diag = Math.hypot(x1 - x0, y1 - y0);
      if (diag < 28 || len < diag * 2.4) return false;
      function passes(ax) {
        var ext = (ax ? y1 - y0 : x1 - x0), thr = Math.max(10, ext * 0.3), cur = pts[0][ax], hi = cur, lo = cur, dir = 0, rev = 0, travel = 0;
        for (var k = 1; k < pts.length; k++) {
          var v = pts[k][ax];
          if (dir >= 0) { if (v > hi) hi = v; if (dir === 0 && hi - lo > thr) dir = 1; else if (dir === 1 && hi - v > thr) { rev++; travel += hi - lo; dir = -1; lo = v; } }
          if (dir <= 0) { if (v < lo) lo = v; if (dir === 0 && hi - lo > thr) dir = -1; else if (dir === -1 && v - lo > thr) { rev++; travel += hi - lo; dir = 1; hi = v; } }
          if (dir === 1 && v > hi) hi = v;
          if (dir === -1 && v < lo) lo = v;
        }
        return { rev: rev, avg: rev ? travel / rev / Math.max(1, ext) : 0 };
      }
      var a = passes(0), b = passes(1);
      return (a.rev >= 4 && a.avg >= 0.6) || (b.rev >= 4 && b.avg >= 0.6);
    }
    function scribbleTarget(o) {
      var p = o.pts, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (var i = 0; i < p.length; i += 3) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); }
      var best = null, bestR = 0.4, strokes = [], mn = 8 / view.s;
      for (var j = 0; j < page.objs.length; j++) {
        var t = page.objs[j];
        if (t === o || t.t === 'ck' || t.t === 'tb' || t.t === 'nd' || t.t === 'cn' || (G.Smart && G.Smart.is(t.t))) continue;
        var b = R.bboxOf(t); if (!b) continue;
        var ow = Math.max(mn, b.x1 - b.x0), oh = Math.max(mn, b.y1 - b.y0);
        var ix = Math.min(x1, b.x1 + (ow - (b.x1 - b.x0)) / 2) - Math.max(x0, b.x0 - (ow - (b.x1 - b.x0)) / 2);
        var iy = Math.min(y1, b.y1 + (oh - (b.y1 - b.y0)) / 2) - Math.max(y0, b.y0 - (oh - (b.y1 - b.y0)) / 2);
        if (ix <= 0 || iy <= 0) continue;
        if (t.t === 's') { if (ix / ow >= 0.6 && iy / oh >= 0.6) strokes.push({ o: t, i: j }); continue; }
        var r = (ix * iy) / (ow * oh);
        if (r >= bestR) { bestR = r; best = { o: t, i: j }; }
      }
      var out = strokes;
      if (best) out.push(best);
      out.sort(function (a, b) { return a.i - b.i; });
      return out;
    }
    function endDraw(e) {
      clearTimeout(act.hold);
      var o = act.obj;
      if (o.pts.length <= 12 && o.k !== 'marker' && ckTapAt(o.pts[0], o.pts[1], true)) return; /* toque no checklist, não um ponto de tinta */
      if (o.pts.length <= 12 && o.k === 'marker' && ckTapAt(o.pts[0], o.pts[1], true)) return;
      if (cfg.scribbleDel && !act.snapped && o.k !== 'marker' && isScribble(o)) {
        var tg = scribbleTarget(o);
        if (tg.length) {
          removeIds(tg.map(function (x) { return x.o.id; }));
          commit({ rm: tg });
          clearSel(); renderBase(); emit('scribble', tg);
          return;
        }
      }
      if (!act.snapped && act.rawLast && o.pts.length > 3) { // alcança o último ponto bruto
        var l = act.rawLast, n = o.pts.length;
        if (Math.hypot(l.x - o.pts[n - 3], l.y - o.pts[n - 2]) > 0.5) o.pts.push(r1(l.x), r1(l.y), o.pts[n - 1]);
      }
      var cv = true, m0 = o.pts[2];
      for (var i = 2; i < o.pts.length; i += 3) if (Math.abs(o.pts[i] - m0) > 0.02) { cv = false; break; }
      if (cv && o.k === 'pen') o.v = false;
      page.objs.push(o);
      commit({ add: [{ o: o, i: page.objs.length - 1 }] });
      R.drawObj(bctx, o, false); // desenho incremental
      baseDirty = true; schedule();
    }

    /* ---------- entrada: formas ---------- */
    function startShape(e) {
      var pt = toPage(e), c = cfg.shape;
      var o = { id: uid(), t: 'sh', k: c.kind, c: c.c, w: c.w, a: c.a, f: c.f, x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y };
      act = { type: 'shape', pid: e.pointerId, obj: o };
    }
    function moveShape(e) {
      var pt = toPage(e), o = act.obj;
      o.x2 = pt.x; o.y2 = pt.y;
      if (e.shiftKey || (cfg.snapShapes && (o.k === 'line' || o.k === 'arrow' || o.k === 'dline'))) {
        if (o.k === 'line' || o.k === 'arrow' || o.k === 'dline') {
          var ang = Math.atan2(o.y2 - o.y1, o.x2 - o.x1), L = Math.hypot(o.x2 - o.x1, o.y2 - o.y1), q = Math.round(ang / (Math.PI / 12)) * (Math.PI / 12);
          if (Math.abs(ang - q) < 0.045) { o.x2 = o.x1 + Math.cos(q) * L; o.y2 = o.y1 + Math.sin(q) * L; }
        }
      }
      if (e.shiftKey && (o.k === 'rect' || o.k === 'ell')) {
        var s = Math.max(Math.abs(o.x2 - o.x1), Math.abs(o.y2 - o.y1));
        o.x2 = o.x1 + Math.sign(o.x2 - o.x1 || 1) * s; o.y2 = o.y1 + Math.sign(o.y2 - o.y1 || 1) * s;
      }
      R.invalidate(o); topDirty = true; schedule();
    }
    function endShape() {
      var o = act.obj;
      if (Math.hypot(o.x2 - o.x1, o.y2 - o.y1) < 4) return;
      page.objs.push(o); commit({ add: [{ o: o, i: page.objs.length - 1 }] }); baseDirty = true; schedule();
    }

    /* ---------- entrada: laço / seleção ---------- */
    function startLasso(e) {
      var pt = toPage(e);
      if (sel) {
        var pad = 6 / view.s, hr = 18 / view.s, b = sel.bb;
        if (Math.hypot(pt.x - (b.x1 + pad), pt.y - (b.y1 + pad)) <= hr) {
          act = { type: 'scale', pid: e.pointerId, ax: b.x0, ay: b.y0, d0: Math.max(1, Math.hypot(pt.x - b.x0, pt.y - b.y0)), orig: objsByIds(sel.ids).map(clone), bb0: Object.assign({}, b) };
          return;
        }
        if (pt.x >= b.x0 - pad && pt.x <= b.x1 + pad && pt.y >= b.y0 - pad && pt.y <= b.y1 + pad) {
          act = { type: 'move', pid: e.pointerId, sx: pt.x, sy: pt.y, orig: objsByIds(sel.ids).map(clone), bb0: Object.assign({}, b), moved: false };
          return;
        }
      }
      act = { type: 'lasso', pid: e.pointerId, poly: [pt.x, pt.y], x0: e.clientX, y0: e.clientY, tap: true };
      clearSel();
    }
    function moveLasso(e) {
      var pt = toPage(e);
      if (act.type === 'lasso') {
        act.poly.push(pt.x, pt.y);
        if (Math.hypot(e.clientX - act.x0, e.clientY - act.y0) > 8) act.tap = false;
      } else if (act.type === 'move') {
        var dx = pt.x - act.sx, dy = pt.y - act.sy;
        if (Math.hypot(dx, dy) * view.s > 3) act.moved = true;
        objsByIds(sel.ids).forEach(function (o, i) { xformObj(o, act.orig[i], 0, 0, 1, dx, dy); });
        sel.bb = { x0: act.bb0.x0 + dx, y0: act.bb0.y0 + dy, x1: act.bb0.x1 + dx, y1: act.bb0.y1 + dy };
        baseDirty = true; emit('select', selInfo());
      } else if (act.type === 'scale') {
        var s = clamp(Math.hypot(pt.x - act.ax, pt.y - act.ay) / act.d0, 0.1, 10);
        objsByIds(sel.ids).forEach(function (o, i) { xformObj(o, act.orig[i], act.ax, act.ay, s, 0, 0); });
        sel.bb = { x0: act.ax, y0: act.ay, x1: act.ax + (act.bb0.x1 - act.ax) * s, y1: act.ay + (act.bb0.y1 - act.ay) * s };
        baseDirty = true; emit('select', selInfo());
      }
      topDirty = true; schedule();
    }
    function endLasso(e) {
      if (act.type === 'lasso') {
        var poly = act.poly, found = [];
        if (act.tap) {
          var pt = { x: poly[0], y: poly[1] }, h = topHit(pt.x, pt.y, 6 / view.s);
          if (h) found = [h];
        } else if (poly.length >= 6) {
          page.objs.forEach(function (o) {
            if (o.t === 's') {
              var inN = 0, n = o.pts.length / 3;
              for (var i = 0; i < n; i++) if (pointInPoly(o.pts[i * 3], o.pts[i * 3 + 1], poly)) inN++;
              if (inN / n >= 0.5) found.push(o);
            } else {
              var b = R.bboxOf(o);
              if (pointInPoly((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, poly)) found.push(o);
            }
          });
        }
        if (found.length) setSel(found); else clearSel();
      } else if (act.type === 'move' || act.type === 'scale') {
        var objs = objsByIds(sel.ids);
        if (act.type === 'scale' || act.moved) {
          var mods = objs.map(function (o, i) { return { id: o.id, b: act.orig[i], a: clone(o) }; });
          commit({ mod: mods });
        }
        sel.bb = unionBB(objs); emit('select', selInfo());
        baseDirty = true; schedule();
      }
    }

    /* ---------- entrada: texto ---------- */
    var editing = null;
    function fitTA() {
      ta.style.height = '0px'; ta.style.height = (ta.scrollHeight + 2) + 'px';
    }
    function editText(o, px, py) {
      endText(true);
      var isNew = !o;
      if (isNew) {
        var c = cfg.text;
        o = { id: uid(), t: 'tx', x: px, y: py - c.fs * 0.5, w: Math.max(140, Math.min(440, page.w - px - 16)), txt: '', fs: c.fs, c: c.c, ff: c.ff, b: !!c.b, i: !!c.i };
      }
      editing = { o: o, isNew: isNew, before: isNew ? null : clone(o) };
      skipIds.add(o.id); renderBase();
      var s = view.s, p = toScreen(o.x, o.y);
      ta.style.display = 'block';
      ta.style.left = p.x + 'px'; ta.style.top = p.y + 'px'; ta.style.width = Math.max(60, o.w * s) + 'px';
      ta.style.font = R.fontStr({ fs: o.fs * s, ff: o.ff, b: o.b, i: o.i });
      ta.style.lineHeight = '1.32'; ta.style.color = o.c; ta.value = o.txt;
      fitTA(); ta.focus();
      emit('textedit', true);
    }
    ta.addEventListener('input', fitTA);
    ta.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); endText(true); } });
    ta.addEventListener('blur', function () { setTimeout(function () { endText(true); }, 0); });
    ta.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    function endText() {
      if (!editing) return;
      var ed = editing; editing = null;
      var o = ed.o, txt = ta.value.replace(/\s+$/, '');
      ta.style.display = 'none'; skipIds.delete(o.id);
      if (ed.isNew) {
        if (txt) { o.txt = txt; R.invalidate(o); page.objs.push(o); commit({ add: [{ o: o, i: page.objs.length - 1 }] }); }
      } else if (!txt) {
        var i = page.objs.indexOf(o);
        removeIds([o.id]); commit({ rm: [{ o: ed.before, i: i }] });
      } else if (txt !== o.txt) {
        o.txt = txt; R.invalidate(o); commit({ mod: [{ id: o.id, b: ed.before, a: clone(o) }] });
      }
      renderBase(); emit('textedit', false);
    }
    /* ---------- ditado: coloca o texto na página ---------- */
    self.insertText = function (txt, opts) {
      txt = String(txt || '').replace(/\s+$/, '');
      if (!txt) return null;
      if (editing) { // há uma caixa de texto aberta: acrescenta no cursor
        var a = ta.selectionStart, b = ta.selectionEnd, pre = ta.value.slice(0, a), sp = pre && !/\s$/.test(pre) && !/^\s/.test(txt) ? ' ' : '';
        ta.setRangeText(sp + txt, a, b, 'end'); fitTA(); return 'edit';
      }
      var objs = sel ? objsByIds(sel.ids) : [];
      if (objs.length === 1 && objs[0].t === 'tx') { // uma caixa selecionada: acrescenta ao final dela
        var o = objs[0], before = clone(o);
        o.txt = o.txt + (/\s$/.test(o.txt) || /^\n/.test(txt) ? '' : ' ') + txt;
        R.invalidate(o); commit({ mod: [{ id: o.id, b: before, a: clone(o) }] }); renderBase(); self.reveal(o); return 'append';
      }
      var c = cfg.text, m = 48, top = Math.max(m, (40 - view.ty) / view.s + 30);
      if (opts && opts.below) { /* coloca abaixo de tudo o que já está na página */
        var bot = 0; page.objs.forEach(function (q) { var bb = R.bboxOf(q); if (bb && bb.y1 > bot) bot = bb.y1; });
        if (bot) top = Math.min(page.h - 80, Math.max(top, bot + 28));
      }
      var n = { id: uid(), t: 'tx', x: m, y: top, w: page.w - 2 * m, txt: txt, fs: c.fs, c: c.c, ff: c.ff, b: !!c.b, i: !!c.i };
      R.invalidate(n); page.objs.push(n); commit({ add: [{ o: n, i: page.objs.length - 1 }] }); renderBase();
      var bb = R.bboxOf(n); n.h = n.h || (bb ? bb.y1 - bb.y0 : 60);
      self.reveal({ x: n.x, y: n.y, w: n.w, h: Math.min(n.h, H / view.s * 0.6) });
      return 'new';
    };
    self.endText = function () { endText(); };

    /* ---------- imagem ---------- */
    self.addImage = function (src, iw, ih, extra) {
      if (!page) return;
      extra = extra || {};
      var w = extra.w || Math.min(iw, page.w * 0.6), h = extra.h || w * ih / iw;
      var x, y;
      if (extra.x != null) { x = extra.x; y = extra.y; }
      else { x = clamp((W / 2 - view.tx) / view.s, w / 2, page.w - w / 2) - w / 2; y = clamp((H / 2 - view.ty) / view.s, h / 2, page.h - h / 2) - h / 2; }
      var o = { id: uid(), t: 'im', x: x, y: y, w: w, h: h, src: src };
      ['src0', 'ed', 'op', 'rd', 'bw', 'bc', 'shd'].forEach(function (k) { if (extra[k] != null && extra[k] !== 0 && extra[k] !== false) o[k] = extra[k]; });
      page.objs.push(o); commit({ add: [{ o: o, i: page.objs.length - 1 }] });
      self.reveal(o);
      renderBase(); tool = 'lasso'; emit('tool', 'lasso'); setSel([o]);
    };
    self.reveal = function (o) {
      if (o.t === 'tb' || o.t === 'cn' || (G.Smart && G.Smart.is(o.t))) { var rb = R.bboxOf(o); o = { x: rb.x0, y: rb.y0, w: rb.x1 - rb.x0, h: rb.y1 - rb.y0 }; }
      var a = toScreen(o.x, o.y), b = toScreen(o.x + o.w, o.y + o.h), m = 70;
      if (a.x >= m && b.x <= W - m && a.y >= m + 40 && b.y <= H - m) return;
      var cx = o.x + o.w / 2, cy = o.y + o.h / 2;
      view.tx = W / 2 - cx * view.s; view.ty = H / 2 - cy * view.s;
      clampView(); viewChanged(true);
    };
    self.selImage = function () {
      if (!sel) return null; var os = objsByIds(sel.ids);
      return os.length === 1 && os[0].t === 'im' ? os[0] : null;
    };
    self.imageUpdate = function (o, patch) {
      if (!o) return;
      var b = clone(o);
      Object.keys(patch).forEach(function (k) {
        if (patch[k] == null) delete o[k]; else o[k] = patch[k];
      });
      R.invalidate(o);
      commit({ mod: [{ id: o.id, b: b, a: clone(o) }] });
      renderBase();
      if (sel) { sel.bb = unionBB(objsByIds(sel.ids)); topDirty = true; schedule(); emit('select', selInfo()); }
    };
    self.clearPage = function () {
      if (!page || !page.objs.length) return;
      var rm = page.objs.map(function (o, i) { return { o: o, i: i }; });
      page.objs.length = 0; commit({ rm: rm }); clearSel(); renderBase();
    };

    /* ---------- eventos de ponteiro ---------- */
    function penSeen(e) {
      if (!penHover && !penDown && (touches.size || gest || (act && act.touch))) { // a caneta chegou: o que estava na tela era a palma
        if (act && act.touch) cancelAct();
        touches.clear(); gest = null;
      }
      penHover = true; penLast = e.timeStamp || performance.now();
      clearTimeout(penTimer); penTimer = setTimeout(function () { penHover = false; }, 1500);
    }
    function palmBlocked(e) {
      if (penDown || penHover) return true;
      return (performance.now() - penLast) < PALM_MS;
    }
    function effTool(e) {
      if (e.pointerType === 'pen') {
        if ((e.buttons & 32) || e.button === 5) return 'eraser';
        if (e.buttons & 2) { if (cfg.barrel === 'eraser') return 'eraser'; if (cfg.barrel === 'lasso') return 'lasso'; }
      }
      return tool;
    }
    function beginTool(e, t, fromTouch) {
      if (!page) return;
      if (editing) endText(true);
      var temp = t !== tool;
      if (PEN_TOOLS[t]) startDraw(e, t, temp);
      else if (t === 'eraser') {
        act = { type: 'erase', pid: e.pointerId, temp: temp }; eraseBegin();
        var p = toPage(e); hover = p; eraseAt(p.x, p.y);
      } else if (t === 'lasso') startLasso(e);
      else if (t === 'shape') startShape(e);
      else if (t === 'text') {
        var pt = toPage(e), h = null;
        for (var i = page.objs.length - 1; i >= 0; i--) { var o = page.objs[i]; if (o.t === 'tx' && hitObj(o, pt.x, pt.y, 4)) { h = o; break; } }
        act = { type: 'text', pid: e.pointerId, x0: e.clientX, y0: e.clientY, pt: pt, hit: h };
      } else if (t === 'hand') startPan(e);
      if (act) act.touch = !!fromTouch;
      topDirty = true; schedule();
    }
    function startPan(e) {
      act = { type: 'pan', pid: e.pointerId, x: e.clientX, y: e.clientY, tx: view.tx, ty: view.ty, mouse: e.pointerType === 'mouse' };
    }
    function cancelAct() {
      if (!act) return;
      if (act.hold) clearTimeout(act.hold);
      if (act.type === 'erase' && act.er) { page.objs = act.er.orig; /* restaura */ renderBase(); }
      if (act.type === 'move' || act.type === 'scale') { objsByIds(sel.ids).forEach(function (o, i) { Object.keys(o).forEach(function (k) { delete o[k]; }); Object.assign(o, clone(act.orig[i])); R.invalidate(o); }); sel.bb = act.bb0; renderBase(); }
      act = null; topDirty = true; schedule();
    }

    host.addEventListener('pointerdown', function (e) {
      if (e.target === ta) return;
      e.preventDefault();
      var now = performance.now();
      if (e.pointerType === 'pen') {
        penSeen(e); penDown = true;
        if (act && act.touch) cancelAct();
        if (gest) { gest = null; touches.clear(); }
      }
      if (e.pointerType === 'touch') {
        if (cfg.palm !== 'all') {
          if (palmBlocked(e)) return;
          var big = Math.max(e.width || 0, e.height || 0);
          if (big > cfg.palmSize) return; // palma da mão
        }
        if (now < palmUntil) return; // acabou de detectar palma: ignora toques por um instante
        if (cfg.palm === 'pen' && tool !== 'hand' && cfg.fingerNav === 'hand') return; // modo estrito: dedos só com a ferramenta Mão
        touches.set(e.pointerId, { x: e.clientX, y: e.clientY, t: now, x0: e.clientX, y0: e.clientY, moved: false });
        try { host.setPointerCapture(e.pointerId); } catch (_) {}
        if (touches.size >= 2) {
          if (cfg.palm === 'pen' && tool !== 'hand') { // sem Mão, só vale pinça com dedos bem separados (palma e dedos juntos não)
            var ps = []; touches.forEach(function (q) { ps.push(q); });
            if (Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y) < 90 || touches.size > 2) { // pontos colados ou 3+ = palma: descarta tudo
              if (act && act.touch) cancelAct();
              touches.clear(); gest = null; palmUntil = now + 1500; return;
            }
          }
          if (act && act.touch) cancelAct();
          if (!gest) gest = { t0: now, maxN: touches.size, moved: false };
          gest.maxN = Math.max(gest.maxN, touches.size);
          rebaseGesture();
          return;
        }
        if (cfg.palm !== 'pen') {
          var tt = tool;
          if (tt !== 'hand' && tt !== 'text' && tt !== 'lasso') { beginTool(e, tt, true); if (act) return; }
          if (tt === 'lasso' || tt === 'text') { beginTool(e, tt, true); return; }
        }
        if (cfg.palm === 'pen' && tool !== 'hand' && cfg.fingerNav === 'hand') return;
        startPan(e); act.touch = true; act.finger = true; return;
      }
      if (e.pointerType === 'mouse' && e.button === 1) { try { host.setPointerCapture(e.pointerId); } catch (_) {} startPan(e); return; }
      if (e.pointerType === 'mouse' && e.button === 2) return;
      try { host.setPointerCapture(e.pointerId); } catch (_) {}
      beginTool(e, effTool(e), false);
    });

    host.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'pen') penSeen(e);
      if (e.pointerType === 'touch' && touches.has(e.pointerId) && (!act || act.pid !== e.pointerId || !act.touch || act.type === 'pan')) {
        var t = touches.get(e.pointerId);
        if (Math.hypot(e.clientX - t.x0, e.clientY - t.y0) > 10) t.moved = true;
        t.x = e.clientX; t.y = e.clientY;
        if (gest && touches.size >= 1) { updateGesture(); return; }
      }
      if (!act) {
        if (e.pointerType !== 'touch') {
          hover = toPage(e);
          if (tool === 'eraser') { topDirty = true; schedule(); }
        }
        return;
      }
      if (e.pointerId !== act.pid) return;
      switch (act.type) {
        case 'draw': moveDraw(e); break;
        case 'erase': { var p = toPage(e); var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; hover = p;
          (evs.length ? evs : [e]).forEach(function (ev) { var q = toPage(ev); eraseAt(q.x, q.y); });
          topDirty = true; schedule(); break; }
        case 'shape': moveShape(e); break;
        case 'lasso': case 'move': case 'scale': moveLasso(e); break;
        case 'pan':
          view.tx = act.tx + (e.clientX - act.x); view.ty = act.ty + (e.clientY - act.y);
          clampView(); viewChanged(true); break;
        case 'text': break;
      }
    });

    function finish(e, cancel) {
      if (e.pointerType === 'pen') { penDown = false; penLast = performance.now(); }
      if (e.pointerType === 'touch' && touches.has(e.pointerId)) {
        var t = touches.get(e.pointerId);
        touches.delete(e.pointerId);
        if (gest) {
          var dur = performance.now() - gest.t0;
          if (!cancel && !gest.fired && !gest.moved && !gest.zoomed && dur < 350 && cfg.gestures && gest.maxN >= 2) {
            gest.fired = true;
            if (gest.maxN === 2) self.undo(); else if (gest.maxN === 3) self.redo();
          }
          if (touches.size === 0) gest = null; else rebaseGesture(!gest.fired);
          if (!act || act.pid !== e.pointerId) return;
        }
      }
      if (!act || e.pointerId !== act.pid) return;
      if (cancel) { cancelAct(); return; }
      var a = act;
      switch (a.type) {
        case 'draw': endDraw(e); break;
        case 'erase': eraseEnd(); hover = null; break;
        case 'shape': endShape(); break;
        case 'lasso': case 'move': case 'scale': endLasso(e); break;
        case 'pan': renderBase(); if (Math.hypot(e.clientX - a.x, e.clientY - a.y) < 8 && !(gest && gest.moved)) { var tp = toPage(e); ckTapAt(tp.x, tp.y, false); } break;
        case 'text':
          if (Math.hypot(e.clientX - a.x0, e.clientY - a.y0) < 8) editText(a.hit, a.pt.x, a.pt.y);
          break;
      }
      act = null; topDirty = true; schedule();
      if (a.temp) emit('tool', tool);
    }
    host.addEventListener('pointerup', function (e) { finish(e, false); });
    host.addEventListener('pointercancel', function (e) { finish(e, true); });
    host.addEventListener('pointerleave', function (e) {
      if (e.pointerType === 'pen') { penHover = false; penLast = performance.now(); }
      if (e.pointerType !== 'touch') { hover = null; if (tool === 'eraser') { topDirty = true; schedule(); } }
    });

    /* gesto de dois dedos: zoom + deslocar */
    function centroid() {
      var xs = 0, ys = 0, n = 0, pts = [];
      touches.forEach(function (t) { xs += t.x; ys += t.y; n++; pts.push(t); });
      var d = 0;
      if (n >= 2) d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      return { x: xs / n, y: ys / n, d: d, n: n };
    }
    function rebaseGesture(keepFlags) {
      if (!gest) gest = { t0: performance.now(), maxN: touches.size, moved: false };
      var c = centroid(), r = host.getBoundingClientRect();
      gest.c0 = { x: c.x - r.left, y: c.y - r.top }; gest.d0 = c.d || 1; gest.n0 = c.n;
      gest.s0 = view.s; gest.tx0 = view.tx; gest.ty0 = view.ty;
    }
    function updateGesture() {
      var c = centroid(), r = host.getBoundingClientRect();
      if (c.n < 1) return;
      var cx = c.x - r.left, cy = c.y - r.top;
      var s = gest.s0;
      if (c.n >= 2 && gest.n0 >= 2) { s = clamp(gest.s0 * c.d / gest.d0, minScale(), 8); if (Math.abs(c.d / gest.d0 - 1) > 0.05) gest.zoomed = true; }
      var px = (gest.c0.x - gest.tx0) / gest.s0, py = (gest.c0.y - gest.ty0) / gest.s0;
      if (Math.hypot(cx - gest.c0.x, cy - gest.c0.y) > 10) gest.moved = true;
      view.s = s; view.tx = cx - px * s; view.ty = cy - py * s;
      clampView(); viewChanged(true);
    }

    /* roda do mouse / touchpad */
    host.addEventListener('wheel', function (e) {
      e.preventDefault();
      var r = host.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) self.zoomBy(Math.exp(-e.deltaY * 0.0045), e.clientX - r.left, e.clientY - r.top);
      else { view.tx -= e.shiftKey ? e.deltaY : e.deltaX; view.ty -= e.shiftKey ? 0 : e.deltaY; clampView(); viewChanged(true); }
    }, { passive: false });

    /* atalhos de teclado */
    G.addEventListener('keydown', function (e) {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable)) return;
      if (!page) return;
      var k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? self.redo() : self.undo(); }
      else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); self.redo(); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); self.selDelete(); }
      else if ((e.ctrlKey || e.metaKey) && k === 'a') { e.preventDefault(); self.selectAll(); }
      else if ((e.ctrlKey || e.metaKey) && k === 'd' && sel) { e.preventDefault(); self.selDuplicate(); }
    });

    /* informações da seleção em coordenadas de tela (para a barra flutuante) */
    self.onViewForSel = function () { if (sel) emit('select', selInfo()); };
    self.on('view', function () { if (sel) emit('select', selInfo()); });

    /* para testes e depuração */
    self._debug = function () { return { view: view, tool: tool, sel: sel, penHover: penHover, objs: page ? page.objs.length : 0 }; };

    self.destroy = function () { G.removeEventListener('resize', resize); };
    self.resizeNow = function () { W = 0; resize(); };
  }

  G.Engine = Engine;
})(window);
