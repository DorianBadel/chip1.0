// Builds the self-contained debug APK with the command-line Android SDK (no
// Android Studio), and optionally installs it on the connected phone.
// Usage: bun scripts/apk.mjs [install]
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve('native/android');
const apk = join(root, 'app/build/outputs/apk/debug/app-debug.apk');
const isWin = process.platform === 'win32';

// Prefer a JDK 17+ even when the PATH java is older.
const javaHomes = [
  process.env.JAVA_HOME,
  'C:/Program Files/Java/jdk-23',
  'C:/Program Files/Java/jdk-21',
  'C:/Program Files/Java/jdk-17',
].filter((p) => p && existsSync(p));
const env = {
  ...process.env,
  JAVA_HOME: javaHomes[0] ?? process.env.JAVA_HOME,
};

const sdk =
  process.env.ANDROID_HOME ??
  process.env.ANDROID_SDK_ROOT ??
  (isWin
    ? join(process.env.LOCALAPPDATA ?? '', 'Android/Sdk')
    : join(process.env.HOME ?? '', 'Android/Sdk'));
const adb = join(sdk, 'platform-tools', isWin ? 'adb.exe' : 'adb');

function run(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, env, stdio: 'inherit', shell: isWin });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

if (process.argv[2] !== 'install') {
  if (!existsSync(join(root, 'app/src/main/assets/main.lynx.bundle'))) {
    console.error(
      'No bundle in assets — run `bun run build && bun run bundle:android` first.',
    );
    process.exit(1);
  }
  run(
    join(root, isWin ? 'gradlew.bat' : 'gradlew'),
    ['--no-daemon', '-q', 'assembleDebug'],
    root,
  );
  console.log(
    `\nAPK: ${apk}\nInstall with: bun run apk:install  (phone on USB with debugging on), or copy the file to the phone and open it.`,
  );
} else {
  if (!existsSync(apk)) {
    console.error('APK not built yet — run `bun run apk` first.');
    process.exit(1);
  }
  run(adb, ['install', '-r', apk]);
  run(adb, [
    'shell',
    'monkey',
    '-p',
    'app.chip',
    '-c',
    'android.intent.category.LAUNCHER',
    '1',
  ]);
}
