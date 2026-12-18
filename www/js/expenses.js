/* Controle de despesas e controle de viagens (ferramentas).
   Dados em meta.exp (lançamentos, categorias, limites) e meta.trips; comprovantes ficam à parte (Store.putBlob).
   O PDF de prestação de contas é desenhado em canvas e montado com G.PDF (um JPEG por página). */
(function (G) {
  'use strict';
  var U = G.UI, h = U.h, I = U.icon, C = G.Calc, T = G.Tools, X = T.ui;
  var Exp = G.Exp = {};

  var CATS = ['Alimentação', 'Transporte', 'Hospedagem', 'Combustível', 'Material', 'Serviços', 'Saúde', 'Lazer', 'Outros'];
  var PAYS = ['Dinheiro', 'Débito', 'Crédito', 'Pix', 'Cartão corporativo', 'Outro'];
  var CURS = [{ v: 'BRL', t: 'R$ (real)' }, { v: 'USD', t: 'US$ (dólar)' }, { v: 'EUR', t: '€ (euro)' }, { v: 'GBP', t: '£ (libra)' }, { v: 'ARS', t: 'ARS' }, { v: 'CLP', t: 'CLP' }, { v: 'OUT', t: 'Outra' }];
  function meta() { return G.App.meta(); }
  function E() {
    var M = meta(); if (!M.exp) M.exp = {};
    var e = M.exp; if (!e.items) e.items = []; if (!e.cats) e.cats = CATS.slice(); if (!e.budgets) e.budgets = {}; if (!e.ccs) e.ccs = [];
    return e;
  }
  function trips() { var M = meta(); if (!M.trips) M.trips = []; return M.trips; }
  function save() { G.App.save(); }
  function brl(it) { var r = it.cur && it.cur !== 'BRL' ? (it.rate || 0) : 1; return (it.val || 0) * r; }
  function money(v) { return C.money(v); }
  function iso(d) { return d || ''; }
  function fdate(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; }
  function today() { return C.toISO(C.todayJDN()); }
  function monthKey(s) { return (s || '').slice(0, 7); }
  function monthLabel(k) { var m = /^(\d{4})-(\d{2})$/.exec(k || ''); return m ? m[2] + '/' + m[1] : '—'; }
  function num(v) { var n = C.parseNum(v); return isNaN(n) ? 0 : n; }
  function sumBy(items, keyFn) { var o = {}; items.forEach(function (i) { var k = keyFn(i) || '—'; o[k] = (o[k] || 0) + brl(i); }); return o; }
  function sortedPairs(o) { return Object.keys(o).map(function (k) { return [k, o[k]]; }).sort(function (a, b) { return b[1] - a[1]; }); }
  function bars(pairs, color) {
    var max = Math.max.apply(null, pairs.map(function (p) { return Math.abs(p[1]); }).concat([1])), d = h('div', { class: 'xbars' });
    pairs.forEach(function (p) { d.appendChild(h('div', { class: 'xbar' }, h('span', { class: 'xl' }, p[0]), h('div', { class: 'xt' }, h('i', { style: { width: Math.max(2, Math.abs(p[1]) / max * 100) + '%', background: color || '' } })), h('b', null, money(p[1])))); });
    if (!pairs.length) d.appendChild(h('p', { class: 'empty' }, 'Sem dados no período.'));
    return d;
  }

  /* ---------- comprovantes ---------- */
  function shrinkUrl(url, maxDim, q) {
    return new Promise(function (res) {
      var im = new Image(); im.onload = function () {
        var k = Math.min(1, maxDim / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
        var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', q || 0.78));
      }; im.onerror = function () { res(null); }; im.src = url;
    });
  }
  function showReceipt(id) {
    G.Store.getBlob(id).then(function (u) { if (!u) { U.toast('Comprovante não encontrado'); return; } U.modal('Comprovante', h('div', { class: 'rcp-view' }, h('img', { src: u })), { cls: 'wide' }); });
  }

  /* ---------- formulário de lançamento ---------- */
  /* opts: { item?, trip?, onSave } */
  Exp.form = function (opts) {
    opts = opts || {};
    var ex = E(), isNew = !opts.item, it = Object.assign({ id: G.Store.uid(), date: today(), val: 0, cur: 'BRL', rate: 1, cat: ex.cats[0], pay: 'Cartão corporativo', desc: '', kind: opts.trip ? 'corp' : 'pes', cc: '', proj: '', reimb: !!opts.trip, trip: opts.trip || '', rec: '' }, JSON.parse(JSON.stringify(opts.item || {})));
    var repeat = 1, newRec = null, delRec = false;
    var valF = X.txt(it.val ? String(it.val).replace('.', ',') : '', function (v) { it.val = num(v); }, { ph: '0,00' });
    var dateF = X.dt(it.date, function (v) { it.date = v; });
    var rateWrap = h('div'), curSel = X.sel(CURS, it.cur, function (v) { it.cur = v; paintRate(); });
    function paintRate() {
      rateWrap.innerHTML = '';
      if (it.cur !== 'BRL') rateWrap.appendChild(X.fld('Câmbio (R$ por 1 ' + it.cur + ')', X.txt(it.rate ? String(it.rate).replace('.', ',') : '', function (v) { it.rate = num(v); }, { ph: 'ex.: 5,40' }), 'Informe a cotação usada. O total em reais é calculado com ela.'));
    }
    paintRate();
    var catSel = X.sel(ex.cats.map(function (c) { return { v: c, t: c }; }).concat([{ v: '__new', t: '+ Nova categoria…' }]), it.cat, function (v) {
      if (v === '__new') { U.prompt('Nova categoria', 'Nome', '', 'Criar', function (n) { if (ex.cats.indexOf(n) < 0) ex.cats.push(n); it.cat = n; save(); redrawCat(); }); return; } it.cat = v;
    });
    function redrawCat() { catSel.innerHTML = ''; ex.cats.forEach(function (c) { var o = h('option', { value: c, text: c }); if (c === it.cat) o.selected = true; catSel.appendChild(o); }); catSel.appendChild(h('option', { value: '__new', text: '+ Nova categoria…' })); }
    var tripOpts = [{ v: '', t: 'Nenhuma' }].concat(trips().map(function (t) { return { v: t.id, t: (t.dest || 'Viagem') + (t.from ? ' · ' + fdate(t.from) : '') }; }));
    var recWrap = h('div', { class: 'rcp-box' });
    function paintRec() {
      recWrap.innerHTML = '';
      var has = (it.rec && !delRec) || newRec;
      if (has) {
        var im = h('img', { class: 'rcp-th' }); if (newRec) im.src = newRec; else G.Store.getBlob(it.rec).then(function (u) { if (u) im.src = u; });
        recWrap.appendChild(im);
        recWrap.appendChild(h('div', { class: 'rcp-act' }, h('button', { class: 'btn small', text: 'Ver', onclick: function () { if (newRec) U.modal('Comprovante', h('div', { class: 'rcp-view' }, h('img', { src: newRec })), { cls: 'wide' }); else showReceipt(it.rec); } }), h('button', { class: 'btn small danger', text: 'Remover', onclick: function () { newRec = null; delRec = true; paintRec(); } })));
      } else {
        recWrap.appendChild(h('div', { class: 'rcp-act' },
          h('button', { class: 'btn small', html: I('image', 16) + ' Digitalizar', onclick: async function () { var r = await G.Scan.single(); if (r) { newRec = await shrinkUrl(r.url, 1500, 0.78); paintRec(); } } }),
          h('button', { class: 'btn small', html: I('image', 16) + ' Foto', onclick: async function () { var u = await G.Photo.capture(); if (u) { newRec = await shrinkUrl(u, 1500, 0.78); paintRec(); } } }),
          h('button', { class: 'btn small', html: I('notebook', 16) + ' Arquivo', onclick: async function () { var u = await G.Photo.pickFile(false); if (u) { newRec = await shrinkUrl(u, 1500, 0.78); paintRec(); } } })));
      }
    }
    paintRec();
    var desc = X.txt(it.desc, function (v) { it.desc = v; }, { inputmode: 'text', ph: 'Ex.: almoço com cliente' });
    var ccF = X.txt(it.cc, function (v) { it.cc = v; }, { inputmode: 'text', ph: 'Código ou nome' }), prF = X.txt(it.proj, function (v) { it.proj = v; }, { inputmode: 'text', ph: 'Projeto' });
    var body = h('div', { class: 'form xform' },
      X.grid([X.fld('Data', dateF), X.fld('Valor', valF)]),
      X.grid([X.fld('Moeda', curSel), rateWrap]),
      X.fld('Descrição', desc),
      X.grid([X.fld('Categoria', catSel), X.fld('Forma de pagamento', X.sel(PAYS.map(function (p) { return { v: p, t: p }; }), it.pay, function (v) { it.pay = v; }))]),
      X.fld('Tipo', U.seg([{ v: 'pes', t: 'Pessoal' }, { v: 'corp', t: 'Corporativa' }], it.kind, function (v) { it.kind = v; })),
      X.grid([X.fld('Centro de custo', ccF), X.fld('Projeto', prF)]),
      X.grid([X.fld('Viagem', X.sel(tripOpts, it.trip || '', function (v) { it.trip = v; })), X.fld('Reembolsável', U.seg([{ v: 'n', t: 'Não' }, { v: 's', t: 'Sim' }], it.reimb ? 's' : 'n', function (v) { it.reimb = v === 's'; }))]),
      isNew ? X.fld('Repetir todo mês', X.txt('1', function (v) { repeat = Math.max(1, Math.min(60, Math.round(num(v)) || 1)); }, { inputmode: 'numeric' }), 'Para despesas recorrentes: 1 = só esta. Ex.: 12 cria 12 lançamentos mensais.') : null,
      h('div', { class: 'tf' }, h('span', { class: 'tl' }, 'Comprovante'), recWrap));
    var buttons = [{ text: 'Cancelar', cls: 'ghost' }];
    if (!isNew) buttons.push({ text: 'Excluir', cls: 'danger', onclick: function () {
      ex.items = ex.items.filter(function (x) { return x.id !== it.id; }); if (it.rec) G.Store.delBlob(it.rec); save(); if (opts.onSave) opts.onSave(); } });
    buttons.push({ text: 'Salvar', cls: 'primary', onclick: async function () {
      if (!(it.val > 0)) { U.toast('Informe o valor'); return false; }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(it.date)) { U.toast('Informe a data'); return false; }
      if (it.cur !== 'BRL' && !(it.rate > 0)) { U.toast('Informe o câmbio da moeda'); return false; }
      if (delRec && it.rec) { G.Store.delBlob(it.rec); it.rec = ''; }
      if (newRec) { if (it.rec) G.Store.delBlob(it.rec); it.rec = G.Store.uid(); await G.Store.putBlob(it.rec, newRec); }
      if (isNew) {
        var j0 = C.parseISO(it.date);
        for (var k = 0; k < repeat; k++) {
          var c = Object.assign({}, it, { id: k ? G.Store.uid() : it.id, date: k ? C.toISO(C.addMonths(j0, k)) : it.date, rec: k ? '' : it.rec });
          ex.items.push(c);
        }
      } else { var ix = ex.items.findIndex(function (x) { return x.id === it.id; }); if (ix >= 0) ex.items[ix] = it; }
      save(); if (opts.onSave) opts.onSave();
    } });
    U.modal(isNew ? 'Nova despesa' : 'Editar despesa', body, { cls: 'wide', buttons: buttons });
  };

  /* ---------- relatórios em PDF e CSV ---------- */
  var PW = 1190, PH = 1684, MG = 74;
  function Rep(title, sub) {
    var r = { pages: [], cv: null, g: null, y: 0, title: title, sub: sub };
    r.newPage = function () {
      var c = document.createElement('canvas'); c.width = PW; c.height = PH; var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, PW, PH);
      r.cv = c; r.g = g; r.pages.push(c); r.y = MG;
      if (r.pages.length === 1) {
        g.fillStyle = '#534AB7'; g.fillRect(0, 0, PW, 12); g.fillStyle = '#1c2230'; g.font = '700 40px sans-serif'; g.textBaseline = 'top'; g.fillText(title, MG, r.y + 8); r.y += 62;
        g.fillStyle = '#5b6477'; g.font = '400 22px sans-serif'; (sub || []).forEach(function (s) { g.fillText(s, MG, r.y); r.y += 30; }); r.y += 14;
      }
    };
    r.ensure = function (hh) { if (!r.cv || r.y + hh > PH - MG - 30) r.newPage(); };
    r.h2 = function (t) { r.ensure(70); r.y += 12; r.g.fillStyle = '#534AB7'; r.g.font = '700 27px sans-serif'; r.g.fillText(t, MG, r.y); r.y += 42; };
    r.kv = function (rows) { rows.forEach(function (k) { r.ensure(34); r.g.font = '400 23px sans-serif'; r.g.fillStyle = '#1c2230'; r.g.fillText(k[0], MG, r.y); r.g.font = (k[2] ? '700 ' : '400 ') + '23px sans-serif'; r.g.textAlign = 'right'; r.g.fillText(k[1], PW - MG, r.y); r.g.textAlign = 'left'; r.y += 34; }); r.y += 8; };
    /* cols: [{t, w (fração), r (alinhar à direita)}] */
    r.table = function (cols, rows) {
      var W = PW - 2 * MG;
      function head() { r.ensure(50); r.g.fillStyle = '#f3f5f9'; r.g.fillRect(MG, r.y - 4, W, 38); r.g.fillStyle = '#5b6477'; r.g.font = '700 20px sans-serif'; var x = MG + 8; cols.forEach(function (c) { r.g.textAlign = c.r ? 'right' : 'left'; r.g.fillText(c.t, c.r ? x + c.w * W - 16 : x, r.y + 3); x += c.w * W; }); r.g.textAlign = 'left'; r.y += 42; }
      head();
      rows.forEach(function (row) {
        if (r.y + 40 > PH - MG - 30) { r.newPage(); head(); }
        r.g.font = '400 21px sans-serif'; r.g.fillStyle = '#1c2230'; var x = MG + 8;
        cols.forEach(function (c, i) { var t = String(row[i] == null ? '' : row[i]); while (r.g.measureText(t).width > c.w * W - 20 && t.length > 2) t = t.slice(0, -2) + (t.length > 3 ? '…' : ''); r.g.textAlign = c.r ? 'right' : 'left'; r.g.fillText(t, c.r ? x + c.w * W - 16 : x, r.y); x += c.w * W; });
        r.g.textAlign = 'left'; r.g.strokeStyle = '#e8ebf2'; r.g.beginPath(); r.g.moveTo(MG, r.y + 32); r.g.lineTo(PW - MG, r.y + 32); r.g.stroke(); r.y += 38;
      });
      r.y += 10;
    };
    r.receipts = async function (list) {
      for (var i = 0; i < list.length; i++) {
        var u = await G.Store.getBlob(list[i].id); if (!u) continue;
        var im = await new Promise(function (res) { var m = new Image(); m.onload = function () { res(m); }; m.onerror = function () { res(null); }; m.src = u; }); if (!im) continue;
        r.newPage(); r.pages[r.pages.length - 1]._rc = true;
        r.g.fillStyle = '#1c2230'; r.g.font = '700 26px sans-serif'; r.g.fillText('Comprovante · ' + list[i].label, MG, MG); var aw = PW - 2 * MG, ah = PH - 2 * MG - 70, k = Math.min(aw / im.naturalWidth, ah / im.naturalHeight, 1.6);
        r.g.drawImage(im, MG, MG + 56, im.naturalWidth * k, im.naturalHeight * k);
      }
    };
    r.build = function (name) {
      var n = r.pages.length, pages = r.pages.map(function (c, i) {
        var g = c.getContext('2d'); g.fillStyle = '#8a94a6'; g.font = '400 18px sans-serif'; g.textAlign = 'right'; g.textBaseline = 'top'; g.fillText('Página ' + (i + 1) + ' de ' + n + ' · NextNote', PW - MG, PH - 50); g.textAlign = 'left';
        var d = c.toDataURL('image/jpeg', 0.88), bin = atob(d.split(',')[1]), u8 = new Uint8Array(bin.length); for (var q = 0; q < bin.length; q++) u8[q] = bin.charCodeAt(q);
        return { pw: 595, ph: 842, x: 0, y: 0, w: 595, h: 842, jpeg: u8, iw: PW, ih: PH, bg: '#ffffff', title: i === 0 ? title : '' };
      });
      return G.PDF.build(pages, { title: title, author: '', creator: 'NextNote' });
    };
    return r;
  }
  async function savePdf(rep, name) {
    try { var res = await G.Files.save(G.Files.safeName(name, '.pdf'), rep.build(), 'application/pdf'); if (res.how !== 'cancel') U.toast('PDF gerado: ' + name + '.pdf'); }
    catch (e) { U.toast('Não consegui gerar o PDF', 3500); }
  }
  async function saveCsv(name, rows) {
    var csv = '\ufeff' + rows.map(function (r) { return r.map(function (c) { c = String(c == null ? '' : c); return /[;"\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(';'); }).join('\r\n');
    try { var r = await G.Files.save(G.Files.safeName(name, '.csv'), csv, 'text/csv'); if (r.how !== 'cancel') U.toast('Arquivo gerado: ' + name + '.csv'); } catch (e) { U.toast('Não consegui salvar o arquivo', 3500); }
  }
  var HEAD = ['Data', 'Descrição', 'Categoria', 'Pagamento', 'Tipo', 'Centro de custo', 'Projeto', 'Reembolsável', 'Moeda', 'Valor', 'Câmbio', 'Valor em R$'];
  function csvRows(items) { return [HEAD].concat(items.map(function (i) { return [fdate(i.date), i.desc, i.cat, i.pay, i.kind === 'corp' ? 'Corporativa' : 'Pessoal', i.cc, i.proj, i.reimb ? 'Sim' : 'Não', i.cur, String(i.val).replace('.', ','), i.cur === 'BRL' ? '' : String(i.rate).replace('.', ','), brl(i).toFixed(2).replace('.', ',')]; })); }
  function listTable(items) { return { cols: [{ t: 'Data', w: .15 }, { t: 'Descrição', w: .30 }, { t: 'Categoria', w: .17 }, { t: 'Pagamento', w: .20 }, { t: 'Valor R$', w: .18, r: true }], rows: items.map(function (i) { return [fdate(i.date), i.desc || '—', i.cat, i.pay, money(brl(i))]; }) }; }
  function sortDate(a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }

  /* ---------- ferramenta: controle de despesas ---------- */
  function buildDesp(ctx) {
    var st = ctx.st; if (!st.tab) st.tab = 'list'; if (!st.f) st.f = { from: '', to: '', kind: '', cat: '', q: '' };
    var root = h('div', { class: 'tool-body' }), body = h('div'), shown = [];
    root.appendChild(h('div', { class: 'tseg' }, U.seg([{ v: 'list', t: 'Lançamentos' }, { v: 'sum', t: 'Resumo' }, { v: 'lim', t: 'Limites' }], st.tab, function (v) { st.tab = v; ctx.save(); draw(); })));
    root.appendChild(body);
    function filtered() {
      var f = st.f, q = (f.q || '').toLowerCase();
      return E().items.filter(function (i) {
        if (f.from && i.date < f.from) return false; if (f.to && i.date > f.to) return false; if (f.kind && i.kind !== f.kind) return false; if (f.cat && i.cat !== f.cat) return false;
        if (q && ((i.desc || '') + ' ' + (i.cc || '') + ' ' + (i.proj || '') + ' ' + i.cat).toLowerCase().indexOf(q) < 0) return false; return true;
      }).sort(function (a, b) { return -sortDate(a, b); });
    }
    function filters() {
      var f = st.f, ex = E();
      return X.sec('Filtros', [X.grid([X.fld('De', X.dt(f.from, function (v) { f.from = v; ctx.save(); draw(); })), X.fld('Até', X.dt(f.to, function (v) { f.to = v; ctx.save(); draw(); }))]),
        X.grid([X.fld('Tipo', X.sel([{ v: '', t: 'Todos' }, { v: 'pes', t: 'Pessoal' }, { v: 'corp', t: 'Corporativa' }], f.kind, function (v) { f.kind = v; ctx.save(); draw(); })),
          X.fld('Categoria', X.sel([{ v: '', t: 'Todas' }].concat(ex.cats.map(function (c) { return { v: c, t: c }; })), f.cat, function (v) { f.cat = v; ctx.save(); draw(); }))]),
        X.fld('Buscar', X.txt(f.q, function (v) { f.q = v; ctx.save(); clearTimeout(filters._t); filters._t = setTimeout(draw, 350); }, { inputmode: 'text', ph: 'descrição, centro de custo, projeto' }))], 'tfilters');
    }
    function drawList() {
      var items = filtered(); shown = items;
      var tot = items.reduce(function (s, i) { return s + brl(i); }, 0);
      body.appendChild(h('div', { class: 'xtop' }, h('button', { class: 'btn primary', html: I('plus', 18) + ' Nova despesa', onclick: function () { Exp.form({ onSave: draw }); } }), X.big('Total do filtro', money(tot), items.length + (items.length === 1 ? ' lançamento' : ' lançamentos'))));
      body.appendChild(filters());
      var list = h('div', { class: 'xlist' });
      items.slice(0, 300).forEach(function (i) {
        list.appendChild(h('button', { class: 'xrow', onclick: function () { Exp.form({ item: i, onSave: draw }); } },
          h('span', { class: 'xd' }, fdate(i.date).slice(0, 5)), h('span', { class: 'xm' }, h('b', null, i.desc || i.cat), h('small', null, [i.cat, i.pay, i.kind === 'corp' ? 'Corporativa' : 'Pessoal', i.cc].filter(Boolean).join(' · '))),
          h('span', { class: 'xv' }, h('b', null, money(brl(i))), i.cur !== 'BRL' ? h('small', null, i.val.toLocaleString('pt-BR') + ' ' + i.cur) : null, i.reimb ? h('em', null, 'reembolsável') : null), i.rec ? h('span', { class: 'xc', html: I('image', 16), title: 'Tem comprovante' }) : null));
      });
      if (!items.length) list.appendChild(h('p', { class: 'empty' }, 'Nenhuma despesa neste filtro. Toque em “Nova despesa”.'));
      body.appendChild(list);
      if (items.length > 300) body.appendChild(h('p', { class: 'note' }, 'Mostrando os 300 mais recentes. Use os filtros para ver o resto.'));
      body.appendChild(h('div', { class: 'xexp' },
        h('button', { class: 'btn', html: I('copy', 18) + ' Exportar CSV', onclick: function () { saveCsv('Despesas', csvRows(items.slice().sort(sortDate))); } }),
        h('button', { class: 'btn', html: I('export', 18) + ' PDF com comprovantes', onclick: function () { pdfFor(items.slice().sort(sortDate), 'Prestação de despesas', ['Período: ' + (st.f.from ? fdate(st.f.from) : 'início') + ' a ' + (st.f.to ? fdate(st.f.to) : 'hoje'), 'Emitido em ' + fdate(today())]); } })));
    }
    async function pdfFor(items, title, sub) {
      if (!items.length) { U.toast('Não há despesas neste filtro'); return; }
      var r = Rep(title, sub), tot = items.reduce(function (s, i) { return s + brl(i); }, 0);
      r.newPage(); r.kv([['Total', money(tot), 1], ['Lançamentos', String(items.length)], ['Reembolsáveis', money(items.filter(function (i) { return i.reimb; }).reduce(function (s, i) { return s + brl(i); }, 0))]]);
      r.h2('Por categoria'); r.kv(sortedPairs(sumBy(items, function (i) { return i.cat; })).map(function (p) { return [p[0], money(p[1])]; }));
      r.h2('Lançamentos'); var t = listTable(items); r.table(t.cols, t.rows);
      await r.receipts(items.filter(function (i) { return i.rec; }).map(function (i) { return { id: i.rec, label: fdate(i.date) + ' · ' + (i.desc || i.cat) + ' · ' + money(brl(i)) }; }));
      savePdf(r, title);
    }
    function drawSum() {
      var items = filtered(), tot = items.reduce(function (s, i) { return s + brl(i); }, 0);
      body.appendChild(filters());
      body.appendChild(X.sec('Total', [X.grid([X.big('Total no filtro', money(tot), items.length + ' lançamentos'), X.big('A reembolsar', money(items.filter(function (i) { return i.reimb; }).reduce(function (s, i) { return s + brl(i); }, 0)), 'marcadas como reembolsáveis')])]));
      body.appendChild(X.sec('Por tipo', bars(sortedPairs(sumBy(items, function (i) { return i.kind === 'corp' ? 'Corporativa' : 'Pessoal'; })), '#2f6fdb')));
      body.appendChild(X.sec('Por categoria', bars(sortedPairs(sumBy(items, function (i) { return i.cat; })))));
      var mo = sumBy(items, function (i) { return monthKey(i.date); }), mp = Object.keys(mo).sort().map(function (k) { return [monthLabel(k), mo[k]]; });
      body.appendChild(X.sec('Por mês', bars(mp, '#12908e')));
      var cc = sumBy(items.filter(function (i) { return i.cc; }), function (i) { return i.cc; });
      if (Object.keys(cc).length) body.appendChild(X.sec('Por centro de custo', bars(sortedPairs(cc), '#e0629a')));
      var pj = sumBy(items.filter(function (i) { return i.proj; }), function (i) { return i.proj; });
      if (Object.keys(pj).length) body.appendChild(X.sec('Por projeto', bars(sortedPairs(pj), '#f0a02a')));
    }
    function drawLim() {
      var ex = E(), mk = today().slice(0, 7), now = ex.items.filter(function (i) { return monthKey(i.date) === mk; }), by = sumBy(now, function (i) { return i.cat; });
      body.appendChild(h('p', { class: 'note' }, 'Defina um limite mensal por categoria. Abaixo vê-se o gasto de ' + monthLabel(mk) + '. Passou do limite, a barra fica vermelha.'));
      var over = [];
      var sec = X.sec('Limite mensal por categoria', ex.cats.map(function (c) {
        var lim = ex.budgets[c] || 0, used = by[c] || 0, pctv = lim ? used / lim : 0;
        if (lim && used > lim) over.push(c);
        return h('div', { class: 'xlim' }, h('div', { class: 'xlh' }, h('b', null, c), h('span', null, money(used) + (lim ? ' de ' + money(lim) : ''))),
          h('div', { class: 'xt' + (pctv > 1 ? ' over' : pctv > 0.8 ? ' warn' : '') }, h('i', { style: { width: Math.min(100, pctv * 100) + '%' } })),
          X.txt(lim ? String(lim).replace('.', ',') : '', function (v) { var n = num(v); if (n > 0) ex.budgets[c] = n; else delete ex.budgets[c]; save(); }, { ph: 'limite mensal (R$)' }));
      }));
      if (over.length) body.appendChild(X.msg('Acima do limite este mês: ' + over.join(', ') + '.', 'warn'));
      body.appendChild(sec);
    }
    function draw() { body.innerHTML = ''; if (st.tab === 'list') drawList(); else if (st.tab === 'sum') drawSum(); else drawLim(); }
    draw();
    return { el: root, text: function () {
      var items = filtered(); if (!items.length) return '';
      var tot = items.reduce(function (s, i) { return s + brl(i); }, 0), l = ['Despesas: ' + money(tot) + ' (' + items.length + ' lançamentos)'];
      sortedPairs(sumBy(items, function (i) { return i.cat; })).forEach(function (p) { l.push(p[0] + ': ' + money(p[1])); }); return l.join('\n');
    } };
  }

  /* ---------- ferramenta: controle de viagens ---------- */
  var LEGS = [{ v: 'voo', t: 'Voo' }, { v: 'hotel', t: 'Hospedagem' }, { v: 'loc', t: 'Locação de carro' }, { v: 'reun', t: 'Reunião / compromisso' }, { v: 'out', t: 'Outro' }];
  function tripItems(t) { return E().items.filter(function (i) { return i.trip === t.id; }); }
  function tripDays(t) { var a = C.parseISO(t.from), b = C.parseISO(t.to); return (a == null || b == null || b < a) ? 0 : b - a + 1; }
  function tripCalc(t) {
    var items = tripItems(t), gastos = items.reduce(function (s, i) { return s + brl(i); }, 0), reimb = items.filter(function (i) { return i.reimb; }).reduce(function (s, i) { return s + brl(i); }, 0);
    var dias = t.diasN != null && t.diasN !== '' ? num(t.diasN) : tripDays(t), diar = dias * num(t.diaria), km = num(t.km) * num(t.kmRate), adv = num(t.adv);
    var receber = reimb + diar + km - adv;
    return { items: items, gastos: gastos, reimb: reimb, dias: dias, diar: diar, km: km, adv: adv, receber: receber };
  }
  function legReminder(t, leg) {
    var M = meta(); M.reminders = M.reminders.filter(function (r) { return r.legId !== leg.id; });
    if (leg.alert && /^\d{4}-\d{2}-\d{2}$/.test(leg.date)) {
      M.reminders.push({ id: G.Store.uid(), legId: leg.id, date: leg.date, time: leg.time || '08:00', title: (leg.type === 'voo' ? 'Embarque: ' : leg.type === 'hotel' ? 'Hospedagem: ' : '') + (leg.desc || t.dest), note: [t.dest, leg.code ? 'Reserva ' + leg.code : ''].filter(Boolean).join(' · '), lead: 60, repeat: 'none' });
    }
    save(); if (G.Alerts && G.Alerts.syncNative) G.Alerts.syncNative();
  }
  function legForm(t, leg, after) {
    var isNew = !leg; leg = Object.assign({ id: G.Store.uid(), type: 'voo', date: t.from || today(), time: '', desc: '', code: '', alert: false }, leg ? JSON.parse(JSON.stringify(leg)) : {});
    var body = h('div', { class: 'form xform' },
      X.fld('Tipo', X.sel(LEGS, leg.type, function (v) { leg.type = v; })),
      X.grid([X.fld('Data', X.dt(leg.date, function (v) { leg.date = v; })), X.fld('Hora', (function () { var i = h('input', { class: 'inp', type: 'time', value: leg.time }); i.addEventListener('input', function () { leg.time = i.value; }); return i; })())]),
      X.fld('Descrição', X.txt(leg.desc, function (v) { leg.desc = v; }, { inputmode: 'text', ph: 'Ex.: Voo CWB → GRU, hotel centro, reunião com cliente' })),
      X.fld('Código da reserva', X.txt(leg.code, function (v) { leg.code = v; }, { inputmode: 'text', ph: 'Localizador, confirmação' })),
      X.fld('Alerta 1 hora antes', U.seg([{ v: 'n', t: 'Não' }, { v: 's', t: 'Sim' }], leg.alert ? 's' : 'n', function (v) { leg.alert = v === 's'; }), 'Cria um lembrete na Agenda, com som e aviso do sistema.'));
    var b = [{ text: 'Cancelar', cls: 'ghost' }];
    if (!isNew) b.push({ text: 'Excluir', cls: 'danger', onclick: function () { t.legs = t.legs.filter(function (x) { return x.id !== leg.id; }); leg.alert = false; legReminder(t, leg); save(); after(); } });
    b.push({ text: 'Salvar', cls: 'primary', onclick: function () {
      if (!leg.date) { U.toast('Informe a data'); return false; }
      if (!t.legs) t.legs = []; var i = t.legs.findIndex(function (x) { return x.id === leg.id; }); if (i >= 0) t.legs[i] = leg; else t.legs.push(leg);
      legReminder(t, leg); save(); after();
    } });
    U.modal(isNew ? 'Novo item do roteiro' : 'Editar item do roteiro', body, { cls: 'small', buttons: b });
  }
  function buildViag(ctx) {
    var st = ctx.st, root = h('div', { class: 'tool-body' }), body = h('div'); root.appendChild(body);
    function find() { return trips().filter(function (t) { return t.id === st.open; })[0]; }
    function drawList() {
      body.innerHTML = ''; var ts = trips().slice().sort(function (a, b) { return (b.from || '') < (a.from || '') ? -1 : 1; });
      body.appendChild(h('div', { class: 'xtop' }, h('button', { class: 'btn primary', html: I('plus', 18) + ' Nova viagem', onclick: function () {
        var t = { id: G.Store.uid(), dest: '', from: today(), to: today(), motivo: '', cc: '', people: '', adv: '', diaria: '', km: '', kmRate: '', diasN: '', obs: '', legs: [] };
        trips().push(t); save(); st.open = t.id; st.tab = 'dados'; ctx.save(); draw();
      } })));
      if (!ts.length) body.appendChild(h('p', { class: 'empty' }, 'Nenhuma viagem ainda. Cadastre a primeira para controlar roteiro, despesas e a prestação de contas.'));
      ts.forEach(function (t) {
        var c = tripCalc(t);
        body.appendChild(h('button', { class: 'xtrip', onclick: function () { st.open = t.id; st.tab = st.tab || 'dados'; ctx.save(); draw(); } },
          h('span', { class: 'xtd', html: I('calendar', 22) }), h('span', { class: 'xm' }, h('b', null, t.dest || 'Viagem sem destino'), h('small', null, (t.from ? fdate(t.from) : '') + (t.to && t.to !== t.from ? ' a ' + fdate(t.to) : '') + (t.motivo ? ' · ' + t.motivo : ''))),
          h('span', { class: 'xv' }, h('b', null, money(c.gastos)), h('small', null, c.items.length + ' despesas'))));
      });
    }
    function drawTrip(t) {
      body.innerHTML = ''; if (!st.tab) st.tab = 'dados';
      body.appendChild(h('div', { class: 'xtop' }, h('button', { class: 'btn', html: I('back', 18) + ' Viagens', onclick: function () { st.open = null; ctx.save(); draw(); } }), h('b', { class: 'xtt' }, t.dest || 'Nova viagem')));
      body.appendChild(h('div', { class: 'tseg' }, U.seg([{ v: 'dados', t: 'Dados' }, { v: 'rot', t: 'Roteiro' }, { v: 'desp', t: 'Despesas' }, { v: 'pres', t: 'Prestação' }], st.tab, function (v) { st.tab = v; ctx.save(); drawTrip(t); })));
      var inner = h('div'); body.appendChild(inner);
      if (st.tab === 'dados') {
        function F(label, key, o) { o = o || {}; return X.fld(label, o.date ? X.dt(t[key], function (v) { t[key] = v; save(); }) : X.txt(t[key], function (v) { t[key] = v; save(); }, o), o.hint); }
        inner.appendChild(X.sec('Viagem', [F('Destino', 'dest', { inputmode: 'text', ph: 'Cidade ou cliente' }), X.grid([F('Ida', 'from', { date: 1 }), F('Volta', 'to', { date: 1 })]), F('Motivo', 'motivo', { inputmode: 'text', ph: 'Auditoria, visita, treinamento…' }), X.grid([F('Centro de custo', 'cc', { inputmode: 'text' }), F('Participantes', 'people', { inputmode: 'text' })])]));
        inner.appendChild(X.sec('Valores da prestação', [X.grid([F('Adiantamento recebido (R$)', 'adv', { ph: '0,00' }), F('Valor da diária (R$/dia)', 'diaria', { ph: '0,00' })]), X.grid([F('Dias de diária', 'diasN', { ph: 'vazio = dias da viagem', hint: 'Vazio usa de ida a volta.' }), F('Quilômetros rodados', 'km', { ph: '0' })]), F('Valor por km (R$)', 'kmRate', { ph: '0,00' })]));
        inner.appendChild(X.fld('Observações', (function () { var ta = h('textarea', { class: 'inp', rows: 4 }); ta.value = t.obs || ''; ta.addEventListener('input', function () { t.obs = ta.value; save(); }); return ta; })()));
        inner.appendChild(h('button', { class: 'btn danger', text: 'Excluir esta viagem', onclick: function () { U.confirm('Excluir viagem', 'Apaga a viagem e o roteiro. As despesas continuam na lista, sem viagem.', 'Excluir', function () {
          E().items.forEach(function (i) { if (i.trip === t.id) i.trip = ''; }); (t.legs || []).forEach(function (l) { l.alert = false; legReminder(t, l); }); G.App.meta().trips = trips().filter(function (x) { return x.id !== t.id; }); save(); st.open = null; ctx.save(); draw(); }, true); } }));
      } else if (st.tab === 'rot') {
        inner.appendChild(h('div', { class: 'xtop' }, h('button', { class: 'btn primary', html: I('plus', 18) + ' Novo item', onclick: function () { legForm(t, null, function () { drawTrip(t); }); } })));
        var legs = (t.legs || []).slice().sort(function (a, b) { return ((a.date || '') + (a.time || '')) < ((b.date || '') + (b.time || '')) ? -1 : 1; });
        if (!legs.length) inner.appendChild(h('p', { class: 'empty' }, 'Adicione voos, hospedagem, locação e compromissos, com horário e código de reserva.'));
        legs.forEach(function (l) {
          var ty = LEGS.filter(function (x) { return x.v === l.type; })[0] || LEGS[4];
          inner.appendChild(h('button', { class: 'xrow', onclick: function () { legForm(t, l, function () { drawTrip(t); }); } }, h('span', { class: 'xd' }, fdate(l.date).slice(0, 5) + (l.time ? '\n' + l.time : '')), h('span', { class: 'xm' }, h('b', null, l.desc || ty.t), h('small', null, [ty.t, l.code ? 'Reserva ' + l.code : '', l.alert ? 'com alerta' : ''].filter(Boolean).join(' · '))), l.alert ? h('span', { class: 'xc', html: I('clock', 16) }) : null));
        });
      } else if (st.tab === 'desp') {
        var c = tripCalc(t);
        inner.appendChild(h('div', { class: 'xtop' }, h('button', { class: 'btn primary', html: I('plus', 18) + ' Nova despesa', onclick: function () { Exp.form({ trip: t.id, onSave: function () { drawTrip(t); } }); } }), X.big('Gasto na viagem', money(c.gastos), c.items.length + ' lançamentos')));
        var list = h('div', { class: 'xlist' });
        c.items.slice().sort(sortDate).forEach(function (i) { list.appendChild(h('button', { class: 'xrow', onclick: function () { Exp.form({ item: i, onSave: function () { drawTrip(t); } }); } }, h('span', { class: 'xd' }, fdate(i.date).slice(0, 5)), h('span', { class: 'xm' }, h('b', null, i.desc || i.cat), h('small', null, [i.cat, i.pay].join(' · '))), h('span', { class: 'xv' }, h('b', null, money(brl(i))), i.cur !== 'BRL' ? h('small', null, i.val.toLocaleString('pt-BR') + ' ' + i.cur) : null), i.rec ? h('span', { class: 'xc', html: I('image', 16) }) : null)); });
        if (!c.items.length) list.appendChild(h('p', { class: 'empty' }, 'Sem despesas. Cada lançamento aceita foto ou digitalização do recibo.'));
        inner.appendChild(list);
      } else {
        var k = tripCalc(t), byCat = sortedPairs(sumBy(k.items, function (i) { return i.cat; }));
        inner.appendChild(X.sec('Resumo', [X.kv([['Despesas', money(k.gastos)], ['Despesas reembolsáveis', money(k.reimb)], ['Diárias (' + k.dias + ' × ' + money(num(t.diaria)) + ')', money(k.diar)], ['Quilometragem (' + num(t.km).toLocaleString('pt-BR') + ' km × ' + money(num(t.kmRate)) + ')', money(k.km)], ['Adiantamento recebido', '− ' + money(k.adv)], [k.receber >= 0 ? 'A receber da empresa' : 'A devolver à empresa', money(Math.abs(k.receber)), 'tot']]),
          h('p', { class: 'note' }, 'Conta: reembolsáveis + diárias + km − adiantamento. Despesas não reembolsáveis ficam fora. Confira com a política de viagens da sua empresa.')]));
        inner.appendChild(X.sec('Gasto por categoria', bars(byCat)));
        inner.appendChild(h('div', { class: 'xexp' }, h('button', { class: 'btn', html: I('copy', 18) + ' CSV', onclick: function () { saveCsv('Viagem ' + (t.dest || ''), csvRows(k.items.slice().sort(sortDate))); } }),
          h('button', { class: 'btn primary', html: I('export', 18) + ' PDF da prestação de contas', onclick: async function () {
            var r = Rep('Prestação de contas · ' + (t.dest || 'Viagem'), [(t.from ? fdate(t.from) : '') + (t.to ? ' a ' + fdate(t.to) : ''), [t.motivo, t.cc ? 'CC ' + t.cc : '', t.people].filter(Boolean).join(' · '), 'Emitido em ' + fdate(today())].filter(Boolean));
            r.newPage(); r.kv([['Despesas', money(k.gastos)], ['Despesas reembolsáveis', money(k.reimb)], ['Diárias (' + k.dias + ' dias)', money(k.diar)], ['Quilometragem', money(k.km)], ['Adiantamento recebido', '− ' + money(k.adv)], [k.receber >= 0 ? 'A receber da empresa' : 'A devolver à empresa', money(Math.abs(k.receber)), 1]]);
            if ((t.legs || []).length) { r.h2('Roteiro'); r.table([{ t: 'Data', w: .16 }, { t: 'Tipo', w: .2 }, { t: 'Descrição', w: .44 }, { t: 'Reserva', w: .2 }], t.legs.slice().sort(function (a, b) { return ((a.date || '') + (a.time || '')) < ((b.date || '') + (b.time || '')) ? -1 : 1; }).map(function (l) { return [fdate(l.date) + (l.time ? ' ' + l.time : ''), (LEGS.filter(function (x) { return x.v === l.type; })[0] || LEGS[4]).t, l.desc, l.code]; })); }
            if (k.items.length) { r.h2('Despesas'); var tb = listTable(k.items.slice().sort(sortDate)); r.table(tb.cols, tb.rows); }
            await r.receipts(k.items.filter(function (i) { return i.rec; }).sort(sortDate).map(function (i) { return { id: i.rec, label: fdate(i.date) + ' · ' + (i.desc || i.cat) + ' · ' + money(brl(i)) }; }));
            savePdf(r, 'Prestacao ' + (t.dest || 'viagem'));
          } })));
      }
    }
    function draw() { var t = st.open && find(); if (t) drawTrip(t); else { st.open = null; drawList(); } }
    draw();
    return { el: root, text: function () {
      var t = find(); if (!t) return ''; var k = tripCalc(t);
      return ['Viagem: ' + (t.dest || '—') + ' (' + fdate(t.from) + ' a ' + fdate(t.to) + ')', 'Despesas: ' + money(k.gastos), 'Reembolsáveis: ' + money(k.reimb), 'Diárias: ' + money(k.diar), 'Km: ' + money(k.km), 'Adiantamento: ' + money(k.adv), (k.receber >= 0 ? 'A receber: ' : 'A devolver: ') + money(Math.abs(k.receber))].join('\n');
    } };
  }

  T.register({ id: 'desp', name: 'Controle de despesas', icon: 'plus', desc: 'Despesas pessoais e corporativas, comprovantes, limites e PDF', build: buildDesp });
  T.register({ id: 'viag', name: 'Controle de viagens', icon: 'calendar', desc: 'Roteiro, alertas, despesas e prestação de contas', build: buildViag });
  Exp.Rep = Rep; Exp.tripCalc = tripCalc; Exp.brl = brl;
})(window);
