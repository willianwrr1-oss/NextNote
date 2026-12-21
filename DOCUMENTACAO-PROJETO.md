# NextNote: documentação do projeto

## Visão geral
App Android híbrido (Capacitor 6, HTML/JS puro) com plugin nativo próprio `NotesNative` (Java). Id `com.willian.nextnote`, minSdk 29, compile/target 34. Dados no IndexedDB do WebView.

## Fluxo de build
1. `npm install` e `node tools/stamp.js` (versionCode = minutos desde 1970).
2. `npx cap add android` gera o projeto Android (não fica no repositório).
3. `python3 tools/patch_android.py`: apaga a splash e o ícone padrão, copia `android-overrides/`, minSdk 29, versão, assinatura fixa, dependências (WorkManager 2.9.1, DocumentFile), permissões, receivers, serviços e activity de configuração de widgets.
4. `npx cap sync android` e `./gradlew assembleDebug`.
5. APK publicado em Releases com tag `v<versão>-<versionCode>`; o corpo traz `versionCode: N`, lido pelo botão "Verificar atualização".

## Recursos nativos (plugin NotesNative)
- Backup: o JS grava uma cópia dos dados em `files/mirror.json` (20 s depois de qualquer alteração e ao sair do app). O WorkManager roda `BackupWorker` a cada X horas ou todo dia em HH:mm e copia esse arquivo para a pasta escolhida (SAF, permissão persistida) ou para `Documentos/NextNote/Backups`. Mantém as últimas N cópias. Ao abrir, o app compensa backups atrasados.
- Arquivos: PDF e JSON vão para `Documentos/NextNote` via MediaStore, com compartilhamento opcional.
- Lembretes: AlarmManager exato; botões "Adiar 10 min" e "Concluir"; reagendados no boot e após atualização. O som e a vibração vêm do canal de notificação (configuráveis nas configurações do Android).
- Widgets: Agenda do dia, Próximos lembretes, Calendário do mês (com semana do ano ISO), Cadernos recentes e Nota rápida. Cada um tem tema, cor, opacidade, tamanho do texto e opções próprias. Os dados chegam por um resumo JSON que o app grava a cada alteração.
- Barras do Android: `MainActivity` usa janela borda a borda e aplica as medidas de barra de status, navegação, recorte e teclado como margem; o app nunca desenha sob elas. A cor de fundo das barras segue o tema.

## Assinatura
`android-overrides/app/debug.keystore` (PKCS12, alias `androiddebugkey`, senha `android`). É a chave de assinatura em uso (mantida de propósito para as atualizações entrarem por cima sem desinstalar). Se o repositório for público, a chave e a senha também ficam públicas.

## Limitações conhecidas
- O código Java e o build Gradle não puderam ser executados no ambiente onde o projeto foi escrito; foram verificados apenas quanto à sintaxe. O primeiro build no GitHub pode acusar ajustes pequenos, que se corrigem olhando o log da aba Actions.
- Som e vibração dos lembretes seguem o canal do Android, não os interruptores internos do app.

## Caderno novo com botão Salvar (dez/2026)
- Um caderno recém-criado fica só em memória (rascunho) até o botão **Salvar** da barra superior ser tocado (`Store.beginDraft / commitDraft / discardDraft`).
- Ao voltar para a tela principal com conteúdo no rascunho, aparece "Sair sem salvar?" com três opções: Continuar editando, Sair sem salvar, Salvar e sair. Rascunho vazio é descartado em silêncio.
- Se o app for fechado antes de salvar, o rascunho se perde (comportamento pedido).

