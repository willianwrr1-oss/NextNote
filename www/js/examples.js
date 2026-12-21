/* Exemplos preenchidos dos modelos (só para visualização). Usa a geometria registrada pelo próprio modelo. */
(function (G) {
  'use strict';
  var Tpl = G.Tpl, EX = {};
  var FONT = '"Segoe Print","Bradley Hand","Chalkboard SE","Comic Sans MS","Dancing Script",cursive';

  /* ---------- utilitários ---------- */
  function hw(X, s, x, y, size, maxW, align, col) {
    var c = X.c;
    c.font = size + 'px ' + FONT; c.fillStyle = col || X.ink; c.textAlign = align || 'left'; c.textBaseline = 'alphabetic';
    if (maxW) c.fillText(s, x, y, maxW); else c.fillText(s, x, y);
  }
  function wrap(X, s, w, size) {
    var c = X.c, out = [];
    c.font = size + 'px ' + FONT;
    String(s).split('\n').forEach(function (par) {
      var words = par.split(' '), cur = '';
      words.forEach(function (wd) {
        var t = cur ? cur + ' ' + wd : wd;
        if (c.measureText(t).width > w && cur) { out.push(cur); cur = wd; } else cur = t;
      });
      out.push(cur);
    });
    return out;
  }
  function recs(X, k) { return X.R.filter(function (r) { return r.k === k; }); }
  function check(X, x, y, s, col) { // marca de ✓ desenhada
    var c = X.c; c.save(); c.beginPath(); c.moveTo(x - s * 0.5, y); c.lineTo(x - s * 0.12, y + s * 0.4); c.lineTo(x + s * 0.55, y - s * 0.5);
    c.strokeStyle = col || X.ink; c.lineWidth = Math.max(1.6, s * 0.14); c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); c.restore();
  }
  function cross(X, x, y, s, col) {
    var c = X.c; c.save(); c.beginPath(); c.moveTo(x - s * 0.4, y - s * 0.4); c.lineTo(x + s * 0.4, y + s * 0.4); c.moveTo(x + s * 0.4, y - s * 0.4); c.lineTo(x - s * 0.4, y + s * 0.4);
    c.strokeStyle = col || '#d33'; c.lineWidth = Math.max(1.6, s * 0.14); c.lineCap = 'round'; c.stroke(); c.restore();
  }
  function stroke(X, col, w, dash) { var c = X.c; c.strokeStyle = col || X.ink; c.lineWidth = w || 1.6; c.lineCap = 'round'; c.lineJoin = 'round'; c.setLineDash(dash || []); c.stroke(); c.setLineDash([]); }
  function arrow(X, x1, y1, x2, y2, col) {
    var c = X.c, a = Math.atan2(y2 - y1, x2 - x1);
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); stroke(X, col, 1.8);
    c.beginPath(); c.moveTo(x2, y2); c.lineTo(x2 - 9 * Math.cos(a - 0.45), y2 - 9 * Math.sin(a - 0.45)); c.moveTo(x2, y2); c.lineTo(x2 - 9 * Math.cos(a + 0.45), y2 - 9 * Math.sin(a + 0.45)); stroke(X, col, 1.8);
  }
  function lbl(X, s, x, y, size, col, align, bold) { // texto "impresso" (anotações e rótulos)
    var c = X.c; c.font = (bold ? '700 ' : '') + size + 'px system-ui, "Segoe UI", Roboto, Arial, sans-serif'; c.fillStyle = col || X.soft; c.textAlign = align || 'left'; c.textBaseline = 'alphabetic'; c.fillText(s, x, y);
  }

  /* campos de preenchimento (linhas "Projeto / Data / ...") */
  function fields(X, list) {
    recs(X, 'f').forEach(function (f, i) { if (list && list[i]) hw(X, list[i], f.x + 6, f.y - 3, 14.5, f.w - 12); });
  }
  /* texto dentro de uma caixa; usa as linhas pautadas da caixa quando existirem */
  function boxText(X, b, text, size) {
    size = size || 15;
    var ls = recs(X, 'l').filter(function (l) { return l.y0 >= b.y - 1 && l.y1 <= b.y + b.h + 1 && l.x0 >= b.x - 1 && l.x1 <= b.x + b.w + 1; });
    var bases = [], x = b.x + 10, w = b.w - 20, i, y;
    if (ls.length) {
      var l = ls[0];
      for (y = l.y0; y < l.y1; y += l.sp) bases.push(y - 6);
      x = l.x0 + 4; w = l.x1 - l.x0 - 8;
    } else {
      var lh = Math.max(19, size * 1.45);
      for (y = b.y + (b.label ? 38 : 22); y < b.y + b.h - 6; y += lh) bases.push(y);
    }
    var lines = wrap(X, text, w, size);
    for (i = 0; i < lines.length && i < bases.length; i++) hw(X, lines[i], x, bases[i], size, w);
  }
  function boxes(X, list, size) {
    recs(X, 'b').forEach(function (b, i) { if (list && list[i]) boxText(X, b, list[i], size); });
  }
  /* linhas de uma tabela; células '✓' viram marca; '' ficam vazias */
  function table(X, rows, idx, align) {
    var t = recs(X, 't')[idx || 0];
    if (!t) return;
    rows.forEach(function (row, r) {
      var top = t.y0 + 26 + r * t.rowH;
      if (top + t.rowH > t.y1 + 1) return;
      row.forEach(function (v, i) {
        if (v === '' || v == null || i >= t.xs.length - 1) return;
        var x0 = t.xs[i], x1 = t.xs[i + 1], base = top + t.rowH * 0.68, sz = Math.min(16, Math.max(10, t.rowH * 0.5));
        if (v === '✓') check(X, (x0 + x1) / 2, top + t.rowH * 0.5, Math.min(14, t.rowH * 0.5));
        else if (v === '✗') cross(X, (x0 + x1) / 2, top + t.rowH * 0.5, Math.min(14, t.rowH * 0.5));
        else if (align && align[i] === 'c') hw(X, v, (x0 + x1) / 2, base, sz, x1 - x0 - 8, 'center');
        else { var cw = x1 - x0 - 10; X.c.font = sz + 'px ' + FONT; while (sz > 9 && X.c.measureText(v).width > cw) { sz -= 0.5; X.c.font = sz + 'px ' + FONT; } hw(X, v, x0 + 6, base, sz, cw); }
      });
    });
  }
  /* modelo simples: campos, caixas e uma tabela */
  function std(d) {
    return function (X) {
      fields(X, d.f); boxes(X, d.b, d.size);
      if (d.t) table(X, d.t, 0, d.al);
      if (d.t2) table(X, d.t2, 1, d.al2);
    };
  }

  /* ---------- páginas simples ---------- */
  EX.lines = function (X) {
    var t = X.t, sp = t.sp || 30, y = 70, i = 0, c = X.c;
    var txt = ['Controle estatístico do processo (CEP)', '', '• Variação comum x causas especiais', '• Carta X-R: média e amplitude por subgrupo', '• Cp mede a capacidade potencial', '• Cpk considera o centro do processo', '', 'Regra prática: Cpk ≥ 1,33 para processo capaz.', 'Se o ponto sair do limite, parar e investigar.', '', 'Para a próxima reunião:', '- levantar dados de crimpagem (25 subgrupos)', '- calcular limites de controle'];
    for (y = 70; y < X.H - 20 && i < txt.length; y += sp, i++) if (txt[i]) hw(X, txt[i], (t.mg === false ? 30 : 92), y - 7, Math.min(20, sp * 0.62), X.W - 130);
  };
  EX.grid = function (X) {
    var sp = X.t.sp || 26, c = X.c, x0 = sp * 3, y0 = sp * 4;
    hw(X, 'Cálculo de área e perímetro', sp * 2, sp * 2 - 4, 22);
    c.beginPath(); c.rect(x0, y0, sp * 8, sp * 5); stroke(X, X.ink, 2.2);
    c.fillStyle = X.dk ? 'rgba(130,180,255,0.18)' : 'rgba(40,90,200,0.12)'; c.fillRect(x0, y0, sp * 8, sp * 5);
    hw(X, '8 u', x0 + sp * 4, y0 - 8, 18, 0, 'center'); hw(X, '5 u', x0 - 10, y0 + sp * 2.7, 18, 0, 'right');
    hw(X, 'A = 8 × 5 = 40 u²', x0, y0 + sp * 7, 20); hw(X, 'P = 2 × (8 + 5) = 26 u', x0, y0 + sp * 8.4, 20);
    c.beginPath(); c.moveTo(x0 + sp * 9, y0 + sp * 5); c.lineTo(x0 + sp * 12, y0); c.lineTo(x0 + sp * 14, y0 + sp * 5); c.closePath(); stroke(X, X.ink, 2.2);
    hw(X, 'triângulo', x0 + sp * 11.9, y0 + sp * 6.3, 17, 0, 'center');
  };
  EX.dots = function (X) {
    var sp = X.t.sp || 26, c = X.c, n = ['Entrada', 'Processo', 'Saída'], i;
    hw(X, 'Fluxo do processo', sp * 2, sp * 2, 22);
    for (i = 0; i < 3; i++) {
      var x = sp * 2 + i * sp * 8, y = sp * 4;
      c.beginPath(); c.rect(x, y, sp * 6, sp * 3); stroke(X, X.ink, 2);
      hw(X, n[i], x + sp * 3, y + sp * 1.8, 20, sp * 5.4, 'center');
      if (i < 2) arrow(X, x + sp * 6, y + sp * 1.5, x + sp * 8, y + sp * 1.5);
    }
    c.beginPath(); c.arc(sp * 6, sp * 11, sp * 2, 0, 6.2832); stroke(X, X.ink, 2); hw(X, 'Início', sp * 6, sp * 11 + 7, 18, 0, 'center');
    arrow(X, sp * 8.1, sp * 11, sp * 12, sp * 11); c.beginPath(); c.rect(sp * 12, sp * 9.5, sp * 6, sp * 3); stroke(X, X.ink, 2); hw(X, 'Conferir', sp * 15, sp * 11.2, 19, 0, 'center');
  };
  EX.iso = function (X) {
    var sp = X.t.sp || 28, c = X.c, L = sp * 4, cx = Math.round(X.W / 2), cy = Math.round(X.H * 0.3), dx = L * 0.866, dy = L * 0.5;
    hw(X, 'Cubo isométrico', sp * 2, sp * 2, 22);
    function face(pts, fill) { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); c.fillStyle = fill; c.fill(); stroke(X, X.ink, 2); }
    face([[cx, cy - L], [cx + dx, cy - L + dy], [cx, cy - L + 2 * dy], [cx - dx, cy - L + dy]], X.dk ? 'rgba(160,200,255,0.30)' : 'rgba(80,130,220,0.18)');
    face([[cx - dx, cy - L + dy], [cx, cy - L + 2 * dy], [cx, cy + 2 * dy], [cx - dx, cy + dy]], X.dk ? 'rgba(160,200,255,0.12)' : 'rgba(80,130,220,0.06)');
    face([[cx, cy - L + 2 * dy], [cx + dx, cy - L + dy], [cx + dx, cy + dy], [cx, cy + 2 * dy]], X.dk ? 'rgba(160,200,255,0.22)' : 'rgba(80,130,220,0.30)');
    hw(X, 'a = 4 u', cx + dx + 12, cy + dy + 6, 18); hw(X, 'V = a³ = 64 u³', cx - 80, cy + L + 30, 20);
  };
  EX.tech = function (X) {
    var t = X.t, c = X.c, W = X.W, H = X.H, sp = t.sp || 12, m = 24, lh = 90, lw = W - 2 * m, x0 = m, y0 = H - m - lh;
    if (t.legend !== false) {
      hw(X, 'Suporte do conector 4P', x0 + 8, y0 + 40, 17, lw * 0.5);
      hw(X, '21/12/2026', x0 + lw * 0.55 + 8, y0 + 40, 17, lw * 0.22); hw(X, '1:1', x0 + lw * 0.8 + 8, y0 + 40, 17, lw * 0.18);
      hw(X, 'W. Ribeiro', x0 + 8, y0 + lh / 2 + 36, 17, lw * 0.5); hw(X, 'DT-0457', x0 + lw * 0.55 + 8, y0 + lh / 2 + 36, 17, lw * 0.22); hw(X, 'B', x0 + lw * 0.8 + 8, y0 + lh / 2 + 36, 17, lw * 0.18);
    }
    var px = Math.round(W * 0.2 / sp) * sp, py = Math.round(H * 0.18 / sp) * sp, pw = sp * 20, ph = sp * 10;
    c.beginPath(); c.rect(px, py, pw, ph); stroke(X, X.ink, 2.4);
    c.beginPath(); c.arc(px + sp * 5, py + sp * 5, sp * 1.6, 0, 6.2832); c.moveTo(px + sp * 15 + sp * 1.6, py + sp * 5); c.arc(px + sp * 15, py + sp * 5, sp * 1.6, 0, 6.2832); stroke(X, X.ink, 2);
    c.beginPath(); c.moveTo(px + sp * 10, py - 6); c.lineTo(px + sp * 10, py + ph + 6); c.moveTo(px - 6, py + sp * 5); c.lineTo(px + pw + 6, py + sp * 5); stroke(X, X.ink, 1, [10, 4, 2, 4]);
    arrow(X, px, py + ph + sp * 2, px + pw, py + ph + sp * 2); arrow(X, px + pw, py + ph + sp * 2, px, py + ph + sp * 2);
    hw(X, '60', px + pw / 2, py + ph + sp * 2 - 6, 18, 0, 'center');
    arrow(X, px + pw + sp * 2, py + ph, px + pw + sp * 2, py); arrow(X, px + pw + sp * 2, py, px + pw + sp * 2, py + ph);
    hw(X, '30', px + pw + sp * 2 + 8, py + ph / 2 + 6, 18);
    hw(X, '2× Ø 8', px + sp * 5, py - 14, 17, 0, 'center'); hw(X, 'Aço SAE 1020 · espessura 2 mm', px, py + ph + sp * 5, 17);
  };
  EX.cornell = function (X) {
    var t = X.t, sp = t.sp || 30, hh = 96, W = X.W, H = X.H, cue = Math.round(W * 0.27), sum = Math.round(H * 0.17), y, i;
    hw(X, 'Controle estatístico do processo', 160, 36, 19, W - 400); hw(X, '21/12/2026', W - 120, 36, 17, 100);
    ['Cp x Cpk', 'Limites de controle', 'Causa especial', 'Subgrupo'].forEach(function (k, n) { hw(X, k, 14, hh + 2 * sp - 8 + n * sp * 3, 16, cue - 24); });
    var notes = ['Cp compara a tolerância com a dispersão do processo.', 'Cpk também considera se o processo está centrado.', 'Limites = média ± 3 sigma (não é a especificação!).', 'Ponto fora do limite ou 7 pontos seguidos de um lado: investigar.', 'Subgrupos de 4 ou 5 peças colhidas em sequência.'];
    for (i = 0, y = hh + 2 * sp; y < H - sum && i < notes.length; y += sp, i++) hw(X, notes[i], cue + 14, y - 8, 16, W - cue - 28);
    boxText(X, { x: 14, y: H - sum + 4, w: W - 28, h: sum - 8, label: 'x' }, 'O CEP separa variação normal de problemas reais. Cpk ≥ 1,33 indica processo capaz.', 16);
  };
  EX.meeting = function (X) {
    var W = X.W, H = X.H, m = 36, fy = 72, py = fy + 84, ny = py + 112, aH = Math.round(H * 0.24), nEnd = H - m - aH - 14, ay = H - m - aH, aw = W - 2 * m, i, yy;
    hw(X, 'Reunião semanal de qualidade', m + 52, fy + 19, 15, W * 0.62 - m - 56); hw(X, '21/12/2026 · 08:30', W * 0.65 + 70, fy + 19, 15, W * 0.3 - 70);
    hw(X, 'Sala de reuniões 2', m + 34, fy + 55, 15, W * 0.62 - m - 38); hw(X, 'Willian', W * 0.65 + 62, fy + 55, 15, W * 0.3 - 62);
    hw(X, 'Willian (Qualidade), Ana (Eng. Processo), Marcos (Produção), Paulo (Manutenção)', m + 8, py + 44, 15, aw - 16);
    hw(X, 'Ana e Paulo ausentes na parte final', m + 8, py + 72, 14, aw - 16, 'left', X.soft);
    var pauta = ['1. Indicador de PPM da semana: meta 120, real 98', '2. Reclamação do cliente: terminal solto (8D aberto)', '3. Plano de calibração: 3 instrumentos vencendo', '4. Auditoria 14Q: preparar evidências', '5. Treinamento dos operadores do turno B'];
    for (i = 0, yy = ny + 48; yy < nEnd && i < pauta.length; yy += 30, i++) hw(X, pauta[i], m + 10, yy - 7, 16, aw - 20);
    var ac = [['Fechar o 8D e enviar ao cliente', 'Willian', '23/12'], ['Trocar aplicador da prensa 4', 'Paulo', '22/12'], ['Agendar calibração dos paquímetros', 'Ana', '28/12'], ['Reciclar turno B (crimpagem)', 'Marcos', '30/12']];
    ac.forEach(function (a, r) {
      var rt = ay + 12 + (aH - 12) * r / 5, rh = (aH - 12) / 5;
      hw(X, a[0], m + 8, rt + rh * 0.68, 15, aw * 0.6 - 14); hw(X, a[1], m + aw * 0.6 + 8, rt + rh * 0.68, 15, aw * 0.22 - 12); hw(X, a[2], m + aw * 0.82 + 8, rt + rh * 0.68, 15, aw * 0.18 - 12);
    });
  };
  EX.todo = function (X) {
    var sp = X.t.sp || 38, top = 90, y2, n = 0, c = X.c, W = X.W, H = X.H;
    var it = ['Enviar relatório 8D ao cliente', 'Calibrar paquímetros da linha 3', 'Revisar FMEA do posto 12', 'Conferir plano de controle', 'Treinamento do turno B', 'Atualizar indicador de PPM', 'Ligar para o fornecedor de terminais', 'Preparar auditoria 14Q'];
    for (y2 = top; y2 + sp < H - 20 && n < it.length; y2 += sp, n++) {
      hw(X, it[n], 76, y2 + sp / 2 + 5, Math.min(19, sp * 0.52), W - 130, 'left', n < 3 ? X.soft : X.ink);
      if (n < 3) { check(X, 55, y2 + sp / 2, 15); c.beginPath(); c.moveTo(74, y2 + sp / 2 + 1); c.lineTo(Math.min(W - 54, 74 + c.measureText(it[n]).width), y2 + sp / 2 + 1); stroke(X, X.soft, 1.3); }
    }
  };
  EX.mind = function (X) {
    var c = X.c, cx = X.W / 2, cy = X.H / 2, r = Math.min(X.W, X.H), br = [['Dados', -1, -1, ['Coleta', 'Planilhas']], ['Processo', 1, -1, ['Crimpagem', 'Corte']], ['Pessoas', -1, 1, ['Treino', 'Turnos']], ['Cliente', 1, 1, ['Auditoria', 'Reclamações']]], cols = ['#d9534f', '#2f8f5b', '#2f6fdb', '#d98a1f'];
    c.fillStyle = X.dk ? '#1e1e1e' : '#ffffff'; c.beginPath(); c.ellipse(cx, cy, r * 0.16, r * 0.1, 0, 0, 6.2832); c.fill(); c.beginPath(); c.ellipse(cx, cy, r * 0.16, r * 0.1, 0, 0, 6.2832); stroke(X, X.ink, 2.4);
    hw(X, 'Qualidade 4.0', cx, cy + 7, 22, r * 0.28, 'center');
    br.forEach(function (b, i) {
      var ex = cx + b[1] * r * 0.23, ey = cy + b[2] * r * 0.19;
      c.beginPath(); c.moveTo(cx + b[1] * r * 0.15, cy + b[2] * r * 0.07); c.quadraticCurveTo(cx + b[1] * r * 0.2, ey, ex, ey); stroke(X, cols[i], 3.2);
      hw(X, b[0], ex + b[1] * 4, ey - 38, 20, r * 0.2, b[1] < 0 ? 'right' : 'left', cols[i]);
      b[3].forEach(function (s, k) {
        var sy = ey + (k ? 28 : -8), sx = ex + b[1] * r * 0.09;
        c.beginPath(); c.moveTo(ex, ey); c.quadraticCurveTo(ex + b[1] * r * 0.06, sy, sx, sy); stroke(X, cols[i], 1.8);
        hw(X, s, sx + b[1] * 6, sy - 5, 15, r * 0.17, b[1] < 0 ? 'right' : 'left');
      });
    });
  };
  EX.story = function (X) {
    var W = X.W, H = X.H, c = X.c, cols = W > H ? 3 : 2, rows = W > H ? 2 : 3, m = 30, gap = 22, th = 64, cw = (W - 2 * m - gap * (cols - 1)) / cols, ch = (H - 2 * m - gap * (rows - 1)) / rows;
    var cap = ['Chicote chega ao teste final', 'Terminal solto encontrado', 'Bloqueio do lote', 'Análise com o aplicador', 'Troca e ajuste do aplicador', 'Lote liberado: tudo OK'], r, q, k = 0;
    for (r = 0; r < rows; r++) for (q = 0; q < cols; q++, k++) {
      var x = m + q * (cw + gap), y = m + r * (ch + gap), px = x + cw / 2, py = y + (ch - th) / 2, s = Math.min(cw, ch - th) * 0.28;
      c.beginPath();
      if (k === 0) { c.moveTo(px - s * 1.6, py); c.bezierCurveTo(px - s, py - s, px - s * 0.2, py + s, px + s * 0.4, py); c.bezierCurveTo(px + s * 0.8, py - s * 0.5, px + s * 1.2, py + s * 0.3, px + s * 1.6, py); stroke(X, X.ink, 3); c.beginPath(); c.rect(px - s * 1.9, py - s * 0.3, s * 0.4, s * 0.6); c.rect(px + s * 1.5, py - s * 0.3, s * 0.4, s * 0.6); stroke(X, X.ink, 2); }
      else if (k === 1) { c.arc(px - s * 0.2, py - s * 0.2, s * 0.8, 0, 6.2832); c.moveTo(px + s * 0.4, py + s * 0.4); c.lineTo(px + s * 1.2, py + s * 1.1); stroke(X, X.ink, 3); }
      else if (k === 2) { cross(X, px, py, s * 2.2, '#d33'); }
      else if (k === 3) { c.arc(px, py, s * 0.8, 0, 6.2832); for (var a = 0; a < 8; a++) { c.moveTo(px + Math.cos(a * 0.785) * s * 0.8, py + Math.sin(a * 0.785) * s * 0.8); c.lineTo(px + Math.cos(a * 0.785) * s * 1.1, py + Math.sin(a * 0.785) * s * 1.1); } stroke(X, X.ink, 2.6); }
      else if (k === 4) { c.rect(px - s * 1.2, py - s * 0.5, s * 2.4, s); stroke(X, X.ink, 2.6); arrow(X, px - s * 0.6, py + s * 1.3, px + s * 0.6, py + s * 0.6); }
      else { check(X, px, py, s * 2.6, '#2f8f5b'); }
      hw(X, (k + 1) + '. ' + cap[k], x + 8, y + ch - th + th / 3 * 1 - 4, 15, cw - 16);
    }
  };
  EX.planner = function (X) {
    var W = X.W, H = X.H, m = 28, top = 96, land = W > H, cols = land ? 4 : 2, rows = land ? 2 : 4, gap = 12, cw = (W - 2 * m - gap * (cols - 1)) / cols, ch = (H - top - m - gap * (rows - 1)) / rows;
    var d = [['08:30 Reunião de qualidade', '10:00 Auditoria 14Q', '14:30 Revisar FMEA'], ['Calibrar paquímetros', 'Treinar operadores'], ['Visita do cliente Bosch', 'Preparar relatório 8D'], ['Analisar reclamação', '16:00 Reunião 1:1'], ['Fechar indicadores de PPM', 'Passagem de turno'], ['Descanso'], ['Planejar a próxima semana'], ['Enviar relatório ao cliente', 'Conferir plano de ação', 'Pedir terminais novos']];
    for (var i = 0; i < 8; i++) {
      var r = Math.floor(i / cols), q = i % cols, x = m + q * (cw + gap), y = top + r * (ch + gap);
      d[i].forEach(function (s, k) { var yy = y + 58 + k * 28; if (yy < y + ch - 4) hw(X, s, x + 10, yy - 6, 15, cw - 18); });
    }
  };

  /* ---------- modelos com campos, caixas e tabelas ---------- */
  EX.eightd = std({
    f: ['Bosch · Linha 3', '8D-2026-0142', 'Chicote 5N0 971 072', '14/12/2026', 'Willian (Qualidade)', '126 peças'],
    b: ['Willian (Qualidade), Marcos (Produção), Ana (Eng. de Processo), Paulo (Manutenção)', 'O quê: terminal sem crimpagem completa. Onde: posto 12, linha 3. Quando: turno B, 13/12. Quanto: 126 peças. Detecção: teste elétrico final.', 'Lote 3412 bloqueado. Inspeção visual 100% e quarentena das 126 peças.', 'Lâmina do aplicador desgastada, sem registro de ciclos na manutenção preventiva.', 'Trocar o aplicador e incluir a contagem de ciclos no plano de manutenção.', 'Aplicador novo em 15/12. Três lotes seguidos sem recorrência.', 'Checklist de troca revisado e turno B treinado.', 'Fechado em 20/12. Equipe reconhecida na reunião geral.'], size: 13.5
  });
  EX.why5 = std({
    f: ['Terminal solto no teste de tração', '14/12/2026', 'Prensa 4 · posto 12', 'Willian'],
    b: ['Terminais do lote 3412 saíram abaixo do valor mínimo de tração.', 'A crimpagem ficou incompleta.', 'A lâmina do aplicador estava desgastada.', 'A troca preventiva não aconteceu no prazo.', 'O aplicador não tinha contador de ciclos.', 'O plano de manutenção não previa contagem de ciclos.', 'Falta de contagem de ciclos no plano de manutenção. Ação: criar o registro por aplicador e trocar a cada 200 mil ciclos. Responsável: Paulo, prazo 22/12.'], size: 14
  });
  EX.fish = function (X) {
    var W = X.W, H = X.H, m = 36, y = 78, midY = (y + H - 40) / 2 + 10, hx = W - m - 130, i, k;
    boxText(X, recs(X, 'b')[0], 'Terminal solto', 16);
    var names = [['Troca do aplicador sem registro', 'Falta checklist', 'Pressão do ar baixa'], ['Aplicador desgastado', 'Prensa 4 sem ajuste', 'Sem contador'], ['Terminal fora da norma', 'Lote do fornecedor B', 'Fio com isolação dura'], ['Turno B sem treino', 'Rodízio de operadores', 'Pressa no fim do turno'], ['Tração medida a cada 4 h', 'Dinamômetro vencido', 'Sem amostra no início'], ['Temperatura alta', 'Poeira na bancada', 'Luz fraca no posto']];
    for (i = 0; i < 6; i++) {
      var col = i % 3, top = i < 3, bx = m + 40 + col * ((hx - m - 70) / 3) + 70, by = top ? y + 40 : H - 70;
      for (k = 1; k <= 3; k++) { var yy = by + (midY - by) * k / 4, xx = bx - 36 * k / 4 - 2; wrap(X, names[i][k - 1], 84, 12).slice(0, 2).forEach(function (ln, q) { hw(X, ln, xx - 8, yy - 8 + q * 14, 12, 84, 'right'); }); }
    }
  };
  EX.action5w = std({
    f: ['Reduzir terminais soltos', '21/12/2026', 'Willian', 'Rev. 01'],
    t: [['1', 'Trocar o aplicador', 'Lâmina gasta', 'Troca + teste', 'Paulo', 'Linha 3', '22/12', 'R$ 800'], ['2', 'Criar registro de ciclos', 'Evitar repetir', 'Planilha', 'Ana', 'Manutenção', '23/12', '—'], ['3', 'Treinar o turno B', 'Padronizar', 'Treino 1 h', 'Marcos', 'Sala 2', '30/12', '—'], ['4', 'Revisar o plano de controle', 'Nova checagem', 'Revisar doc.', 'Willian', 'Qualidade', '05/01', '—']]
  });
  EX.checklist = std({
    f: ['Linha 3 · Prensa 4', '21/12/2026', 'Willian', 'Turno A'],
    t: [['1', 'Aplicador sem desgaste visível', '✓'], ['2', 'Altura de crimpagem dentro da especificação', '✓'], ['3', 'Teste de tração do início do turno', '✓'], ['4', 'Terminais do lote conferidos com a norma', '', '✗', '', 'Lote B com rebarba'], ['5', 'Área limpa e organizada (5S)', '✓'], ['6', 'Dinamômetro dentro da calibração', '✓'], ['7', 'Etiquetas legíveis', '', '', '✓']],
    al: ['c']
  });
  EX.measure = std({
    f: ['Suporte do conector 4P', 'Paquímetro PQ-07', '21/12/2026', 'Willian'],
    t: [['Comprimento total', '60,00', '−0,10', '+0,10', '60,02', '59,98', '60,05', '60,01', '59,97', '✓'], ['Diâmetro do furo', '8,00', '−0,05', '+0,10', '8,03', '8,04', '8,02', '8,06', '8,03', '✓'], ['Largura', '30,00', '−0,10', '+0,10', '30,04', '30,02', '29,99', '30,01', '30,12', '✗'], ['Espessura', '2,00', '−0,05', '+0,05', '2,01', '2,00', '1,99', '2,02', '2,01', '✓']],
    al: ['l', 'c', 'c', 'c', 'c', 'c', 'c', 'c', 'c', 'c']
  });
  EX.rnc = std({
    f: ['RNC-0231', '21/12/2026', 'Terminal 5N0 971 072', 'Lote 3412', 'Fornecedor B', '126 peças'],
    b: ['Terminais com rebarba na região de crimpagem, encontrados no recebimento. Risco de falha de contato no conector.', 'Lote em quarentena. Rebarbas removidas em 40 peças (retrabalho); 86 peças separadas para devolução ao fornecedor.', 'Falha na ferramenta de estamparia do fornecedor, sem inspeção de rebarba no processo dele.', 'Fornecedor emitirá plano de ação em 5 dias. Qualidade vai acompanhar os próximos 3 lotes. Responsável: Willian. Prazo: 28/12.'], size: 14
  });
  EX.workorder = std({
    f: ['OS-1187', '21/12/2026', 'Marcos (Produção)', 'Linha 3 · Prensa 4', 'Alta', '22/12'],
    b: ['Trocar o aplicador da prensa 4 e fazer o ajuste de altura de crimpagem. Registrar a contagem de ciclos.', 'Aplicador novo código AP-5N0-02, parafusos de fixação, graxa específica.', '22/12 · início 06:10 · fim 07:00 · executante: Paulo', 'Teste de tração aprovado. Aprovado por Willian em 22/12.'], size: 14
  });
  EX.attendance = std({
    f: ['Crimpagem e teste de tração', '21/12/2026 · 14:00', 'Willian', '1 hora'],
    t: [['1', 'Ana Paula Souza', '10231', 'Linha 3', ''], ['2', 'Carlos Henrique Lima', '10388', 'Linha 3', ''], ['3', 'Fernanda Alves', '10412', 'Linha 2', ''], ['4', 'João Pedro Martins', '10507', 'Linha 3', ''], ['5', 'Luciana Costa', '10544', 'Linha 1', ''], ['6', 'Rafael Nunes', '10612', 'Linha 2', '']]
  });
  EX.swot = std({
    b: ['Equipe experiente em qualidade\nIndicadores de PPM em queda\nProcesso de crimpagem bem documentado', 'Dependência de um único fornecedor de terminais\nRegistros ainda em papel\nPoucas pessoas treinadas em FMEA', 'Digitalizar os registros (Qualidade 4.0)\nNovo projeto com cliente Bosch\nParceria com a engenharia de processo', 'Aumento no preço do cobre\nAuditorias mais exigentes do cliente\nRotatividade no turno B']
  });
  EX.eisen = std({
    b: ['Fechar o 8D do terminal solto\nPreparar a auditoria de amanhã', 'Revisar o plano de controle\nTreinar o turno B\nAtualizar o FMEA do posto 12', 'Responder e-mails de rotina\nOrganizar a agenda do time', 'Reuniões sem pauta\nRelatórios duplicados']
  });
  EX.pdca = std({
    b: ['Objetivo: reduzir terminais soltos em 50%.\nMeta: menos de 60 PPM até março.\nPlano: trocar aplicador, contar ciclos e treinar o turno B.', 'Aplicador trocado em 15/12.\nContador de ciclos instalado.\nTreinamento do turno B em andamento.', 'Padronizar o registro de ciclos nas demais prensas.\nIncluir no plano de manutenção.', 'PPM caiu de 210 para 98 em três semanas.\nMeta ainda não atingida.\nResultado melhora a cada lote.']
  });
  EX.project = std({
    f: ['Digitalização da qualidade', 'Willian', '01/12/2026', '31/03/2027'],
    b: ['Trocar planilhas e papel por registros digitais com alertas automáticos. Escopo: calibração, não conformidades e indicadores de PPM.', 'Dez: levantamento · Jan: protótipo · Fev: piloto na linha 3 · Mar: implantação', 'Resistência à mudança · Internet na fábrica · Prazo dos instrumentos de medição', 'Validar o protótipo com a equipe\nDefinir dados do piloto\nAgendar treinamento'], size: 14
  });
  EX.visit = std({
    f: ['Bosch · Linha 3', '21/12/2026', 'Willian', 'Marcos (Produção)'],
    t: [['1', 'Controle de documentos atualizado', '✓', '', 'Procedimento rev. 05'], ['2', 'Instrumentos dentro da calibração', '✓', '', 'Etiquetas conferidas'], ['3', 'Registro de crimpagem preenchido', '', '✓', 'Faltam dois turnos'], ['4', 'Produto não conforme identificado', '✓', '', 'Área vermelha'], ['5', 'Treinamento dos operadores', '✓', '', 'Matriz atualizada'], ['6', 'Limpeza e organização (5S)', '✓', '', 'Ok'], ['7', 'Rastreabilidade do lote', '✓', '', 'Etiqueta e OP'], ['8', 'Plano de reação disponível', '', '✓', 'Sem cópia no posto']],
    b: ['Duas não conformidades menores. Plano de ação em até 7 dias. Próxima visita em 30 dias.'], size: 14
  });
  EX.pfmea = std({
    f: ['Crimpagem do terminal', '21/12/2026', 'Willian, Ana, Marcos', 'Rev. 02'],
    t: [['Crimpar terminal', 'Crimpagem incompleta', 'Falha de contato no carro', '9', 'Aplicador desgastado', '4', 'Teste de tração por turno', '5', '180', 'Contar ciclos do aplicador', 'Paulo 22/12'], ['Descascar fio', 'Condutor cortado', 'Resistência alta', '7', 'Lâmina fora de ajuste', '3', 'Inspeção visual', '4', '84', 'Ajuste semanal', 'Ana 28/12'], ['Inserir no conector', 'Terminal mal travado', 'Desconexão em vibração', '8', 'Falta de clique', '3', 'Teste de puxão', '3', '72', 'Poka-yoke no posto', 'Marcos 05/01']],
    al: ['l', 'l', 'l', 'c', 'l', 'c', 'l', 'c', 'c', 'l', 'l']
  });
  EX.a3 = std({
    b: ['Terminais soltos geraram reclamação do cliente Bosch em dezembro.', 'PPM de 210 na linha 3. Defeito mais comum: crimpagem incompleta.', 'Reduzir para menos de 60 PPM até março de 2027.', 'Aplicador desgastado e sem contagem de ciclos. Falha na manutenção preventiva.', 'Trocar o aplicador, contar ciclos e treinar o turno B.', 'Paulo: troca 22/12\nAna: registro 23/12\nMarcos: treino 30/12', 'PPM atual: 98. Segue em queda a cada lote.', 'Registro de ciclos nas demais prensas. Lição: manutenção deve ter contador.'], size: 13.5
  });
  EX.oneone = std({
    f: ['Ana Paula (Eng. de Processo)', '21/12/2026'],
    b: ['Bem. Cansada com o fim do ano, mas animada com o piloto da linha 3.', 'Prioridades do piloto de digitalização. Decisão: começar pela linha 3. Ana vai levantar os dados de calibração.'], size: 14,
    t: [['Levantar dados de calibração', 'Ana', '28/12', ''], ['Validar o protótipo', 'Willian', '15/01', ''], ['Marcar treinamento do time', 'Marcos', '20/01', '✓']]
  });
  EX.pcanvas = std({
    b: ['Reduzir falhas e retrabalho', 'Substituir papel por registro digital em 3 meses', 'Dentro: calibração, RNC, PPM\nFora: compras', 'Protótipo, piloto e manual de uso', 'Qualidade, Produção, TI, Manutenção', 'Internet disponível no chão de fábrica', 'Orçamento e prazo até março', 'Resistência do time\nDados incompletos', 'Dez levantamento\nJan protótipo\nFev piloto', 'Willian: líder\nAna: processo\nMarcos: produção', 'Tablets e horas da equipe', 'PPM menor e menos papel'], size: 12.5
  });
  EX.shift = std({
    f: ['Linha 3', '21/12/2026', 'Turno A · Willian', 'Turno B · Marcos'],
    b: ['Meta: 1.800 chicotes. Produzidos: 1.760. Faltou terminal por 40 min.', 'Dois lotes bloqueados por rebarba (RNC-0231). Retrabalho de 40 peças.', 'Prensa 4 parou 30 min para troca de aplicador. Trocar a lâmina da prensa 2 amanhã.', 'Conferir a tração às 18 h. Cobrar o aplicador novo. Reunião de qualidade às 8:30.'], size: 14
  });
  EX.reading = std({
    f: ['Qualidade Total na Prática', 'Maria Souza', 'Editora Atlas, 2019', 'p. 45 a 78'],
    b: ['O processo gera qualidade quando a variação é entendida, medida e reduzida de forma contínua.', '“A melhoria nasce do dado, não da opinião.” (p. 52)\n“Quem faz o trabalho conhece o problema.” (p. 61)', 'Dúvida: como medir a capacidade com poucas peças?\nCombina com o que fazemos no CEP.', 'Aplicar o capítulo 3 no piloto da linha 3. Ligar com o FMEA e o plano de controle.'], size: 14
  });

  /* ---------- quadros e esquemas ---------- */
  EX.kanban = function (X) {
    var c = X.c, W = X.W, H = X.H, m = 36, g = 8, y = 78, w = (W - 2 * m - g * 3) / 4, data = [['Revisar plano de controle', 'Treinar turno B', 'Pedir aplicador novo'], ['Medir tração nas 4 prensas', 'Atualizar indicador de PPM'], ['Relatório 8D para o cliente'], ['Troca do aplicador', 'Registro de ciclos criado']], col = ['#f3d98b', '#a9d8ff', '#f4b6c8', '#b9e3b0'];
    data.forEach(function (list, i) {
      var x = m + i * (w + g);
      list.forEach(function (s, k) {
        var cy = y + 58 + k * 74;
        c.fillStyle = X.dk ? 'rgba(255,255,255,0.12)' : col[i]; c.fillRect(x + 8, cy, w - 16, 62);
        c.strokeStyle = 'rgba(0,0,0,0.15)'; c.lineWidth = 1; c.strokeRect(x + 8, cy, w - 16, 62);
        var ls = wrap(X, s, w - 30, 13); ls.slice(0, 3).forEach(function (t, j) { hw(X, t, x + 14, cy + 20 + j * 17, 13, w - 28, 'left', X.dk ? '#fff' : '#1b2a55'); });
      });
    });
  };
  EX.flow = function (X) {
    var c = X.c, W = X.W, cx = W / 2, y = 130;
    function box(txt, y, round) { c.beginPath(); if (round) { c.roundRect ? c.roundRect(cx - 80, y, 160, 44, 22) : c.rect(cx - 80, y, 160, 44); } else c.rect(cx - 80, y, 160, 44); stroke(X, X.ink, 2); hw(X, txt, cx, y + 28, 16, 150, 'center'); }
    box('Início', y, true); arrow(X, cx, y + 44, cx, y + 80);
    box('Cortar e descascar o fio', y + 80); arrow(X, cx, y + 124, cx, y + 160);
    box('Crimpar o terminal', y + 160); arrow(X, cx, y + 204, cx, y + 240);
    var dy = y + 240; c.beginPath(); c.moveTo(cx, dy); c.lineTo(cx + 100, dy + 50); c.lineTo(cx, dy + 100); c.lineTo(cx - 100, dy + 50); c.closePath(); stroke(X, X.ink, 2);
    hw(X, 'Tração OK?', cx, dy + 56, 16, 120, 'center');
    arrow(X, cx, dy + 100, cx, dy + 140); hw(X, 'Sim', cx + 8, dy + 124, 15);
    arrow(X, cx + 100, dy + 50, cx + 190, dy + 50); hw(X, 'Não', cx + 124, dy + 40, 15);
    c.beginPath(); c.rect(cx + 190, dy + 28, 140, 44); stroke(X, X.ink, 2); hw(X, 'Separar a peça', cx + 260, dy + 56, 15, 130, 'center');
    box('Montar no conector', dy + 140); arrow(X, cx, dy + 184, cx, dy + 220); box('Fim', dy + 220, true);
  };
  EX.sipoc = function (X) {
    var d = [['Fornecedor de fio', 'Fornecedor de terminais', 'Almoxarifado'], ['Fio elétrico', 'Terminais', 'Ordem de produção', 'Desenho'], ['Cortar o fio', 'Descascar', 'Crimpar', 'Testar tração', 'Montar'], ['Chicote montado', 'Registro de qualidade', 'Etiqueta'], ['Linha de montagem final', 'Cliente Bosch']], ls = recs(X, 'l');
    ls.forEach(function (l, i) { var items = d[i] || []; items.forEach(function (s, k) { var y = l.y0 + k * l.sp; if (y < l.y1) hw(X, s, l.x0 + 2, y + l.sp - 8, 14, l.x1 - l.x0 - 4); }); });
  };
  EX.timeline = function (X) {
    var d = [['Out/26', 'Início do projeto'], ['Nov/26', 'Levantamento de dados'], ['Dez/26', 'Protótipo pronto'], ['Jan/27', 'Piloto na linha 3'], ['Fev/27', 'Treinamento do time'], ['Mar/27', 'Implantação geral']];
    recs(X, 'b').forEach(function (b, i) { if (!d[i]) return; hw(X, d[i][0], b.x + 46, b.y + 16, 15, b.w - 52); wrap(X, d[i][1], b.w - 16, 14).forEach(function (s, k) { hw(X, s, b.x + 8, b.y + 44 + k * 19, 14, b.w - 14); }); });
  };
  EX.gantt = function (X) {
    var c = X.c, W = X.W, H = X.H, m = 36, nw = Math.round((W - 2 * m) * 0.3), cols = 16, cw = (W - 2 * m - nw) / cols, rh = X.t.sp || 30, y = 126, top = y + 32;
    fields(X, ['Digitalização da qualidade', 'Willian']);
    var tk = [['Levantamento', 0, 3, 100], ['Definir requisitos', 2, 3, 100], ['Protótipo', 4, 4, 80], ['Piloto linha 3', 8, 4, 30], ['Treinamento', 11, 2, 0], ['Implantação', 13, 3, 0], ['Marco: entrega', 15.5, 0, 0]], i;
    tk.forEach(function (t, r) {
      var rt = top + r * rh; if (rt + rh > H - 36) return;
      hw(X, t[0], m + 6, rt + rh * 0.68, Math.min(15, rh * 0.5), nw - 10);
      if (t[2] > 0) {
        var bx = m + nw + t[1] * cw + 2, bw = t[2] * cw - 4, by = rt + rh * 0.22, bh = rh * 0.56;
        c.fillStyle = X.dk ? 'rgba(127,178,255,0.35)' : 'rgba(47,111,219,0.30)'; c.fillRect(bx, by, bw, bh);
        c.fillStyle = X.dk ? '#7fb2ff' : '#2f6fdb'; c.fillRect(bx, by, bw * t[3] / 100, bh);
        if (r < 6) arrow(X, bx + bw, by + bh / 2, bx + bw + 6, by + bh / 2 + rh * 0.4, '#8a94a6');
      } else { var mx = m + nw + t[1] * cw, my = rt + rh / 2; c.beginPath(); c.moveTo(mx, my - 9); c.lineTo(mx + 9, my); c.lineTo(mx, my + 9); c.lineTo(mx - 9, my); c.closePath(); c.fillStyle = '#d98a1f'; c.fill(); }
    });
    c.beginPath(); c.moveTo(m + nw + 9.5 * cw, y + 4); c.lineTo(m + nw + 9.5 * cw, H - 36); stroke(X, '#d33', 1.6, [6, 4]); lbl(X, 'hoje', m + nw + 9.5 * cw + 4, y + 16, 10, '#d33', 'left', true);
  };
  EX.xr = function (X) {
    var c = X.c, W = X.W, H = X.H, m = 36, y = 160, half = (H - 40 - y) / 2 - 12;
    fields(X, ['Diâmetro do terminal (mm)', 'LIE 9,90 / LSE 10,10', 'Crimpadora CR-07', 'Willian']);
    var xb = [10.01, 9.99, 10.03, 10.0, 9.98, 10.02, 10.04, 9.97, 10.01, 10.0, 10.05, 10.02, 9.99, 10.01, 10.03, 10.09, 10.0, 9.98, 10.01, 10.02, 10.0, 9.99, 10.02, 10.01, 10.0];
    var rr = [0.06, 0.05, 0.08, 0.07, 0.05, 0.06, 0.09, 0.07, 0.05, 0.06, 0.08, 0.07, 0.06, 0.05, 0.07, 0.1, 0.06, 0.07, 0.05, 0.06, 0.08, 0.06, 0.07, 0.05, 0.06];
    [[xb, y + 4, 10.0, 0.08, 'x'], [rr, y + 4 + half + 24, 0.07, 0.07, 'r']].forEach(function (q, qi) {
      var top = q[1], bx = m + 28, bw = W - 2 * m - 28, t0 = top + 16, h0 = half - 16, mid = t0 + h0 / 2, sc = (h0 / 2) * 0.92 / q[3], pts = [];
      q[0].forEach(function (v, i) { pts.push([bx + bw * (i + 0.5) / 25, mid - (v - q[2]) * sc]); });
      var lsc = mid - q[3] * sc * 1.0, lic = mid + q[3] * sc * 1.0;
      c.beginPath(); c.moveTo(bx, lsc); c.lineTo(bx + bw, lsc); stroke(X, '#d33', 1.4, [7, 5]);
      if (qi === 0) { c.beginPath(); c.moveTo(bx, lic); c.lineTo(bx + bw, lic); stroke(X, '#d33', 1.4, [7, 5]); lbl(X, '9,92', bx + bw - 4, lic + 12, 10, '#d33', 'right'); lbl(X, '10,08', bx + bw - 4, lsc - 3, 10, '#d33', 'right'); } else lbl(X, '0,14', bx + bw - 4, lsc - 3, 10, '#d33', 'right');
      c.beginPath(); pts.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); stroke(X, X.ink, 1.6);
      pts.forEach(function (p, i) { var out = p[1] < lsc || (qi === 0 && p[1] > lic); c.beginPath(); c.arc(p[0], p[1], out ? 5 : 3.2, 0, 6.2832); c.fillStyle = out ? '#d33' : X.ink; c.fill(); if (out) hw(X, 'investigar', p[0] - 8, p[1] - 10, 13, 90, 'right', '#d33'); });
    });
  };
  EX.checksheet = function (X) {
    var c = X.c, W = X.W, H = X.H, m = 36, y = 160, h2 = Math.round((H - 40 - y) * 0.5);
    fields(X, ['Terminal 5N0 971 072', '14 a 20/12', 'Turno A', 'Willian']);
    var d = [['Terminal solto', 14], ['Isolação danificada', 9], ['Fio cortado', 6], ['Conector trocado', 3], ['Outros', 2]], tot = 34, acc = 0, rows = [];
    var t = recs(X, 't')[0];
    d.forEach(function (r, i) {
      acc += r[1]; rows.push([r[0], '', String(r[1]), (r[1] / tot * 100).toFixed(1).replace('.', ',') + '%', (acc / tot * 100).toFixed(1).replace('.', ',') + '%']);
      var top = t.y0 + 26 + i * t.rowH, x0 = t.xs[1] + 8, n = r[1], gx = 0, k;
      for (k = 0; k < n; k++) {
        var gi = k % 5, base = x0 + Math.floor(k / 5) * 40;
        c.beginPath(); if (gi < 4) { c.moveTo(base + gi * 7, top + t.rowH * 0.2); c.lineTo(base + gi * 7, top + t.rowH * 0.8); } else { c.moveTo(base - 4, top + t.rowH * 0.7); c.lineTo(base + 28, top + t.rowH * 0.3); } stroke(X, X.ink, 1.8);
      }
    });
    table(X, rows, 0, ['l', 'l', 'c', 'c', 'c']);
    var by = y + h2 + 18, bh = H - 40 - by, bw = W - 2 * m, pts = [], cum = 0;
    d.forEach(function (r, i) {
      var bx = m + bw * (i + 0.5) / 5.5 + 12, hgt = r[1] / tot * bh;
      c.fillStyle = X.dk ? 'rgba(127,178,255,0.5)' : 'rgba(47,111,219,0.45)'; c.fillRect(bx - 22, by + bh - hgt, 44, hgt);
      cum += r[1]; pts.push([bx, by + bh - cum / tot * bh]);
      lbl(X, r[0].split(' ')[0], bx, by + bh - 4, 9.5, X.dk ? '#fff' : '#334', 'center');
    });
    c.beginPath(); pts.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); stroke(X, '#d98a1f', 2.2);
    pts.forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 3.6, 0, 6.2832); c.fillStyle = '#d98a1f'; c.fill(); });
    hw(X, 'dois defeitos respondem por 68%', m + bw * 0.4, by + bh * 0.62, 15, bw * 0.55);
  };
  EX.views3 = function (X) {
    var c = X.c, W = X.W, H = X.H, m = 36, y = 78, top = y + 14, bottom = H - 130, mid = top + (bottom - top) / 2 + 6, cx = W / 2, lh = 90, ly = H - 36 - lh, lw = W - 2 * m;
    var qw = (W - 2 * m) / 2, bw = qw * 0.5, bh = (mid - top) * 0.42, fx = m + (qw - bw) / 2, fy = top + (mid - top - bh) / 2 + 8;
    c.beginPath(); c.rect(fx, fy, bw, bh); c.moveTo(fx, fy + bh * 0.4); c.lineTo(fx + bw * 0.45, fy + bh * 0.4); c.lineTo(fx + bw * 0.45, fy); stroke(X, X.ink, 2.2);
    c.beginPath(); c.moveTo(fx + bw * 0.7, fy); c.lineTo(fx + bw * 0.7, fy + bh); c.moveTo(fx + bw * 0.85, fy); c.lineTo(fx + bw * 0.85, fy + bh); stroke(X, X.ink, 1.2, [6, 4]);
    var sw = bw * 0.55, sx = cx + (qw - sw) / 2; c.beginPath(); c.rect(sx, fy, sw, bh); stroke(X, X.ink, 2.2);
    var ty = mid + (bottom - mid - bh) / 2 + 12; c.beginPath(); c.rect(fx, ty, bw, sw * 0.8); c.moveTo(fx + bw * 0.7 + sw * 0.18, ty + sw * 0.4); c.arc(fx + bw * 0.7, ty + sw * 0.4, sw * 0.18, 0, 6.2832); stroke(X, X.ink, 2.2);
    arrow(X, fx, fy - 12, fx + bw, fy - 12); arrow(X, fx + bw, fy - 12, fx, fy - 12); hw(X, '60', fx + bw / 2, fy - 18, 16, 0, 'center');
    hw(X, 'Suporte em L', m + 8 + 0, ly + 40, 17, lw * 0.5); hw(X, 'DT-0457', m + lw * 0.55 + 8, ly + 40, 17, lw * 0.4);
    hw(X, 'Aço 1020', m + 8, ly + lh / 2 + 36, 17, lw * 0.5); hw(X, '1:1 · 21/12/26 · B', m + lw * 0.55 + 8, ly + lh / 2 + 36, 17, lw * 0.4);
  };
  EX.dayplan = function (X) {
    var W = X.W, H = X.H, m = 36, y = 126, lw = (W - 2 * m) * 0.58, t0 = y + 138, n = Math.floor((H - 40 - t0 - 14) / 30), i;
    fields(X, ['21/12/2026 · segunda', 'Fechar o 8D do terminal']);
    var tp = ['Enviar o relatório 8D', 'Calibrar paquímetros', 'Treinar o turno B'];
    recs(X, 'l').slice(0, 3).forEach(function (l, k) { hw(X, tp[k], l.x0 + 6, l.y0 - 6, 16, l.x1 - l.x0 - 8); if (k === 0) check(X, l.x0 - 17, l.y0 - 15, 13); });
    boxText(X, recs(X, 'b')[1], 'Levar a amostra do lote 3412\nLigar para o fornecedor B', 14);
    var ag = { 2: '08:30 Reunião de qualidade', 4: '10:30 Auditoria no posto 12', 8: '14:30 Revisar FMEA', 10: '16:00 Reunião 1:1' };
    for (i = 0; i < n; i++) if (ag[i]) hw(X, ag[i], m + 54, t0 + 14 + i * 30 + 19, 15, W - 2 * m - 60);
  };
  EX.habit = function (X) {
    var c = X.c, W = X.W, H = X.H, m = 36, nw = 150, cw = (W - 2 * m - nw) / 31, rh = X.t.sp || 30, y = 126;
    fields(X, ['Dezembro / 2026']);
    var hb = ['Beber 2 L de água', 'Caminhada 30 min', 'Ler 20 páginas', 'Dormir antes das 23 h', 'Sem celular à noite'], seed = [3, 5, 7, 11, 13];
    hb.forEach(function (s, r) {
      var rt = y + 26 + r * rh; if (rt + rh > H - 40) return;
      hw(X, s, m + 4, rt + rh * 0.68, Math.min(14, rh * 0.5), nw - 8);
      for (var d = 0; d < 21; d++) if ((d * seed[r] + r) % 7 !== 0) check(X, m + nw + (d + 0.5) * cw, rt + rh * 0.55, Math.min(cw, rh) * 0.5);
    });
  };
  EX.budget = std({
    f: ['Dezembro / 2026', 'R$ 5.200'],
    t: [['Moradia', 'R$ 1.500', 'R$ 1.500', 'R$ 0'], ['Alimentação', 'R$ 900', 'R$ 980', '− R$ 80'], ['Transporte', 'R$ 450', 'R$ 410', 'R$ 40'], ['Saúde', 'R$ 300', 'R$ 250', 'R$ 50'], ['Lazer', 'R$ 400', 'R$ 520', '− R$ 120'], ['Educação', 'R$ 350', 'R$ 350', 'R$ 0'], ['Reserva', 'R$ 800', 'R$ 800', 'R$ 0']],
    b: ['Receitas R$ 5.200 − despesas R$ 4.810 = saldo R$ 390'], size: 16
  });
  EX.shop = function (X) {
    var W = X.W, H = X.H, y = 78, m = 36, mid = W / 2 + 4, sp = X.t.sp || 32, col, yy, n = 0;
    var it = [['Arroz 5 kg', 'Feijão', 'Macarrão', 'Azeite', 'Café', 'Leite', 'Ovos', 'Pão integral', 'Queijo', 'Banana', 'Tomate', 'Cebola', 'Alface', 'Frango', 'Detergente', 'Papel higiênico', 'Sabão em pó'], ['Água sanitária', 'Esponjas', 'Sacos de lixo', 'Iogurte', 'Manteiga', 'Maçã', 'Batata', 'Cenoura', 'Biscoito', 'Suco', 'Pilhas']];
    for (col = 0; col < 2; col++) { n = 0; for (yy = y + 26; yy < H - 40 && n < it[col].length; yy += sp, n++) { var x = col ? mid : m; hw(X, it[col][n], x + 24, yy - 3, Math.min(18, sp * 0.55), mid - m - 40, 'left', n % 4 === 1 ? X.soft : X.ink); if (n % 4 === 1) check(X, x + 7, yy - 7, 12); } }
  };
  EX.cols2 = function (X) {
    var t = X.t, sp = t.sp || 28, top = 70, m = 30, mid = X.W / 2, y, i = 0, w = mid - 12 - m;
    var tx = ['Gestão da qualidade', '', 'A qualidade começa no processo.', 'Medir, analisar e agir.', '', 'Ferramentas:', '• Pareto', '• Ishikawa', '• 5 Porquês', '• FMEA', '', 'PDCA: planejar, fazer,', 'checar e agir.', '', 'Cada ciclo melhora o padrão.', '', '', 'Indicadores', '', 'PPM = defeitos por milhão', 'de peças produzidas.', '', 'Acompanhar toda semana.', 'Meta de dezembro: 120.', '', 'Resultado: 98 PPM.'];
    for (y = top; y < X.H - 20; y += sp, i++) { if (tx[i]) hw(X, tx[i], m + 4, y - 7, Math.min(19, sp * 0.62), w - 6); }
    var rest = ['Revisão para a prova', '', 'Cp = (LSE − LIE) / 6σ', 'Cpk = menor entre:', '(LSE − média) / 3σ', '(média − LIE) / 3σ', '', 'Exemplo: Cpk = 1,45', 'Processo capaz.', '', 'Cpk < 1,00 exige ação:', 'investigar e reduzir', 'a variação.'];
    i = 0; for (y = top; y < X.H - 20 && i < rest.length; y += sp, i++) if (rest[i]) hw(X, rest[i], mid + 16, y - 7, Math.min(19, sp * 0.62), w - 6);
  };
  EX.xy = function (X) {
    var c = X.c, sp = X.t.sp || 20, cx = Math.round(X.W / 2 / sp) * sp, cy = Math.round(X.H / 2 / sp) * sp, i;
    c.beginPath(); for (i = -9; i <= 9; i += 0.25) { var px = cx + i * sp, py = cy - (i * i * 0.25 - 4) * sp; if (i === -9) c.moveTo(px, py); else c.lineTo(px, py); } stroke(X, '#2f6fdb', 2.6);
    c.beginPath(); c.moveTo(cx - 9 * sp, cy + 6 * sp); c.lineTo(cx + 9 * sp, cy - 6 * sp); stroke(X, '#d33', 2.2);
    [[-4, 0], [4, 0], [0, 4]].forEach(function (p) { c.beginPath(); c.arc(cx + p[0] * sp, cy - p[1] * sp, 5, 0, 6.2832); c.fillStyle = X.ink; c.fill(); });
    hw(X, 'f(x) = x²/4 − 4', cx - 9 * sp, cy + 3 * sp, 19, 0, 'left', '#2f6fdb'); hw(X, 'g(x) = 2x/3', cx + 4 * sp, cy + 3 * sp, 19, 0, 'left', '#d33');
    hw(X, 'raízes: x = −4 e x = 4', cx - 9 * sp, cy + 9 * sp, 19);
  };
  EX.hex = function (X) {
    var c = X.c, s = X.t.sp || 24, hh = s * 0.866, r = 4, y = s + r * hh * 1.5, x = (r % 2 ? hh : 0) + 5 * hh * 2, k, pts = [];
    for (k = 0; k < 6; k++) { var a = Math.PI / 6 + k * Math.PI / 3; pts.push([x + s * Math.cos(a), y + s * Math.sin(a)]); }
    c.beginPath(); pts.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.closePath(); stroke(X, X.ink, 2.6);
    c.beginPath(); for (k = 0; k < 6; k += 2) { var p1 = pts[k], p2 = pts[k + 1], f = 0.18; c.moveTo(p1[0] + (x - p1[0]) * f * 1.8 + (p2[0] - p1[0]) * 0.12, p1[1] + (y - p1[1]) * f * 1.8 + (p2[1] - p1[1]) * 0.12); c.lineTo(p2[0] + (x - p2[0]) * f * 1.8 - (p2[0] - p1[0]) * 0.12, p2[1] + (y - p2[1]) * f * 1.8 - (p2[1] - p1[1]) * 0.12); } stroke(X, X.ink, 2);
    c.beginPath(); c.moveTo(pts[3][0], pts[3][1]); c.lineTo(pts[3][0] - s * 1.0, pts[3][1] + s * 0.2); stroke(X, X.ink, 2.6);
    hw(X, 'OH', pts[3][0] - s * 1.0 - 6, pts[3][1] + s * 0.2 + 8, 22, 0, 'right');
    hw(X, 'Fenol (C₆H₅OH)', x - s * 5, y - s * 3.6, 22); hw(X, 'anel aromático + hidroxila', x - s * 5, y - s * 2.4, 18);
  };
  EX.calli = function (X) {
    var c = X.c, u = X.t.sp || 20, blk = u * 5 + u * 1.8, y, n = 0, W = X.W, H = X.H;
    for (y = 70; y + blk < H - 20; y += blk, n++) {
      var base = y + u * 3;
      c.save(); c.globalAlpha = n === 0 ? 1 : 0.28; c.font = 'italic ' + Math.round(u * 2.1) + 'px "Palatino Linotype",Georgia,serif'; c.fillStyle = X.ink; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      c.fillText('Qualidade e disciplina', 40, base, W - 80); c.restore();
    }
  };
  EX.music = function (X) {
    var c = X.c, sp = X.t.sp || 11, gap = sp * 5, y = 70, W = X.W, H = X.H, n = 0, ps = [[4, 6, 8, 6, 4, 2, 4, 4], [5, 7, 9, 7, 5, 3, 5, 5]], k;
    while (y + sp * 4 < H - 40) {
      if (n < 2) {
        c.font = '700 ' + sp * 3.4 + 'px Georgia,serif'; c.fillStyle = X.ink; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText('G', 48, y + sp * 3);
        c.font = '700 ' + sp * 1.6 + 'px Georgia,serif'; c.fillText('4', 84, y + sp * 1.6); c.fillText('4', 84, y + sp * 3.6);
        for (k = 0; k < 8; k++) {
          var nx = 120 + k * ((W - 200) / 8), ny = y + sp * 4 - ps[n][k] * sp / 2, up = ps[n][k] < 6;
          c.beginPath(); c.ellipse(nx, ny, sp * 0.62, sp * 0.46, -0.35, 0, 6.2832); c.fillStyle = X.ink; c.fill();
          c.beginPath(); c.moveTo(up ? nx + sp * 0.58 : nx - sp * 0.58, ny); c.lineTo(up ? nx + sp * 0.58 : nx - sp * 0.58, ny + (up ? -sp * 3 : sp * 3)); stroke(X, X.ink, 1.4);
          if (ps[n][k] <= 0 || ps[n][k] >= 10) { c.beginPath(); c.moveTo(nx - sp, ny); c.lineTo(nx + sp, ny); stroke(X, X.ink, 1.2); }
        }
        c.beginPath(); c.moveTo(W - 40, y); c.lineTo(W - 40, y + sp * 4); stroke(X, X.ink, 2);
      }
      n++; y += sp * 4 + gap;
    }
  };

  /* ---------- desenho e entrada ---------- */
  function ink(bg) { return Tpl.isDark(bg) ? '#a9c9ff' : '#1d3b8f'; }

  /* desenha o exemplo preenchido no contexto (fundo + modelo + conteúdo) */
  Tpl.drawExample = function (ctx, W, H, tpl, bg, minW) {
    tpl = tpl || { id: 'blank' };
    var dk = Tpl.isDark(bg || '#fff');
    ctx.save(); ctx.fillStyle = bg || '#ffffff'; ctx.fillRect(0, 0, W, H); ctx.restore();
    var R = Tpl.rec.start();
    try { Tpl.draw(ctx, W, H, tpl, bg, { date: new Date(2026, 11, 21), reminders: [] }, minW || 0); } finally { Tpl.rec.stop(); }
    var fn = EX[tpl.id];
    if (!fn) return false;
    var X = { c: ctx, W: W, H: H, t: tpl, R: R, dk: dk, ink: ink(bg || '#fff'), soft: dk ? 'rgba(255,255,255,0.55)' : '#8a94a6' };
    ctx.save();
    try { fn(X); } catch (e) { if (G.console) G.console.warn('exemplo', tpl.id, e); }
    ctx.restore();
    return true;
  };
  Tpl.hasExample = function (id) { return !!EX[id]; };
})(typeof window !== 'undefined' ? window : globalThis);
