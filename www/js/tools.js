/* Ferramentas administrativas: data juliana, contador de dias, juros e conversor de unidades.
   Cada uma é uma página interativa com o último estado salvo; dá para copiar o resultado, inserir na página
   do caderno e guardar o cálculo na lista "Cálculos salvos". Os números vêm de js/calc.js. */
(function (G) {
  'use strict';
  var U = G.UI, h = U.h, I = U.icon, C = G.Calc, pad = C.pad;
  var Tools = G.Tools = {};

  /* ---------- estado salvo ---------- */
  function store() {
    var M = G.App.meta();
    if (!M.tools || typeof M.tools !== 'object') M.tools = {};
    if (!M.tools.st) M.tools.st = {};
    if (!M.tools.saves) M.tools.saves = [];
    if (!M.tools.fav) M.tools.fav = {};
    return M.tools;
  }
  function stateOf(kind) { var s = store(); if (!s.st[kind]) s.st[kind] = {}; return s.st[kind]; }
  function persist() { G.App.save(); }

  /* ---------- peças de interface ---------- */
  function fld(label, el, hint) { var tag = /^(INPUT|SELECT|TEXTAREA)$/.test(el && el.tagName || '') ? 'label' : 'div'; return h(tag, { class: 'tf' }, h('span', { class: 'tl' }, label), el, hint ? h('small', { class: 'th' }, hint) : null); }
  function txt(value, on, o) {
    o = o || {};
    var i = h('input', { class: 'inp', type: 'text', inputmode: o.inputmode || 'decimal', value: value == null ? '' : value, placeholder: o.ph || '', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
    i.addEventListener('input', function () { on(i.value); });
    return i;
  }
  function dt(value, on) { var i = h('input', { class: 'inp', type: 'date', value: value || '' }); i.addEventListener('input', function () { on(i.value); }); return i; }
  function sel(opts, val, on) {
    var s = h('select', { class: 'inp' });
    opts.forEach(function (o) { var op = h('option', { value: o.v, text: o.t }); if (String(o.v) === String(val)) op.selected = true; s.appendChild(op); });
    s.addEventListener('change', function () { on(s.value); });
    return s;
  }
  function sec(title, kids, cls) { return h('section', { class: 'tsec ' + (cls || '') }, title ? h('h3', null, title) : null, kids); }
  function grid(kids, n) { return h('div', { class: 'tgrid g' + (n || 2) }, kids); }
  function big(label, value, sub, cls) { return h('div', { class: 'bigout ' + (cls || '') }, h('small', null, label), h('b', null, value), sub ? h('span', null, sub) : null); }
  function kv(rows) {
    var d = h('div', { class: 'kvl' });
    rows.forEach(function (r) { if (!r) return; d.appendChild(h('div', { class: 'kvr' + (r[2] ? ' ' + r[2] : '') }, h('span', null, r[0]), h('b', null, r[1]))); });
    return d;
  }
  function msg(t, kind) { return h('div', { class: 'tmsg ' + (kind || '') }, t); }
  function copyText(t) {
    var done = function () { U.toast('Copiado'); };
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(done, fallback); return; } } catch (e) {}
    fallback();
    function fallback() {
      var ta = h('textarea', { style: { position: 'fixed', opacity: 0, left: '-999px' } }); ta.value = t; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { U.toast('Não consegui copiar', 3000); } ta.remove();
    }
  }
  function toggleChips(labels, vals, on) {
    var wrap = h('div', { class: 'tchips' });
    labels.forEach(function (l, i) {
      var b = h('button', { type: 'button', class: 'tchip' + (vals[i] ? ' on' : ''), text: l });
      b.addEventListener('click', function () { vals[i] = !vals[i]; b.classList.toggle('on', vals[i]); on(vals); });
      wrap.appendChild(b);
    });
    return wrap;
  }
  var DATA_NOTE = 'Os cálculos são matemáticos e servem de apoio; não substituem orientação financeira, contábil ou jurídica.';

  /* ===================================================================
     1. DATA JULIANA
     =================================================================== */
  function buildJuliana(ctx) {
    var st = ctx.st; if (!st.tab) st.tab = 'ord'; if (!st.fmt) st.fmt = 'DDDAA'; if (!st.century) st.century = 2000;
    var root = h('div', { class: 'tool-body' }), body = h('div'), last = '';
    var seg = U.seg([{ v: 'ord', t: 'Data juliana (dia do ano)' }, { v: 'jd', t: 'Dia Juliano (JD e MJD)' }, { v: 'cal', t: 'Calendário juliano' }], st.tab, function (v) { st.tab = v; persist(); draw(); });
    root.appendChild(h('div', { class: 'tseg' }, seg)); root.appendChild(body);

    function draw() {
      body.innerHTML = '';
      if (st.tab === 'ord') ord(); else if (st.tab === 'jd') jd(); else cal();
    }
    /* --- aba 1: DDDAA --- */
    function ord() {
      var iso = ctx.tmp.jIso || C.toISO(C.todayJDN());
      var out1 = h('div'), out2 = h('div');
      function fmtSel() { return sel(C.JFMT, st.fmt, function (v) { st.fmt = v; persist(); upd1(); upd2(); }); }
      function upd1() {
        out1.innerHTML = ''; var j = C.parseISO(iso);
        if (j == null) { out1.appendChild(msg('Escolha uma data válida.', 'warn')); return; }
        var o = C.jdnToG(j), code = C.julianEncode(o.y, o.m, o.d, st.fmt), dy = C.doy(o.y, o.m, o.d), wk = C.isoWeek(j);
        out1.appendChild(big('Data juliana (' + st.fmt + ')', code, 'Dia do ano (DOY): ' + pad(dy, 3) + ' · ano ' + o.y));
        out1.appendChild(kv([
          ['Data gregoriana', C.fmtDate(j) + ' · ' + C.DIAS[C.weekday(j)]],
          ['Dia do ano (DOY)', dy + ' de ' + (C.isLeap(o.y) ? 366 : 365) + (C.isLeap(o.y) ? ' (ano bissexto)' : '')],
          ['Dias restantes no ano', String((C.isLeap(o.y) ? 366 : 365) - dy)],
          ['Semana ISO', wk.week + ' de ' + wk.year],
          ['Todos os formatos', C.JFMT.map(function (f) { return C.julianEncode(o.y, o.m, o.d, f.v); }).join('   ')]
        ]));
        out1.appendChild(h('div', { class: 'tbtns' }, h('button', { class: 'btn small', html: I('copy', 16) + ' Copiar ' + code, onclick: function () { copyText(code); } })));
        last = 'Data juliana ' + st.fmt + ': ' + code + '\n' + C.fmtDate(j) + ' (' + C.DIAS[C.weekday(j)] + ') · dia do ano ' + dy;
      }
      function upd2() {
        out2.innerHTML = '';
        var code = (st.code || '').replace(/\D/g, '');
        if (!code) { out2.appendChild(msg('Digite o código para ver a data.', 'hint')); return; }
        var r = C.julianDecode(code, st.fmt, st.century);
        if (r.err) { out2.appendChild(msg(r.err, 'warn')); return; }
        var j = C.gToJDN(r.y, r.m, r.d);
        out2.appendChild(big('Data gregoriana', pad(r.d) + '/' + pad(r.m) + '/' + r.y, C.DIAS[C.weekday(j)] + ' · dia do ano ' + pad(C.doy(r.y, r.m, r.d), 3)));
        out2.appendChild(h('div', { class: 'tbtns' }, h('button', { class: 'btn small', html: I('copy', 16) + ' Copiar data', onclick: function () { copyText(pad(r.d) + '/' + pad(r.m) + '/' + r.y); } })));
        last = 'Data juliana ' + st.fmt + ' ' + code + ' = ' + pad(r.d) + '/' + pad(r.m) + '/' + r.y + ' (' + C.DIAS[C.weekday(j)] + ')';
      }
      var di = dt(iso, function (v) { iso = v; ctx.tmp.jIso = v; upd1(); });
      body.appendChild(sec('Data → código', [
        grid([fld('Data', di), fld('Formato do código', fmtSel())]),
        h('div', { class: 'tbtns' }, h('button', { class: 'btn small', text: 'Hoje', onclick: function () { iso = C.toISO(C.todayJDN()); ctx.tmp.jIso = iso; di.value = iso; upd1(); } })),
        out1]));
      var ci = txt(st.code || '', function (v) { st.code = v; persist(); upd2(); }, { inputmode: 'numeric', ph: st.fmt === 'DDDAA' ? 'ex.: 35226' : 'só números' });
      var cen = (st.fmt === 'DDDAA' || st.fmt === 'AADDD') ? fld('Século dos 2 dígitos do ano', sel([{ v: 1900, t: '1900 (00 = 1900)' }, { v: 2000, t: '2000 (00 = 2000)' }, { v: 2100, t: '2100 (00 = 2100)' }], st.century, function (v) { st.century = +v; persist(); upd2(); })) : null;
      body.appendChild(sec('Código → data', [grid([fld('Código juliano', ci, 'Usa o formato escolhido acima'), cen]), out2]));
      body.appendChild(h('p', { class: 'note' }, 'Exemplo: 18/12/2026 é o dia 352 do ano. No formato DDDAA vira 352 + 26 = 35226. Em ano bissexto, março em diante soma 1 dia (1º de março de 2028 = 061, em 2026 = 060).'));
      upd1(); upd2();
    }
    /* --- aba 2: JD / MJD --- */
    function jd() {
      var nowL = new Date(); var v0 = ctx.tmp.jdLocal || (nowL.getFullYear() + '-' + pad(nowL.getMonth() + 1) + '-' + pad(nowL.getDate()) + 'T' + pad(nowL.getHours()) + ':' + pad(nowL.getMinutes()));
      var out1 = h('div'), out2 = h('div');
      function u1() {
        out1.innerHTML = ''; var d = new Date(v0); if (isNaN(d)) { out1.appendChild(msg('Data ou hora inválida.', 'warn')); return; }
        var J = C.jdFromMs(d.getTime());
        out1.appendChild(big('Dia Juliano (JD)', J.toLocaleString('pt-BR', { minimumFractionDigits: 6, maximumFractionDigits: 6 }), 'Hora convertida para UTC'));
        out1.appendChild(kv([['Dia Juliano modificado (MJD)', C.mjdFromJd(J).toLocaleString('pt-BR', { minimumFractionDigits: 6, maximumFractionDigits: 6 })],
          ['Número do dia juliano (JDN)', String(Math.floor(J + 0.5))], ['Instante em UTC', d.toISOString().replace('T', ' ').slice(0, 19)]]));
        last = 'JD ' + J.toFixed(6) + ' · MJD ' + C.mjdFromJd(J).toFixed(6) + ' · ' + d.toISOString().slice(0, 19).replace('T', ' ') + ' UTC';
      }
      function u2() {
        out2.innerHTML = ''; var raw = C.parseNum(st.jdIn); if (isNaN(raw)) { out2.appendChild(msg('Digite um JD ou MJD.', 'hint')); return; }
        var J = st.jdKind === 'mjd' ? C.jdFromMjd(raw) : raw, d = new Date(C.msFromJd(J));
        if (isNaN(d)) { out2.appendChild(msg('Valor fora do intervalo.', 'warn')); return; }
        var g = C.jdnToG(Math.floor(J + 0.5));
        out2.appendChild(big('Data e hora (UTC)', pad(g.d) + '/' + pad(g.m) + '/' + g.y + ' ' + d.toISOString().slice(11, 19), 'No seu fuso: ' + d.toLocaleString('pt-BR')));
        last = (st.jdKind === 'mjd' ? 'MJD ' : 'JD ') + st.jdIn + ' = ' + pad(g.d) + '/' + pad(g.m) + '/' + g.y + ' ' + d.toISOString().slice(11, 19) + ' UTC';
      }
      var inp = h('input', { class: 'inp', type: 'datetime-local', value: v0 }); inp.addEventListener('input', function () { v0 = inp.value; ctx.tmp.jdLocal = v0; u1(); });
      body.appendChild(sec('Data e hora → JD', [fld('Data e hora (no seu fuso)', inp), out1]));
      body.appendChild(sec('JD → data e hora', [grid([fld('Valor', txt(st.jdIn || '', function (v) { st.jdIn = v; persist(); u2(); }, { ph: 'ex.: 2461388,5' })),
        fld('Tipo', sel([{ v: 'jd', t: 'JD (Dia Juliano)' }, { v: 'mjd', t: 'MJD (modificado)' }], st.jdKind || 'jd', function (v) { st.jdKind = v; persist(); u2(); }))]), out2]));
      body.appendChild(h('p', { class: 'note' }, 'O Dia Juliano astronômico conta dias seguidos desde 1º/1/4713 a.C. ao meio-dia (não tem relação com a data juliana de fábrica). MJD = JD − 2 400 000,5.'));
      u1(); u2();
    }
    /* --- aba 3: calendário juliano --- */
    function cal() {
      var iso = ctx.tmp.cIso || C.toISO(C.todayJDN()), out1 = h('div'), out2 = h('div');
      function u1() {
        out1.innerHTML = ''; var j = C.parseISO(iso); if (j == null) { out1.appendChild(msg('Escolha uma data válida.', 'warn')); return; }
        var o = C.jdnToJ(j), g = C.jdnToG(j), diff = j - C.jToJDN(g.y, g.m, g.d);
        var jd2 = C.jToJDN(g.y, g.m, g.d); var dd = j - jd2;
        out1.appendChild(big('No calendário juliano', pad(o.d) + '/' + pad(o.m) + '/' + (o.y > 0 ? o.y : (1 - o.y) + ' a.C.'), 'O calendário gregoriano está ' + (j - C.jToJDN(g.y, g.m, g.d)) + ' dias à frente neste período'));
        last = C.fmtDate(j) + ' (gregoriano) = ' + pad(o.d) + '/' + pad(o.m) + '/' + o.y + ' (juliano)';
      }
      function u2() {
        out2.innerHTML = ''; var d = +st.cd, m = +st.cm, y = +st.cy; if (!(d >= 1 && m >= 1 && m <= 12 && y)) { out2.appendChild(msg('Digite dia, mês e ano (juliano).', 'hint')); return; }
        var dm = (m === 2) ? (y % 4 === 0 ? 29 : 28) : [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
        if (d > dm) { out2.appendChild(msg('Esse dia não existe nesse mês do calendário juliano.', 'warn')); return; }
        var j = C.jToJDN(y, m, d), g = C.jdnToG(j);
        out2.appendChild(big('No calendário gregoriano', pad(g.d) + '/' + pad(g.m) + '/' + g.y, C.DIAS[C.weekday(j)]));
        last = pad(d) + '/' + pad(m) + '/' + y + ' (juliano) = ' + pad(g.d) + '/' + pad(g.m) + '/' + g.y + ' (gregoriano)';
      }
      var di = dt(iso, function (v) { iso = v; ctx.tmp.cIso = v; u1(); });
      body.appendChild(sec('Gregoriano → juliano', [fld('Data (gregoriana)', di), out1]));
      body.appendChild(sec('Juliano → gregoriano', [grid([fld('Dia', txt(st.cd || '', function (v) { st.cd = v; persist(); u2(); }, { inputmode: 'numeric' })), fld('Mês', txt(st.cm || '', function (v) { st.cm = v; persist(); u2(); }, { inputmode: 'numeric' })), fld('Ano', txt(st.cy || '', function (v) { st.cy = v; persist(); u2(); }, { inputmode: 'numeric' }))], 3), out2]));
      body.appendChild(h('p', { class: 'note' }, 'Este é o calendário antigo de Júlio César, que hoje difere 13 dias do gregoriano. Para datas anteriores a 15/10/1582 o gregoriano é “projetado” para trás (uso histórico exige cuidado).'));
      u1(); u2();
    }
    draw();
    return { el: root, text: function () { return last; } };
  }

  /* ===================================================================
     2. CONTADOR DE DIAS
     =================================================================== */
  function buildDias(ctx) {
    var st = ctx.st;
    if (!st.mode) st.mode = 'between'; if (!st.wk) st.wk = [false, true, true, true, true, true, false];
    if (st.nat == null) st.nat = true; if (st.fac == null) st.fac = false; if (!st.custom) st.custom = [];
    if (st.inclStart == null) st.inclStart = false; if (st.inclEnd == null) st.inclEnd = true;
    if (!st.unit) st.unit = 'u'; if (st.n == null) st.n = '30'; if (!st.sign) st.sign = 1;
    var today = C.toISO(C.todayJDN());
    var tmp = ctx.tmp; if (!tmp.a) tmp.a = today; if (!tmp.b) tmp.b = C.toISO(C.todayJDN() + 30);
    var root = h('div', { class: 'tool-body' }), body = h('div'), res = h('div'), last = '';
    function cfg() { return { workdays: st.wk, nat: st.nat, fac: st.fac, custom: st.custom }; }
    function dname(j) { return C.fmtDate(j) + ' (' + C.DIAS3[C.weekday(j)] + ')'; }

    function calc() {
      res.innerHTML = '';
      var c = cfg(), A = C.parseISO(tmp.a), B = C.parseISO(tmp.b), lines = [];
      if (st.mode === 'between') {
        if (A == null || B == null) { res.appendChild(msg('Escolha as duas datas.', 'warn')); return; }
        var rev = B < A, j1 = rev ? B : A, j2 = rev ? A : B, r = C.countRange(j1, j2, c, st.inclStart, st.inclEnd), ym = C.ymd(j1, j2), sg = rev ? '−' : '';
        res.appendChild(big('Dias corridos', sg + r.corridos, 'Dias úteis: ' + sg + r.uteis));
        if (rev) res.appendChild(msg('A data final é anterior à inicial; o resultado está em módulo.', 'hint'));
        var fer = r.feriados.filter(function (f) { return f.w !== 0 && f.w !== 6; });
        res.appendChild(kv([
          ['Dias úteis', sg + r.uteis, 'hl'], ['Sábados', String(r.sab)], ['Domingos', String(r.dom)],
          ['Feriados em dia de semana', String(fer.length)],
          ['Período', ym.y + ' ano(s), ' + ym.m + ' mês(es) e ' + ym.d + ' dia(s)'],
          ['Em semanas', Math.floor((j2 - j1) / 7) + ' sem e ' + ((j2 - j1) % 7) + ' d'],
          ['Em horas', ((j2 - j1) * 24).toLocaleString('pt-BR') + ' h'],
          ['Base comercial 30/360', C.days360(j1, j2) + ' dias'],
          ['Início', dname(j1) + ' · dia ' + C.doy(C.jdnToG(j1).y, C.jdnToG(j1).m, C.jdnToG(j1).d) + ' do ano · semana ' + C.isoWeek(j1).week],
          ['Fim', dname(j2) + ' · dia ' + C.doy(C.jdnToG(j2).y, C.jdnToG(j2).m, C.jdnToG(j2).d) + ' do ano · semana ' + C.isoWeek(j2).week]
        ]));
        if (r.feriados.length && r.feriados.length <= 40) {
          var ul = h('div', { class: 'hol' }); ul.appendChild(h('h4', null, 'Feriados no período'));
          r.feriados.forEach(function (f) { ul.appendChild(h('div', null, h('span', null, dname(f.j)), h('b', null, f.name + (f.w === 0 || f.w === 6 ? ' (fim de semana)' : '')))); });
          res.appendChild(ul);
        }
        last = 'De ' + dname(j1) + ' a ' + dname(j2) + ': ' + r.corridos + ' dias corridos e ' + r.uteis + ' dias úteis (' + (st.inclStart ? 'inclui' : 'sem') + ' o dia inicial, ' + (st.inclEnd ? 'inclui' : 'sem') + ' o final). ' + ym.y + 'a ' + ym.m + 'm ' + ym.d + 'd.';
      } else if (st.mode === 'add') {
        var n = C.parseNum(st.n); if (A == null || isNaN(n)) { res.appendChild(msg('Escolha a data e a quantidade.', 'warn')); return; }
        n = Math.round(n) * st.sign; var R;
        if (st.unit === 'u') R = C.addBusiness(A, n, c); else if (st.unit === 'd') R = A + n; else if (st.unit === 'w') R = A + 7 * n;
        else if (st.unit === 'm') R = C.addMonths(A, n); else R = C.addMonths(A, 12 * n);
        var hn = C.holidayName(R, c), nu = !C.isWorkday(R, c), lo = Math.min(A, R), hi = Math.max(A, R), rr = C.countRange(lo, hi, c, false, true);
        res.appendChild(big('Data resultante', C.fmtDate(R), C.DIAS[C.weekday(R)] + (hn ? ' · ' + hn : '')));
        if (nu) res.appendChild(msg(hn ? 'Cai em um feriado.' : 'Cai em um dia não útil.', 'warn'));
        res.appendChild(kv([['Dias corridos até lá', String(Math.abs(R - A))], ['Dias úteis até lá', String(rr.uteis)], ['Dia do ano', String(C.doy(C.jdnToG(R).y, C.jdnToG(R).m, C.jdnToG(R).d))], ['Semana ISO', String(C.isoWeek(R).week)]]));
        last = dname(A) + (st.sign > 0 ? ' + ' : ' − ') + Math.abs(n) + ' ' + ({ u: 'dias úteis', d: 'dias corridos', w: 'semanas', m: 'meses', y: 'anos' })[st.unit] + ' = ' + dname(R) + (hn ? ' (' + hn + ')' : '');
      } else {
        if (B == null) { res.appendChild(msg('Escolha a data alvo.', 'warn')); return; }
        var T = C.todayJDN(), past = B < T, lo2 = Math.min(T, B), hi2 = Math.max(T, B), r2 = C.countRange(lo2, hi2, c, false, true);
        res.appendChild(big(past ? 'Já passaram' : 'Faltam', r2.corridos + ' dias', r2.uteis + ' dias úteis · ' + dname(B)));
        res.appendChild(kv([['Em semanas', Math.floor(r2.corridos / 7) + ' sem e ' + (r2.corridos % 7) + ' d'], ['Hoje', dname(T)]]));
        last = (past ? 'Passaram ' : 'Faltam ') + r2.corridos + ' dias corridos (' + r2.uteis + ' úteis) até ' + dname(B);
      }
    }
    var modes = U.seg([{ v: 'between', t: 'Entre duas datas' }, { v: 'add', t: 'Somar ou subtrair' }, { v: 'until', t: 'Contagem até uma data' }], st.mode, function (v) { st.mode = v; persist(); draw(); });
    root.appendChild(h('div', { class: 'tseg' }, modes)); root.appendChild(body); root.appendChild(res);

    function draw() {
      body.innerHTML = '';
      if (st.mode === 'between') {
        body.appendChild(sec('Período', [grid([fld('Data inicial', dt(tmp.a, function (v) { tmp.a = v; calc(); })), fld('Data final', dt(tmp.b, function (v) { tmp.b = v; calc(); }))]),
          h('div', { class: 'tbtns' }, h('button', { class: 'btn small', text: 'Inicial = hoje', onclick: function () { tmp.a = today; draw(); } }), h('button', { class: 'btn small', text: 'Final = hoje', onclick: function () { tmp.b = today; draw(); } })),
          U.switchRow('Contar o dia inicial', st.inclStart, function (v) { st.inclStart = v; persist(); calc(); }), U.switchRow('Contar o dia final', st.inclEnd, function (v) { st.inclEnd = v; persist(); calc(); })]));
      } else if (st.mode === 'add') {
        body.appendChild(sec('Somar ou subtrair', [fld('A partir de', dt(tmp.a, function (v) { tmp.a = v; calc(); })),
          h('div', { class: 'tgrid g3' }, fld('Operação', U.seg([{ v: 1, t: '+ Somar' }, { v: -1, t: '− Subtrair' }], st.sign, function (v) { st.sign = +v; persist(); calc(); })),
            fld('Quantidade', txt(st.n, function (v) { st.n = v; persist(); calc(); }, { inputmode: 'numeric' })),
            fld('Unidade', sel([{ v: 'u', t: 'dias úteis' }, { v: 'd', t: 'dias corridos' }, { v: 'w', t: 'semanas' }, { v: 'm', t: 'meses' }, { v: 'y', t: 'anos' }], st.unit, function (v) { st.unit = v; persist(); calc(); })))]));
      } else {
        body.appendChild(sec('Data alvo', [fld('Contar até', dt(tmp.b, function (v) { tmp.b = v; calc(); }), 'A contagem parte de hoje.')]));
      }
      body.appendChild(settings()); calc();
    }
    function settings() {
      var d = h('details', { class: 'tdet' }, h('summary', null, 'Dias úteis e feriados'));
      var list = h('div');
      d.appendChild(fld('Quais dias da semana são úteis', toggleChips(['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'], st.wk, function () { persist(); calc(); })));
      d.appendChild(U.switchRow('Feriados nacionais', st.nat, function (v) { st.nat = v; persist(); calc(); }, 'Fixos e Sexta-feira Santa (calculada pela Páscoa)'));
      d.appendChild(U.switchRow('Carnaval e Corpus Christi', st.fac, function (v) { st.fac = v; persist(); calc(); }, 'São pontos facultativos; ligue se a sua empresa para'));
      d.appendChild(h('h4', null, 'Feriados e paradas cadastrados'));
      d.appendChild(h('p', { class: 'note' }, 'Feriados estaduais, municipais, pontes e paradas da fábrica variam de lugar para lugar: cadastre os seus aqui.'));
      var di = dt(today, function () {}), nm = h('input', { class: 'inp', type: 'text', placeholder: 'Nome (ex.: Aniversário da cidade)' }), rc = h('input', { type: 'checkbox' });
      function drawList() {
        list.innerHTML = '';
        st.custom.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).forEach(function (c) {
          list.appendChild(h('div', { class: 'crow' }, h('span', null, c.date.split('-').reverse().join('/') + (c.rec ? ' (todo ano)' : '')), h('b', null, c.name || 'Feriado'),
            h('button', { class: 'ibtn', 'aria-label': 'Remover', html: I('trash', 18), onclick: function () { st.custom = st.custom.filter(function (x) { return x !== c; }); persist(); cfgReset(); drawList(); calc(); } })));
        });
        if (!st.custom.length) list.appendChild(h('p', { class: 'muted' }, 'Nenhum cadastrado.'));
      }
      function cfgReset() { /* o cache de feriados fica no objeto de config, que é recriado a cada cálculo */ }
      d.appendChild(h('div', { class: 'cadd' }, di, nm, h('label', { class: 'chk' }, rc, ' repete todo ano'),
        h('button', { class: 'btn small primary', text: 'Adicionar', onclick: function () {
          if (!di.value) { U.toast('Escolha a data'); return; }
          st.custom.push({ date: di.value, name: nm.value.trim(), rec: rc.checked }); persist(); nm.value = ''; drawList(); calc();
        } })));
      d.appendChild(list); drawList();
      return d;
    }
    draw();
    return { el: root, text: function () { return last; } };
  }

  /* ===================================================================
     3. CALCULADORA DE JUROS
     =================================================================== */
  function csvOf(rows, head) {
    var lines = [head.join(';')];
    rows.forEach(function (r) { lines.push(r.map(function (v) { return typeof v === 'number' ? String(Math.round(v * 100) / 100).replace('.', ',') : String(v); }).join(';')); });
    return '\ufeff' + lines.join('\r\n');
  }
  function drawChart(cv, rows) {
    var w = cv.clientWidth || 600, hh = 190, dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = w * dpr; cv.height = hh * dpr; var g = cv.getContext('2d'); g.scale(dpr, dpr);
    var cs = getComputedStyle(document.documentElement), ac = cs.getPropertyValue('--accent').trim() || '#534AB7', mu = cs.getPropertyValue('--muted').trim() || '#667085', ln = cs.getPropertyValue('--line').trim() || '#ddd';
    var max = 0; rows.forEach(function (r) { max = Math.max(max, r.saldo, r.investido); }); if (!max) return;
    var L = 56, Rr = 10, T = 10, B = 24, pw = w - L - Rr, ph = hh - T - B;
    g.strokeStyle = ln; g.fillStyle = mu; g.font = '11px sans-serif'; g.lineWidth = 1;
    for (var k = 0; k <= 4; k++) { var y = T + ph * k / 4; g.beginPath(); g.moveTo(L, y); g.lineTo(w - Rr, y); g.stroke(); g.fillText(C.fmtNum(max * (1 - k / 4), { sig: 3 }), 4, y + 4); }
    function line(key, color, wd) {
      g.beginPath(); g.strokeStyle = color; g.lineWidth = wd;
      rows.forEach(function (r, i) { var x = L + pw * (rows.length === 1 ? 1 : i / (rows.length - 1)), y = T + ph * (1 - r[key] / max); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
      g.stroke();
    }
    line('investido', mu, 2); line('saldo', ac, 3);
    g.fillStyle = mu; g.fillText('mês 1', L, hh - 6); g.fillText('mês ' + rows.length, w - Rr - 44, hh - 6);
  }
  function buildJuros(ctx) {
    var st = ctx.st; if (!st.tab) st.tab = 'calc'; if (!st.mode) st.mode = 'c'; if (!st.unknown) st.unknown = 'M';
    if (!st.iu) st.iu = 'm'; if (!st.nu) st.nu = 'm'; if (st.cap == null) st.cap = '1000'; if (st.i == null) st.i = '1'; if (st.n == null) st.n = '12'; if (st.pmt == null) st.pmt = '';
    if (st.pv == null) st.pv = '10000'; if (st.pi == null) st.pi = '2'; if (!st.piu) st.piu = 'm'; if (st.pn == null) st.pn = '12'; if (!st.sys) st.sys = 'price';
    var root = h('div', { class: 'tool-body' }), body = h('div'), last = '';
    root.appendChild(h('div', { class: 'tseg' }, U.seg([{ v: 'calc', t: 'Juros simples e compostos' }, { v: 'parc', t: 'Parcelamento (Price e SAC)' }], st.tab, function (v) { st.tab = v; persist(); draw(); })));
    root.appendChild(body);

    function drawCalc() {
      var res = h('div'), tbl = h('div');
      var fCap = txt(st.cap, function (v) { st.cap = v; persist(); upd(); }, { ph: '0,00' }), fM = txt(st.M || '', function (v) { st.M = v; persist(); upd(); }, { ph: '0,00' }),
        fI = txt(st.i, function (v) { st.i = v; persist(); upd(); }, { ph: '1' }), fN = txt(st.n, function (v) { st.n = v; persist(); upd(); }, { ph: '12' }),
        fP = txt(st.pmt, function (v) { st.pmt = v; persist(); upd(); }, { ph: '0,00' });
      var unk = [{ v: 'M', t: 'Montante (valor final)' }, { v: 'C', t: 'Capital (valor inicial)' }, { v: 'i', t: 'Taxa de juros' }, { v: 'n', t: 'Prazo' }];
      body.appendChild(sec('Dados', [
        grid([fld('Tipo de juros', U.seg([{ v: 'c', t: 'Compostos' }, { v: 's', t: 'Simples' }], st.mode, function (v) { st.mode = v; persist(); draw(); })), fld('Quero calcular', sel(unk, st.unknown, function (v) { st.unknown = v; persist(); draw(); }))]),
        grid([st.unknown === 'C' ? fld('Capital inicial', h('div', { class: 'auto' }, 'calculado')) : fld('Capital inicial (R$)', fCap),
          st.unknown === 'M' ? fld('Montante final', h('div', { class: 'auto' }, 'calculado')) : fld('Montante final (R$)', fM)]),
        grid([st.unknown === 'i' ? fld('Taxa de juros', h('div', { class: 'auto' }, 'calculada')) : fld('Taxa de juros (%)', h('div', { class: 'pair' }, fI, sel(C.UNIT_R, st.iu, function (v) { st.iu = v; persist(); upd(); }))),
          st.unknown === 'n' ? fld('Prazo', h('div', { class: 'auto' }, 'calculado')) : fld('Prazo', h('div', { class: 'pair' }, fN, sel(C.UNIT_T, st.nu, function (v) { st.nu = v; persist(); upd(); })))]),
        st.mode === 'c' ? grid([fld('Aporte mensal (R$)', fP, 'Opcional. Depositado todo mês.'), fld('Quando entra o aporte', sel([{ v: 'end', t: 'No fim de cada mês' }, { v: 'start', t: 'No início de cada mês' }], st.due ? 'start' : 'end', function (v) { st.due = v === 'start'; persist(); upd(); }))]) : null
      ]));
      body.appendChild(res); body.appendChild(tbl);
      body.appendChild(h('p', { class: 'note' }, 'Prazos em dias e anos usam a base comercial (30 dias = 1 mês, 12 meses = 1 ano). Taxas em outra unidade são convertidas: equivalente nos juros compostos e proporcional nos simples. ' + DATA_NOTE));
      function upd() {
        res.innerHTML = ''; tbl.innerHTML = '';
        var q = { mode: st.mode, unknown: st.unknown, cap: C.parseNum(st.cap), M: C.parseNum(st.M), i: C.parseNum(st.i), iu: st.iu, n: C.parseNum(st.n), nu: st.nu, pmt: C.parseNum(st.pmt) || 0, due: !!st.due };
        var r = C.solveInterest(q);
        if (r.err) { res.appendChild(msg(r.err, 'hint')); last = ''; return; }
        var mainLbl = { M: 'Montante final', C: 'Capital inicial', i: 'Taxa de juros', n: 'Prazo' }[st.unknown];
        var mainVal = st.unknown === 'M' ? C.money(r.M) : st.unknown === 'C' ? C.money(r.C) : st.unknown === 'i' ? C.fmtNum(r.i, { dec: 4 }) + '% ' + C.UNIT_R.filter(function (x) { return x.v === st.iu; })[0].t : C.fmtNum(r.n, { dec: 2 }) + ' ' + C.UNIT_T.filter(function (x) { return x.v === st.nu; })[0].t;
        var sub = st.unknown === 'n' ? '≈ ' + Math.floor(r.nm / 12) + ' ano(s) e ' + C.fmtNum(r.nm - Math.floor(r.nm / 12) * 12, { dec: 1 }) + ' mês(es)' : null;
        res.appendChild(big(mainLbl, mainVal, sub));
        var simple = st.mode === 's';
        res.appendChild(kv([
          ['Capital inicial', C.money(r.C)], r.pmt ? ['Aportes (' + Math.floor(r.nm + 1e-9) + '×' + C.money(r.pmt) + ')', C.money(r.pmt * Math.floor(r.nm + 1e-9))] : null,
          ['Total investido', C.money(r.invest)], ['Juros ganhos', C.money(r.juros), 'hl'], ['Montante final', C.money(r.M), 'hl'],
          ['Rentabilidade sobre o investido', r.invest ? C.pct(r.juros / r.invest) : '—'],
          ['Taxa ao dia', C.fmtNum(C.convRate(r.im, 'm', 'd', simple) * 100, { dec: 5 }) + '%'], ['Taxa ao mês', C.fmtNum(r.im * 100, { dec: 4 }) + '%'],
          ['Taxa ao ano', C.fmtNum(C.convRate(r.im, 'm', 'a', simple) * 100, { dec: 4 }) + '%'], ['Prazo em meses', C.fmtNum(r.nm, { dec: 2 })]
        ]));
        last = (simple ? 'Juros simples' : 'Juros compostos') + ': capital ' + C.money(r.C) + (r.pmt ? ', aporte mensal ' + C.money(r.pmt) : '') + ', taxa ' + C.fmtNum(r.i, { dec: 4 }) + '% ' + C.UNIT_R.filter(function (x) { return x.v === st.iu; })[0].t + ', prazo ' + C.fmtNum(r.n, { dec: 2 }) + ' ' + C.UNIT_T.filter(function (x) { return x.v === st.nu; })[0].t + '\nMontante: ' + C.money(r.M) + ' · juros: ' + C.money(r.juros) + ' · total investido: ' + C.money(r.invest);
        var rows = C.interestSchedule(r, 1200);
        if (rows.length > 1) {
          var cv = h('canvas', { class: 'tchart' }); res.appendChild(h('div', { class: 'chartbox' }, h('small', null, 'Evolução do saldo (roxo) e do total investido (cinza)'), cv)); setTimeout(function () { drawChart(cv, rows); }, 0);
        }
        var det = h('details', { class: 'tdet' }, h('summary', null, 'Tabela mês a mês (' + rows.length + ' linhas)'));
        var t = h('table', { class: 'ttab' }, h('thead', null, h('tr', null, ['Mês', 'Aporte', 'Juros do mês', 'Total investido', 'Saldo'].map(function (x) { return h('th', null, x); }))));
        var tb = h('tbody'); rows.forEach(function (x) { tb.appendChild(h('tr', null, h('td', null, C.fmtNum(x.k, { dec: x.k % 1 ? 2 : 0 })), h('td', null, C.money(x.aporte)), h('td', null, C.money(x.juros)), h('td', null, C.money(x.investido)), h('td', null, C.money(x.saldo)))); });
        t.appendChild(tb); det.appendChild(h('div', { class: 'tscroll' }, t));
        det.appendChild(h('div', { class: 'tbtns' }, h('button', { class: 'btn small', html: I('download', 16) + ' Baixar tabela (CSV)', onclick: function () { saveCsv('juros.csv', csvOf(rows.map(function (x) { return [x.k, x.aporte, x.juros, x.investido, x.saldo]; }), ['Mês', 'Aporte', 'Juros do mês', 'Total investido', 'Saldo'])); } })));
        tbl.appendChild(det);
      }
      upd();
    }
    function drawParc() {
      var res = h('div');
      body.appendChild(sec('Financiamento', [
        grid([fld('Sistema', U.seg([{ v: 'price', t: 'Price (parcelas iguais)' }, { v: 'sac', t: 'SAC (amortização fixa)' }], st.sys, function (v) { st.sys = v; persist(); upd(); })), fld('Valor financiado (R$)', txt(st.pv, function (v) { st.pv = v; persist(); upd(); }))]),
        grid([fld('Taxa de juros (%)', h('div', { class: 'pair' }, txt(st.pi, function (v) { st.pi = v; persist(); upd(); }), sel([{ v: 'm', t: 'ao mês' }, { v: 'a', t: 'ao ano' }], st.piu, function (v) { st.piu = v; persist(); upd(); }))),
          fld('Número de parcelas', txt(st.pn, function (v) { st.pn = v; persist(); upd(); }, { inputmode: 'numeric' }))])]));
      body.appendChild(res);
      body.appendChild(h('p', { class: 'note' }, 'Parcelas postecipadas (a primeira vence 1 mês depois), sem tarifas, seguros ou IOF. ' + DATA_NOTE));
      function upd() {
        res.innerHTML = ''; var pv = C.parseNum(st.pv), n = Math.round(C.parseNum(st.pn)), ip = C.parseNum(st.pi);
        if (!(pv > 0) || !(n >= 1 && n <= 600) || isNaN(ip)) { res.appendChild(msg('Preencha valor, taxa e parcelas (até 600).', 'hint')); last = ''; return; }
        var im = C.convRate(ip / 100, st.piu, 'm', false), a = C.amortize(pv, im, n, st.sys), f = a.rows[0], l = a.rows[a.rows.length - 1];
        res.appendChild(big(st.sys === 'price' ? 'Parcela fixa' : 'Primeira parcela', C.money(f.parcela), st.sys === 'sac' ? 'Última: ' + C.money(l.parcela) : null));
        res.appendChild(kv([['Taxa mensal usada', C.fmtNum(im * 100, { dec: 4 }) + '%'], ['Total pago', C.money(a.totalPago), 'hl'], ['Total de juros', C.money(a.totalJuros), 'hl'], ['Juros sobre o valor financiado', C.pct(a.totalJuros / pv)]]));
        last = (st.sys === 'price' ? 'Price' : 'SAC') + ': ' + C.money(pv) + ' em ' + n + 'x a ' + C.fmtNum(ip, { dec: 4 }) + '% ' + (st.piu === 'm' ? 'ao mês' : 'ao ano') + '\nParcela: ' + C.money(f.parcela) + (st.sys === 'sac' ? ' → ' + C.money(l.parcela) : '') + ' · total pago ' + C.money(a.totalPago) + ' · juros ' + C.money(a.totalJuros);
        var det = h('details', { class: 'tdet', open: true }, h('summary', null, 'Tabela de amortização'));
        var t = h('table', { class: 'ttab' }, h('thead', null, h('tr', null, ['Nº', 'Parcela', 'Juros', 'Amortização', 'Saldo devedor'].map(function (x) { return h('th', null, x); }))));
        var tb = h('tbody'); a.rows.forEach(function (x) { tb.appendChild(h('tr', null, h('td', null, x.k), h('td', null, C.money(x.parcela)), h('td', null, C.money(x.juros)), h('td', null, C.money(x.amort)), h('td', null, C.money(x.saldo)))); });
        t.appendChild(tb); det.appendChild(h('div', { class: 'tscroll' }, t));
        det.appendChild(h('div', { class: 'tbtns' }, h('button', { class: 'btn small', html: I('download', 16) + ' Baixar tabela (CSV)', onclick: function () { saveCsv('amortizacao.csv', csvOf(a.rows.map(function (x) { return [x.k, x.parcela, x.juros, x.amort, x.saldo]; }), ['Nº', 'Parcela', 'Juros', 'Amortização', 'Saldo devedor'])); } })));
        res.appendChild(det);
      }
      upd();
    }
    function draw() { body.innerHTML = ''; if (st.tab === 'calc') drawCalc(); else drawParc(); }
    draw();
    return { el: root, text: function () { return last; } };
  }
  async function saveCsv(name, text) {
    try { var r = await G.Files.save(name, text, 'text/csv'); if (r.how !== 'cancel') U.toast('Arquivo gerado: ' + name); } catch (e) { U.toast('Não consegui salvar o arquivo', 3500); }
  }

  /* ===================================================================
     4. CONVERSOR DE UNIDADES
     =================================================================== */
  function buildConv(ctx) {
    var st = ctx.st; if (!st.cat) st.cat = 'len'; if (!st.vals) st.vals = {}; if (!st.from) st.from = {}; if (!st.rates) st.rates = {}; if (!st.prec) st.prec = 'auto';
    var root = h('div', { class: 'tool-body' }), body = h('div'), last = '';
    var chips = h('div', { class: 'tchips cat' });
    C.UNITS.forEach(function (c) {
      var b = h('button', { type: 'button', class: 'tchip' + (c.id === st.cat ? ' on' : ''), text: c.n });
      b.addEventListener('click', function () { st.cat = c.id; persist(); chips.querySelectorAll('.tchip').forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); draw(); });
      chips.appendChild(b);
    });
    root.appendChild(chips); root.appendChild(body);

    function draw() {
      body.innerHTML = '';
      var cat = C.catById(st.cat), from = st.from[cat.id] || cat.u[0].id, val = st.vals[cat.id] != null ? st.vals[cat.id] : '1';
      if (!cat.u.some(function (u) { return u.id === from; })) from = cat.u[0].id;
      var out = h('div', { class: 'convlist' });
      var ctxC = { rates: {} };
      if (cat.special === 'cur') {
        var rates = h('div', { class: 'rates' });
        cat.u.forEach(function (u) {
          if (u.id === 'BRL') return;
          rates.appendChild(fld('1 ' + u.id + ' = … R$', txt(st.rates[u.id] || '', function (v) { st.rates[u.id] = v; persist(); upd(); }, { ph: 'digite a cotação' })));
        });
        body.appendChild(sec('Cotações (digite as do dia)', [rates, fld('Data da cotação', txt(st.rdate || '', function (v) { st.rdate = v; persist(); }, { inputmode: 'text', ph: 'ex.: 18/12/2026' })),
          h('p', { class: 'note' }, 'O app não busca cotações na internet: a conversão usa os valores que você digitar aqui, em reais.')]));
      }
      var inp = txt(val, function (v) { st.vals[cat.id] = v; persist(); upd(); }, { inputmode: 'decimal', ph: 'valor' }), us = sel(cat.u.map(function (u) { return { v: u.id, t: u.n + ' (' + u.s + ')' }; }), from, function (v) { st.from[cat.id] = v; from = v; persist(); upd(); });
      var prec = sel([{ v: 'auto', t: 'Automática (8 dígitos)' }, { v: 'sig4', t: '4 dígitos significativos' }, { v: 'sig12', t: '12 dígitos significativos' }, { v: 0, t: '0 casas decimais' }, { v: 1, t: '1 casa' }, { v: 2, t: '2 casas' }, { v: 3, t: '3 casas' }, { v: 4, t: '4 casas' }, { v: 6, t: '6 casas' }], st.prec, function (v) { st.prec = v; persist(); upd(); });
      body.appendChild(sec(cat.n, [grid([fld('Valor', inp), fld('Converter de', us)]), fld('Precisão do resultado', prec), out]));
      function fmt(x) { if (!isFinite(x)) return '—'; if (st.prec === 'auto') return C.fmtNum(x, { sig: 8 }); if (st.prec === 'sig4') return C.fmtNum(x, { sig: 4 }); if (st.prec === 'sig12') return C.fmtNum(x, { sig: 12 }); return C.fmtNum(x, { dec: +st.prec }); }
      function upd() {
        out.innerHTML = ''; var x = C.parseNum(val = st.vals[cat.id] != null ? st.vals[cat.id] : val);
        if (cat.special === 'cur') { ctxC.rates = {}; cat.u.forEach(function (u) { if (u.id !== 'BRL') { var r = C.parseNum(st.rates[u.id]); if (r > 0) ctxC.rates[u.id] = r; } }); }
        if (isNaN(x)) { out.appendChild(msg('Digite um número.', 'hint')); last = ''; return; }
        var fu = cat.u.filter(function (u) { return u.id === from; })[0], parts = [];
        cat.u.forEach(function (u) {
          if (u.id === from) return;
          var v = C.convert(cat, from, u.id, x, ctxC), isNo = isNaN(v), s = isNo ? 'informe a cotação' : fmt(v);
          var row = h('button', { class: 'crv', type: 'button', title: 'Tocar para copiar' }, h('b', null, s), h('span', null, u.s), h('small', null, u.n));
          row.addEventListener('click', function () { if (!isNo) copyText(s + ' ' + u.s); });
          if (u.id === 'in' && !isNo) { var fr = C.inchFraction(v); if (Math.abs(v) < 1000) row.querySelector('small').textContent += ' · ≈ ' + fr.txt + ' pol (1/64)'; }
          out.appendChild(row);
          if (!isNo) parts.push(s + ' ' + u.s);
        });
        last = fmt(x) + ' ' + fu.s + ' (' + fu.n + ') =\n' + parts.slice(0, 8).join('\n');
        if (cat.special === 'wire') out.appendChild(h('p', { class: 'note' }, 'AWG: valores de referência da fórmula padrão (ASTM B258). 0000 = −3, 000 = −2, 00 = −1. Confira a tabela do fabricante do fio para uso crítico.'));
      }
      upd();
    }
    draw();
    return { el: root, text: function () { return last; } };
  }

  /* ===================================================================
     montagem das páginas e menus
     =================================================================== */
  Tools.LIST = [
    { id: 'juliana', name: 'Data juliana', icon: 'calendar', desc: 'Data ↔ código DDDAA (ex.: 35226), JD e calendário juliano', build: buildJuliana },
    { id: 'dias', name: 'Contador de dias', icon: 'clock', desc: 'Dias corridos e úteis, somar prazos, feriados', build: buildDias },
    { id: 'juros', name: 'Calculadora de juros', icon: 'plus', desc: 'Juros simples e compostos, Price e SAC', build: buildJuros },
    { id: 'conv', name: 'Conversor de unidades', icon: 'convert', desc: 'Comprimento, torque, pressão, AWG, moedas e mais', build: buildConv }
  ];
  /* peças para ferramentas registradas por outros arquivos (despesas, viagens) */
  Tools.ui = { fld: fld, txt: txt, dt: dt, sel: sel, sec: sec, grid: grid, big: big, kv: kv, msg: msg, copyText: copyText, persist: persist };
  Tools.register = function (def) { Tools.LIST.push(def); };
  Tools.byId = function (id) { return Tools.LIST.filter(function (t) { return t.id === id; })[0]; };
  Tools.isFav = function (id) { return !!store().fav[id]; };
  Tools.toggleFav = function (id) { var f = store().fav; if (f[id]) delete f[id]; else f[id] = Date.now(); persist(); };

  /* constrói a página completa de uma ferramenta; opts: { eng, onBack, onFavChange } */
  Tools.view = function (kind, opts) {
    opts = opts || {};
    var def = Tools.byId(kind); if (!def) return h('div', null, 'Ferramenta não encontrada');
    var ctx = { st: stateOf(kind), tmp: {}, save: persist };
    var inst = def.build(ctx);
    var starB = h('button', { class: 'ibtn', 'aria-label': 'Favorita', html: I('star', 22) });
    function paintStar() { starB.classList.toggle('on', Tools.isFav(kind)); starB.title = Tools.isFav(kind) ? 'Remover dos favoritos' : 'Adicionar aos favoritos'; }
    starB.addEventListener('click', function () { Tools.toggleFav(kind); paintStar(); if (opts.onFavChange) opts.onFavChange(); }); paintStar();
    var head = h('header', { class: 'tool-head' }, opts.onBack ? U.ibtn('back', 'Voltar', opts.onBack, 'big') : null,
      h('div', { class: 'grow' }, h('h1', null, def.name), h('p', null, def.desc)), starB);
    var foot = h('div', { class: 'tool-foot' },
      h('button', { class: 'btn', html: I('copy', 18) + ' Copiar resultado', onclick: function () { var t = inst.text(); if (!t) { U.toast('Preencha os dados primeiro'); return; } copyText(t); } }),
      opts.eng ? h('button', { class: 'btn primary', html: I('text', 18) + ' Inserir na página', onclick: function () {
        var t = inst.text(); if (!t) { U.toast('Preencha os dados primeiro'); return; }
        var r = opts.eng.insertText(t, { below: true }); U.toast(r ? 'Resultado inserido na página' : 'Não foi possível inserir'); if (r && opts.onInserted) opts.onInserted();
      } }) : null,
      h('button', { class: 'btn', html: I('check', 18) + ' Salvar cálculo', onclick: function () {
        var t = inst.text(); if (!t) { U.toast('Preencha os dados primeiro'); return; }
        var s = store(); s.saves.unshift({ id: G.Store.uid(), kind: kind, text: t, state: JSON.parse(JSON.stringify(ctx.st)), ts: Date.now() }); if (s.saves.length > 200) s.saves.length = 200;
        persist(); U.toast('Cálculo salvo em Ferramentas › Cálculos salvos');
      } }));
    return h('div', { class: 'tool-view' }, head, h('div', { class: 'tool-scroll' }, inst.el), foot);
  };
  Tools.openSaved = function (sv, host, opts) {
    var s = stateOf(sv.kind); Object.keys(s).forEach(function (k) { delete s[k]; }); Object.assign(s, JSON.parse(JSON.stringify(sv.state))); persist();
    host.innerHTML = ''; host.appendChild(Tools.view(sv.kind, opts));
  };

  /* janela dentro do editor: escolher e usar uma ferramenta, com “Inserir na página” */
  Tools.openInEditor = function (eng, kind) {
    function show(k) {
      var wrap = h('div', { class: 'tool-modal' });
      var m = U.modal(k ? Tools.byId(k).name : 'Ferramentas', wrap, { cls: 'wide tool-modal-box' });
      if (!k) {
        Tools.LIST.forEach(function (t) { wrap.appendChild(h('button', { class: 'tcard', onclick: function () { m.close(); show(t.id); }, html: I(t.icon, 26) + '<span><b>' + t.name + '</b><small>' + t.desc + '</small></span>' })); });
      } else {
        wrap.appendChild(Tools.view(k, { eng: eng, onInserted: function () { m.close(); } }));
        var hd = wrap.querySelector('.tool-head'); if (hd) hd.style.display = 'none';
      }
    }
    show(kind);
  };

  G.Tools = Tools;
  if (typeof module !== 'undefined' && module.exports) module.exports = Tools;
})(typeof window !== 'undefined' ? window : globalThis);
