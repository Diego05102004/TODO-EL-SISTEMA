const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const projectRoot = path.resolve(__dirname, '..');
const appJsonPath = path.join(projectRoot, 'app.json');
const appConfig = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
const currentVersion = appConfig.expo && appConfig.expo.version;
const versionMatch = typeof currentVersion === 'string'
  ? currentVersion.match(/^(\d+)\.(\d+)\.(\d+)$/)
  : null;

if (!versionMatch) {
  throw new Error(`Versión de app.json no válida: ${currentVersion}`);
}

console.log(`Generando APK de Casa Lai v${currentVersion}...`);
const isWindows = process.platform === 'win32';
const buildResult = spawnSync(
  isWindows ? process.env.ComSpec || 'cmd.exe' : 'eas',
  isWindows
    ? ['/d', '/s', '/c', 'eas.cmd build --platform android --profile preview']
    : ['build', '--platform', 'android', '--profile', 'preview'],
  { cwd: projectRoot, stdio: 'inherit' },
);

if (buildResult.error) {
  throw buildResult.error;
}

if (buildResult.status !== 0) {
  process.exit(buildResult.status || 1);
}

const nextVersion = `${versionMatch[1]}.${versionMatch[2]}.${Number(versionMatch[3]) + 1}`;
appConfig.expo.version = nextVersion;
fs.writeFileSync(appJsonPath, `${JSON.stringify(appConfig, null, 2)}\n`, 'utf8');
console.log(`Siguiente versión configurada: ${nextVersion}`);
