import { describe, expect, it, vi } from 'vitest';
import { createClient } from '../api/client';
import { loadReviewReceipt } from './bagis';

const siteUrl = 'https://site.test/blog';
const endpoint = '/flxb/v1/app/receipts/' + 'a'.repeat(64);
const signal = new AbortController().signal;

function client(contentType: string) {
  const fetchImpl = vi.fn<typeof fetch>(async () => new Response('data', { headers: { 'Content-Type': contentType } }));
  const api = createClient({ siteUrl, fetchImpl, getCredentials: async () => ({ token: 'test' }) });
  return { api, fetchImpl };
}

describe('review receipts', () => {
  it.each([
    { type: 'pdf', mime: 'application/pdf', url: siteUrl + '/wp-json' + endpoint },
    { type: 'image', mime: 'image/jpeg', url: siteUrl + '/?rest_route=' + encodeURIComponent(endpoint) },
  ] as const)('loads $type through the authenticated client', async ({ type, mime, url }) => {
    const { api, fetchImpl } = client(mime);
    const result = await loadReviewReceipt(api, { type, url }, signal);
    expect(result).toBeInstanceOf(Blob);
    expect(fetchImpl).toHaveBeenCalledWith(url, expect.objectContaining({
      signal, credentials: 'omit', headers: expect.objectContaining({ Authorization: 'Bearer test' }),
    }));
  });

  it('rejects foreign receipt links before sending anything', async () => {
    const { api, fetchImpl } = client('application/pdf');
    await expect(loadReviewReceipt(api, { type: 'pdf', url: 'https://other.test/wp-json' + endpoint }, signal)).rejects.toMatchObject({ code: 'foreign_url' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('never renders a sign-in page or sends a bearer token to a legacy URL', async () => {
    const { api, fetchImpl } = client('text/html');
    await expect(loadReviewReceipt(api, { type: 'pdf', url: siteUrl + '/?flxb_dekont=5&sig=x' }, signal)).rejects.toThrow('Invalid receipt');
    expect(new Headers(fetchImpl.mock.calls[0]?.[1]?.headers).has('Authorization')).toBe(false);
  });
});
