# NextNote

Anotações à mão para tablet (caneta, pincel, marca-texto, borracha, rejeição de palma), cadernos de várias páginas com 30 modelos, agenda por dia e horário com alertas, fotos pela câmera com recorte e posicionamento, exportação em PDF, backup automático e widgets.

Android 10 ou mais novo (minSdk 29).

## Como gerar o APK (só pelo site do GitHub)

1. Crie um repositório novo no GitHub (pode ser privado).
2. Em **Add file → Upload files**, arraste **todo o conteúdo** desta pasta, incluindo a pasta `.github` (se ela não aparecer no seu explorador de arquivos, ative "mostrar arquivos ocultos"). Confirme em **Commit changes**.
3. Abra a aba **Actions**. O fluxo "Gerar APK do NextNote" começa sozinho e leva uns 5 a 8 minutos.
4. Ao terminar, o APK fica em **Releases** (coluna da direita da página inicial do repositório) como `NextNote.apk`. Baixe e instale no tablet.

## Atualizações futuras

- Cada envio ao repositório gera um APK novo, com `versionCode` maior (minutos desde 1970), e a assinatura é sempre a mesma: `android-overrides/app/nextnote-release.p12` (alias `nextnote`, PKCS12; a senha está em `tools/patch_android.py`). A antiga `debug.keystore` não é mais usada. Por isso o Android instala por cima, sem perder os dados.
- Para mudar o número exibido da versão, edite `"version"` no `package.json`.
- Nunca troque a chave de assinatura nem perca o arquivo `.p12`: com outra chave o Android recusa a atualização. Guarde uma cópia fora do GitHub.

## Estrutura

- `www/`: o app (HTML, CSS e JavaScript puros).
- `android-overrides/`: código Java nativo, recursos, ícone e chave de assinatura, copiados por cima do projeto Android que o build gera.
- `tools/stamp.js`: grava versão, build e data da atualização em `www/js/stamp.js`.
- `tools/patch_android.py`: permissões, widgets, minSdk 29, assinatura e dependências.
- `.github/workflows/build-apk.yml`: o fluxo que compila e publica o APK.

Detalhes técnicos em `DOCUMENTACAO-PROJETO.md`.
