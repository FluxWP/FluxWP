// bun test tools/fluxapp/scope-css.test.ts
import { describe, expect, test } from 'bun:test';
import { scopeSelector } from '../../apps/wp-embed/scope-css';

const scope = (selector: string): string => scopeSelector('.flux-root', selector, '.flux-root ' + selector);

describe('page conditions stay in front of the root', () => {
  test.each([
    ['html.flxa-dark .card', 'html.flxa-dark .flux-root .card'],
    ['html.flxa-dark', 'html.flxa-dark .flux-root'],
    ['body.flxa.flxa-has-bottom > .bar', 'body.flxa.flxa-has-bottom .flux-root > .bar'],
    ['html:not(.flxa-kb) body.flxa-has-bottom .bar', 'html:not(.flxa-kb) body.flxa-has-bottom .flux-root .bar'],
    ['html body.flxa .wrap', 'html body.flxa .flux-root .wrap'],
    ['html[dir="rtl"] .side', 'html[dir="rtl"] .flux-root .side'],
    ['body:has(.board) .foot', 'body:has(.board) .flux-root .foot'],
    [':is(body.flx-dark, html.flxa-dark) .pill', ':is(body.flx-dark, html.flxa-dark) .flux-root .pill'],
  ])('%s', (from, to) => expect(scope(from)).toBe(to));
});

describe('everything else goes inside the root', () => {
  test.each([
    ['.card', '.flux-root .card'],
    ['body', '.flux-root'],
    ['html .card', '.flux-root .card'],
    [':root', '.flux-root'],
    ['*', '.flux-root *, .flux-root'],
    ['.flux-root .card', '.flux-root .card'],
    [':is(.a, .b) .c', '.flux-root :is(.a, .b) .c'],
    ['.body-text', '.flux-root .body-text'],
  ])('%s', (from, to) => expect(scope(from)).toBe(to));
});
