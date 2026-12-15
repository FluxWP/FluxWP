import { describe, expect, it, vi } from 'vitest';
import { createClient } from '@fluxwp/core';
import { createGraphQLClient } from '../src/client';
import { FlxGraphQLError } from '../src/errors';
import type { FlxOperation } from '../src/operation';

const Tasks: FlxOperation<{ flxTasks: { id: string }[] }, { first?: number | null }> = {
  id: 'a'.repeat(64), name: 'FlxTasks', kind: 'query', plugin: 'flx-tasks', document: 'query FlxTasks($first: Int) { flxTasks(first: $first) { id } }',
};
const Save: FlxOperation<{ flxTaskSave: { errors: { code: string; message: string; field: string | null }[] } }, { input: { title: string } }> = {
  id: 'b'.repeat(64), name: 'FlxTaskSave', kind: 'mutation', plugin: 'flx-tasks', document: 'mutation FlxTaskSave($input: FlxTaskSaveInput!) { flxTaskSave(input: $input) { errors { code message field } } }',
};

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function setup(...responses: Response[]) {
  const f = vi.fn<typeof fetch>();
  for (const r of responses) f.mockResolvedValueOnce(r);
  const api = createClient({ siteUrl: 'https://x.org/blog', fetchImpl: f, getCredentials: async () => ({ token: 't' }) });
  return { f, gql: createGraphQLClient({ api }) };
}

describe('GraphQL client: failed HTTP answers', () => {
  it('a WordPress maintenance 503 (wp_die JSON) is an UNAVAILABLE error, never data', async () => {
    const { gql } = setup(
      json(503, { code: 'wp_die', message: 'Briefly unavailable for scheduled maintenance. Check back in a minute.', data: { status: 503 }, additional_errors: [] }),
    );
    await expect(gql.request(Tasks)).rejects.toMatchObject({ name: 'FlxGraphQLError', code: 'UNAVAILABLE', status: 503 });
  });

  it('an HTML 503 page is UNAVAILABLE', async () => {
    const { gql } = setup(new Response('<html><body>Maintenance</body></html>', { status: 503 }));
    await expect(gql.request(Tasks)).rejects.toMatchObject({ code: 'UNAVAILABLE', status: 503 });
  });

  it('a REST error without GraphQL errors keeps its HTTP meaning', async () => {
    const { gql } = setup(json(500, { code: 'internal_server_error', message: 'Critical error', data: { status: 500 } }));
    await expect(gql.request(Tasks)).rejects.toMatchObject({ code: 'INTERNAL', status: 500, message: 'Critical error' });
  });

  it('a 200 answer in the WordPress error shape is BAD_RESPONSE', async () => {
    const { gql } = setup(json(200, { code: 'wp_die', message: 'Nope', data: { status: 200 } }));
    await expect(gql.request(Tasks)).rejects.toMatchObject({ code: 'BAD_RESPONSE' });
  });

  it('a dropped connection is NETWORK', async () => {
    const f = vi.fn<typeof fetch>().mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const api = createClient({ siteUrl: 'https://x.org', fetchImpl: f, getCredentials: async () => null });
    await expect(createGraphQLClient({ api }).request(Tasks)).rejects.toMatchObject({ code: 'NETWORK', status: 0 });
  });

  it('a batch answered by maintenance falls back and fails each query cleanly', async () => {
    const m = () => json(503, { code: 'wp_die', message: 'Maintenance', data: { status: 503 } });
    const { gql } = setup(m(), m(), m());
    const a = gql.request(Tasks, { first: 1 });
    const b = gql.request(Tasks, { first: 2 });
    await expect(a).rejects.toMatchObject({ code: 'UNAVAILABLE' });
    await expect(b).rejects.toMatchObject({ code: 'UNAVAILABLE' });
  });
});

describe('GraphQL client', () => {
  it('reads with a persisted GET next to wp-json', async () => {
    const { f, gql } = setup(json(200, { data: { flxTasks: [{ id: '1' }] } }));
    const r = await gql.request(Tasks, { first: 5 });
    expect(r.flxTasks[0]?.id).toBe('1');
    const [url, init] = f.mock.calls[0]!;
    const u = new URL(String(url));
    expect(u.pathname).toBe('/blog/graphql');
    expect(init?.method).toBe('GET');
    expect(u.searchParams.get('queryId')).toBe(Tasks.id);
    expect(u.searchParams.get('variables')).toBe('{"first":5}');
    expect(u.searchParams.get('_locale')).toBe('user');
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer t');
  });

  it('writes with POST and returns payload errors as data', async () => {
    const { f, gql } = setup(json(200, { data: { flxTaskSave: { errors: [{ code: 'INVALID_INPUT', message: 'Title?', field: 'title' }] } } }));
    const r = await gql.request(Save, { input: { title: '' } });
    expect(r.flxTaskSave.errors[0]?.field).toBe('title');
    const init = f.mock.calls[0]![1]!;
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({ queryId: Save.id, operationName: 'FlxTaskSave', variables: { input: { title: '' } } });
  });

  it('sends the document once when the server does not know the id', async () => {
    const { f, gql } = setup(
      json(200, { errors: [{ message: 'unknown', extensions: { code: 'PERSISTED_QUERY_NOT_FOUND' } }] }),
      json(200, { data: { flxTasks: [] } }),
    );
    await expect(gql.request(Tasks)).resolves.toEqual({ flxTasks: [] });
    expect(JSON.parse(String(f.mock.calls[1]![1]!.body)).query).toBe(Tasks.document);
  });

  it('throws typed errors', async () => {
    const forbidden = setup(json(200, { data: { flxTasks: null }, errors: [{ message: 'No', path: ['flxTasks'], extensions: { code: 'FORBIDDEN' } }] }));
    await expect(forbidden.gql.request(Tasks)).rejects.toMatchObject({ name: 'FlxGraphQLError', code: 'FORBIDDEN', operation: 'FlxTasks' });

    const notAllowed = setup(json(400, { errors: [{ message: 'Not allowed', extensions: { code: 'QUERY_NOT_ALLOWED' } }] }));
    await expect(notAllowed.gql.request(Tasks)).rejects.toMatchObject({ code: 'QUERY_NOT_ALLOWED', status: 400 });

    // A proxy error page (502) means the site is not reachable right now: retried, not a broken answer.
    const html = setup(new Response('<html>', { status: 502 }));
    const e = await html.gql.request(Tasks).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(FlxGraphQLError);
    expect((e as FlxGraphQLError).code).toBe('UNAVAILABLE');
  });

  it('keeps partial data when only a nested field failed', async () => {
    const { gql } = setup(json(200, { data: { flxTasks: [{ id: '1' }] }, errors: [{ message: 'hidden', path: ['flxTasks', 0, 'owner'] }] }));
    await expect(gql.request(Tasks)).resolves.toEqual({ flxTasks: [{ id: '1' }] });
  });
});
