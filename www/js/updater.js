/* Atualizações: consulta a última Release do GitHub, mostra o selo no menu e deixa a pessoa decidir.
   A verificação roda ao abrir o app e em horário programado enquanto ele estiver aberto. */
(function (G) {
  'use strict';
  var U = G.UI, h = U.h, I = U.icon;
  var Upd = G.Upd = {};
  var DEF = { repo: 'willianwrr1-oss/NextNote', freq: 'daily', time: '08:00', last: 0, found: null, skip: '' };
  var busy = false, msg = '', mainEl = null, timer = null;

  function cfg() { var S = G.App.S(); if (!S.upd) S.upd = {}; for (var k in DEF) if (S.upd[k] === undefined) S.upd[k] = DEF[k]; return S.upd; }
  function save() { G.App.save(); }
  function curBuild() { return (G.APP_INFO && G.APP_INFO.build) || 0; }
  function fmtDT(t) { try { return new Date(t).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }); } catch (e) { return ''; } }
  function fmtSize(b) { return b > 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.round(b / 1024) + ' KB'; }

  /* a Release tem tag "v1.7.0-29123456" (versão-versionCode) */
  Upd.parse = function (rel) {
    if (!rel || !rel.tag_name) return null;
    var m = /^v?([\d.]+)-(\d+)$/.exec(rel.tag_name), code = m ? +m[2] : 0, apk = null;
    (rel.assets || []).forEach(function (a) { if (/\.apk$/i.test(a.name)) apk = a; });
    var body = String(rel.body || '').replace(/^NextNote[^\n]*\n?/i, '').replace(/versionCode:\s*\d+/i, '').replace(/Compilado em[^\n]*/i, '').replace(/\n{3,}/g, '\n\n').trim();
    return { tag: rel.tag_name, version: m ? m[1] : rel.name, code: code, date: rel.published_at ? Date.parse(rel.published_at) : 0, notes: body, size: apk ? apk.size : 0, url: apk ? apk.browser_download_url : (rel.html_url || ''), page: rel.html_url || '' };
  };
  Upd.hasNew = function () { var c = cfg(); return !!(c.found && c.found.code > curBuild()); };
  Upd.pending = function () { var c = cfg(); return Upd.hasNew() && c.skip !== c.found.tag; };

  Upd.check = function (manual) {
    if (busy) return Promise.resolve();
    var c = cfg(); busy = true; msg = ''; paintIf();
    return fetch('https://api.github.com/repos/' + DEF.repo + '/releases/latest', { headers: { Accept: 'application/vnd.github+json' } })
      .then(function (r) { if (r.status === 404) throw new Error('Nenhuma versão publicada em ' + DEF.repo + ' (ou o repositório é privado).'); if (!r.ok) throw new Error('GitHub respondeu ' + r.status); return r.json(); })
      .then(function (rel) {
        var f = Upd.parse(rel); c.last = Date.now(); c.found = f; save();
        msg = f && f.code > curBuild() ? '' : 'Você está na versão mais recente.';
        if (manual === 'quiet') msg = '';
      })
      .catch(function (e) { if (manual !== 'quiet') msg = 'Não foi possível verificar: ' + (e && e.message ? e.message : 'sem conexão') + '.'; })
      .then(function () { busy = false; Upd.badge(); paintIf(); });
  };
  /* fim do horário programado? */
  function due() {
    var c = cfg(); if (c.freq === 'manual') return false;
    if (c.freq === 'open') return !c.last || Date.now() - c.last > 10 * 60000;
    var t = (c.time || '08:00').split(':'), now = new Date(), slot = new Date(now.getFullYear(), now.getMonth(), now.getDate(), +t[0] || 0, +t[1] || 0).getTime();
    if (c.freq === 'weekly') { var back = 7 * 86400000; while (slot > Date.now()) slot -= 86400000; return Date.now() - c.last > back && c.last < slot; }
    if (slot > Date.now()) slot -= 86400000;
    return c.last < slot;
  }
  Upd.tick = function () { if (navigator.onLine !== false && due()) Upd.check('quiet'); };
  Upd.init = function () {
    /* apaga o APK baixado na atualização anterior (já instalado ou descartado) */
    try { G.Native.cleanupUpdate(); } catch (e) {}
    Upd.badge(); setTimeout(Upd.tick, 2500);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) Upd.tick(); });
    if (timer) clearInterval(timer); timer = setInterval(Upd.tick, 15 * 60000);
  };

  /* selo no menu: círculo verde com "!" amarelo e pulso */
  Upd.badge = function () {
    var b = document.querySelector('.rbtn[data-t="upd"]'); if (!b) return;
    var old = b.querySelector('.upd-badge'); if (old) old.remove();
    if (Upd.pending()) b.appendChild(h('i', { class: 'upd-badge', 'aria-label': 'Atualização disponível', text: '!' }));
  };

  var failed = false;
  var dl = null; /* progresso do download: {pct, txt} */
  function install(f) {
    var N = G.Native;
    if (!(N.isApp && N.isApp() && N.installUpdate)) return N.openUrl(f.url);
    if (dl) return;
    dl = { txt: 'Preparando…' }; paintIf();
    var sub = N.updateOn(function (p) {
      var pct = p.total > 0 ? Math.round(p.done / p.total * 100) : 0;
      dl = { pct: pct, txt: 'Baixando… ' + (p.total > 0 ? pct + '%' : fmtSize(p.done)) }; paintIf();
    });
    function end() { dl = null; try { if (sub && sub.then) sub.then(function (h) { h.remove(); }); else if (sub && sub.remove) sub.remove(); } catch (e) {} paintIf(); }
    N.installUpdate(f.url).then(function (r) {
      end();
      if (r && r.status === 'need_permission') msg = 'Ative "Permitir desta fonte" para o NextNote na tela que abriu, volte e toque em Atualizar agora de novo.';
      else msg = 'Download concluído. Confirme a instalação na tela do Android.';
      paintIf();
    }).catch(function (e) {
      end(); failed = true;
      msg = 'Não foi possível baixar dentro do app: ' + (e && e.message ? e.message : 'erro desconhecido') + '. ' +
        (/not implemented|unimplemented|not available|não implementado/i.test(String(e && e.message)) ? 'Esta versão instalada ainda não tem o download interno; instale a 1.7.4 ou mais nova uma vez pelo APK e as próximas atualizações serão dentro do app.' : '');
      paintIf();
    });
  }
  function paintIf() { if (mainEl && document.body.contains(mainEl) && mainEl.querySelector('.upd-page')) Upd.render(mainEl); }

  Upd.render = function (main) {
    mainEl = main; main.innerHTML = '';
    var c = cfg(), f = c.found, isNew = Upd.hasNew(), AI = G.APP_INFO;
    var head = h('header', { class: 'home-head' }, h('div', null, h('h1', null, 'Update'), h('p', null, 'Buscar e instalar novas versões do ' + AI.name)));
    var cur = h('div', { class: 'upd-card' },
      h('div', { class: 'upd-row' }, h('span', null, 'Versão instalada'), h('b', null, AI.version + (AI.build ? ' (build ' + AI.build + ')' : ''))),
      h('div', { class: 'upd-row' }, h('span', null, 'Última verificação'), h('b', null, c.last ? fmtDT(c.last) : 'ainda não verificou')),
      h('div', { class: 'upd-actions' }, h('button', { class: 'btn primary', disabled: busy, html: I('download', 18) + ' ' + (busy ? 'Verificando…' : 'Verificar agora'), onclick: function () { Upd.check(true); } }),
        (G.Capacitor ? null : h('button', { class: 'btn', text: 'Simular nova versão', onclick: simulate }))),
      msg ? h('p', { class: 'upd-msg' }, msg) : null);
    var box = null;
    if (isNew) {
      var pend = c.skip !== f.tag;
      box = h('div', { class: 'upd-card upd-new' },
        h('div', { class: 'upd-title' }, h('i', { class: 'upd-badge static', text: '!' }), h('div', null, h('h3', null, 'Nova versão ' + f.version), h('p', { class: 'muted' }, (f.date ? 'Publicada em ' + fmtDT(f.date) : '') + (f.size ? ' · ' + fmtSize(f.size) : '')))),
        f.notes ? h('div', { class: 'upd-notes' }, f.notes) : null,
        h('p', { class: 'muted', style: 'font-size:12px' }, 'O download acontece aqui no app e depois o Android pede a confirmação da instalação. Seus cadernos e ajustes são mantidos, pois a atualização entra por cima da versão atual. Na primeira vez ele pede para permitir instalar atualizações do NextNote.'),
        h('div', { class: 'upd-actions' },
          dl ? h('div', { class: 'upd-prog' }, h('div', { class: 'upd-bar' }, h('i', { style: 'width:' + (dl.pct || 3) + '%' })), h('span', null, dl.txt)) : h('button', { class: 'btn primary', text: 'Atualizar agora', onclick: function () { install(f); } }),
          (failed && !dl ? h('button', { class: 'btn', text: 'Baixar pelo navegador', onclick: function () { G.Native.openUrl(f.url); } }) : null),
          h('button', { class: 'btn', text: 'Agora não', onclick: function () { U.toast('Sem pressa: o selo continua no menu.'); } }),
          pend ? h('button', { class: 'btn ghost', text: 'Ignorar esta versão', onclick: function () { c.skip = f.tag; save(); Upd.badge(); Upd.render(main); } }) : h('button', { class: 'btn ghost', text: 'Voltar a avisar', onclick: function () { c.skip = ''; save(); Upd.badge(); Upd.render(main); } })));
    }
    var fr = h('select', { class: 'inp' }, [['manual', 'Só quando eu pedir'], ['open', 'Sempre que abrir o app'], ['daily', 'Uma vez por dia'], ['weekly', 'Uma vez por semana']].map(function (o) { return h('option', { value: o[0], text: o[1] }); }));
    fr.value = c.freq;
    var tm = h('input', { class: 'inp', type: 'time', value: c.time });
    function showTm() { tm.parentNode.style.display = (fr.value === 'daily' || fr.value === 'weekly') ? '' : 'none'; }
    fr.addEventListener('change', function () { c.freq = fr.value; save(); showTm(); });
    tm.addEventListener('change', function () { c.time = tm.value || '08:00'; save(); });
    var opt = h('div', { class: 'upd-card' }, h('h4', null, 'Busca automática'),
      h('label', { class: 'row' }, h('span', { class: 'rl' }, 'Quando buscar'), fr),
      h('label', { class: 'row' }, h('span', { class: 'rl' }, 'Horário'), tm),
      h('p', { class: 'muted', style: 'font-size:12px' }, 'A busca programada acontece com o app aberto (ou ao voltar para ele). Encontrando novidade, só aparece o selo no menu: nada é instalado sem você decidir.'));
    main.appendChild(h('div', { class: 'upd-page' }, head, cur, box, opt));
    showTm();
  };
  function simulate() {
    var c = cfg(); c.found = { tag: 'v9.9.9-' + (curBuild() + 1), version: '9.9.9 (simulada)', code: curBuild() + 1, date: Date.now(), notes: 'Esta é uma versão simulada só para você ver o layout da tela.', size: 31457280, url: '', page: '' };
    c.skip = ''; c.last = Date.now(); save(); Upd.badge(); paintIf();
  }
})(window);
