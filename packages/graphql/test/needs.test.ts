import { buildSchema } from 'graphql';
import { describe, expect, it } from 'vitest';
import { collectOperations } from '../scripts/lib';
import { Needs, needsManifests, ownership } from '../scripts/needs';
import { assembleSdl, splitSchema } from '../scripts/parts';

const sdl = `
schema { query: RootQuery mutation: RootMutation }
interface Node { id: ID! }
interface ContentNode { id: ID! title: String flxBlocks: FlxBlocks }
interface FlxPerson { name: String! }
type Post implements Node & ContentNode { id: ID! title: String flxBlocks: FlxBlocks flxSeo: FlxSeo }
type User implements Node { id: ID! name: String }
type FlxUserError { code: String! message: String! }
type FlxBlocks { html: String! }
type FlxSeo { title: String! }
type FlxSettings { general: String }
type FlxCart { total: String! }
type FlxGraphqlSettings { maxPage: Int! }
type FlxContact implements Node & FlxPerson { id: ID! name: String! }
type FlxHolder implements FlxPerson { name: String! contact: FlxContact }
type FlxTask implements Node { id: ID! title: String! owner: User person: FlxPerson contact: FlxContact }
type FlxTaskUpdatePayload { task: FlxTask errors: [FlxUserError!]! }
input FlxTaskUpdateInput { id: ID! contact: FlxContactInput }
input FlxContactInput { name: String }
type RootQuery {
  post(id: ID!): Post
  contentNode(id: ID!): ContentNode
  node(id: ID!): Node
  flxTask(id: ID!): FlxTask
  flxContact(id: ID!): FlxContact
  flxSettings: FlxSettings
  flxCart: FlxCart
  flxGraphqlSettings: FlxGraphqlSettings
}
type RootMutation { flxTaskUpdate(input: FlxTaskUpdateInput!): FlxTaskUpdatePayload }
`;

const KIT = 'plugins/flx-graphql';
const owners: Record<string, string> = {
  FlxPerson: KIT,
  FlxUserError: KIT,
  FlxSettings: KIT,
  FlxCart: KIT,
  FlxGraphqlSettings: KIT,
  'RootQuery.flxSettings': KIT,
  'RootQuery.flxCart': KIT,
  'RootQuery.flxGraphqlSettings': KIT,
  FlxBlocks: 'plugins/flx-blocks',
  'ContentNode.flxBlocks': 'plugins/flx-blocks',
  FlxSeo: 'plugins/flx-seo',
  'Post.flxSeo': 'plugins/flx-seo',
  FlxContact: 'plugins/flx-crm',
  FlxContactInput: 'plugins/flx-crm',
  'RootQuery.flxContact': 'plugins/flx-crm',
  FlxHolder: 'plugins/flx-certificates',
  FlxTask: 'plugins/flx-tasks',
  FlxTaskUpdatePayload: 'plugins/flx-tasks',
  FlxTaskUpdateInput: 'plugins/flx-tasks',
  'RootQuery.flxTask': 'plugins/flx-tasks',
  'RootMutation.flxTaskUpdate': 'plugins/flx-tasks',
};

const parts = splitSchema(sdl, owners);
const schema = buildSchema(assembleSdl(parts));
const needs = new Needs(schema, ownership(parts));
const of = (document: string, plugin = 'flx-tasks') => needs.of({ document, plugin });

