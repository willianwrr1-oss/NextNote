/* Motor de texto em português do Brasil para o ditado: comandos de voz, números, siglas, vírgulas, pontuação final e maiúsculas. */
(function (G) {
  'use strict';
  var L = 'A-Za-zÀ-ÖØ-öø-ÿ';
  var NUM = { zero: 0, um: 1, uma: 1, dois: 2, duas: 2, 'três': 3, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, catorze: 14, quatorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quatrocentas: 400, quinhentos: 500, quinhentas: 500, seiscentos: 600, seiscentas: 600, setecentos: 700, setecentas: 700, oitocentos: 800, oitocentas: 800, novecentos: 900, novecentas: 900, mil: 1000, 'milhão': 1e6, milhao: 1e6, 'milhões': 1e6, milhoes: 1e6 };
  var NUMW = Object.keys(NUM).filter(function (w) { return w !== 'zero'; }).sort(function (a, b) { return b.length - a.length; }).join('|');
  var RUN = '(?:' + NUMW + ')(?:\\s+(?:e\\s+)?(?:' + NUMW + '))*';
  var UNITS = [
    ['por\\s+cento', '%', 0], ['reais|real', 'R$', 1], ['mil[ií]metros?', ' mm'], ['cent[ií]metros?', ' cm'], ['quil[oô]metros?', ' km'],
    ['metros?', ' m'], ['quilos?|quilogramas?', ' kg'], ['gramas?', ' g'], ['litros?', ' L'], ['graus?', '°']
  ];
  var UNIT_RX = '(?:\\s+(' + UNITS.map(function (u) { return u[0]; }).join('|') + ')(?![' + L + ']))?';

  function lw(s) { return s.toLowerCase(); }
  function runValue(str) {
    var words = lw(str).split(/\s+/).filter(function (w) { return w !== 'e'; });
    var total = 0, cur = 0, last = 9;
    for (var i = 0; i < words.length; i++) {
      var v = NUM[words[i]];
      if (v === undefined) return null;
      if (v >= 1e6) { total += (cur || 1) * v; cur = 0; last = 9; continue; }
      if (v === 1000) { total += (cur || 1) * 1000; cur = 0; last = 9; continue; }
      var cat = v >= 100 ? 4 : v >= 20 ? 3 : v >= 10 ? 1 : 1;
      if (v < 10 && v >= 1) cat = 1;
      if (cat >= last) return null;
      cur += v; last = cat;
    }
    return total + cur;
  }
  function fmtNum(v) { return v >= 10000 ? v.toLocaleString('pt-BR') : String(v); }
  function unitOut(u, n) {
    var k = lw(u);
    for (var i = 0; i < UNITS.length; i++) if (new RegExp('^(?:' + UNITS[i][0] + ')$', 'i').test(k)) {
      if (UNITS[i][1] === 'R$') return 'R$ ' + n;
      return n + UNITS[i][1];
    }
    return n + ' ' + u;
  }
  function numbers(t) {
    var dec = new RegExp('(^|[^' + L + '])(' + RUN + ')\\s+v[ií]rgula\\s+(' + RUN + ')' + UNIT_RX + '(?![' + L + '])', 'gi');
    t = t.replace(dec, function (m, pre, a, b, u) {
      var va = runValue(a), vb = runValue(b);
      if (va === null || vb === null || vb >= 100) return m;
      return pre + unitOut(u || '', fmtNum(va) + ',' + vb).replace(/^(.*?)(\s*)$/, '$1');
    });
    var one = new RegExp('(^|[^' + L + '\\d])(' + RUN + ')' + UNIT_RX + '(?![' + L + '])', 'gi');
    return t.replace(one, function (m, pre, run, u) {
      var v = runValue(run);
      if (v === null) return m;
      if (u) return pre + unitOut(u, fmtNum(v));
      if (v < 10) return m;
      return pre + fmtNum(v);
    });
  }

  var DICT = { ssa: 'SSA', ppm: 'PPM', pdca: 'PDCA', fmea: 'FMEA', apqp: 'APQP', ppap: 'PPAP', iatf: 'IATF', iso: 'ISO', rnc: 'RNC', ema: 'EMA', bosch: 'Bosch', ishikawa: 'Ishikawa', pareto: 'Pareto', kanban: 'Kanban', swot: 'SWOT', oee: 'OEE', 'oito d': '8D', 'cinco w dois h': '5W2H', 'cinco porquês': '5 Porquês', 'cinco porques': '5 Porquês', pdf: 'PDF', whatsapp: 'WhatsApp', google: 'Google', excel: 'Excel', 'power point': 'PowerPoint', github: 'GitHub', android: 'Android', mgsul: 'MGSUL', cnpj: 'CNPJ', cpf: 'CPF', cep: 'CEP', 'q basics': 'Q-Basics', 'catorze q basics': '14 Q-Basics' };
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function dictionary(t, extra) {
    var all = Object.assign({}, DICT, extra || {});
    Object.keys(all).sort(function (a, b) { return b.length - a.length; }).forEach(function (k) {
      if (!k) return;
      t = t.replace(new RegExp('(^|[^' + L + '0-9])(' + esc(k).replace(/\s+/g, '\\s+') + ')(?![' + L + '0-9])', 'gi'), function (m, pre) { return pre + all[k]; });
    });
    return t;
  }

  /* comandos falados: ordem importa (do mais longo ao mais curto) */
  var CMDS = [
    [/\bponto\s+e\s+v[ií]rgula\b/gi, ' ; '],
    [/\bdois\s+pontos\b/gi, ' : '],
    [/\bponto\s+de\s+interroga[cç][aã]o\b|\binterroga[cç][aã]o\b/gi, ' ? '],
    [/\bponto\s+de\s+exclama[cç][aã]o\b|\bexclama[cç][aã]o\b/gi, ' ! '],
    [/\breticências\b|\breticencias\b/gi, ' … '],
    [/\bponto\s+final\b|\bponto\s+par[aá]grafo\b/gi, ' . '],
    [/\bv[ií]rgula\b/gi, ' , '],
    [/\b(?:novo|pr[oó]ximo)\s+par[aá]grafo\b/gi, ' \u0001\u0001 '],
    [/\b(?:nova|pr[oó]xima)\s+linha\b|\bquebra\s+de\s+linha\b/gi, ' \u0001 '],
    [/\babr(?:e|ir)\s+aspas\b/gi, ' “ '], [/\bfech(?:a|ar)\s+aspas\b/gi, ' ” '],
    [/\babr(?:e|ir)\s+par[eê]nteses\b/gi, ' ( '], [/\bfech(?:a|ar)\s+par[eê]nteses\b/gi, ' ) '],
    [/\btravess[aã]o\b/gi, ' — '], [/\bh[ií]fen\b/gi, ' - '],
    [/\barroba\b/gi, '@'],
    [/\b(?:novo\s+)?(?:t[oó]pico|marcador|item\s+da\s+lista)\b/gi, ' \u0001• ']
  ];
  var NOT_BEFORE_PONTO = /^(um|o|este|esse|aquele|de|do|no|neste|nesse|deste|desse|[uú]ltimo|primeiro|segundo|terceiro|outro|mesmo|cada|qualquer|seu|meu|nosso|qual|que|a|ao|um)$/i;
  function commands(t) {
    CMDS.forEach(function (c) { t = t.replace(c[0], c[1]); });
    t = t.replace(new RegExp('(^|\\s)(' + '[' + L + ']+)\\s+ponto\\s*$', 'i'), function (m, sp, prev) { return NOT_BEFORE_PONTO.test(prev) ? m : sp + prev + ' . '; });
    t = t.replace(/\u0001\s+\u0001•/g, '\u0001•');
    return t;
  }

  var INTERR = /^(quem|qual|quais|quando|onde|aonde|como|quanto|quantos|quanta|quantas|por que|por qu[eê]|o que|que horas|ser[aá] que|voc[eê] pode|voc[eê]s podem|voc[eê] sabe|voc[eê] tem|pode|podem|poderia|poderiam|podemos|devo|devemos|existe|existem|tem como|alguém sabe|alguem sabe|é possível|e possivel|vamos|d[aá] para|d[aá] pra)\b/i;
  var EXCL = /^(parab[eé]ns|cuidado|aten[cç][aã]o|socorro|nossa|puxa|que (?:bom|[oó]timo|legal|pena|bonito|incr[ií]vel|maravilh\w+)|feliz|bom trabalho|[oó]timo)\b/i;
  var INTRO = /^(ent[aã]o|portanto|al[eé]m disso|ainda assim|por fim|enfim|ali[aá]s|finalmente|primeiramente|em primeiro lugar|em segundo lugar|em terceiro lugar|em seguida|por exemplo|ou seja|por outro lado|de qualquer forma|de fato|na verdade|por isso|ol[aá]|bom dia|boa tarde|boa noite|aten[cç][aã]o)\s+(?=[A-Za-zÀ-ÿ0-9])/i;
  function commas(t) {
    t = t.replace(new RegExp('([^\\s,;:.!?])\\s+(mas|por[eé]m|contudo|todavia|entretanto|no entanto|pois)(?![' + L + '])', 'gi'), '$1, $2');
    t = t.replace(new RegExp('([^\\s,;:.!?])\\s+(ou seja|por exemplo|ou melhor)(?![' + L + '])\\s*', 'gi'), '$1, $2, ');
    t = t.replace(INTRO, function (m) { return m.replace(/\s+$/, '') + ', '; });
    return t;
  }

  function tidy(t) {
    t = t.replace(/[ \t]+/g, ' ');
    t = t.replace(/\s+([,;:!?…)”%.])/g, '$1');
    t = t.replace(/([(“])\s+/g, '$1');
    t = t.replace(/([,;])(?=[A-Za-zÀ-ÿ“(])/g, '$1 ');
    t = t.replace(/([.!?…])(?=[A-ZÀ-Þ“(])/g, '$1 ');
    t = t.replace(/([^\d]):(?=[A-Za-zÀ-ÿ])/g, '$1: ');
    t = t.replace(/\.{2,}/g, '…').replace(/([.,;:!?])\1+/g, '$1');
    t = t.replace(/,\s*([.!?…])/g, '$1').replace(/\.\s*,/g, '.');
    t = t.replace(/[ \t]*\n[ \t]*/g, '\n');
    return t.replace(/^\s+/, '');
  }
  function capitalize(t) {
    return t.replace(new RegExp('(^|[.!?…]\\s+|\\n|[“(]\\s*)([a-zà-ÿ])', 'g'), function (m, pre, ch) { return pre + ch.toUpperCase(); });
  }

  /* formata um trecho reconhecido (um "resultado final" do reconhecedor) */
  function segment(raw, o) {
    o = o || {};
    var t = String(raw || '').trim();
    if (!t) return '';
    t = dictionary(t, o.words);
    t = numbers(t);
    t = commands(t);
    if (o.auto !== false) {
      t = commas(t);
      var plain = t.replace(/[\u0001\s]+$/g, '');
      if (plain.indexOf('•') >= 0) t = plain + '\u0001';
      else if (!/[.!?…:;)”]$/.test(plain)) {
        var words = plain.split(/\s+/).length;
        if (!/,$/.test(plain)) plain += INTERR.test(plain) ? '?' : (words <= 4 && EXCL.test(plain) ? '!' : '.');
        t = plain + t.slice(plain.length);
      }
    }
    return t;
  }
  /* junta ao texto já existente e deixa tudo arrumado */
  function append(base, seg) {
    if (!seg) return base;
    var sep = !base || /[\n\u0001]$/.test(base) || /^[,.;:!?…)”]/.test(seg.trim()) ? '' : ' ';
    var all = (base + sep + seg).replace(/\u0001/g, '\n');
    return capitalize(tidy(all)).replace(/\n[ \t]+/g, '\n').replace(/\n\n•/g, '\n•');
  }
  /* comandos de edição falados; devolve o novo texto ou null */
  function edit(raw, base) {
    var t = lw(String(raw || '').trim()).replace(/[.!?,]+$/, '');
    if (/^(apagar|apague|exclua|excluir)\s+(a\s+)?[uú]ltima\s+frase$/.test(t) || /^apagar\s+isso$/.test(t)) {
      var s = base.replace(/\s+$/, '').replace(/[.!?…]+$/, '');
      var i = Math.max(s.lastIndexOf('. '), s.lastIndexOf('? '), s.lastIndexOf('! '), s.lastIndexOf('\n'));
      return i < 0 ? '' : s.slice(0, i + 1) + (s[i] === '\n' ? '' : ' ');
    }
    if (/^(apagar|apague|exclua|excluir)\s+(a\s+)?[uú]ltima\s+palavra$/.test(t)) return base.replace(/\s+$/, '').replace(/\s*\S+$/, '') + ' ';
    return null;
  }
  G.PtBR = { segment: segment, append: append, edit: edit, numbers: numbers, tidy: tidy, capitalize: capitalize, DICT: DICT, dictionary: dictionary };
})(window);
