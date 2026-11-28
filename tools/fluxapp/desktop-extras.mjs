#!/usr/bin/env node
// Copies the React screens of plugins kept outside this repository (built with @fluxwp/plugin-kit) into
// apps/desktop/extras/<plugin>/screens/, so the desktop OTA bundle carries them as native screens
// (packages/panel/src/modules/registry.ts). Only the Desktop OTA update workflow runs this; extras/ is ignored by git.
//
//   node tools/fluxapp/desktop-extras.mjs <checkout of the plugin repository>
//
// A plugin qualifies when plugins/<slug>/screens/index.ts exports `screens`. Screens may import only what the
// Flux runtime gives plugins (react, react-i18next, @tanstack/react-query, i18next, @fluxwp/core|ui|graphql|host).
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const src = process.argv[2];
if (!src || !existsSync(join(src, 'plugins'))) {
  console.error('usage: desktop-extras.mjs <plugin repository checkout with plugins/>');
  process.exit(1);
}
const out = join(root, 'apps/desktop/extras');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const allowed = /^(react|react-dom|react\/jsx-runtime|react-i18next|i18next|@tanstack\/react-query|@fluxwp\/(core|ui|ui\/chart|graphql|graphql\/react|host|tokens))$/;
const done = [];
for (const slug of readdirSync(join(src, 'plugins')).sort()) {
  const dir = join(src, 'plugins', slug, 'screens');
  const entry = join(dir, 'index.ts');
  if (!existsSync(entry) || !/export const screens\b/.test(readFileSync(entry, 'utf8'))) continue;
  if (!/^[a-z0-9-]+$/.test(slug)) continue;
  // Refuse packages the desktop bundle does not provide, so a plugin cannot pull in arbitrary dependencies.
  const walk = (d) =>
    readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
  for (const f of walk(dir).filter((f) => /\.(ts|tsx)$/.test(f))) {
    const code = readFileSync(f, 'utf8');
    const specs = [
      ...code.matchAll(/^\s*(?:import|export)\b[^;'"]*?\bfrom\s*['"]([^'"\n]+)['"]/gm),
      ...code.matchAll(/^\s*import\s*['"]([^'"\n]+)['"]/gm),
      ...code.matchAll(/\bimport\(\s*['"]([^'"\n]+)['"]\s*\)/g),
    ];
    for (const m of specs) {
      const spec = m[1];
      if (spec.startsWith('.') || spec.endsWith('.css')) continue;
      if (!allowed.test(spec)) {
        console.error(`::error::${slug}: ${f.slice(dir.length + 1)} imports ${spec}, which the desktop bundle does not provide`);
        process.exit(1);
      }
    }
  }
  cpSync(dir, join(out, slug, 'screens'), { recursive: true });
  done.push(slug);
}
console.log(`desktop extras: ${done.length ? done.join(', ') : 'none'}`);