## Ditado por voz em português (dez/2026)
- Botão de microfone na barra do caderno abre o painel (`js/dictation.js`).
- Reconhecimento: no app, `SpeechRecognizer` do Android via plugin `NotesNative` (`speechStart/speechStop`, pt-BR, resultados parciais, reinício automático); no navegador, Web Speech API.
- Texto tratado localmente por `js/ptbr.js`: siglas, números e unidades, comandos falados (vírgula, ponto final, nova linha, tópico, aspas, apagar última frase…), vírgulas por heurística, pontuação final, maiúsculas. Dicionário próprio do usuário em "Siglas e palavras…".
- Permissão `RECORD_AUDIO` e `<queries>` do RecognitionService adicionados em `tools/patch_android.py`.
- Limites: a precisão do reconhecimento depende do Google/Android; offline exige o pacote de português baixado; pode haver bipe entre trechos.

## Zoom travado na largura e rabisco que apaga (dez/2026)
- Opções > "Zoom e visualização": "Zoom mínimo = largura da página" (`cfg.lockWidth`). Ligado, o zoom não desce abaixo da largura da página e ela fica sempre centralizada; o zoom para aumentar segue livre. Desligado por padrão.
- Opções > "Caneta e palma": "Rabisco apaga texto, forma ou imagem" (`cfg.scribbleDel`, ligado por padrão). Um traço em vai-e-vem (pelo menos 5 passadas, caminho bem maior que a área) sobre um objeto o apaga: texto, forma, imagem e também traços à mão cobertos pelo rabisco (cobertura de pelo menos 60% da largura e da altura do traço). Mínimo de 4 inversões e caminho de ao menos 2,4 vezes a diagonal. Vale para canetas, lápis e pincel, não para o marca-texto. Se nada estiver embaixo, o rabisco vira traço comum. Entra no histórico (desfazer volta o objeto).

## Rejeição de palma reforçada (dez/2026)
- No modo "Só a caneta", dedos movem a página e dão zoom e a palma é ignorada. Opção em Opções > Caneta: "Dedos no modo Só a caneta" (`cfg.fingerNav`): "Dedos movem e dão zoom (ignora palma)" (padrão) ou "Só com a ferramenta Mão" (estrito).
- Sinais de palma: contato maior que o tamanho configurado; caneta por perto (janela de 1,2 s após o último evento); 2 pontos a menos de 90 px ou 3+ pontos ao mesmo tempo (descarta tudo e ignora toques por 1,5 s); palma que já estava na tela quando a caneta chega (cancelada).
- Os gestos de toque de 2 e 3 dedos (desfazer/refazer) não valem neste modo.

## Converter escrita à mão em texto (dez/2026)
- Selecione a escrita com o laço e toque em "Converter escrita em texto" na barra da seleção (ou menu ⋯ > "Converter escrita da página em texto…", que usa a página toda). Abre um painel com o texto reconhecido, editável, e opções de fonte, tamanho (ou automático pela altura da letra), negrito, itálico e cor. Botões: "Substituir escrita" (um passo no histórico, desfazer devolve os traços) e "Inserir abaixo". Fonte e tamanho ficam como padrão (também em Opções > "Conversão de escrita em texto").
- Reconhecimento: ML Kit Digital Ink, no aparelho, idioma pt-BR (`inkRecognize` em NotesPlugin.java; dependência `com.google.mlkit:digital-ink-recognition:18.1.0` adicionada por `tools/patch_android.py`). A primeira vez baixa o modelo do idioma (internet).
- As linhas são separadas em JS (`js/ink.js`) e reconhecidas uma a uma; pingos e acentos soltos são juntados à linha mais próxima.
- No protótipo (artefato do Claude) o reconhecimento é feito pelo próprio Claude, que lê uma imagem da escrita (capacidade `sample` com imagens; pede permissão na primeira vez). No app instalado vale o ML Kit; se `window.claude` não existir, não há fallback.
- Limites: precisão depende da letra (letra de forma e bem espaçada rende mais); trecho em Java não compilado aqui.
- Leitura pelo Claude no protótipo: modo rápido por padrão (imagem de até 1000 px, texto aparece em streaming); botão "Ler de novo com mais precisão (mais lento)" usa o modelo padrão.

