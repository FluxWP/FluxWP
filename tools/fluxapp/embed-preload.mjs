#!/usr/bin/env node
// Adds "preload" to an assets/flux/chunks.json: the chunks the entry imports, and per screen id (flxapp_modules
// id, from packages/modules/src/<folder>/screens.ts) the chunks that screen loads. Flux GraphQL prints them as
// <link rel="modulepreload">, so a screen's code downloads in parallel with the entry, not after it.
//   node tools/fluxapp/embed-preload.mjs <apps/wp-embed/dist> <assets/flux/chunks.json>
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const [dist, out] = process.argv.slice(2);
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const manifest = JSON.parse(fs.readFileSync(path.join(dist, '.vite/manifest.json'), 'utf8'));
const byFile = new Map(Object.entries(manifest).map(([k, v]) => [k, v]));

/** A manifest entry's file and every chunk it imports statically (not dynamic imports). */
function closure(key, seen = new Set()) {
  const e = byFile.get(key);
  if (!e || seen.has(e.file)) return seen;
  seen.add(e.file);
  for (const i of e.imports ?? []) closure(i, seen);
  return seen;
}

const entryKey = Object.keys(manifest).find((k) => manifest[k].isEntry);
const entry = closure(entryKey);
const screens = {};
const src = path.join(root, 'packages/modules/src');
for (const folder of fs.readdirSync(src).sort()) {
  const file = path.join(src, folder, 'screens.ts');
  if (!fs.existsSync(file)) continue;
  const text = fs.readFileSync(file, 'utf8');
  for (const m of text.matchAll(/['"]?([\w-]+)['"]?\s*:\s*\(\)\s*=>\s*import\(\s*['"]\.\/([^'"]+)['"]\s*\)/g)) {
    const rel = `../../packages/modules/src/${folder}/${m[2]}`;
    const key = Object.keys(manifest).find((k) => k === `${rel}.tsx` || k === `${rel}.ts` || k === rel);
    if (!key) continue;
    screens[m[1]] = [...closure(key)].filter((f) => !entry.has(f) && f.endsWith('.js'));
  }
}
const cfg = JSON.parse(fs.readFileSync(out, 'utf8'));
cfg.main = byFile.get(entryKey).file;
cfg.preload = { entry: [...entry].filter((f) => f.endsWith('.js')), screens };
// Script names carry their content hash, the stylesheet's does not. The entry's name covers every chunk it imports:
// an equal `main` and `css` mean the same build (flx_admin_screen_assets()).
cfg.css = createHash('sha256').update(fs.readFileSync(path.join(path.dirname(path.resolve(out)), 'flux-modules.css'))).digest('hex').slice(0, 16);
// Flux Admin already ships all first-party screens. Pin the sibling builds that can use
// this snapshot. Independently upgraded plugins keep their own build until the next sync.
if (path.resolve(out) === path.join(root, 'plugins/flx-admin/assets/flux/chunks.json')) {
  const peers = {};
  for (const base of ['plugins', 'themes']) {
    for (const slug of fs.readdirSync(path.join(root, base)).sort()) {
      if (slug === 'flx-admin' || !(base === 'plugins' ? slug.startsWith('flx-') : slug === 'fluxwp')) continue;
      const dir = path.join(root, base, slug, 'assets/flux');
      if (!fs.existsSync(path.join(dir, 'flux-modules.js'))) continue;
      const file = path.join(dir, 'chunks.json');
      const header = path.join(root, base, slug, base === 'themes' ? 'style.css' : slug + '.php');
      if (!fs.existsSync(file) || !fs.existsSync(header)) continue;
      const version = fs.readFileSync(header, 'utf8').match(/^[ \t*]*Version:[ \t]*([^\s]+)/mi)?.[1];
      if (version) peers[slug] = { version, digest: createHash('sha256').update(fs.readFileSync(file)).digest('hex') };
    }
  }
  cfg.peers = peers;
}
fs.writeFileSync(out, JSON.stringify(cfg, null, 2) + '\n');
console.log(`preload: ${cfg.preload.entry.length} entry chunks, ${Object.keys(screens).length} screens`);
