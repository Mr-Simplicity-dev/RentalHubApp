#!/usr/bin/env node
// Keep Expo metadata aligned with the package version and use app.json as the
// canonical build-number source for Gradle's injected release properties.
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const pkgPath = path.join(root, 'package.json');
const appJsonPath = path.join(root, 'app.json');

const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const version = String(pkg.version || '').trim();
if (!version) {
  console.error('package.json has no "version"');
  process.exit(1);
}

const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
const versionCode = Number(appJson.expo?.android?.versionCode);
if (!Number.isSafeInteger(versionCode) || versionCode < 1) {
  console.error('app.json must have a positive integer expo.android.versionCode');
  process.exit(1);
}
appJson.expo.version = version;
appJson.expo.android = { ...(appJson.expo.android || {}), versionCode };
fs.writeFileSync(appJsonPath, `${JSON.stringify(appJson, null, 2)}\n`);

console.log(`app.json synced -> version ${version}, versionCode ${versionCode}`);
