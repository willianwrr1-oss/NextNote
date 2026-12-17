/* Backup automático: configuração, cópia dos dados para o lado nativo e execução manual. */
(function (G) {
  'use strict';
  var N = G.Native, pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var D = { on: false, folderName: '', mode: 'interval', hours: 6, time: '22:00', keep: 10, last: 0, lastMsg: '' };
  var timer = null, busy = false;
  function cfg() { var S = G.App.S(); S.bk = Object.assign({}, D, S.bk || {}); return S.bk; }
  function stamp(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '_' + pad(d.getHours()) + '-' + pad(d.getMinutes()); }

  /* próximo horário previsto */
  function nextAt(c) {
    var now = Date.now();
    if (c.mode === 'daily') {
      var a = c.time.split(':'), t = new Date(); t.setHours(+a[0], +a[1], 0, 0);
      if (t.getTime() <= now) t.setDate(t.getDate() + 1);
      return t.getTime();
    }
    return (c.last || now) + c.hours * 3600000;
  }
  function overdue(c, last) {
    var now = Date.now();
    if (!last) return true;
    if (c.mode === 'daily') {
      var a = c.time.split(':'), t = new Date(); t.setHours(+a[0], +a[1], 0, 0);
      if (t.getTime() > now) t.setDate(t.getDate() - 1);
      return t.getTime() > last;
    }
    return now - last > c.hours * 3600000 * 1.25;
  }

  async function pushNow() {
    await G.Store.flush();
    var txt = await G.Store.exportAll();
    await N.pushMirror(txt);
    return txt.length;
  }
  function schedulePush() {
    var c = cfg(); if (!c.on || !N.isApp()) return;
    clearTimeout(timer); timer = setTimeout(function () { pushNow().catch(function () {}); }, 20000);
  }
  async function apply() {
    var c = cfg();
    if (!N.isApp()) return;
    await N.backupConfigure({ enabled: c.on, mode: c.mode, hours: c.hours, time: c.time, keep: c.keep });
    if (c.on) await pushNow();
  }
  async function pickFolder() {
    var r = await N.backupPickFolder();
    if (r && r.uri) { var c = cfg(); c.folderName = r.name || 'Pasta escolhida'; c.useDefault = false; G.App.save(); }
    return r;
  }
  async function useDefault() {
    await N.call('backupUseDefault'); var c = cfg(); c.folderName = ''; G.App.save();
  }
  async function runNow() {
    var c = cfg(), r;
    if (busy) return { ok: false, msg: 'Já existe um backup em andamento' };
    busy = true;
    try {
      if (N.isApp()) {
        await pushNow();
        r = await N.backupRun();
        c.last = r.at || Date.now(); c.lastMsg = r.msg || (r.ok ? 'Backup concluído' : 'Falhou');
      } else {
        var txt = await G.Store.exportAll();
        var res = await G.Files.save('NextNote-backup-' + stamp() + '.json', txt, 'application/json');
        r = { ok: res.how !== 'cancel', msg: res.how === 'cancel' ? 'Cancelado' : 'Arquivo gerado' };
        if (r.ok) { c.last = Date.now(); c.lastMsg = r.msg; }
      }
      G.App.save();
    } catch (e) { r = { ok: false, msg: e.message || 'Falhou' }; c.lastMsg = r.msg; }
    busy = false;
    return r;
  }
  async function catchUp() {
    var c = cfg(); if (!c.on || !N.isApp()) return;
    try {
      var st = await N.backupStatus();
      if (st.lastAt) { c.last = st.lastAt; c.lastMsg = st.lastMsg || c.lastMsg; }
      if (overdue(c, st.lastAt || 0)) await runNow();
    } catch (e) {}
  }
  function init() {
    G.Store.onChange(schedulePush);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { if (cfg().on && N.isApp()) pushNow().catch(function () {}); } else catchUp();
    });
    setTimeout(catchUp, 4000);
    var c = cfg(); if (c.on && N.isApp()) N.backupConfigure({ enabled: true, mode: c.mode, hours: c.hours, time: c.time, keep: c.keep }).catch(function () {});
  }
  G.Backup = { cfg: cfg, apply: apply, runNow: runNow, pickFolder: pickFolder, useDefault: useDefault, nextAt: nextAt, init: init, stamp: stamp };
})(window);
