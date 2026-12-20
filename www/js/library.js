/* Favoritos, etiquetas e busca em tudo (cadernos, páginas, agenda, lembretes e cálculos salvos). */
(function (G) {
  'use strict';
  var U = G.UI, h = U.h, I = U.icon, C = G.Calc;
  var Lib = G.Lib = {};
  var TAGC = ['#d9534f', '#f0a02a', '#2e9e6b', '#2f6fdb', '#7b52c9', '#e0629a', '#12908e', '#667085'];

  function M() { return G.App.meta(); }
  function save() { G.App.save(); }
  function norm(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  Lib.norm = norm;

  /* ---------------- etiquetas ---------------- */
  Lib.tags = function () { var m = M(); if (!m.tags) m.tags = []; return m.tags; };
  Lib.tagById = function (id) { return Lib.tags().filter(function (t) { return t.id === id; })[0]; };
  Lib.tagChips = function (ids, max) {
    var w = h('span', { class: 'tagchips' }), n = 0;
    (ids || []).forEach(function (id) {
      var t = Lib.tagById(id); if (!t) return;
      if (max && n >= max) return; n++;
      w.appendChild(h('i', { class: 'tg', style: { '--tg': t.color }, text: t.name }));
    });
    var extra = (ids || []).filter(function (id) { return Lib.tagById(id); }).length - n;
    if (extra > 0) w.appendChild(h('i', { class: 'tg more', text: '+' + extra }));
    return w;
  };
  /* janela para escolher (e criar/renomear/apagar) etiquetas. onchange recebe a lista escolhida. */
  Lib.tagPicker = function (title, current, onchange, manageOnly) {
    var sel = (current || []).slice(), box = h('div', { class: 'tagpick' }), list = h('div', { class: 'tagrows' });
    var nm = h('input', { class: 'inp', type: 'text', placeholder: 'Nova etiqueta (ex.: Bosch, Auditoria)' }), color = TAGC[Lib.tags().length % TAGC.length];
    var sw = G.App.swatches(TAGC, color, function (c) { color = c; });
    function draw() {
      list.innerHTML = '';
      if (!Lib.tags().length) list.appendChild(h('p', { class: 'muted' }, 'Ainda não há etiquetas. Crie a primeira abaixo.'));
      Lib.tags().forEach(function (t) {
        var on = sel.indexOf(t.id) >= 0;
        var row = h('div', { class: 'tagrow' });
        var b = h('button', { type: 'button', class: 'tagbtn' + (on ? ' on' : ''), style: { '--tg': t.color }, html: (manageOnly ? '' : '<span class="tick">' + (on ? '✓' : '') + '</span>') + '<span class="tn"></span>' });
        b.querySelector('.tn').textContent = t.name;
        if (!manageOnly) b.addEventListener('click', function () { var k = sel.indexOf(t.id); if (k >= 0) sel.splice(k, 1); else sel.push(t.id); draw(); });
        row.appendChild(b);
        row.appendChild(U.ibtn('text', 'Renomear', function () { U.prompt('Renomear etiqueta', 'Nome', t.name, 'Salvar', function (v) { t.name = v; save(); draw(); }); }));
        row.appendChild(U.ibtn('star', 'Mudar cor', function () { var mm = U.modal('Cor da etiqueta', G.App.swatches(TAGC, t.color, function (c) { t.color = c; save(); mm.close(); draw(); }), { cls: 'small' }); }));
        row.appendChild(U.ibtn('trash', 'Apagar etiqueta', function () {
          U.confirm('Apagar etiqueta', 'Apagar “' + t.name + '”? Ela sai de todos os cadernos e páginas.', 'Apagar', function () {
            M().tags = Lib.tags().filter(function (x) { return x.id !== t.id; });
            M().notebooks.forEach(function (n) { if (n.tags) n.tags = n.tags.filter(function (x) { return x !== t.id; }); });
            sel = sel.filter(function (x) { return x !== t.id; }); save(); draw();
            Lib.pageTagScrub(t.id);
          }, true);
        }));
        list.appendChild(row);
      });
    }
    function add() {
      var v = nm.value.trim(); if (!v) return;
      if (Lib.tags().some(function (t) { return norm(t.name) === norm(v); })) { U.toast('Essa etiqueta já existe'); return; }
      var t = { id: G.Store.uid(), name: v, color: color }; Lib.tags().push(t); if (!manageOnly) sel.push(t.id); save(); nm.value = ''; draw();
    }
    nm.addEventListener('keydown', function (e) { if (e.key === 'Enter') add(); });
    box.appendChild(list);
    box.appendChild(h('div', { class: 'tagnew' }, nm, sw, h('button', { class: 'btn small primary', text: 'Criar', onclick: add })));
    draw();
    U.modal(title, box, { cls: 'small', buttons: manageOnly ? [{ text: 'Fechar', cls: 'primary', onclick: function () { if (onchange) onchange(); } }] : [{ text: 'Cancelar', cls: 'ghost' }, { text: 'Concluir', cls: 'primary', onclick: function () { onchange(sel); } }], onclose: manageOnly ? onchange : null });
  };
  /* ao apagar uma etiqueta, tira dos objetos de página já carregados */
  Lib.pageTagScrub = function (id) {
    var cached = G.Store._pages ? G.Store._pages() : null;
    if (cached) cached.forEach(function (p) { if (p.tags && p.tags.indexOf(id) >= 0) { p.tags = p.tags.filter(function (x) { return x !== id; }); G.Store.savePage(p); } });
  };

  /* ---------------- favoritos ---------------- */
  Lib.favPages = function () { var m = M(); if (!m.favPages) m.favPages = []; return m.favPages; };
  Lib.isNbFav = function (n) { return !!n.fav; };
  Lib.toggleNbFav = function (n) { if (n.fav) delete n.fav; else n.fav = Date.now(); save(); };
  Lib.isPageFav = function (pid) { return Lib.favPages().some(function (f) { return f.pid === pid; }); };
  Lib.togglePageFav = function (kind, ref, pid) {
    var l = Lib.favPages(), i = -1; l.forEach(function (f, k) { if (f.pid === pid) i = k; });
    if (i >= 0) l.splice(i, 1); else l.push({ pid: pid, kind: kind, ref: ref, t: Date.now() });
    save(); return i < 0;
  };
  /* abre uma página, onde quer que ela esteja */
  Lib.openPage = async function (kind, ref, pid) {
    var doc = kind === 'nb' ? M().notebooks.filter(function (n) { return n.id === ref; })[0] : M().days[ref];
    if (!doc) { U.toast('Esta página não existe mais'); return; }
    var i = doc.pages.indexOf(pid); if (i >= 0) doc.last = i;
    if (kind === 'nb') await G.App.openNotebook(ref); else await G.App.openDay(ref);
  };
  function pageLabel(kind, ref, pid) {
    var doc = kind === 'nb' ? M().notebooks.filter(function (n) { return n.id === ref; })[0] : M().days[ref];
    if (!doc) return null;
    var i = doc.pages.indexOf(pid); if (i < 0) return null;
    var nm = kind === 'nb' ? doc.name : 'Agenda · ' + ref.split('-').reverse().join('/');
    return { doc: doc, idx: i, name: nm };
  }

  /* ---------------- tela: Favoritos ---------------- */
  Lib.renderFavorites = function (main) {
    var m = M();
    main.appendChild(h('header', { class: 'home-head' }, h('div', null, h('h1', null, 'Favoritos'), h('p', null, 'Cadernos, páginas e ferramentas que você marcou com a estrela'))));
    var wrap = h('div', { class: 'fav-wrap' }), any = false;
    var nbs = m.notebooks.filter(function (n) { return n.fav; }).sort(function (a, b) { return b.fav - a.fav; });
    if (nbs.length) {
      any = true; var g = h('div', { class: 'nb-grid' }); nbs.forEach(function (n) { g.appendChild(G.App.notebookCard(n)); });
      wrap.appendChild(h('h2', { class: 'fav-h' }, 'Cadernos')); wrap.appendChild(g);
    }
    var pgs = Lib.favPages().map(function (f) { var l = pageLabel(f.kind, f.ref, f.pid); return l ? { f: f, l: l } : null; }).filter(Boolean).sort(function (a, b) { return b.f.t - a.f.t; });
    if (pgs.length) {
      any = true; var gp = h('div', { class: 'fav-pages' });
      pgs.forEach(function (x) {
        var cv = h('canvas', { class: 'fav-thumb' });
        var card = h('div', { class: 'fav-card', tabindex: 0 }, h('div', { class: 'ft' }, cv), h('div', { class: 'fi' }, h('b', null, x.l.name), h('span', null, 'Página ' + (x.l.idx + 1)), Lib.tagChips(null)));
        var star = h('button', { class: 'ibtn on fav-star', title: 'Remover dos favoritos', html: I('star', 20), onclick: function (e) { e.stopPropagation(); Lib.togglePageFav(x.f.kind, x.f.ref, x.f.pid); G.App.refreshHome(); } });
        card.appendChild(star);
        card.addEventListener('click', function () { Lib.openPage(x.f.kind, x.f.ref, x.f.pid); });
        G.Store.loadPage(x.f.pid).then(function (p) { if (p) { G.App.thumbInto(cv, p, null, 200); var fi = card.querySelector('.fi'); var tc = Lib.tagChips(p.tags, 3); fi.replaceChild(tc, fi.lastChild); } });
        gp.appendChild(card);
      });
      wrap.appendChild(h('h2', { class: 'fav-h' }, 'Páginas')); wrap.appendChild(gp);
    }
    var tl = G.Tools ? G.Tools.LIST.filter(function (t) { return G.Tools.isFav(t.id); }) : [];
    if (tl.length) {
      any = true; var gt = h('div', { class: 'tcards' });
      tl.forEach(function (t) { gt.appendChild(h('button', { class: 'tcard', onclick: function () { G.App.showHome('fer'); G.App.openTool(t.id); }, html: I(t.icon, 26) + '<span><b>' + t.name + '</b><small>' + t.desc + '</small></span>' })); });
      wrap.appendChild(h('h2', { class: 'fav-h' }, 'Ferramentas')); wrap.appendChild(gt);
    }
    if (!any) wrap.appendChild(h('div', { class: 'welcome' }, h('h3', null, 'Nada marcado ainda'),
      h('p', null, 'Toque na estrela de um caderno na tela Cadernos, na estrela do editor para marcar a página aberta, ou na estrela dentro de uma ferramenta. Tudo o que você marcar aparece aqui, separado.')));
    main.appendChild(wrap);
  };

  /* ---------------- tela: Buscar ---------------- */
  var index = null, building = null, S = { q: '', kind: 'all', tags: [], fav: false };
  G.Store.onChange(function () { index = null; });
  async function buildIndex() {
    if (index) return index;
    if (building) return building;
    building = (async function () {
      var m = M(), ent = [];
      for (var ni = 0; ni < m.notebooks.length; ni++) {
        var n = m.notebooks[ni];
        ent.push({ type: 'nb', id: n.id, title: n.name, text: n.name, tags: n.tags || [], fav: !!n.fav, nb: n });
        for (var pi = 0; pi < n.pages.length; pi++) { var p = await G.Store.loadPage(n.pages[pi]); if (p) ent.push(pageEntry('nb', n.id, n.name, n, pi, p)); }
      }
      var keys = Object.keys(m.days || {});
      for (var di = 0; di < keys.length; di++) {
        var d = m.days[keys[di]];
        for (var qi = 0; qi < d.pages.length; qi++) { var pp = await G.Store.loadPage(d.pages[qi]); if (pp) ent.push(pageEntry('day', keys[di], 'Agenda · ' + keys[di].split('-').reverse().join('/'), d, qi, pp)); }
      }
      (m.reminders || []).forEach(function (r) { ent.push({ type: 'rem', id: r.id, title: r.title || 'Lembrete', text: (r.title || '') + ' ' + (r.note || ''), snippetSrc: (r.note || ''), date: r.date, time: r.time, tags: [], fav: false }); });
      ((m.tools && m.tools.saves) || []).forEach(function (s) { ent.push({ type: 'calc', id: s.id, title: (G.Tools.byId(s.kind) || { name: 'Cálculo' }).name, text: s.text, snippetSrc: s.text, tags: [], fav: false, sv: s }); });
      index = ent; return ent;
    })();
    try { return await building; } finally { building = null; }
  }
  function pageEntry(kind, ref, name, doc, i, p) {
    var txt = [], kinds = { tx: 0, s: 0, im: 0 };
    (p.objs || []).forEach(function (o) { if (o.t === 'tx' && o.txt) txt.push(o.txt); else if (o.t === 'ck' && G.Ck) txt.push(G.Ck.text(o)); else if (o.t === 'tb' && G.Tb) txt.push(G.Tb.text(o)); else if (G.Smart && G.Smart.is(o.t)) txt.push(G.Smart.text(o)); else if (o.t === 'nd' && o.txt) txt.push(o.txt); });
    if (p.idx && p.idx.t) txt.push(p.idx.t);
    return { type: 'page', kind: kind, ref: ref, pid: p.id, title: (p.title || '') , where: name + ' · página ' + (i + 1), text: (p.title || '') + ' ' + txt.join(' \n ') + ' ' + (p.pdfText || ''), snippetSrc: txt.join(' · ') || (p.pdfText || ''), tags: p.tags || [], fav: Lib.isPageFav(p.id), p: p, has: (p.objs || []).length };
  }
  function snippet(src, terms) {
    if (!src) return null; var n = norm(src), at = -1;
    for (var i = 0; i < terms.length; i++) { var k = n.indexOf(terms[i]); if (k >= 0 && (at < 0 || k < at)) at = k; }
    if (at < 0) return src.slice(0, 90);
    var a = Math.max(0, at - 40), b = Math.min(src.length, at + 70);
    return (a > 0 ? '… ' : '') + src.slice(a, b).replace(/\s+/g, ' ') + (b < src.length ? ' …' : '');
  }
  function hl(el, text, terms) {
    var n = norm(text), marks = [];
    terms.forEach(function (t) { if (!t) return; var k = 0; while ((k = n.indexOf(t, k)) >= 0) { marks.push([k, k + t.length]); k += t.length; } });
    marks.sort(function (a, b) { return a[0] - b[0]; });
    var out = [], pos = 0;
    marks.forEach(function (r) { if (r[0] < pos) return; out.push(text.slice(pos, r[0])); out.push(h('mark', null, text.slice(r[0], r[1]))); pos = r[1]; });
    out.push(text.slice(pos)); out.forEach(function (x) { el.appendChild(typeof x === 'string' ? document.createTextNode(x) : x); });
    return el;
  }
  /* ---- índice da escrita à mão ---- */
  function inkOf(p) { return (p.objs || []).filter(function (o) { return o.t === 's' && o.k !== 'marker' && o.pts && o.pts.length >= 6; }); }
  function inkHash(strokes) { var n = 0, a = 0; strokes.forEach(function (o) { n += o.pts.length; for (var i = 0; i < o.pts.length; i += 3) a = (a + Math.round(o.pts[i] * 7 + o.pts[i + 1] * 13)) % 1000003; }); return strokes.length + ':' + n + ':' + a; }
  async function allPages() {
    var m = M(), out = [], i, j;
    for (i = 0; i < m.notebooks.length; i++) for (j = 0; j < m.notebooks[i].pages.length; j++) { var p = await G.Store.loadPage(m.notebooks[i].pages[j]); if (p) out.push(p); }
    Object.keys(m.days || {}).forEach(function (k) { m.days[k].pages.forEach(function (id) { out.push(id); }); });
    for (i = 0; i < out.length; i++) if (typeof out[i] === 'string') out[i] = await G.Store.loadPage(out[i]);
    return out.filter(Boolean);
  }
  /* quantas páginas têm escrita nova ou alterada desde a última leitura */
  Lib.inkPending = async function () { var ps = await allPages(); return ps.filter(function (p) { var s = inkOf(p); return s.length && !(p.idx && p.idx.h === inkHash(s)); }); };
  Lib.indexInk = async function (pages, onProg, cancel, recog) {
    var done = 0, fail = 0; recog = recog || G.Ink.recognize;
    for (var i = 0; i < pages.length; i++) {
      if (cancel && cancel()) break;
      var p = pages[i], s = inkOf(p); if (onProg) onProg(i, pages.length);
      try { var t = await recog(s.map(function (o) { return { id: o.id, pts: o.pts.slice() }; })); p.idx = { h: inkHash(s), t: t || '' }; G.Store.savePage(p, true); done++; }
      catch (e) { fail++; if (e && e.message === 'sem-claude') break; }
    }
    index = null; return { done: done, fail: fail };
  };
  function indexUi(after) {
    Lib.inkPending().then(function (pend) {
      if (!pend.length) { U.toast('A escrita à mão já está toda indexada'); return; }
      var native = G.Native && G.Native.isApp(), stop = false, bar = h('div', { class: 'ink-status' }, 'Pronto para ler ' + pend.length + (pend.length === 1 ? ' página' : ' páginas') + ' com escrita à mão.');
      var go = false;
      var m = U.modal('Indexar escrita à mão', h('div', { class: 'form' }, h('p', { class: 'msg' }, 'A escrita à mão é lida uma vez e o texto fica guardado só para a busca; nada muda nas páginas. ' + (native ? 'A leitura é feita no aparelho (a primeira vez baixa o idioma português).' : 'Na prévia a leitura é feita pelo Claude, uma página por vez, e ele pede sua permissão.') + ' Depois, só as páginas que você alterar são lidas de novo.'), bar), { cls: 'small', sticky: true, onclose: function () { stop = true; }, buttons: [{ text: 'Fechar', cls: 'ghost' }, { text: 'Ler agora', cls: 'primary', keep: true, onclick: function () {
        if (go) return false; go = true;
        Lib.indexInk(pend, function (i, n) { bar.textContent = 'Lendo página ' + (i + 1) + ' de ' + n + '…'; }, function () { return stop; }).then(function (r) { bar.textContent = r.done + ' lidas' + (r.fail ? ', ' + r.fail + ' sem sucesso' : '') + '.'; go = false; if (after) after(); });
        return false;
      } }] });
    });
  }
  Lib.renderSearch = function (main) {
    var input = h('input', { class: 'inp search', type: 'search', placeholder: 'Buscar em cadernos, páginas, agenda, lembretes e cálculos…', value: S.q, autocomplete: 'off' });
    main.appendChild(h('header', { class: 'home-head' }, h('div', null, h('h1', null, 'Buscar'), h('p', null, 'Texto digitado, títulos, nomes, lembretes, etiquetas e cálculos salvos')), h('div', { class: 'grow' }), input,
      h('button', { class: 'btn', html: I('pen', 18) + ' Indexar escrita à mão', onclick: function () { indexUi(function () { run(); }); } }),
      h('button', { class: 'btn', html: I('star', 18) + ' Etiquetas', onclick: function () { Lib.tagPicker('Etiquetas', [], function () { draw(); }, true); } })));
    var filters = h('div', { class: 'sfilters' }), res = h('div', { class: 'sres' });
    main.appendChild(filters); main.appendChild(res);
    var KINDS = [{ v: 'all', t: 'Tudo' }, { v: 'nb', t: 'Cadernos' }, { v: 'page', t: 'Páginas' }, { v: 'rem', t: 'Lembretes' }, { v: 'calc', t: 'Cálculos' }];
    function drawFilters() {
      filters.innerHTML = '';
      filters.appendChild(U.seg(KINDS, S.kind, function (v) { S.kind = v; run(); }));
      var fb = h('button', { class: 'tchip' + (S.fav ? ' on' : ''), html: I('star', 14) + ' Só favoritos', onclick: function () { S.fav = !S.fav; fb.classList.toggle('on', S.fav); run(); } }); filters.appendChild(fb);
      Lib.tags().forEach(function (t) {
        var on = S.tags.indexOf(t.id) >= 0;
        var b = h('button', { class: 'tchip tg' + (on ? ' on' : ''), style: { '--tg': t.color }, text: t.name });
        b.addEventListener('click', function () { var k = S.tags.indexOf(t.id); if (k >= 0) S.tags.splice(k, 1); else S.tags.push(t.id); b.classList.toggle('on', k < 0); run(); });
        filters.appendChild(b);
      });
    }
    var tmr = null;
    input.addEventListener('input', function () { S.q = input.value; clearTimeout(tmr); tmr = setTimeout(run, 180); });
    function draw() { drawFilters(); run(); }
    async function run() {
      res.innerHTML = ''; res.appendChild(h('p', { class: 'muted' }, 'Procurando…'));
      var ent = await buildIndex(), terms = norm(S.q).split(/\s+/).filter(Boolean), out = [];
      S.tags = S.tags.filter(function (id) { return Lib.tagById(id); });
      ent.forEach(function (e) {
        if (S.kind !== 'all' && e.type !== S.kind) return;
        if (S.fav && !e.fav) return;
        if (S.tags.length && !S.tags.every(function (t) { return (e.tags || []).indexOf(t) >= 0; })) return;
        var tagTxt = (e.tags || []).map(function (id) { var t = Lib.tagById(id); return t ? t.name : ''; }).join(' ');
        var hay = norm(e.text + ' ' + tagTxt + ' ' + (e.where || ''));
        if (terms.length && !terms.every(function (t) { return hay.indexOf(t) >= 0; })) return;
        if (!terms.length && !S.tags.length && !S.fav && S.kind === 'all') return; /* sem filtro: não lista tudo */
        if (!terms.length && e.type === 'page' && !e.has) return;
        out.push(e);
      });
      res.innerHTML = '';
      if (!terms.length && !S.tags.length && !S.fav && S.kind === 'all') {
        res.appendChild(h('div', { class: 'welcome' }, h('h3', null, 'Busca em tudo'), h('p', null, 'Digite uma palavra para procurar. Dá para filtrar por etiqueta, só favoritos ou por tipo. A busca atual lê texto digitado, nomes, títulos de página, lembretes e cálculos; a escrita à mão (caneta) ainda não entra na busca.')));
        return;
      }
      if (!out.length) { res.appendChild(h('p', { class: 'empty' }, 'Nada encontrado.')); return; }
      var order = { nb: 0, page: 1, rem: 2, calc: 3 }; out.sort(function (a, b) { return order[a.type] - order[b.type]; });
      res.appendChild(h('p', { class: 'muted' }, out.length + (out.length === 1 ? ' resultado' : ' resultados')));
      var shown = 0, LIM = 60;
      function more() {
        out.slice(shown, shown + LIM).forEach(function (e) { res.insertBefore(resultRow(e, terms), res.lastElementChild && res.lastElementChild.classList.contains('morebtn') ? res.lastElementChild : null); });
        shown += LIM; var mb = res.querySelector('.morebtn'); if (mb) mb.remove();
        if (shown < out.length) res.appendChild(h('button', { class: 'btn morebtn', text: 'Mostrar mais (' + (out.length - shown) + ')', onclick: more }));
      }
      more();
    }
    draw();
    setTimeout(function () { if (!S.q) input.focus(); }, 60);
  };
  function resultRow(e, terms) {
    var icon = e.type === 'nb' ? 'notebook' : e.type === 'page' ? 'pages' : e.type === 'rem' ? 'bell' : 'convert';
    var ttl = h('b'), sub = h('span', { class: 'rs' }), line2 = null;
    if (e.type === 'nb') { hl(ttl, e.title, terms); line2 = e.nb.pages.length + ' páginas'; }
    else if (e.type === 'page') { hl(ttl, e.title || e.where, terms); line2 = e.title ? e.where : null; var sn = snippet(e.snippetSrc, terms); if (sn) hl(sub, sn, terms); else if (!e.has) sub.textContent = 'Página em branco'; }
    else if (e.type === 'rem') { ttl.textContent = e.title; line2 = (e.date || '').split('-').reverse().join('/') + ' ' + (e.time || ''); var s2 = snippet(e.snippetSrc, terms); if (s2) hl(sub, s2, terms); }
    else { ttl.textContent = e.title; var s3 = snippet(e.snippetSrc, terms); hl(sub, (s3 || '').replace(/\n/g, ' · '), terms); }
    var thumb = null;
    if (e.type === 'page') { var cv = h('canvas', { class: 'rthumb' }); thumb = h('div', { class: 'rt' }, cv); setTimeout(function () { try { G.App.thumbInto(cv, e.p, null, 72); } catch (x) {} }, 0); }
    else thumb = h('div', { class: 'rt ic', html: I(icon, 24) });
    var row = h('button', { class: 'rrow', type: 'button' }, thumb, h('div', { class: 'rb' }, ttl, line2 ? h('small', null, line2) : null, sub, (e.tags && e.tags.length) ? Lib.tagChips(e.tags, 4) : null), e.fav ? h('span', { class: 'rfav', html: I('star', 16) }) : null);
    row.addEventListener('click', function () {
      if (e.type === 'nb') G.App.openNotebook(e.id);
      else if (e.type === 'page') Lib.openPage(e.kind, e.ref, e.pid);
      else if (e.type === 'rem') { G.App.setAgendaDay && G.App.setAgendaDay(e.date); G.App.showHome('ag'); }
      else { G.App.showHome('fer'); G.App.openSavedCalc(e.sv); }
    });
    return row;
  }

  /* ---------------- tela: Ferramentas ---------------- */
  var toolHost = null, toolOpen = null;
  Lib.renderTools = function (main) {
    toolHost = main;
    if (toolOpen) { showTool(toolOpen); return; }
    main.appendChild(h('header', { class: 'home-head' }, h('div', null, h('h1', null, 'Ferramentas'), h('p', null, 'Páginas interativas para o dia a dia administrativo'))));
    var wrap = h('div', { class: 'fav-wrap' }), g = h('div', { class: 'tcards' });
    G.Tools.LIST.forEach(function (t) {
      var c = h('button', { class: 'tcard', onclick: function () { toolOpen = t.id; G.App.refreshHome(); }, html: I(t.icon, 28) + '<span><b>' + t.name + (G.Tools.isFav(t.id) ? ' ★' : '') + '</b><small>' + t.desc + '</small></span>' });
      g.appendChild(c);
    });
    wrap.appendChild(g);
    var saves = (M().tools && M().tools.saves) || [];
    wrap.appendChild(h('h2', { class: 'fav-h' }, 'Cálculos salvos'));
    if (!saves.length) wrap.appendChild(h('p', { class: 'empty' }, 'Quando você tocar em “Salvar cálculo” dentro de uma ferramenta, ele aparece aqui para abrir de novo.'));
    saves.slice(0, 80).forEach(function (s) {
      var def = G.Tools.byId(s.kind) || { name: 'Cálculo', icon: 'convert' }, d = new Date(s.ts);
      var row = h('div', { class: 'srow' }, h('button', { class: 'sopen', onclick: function () { G.App.openSavedCalc(s); }, html: I(def.icon, 22) + '<span><b>' + def.name + '</b><small></small></span>' }),
        h('small', { class: 'sd' }, G.App.fmtDate(s.ts) + ' ' + C.pad(d.getHours()) + ':' + C.pad(d.getMinutes())),
        U.ibtn('copy', 'Copiar', function () { try { navigator.clipboard.writeText(s.text); U.toast('Copiado'); } catch (e) {} }),
        U.ibtn('trash', 'Excluir', function () { M().tools.saves = M().tools.saves.filter(function (x) { return x.id !== s.id; }); save(); G.App.refreshHome(); }));
      row.querySelector('small').textContent = (s.text || '').split('\n')[0].slice(0, 110);
      wrap.appendChild(row);
    });
    main.appendChild(wrap);
  };
  function showTool(kind, saved) {
    var main = toolHost; main.innerHTML = '';
    var opts = { onBack: function () { toolOpen = null; G.App.refreshHome(); } };
    if (saved) G.Tools.openSaved(saved, main, opts); else main.appendChild(G.Tools.view(kind, opts));
  }
  G.App.openTool = function (kind) { toolOpen = kind; G.App.refreshHome(); };
  G.App.openSavedCalc = function (sv) {
    toolOpen = sv.kind; var s = G.Tools.byId(sv.kind); if (!s) return;
    G.App.showHome('fer');
    /* restaura o estado salvo e redesenha */
    var st = G.App.meta().tools.st[sv.kind] || (G.App.meta().tools.st[sv.kind] = {});
    Object.keys(st).forEach(function (k) { delete st[k]; }); Object.assign(st, JSON.parse(JSON.stringify(sv.state))); save(); G.App.refreshHome();
  };
  Lib.resetTool = function () { toolOpen = null; };
})(window);
