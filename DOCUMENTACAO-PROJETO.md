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
`android-overrides/app/debug.keystore` (PKCS12, alias `androiddebugkey`, senha `android`). Deve ser mantida para as atualizações funcionarem.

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
