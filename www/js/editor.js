/* Editor: barra de ferramentas, popovers de caneta/cor/espessura, páginas, formato da página, agenda do dia. */
(function (G) {
  'use strict';
  var U = G.UI, h = U.h, I = U.icon, App = G.App, Tpl = G.Tpl, Al = G.Alerts, R = G.Render;
  var pad = Tpl.pad;

  var ed, eng, host, stage, pop, selBar, stripEl, titleEl, pageLbl, zoomLbl, undoB, redoB, palmB, bellB, toolsEl, saveB, micB, favB;
  var cur = null, pages = [], idx = 0, toolBtns = {}, openTool = null, thumbTimer = 0, toolSave = 0;

  var BASIC = ['#1a1a1a', '#4d4d4d', '#8c8c8c', '#ffffff', '#e53935', '#fb8c00', '#fdd835', '#43a047', '#00acc1', '#1e88e5', '#3949ab', '#8e24aa', '#d81b60', '#6d4c41'];
  var PASTEL = ['#ffcdd2', '#ffe0b2', '#fff9c4', '#c8e6c9', '#b2ebf2', '#bbdefb', '#d1c4e9', '#f8bbd0', '#d7ccc8', '#cfd8dc', '#f0f4c3', '#ffccbc'];
  var NEON = ['#fff176', '#ffd54f', '#b9f6ca', '#69f0ae', '#80d8ff', '#40c4ff', '#ff80ab', '#ea80fc', '#ffab40', '#ff8a80'];
  var EARTH = ['#3e2723', '#5d4037', '#795548', '#a1887f', '#827717', '#558b2f', '#33691e', '#1b5e20', '#004d40', '#263238', '#1a237e', '#311b92'];
  var PALETTES = [['Básicas', BASIC], ['Pastéis', PASTEL], ['Marca-texto', NEON], ['Terra e frios', EARTH]];

  var TOOLS = [
    { id: 'pen', ic: 'pen', t: 'Caneta esferográfica', pen: 1, min: 0.5, max: 14, step: 0.1, presets: [1, 2.2, 4.5] },
    { id: 'fountain', ic: 'fountain', t: 'Caneta tinteiro (varia com pressão e velocidade)', pen: 1, min: 1, max: 18, step: 0.1, presets: [2, 3.2, 6] },
    { id: 'calli', ic: 'calli', t: 'Caligrafia (ponta chanfrada)', pen: 1, min: 2, max: 40, step: 0.5, presets: [4, 7, 14] },
    { id: 'pencil', ic: 'pencil', t: 'Lápis (textura de grafite)', pen: 1, min: 1, max: 16, step: 0.1, presets: [2, 3.5, 7] },
    { id: 'brush', ic: 'brush', t: 'Pincel', pen: 1, min: 3, max: 70, step: 0.5, presets: [8, 16, 30] },
    { id: 'marker', ic: 'marker', t: 'Marca-texto', pen: 1, min: 6, max: 70, step: 1, presets: [14, 20, 32] },
    '-',
    { id: 'eraser', ic: 'eraser', t: 'Borracha' },
    { id: 'lasso', ic: 'lasso', t: 'Laço: selecionar, mover e redimensionar' },
    { id: 'text', ic: 'text', t: 'Texto digitado' },
    { id: 'shape', ic: 'shape', t: 'Formas e linhas' },
    { id: 'hand', ic: 'hand', t: 'Mover a página' },
    { id: 'image', ic: 'image', t: 'Inserir imagem', action: 1 }
  ];

  App.editorRefreshExtras = function () { if (cur && cur.kind === 'day') eng.setExtras(extrasFor(pages[idx])); };
  App.refreshPalmBtn = function () {
    if (!palmB) return;
    var m = App.S().palm, lab = m === 'pen' ? 'Só caneta' : m === 'smart' ? 'Dedo + caneta' : 'Qualquer toque';
    palmB.querySelector('span').textContent = lab;
    palmB.classList.toggle('on', m === 'pen');
    palmB.title = m === 'pen' ? 'Rejeição de palma ligada: só a caneta escreve; os dedos movem e dão zoom, mas a palma é ignorada' : m === 'smart' ? 'O dedo também escreve, mas a palma é ignorada' : 'Qualquer toque escreve (sem rejeição de palma)';
  };
  App.tbPos = function () {
    var t = App.S().toolbar;
    if (t === 'auto' || !t) return (G.innerWidth < 720 && G.innerHeight > G.innerWidth) ? 'bottom' : 'left';
    return t;
  };
  var lastTb = null;
  G.addEventListener('resize', function () {
    if (!ed || App.S().toolbar !== 'auto') return;
    var t = App.tbPos(); if (t !== lastTb) { lastTb = t; App.applyToolbarPos(); }
  });
  App.applyToolbarPos = function () {
    if (!ed) return;
    ed.classList.remove('tb-left', 'tb-right', 'tb-bottom');
    ed.classList.add('tb-' + App.tbPos());
    ed.classList.toggle('tb-2c', !!App.S().toolCols2);
    ed.classList.toggle('top-2r', !!App.S().topRows2);
    closePop();
    setTimeout(function () { eng.resizeNow(); }, 30);
  };

  function extrasFor(p) {
    if (!cur) return null;
    if (cur.kind === 'day') return { date: Al.parseKey(cur.ref), reminders: Al.forDate(App.meta(), cur.ref) };
    return { date: new Date(), reminders: [] };
  }

  /* ===================================================================
     construção do editor
     =================================================================== */
  App.buildEditor = function () {
    ed = h('div', { id: 'editor', class: 'hidden' });
    var back = U.ibtn('back', 'Voltar', function () { closeEditor(); }, 'big');
    saveB = h('button', { class: 'btn primary save-nb hidden', html: I('check', 18) + '<span>Salvar</span>', onclick: function () { saveDraft(); } });
    titleEl = h('button', { class: 'ed-title', onclick: titleClick });
    undoB = U.ibtn('undo', 'Desfazer', function () { eng.undo(); });
    redoB = U.ibtn('redo', 'Refazer', function () { eng.redo(); });
    palmB = h('button', { class: 'pill', html: I('hand', 18) + '<span></span>', onclick: function () {
      var order = ['pen', 'smart', 'all'], cm = App.S().palm, nx = order[(order.indexOf(cm) + 1) % 3];
      App.setSetting('palm', nx);
      U.toast(nx === 'pen' ? 'Só a caneta escreve. A palma da mão é ignorada.' : nx === 'smart' ? 'Dedo e caneta escrevem; toques grandes (palma) são ignorados.' : 'Qualquer toque escreve.', 2800);
    } });
    micB = U.ibtn('mic', 'Ditar por voz', function () { if (G.Dictation) G.Dictation.open(eng); });
    var prev = U.ibtn('back', 'Página anterior', function () { goPage(idx - 1); });
    var next = U.ibtn('fwd', 'Próxima página', function () { goPage(idx + 1); });
    pageLbl = h('button', { class: 'pg-lbl', title: 'Mostrar páginas', onclick: toggleStrip });
    var addB = U.ibtn('plus', 'Nova página', addPage);
    var zout = U.ibtn('minus', 'Diminuir zoom', function () { eng.zoomBy(1 / 1.25); });
    zoomLbl = h('button', { class: 'zoom-lbl', title: 'Zoom', onclick: function (e) { zoomMenu(e.currentTarget); } }, '100%');
    var zin = U.ibtn('plus', 'Aumentar zoom', function () { eng.zoomBy(1.25); });
    bellB = U.ibtn('bell', 'Lembretes do dia', dayReminders, 'hide-nb');
    var fmtB = U.ibtn('layout', 'Formato e modelo da página', pageSettings);
    favB = U.ibtn('star', 'Favoritar esta página', function () {
      if (!cur) return; var pg = pages[idx]; var on = G.Lib.togglePageFav(cur.kind, cur.ref, pg.id);
      refreshFav(); U.toast(on ? 'Página adicionada aos favoritos' : 'Página removida dos favoritos');
    }, 'favb');
    var pagesB = U.ibtn('pages', 'Painel de páginas', toggleStrip);
    var expB = U.ibtn('export', 'Exportar PDF', function () { App.openExport(); });
    var moreB = U.ibtn('more', 'Mais opções', function (e) { moreMenu(e.currentTarget); });
    var topbar = h('header', { class: 'ed-top' }, back, titleEl, h('div', { class: 'grow' }), saveB, micB, palmB, h('div', { class: 'brk' }), h('div', { class: 'sepv' }), undoB, redoB,
      h('div', { class: 'sepv' }), prev, pageLbl, next, addB, h('div', { class: 'sepv hide-s' }), zout, zoomLbl, zin, h('div', { class: 'sepv hide-s' }), bellB, fmtB, favB, pagesB, expB, moreB);

    toolsEl = h('aside', { class: 'ed-tools' });
    TOOLS.forEach(function (t) {
      if (t === '-') { toolsEl.appendChild(h('div', { class: 'tsep' })); return; }
      var b = h('button', { class: 'tbtn', title: t.t, 'data-t': t.id, html: (G.ToolIcons.has(t.id) ? G.ToolIcons.svg(t.id, 32) : I(t.ic, 24)) });
      b.addEventListener('click', function () { toolClick(t); });
      toolBtns[t.id] = b; toolsEl.appendChild(b);
    });
    var colorB = h('button', { class: 'tbtn colorbtn', title: 'Cor e espessura da ferramenta ativa', html: '<i class="cbig"></i>' });
    colorB.addEventListener('click', function () { openPop(eng.getTool()); });
    toolsEl.appendChild(h('div', { class: 'grow' }));
    toolsEl.appendChild(colorB); toolBtns._color = colorB;

    host = h('div', { class: 'host' });
    selBar = h('div', { class: 'selbar hidden' });
    pop = h('div', { class: 'pop hidden' });
    stage = h('div', { class: 'ed-stage' }, host, selBar, pop);
    stripEl = h('aside', { class: 'ed-strip hidden' });
    ed.appendChild(topbar);
    ed.appendChild(h('div', { class: 'ed-main' }, toolsEl, stage, stripEl));
    document.getElementById('app').appendChild(ed);

    eng = App.eng = new G.Engine(host);
    var saved = App.meta().tools;
    if (saved) ['pen', 'fountain', 'calli', 'pencil', 'brush', 'marker', 'eraser', 'shape', 'text'].forEach(function (k) { if (saved[k]) Object.assign(eng.cfg[k], saved[k]); });
    App.applyEngine(); App.applyToolbarPos(); App.refreshPalmBtn();

    eng.on('change', function (p) {
      G.Store.savePage(p);
      if (cur) {
        cur.doc.mod = Date.now(); if (cur.kind === 'day') { cur.doc.has = pages.some(function (q) { return q.objs.length > 0; }); }
        App.save();
      }
      clearTimeout(thumbTimer); thumbTimer = setTimeout(updateThumb, 700);
    });
    eng.on('hist', function () { undoB.disabled = !eng.canUndo(); redoB.disabled = !eng.canRedo(); });
    eng.on('cktap', function (o, z) { if (o.t === 'tb') G.Tb.editCell(eng, o, z); else if (G.Smart.is(o.t)) G.Smart.edit(eng, o, z); else if (o.t === 'nd') editNode(o); else G.Ck.tap(eng, o, z); });
    eng.on('scribble', function () { U.toast('Objeto apagado pelo rabisco. Toque em desfazer para voltar', 3000); });
    eng.on('view', function (v) { zoomLbl.textContent = Math.round(v.s * 100) + '%'; });
    eng.on('tool', function () { refreshTools(); });
    eng.on('select', showSelBar);
    eng.on('textedit', function (on) { ed.classList.toggle('typing', on); });
    document.addEventListener('pointerdown', function (e) {
      if (!pop.classList.contains('hidden') && !pop.contains(e.target) && !e.target.closest('.tbtn') && !e.target.closest('.ed-top')) closePop();
    }, true);
    G.addEventListener('popstate', function () { if (!ed.classList.contains('hidden')) closeEditor(true); });
    eng.setTool('pen'); refreshTools();
  };

  /* ===================================================================
     abrir / fechar
     =================================================================== */
  function ensureDay(key) {
    var M = App.meta(), d = M.days[key];
    if (!d) {
      var pg = App.makePage('day'); G.Store.savePage(pg, true);
      d = M.days[key] = { pages: [pg.id], created: Date.now(), mod: Date.now(), has: false };
      App.save();
    }
    return d;
  }
  App.editorOpen = async function (kind, ref) {
    var M = App.meta(), doc;
    if (cur) await flushCur();
    if (kind === 'nb') { doc = M.notebooks.filter(function (n) { return n.id === ref; })[0]; var dr = G.Store.draftInfo(); if (!doc && dr && dr.nb.id === ref) doc = dr.nb; }
    else doc = ensureDay(ref);
    if (!doc) return;
    var list = [];
    for (var i = 0; i < doc.pages.length; i++) { var p = await G.Store.loadPage(doc.pages[i]); if (p) list.push(p); }
    if (!list.length) { var np = App.makePage(kind === 'day' ? 'day' : 'nb'); G.Store.savePage(np, true); doc.pages = [np.id]; list = [np]; }
    var wasOpen = !ed.classList.contains('hidden');
    cur = { kind: kind, ref: ref, doc: doc }; pages = list; idx = Math.min(doc.last || 0, list.length - 1);
    document.getElementById('home') && document.getElementById('home').classList.add('hidden');
    ed.classList.remove('hidden');
    ed.classList.toggle('is-day', kind === 'day');
    if (!wasOpen) { try { history.pushState({ ed: 1 }, ''); } catch (e) {} }
    closePop(); stripEl.classList.add('hidden');
    refreshDraftUI();
    setTimeout(function () { eng.resizeNow(); setPageIndex(idx, true); updateTitle(); renderStrip(); }, 20);
  };
  async function flushCur() {
    if (!cur) return;
    pages.forEach(function (p) { G.Store.savePage(p, true); });
    await G.Store.saveMeta(true);
  }
  function isDraft() { var d = G.Store.draftInfo(); return !!(d && cur && cur.kind === 'nb' && d.nb.id === cur.ref); }
  function refreshDraftUI() { if (saveB) saveB.classList.toggle('hidden', !isDraft()); ed.classList.toggle('is-draft', isDraft()); }
  function draftHasContent() { return pages.length > 1 || pages.some(function (p) { return p.objs.length > 0; }); }
  async function saveDraft() {
    if (!isDraft()) return;
    eng.endText();
    cur.doc.last = idx; cur.doc.mod = Date.now();
    pages.forEach(function (p) { G.Store.savePage(p); });
    var wasQuick = !!cur.doc.quickDraft;
    var saved = await G.Store.commitDraft();
    if (saved && saved !== cur.doc) { cur.doc = saved; cur.ref = saved.id; idx = Math.max(0, saved.pages.indexOf(pages[idx].id)); }
    refreshDraftUI(); updateTitle();
    U.toast(wasQuick ? 'Nota salva' : 'Caderno salvo');
  }
  async function closeEditor(fromPop) {
    if (!cur) { ed.classList.add('hidden'); return; }
    eng.endText(); eng.clearSelection();
    if (isDraft()) {
      if (!draftHasContent()) { G.Store.discardDraft(); pages = []; }
      else {
        if (fromPop === true) { try { history.pushState({ ed: 1 }, ''); } catch (e) {} }
        U.modal('Sair sem salvar?', h('p', { class: 'msg' }, (cur.doc.quickDraft ? 'Esta nota ainda não foi salva. Se sair agora, tudo o que você escreveu nela será perdido.' : 'Este caderno novo ainda não foi salvo. Se sair agora, tudo o que você escreveu nele será perdido.')), {
          sticky: true,
          buttons: [
            { text: 'Continuar editando', cls: 'ghost' },
            { text: 'Sair sem salvar', cls: 'danger', onclick: function () { G.Store.discardDraft(); pages = []; setTimeout(function () { closeEditor(false); }, 0); } },
            { text: 'Salvar e sair', cls: 'primary', onclick: function () { saveDraft().then(function () { closeEditor(false); }); } }
          ]
        });
        return;
      }
    }
    if (!fromPop) { try { if (history.state && history.state.ed) { history.back(); return; } } catch (e) {} }
    var M = App.meta();
    cur.doc.last = idx;
    await flushCur();
    if (cur.kind === 'day') { // não deixa páginas vazias de dias apenas visitados
      var d = cur.doc;
      if (d.pages.length === 1 && !pages[0].objs.length && !d.touched) { M.days[cur.ref] = undefined; delete M.days[cur.ref]; G.Store.dropPage(pages[0].id); App.save(); }
    }
    cur = null; pages = [];
    ed.classList.add('hidden'); closePop();
    G.Alerts.syncNative();
    App.showHome();
  }
  App.editorClose = closeEditor;

  function updateTitle() {
    if (!cur) return;
    if (cur.kind === 'nb') titleEl.innerHTML = I('notebook', 18) + '<b>' + esc(cur.doc.name) + '</b>';
    else {
      var d = Al.parseKey(cur.ref);
      titleEl.innerHTML = I('calendar', 18) + '<b>' + Tpl.DIAS[d.getDay()].split('-')[0].replace(/^./, function (s) { return s.toUpperCase(); }) + ', ' + d.getDate() + ' ' + Tpl.MESES[d.getMonth()].slice(0, 3) + ' ' + d.getFullYear() + '</b>';
    }
    pageLbl.textContent = (idx + 1) + ' / ' + pages.length;
    refreshFav();
  }
  function refreshFav() {
    if (!favB || !cur || !pages[idx]) return;
    var on = G.Lib.isPageFav(pages[idx].id); favB.classList.toggle('on', on); favB.title = on ? 'Remover esta página dos favoritos' : 'Favoritar esta página';
  }
  App.curPage = function () { return cur ? { kind: cur.kind, ref: cur.ref, doc: cur.doc, page: pages[idx], idx: idx } : null; };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function titleClick() {
    if (!cur) return;
    if (cur.kind === 'nb') {
      U.prompt('Renomear caderno', 'Nome', cur.doc.name, 'Salvar', function (v) { cur.doc.name = v; App.save(); updateTitle(); });
    } else {
      var inp = h('input', { class: 'inp', type: 'date', value: cur.ref });
      var quick = h('div', { class: 'btns' },
        h('button', { class: 'btn', text: 'Ontem', onclick: function () { go(-1); } }), h('button', { class: 'btn', text: 'Hoje', onclick: function () { go(0, true); } }), h('button', { class: 'btn', text: 'Amanhã', onclick: function () { go(1); } }));
      var m = U.modal('Ir para o dia', h('div', { class: 'form' }, inp, quick), { cls: 'small', buttons: [{ text: 'Cancelar', cls: 'ghost' }, { text: 'Abrir', cls: 'primary', onclick: function () { if (inp.value) App.openDay(inp.value); } }] });
      function go(n, abs) { var b = abs ? new Date() : Al.parseKey(cur.ref); b.setDate(b.getDate() + n); m.close(); App.openDay(Al.dkey(b)); }
    }
  }

  /* ===================================================================
     páginas
     =================================================================== */
  function setPageIndex(i, keepView) {
    if (!cur) return;
    idx = Math.max(0, Math.min(pages.length - 1, i));
    var p = pages[idx];
    eng.setPage(p, extrasFor(p));
    cur.doc.last = idx;
    updateTitle(); renderStrip(true);
  }
  function goPage(i) { if (i < 0 || i >= pages.length) return; eng.endText(); G.Store.savePage(pages[idx], true); setPageIndex(i); }
  function addPage() {
    var base = pages[idx], tpl = JSON.parse(JSON.stringify(base.tpl));
    var bgc = base.bg;
    if (cur.kind === 'day') { tpl = { id: 'lines', sp: 30 }; cur.doc.touched = true; }
    else if (cur.kind === 'nb' && cur.doc.cfgSet && cur.doc.tplo) { tpl = JSON.parse(JSON.stringify(cur.doc.tplo)); bgc = cur.doc.bg || bgc; }
    var np = G.Store.newPage({ w: base.w, h: base.h, bg: bgc, tpl: tpl });
    G.Store.savePage(np, true);
    pages.splice(idx + 1, 0, np); cur.doc.pages = pages.map(function (p) { return p.id; }); App.save();
    setPageIndex(idx + 1);
    U.toast('Página ' + (idx + 1) + ' criada');
  }
  /* checklist: nova página, edição e reinício */
  function newChecklistPage() {
    G.Ck.builder({ title: 'Nova página de checklist', okText: 'Criar página', onSave: function (c) {
      var base = pages[idx];
      var np = G.Store.newPage({ w: base.w, h: base.h, bg: '#ffffff', tpl: { id: 'blank' } });
      G.Ck.fit(c, np); np.objs.push(c);
      G.Store.savePage(np, true);
      pages.splice(idx + 1, 0, np); cur.doc.pages = pages.map(function (p) { return p.id; }); cur.doc.touched = true; App.save();
      setPageIndex(idx + 1); U.toast('Página de checklist criada');
    } });
  }
  async function importPages() {
    eng.endText();
    var r = await G.Imp.choose(); if (!r) return;
    r.pages.forEach(function (p, k) { G.Store.savePage(p, true); pages.splice(idx + 1 + k, 0, p); });
    cur.doc.pages = pages.map(function (p) { return p.id; }); cur.doc.touched = true; App.save();
    setPageIndex(idx + 1); U.toast(r.pages.length + (r.pages.length === 1 ? ' página importada' : ' páginas importadas'));
  }
  async function scanPages() {
    eng.endText();
    var r = await G.Scan.run(); if (!r) return;
    r.pages.forEach(function (p, k) { G.Store.savePage(p, true); pages.splice(idx + 1 + k, 0, p); });
    cur.doc.pages = pages.map(function (p) { return p.id; }); cur.doc.touched = true; App.save();
    setPageIndex(idx + 1); U.toast(r.pages.length + (r.pages.length === 1 ? ' folha digitalizada' : ' folhas digitalizadas'));
  }
  function removeBgImg() {
    U.confirm('Remover fundo', 'Remove o PDF ou a imagem ao fundo desta página. As suas anotações ficam.', 'Remover', function () {
      var p = pages[idx]; delete p.bgImg; delete p.pdfText; p.mod = Date.now(); G.Store.savePage(p, true); setPageIndex(idx);
    }, true);
  }
  /* ---------- tabela e fluxograma ---------- */
  function belowY(page) { var bot = 0; G.Render.setCur(page.objs); page.objs.forEach(function (q) { var b = G.Render.bboxOf(q); if (b && b.y1 > bot) bot = b.y1; }); return bot ? bot + 28 : Math.round(page.w * 0.06); }
  function selObj() { var ids = eng.selectedIds ? eng.selectedIds() : []; return ids.length === 1 ? pages[idx].objs.filter(function (q) { return q.id === ids[0]; })[0] : null; }
  function insertSmart(k) {
    eng.endText();
    G.Smart.insert(k, eng, function (o) { var pg = pages[idx]; o.x = Math.round(pg.w * 0.06); o.y = belowY(pg); var wsz = G.Smart.bbox(o); if (wsz.x1 - wsz.x0 > pg.w * 0.88) o.sc = Math.round(pg.w * 0.88 / (wsz.x1 - wsz.x0) * 100) / 100; eng.addObj(o); eng.selectObj(o); });
  }
  function insertTable() {
    eng.endText();
    G.Tb.insertDialog(function (t) { var pg = pages[idx]; t.x = Math.round(pg.w * 0.06); t.y = belowY(pg); eng.addObj(t); eng.selectObj(t); }, pages[idx].w);
  }
  function editNode(o) {
    G.Fl.nodeDialog(o, function (v) { eng.ckApply(o, function (t) { t.txt = v.txt; t.k = v.k; t.c = v.c; if (v.k === 'circ') { t.w = t.h = Math.max(t.h, 54); } G.Fl.fitText(t); }); });
  }
  function insertNode() {
    eng.endText(); var pg = pages[idx], n = G.Fl.node('proc', '', 0, 0);
    G.Fl.nodeDialog(n, function (v) { n.txt = v.txt; n.k = v.k; n.c = v.c; if (v.k === 'dec') { n.w = 170; n.h = 100; } else if (v.k === 'circ') { n.w = n.h = 54; } G.Fl.fitText(n); n.x = Math.max(20, Math.round((pg.w - n.w) / 2)); n.y = belowY(pg); eng.addObj(n); eng.selectObj(n); }, 'Nova caixa do fluxograma');
  }
  function flowFromList() {
    eng.endText(); var pg = pages[idx];
    G.Fl.listDialog(function (txt) {
      var objs = G.Fl.fromList(txt, pg.w, 0, belowY(pg));
      if (!objs.length) return;
      objs.forEach(function (o) { eng.addObj(o); });
      U.toast('Fluxo criado: ' + objs.filter(function (o) { return o.t === 'nd'; }).length + ' caixas');
    });
  }
  function editChecklist() {
    var info = eng.selInfo(); var o = null;
    pages[idx].objs.forEach(function (q) { if (q.t === 'ck' && eng.selectedIds && eng.selectedIds().indexOf(q.id) >= 0) o = q; });
    if (!o) return;
    G.Ck.builder({ ck: o, title: 'Editar checklist', okText: 'Aplicar', onSave: function (c) {
      eng.ckApply(o, function (t) { var keep = { x: t.x, y: t.y, w: t.w, sc: t.sc, id: t.id, hv: t.hv, hist: t.hist }; Object.keys(t).forEach(function (k) { delete t[k]; }); Object.assign(t, c, keep); });
    }, onRestart: function () { eng.ckApply(o, function (t) { G.Ck.restart(t); }); U.toast('Preenchimento reiniciado. O resultado ficou no histórico.'); } });
  }
  function duplicatePage() {
    var base = pages[idx], np = JSON.parse(JSON.stringify(base)); np.id = G.Store.uid(); np.created = np.mod = Date.now();
    G.Store.savePage(np, true); pages.splice(idx + 1, 0, np); cur.doc.pages = pages.map(function (p) { return p.id; }); cur.doc.touched = true; App.save(); setPageIndex(idx + 1);
  }
  function deletePage() {
    if (pages.length <= 1) { U.toast('É a única página. Use “Limpar página”.'); return; }
    U.confirm('Excluir página', 'Excluir a página ' + (idx + 1) + '? Não dá para desfazer.', 'Excluir', function () {
      var p = pages[idx]; G.Store.dropPage(p.id); pages.splice(idx, 1);
      cur.doc.pages = pages.map(function (q) { return q.id; }); cur.doc.touched = true; App.save(); setPageIndex(Math.min(idx, pages.length - 1));
    }, true);
  }
  function movePage(dir) {
    var j = idx + dir; if (j < 0 || j >= pages.length) return;
    var t = pages[idx]; pages[idx] = pages[j]; pages[j] = t;
    cur.doc.pages = pages.map(function (q) { return q.id; }); App.save(); idx = j; cur.doc.last = idx; updateTitle(); renderStrip(true);
  }
  function clearPage() {
    U.confirm('Limpar página', 'Apagar tudo o que está escrito nesta página? (dá para desfazer logo em seguida)', 'Limpar', function () { eng.clearPage(); }, true);
  }

  function toggleStrip() { stripEl.classList.toggle('hidden'); renderStrip(true); setTimeout(function () { eng.resizeNow(); }, 30); }
  function renderStrip(force) {
    if (stripEl.classList.contains('hidden') || !cur) return;
    stripEl.innerHTML = '';
    var list = h('div', { class: 'strip-list' });
    pages.forEach(function (p, i) {
      var cv = h('canvas', { class: 'thumb' });
      var it = h('button', { class: 'strip-item' + (i === idx ? ' on' : ''), onclick: function () { goPage(i); } }, cv, h('span', null, i + 1));
      list.appendChild(it);
      App.thumbInto(cv, p, extrasFor(p), 130);
    });
    var acts = h('div', { class: 'strip-acts' },
      U.ibtn('plus', 'Nova página', addPage), U.ibtn('check', 'Nova página de checklist', newChecklistPage), U.ibtn('copy', 'Duplicar página', duplicatePage),
      U.ibtn('back', 'Mover para cima', function () { movePage(-1); }, 'rot'), U.ibtn('fwd', 'Mover para baixo', function () { movePage(1); }, 'rot'), U.ibtn('trash', 'Excluir página', deletePage));
    stripEl.appendChild(h('div', { class: 'strip-head' }, h('b', null, 'Páginas'), U.ibtn('close', 'Fechar', toggleStrip)));
    stripEl.appendChild(acts); stripEl.appendChild(list);
    var on = list.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  }
  function updateThumb() {
    if (stripEl.classList.contains('hidden') || !cur) return;
    var items = stripEl.querySelectorAll('.strip-item canvas');
    if (items[idx]) App.thumbInto(items[idx], pages[idx], extrasFor(pages[idx]), 130);
  }

  function zoomMenu(anchor) {
    U.menu(anchor, [
      { icon: 'fit', text: 'Ajustar à largura', onclick: function () { eng.fit('width'); } },
      { icon: 'fit', text: 'Página inteira', onclick: function () { eng.fit('page'); } },
      '-',
      { text: '100%', icon: 'search', onclick: function () { eng.zoomBy(1 / eng.getZoom()); } },
      { text: '150%', icon: 'search', onclick: function () { eng.zoomBy(1.5 / eng.getZoom()); } },
      { text: '200%', icon: 'search', onclick: function () { eng.zoomBy(2 / eng.getZoom()); } },
      { text: '300%', icon: 'search', onclick: function () { eng.zoomBy(3 / eng.getZoom()); } }
    ]);
  }

  function moreMenu(anchor) {
    var items = [
      { head: 'Inserir' },
      { icon: 'image', text: 'Inserir imagem…', onclick: pickImage },
      { icon: 'lasso', text: 'Selecionar tudo', onclick: function () { eng.selectAll(); } },
      { icon: 'image', text: 'Importar PDF ou imagem…', onclick: importPages },
      { icon: 'crop', text: 'Digitalizar documento…', onclick: scanPages },
      pages[idx] && pages[idx].bgImg ? { icon: 'trash', text: 'Remover fundo importado desta página', onclick: removeBgImg } : null,
      { icon: 'layout', text: 'Inserir tabela…', onclick: insertTable },
      { icon: 'layout', text: 'Inserir cronograma Gantt', onclick: function () { insertSmart('gt'); } },
      { icon: 'layout', text: 'Inserir carta de controle…', onclick: function () { insertSmart('cc'); } },
      { icon: 'shape', text: 'Inserir caixa de fluxograma…', onclick: insertNode },
      { icon: 'shape', text: 'Criar fluxograma a partir de lista…', onclick: flowFromList },
      { icon: 'check', text: 'Nova página de checklist…', onclick: newChecklistPage },
      { icon: 'check', text: 'Inserir checklist nesta página…', onclick: function () { eng.endText(); G.Ck.builder({ title: 'Inserir checklist', okText: 'Inserir', onSave: function (c) { G.Ck.fit(c, pages[idx], true); eng.addObj(c); } }); } },
      { head: 'Página' },
      cur && cur.kind === 'nb' ? { icon: 'gear', text: 'Configurações do caderno…', onclick: function () { pageSettings('nb'); } } : null,
      { icon: 'tools', text: 'Ferramentas…', onclick: function () { eng.endText(); G.Tools.openInEditor(eng); } },
      { icon: 'star', text: 'Etiquetas da página…', onclick: function () { var pg = pages[idx]; G.Lib.tagPicker('Etiquetas da página', pg.tags || [], function (v) { pg.tags = v; G.Store.savePage(pg, true); U.toast('Etiquetas salvas'); }); } },
      { icon: 'text', text: 'Título da página…', onclick: function () { var pg = pages[idx]; U.prompt('Título da página', 'Título (ajuda na busca)', pg.title || '', 'Salvar', function (v) { pg.title = v; G.Store.savePage(pg, true); U.toast('Título salvo'); }); } },
      { icon: 'convert', text: 'Converter escrita da página em texto…', onclick: function () { eng.clearSelection(); if (G.Ink) G.Ink.open(eng); } },
      { head: 'Gerenciar' },
      { icon: 'copy', text: 'Duplicar página', onclick: duplicatePage },
      { icon: 'trash', text: 'Limpar página', onclick: clearPage },
      { icon: 'trash', text: 'Excluir página', danger: true, onclick: deletePage },
      { head: 'Aparência' },
      { icon: 'layout', text: App.S().topRows2 ? 'Barra superior em 1 linha' : 'Barra superior em 2 linhas', onclick: function () { App.setSetting('topRows2', !App.S().topRows2); App.applyToolbarPos(); } },
      { icon: 'layout', text: App.tbPos() === 'bottom' ? 'Barra de ferramentas na lateral' : 'Barra de ferramentas embaixo', onclick: function () { App.setSetting('toolbar', App.tbPos() === 'bottom' ? 'left' : 'bottom'); App.applyToolbarPos(); } },
      { icon: 'layout', text: App.S().toolCols2 ? 'Barra de ferramentas em 1 coluna' : 'Barra de ferramentas em 2 colunas', onclick: function () { App.setSetting('toolCols2', !App.S().toolCols2); App.applyToolbarPos(); } },
      { icon: 'gear', text: 'Ajustes de escrita e palma…', onclick: function () { writingSettings(); } }
    ];
    U.menu(anchor, items.filter(Boolean));
  }

  function writingSettings() {
    var S = App.S(), set = App.setSetting;
    U.modal('Escrita e palma da mão', h('div', { class: 'form' },
      h('div', { class: 'fld' }, h('span', null, 'Quem pode escrever'), U.seg([{ v: 'pen', t: 'Só a caneta' }, { v: 'smart', t: 'Dedo + caneta' }, { v: 'all', t: 'Qualquer toque' }], S.palm, function (v) { set('palm', v); })),
      h('div', { class: 'fld' }, h('span', null, 'Botão lateral da caneta'), U.seg([{ v: 'eraser', t: 'Apagar' }, { v: 'lasso', t: 'Selecionar' }, { v: 'none', t: 'Nada' }], S.barrel, function (v) { set('barrel', v); })),
      U.slider('Estabilizador de traço', 0, 1, 0.05, S.stab, function (v) { set('stab', v); }, function (v) { return Math.round(v * 100) + '%'; }),
      U.slider('Sensibilidade à pressão', 0, 1.5, 0.05, S.pressure, function (v) { set('pressure', v); }, function (v) { return Math.round(v * 100) + '%'; }),
      U.slider('Tamanho que conta como palma (px)', 20, 80, 2, S.palmSize, function (v) { set('palmSize', v); }),
      U.switchRow('Segurar parado para endireitar', S.straighten, function (v) { set('straighten', v); }),
      U.switchRow('Gestos de 2 e 3 dedos (desfazer/refazer)', S.gestures, function (v) { set('gestures', v); })
    ), { cls: 'small', buttons: [{ text: 'Pronto', cls: 'primary' }] });
  }

  function photoCtx() {
    return {
      page: function () { return pages[idx]; },
      extras: function () { return extrasFor(pages[idx]); },
      insert: function (r) {
        eng.addImage(r.src, r.iw, r.ih, { x: r.place.x, y: r.place.y, w: r.place.w, h: r.place.h, src0: r.src0, ed: r.ed, op: r.place.op < 1 ? r.place.op : 0, rd: r.place.rd, bw: r.place.bw, bc: r.place.bw ? r.place.bc : null, shd: r.place.shd });
        U.toast('Imagem inserida', 2200);
      },
      update: function (o, r) {
        eng.imageUpdate(o, { src: r.src, src0: r.src0, ed: r.ed, x: r.place.x, y: r.place.y, w: r.place.w, h: r.place.h, op: r.place.op < 1 ? r.place.op : null, rd: r.place.rd || null, bw: r.place.bw || null, bc: r.place.bw ? r.place.bc : null, shd: r.place.shd || null });
        U.toast('Imagem atualizada', 2000);
      }
    };
  }
  function pickImage() { eng.endText(); G.Photo.chooser(photoCtx()); }
  function editImage(tab) { var o = eng.selImage(); if (o) G.Photo.edit(photoCtx(), o, tab); }

  /* ===================================================================
     agenda do dia: lembretes
     =================================================================== */
  function dayReminders() {
    if (!cur || cur.kind !== 'day') return;
    var key = cur.ref, box = h('div', { class: 'rem-list' });
    function fill() {
      box.innerHTML = '';
      var list = Al.forDate(App.meta(), key);
      if (!list.length) box.appendChild(h('p', { class: 'empty' }, 'Nenhum lembrete neste dia. Toque em “Novo lembrete”.'));
      list.forEach(function (o) { box.appendChild(App.reminderRow(o, function () { fill(); eng.setExtras(extrasFor(pages[idx])); })); });
    }
    fill();
    var m = U.modal('Lembretes do dia', [box, h('button', { class: 'btn primary', html: I('plus', 18) + ' Novo lembrete', onclick: function () {
      App.reminderModal(null, key, function () { fill(); eng.setExtras(extrasFor(pages[idx])); });
    } })], { cls: 'small', buttons: [{ text: 'Fechar', cls: 'ghost' }], onclose: function () { eng.setExtras(extrasFor(pages[idx])); } });
  }

  /* ===================================================================
     ferramentas e popovers
     =================================================================== */
  function toolClick(t) {
    if (t.action) { if (t.id === 'image') pickImage(); return; }
    if (eng.getTool() === t.id) { openPop(t.id); return; }
    eng.setTool(t.id);
    if (t.id === 'eraser' || t.id === 'shape' || t.id === 'text') openPop(t.id); else closePop();
  }
  function refreshTools() {
    var cur_ = eng.getTool();
    TOOLS.forEach(function (t) {
      if (t === '-') return;
      var b = toolBtns[t.id]; if (!b) return;
      b.classList.toggle('on', t.id === cur_);
      if (t.pen) b.style.setProperty('--tc', eng.cfg[t.id].c);
    });
    var c = toolColor(cur_);
    toolBtns._color.querySelector('.cbig').style.background = c || 'transparent';
    toolBtns._color.classList.toggle('none', !c);
    clearTimeout(toolSave); toolSave = setTimeout(saveTools, 600);
  }
  function toolColor(t) {
    if (eng.cfg[t] && eng.cfg[t].c) return eng.cfg[t].c;
    return null;
  }
  function saveTools() {
    var M = App.meta(), o = M.tools || {};
    ['pen', 'fountain', 'calli', 'pencil', 'brush', 'marker', 'eraser', 'shape', 'text'].forEach(function (k) { o[k] = eng.cfg[k]; });
    M.tools = o; App.save();
  }
  function pushRecent(c) {
    var M = App.meta(); M.tools = M.tools || {};
    var r = (M.tools.recent || []).filter(function (x) { return x !== c; }); r.unshift(c); M.tools.recent = r.slice(0, 10);
  }
  function closePop() { pop.classList.add('hidden'); openTool = null; }

  function openPop(tid) {
    var t = TOOLS.filter(function (x) { return x !== '-' && x.id === tid; })[0];
    if (!t) return;
    openTool = tid;
    pop.innerHTML = ''; pop.classList.remove('hidden');
    var c = eng.cfg[tid];
    pop.appendChild(h('div', { class: 'pop-head' }, h('b', null, t.t.split(' (')[0]), U.ibtn('close', 'Fechar', closePop)));
    if (t.pen) buildPenPop(t, c);
    else if (tid === 'eraser') buildEraserPop();
    else if (tid === 'shape') buildShapePop();
    else if (tid === 'text') buildTextPop();
    else if (tid === 'lasso') { pop.appendChild(h('p', { class: 'note' }, 'Desenhe um laço em volta do que quer selecionar (ou toque em um item). Arraste para mover; o círculo no canto redimensiona.')); pop.appendChild(h('button', { class: 'btn', text: 'Selecionar tudo', onclick: function () { eng.selectAll(); closePop(); } })); }
    else if (tid === 'hand') pop.appendChild(h('p', { class: 'note' }, 'Arraste com a caneta ou o dedo para mover a página. Com dois dedos você move e dá zoom em qualquer ferramenta.'));
    positionPop();
  }
  function positionPop() {
    var tb = App.tbPos(), br = (toolBtns[openTool] || toolBtns._color).getBoundingClientRect(), sr = stage.getBoundingClientRect();
    pop.style.left = pop.style.right = pop.style.top = pop.style.bottom = '';
    pop.style.maxHeight = (sr.height - 16) + 'px';
    if (tb === 'left') { pop.style.left = '10px'; pop.style.top = Math.max(8, Math.min(br.top - sr.top - 10, sr.height - pop.offsetHeight - 8)) + 'px'; }
    else if (tb === 'right') { pop.style.right = '10px'; pop.style.top = Math.max(8, Math.min(br.top - sr.top - 10, sr.height - pop.offsetHeight - 8)) + 'px'; }
    else { pop.style.bottom = '10px'; pop.style.left = Math.max(8, Math.min(br.left - sr.left - 30, sr.width - pop.offsetWidth - 8)) + 'px'; }
  }

  function row(label, ctl) { return h('div', { class: 'prow' }, h('span', null, label), ctl); }
  function samplePreview(tid) {
    var cv = h('canvas', { class: 'pprev', width: 460, height: 120 });
    var c = cv.getContext('2d');
    function draw() {
      c.clearRect(0, 0, cv.width, cv.height);
      var bg = '#ffffff'; c.fillStyle = bg; c.fillRect(0, 0, cv.width, cv.height);
      var cfg = eng.cfg[tid];
      if (tid === 'shape' || tid === 'eraser' || tid === 'text') return;
      var pts = [], n = 60;
      for (var i = 0; i <= n; i++) {
        var u = i / n, x = 24 + u * (cv.width - 48), y = 60 + Math.sin(u * 6.5) * 28;
        var m = 1;
        if (tid === 'brush') m = 0.35 + 0.95 * Math.sin(Math.PI * u) ;
        else if (tid === 'fountain') m = 0.7 + 0.5 * Math.sin(u * 9);
        else if (tid === 'pencil') m = 0.8 + 0.3 * Math.sin(u * 5);
        pts.push(x, y, m);
      }
      var o = { t: 's', k: tid, c: cfg.c, w: cfg.w * 1.6, a: cfg.a, pts: pts, sd: 5, na: cfg.na, v: tid !== 'marker' };
      if (tid === 'pen') o.v = false;
      c.save(); R.drawObj(c, o, true); c.restore();
    }
    draw(); cv.redraw = draw; return cv;
  }
  function colorSection(target, key, prev, defaultTab) {
    var wrap = h('div', { class: 'colors' });
    var M = App.meta(); M.tools = M.tools || {};
    var tab = defaultTab || 0;
    function pick(col) { target[key] = col; if (key === 'c') pushRecent(col); refreshTools(); if (prev && prev.redraw) prev.redraw(); build(); }
    function build() {
      wrap.innerHTML = '';
      var rec = (M.tools.recent || []);
      if (rec.length) { wrap.appendChild(h('div', { class: 'clabel' }, 'Recentes')); wrap.appendChild(dots(rec)); }
      var tabs = h('div', { class: 'ctabs' });
      PALETTES.forEach(function (p, i) { tabs.appendChild(h('button', { class: 'ctab' + (i === tab ? ' on' : ''), type: 'button', text: p[0], onclick: function () { tab = i; build(); } })); });
      wrap.appendChild(tabs);
      wrap.appendChild(dots(PALETTES[tab][1]));
      var custom = h('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(target[key] || '') ? target[key] : '#000000', class: 'cpick' });
      custom.addEventListener('input', function () { target[key] = custom.value; refreshTools(); if (prev && prev.redraw) prev.redraw(); });
      custom.addEventListener('change', function () { pushRecent(custom.value); build(); });
      wrap.appendChild(h('label', { class: 'prow' }, h('span', null, 'Cor personalizada'), custom));
    }
    function dots(list) {
      var d = h('div', { class: 'swatches big' });
      list.forEach(function (c) {
        var b = h('button', { type: 'button', class: 'sw-dot' + (c.toLowerCase() === String(target[key]).toLowerCase() ? ' on' : ''), style: { background: c }, title: c });
        b.addEventListener('click', function () { pick(c); });
        d.appendChild(b);
      });
      return d;
    }
    build(); return wrap;
  }

  function buildPenPop(t, c) {
    var prev = samplePreview(t.id);
    pop.appendChild(prev);
    var sz = U.slider('Espessura', t.min, t.max, t.step, c.w, function (v) { c.w = v; prev.redraw(); refreshTools(); }, function (v) { return (Math.round(v * 10) / 10) + ' px'; }, 'px');
    pop.appendChild(sz);
    var pr = h('div', { class: 'presets' });
    t.presets.forEach(function (v) {
      pr.appendChild(h('button', { class: 'preset', type: 'button', title: v + ' px', onclick: function () { c.w = v; sz.setValue(v); prev.redraw(); refreshTools(); } },
        h('i', { style: { width: Math.min(34, 4 + v * 1.1) + 'px', height: Math.min(34, 4 + v * 1.1) + 'px' } })));
    });
    pop.appendChild(pr);
    if (t.id !== 'calli' || true) pop.appendChild(U.slider('Opacidade', 0.1, 1, 0.05, c.a, function (v) { c.a = v; prev.redraw(); }, function (v) { return Math.round(v * 100) + '%'; }));
    if (t.id === 'calli') pop.appendChild(U.slider('Ângulo da ponta', 0, 90, 5, c.na, function (v) { c.na = v; prev.redraw(); }, function (v) { return v + '°'; }));
    pop.appendChild(colorSection(c, 'c', prev, t.id === 'marker' ? 2 : 0));
  }
  function buildEraserPop() {
    var c = eng.cfg.eraser;
    pop.appendChild(h('div', { class: 'fld' }, h('span', null, 'Modo'), U.seg([{ v: 'stroke', t: 'Traço inteiro' }, { v: 'point', t: 'Parcial (ponto)' }], c.mode, function (v) { c.mode = v; refreshTools(); })));
    pop.appendChild(U.slider('Tamanho', 6, 120, 1, c.w, function (v) { c.w = v; }, function (v) { return v + ' px'; }, 'px'));
    pop.appendChild(h('p', { class: 'note' }, 'Dica: o botão lateral da S Pen (ou a ponta de apagar) usa a borracha sem trocar de ferramenta.'));
    pop.appendChild(h('button', { class: 'btn danger', text: 'Limpar a página toda', onclick: function () { closePop(); clearPage(); } }));
  }
  function buildShapePop() {
    var c = eng.cfg.shape;
    var kinds = [{ v: 'line', icon: 'line', title: 'Linha' }, { v: 'arrow', icon: 'arrow', title: 'Seta' }, { v: 'dline', icon: 'dline', title: 'Tracejada' }, { v: 'rect', icon: 'rect', title: 'Retângulo' }, { v: 'ell', icon: 'ell', title: 'Elipse' }, { v: 'tri', icon: 'tri', title: 'Triângulo' }];
    pop.appendChild(h('div', { class: 'fld' }, h('span', null, 'Forma'), U.seg(kinds, c.kind, function (v) { c.kind = v; })));
    pop.appendChild(U.slider('Espessura', 0.5, 30, 0.5, c.w, function (v) { c.w = v; }, function (v) { return v + ' px'; }, 'px'));
    pop.appendChild(U.slider('Opacidade', 0.1, 1, 0.05, c.a, function (v) { c.a = v; }, function (v) { return Math.round(v * 100) + '%'; }));
    pop.appendChild(U.switchRow('Preencher (retângulo, elipse, triângulo)', !!c.f, function (v) { c.f = v ? c.c : null; }));
    pop.appendChild(colorSection(c, 'c', null, 0));
    pop.appendChild(h('p', { class: 'note' }, 'Linhas encaixam em ângulos de 15°. Segure Shift (teclado) para quadrado/círculo perfeito.'));
  }
  function buildTextPop() {
    var c = eng.cfg.text;
    pop.appendChild(h('p', { class: 'note' }, 'Toque na página para digitar. Toque em um texto existente para editar.'));
    pop.appendChild(U.slider('Tamanho', 10, 96, 1, c.fs, function (v) { c.fs = v; }, function (v) { return v + ' px'; }, 'px'));
    pop.appendChild(h('div', { class: 'fld' }, h('span', null, 'Fonte'), U.seg([{ v: 'sans', t: 'Sem serifa' }, { v: 'serif', t: 'Serifada' }, { v: 'mono', t: 'Mono' }, { v: 'hand', t: 'Manuscrita' }], c.ff, function (v) { c.ff = v; })));
    pop.appendChild(h('div', { class: 'row' }, U.switchRow('Negrito', c.b, function (v) { c.b = v; }), U.switchRow('Itálico', c.i, function (v) { c.i = v; })));
    pop.appendChild(colorSection(c, 'c', null, 0));
  }

  /* ---------- barra flutuante da seleção ---------- */
  function showSelBar(info) {
    if (!info) { selBar.classList.add('hidden'); return; }
    selBar.classList.remove('hidden');
    if (!selBar._built || selBar._n !== info.n || selBar._single !== info.single || selBar._ink !== !!info.hasInk) {
      selBar.innerHTML = ''; selBar._built = 1; selBar._n = info.n; selBar._single = info.single; selBar._ink = !!info.hasInk;
      var colorB = h('button', { class: 'ibtn', title: 'Mudar cor', html: '<i class="cbig sm"></i>' });
      colorB.addEventListener('click', function () {
        var m = U.modal('Cor da seleção', h('div', null, App.swatches(BASIC.concat(PASTEL), null, function (c) { eng.selColor(c); m.close(); })), { cls: 'small' });
      });
      if (['im', 'ck', 'tb', 'nd', 'cn', 'gt', 'cc'].indexOf(info.single) < 0) selBar.appendChild(colorB);
      if (G.Smart.is(info.single)) selBar.appendChild(U.ibtn('layout', 'Editar', function () { var o = selObj(); if (o) G.Smart.edit(eng, o, null); }));
      if (info.single === 'tb') selBar.appendChild(U.ibtn('layout', 'Editar tabela', function () { var o = selObj(); if (o) G.Tb.style(eng, o); }));
      if (info.single === 'nd') { selBar.appendChild(U.ibtn('text', 'Editar caixa', function () { var o = selObj(); if (o) editNode(o); })); selBar.appendChild(U.ibtn('arrow', 'Ligar a outra caixa', function () { var o = selObj(); if (o) G.Fl.connectDialog(eng, o, pages[idx].objs); })); }
      if (info.single === 'cn') selBar.appendChild(U.ibtn('arrow', 'Editar ligação', function () { var o = selObj(); if (o) G.Fl.editCn(eng, o); }));
      if (info.single === 'ck') selBar.appendChild(U.ibtn('check', 'Editar checklist', function () { editChecklist(); }));
      if (info.single === 'tx') selBar.appendChild(U.ibtn('text', 'Editar texto', function () { eng.selEditText(); }));
      if (info.single === 'im') { selBar.appendChild(U.ibtn('crop', 'Recortar e ajustar imagem', function () { editImage('crop'); })); selBar.appendChild(U.ibtn('move', 'Tamanho e posição', function () { editImage('place'); })); }
      if (info.hasInk) selBar.appendChild(U.ibtn('convert', 'Converter escrita em texto', function () { if (G.Ink) G.Ink.open(eng); }));
      selBar.appendChild(U.ibtn('copy', 'Duplicar', function () { eng.selDuplicate(); }));
      selBar.appendChild(U.ibtn('totop', 'Trazer para frente', function () { eng.selOrder(true); }));
      selBar.appendChild(U.ibtn('tobottom', 'Enviar para trás', function () { eng.selOrder(false); }));
      selBar.appendChild(U.ibtn('trash', 'Excluir', function () { eng.selDelete(); }, 'danger'));
    }
    var sr = stage.getBoundingClientRect(), w = selBar.offsetWidth || 240, hh = selBar.offsetHeight || 48;
    var cx = (info.x0 + info.x1) / 2 - w / 2, y = info.y0 - hh - 12;
    if (y < 6) y = info.y1 + 18;
    y = Math.max(6, Math.min(y, sr.height - hh - 6));
    selBar.style.left = Math.max(6, Math.min(cx, sr.width - w - 6)) + 'px';
    selBar.style.top = Math.max(6, y) + 'px';
  }

  /* ===================================================================
     formato e modelo da página
     =================================================================== */
  function closestPaper(p) {
    var best = 'A4', bd = 1e9;
    Object.keys(Tpl.PAPERS).forEach(function (k) {
      var q = Tpl.PAPERS[k], d = Math.min(Math.abs(q.w - p.w) + Math.abs(q.h - p.h), Math.abs(q.h - p.w) + Math.abs(q.w - p.h));
      if (d < bd) { bd = d; best = k; }
    });
    return bd < 24 ? best : null;
  }
  /* mode 'nb' = Configurações do caderno: vale para o caderno todo, só mexe no fundo (modelo, margem, cores) e fica salva no caderno */
  function pageSettings(mode) {
    if (!cur) return;
    var nbm = mode === 'nb' && cur.kind === 'nb';
    var page = pages[idx], S = App.S(), isDay = cur.kind === 'day';
    var baseTpl = nbm && cur.doc.cfgSet && cur.doc.tplo ? cur.doc.tplo : page.tpl, baseBg = nbm && cur.doc.cfgSet && cur.doc.bg ? cur.doc.bg : page.bg;
    var st = { tpl: JSON.parse(JSON.stringify(baseTpl)), bg: baseBg, paper: closestPaper(page) || 'keep', orient: page.w > page.h ? 'landscape' : 'portrait', scope: nbm ? 'all' : 'one', def: false };
    var prevBox = h('div', { class: 'ps-prev' });
    var groups = [];
    if (isDay || String(page.tpl.id).indexOf('ag-') === 0) Tpl.AGENDA.forEach(function (a) { groups.push({ id: a.id, n: a.n, d: a.d, g: 'Layouts de agenda' }); });
    Tpl.LIST.forEach(function (t) { groups.push(t); });
    var curTplDef = function () { return Tpl.LIST.filter(function (t) { return t.id === st.tpl.id; })[0]; };
    var opts = h('div', { class: 'ps-opts' });
    var chooser;
    function dims() { var d = st.paper === 'keep' ? { w: page.w, h: page.h } : App.paperSize(st.paper, st.orient); return d; }
    function drawPrev() {
      prevBox.innerHTML = '';
      var d = dims();
      prevBox.appendChild(App.tplPreview(st.tpl, st.bg, d.w, d.h, 230));
    }
    function buildOpts() {
      opts.innerHTML = '';
      var def = curTplDef();
      if (String(st.tpl.id).indexOf('ag-') !== 0) opts.appendChild(App.tplFineOpts(st.tpl, drawPrev));
      else if (st.tpl.id !== 'blank') opts.appendChild(h('div', { class: 'fld' }, h('span', null, 'Cor das linhas'), App.swatches(App.LINE_COLORS, st.tpl.lc || null, function (c) { if (c) st.tpl.lc = c; else delete st.tpl.lc; drawPrev(); })));
      if (String(st.tpl.id).indexOf('ag-') === 0 && st.tpl.id !== 'ag-semana' && st.tpl.id !== 'ag-comp') {
        var hrs = []; for (var i = 0; i <= 24; i++) hrs.push(i);
        function hsel(label, list, val, set) {
          var s = h('select', { class: 'inp' });
          list.forEach(function (v) { var e = h('option', { value: v, text: pad(v) + ':00' }); if (v === val) e.selected = true; s.appendChild(e); });
          s.addEventListener('change', function () { set(+s.value); drawPrev(); }); return h('label', { class: 'fld' }, h('span', null, label), s);
        }
        opts.appendChild(h('div', { class: 'fld2' },
          hsel('Início do dia', hrs.slice(0, 24), st.tpl.h0 != null ? st.tpl.h0 : S.agH0, function (v) { st.tpl.h0 = v; if ((st.tpl.h1 == null ? S.agH1 : st.tpl.h1) <= v) st.tpl.h1 = v + 1; }),
          hsel('Fim do dia', hrs.slice(1), st.tpl.h1 != null ? st.tpl.h1 : S.agH1, function (v) { st.tpl.h1 = v; })));
        opts.appendChild(h('div', { class: 'fld' }, h('span', null, 'Intervalo das linhas'), U.seg([{ v: 60, t: '1 hora' }, { v: 30, t: '30 min' }, { v: 15, t: '15 min' }], st.tpl.step || S.agStep, function (v) { st.tpl.step = v; drawPrev(); })));
      }
    }
    chooser = App.tplChooser(st.tpl, groups, function (id) {
      var keep = { lc: st.tpl.lc, h0: st.tpl.h0, h1: st.tpl.h1, step: st.tpl.step };
      var nt = App.tplDefaults(id);
      if (id.indexOf('ag-') === 0) { nt.h0 = keep.h0 != null ? keep.h0 : S.agH0; nt.h1 = keep.h1 != null ? keep.h1 : S.agH1; nt.step = keep.step || S.agStep; }
      if (keep.lc) nt.lc = keep.lc;
      st.tpl = nt; chooser.state = nt; buildOpts(); drawPrev();
    }, function () { return st.bg; }, dims);
    var rebuild = function () { chooser.rebuild(); drawPrev(); };
    var paperRow = h('div', { class: 'fld2' },
      h('label', { class: 'fld' }, h('span', null, 'Tamanho do papel'), (function () {
        var s = h('select', { class: 'inp' });
        if (st.paper === 'keep') s.appendChild(h('option', { value: 'keep', text: 'Personalizado (atual)' }));
        Object.keys(Tpl.PAPERS).forEach(function (k) { var e = h('option', { value: k, text: Tpl.PAPERS[k].n }); if (k === st.paper) e.selected = true; s.appendChild(e); });
        s.addEventListener('change', function () { st.paper = s.value; rebuild(); }); return s;
      })()),
      h('div', { class: 'fld' }, h('span', null, 'Orientação'), U.seg([{ v: 'portrait', t: 'Retrato' }, { v: 'landscape', t: 'Paisagem' }], st.orient, function (v) { st.orient = v; rebuild(); })));
    var body = h('div', { class: 'ps-wrap' },
      h('div', { class: 'ps-left' }, prevBox,
        h('div', { class: 'fld' }, h('span', null, 'Cor da página'), App.swatches(App.PAGE_BGS, st.bg, function (c) { st.bg = c; rebuild(); })), nbm ? null : paperRow, opts),
      h('div', { class: 'ps-right' }, chooser));
    buildOpts(); drawPrev();
    var scopeSel = nbm
      ? h('div', null, h('div', { class: 'fld' }, h('span', null, 'Aplicar em'), U.seg([{ v: 'all', t: 'Todas as páginas do caderno' }, { v: 'new', t: 'Só nas páginas novas' }], 'all', function (v) { st.scope = v; })),
        h('p', { class: 'note' }, 'Só o fundo da página muda (modelo, linhas, margem, cores). Escrita, desenhos, textos, imagens e checklists não são alterados nem se movem. Páginas importadas de PDF/imagem e de checklist não recebem o modelo.'))
      : h('div', { class: 'fld' }, h('span', null, 'Aplicar em'), U.seg([{ v: 'one', t: 'Só esta página' }, { v: 'all', t: 'Todas do ' + (isDay ? 'dia' : 'caderno') }], 'one', function (v) { st.scope = v; }));
    var defSw = nbm ? null : U.switchRow('Usar como padrão para páginas novas', false, function (v) { st.def = v; });
    U.modal(nbm ? 'Configurações do caderno' : 'Formato e modelo da página', [body, scopeSel, defSw].filter(Boolean), {
      cls: 'xwide',
      buttons: [{ text: 'Cancelar', cls: 'ghost' }, { text: 'Aplicar', cls: 'primary', onclick: function () {
        if (nbm) {
          var tpl = JSON.parse(JSON.stringify(st.tpl)), n = 0;
          if (st.scope === 'all') pages.forEach(function (p) {
            if (p.bgImg || (String(p.tpl.id) === 'blank' && p.objs.some(function (o) { return o.t === 'ck'; }))) return;
            if (String(p.tpl.id).indexOf('ag-') === 0) return;
            p.tpl = JSON.parse(JSON.stringify(tpl)); p.bg = st.bg; p.mod = Date.now(); G.Store.savePage(p, true); n++;
          });
          cur.doc.tpl = tpl.id; cur.doc.tplo = tpl; cur.doc.bg = st.bg; cur.doc.cfgSet = true; cur.doc.mod = Date.now(); cur.doc.touched = true;
          eng.setPage(pages[idx], extrasFor(pages[idx]), { keepView: true }); App.save(); renderStrip(true);
          U.toast(st.scope === 'all' ? 'Caderno atualizado (' + n + (n === 1 ? ' página' : ' páginas') + ')' : 'Configuração salva para as páginas novas');
          return;
        }
        var targets = st.scope === 'all' ? pages : [page], d = st.paper === 'keep' ? null : App.paperSize(st.paper, st.orient);
        targets.forEach(function (p) {
          p.tpl = JSON.parse(JSON.stringify(st.tpl)); p.bg = st.bg;
          if (d) { p.w = d.w; p.h = d.h; }
          p.mod = Date.now(); G.Store.savePage(p, true);
        });
        cur.doc.touched = true;
        if (st.def) {
          if (String(st.tpl.id).indexOf('ag-') === 0) { App.setSetting('agLayout', st.tpl.id); if (st.tpl.h0 != null) App.setSetting('agH0', st.tpl.h0); if (st.tpl.h1 != null) App.setSetting('agH1', st.tpl.h1); if (st.tpl.step) App.setSetting('agStep', st.tpl.step); }
          else App.setSetting('tpl', st.tpl.id);
          App.setSetting('pageBg', st.bg); if (d) { App.setSetting('paper', st.paper); App.setSetting('orient', st.orient); }
        }
        eng.setPage(pages[idx], extrasFor(pages[idx]), { keepView: !d }); App.save(); renderStrip(true);
        U.toast('Página atualizada');
      } }]
    });
  }

  /* ---------- exportação ---------- */
  App.openExport = function () {
    if (!cur) return;
    eng.endText();
    var items = pages.map(function (p, i) {
      var lbl = cur.kind === 'day' ? Tpl.DIAS[Al.parseKey(cur.ref).getDay()] + ', ' + App.fmtDate(Al.parseKey(cur.ref).getTime()) : App.fmtDate(Date.now());
      return { page: p, extras: extrasFor(p), label: lbl, title: (p.title || ('Página ' + (i + 1))) };
    });
    var title = cur.kind === 'nb' ? cur.doc.name : 'Agenda ' + cur.ref;
    G.Exporter.open({ title: title, items: items, index: idx, author: App.S().author });
  };

  /* depuração/teste */
  App._ed = function () { return { eng: eng, cur: cur, pages: pages, idx: idx }; };
})(window);
