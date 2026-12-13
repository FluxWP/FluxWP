import { expect, test } from 'bun:test';
import { authRedirects } from '../src/platform/redirect';

const uri = 'fluxwp://oauth/callback';

test('accepts an exact deep link even if the browser never closes', async () => {
  const redirects = authRedirects(() => {});
  const attempt = redirects.prepare(uri);
  redirects.launch(() => new Promise(() => {}));
  expect(redirects.complete(uri + '-extra?code=wrong')).toBe(false);
  expect(redirects.complete(uri + '?code=ok')).toBe(true);
  expect((await attempt.wait()).searchParams.get('code')).toBe('ok');
  expect(redirects.complete(uri)).toBe(false);
});

test('a late browser completion cannot replace a newer approval', async () => {
  const redirects = authRedirects(() => {});
  const old = redirects.prepare(uri);
  redirects.launch(async () => ({ type: 'success', url: uri + '?code=old' }));
  const next = redirects.prepare(uri);
  await expect(old.wait()).rejects.toMatchObject({ code: 'cancelled' });
  redirects.launch(async () => ({ type: 'success', url: uri + '?code=new' }));
  expect((await next.wait()).searchParams.get('code')).toBe('new');
});

test('cancel, browser errors and invalid callbacks allow another attempt', async () => {
  const redirects = authRedirects(() => {});
  for (const type of ['cancel', 'error', 'success']) {
    const attempt = redirects.prepare(uri);
    redirects.launch(async () => {
      if (type === 'error') throw new Error('cannot open browser');
      return { type, url: 'other://oauth/callback' };
    });
    await expect(attempt.wait()).rejects.toBeInstanceOf(Error);
  }
});
