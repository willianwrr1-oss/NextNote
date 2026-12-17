/* Lembretes e alertas da agenda: ocorrências, repetição, adiamento, som, vibração e notificações. */
(function (G) {
  'use strict';

  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  function dkey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseKey(k) { var a = k.split('-'); return new Date(+a[0], +a[1] - 1, +a[2]); }

  var REPEATS = [
    { v: 'none', t: 'Não repetir' }, { v: 'daily', t: 'Todos os dias' }, { v: 'weekdays', t: 'Dias úteis (seg–sex)' },
    { v: 'weekly', t: 'Toda semana' }, { v: 'monthly', t: 'Todo mês' }, { v: 'yearly', t: 'Todo ano' }
  ];
  var LEADS = [
    { v: 0, t: 'Na hora' }, { v: 5, t: '5 min antes' }, { v: 10, t: '10 min antes' }, { v: 15, t: '15 min antes' },
    { v: 30, t: '30 min antes' }, { v: 60, t: '1 hora antes' }, { v: 120, t: '2 horas antes' }, { v: 1440, t: '1 dia antes' }
  ];

  function occursOn(r, date) {
    var base = parseKey(r.date);
    if (date < base) return false;
    switch (r.repeat) {
      case 'daily': return true;
      case 'weekdays': return date.getDay() >= 1 && date.getDay() <= 5;
      case 'weekly': return date.getDay() === base.getDay();
      case 'monthly': return date.getDate() === base.getDate();
      case 'yearly': return date.getDate() === base.getDate() && date.getMonth() === base.getMonth();
      default: return dkey(date) === r.date;
    }
  }
  function hm(r) { var a = (r.time || '08:00').split(':'); return { h: +a[0], mi: +a[1] }; }

  function forDate(meta, key) {
    var d = parseKey(key), out = [];
    meta.reminders.forEach(function (r) {
      if (!occursOn(r, d)) return;
      var t = hm(r);
      out.push({ id: r.id, h: t.h, mi: t.mi, title: r.title, note: r.note, lead: r.lead, repeat: r.repeat, done: !!(r.doneOn && r.doneOn[key]), r: r, key: key });
    });
    out.sort(function (a, b) { return a.h * 60 + a.mi - (b.h * 60 + b.mi); });
    return out;
  }
  function setDone(r, key, v) {
    r.doneOn = r.doneOn || {};
    if (v) r.doneOn[key] = true; else delete r.doneOn[key];
  }
  function when(r, key) { var t = hm(r), d = parseKey(key); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), t.h, t.mi).getTime(); }

  /* próximas ocorrências a partir de agora (n dias) */
  function upcoming(meta, days, limit) {
    var out = [], now = Date.now(), d0 = new Date();
    for (var i = 0; i < days; i++) {
      var d = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + i), k = dkey(d);
      forDate(meta, k).forEach(function (o) { var w = when(o.r, k); if (w >= now - 60000 && !o.done) out.push({ o: o, key: k, at: w }); });
    }
    out.sort(function (a, b) { return a.at - b.at; });
    return limit ? out.slice(0, limit) : out;
  }

  /* ---------- som e vibração ---------- */
  var actx = null;
  function beep(times) {
    try {
      actx = actx || new (G.AudioContext || G.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      for (var i = 0; i < (times || 3); i++) {
        var o = actx.createOscillator(), g = actx.createGain(), t0 = actx.currentTime + i * 0.28;
        o.type = 'sine'; o.frequency.value = i % 2 ? 988 : 784;
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.28, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.24);
        o.connect(g); g.connect(actx.destination); o.start(t0); o.stop(t0 + 0.26);
      }
    } catch (e) {}
  }

  var host = null, ctxApp = null;
  var showing = [];

  function fire(occ, onchange) {
    var s = ctxApp.settings();
    var title = occ.title || 'Lembrete', hh = pad(occ.h) + ':' + pad(occ.mi);
    if (s.alertSound) beep(4);
    if (s.alertVibrate && navigator.vibrate) { try { navigator.vibrate([200, 100, 200, 100, 300]); } catch (e) {} }
    if (s.alertNotif && G.Notification && Notification.permission === 'granted' && document.hidden) {
      try { new Notification(title, { body: hh + (occ.note ? ' — ' + occ.note : ''), tag: occ.id + occ.key }); } catch (e) {}
    }
    var U = G.UI, h = U.h;
    var card = h('div', { class: 'alert-card' });
    var close = function () { card.remove(); };
    var minsTo = Math.round((when(occ.r, occ.key) - Date.now()) / 60000);
    card.appendChild(h('div', { class: 'ac-ic', html: U.icon('bell', 26) }));
    card.appendChild(h('div', { class: 'ac-tx' },
      h('b', null, title),
      h('span', null, hh + ' · ' + (minsTo > 0 ? 'em ' + minsTo + ' min' : minsTo === 0 ? 'agora' : 'há ' + (-minsTo) + ' min')),
      occ.note ? h('small', null, occ.note) : null));
    var acts = h('div', { class: 'ac-ac' });
    acts.appendChild(h('button', { class: 'btn small primary', text: 'Concluir', onclick: function () { setDone(occ.r, occ.key, true); ctxApp.fired()[occ.id + '@' + occ.key] = 1; ctxApp.save(); onchange(); close(); } }));
    acts.appendChild(h('button', { class: 'btn small', text: 'Adiar 10 min', onclick: function () { ctxApp.fired()[occ.id + '@' + occ.key] = Date.now() + 10 * 60000; ctxApp.save(); close(); } }));
    acts.appendChild(h('button', { class: 'btn small ghost', text: 'Dispensar', onclick: function () { ctxApp.fired()[occ.id + '@' + occ.key] = 1; ctxApp.save(); close(); } }));
    card.appendChild(acts);
    host.appendChild(card);
  }

  function tick(onchange) {
    var meta = ctxApp.meta(), fired = ctxApp.fired(), now = Date.now(), changed = false, d0 = new Date();
    for (var off = -1; off <= 1; off++) {
      var d = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + off), k = dkey(d);
      forDate(meta, k).forEach(function (o) {
        if (o.done) return;
        var ev = when(o.r, k), trig = ev - (o.lead || 0) * 60000, fk = o.id + '@' + k, st = fired[fk];
        if (now >= trig && now < ev + 3 * 3600000) {
          if (st === undefined || (st > 1 && now >= st)) {
            fired[fk] = 1; changed = true;
            fire(o, onchange);
          }
        }
      });
    }
    // limpa registros antigos
    Object.keys(fired).forEach(function (fk) {
      var m = /@(\d{4}-\d\d-\d\d)$/.exec(fk);
      if (m && parseKey(m[1]).getTime() < now - 20 * 86400000) { delete fired[fk]; changed = true; }
    });
    if (changed) ctxApp.save();
  }

  /* agendamento nativo (Capacitor LocalNotifications) — ativo só no app instalado */
  function hash(s) { var x = 7; for (var i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) % 2147483000; return x + 1; }
  async function syncNative() {
    var N = G.Native;
    if (!N || !N.isApp()) return false;
    try {
      var meta = ctxApp.meta(), list = [];
      upcoming(meta, 60).forEach(function (u) {
        var at = u.at - (u.o.lead || 0) * 60000;
        if (at <= Date.now() + 2000) return;
        list.push({ id: u.o.id + '@' + u.key, rid: u.o.id, key: u.key, at: at, title: u.o.title || 'Lembrete', body: pad(u.o.h) + ':' + pad(u.o.mi) + (u.o.note ? ' — ' + u.o.note : '') });
      });
      await N.syncReminders(list.slice(0, 200));
      return true;
    } catch (e) { return false; }
  }

  function init(context, onchange) {
    ctxApp = context;
    host = G.UI.h('div', { id: 'alert-host' });
    document.body.appendChild(host);
    setInterval(function () { tick(onchange); }, 15000);
    setTimeout(function () { tick(onchange); }, 1200);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(onchange); });
  }

  G.Alerts = { init: init, forDate: forDate, setDone: setDone, upcoming: upcoming, dkey: dkey, parseKey: parseKey, occursOn: occursOn, REPEATS: REPEATS, LEADS: LEADS, beep: beep, syncNative: syncNative, tick: tick, when: when };
})(window);