## Margem e moldura da página (dez/2026)
- Linha de margem: no Pautado, a chave "Linha de margem à esquerda" fica em Novo caderno e em Formato da página (ícone de layout na barra).
- Moldura fina: chave "Moldura fina ao redor da página" nos mesmos dois lugares, para qualquer modelo (inclusive página em branco), com distância da borda, espessura e cor. Fica em `tpl.fr/frm/frw/frc` e as linhas do modelo são recortadas dentro dela. Vale também no PDF.

## Barra de ferramentas em 2 colunas (dez/2026)
- Opções > "Barra de ferramentas em 2 colunas" (`toolCols2`) ou menu ⋯ do caderno. Nas posições esquerda/direita mostra 2 colunas sem rolar; embaixo vira 2 fileiras.
- Barra superior em 2 linhas (`topRows2`): Opções > "Barra superior em 2 linhas" ou menu ⋯. Linha 1: voltar, título, Salvar, microfone, palma. Linha 2: desfazer/refazer, páginas, zoom, formato, painel, exportar, mais.

## Lote A: favoritos, etiquetas, busca e ferramentas (dez/2026)
**Novas abas na tela inicial:** Favoritos, Buscar e Ferramentas (além de Cadernos, Agenda e Opções).

**Favoritos** (`js/library.js`)
- Estrela no cartão do caderno (`n.fav`), no editor para a página aberta (`meta.favPages = [{pid, kind, ref, t}]`) e dentro de cada ferramenta (`meta.tools.fav`). A aba Favoritos junta os três tipos; tocar numa página favorita abre o caderno já nela.

**Etiquetas**
- `meta.tags = [{id, name, color}]`; `n.tags` no caderno e `page.tags` na página. Criar, renomear, trocar cor e apagar em qualquer janela de etiquetas (botão "Etiquetas" em Cadernos e Buscar). Filtro por etiqueta na tela Cadernos. No editor: menu ⋯ > "Etiquetas da página…" e "Título da página…".

**Busca em tudo**
- Índice em memória refeito a cada alteração: nomes de caderno, título e caixas de texto das páginas, lembretes (título e nota), cálculos salvos e nomes das etiquetas. Ignora acentos e maiúsculas; todas as palavras precisam aparecer. Filtros: tipo, só favoritos, etiquetas. A escrita à mão (traços) ainda NÃO entra na busca; está no roadmap.

**Ferramentas** (`js/calc.js` = cálculo sem interface, `js/tools.js` = telas)
- Cada ferramenta guarda o último estado em `meta.tools.st[ferramenta]`; "Salvar cálculo" grava uma cópia em `meta.tools.saves` (lista na aba Ferramentas); "Copiar resultado" e, dentro do caderno (menu ⋯ > "Ferramentas…"), "Inserir na página" (texto abaixo do que já existe, `eng.insertText(txt, {below:true})`).
- **Data juliana:** formato de trabalho DDDAA (dia do ano com 3 dígitos + 2 últimos do ano; 18/12/2026 = 35226), com AADDD, DDDAAAA e AAAADDD como opção; converte nos dois sentidos, trata ano bissexto e recusa 366 em ano comum; século dos 2 dígitos configurável (padrão 2000). Abas extras: Dia Juliano astronômico (JD/MJD) e calendário juliano antigo (gregoriano ↔ juliano, 13 dias de diferença hoje).
- **Contador de dias:** entre duas datas (corridos, úteis, sábados, domingos, feriados, anos/meses/dias, base 30/360), somar ou subtrair (dias úteis, corridos, semanas, meses, anos) e contagem até uma data. Dias úteis configuráveis; feriados nacionais fixos + Sexta-feira Santa (Páscoa calculada), Carnaval e Corpus Christi como opção, e lista própria para feriados estaduais, municipais e paradas.
- **Juros:** simples e compostos resolvendo montante, capital, taxa ou prazo, com aportes mensais (compostos), taxas equivalentes, gráfico e tabela mês a mês (CSV); aba de parcelamento Price e SAC. Base comercial 30/360.
- **Conversor:** 26 categorias (comprimento, área, volume, massa, temperatura, velocidade, tempo, ângulo, pressão, energia, potência, força, torque, vazão, densidade, frequência, dados, consumo de combustível, tensão, corrente, resistência, capacitância, seção de fio mm²/AWG/kcmil, moedas). Polegada mostra também a fração (até 1/64). Moedas usam cotação digitada pelo usuário (sem internet).
- Verificação feita aqui: 90 conferências numéricas em `calc.js` (datas julianas de 2024 a 2030 ida e volta, Páscoa 2024/2025/2026, dias úteis de dez/2026 e do ano, juros, Price/SAC, unidades) e testes de tela no navegador em tablet e celular. Não testado no aparelho.

