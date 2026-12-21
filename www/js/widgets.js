/* Dados para os widgets e para os alertas nativos; ações recebidas dos widgets e das notificações. */
(function (G) {
  'use strict';
  var N = G.Native, Al = G.Alerts, pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var timer = null;

  function snapshot() {
    var M = G.App.meta(), now = new Date(), items = [], marks = {};
    for (var i = -62; i <= 250; i++) {
      var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i), k = Al.dkey(d), list = Al.forDate(M, k);
      var day = M.days[k], has = !!(day && (day.has || day.touched));
      if (list.length || has) marks[k] = { n: list.length, w: has ? 1 : 0 };
      if (i >= -1 && i <= 65) list.forEach(function (o) { items.push({ id: o.id, date: k, time: pad(o.h) + ':' + pad(o.mi), title: o.title || 'Lembrete', note: o.note || '', done: !!o.done, rep: o.repeat || 'none' }); });
    }
    var nbs = M.notebooks.slice().sort(function (a, b) { return (b.mod || 0) - (a.mod || 0); }).slice(0, 16).map(function (n) { return { id: n.id, name: n.name, color: n.color, mod: n.mod || 0, pages: n.pages.length }; });
    return { at: Date.now(), today: Al.dkey(now), items: items, marks: marks, notebooks: nbs };
  }
  async function push() {
    if (!N.isApp()) return;
    try { await N.syncWidgets(JSON.stringify(snapshot())); } catch (e) {}
    try { await Al.syncNative(); } catch (e) {}
  }
  function schedule() { clearTimeout(timer); timer = setTimeout(push, 1500); }

  /* ações vindas do sistema */
  function quickNote() {
    var M = G.App.meta(), nb = M.notebooks.filter(function (n) { return n.quick; })[0], S = G.App.S(), pg;
    if (!nb) {
      var ps = G.App.paperSize(S.paper, S.orient);
      pg = G.Store.newPage({ w: ps.w, h: ps.h, bg: S.pageBg, tpl: G.App.tplDefaults(S.tpl) });
      G.Store.savePage(pg, true);
      nb = { id: G.Store.uid(), name: 'Notas rápidas', color: '#534AB7', created: Date.now(), mod: Date.now(), pages: [pg.id], paper: S.paper, orient: S.orient, bg: S.pageBg, tpl: S.tpl, tplo: G.App.tplDefaults(S.tpl), quick: true };
      M.notebooks.push(nb);
    } else {
      var d = nb.tplo || G.App.tplDefaults(nb.tpl), ps2 = G.App.paperSize(nb.paper, nb.orient);
      pg = G.Store.newPage({ w: ps2.w, h: ps2.h, bg: nb.bg, tpl: JSON.parse(JSON.stringify(d)) });
      G.Store.savePage(pg, true); nb.pages.push(pg.id); nb.last = nb.pages.length - 1;
    }
    nb.mod = Date.now(); G.App.save();
    return G.App.openNotebook(nb.id);
  }
  function handleLaunch(a) {
    if (!a || !a.open) return;
    G.__skipSplash = true; var sp = document.getElementById('splash'); if (sp) sp.remove();
    var App = G.App;
    if (a.open === 'day' && a.key) App.openDay(a.key);
    else if (a.open === 'new') quickNote();
    else if (a.open === 'nb' && a.id) App.openNotebook(a.id);
    else if (a.open === 'agenda') { App.showHome('ag'); }
    else if (a.open === 'home') { App.showHome('nb'); }
    else if (a.open === 'rem') { App.showHome('ag'); App.reminderModal(null, a.key || Al.dkey(new Date()), function () { App.refreshHome(); }); }
  }
  async function applyPending() {
    if (!N.isApp()) return;
    var p = await N.takePending().catch(function () { return null; });
    if (!p) return;
    var M = G.App.meta(), changed = false;
    (p.actions || []).forEach(function (a) {
      if (a.t === 'done') { var r = M.reminders.filter(function (x) { return x.id === a.rid; })[0]; if (r) { Al.setDone(r, a.key, true); changed = true; } }
    });
    if (changed) { G.App.save(); G.App.refreshHome(); schedule(); }
    if (p.launch) handleLaunch(p.launch);
  }
  function init() {
    G.Store.onChange(schedule);
    if (!N.isApp()) return;
    N.onLaunch(function (a) { handleLaunch(a); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) applyPending(); });
    applyPending(); schedule();
  }
  G.Widgets = { init: init, push: push, snapshot: snapshot, quickNote: quickNote, handleLaunch: handleLaunch };
})(window);
