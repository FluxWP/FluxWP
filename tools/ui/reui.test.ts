import { describe, expect, test } from 'bun:test';
import { fixedColors, rawControls } from './reui';

describe('raw controls', () => {
  test('counts controls that have a shared part', () => {
    expect(rawControls('const x = <div><button type="button">a</button><input /><Input /><table></table></div>;').map((h) => h.tag)).toEqual(['button', 'input', 'table']);
  });
  test('leaves inputs without a part alone', () => {
    expect(rawControls('const x = <><input type="file" /><input type="hidden" /><input type="range" /></>;')).toEqual([]);
  });
});

describe('fixed colours', () => {
  test('counts a colour in a rule', () => {
    expect(fixedColors('.a{color:#fff;background:#1F2937}\n.b{border:1px solid #abc}')).toEqual([
      { line: 1, color: '#fff' },
      { line: 1, color: '#1F2937' },
      { line: 2, color: '#abc' },
    ]);
  });
  test('not a named colour, a fallback, a comment, an address or an id', () => {
    expect(fixedColors('.a{--wa:#25d366;color:var(--flux-text, var(--b, #111827))}/* #fff */\n#wpbody .b{mask:url("data:image/svg+xml,#fff")}\n#add:hover{color:inherit}')).toEqual([]);
  });
});