## Lote B: checklist interativo (dez/2026)
- Novo objeto de página `ck` (arquivo `js/checklist.js`, `G.Ck`): cartão desenhado no próprio canvas, por isso aparece em miniaturas, PDF e busca sem código extra.
- Tipos de resposta por item: caixa de marcar, OK/NOK/NA, Sim/Não, nota 1–5, número (mín./máx./unidade), texto; seções, subitens, item crítico, obrigatório, prazo, observação.
- Toque: caneta (traço curto sobre um campo vira toque, não deixa ponto de tinta), dedo ou ferramenta mão. Cada marcação entra no desfazer/refazer. A borracha e o rabisco não apagam o checklist; para remover, use o laço.
- Resultado: crítico NOK reprova; todos respondidos, % de OK ≥ pontuação mínima aprova; sem tipos de conferência mostra CONCLUÍDO.
- Criação: Cadernos → Novo checklist; editor → ⋯ → Nova página de checklist / Inserir checklist nesta página; laço no checklist → Editar checklist. Modelos próprios em `meta.ckTpl`. Reiniciar preenchimento guarda o resultado em `hist`.
- Não implementado: lembrete por item (adiado para o lote da agenda).
- Cuidado ao mexer: `clone()` do motor faz cópia profunda só para `ck` (itens são lista aninhada).

## Lote C: importar PDF e imagem (dez/2026)
- `js/importer.js` (`G.Imp`): Cadernos → Importar PDF/imagem cria um caderno (rascunho até Salvar); editor ⋯ → Importar PDF ou imagem insere páginas depois da atual; ⋯ → Remover fundo importado.
- Cada página importada tem `page.bgImg = {src}` (JPEG) desenhado em `Render.drawPage` antes dos objetos, por isso fica travado (não seleciona, não apaga) e sai em miniatura e PDF exportado. O texto do PDF vai em `page.pdfText` e entra na busca.
- Tamanho da página segue a proporção do PDF (largura 794 em retrato, 1123 em paisagem). Qualidade: Leve 1,2x, Normal 1,6x, Alta 2,2x. Máximo de 120 páginas por importação.
- pdf.js 4.x (build legacy, Apache-2.0) em `vendor/pdfjs.js` e `vendor/pdfjs.worker.js` (renomeados de .mjs para .js), fontes padrão em `vendor/standard_fonts/`. Carregado por `import()` sob demanda. Não inclui cmaps (PDF com fontes CJK não embutidas pode sair sem texto).
- A exportação continua rasterizada (página inteira como imagem). Não implementado: PDF vetorial com a página original embutida (pdf-lib), PDF com senha, "Abrir com NextNote" pelo gerenciador de arquivos.

