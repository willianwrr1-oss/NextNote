/* Cálculos das Ferramentas (sem interface): datas, data juliana, feriados, juros e conversão de unidades.
   Tudo roda no aparelho, sem internet. Datas são tratadas como números inteiros (dia juliano) para não
   sofrer com fuso horário nem horário de verão. */
(function (G) {
  'use strict';
  var C = {};
  var fl = Math.floor;

  function pad(n, l) { n = String(n); while (n.length < (l || 2)) n = '0' + n; return n; }
  C.pad = pad;
  function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
  C.isLeap = isLeap;
  function daysInYear(y) { return isLeap(y) ? 366 : 365; }
  var MD = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  function daysInMonth(y, m) { return m === 2 && isLeap(y) ? 29 : MD[m - 1]; }
  C.daysInMonth = daysInMonth;
  var CUM = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  function doy(y, m, d) { return CUM[m - 1] + d + (m > 2 && isLeap(y) ? 1 : 0); }
  C.doy = doy;
  function fromDoy(y, n) {
    if (!(n >= 1 && n <= daysInYear(y))) return null;
    for (var m = 12; m >= 1; m--) {
      var start = CUM[m - 1] + (m > 2 && isLeap(y) ? 1 : 0);
      if (n > start) return { y: y, m: m, d: n - start };
    }
    return null;
  }

  /* ---- número do dia (JDN) calendário gregoriano e juliano ---- */
  function gToJDN(y, m, d) {
    var a = fl((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3;
    return d + fl((153 * mm + 2) / 5) + 365 * yy + fl(yy / 4) - fl(yy / 100) + fl(yy / 400) - 32045;
  }
  function jToJDN(y, m, d) {
    var a = fl((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3;
    return d + fl((153 * mm + 2) / 5) + 365 * yy + fl(yy / 4) - 32083;
  }
  function jdnToG(j) {
    var a = j + 32044, b = fl((4 * a + 3) / 146097), c = a - fl(146097 * b / 4);
    var d = fl((4 * c + 3) / 1461), e = c - fl(1461 * d / 4), m = fl((5 * e + 2) / 153);
    return { y: 100 * b + d - 4800 + fl(m / 10), m: m + 3 - 12 * fl(m / 10), d: e - fl((153 * m + 2) / 5) + 1 };
  }
  function jdnToJ(j) {
    var c = j + 32082, d = fl((4 * c + 3) / 1461), e = c - fl(1461 * d / 4), m = fl((5 * e + 2) / 153);
    return { y: d - 4800 + fl(m / 10), m: m + 3 - 12 * fl(m / 10), d: e - fl((153 * m + 2) / 5) + 1 };
  }
  C.gToJDN = gToJDN; C.jToJDN = jToJDN; C.jdnToG = jdnToG; C.jdnToJ = jdnToJ;
  function weekday(j) { return (j + 1) % 7; } /* 0 = domingo */
  C.weekday = weekday;
  var DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  var DIAS3 = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  C.DIAS = DIAS; C.DIAS3 = DIAS3; C.MESES = MESES;
  function fmtG(o) { return pad(o.d) + '/' + pad(o.m) + '/' + o.y; }
  C.fmtDate = function (j) { return fmtG(jdnToG(j)); };
  /* "2026-12-18" <-> JDN */
  C.parseISO = function (s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3];
    if (mo < 1 || mo > 12 || d < 1 || d > daysInMonth(y, mo)) return null;
    return gToJDN(y, mo, d);
  };
  C.toISO = function (j) { var o = jdnToG(j); return pad(o.y, 4) + '-' + pad(o.m) + '-' + pad(o.d); };
  C.todayJDN = function () { var n = new Date(); return gToJDN(n.getFullYear(), n.getMonth() + 1, n.getDate()); };
  C.isoWeek = function (j) { /* semana ISO 8601 */
    var wd = (weekday(j) + 6) % 7; /* seg=0 */
    var thu = j - wd + 3, y = jdnToG(thu).y, jan1 = gToJDN(y, 1, 1);
    return { week: 1 + fl((thu - jan1) / 7), year: y };
  };

  /* ---------------------------------------------------------------
     DATA JULIANA (formato de fábrica): dia do ano + ano
     --------------------------------------------------------------- */
  C.JFMT = [
    { v: 'DDDAA', t: 'DDDAA (5 dígitos) — ex.: 35226' },
    { v: 'AADDD', t: 'AADDD (5 dígitos) — ex.: 26352' },
    { v: 'DDDAAAA', t: 'DDDAAAA (7 dígitos) — ex.: 3522026' },
    { v: 'AAAADDD', t: 'AAAADDD (7 dígitos) — ex.: 2026352' }
  ];
  C.julianEncode = function (y, m, d, fmt) {
    var n = pad(doy(y, m, d), 3), a2 = pad(y % 100, 2), a4 = pad(y, 4);
    return fmt === 'AADDD' ? a2 + n : fmt === 'DDDAAAA' ? n + a4 : fmt === 'AAAADDD' ? a4 + n : n + a2;
  };
  /* century = ano-base do século para formatos com 2 dígitos (ex.: 2000) */
  C.julianDecode = function (txt, fmt, century) {
    var s = String(txt || '').replace(/\D/g, '');
    var len = (fmt === 'DDDAAAA' || fmt === 'AAAADDD') ? 7 : 5;
    if (s.length !== len) return { err: 'Digite ' + len + ' números para o formato ' + fmt + '.' };
    var n, y;
    if (fmt === 'DDDAA') { n = +s.slice(0, 3); y = (century || 2000) + (+s.slice(3)); }
    else if (fmt === 'AADDD') { y = (century || 2000) + (+s.slice(0, 2)); n = +s.slice(2); }
    else if (fmt === 'DDDAAAA') { n = +s.slice(0, 3); y = +s.slice(3); }
    else { y = +s.slice(0, 4); n = +s.slice(4); }
    var o = fromDoy(y, n);
    if (!o) return { err: 'O dia ' + pad(n, 3) + ' não existe em ' + y + (n === 366 ? ' (ano não bissexto, tem 365 dias).' : '.') };
    return o;
  };

  /* Dia Juliano astronômico: JD de um instante (ms desde 1970, UTC) e o contrário */
  C.jdFromMs = function (ms) { return ms / 86400000 + 2440587.5; };
  C.msFromJd = function (jd) { return (jd - 2440587.5) * 86400000; };
  C.mjdFromJd = function (jd) { return jd - 2400000.5; };
  C.jdFromMjd = function (m) { return m + 2400000.5; };

  /* ---------------------------------------------------------------
     FERIADOS E DIAS ÚTEIS
     --------------------------------------------------------------- */
  C.easter = function (y) {
    var a = y % 19, b = fl(y / 100), c = y % 100, d = fl(b / 4), e = b % 4, f = fl((b + 8) / 25), g = fl((b - f + 1) / 3);
    var h = (19 * a + b - d - g + 15) % 30, i = fl(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
    var m = fl((a + 11 * h + 22 * l) / 451), mo = fl((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
    return { y: y, m: mo, d: da };
  };
  var FIXOS = [[1, 1, 'Confraternização Universal'], [4, 21, 'Tiradentes'], [5, 1, 'Dia do Trabalho'], [9, 7, 'Independência do Brasil'],
    [10, 12, 'Nossa Senhora Aparecida'], [11, 2, 'Finados'], [11, 15, 'Proclamação da República'], [11, 20, 'Consciência Negra'], [12, 25, 'Natal']];
  /* lista de feriados de um ano: nacionais (+ sexta-feira santa), pontos facultativos e os cadastrados */
  C.holidaysOf = function (y, cfg) {
    cfg = cfg || {}; var out = [], ej = gToJDN(y, C.easter(y).m, C.easter(y).d);
    if (cfg.nat !== false) {
      FIXOS.forEach(function (f) {
        if (f[1] === 20 && f[0] === 11 && y < 2024) return; /* Consciência Negra virou feriado nacional em 2024 */
        out.push({ j: gToJDN(y, f[0], f[1]), name: f[2] });
      });
      out.push({ j: ej - 2, name: 'Sexta-feira Santa' });
    }
    if (cfg.fac) {
      out.push({ j: ej - 48, name: 'Carnaval (segunda)' }); out.push({ j: ej - 47, name: 'Carnaval (terça)' });
      out.push({ j: ej + 60, name: 'Corpus Christi' });
    }
    (cfg.custom || []).forEach(function (c) {
      if (!c || !c.date) return;
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(c.date); if (!m) return;
      if (c.rec) { var mo = +m[2], d = +m[3]; if (d <= daysInMonth(y, mo)) out.push({ j: gToJDN(y, mo, d), name: c.name || 'Feriado' }); }
      else if (+m[1] === y) out.push({ j: gToJDN(y, +m[2], +m[3]), name: c.name || 'Feriado' });
    });
    return out;
  };
  function holidayMap(y, cfg) {
    var key = '_hm' + y; if (!cfg._c) cfg._c = {};
    if (cfg._c[key]) return cfg._c[key];
    var m = {}; C.holidaysOf(y, cfg).forEach(function (h) { if (!m[h.j]) m[h.j] = h.name; });
    cfg._c[key] = m; return m;
  }
  C.holidayName = function (j, cfg) { return holidayMap(jdnToG(j).y, cfg)[j] || null; };
  C.isWorkday = function (j, cfg) {
    var wk = cfg.workdays || [false, true, true, true, true, true, false];
    if (!wk[weekday(j)]) return false;
    return !C.holidayName(j, cfg);
  };
  /* conta os dias do intervalo [j1, j2] (j1 <= j2), com regras para os extremos */
  C.countRange = function (j1, j2, cfg, inclStart, inclEnd) {
    var r = { corridos: 0, uteis: 0, sab: 0, dom: 0, feriados: [] };
    var lo = inclStart ? j1 : j1 + 1, hi = inclEnd ? j2 : j2 - 1;
    if (j2 - j1 > 366 * 400) return r;
    for (var j = lo; j <= hi; j++) {
      r.corridos++;
      var w = weekday(j), hn = C.holidayName(j, cfg);
      if (w === 6) r.sab++; if (w === 0) r.dom++;
      if (hn && (w !== 0 || true)) r.feriados.push({ j: j, name: hn, w: w });
      if (C.isWorkday(j, cfg)) r.uteis++;
    }
    return r;
  };
  /* soma n dias úteis (n pode ser negativo) */
  C.addBusiness = function (j, n, cfg) {
    var step = n < 0 ? -1 : 1, left = Math.abs(n), guard = 0;
    while (left > 0 && guard++ < 366 * 200) { j += step; if (C.isWorkday(j, cfg)) left--; }
    return j;
  };
  C.addMonths = function (j, n) {
    var o = jdnToG(j), t = o.y * 12 + (o.m - 1) + n, y = fl(t / 12), m = t - y * 12 + 1;
    return gToJDN(y, m, Math.min(o.d, daysInMonth(y, m)));
  };
  /* diferença "X anos, Y meses, Z dias" (j1 <= j2) */
  C.ymd = function (j1, j2) {
    var a = jdnToG(j1), b = jdnToG(j2), y = b.y - a.y, m = b.m - a.m, d = b.d - a.d;
    if (d < 0) { m--; var pm = b.m === 1 ? 12 : b.m - 1, py = b.m === 1 ? b.y - 1 : b.y; d += daysInMonth(py, pm); }
    if (m < 0) { y--; m += 12; }
    return { y: y, m: m, d: d };
  };
  /* base comercial 30/360 (método americano) */
  C.days360 = function (j1, j2) {
    var a = jdnToG(j1), b = jdnToG(j2), d1 = a.d, d2 = b.d;
    if (d1 === 31) d1 = 30; if (d2 === 31 && d1 >= 30) d2 = 30;
    return (b.y - a.y) * 360 + (b.m - a.m) * 30 + (d2 - d1);
  };

  /* ---------------------------------------------------------------
     NÚMEROS (entrada e saída em português)
     --------------------------------------------------------------- */
  C.parseNum = function (s) {
    if (typeof s === 'number') return s;
    s = String(s == null ? '' : s).trim().replace(/\s/g, '').replace(/^R\$/, '').replace(/%$/, '');
    if (!s) return NaN;
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, '');
    var v = Number(s); return isFinite(v) ? v : NaN;
  };
  /* sig = algarismos significativos; dec = casas decimais fixas (tem prioridade) */
  C.fmtNum = function (x, o) {
    o = o || {};
    if (x == null || !isFinite(x)) return '—';
    if (x === 0) return '0';
    var ax = Math.abs(x), out;
    if (o.dec != null) {
      return x.toLocaleString('pt-BR', { minimumFractionDigits: o.dec, maximumFractionDigits: o.dec });
    }
    var sig = o.sig || 8;
    if (ax >= 1e15 || ax < 1e-6) {
      var e = x.toExponential(Math.max(0, sig - 1)).replace(/\.?0+e/, 'e');
      out = e.replace('.', ',').replace('e+', ' × 10^').replace('e-', ' × 10^-');
      return out;
    }
    var p = Number(x.toPrecision(sig));
    return p.toLocaleString('pt-BR', { maximumFractionDigits: 12 });
  };
  C.money = function (x, cur) {
    if (!isFinite(x)) return '—';
    return x.toLocaleString('pt-BR', { style: 'currency', currency: cur || 'BRL' });
  };
  C.pct = function (x, d) { return isFinite(x) ? (x * 100).toLocaleString('pt-BR', { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d }) + '%' : '—'; };

  /* ---------------------------------------------------------------
     JUROS
     --------------------------------------------------------------- */
  var MPU = { d: 1 / 30, m: 1, a: 12 }; /* meses por unidade (base comercial 30/360) */
  C.UNIT_T = [{ v: 'd', t: 'dias' }, { v: 'm', t: 'meses' }, { v: 'a', t: 'anos' }];
  C.UNIT_R = [{ v: 'd', t: 'ao dia' }, { v: 'm', t: 'ao mês' }, { v: 'a', t: 'ao ano' }];
  /* converte uma taxa entre períodos: composta (equivalente) ou simples (proporcional) */
  C.convRate = function (i, from, to, simple) {
    var k = MPU[to] / MPU[from];
    return simple ? i * k : Math.pow(1 + i, k) - 1;
  };
  C.toMonths = function (n, unit) { return n * MPU[unit]; };
  C.fromMonths = function (n, unit) { return n / MPU[unit]; };
  /* valor futuro com aportes (fim de cada mês, ou início se due) — i é a taxa mensal */
  C.fv = function (cap, i, n, pmt, due) {
    pmt = pmt || 0;
    if (Math.abs(i) < 1e-12) return cap + pmt * n;
    var g = Math.pow(1 + i, n);
    return cap * g + pmt * (g - 1) / i * (due ? 1 + i : 1);
  };
  function bisect(f, lo, hi, target, incr) {
    var flo = f(lo) - target, fhi = f(hi) - target;
    if (flo * fhi > 0) return NaN;
    for (var k = 0; k < 200; k++) {
      var mid = (lo + hi) / 2, fm = f(mid) - target;
      if (Math.abs(fm) < 1e-10 * Math.max(1, Math.abs(target))) return mid;
      if ((fm < 0) === (flo < 0)) { lo = mid; flo = fm; } else { hi = mid; }
    }
    return (lo + hi) / 2;
  }
  /* q = { mode:'s'|'c', unknown:'M'|'C'|'i'|'n', cap, M, i, iu, n, nu, pmt, due }
     devolve { M, C, i (na unidade iu), n (na unidade nu), im (taxa mensal), nm (meses) , err } */
  C.solveInterest = function (q) {
    var simple = q.mode === 's', pmt = simple ? 0 : (q.pmt || 0), due = !!q.due;
    var im = isNaN(q.i) ? NaN : C.convRate(q.i / 100, q.iu, 'm', simple);
    var nm = isNaN(q.n) ? NaN : C.toMonths(q.n, q.nu);
    var cap = q.cap, M = q.M, out = { err: null };
    var F = function (c, i, n) { return simple ? c * (1 + i * n) : C.fv(c, i, n, pmt, due); };
    try {
      if (q.unknown === 'M') {
        if (isNaN(cap) || isNaN(im) || isNaN(nm)) return { err: 'Preencha capital, taxa e prazo.' };
        M = F(cap, im, nm);
      } else if (q.unknown === 'C') {
        if (isNaN(M) || isNaN(im) || isNaN(nm)) return { err: 'Preencha montante, taxa e prazo.' };
        if (simple) cap = M / (1 + im * nm);
        else { var g = Math.pow(1 + im, nm); cap = (M - (Math.abs(im) < 1e-12 ? pmt * nm : pmt * (g - 1) / im * (due ? 1 + im : 1))) / g; }
      } else if (q.unknown === 'i') {
        if (isNaN(cap) || isNaN(M) || isNaN(nm) || nm <= 0) return { err: 'Preencha capital, montante e prazo.' };
        if (simple) im = (M / cap - 1) / nm;
        else { im = bisect(function (x) { return F(cap, x, nm); }, -0.99, 10, M); if (isNaN(im)) return { err: 'Não foi possível achar uma taxa para esses valores.' }; }
      } else if (q.unknown === 'n') {
        if (isNaN(cap) || isNaN(M) || isNaN(im)) return { err: 'Preencha capital, montante e taxa.' };
        if (simple) nm = (M / cap - 1) / im;
        else if (!pmt) nm = Math.log(M / cap) / Math.log(1 + im);
        else { nm = bisect(function (x) { return F(cap, im, x); }, 0, 12000, M); }
        if (!isFinite(nm) || nm < 0) return { err: 'Com esses valores o montante não é alcançado (verifique taxa e aportes).' };
      }
    } catch (e) { return { err: 'Valores inválidos.' }; }
    if (!isFinite(M) || !isFinite(cap) || !isFinite(im) || !isFinite(nm)) return { err: 'Resultado fora do intervalo. Confira os valores.' };
    out.M = M; out.C = cap; out.im = im; out.nm = nm; out.pmt = pmt; out.simple = simple; out.due = due;
    out.i = C.convRate(im, 'm', q.iu, simple) * 100; /* em % */
    out.n = C.fromMonths(nm, q.nu);
    out.invest = cap + pmt * Math.floor(nm + 1e-9);
    out.juros = M - out.invest;
    return out;
  };
  /* tabela mês a mês */
  C.interestSchedule = function (r, maxRows) {
    var rows = [], n = Math.ceil(r.nm - 1e-9), bal = r.C, inv = r.C, lim = maxRows || 1200;
    for (var k = 1; k <= n && k <= lim; k++) {
      var t = Math.min(k, r.nm), prev = bal;
      var val = r.simple ? r.C * (1 + r.im * t) : C.fv(r.C, r.im, t, r.pmt, r.due);
      /* para o 'due' o aporte do mês entra antes dos juros; a tabela mostra o saldo acumulado */
      var contrib = (r.pmt && k <= Math.floor(r.nm + 1e-9)) ? r.pmt : 0;
      inv += contrib;
      rows.push({ k: t === r.nm && t !== k ? r.nm : k, aporte: contrib, juros: val - prev - contrib, saldo: val, investido: inv });
      bal = val;
    }
    return rows;
  };
  /* parcelamento: sistema Price e SAC (i = taxa mensal em fração) */
  C.amortize = function (pv, i, n, sys) {
    var rows = [], bal = pv, tj = 0, tp = 0, pmt, am = pv / n;
    if (sys === 'price') pmt = Math.abs(i) < 1e-12 ? pv / n : pv * i / (1 - Math.pow(1 + i, -n));
    for (var k = 1; k <= n; k++) {
      var j = bal * i, a = sys === 'price' ? pmt - j : am, p = a + j;
      bal = Math.max(0, bal - a); if (k === n && Math.abs(bal) < 0.005) bal = 0;
      rows.push({ k: k, parcela: p, juros: j, amort: a, saldo: bal }); tj += j; tp += p;
    }
    return { rows: rows, totalJuros: tj, totalPago: tp };
  };

  /* ---------------------------------------------------------------
     UNIDADES
     f = fator para a unidade-base da categoria; categorias especiais têm to/from próprios
     --------------------------------------------------------------- */
  function U(id, n, s, f) { return { id: id, n: n, s: s, f: f }; }
  var CAT = [
    { id: 'len', n: 'Comprimento', base: 'm', u: [U('m', 'metro', 'm', 1), U('km', 'quilômetro', 'km', 1000), U('cm', 'centímetro', 'cm', 0.01), U('mm', 'milímetro', 'mm', 0.001), U('um', 'micrômetro', 'µm', 1e-6), U('nm', 'nanômetro', 'nm', 1e-9),
      U('in', 'polegada', 'pol', 0.0254), U('ft', 'pé', 'ft', 0.3048), U('yd', 'jarda', 'jd', 0.9144), U('mi', 'milha', 'mi', 1609.344), U('nmi', 'milha náutica', 'mn', 1852), U('mil', 'milésimo de polegada (mil)', 'mil', 0.0000254)] },
    { id: 'area', n: 'Área', base: 'm²', u: [U('m2', 'metro quadrado', 'm²', 1), U('km2', 'quilômetro quadrado', 'km²', 1e6), U('ha', 'hectare', 'ha', 1e4), U('cm2', 'centímetro quadrado', 'cm²', 1e-4), U('mm2', 'milímetro quadrado', 'mm²', 1e-6),
      U('ft2', 'pé quadrado', 'ft²', 0.09290304), U('in2', 'polegada quadrada', 'pol²', 0.00064516), U('yd2', 'jarda quadrada', 'jd²', 0.83612736), U('ac', 'acre', 'ac', 4046.8564224), U('mi2', 'milha quadrada', 'mi²', 2589988.110336), U('alq', 'alqueire paulista', 'alq', 24200)] },
    { id: 'vol', n: 'Volume', base: 'm³', u: [U('m3', 'metro cúbico', 'm³', 1), U('l', 'litro', 'L', 0.001), U('ml', 'mililitro', 'mL', 1e-6), U('cm3', 'centímetro cúbico', 'cm³', 1e-6), U('mm3', 'milímetro cúbico', 'mm³', 1e-9),
      U('galus', 'galão americano', 'gal US', 0.003785411784), U('galuk', 'galão imperial', 'gal UK', 0.00454609), U('qt', 'quarto americano', 'qt', 0.000946352946), U('pt', 'pinta americana', 'pt', 0.000473176473),
      U('floz', 'onça fluida americana', 'fl oz', 2.95735295625e-5), U('cup', 'xícara americana', 'xíc', 0.0002365882365), U('tbsp', 'colher de sopa (15 mL)', 'cs', 1.5e-5), U('tsp', 'colher de chá (5 mL)', 'cc', 5e-6),
      U('ft3', 'pé cúbico', 'ft³', 0.028316846592), U('in3', 'polegada cúbica', 'pol³', 1.6387064e-5), U('bbl', 'barril de petróleo', 'bbl', 0.158987294928)] },
    { id: 'mass', n: 'Massa', base: 'kg', u: [U('kg', 'quilograma', 'kg', 1), U('g', 'grama', 'g', 0.001), U('mg', 'miligrama', 'mg', 1e-6), U('ug', 'micrograma', 'µg', 1e-9), U('t', 'tonelada', 't', 1000),
      U('lb', 'libra', 'lb', 0.45359237), U('oz', 'onça', 'oz', 0.028349523125), U('st', 'stone', 'st', 6.35029318), U('ct', 'quilate', 'ct', 0.0002), U('gr', 'grão', 'gr', 6.479891e-5)] },
    { id: 'temp', n: 'Temperatura', special: 'temp', base: '°C', u: [U('c', 'grau Celsius', '°C'), U('f', 'grau Fahrenheit', '°F'), U('k', 'kelvin', 'K'), U('r', 'grau Rankine', '°R')] },
    { id: 'speed', n: 'Velocidade', base: 'm/s', u: [U('ms', 'metro por segundo', 'm/s', 1), U('kmh', 'quilômetro por hora', 'km/h', 1 / 3.6), U('mph', 'milha por hora', 'mph', 0.44704), U('kn', 'nó', 'nó', 1852 / 3600),
      U('fts', 'pé por segundo', 'ft/s', 0.3048), U('cms', 'centímetro por segundo', 'cm/s', 0.01), U('mmin', 'metro por minuto', 'm/min', 1 / 60), U('mach', 'Mach (nível do mar, 15 °C)', 'Mach', 340.29)] },
    { id: 'time', n: 'Tempo', base: 's', u: [U('s', 'segundo', 's', 1), U('ms2', 'milissegundo', 'ms', 0.001), U('us', 'microssegundo', 'µs', 1e-6), U('ns', 'nanossegundo', 'ns', 1e-9), U('min', 'minuto', 'min', 60),
      U('h', 'hora', 'h', 3600), U('d', 'dia', 'dia', 86400), U('w', 'semana', 'sem', 604800), U('mo', 'mês (30 dias)', 'mês', 2592000), U('y', 'ano (365 dias)', 'ano', 31536000)] },
    { id: 'angle', n: 'Ângulo', base: '°', u: [U('deg', 'grau', '°', 1), U('rad', 'radiano', 'rad', 180 / Math.PI), U('grad', 'grado', 'gon', 0.9), U('amin', 'minuto de arco', '′', 1 / 60), U('asec', 'segundo de arco', '″', 1 / 3600), U('turn', 'volta', 'volta', 360)] },
    { id: 'press', n: 'Pressão', base: 'Pa', u: [U('pa', 'pascal', 'Pa', 1), U('kpa', 'quilopascal', 'kPa', 1000), U('mpa', 'megapascal', 'MPa', 1e6), U('bar', 'bar', 'bar', 1e5), U('mbar', 'milibar', 'mbar', 100),
      U('atm', 'atmosfera', 'atm', 101325), U('psi', 'libra por pol²', 'psi', 6894.757293168), U('kgfcm2', 'kgf por cm²', 'kgf/cm²', 98066.5), U('mmhg', 'milímetro de mercúrio', 'mmHg', 133.322387415),
      U('torr', 'torr', 'Torr', 101325 / 760), U('inhg', 'polegada de mercúrio', 'inHg', 3386.389), U('mca', 'metro de coluna d’água', 'mca', 9806.65)] },
    { id: 'energy', n: 'Energia', base: 'J', u: [U('j', 'joule', 'J', 1), U('kj', 'quilojoule', 'kJ', 1000), U('cal', 'caloria', 'cal', 4.184), U('kcal', 'quilocaloria', 'kcal', 4184), U('wh', 'watt-hora', 'Wh', 3600),
      U('kwh', 'quilowatt-hora', 'kWh', 3.6e6), U('btu', 'BTU', 'BTU', 1055.05585262), U('ev', 'elétron-volt', 'eV', 1.602176634e-19), U('ftlbf', 'pé-libra-força', 'ft·lbf', 1.3558179483314)] },
    { id: 'power', n: 'Potência', base: 'W', u: [U('w', 'watt', 'W', 1), U('kw', 'quilowatt', 'kW', 1000), U('mw', 'megawatt', 'MW', 1e6), U('cv', 'cavalo-vapor (métrico)', 'cv', 735.49875), U('hp', 'horsepower', 'hp', 745.69987158227),
      U('btuh', 'BTU por hora', 'BTU/h', 0.29307107), U('kcalh', 'kcal por hora', 'kcal/h', 1.162222), U('tr', 'tonelada de refrigeração', 'TR', 3516.8525)] },
    { id: 'force', n: 'Força', base: 'N', u: [U('n', 'newton', 'N', 1), U('kn2', 'quilonewton', 'kN', 1000), U('kgf', 'quilograma-força', 'kgf', 9.80665), U('lbf', 'libra-força', 'lbf', 4.4482216152605),
      U('ozf', 'onça-força', 'ozf', 0.27801385095), U('dyn', 'dina', 'dyn', 1e-5), U('tf', 'tonelada-força', 'tf', 9806.65)] },
    { id: 'torque', n: 'Torque', base: 'N·m', u: [U('nm2', 'newton-metro', 'N·m', 1), U('ncm', 'newton-centímetro', 'N·cm', 0.01), U('nmm', 'newton-milímetro', 'N·mm', 0.001), U('kgfm', 'kgf-metro', 'kgf·m', 9.80665),
      U('kgfcm', 'kgf-centímetro', 'kgf·cm', 0.0980665), U('lbfft', 'libra-força-pé', 'lbf·ft', 1.3558179483314), U('lbfin', 'libra-força-polegada', 'lbf·in', 0.1129848290276), U('ozfin', 'onça-força-polegada', 'ozf·in', 0.00706155181)] },
    { id: 'flow', n: 'Vazão', base: 'm³/s', u: [U('m3s', 'm³ por segundo', 'm³/s', 1), U('m3h', 'm³ por hora', 'm³/h', 1 / 3600), U('ls', 'litro por segundo', 'L/s', 0.001), U('lmin', 'litro por minuto', 'L/min', 1 / 60000),
      U('lh', 'litro por hora', 'L/h', 1 / 3.6e6), U('galmin', 'galão US por minuto', 'gpm', 6.309019640344e-5), U('cfm', 'pé cúbico por minuto', 'cfm', 4.719474432e-4)] },
    { id: 'dens', n: 'Densidade', base: 'kg/m³', u: [U('kgm3', 'kg por m³', 'kg/m³', 1), U('gcm3', 'g por cm³', 'g/cm³', 1000), U('gl', 'g por litro', 'g/L', 1), U('kgl', 'kg por litro', 'kg/L', 1000), U('lbft3', 'libra por pé³', 'lb/ft³', 16.01846337), U('lbgal', 'libra por galão US', 'lb/gal', 119.826427)] },
    { id: 'freq', n: 'Frequência', base: 'Hz', u: [U('hz', 'hertz', 'Hz', 1), U('khz', 'quilohertz', 'kHz', 1e3), U('mhz', 'megahertz', 'MHz', 1e6), U('ghz', 'gigahertz', 'GHz', 1e9), U('rpm', 'rotações por minuto', 'rpm', 1 / 60), U('rads', 'radiano por segundo', 'rad/s', 1 / (2 * Math.PI))] },
    { id: 'data', n: 'Dados', base: 'B', u: [U('bit', 'bit', 'bit', 0.125), U('b', 'byte', 'B', 1), U('kb', 'quilobyte (1000)', 'kB', 1e3), U('mb', 'megabyte (1000²)', 'MB', 1e6), U('gb', 'gigabyte (1000³)', 'GB', 1e9), U('tb', 'terabyte (1000⁴)', 'TB', 1e12),
      U('kib', 'kibibyte (1024)', 'KiB', 1024), U('mib', 'mebibyte (1024²)', 'MiB', 1048576), U('gib', 'gibibyte (1024³)', 'GiB', 1073741824), U('tib', 'tebibyte (1024⁴)', 'TiB', 1099511627776)] },
    { id: 'fuel', n: 'Consumo de combustível', special: 'fuel', base: 'km/L', u: [U('kml', 'quilômetro por litro', 'km/L'), U('l100', 'litros por 100 km', 'L/100 km'), U('mpgus', 'milhas por galão (EUA)', 'mpg US'), U('mpguk', 'milhas por galão (Reino Unido)', 'mpg UK')] },
    { id: 'volt', n: 'Tensão elétrica', base: 'V', u: [U('v', 'volt', 'V', 1), U('mv', 'milivolt', 'mV', 1e-3), U('uv', 'microvolt', 'µV', 1e-6), U('kv', 'quilovolt', 'kV', 1e3), U('mgv', 'megavolt', 'MV', 1e6)] },
    { id: 'amp', n: 'Corrente elétrica', base: 'A', u: [U('a', 'ampère', 'A', 1), U('ma', 'miliampère', 'mA', 1e-3), U('ua', 'microampère', 'µA', 1e-6), U('ka', 'quiloampère', 'kA', 1e3)] },
    { id: 'ohm', n: 'Resistência elétrica', base: 'Ω', u: [U('ohm', 'ohm', 'Ω', 1), U('mohm', 'miliohm', 'mΩ', 1e-3), U('kohm', 'quiloohm', 'kΩ', 1e3), U('mgohm', 'megaohm', 'MΩ', 1e6), U('uohm', 'microohm', 'µΩ', 1e-6)] },
    { id: 'cap', n: 'Capacitância', base: 'F', u: [U('f2', 'farad', 'F', 1), U('mf', 'milifarad', 'mF', 1e-3), U('uf', 'microfarad', 'µF', 1e-6), U('nf', 'nanofarad', 'nF', 1e-9), U('pf', 'picofarad', 'pF', 1e-12)] },
    { id: 'wire', n: 'Seção de fio (mm² e AWG)', special: 'wire', base: 'mm²', u: [U('mm2w', 'milímetro quadrado (seção)', 'mm²'), U('awg', 'AWG (bitola americana)', 'AWG'), U('dmm', 'diâmetro em mm', 'mm Ø'), U('kcmil', 'kcmil (milhares de circular mils)', 'kcmil'), U('cmil', 'circular mil', 'cmil')] },
    { id: 'cur', n: 'Moedas (cotação digitada)', special: 'cur', base: 'BRL', u: [U('BRL', 'Real', 'R$', 1), U('USD', 'Dólar americano', 'US$', null), U('EUR', 'Euro', '€', null), U('GBP', 'Libra esterlina', '£', null), U('ARS', 'Peso argentino', 'ARS', null), U('CNY', 'Yuan', 'CNY', null), U('MXN', 'Peso mexicano', 'MXN', null)] }
  ];
  C.UNITS = CAT;
  C.catById = function (id) { for (var i = 0; i < CAT.length; i++) if (CAT[i].id === id) return CAT[i]; return CAT[0]; };

  function awgToDiam(n) { return 0.127 * Math.pow(92, (36 - n) / 39); } /* mm; AWG 0000 = -3, 000 = -2, 00 = -1 */
  function diamToAwg(d) { return 36 - 39 * Math.log(d / 0.127) / Math.log(92); }
  var KRATE = 0.5067074790975; /* 1 kcmil = 0,5067 mm² */
  /* converte todas as formas especiais por uma unidade comum: base da categoria */
  function toBase(cat, uid, x, ctx) {
    var u = cat.u.filter(function (q) { return q.id === uid; })[0];
    if (!u) return NaN;
    switch (cat.special) {
      case 'temp': return uid === 'c' ? x : uid === 'f' ? (x - 32) * 5 / 9 : uid === 'k' ? x - 273.15 : (x - 491.67) * 5 / 9;
      case 'fuel':
        if (uid === 'kml') return x; if (uid === 'l100') return x === 0 ? Infinity : 100 / x;
        if (uid === 'mpgus') return x * 1.609344 / 3.785411784; return x * 1.609344 / 4.54609;
      case 'wire':
        if (uid === 'mm2w') return x;
        if (uid === 'awg') { var d = awgToDiam(x); return Math.PI / 4 * d * d; }
        if (uid === 'dmm') return Math.PI / 4 * x * x;
        if (uid === 'kcmil') return x * KRATE;
        return x * KRATE / 1000; /* cmil */
      case 'cur': { var r = uid === 'BRL' ? 1 : (ctx && ctx.rates ? ctx.rates[uid] : null); return r ? x * r : NaN; }
      default: return x * u.f;
    }
  }
  function fromBase(cat, uid, b, ctx) {
    var u = cat.u.filter(function (q) { return q.id === uid; })[0];
    if (!u) return NaN;
    switch (cat.special) {
      case 'temp': return uid === 'c' ? b : uid === 'f' ? b * 9 / 5 + 32 : uid === 'k' ? b + 273.15 : (b + 273.15) * 9 / 5;
      case 'fuel':
        if (uid === 'kml') return b; if (uid === 'l100') return b === 0 ? Infinity : 100 / b;
        if (uid === 'mpgus') return b * 3.785411784 / 1.609344; return b * 4.54609 / 1.609344;
      case 'wire':
        if (uid === 'mm2w') return b;
        if (uid === 'awg') return diamToAwg(Math.sqrt(4 * b / Math.PI));
        if (uid === 'dmm') return Math.sqrt(4 * b / Math.PI);
        if (uid === 'kcmil') return b / KRATE;
        return b / KRATE * 1000;
      case 'cur': { var r = uid === 'BRL' ? 1 : (ctx && ctx.rates ? ctx.rates[uid] : null); return r ? b / r : NaN; }
      default: return b / u.f;
    }
  }
  C.convert = function (cat, fromId, toId, x, ctx) { return fromBase(cat, toId, toBase(cat, fromId, x, ctx), ctx); };
  /* polegada fracionária (denominador até 64) para exibir ao lado de um valor em polegadas */
  C.inchFraction = function (x) {
    var neg = x < 0; x = Math.abs(x);
    var whole = fl(x), rest = x - whole, best = null;
    for (var den = 2; den <= 64; den *= 2) {
      var num = Math.round(rest * den), err = Math.abs(rest - num / den);
      if (!best || err < best.err - 1e-12) best = { num: num, den: den, err: err };
    }
    var num2 = best.num, den2 = best.den;
    if (num2 === den2) { whole++; num2 = 0; }
    while (num2 && num2 % 2 === 0) { num2 /= 2; den2 /= 2; }
    var txt = (neg ? '−' : '') + (whole ? whole : '') + (num2 ? (whole ? ' ' : '') + num2 + '/' + den2 : (whole ? '' : '0'));
    return { txt: txt, err: best.err };
  };

  G.Calc = C;
  if (typeof module !== 'undefined' && module.exports) module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
