/* Ponte com o Android (plugin NotesNative). No navegador tudo vira "sem recurso nativo" e o app segue funcionando. */
(function (G) {
  'use strict';
  var CH = 256 * 1024;
  function plug() { var C = G.Capacitor; return C && C.Plugins && C.Plugins.NotesNative || null; }
  function isApp() { try { return !!(G.Capacitor && G.Capacitor.isNativePlatform && G.Capacitor.isNativePlatform() && plug()); } catch (e) { return false; } }
  async function call(name, args) {
    var P = plug(); if (!P || !P[name]) throw new Error('Recurso disponível só no app instalado');
    return P[name](args || {});
  }
  function toB64(bytes) {
    var s = '', K = 0x8000;
    for (var i = 0; i < bytes.length; i += K) s += String.fromCharCode.apply(null, bytes.subarray(i, i + K));
    return btoa(s);
  }
  var N = {
    isApp: isApp,
    call: call,
    info: function () { return isApp() ? call('getInfo') : Promise.resolve(null); },

    /* cópia dos dados (texto JSON) para o lado nativo, usada pelo backup agendado com o app fechado */
    pushMirror: async function (text) {
      await call('mirrorBegin');
      for (var i = 0; i < text.length; i += CH) await call('mirrorAppend', { data: text.slice(i, i + CH) });
      return call('mirrorEnd');
    },
    backupStatus: function () { return call('backupStatus'); },
    backupPickFolder: function () { return call('backupPickFolder'); },
    backupConfigure: function (cfg) { return call('backupConfigure', cfg); },
    backupRun: function () { return call('backupRun'); },

    /* arquivo para o armazenamento do aparelho (Documentos/NextNote) e compartilhamento */
    saveFile: async function (name, bytes, mime, share) {
      await call('exportBegin', { name: name, mime: mime });
      var step = 300000; // múltiplo de 3 bytes: cada pedaço vira base64 sem sobras
      for (var i = 0; i < bytes.length; i += step) await call('exportAppend', { data: toB64(bytes.subarray(i, i + step)) });
      return call('exportEnd', { share: !!share });
    },

    syncReminders: function (items) { return isApp() ? call('remindersSync', { items: items }) : Promise.resolve(null); },
    syncWidgets: function (json) { return isApp() ? call('widgetsSync', { json: json }) : Promise.resolve(null); },
    pinWidget: function (kind) { return call('pinWidget', { kind: kind }); },
    notifPermission: function () { return call('notifPermission'); },
    takePending: function () { return isApp() ? call('takePending') : Promise.resolve(null); },
    setBars: function (bg, darkIcons) { return isApp() ? call('setBars', { bg: bg, darkIcons: !!darkIcons }).catch(function () {}) : Promise.resolve(); },
    /* atualização: baixa o APK da Release dentro do app e abre o instalador do Android */
    installUpdate: function (url) { return call('updateInstall', { url: url }); },
    cleanupUpdate: function () { return isApp() ? call('updateCleanup').catch(function () {}) : Promise.resolve(); },
    updateOn: function (fn) { var P = plug(); return P && P.addListener ? P.addListener('updProgress', fn) : null; },
    openUrl: function (url) { if (isApp()) return call('openUrl', { url: url }); G.open(url, '_blank'); return Promise.resolve(); },
    /* reconhecimento de voz do Android */
    speechStart: function (lang) { return call('speechStart', { lang: lang || 'pt-BR' }); },
    speechStop: function () { return call('speechStop'); },
    speechOn: function (ev, fn) { var P = plug(); return P && P.addListener ? P.addListener(ev, fn) : null; },
    /* reconhecimento de escrita à mão (ML Kit Digital Ink) */
    inkRecognize: function (lines, lang) { return call('inkRecognize', { lines: lines, lang: lang || 'pt-BR' }); },
    onLaunch: function (fn) { var P = plug(); if (P && P.addListener) P.addListener('launch', fn); }
  };
  G.Native = N;
})(window);