## Lote D: digitalizar, despesas e viagens (dez/2026)
- `js/scanner.js` (`G.Scan`): foto (câmera do sistema ou galeria) → detecção automática da folha (limiar de Otsu + maior região clara + cantos extremos) → quatro cantos arrastáveis → correção de perspectiva por homografia (amostragem bilinear) → filtros Documento, Cor, Cinza, Preto e branco, Original. Várias folhas em sequência; cada uma vira página com `bgImg`. Entradas: Cadernos → Digitalizar e editor ⋯ → Digitalizar documento. Tudo em JS, funciona no navegador e no APK.
- Não foi usado o ML Kit Document Scanner (exigiria código Java novo no plugin, sem como compilar aqui). Não há OCR da digitalização.
- `js/expenses.js` (`G.Exp`): ferramentas Controle de despesas (`desp`) e Controle de viagens (`viag`), registradas por `Tools.register`. Dados em `meta.exp` (items, cats, budgets) e `meta.trips`. Comprovantes em `Store.putBlob/getBlob` (chave `b:<id>` no IndexedDB, JPEG até 1500 px) e incluídos no backup (`blobs`).
- Despesas: data, valor, moeda com câmbio digitado, categoria própria, pagamento, pessoal/corporativa, centro de custo, projeto, reembolsável, viagem, repetir todo mês (até 60). Abas Lançamentos (filtros e busca), Resumo (por tipo, categoria, mês, centro de custo, projeto) e Limites mensais por categoria. Exporta CSV (`;`, UTF-8 com BOM) e PDF com comprovantes anexos.
- Viagens: dados, roteiro (voo, hotel, locação, compromisso, com código de reserva e alerta 1 h antes criado em `meta.reminders` com `legId`), despesas da viagem, prestação (a receber = reembolsáveis + diárias + km − adiantamento) e PDF.
- Relatório em PDF: páginas A4 desenhadas em canvas e montadas com `G.PDF` (imagem por página, sem texto selecionável).
- `tools.js`: `fld` usa `<div>` em vez de `<label>` quando o conteúdo não é um campo (clicar no rótulo acionava o primeiro botão).

## Lote E: tabelas, fluxogramas e busca na escrita à mão (dez/2026)
- `js/table.js` (`G.Tb`): objeto `tb` (cells, cols, al, sc, st{hdr,hc,zebra,fs,total}) desenhado no canvas. Toque de mão numa célula abre a edição (texto, linhas/colunas); laço → "Editar tabela" para estilo, largura, alinhamento, colar do Excel (tabulação ou ;), total e CSV. Toque de caneta não edita (para poder escrever em cima); use o laço.
- `js/flow.js` (`G.Fl`): `nd` (caixa: k proc/term/dec/data/doc/circ, txt, c, fs) e `cn` (ligação: from, to, st elbow/straight, ar, lb, dash). A ligação não guarda coordenadas: é calculada ao desenhar a partir das caixas (`Render.cur` = objetos da página atual, definido em `drawPage` e por `Render.setCur` no motor). Ligação com caixa apagada não aparece; desfazer a restaura.
- Criar: editor ⋯ → Inserir tabela / Inserir caixa de fluxograma / Criar fluxograma a partir de lista (linha com "?" vira decisão; primeira e última viram início e fim). Laço numa caixa → Editar caixa, Ligar a outra caixa; laço numa ligação → Editar ligação.
- Motor: `clone()` profundo também para `tb`; borracha e rabisco ignoram tb/nd/cn; `moveObj`/`xformObj` não mexem em `cn`; `reveal` usa bbox para tb/cn.
- Busca: `Lib.indexInk` lê a escrita à mão de cada página (ML Kit no APK; Claude na prévia) e guarda `page.idx = {h, t}` (h = assinatura dos traços, só relê o que mudou). Botão Buscar → Indexar escrita à mão. `pageEntry` também indexa texto de tb e nd.
- Não implementado: arrastar a ponta da seta para outra caixa, pontos de ligação escolhidos à mão, mesclar células, fórmulas na tabela além da soma, indexação automática em segundo plano.
- Celular (S23 Ultra, viewport ~412x915): conferido em emulação que cadernos, editor, modais e menu cabem sem rolagem horizontal. `U.menu` aceita `{head:'Título'}` como cabeçalho de grupo; `.ctx-menu` rola e respeita a altura da tela.
- Correção (18/12): `NotesPlugin.inkLine` agora chama `RecognitionContext.builder().setPreContext("")`; sem isso o ML Kit Digital Ink recusava com "Missing required properties: preContext" e a conversão de escrita em texto falhava no APK. Atalho "Barra de ferramentas embaixo/na lateral" no menu ⋯ do editor.
- Precisão da conversão (18/12): `groupLines` agrupa pelo centro dos traços (limite = altura mediana), para um traço longo não juntar duas linhas; `inkLine` (Java) passa o fim da linha anterior em `setPreContext` e devolve até 6 alternativas por linha (`cands`); `Ink.refine` escolhe a alternativa com mais palavras conhecidas (siglas do `PtBR.DICT`, "Siglas e palavras…" do ditado, texto digitado da página) e aplica `PtBR.dictionary` (ssa → SSA). Para melhorar mais, cadastre as palavras em Opções/ditado → Siglas e palavras.

