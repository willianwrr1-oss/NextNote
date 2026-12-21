/* Núcleo do app + telas iniciais: Cadernos, Agenda e Ajustes. */
(function (G) {
  'use strict';
  var U = G.UI, h = U.h, I = U.icon, Tpl = G.Tpl, Al = G.Alerts;
  var App = G.App = { eng: null, cur: null };
  var pad = Tpl.pad;

  App.meta = function () { return G.Store.meta(); };
  App.S = function () { return G.Store.meta().settings; };
  App.save = function () { G.Store.saveMeta(); };
  var COVERS = ['#2f6fdb', '#d9534f', '#2e9e6b', '#f0a02a', '#7b52c9', '#2a2f3a', '#e0629a', '#12908e'];
  var PAGE_BGS = [{ c: '#ffffff', n: 'Branco' }, { c: '#fbf7ea', n: 'Creme' }, { c: '#f1f3f5', n: 'Cinza' }, { c: '#eaf3e6', n: 'Verde claro' }, { c: '#e9f1fb', n: 'Azul claro' }, { c: '#1f2329', n: 'Escuro' }, { c: '#000000', n: 'Preto' }];
  var LINE_COLORS = [{ c: null, n: 'Automática' }, { c: '#bccbe3', n: 'Azul' }, { c: '#c9c9c9', n: 'Cinza' }, { c: '#bfd9c3', n: 'Verde' }, { c: '#e4cfa8', n: 'Sépia' }, { c: '#e6b9b9', n: 'Rosa' }, { c: '#7d8795', n: 'Escura' }];
  App.COVERS = COVERS; App.PAGE_BGS = PAGE_BGS; App.LINE_COLORS = LINE_COLORS;

  function fmtDate(ts) {
    var d = new Date(ts);
    return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear();
  }
  function dkey(d) { return Al.dkey(d); }
  App.fmtDate = fmtDate;

  /* ---------- tema ---------- */
  App.applyTheme = function () {
    var t = App.S().theme, dark = t === 'dark' || (t === 'auto' && G.matchMedia && G.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    if (G.Native) G.Native.setBars(dark ? '#1b2029' : '#ffffff', !dark);
  };
  App.applyEngine = function () {
    var e = App.eng; if (!e) return;
    var s = App.S();
    e.cfg.palm = s.palm; e.cfg.barrel = s.barrel; e.cfg.stab = s.stab; e.cfg.pressure = s.pressure;
    e.cfg.snapShapes = s.straighten; e.cfg.gestures = s.gestures; e.cfg.palmSize = s.palmSize;
    e.cfg.fingerNav = s.fingerNav === 'hand' ? 'hand' : 'smart'; e.cfg.lockWidth = !!s.lockWidth; e.cfg.scribbleDel = s.scribbleDel !== false;
    if (e.applyLock) e.applyLock();
    if (App.refreshPalmBtn) App.refreshPalmBtn();
  };
  App.setSetting = function (k, v) { App.S()[k] = v; App.save(); if (k === 'theme') App.applyTheme(); App.applyEngine(); };

  /* ---------- páginas novas ---------- */
  function tplDefaults(id) {
    var d = null;
    Tpl.LIST.forEach(function (t) { if (t.id === id) d = t; });
    var o = { id: id };
    if (d && d.dsp) o.sp = d.dsp;
    return o;
  }
  App.tplDefaults = tplDefaults;
  App.paperSize = function (key, orient) {
    var p = Tpl.PAPERS[key] || Tpl.PAPERS.A4, w = p.w, hh = p.h;
    return orient === 'landscape' ? { w: Math.max(w, hh), h: Math.min(w, hh) } : { w: Math.min(w, hh), h: Math.max(w, hh) };
  };
  App.makePage = function (kind, over) {
    var S = App.S(), ps = App.paperSize(S.paper, S.orient), o = Object.assign({ w: ps.w, h: ps.h, bg: S.pageBg }, over || {});
    if (!o.tpl) {
      o.tpl = kind === 'day' ? { id: S.agLayout, h0: S.agH0, h1: S.agH1, step: S.agStep } : tplDefaults(S.tpl);
    }
    return G.Store.newPage(o);
  };

  /* miniatura de modelo */
  App.tplPreview = function (tpl, bg, pw, ph, wpx) {
    var cv = document.createElement('canvas'), k = wpx / pw;
    cv.width = Math.round(pw * k); cv.height = Math.round(ph * k); cv.className = 'tplprev';
    var c = cv.getContext('2d');
    c.scale(k, k);
    var page = { w: pw, h: ph, bg: bg || '#fff', tpl: tpl, objs: [] };
    try { G.Render.drawPage(c, page, { extras: { date: new Date(), reminders: [] }, minW: 1.1 / k }); } catch (e) {}
    return cv;
  };
  App.thumbInto = function (cv, page, extras, wpx) {
    var k = wpx / page.w;
    cv.width = Math.round(page.w * k); cv.height = Math.round(page.h * k);
    var c = cv.getContext('2d');
    c.setTransform(k, 0, 0, k, 0, 0);
    G.Render.drawPage(c, page, { extras: extras, minW: 0.9 / k });
  };

  /* ---------- seletores reutilizáveis ---------- */
  function swatches(list, cur, onpick, extraCls) {
    var wrap = h('div', { class: 'swatches ' + (extraCls || '') });
    list.forEach(function (it) {
      var c = typeof it === 'string' ? it : it.c, nm = typeof it === 'string' ? c : it.n;
      var b = h('button', { type: 'button', class: 'sw-dot' + ((c || null) === (cur || null) ? ' on' : ''), title: nm, style: { background: c || 'repeating-linear-gradient(45deg,#ccc 0 4px,#eee 4px 8px)' } });
      b.addEventListener('click', function () {
        wrap.querySelectorAll('.sw-dot').forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); onpick(c);
      });
      wrap.appendChild(b);
    });
    return wrap;
  }
  App.swatches = swatches;

  /* ===================================================================
     TELA INICIAL
     =================================================================== */
  var home = null, main = null, tab = 'nb';
  var agState = { month: null, sel: null };

  App.showHome = function (t) {
    if (t) tab = t;
    if (!home) buildHome();
    document.getElementById('editor').classList.add('hidden');
    home.classList.remove('hidden');
    renderTab();
  };
  function buildHome() {
    home = h('div', { id: 'home' });
    var rail = h('nav', { class: 'rail' }, h('div', { class: 'logo', html: G.BrandIcon(48), title: 'NextNote' }));
    [['nb', 'notebook', 'Cadernos'], ['fav', 'star', 'Favoritos'], ['bus', 'search', 'Buscar'], ['ag', 'calendar', 'Agenda'], ['fer', 'tools', 'Ferramentas'], ['set', 'gear', 'Opções'], ['upd', 'download', 'Update']].forEach(function (t) {
      rail.appendChild(h('button', { class: 'rbtn', 'data-t': t[0], html: I(t[1], 24) + '<span>' + t[2] + '</span>', onclick: function () { if (t[0] === 'fer' && tab !== 'fer') G.Lib.resetTool(); tab = t[0]; renderTab(); } }));
    });
    main = h('main', { id: 'homeMain' });
    home.appendChild(rail); home.appendChild(main);
    document.getElementById('app').appendChild(home);
  }
  function renderTab() {
    home.querySelectorAll('.rbtn').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-t') === tab); });
    main.innerHTML = '';
    if (tab === 'nb') renderNotebooks(); else if (tab === 'ag') renderAgenda(); else if (tab === 'fav') G.Lib.renderFavorites(main); else if (tab === 'bus') G.Lib.renderSearch(main); else if (tab === 'fer') G.Lib.renderTools(main); else if (tab === 'upd') G.Upd.render(main); else renderSettings();
  }
  App.notebookCard = function (n) { return notebookCard(n); };
  App.setAgendaDay = function (key) { try { var d = Al.parseKey(key); agState.sel = key; agState.month = new Date(d.getFullYear(), d.getMonth(), 1); } catch (e) {} };
  App.refreshHome = function () { if (home && !home.classList.contains('hidden')) renderTab(); };

  /* ---------- cadernos ---------- */
  var query = '', nbTagFilter = [];
  function renderNotebooks() {
    var M = App.meta();
    var search = h('input', { class: 'inp search', placeholder: 'Buscar caderno…', value: query, type: 'search' });
    var head = h('header', { class: 'home-head' }, h('div', null, h('h1', null, 'Meus cadernos'), h('p', null, M.notebooks.length + (M.notebooks.length === 1 ? ' caderno' : ' cadernos'))),
      h('div', { class: 'grow' }), search,
      h('button', { class: 'btn', html: I('star', 18) + ' Etiquetas', onclick: function () { G.Lib.tagPicker('Etiquetas', [], function () { renderTab(); }, true); } }),
      h('button', { class: 'btn', html: I('check', 18) + ' Novo checklist', onclick: newChecklist }),
      h('button', { class: 'btn', html: I('image', 18) + ' Importar PDF/imagem', onclick: function () { G.Imp.newNotebook(); } }),
      h('button', { class: 'btn', html: I('crop', 18) + ' Digitalizar', onclick: function () { G.Scan.newNotebook(); } }),
      h('button', { class: 'btn primary', html: I('plus', 18) + ' Novo caderno', onclick: newNotebookModal }));
    var tagBar = h('div', { class: 'sfilters' });
    nbTagFilter = nbTagFilter.filter(function (id) { return G.Lib.tagById(id); });
    G.Lib.tags().forEach(function (t) {
      var b = h('button', { class: 'tchip tg' + (nbTagFilter.indexOf(t.id) >= 0 ? ' on' : ''), style: { '--tg': t.color }, text: t.name });
      b.addEventListener('click', function () { var k = nbTagFilter.indexOf(t.id); if (k >= 0) nbTagFilter.splice(k, 1); else nbTagFilter.push(t.id); b.classList.toggle('on', k < 0); fill(); });
      tagBar.appendChild(b);
    });
    var grid = h('div', { class: 'nb-grid' });
    function fill() {
      grid.innerHTML = '';
      var list = M.notebooks.slice().sort(function (a, b) { return (b.mod || 0) - (a.mod || 0); })
        .filter(function (n) { return !query || n.name.toLowerCase().indexOf(query.toLowerCase()) >= 0; })
        .filter(function (n) { return nbTagFilter.every(function (id) { return (n.tags || []).indexOf(id) >= 0; }); });
      grid.appendChild(h('button', { class: 'nb-card new', onclick: newNotebookModal, html: '<div class="nb-new">' + I('plus', 36) + '<span>Novo caderno</span></div>' }));
      list.forEach(function (n) { grid.appendChild(notebookCard(n)); });
      if (!list.length && (query || nbTagFilter.length)) grid.appendChild(h('p', { class: 'empty' }, 'Nenhum caderno encontrado.'));
    }
    search.addEventListener('input', function () { query = search.value; fill(); });
    main.appendChild(head); if (G.Lib.tags().length) main.appendChild(tagBar); main.appendChild(grid); fill();
    if (!M.notebooks.length) main.appendChild(h('div', { class: 'welcome' },
      h('h3', null, 'Bem-vindo ao NextNote'),
      h('p', null, 'Crie um caderno para escrever à mão com a caneta do tablet, ou abra a Agenda para anotar por dia e horário e programar alertas.')));
  }
  function notebookCard(n) {
    var cv = h('canvas', { class: 'nb-thumb' });
    var card = h('div', { class: 'nb-card', style: { '--cover': n.color || COVERS[0] }, tabindex: 0 },
      h('div', { class: 'nb-spine' }), h('div', { class: 'nb-paper' }, cv),
      h('div', { class: 'nb-info' }, h('b', null, n.name), h('span', null, n.pages.length + (n.pages.length === 1 ? ' página' : ' páginas') + ' · ' + fmtDate(n.mod || n.created)), (n.tags && n.tags.length) ? G.Lib.tagChips(n.tags, 3) : null));
    var fav = h('button', { class: 'ibtn nb-fav' + (n.fav ? ' on' : ''), html: I('star', 20), title: n.fav ? 'Remover dos favoritos' : 'Favoritar', 'aria-label': 'Favorito' });
    fav.addEventListener('click', function (e) { e.stopPropagation(); G.Lib.toggleNbFav(n); renderTab(); });
    card.appendChild(fav);
    var more = h('button', { class: 'ibtn nb-more', html: I('more'), 'aria-label': 'Opções' });
    more.addEventListener('click', function (e) { e.stopPropagation(); nbMenu(more, n); });
    card.appendChild(more);
    card.addEventListener('click', function () { App.openNotebook(n.id); });
    G.Store.loadPage(n.pages[0]).then(function (p) { if (p) App.thumbInto(cv, p, null, 220); });
    return card;
  }
  function nbMenu(anchor, n) {
    U.menu(anchor, [
      { icon: 'notebook', text: 'Abrir', onclick: function () { App.openNotebook(n.id); } },
      { icon: 'star', text: n.fav ? 'Remover dos favoritos' : 'Adicionar aos favoritos', onclick: function () { G.Lib.toggleNbFav(n); renderTab(); } },
      { icon: 'star', text: 'Etiquetas…', onclick: function () { G.Lib.tagPicker('Etiquetas do caderno', n.tags || [], function (v) { n.tags = v; n.mod = Date.now(); App.save(); renderTab(); }); } },
      { icon: 'text', text: 'Renomear', onclick: function () { U.prompt('Renomear caderno', 'Nome', n.name, 'Salvar', function (v) { n.name = v; n.mod = Date.now(); App.save(); renderTab(); }); } },
      { icon: 'star', text: 'Cor da capa', onclick: function () {
        var m = U.modal('Cor da capa', swatches(COVERS, n.color, function (c) { n.color = c; App.save(); m.close(); renderTab(); }), { cls: 'small' });
      } },
      { icon: 'copy', text: 'Duplicar', onclick: function () { duplicateNotebook(n); } },
      { icon: 'export', text: 'Exportar em PDF…', onclick: async function () { await App.openNotebook(n.id); App.openExport(); } },
      '-',
      { icon: 'trash', text: 'Excluir caderno', danger: true, onclick: function () {
        U.confirm('Excluir caderno', 'Excluir “' + n.name + '” com todas as ' + n.pages.length + ' páginas? Não dá para desfazer.', 'Excluir', function () {
          var M = App.meta(); n.pages.forEach(function (id) { G.Store.dropPage(id); });
          M.notebooks = M.notebooks.filter(function (x) { return x.id !== n.id; }); App.save(); renderTab();
        }, true);
      } }
    ]);
  }
  async function duplicateNotebook(n) {
    var M = App.meta(), c = JSON.parse(JSON.stringify(n)); c.id = G.Store.uid(); c.name = n.name + ' (cópia)'; c.pages = []; c.created = c.mod = Date.now();
    for (var i = 0; i < n.pages.length; i++) {
      var p = await G.Store.loadPage(n.pages[i]); if (!p) continue;
      var q = JSON.parse(JSON.stringify(p)); q.id = G.Store.uid(); G.Store.savePage(q, true); c.pages.push(q.id);
    }
    M.notebooks.push(c); App.save(); renderTab(); U.toast('Caderno duplicado');
  }

  function paperSelect(value, onchange) {
    var s = h('select', { class: 'inp' });
    Object.keys(Tpl.PAPERS).forEach(function (k) { var e = h('option', { value: k, text: Tpl.PAPERS[k].n }); if (k === value) e.selected = true; s.appendChild(e); });
    s.addEventListener('change', function () { onchange(s.value); });
    return s;
  }
  function tplChooser(state, groups, onchange, bgFn, dims) {
    var wrap = h('div', { class: 'tpl-chooser' });
    var grid;
    function build() {
      wrap.innerHTML = '';
      var seen = {};
      groups.forEach(function (it) {
        var gname = it.g || '';
        if (gname && !seen[gname]) { seen[gname] = 1; wrap.appendChild(h('h4', { class: 'tpl-g' }, gname)); wrap.appendChild(grid = h('div', { class: 'tpl-grid' })); }
        if (!grid) wrap.appendChild(grid = h('div', { class: 'tpl-grid' }));
        var opts = it.opts ? tplDefaults(it.id) : { id: it.id };
        if (it.id.indexOf('ag-') === 0) opts = Object.assign({ id: it.id }, state.agopts || {});
        var d = dims(), prev = App.tplPreview(opts, bgFn(), d.w, d.h, 84);
        var b = h('button', { type: 'button', class: 'tpl-item' + (state.id === it.id ? ' on' : ''), title: it.d || it.n }, prev, h('span', null, it.n));
        b.addEventListener('click', function () { state.id = it.id; onchange(it.id); wrap.querySelectorAll('.tpl-item').forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); });
        var cell = h('div', { class: 'tpl-cell' }, b);
        if (Tpl.hasExample && Tpl.hasExample(it.id)) {
          var eye = h('button', { type: 'button', class: 'tpl-eye', title: 'Ver exemplo preenchido', 'aria-label': 'Ver exemplo preenchido de ' + it.n, html: I('eye', 16) });
          eye.addEventListener('click', function (e) { e.stopPropagation(); showTplExample(it, bgFn(), dims()); });
          cell.appendChild(eye);
        }
        grid.appendChild(cell);
      });
    }
    build(); wrap.rebuild = build;
    return wrap;
  }
  App.tplChooser = tplChooser;

  /* exemplo preenchido do modelo: só para visualização */
  function showTplExample(it, bg, d) {
    var sc = Math.min(2, 1500 / d.w), cv = h('canvas', { class: 'tpl-ex-cv' });
    cv.width = Math.round(d.w * sc); cv.height = Math.round(d.h * sc);
    var c = cv.getContext('2d'); c.scale(sc, sc);
    var opts = it.opts && it.opts.length ? tplDefaults(it.id) : { id: it.id };
    try { Tpl.drawExample(c, d.w, d.h, opts, bg || '#ffffff', 0.9 / sc); } catch (e) {}
    var body = h('div', { class: 'tpl-ex' },
      h('p', { class: 'muted tpl-ex-note' }, 'Exemplo preenchido, só para visualização. Nada é criado nem alterado ao abrir.'),
      h('div', { class: 'tpl-ex-frame' }, cv));
    U.modal('Exemplo: ' + it.n, body, { cls: 'wide', buttons: [{ text: 'Fechar', cls: 'primary' }] });
  }
  App.showTplExample = showTplExample;


  /* controles de espaçamento, margem e cor das linhas (novo caderno e formato da página) */
  App.tplFineOpts = function (tpl, onChange) {
    var box = h('div', { class: 'tpl-fine' });
    function def() { var d = null; Tpl.LIST.forEach(function (t) { if (t.id === tpl.id) d = t; }); return d; }
    function build() {
      box.innerHTML = '';
      var d = def();
      if (!d) return;
      if (tpl.id !== 'blank') build2(d);
      /* moldura fina: vale para qualquer modelo, inclusive a página em branco */
      box.appendChild(U.switchRow('Moldura fina ao redor da página', !!tpl.fr, function (v) { if (v) tpl.fr = true; else { delete tpl.fr; } onChange(); build(); }));
      if (tpl.fr) {
        box.appendChild(U.slider('Distância da borda da folha', 6, 40, 1, tpl.frm || 14, function (v) { tpl.frm = v; onChange(); }, function (v) { return v + ' px · ' + (v * 25.4 / 96).toFixed(1) + ' mm'; }));
        box.appendChild(U.slider('Espessura da moldura', 0.6, 3, 0.1, tpl.frw || 1.2, function (v) { tpl.frw = Math.round(v * 10) / 10; onChange(); }, function (v) { return v.toFixed(1) + ' px'; }));
        box.appendChild(h('div', { class: 'fld' }, h('span', null, 'Cor da moldura'), App.swatches(['#4a5568', '#1a1a1a', '#1e3a8a', '#b3261e', '#0b7a4b', '#8c8c8c'], tpl.frc || null, function (c) { if (c) tpl.frc = c; else delete tpl.frc; onChange(); })));
      }
    }
    function build2(d) {
      if (d.sp) {
        var lo = Math.max(4, Math.round(Math.min.apply(null, d.sp) * 0.5)), hi = Math.round(Math.max.apply(null, d.sp) * 2);
        var cur = tpl.sp || d.dsp;
        var mm = function (v) { return v + ' px · ' + (v * 25.4 / 96).toFixed(1) + ' mm'; };
        var segEl = U.seg(d.sp.map(function (v) { return { v: v, t: String(v) }; }), cur, function (v) { tpl.sp = v; onChange(); build(); });
        box.appendChild(h('div', { class: 'fld' }, h('span', null, 'Espaçamento entre as linhas'), segEl));
        box.appendChild(U.slider('Ajuste fino', lo, hi, 1, cur, function (v) { tpl.sp = v; onChange(); }, mm));
        box.appendChild(h('div', { class: 'row-btns' },
          h('button', { type: 'button', class: 'btn sm', text: 'Mais apertado', onclick: function () { tpl.sp = Math.max(lo, (tpl.sp || d.dsp) - 2); onChange(); build(); } }),
          h('button', { type: 'button', class: 'btn sm', text: 'Mais largo', onclick: function () { tpl.sp = Math.min(hi, (tpl.sp || d.dsp) + 2); onChange(); build(); } }),
          h('button', { type: 'button', class: 'btn sm ghost', text: 'Padrão', onclick: function () { tpl.sp = d.dsp; onChange(); build(); } })));
      }
      if (d.opts && d.opts.indexOf('mg') >= 0) box.appendChild(U.switchRow('Linha de margem à esquerda', tpl.mg !== false, function (v) { tpl.mg = v; onChange(); }));
      box.appendChild(h('div', { class: 'fld' }, h('span', null, 'Cor das linhas'), App.swatches(App.LINE_COLORS, tpl.lc || null, function (c) { if (c) tpl.lc = c; else delete tpl.lc; onChange(); })));
    }
    build(); box.rebuild = build;
    return box;
  };

  function newNotebookModal() {
    var S = App.S(), st = { name: 'Caderno ' + (App.meta().notebooks.length + 1), color: COVERS[App.meta().notebooks.length % COVERS.length], tpl: 'blank', paper: S.paper, orient: S.orient, bg: S.pageBg };
    st.tplo = tplDefaults(st.tpl);
    var name = h('input', { class: 'inp', value: st.name });
    name.addEventListener('input', function () { st.name = name.value; });
    var prevBox = h('div', { class: 'ps-prev nb-prev' });
    function drawPrev() { prevBox.innerHTML = ''; var d = App.paperSize(st.paper, st.orient); prevBox.appendChild(App.tplPreview(st.tplo, st.bg, d.w, d.h, 150)); }
    var fine = App.tplFineOpts(st.tplo, drawPrev);
    var chooser = tplChooser({ id: st.tpl }, Tpl.LIST, function (id) {
      var keep = {}; ['lc', 'fr', 'frm', 'frw', 'frc'].forEach(function (k) { if (st.tplo[k] != null) keep[k] = st.tplo[k]; }); st.tpl = id; st.tplo = Object.assign(tplDefaults(id), keep);
      var nf = App.tplFineOpts(st.tplo, drawPrev); fine.replaceWith(nf); fine = nf; drawPrev();
    }, function () { return st.bg; }, function () { return App.paperSize(st.paper, st.orient); });
    var rebuild = function () { chooser.rebuild(); drawPrev(); };
    var body = h('div', { class: 'form' },
      h('label', { class: 'fld' }, h('span', null, 'Nome do caderno'), name),
      h('div', { class: 'fld' }, h('span', null, 'Cor da capa'), swatches(COVERS, st.color, function (c) { st.color = c; })),
      h('div', { class: 'fld2' },
        h('label', { class: 'fld' }, h('span', null, 'Tamanho do papel'), paperSelect(st.paper, function (v) { st.paper = v; rebuild(); })),
        h('div', { class: 'fld' }, h('span', null, 'Orientação'), U.seg([{ v: 'portrait', t: 'Retrato' }, { v: 'landscape', t: 'Paisagem' }], st.orient, function (v) { st.orient = v; rebuild(); }))),
      h('div', { class: 'fld' }, h('span', null, 'Cor da página'), swatches(PAGE_BGS, st.bg, function (c) { st.bg = c; rebuild(); })),
      h('div', { class: 'fld' }, h('span', null, 'Modelo das páginas'), chooser),
      h('div', { class: 'nb-fine' }, prevBox, fine));
    drawPrev();
    U.modal('Novo caderno', body, {
      cls: 'wide',
      buttons: [{ text: 'Cancelar', cls: 'ghost' }, { text: 'Criar caderno', cls: 'primary', onclick: function () {
        var ps = App.paperSize(st.paper, st.orient);
        var tplo = JSON.parse(JSON.stringify(st.tplo));
        var pg = G.Store.newPage({ w: ps.w, h: ps.h, bg: st.bg, tpl: tplo });
        var nb = { id: G.Store.uid(), name: st.name.trim() || 'Caderno', color: st.color, created: Date.now(), mod: Date.now(), pages: [pg.id], paper: st.paper, orient: st.orient, bg: st.bg, tpl: st.tpl, tplo: tplo };
        G.Store.discardDraft();
        G.Store.beginDraft(nb); G.Store.savePage(pg, true);
        App.setSetting('paper', st.paper); App.setSetting('orient', st.orient); App.setSetting('pageBg', st.bg);
        App.save(); App.openNotebook(nb.id);
      } }]
    });
  }
  App.newNotebookModal = newNotebookModal;
  /* caderno novo já com uma página de checklist (continua rascunho até tocar em Salvar) */
  function newChecklist() {
    G.Ck.builder({ title: 'Novo checklist', okText: 'Criar checklist', onSave: function (c) {
      var ps = App.paperSize(App.S().paper && App.S().paper !== 'keep' ? App.S().paper : 'A4', 'portrait');
      var pg = G.Store.newPage({ w: ps.w, h: ps.h, bg: '#ffffff', tpl: { id: 'blank' } });
      G.Ck.fit(c, pg); pg.objs.push(c);
      var nb = { id: G.Store.uid(), name: c.title, color: COVERS[Math.floor(Math.random() * COVERS.length)], created: Date.now(), mod: Date.now(), pages: [pg.id], paper: 'A4', orient: 'portrait', bg: '#ffffff', tpl: 'blank', tplo: { id: 'blank' } };
      G.Store.discardDraft(); G.Store.beginDraft(nb); G.Store.savePage(pg, true); App.save(); App.openNotebook(nb.id);
    } });
  }
  App.newChecklist = newChecklist;

  /* ---------- agenda ---------- */
  function renderAgenda() {
    var M = App.meta(), now = new Date();
    if (!agState.month) agState.month = new Date(now.getFullYear(), now.getMonth(), 1);
    if (!agState.sel) agState.sel = dkey(now);
    var cal = h('section', { class: 'ag-cal card' }), det = h('section', { class: 'ag-det card' });
    main.appendChild(h('header', { class: 'home-head' }, h('div', null, h('h1', null, 'Agenda'), h('p', null, 'Escolha o dia, escreva na página da agenda e programe alertas')),
      h('div', { class: 'grow' }), h('button', { class: 'btn', text: 'Hoje', onclick: function () { agState.month = new Date(now.getFullYear(), now.getMonth(), 1); agState.sel = dkey(now); renderTab(); } }),
      h('button', { class: 'btn primary', html: I('bell', 18) + ' Novo lembrete', onclick: function () { App.reminderModal(null, agState.sel, renderTab); } })));
    main.appendChild(h('div', { class: 'ag-wrap' }, cal, det));

    // calendário
    var m = agState.month, y = m.getFullYear(), mo = m.getMonth();
    cal.appendChild(h('div', { class: 'cal-head' },
      U.ibtn('back', 'Mês anterior', function () { agState.month = new Date(y, mo - 1, 1); renderTab(); }),
      h('b', null, Tpl.MESES[mo].replace(/^./, function (s) { return s.toUpperCase(); }) + ' ' + y),
      U.ibtn('fwd', 'Próximo mês', function () { agState.month = new Date(y, mo + 1, 1); renderTab(); })));
    var g = h('div', { class: 'cal-grid wk' });
    g.appendChild(h('div', { class: 'cal-dow cal-wkh', title: 'Semana do ano (padrão ISO)' }, 'Sem'));
    Tpl.DIAS_C.forEach(function (d) { g.appendChild(h('div', { class: 'cal-dow' }, d)); });
    var first = new Date(y, mo, 1).getDay(), days = new Date(y, mo + 1, 0).getDate();
    var total = Math.ceil((first + days) / 7) * 7;
    for (var ci = 0; ci < total; ci++) {
      if (ci % 7 === 0) {
        var thu = new Date(y, mo, 1 - first + ci + 4), wn = Tpl.weekNumber(thu);
        g.appendChild(h('div', { class: 'cal-wk', title: 'Semana ' + wn + ' do ano' }, wn));
      }
      var d = ci - first + 1;
      if (d < 1 || d > days) { g.appendChild(h('div', { class: 'cal-cell empty' })); continue; }
      (function (d) {
        var k = y + '-' + pad(mo + 1) + '-' + pad(d), rem = Al.forDate(M, k);
        var cls = 'cal-cell' + (k === dkey(now) ? ' today' : '') + (k === agState.sel ? ' sel' : '');
        var cell = h('button', { class: cls, type: 'button' }, h('span', null, d),
          h('div', { class: 'dots' }, (M.days[k] && M.days[k].has) ? h('i', { class: 'd-ink', title: 'Tem anotações' }) : null, rem.length ? h('i', { class: 'd-bell', title: rem.length + ' lembrete(s)' }) : null));
        cell.addEventListener('click', function () { agState.sel = k; renderTab(); });
        cell.addEventListener('dblclick', function () { App.openDay(k); });
        g.appendChild(cell);
      })(d);
    }
    cal.appendChild(g);
    cal.appendChild(h('div', { class: 'legend' }, h('span', null, h('i', { class: 'd-ink' }), ' tem anotações'), h('span', null, h('i', { class: 'd-bell' }), ' tem lembrete'), h('span', null, h('b', { class: 'wkb' }, '12'), ' semana do ano')));

    // detalhe do dia
    var sd = Al.parseKey(agState.sel), hasDoc = !!M.days[agState.sel];
    var title = Tpl.DIAS[sd.getDay()].replace(/^./, function (s) { return s.toUpperCase(); }) + ', ' + sd.getDate() + ' de ' + Tpl.MESES[sd.getMonth()] + ' de ' + sd.getFullYear();
    det.appendChild(h('h2', null, title));
    det.appendChild(h('p', { class: 'muted wk-line' }, 'Semana ' + Tpl.weekNumber(sd) + ' do ano'));
    det.appendChild(h('button', { class: 'btn primary big', html: I('pen', 20) + ' ' + (hasDoc ? 'Abrir a agenda deste dia' : 'Escrever na agenda deste dia'), onclick: function () { App.openDay(agState.sel); } }));
    var list = Al.forDate(M, agState.sel);
    det.appendChild(h('h3', null, 'Lembretes do dia'));
    var ul = h('div', { class: 'rem-list' });
    if (!list.length) ul.appendChild(h('p', { class: 'empty' }, 'Nenhum lembrete. Use “Novo lembrete” para programar um alerta.'));
    list.forEach(function (o) { ul.appendChild(reminderRow(o, renderTab)); });
    det.appendChild(ul);
    det.appendChild(h('button', { class: 'btn', html: I('plus', 18) + ' Adicionar lembrete neste dia', onclick: function () { App.reminderModal(null, agState.sel, renderTab); } }));

    var up = Al.upcoming(M, 14, 6);
    if (up.length) {
      det.appendChild(h('h3', null, 'Próximos alertas'));
      var u2 = h('div', { class: 'rem-list compact' });
      up.forEach(function (x) {
        var d = Al.parseKey(x.key);
        u2.appendChild(h('div', { class: 'rem-row mini', onclick: function () { agState.sel = x.key; agState.month = new Date(d.getFullYear(), d.getMonth(), 1); renderTab(); } },
          h('span', { class: 'rt' }, pad(x.o.h) + ':' + pad(x.o.mi)), h('span', { class: 'rn' }, x.o.title), h('span', { class: 'rd' }, d.getDate() + '/' + pad(d.getMonth() + 1))));
      });
      det.appendChild(u2);
    }
  }
  function reminderRow(o, after) {
    var row = h('div', { class: 'rem-row' + (o.done ? ' done' : '') });
    var cb = h('input', { type: 'checkbox' }); cb.checked = o.done;
    cb.addEventListener('change', function () { Al.setDone(o.r, o.key, cb.checked); App.save(); G.Alerts.syncNative(); after(); });
    row.appendChild(h('label', { class: 'chk' }, cb, h('i')));
    row.appendChild(h('span', { class: 'rt' }, pad(o.h) + ':' + pad(o.mi)));
    var rp = Al.REPEATS.filter(function (r) { return r.v === o.repeat; })[0];
    row.appendChild(h('div', { class: 'rn' }, h('b', null, o.title || '(sem título)'), h('small', null, (o.lead ? o.lead + ' min antes' : 'Na hora') + (o.repeat !== 'none' ? ' · ' + rp.t.toLowerCase() : '') + (o.note ? ' · ' + o.note : ''))));
    row.appendChild(U.ibtn('more', 'Editar', function () { App.reminderModal(o.r, o.key, after); }));
    return row;
  }
  App.reminderRow = reminderRow;

  App.reminderModal = function (r, dateKey, after) {
    var S = App.S(), isNew = !r;
    var st = r ? JSON.parse(JSON.stringify(r)) : { id: G.Store.uid(), date: dateKey || dkey(new Date()), time: '08:00', title: '', note: '', lead: S.alertLead, repeat: 'none' };
    if (isNew) { var nw = new Date(); if (st.date === dkey(nw)) { var hh = Math.min(23, nw.getHours() + 1); st.time = pad(hh) + ':00'; } }
    var title = h('input', { class: 'inp', value: st.title, placeholder: 'Ex.: Reunião de qualidade' });
    var note = h('input', { class: 'inp', value: st.note || '', placeholder: 'Observação (opcional)' });
    var date = h('input', { class: 'inp', type: 'date', value: st.date });
    var time = h('input', { class: 'inp', type: 'time', value: st.time });
    function sel(opts, val, set) {
      var s = h('select', { class: 'inp' });
      opts.forEach(function (o) { var e = h('option', { value: o.v, text: o.t }); if (String(o.v) === String(val)) e.selected = true; s.appendChild(e); });
      s.addEventListener('change', function () { set(s.value); }); return s;
    }
    var body = h('div', { class: 'form' },
      h('label', { class: 'fld' }, h('span', null, 'O que lembrar'), title),
      h('div', { class: 'fld2' }, h('label', { class: 'fld' }, h('span', null, 'Data'), date), h('label', { class: 'fld' }, h('span', null, 'Hora'), time)),
      h('div', { class: 'fld2' },
        h('label', { class: 'fld' }, h('span', null, 'Avisar'), sel(Al.LEADS, st.lead, function (v) { st.lead = +v; })),
        h('label', { class: 'fld' }, h('span', null, 'Repetir'), sel(Al.REPEATS, st.repeat, function (v) { st.repeat = v; }))),
      h('label', { class: 'fld' }, h('span', null, 'Observação'), note));
    var btns = [{ text: 'Cancelar', cls: 'ghost' }];
    if (!isNew) btns.push({ text: 'Excluir', cls: 'danger', onclick: function () {
      var M = App.meta(); M.reminders = M.reminders.filter(function (x) { return x.id !== st.id; }); App.save(); G.Alerts.syncNative(); if (after) after();
    } });
    btns.push({ text: 'Salvar', cls: 'primary', onclick: function () {
      if (!title.value.trim()) { U.toast('Escreva o que deseja lembrar'); title.focus(); return false; }
      if (!date.value || !time.value) { U.toast('Informe data e hora'); return false; }
      st.title = title.value.trim(); st.note = note.value.trim(); st.date = date.value; st.time = time.value;
      var M = App.meta(), i = M.reminders.findIndex(function (x) { return x.id === st.id; });
      if (i >= 0) M.reminders[i] = Object.assign(M.reminders[i], st); else M.reminders.push(st);
      App.save(); G.Alerts.syncNative();
      if (G.Notification && Notification.permission === 'default' && S.alertNotif) { try { Notification.requestPermission(); } catch (e) {} }
      if (after) after();
    } });
    U.modal(isNew ? 'Novo lembrete' : 'Editar lembrete', body, { cls: 'small', buttons: btns });
    setTimeout(function () { title.focus(); }, 60);
  };

  /* ---------- ajustes ---------- */
  function section(title, rows, note) {
    return h('section', { class: 'card set-sec' }, h('h3', null, title), rows, note ? h('p', { class: 'note' }, note) : null);
  }
  function fldSel(label, opts, val, set) {
    var s = h('select', { class: 'inp' });
    opts.forEach(function (o) { var e = h('option', { value: o.v, text: o.t }); if (String(o.v) === String(val)) e.selected = true; s.appendChild(e); });
    s.addEventListener('change', function () { var v = s.value; set(isNaN(+v) || v === '' ? v : +v); });
    return h('label', { class: 'row' }, h('span', { class: 'rl' }, label), s);
  }

  /* ---------- backup automático, widgets e sobre ---------- */
  var HOURS = [1, 2, 3, 4, 6, 8, 12, 24, 48, 72];
  function fmtDT(ms) { if (!ms) return '—'; var d = new Date(ms); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function backupSection() {
    var Bk = G.Backup, c = Bk.cfg(), nat = G.Native.isApp();
    var where = h('span', { class: 'muted' }, c.folderName ? c.folderName : 'Documentos/NextNote/Backups (padrão)');
    var stat = h('div', { class: 'bk-stat' });
    function paintStat() {
      stat.innerHTML = '';
      stat.appendChild(h('div', null, h('b', null, 'Último backup: '), c.last ? fmtDT(c.last) + (c.lastMsg ? ' · ' + c.lastMsg : '') : 'ainda não feito'));
      if (c.on) stat.appendChild(h('div', null, h('b', null, 'Próximo previsto: '), fmtDT(Bk.nextAt(c))));
    }
    if (nat) G.Native.backupStatus().then(function (st) { if (st.lastAt) { c.last = st.lastAt; c.lastMsg = st.lastMsg || c.lastMsg; } if (st.folderName != null) { c.folderName = st.folderName; where.textContent = st.folderName || 'Documentos/NextNote/Backups (padrão)'; } paintStat(); }).catch(function () {});
    paintStat();
    var rows = [
      U.switchRow('Salvar automaticamente', c.on, async function (v) {
        c.on = v; App.save();
        try { await Bk.apply(); } catch (e) { U.toast('Não foi possível agendar: ' + e.message, 3500); }
        renderTab();
      }, nat ? 'Funciona com o app fechado' : 'Disponível no app instalado; aqui você pode testar a tela e salvar manualmente'),
      h('div', { class: 'row col' }, h('span', { class: 'rl' }, 'Local de salvamento', h('small', null, 'O Android pede para você escolher a pasta; o app guarda a permissão')), where,
        h('div', { class: 'btns' },
          h('button', { class: 'btn', html: I('download', 18) + ' Escolher pasta…', onclick: async function () {
            if (!nat) { U.toast('A escolha de pasta funciona no app instalado', 3000); return; }
            try { var r = await Bk.pickFolder(); if (r && r.uri) { where.textContent = r.name || 'Pasta escolhida'; await Bk.apply(); U.toast('Pasta definida'); } } catch (e) { U.toast('Não foi possível usar essa pasta', 3000); }
          } }),
          h('button', { class: 'btn', text: 'Usar padrão', onclick: async function () { if (!nat) return; await Bk.useDefault(); where.textContent = 'Documentos/NextNote/Backups (padrão)'; U.toast('Voltou ao local padrão'); } }))),
      h('div', { class: 'row col' }, h('span', { class: 'rl' }, 'Quando salvar'),
        U.seg([{ v: 'interval', t: 'A cada X horas' }, { v: 'daily', t: 'Todo dia, em um horário' }], c.mode, async function (v) { c.mode = v; App.save(); try { await Bk.apply(); } catch (e) {} renderTab(); }))
    ];
    if (c.mode === 'interval') {
      var inp = h('input', { class: 'inp num', type: 'number', min: 1, max: 168, step: 1, value: c.hours });
      var setH = async function (v) { v = Math.max(1, Math.min(168, Math.round(+v) || 1)); c.hours = v; inp.value = v; App.save(); paintStat(); try { await Bk.apply(); } catch (e) {} };
      inp.addEventListener('change', function () { setH(inp.value); });
      rows.push(h('div', { class: 'row col' }, h('span', { class: 'rl' }, 'Repetir a cada', h('small', null, 'Em horas. O Android pode adiantar ou atrasar alguns minutos para poupar bateria')),
        h('div', { class: 'stepper' }, h('button', { class: 'btn', text: '−', onclick: function () { setH(c.hours - 1); } }), inp, h('span', { class: 'muted' }, c.hours === 1 ? 'hora' : 'horas'), h('button', { class: 'btn', text: '+', onclick: function () { setH(c.hours + 1); } })),
        h('div', { class: 'pe-chips' }, HOURS.map(function (n) { return h('button', { class: 'pe-chip' + (c.hours === n ? ' on' : ''), text: n + ' h', onclick: function () { setH(n).then(renderTab); } }); }))));
    } else {
      var tm = h('input', { class: 'inp', type: 'time', value: c.time });
      tm.addEventListener('change', async function () { if (!tm.value) return; c.time = tm.value; App.save(); paintStat(); try { await Bk.apply(); } catch (e) {} });
      rows.push(h('div', { class: 'row' }, h('span', { class: 'rl' }, 'Horário do backup', h('small', null, 'Todos os dias neste horário')), tm));
    }
    rows.push(fldSel('Manter as últimas cópias', [3, 5, 10, 20, 50, 100].map(function (n) { return { v: n, t: n + ' backups' }; }), c.keep, async function (v) { c.keep = v; App.save(); try { await Bk.apply(); } catch (e) {} }));
    var runB = h('button', { class: 'btn primary', html: I('download', 18) + ' Salvar agora', onclick: async function () {
      runB.disabled = true; var r = await Bk.runNow(); runB.disabled = false; paintStat(); U.toast(r.ok ? (r.msg || 'Backup concluído') : 'Falhou: ' + (r.msg || 'erro'), 3500);
    } });
    var restoreB = h('button', { class: 'btn', text: 'Restaurar de arquivo…', onclick: restoreFlow });
    rows.push(h('div', { class: 'row col' }, stat, h('div', { class: 'btns' }, runB, restoreB)));
    return section('Backup automático', rows, 'O arquivo contém cadernos, agenda, lembretes, imagens e ajustes. Para restaurar, escolha o arquivo gerado na pasta do backup.');
  }
  function restoreFlow() {
    var f = h('input', { type: 'file', accept: '.json,application/json' });
    f.addEventListener('change', async function () {
      if (!f.files[0]) return;
      U.confirm('Restaurar backup', 'Isso substitui TODOS os dados atuais pelos do arquivo. Continuar?', 'Restaurar', async function () {
        try { await G.Store.importAll(await f.files[0].text()); App.applyTheme(); App.applyEngine(); U.toast('Backup restaurado'); tab = 'nb'; renderTab(); } catch (e) { U.toast('Arquivo inválido: ' + e.message, 4000); }
      }, true);
    }); f.click();
  }
  var WIDGETS = [
    { k: 'agenda', n: 'Agenda do dia', d: 'Compromissos de hoje com horário, rolável, e botões de nova nota e novo lembrete' },
    { k: 'upcoming', n: 'Próximos lembretes', d: 'Os próximos dias de lembretes em lista, de 3 a 30 dias à frente' },
    { k: 'month', n: 'Calendário do mês', d: 'Mês completo com marcações de lembretes e anotações; toque no dia para abrir a página' },
    { k: 'notebooks', n: 'Cadernos recentes', d: 'Atalho para os últimos cadernos abertos' },
    { k: 'quick', n: 'Nota rápida', d: 'Botões para nova nota, escrever hoje, agenda e novo lembrete' }
  ];
  function widgetsSection() {
    var nat = G.Native.isApp();
    var rows = WIDGETS.map(function (w) {
      return h('div', { class: 'row' }, h('span', { class: 'rl' }, w.n, h('small', null, w.d)),
        h('button', { class: 'btn', text: 'Adicionar', onclick: async function () {
          if (!nat) { U.toast('Os widgets ficam disponíveis no app instalado', 3200); return; }
          try { await G.Native.pinWidget(w.k); } catch (e) { U.toast('Seu launcher não aceita adicionar por aqui. Pressione e segure a tela inicial, toque em Widgets e procure NextNote.', 5000); }
        } }));
    });
    rows.push(h('div', { class: 'row' }, h('span', { class: 'rl' }, 'Atualizar widgets agora'), h('button', { class: 'btn', text: 'Atualizar', onclick: async function () { await G.Widgets.push(); U.toast(nat ? 'Widgets atualizados' : 'Sem widgets neste ambiente'); } })));
    rows.push(h('div', { class: 'row' }, h('span', { class: 'rl' }, 'Notificações e alarmes', h('small', null, 'Necessário para os lembretes tocarem com o app fechado')), h('button', { class: 'btn', text: 'Permitir', onclick: async function () {
      if (!nat) { U.toast('Disponível no app instalado', 2500); return; }
      try { var r = await G.Native.notifPermission(); U.toast(r.granted ? 'Permissão concedida' : 'Permissão negada: ative nas configurações do Android', 4000); } catch (e) { U.toast('Não foi possível pedir a permissão', 3000); }
    } })));
    return section('Widgets e alarmes', rows, 'Cada widget tem as próprias opções (tema, cor, transparência, tamanho do texto). Ao adicionar, a tela de ajustes abre sozinha; para mudar depois, segure o widget e toque em Configurar.');
  }
  function devData() { return Object.assign({}, G.APP_INFO.dev, App.S().dev || {}); }
  function aboutSection() {
    var AI = G.APP_INFO, S = App.S(), dv = devData();
    var infoBox = h('div', { class: 'about-info' });
    function line(k, v) { return h('div', { class: 'ai-row' }, h('span', null, k), h('b', null, v)); }
    function paint(ni) {
      infoBox.innerHTML = '';
      infoBox.appendChild(line('Versão', AI.version + (AI.build ? ' (build ' + AI.build + ')' : '')));
      var d = AI.buildDate ? Date.parse(AI.buildDate) : (ni && ni.lastUpdate) || 0;
      infoBox.appendChild(line('Última atualização', d ? fmtDT(d) : 'versão de teste (navegador)'));
      if (ni && ni.firstInstall) infoBox.appendChild(line('Instalado em', fmtDT(ni.firstInstall)));
      if (AI.commit) infoBox.appendChild(line('Código', String(AI.commit).slice(0, 7)));
      if (ni) infoBox.appendChild(line('Aparelho', (ni.model || '') + ' · Android ' + (ni.release || '') + ' (API ' + (ni.sdk || '') + ')'));
      infoBox.appendChild(line('Armazenamento', G.Store.backend() === 'idb' ? 'Interno do aparelho' : G.Store.backend() === 'ls' ? 'localStorage' : 'Temporário (memória)'));
    }
    paint(null); G.Native.info().then(function (ni) { if (ni) paint(ni); }).catch(function () {});
    function devField(key, label, ph) {
      var inp = h('input', { class: 'inp', value: dv[key] || '', placeholder: ph });
      inp.addEventListener('input', function () { S.dev = Object.assign({}, S.dev || {}); S.dev[key] = inp.value; App.save(); });
      return h('label', { class: 'row' }, h('span', { class: 'rl' }, label), inp);
    }
    var notes = h('div', { class: 'about-notes hidden' });
    AI.notes.forEach(function (n) { notes.appendChild(h('div', null, h('b', null, 'Versão ' + n.v), h('ul', null, n.itens.map(function (t) { return h('li', null, t); })))); });
    return section('Sobre o ' + AI.name, [
      h('div', { class: 'about-head' }, h('div', { class: 'about-logo', html: G.BrandIcon(64) }), h('div', null, h('h4', null, AI.name), h('p', { class: 'muted' }, 'Anotações à mão, agenda e PDF'))),
      infoBox,
      h('div', { class: 'row' }, h('span', { class: 'rl' }, 'Novidades desta versão'), h('button', { class: 'btn', text: 'Ver / ocultar', onclick: function () { notes.classList.toggle('hidden'); } })), notes,
      h('h4', { class: 'sub' }, 'Dados do desenvolvedor'),
      h('div', { class: 'row' }, h('span', { class: 'rl' }, 'Nome'), h('b', { class: 'dev-val' }, 'Willian')),
      h('div', { class: 'row' }, h('span', { class: 'rl' }, 'E-mail'), h('b', { class: 'dev-val' }, 'willian.wrr1@gmail.com'))
    ]);
  }

  function renderSettings() {
    var S = App.S(), set = App.setSetting;
    main.appendChild(h('header', { class: 'home-head' }, h('div', null, h('h1', null, 'Opções'), h('p', null, 'Escrita, palma da mão, backup, agenda, widgets e sobre o app'))));
    var wrap = h('div', { class: 'set-wrap' });
    wrap.appendChild(section('Aparência', [
      h('div', { class: 'row' }, h('span', { class: 'rl' }, 'Tema'), U.seg([{ v: 'auto', t: 'Automático' }, { v: 'light', t: 'Claro' }, { v: 'dark', t: 'Escuro' }], S.theme, function (v) { set('theme', v); })),
      h('div', { class: 'row' }, h('span', { class: 'rl' }, 'Posição da barra de ferramentas'), U.seg([{ v: 'auto', t: 'Automática' }, { v: 'left', t: 'Esquerda' }, { v: 'right', t: 'Direita' }, { v: 'bottom', t: 'Embaixo' }], S.toolbar || 'auto', function (v) { set('toolbar', v); if (App.applyToolbarPos) App.applyToolbarPos(); })),
      U.switchRow('Barra superior em 2 linhas', !!S.topRows2, function (v) { set('topRows2', v); if (App.applyToolbarPos) App.applyToolbarPos(); }, 'Divide os botões do topo (desfazer, páginas, zoom, exportar…) em duas linhas, sem rolar'),
      U.switchRow('Barra de ferramentas em 2 colunas', !!S.toolCols2, function (v) { set('toolCols2', v); if (App.applyToolbarPos) App.applyToolbarPos(); }, 'Mostra mais ferramentas de uma vez, sem rolar a barra (embaixo, vira 2 fileiras)')
    ]));
    wrap.appendChild(section('Caneta e palma da mão', [
      h('div', { class: 'row col' }, h('span', { class: 'rl' }, 'Quem pode escrever', h('small', null, 'Evita riscos quando a mão apoia na tela')),
        U.seg([{ v: 'pen', t: 'Só a caneta' }, { v: 'smart', t: 'Dedo + caneta (ignora palma)' }, { v: 'all', t: 'Qualquer toque' }], S.palm, function (v) { set('palm', v); })),
      h('div', { class: 'row col' }, h('span', { class: 'rl' }, 'Dedos no modo "Só a caneta"', h('small', null, 'Dedos movem e dão zoom; a palma é ignorada')),
        U.seg([{ v: 'smart', t: 'Dedos movem e dão zoom (ignora palma)' }, { v: 'hand', t: 'Só com a ferramenta Mão' }], S.fingerNav === 'hand' ? 'hand' : 'smart', function (v) { set('fingerNav', v); })),
      h('div', { class: 'row col' }, h('span', { class: 'rl' }, 'Botão lateral da caneta (S Pen)'), U.seg([{ v: 'eraser', t: 'Apagar' }, { v: 'lasso', t: 'Selecionar' }, { v: 'none', t: 'Nada' }], S.barrel, function (v) { set('barrel', v); })),
      U.slider('Tamanho que conta como palma (px)', 20, 80, 2, S.palmSize, function (v) { set('palmSize', v); }),
      U.slider('Estabilizador de traço', 0, 1, 0.05, S.stab, function (v) { set('stab', v); }, function (v) { return Math.round(v * 100) + '%'; }),
      U.slider('Sensibilidade à pressão', 0, 1.5, 0.05, S.pressure, function (v) { set('pressure', v); }, function (v) { return Math.round(v * 100) + '%'; }),
      U.switchRow('Animação de abertura (gota de tinta)', S.splash !== false, function (v) { set('splash', v); }),
      U.switchRow('Segurar a caneta parada para endireitar', S.straighten, function (v) { set('straighten', v); }, 'Vira reta, círculo/elipse ou retângulo'),
      U.switchRow('Rabisco apaga texto, forma ou imagem', S.scribbleDel !== false, function (v) { set('scribbleDel', v); }, 'Risque de um lado a outro, em vai-e-vem, por cima do objeto. Dá para desfazer'),
      U.switchRow('Gestos de 2 e 3 dedos', S.gestures, function (v) { set('gestures', v); }, 'Toque com 2 dedos = desfazer · 3 dedos = refazer')
    ]));
    var CV = S.conv || {};
    wrap.appendChild(section('Conversão de escrita em texto', [
      fldSel('Fonte padrão', [{ v: 'sans', t: 'Sans-serif' }, { v: 'serif', t: 'Com serifa' }, { v: 'mono', t: 'Monoespaçada' }, { v: 'hand', t: 'Manuscrita' }], CV.ff || 'sans', function (v) { set('conv', Object.assign({}, S.conv || {}, { ff: v })); }),
      U.slider('Tamanho padrão da letra', 10, 60, 1, CV.fs || 20, function (v) { set('conv', Object.assign({}, S.conv || {}, { fs: v })); }),
      U.switchRow('Tamanho automático (pela altura da letra escrita)', !!CV.auto, function (v) { set('conv', Object.assign({}, S.conv || {}, { auto: v })); }, 'Selecione a escrita e toque em "Converter escrita em texto"')
    ]));
    wrap.appendChild(section('Zoom e visualização', [
      U.switchRow('Zoom mínimo = largura da página', !!S.lockWidth, function (v) { set('lockWidth', v); }, 'A página nunca fica menor que a tela e fica sempre centralizada. O zoom para aumentar continua livre')
    ]));
    wrap.appendChild(section('Páginas novas', [
      fldSel('Modelo padrão', Tpl.LIST.map(function (t) { return { v: t.id, t: t.n }; }), S.tpl, function (v) { set('tpl', v); }),
      h('label', { class: 'row' }, h('span', { class: 'rl' }, 'Tamanho do papel'), paperSelect(S.paper, function (v) { set('paper', v); })),
      h('div', { class: 'row' }, h('span', { class: 'rl' }, 'Orientação'), U.seg([{ v: 'portrait', t: 'Retrato' }, { v: 'landscape', t: 'Paisagem' }], S.orient, function (v) { set('orient', v); })),
      h('div', { class: 'row col' }, h('span', { class: 'rl' }, 'Cor da página'), swatches(PAGE_BGS, S.pageBg, function (c) { set('pageBg', c); }))
    ]));
    var hours = []; for (var i = 0; i <= 24; i++) hours.push({ v: i, t: pad(i) + ':00' });
    wrap.appendChild(section('Agenda (páginas dos dias)', [
      fldSel('Layout padrão', Tpl.AGENDA.map(function (t) { return { v: t.id, t: t.n }; }), S.agLayout, function (v) { set('agLayout', v); }),
      fldSel('Primeira hora do dia', hours.slice(0, 24), S.agH0, function (v) { set('agH0', v); }),
      fldSel('Última hora do dia', hours.slice(1), S.agH1, function (v) { set('agH1', v); }),
      fldSel('Intervalo das linhas', [{ v: 60, t: '1 hora' }, { v: 30, t: '30 minutos' }, { v: 15, t: '15 minutos' }], S.agStep, function (v) { set('agStep', v); })
    ], 'Vale para os dias que ainda não foram abertos. Cada dia pode trocar o layout em “Formato da página”.'));
    var notif = G.Notification ? Notification.permission : 'unsupported';
    wrap.appendChild(section('Alertas', [
      fldSel('Avisar antes (padrão)', Al.LEADS, S.alertLead, function (v) { set('alertLead', v); }),
      U.switchRow('Tocar som', S.alertSound, function (v) { set('alertSound', v); if (v) Al.beep(2); }),
      U.switchRow('Vibrar', S.alertVibrate, function (v) { set('alertVibrate', v); }),
      U.switchRow('Notificação do sistema', S.alertNotif, function (v) { set('alertNotif', v); if (v && G.Notification && Notification.permission === 'default') Notification.requestPermission().then(renderTab); }, notif === 'granted' ? 'Permitida' : notif === 'denied' ? 'Bloqueada nas configurações do navegador' : 'Será solicitada ao ativar'),
      h('div', { class: 'row' }, h('span', { class: 'rl' }, 'Testar alerta'), h('button', { class: 'btn', text: 'Disparar teste', onclick: function () {
        var M = App.meta(), n = new Date(), k = dkey(n), id = 'teste' + Date.now();
        M.reminders.push({ id: id, date: k, time: pad(n.getHours()) + ':' + pad(n.getMinutes()), title: 'Alerta de teste', note: 'Som, vibração e aviso funcionando', lead: 0, repeat: 'none' });
        Al.tick(function () {}); M.reminders = M.reminders.filter(function (x) { return x.id !== id; }); App.save();
      } }))
    ], 'No aparelho instalado, os alertas também são agendados no sistema e tocam com o app fechado.'));
    wrap.appendChild(backupSection());
    wrap.appendChild(widgetsSection());
    wrap.appendChild(section('Dados', [
      h('div', { class: 'row' }, h('span', { class: 'rl' }, 'Nome do autor (PDF)'), h('input', { class: 'inp', value: S.author || '', placeholder: 'Seu nome', oninput: function (e) { set('author', e.target.value); } })),
      h('div', { class: 'row' }, h('span', { class: 'rl' }, 'Backup completo', h('small', null, 'Cadernos, agenda, lembretes e ajustes em um arquivo')),
        h('div', { class: 'btns' }, h('button', { class: 'btn', html: I('download', 18) + ' Exportar', onclick: async function () {
          var txt = await G.Store.exportAll(), r = await G.Files.save(G.Files.safeName('Backup Anotacoes ' + dkey(new Date()), '.json'), txt, 'application/json');
          U.toast(r.how === 'cancel' ? 'Cancelado' : 'Backup gerado');
        } }), h('button', { class: 'btn', text: 'Restaurar…', onclick: function () {
          var f = h('input', { type: 'file', accept: '.json,application/json' });
          f.addEventListener('change', async function () {
            if (!f.files[0]) return;
            U.confirm('Restaurar backup', 'Isso substitui TODOS os dados atuais pelos do arquivo. Continuar?', 'Restaurar', async function () {
              try { await G.Store.importAll(await f.files[0].text()); App.applyTheme(); App.applyEngine(); U.toast('Backup restaurado'); tab = 'nb'; renderTab(); } catch (e) { U.toast('Arquivo inválido: ' + e.message, 4000); }
            }, true);
          }); f.click();
        } }))),
      h('div', { class: 'row' }, h('span', { class: 'rl' }, 'Armazenamento'), h('span', { class: 'muted' }, G.Store.backend() === 'idb' ? 'Interno do aparelho (IndexedDB)' : G.Store.backend() === 'ls' ? 'localStorage' : 'Temporário (memória) — não persiste neste ambiente')),
      h('div', { class: 'row' }, h('span', { class: 'rl' }, 'Apagar tudo'), h('button', { class: 'btn danger', text: 'Apagar todos os dados', onclick: function () {
        U.confirm('Apagar tudo', 'Todos os cadernos, agendas e lembretes serão apagados. Faça um backup antes.', 'Apagar tudo', async function () { await G.Store.wipe(); tab = 'nb'; renderTab(); }, true);
      } }))
    ]));
    wrap.appendChild(aboutSection());
    main.appendChild(wrap);
  }

  /* ---------- abrir documentos (implementados em editor.js) ---------- */
  App.openNotebook = function (id) { return App.editorOpen('nb', id); };
  App.openDay = function (key) { return App.editorOpen('day', key); };

  /* ---------- inicialização ---------- */
  App.splash = function (force) {
    var sp = document.getElementById('splash');
    if (!sp) return;
    var S = G.Store.meta() ? App.S() : {};
    if (!force && (S.splash === false || G.__skipSplash)) { sp.remove(); return; }
    sp.querySelector('.sp-logo').innerHTML = G.BrandMark(180, '#534AB7');
    sp.style.setProperty('--cover', Math.ceil(Math.hypot(innerWidth, innerHeight) / 40) + 2);
    var done = false, end = function () { if (done) return; done = true; sp.classList.add('out'); setTimeout(function () { sp.remove(); }, 500); };
    sp.addEventListener('click', end);
    setTimeout(end, 2900);
  };
  App.boot = async function () {
    await G.Store.init();
    App.splash();
    App.applyTheme();
    if (G.matchMedia) { try { G.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', App.applyTheme); } catch (e) {} }
    Al.init({
      meta: App.meta, settings: App.S, save: App.save,
      fired: function () { return App.meta().fired; }
    }, function () { App.refreshHome(); if (App.editorRefreshExtras) App.editorRefreshExtras(); });
    G.addEventListener('pagehide', function () { G.Store.flush(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) G.Store.flush(); });
    App.buildEditor();
    App.showHome('nb');
    G.Backup.init(); G.Widgets.init(); G.Upd.init();
    Al.syncNative();
  };
})(window);
