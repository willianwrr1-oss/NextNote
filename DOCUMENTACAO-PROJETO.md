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
