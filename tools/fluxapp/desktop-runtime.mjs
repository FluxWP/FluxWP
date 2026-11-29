#!/usr/bin/env node
// Desktop OTA runtime of the Rust shell, the same value build.rs bakes into the app
// (apps/desktop/src-tauri/fingerprint.rs; keep both in step, desktop-runtime.test.ts compares them).
//   node tools/fluxapp/desktop-runtime.mjs            → desktop-<24 hex>
//   node tools/fluxapp/desktop-runtime.mjs --mas      → desktop-<24 hex>-mas (Mac App Store build)
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const sha = (s) => createHash('sha256').update(s).digest('hex');

function files(root) {
  const out = ['Cargo.toml', 'Cargo.lock', 'build.rs', 'fingerprint.rs'].filter((f) => existsSync(join(root, f)) && statSync(join(root, f)).isFile());
  const walk = (rel) => {
    let list;
    try {
      list = readdirSync(join(root, rel), { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of list) {
      if (e.name.startsWith('.')) continue;
      const child = `${rel}/${e.name}`;
      if (e.isDirectory()) walk(child);
      else if (e.isFile()) out.push(child);
    }
  };
  for (const d of ['src', 'capabilities', 'permissions']) walk(d);
  // Byte order, like Rust's sort of String.
  return out.sort((a, b) => (Buffer.from(a) < Buffer.from(b) ? -1 : Buffer.from(a) > Buffer.from(b) ? 1 : 0));
}

function normalize(rel, text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  let dropped = false;
  const keep = [];
  lines.forEach((l, i) => {
    const skip =
      !dropped &&
      ((rel === 'Cargo.toml' && l.startsWith('version')) ||
        (rel === 'Cargo.lock' && i > 0 && lines[i - 1] === 'name = "fluxapp"' && l.startsWith('version')));
    if (skip) dropped = true;
    else keep.push(l);
  });
  return keep.join('\n');
}

export function desktopRuntime(root, { mas = false } = {}) {
  const conf = JSON.parse(readFileSync(join(root, 'tauri.conf.json'), 'utf8'));
  const csp = typeof conf?.app?.security?.csp === 'string' ? conf.app.security.csp : '';
  const all = createHash('sha256');
  for (const rel of files(root)) {
    // Rust reads with from_utf8_lossy; sources are UTF-8.
    const text = normalize(rel, readFileSync(join(root, rel), 'utf8'));
    all.update(`${rel}\0${sha(text)}\n`);
  }
  all.update(`csp\0${csp}\n`);
  return `desktop-${all.digest('hex').slice(0, 24)}${mas ? '-mas' : ''}`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../apps/desktop/src-tauri');
  console.log(desktopRuntime(root, { mas: process.argv.includes('--mas') }));
}
