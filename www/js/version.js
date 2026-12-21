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
      { v: '1.7.9', itens: [
        'Widget Nota rápida: a nota nova abre como rascunho e só é guardada (no caderno Notas rápidas) ao tocar em Salvar; sair sem salvar descarta, com aviso quando já há escrita'
      ] },
      { v: '1.7.8', itens: [
        'Update: o APK baixado dentro do app é apagado automaticamente na próxima vez que o app abre (depois de instalar ou de descartar a instalação)'
      ] },
      { v: '1.7.7', itens: [
        'Cada modelo do seletor de caderno ganhou o botão de olho: abre um exemplo preenchido (conteúdo em português do Brasil, voltado à qualidade industrial), só para visualização',
        'O exemplo respeita o tamanho do papel, a orientação e a cor de página escolhidos'
      ] },
      { v: '1.7.6', itens: [
        'Novo caderno sempre abre com a página em branco selecionada, sem lembrar o modelo do caderno anterior',
        'Widgets: tela de ajustes completa, com pré-visualização ao vivo, estilos prontos, tema e cores livres, cantos, borda, tamanhos de texto e título, espaçamentos e opções de conteúdo para cada tipo de widget',
        'Widgets: opção de aplicar a aparência a todos os widgets de uma vez e botão para restaurar o padrão'
      ] },
      { v: '1.7.5', itens: [
        'Update: se o download interno falhar, o app mostra o motivo em vez de abrir o navegador sozinho; o navegador fica num botão à parte'
      ] },
      { v: '1.7.4', itens: [
        'Update: o APK agora é baixado dentro do app, com barra de progresso, e o instalador do Android abre direto; só falta confirmar a instalação',
        'O número da versão (tela Update, Sobre e nome das Releases) passa a seguir este histórico, em vez de ficar sempre em 1.0.0'
      ] },
      { v: '1.7.0', itens: [
        'Nova aba Update no menu: busca versões novas no GitHub (manual, ao abrir ou em horário programado), mostra o selo verde com pulso e deixa você decidir entre atualizar, adiar ou ignorar a versão',
        '19 modelos novos: FMEA de processo, carta X-R, folha de verificação + Pareto, A3, SIPOC, passagem de turno, Gantt, 1:1 com ações, canvas de projeto, linha do tempo, pautado em 2 colunas, fichamento, gráfico X-Y, hexagonal, 3 vistas, planner do dia, hábitos, orçamento e lista de compras',
        'Cronograma Gantt inteligente (⋯ → Inserir): as barras se reposicionam sozinhas quando datas, durações ou tarefas anteriores mudam; dias úteis, linha de hoje, marcos, avanço e caminho crítico',
        'Carta de controle X̄-R ou I-MR (⋯ → Inserir): cole as medições e os limites, pontos fora de controle, sequência de 7 e Cp/Cpk são calculados automaticamente',
        'Tabelas inteligentes (⋯ → Inserir tabela → Tipo): FMEA com RPN = S×O×D colorido, Pareto com ordenação, % acumulado e gráfico, Orçamento com diferença e total'
      ] },
      { v: '1.6.0', itens: [
        'Configurações do caderno (menu ⋯): modelo de página, margem, espaçamento e cores salvos no caderno; valem para todas as páginas ou só para as novas, sem mexer nas anotações',
        'Espessura e tamanho das ferramentas (caneta, marca-texto, borracha, formas, texto) com campo numérico editável em px, sincronizado com o controle deslizante'
      ] },
      { v: '1.5.0', itens: [
        'Tabelas editáveis: toque na célula para digitar, adicionar ou excluir linhas e colunas, cole do Excel, linha de total e exportação em CSV',
        'Fluxogramas: caixas (processo, decisão, início/fim, dados, documento) com setas que acompanham ao mover; criar fluxo a partir de uma lista',
        'Converter escrita em texto mais preciso: linhas separadas pelo centro dos traços, linha anterior como contexto, escolha entre as alternativas do reconhecedor pelo seu vocabulário e siglas (ssa vira SSA)',
        'Corrigido: Converter escrita em texto falhava no aparelho com "Missing required properties: preContext"',
        'Menu ⋯ do editor agrupado (Inserir, Página, Gerenciar, Aparência) e com rolagem, pensado para o celular',
        'Busca na escrita à mão: indexa o que você escreveu com a caneta (Buscar → Indexar escrita à mão); a busca também lê tabelas e fluxogramas'
      ] },
      { v: '1.4.0', itens: [
        'Digitalizar documento: foto da folha, cantos automáticos ajustáveis, correção de perspectiva e filtros (documento, cor, cinza, preto e branco)',
        'Controle de despesas: pessoal ou corporativa, moeda e câmbio, recorrentes, comprovante, limites mensais, resumo e CSV/PDF',
        'Controle de viagens: roteiro com alerta, despesas, diárias, km, adiantamento e PDF de prestação de contas'
      ] },
      { v: '1.3.0', itens: [
        'Importar PDF ou imagem: cada página vira uma página do caderno, com o arquivo travado ao fundo para escrever por cima',
        'Escolha das páginas do PDF e da qualidade; funciona sem internet',
        'Busca encontra o texto do PDF importado',
        'Remover o fundo importado de uma página pelo menu ⋯'
      ] },
      { v: '1.2.0', itens: [
        'Checklist interativo: toque marca caixa, OK/NOK/NA, Sim/Não, nota, número com limites e texto',
        'Resultado automático (aprovado, reprovado, em andamento) com item crítico e pontuação mínima',
        'Modelos prontos (recebimento, 5S, partida de linha, reunião, viagem) e modelos próprios',
        'Criar caderno de checklist, página de checklist ou inserir em página existente; reiniciar com histórico'
      ] },
      { v: '1.1.0', itens: [
        'Favoritos: estrela em cadernos, páginas e ferramentas, com aba própria',
        'Etiquetas coloridas em cadernos e páginas, com filtro',
        'Busca em tudo: cadernos, páginas (texto digitado e título), agenda, lembretes e cálculos',
        'Ferramentas: data juliana (DDDAA), contador de dias úteis, juros simples e compostos, Price e SAC, conversor de unidades',
        'Inserir o resultado de uma ferramenta direto na página do caderno'
      ] },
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
