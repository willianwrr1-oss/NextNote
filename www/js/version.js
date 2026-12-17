/* Identidade e histórico do app. A etapa "stamp" do GitHub Actions grava js/stamp.js com versão, build e data. */
(function (G) {
  'use strict';
  var stamp = G.APP_STAMP || {};
  G.APP_INFO = {
    name: 'NextNote',
    id: 'com.willian.nextnote',
    version: stamp.version || '1.0.0',
    build: stamp.build || 0,
    buildDate: stamp.buildDate || null,
    commit: stamp.commit || null,
    repo: stamp.repo || null,
    dev: { nome: 'Willian', contato: 'willian.wrr1@gmail.com' },
    notes: [
      { v: '1.0.0', itens: [
        'Cadernos com várias páginas, 14 modelos e espaçamento de linhas ajustável',
        'Canetas, pincel, lápis, marca-texto, borracha, laço, texto e formas',
        'Rejeição de palma da mão e botão lateral da S Pen',
        'Fotos pela câmera com recorte, filtros e posicionamento exato na página',
        'Agenda por dia e horário com alertas no sistema',
        'Exportação em PDF com opções profissionais',
        'Backup automático em pasta escolhida, por horário ou a cada X horas',
        'Widgets de tela inicial: agenda, próximos, calendário, cadernos e nota rápida'
      ] }
    ]
  };
})(window);
