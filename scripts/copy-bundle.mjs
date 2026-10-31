// Copies dist/main.lynx.bundle into the native host projects.
// Usage: bun scripts/copy-bundle.mjs android|ios
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const target = process.argv[2];
const src = resolve('dist/main.lynx.bundle');
if (!existsSync(src)) {
  console.error('dist/main.lynx.bundle not found — run `bun run build` first.');
  process.exit(1);
}
const dests = {
  android: 'native/android/app/src/main/assets/main.lynx.bundle',
  ios: 'native/ios/Chip/main.lynx.bundle',
};
const dest = dests[target];
if (!dest) {
  console.error('Usage: bun scripts/copy-bundle.mjs android|ios');
  process.exit(1);
}
mkdirSync(dirname(dest), { recursive: true });
copyFileSync(src, dest);
console.log(`copied → ${dest}`);
