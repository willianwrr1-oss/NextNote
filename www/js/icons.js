/* Ícones de ferramentas (desenhados à mão, em duas camadas) — a ponta usa a cor ativa da ferramenta via --tc. */
(function (G) {
  'use strict';
  var R = 'rotate(45 16 16) translate(16 16) scale(1.1) translate(-16 -16)';
  function pen(inner) { return '<g transform="' + R + '">' + inner + '</g>'; }
  var ICONS = {
    pen: pen('<rect x="14.6" y="1.5" width="2.8" height="4.5" rx="1" fill="#aab3c2" class="ol"/><rect x="12" y="5.5" width="8" height="15" rx="2.2" fill="#4c5a76" class="ol"/><rect x="13.6" y="7.5" width="1.5" height="11" rx=".75" fill="#fff" opacity=".35"/><rect x="12" y="20" width="8" height="2.6" fill="#2a3347" class="ol"/><path d="M12.2 22.6h7.6L16 30z" fill="var(--tc)" class="ol"/>'),
    fountain: pen('<rect x="12" y="2" width="8" height="12" rx="2.5" fill="#1f2a44" class="ol"/><rect x="13.6" y="3.8" width="1.5" height="8" rx=".75" fill="#fff" opacity=".3"/><rect x="11.5" y="13.5" width="9" height="2.6" rx="1" fill="#c9a24a" class="ol"/><path d="M12 16.1h8l.9 4.7L16 30l-4.9-9.2z" fill="#e3c06a" class="ol"/><path d="M16 22.4V28" stroke="#8a6a1f" stroke-width=".9" stroke-linecap="round"/><circle cx="16" cy="21" r="1.1" fill="#8a6a1f"/><path d="M14.8 26.6L16 30l1.2-3.4z" fill="var(--tc)"/>'),
    calli: pen('<rect x="12.5" y="2" width="7" height="17" rx="2.2" fill="#2c4a5a" class="ol"/><rect x="14" y="4" width="1.4" height="12" rx=".7" fill="#fff" opacity=".3"/><path d="M12.5 19h7l1.2 4.5-1.7 6.5h-6.0l-1.7-6.5z" fill="#cfd5df" class="ol"/><path d="M13.3 26.6h5.4l-.7 3.4h-4z" fill="var(--tc)"/>'),
    pencil: pen('<rect x="12" y="2.5" width="8" height="3.6" rx="1" fill="#e98fa0" class="ol"/><rect x="12" y="6.1" width="8" height="2.4" fill="#b7bfcc" class="ol"/><rect x="12" y="8.5" width="8" height="13" fill="#f2b84b" class="ol"/><rect x="13.5" y="9.5" width="1.5" height="11" fill="#fff" opacity=".35"/><path d="M12 21.5h8L16 30z" fill="#f3dcb4" class="ol"/><path d="M14.4 26.6L16 30l1.6-3.4z" fill="var(--tc)"/>'),
    brush: pen('<path d="M14.5 2h3l.9 14h-4.8z" fill="#7a5a3c" class="ol"/><rect x="12.2" y="15.5" width="7.6" height="5" rx="1.2" fill="#b9c1ce" class="ol"/><path d="M12.4 20.5h7.2c1 3.2-.2 7.6-3.6 9.5-3.4-1.9-4.6-6.3-3.6-9.5z" fill="var(--tc)" class="ol"/><path d="M14.3 22.5c-.2 2 .3 3.7 1.2 5" stroke="#fff" stroke-width=".9" stroke-linecap="round" fill="none" opacity=".45"/>'),
    marker: pen('<rect x="10.5" y="2" width="11" height="6" rx="1.8" fill="#37405a" class="ol"/><rect x="10.5" y="8" width="11" height="12" fill="#e9ecf3" class="ol"/><rect x="10.5" y="11.5" width="11" height="3" fill="var(--tc)"/><path d="M11.5 20h9l-1.4 5.5h-6.2z" fill="#9aa3b2" class="ol"/><path d="M12.7 25.5h6.6l-1 4.5h-4.6z" fill="var(--tc)" class="ol"/>'),
    eraser: '<g transform="rotate(-38 16 16)"><rect x="4" y="10" width="24" height="12" rx="3" fill="#e9ecf3" class="ol"/><path d="M4 13a3 3 0 013-3h7v12H7a3 3 0 01-3-3z" fill="#f08aa0" class="ol"/><path d="M14 10v12" class="ol"/></g><path d="M5 28.5h22" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity=".45"/>',
    lasso: '<ellipse cx="16" cy="12" rx="11" ry="7" fill="var(--accent)" fill-opacity=".16" stroke="currentColor" stroke-width="1.8" stroke-dasharray="3.2 2.6" stroke-linecap="round"/><circle cx="12" cy="20.5" r="2.4" fill="var(--bar)" stroke="currentColor" stroke-width="1.8"/><path d="M13.2 22.6c1.5 2.5 3 3.6 5.8 4.4" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/>',
    text: '<rect x="3.5" y="3.5" width="25" height="25" rx="6.5" fill="var(--accent)" fill-opacity=".14" stroke="currentColor" stroke-width="1.7"/><path d="M9.5 11V9.6h13V11M16 9.6V23M13 23h6" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    shape: '<rect x="4" y="4" width="15.5" height="15.5" rx="3.2" fill="var(--accent)" fill-opacity=".2" stroke="currentColor" stroke-width="1.8"/><circle cx="21" cy="21" r="7" fill="var(--bar)" stroke="currentColor" stroke-width="1.8"/><circle cx="21" cy="21" r="7" fill="var(--accent)" fill-opacity=".14"/>',
    hand: '<g transform="translate(4 4)" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M8 13V6.5a1.5 1.5 0 013 0V12M11 11V4.5a1.5 1.5 0 013 0V11M14 10V6.5a1.5 1.5 0 013 0V14c0 4-2.5 7-6.5 7-2.8 0-4.2-1.3-6-4l-1.8-3a1.5 1.5 0 012.4-1.7L8 14" fill="var(--accent)" fill-opacity=".12"/></g>',
    image: '<rect x="4" y="6" width="24" height="20" rx="4.2" fill="var(--accent)" fill-opacity=".14" stroke="currentColor" stroke-width="1.8"/><circle cx="21" cy="12.5" r="2.4" fill="currentColor"/><path d="M4.8 23l7-7 5 5 3.5-3.5L27.2 23" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round" stroke-linecap="round"/>'
  };
  G.ToolIcons = {
    svg: function (id, size) {
      var s = size || 32;
      return '<svg class="tic" width="' + s + '" height="' + s + '" viewBox="0 0 32 32" aria-hidden="true">' + (ICONS[id] || '') + '</svg>';
    },
    has: function (id) { return !!ICONS[id]; }
  };
  /* marca do app (ícone B: pilha de folhas), sem o fundo */
  G.BrandMark = function (size, bg) {
    bg = bg || '#534AB7';
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 108 108" aria-hidden="true"><rect x="36" y="22" width="50" height="60" rx="6" fill="#AFA9EC"/><rect x="26" y="30" width="52" height="58" rx="6" fill="#fff"/><g fill="' + bg + '"><rect x="21" y="40" width="12" height="5" rx="2.5"/><rect x="21" y="57" width="12" height="5" rx="2.5"/><rect x="21" y="74" width="12" height="5" rx="2.5"/></g><path d="M44 74V44L64 74V44" fill="none" stroke="' + bg + '" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  };
  G.BrandIcon = function (size) {
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 108 108" aria-hidden="true"><rect width="108" height="108" rx="26" fill="#534AB7"/><rect x="36" y="22" width="50" height="60" rx="6" fill="#AFA9EC"/><rect x="26" y="30" width="52" height="58" rx="6" fill="#fff"/><g fill="#534AB7"><rect x="21" y="40" width="12" height="5" rx="2.5"/><rect x="21" y="57" width="12" height="5" rx="2.5"/><rect x="21" y="74" width="12" height="5" rx="2.5"/></g><path d="M44 74V44L64 74V44" fill="none" stroke="#534AB7" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  };
})(window);