## Configurações do caderno e espessura digitável (v1.6.0, 20/12/2026)
- Editor ⋯ → Página → **Configurações do caderno…** reaproveita a janela de formato (`pageSettings('nb')` em editor.js), sem tamanho de papel: modelo, cor da página, espaçamento, margem, moldura e cor das linhas. "Todas as páginas" regrava só `page.tpl` e `page.bg` (objetos, traços e texto não são tocados); "Só nas páginas novas" apenas guarda. Pula páginas com fundo importado (`bgImg`), páginas de checklist em branco e páginas de agenda.
- Persistência por caderno: `doc.tpl`, `doc.tplo`, `doc.bg` e `doc.cfgSet = true`. `addPage` usa essa configuração quando `cfgSet` existe; cadernos antigos (sem `cfgSet`) continuam copiando a página atual.
- `U.slider(label,min,max,step,val,onchange,fmt,unit)`: com `unit` ('px') mostra um campo numérico editável (vírgula ou ponto, setas ↑↓, Enter, limites do slider, valor inválido volta ao anterior) em vez do texto; `row.setValue(v)` atualiza os dois. Usado em caneta/marca-texto/pincel, borracha, formas e texto.

## Lote F (v1.7.0): modelos novos e objetos inteligentes
- `js/templates.js`: 19 modelos novos (funções `T.pfmea`, `T.xr`, `T.checksheet`, `T.a3`, `T.sipoc`, `T.shift`, `T.gantt`, `T.oneone`, `T.pcanvas`, `T.timeline`, `T.cols2`, `T.reading`, `T.xy`, `T.hex`, `T.views3`, `T.dayplan`, `T.habit`, `T.budget`, `T.shop`) e entradas na `LIST`.
- `js/smart.js` (novo, `G.Smart`): objetos `gt` (Gantt) e `cc` (carta de controle). Tudo é calculado ao desenhar.
  - `gt`: `{title,start,st:{wd,today},tasks:[{n,s,d,p,dep,lag,ms}]}`. Tarefa com `dep` começa no dia seguinte ao término da anterior (+`lag`), então mudar data/duração move as dependentes. Caminho crítico = cadeia colada que termina no fim do projeto. Sem feriados.
  - `cc`: `{kind:'xr'|'imr',data:[[…]],lsl,usl,unit,title}`. Constantes A2, D3, D4, d2 (n 2–10); I-MR usa 2,66 e 3,267. Pontos fora dos limites (vermelho), 7 seguidos do mesmo lado (laranja), Cp/Cpk com σ = R̄/d2.
- `js/table.js`: `tb.kind` = `fmea` | `pareto` | `budget`. `Tb.cellsOf(o)` devolve as células com colunas calculadas (RPN, %, % acum., diferença); os dados digitados em `o.cells` ficam intactos. Pareto reordena ao editar e desenha o gráfico abaixo da tabela. A prioridade do FMEA é por RPN (limite configurável); não é a tabela Action Priority do AIAG-VDA.
- Integração: engine (clone, mover/escalar, borracha ignora), render (bbox/draw), editor (⋯ → Inserir cronograma Gantt / carta de controle; botão Editar na seleção; toque abre diálogo), library (texto de busca), index.html (`smart.js`).
- Só JS: não há mudança em Java/Gradle.

