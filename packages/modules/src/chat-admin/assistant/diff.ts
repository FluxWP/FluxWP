// Line diff of two instruction texts (longest common subsequence).
export type DiffLine = { kind: 'add' | 'del' | 'same' | 'gap'; text: string };

export function lineDiff(before: string, after: string): { lines: DiffLine[]; added: number; removed: number } {
  const a = before.split('\n');
  const b = after.split('\n');
  const width = b.length + 1;
  const len = new Uint32Array((a.length + 1) * width);
  const at = (i: number, j: number) => len[i * width + j] ?? 0;
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) len[i * width + j] = a[i] === b[j] ? at(i + 1, j + 1) + 1 : Math.max(at(i + 1, j), at(i, j + 1));
  }
  const all: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      all.push({ kind: 'same', text: a[i] ?? '' });
      i++;
      j++;
    } else if (j >= b.length || (i < a.length && at(i + 1, j) >= at(i, j + 1))) all.push({ kind: 'del', text: a[i++] ?? '' });
    else all.push({ kind: 'add', text: b[j++] ?? '' });
  }
  // Long unchanged parts are cut to two lines around a change.
  const lines: DiffLine[] = [];
  all.forEach((l, k) => {
    if (l.kind !== 'same' || all.slice(Math.max(0, k - 2), k + 3).some((x) => x.kind !== 'same')) lines.push(l);
    else if (lines.at(-1)?.kind !== 'gap') lines.push({ kind: 'gap', text: '⋯' });
  });
  return { lines, added: all.filter((l) => l.kind === 'add').length, removed: all.filter((l) => l.kind === 'del').length };
}
