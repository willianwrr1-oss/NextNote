/* Utilidades de interface: criação de elementos, ícones, janelas (modais), avisos. */
(function (G) {
  'use strict';

  function h(tag, attrs) {
    var e = document.createElement(tag), i, a;
    if (attrs) for (a in attrs) {
      var v = attrs[a];
      if (v == null || v === false) continue;
      if (a === 'class') e.className = v;
      else if (a === 'style' && typeof v === 'object') { for (var sk in v) { if (sk.indexOf('--') === 0) e.style.setProperty(sk, v[sk]); else e.style[sk] = v[sk]; } }
      else if (a === 'html') e.innerHTML = v;
      else if (a === 'text') e.textContent = v;
      else if (a.slice(0, 2) === 'on' && typeof v === 'function') e.addEventListener(a.slice(2), v);
      else if (v === true) e.setAttribute(a, '');
      else e.setAttribute(a, v);
    }
    for (i = 2; i < arguments.length; i++) add(e, arguments[i]);
    return e;
  }
  function add(e, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) c.forEach(function (x) { add(e, x); });
    else if (typeof c === 'string' || typeof c === 'number') e.appendChild(document.createTextNode(String(c)));
    else e.appendChild(c);
  }

  var P = {
    back: 'M15 5l-7 7 7 7',
    fwd: 'M9 5l7 7-7 7',
    undo: 'M9 7L4 12l5 5M4 12h10a6 6 0 010 12',
    redo: 'M15 7l5 5-5 5M20 12H10a6 6 0 000 12',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
    pages: 'M7 4h10a1 1 0 011 1v14a1 1 0 01-1 1H7a1 1 0 01-1-1V5a1 1 0 011-1zM9 8h6M9 12h6M9 16h4',
    export: 'M12 3v12M7 8l5-5 5 5M5 14v6h14v-6',
    gear: 'M12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zM19.4 13a7.6 7.6 0 000-2l2-1.5-2-3.5-2.3.9a7.6 7.6 0 00-1.7-1L15 3h-4l-.4 2.9a7.6 7.6 0 00-1.7 1l-2.3-.9-2 3.5 2 1.5a7.6 7.6 0 000 2l-2 1.5 2 3.5 2.3-.9a7.6 7.6 0 001.7 1L11 21h4l.4-2.9a7.6 7.6 0 001.7-1l2.3.9 2-3.5z',
    bell: 'M6 16V11a6 6 0 0112 0v5l2 2H4zM10 20a2 2 0 004 0',
    pen: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
    fountain: 'M12 3l5 8-5 9-5-9zM12 10v4M12 8a1 1 0 100 .01',
    calli: 'M5 19l3-1L19 7l-2-2L6 16zM4 21h8M15 5l4 4',
    pencil: 'M4 20l1.2-4.2L16.5 4.5a1.8 1.8 0 012.5 0l.5.5a1.8 1.8 0 010 2.5L8.2 18.8zM14 7l3 3M5.2 15.8l3 3',
    brush: 'M19 4c-5 2-9 6-10 11 0 2.2-1.8 3.5-4 3.5 3.5 3 10 1.5 10-4 0-3 1.5-6.5 4-10.5z',
    marker: 'M8 14l7-8 4 3.5-7 8zM8 14l-2 5 5-1.5M4 21h6',
    eraser: 'M4 15l8-8 7 7-5 5H9zM9 20h11M8 11l7 7',
    lasso: 'M12 4c4.5 0 8 1.8 8 4.5S16.5 13 12 13 4 11.2 4 8.5 7.5 4 12 4zM9 12.5c-1.5 3 0 6 3.5 7.5',
    text: 'M5 6V4h14v2M12 4v16M9 20h6',
    convert: 'M3 16c2-5 3-5 4 0s2 5 3 0 M14 6h7 M17.5 6v10',
    shape: 'M4 4h8v8H4zM17 12a4 4 0 100 8 4 4 0 000-8z',
    hand: 'M8 13V6.5a1.5 1.5 0 013 0V12M11 11V4.5a1.5 1.5 0 013 0V11M14 10V6.5a1.5 1.5 0 013 0V14c0 4-2.5 7-6.5 7-2.8 0-4.2-1.3-6-4l-1.8-3a1.5 1.5 0 012.4-1.7L8 14',
    image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9.5h.01',
    trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v6M14 11v6',
    copy: 'M9 9h10v11H9zM5 15V4h10',
    more: 'M5 12h.01M12 12h.01M19 12h.01',
    check: 'M5 12.5l4.5 4.5L19 7',
    mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z M6 11a6 6 0 0 0 12 0 M12 17v4 M9 21h6',
    close: 'M6 6l12 12M18 6L6 18',
    calendar: 'M5 6h14v14H5zM5 10h14M9 4v4M15 4v4',
    notebook: 'M6 3h12a1 1 0 011 1v16a1 1 0 01-1 1H6zM6 3v18M10 8h6M10 12h6',
    layout: 'M4 4h16v16H4zM4 9h16M9 9v11',
    front: 'M12 19V6M6 11l6-6 6 6M5 21h14',
    totop: 'M12 19V6M6 11l6-6 6 6M5 21h14',
    tobottom: 'M12 5v13M6 13l6 6 6-6M5 3h14',
    sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5',
    line: 'M5 19L19 5',
    arrow: 'M5 19L19 5M10 5h9v9',
    dline: 'M5 19l2-2M10 14l2-2M15 9l2-2M19 5l0 0',
    rect: 'M5 6h14v12H5z',
    ell: 'M12 5c4.5 0 8 3 8 7s-3.5 7-8 7-8-3-8-7 3.5-7 8-7z',
    tri: 'M12 5l8 14H4z',
    search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5',
    download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
    star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
    clock: 'M12 4a8 8 0 100 16 8 8 0 000-16zM12 8v4l3 2',
    crop: 'M7 3v14h14M3 7h14v14',
    move: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3',
    tools: 'M6 3h12v18H6zM8.5 6.5h7v3h-7zM9 13h.01M12 13h.01M15 13h.01M9 17h.01M12 17h.01M15 17h.01',
    eye: 'M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z',
    drag: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01'
  };
  function icon(n, size, sw) {
    var s = size || 22;
    return '<svg class="ic" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (sw || 1.8) + '" stroke-linecap="round" stroke-linejoin="round"><path d="' + (P[n] || '') + '"/></svg>';
  }
  function ibtn(n, title, onclick, cls) {
    return h('button', { class: 'ibtn ' + (cls || ''), title: title, 'aria-label': title, html: icon(n), onclick: onclick });
  }

  /* ---------- avisos ---------- */
  var toastBox = null;
  function toast(msg, ms, kind) {
    if (!toastBox) { toastBox = h('div', { id: 'toasts' }); document.body.appendChild(toastBox); }
    var t = h('div', { class: 'toast ' + (kind || '') }, msg);
    toastBox.appendChild(t);
    setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 300); }, ms || 2600);
  }

  /* ---------- janelas ---------- */
  function modal(title, body, opts) {
    opts = opts || {};
    var back = h('div', { class: 'modal-back' });
    var box = h('div', { class: 'modal ' + (opts.cls || '') });
    var head = h('div', { class: 'modal-head' }, h('h2', null, title));
    var close = function () { back.remove(); if (opts.onclose) opts.onclose(); };
    head.appendChild(h('button', { class: 'ibtn', html: icon('close'), 'aria-label': 'Fechar', onclick: close }));
    box.appendChild(head);
    var content = h('div', { class: 'modal-body' }, body);
    box.appendChild(content);
    var foot = null;
    if (opts.buttons) {
      foot = h('div', { class: 'modal-foot' });
      opts.buttons.forEach(function (b) {
        foot.appendChild(h('button', {
          class: 'btn ' + (b.cls || ''), text: b.text,
          onclick: function () { var r = b.onclick ? b.onclick(close) : null; if (!b.keep && r !== false) close(); }
        }));
      });
      box.appendChild(foot);
    }
    back.appendChild(box);
    back.addEventListener('pointerdown', function (e) { if (e.target === back && !opts.sticky) close(); });
    document.body.appendChild(back);
    return { close: close, el: box, body: content, foot: foot };
  }
  function confirmBox(title, msg, okText, onok, danger) {
    return modal(title, h('p', { class: 'msg' }, msg), {
      cls: 'small',
      buttons: [{ text: 'Cancelar', cls: 'ghost' }, { text: okText || 'OK', cls: danger ? 'danger' : 'primary', onclick: function () { onok(); } }]
    });
  }
  function promptBox(title, label, value, okText, onok, extra) {
    var inp = h('input', { type: 'text', class: 'inp', value: value || '', placeholder: label });
    var m = modal(title, [h('label', { class: 'lbl' }, label), inp, extra || null], {
      cls: 'small',
      buttons: [{ text: 'Cancelar', cls: 'ghost' }, { text: okText || 'OK', cls: 'primary', onclick: function () { var v = inp.value.trim(); if (!v) return false; onok(v); } }]
    });
    setTimeout(function () { inp.focus(); inp.select(); }, 50);
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var v = inp.value.trim(); if (v) { onok(v); m.close(); } } });
    return m;
  }

  /* menu suspenso simples ancorado em um elemento */
  function menu(anchor, items) {
    closeMenus();
    var m = h('div', { class: 'ctx-menu' });
    items.forEach(function (it) {
      if (it === '-') { m.appendChild(h('div', { class: 'sep' })); return; }
      if (it.head) { m.appendChild(h('div', { class: 'mhead', text: it.head })); return; }
      m.appendChild(h('button', {
        class: 'mi ' + (it.danger ? 'danger' : ''), html: (it.icon ? icon(it.icon, 18) : '') + '<span>' + it.text + '</span>',
        onclick: function () { closeMenus(); it.onclick(); }
      }));
    });
    document.body.appendChild(m);
    var r = anchor.getBoundingClientRect();
    var mw = m.offsetWidth, mh = m.offsetHeight;
    var x = Math.min(r.left, innerWidth - mw - 8), y = r.bottom + 4;
    if (y + mh > innerHeight - 8) y = Math.max(8, r.top - mh - 4);
    m.style.left = Math.max(8, x) + 'px'; m.style.top = y + 'px';
    setTimeout(function () {
      var off = function (e) { if (!m.contains(e.target)) { closeMenus(); document.removeEventListener('pointerdown', off, true); } };
      document.addEventListener('pointerdown', off, true);
    }, 0);
    return m;
  }
  function closeMenus() { document.querySelectorAll('.ctx-menu').forEach(function (n) { n.remove(); }); }

  function seg(options, value, onchange) { // controle segmentado
    var wrap = h('div', { class: 'seg' });
    options.forEach(function (o) {
      var b = h('button', { class: 'segb' + (o.v === value ? ' on' : ''), type: 'button', html: (o.icon ? icon(o.icon, 18) : '') + (o.t ? '<span>' + o.t + '</span>' : ''), title: o.title || o.t || '', onclick: function () {
        wrap.querySelectorAll('.segb').forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); onchange(o.v);
      } });
      wrap.appendChild(b);
    });
    return wrap;
  }
  function switchRow(label, value, onchange, hint) {
    var cb = h('input', { type: 'checkbox' });
    cb.checked = !!value;
    cb.addEventListener('change', function () { onchange(cb.checked); });
    return h('label', { class: 'row sw' }, h('span', { class: 'rl' }, label, hint ? h('small', null, hint) : null), h('span', { class: 'switch' }, cb, h('i')));
  }
  /* unit (ex.: 'px'): troca o valor por um campo numérico editável, sincronizado com o controle deslizante */
  function slider(label, min, max, step, value, onchange, fmt, unit) {
    var inp = h('input', { type: 'range', min: min, max: max, step: step, value: value });
    var dec = (String(step).split('.')[1] || '').length;
    function clamp(v) { v = Math.max(min, Math.min(max, v)); v = Math.round(v / step) * step; return parseFloat(v.toFixed(Math.max(dec, 0))); }
    if (!unit) {
      var out = h('output', null, fmt ? fmt(value) : value);
      inp.addEventListener('input', function () { var v = parseFloat(inp.value); out.textContent = fmt ? fmt(v) : v; onchange(v); });
      var r0 = h('div', { class: 'row sl' }, h('span', { class: 'rl' }, label), inp, out);
      r0.setValue = function (v) { inp.value = v; out.textContent = fmt ? fmt(v) : v; };
      return r0;
    }
    var num = h('input', { type: 'text', inputmode: 'decimal', class: 'numin', value: String(value).replace('.', ','), title: 'Digite um valor entre ' + String(min).replace('.', ',') + ' e ' + String(max).replace('.', ',') + ' ' + unit, 'aria-label': label + ' em ' + unit });
    var box = h('div', { class: 'numbox' }, num, h('span', { class: 'unit', text: unit }));
    function show(v) { num.value = String(v).replace('.', ','); }
    function parse() { var t = num.value.replace(',', '.').replace(/[^0-9.\-]/g, ''); var v = parseFloat(t); return isNaN(v) ? null : v; }
    inp.addEventListener('input', function () { var v = parseFloat(inp.value); show(v); box.classList.remove('bad'); onchange(v); });
    /* enquanto digita: atualiza se o valor já é válido; ao sair ou dar Enter: ajusta aos limites */
    num.addEventListener('input', function () {
      var v = parse();
      if (v === null || v < min || v > max) { box.classList.toggle('bad', v !== null); return; }
      box.classList.remove('bad'); v = clamp(v); inp.value = v; onchange(v);
    });
    function commit() { var v = parse(); if (v === null) { show(parseFloat(inp.value)); box.classList.remove('bad'); return; } v = clamp(v); inp.value = v; show(v); box.classList.remove('bad'); onchange(v); }
    num.addEventListener('change', commit); num.addEventListener('blur', commit);
    num.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); commit(); num.blur(); } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); var v = clamp((parse() === null ? parseFloat(inp.value) : parse()) + (e.key === 'ArrowUp' ? step : -step)); inp.value = v; show(v); onchange(v); } });
    num.addEventListener('focus', function () { setTimeout(function () { num.select(); }, 0); });
    var row = h('div', { class: 'row sl sl-num' }, h('span', { class: 'rl' }, label), inp, box);
    row.setValue = function (v) { inp.value = v; show(v); box.classList.remove('bad'); };
    return row;
  }

  G.UI = { h: h, icon: icon, ibtn: ibtn, toast: toast, modal: modal, confirm: confirmBox, prompt: promptBox, menu: menu, closeMenus: closeMenus, seg: seg, switchRow: switchRow, slider: slider };
})(window);
