/* Modelos de página (fundos) e layouts de agenda. Unidade: px a 96 dpi (A4 = 794 x 1123). */
(function (G) {
  'use strict';

  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  var DIAS_C = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

  var PAPERS = {
    A4: { n: 'A4', w: 794, h: 1123 },
    A5: { n: 'A5', w: 559, h: 794 },
    A6: { n: 'A6', w: 397, h: 559 },
    A3: { n: 'A3', w: 1123, h: 1587 },
    LETTER: { n: 'Carta', w: 816, h: 1056 },
    LEGAL: { n: 'Ofício', w: 816, h: 1344 },
    SLIDE: { n: 'Slide 16:9', w: 1280, h: 720 },
    SQUARE: { n: 'Quadrado', w: 900, h: 900 },
    TABLET: { n: 'Tela do tablet (16:10)', w: 1000, h: 1600 }
  };

  function lum(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return 1;
    var n = parseInt(m[1], 16);
    return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  }
  function isDark(bg) { return lum(bg) < 0.45; }

  /* ---------- utilitários de desenho ---------- */
  function line(c, x1, y1, x2, y2) { c.moveTo(x1, y1); c.lineTo(x2, y2); }
  var minW = 0;
  function stroke(c, color, w, dash) {
    c.strokeStyle = color; c.lineWidth = Math.max(w, minW);
    c.setLineDash(dash || []); c.stroke(); c.setLineDash([]);
  }
  function txt(c, s, x, y, size, color, weight, align, font) {
    c.font = (weight || '') + ' ' + size + 'px ' + (font || 'system-ui, "Segoe UI", Roboto, Arial, sans-serif');
    c.fillStyle = color; c.textAlign = align || 'left'; c.textBaseline = 'alphabetic';
    c.fillText(s, x, y);
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function hhmm(min) { return pad(Math.floor(min / 60)) + ':' + pad(min % 60); }

  function palette(bg, t) {
    var dk = isDark(bg);
    return {
      dk: dk,
      line: (t && t.lc) || (dk ? 'rgba(255,255,255,0.20)' : '#bccbe3'),
      strong: dk ? 'rgba(255,255,255,0.42)' : '#8aa0c4',
      margin: dk ? 'rgba(255,120,120,0.55)' : '#e59a9a',
      text: dk ? 'rgba(255,255,255,0.75)' : '#4a5568',
      soft: dk ? 'rgba(255,255,255,0.45)' : '#8a94a6',
      accent: (t && t.ac) || (dk ? '#7fb2ff' : '#2f6fdb'),
      lw: (t && t.lw) || 1
    };
  }

  /* registro da geometria dos campos, caixas e tabelas (usado pelos exemplos preenchidos) */
  var REC = null;
  function rec(o) { if (REC) REC.push(o); }

  /* ---------- modelos de página ---------- */
  var T = {};

  T.blank = function () {};

  T.lines = function (c, W, H, t, P) {
    var sp = t.sp || 30, top = t.top || 70;
    c.beginPath();
    for (var y = top; y < H - 20; y += sp) line(c, 0, y, W, y);
    stroke(c, P.line, P.lw);
    if (t.mg !== false) {
      c.beginPath(); line(c, 78, 0, 78, H); stroke(c, P.margin, 1.4);
    }
  };

  T.grid = function (c, W, H, t, P) {
    var sp = t.sp || 26;
    c.beginPath();
    for (var x = sp; x < W; x += sp) line(c, x, 0, x, H);
    for (var y = sp; y < H; y += sp) line(c, 0, y, W, y);
    stroke(c, P.line, P.lw * 0.9);
  };

  T.dots = function (c, W, H, t, P) {
    var sp = t.sp || 26, r = Math.max(1.35 * P.lw, minW * 0.8);
    c.fillStyle = P.strong;
    c.beginPath();
    for (var y = sp; y < H; y += sp)
      for (var x = sp; x < W; x += sp) { c.moveTo(x + r, y); c.arc(x, y, r, 0, 6.2832); }
    c.fill();
  };

  T.iso = function (c, W, H, t, P) {
    var sp = t.sp || 28, dy = sp * 0.866, r = Math.max(1.3 * P.lw, minW * 0.8);
    c.fillStyle = P.strong; c.beginPath();
    var row = 0;
    for (var y = sp; y < H; y += dy, row++)
      for (var x = sp + (row % 2 ? sp / 2 : 0); x < W; x += sp) { c.moveTo(x + r, y); c.arc(x, y, r, 0, 6.2832); }
    c.fill();
  };

  T.tech = function (c, W, H, t, P) { // papel técnico/milimetrado com legenda
    var sp = t.sp || 12;
    c.beginPath();
    var i = 0, x, y;
    for (x = 0; x < W; x += sp, i++) if (i % 5) line(c, x, 0, x, H);
    i = 0;
    for (y = 0; y < H; y += sp, i++) if (i % 5) line(c, 0, y, W, y);
    stroke(c, P.line, 0.6);
    c.beginPath(); i = 0;
    for (x = 0; x < W; x += sp, i++) if (i % 5 === 0) line(c, x, 0, x, H);
    i = 0;
    for (y = 0; y < H; y += sp, i++) if (i % 5 === 0) line(c, 0, y, W, y);
    stroke(c, P.strong, 0.9);
    if (t.legend !== false) {
      var lh = 90, m = 24;
      c.fillStyle = P.dk ? '#1e1e1e' : '#ffffff';
      c.fillRect(m, H - m - lh, W - 2 * m, lh);
      c.beginPath(); c.rect(m, H - m - lh, W - 2 * m, lh); stroke(c, P.text, 1.6);
      c.beginPath();
      line(c, m + (W - 2 * m) * 0.55, H - m - lh, m + (W - 2 * m) * 0.55, H - m);
      line(c, m + (W - 2 * m) * 0.8, H - m - lh, m + (W - 2 * m) * 0.8, H - m);
      line(c, m, H - m - lh / 2, W - m, H - m - lh / 2);
      stroke(c, P.text, 1);
      txt(c, 'DESCRIÇÃO / PEÇA', m + 8, H - m - lh + 16, 10, P.soft);
      txt(c, 'DATA', m + (W - 2 * m) * 0.55 + 8, H - m - lh + 16, 10, P.soft);
      txt(c, 'ESCALA', m + (W - 2 * m) * 0.8 + 8, H - m - lh + 16, 10, P.soft);
      txt(c, 'RESPONSÁVEL', m + 8, H - m - lh / 2 + 16, 10, P.soft);
      txt(c, 'DESENHO Nº', m + (W - 2 * m) * 0.55 + 8, H - m - lh / 2 + 16, 10, P.soft);
      txt(c, 'REV.', m + (W - 2 * m) * 0.8 + 8, H - m - lh / 2 + 16, 10, P.soft);
    }
  };

  T.cornell = function (c, W, H, t, P) {
    var sp = t.sp || 30, hh = 96, cue = Math.round(W * 0.27), sum = Math.round(H * 0.17);
    c.beginPath();
    for (var y = hh + sp; y < H - sum; y += sp) line(c, 0, y, W, y);
    stroke(c, P.line, P.lw);
    c.beginPath();
    line(c, 0, hh, W, hh); line(c, cue, hh, cue, H - sum); line(c, 0, H - sum, W, H - sum);
    stroke(c, P.strong, 1.8);
    txt(c, 'Tema / Assunto:', 24, 34, 13, P.soft, '600');
    txt(c, 'Data:', W - 190, 34, 13, P.soft, '600');
    txt(c, 'Palavras-chave', 16, hh + 22, 12, P.soft, '600');
    txt(c, 'Anotações', cue + 16, hh + 22, 12, P.soft, '600');
    txt(c, 'Resumo', 16, H - sum + 22, 12, P.soft, '600');
  };

  T.music = function (c, W, H, t, P) {
    var sp = t.sp || 11, gap = sp * 5, y = 70;
    c.beginPath();
    while (y + sp * 4 < H - 40) {
      for (var k = 0; k < 5; k++) line(c, 40, y + k * sp, W - 40, y + k * sp);
      line(c, 40, y, 40, y + sp * 4);
      y += sp * 4 + gap;
    }
    stroke(c, P.strong, 0.9);
  };

  T.calli = function (c, W, H, t, P) { // guia de caligrafia: 4 linhas
    var u = t.sp || 20, blk = u * 5 + u * 1.8, y0 = 70;
    for (var y = y0; y + blk < H - 20; y += blk) {
      var base = y + u * 3;
      c.beginPath();
      line(c, 0, base - u * 1.5, W, base - u * 1.5); // linha de ascendentes
      stroke(c, P.line, 0.8, [3, 4]);
      c.beginPath();
      line(c, 0, base - u, W, base - u); // altura do x
      stroke(c, P.line, 1);
      c.beginPath();
      line(c, 0, base, W, base); // linha de base
      stroke(c, P.strong, 1.4);
      c.beginPath();
      line(c, 0, base + u * 1.2, W, base + u * 1.2); // descendentes
      stroke(c, P.line, 0.8, [3, 4]);
    }
    if (t.slant !== false) {
      c.beginPath();
      for (var x = -H; x < W; x += u * 3) line(c, x, H, x + H * 0.364, 0); // inclinação 20°
      stroke(c, P.dk ? 'rgba(255,255,255,0.08)' : 'rgba(120,150,200,0.22)', 0.7);
    }
  };

  T.todo = function (c, W, H, t, P) {
    var sp = t.sp || 38, top = 90;
    txt(c, 'Lista de tarefas', 40, 54, 22, P.text, '700');
    c.beginPath();
    for (var y = top; y < H - 20; y += sp) {
      line(c, 40, y + sp, W - 40, y + sp);
    }
    stroke(c, P.line, P.lw);
    c.beginPath();
    for (var y2 = top; y2 + sp < H - 20; y2 += sp) c.rect(46, y2 + sp / 2 - 9, 18, 18);
    stroke(c, P.strong, 1.3);
  };

  T.meeting = function (c, W, H, t, P) {
    var m = 36, y = 28;
    txt(c, 'ATA DE REUNIÃO', m, y + 20, 22, P.text, '800');
    var fy = y + 44;
    c.beginPath();
    line(c, m, fy + 22, W * 0.62, fy + 22); line(c, W * 0.65, fy + 22, W - m, fy + 22);
    line(c, m, fy + 58, W * 0.62, fy + 58); line(c, W * 0.65, fy + 58, W - m, fy + 58);
    stroke(c, P.strong, 1);
    txt(c, 'Assunto', m, fy + 12, 10.5, P.soft, '600'); txt(c, 'Data / Hora', W * 0.65, fy + 12, 10.5, P.soft, '600');
    txt(c, 'Local', m, fy + 48, 10.5, P.soft, '600'); txt(c, 'Facilitador', W * 0.65, fy + 48, 10.5, P.soft, '600');
    var py = fy + 84;
    txt(c, 'PARTICIPANTES', m, py + 12, 11, P.accent, '700');
    c.beginPath(); c.rect(m, py + 20, W - 2 * m, 74); stroke(c, P.strong, 1);
    var ny = py + 112;
    txt(c, 'PAUTA / DISCUSSÃO', m, ny + 12, 11, P.accent, '700');
    var aH = Math.round(H * 0.24), nEnd = H - m - aH - 14;
    c.beginPath();
    for (var yy = ny + 48; yy < nEnd; yy += 30) line(c, m, yy, W - m, yy);
    stroke(c, P.line, P.lw);
    c.beginPath(); c.rect(m, ny + 20, W - 2 * m, nEnd - ny - 20); stroke(c, P.strong, 1);
    var ay = H - m - aH;
    txt(c, 'AÇÕES / RESPONSÁVEIS / PRAZO', m, ay + 4, 11, P.accent, '700');
    c.beginPath(); c.rect(m, ay + 12, W - 2 * m, aH - 12);
    line(c, m + (W - 2 * m) * 0.6, ay + 12, m + (W - 2 * m) * 0.6, H - m);
    line(c, m + (W - 2 * m) * 0.82, ay + 12, m + (W - 2 * m) * 0.82, H - m);
    for (var r = 1; r < 5; r++) line(c, m, ay + 12 + (aH - 12) * r / 5, W - m, ay + 12 + (aH - 12) * r / 5);
    stroke(c, P.strong, 1);
  };

  T.story = function (c, W, H, t, P) {
    var cols = W > H ? 3 : 2, rows = W > H ? 2 : 3, m = 30, gap = 22, th = 64;
    var cw = (W - 2 * m - gap * (cols - 1)) / cols, ch = (H - 2 * m - gap * (rows - 1)) / rows;
    for (var r = 0; r < rows; r++) for (var q = 0; q < cols; q++) {
      var x = m + q * (cw + gap), y = m + r * (ch + gap);
      c.beginPath(); c.rect(x, y, cw, ch - th); stroke(c, P.strong, 1.4);
      c.beginPath();
      for (var k = 1; k <= 2; k++) line(c, x, y + ch - th + k * (th / 3) + 4, x + cw, y + ch - th + k * (th / 3) + 4);
      stroke(c, P.line, 1);
    }
  };

  T.mind = function (c, W, H, t, P) {
    c.beginPath(); c.ellipse(W / 2, H / 2, Math.min(W, H) * 0.14, Math.min(W, H) * 0.09, 0, 0, 6.2832);
    stroke(c, P.strong, 1.4, [6, 5]);
    txt(c, 'Tema central', W / 2, H / 2 + 4, 13, P.soft, '600', 'center');
    c.beginPath(); T.dots(c, W, H, { sp: t.sp || 40 }, P);
  };

  T.planner = function (c, W, H, t, P, ex) { // semanal genérico (usa ex.date se houver)
    agWeek(c, W, H, t, P, ex || { date: null });
  };

  /* ---------- AGENDA ---------- */
  function startOfWeek(d) { // segunda
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var wd = (x.getDay() + 6) % 7;
    x.setDate(x.getDate() - wd);
    return x;
  }
  function weekNumber(d) {
    var x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    var dn = x.getUTCDay() || 7; x.setUTCDate(x.getUTCDate() + 4 - dn);
    var y0 = new Date(Date.UTC(x.getUTCFullYear(), 0, 1));
    return Math.ceil(((x - y0) / 86400000 + 1) / 7);
  }

  function agHeader(c, W, d, P, compact) {
    var m = 36;
    if (!d) { txt(c, 'AGENDA', m, 56, 28, P.text, '800'); return 88; }
    txt(c, String(d.getDate()), m, compact ? 62 : 74, compact ? 52 : 64, P.accent, '800');
    var nx = m + (d.getDate() > 9 ? (compact ? 76 : 92) : (compact ? 40 : 50)) + 12;
    txt(c, DIAS[d.getDay()].replace(/^./, function (s) { return s.toUpperCase(); }), nx, compact ? 34 : 40, 20, P.text, '700');
    txt(c, MESES[d.getMonth()] + ' de ' + d.getFullYear(), nx, compact ? 58 : 66, 15, P.soft, '500');
    txt(c, 'Semana ' + weekNumber(d), W - m, compact ? 34 : 40, 12, P.soft, '600', 'right');
    c.beginPath(); line(c, m, compact ? 82 : 98, W - m, compact ? 82 : 98); stroke(c, P.strong, 1.6);
    return compact ? 90 : 108;
  }

  /* geometria das linhas de hora (usada também para marcar lembretes) */
  function agGeom(W, H, t, ex) {
    var id = t.id, start = t.h0 != null ? t.h0 : 7, end = t.h1 != null ? t.h1 : 20, step = t.step || 60;
    start = Math.max(0, Math.min(23, start)); end = Math.max(start + 1, Math.min(24, end));
    var m = 36, y0 = 120, y1 = H - 44, x0 = m, x1 = W - m, tc = 64;
    var rows = Math.round((end - start) * 60 / step);
    var g = { start: start, end: end, step: step, rows: rows, m: m };
    if (id === 'ag-simples') { g.x0 = x0; g.x1 = x1; g.y0 = y0; g.y1 = y1; }
    else if (id === 'ag-foco') { y0 = 250; g.x0 = x0; g.x1 = Math.round(W * 0.64); g.y0 = y0; g.y1 = y1; }
    else if (id === 'ag-papel') { g.x0 = x0; g.x1 = Math.round(W * 0.68); g.y0 = 112; g.y1 = y1; tc = 54; }
    else if (id === 'ag-2col') {
      var half = Math.ceil(rows / 2);
      g.cols = 2; g.half = half; g.x0 = x0; g.x1 = x1; g.y0 = 150; g.y1 = y1;
    } else { g.x0 = x0; g.x1 = x1; g.y0 = y0; g.y1 = y1; }
    g.tc = tc;
    g.rowH = (g.y1 - g.y0) / (g.cols ? g.half : rows);
    return g;
  }

  function agRowRect(g, idx) {
    if (g.cols) {
      var colW = (g.x1 - g.x0 - 20) / 2;
      var c = idx >= g.half ? 1 : 0, r = idx - c * g.half;
      return { x: g.x0 + c * (colW + 20), y: g.y0 + r * g.rowH, w: colW, h: g.rowH };
    }
    return { x: g.x0, y: g.y0 + idx * g.rowH, w: g.x1 - g.x0, h: g.rowH };
  }

  function drawHourRows(c, g, P, labelBig) {
    var i, rr;
    c.beginPath();
    for (i = 0; i <= g.rows; i++) {
      if (g.cols) {
        if (i >= g.rows) break;
        rr = agRowRect(g, i);
        line(c, rr.x, rr.y + rr.h, rr.x + rr.w, rr.y + rr.h);
        if (i % (g.half) === 0) line(c, rr.x, rr.y, rr.x + rr.w, rr.y);
      } else {
        var y = g.y0 + i * g.rowH;
        var onHour = ((i * g.step) % 60) === 0;
        if (onHour) line(c, g.x0, y, g.x1, y);
      }
    }
    stroke(c, P.strong, 1.1);
    c.beginPath();
    for (i = 0; i < g.rows; i++) {
      rr = agRowRect(g, i);
      var onH = ((i * g.step) % 60) === 0;
      if (!onH || g.step < 60) { /* subdivisões */
        var yy = rr.y + rr.h;
        if (!g.cols || true) line(c, rr.x + g.tc * (g.cols ? 0.8 : 1), yy, rr.x + rr.w, yy);
      }
    }
    stroke(c, P.line, 0.9, [2, 3]);
    // etiquetas
    for (i = 0; i < g.rows; i++) {
      rr = agRowRect(g, i);
      var mins = g.start * 60 + i * g.step;
      var full = mins % 60 === 0;
      var lab = labelBig ? (full ? String(Math.floor(mins / 60)) : '') : hhmm(mins);
      if (lab) {
        if (labelBig) txt(c, lab, rr.x + g.tc - 12, rr.y + Math.min(rr.h - 6, 24), 20, P.text, '700', 'right');
        else txt(c, lab, rr.x + 4, rr.y + Math.min(rr.h - 5, 15), full ? 12 : 10.5, full ? P.text : P.soft, full ? '700' : '500');
      }
    }
    // separador da coluna de horas
    c.beginPath();
    if (g.cols) {
      for (var cc = 0; cc < 2; cc++) {
        var r0 = agRowRect(g, cc * g.half), cw = r0.w;
        line(c, r0.x + g.tc * 0.8, g.y0, r0.x + g.tc * 0.8, g.y1);
      }
    } else line(c, g.x0 + g.tc, g.y0, g.x0 + g.tc, g.y1);
    stroke(c, P.strong, 1);
  }

  function agHours(c, W, H, t, P, ex) {
    var d = ex && ex.date; agHeader(c, W, d, P);
    var g = agGeom(W, H, t, ex);
    drawHourRows(c, g, P, false);
  }

  function agSimples(c, W, H, t, P, ex) {
    var d = ex && ex.date; agHeader(c, W, d, P);
    var g = agGeom(W, H, t, ex);
    drawHourRows(c, g, P, false);
  }

  function agPapel(c, W, H, t, P, ex) {
    var d = ex && ex.date; agHeader(c, W, d, P, true);
    var g = agGeom(W, H, t, ex);
    drawHourRows(c, g, P, true);
    // coluna de notas à direita
    var nx = g.x1 + 24, nw = W - 36 - nx;
    txt(c, 'NOTAS', nx, 108, 12, P.accent, '800');
    c.beginPath();
    for (var y = 124; y < H - 44; y += 28) line(c, nx, y, nx + nw, y);
    stroke(c, P.line, 1);
    c.beginPath(); line(c, nx - 12, 96, nx - 12, H - 44); stroke(c, P.strong, 1.2);
  }

  function agDuas(c, W, H, t, P, ex) {
    var d = ex && ex.date; agHeader(c, W, d, P);
    var g = agGeom(W, H, t, ex);
    var colW = (g.x1 - g.x0 - 20) / 2;
    txt(c, 'MANHÃ', g.x0 + 4, 134, 12, P.accent, '800');
    txt(c, 'TARDE', g.x0 + colW + 24, 134, 12, P.accent, '800');
    drawHourRows(c, g, P, false);
  }

  function agFoco(c, W, H, t, P, ex) {
    var d = ex && ex.date; agHeader(c, W, d, P);
    var m = 36, y = 122;
    txt(c, 'PRIORIDADES DO DIA', m, y + 10, 12, P.accent, '800');
    for (var i = 0; i < 3; i++) {
      var yy = y + 24 + i * 38;
      c.beginPath(); c.arc(m + 12, yy + 14, 11, 0, 6.2832); stroke(c, P.strong, 1.3);
      txt(c, String(i + 1), m + 12, yy + 19, 13, P.text, '700', 'center');
      c.beginPath(); line(c, m + 32, yy + 26, W - m, yy + 26); stroke(c, P.line, 1);
    }
    var g = agGeom(W, H, t, ex);
    txt(c, 'AGENDA', g.x0, 240, 12, P.accent, '800');
    drawHourRows(c, g, P, false);
    var rx = g.x1 + 24, rw = W - m - rx;
    txt(c, 'TAREFAS', rx, 240, 12, P.accent, '800');
    var ty = 252, half = Math.round((H - 44 - ty) * 0.58);
    c.beginPath();
    for (var k = ty + 30; k < ty + half; k += 30) { line(c, rx + 26, k, rx + rw, k); c.rect(rx, k - 20, 18, 18); }
    stroke(c, P.line, 1);
    txt(c, 'NOTAS', rx, ty + half + 24, 12, P.accent, '800');
    c.beginPath();
    for (var n = ty + half + 56; n < H - 44; n += 28) line(c, rx, n, rx + rw, n);
    stroke(c, P.line, 1);
    c.beginPath(); line(c, rx - 12, 232, rx - 12, H - 44); stroke(c, P.strong, 1.2);
  }

  function agComp(c, W, H, t, P, ex) {
    var d = ex && ex.date; agHeader(c, W, d, P);
    var m = 36, y0 = 124, hh = 30, rows = 12, rh = Math.min(46, (H * 0.5 - y0) / rows);
    var cx = [m, m + 80, m + (W - 2 * m) * 0.68, W - m - 36, W - m];
    c.fillStyle = P.dk ? 'rgba(255,255,255,0.06)' : 'rgba(47,111,219,0.08)';
    c.fillRect(m, y0, W - 2 * m, hh);
    txt(c, 'HORA', cx[0] + 8, y0 + 20, 11, P.accent, '800');
    txt(c, 'COMPROMISSO', cx[1] + 8, y0 + 20, 11, P.accent, '800');
    txt(c, 'LOCAL', cx[2] + 8, y0 + 20, 11, P.accent, '800');
    txt(c, 'OK', cx[3] + 18, y0 + 20, 11, P.accent, '800', 'center');
    c.beginPath();
    for (var i = 0; i <= rows; i++) line(c, m, y0 + hh + i * rh, W - m, y0 + hh + i * rh);
    for (var k = 1; k < 4; k++) line(c, cx[k], y0, cx[k], y0 + hh + rows * rh);
    c.rect(m, y0, W - 2 * m, hh + rows * rh);
    stroke(c, P.strong, 1);
    var ny = y0 + hh + rows * rh + 34;
    txt(c, 'ANOTAÇÕES', m, ny, 12, P.accent, '800');
    c.beginPath();
    for (var y = ny + 22; y < H - 44; y += 30) line(c, m, y, W - m, y);
    stroke(c, P.line, 1);
  }

  function agWeek(c, W, H, t, P, ex) {
    var d = ex && ex.date ? ex.date : new Date();
    var mon = startOfWeek(d), m = 28, top = 96;
    txt(c, 'SEMANA ' + weekNumber(mon), m, 52, 26, P.accent, '800');
    var e = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6);
    txt(c, mon.getDate() + ' ' + MESES[mon.getMonth()].slice(0, 3) + ' – ' + e.getDate() + ' ' + MESES[e.getMonth()].slice(0, 3) + ' ' + e.getFullYear(), W - m, 52, 15, P.soft, '600', 'right');
    var land = W > H, cols = land ? 4 : 2, rows = land ? 2 : 4, gap = 12;
    var cw = (W - 2 * m - gap * (cols - 1)) / cols, ch = (H - top - m - gap * (rows - 1)) / rows;
    for (var i = 0; i < 8; i++) {
      var r = Math.floor(i / cols), q = i % cols, x = m + q * (cw + gap), y = top + r * (ch + gap);
      c.beginPath(); c.rect(x, y, cw, ch); stroke(c, P.strong, 1.2);
      c.fillStyle = P.dk ? 'rgba(255,255,255,0.05)' : 'rgba(47,111,219,0.07)'; c.fillRect(x, y, cw, 30);
      if (i < 7) {
        var dd = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i);
        txt(c, DIAS[dd.getDay()].split('-')[0].replace(/^./, function (s) { return s.toUpperCase(); }), x + 10, y + 21, 13, P.text, '700');
        txt(c, String(dd.getDate()), x + cw - 10, y + 21, 15, P.accent, '800', 'right');
      } else txt(c, 'Notas', x + 10, y + 21, 13, P.text, '700');
      c.beginPath();
      for (var yy = y + 58; yy < y + ch - 4; yy += 28) line(c, x + 8, yy, x + cw - 8, yy);
      stroke(c, P.line, 1);
    }
  }

  T['ag-hora'] = agHours;
  T['ag-simples'] = agSimples;
  T['ag-papel'] = agPapel;
  T['ag-2col'] = agDuas;
  T['ag-foco'] = agFoco;
  T['ag-comp'] = agComp;
  T['ag-semana'] = agWeek;


  /* ---------- modelos para empresa ---------- */
  function bHead(c, W, title, sub, P) {
    var m = 36;
    txt(c, title, m, 50, 22, P.text, '800');
    if (sub) txt(c, sub, m, 68, 11, P.soft, '500');
    c.beginPath(); line(c, m, 78, W - m, 78); stroke(c, P.accent, 2.2);
    return 78;
  }
  function bFields(c, W, y, labels, P) { // linhas de preenchimento em duas colunas
    var m = 36, cw = (W - 2 * m - 20) / 2, i, x, yy;
    for (i = 0; i < labels.length; i++) {
      x = m + (i % 2) * (cw + 20); yy = y + Math.floor(i / 2) * 34;
      txt(c, labels[i], x, yy + 12, 10, P.soft, '600');
      rec({ k: 'f', label: labels[i], x: x, y: yy + 28, w: cw });
      c.beginPath(); line(c, x, yy + 28, x + cw, yy + 28); stroke(c, P.strong, 0.9);
    }
    return y + Math.ceil(labels.length / 2) * 34 + 6;
  }
  function bBox(c, x, y, w, h, label, P, fill) {
    if (fill) { c.fillStyle = fill; c.fillRect(x, y, w, h); }
    rec({ k: 'b', x: x, y: y, w: w, h: h, label: label });
    c.beginPath(); c.rect(x, y, w, h); stroke(c, P.strong, 1);
    if (label) txt(c, label, x + 8, y + 16, 10.5, P.accent, '700');
  }
  function bTable(c, W, y0, y1, cols, heads, rowH, P) { // colunas por peso
    var m = 36, tw = W - 2 * m, sum = 0, i, x = m, xs = [m];
    cols.forEach(function (w) { sum += w; });
    cols.forEach(function (w) { x += tw * w / sum; xs.push(x); });
    rec({ k: 't', xs: xs, y0: y0, y1: y1, rowH: rowH, heads: heads });
    c.fillStyle = P.dk ? 'rgba(255,255,255,0.07)' : 'rgba(83,74,183,0.09)'; c.fillRect(m, y0, tw, 26);
    for (i = 0; i < heads.length; i++) txt(c, heads[i], xs[i] + 6, y0 + 17, 10, P.text, '700');
    c.beginPath();
    for (var y = y0 + 26; y <= y1 + 0.1; y += rowH) line(c, m, y, W - m, y);
    stroke(c, P.line, P.lw);
    c.beginPath(); c.rect(m, y0, tw, y1 - y0); line(c, m, y0 + 26, W - m, y0 + 26);
    for (i = 1; i < xs.length - 1; i++) line(c, xs[i], y0, xs[i], y1);
    stroke(c, P.strong, 1);
  }
  function bLines(c, W, y0, y1, sp, P) {
    var m = 36; c.beginPath();
    for (var y = y0 + sp; y < y1; y += sp) line(c, m, y, W - m, y);
    stroke(c, P.line, P.lw);
  }

  T.eightd = function (c, W, H, t, P) {
    var y = bHead(c, W, 'RELATÓRIO 8D', 'Solução estruturada de problemas', P);
    y = bFields(c, W, y + 8, ['Cliente / Área', 'Nº do relatório', 'Peça / Código', 'Data de abertura', 'Responsável', 'Quantidade afetada'], P);
    var steps = ['D1 · Equipe', 'D2 · Descrição do problema (5W2H)', 'D3 · Contenção imediata', 'D4 · Causa raiz', 'D5 · Ações corretivas', 'D6 · Implementação e validação', 'D7 · Prevenção de recorrência', 'D8 · Encerramento e reconhecimento'];
    var m = 36, gap = 8, avail = H - m - y - 6, bh = (avail - gap * 3) / 4, cw = (W - 2 * m - gap) / 2;
    steps.forEach(function (s, i) { bBox(c, m + (i % 2) * (cw + gap), y + Math.floor(i / 2) * (bh + gap), cw, bh, s, P); });
  };
  T.why5 = function (c, W, H, t, P) {
    var y = bHead(c, W, '5 PORQUÊS', 'Análise de causa raiz', P), m = 36;
    y = bFields(c, W, y + 8, ['Problema / Defeito', 'Data', 'Peça / Processo', 'Responsável'], P);
    bBox(c, m, y + 4, W - 2 * m, 70, 'PROBLEMA (o que aconteceu?)', P);
    var yy = y + 90, h = Math.min(78, (H - m - yy - 120) / 5 - 8);
    for (var i = 1; i <= 5; i++) { bBox(c, m + 30, yy, W - 2 * m - 30, h, i + 'º Por quê?', P); c.beginPath(); line(c, m + 14, yy + h, m + 14, yy + h + 8); stroke(c, P.accent, 1.4); yy += h + 8; }
    bBox(c, m, yy + 2, W - 2 * m, H - m - yy - 2, 'CAUSA RAIZ E AÇÃO', P);
  };
  T.fish = function (c, W, H, t, P) {
    var y = bHead(c, W, 'DIAGRAMA DE ISHIKAWA', 'Causa e efeito: 6M', P), m = 36, midY = (y + H - 40) / 2 + 10, hx = W - m - 130;
    c.beginPath(); line(c, m, midY, hx, midY); stroke(c, P.text, 2.2);
    bBox(c, hx, midY - 40, 130 - 0, 80, 'EFEITO', P);
    var names = ['Método', 'Máquina', 'Material', 'Mão de obra', 'Medição', 'Meio ambiente'];
    for (var i = 0; i < 6; i++) {
      var col = i % 3, top = i < 3, bx = m + 40 + col * ((hx - m - 70) / 3) + 70, by = top ? y + 40 : H - 70, ex = bx - 70 + 28;
      c.beginPath(); line(c, bx, by, bx - 36, midY); stroke(c, P.strong, 1.4);
      txt(c, names[i], bx - 24, by + (top ? -8 : 18), 12, P.accent, '700');
      c.beginPath(); for (var k = 1; k <= 3; k++) { var yy = by + (midY - by) * k / 4, xx = bx - 36 * k / 4 - 2; line(c, xx - 70, yy, xx, yy); } stroke(c, P.line, 0.9);
    }
  };
  T.action5w = function (c, W, H, t, P) {
    var y = bHead(c, W, 'PLANO DE AÇÃO 5W2H', null, P);
    y = bFields(c, W, y + 8, ['Projeto / Assunto', 'Data', 'Responsável geral', 'Revisão'], P);
    bTable(c, W, y + 4, H - 36, [0.7, 3, 1.6, 2.2, 1.4, 1.4, 1.4, 1.2], ['#', 'O quê (What)', 'Por quê (Why)', 'Como (How)', 'Quem (Who)', 'Onde (Where)', 'Quando (When)', 'Custo'], t.sp || 34, P);
  };
  T.checklist = function (c, W, H, t, P) {
    var y = bHead(c, W, 'CHECKLIST DE INSPEÇÃO', null, P);
    y = bFields(c, W, y + 8, ['Local / Linha', 'Data', 'Inspetor', 'Turno'], P);
    bTable(c, W, y + 4, H - 60, [0.7, 5, 0.9, 0.9, 0.9, 2.6], ['#', 'Item verificado', 'OK', 'NOK', 'N/A', 'Observação'], t.sp || 30, P);
    txt(c, 'Assinatura do inspetor: ____________________________', 36, H - 30, 11, P.soft);
  };
  T.rnc = function (c, W, H, t, P) {
    var y = bHead(c, W, 'RELATÓRIO DE NÃO CONFORMIDADE', 'RNC', P), m = 36;
    y = bFields(c, W, y + 8, ['Nº RNC', 'Data', 'Peça / Código', 'Lote / OP', 'Fornecedor / Área', 'Quantidade'], P);
    var avail = H - m - y - 6, h = (avail - 24) / 4, w = W - 2 * m;
    ['DESCRIÇÃO DA NÃO CONFORMIDADE', 'CONTENÇÃO / DISPOSIÇÃO (retrabalho · sucata · liberar sob concessão)', 'CAUSA RAIZ', 'AÇÃO CORRETIVA / PREVENTIVA · PRAZO · RESPONSÁVEL'].forEach(function (s, i) { bBox(c, m, y + 4 + i * (h + 8), w, h, s, P); });
  };
  T.measure = function (c, W, H, t, P) {
    var y = bHead(c, W, 'REGISTRO DE MEDIÇÕES', 'Controle dimensional', P);
    y = bFields(c, W, y + 8, ['Peça / Desenho', 'Instrumento / Nº', 'Data', 'Medidor'], P);
    bTable(c, W, y + 4, H - 36, [2.6, 1.1, 1.1, 1.1, 1.1, 1.1, 1.1, 1.1, 1.1, 1.1], ['Característica', 'Nominal', 'Tol. −', 'Tol. +', 'Med. 1', 'Med. 2', 'Med. 3', 'Med. 4', 'Med. 5', 'OK?'], t.sp || 28, P);
  };
  T.workorder = function (c, W, H, t, P) {
    var y = bHead(c, W, 'ORDEM DE SERVIÇO', null, P), m = 36;
    y = bFields(c, W, y + 8, ['Nº OS', 'Data', 'Solicitante', 'Setor / Equipamento', 'Prioridade', 'Prazo'], P);
    var w = W - 2 * m, h = (H - m - y - 30) / 4;
    ['DESCRIÇÃO DO SERVIÇO', 'MATERIAIS E PEÇAS UTILIZADOS', 'EXECUÇÃO (data · início · fim · executante)', 'VERIFICAÇÃO E APROVAÇÃO'].forEach(function (s, i) { bBox(c, m, y + 4 + i * (h + 8), w, h, s, P); });
  };
  T.attendance = function (c, W, H, t, P) {
    var y = bHead(c, W, 'LISTA DE PRESENÇA / TREINAMENTO', null, P);
    y = bFields(c, W, y + 8, ['Assunto / Treinamento', 'Data e horário', 'Instrutor', 'Carga horária'], P);
    bTable(c, W, y + 4, H - 36, [0.6, 3.6, 1.8, 1.6, 2.4], ['#', 'Nome', 'Matrícula', 'Setor', 'Assinatura'], t.sp || 32, P);
  };
  T.swot = function (c, W, H, t, P) {
    var y = bHead(c, W, 'ANÁLISE SWOT', null, P), m = 36, g = 8, w = (W - 2 * m - g) / 2, h = (H - m - y - 20 - g) / 2;
    ['FORÇAS (interno +)', 'FRAQUEZAS (interno −)', 'OPORTUNIDADES (externo +)', 'AMEAÇAS (externo −)'].forEach(function (s, i) { bBox(c, m + (i % 2) * (w + g), y + 12 + Math.floor(i / 2) * (h + g), w, h, s, P); });
  };
  T.eisen = function (c, W, H, t, P) {
    var y = bHead(c, W, 'MATRIZ DE PRIORIDADES', 'Urgente × Importante', P), m = 36, g = 8, w = (W - 2 * m - g) / 2, h = (H - m - y - 20 - g) / 2;
    ['FAZER AGORA · urgente e importante', 'AGENDAR · importante, não urgente', 'DELEGAR · urgente, não importante', 'ELIMINAR · nem urgente nem importante'].forEach(function (s, i) { bBox(c, m + (i % 2) * (w + g), y + 12 + Math.floor(i / 2) * (h + g), w, h, s, P); });
  };
  T.kanban = function (c, W, H, t, P) {
    var y = bHead(c, W, 'QUADRO KANBAN', null, P), m = 36, g = 8, n = 4, w = (W - 2 * m - g * (n - 1)) / n;
    ['A FAZER', 'EM ANDAMENTO', 'EM REVISÃO', 'CONCLUÍDO'].forEach(function (s, i) {
      var x = m + i * (w + g);
      bBox(c, x, y + 14, w, H - m - y - 14, null, P, P.dk ? 'rgba(255,255,255,0.03)' : 'rgba(83,74,183,0.04)');
      txt(c, s, x + w / 2, y + 36, 11, P.accent, '800', 'center');
      c.beginPath(); line(c, x, y + 46, x + w, y + 46); stroke(c, P.strong, 1);
    });
  };
  T.pdca = function (c, W, H, t, P) {
    var y = bHead(c, W, 'CICLO PDCA', 'Planejar · Fazer · Checar · Agir', P), m = 36, g = 8, w = (W - 2 * m - g) / 2, h = (H - m - y - 20 - g) / 2;
    ['P · PLANEJAR (objetivo, meta, plano)', 'D · FAZER (execução)', 'A · AGIR (padronizar, corrigir)', 'C · CHECAR (resultados vs meta)'].forEach(function (s, i) { bBox(c, m + (i % 2) * (w + g), y + 12 + Math.floor(i / 2) * (h + g), w, h, s, P); });
  };
  T.project = function (c, W, H, t, P) {
    var y = bHead(c, W, 'RESUMO DE PROJETO', 'One page', P), m = 36, w = W - 2 * m;
    y = bFields(c, W, y + 8, ['Projeto', 'Gerente / Responsável', 'Início', 'Entrega prevista'], P);
    bBox(c, m, y + 4, w, 70, 'OBJETIVO E ESCOPO', P);
    var y2 = y + 82, h = (H - m - y2 - 16) / 3;
    bBox(c, m, y2, w, h * 0.9, 'MARCOS E CRONOGRAMA', P);
    bBox(c, m, y2 + h * 0.9 + 8, w, h * 1.05, 'RISCOS E PONTOS DE ATENÇÃO', P);
    bBox(c, m, y2 + h * 1.95 + 16, w, H - m - (y2 + h * 1.95 + 16), 'PRÓXIMOS PASSOS', P);
  };
  T.visit = function (c, W, H, t, P) {
    var y = bHead(c, W, 'RELATÓRIO DE VISITA / AUDITORIA', null, P), m = 36, w = W - 2 * m;
    y = bFields(c, W, y + 8, ['Local / Cliente', 'Data', 'Auditor / Visitante', 'Acompanhante'], P);
    bTable(c, W, y + 4, y + 4 + 26 + 8 * 30, [0.6, 4, 1, 1, 3], ['#', 'Requisito / Ponto avaliado', 'Conf.', 'Não conf.', 'Evidência'], 30, P);
    var yy = y + 4 + 26 + 8 * 30 + 12;
    bBox(c, m, yy, w, H - m - yy, 'OBSERVAÇÕES E PRÓXIMAS AÇÕES', P);
  };
  T.flow = function (c, W, H, t, P) {
    var y = bHead(c, W, 'FLUXOGRAMA', 'Quadro com pontos guia', P), sp = t.sp || 24, m = 36;
    c.fillStyle = P.line; 
    for (var x = m; x <= W - m; x += sp) for (var yy = y + 20; yy <= H - m; yy += sp) c.fillRect(x - 0.8, yy - 0.8, 1.6, 1.6);
  };

  /* ===== Lote F: modelos novos (qualidade, projetos, estudo, desenho, pessoal) ===== */
  function bLines(c, W, y0, y1, sp, P, x0, x1) {
    rec({ k: 'l', y0: y0, y1: y1, sp: sp, x0: x0 == null ? 36 : x0, x1: x1 == null ? W - 36 : x1 });
    c.beginPath(); for (var y = y0; y < y1; y += sp) line(c, x0 == null ? 36 : x0, y, x1 == null ? W - 36 : x1, y); stroke(c, P.line, P.lw);
  }
  T.pfmea = function (c, W, H, t, P) {
    var y = bHead(c, W, 'FMEA DE PROCESSO', 'Severidade x Ocorrência x Detecção = RPN', P);
    y = bFields(c, W, y + 8, ['Processo / Peça', 'Data', 'Equipe', 'Revisão'], P);
    bTable(c, W, y + 6, H - 36, [1.3, 1.5, 1.4, 0.45, 1.4, 0.45, 1.3, 0.45, 0.6, 1.4, 0.9], ['Etapa', 'Modo de falha', 'Efeito', 'S', 'Causa', 'O', 'Controle atual', 'D', 'RPN', 'Ação recomendada', 'Resp./Prazo'], t.sp || 34, P);
  };
  T.xr = function (c, W, H, t, P) {
    var y = bHead(c, W, 'CARTA DE CONTROLE X-R', 'Média e amplitude por subgrupo', P), m = 36;
    y = bFields(c, W, y + 8, ['Característica', 'Especificação (LIE / LSE)', 'Processo / Máquina', 'Responsável'], P);
    var half = (H - 40 - y) / 2 - 12, i;
    [['X̄ (médias)', y + 4], ['R (amplitudes)', y + 4 + half + 24]].forEach(function (q) {
      var top = q[1], bx = m + 28, bw = W - 2 * m - 28;
      txt(c, q[0], m, top + 10, 11, P.accent, '700');
      c.beginPath(); c.rect(bx, top + 16, bw, half - 16); stroke(c, P.strong, 1);
      c.beginPath(); for (i = 1; i < 6; i++) line(c, bx, top + 16 + (half - 16) * i / 6, bx + bw, top + 16 + (half - 16) * i / 6);
      for (i = 1; i < 25; i++) line(c, bx + bw * i / 25, top + 16, bx + bw * i / 25, top + half);
      stroke(c, P.line, 0.7);
      c.beginPath(); line(c, bx, top + 16 + (half - 16) / 2, bx + bw, top + 16 + (half - 16) / 2); stroke(c, P.accent, 1.4, [8, 5]);
      txt(c, 'LSC', m, top + 28, 9, P.soft, '600'); txt(c, 'LM', m + 3, top + 16 + (half - 16) / 2 + 3, 9, P.soft, '600'); txt(c, 'LIC', m, top + half - 2, 9, P.soft, '600');
    });
  };
  T.checksheet = function (c, W, H, t, P) {
    var y = bHead(c, W, 'FOLHA DE VERIFICAÇÃO E PARETO', 'Conte as ocorrências por tipo de defeito', P), m = 36;
    y = bFields(c, W, y + 8, ['Produto / Processo', 'Período', 'Turno', 'Responsável'], P);
    var h2 = Math.round((H - 40 - y) * 0.5);
    bTable(c, W, y + 6, y + h2, [2.6, 3.6, 0.8, 0.8, 0.9], ['Defeito', 'Contagem (marcas)', 'Total', '%', '% acum.'], t.sp || 28, P);
    var by = y + h2 + 18, bh = H - 40 - by;
    c.beginPath(); c.rect(m, by, W - 2 * m, bh); stroke(c, P.strong, 1);
    c.beginPath(); for (var i = 1; i < 10; i++) line(c, m, by + bh * i / 10, W - m, by + bh * i / 10); stroke(c, P.line, 0.7);
    c.beginPath(); line(c, m, by + bh * 0.2, W - m, by + bh * 0.2); stroke(c, P.accent, 1.2, [6, 5]); txt(c, '80%', W - m - 28, by + bh * 0.2 - 3, 9, P.soft, '600');
    txt(c, 'GRÁFICO DE PARETO', m + 8, by + 14, 10, P.accent, '700');
  };
  T.a3 = function (c, W, H, t, P) {
    var y = bHead(c, W, 'RELATÓRIO A3', 'Solução de problemas em uma folha', P), m = 36, cw = (W - 2 * m - 12) / 2, gh = (H - 40 - y - 20) / 3;
    bFields(c, W, y + 6, [], P);
    var L = ['1. Contexto / Problema', '2. Situação atual', '3. Meta', '4. Análise de causa raiz', '5. Contramedidas', '6. Plano de ação (quem / quando)', '7. Verificação de resultados', '8. Padronização e lições'];
    var top = y + 12;
    for (var i = 0; i < 8; i++) {
      var col = i < 4 ? 0 : 1, row = i % 4, hh = (H - 40 - top - 3 * 8) / 4;
      bBox(c, m + col * (cw + 12), top + row * (hh + 8), cw, hh, L[i], P);
    }
  };
  T.sipoc = function (c, W, H, t, P) {
    var y = bHead(c, W, 'SIPOC', 'Fornecedor · Entrada · Processo · Saída · Cliente', P), m = 36, names = ['S  Fornecedores', 'I  Entradas', 'P  Processo', 'O  Saídas', 'C  Clientes'], gap = 6, cw = (W - 2 * m - gap * 4) / 5;
    for (var i = 0; i < 5; i++) {
      var x = m + i * (cw + gap);
      c.fillStyle = P.dk ? 'rgba(255,255,255,0.07)' : 'rgba(83,74,183,0.12)'; c.fillRect(x, y + 14, cw, 30);
      txt(c, names[i], x + 8, y + 34, 12, P.accent, '800'); bBox(c, x, y + 14, cw, H - 40 - y - 14, null, P);
      bLines(c, W, y + 76, H - 50, 34, P, x + 6, x + cw - 6);
    }
    for (var k = 0; k < 4; k++) { var ax = m + (k + 1) * (cw + gap) - gap / 2; c.beginPath(); line(c, ax - 4, y + 29, ax + 4, y + 29); stroke(c, P.accent, 1.6); }
  };
  T.shift = function (c, W, H, t, P) {
    var y = bHead(c, W, 'PASSAGEM DE TURNO', 'Registro entre turnos', P);
    y = bFields(c, W, y + 8, ['Linha / Área', 'Data', 'Turno que sai', 'Turno que entra'], P);
    var m = 36, hh = (H - 40 - y) / 4 - 8, L = ['Produção e metas do turno', 'Qualidade: refugos, retrabalhos, bloqueios', 'Máquinas: paradas e manutenção', 'Pendências e recados para o próximo turno'];
    for (var i = 0; i < 4; i++) { bBox(c, m, y + 4 + i * (hh + 8), W - 2 * m, hh, L[i], P); bLines(c, W, y + 4 + i * (hh + 8) + 40, y + 4 + i * (hh + 8) + hh - 2, 28, P, m + 8, W - m - 8); }
  };
  T.gantt = function (c, W, H, t, P) {
    var y = bHead(c, W, 'CRONOGRAMA (GANTT)', 'Tarefas à esquerda, calendário à direita', P), m = 36, nw = Math.round((W - 2 * m) * 0.3), cols = 16, cw = (W - 2 * m - nw) / cols, rh = t.sp || 30, i;
    y = bFields(c, W, y + 8, ['Projeto', 'Responsável'], P);
    c.fillStyle = P.dk ? 'rgba(255,255,255,0.07)' : 'rgba(83,74,183,0.09)'; c.fillRect(m, y + 4, W - 2 * m, 28);
    txt(c, 'Tarefa', m + 6, y + 22, 10, P.text, '700'); txt(c, 'Semana / mês', m + nw + 6, y + 22, 10, P.text, '700');
    c.beginPath(); for (var yy = y + 32; yy <= H - 36; yy += rh) line(c, m, yy, W - m, yy); stroke(c, P.line, P.lw);
    c.beginPath(); for (i = 0; i <= cols; i++) line(c, m + nw + i * cw, y + 4, m + nw + i * cw, H - 36); line(c, m, y + 4, m, H - 36); line(c, W - m, y + 4, W - m, H - 36); stroke(c, P.line, 0.8);
    c.beginPath(); line(c, m + nw, y + 4, m + nw, H - 36); stroke(c, P.strong, 1.4);
  };
  T.oneone = function (c, W, H, t, P) {
    var y = bHead(c, W, 'REUNIÃO 1:1', 'Conversa individual com ações', P), m = 36;
    y = bFields(c, W, y + 8, ['Com', 'Data'], P);
    var hh = (H - 40 - y - 16) / 4;
    bBox(c, m, y + 4, W - 2 * m, hh * 0.8, 'Como estão as coisas? (pessoal e trabalho)', P);
    bBox(c, m, y + 4 + hh * 0.8 + 8, W - 2 * m, hh * 1.2, 'Assuntos e decisões', P);
    var ty = y + 4 + hh * 2 + 16; bTable(c, W, ty, H - 36, [4, 1.4, 1.2, 0.7], ['Ação', 'Responsável', 'Prazo', 'OK'], 30, P);
  };
  T.pcanvas = function (c, W, H, t, P) {
    var y = bHead(c, W, 'CANVAS DE PROJETO', 'Por quê, o quê, quem, como, quando, quanto', P), m = 36, g = 8, cw = (W - 2 * m - 2 * g) / 3, top = y + 12, hh = (H - 40 - top - 3 * g) / 4;
    var L = ['Por quê (justificativa)', 'Objetivo e resultado esperado', 'Escopo (dentro / fora)', 'Entregas', 'Partes interessadas', 'Premissas', 'Restrições', 'Riscos', 'Cronograma e marcos', 'Equipe e responsabilidades', 'Custos e recursos', 'Critérios de sucesso'];
    for (var i = 0; i < 12; i++) bBox(c, m + (i % 3) * (cw + g), top + Math.floor(i / 3) * (hh + g), cw, hh, L[i], P);
  };
  T.timeline = function (c, W, H, t, P) {
    var y = bHead(c, W, 'LINHA DO TEMPO', 'Marcos em ordem cronológica', P), m = 36, mid = (y + H - 40) / 2 + 20;
    c.beginPath(); line(c, m, mid, W - m, mid); stroke(c, P.text, 2.4);
    for (var i = 0; i < 6; i++) {
      var x = m + 50 + i * ((W - 2 * m - 100) / 5), up = i % 2 === 0;
      c.beginPath(); c.arc(x, mid, 6, 0, 6.2832); c.fillStyle = P.accent; c.fill();
      c.beginPath(); line(c, x, mid + (up ? -6 : 6), x, mid + (up ? -70 : 70)); stroke(c, P.strong, 1.2);
      bBox(c, x - 56, up ? mid - 170 : mid + 70, 112, 100, null, P); txt(c, 'Data', x - 48, (up ? mid - 170 : mid + 70) + 14, 9.5, P.soft, '600');
    }
  };
  T.cols2 = function (c, W, H, t, P) {
    var sp = t.sp || 28, top = 70, m = 30, mid = W / 2;
    c.beginPath(); for (var y = top; y < H - 20; y += sp) { line(c, m, y, mid - 12, y); line(c, mid + 12, y, W - m, y); } stroke(c, P.line, P.lw);
    c.beginPath(); line(c, mid, 40, mid, H - 24); stroke(c, P.strong, 1.2);
  };
  T.reading = function (c, W, H, t, P) {
    var y = bHead(c, W, 'FICHAMENTO DE LEITURA', 'Livro, artigo ou texto', P), m = 36;
    y = bFields(c, W, y + 8, ['Título', 'Autor', 'Fonte / Ano', 'Páginas lidas'], P);
    var hh = (H - 40 - y) / 4 - 8, L = ['Ideia central', 'Trechos e citações (com página)', 'Minhas observações e dúvidas', 'Como aplicar / conexões'];
    for (var i = 0; i < 4; i++) { bBox(c, m, y + 4 + i * (hh + 8), W - 2 * m, hh, L[i], P); bLines(c, W, y + 4 + i * (hh + 8) + 42, y + 4 + i * (hh + 8) + hh - 2, 26, P, m + 8, W - m - 8); }
  };
  T.xy = function (c, W, H, t, P) {
    var sp = t.sp || 20, cx = Math.round(W / 2 / sp) * sp, cy = Math.round(H / 2 / sp) * sp, x, y;
    c.beginPath(); for (x = cx % sp; x < W; x += sp) line(c, x, 0, x, H); for (y = cy % sp; y < H; y += sp) line(c, 0, y, W, y); stroke(c, P.line, 0.8);
    c.beginPath(); for (x = cx % (sp * 5); x < W; x += sp * 5) line(c, x, 0, x, H); for (y = cy % (sp * 5); y < H; y += sp * 5) line(c, 0, y, W, y); stroke(c, P.strong, 0.9);
    c.beginPath(); line(c, 0, cy, W, cy); line(c, cx, 0, cx, H); stroke(c, P.text, 1.8);
    txt(c, 'x', W - 18, cy - 8, 14, P.text, '700'); txt(c, 'y', cx + 8, 18, 14, P.text, '700');
  };
  T.hex = function (c, W, H, t, P) {
    var s = (t.sp || 24), hh = s * 0.866, row = 0;
    c.beginPath();
    for (var y = s; y < H + s; y += hh * 1.5, row++) for (var x = (row % 2 ? hh : 0); x < W + s; x += hh * 2) {
      for (var k = 0; k < 6; k++) { var a = Math.PI / 6 + k * Math.PI / 3, px = x + s * Math.cos(a) * 0.999, py = y + s * Math.sin(a); if (k) c.lineTo(px, py); else c.moveTo(px, py); }
      c.closePath();
    }
    stroke(c, P.line, 0.9);
  };
  T.views3 = function (c, W, H, t, P) {
    var y = bHead(c, W, 'DESENHO TÉCNICO: 3 VISTAS', 'Vista frontal, lateral e superior (1º diedro)', P), m = 36, sp = 12, i, x, yy;
    var top = y + 14, bottom = H - 130, mid = top + (bottom - top) / 2 + 6;
    c.beginPath(); for (x = m; x <= W - m; x += sp) line(c, x, top, x, bottom); for (yy = top; yy <= bottom; yy += sp) line(c, m, yy, W - m, yy); stroke(c, P.line, 0.5);
    c.beginPath(); line(c, m, mid, W - m, mid); line(c, W / 2, top, W / 2, bottom); stroke(c, P.strong, 1.1, [10, 5]);
    txt(c, 'FRONTAL', m + 6, top + 14, 10, P.accent, '700'); txt(c, 'LATERAL', W / 2 + 6, top + 14, 10, P.accent, '700'); txt(c, 'SUPERIOR', m + 6, mid + 14, 10, P.accent, '700');
    c.beginPath(); c.rect(m, top, W - 2 * m, bottom - top); stroke(c, P.text, 1.6);
    var lh = 90; c.beginPath(); c.rect(m, H - 36 - lh, W - 2 * m, lh); line(c, m + (W - 2 * m) * 0.55, H - 36 - lh, m + (W - 2 * m) * 0.55, H - 36); line(c, m, H - 36 - lh / 2, W - m, H - 36 - lh / 2); stroke(c, P.text, 1.2);
    ['PEÇA', 'DESENHO Nº', 'MATERIAL', 'ESCALA / DATA / REV.'].forEach(function (s, k) { txt(c, s, m + 8 + (k % 2) * (W - 2 * m) * 0.55, H - 36 - lh + 14 + Math.floor(k / 2) * (lh / 2), 9, P.soft, '600'); });
  };
  T.dayplan = function (c, W, H, t, P) {
    var y = bHead(c, W, 'PLANNER DO DIA', 'Prioridades, horários e anotações', P), m = 36, lw = (W - 2 * m) * 0.58;
    y = bFields(c, W, y + 8, ['Data', 'Foco do dia'], P);
    bBox(c, m, y + 4, lw, 120, 'TOP 3 PRIORIDADES', P); for (var i = 0; i < 3; i++) { c.beginPath(); c.rect(m + 10, y + 30 + i * 30, 14, 14); stroke(c, P.strong, 1.1); bLines(c, W, y + 44 + i * 30, y + 45 + i * 30, 30, P, m + 32, m + lw - 10); }
    bBox(c, m + lw + 10, y + 4, W - 2 * m - lw - 10, 120, 'NÃO ESQUECER', P);
    var t0 = y + 138; txt(c, 'HORÁRIOS', m, t0 + 4, 10.5, P.accent, '700');
    var n = Math.floor((H - 40 - t0 - 14) / 30);
    for (i = 0; i < n; i++) { var yy = t0 + 14 + i * 30; txt(c, (6 + i < 10 ? '0' : '') + (6 + i) + ':00', m, yy + 20, 10, P.soft, '600'); c.beginPath(); line(c, m + 44, yy + 24, W - m, yy + 24); stroke(c, P.line, P.lw); }
  };
  T.habit = function (c, W, H, t, P) {
    var y = bHead(c, W, 'CONTROLE DE HÁBITOS', 'Marque cada dia do mês', P), m = 36, nw = 150, cw = (W - 2 * m - nw) / 31, rh = t.sp || 30, i;
    y = bFields(c, W, y + 8, ['Mês / Ano'], P);
    for (i = 1; i <= 31; i++) txt(c, String(i), m + nw + (i - 0.5) * cw, y + 18, 8.5, P.soft, '600', 'center');
    c.beginPath(); for (var yy = y + 26; yy <= H - 40; yy += rh) line(c, m, yy, W - m, yy); stroke(c, P.line, P.lw);
    c.beginPath(); for (i = 0; i <= 31; i++) line(c, m + nw + i * cw, y + 26, m + nw + i * cw, yy - rh + 0); line(c, m + nw, y + 26, m + nw, H - 40); stroke(c, P.line, 0.6);
    txt(c, 'Hábito', m + 4, y + 18, 10, P.text, '700');
  };
  T.budget = function (c, W, H, t, P) {
    var y = bHead(c, W, 'ORÇAMENTO MENSAL', 'Previsto x realizado', P);
    y = bFields(c, W, y + 8, ['Mês / Ano', 'Renda do mês'], P);
    bTable(c, W, y + 6, H - 110, [3, 1.3, 1.3, 1.3], ['Categoria', 'Previsto', 'Realizado', 'Diferença'], t.sp || 30, P);
    bBox(c, 36, H - 98, W - 72, 62, 'RESUMO (receitas - despesas = saldo)', P);
  };
  T.shop = function (c, W, H, t, P) {
    var y = bHead(c, W, 'LISTA DE COMPRAS', 'Marque ao colocar no carrinho', P), m = 36, mid = W / 2 + 4, sp = t.sp || 32;
    for (var col = 0; col < 2; col++) for (var yy = y + 26; yy < H - 40; yy += sp) {
      var x = col ? mid : m; c.beginPath(); c.rect(x, yy - 14, 14, 14); stroke(c, P.strong, 1.1);
      c.beginPath(); line(c, x + 24, yy, x + (mid - m) - 14, yy); stroke(c, P.line, P.lw);
    }
  };

  var LIST = [
    { id: 'blank', n: 'Em branco', g: 'Páginas', opts: [] },
    { id: 'lines', n: 'Pautado', g: 'Páginas', opts: ['sp', 'mg'], sp: [24, 28, 30, 34, 40], dsp: 30 },
    { id: 'grid', n: 'Quadriculado', g: 'Páginas', opts: ['sp'], sp: [14, 20, 26, 32, 40], dsp: 26 },
    { id: 'dots', n: 'Pontilhado', g: 'Páginas', opts: ['sp'], sp: [20, 26, 32, 40], dsp: 26 },
    { id: 'iso', n: 'Isométrico', g: 'Páginas', opts: ['sp'], sp: [22, 28, 36], dsp: 28 },
    { id: 'tech', n: 'Técnico (milimetrado + legenda)', g: 'Páginas', opts: ['sp'], sp: [8, 10, 12, 16], dsp: 12 },
    { id: 'cornell', n: 'Cornell', g: 'Estudo e trabalho', opts: ['sp'], sp: [26, 30, 34], dsp: 30 },
    { id: 'meeting', n: 'Ata de reunião', g: 'Estudo e trabalho', opts: [] },
    { id: 'todo', n: 'Lista de tarefas', g: 'Estudo e trabalho', opts: ['sp'], sp: [32, 38, 46], dsp: 38 },
    { id: 'mind', n: 'Mapa mental', g: 'Estudo e trabalho', opts: ['sp'], sp: [32, 40, 56], dsp: 40 },
    { id: 'story', n: 'Storyboard', g: 'Estudo e trabalho', opts: [] },
    { id: 'planner', n: 'Planner semanal', g: 'Estudo e trabalho', opts: [] },
    { id: 'eightd', n: 'Relatório 8D', g: 'Empresa', opts: [] },
    { id: 'why5', n: '5 Porquês', g: 'Empresa', opts: [] },
    { id: 'fish', n: 'Ishikawa (6M)', g: 'Empresa', opts: [] },
    { id: 'action5w', n: 'Plano de ação 5W2H', g: 'Empresa', opts: ['sp'], sp: [28, 34, 42], dsp: 34 },
    { id: 'rnc', n: 'Não conformidade (RNC)', g: 'Empresa', opts: [] },
    { id: 'checklist', n: 'Checklist de inspeção', g: 'Empresa', opts: ['sp'], sp: [26, 30, 36], dsp: 30 },
    { id: 'measure', n: 'Registro de medições', g: 'Empresa', opts: ['sp'], sp: [24, 28, 34], dsp: 28 },
    { id: 'visit', n: 'Relatório de auditoria', g: 'Empresa', opts: [] },
    { id: 'workorder', n: 'Ordem de serviço', g: 'Empresa', opts: [] },
    { id: 'attendance', n: 'Lista de presença', g: 'Empresa', opts: ['sp'], sp: [28, 32, 38], dsp: 32 },
    { id: 'project', n: 'Resumo de projeto', g: 'Empresa', opts: [] },
    { id: 'pdca', n: 'Ciclo PDCA', g: 'Empresa', opts: [] },
    { id: 'swot', n: 'Análise SWOT', g: 'Empresa', opts: [] },
    { id: 'eisen', n: 'Matriz de prioridades', g: 'Empresa', opts: [] },
    { id: 'kanban', n: 'Quadro Kanban', g: 'Empresa', opts: [] },
    { id: 'flow', n: 'Fluxograma (pontos)', g: 'Empresa', opts: ['sp'], sp: [20, 24, 30], dsp: 24 },
    { id: 'pfmea', n: 'FMEA de processo', g: 'Qualidade', opts: ['sp'], sp: [28, 34, 42], dsp: 34 },
    { id: 'xr', n: 'Carta de controle X-R', g: 'Qualidade', opts: [] },
    { id: 'checksheet', n: 'Folha de verificação + Pareto', g: 'Qualidade', opts: ['sp'], sp: [24, 28, 34], dsp: 28 },
    { id: 'a3', n: 'Relatório A3', g: 'Qualidade', opts: [] },
    { id: 'sipoc', n: 'SIPOC', g: 'Qualidade', opts: [] },
    { id: 'shift', n: 'Passagem de turno', g: 'Qualidade', opts: [] },
    { id: 'gantt', n: 'Cronograma (Gantt)', g: 'Projetos', opts: ['sp'], sp: [26, 30, 36], dsp: 30 },
    { id: 'oneone', n: 'Reunião 1:1 com ações', g: 'Projetos', opts: [] },
    { id: 'pcanvas', n: 'Canvas de projeto', g: 'Projetos', opts: [] },
    { id: 'timeline', n: 'Linha do tempo', g: 'Projetos', opts: [] },
    { id: 'cols2', n: 'Pautado em 2 colunas', g: 'Estudo', opts: ['sp'], sp: [24, 28, 32], dsp: 28 },
    { id: 'reading', n: 'Fichamento de leitura', g: 'Estudo', opts: [] },
    { id: 'xy', n: 'Gráfico X-Y (eixos)', g: 'Estudo', opts: ['sp'], sp: [16, 20, 26], dsp: 20 },
    { id: 'hex', n: 'Hexagonal (química)', g: 'Estudo', opts: ['sp'], sp: [20, 24, 30], dsp: 24 },
    { id: 'views3', n: 'Desenho técnico: 3 vistas', g: 'Desenho técnico', opts: [] },
    { id: 'dayplan', n: 'Planner do dia (top 3)', g: 'Pessoal', opts: [] },
    { id: 'habit', n: 'Controle de hábitos', g: 'Pessoal', opts: ['sp'], sp: [26, 30, 36], dsp: 30 },
    { id: 'budget', n: 'Orçamento mensal', g: 'Pessoal', opts: ['sp'], sp: [26, 30, 36], dsp: 30 },
    { id: 'shop', n: 'Lista de compras', g: 'Pessoal', opts: ['sp'], sp: [28, 32, 38], dsp: 32 },
    { id: 'calli', n: 'Caligrafia (4 linhas)', g: 'Artes', opts: ['sp'], sp: [14, 18, 20, 26], dsp: 20 },
    { id: 'music', n: 'Pauta musical', g: 'Artes', opts: ['sp'], sp: [9, 11, 13], dsp: 11 }
  ];
  var AGENDA = [
    { id: 'ag-hora', n: 'Diária por horário', d: 'Horas à esquerda e espaço livre ao lado' },
    { id: 'ag-simples', n: 'Diária simples', d: 'Linhas por horário, largura total' },
    { id: 'ag-papel', n: 'Agenda de papel', d: 'Horas grandes, linhas pontilhadas e coluna de notas' },
    { id: 'ag-2col', n: 'Manhã e tarde (2 colunas)', d: 'O dia dividido em duas colunas' },
    { id: 'ag-foco', n: 'Foco do dia', d: 'Prioridades, horários, tarefas e notas' },
    { id: 'ag-comp', n: 'Compromissos (tabela)', d: 'Tabela hora / compromisso / local + notas' },
    { id: 'ag-semana', n: 'Visão semanal', d: 'Os 7 dias da semana + notas' }
  ];

  function drawTemplate(ctx, W, H, tpl, bg, ex, mw) {
    tpl = tpl || { id: 'blank' };
    minW = mw || 0;
    var fn = T[tpl.id];
    if (!fn && !tpl.fr) return;
    var P = palette(bg, tpl);
    ctx.save();
    ctx.lineJoin = 'miter';
    var m = Math.max(6, tpl.frm || 14), lw = Math.max(0.6, tpl.frw || 1.2);
    try {
      if (fn) { ctx.save(); if (tpl.fr) { ctx.beginPath(); ctx.rect(m, m, W - 2 * m, H - 2 * m); ctx.clip(); } fn(ctx, W, H, tpl, P, ex); ctx.restore(); }
    } finally { minW = 0; }
    if (tpl.fr) { /* moldura fina ao redor da página */
      ctx.beginPath(); ctx.rect(m, m, W - 2 * m, H - 2 * m);
      ctx.strokeStyle = tpl.frc || (P.dk ? 'rgba(255,255,255,0.55)' : '#4a5568'); ctx.lineWidth = lw; ctx.stroke();
    }
    ctx.restore();
  }

  /* marcadores dos lembretes (sinos) sobre as linhas da agenda */
  function drawReminderMarks(ctx, W, H, tpl, bg, ex) {
    if (!ex || !ex.reminders || !ex.reminders.length) return;
    if (!tpl || String(tpl.id).indexOf('ag-') !== 0 || tpl.id === 'ag-semana' || tpl.id === 'ag-comp') return;
    var g = agGeom(W, H, tpl, ex), P = palette(bg, tpl);
    ex.reminders.forEach(function (r) {
      var mins = r.h * 60 + r.mi - g.start * 60;
      if (mins < 0) return;
      var idx = Math.floor(mins / g.step);
      if (idx >= g.rows) return;
      var rr = agRowRect(g, idx);
      var bx = rr.x + rr.w - 14, by = rr.y + Math.min(14, rr.h / 2);
      ctx.save();
      ctx.fillStyle = r.done ? '#7aa889' : '#f08a24';
      ctx.beginPath(); ctx.arc(bx, by, 8.5, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx - 3.4, by + 2.4); ctx.quadraticCurveTo(bx - 3.4, by - 4.4, bx, by - 4.4);
      ctx.quadraticCurveTo(bx + 3.4, by - 4.4, bx + 3.4, by + 2.4); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bx - 1.2, by + 4.2); ctx.lineTo(bx + 1.2, by + 4.2); ctx.stroke();
      var label = r.title || '';
      if (label) {
        ctx.font = '600 10px system-ui, Arial, sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = P.dk ? 'rgba(255,190,120,0.9)' : '#b45f06';
        var maxw = Math.min(180, rr.w * 0.38), s = label;
        while (s.length > 3 && ctx.measureText(s).width > maxw) s = s.slice(0, -2);
        if (s !== label) s += '…';
        ctx.fillText(s, bx - 14, by + 3.5);
      }
      ctx.restore();
    });
  }

  G.Tpl = {
    MESES: MESES, DIAS: DIAS, DIAS_C: DIAS_C, PAPERS: PAPERS, LIST: LIST, AGENDA: AGENDA,
    rec: { start: function () { REC = []; return REC; }, stop: function () { var r = REC; REC = null; return r; } },
    draw: drawTemplate, drawReminderMarks: drawReminderMarks, isDark: isDark, lum: lum,
    agGeom: agGeom, pad: pad, startOfWeek: startOfWeek, weekNumber: weekNumber
  };
})(typeof window !== 'undefined' ? window : globalThis);
