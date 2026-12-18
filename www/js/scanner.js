/* Digitalizar documento: foto da folha → cantos (automáticos, ajustáveis) → correção de perspectiva → filtro.
   Funciona no navegador e no app (câmera do sistema ou galeria). Cada folha vira uma página com fundo travado. */
(function (G) {
  'use strict';
  var U = G.UI, h = U.h, I = U.icon;
  var Scan = G.Scan = {};

  /* ---------- geometria ---------- */
  function loadImg(url) { return new Promise(function (res, rej) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = rej; im.src = url; }); }
  function toCanvas(im, maxDim) {
    var w = im.naturalWidth || im.width, hh = im.naturalHeight || im.height, k = Math.min(1, maxDim / Math.max(w, hh));
    var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(hh * k));
    var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); return c;
  }
  function rotate90(cv) {
    var c = document.createElement('canvas'); c.width = cv.height; c.height = cv.width; var x = c.getContext('2d');
    x.translate(c.width, 0); x.rotate(Math.PI / 2); x.drawImage(cv, 0, 0); return c;
  }
  /* quadrado unitário → quadrilátero (TL, TR, BR, BL); devolve função (u,v) → (x,y) */
  function sq2quad(q) {
    var x0 = q[0][0], y0 = q[0][1], x1 = q[1][0], y1 = q[1][1], x2 = q[2][0], y2 = q[2][1], x3 = q[3][0], y3 = q[3][1];
    var dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    var g = 0, hh = 0, den = dx1 * dy2 - dy1 * dx2;
    if (Math.abs(dx3) > 1e-9 || Math.abs(dy3) > 1e-9) { g = (dx3 * dy2 - dy3 * dx2) / den; hh = (dx1 * dy3 - dy1 * dx3) / den; }
    var a = x1 - x0 + g * x1, b = x3 - x0 + hh * x3, c = x0, d = y1 - y0 + g * y1, e = y3 - y0 + hh * y3, f = y0;
    return function (u, v) { var w = g * u + hh * v + 1; return [(a * u + b * v + c) / w, (d * u + e * v + f) / w]; };
  }
  Scan.sq2quad = sq2quad;
  function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }
  /* corrige a perspectiva: src (canvas) + quad em pixels do src → canvas reto */
  function warp(src, quad, maxDim) {
    var ow = (dist(quad[0], quad[1]) + dist(quad[3], quad[2])) / 2, oh = (dist(quad[0], quad[3]) + dist(quad[1], quad[2])) / 2;
    var k = Math.min(1, maxDim / Math.max(ow, oh)); ow = Math.max(16, Math.round(ow * k)); oh = Math.max(16, Math.round(oh * k));
    var out = document.createElement('canvas'); out.width = ow; out.height = oh;
    var sx = src.getContext('2d').getImageData(0, 0, src.width, src.height), sd = sx.data, SW = src.width, SH = src.height;
    var o = out.getContext('2d'), od = o.createImageData(ow, oh), dd = od.data, map = sq2quad(quad);
    for (var j = 0; j < oh; j++) {
      var v = (j + 0.5) / oh;
      for (var i = 0; i < ow; i++) {
        var p = map((i + 0.5) / ow, v), x = p[0] - 0.5, y = p[1] - 0.5;
        var x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
        var xa = Math.min(SW - 1, Math.max(0, x0)), xb = Math.min(SW - 1, Math.max(0, x0 + 1)), ya = Math.min(SH - 1, Math.max(0, y0)), yb = Math.min(SH - 1, Math.max(0, y0 + 1));
        var i00 = (ya * SW + xa) * 4, i10 = (ya * SW + xb) * 4, i01 = (yb * SW + xa) * 4, i11 = (yb * SW + xb) * 4, di = (j * ow + i) * 4;
        for (var c = 0; c < 3; c++) dd[di + c] = (sd[i00 + c] * (1 - fx) + sd[i10 + c] * fx) * (1 - fy) + (sd[i01 + c] * (1 - fx) + sd[i11 + c] * fx) * fy;
        dd[di + 3] = 255;
      }
    }
    o.putImageData(od, 0, 0); return out;
  }
  Scan.warp = warp;

  /* ---------- detecção automática da folha ---------- */
  Scan.detect = function (cv) {
    var k = Math.min(1, 320 / Math.max(cv.width, cv.height)), w = Math.max(8, Math.round(cv.width * k)), hh = Math.max(8, Math.round(cv.height * k));
    var s = document.createElement('canvas'); s.width = w; s.height = hh; var x = s.getContext('2d'); x.drawImage(cv, 0, 0, w, hh);
    var d = x.getImageData(0, 0, w, hh).data, g = new Uint8Array(w * hh), hist = new Array(256).fill(0), i;
    for (i = 0; i < w * hh; i++) { var v = Math.round(d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114); g[i] = v; hist[v]++; }
    /* Otsu */
    var tot = w * hh, sum = 0, t; for (t = 0; t < 256; t++) sum += t * hist[t];
    var sB = 0, wB = 0, best = 0, thr = 128;
    for (t = 0; t < 256; t++) { wB += hist[t]; if (!wB) continue; var wF = tot - wB; if (!wF) break; sB += t * hist[t]; var mB = sB / wB, mF = (sum - sB) / wF, bv = wB * wF * (mB - mF) * (mB - mF); if (bv > best) { best = bv; thr = t; } }
    var mask = new Uint8Array(w * hh), cnt = 0; for (i = 0; i < w * hh; i++) { if (g[i] > thr) { mask[i] = 1; cnt++; } }
    var seen = new Uint8Array(w * hh), bestC = null, bestN = 0, stack = [];
    for (i = 0; i < w * hh; i++) {
      if (!mask[i] || seen[i]) continue;
      var comp = [], n = 0; stack.length = 0; stack.push(i); seen[i] = 1;
      var tl = [1e9, 0, 0], tr = [-1e9, 0, 0], br = [-1e9, 0, 0], bl = [1e9, 0, 0];
      while (stack.length) {
        var p = stack.pop(), px = p % w, py = (p / w) | 0; n++;
        var a = px + py, b = px - py;
        if (a < tl[0]) tl = [a, px, py]; if (b > tr[0]) tr = [b, px, py]; if (a > br[0]) br = [a, px, py]; if (b < bl[0]) bl = [b, px, py];
        if (px > 0 && mask[p - 1] && !seen[p - 1]) { seen[p - 1] = 1; stack.push(p - 1); }
        if (px < w - 1 && mask[p + 1] && !seen[p + 1]) { seen[p + 1] = 1; stack.push(p + 1); }
        if (py > 0 && mask[p - w] && !seen[p - w]) { seen[p - w] = 1; stack.push(p - w); }
        if (py < hh - 1 && mask[p + w] && !seen[p + w]) { seen[p + w] = 1; stack.push(p + w); }
      }
      if (n > bestN) { bestN = n; bestC = [[tl[1], tl[2]], [tr[1], tr[2]], [br[1], br[2]], [bl[1], bl[2]]]; }
    }
    var frac = bestN / tot, def = [[0.06, 0.06], [0.94, 0.06], [0.94, 0.94], [0.06, 0.94]];
    if (!bestC || frac < 0.12 || frac > 0.97) return { quad: def, auto: false };
    var q = bestC.map(function (c) { return [(c[0] + 0.5) / w, (c[1] + 0.5) / hh]; });
    /* sanidade: quadrilátero convexo e com área razoável */
    var area = Math.abs((q[0][0] * q[1][1] - q[1][0] * q[0][1]) + (q[1][0] * q[2][1] - q[2][0] * q[1][1]) + (q[2][0] * q[3][1] - q[3][0] * q[2][1]) + (q[3][0] * q[0][1] - q[0][0] * q[3][1])) / 2;
    if (area < 0.12) return { quad: def, auto: false };
    return { quad: q, auto: true };
  };

  /* ---------- filtros ---------- */
  function levels(data, lo, hi) { var m = 255 / (hi - lo); for (var i = 0; i < data.length; i += 4) for (var c = 0; c < 3; c++) { var v = (data[i + c] - lo) * m; data[i + c] = v < 0 ? 0 : v > 255 ? 255 : v; } }
  function normalizeBg(cv) {
    var w = cv.width, hh = cv.height, sm = document.createElement('canvas'); sm.width = Math.max(4, Math.round(w / 14)); sm.height = Math.max(4, Math.round(hh / 14));
    var sx = sm.getContext('2d'); sx.imageSmoothingQuality = 'high'; sx.drawImage(cv, 0, 0, sm.width, sm.height);
    var bg = document.createElement('canvas'); bg.width = w; bg.height = hh; var bx = bg.getContext('2d'); bx.imageSmoothingQuality = 'high'; bx.drawImage(sm, 0, 0, w, hh);
    var o = cv.getContext('2d'), id = o.getImageData(0, 0, w, hh), d = id.data, b = bx.getImageData(0, 0, w, hh).data;
    for (var i = 0; i < d.length; i += 4) for (var c = 0; c < 3; c++) { var bb = b[i + c] < 40 ? 40 : b[i + c], v = d[i + c] / bb * 245; d[i + c] = v > 255 ? 255 : v; }
    o.putImageData(id, 0, 0);
  }
  Scan.FILTERS = [{ v: 'doc', t: 'Documento' }, { v: 'color', t: 'Cor' }, { v: 'gray', t: 'Cinza' }, { v: 'bw', t: 'Preto e branco' }, { v: 'orig', t: 'Original' }];
  Scan.applyFilter = function (cv, f) {
    if (f === 'orig') return cv;
    var o = cv.getContext('2d');
    if (f === 'color') { var a = o.getImageData(0, 0, cv.width, cv.height); levels(a.data, 15, 240); o.putImageData(a, 0, 0); return cv; }
    normalizeBg(cv);
    var id = o.getImageData(0, 0, cv.width, cv.height), d = id.data;
    if (f === 'doc') { levels(d, 70, 235); }
    else {
      for (var i = 0; i < d.length; i += 4) { var g = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114; d[i] = d[i + 1] = d[i + 2] = g; }
      if (f === 'bw') levels(d, 110, 165); else levels(d, 60, 235);
    }
    o.putImageData(id, 0, 0); return cv;
  };

  /* ---------- tela de ajuste de uma folha ---------- */
  /* devolve { url, w, h } ou null; opts: { count (folhas já feitas), single } */
  Scan.adjust = function (dataUrl, opts) {
    opts = opts || {};
    return new Promise(async function (resolve) {
      var im; try { im = await loadImg(dataUrl); } catch (e) { U.toast('Não consegui abrir a imagem', 3500); resolve(null); return; }
      var base = toCanvas(im, 2600), quad = Scan.detect(base), q = quad.quad.map(function (p) { return p.slice(); }), mode = 'crop', filter = 'doc', busy = false;
      var stage = h('div', { class: 'scan-stage' }), cvs = h('canvas'), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), poly = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
      svg.appendChild(poly); svg.setAttribute('class', 'scan-svg'); poly.setAttribute('class', 'scan-poly');
      stage.appendChild(cvs); stage.appendChild(svg);
      var handles = [0, 1, 2, 3].map(function (i) { var el = h('div', { class: 'scan-h', 'data-i': i }); stage.appendChild(el); return el; });
      var info = h('div', { class: 'scan-info' }, quad.auto ? 'Folha encontrada. Ajuste os cantos se precisar.' : 'Não achei a folha sozinho. Arraste os quatro cantos.');
      var fseg = h('div', { class: 'scan-filters' });
      var wrap = h('div', { class: 'scan-wrap' });
      var disp = { s: 1, ox: 0, oy: 0 };
      function layout() {
        var W = stage.clientWidth || 600, H = stage.clientHeight || 500, cw = mode === 'crop' ? base.width : view.width, chh = mode === 'crop' ? base.height : view.height;
        var s = Math.min((W - 40) / cw, (H - 40) / chh); disp.s = s; disp.ox = (W - cw * s) / 2; disp.oy = (H - chh * s) / 2;
        cvs.style.cssText = 'position:absolute;left:' + disp.ox + 'px;top:' + disp.oy + 'px;width:' + cw * s + 'px;height:' + chh * s + 'px';
        svg.setAttribute('width', W); svg.setAttribute('height', H);
        var show = mode === 'crop'; svg.style.display = show ? '' : 'none';
        handles.forEach(function (el, i) { el.style.display = show ? '' : 'none'; el.style.left = (disp.ox + q[i][0] * base.width * s) + 'px'; el.style.top = (disp.oy + q[i][1] * base.height * s) + 'px'; });
        poly.setAttribute('points', q.map(function (p) { return (disp.ox + p[0] * base.width * s) + ',' + (disp.oy + p[1] * base.height * s); }).join(' '));
      }
      var view = base;
      function drawBase() { cvs.width = base.width; cvs.height = base.height; cvs.getContext('2d').drawImage(base, 0, 0); view = base; }
      function pxQuad() { return q.map(function (p) { return [p[0] * base.width, p[1] * base.height]; }); }
      function renderResult() {
        busy = true; info.textContent = 'Processando…';
        setTimeout(function () {
          var w = warp(base, pxQuad(), 1100); Scan.applyFilter(w, filter); view = w;
          cvs.width = w.width; cvs.height = w.height; cvs.getContext('2d').drawImage(w, 0, 0); busy = false; info.textContent = 'Prévia da folha. Troque o filtro se quiser.'; layout();
        }, 30);
      }
      function setMode(m) { mode = m; paintBar(); if (m === 'crop') { drawBase(); info.textContent = 'Arraste os cantos até a borda da folha.'; layout(); } else renderResult(); }
      /* arrastar cantos */
      handles.forEach(function (el, i) {
        el.addEventListener('pointerdown', function (e) { e.preventDefault(); el.setPointerCapture(e.pointerId); el._drag = true; });
        el.addEventListener('pointermove', function (e) {
          if (!el._drag) return; var r = stage.getBoundingClientRect();
          q[i] = [Math.min(1, Math.max(0, (e.clientX - r.left - disp.ox) / (base.width * disp.s))), Math.min(1, Math.max(0, (e.clientY - r.top - disp.oy) / (base.height * disp.s)))]; layout();
        });
        el.addEventListener('pointerup', function () { el._drag = false; });
        el.addEventListener('pointercancel', function () { el._drag = false; });
      });
      var bar = h('div', { class: 'scan-bar' });
      function btn(label, ic, fn, cls) { return h('button', { class: 'btn ' + (cls || ''), html: (ic ? I(ic, 18) + ' ' : '') + label, onclick: fn }); }
      function paintBar() {
        bar.innerHTML = ''; fseg.innerHTML = '';
        if (mode === 'crop') {
          bar.appendChild(btn('Cancelar', null, function () { done(null); }, 'ghost'));
          bar.appendChild(btn('Girar', 'redo', function () { base = rotate90(base); var d = Scan.detect(base); q = d.quad.map(function (p) { return p.slice(); }); drawBase(); layout(); }));
          bar.appendChild(btn('Achar folha', 'lasso', function () { var d = Scan.detect(base); q = d.quad.map(function (p) { return p.slice(); }); layout(); U.toast(d.auto ? 'Folha encontrada' : 'Não achei a folha; ajuste à mão'); }));
          bar.appendChild(btn('Ver resultado', 'check', function () { setMode('res'); }, 'primary'));
        } else {
          Scan.FILTERS.forEach(function (f) { var b = h('button', { type: 'button', class: 'tchip' + (f.v === filter ? ' on' : ''), text: f.t, onclick: function () { if (busy) return; filter = f.v; paintBar(); renderResult(); } }); fseg.appendChild(b); });
          bar.appendChild(btn('Voltar aos cantos', null, function () { setMode('crop'); }, 'ghost'));
          bar.appendChild(btn(opts.single ? 'Usar esta folha' : 'Adicionar folha' + (opts.count ? ' ' + (opts.count + 1) : ''), 'plus', function () { if (!busy) finish(); }, 'primary'));
        }
      }
      function finish() {
        busy = true; info.textContent = 'Gerando a folha…';
        setTimeout(function () {
          var w = warp(base, pxQuad(), 2000); Scan.applyFilter(w, filter);
          done({ url: w.toDataURL('image/jpeg', 0.86), w: w.width, h: w.height });
        }, 30);
      }
      function done(v) { window.removeEventListener('resize', layout); wrap.remove(); resolve(v); }
      wrap.appendChild(h('div', { class: 'scan-top' }, h('b', null, opts.single ? 'Digitalizar comprovante' : 'Digitalizar documento'), info));
      wrap.appendChild(stage); wrap.appendChild(fseg); wrap.appendChild(bar);
      document.body.appendChild(wrap); paintBar(); drawBase(); layout(); window.addEventListener('resize', layout); setTimeout(layout, 60);
    });
  };

  /* escolhe a origem (câmera ou galeria) e devolve a imagem em dataURL */
  Scan.source = function () {
    return new Promise(function (res) {
      var chosen = false;
      var m = U.modal('Digitalizar', h('div', { class: 'ins-opts' },
        h('button', { class: 'ins-b', onclick: async function () { chosen = true; m.close(); res(await G.Photo.capture()); } }, h('span', { html: I('image', 30) }), h('b', null, 'Tirar foto da folha'), h('small', null, 'Fotografe com a folha inteira no quadro')),
        h('button', { class: 'ins-b', onclick: async function () { chosen = true; m.close(); res(await G.Photo.pickFile(false)); } }, h('span', { html: I('notebook', 30) }), h('b', null, 'Escolher foto salva'), h('small', null, 'Galeria ou arquivos'))
      ), { cls: 'small', onclose: function () { if (!chosen) res(null); } });
    });
  };
  /* uma folha só (comprovantes) */
  Scan.single = async function () {
    var src = await Scan.source(); if (!src) return null;
    return Scan.adjust(src, { single: true });
  };
  /* várias folhas em sequência; devolve { name, pages } */
  Scan.run = async function () {
    var out = [], stamp = new Date();
    for (;;) {
      var src = await Scan.source(); if (!src) break;
      var r = await Scan.adjust(src, { count: out.length }); if (!r) { if (!out.length) break; else break; }
      var sz = G.Imp.fitSize(r.w / r.h), p = G.Store.newPage({ w: sz.w, h: sz.h }); p.bgImg = { src: r.url }; out.push(p);
      var more = await new Promise(function (res) {
        U.modal('Folha ' + out.length + ' pronta', h('p', { class: 'msg' }, 'Quer digitalizar outra folha para o mesmo caderno?'), { cls: 'small', sticky: true, buttons: [
          { text: 'Concluir (' + out.length + ')', cls: 'ghost', onclick: function () { res(false); } }, { text: 'Outra folha', cls: 'primary', onclick: function () { res(true); } }] });
      });
      if (!more) break;
    }
    if (!out.length) return null;
    var d = String(stamp.getDate()).padStart(2, '0') + '/' + String(stamp.getMonth() + 1).padStart(2, '0');
    return { name: 'Digitalização ' + d, pages: out };
  };
  Scan.newNotebook = async function () { var r = await Scan.run(); if (r) G.Imp.notebookFrom(r); };
})(window);
