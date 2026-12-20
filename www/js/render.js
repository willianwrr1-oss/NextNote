/* Renderização de objetos (traços, formas, texto, imagens) e de páginas inteiras. */
(function (G) {
  'use strict';

  var bbCache = new WeakMap();
  var imgCache = {};
  var onImageLoad = null;

  var cur = [];
  function invalidate(o) { bbCache.delete(o); if (G.Ck) G.Ck.drop(o); if (G.Tb) G.Tb.drop(o); if (G.Smart) G.Smart.drop(o); }

  function bboxOf(o) {
    if (o.t === 'cn') return G.Fl.bboxCn(o, cur);
    var b = bbCache.get(o);
    if (b) return b;
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, i, pad = 0;
    if (o.t === 's') {
      var p = o.pts;
      for (i = 0; i < p.length; i += 3) {
        if (p[i] < x0) x0 = p[i]; if (p[i] > x1) x1 = p[i];
        if (p[i + 1] < y0) y0 = p[i + 1]; if (p[i + 1] > y1) y1 = p[i + 1];
      }
      pad = o.w * 1.2 + 2;
    } else if (o.t === 'sh') {
      x0 = Math.min(o.x1, o.x2); x1 = Math.max(o.x1, o.x2);
      y0 = Math.min(o.y1, o.y2); y1 = Math.max(o.y1, o.y2);
      pad = o.w * 1.2 + (o.k === 'arrow' ? o.w * 5 : 2);
    } else if (o.t === 'tx') {
      var m = measureText(o);
      x0 = o.x; y0 = o.y; x1 = o.x + m.w; y1 = o.y + m.h;
    } else if (o.t === 'im') {
      x0 = o.x; y0 = o.y; x1 = o.x + o.w; y1 = o.y + o.h;
    } else if (o.t === 'ck') {
      var cb = G.Ck.bbox(o); x0 = cb.x0; y0 = cb.y0; x1 = cb.x1; y1 = cb.y1;
    } else if (G.Smart && G.Smart.is(o.t)) {
      var smb = G.Smart.bbox(o); x0 = smb.x0; y0 = smb.y0; x1 = smb.x1; y1 = smb.y1;
    } else if (o.t === 'tb') {
      var tbb = G.Tb.bbox(o); x0 = tbb.x0; y0 = tbb.y0; x1 = tbb.x1; y1 = tbb.y1;
    } else if (o.t === 'nd') {
      x0 = o.x; y0 = o.y; x1 = o.x + o.w; y1 = o.y + o.h; pad = 2;
    }
    b = { x0: x0 - pad, y0: y0 - pad, x1: x1 + pad, y1: y1 + pad };
    bbCache.set(o, b);
    return b;
  }

  function seeded(seed) {
    var s = (seed >>> 0) || 1;
    return function () {
      s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }

  function smoothPath(ctx, p) {
    var n = (p.length / 3) | 0, i;
    ctx.beginPath(); ctx.moveTo(p[0], p[1]);
    if (n < 3) { for (i = 1; i < n; i++) ctx.lineTo(p[i * 3], p[i * 3 + 1]); return; }
    for (i = 1; i < n - 1; i++) {
      ctx.quadraticCurveTo(p[i * 3], p[i * 3 + 1], (p[i * 3] + p[i * 3 + 3]) / 2, (p[i * 3 + 1] + p[i * 3 + 4]) / 2);
    }
    ctx.lineTo(p[(n - 1) * 3], p[(n - 1) * 3 + 1]);
  }

  /* largura variável: um segmento por ponto */
  function varWidth(ctx, o, widthFn) {
    var p = o.pts, n = (p.length / 3) | 0, px = p[0], py = p[1], i;
    for (i = 1; i < n; i++) {
      var cx = p[i * 3], cy = p[i * 3 + 1], nx, ny;
      if (i < n - 1) { nx = (cx + p[i * 3 + 3]) / 2; ny = (cy + p[i * 3 + 4]) / 2; } else { nx = cx; ny = cy; }
      ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(cx, cy, nx, ny);
      ctx.lineWidth = Math.max(0.2, widthFn(i, px, py, nx, ny));
      ctx.stroke();
      px = nx; py = ny;
    }
  }

  function taper(i, n, a, b) {
    var t = Math.min(1, i / a, (n - 1 - i) / b);
    return 0.28 + 0.72 * Math.pow(Math.max(0, t), 0.7);
  }

  function drawStrokeBody(ctx, o, light) {
    var p = o.pts, n = (p.length / 3) | 0, w = o.w;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = o.c; ctx.fillStyle = o.c;
    if (n === 0) return;
    if (n === 1) {
      ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(0.4, w * (p[2] || 1) / 2), 0, 6.2832); ctx.fill(); return;
    }
    switch (o.k) {
      case 'marker':
        ctx.lineCap = 'square'; ctx.lineWidth = w;
        smoothPath(ctx, p); ctx.stroke();
        break;
      case 'pencil': {
        var rnd = seeded(o.sd || 7), A = ctx.globalAlpha;
        ctx.globalAlpha = A * 0.5; ctx.lineWidth = Math.max(0.5, w * 0.62);
        smoothPath(ctx, p); ctx.stroke();
        var k = Math.max(2, Math.ceil(w * 0.9));
        for (var i = 0; i < n; i++) {
          var m = p[i * 3 + 2];
          for (var j = 0; j < k; j++) {
            var ang = rnd() * 6.2832, r = Math.sqrt(rnd()) * w * 0.62 * (0.6 + m * 0.5);
            ctx.globalAlpha = A * (0.22 + rnd() * 0.4);
            ctx.fillRect(p[i * 3] + Math.cos(ang) * r, p[i * 3 + 1] + Math.sin(ang) * r, 0.9, 0.9);
          }
        }
        break;
      }
      case 'brush':
        varWidth(ctx, o, function (i) { return w * p[i * 3 + 2] * taper(i, n, 6, 9); });
        break;
      case 'fountain':
        varWidth(ctx, o, function (i) { return w * p[i * 3 + 2] * (i > n - 6 ? 0.55 + 0.45 * (n - 1 - i) / 6 : 1); });
        break;
      case 'calli': {
        var na = ((o.na == null ? 40 : o.na) * Math.PI) / 180;
        varWidth(ctx, o, function (i, px, py, nx, ny) {
          var ang = Math.atan2(ny - py, nx - px);
          return w * p[i * 3 + 2] * (0.14 + 0.86 * Math.abs(Math.sin(ang - na)));
        });
        break;
      }
      default: // 'pen' esferográfica
        if (o.v) varWidth(ctx, o, function (i) { return w * p[i * 3 + 2]; });
        else { ctx.lineWidth = w; smoothPath(ctx, p); ctx.stroke(); }
    }
  }

  function drawStroke(ctx, o, light) {
    var a = o.a == null ? 1 : o.a;
    ctx.save();
    if (o.k === 'marker') {
      ctx.globalAlpha = a;
      if (light) ctx.globalCompositeOperation = 'multiply';
      drawStrokeBody(ctx, o, light);
    } else if (a >= 0.995 || o.k === 'pencil') {
      ctx.globalAlpha = o.k === 'pencil' ? a : 1;
      drawStrokeBody(ctx, o, light);
    } else {
      // opacidade uniforme sem escurecer as junções: desenha opaco fora da tela e compõe
      var tr = ctx.getTransform(), b = bboxOf(o);
      var dx0 = Math.max(0, Math.floor(b.x0 * tr.a + tr.e)), dy0 = Math.max(0, Math.floor(b.y0 * tr.d + tr.f));
      var dx1 = Math.min(ctx.canvas.width, Math.ceil(b.x1 * tr.a + tr.e)), dy1 = Math.min(ctx.canvas.height, Math.ceil(b.y1 * tr.d + tr.f));
      var dw = dx1 - dx0, dh = dy1 - dy0;
      if (dw > 0 && dh > 0 && dw * dh < 36e6) {
        var oc = document.createElement('canvas'); oc.width = dw; oc.height = dh;
        var o2 = oc.getContext('2d');
        o2.setTransform(tr.a, 0, 0, tr.d, tr.e - dx0, tr.f - dy0);
        drawStrokeBody(o2, o, light);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = a; ctx.drawImage(oc, dx0, dy0);
      }
    }
    ctx.restore();
  }

  function drawShape(ctx, o) {
    ctx.save();
    ctx.globalAlpha = o.a == null ? 1 : o.a;
    ctx.strokeStyle = o.c; ctx.lineWidth = o.w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var x1 = o.x1, y1 = o.y1, x2 = o.x2, y2 = o.y2;
    ctx.beginPath();
    switch (o.k) {
      case 'rect': ctx.rect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1)); break;
      case 'ell': ctx.ellipse((x1 + x2) / 2, (y1 + y2) / 2, Math.abs(x2 - x1) / 2 || 0.1, Math.abs(y2 - y1) / 2 || 0.1, 0, 0, 6.2832); break;
      case 'tri': ctx.moveTo((x1 + x2) / 2, Math.min(y1, y2)); ctx.lineTo(Math.max(x1, x2), Math.max(y1, y2)); ctx.lineTo(Math.min(x1, x2), Math.max(y1, y2)); ctx.closePath(); break;
      case 'dline': ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.setLineDash([o.w * 3, o.w * 2.4]); break;
      case 'arrow': {
        ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
        var ang = Math.atan2(y2 - y1, x2 - x1), hl = Math.max(10, o.w * 4.5);
        ctx.moveTo(x2, y2); ctx.lineTo(x2 - hl * Math.cos(ang - 0.45), y2 - hl * Math.sin(ang - 0.45));
        ctx.moveTo(x2, y2); ctx.lineTo(x2 - hl * Math.cos(ang + 0.45), y2 - hl * Math.sin(ang + 0.45));
        break;
      }
      default: ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    }
    if (o.f && (o.k === 'rect' || o.k === 'ell' || o.k === 'tri')) { ctx.fillStyle = o.f; ctx.globalAlpha *= 0.35; ctx.fill(); ctx.globalAlpha = o.a == null ? 1 : o.a; }
    ctx.stroke();
    ctx.restore();
  }

  var FONTS = {
    sans: 'system-ui, "Segoe UI", Roboto, Arial, sans-serif',
    serif: 'Georgia, "Times New Roman", serif',
    mono: 'ui-monospace, Consolas, "Courier New", monospace',
    hand: '"Segoe Script", "Bradley Hand", "Comic Sans MS", "Noto Sans", cursive'
  };
  var mctx = null;
  function fontStr(o) {
    return (o.i ? 'italic ' : '') + (o.b ? '700 ' : '400 ') + o.fs + 'px ' + (FONTS[o.ff] || FONTS.sans);
  }
  function wrapLines(ctx, o) {
    var out = [], paras = String(o.txt || '').split('\n'), maxw = o.w > 0 ? o.w : 1e9;
    paras.forEach(function (pr) {
      if (pr === '') { out.push(''); return; }
      var words = pr.split(/(\s+)/), cur = '';
      words.forEach(function (w) {
        var test = cur + w;
        if (cur && ctx.measureText(test).width > maxw) { out.push(cur.replace(/\s+$/, '')); cur = w.replace(/^\s+/, ''); }
        else cur = test;
      });
      out.push(cur);
    });
    return out;
  }
  function measureText(o) {
    if (!mctx) mctx = document.createElement('canvas').getContext('2d');
    mctx.font = fontStr(o);
    var lines = wrapLines(mctx, o), w = 0;
    lines.forEach(function (l) { w = Math.max(w, mctx.measureText(l).width); });
    return { w: Math.max(w, o.w > 0 ? o.w : 0, 8), h: Math.max(1, lines.length) * o.fs * 1.32, lines: lines };
  }
  function drawText(ctx, o) {
    var m = measureText(o);
    ctx.save();
    ctx.font = fontStr(o); ctx.fillStyle = o.c; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    m.lines.forEach(function (l, i) { ctx.fillText(l, o.x, o.y + i * o.fs * 1.32 + o.fs * 0.1); });
    ctx.restore();
  }

  function getImage(src) {
    var e = imgCache[src];
    if (e) return e;
    e = imgCache[src] = new Image();
    e.onload = function () { e._ok = true; if (onImageLoad) onImageLoad(); };
    e.src = src;
    return e;
  }
  function rrect(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  /* desenha uma imagem (Image ou canvas) com opacidade, cantos, borda e sombra */
  function drawImageLike(ctx, im, o) {
    var rd = (o.rd || 0) / 100 * Math.min(o.w, o.h);
    ctx.save();
    if (o.op != null && o.op < 1) ctx.globalAlpha = o.op;
    if (o.shd) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.38)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4; ctx.fillStyle = '#fff'; rrect(ctx, o.x, o.y, o.w, o.h, rd); ctx.fill(); ctx.restore(); }
    if (rd > 0) { rrect(ctx, o.x, o.y, o.w, o.h, rd); ctx.save(); ctx.clip(); ctx.drawImage(im, o.x, o.y, o.w, o.h); ctx.restore(); }
    else ctx.drawImage(im, o.x, o.y, o.w, o.h);
    if (o.bw > 0) { ctx.strokeStyle = o.bc || '#222'; ctx.lineWidth = o.bw; rrect(ctx, o.x + o.bw / 2, o.y + o.bw / 2, o.w - o.bw, o.h - o.bw, rd); ctx.stroke(); }
    ctx.restore();
  }
  function drawImageObj(ctx, o) {
    var im = getImage(o.src);
    if (im._ok || im.complete && im.naturalWidth) drawImageLike(ctx, im, o);
    else { ctx.save(); ctx.fillStyle = 'rgba(128,128,128,.2)'; ctx.fillRect(o.x, o.y, o.w, o.h); ctx.restore(); }
  }

  function drawObj(ctx, o, light) {
    switch (o.t) {
      case 's': drawStroke(ctx, o, light); break;
      case 'sh': drawShape(ctx, o); break;
      case 'tx': drawText(ctx, o); break;
      case 'im': drawImageObj(ctx, o); break;
      case 'ck': G.Ck.draw(ctx, o); break;
      case 'tb': G.Tb.draw(ctx, o); break;
      case 'gt': case 'cc': G.Smart.draw(ctx, o); break;
      case 'nd': G.Fl.drawNode(ctx, o); break;
      case 'cn': G.Fl.drawCn(ctx, o, cur); break;
    }
  }

  /* desenha a página (fundo + modelo + objetos) no sistema de coordenadas atual do ctx */
  function drawPage(ctx, page, opt) {
    opt = opt || {};
    var W = page.w, H = page.h, light = !G.Tpl.isDark(page.bg);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    if (!opt.transparent) { ctx.fillStyle = page.bg || '#ffffff'; ctx.fillRect(0, 0, W, H); }
    if (page.bgImg && page.bgImg.src) {
      var bi = getImage(page.bgImg.src);
      if (bi._ok || (bi.complete && bi.naturalWidth)) ctx.drawImage(bi, 0, 0, W, H);
    }
    if (!opt.noTemplate) {
      G.Tpl.draw(ctx, W, H, page.tpl, page.bg, opt.extras, opt.minW);
      G.Tpl.drawReminderMarks(ctx, W, H, page.tpl, page.bg, opt.extras);
    }
    var v = opt.view, os = page.objs; cur = os;
    for (var i = 0; i < os.length; i++) {
      var o = os[i];
      if (v) { var b = bboxOf(o); if (b.x1 < v.x0 || b.x0 > v.x1 || b.y1 < v.y0 || b.y0 > v.y1) continue; }
      if (opt.skip && opt.skip.has && opt.skip.has(o.id)) continue;
      drawObj(ctx, o, light);
    }
    ctx.restore();
  }

  G.Render = {
    drawImageLike: drawImageLike, drawObj: drawObj, drawPage: drawPage, bboxOf: bboxOf, invalidate: invalidate, setCur: function (os) { cur = os || []; },
    measureText: measureText, fontStr: fontStr, FONTS: FONTS, seeded: seeded,
    setImageLoadHandler: function (fn) { onImageLoad = fn; }
  };
})(window);
