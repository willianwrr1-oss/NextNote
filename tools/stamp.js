// Grava www/js/stamp.js com versão, build (minutos desde 1970), data, commit e repositório.
// Imprime o versionCode, que o workflow e o patch_android.py usam também.
const fs = require('fs');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const build = Math.floor(Date.now() / 60000);
// versão = primeira entrada do histórico em www/js/version.js (assim cada revisão mostra o número certo)
let version = pkg.version;
try { const m = /notes:\s*\[\s*\{\s*v:\s*'([0-9.]+)'/.exec(fs.readFileSync('www/js/version.js', 'utf8')); if (m) version = m[1]; } catch (e) {}
const stamp = {
  version,
  build,
  buildDate: new Date().toISOString(),
  commit: process.env.GITHUB_SHA || null,
  repo: process.env.GITHUB_REPOSITORY || null
};
fs.writeFileSync('www/js/stamp.js', 'window.APP_STAMP = ' + JSON.stringify(stamp, null, 2) + ';\n');
fs.writeFileSync('.build-info.json', JSON.stringify(stamp));
console.log(build);
