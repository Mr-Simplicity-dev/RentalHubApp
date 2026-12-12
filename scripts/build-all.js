const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const ANDROID_DIR = path.join(ROOT, 'android');
const UPLOADS_DIR = path.resolve(ROOT, '..', 'uploads');
const PKG_PATH = path.join(ROOT, 'package.json');
const APP_JSON_PATH = path.join(ROOT, 'app.json');
const VERSION_JSON_PATH = path.join(UPLOADS_DIR, 'version.json');

const run = (cmd, opts = {}) => {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { stdio: 'inherit', cwd: ROOT, ...opts });
};

const getBuildNumber = () => {
  try {
    const app = JSON.parse(fs.readFileSync(APP_JSON_PATH, 'utf8'));
    const buildNumber = Number(app.expo?.android?.versionCode);
    if (Number.isSafeInteger(buildNumber) && buildNumber > 0) return String(buildNumber);
  } catch {}
  return '1';
};

const writeBuildInfo = (version) => {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const buildNumber = getBuildNumber();
  const info = {
    version,
    buildNumber,
    lastUpdated: new Date().toISOString(),
  };
  fs.writeFileSync(VERSION_JSON_PATH, JSON.stringify(info, null, 2));
  console.log(`\n>>> Build info: v${version} (build ${buildNumber})`);
};

const main = () => {
  const platform = process.argv[2] || 'android';

  const pkg = JSON.parse(fs.readFileSync(PKG_PATH, 'utf8'));
  const version = pkg.version || '1.0.0';

  console.log(`=== Building RentalHub Mobile v${version} for ${platform} ===\n`);

  if (platform === 'android' || platform === 'all') {
    console.log('>>> Building Android APK...');
    run('node scripts/build-android-release.cjs');

    const apkPath = path.join(ANDROID_DIR, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
    if (fs.existsSync(apkPath)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      const destPath = path.join(UPLOADS_DIR, 'app.apk');
      fs.copyFileSync(apkPath, destPath);
      // Some operators link to the raw build name; keep both paths on the same build.
      fs.copyFileSync(apkPath, path.join(UPLOADS_DIR, 'app-release.apk'));
      writeBuildInfo(version);
      const size = fs.statSync(apkPath).size;
      console.log(`>>> APK: ${(size / 1024 / 1024).toFixed(1)} MB`);
      console.log(`>>> Copied to: ${destPath}`);
    }
  }

  if (platform === 'ios' || platform === 'all') {
    console.log('>>> iOS build requires EAS Build (macOS/CI)');
    console.log('    Run: npx eas build -p ios --profile preview --non-interactive');
  }

  console.log('\n=== Done ===');
};

main();
