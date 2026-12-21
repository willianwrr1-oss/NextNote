/* Armazenamento local: IndexedDB (com reserva em localStorage e memória). Tudo funciona offline. */
(function (G) {
  'use strict';

  var DB = 'anotacoes-pro', ST = 'kv';
  var backend = 'memory', idb = null, mem = {};
  var meta = null, pages = new Map();
  var timers = {}, listeners = [];
  function changed() { listeners.forEach(function (f) { try { f(); } catch (e) {} }); }

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function openIDB() {
    return new Promise(function (res, rej) {
      if (!G.indexedDB) return rej(new Error('sem idb'));
      var rq;
      try { rq = G.indexedDB.open(DB, 1); } catch (e) { return rej(e); }
      rq.onupgradeneeded = function () { rq.result.createObjectStore(ST); };
      rq.onsuccess = function () { res(rq.result); };
      rq.onerror = function () { rej(rq.error); };
      rq.onblocked = function () { rej(new Error('bloqueado')); };
    });
  }
  function kvGet(k) {
    if (backend === 'idb') return new Promise(function (res, rej) {
      var rq = idb.transaction(ST).objectStore(ST).get(k);
      rq.onsuccess = function () { res(rq.result); }; rq.onerror = function () { rej(rq.error); };
    });
    if (backend === 'ls') { try { var v = G.localStorage.getItem('ap:' + k); return Promise.resolve(v ? JSON.parse(v) : undefined); } catch (e) { return Promise.resolve(undefined); } }
    return Promise.resolve(mem[k]);
  }
  function kvSet(k, v) {
    if (backend === 'idb') return new Promise(function (res, rej) {
      var tx = idb.transaction(ST, 'readwrite'); tx.objectStore(ST).put(v, k);
      tx.oncomplete = function () { res(); }; tx.onerror = function () { rej(tx.error); };
    });
    if (backend === 'ls') { try { G.localStorage.setItem('ap:' + k, JSON.stringify(v)); } catch (e) { backend = 'memory'; mem[k] = v; } return Promise.resolve(); }
    mem[k] = v; return Promise.resolve();
  }
  function kvDel(k) {
    if (backend === 'idb') return new Promise(function (res, rej) {
      var tx = idb.transaction(ST, 'readwrite'); tx.objectStore(ST).delete(k);
      tx.oncomplete = function () { res(); }; tx.onerror = function () { rej(tx.error); };
    });
    if (backend === 'ls') { try { G.localStorage.removeItem('ap:' + k); } catch (e) {} return Promise.resolve(); }
    delete mem[k]; return Promise.resolve();
  }
  function kvKeys() {
    if (backend === 'idb') return new Promise(function (res, rej) {
      var rq = idb.transaction(ST).objectStore(ST).getAllKeys();
      rq.onsuccess = function () { res(rq.result); }; rq.onerror = function () { rej(rq.error); };
    });
    if (backend === 'ls') { var out = []; try { for (var i = 0; i < G.localStorage.length; i++) { var k = G.localStorage.key(i); if (k.indexOf('ap:') === 0) out.push(k.slice(3)); } } catch (e) {} return Promise.resolve(out); }
    return Promise.resolve(Object.keys(mem));
  }

  var DEFAULTS = {
    theme: 'auto',
    palm: 'pen', gestures: true, barrel: 'eraser',
    stab: 0.3, pressure: 1, straighten: true, palmSize: 34,
    toolbar: 'auto', splash: true, bk: null, dev: null,
    tpl: 'lines', paper: 'A4', orient: 'portrait', pageBg: '#ffffff',
    agLayout: 'ag-hora', agH0: 7, agH1: 20, agStep: 60,
    alertLead: 10, alertSound: true, alertVibrate: true, alertNotif: true,
    author: ''
  };

  function newMeta() {
    return { v: 1, notebooks: [], days: {}, reminders: [], settings: Object.assign({}, DEFAULTS), fired: {}, tools: null };
  }

  async function init() {
    try { idb = await openIDB(); backend = 'idb'; }
    catch (e) { try { G.localStorage.setItem('ap:t', '1'); G.localStorage.removeItem('ap:t'); backend = 'ls'; } catch (e2) { backend = 'memory'; } }
    var m = await kvGet('meta');
    meta = m || newMeta();
    meta.settings = Object.assign({}, DEFAULTS, meta.settings || {});
    meta.days = meta.days || {}; meta.reminders = meta.reminders || []; meta.fired = meta.fired || {};
    return backend;
  }

  var pending = {};
  function later(key, fn, ms) {
    clearTimeout(timers[key]); pending[key] = fn;
    timers[key] = setTimeout(function () { delete pending[key]; fn(); }, ms);
  }

  function saveMeta(now) {
    changed();
    if (now) return kvSet('meta', JSON.parse(JSON.stringify(meta)));
    later('meta', function () { kvSet('meta', JSON.parse(JSON.stringify(meta))).catch(function () {}); }, 400);
  }

  function newPage(opts) {
    opts = opts || {};
    var p = { id: uid(), w: opts.w || 794, h: opts.h || 1123, bg: opts.bg || '#ffffff', tpl: opts.tpl || { id: 'blank' }, objs: [], title: opts.title || '', created: Date.now(), mod: Date.now() };
    return p;
  }
  /* caderno novo em rascunho: as páginas ficam só na memória até o usuário tocar em Salvar */
  var draft = null;
  function beginDraft(nb) { draft = { nb: nb, ids: new Set() }; }
  function draftInfo() { return draft; }
  async function commitDraft() {
    if (!draft) return;
    var d = draft; draft = null;
    var nb = d.nb;
    if (nb.quickDraft) { /* nota rápida: entra no caderno "Notas rápidas" (cria se não existir) */
      var q = meta.notebooks.filter(function (n) { return n.quick; })[0];
      delete nb.quickDraft;
      if (q) { nb.pages.forEach(function (id) { if (q.pages.indexOf(id) < 0) q.pages.push(id); }); q.last = q.pages.length - 1; q.mod = Date.now(); nb = q; }
      else { nb.quick = true; nb.name = 'Notas rápidas'; meta.notebooks.push(nb); }
    } else meta.notebooks.push(nb);
    for (var id of d.ids) { var p = pages.get(id); if (p) await kvSet('p:' + id, JSON.parse(JSON.stringify(p))); }
    await saveMeta(true);
    return nb;
  }
  function discardDraft() {
    if (!draft) return;
    draft.ids.forEach(function (id) { pages.delete(id); clearTimeout(timers['p:' + id]); delete pending['p:' + id]; });
    draft = null;
  }
  function savePage(p, now) {
    changed();
    pages.set(p.id, p);
    if (draft) { draft.ids.add(p.id); return Promise.resolve(); }
    var go = function () { return kvSet('p:' + p.id, JSON.parse(JSON.stringify(p))).catch(function () {}); };
    if (now) return go();
    later('p:' + p.id, go, 700);
  }
  async function loadPage(id) {
    if (pages.has(id)) return pages.get(id);
    var p = await kvGet('p:' + id);
    if (!p) return null;
    pages.set(id, p); return p;
  }
  function dropPage(id) { pages.delete(id); clearTimeout(timers['p:' + id]); return kvDel('p:' + id); }
  function flush() {
    var fns = Object.keys(pending).map(function (k) { clearTimeout(timers[k]); var f = pending[k]; delete pending[k]; return f; });
    return Promise.all(fns.map(function (f) { return f(); }));
  }

  /* anexos (comprovantes): imagens guardadas à parte, fora do meta */
  function putBlob(id, dataUrl) { return kvSet('b:' + id, dataUrl); }
  function getBlob(id) { return kvGet('b:' + id); }
  function delBlob(id) { return kvDel('b:' + id); }
  function blobIds() {
    var ids = [], e = meta && meta.exp && meta.exp.items || [];
    e.forEach(function (x) { if (x.rec) ids.push(x.rec); });
    return ids;
  }
  async function exportAll() {
    var out = { app: 'anotacoes-pro', v: 1, at: new Date().toISOString(), meta: meta, pages: {}, blobs: {} };
    for (var bid of blobIds()) { var bv = await getBlob(bid); if (bv) out.blobs[bid] = bv; }
    var ids = new Set();
    meta.notebooks.forEach(function (n) { n.pages.forEach(function (i) { ids.add(i); }); });
    Object.keys(meta.days).forEach(function (k) { meta.days[k].pages.forEach(function (i) { ids.add(i); }); });
    for (var id of ids) { var p = await loadPage(id); if (p) out.pages[id] = p; }
    return JSON.stringify(out);
  }
  async function importAll(text) {
    var d = JSON.parse(text);
    if (!d || d.app !== 'anotacoes-pro') throw new Error('Arquivo de backup inválido');
    meta = d.meta; meta.settings = Object.assign({}, DEFAULTS, meta.settings || {});
    pages.clear();
    var ks = await kvKeys();
    for (var k of ks) if (String(k).indexOf('p:') === 0) await kvDel(k);
    for (var id in d.pages) { pages.set(id, d.pages[id]); await kvSet('p:' + id, d.pages[id]); }
    for (var bk in (d.blobs || {})) await kvSet('b:' + bk, d.blobs[bk]);
    await saveMeta(true);
  }
  async function wipe() {
    var ks = await kvKeys();
    for (var k of ks) await kvDel(k);
    pages.clear(); meta = newMeta();
    await saveMeta(true);
  }

  G.Store = {
    init: init, meta: function () { return meta; }, saveMeta: saveMeta,
    newPage: newPage, savePage: savePage, loadPage: loadPage, dropPage: dropPage,
    putBlob: putBlob, getBlob: getBlob, delBlob: delBlob,
    exportAll: exportAll, importAll: importAll, wipe: wipe, flush: flush,
    onChange: function (f) { listeners.push(f); },
    beginDraft: beginDraft, draftInfo: draftInfo, commitDraft: commitDraft, discardDraft: discardDraft,
    _pages: function () { return pages; },
    uid: uid, DEFAULTS: DEFAULTS, backend: function () { return backend; }
  };
})(window);