describe('what a shipped operation needs', () => {
  it('is its own package when it stays inside it', () => {
    expect(of('query FlxA { flxTask(id: 1) { id title } }')).toEqual(['flx-tasks']);
    expect(of('query FlxA { flxTask(id: 1) { __typename } }')).toEqual(['flx-tasks']);
  });

  it('names the package of a field and of a type, also when only the type is returned', () => {
    expect(of('query FlxA { flxTask(id: 1) { contact { name } } }')).toEqual(['flx-crm', 'flx-tasks']);
    expect(of('query FlxA { flxContact(id: 1) { id } }')).toEqual(['flx-crm', 'flx-tasks']);
  });

  it('counts WordPress types as one part', () => {
    expect(of('query FlxA { flxTask(id: 1) { owner { name } } }')).toEqual(['flx-tasks', 'wp']);
    expect(of('query FlxA { post(id: 1) { title } }')).toEqual(['flx-tasks', 'wp']);
    expect(of('query FlxA { post(id: 1) { flxSeo { title } } }')).toEqual(['flx-seo', 'flx-tasks', 'wp']);
  });

  it('knows the generated settings, the cart and the settings screen of Flux GraphQL', () => {
    expect(of('query FlxA { flxSettings { general } }')).toEqual(['flx-tasks', 'settings']);
    expect(of('query FlxA { flxCart { total } }')).toEqual(['cart', 'flx-tasks']);
    expect(of('query FlxA { flxGraphqlSettings { maxPage } }', 'flx-graphql')).toEqual(['panel']);
  });

  it('follows the variables: an input brings the packages of its fields', () => {
    expect(of('mutation FlxA($input: FlxTaskUpdateInput!) { flxTaskUpdate(input: $input) { errors { code } } }')).toEqual(['flx-crm', 'flx-tasks']);
  });

  it('includes every type an interface can answer with, and what those types refer to', () => {
    // FlxPerson is a FlxContact (CRM) or a FlxHolder (certificates).
    expect(of('query FlxA { flxTask(id: 1) { person { name } } }')).toEqual(['flx-certificates', 'flx-crm', 'flx-tasks', 'wp']);
    // What another package adds to such a type (Post.flxSeo) comes with that package: nothing asks for it here.
    expect(of('query FlxA { contentNode(id: 1) { flxBlocks { html } } }', 'flx-blocks')).toEqual(['flx-blocks', 'wp']);
  });

  it('does not follow an interface a type merely implements', () => {
    // FlxContact implements FlxPerson, whose other type belongs to certificates.
    expect(of('query FlxA { flxContact(id: 1) { name } }', 'flx-crm')).toEqual(['flx-crm']);
  });

  it('does not list the package itself for an operation of Flux GraphQL', () => {
    expect(of('query FlxA { flxSettings { general } }', 'flx-graphql')).toEqual(['settings']);
  });
});

describe('persisted-needs.json', () => {
  it('lists only operations that need more than their own package', () => {
    const ops = collectOperations(schema, [
      { plugin: 'flx-tasks', path: 'plugins/flx-tasks/graphql/operations/a.graphql', body: 'query FlxTask { flxTask(id: 1) { title } }' },
      { plugin: 'flx-tasks', path: 'plugins/flx-tasks/graphql/operations/b.graphql', body: 'query FlxTaskOwner { flxTask(id: 1) { owner { name } contact { name } } }' },
      { plugin: 'flx-crm', path: 'plugins/flx-crm/graphql/operations/a.graphql', body: 'query FlxContact { flxContact(id: 1) { name } }' },
    ]);
    const out = needsManifests(schema, parts, ops);
    expect(JSON.parse(out.get('flx-tasks')!)).toEqual({ [ops.find((o) => o.name === 'FlxTaskOwner')!.id]: 'flx-crm wp' });
    // A package without such an operation still ships the file: that is how Flux GraphQL knows the list exists.
    expect(out.get('flx-crm')).toBe('{}\n');
  });

  it('refuses introspection in shipped operations', () => {
    const file = (body: string) => ({ plugin: 'flx-tasks', path: 'plugins/flx-tasks/graphql/operations/a.graphql', body });
    expect(() => collectOperations(schema, [file('query FlxA { __schema { types { name } } }')])).toThrow(/introspection/);
    expect(() => collectOperations(schema, [file('query FlxA { __type(name: "FlxTask") { name } }')])).toThrow(/introspection/);
  });
});