## Aba Update (v1.7.0)
- `js/updater.js` (`G.Upd`): consulta `https://api.github.com/repos/<dono>/<repo>/releases/latest` (repositório precisa ser público). A tag da Release tem o formato `v<versão>-<versionCode>`; o versionCode é o `build` gravado por `tools/stamp.js`, e é com ele que o app decide se há versão nova.
- Menu lateral: item "Update" abaixo de Opções. Selo = círculo verde com "!" amarelo e pulso (opção D), some ao ignorar a versão ou ao instalar.
- Busca: manual, ao abrir, diária ou semanal em horário escolhido. Só roda com o app aberto (ou ao voltar para ele); com o app fechado exigiria WorkManager nativo (não feito).
- "Atualizar agora": se existir `Native.installUpdate(url)` usa o instalador; hoje cai em `Native.openUrl(url)`, que baixa o APK pelo navegador do aparelho e o usuário toca para instalar.
- Workflow `build-apk.yml`: nova etapa gera `notas.md` com as novidades da última versão de `version.js`, usada como corpo da Release.
- Para atualizar por cima é preciso a MESMA assinatura. A chave `debug.keystore` é mantida (decisão do usuário). O resumo de cada execução mostra o SHA-256 da assinatura.

## Atualização dentro do app (v1.7.4)
- `NotesPlugin.updateInstall(url)`: se o app ainda não pode instalar pacotes (`canRequestPackageInstalls`), abre a tela "Permitir desta fonte" e devolve `need_permission`. Com a permissão, baixa o APK com `HttpURLConnection` (segue redirecionamentos do GitHub, só https) para `cache/update/NextNote.apk`, emite `updProgress {done,total}`, confere tamanho e se o pacote do arquivo é o do app (`getPackageArchiveInfo`) e abre o instalador com `UpdateFileProvider` (autoridade `${applicationId}.updates`, caminhos em `res/xml/nn_update_paths.xml`).
- `tools/patch_android.py`: permissão `REQUEST_INSTALL_PACKAGES` e o `<provider>` `.UpdateFileProvider`. É subclasse própria porque o Capacitor já declara um `FileProvider` com o nome padrão.
- JS: `Native.installUpdate`, `Native.updateOn`; `updater.js` mostra barra de progresso no lugar do botão. Se algo falhar, cai no download pelo navegador.
- A confirmação final de instalação é do Android e não dá para eliminar. Java não foi compilado fora do Actions.

## Número da versão (v1.7.4)
- Fonte única: primeira entrada de `notes` em `www/js/version.js`. `tools/stamp.js` lê esse número, grava em `www/js/stamp.js` e em `.build-info.json`; o workflow (nome/tag da Release) e `tools/patch_android.py` (versionName) usam o mesmo valor. O `package.json` deixou de mandar. Para lançar uma revisão nova, acrescente uma entrada no topo de `notes`.

