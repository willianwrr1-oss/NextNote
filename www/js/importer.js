/* Importar PDF ou imagem como fundo de página (travado) para anotar por cima.
   PDF: pdf.js empacotado em vendor/ (funciona sem internet). Cada página do PDF vira uma página do
   caderno com o tamanho proporcional e a imagem em page.bgImg; o texto do PDF vai em page.pdfText (busca). */
(function (G) {
  'use strict';
  var U = G.UI, h = U.h, I = U.icon;
  var Imp = G.Imp = {}, pdfjs = null;

  function base() { return new URL('vendor/', document.baseURI).href; }
  async function loadPdfJs() {
    if (pdfjs) return pdfjs;
    var m = await import(base() + 'pdfjs.js');
    m.GlobalWorkerOptions.workerSrc = base() + 'pdfjs.worker.js';
    return (pdfjs = m);
  }
  function pick(accept) {
    return new Promise(function (res) {
      var f = h('input', { type: 'file', accept: accept, style: 'display:none' });
      f.addEventListener('change', function () { res(f.files && f.files[0] || null); f.remove(); });
      document.body.appendChild(f); f.click();
    });
  }
  function isPdf(f) { return /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name); }
  function baseName(f) { return f.name.replace(/\.[^.]+$/, ''); }
  /* tamanho da página do caderno: largura de A4 (794) em retrato, 1123 em paisagem, mantendo a proporção */
  function fitSize(ar) { /* ar = largura/altura */
    return ar <= 1 ? { w: 794, h: Math.round(794 / ar) } : { w: 1123, h: Math.round(1123 / ar) };
  }
  function toJpeg(cv, q) { return cv.toDataURL('image/jpeg', q || 0.82); }

  /* ---- imagem ---- */
  function loadImage(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () { URL.revokeObjectURL(url); res(im); };
      im.onerror = function () { URL.revokeObjectURL(url); rej(new Error('imagem')); };
      im.src = url;
    });
  }
  async function imagePage(file) {
    var im = await loadImage(file), k = Math.min(1, 2200 / Math.max(im.naturalWidth, im.naturalHeight));
    var cv = document.createElement('canvas'); cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k);
    var c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(im, 0, 0, cv.width, cv.height);
    var sz = fitSize(cv.width / cv.height), p = G.Store.newPage({ w: sz.w, h: sz.h });
    p.bgImg = { src: toJpeg(cv, 0.86) }; p.title = baseName(file); return p;
  }

  /* ---- PDF ---- */
  function parseRange(txt, n) {
    var out = [], seen = {};
    String(txt || '').split(/[,;\s]+/).forEach(function (part) {
      if (!part) return; var m = /^(\d+)(?:-(\d+))?$/.exec(part); if (!m) return;
      var a = +m[1], b = m[2] ? +m[2] : a; if (a > b) { var t = a; a = b; b = t; }
      for (var i = Math.max(1, a); i <= Math.min(n, b); i++) if (!seen[i]) { seen[i] = 1; out.push(i); }
    });
    return out;
  }
  Imp.parseRange = parseRange;
  async function renderPdfPages(pdf, nums, quality, onProg) {
    var pages = [];
    for (var q = 0; q < nums.length; q++) {
      if (onProg) onProg(q, nums.length);
      var pg = await pdf.getPage(nums[q]), v1 = pg.getViewport({ scale: 1 }), sz = fitSize(v1.width / v1.height);
      var sc = sz.w / v1.width * quality, vp = pg.getViewport({ scale: sc });
      var cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
      var c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
      await pg.render({ canvasContext: c, viewport: vp }).promise;
      var text = ''; try { var tc = await pg.getTextContent(); text = tc.items.map(function (i) { return i.str; }).join(' ').replace(/\s+/g, ' ').trim(); } catch (e) {}
      var p = G.Store.newPage({ w: sz.w, h: sz.h }); p.bgImg = { src: toJpeg(cv, 0.84) }; if (text) p.pdfText = text.slice(0, 20000);
      p.title = ''; pages.push(p); pg.cleanup(); cv.width = cv.height = 0;
    }
    if (onProg) onProg(nums.length, nums.length);
    return pages;
  }

  /* abre o seletor, mostra opções e devolve { name, pages } (páginas ainda não gravadas) */
  Imp.choose = async function (file) {
    file = file || await pick('application/pdf,.pdf,image/*'); if (!file) return null;
    if (!isPdf(file)) {
      try { var p = await imagePage(file); return { name: baseName(file), pages: [p] }; } catch (e) { U.toast('Não consegui abrir essa imagem', 3500); return null; }
    }
    var lib, pdf;
    var wait = U.modal('Importar PDF', h('p', { class: 'msg' }, 'Abrindo o arquivo…'), { cls: 'small', sticky: true });
    try { lib = await loadPdfJs(); pdf = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), standardFontDataUrl: base() + 'standard_fonts/', isEvalSupported: false }).promise; }
    catch (e) { wait.close(); U.toast('Não consegui abrir esse PDF' + (e && e.name === 'PasswordException' ? ' (protegido por senha)' : ''), 4500); return null; }
    wait.close();
    var n = pdf.numPages, MAXP = 120;
    return new Promise(function (resolve) {
      var range = h('input', { class: 'inp', type: 'text', value: n > MAXP ? '1-' + MAXP : '1-' + n, placeholder: 'Ex.: 1-5, 8, 12' });
      var q = 1.6;
      var qSeg = U.seg([{ v: 1.2, t: 'Leve' }, { v: 1.6, t: 'Normal' }, { v: 2.2, t: 'Alta' }], q, function (v) { q = +v; });
      var body = h('div', { class: 'form' },
        h('p', { class: 'note' }, file.name + ' · ' + n + (n === 1 ? ' página' : ' páginas')),
        h('label', { class: 'fld' }, h('span', null, 'Páginas a importar'), range),
        h('div', { class: 'fld' }, h('span', null, 'Qualidade da imagem'), qSeg),
        h('p', { class: 'note' }, 'Cada página vira uma página do caderno, com o PDF travado ao fundo para você escrever por cima. PDFs grandes ocupam mais espaço: use um intervalo se só precisa de parte.'));
      var done = false;
      U.modal('Importar PDF', body, { cls: 'small', sticky: true, buttons: [
        { text: 'Cancelar', cls: 'ghost', onclick: function () { if (!done) { done = true; try { pdf.destroy(); } catch (e) {} resolve(null); } } },
        { text: 'Importar', cls: 'primary', onclick: function () {
          var nums = parseRange(range.value, n);
          if (!nums.length) { U.toast('Intervalo de páginas inválido'); return false; }
          if (nums.length > MAXP) { U.toast('No máximo ' + MAXP + ' páginas por vez'); return false; }
          done = true;
          var bar = h('div', { class: 'imp-bar' }, h('i')), txt = h('p', { class: 'msg' }, 'Preparando…');
          var pm = U.modal('Importando PDF', h('div', null, txt, bar), { cls: 'small', sticky: true });
          renderPdfPages(pdf, nums, q, function (a, b) { txt.textContent = 'Página ' + Math.min(a + 1, b) + ' de ' + b; bar.firstChild.style.width = (a / b * 100) + '%'; })
            .then(function (pages) { pm.close(); try { pdf.destroy(); } catch (e) {} resolve({ name: baseName(file), pages: pages }); })
            .catch(function () { pm.close(); U.toast('Falhou ao ler as páginas do PDF', 4000); resolve(null); });
        } }] });
    });
  };

  /* caderno novo a partir do arquivo */
  Imp.fitSize = fitSize;
  Imp.newNotebook = async function () {
    var r = await Imp.choose(); if (!r) return;
    Imp.notebookFrom(r);
  };
  Imp.notebookFrom = function (r) {
    var COV = G.App.COVERS, ids = [];
    r.pages.forEach(function (p) { ids.push(p.id); });
    var nb = { id: G.Store.uid(), name: r.name, color: COV[Math.floor(Math.random() * COV.length)], created: Date.now(), mod: Date.now(), pages: ids, paper: 'A4', orient: 'portrait', bg: '#ffffff', tpl: 'blank', tplo: { id: 'blank' } };
    G.Store.discardDraft(); G.Store.beginDraft(nb);
    for (var i = 0; i < r.pages.length; i++) G.Store.savePage(r.pages[i], true);
    G.App.save(); G.App.openNotebook(nb.id);
    U.toast(r.pages.length + (r.pages.length === 1 ? ' página importada' : ' páginas importadas') + '. Toque em Salvar para guardar o caderno.', 4500);
  };
  Imp.text = function (p) { return p.pdfText || ''; };
})(window);
