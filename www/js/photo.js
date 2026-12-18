/* Foto e imagem: câmera, editor (recorte, giro, filtros, ajustes) e posicionamento exato na página. */
(function (G) {
  'use strict';
  var U = G.UI, h = U.h, MM = 96 / 25.4;
  var FILTERS = [
    { id: 'orig', n: 'Original', f: '' },
    { id: 'doc', n: 'Documento', f: 'grayscale(1) contrast(1.9) brightness(1.12)' },
    { id: 'gray', n: 'Cinza', f: 'grayscale(1)' },
    { id: 'bw', n: 'Preto e branco', f: 'grayscale(1) contrast(3.2) brightness(1.12)' },
    { id: 'vivid', n: 'Vívido', f: 'saturate(1.55) contrast(1.1)' },
    { id: 'sepia', n: 'Sépia', f: 'sepia(.75)' }
  ];
  var ASPECTS = [{ v: 0, t: 'Livre' }, { v: -1, t: 'Original' }, { v: 1, t: '1:1' }, { v: 4 / 3, t: '4:3' }, { v: 3 / 4, t: '3:4' }, { v: 16 / 9, t: '16:9' }, { v: 9 / 16, t: '9:16' }, { v: 1 / 1.4142, t: 'A4 em pé' }, { v: 1.4142, t: 'A4 deitado' }];
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var r1 = function (v) { return Math.round(v * 10) / 10; };

  function loadImg(src) { return new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { rej(new Error('Imagem inválida')); }; i.src = src; }); }
  function readFile(file) { return new Promise(function (res, rej) { var rd = new FileReader(); rd.onload = function () { res(rd.result); }; rd.onerror = rej; rd.readAsDataURL(file); }); }
  function shrink(img, maxDim, q, png) {
    var w = img.naturalWidth || img.width, hh = img.naturalHeight || img.height, k = Math.min(1, maxDim / Math.max(w, hh));
    var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(hh * k));
    var x = c.getContext('2d'); if (!png) { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
    x.drawImage(img, 0, 0, c.width, c.height);
    return { url: c.toDataURL(png ? 'image/png' : 'image/jpeg', q || 0.9), w: c.width, h: c.height };
  }
  function defEd() { return { rot: 0, fh: false, fv: false, ang: 0, crop: { x: 0, y: 0, w: 1, h: 1 }, filter: 'orig', bri: 0, con: 0, sat: 0 }; }
  function cssFilter(ed) {
    var f = FILTERS.filter(function (x) { return x.id === ed.filter; })[0], s = f ? f.f : '';
    var adj = [];
    if (ed.bri) adj.push('brightness(' + (1 + ed.bri / 100) + ')');
    if (ed.con) adj.push('contrast(' + (1 + ed.con / 100) + ')');
    if (ed.sat) adj.push('saturate(' + (1 + ed.sat / 100) + ')');
    return (s + ' ' + adj.join(' ')).trim() || 'none';
  }
  function workDims(img, ed, s) { var odd = ed.rot % 2 !== 0; return { w: Math.round((odd ? img.height : img.width) * s), h: Math.round((odd ? img.width : img.height) * s) }; }
  function drawWork(cv, img, ed, s) {
    var d = workDims(img, ed, s); cv.width = d.w; cv.height = d.h;
    var c = cv.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, d.w, d.h);
    c.filter = cssFilter(ed);
    c.translate(d.w / 2, d.h / 2); c.rotate((ed.rot * 90 + ed.ang) * Math.PI / 180); c.scale(ed.fh ? -1 : 1, ed.fv ? -1 : 1);
    c.drawImage(img, -img.width * s / 2, -img.height * s / 2, img.width * s, img.height * s);
    c.filter = 'none';
    return d;
  }
  function renderFinal(img, ed, maxDim) {
    var d0 = workDims(img, ed, 1), cw = ed.crop.w * d0.w, ch = ed.crop.h * d0.h;
    var s = Math.min(1, maxDim / Math.max(cw, ch));
    var wk = document.createElement('canvas'), d = drawWork(wk, img, ed, s);
    var out = document.createElement('canvas');
    out.width = Math.max(1, Math.round(ed.crop.w * d.w)); out.height = Math.max(1, Math.round(ed.crop.h * d.h));
    out.getContext('2d').drawImage(wk, Math.round(ed.crop.x * d.w), Math.round(ed.crop.y * d.h), out.width, out.height, 0, 0, out.width, out.height);
    return { url: out.toDataURL('image/jpeg', 0.88), w: out.width, h: out.height };
  }

  /* ---------- câmera ---------- */
  function fileFallback(capture) {
    return new Promise(function (res) {
      var f = h('input', { type: 'file', accept: 'image/*' });
      if (capture) f.setAttribute('capture', 'environment');
      var done = false;
      f.addEventListener('change', async function () { done = true; res(f.files[0] ? await readFile(f.files[0]) : null); });
      f.addEventListener('cancel', function () { if (!done) res(null); });
      f.click();
    });
  }
  function camera() {
    return new Promise(async function (res) {
      var md = navigator.mediaDevices;
      if (!md || !md.getUserMedia) { res(await fileFallback(true)); return; }
      var facing = 'environment', stream = null, grid = true, closed = false;
      var video = h('video', { playsinline: true, muted: true, autoplay: true });
      video.muted = true;
      var ov = h('div', { class: 'cam-ov' });
      var gridEl = h('div', { class: 'cam-grid' });
      var msg = h('div', { class: 'cam-msg' }, 'Abrindo a câmera…');
      function stop() { if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
      function close(val) { if (closed) return; closed = true; stop(); wrap.remove(); res(val); }
      async function start() {
        stop(); msg.textContent = 'Abrindo a câmera…'; msg.style.display = '';
        try {
          stream = await md.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 3840 }, height: { ideal: 2160 } }, audio: false });
          video.srcObject = stream; await video.play().catch(function () {});
          msg.style.display = 'none';
          video.classList.toggle('mirror', facing === 'user');
        } catch (e) {
          msg.innerHTML = '';
          msg.appendChild(h('div', null, 'Não foi possível abrir a câmera' + (e && e.name === 'NotAllowedError' ? ': permissão negada.' : '.')));
          msg.appendChild(h('button', { class: 'btn primary', text: 'Usar câmera do sistema', onclick: async function () { var v = await fileFallback(true); close(v); } }));
        }
      }
      var shot = h('button', { class: 'cam-shot', title: 'Tirar foto', 'aria-label': 'Tirar foto', onclick: function () {
        if (!stream || !video.videoWidth) return;
        var k = Math.min(1, 3000 / Math.max(video.videoWidth, video.videoHeight)), c = document.createElement('canvas');
        c.width = Math.round(video.videoWidth * k); c.height = Math.round(video.videoHeight * k);
        var x = c.getContext('2d'); if (facing === 'user') { x.translate(c.width, 0); x.scale(-1, 1); }
        x.drawImage(video, 0, 0, c.width, c.height);
        close(c.toDataURL('image/jpeg', 0.92));
      } }, h('i'));
      var bar = h('div', { class: 'cam-bar' },
        h('button', { class: 'cam-btn', html: U.icon('close', 26), title: 'Cancelar', onclick: function () { close(null); } }),
        shot,
        h('div', { class: 'cam-side' },
          h('button', { class: 'cam-btn', html: U.icon('layout', 24), title: 'Mostrar grade', onclick: function () { grid = !grid; gridEl.style.display = grid ? '' : 'none'; } }),
          h('button', { class: 'cam-btn', html: U.icon('redo', 24), title: 'Virar câmera', onclick: function () { facing = facing === 'environment' ? 'user' : 'environment'; start(); } })));
      ov.appendChild(video); ov.appendChild(gridEl); ov.appendChild(msg);
      var wrap = h('div', { class: 'cam-wrap' }, ov, bar);
      document.body.appendChild(wrap);
      start();
    });
  }

  /* ---------- editor de imagem ---------- */
  /* opts: { src, src0, ed, page, place:{x,y,w,h,op,rd,bw,bc,shd}, isNew, tab, onApply(result), onRetake } */
  function openEditor(opts) {
    var ed = JSON.parse(JSON.stringify(opts.ed || defEd()));
    var page = opts.page, PW = page.w, PH = page.h;
    var img = null, prevImg = null, prevScale = 1, tab = opts.tab || 'crop', aspect = 0, pl = Object.assign({ op: 1, rd: 0, bw: 0, bc: '#222222', shd: false }, opts.place || {});
    var lockRatio = true, placed = !!(opts.place && opts.place.w), finalCache = null, finalKey = '';
    var root = h('div', { class: 'pe' });
    var title = h('b', null, opts.isNew ? 'Nova imagem' : 'Editar imagem');
    var tabs = h('div', { class: 'pe-tabs' });
    var stage = h('div', { class: 'pe-stage' });
    var panel = h('div', { class: 'pe-panel' });
    var cvWork = document.createElement('canvas'), cvOv = document.createElement('canvas'), cvPg = document.createElement('canvas');
    cvOv.className = 'pe-ov'; cvPg.className = 'pe-pg';
    var holder = h('div', { class: 'pe-holder' }, cvWork, cvOv, cvPg);
    stage.appendChild(holder);

    function close() { root.remove(); document.removeEventListener('keydown', onKey); }
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    var applyB = h('button', { class: 'btn primary', text: opts.isNew ? 'Inserir' : 'Aplicar', onclick: apply });
    var head = h('header', { class: 'pe-head' }, h('button', { class: 'btn ghost', text: 'Cancelar', onclick: close }), title, h('div', { class: 'grow' }), opts.onRetake ? h('button', { class: 'btn', html: U.icon('redo', 16) + ' Tirar outra', onclick: function () { close(); opts.onRetake(); } }) : null, applyB);
    root.appendChild(head); root.appendChild(tabs); root.appendChild(h('div', { class: 'pe-body' }, stage, panel));
    document.body.appendChild(root);

    function setTabs() {
      tabs.innerHTML = '';
      [['crop', 'Recortar e ajustar'], ['place', 'Tamanho e posição']].forEach(function (t) {
        tabs.appendChild(h('button', { class: 'pe-tab' + (tab === t[0] ? ' on' : ''), text: t[1], onclick: function () { go(t[0]); } }));
      });
    }
    function go(t) { tab = t; setTabs(); if (t === 'place') ensurePlace(); buildPanel(); layout(); }

    /* --- layout --- */
    function layout() {
      if (!img) return;
      var r = stage.getBoundingClientRect(), W = Math.max(100, r.width - 24), H = Math.max(100, r.height - 24);
      if (tab === 'crop') {
        cvPg.style.display = 'none'; cvWork.style.display = ''; cvOv.style.display = '';
        var dd = workDims(prevImg, ed, 1), k = Math.min(W / dd.w, H / dd.h);
        var s = Math.min(1, k * (G.devicePixelRatio || 1) * Math.max(dd.w, 1) / dd.w);
        prevScale = clamp(k * (G.devicePixelRatio || 1), 0.05, 1.5);
        drawWork(cvWork, prevImg, ed, prevScale);
        var cw = Math.round(cvWork.width / (G.devicePixelRatio || 1)), chh = Math.round(cvWork.height / (G.devicePixelRatio || 1));
        cvWork.style.width = cw + 'px'; cvWork.style.height = chh + 'px';
        cvOv.width = cvWork.width; cvOv.height = cvWork.height; cvOv.style.width = cw + 'px'; cvOv.style.height = chh + 'px';
        holder.style.width = cw + 'px'; holder.style.height = chh + 'px';
        drawOv();
      } else {
        cvWork.style.display = 'none'; cvOv.style.display = 'none'; cvPg.style.display = '';
        var k2 = Math.min(W / PW, H / PH), dpr = G.devicePixelRatio || 1;
        cvPg.width = Math.round(PW * k2 * dpr); cvPg.height = Math.round(PH * k2 * dpr);
        cvPg.style.width = Math.round(PW * k2) + 'px'; cvPg.style.height = Math.round(PH * k2) + 'px';
        holder.style.width = cvPg.style.width; holder.style.height = cvPg.style.height;
        cvPg._k = k2 * dpr; cvPg._css = k2;
        refreshFinal(); drawPg();
      }
    }
    function refreshFinal() {
      var key = JSON.stringify(ed);
      if (key === finalKey && finalCache) return;
      finalKey = key;
      var f = renderFinal(prevImg, ed, 900);
      finalCache = new Image(); finalCache.onload = function () { if (tab === 'place') drawPg(); }; finalCache.src = f.url; finalCache._w = f.w; finalCache._h = f.h;
    }
    function cropRatio() { var d = workDims(prevImg, ed, 1); return (ed.crop.w * d.w) / (ed.crop.h * d.h); }

    /* --- recorte --- */
    function drawOv() {
      var c = cvOv.getContext('2d'), W = cvOv.width, H = cvOv.height, cr = ed.crop, dpr = G.devicePixelRatio || 1;
      c.clearRect(0, 0, W, H);
      var x = cr.x * W, y = cr.y * H, w = cr.w * W, hh = cr.h * H;
      c.fillStyle = 'rgba(8,10,20,.58)'; c.fillRect(0, 0, W, H); c.clearRect(x, y, w, hh);
      c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 1.6 * dpr; c.strokeRect(x, y, w, hh);
      c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1 * dpr;
      c.beginPath();
      for (var i = 1; i < 3; i++) { c.moveTo(x + w * i / 3, y); c.lineTo(x + w * i / 3, y + hh); c.moveTo(x, y + hh * i / 3); c.lineTo(x + w, y + hh * i / 3); }
      c.stroke();
      c.fillStyle = '#fff'; c.strokeStyle = 'rgba(20,20,40,.55)'; c.lineWidth = 1 * dpr;
      handles().forEach(function (p) {
        var L = 11 * dpr, hx = clamp(p.x * W, L * 0.8, W - L * 0.8), hy = clamp(p.y * H, L * 0.8, H - L * 0.8);
        c.beginPath();
        if (p.k.length === 2) { c.roundRect ? c.roundRect(hx - L / 2, hy - L / 2, L, L, 3 * dpr) : c.rect(hx - L / 2, hy - L / 2, L, L); }
        else { var a = p.k === 'n' || p.k === 's'; c.roundRect ? c.roundRect(hx - (a ? L * 1.3 : L / 3), hy - (a ? L / 3 : L * 1.3), a ? L * 2.6 : L * 0.66, a ? L * 0.66 : L * 2.6, 3 * dpr) : c.rect(hx - L / 2, hy - L / 2, L, L); }
        c.fill(); c.stroke();
      });
      var d = workDims(prevImg, ed, 1);
      c.font = (12 * dpr) + 'px sans-serif'; c.fillStyle = 'rgba(0,0,0,.6)';
      var t = Math.round(cr.w * d.w) + ' × ' + Math.round(cr.h * d.h) + ' px', tw = c.measureText(t).width + 14 * dpr;
      c.fillRect(x + 6 * dpr, y + 6 * dpr, tw, 20 * dpr); c.fillStyle = '#fff'; c.fillText(t, x + 13 * dpr, y + 20 * dpr);
    }
    function handles() {
      var c = ed.crop, hs = [{ k: 'nw', x: c.x, y: c.y }, { k: 'ne', x: c.x + c.w, y: c.y }, { k: 'sw', x: c.x, y: c.y + c.h }, { k: 'se', x: c.x + c.w, y: c.y + c.h }];
      if (!aspect) hs.push({ k: 'n', x: c.x + c.w / 2, y: c.y }, { k: 's', x: c.x + c.w / 2, y: c.y + c.h }, { k: 'w', x: c.x, y: c.y + c.h / 2 }, { k: 'e', x: c.x + c.w, y: c.y + c.h / 2 });
      return hs;
    }
    function setAspect(a) {
      aspect = a;
      var d = workDims(prevImg, ed, 1), r = a === -1 ? d.w / d.h : a;
      if (!a) { buildPanel(); drawOv(); return; }
      var c = ed.crop, cx = c.x + c.w / 2, cy = c.y + c.h / 2, wpx = c.w * d.w, hpx = c.h * d.h;
      var nw = wpx, nh = wpx / r; if (nh > hpx) { nh = hpx; nw = hpx * r; }
      if (nw > d.w) { nw = d.w; nh = nw / r; } if (nh > d.h) { nh = d.h; nw = nh * r; }
      c.w = nw / d.w; c.h = nh / d.h; c.x = clamp(cx - c.w / 2, 0, 1 - c.w); c.y = clamp(cy - c.h / 2, 0, 1 - c.h);
      aspect = r; buildPanel(); drawOv();
    }
    function ptrCrop() {
      var drag = null;
      function pos(e) { var r = cvOv.getBoundingClientRect(); return { x: clamp((e.clientX - r.left) / r.width, 0, 1), y: clamp((e.clientY - r.top) / r.height, 0, 1), rw: r.width, rh: r.height }; }
      cvOv.addEventListener('pointerdown', function (e) {
        var p = pos(e), best = null, bd = 1e9, rad = 30;
        handles().forEach(function (hh) { var dx = (hh.x - p.x) * p.rw, dy = (hh.y - p.y) * p.rh, d = Math.hypot(dx, dy); if (d < rad && d < bd) { bd = d; best = hh.k; } });
        var c = ed.crop;
        if (!best && p.x > c.x && p.x < c.x + c.w && p.y > c.y && p.y < c.y + c.h) best = 'move';
        if (!best) return;
        drag = { k: best, p0: p, c0: Object.assign({}, c) }; cvOv.setPointerCapture(e.pointerId); e.preventDefault();
      });
      cvOv.addEventListener('pointermove', function (e) {
        if (!drag) return;
        var p = pos(e), c = ed.crop, c0 = drag.c0, k = drag.k, d = workDims(prevImg, ed, 1), MIN = 0.04;
        if (k === 'move') {
          c.x = clamp(c0.x + p.x - drag.p0.x, 0, 1 - c0.w); c.y = clamp(c0.y + p.y - drag.p0.y, 0, 1 - c0.h);
        } else if (k.length === 2) {
          var ax = k[1] === 'w' ? c0.x + c0.w : c0.x, ay = k[0] === 'n' ? c0.y + c0.h : c0.y;
          var sx = p.x >= ax ? 1 : -1, sy = p.y >= ay ? 1 : -1, w = Math.abs(p.x - ax), hh = Math.abs(p.y - ay);
          if (aspect) { var rr = aspect; w = Math.max(w, hh * rr * d.h / d.w); hh = w * d.w / (rr * d.h); }
          var mw = sx > 0 ? 1 - ax : ax, mh = sy > 0 ? 1 - ay : ay;
          if (w > mw) { w = mw; if (aspect) hh = w * d.w / (aspect * d.h); }
          if (hh > mh) { hh = mh; if (aspect) w = hh * aspect * d.h / d.w; }
          w = Math.max(MIN, w); hh = Math.max(MIN, hh);
          c.w = w; c.h = hh; c.x = sx > 0 ? ax : ax - w; c.y = sy > 0 ? ay : ay - hh;
        } else {
          if (k === 'n') { var y2 = clamp(p.y, 0, c0.y + c0.h - MIN); c.y = y2; c.h = c0.y + c0.h - y2; }
          if (k === 's') { c.h = clamp(p.y - c0.y, MIN, 1 - c0.y); }
          if (k === 'w') { var x2 = clamp(p.x, 0, c0.x + c0.w - MIN); c.x = x2; c.w = c0.x + c0.w - x2; }
          if (k === 'e') { c.w = clamp(p.x - c0.x, MIN, 1 - c0.x); }
        }
        drawOv();
      });
      var up = function () { drag = null; };
      cvOv.addEventListener('pointerup', up); cvOv.addEventListener('pointercancel', up);
    }
    function rotate(dir) {
      var c = ed.crop, n;
      if (dir > 0) n = { x: 1 - (c.y + c.h), y: c.x, w: c.h, h: c.w }; else n = { x: c.y, y: 1 - (c.x + c.w), w: c.h, h: c.w };
      ed.crop = n; ed.rot = (ed.rot + (dir > 0 ? 1 : 3)) % 4; if (aspect) aspect = aspect > 0 ? 1 / aspect : aspect;
      layout(); buildPanel();
    }

    /* --- posição na página --- */
    function ensurePlace() {
      if (placed) { fixRatioOnCropChange(); return; }
      var r = cropRatio(), w = Math.min(PW * 0.6, PW - 40), hh = w / r;
      if (hh > PH * 0.7) { hh = PH * 0.7; w = hh * r; }
      pl.w = w; pl.h = hh; pl.x = (PW - w) / 2; pl.y = (PH - hh) / 2; placed = true; plRatio = r;
    }
    var plRatio = 1;
    function fixRatioOnCropChange() {
      var r = cropRatio();
      if (Math.abs(r - plRatio) > 0.001) { pl.h = pl.w / r; plRatio = r; pl.x = clamp(pl.x, 0, Math.max(0, PW - pl.w)); pl.y = clamp(pl.y, 0, Math.max(0, PH - pl.h)); }
    }
    var guides = [];
    function drawPg() {
      var c = cvPg.getContext('2d'), k = cvPg._k;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cvPg.width, cvPg.height);
      c.setTransform(k, 0, 0, k, 0, 0);
      G.Render.drawPage(c, page, { extras: opts.extras, minW: 1 / k, skip: opts.skipId ? new Set([opts.skipId]) : null });
      if (finalCache && finalCache.complete) G.Render.drawImageLike(c, finalCache, pl);
      c.save(); c.strokeStyle = '#534AB7'; c.lineWidth = 1.6 / k; c.setLineDash([6 / k, 4 / k]); c.strokeRect(pl.x, pl.y, pl.w, pl.h); c.restore();
      c.fillStyle = '#fff'; c.strokeStyle = '#534AB7'; c.lineWidth = 1.6 / k;
      corners().forEach(function (p) { c.beginPath(); c.arc(p.x, p.y, 7 / k, 0, 6.2832); c.fill(); c.stroke(); });
      c.save(); c.strokeStyle = '#e8590c'; c.lineWidth = 1 / k;
      guides.forEach(function (g) { c.beginPath(); if (g.v != null) { c.moveTo(g.v, 0); c.lineTo(g.v, PH); } else { c.moveTo(0, g.hz); c.lineTo(PW, g.hz); } c.stroke(); });
      c.restore();
    }
    function corners() { return [{ k: 'nw', x: pl.x, y: pl.y }, { k: 'ne', x: pl.x + pl.w, y: pl.y }, { k: 'sw', x: pl.x, y: pl.y + pl.h }, { k: 'se', x: pl.x + pl.w, y: pl.y + pl.h }]; }
    function ptrPg() {
      var drag = null;
      function pos(e) { var r = cvPg.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * PW, y: (e.clientY - r.top) / r.height * PH, s: r.width / PW }; }
      cvPg.addEventListener('pointerdown', function (e) {
        var p = pos(e), best = null, bd = 1e9;
        corners().forEach(function (cn) { var d = Math.hypot(cn.x - p.x, cn.y - p.y) * p.s; if (d < 28 && d < bd) { bd = d; best = cn.k; } });
        if (!best && p.x >= pl.x && p.x <= pl.x + pl.w && p.y >= pl.y && p.y <= pl.y + pl.h) best = 'move';
        if (!best) return;
        drag = { k: best, p0: p, o: Object.assign({}, pl) }; cvPg.setPointerCapture(e.pointerId); e.preventDefault();
      });
      cvPg.addEventListener('pointermove', function (e) {
        if (!drag) return;
        var p = pos(e), o = drag.o, k = drag.k, T = 8 / p.s;
        guides = [];
        if (k === 'move') {
          var nx = o.x + p.x - drag.p0.x, ny = o.y + p.y - drag.p0.y;
          var xs = [[0, 0], [PW / 2 - pl.w / 2, PW / 2], [PW - pl.w, PW], [12 * MM, 12 * MM], [PW - 12 * MM - pl.w, PW - 12 * MM]];
          var ys = [[0, 0], [PH / 2 - pl.h / 2, PH / 2], [PH - pl.h, PH], [12 * MM, 12 * MM], [PH - 12 * MM - pl.h, PH - 12 * MM]];
          xs.forEach(function (s) { if (Math.abs(nx - s[0]) < T) { nx = s[0]; guides.push({ v: s[1] }); } });
          ys.forEach(function (s) { if (Math.abs(ny - s[0]) < T) { ny = s[0]; guides.push({ hz: s[1] }); } });
          pl.x = clamp(nx, -pl.w * 0.8, PW - pl.w * 0.2); pl.y = clamp(ny, -pl.h * 0.8, PH - pl.h * 0.2);
        } else {
          var ax = k[1] === 'w' ? o.x + o.w : o.x, ay = k[0] === 'n' ? o.y + o.h : o.y;
          var sx = p.x >= ax ? 1 : -1, w = Math.max(20, Math.abs(p.x - ax)), hh = lockRatio ? w / (o.w / o.h) : Math.max(20, Math.abs(p.y - ay));
          var sy = lockRatio ? (k[0] === 'n' ? -1 : 1) : (p.y >= ay ? 1 : -1);
          pl.w = w; pl.h = hh; pl.x = sx > 0 ? ax : ax - w; pl.y = sy > 0 ? ay : ay - hh;
        }
        drawPg(); syncNums();
      });
      var up = function () { drag = null; guides = []; drawPg(); };
      cvPg.addEventListener('pointerup', up); cvPg.addEventListener('pointercancel', up);
    }

    /* --- painel --- */
    var nums = {};
    function syncNums() {
      if (!nums.w) return;
      var m = { w: pl.w, h: pl.h, x: pl.x, y: pl.y };
      Object.keys(m).forEach(function (k) { if (document.activeElement !== nums[k]) nums[k].value = r1(m[k] / MM); });
    }
    function numField(label, key) {
      var inp = h('input', { class: 'inp', type: 'number', step: '0.5', inputmode: 'decimal' });
      nums[key] = inp;
      inp.addEventListener('input', function () {
        var v = parseFloat(String(inp.value).replace(',', '.')); if (!isFinite(v)) return; v *= MM;
        if (key === 'w') { pl.w = Math.max(5, v); if (lockRatio) { pl.h = pl.w / plRatio; } }
        else if (key === 'h') { pl.h = Math.max(5, v); if (lockRatio) { pl.w = pl.h * plRatio; } }
        else if (key === 'x') pl.x = v; else pl.y = v;
        if (!lockRatio && (key === 'w' || key === 'h')) plRatio = pl.w / pl.h;
        drawPg(); syncNums();
      });
      return h('label', { class: 'fld pe-num' }, h('span', null, label), h('div', { class: 'pe-unit' }, inp, h('em', null, 'mm')));
    }
    function sec(t, kids) { return h('section', { class: 'pe-sec' }, h('h4', null, t), kids); }
    function chipRow(list, cur, on) {
      var w = h('div', { class: 'pe-chips' });
      list.forEach(function (it) { var b = h('button', { class: 'pe-chip' + (Math.abs(it.v - cur) < 0.0005 ? ' on' : ''), text: it.t, onclick: function () { on(it.v); } }); w.appendChild(b); });
      return w;
    }
    function buildPanel() {
      panel.innerHTML = ''; nums = {};
      if (tab === 'crop') {
        panel.appendChild(sec('Proporção do recorte', chipRow(ASPECTS, aspect === 0 ? 0 : (function () { var d = workDims(prevImg, ed, 1); return Math.abs(aspect - d.w / d.h) < 0.0005 ? -1 : aspect; })(), function (v) { setAspect(v); })));
        panel.appendChild(sec('Girar e espelhar', h('div', { class: 'pe-btns' },
          h('button', { class: 'btn', html: U.icon('undo', 18) + ' 90°', onclick: function () { rotate(-1); } }),
          h('button', { class: 'btn', html: U.icon('redo', 18) + ' 90°', onclick: function () { rotate(1); } }),
          h('button', { class: 'btn', text: 'Espelhar ↔', onclick: function () { ed.fh = !ed.fh; layout(); } }),
          h('button', { class: 'btn', text: 'Espelhar ↕', onclick: function () { ed.fv = !ed.fv; layout(); } })),
          ));
        panel.appendChild(h('div', { class: 'pe-sl' }, U.slider('Endireitar', -15, 15, 0.1, ed.ang, function (v) { ed.ang = v; redrawWork(); }, function (v) { return r1(v) + '°'; })));
        panel.appendChild(sec('Filtro', (function () {
          var w = h('div', { class: 'pe-chips' });
          FILTERS.forEach(function (f) { w.appendChild(h('button', { class: 'pe-chip' + (ed.filter === f.id ? ' on' : ''), text: f.n, onclick: function () { ed.filter = f.id; buildPanel(); redrawWork(); } })); });
          return w;
        })()));
        panel.appendChild(sec('Ajustes', h('div', { class: 'pe-sl' },
          U.slider('Brilho', -60, 60, 1, ed.bri, function (v) { ed.bri = v; redrawWork(); }),
          U.slider('Contraste', -60, 60, 1, ed.con, function (v) { ed.con = v; redrawWork(); }),
          U.slider('Saturação', -100, 100, 1, ed.sat, function (v) { ed.sat = v; redrawWork(); }))));
        panel.appendChild(h('div', { class: 'pe-btns' },
          h('button', { class: 'btn', text: 'Restaurar recorte', onclick: function () { ed.crop = { x: 0, y: 0, w: 1, h: 1 }; aspect = 0; buildPanel(); drawOv(); } }),
          h('button', { class: 'btn', text: 'Desfazer tudo', onclick: function () { ed = defEd(); aspect = 0; layout(); buildPanel(); } })));
      } else {
        fixRatioOnCropChange();
        panel.appendChild(sec('Tamanho', h('div', null,
          h('div', { class: 'pe-grid2' }, numField('Largura', 'w'), numField('Altura', 'h')),
          U.switchRow('Manter proporção', lockRatio, function (v) { lockRatio = v; if (v) { plRatio = pl.w / pl.h; } }),
          h('div', { class: 'pe-chips' },
            [['25%', 0.25], ['33%', 1 / 3], ['50%', 0.5], ['75%', 0.75]].map(function (a) { return h('button', { class: 'pe-chip', text: a[0] + ' da página', onclick: function () { pl.w = PW * a[1]; pl.h = lockRatio ? pl.w / plRatio : pl.h; clampBox(); drawPg(); syncNums(); } }); }),
            h('button', { class: 'pe-chip', text: 'Largura total', onclick: function () { pl.w = PW - 24 * MM; pl.h = pl.w / plRatio; pl.x = 12 * MM; drawPg(); syncNums(); } }),
            h('button', { class: 'pe-chip', text: 'Preencher a página', onclick: function () { var k = Math.max(PW / plRatio, PH); if (PW / PH > plRatio) { pl.h = PH; pl.w = PH * plRatio; } else { pl.w = PW; pl.h = PW / plRatio; } pl.x = (PW - pl.w) / 2; pl.y = (PH - pl.h) / 2; drawPg(); syncNums(); } })))));
        panel.appendChild(sec('Posição na página', h('div', null,
          h('div', { class: 'pe-grid2' }, numField('Da esquerda', 'x'), numField('Do topo', 'y')),
          (function () {
            var g = h('div', { class: 'pe-align' }), mg = 12 * MM;
            for (var r = 0; r < 3; r++) for (var q = 0; q < 3; q++) (function (r, q) {
              g.appendChild(h('button', { class: 'pe-ab', title: ['Topo', 'Meio', 'Base'][r] + ' · ' + ['esquerda', 'centro', 'direita'][q], onclick: function () {
                pl.x = q === 0 ? mg : q === 1 ? (PW - pl.w) / 2 : PW - mg - pl.w; pl.y = r === 0 ? mg : r === 1 ? (PH - pl.h) / 2 : PH - mg - pl.h; drawPg(); syncNums();
              } }, h('i')));
            })(r, q);
            return h('div', { class: 'pe-alignwrap' }, g, h('span', null, 'Alinha com margem de 12 mm. Arraste a imagem na página para ajustar; linhas laranja mostram o encaixe.'));
          })())));
        panel.appendChild(sec('Aparência', h('div', { class: 'pe-sl' },
          U.slider('Opacidade', 0.1, 1, 0.05, pl.op, function (v) { pl.op = v; drawPg(); }, function (v) { return Math.round(v * 100) + '%'; }),
          U.slider('Cantos arredondados', 0, 50, 1, pl.rd, function (v) { pl.rd = v; drawPg(); }, function (v) { return v ? v + '%' : 'não'; }),
          U.slider('Borda', 0, 12, 0.5, pl.bw, function (v) { pl.bw = v; drawPg(); }, function (v) { return v ? v + ' px' : 'sem'; }),
          App.swatches(['#222222', '#ffffff', '#534AB7', '#d64545', '#2f9e44', '#f08c00'], pl.bc, function (c) { pl.bc = c; if (!pl.bw) pl.bw = 2; drawPg(); buildPanel(); }),
          U.switchRow('Sombra', pl.shd, function (v) { pl.shd = v; drawPg(); }))));
        syncNums();
      }
    }
    function clampBox() { pl.x = clamp(pl.x, -pl.w * 0.8, PW - pl.w * 0.2); pl.y = clamp(pl.y, -pl.h * 0.8, PH - pl.h * 0.2); }
    var raf = 0;
    function redrawWork() {
      if (raf) return; raf = requestAnimationFrame(function () { raf = 0; drawWork(cvWork, prevImg, ed, prevScale); });
    }

    /* --- aplicar --- */
    function apply() {
      applyB.disabled = true; applyB.textContent = 'Processando…';
      setTimeout(function () {
        var untouched = JSON.stringify(ed) === JSON.stringify(defEd());
        var fin = untouched ? { url: opts.src0 || opts.src, w: img.width, h: img.height } : renderFinal(img, ed, 2000);
        ensurePlace();
        var out = { src: fin.url, iw: fin.w, ih: fin.h, src0: untouched ? null : (opts.src0 || opts.src), ed: untouched ? null : ed,
          place: { x: pl.x, y: pl.y, w: pl.w, h: pl.h, op: pl.op, rd: pl.rd, bw: pl.bw, bc: pl.bc, shd: pl.shd } };
        close(); opts.onApply(out);
      }, 30);
    }

    /* --- início --- */
    (async function () {
      try {
        img = await loadImg(opts.src0 || opts.src);
        prevImg = shrink(img, 1400, 0.9); prevImg = await loadImg(prevImg.url);
      } catch (e) { U.toast('Não foi possível abrir a imagem', 3000); close(); return; }
      setTabs(); buildPanel(); ptrCrop(); ptrPg(); layout();
      if (tab === 'place') { ensurePlace(); buildPanel(); layout(); }
      if (G.ResizeObserver) new ResizeObserver(function () { layout(); }).observe(stage);
    })();
    return { close: close };
  }

  async function begin(ctx, srcUrl, isNew) {
    var im = await loadImg(srcUrl), big = shrink(im, 2400, 0.9);
    openEditor({
      src: big.url, isNew: isNew !== false, page: ctx.page(), extras: ctx.extras && ctx.extras(),
      onRetake: isNew !== false ? function () { Photo.camera(ctx); } : null,
      onApply: function (r) { ctx.insert(r); }
    });
  }
  var Photo = {
    chooser: function (ctx) {
      var m = U.modal('Inserir imagem', h('div', { class: 'ins-opts' },
        h('button', { class: 'ins-b', onclick: function () { m.close(); Photo.camera(ctx); } }, h('span', { html: U.icon('image', 30) }), h('b', null, 'Tirar foto'), h('small', null, 'Usa a câmera do tablet')),
        h('button', { class: 'ins-b', onclick: async function () { m.close(); var v = await fileFallback(false); if (v) begin(ctx, v); } }, h('span', { html: U.icon('notebook', 30) }), h('b', null, 'Galeria ou arquivos'), h('small', null, 'Escolher imagem salva'))
      ), { cls: 'small' });
    },
    camera: async function (ctx) { var v = await camera(); if (v) begin(ctx, v); },
    edit: function (ctx, o, tab) {
      openEditor({ src: o.src, src0: o.src0 || null, ed: o.ed || null, page: ctx.page(), extras: ctx.extras && ctx.extras(), isNew: false, skipId: o.id, tab: tab || 'crop',
        place: { x: o.x, y: o.y, w: o.w, h: o.h, op: o.op == null ? 1 : o.op, rd: o.rd || 0, bw: o.bw || 0, bc: o.bc || '#222222', shd: !!o.shd },
        onApply: function (r) { ctx.update(o, r); } });
    }
  };
  Photo.capture = camera; Photo.pickFile = fileFallback;
  G.Photo = Photo;
})(window);
