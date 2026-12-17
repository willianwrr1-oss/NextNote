/* Ditado por voz em português: reconhecimento (Android nativo ou navegador) + motor de texto PtBR. */
(function (G) {
  'use strict';
  var U = G.UI, h = U.h, I = U.icon, PT = G.PtBR;

  /* ---------- reconhecedores ---------- */
  function webRec() {
    var SR = G.SpeechRecognition || G.webkitSpeechRecognition;
    if (!SR) return null;
    var r = null, on = false, cb = null;
    function spin() {
      r = new SR(); r.lang = 'pt-BR'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 1;
      r.onresult = function (e) {
        var interim = '';
        for (var i = e.resultIndex; i < e.results.length; i++) {
          var res = e.results[i];
          if (res.isFinal) cb.final(res[0].transcript); else interim += res[0].transcript;
        }
        cb.partial(interim);
      };
      r.onerror = function (e) {
        if (e.error === 'no-speech' || e.error === 'aborted') return;
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { on = false; cb.error('Permita o uso do microfone para ditar.'); cb.state(false); return; }
        cb.error('Falha no reconhecimento de voz (' + e.error + ').');
      };
      r.onend = function () { cb.partial(''); if (on) { try { spin(); r.start(); } catch (x) { on = false; cb.state(false); } } else cb.state(false); };
    }
    return {
      name: 'navegador',
      start: function (c) { cb = c; on = true; spin(); try { r.start(); cb.state(true); } catch (e) { on = false; cb.error('Não foi possível iniciar o microfone.'); } },
      stop: function () { on = false; try { r.stop(); } catch (e) {} }
    };
  }
  function nativeRec() {
    var N = G.Native, cb = null, subs = [];
    return {
      name: 'Android',
      start: function (c) {
        cb = c;
        subs.forEach(function (s) { try { s.remove(); } catch (e) {} }); subs = [];
        subs.push(N.speechOn('speechPartial', function (d) { cb.partial(d.text || ''); }));
        subs.push(N.speechOn('speechFinal', function (d) { cb.partial(''); cb.final(d.text || ''); }));
        subs.push(N.speechOn('speechState', function (d) { cb.state(!!d.on); }));
        subs.push(N.speechOn('speechError', function (d) { cb.error(d.message || 'Falha no reconhecimento de voz.'); }));
        N.speechStart('pt-BR').catch(function (e) { cb.error(e.message || 'Não foi possível iniciar o microfone.'); cb.state(false); });
      },
      stop: function () { N.speechStop().catch(function () {}); }
    };
  }
  function recognizer() { return G.Native && G.Native.isApp() ? nativeRec() : webRec(); }

  /* ---------- siglas e palavras próprias ---------- */
  function wordsModal() {
    var S = G.App.S(), list = Object.assign({}, S.dictWords || {});
    var box = h('div', { class: 'dict-words' });
    function paint() {
      box.innerHTML = '';
      Object.keys(list).forEach(function (k) {
        box.appendChild(h('div', { class: 'row' }, h('span', { class: 'rl' }, k + '  →  ' + list[k]), U.ibtn('trash', 'Remover', function () { delete list[k]; paint(); })));
      });
      if (!Object.keys(list).length) box.appendChild(h('p', { class: 'muted' }, 'Nenhuma palavra própria ainda. Siglas comuns da qualidade (PPM, PDCA, FMEA, RNC, 8D, 5W2H…) já vêm prontas.'));
    }
    var a = h('input', { class: 'inp', placeholder: 'Como você fala (ex.: ema)' }), b = h('input', { class: 'inp', placeholder: 'Como deve ficar escrito (ex.: EMA)' });
    var add = h('button', { class: 'btn', text: 'Adicionar', onclick: function () {
      var k = a.value.trim().toLowerCase(), v = b.value.trim(); if (!k || !v) return;
      list[k] = v; a.value = ''; b.value = ''; paint();
    } });
    paint();
    U.modal('Siglas e palavras próprias', h('div', null, h('p', { class: 'msg' }, 'Ensine ao ditado como escrever nomes, siglas e termos técnicos.'), box, h('div', { class: 'dict-add' }, a, b, add)), {
      buttons: [{ text: 'Cancelar', cls: 'ghost' }, { text: 'Salvar', cls: 'primary', onclick: function () { S.dictWords = list; G.App.save(); } }]
    });
  }

  /* ---------- painel ---------- */
  var openNow = false;
  function open(eng) {
    if (openNow) return; openNow = true;
    var rec = recognizer(), S = G.App.S(), listening = false, mod;
    var ta = h('textarea', { class: 'dict-ta', placeholder: 'Toque no microfone e comece a falar. O texto aparece aqui, já com pontuação.', spellcheck: 'true', lang: 'pt-BR' });
    var live = h('div', { class: 'dict-live' });
    var status = h('div', { class: 'dict-status' });
    var micBtn = h('button', { class: 'dict-mic', html: I('mic', 34), 'aria-label': 'Ouvir' });
    var auto = h('label', { class: 'dict-sw' }, h('input', { type: 'checkbox' }), h('span', null, 'Pontuar sozinho (vírgulas, ponto final, interrogação)'));
    auto.firstChild.checked = S.dictAuto !== false;
    auto.firstChild.addEventListener('change', function () { S.dictAuto = auto.firstChild.checked; G.App.save(); });

    function setState(on) {
      listening = on; micBtn.classList.toggle('on', on);
      status.textContent = !rec ? 'Este navegador não tem reconhecimento de voz. No app instalado ele funciona.' : on ? 'Ouvindo em português… fale normalmente' : 'Pausado. Toque no microfone para continuar';
      status.classList.toggle('live', on);
    }
    function onFinal(raw) {
      raw = (raw || '').trim(); if (!raw) return;
      var ed = PT.edit(raw, ta.value);
      if (ed !== null) { ta.value = ed; return; }
      var seg = PT.segment(raw, { auto: auto.firstChild.checked, words: S.dictWords });
      ta.value = PT.append(ta.value, seg);
      ta.scrollTop = ta.scrollHeight;
    }
    function start() { if (!rec) return; rec.start({ partial: function (t) { live.textContent = t; }, final: onFinal, state: setState, error: function (m) { U.toast(m, 3500); } }); }
    function stop() { if (rec) rec.stop(); setState(false); live.textContent = ''; }
    micBtn.addEventListener('click', function () { listening ? stop() : start(); });

    var hint = h('details', { class: 'dict-help' }, h('summary', null, 'Comandos que você pode falar'),
      h('ul', null, [
        '“vírgula”, “ponto final”, “dois pontos”, “ponto e vírgula”', '“ponto de interrogação”, “ponto de exclamação”, “reticências”',
        '“nova linha”, “novo parágrafo”, “tópico” (cria um marcador)', '“abre aspas” / “fecha aspas”, “abre parênteses” / “fecha parênteses”',
        '“apagar última frase”, “apagar última palavra”', 'Números: “vinte e cinco por cento” vira 25%; “dez vírgula cinco milímetros” vira 10,5 mm'
      ].map(function (t) { return h('li', null, t); })));

    var insertB = h('button', { class: 'btn primary', html: I('check', 18) + ' Inserir na página', onclick: function () {
      var t = ta.value.trim(); if (!t) { U.toast('Ainda não há texto'); return; }
      var r = eng.insertText(t);
      U.toast(r === 'edit' ? 'Texto acrescentado na caixa aberta' : r === 'append' ? 'Texto acrescentado à caixa selecionada' : 'Texto colocado na página');
      ta.value = ''; live.textContent = '';
    } });
    var body = h('div', { class: 'dict' }, h('div', { class: 'dict-top' }, micBtn, status), ta, live, auto, hint,
      h('div', { class: 'dict-tools' },
        h('button', { class: 'btn', text: 'Limpar', onclick: function () { ta.value = ''; live.textContent = ''; } }),
        h('button', { class: 'btn', text: 'Copiar', onclick: function () { try { navigator.clipboard.writeText(ta.value); U.toast('Copiado'); } catch (e) { ta.select(); document.execCommand('copy'); } } }),
        h('button', { class: 'btn', text: 'Siglas e palavras…', onclick: wordsModal })));
    mod = U.modal('Ditar por voz', body, { cls: 'dict-modal', sticky: true, onclose: function () { stop(); openNow = false; },
      buttons: [{ text: 'Fechar', cls: 'ghost' }, { text: 'Inserir na página', cls: 'primary', keep: true, onclick: function () { insertB.click(); return false; } }] });
    setState(false);
    if (rec) setTimeout(start, 250);
  }
  G.Dictation = { open: open };
})(window);
