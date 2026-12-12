const { execFileSync, execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const androidDir = path.join(root, 'android');
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const appJson = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
const version = String(packageJson.version || '').trim();
const versionCode = Number(appJson.expo?.android?.versionCode);
const task = process.argv[2] || 'assembleRelease';

if (!version) throw new Error('package.json must define a version');
if (!Number.isSafeInteger(versionCode) || versionCode < 1) {
  throw new Error('app.json must define a positive integer expo.android.versionCode');
}
if (!['assembleRelease', 'bundleRelease'].includes(task)) {
  throw new Error(`Unsupported Android release task: ${task}`);
}

execFileSync(process.execPath, [path.join(root, 'scripts', 'verify-push-config.cjs')], {
  cwd: root,
  stdio: 'inherit',
});

const gradlew = process.platform === 'win32' ? '.\\gradlew.bat' : './gradlew';
const versionInitScript = path.join(__dirname, 'android-release-version.init.gradle');
if (process.platform !== 'win32') {
  try {
    fs.chmodSync(path.join(androidDir, 'gradlew'), 0o755);
  } catch {}
}

execSync(
  `"${gradlew}" ${task} --init-script "${versionInitScript}" -PrentalhubVersionCode=${versionCode} -PrentalhubVersionName=${version}`,
  { cwd: androidDir, stdio: 'inherit' }
);