## Novo caderno em branco e widgets completos (v1.7.6)
- **Novo caderno:** o diálogo sempre começa com o modelo "Em branco" (`app.js`, `newNotebookModal`) e criar um caderno não grava mais o modelo como padrão. O "Modelo padrão" de Opções continua valendo para páginas novas dentro de cadernos e para a nota rápida.
- **Widgets, ajustes por widget** (`WidgetConfigActivity`, abre ao adicionar e ao reconfigurar; no Android 12+ vale também o toque longo no widget → Configurar). As escolhas ficam num arquivo temporário e só valem em Salvar; a pré-visualização no topo acompanha cada mudança.
  - Estilos prontos: Clássico, Vidro, Papel, Noturno, Minimalista, Alto contraste.
  - Aparência: tema (auto, claro, escuro, preto, papel, azul noite, grafite, transparente, cor personalizada), cor de fundo livre, cor do texto, cor de destaque (paleta ou #RRGGBB), opacidade, cantos (5 níveis), borda (fina, média, grossa, com cor).
  - Texto e espaço: tamanho do texto e do título (70% a 160%), espaço entre linhas, margem interna.
  - Conteúdo: título (mostrar, personalizar, data), botão +, período da agenda, dias à frente (1 a 60), hora, anotação, barra colorida, concluídos, ordem, máximo de linhas; calendário com início da semana, nomes dos dias, número da semana, marcações, fim de semana, dias de outros meses e setas; nota rápida com os 4 botões escolhidos, nomes e intensidade.
  - "Aplicar a todos os widgets" copia só a aparência; "Restaurar ajustes padrão" limpa tudo (menos o mês que o calendário está mostrando).
- **Chaves gravadas** (arquivo `wd_<id>`): theme, cbg, txc, accent, opacity, radius, bdw, bdc, szp, tsz, spc, pad, ttlOn, ttlDate, ttl, plus, adays, days, time, note, chip, done, desc, max, byName, wk, dnLen, weeks, dots, wkend, others, arrows, qa1..qa4, labels, tileA. O antigo `size` (0,1,2) ainda é lido.
- **Cantos e borda:** `patch_android.py` gera `wd_bg_r0..4` e `wd_bd_r0..4_w1..3` em `res/drawable`; o código escolhe a forma e aplica a cor. Os layouts `widget_list`, `widget_month` e `widget_quick` ganharam os ids `bd` (borda) e `pad` (margem); o código procura esses ids pelo nome, então um layout antigo não derruba o build.
- O snapshot dos lembretes para os widgets passou a cobrir 65 dias à frente (`widgets.js`).
- Java e Gradle não são compilados fora do Actions; a tela de ajustes e os widgets ainda precisam ser vistos no aparelho.

## Exemplos preenchidos dos modelos (v1.7.7)

- No seletor de modelo (Novo caderno e formato da página) cada modelo de trabalho ganhou um botão de olho. Ele abre uma janela só para visualização, com o modelo preenchido com conteúdo fictício em português do Brasil (qualidade industrial: 8D, FMEA, carta X-R, Pareto, Gantt etc.). Nada é criado ou alterado.
- `js/examples.js`: `Tpl.drawExample(ctx, W, H, tpl, bg)` desenha o modelo normalmente e depois escreve o conteúdo em letra manuscrita. As posições vêm de um gravador de geometria em `js/templates.js` (`Tpl.rec.start/stop`, preenchido por bFields, bBox, bTable e bLines), então o exemplo acompanha o tamanho do papel e a orientação.
- Cada modelo tem uma função em `EX[id]`; modelos de tabela, campos e caixas usam o auxiliar `std({...})`. Para criar o exemplo de um modelo novo, basta registrar `EX.<id>`; o botão aparece sozinho (`Tpl.hasExample`).
- Fora do escopo: modelo em branco e layouts de agenda (`ag-*`).
- Ícone novo `eye` em `js/ui.js`; CSS `.tpl-cell`, `.tpl-eye`, `.tpl-ex-*` em `css/style.css`.

## Limpeza do APK baixado (v1.7.8)

- `NotesPlugin.updateCleanup` apaga `cache/update/` (onde fica o `NextNote.apk` baixado). `Upd.init` chama `Native.cleanupUpdate()` a cada abertura do app, então o arquivo some depois da instalação ou se o usuário desistir. Não apaga durante um download em andamento.
- O download interno e a abertura do instalador já existem desde a 1.7.4; o navegador só abre pelo botão "Baixar pelo navegador" ou quando o app instalado é anterior à 1.7.4.

## Nota rápida como rascunho (v1.7.9)

- `Widgets.quickNote` não grava mais nada ao abrir: cria um caderno rascunho (`quickDraft: true`, só na memória) com uma página. O botão Salvar do editor chama `Store.commitDraft`, que move a página para o caderno "Notas rápidas" (criado se não existir) e devolve o caderno real; o editor passa a apontar para ele (`cur.doc`).
- Sair sem salvar: sem escrita, descarta em silêncio; com escrita, aparece "Sair sem salvar?" com o texto da nota.
