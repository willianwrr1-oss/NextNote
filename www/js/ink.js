/* Converte escrita à mão (traços) em texto digitado, com fonte, tamanho e cor pré-definidos.
   Reconhecimento: ML Kit Digital Ink (no app Android). No navegador não há reconhecedor. */
(function (G) {
  'use strict';
  var U = G.UI, h = U.h, I = U.icon;
  var FONTS = [['sans', 'Sans-serif'], ['serif', 'Com serifa'], ['mono', 'Monoespaçada'], ['hand', 'Manuscrita']];
  var COLORS = ['#1a1a1a', '#1e3a8a', '#b3261e', '#0b7a4b', '#6d28d9', '#6b7280'];

  function conv() {
    var c = (G.App.S().conv) || {};
    return { ff: c.ff || 'sans', fs: c.fs || 20, auto: !!c.auto, b: !!c.b, i: !!c.i, c: c.c || '#1a1a1a' };
  }
  function saveConv(c) { G.App.S().conv = c; G.App.save(); }

  function bbox(pts) {
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (var i = 0; i < pts.length; i += 3) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); y0 = Math.min(y0, pts[i + 1]); y1 = Math.max(y1, pts[i + 1]); }
    return { x0: x0, y0: y0, x1: x1, y1: y1 };
  }

  /* separa os traços em linhas de escrita (de cima para baixo); dentro de cada linha vale a ordem em que foram escritos */
  function groupLines(strokes) {
    var items = strokes.map(function (s, n) { var b = bbox(s.pts); return { s: s, n: n, b: b, cy: (b.y0 + b.y1) / 2 }; });
    items.sort(function (a, b) { return a.cy - b.cy; });
    var lines = [];
    /* altura típica de um traço (mediana): o traço comprido de uma letra (um "/" ou "l" alto) não pode juntar duas linhas, por isso agrupa pelo centro */
    var hs = items.map(function (it) { return it.b.y1 - it.b.y0; }).sort(function (a, b) { return a - b; });
    var med = hs[Math.floor(hs.length / 2)] || 20, thr = Math.max(24, med * 1.0);
    items.forEach(function (it) {
      var best = null, bd = 1e9;
      for (var k = 0; k < lines.length; k++) { var d = Math.abs(it.cy - lines[k].cy); if (d <= thr && d < bd) { best = lines[k]; bd = d; } }
      if (!best) { best = { y0: it.b.y0, y1: it.b.y1, items: [], cy: it.cy }; lines.push(best); }
      best.items.push(it); best.y0 = Math.min(best.y0, it.b.y0); best.y1 = Math.max(best.y1, it.b.y1);
      best.cy = best.items.reduce(function (a, q) { return a + q.cy; }, 0) / best.items.length;
    });
    lines.sort(function (a, b) { return a.y0 - b.y0; });
    /* pingos e acentos soltos bem acima/abaixo: juntam-se à linha vizinha mais próxima */
    function lx(L) { var a = 1e9, b = -1e9; L.items.forEach(function (it) { a = Math.min(a, it.b.x0); b = Math.max(b, it.b.x1); }); return [a, b]; }
    var maxH = 0; lines.forEach(function (L) { maxH = Math.max(maxH, L.y1 - L.y0); });
    for (var q = lines.length - 1; q >= 0; q--) {
      var L = lines[q];
      if (lines.length < 2 || L.y1 - L.y0 > 0.3 * maxH) continue;
      var bi = -1, bd = 1e9, xr = lx(L);
      lines.forEach(function (N, k) {
        if (k === q) return;
        var gap = Math.max(N.y0 - L.y1, L.y0 - N.y1, 0), nx = lx(N);
        if (gap < 1.2 * Math.max(N.y1 - N.y0, 16) && xr[1] >= nx[0] - 10 && xr[0] <= nx[1] + 10 && gap < bd) { bd = gap; bi = k; }
      });
      if (bi >= 0) {
        var N = lines[bi]; N.items = N.items.concat(L.items); N.y0 = Math.min(N.y0, L.y0); N.y1 = Math.max(N.y1, L.y1);
        lines.splice(q, 1);
      }
    }
    return lines.map(function (L) {
      L.items.sort(function (a, b) { return a.n - b.n; });
      var x0 = 1e9, x1 = -1e9;
      L.items.forEach(function (it) { x0 = Math.min(x0, it.b.x0); x1 = Math.max(x1, it.b.x1); });
      return { x0: x0, x1: x1, y0: L.y0, y1: L.y1, strokes: L.items.map(function (it) { return it.s; }) };
    });
  }

  /* formato para o plugin nativo: pontos [x, y, t, x, y, t…] com tempo sintético */
  function toNative(lines) {
    return lines.map(function (L) {
      var t = 0;
      return {
        w: Math.max(1, L.x1 - L.x0), h: Math.max(1, L.y1 - L.y0),
        strokes: L.strokes.map(function (s) {
          var flat = [];
          for (var i = 0; i < s.pts.length; i += 3) { flat.push(Math.round(s.pts[i] * 10) / 10, Math.round(s.pts[i + 1] * 10) / 10, t); t += 12; }
          t += 350;
          return flat;
        })
      };
    });
  }

  /* vocabulário conhecido: siglas/palavras do usuário e da página; serve para escolher entre as alternativas do reconhecedor */
  function vocab(extraText) {
    var set = {}, PT = G.PtBR || {};
    function add(w) { w = String(w || '').toLowerCase(); if (w.length > 1) set[w] = 1; }
    Object.keys(PT.DICT || {}).forEach(function (k) { k.split(/\s+/).forEach(add); });
    var dw = (G.App && G.App.S().dictWords) || {};
    Object.keys(dw).forEach(function (k) { k.split(/\s+/).forEach(add); String(dw[k]).split(/\s+/).forEach(add); });
    String(extraText || '').split(/[^A-Za-zÀ-ÖØ-öø-ÿ0-9]+/).forEach(add);
    return set;
  }
  function norm(w) { return w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function pickCandidate(list, V, plainV) {
    if (!list || !list.length) return '';
    var best = list[0], bs = -1;
    list.forEach(function (c, i) {
      var ws = c.split(/\s+/).filter(Boolean), hit = 0;
      ws.forEach(function (w) { var k = w.toLowerCase().replace(/[^A-Za-zÀ-ÖØ-öø-ÿ0-9]/g, ''); if (V[k] || plainV[norm(k)]) hit++; });
      var sc = hit - i * 0.35;
      if (sc > bs + 1e-9) { bs = sc; best = c; }
    });
    return best;
  }
  /* aplica a escolha por vocabulário e corrige siglas (ssa → SSA) */
  function refine(r, extraText) {
    var V = vocab(extraText), plain = {}; Object.keys(V).forEach(function (k) { plain[norm(k)] = 1; });
    var out = (r.lines || []).map(function (t, i) {
      var c = r.cands && r.cands[i] && r.cands[i].length ? pickCandidate(r.cands[i], V, plain) : t;
      return (G.PtBR && G.PtBR.dictionary) ? G.PtBR.dictionary(c, (G.App && G.App.S().dictWords) || {}) : c;
    });
    return { lines: out, cands: r.cands };
  }
  function pageWords(eng) {
    try { return eng.getPage().objs.filter(function (o) { return o.t === 'tx' && o.txt; }).map(function (o) { return o.txt; }).join(' '); } catch (e) { return ''; }
  }

  function autoSize(lines) {
    var hs = lines.map(function (L) { return L.y1 - L.y0; }).sort(function (a, b) { return a - b; });
    var med = hs[Math.floor(hs.length / 2)] || 30;
    return Math.max(12, Math.min(48, Math.round(med * 0.62)));
  }


  /* imagem PNG com a escrita (fundo branco, traço preto) para o Claude ler */
  function renderPng(strokes) {
    var bb = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
    strokes.forEach(function (s) { var b = bbox(s.pts); bb.x0 = Math.min(bb.x0, b.x0); bb.y0 = Math.min(bb.y0, b.y0); bb.x1 = Math.max(bb.x1, b.x1); bb.y1 = Math.max(bb.y1, b.y1); });
    var w = Math.max(1, bb.x1 - bb.x0), hh = Math.max(1, bb.y1 - bb.y0), sc = Math.max(0.5, Math.min(2, 1000 / Math.max(w, hh))), pad = 24;
    var cv = document.createElement('canvas'); cv.width = Math.ceil(w * sc + pad * 2); cv.height = Math.ceil(hh * sc + pad * 2);
    var c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
    c.strokeStyle = '#000'; c.lineWidth = Math.max(2.5, 2.2 * sc); c.lineCap = 'round'; c.lineJoin = 'round';
    strokes.forEach(function (s) {
      c.beginPath();
      for (var i = 0; i < s.pts.length; i += 3) { var x = (s.pts[i] - bb.x0) * sc + pad, y = (s.pts[i + 1] - bb.y0) * sc + pad; if (i) c.lineTo(x, y); else c.moveTo(x, y); }
      if (s.pts.length === 3) c.lineTo((s.pts[0] - bb.x0) * sc + pad + 0.1, (s.pts[1] - bb.y0) * sc + pad);
      c.stroke();
    });
    return new Promise(function (res, rej) { cv.toBlob(function (b) { b ? res(b) : rej(new Error('Não consegui montar a imagem')); }, 'image/png'); });
  }
  function claudeRecognize(strokes, expectedLines, tier, onText) {
    var use = G.claude && G.claude.use;
    if (!use) return Promise.reject(new Error('sem-claude'));
    return G.claude.use('sample').then(function (sample) {
      if (!sample) throw new Error('sem-claude');
      return Promise.resolve(sample.limits ? sample.limits() : {}).then(function (lim) {
        if (lim && lim.images === false) throw new Error('sem-claude');
        return renderPng(strokes).then(function (png) {
          var prompt = 'A imagem tem escrita à mão em português do Brasil (letra de forma ou cursiva), traço preto sobre fundo branco. ' +
            'Transcreva fielmente o que está escrito: uma linha escrita vira uma linha da resposta (são ' + expectedLines + ' linha(s) provável(is)). ' +
            'Mantenha a ortografia e a acentuação como lidas, sem corrigir nem completar palavras. Se uma palavra for ilegível, dê o melhor palpite. ' +
            'Responda SOMENTE com o texto transcrito: sem aspas, sem comentários, sem formatação.';
          return sample(prompt, { images: [png], modelTier: tier || 'quick', cache: false, onText: onText });
        });
      });
    }).then(function (r) {
      var t = (r && r.text || '').replace(/^```[a-z]*\n?|```$/g, '').trim();
      return { lines: t ? t.split(/\r?\n/) : [] };
    });
  }

  function open(eng) {
    var strokes = eng.getInkStrokes();
    if (!strokes.length) { U.toast('Não há escrita à mão para converter'); return; }
    var lines = groupLines(strokes), C = conv(), native = G.Native && G.Native.isApp();
    var ids = strokes.map(function (s) { return s.id; });
    var bb = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
    lines.forEach(function (L) { bb.x0 = Math.min(bb.x0, L.x0); bb.x1 = Math.max(bb.x1, L.x1); bb.y0 = Math.min(bb.y0, L.y0); bb.y1 = Math.max(bb.y1, L.y1); });

    var ta = h('textarea', { class: 'dict-ta ink-ta', placeholder: 'O texto reconhecido aparece aqui. Você pode corrigir antes de inserir.', spellcheck: 'true', lang: 'pt-BR' });
    var status = h('div', { class: 'ink-status' }, 'Reconhecendo a escrita…');
    var fontSel = h('select', { class: 'inp' }, FONTS.map(function (f) { return h('option', { value: f[0], text: f[1] }); }));
    fontSel.value = C.ff;
    var size = h('input', { class: 'inp', type: 'number', min: 8, max: 96, step: 1, value: C.fs, style: 'width:76px' });
    var autoCb = h('input', { type: 'checkbox' }); autoCb.checked = C.auto;
    var bB = h('button', { class: 'btn ' + (C.b ? 'primary' : ''), html: '<b>N</b>', title: 'Negrito' });
    var iB = h('button', { class: 'btn ' + (C.i ? 'primary' : ''), html: '<i>I</i>', title: 'Itálico' });
    bB.addEventListener('click', function () { C.b = !C.b; bB.classList.toggle('primary', C.b); preview(); });
    iB.addEventListener('click', function () { C.i = !C.i; iB.classList.toggle('primary', C.i); preview(); });
    var sw = h('div', { class: 'ink-sw' }, COLORS.map(function (c) {
      var b = h('button', { class: 'ink-c' + (c === C.c ? ' on' : ''), style: 'background:' + c, 'aria-label': c });
      b.addEventListener('click', function () { C.c = c; Array.prototype.forEach.call(sw.children, function (x) { x.classList.toggle('on', x === b); }); preview(); });
      return b;
    }));
    var prev = h('div', { class: 'ink-prev' });
    function curSize() { return autoCb.checked ? autoSize(lines) : Math.max(8, Math.min(96, parseInt(size.value, 10) || 20)); }
    function preview() {
      var fs = Math.min(curSize(), 30);
      prev.style.fontFamily = G.Render ? G.Render.FONTS[fontSel.value] : '';
      prev.style.fontSize = fs + 'px'; prev.style.fontWeight = C.b ? '700' : '400'; prev.style.fontStyle = C.i ? 'italic' : 'normal'; prev.style.color = C.c;
      prev.textContent = (ta.value.split('\n')[0] || 'Pré-visualização do texto').slice(0, 60);
      size.disabled = autoCb.checked;
    }
    [fontSel, size, autoCb, ta].forEach(function (el) { el.addEventListener('input', preview); el.addEventListener('change', preview); });

    function build(mode) {
      var txt = ta.value.replace(/\s+$/, '');
      if (!txt) { U.toast('Ainda não há texto para inserir'); return false; }
      C.ff = fontSel.value; C.fs = parseInt(size.value, 10) || 20; C.auto = autoCb.checked; saveConv(C);
      var fs = curSize(), pw = eng.getPage().w, x = bb.x0, w = Math.max(220, Math.min(pw - x - 24, (bb.x1 - bb.x0) * 1.12));
      if (x + w > pw - 12) x = Math.max(12, pw - 12 - w);
      var y = mode === 'replace' ? bb.y0 : bb.y1 + 14;
      eng.replaceWithText(mode === 'replace' ? ids : [], { x: x, y: y, w: w, txt: txt, fs: fs, c: C.c, ff: C.ff, b: C.b, i: C.i });
      U.toast(mode === 'replace' ? 'Escrita convertida em texto' : 'Texto inserido abaixo da escrita');
      return true;
    }

    var body = h('div', { class: 'dict ink' },
      h('p', { class: 'msg' }, lines.length + (lines.length === 1 ? ' linha' : ' linhas') + ' de escrita (' + strokes.length + ' traços). Confira o texto e escolha o formato.'),
      ta, status,
      h('div', { class: 'ink-fmt' }, h('label', null, 'Fonte', fontSel), h('label', null, 'Tamanho', size), h('label', { class: 'ink-auto' }, autoCb, h('span', null, 'Automático (pela altura da letra)')), bB, iB),
      h('div', { class: 'ink-fmt' }, h('span', { class: 'rl' }, 'Cor'), sw),
      prev);
    var mod = U.modal('Converter escrita em texto', body, { cls: 'dict-modal', sticky: true, buttons: [
      { text: 'Cancelar', cls: 'ghost' },
      { text: 'Inserir abaixo', keep: true, onclick: function () { if (build('below')) mod.close(); return false; } },
      { text: 'Substituir escrita', cls: 'primary', keep: true, onclick: function () { if (build('replace')) mod.close(); return false; } }
    ] });
    preview();

    function fill(r, via) {
      var out = (r && r.lines || []).map(function (t) { return (t || '').trim(); }).filter(Boolean);
      ta.value = out.join('\n');
      status.textContent = out.length ? 'Texto reconhecido' + (via ? ' (' + via + ')' : '') + '. Corrija o que for preciso antes de inserir.' : 'Não consegui reconhecer a escrita. Tente selecionar menos texto ou escrever mais separado.';
      preview();
    }
    var again = h('button', { class: 'btn', text: 'Ler de novo com mais precisão (mais lento)', style: 'display:none;margin-top:8px', onclick: function () { again.style.display = 'none'; viaClaude('', 'default'); } });
    status.parentNode.insertBefore(again, status.nextSibling);
    function viaClaude(prevErr, tier) {
      status.textContent = tier === 'default' ? 'Lendo com mais precisão…' : 'Lendo a escrita com o Claude… (na primeira vez ele pede sua permissão)';
      claudeRecognize(strokes, lines.length, tier, function (t) {
        var txt = t && t.text; if (txt && !/^Thinking/i.test(txt)) { ta.value = txt; preview(); }
      }).then(function (r) { fill(r, tier === 'default' ? 'Claude, modo preciso' : 'Claude, modo rápido'); if (tier !== 'default') again.style.display = ''; }).catch(function (e) {
        var msg = e && e.message === 'sem-claude' ? 'Não há reconhecedor disponível aqui.' : 'Falha ao ler a escrita (' + ((e && (e.message || e.code)) || 'erro') + ').';
        status.textContent = (prevErr ? prevErr + ' ' : '') + msg;
      });
    }
    if (native) {
      status.textContent = 'Reconhecendo no aparelho… na primeira vez o app baixa o idioma português (precisa de internet).';
      G.Native.inkRecognize(toNative(lines), 'pt-BR').then(function (r) { fill(refine(r, pageWords(eng)), 'no aparelho'); })
        .catch(function (e) { status.textContent = (e && e.message) || 'Falha no reconhecimento do aparelho.'; });
    } else viaClaude('', 'quick');
  }
  /* reconhece sem abrir janela (usado pelo índice de busca): devolve o texto corrido */
  function recognize(strokes) {
    var lines = groupLines(strokes);
    if (!lines.length) return Promise.resolve('');
    var p = (G.Native && G.Native.isApp()) ? G.Native.inkRecognize(toNative(lines), 'pt-BR') : claudeRecognize(strokes, lines.length, 'quick', function () {});
    return p.then(function (r) { r = (r && r.cands) ? refine(r, '') : r; return (r && r.lines || []).map(function (t) { return (t || '').trim(); }).filter(Boolean).join(' \n '); });
  }
  G.Ink = { _refine: refine, recognize: recognize, open: open, groupLines: groupLines, _toNative: toNative };
})(window);
