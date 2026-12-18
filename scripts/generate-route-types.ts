// Writes Expo Router's typed-route declarations (.expo/types/router.d.ts) and expo-env.d.ts
// without starting the dev server, so `npm run typecheck` in CI catches mistyped routes.
// Uses the same generator `expo start` runs (@expo/router-server's typed-routes module).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const require = createRequire(path.join(root, 'package.json'));
const typesDir = path.join(root, '.expo', 'types');

process.env.EXPO_ROUTER_APP_ROOT = path.join(root, 'app');
fs.mkdirSync(typesDir, { recursive: true });

const typedRoutes = require('@expo/router-server/build/typed-routes') as {
  regenerateDeclarations: (typesDirectory: string, plugin?: unknown) => void;
};
const out = path.join(typesDir, 'router.d.ts');
fs.rmSync(out, { force: true });
typedRoutes.regenerateDeclarations(typesDir, {});

fs.writeFileSync(
  path.join(root, 'expo-env.d.ts'),
  '/// <reference types="expo/types" />\n\n// NOTE: This file should not be edited and should be in your git ignore\n',
);

// The generator is debounced by one second; wait for the file.
const deadline = Date.now() + 10_000;
while (!fs.existsSync(out) && Date.now() < deadline) {
  await new Promise((resolve) => setTimeout(resolve, 200));
}
if (!fs.existsSync(out)) {
  console.error('typed routes were not generated');
  process.exit(1);
}
console.log(`typed routes: ${path.relative(root, out)}`);
