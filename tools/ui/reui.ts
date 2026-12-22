/**
 * Screens use the shared parts: no raw <button>, <input>, <select>, <textarea>, <table> and no fixed colours in
 * packages/modules, the FluxApp panel and the manifest screens (docs/flx-admin/TEMA.md, packages/ui/src/reui/README.md).
 *
 *   bun tools/ui/reui.ts [module…]     what is left, per module and file (also: panel, render-web)
 *   bun tools/ui/reui.ts --check       fails when a module has more than tools/ui/reui.json allows
 *   bun tools/ui/reui.ts --update      writes the numbers down (they may only go down)
 *
 * Not counted: inputs ReUI has no part for (file, hidden, range), a colour that is a named custom property
 * (`--wa-green: #25d366`, brand and chart colours) and the fallback inside var().
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';

type Count = { raw: number; colors: number };

const root = join(import.meta.dir, '../..');
const src = join(root, 'packages/modules/src');
const places = (): [string, string][] => [
  ...readdirSync(src).map((name): [string, string] => [name, join(src, name)]).filter(([, dir]) => statSync(dir).isDirectory()),
  ['panel', join(root, 'packages/panel/src')],
  ['render-web', join(root, 'packages/render-web/src')],
];
const limitsFile = join(import.meta.dir, 'reui.json');
const RAW = new Set(['button', 'input', 'select', 'textarea', 'table']);
const NO_PART = new Set(['file', 'hidden', 'range']);

function* files(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* files(p);
    else if (/\.(tsx|css)$/.test(name) && !/\.test\.tsx$/.test(name)) yield p;
  }
}

/** Lines of raw controls in a TSX file. */
export function rawControls(text: string, name = 'x.tsx'): { line: number; tag: string }[] {
  const file = ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const hits: { line: number; tag: string }[] = [];
  const visit = (n: ts.Node): void => {
    if ((ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) && ts.isIdentifier(n.tagName) && RAW.has(n.tagName.text)) {
      const type = n.attributes.properties.find((a): a is ts.JsxAttribute => ts.isJsxAttribute(a) && a.name.getText(file) === 'type')?.initializer;
      if (!(type && ts.isStringLiteral(type) && NO_PART.has(type.text))) hits.push({ line: file.getLineAndCharacterOfPosition(n.getStart(file)).line + 1, tag: n.tagName.text });
    }
    ts.forEachChild(n, visit);
  };
  visit(file);
  return hits;
}

/** Lines of fixed colours in a CSS file. */
export function fixedColors(text: string): { line: number; color: string }[] {
  const blank = (s: string) => s.replace(/[^\n]/g, ' ');
  let css = text.replace(/\/\*[\s\S]*?\*\//g, blank).replace(/url\((?:"[^"]*"|'[^']*'|[^)]*)\)/g, blank);
  // Fallbacks: the innermost var( … ) first.
  for (let before = ''; before !== css; ) {
    before = css;
    css = css.replace(/var\([^()]*\)/g, blank);
  }
  css = css.replace(/(^|[;{\s])--[\w-]+\s*:[^;}]*/g, (m) => blank(m));
  const hits: { line: number; color: string }[] = [];
  css.split('\n').forEach((l, i) => {
    // Values only: an id selector (#wpbody) is not a colour.
    for (const v of l.matchAll(/:([^;{}]*)(?=[;}]|$)/g)) for (const c of v[1]?.match(/#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/gi) ?? []) hits.push({ line: i + 1, color: c });
  });
  return hits;
}

function measure(only: string[]): { modules: Record<string, Count>; lines: string[] } {
  const modules: Record<string, Count> = {};
  const lines: string[] = [];
  for (const [mod, dir] of places().sort(([a], [b]) => a.localeCompare(b))) {
    if (only.length && !only.includes(mod)) continue;
    const n: Count = { raw: 0, colors: 0 };
    for (const f of files(dir)) {
      const text = readFileSync(f, 'utf8');
      const hits = f.endsWith('.css') ? fixedColors(text).map((h) => [h.line, h.color] as const) : rawControls(text, f).map((h) => [h.line, `<${h.tag}>`] as const);
      n[f.endsWith('.css') ? 'colors' : 'raw'] += hits.length;
      for (const [line, what] of hits) lines.push(`${relative(root, f)}:${line} ${what}`);
    }
    if (n.raw || n.colors) modules[mod] = n;
  }
  return { modules, lines };
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const only = args.filter((a) => !a.startsWith('--'));
  const { modules, lines } = measure(only);
  const limits: Record<string, Count> = existsSync(limitsFile) ? (JSON.parse(readFileSync(limitsFile, 'utf8')) as Record<string, Count>) : {};
  if (args.includes('--update')) {
    writeFileSync(limitsFile, JSON.stringify(modules, null, 2) + '\n');
    console.log(`tools/ui/reui.json: ${Object.keys(modules).length} modules with something left`);
  } else if (args.includes('--check')) {
    const over = Object.entries(modules).flatMap(([m, n]) => (['raw', 'colors'] as const).filter((k) => n[k] > (limits[m]?.[k] ?? 0)).map((k) => `${m}: ${k} ${n[k]}, allowed ${limits[m]?.[k] ?? 0}`));
    if (over.length) {
      console.error(over.join('\n') + '\n\nUse the parts of @fluxwp/ui/reui and --flux-* colours (docs/flx-admin/TEMA.md). See them: bun tools/ui/reui.ts <module>');
      process.exit(1);
    }
    console.log(`ReUI: ${Object.values(modules).reduce((a, n) => a + n.raw, 0)} raw controls and ${Object.values(modules).reduce((a, n) => a + n.colors, 0)} fixed colours left, none added`);
  } else {
    if (only.length) console.log(lines.join('\n'));
    console.table(modules);
  }
}
