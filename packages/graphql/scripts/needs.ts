// Which parts of the schema a shipped operation needs → plugins/<slug>/graphql/persisted-needs.json.
//
// Flux GraphQL reads it to register only those parts for a request (plugins/flx-graphql/includes/kit/parts.php):
// the full schema of every package is built in tens of milliseconds, a screen usually needs one or two of them.
//
// A part is a package slug, or one of
//   wp         the types of WordPress itself (WPGraphQL core: Post, User, MediaItem …)
//   settings   the types made from flx_settings_schema (FlxSettings…)
//   cart       the WooCommerce cart types of Flux GraphQL (FlxCart…)
//   panel      the types of the Flux GraphQL settings screen (FlxGraphql…)
// What Flux GraphQL always registers (root types, Node, FlxPerson, FlxUserError, scalars …) is not listed.
//
// The package an operation belongs to is always loaded, so only operations that need something else are written:
//   { "<sha256>": "flx-crm wp" }
// Pure functions over strings; file I/O stays in generate.ts.
import {
  getNamedType,
  isAbstractType,
  isInputObjectType,
  isInterfaceType,
  isIntrospectionType,
  isObjectType,
  isSpecifiedScalarType,
  isUnionType,
  Kind,
  parse,
  TypeInfo,
  typeFromAST,
  visit,
  visitWithTypeInfo,
  type GraphQLField,
  type GraphQLInputField,
  type GraphQLNamedType,
  type GraphQLSchema,
} from 'graphql';
import type { Operation } from './lib';
import { partOwner, type Part } from './parts';

export interface Ownership {
  /** Type name → owner ('' = core). */
  types: Map<string, string>;
  /** Type.field → owner. */
  fields: Map<string, string>;
}

/** Owners of all types and fields, read back from the schema parts. */
export function ownership(parts: Part[]): Ownership {
  const types = new Map<string, string>();
  const fields = new Map<string, string>();
  for (const part of parts) {
    const owner = partOwner(part.path);
    for (const def of parse(part.body, { noLocation: true }).definitions) {
      if (!('name' in def) || !def.name) continue;
      const name = def.name.value;
      const extension = def.kind.endsWith('Extension');
      if (!extension && def.kind !== Kind.DIRECTIVE_DEFINITION) types.set(name, owner);
      if ('fields' in def && def.fields) for (const f of def.fields) fields.set(`${name}.${f.name.value}`, owner);
    }
  }
  return { types, fields };
}

/** Types Flux GraphQL registers for every request, whatever it needs. */
const ALWAYS = new Set(['RootQuery', 'RootMutation', 'Node']);
const KIT = 'plugins/flx-graphql';

/** Part of Flux GraphQL's own schema a type (FlxCart…) or root field (flxCart…) belongs to; '' = always there. */
const kitPart = (name: string): string => (/^flxCart/i.test(name) ? 'cart' : /^flxGraphql/i.test(name) ? 'panel' : '');

export class Needs {
  /** Part → parts its types refer to. */
  private readonly references = new Map<string, Set<string>>();

  constructor(
    private readonly schema: GraphQLSchema,
    private readonly owners: Ownership,
  ) {
    for (const type of Object.values(schema.getTypeMap())) {
      if (isIntrospectionType(type) || isSpecifiedScalarType(type)) continue;
      const own = this.partOfType(type.name);
      for (const t of 'getInterfaces' in type ? type.getInterfaces() : []) this.refer(own, this.partOfType(t.name));
      if (isUnionType(type)) for (const t of type.getTypes()) this.refer(own, this.partOfType(t.name));
      if (!('getFields' in type)) continue;
      for (const field of Object.values<GraphQLField<unknown, unknown> | GraphQLInputField>(type.getFields())) {
        const from = this.partOfField(type.name, field.name);
        this.refer(from, this.partOfType(getNamedType(field.type).name));
        if ('args' in field) for (const a of field.args) this.refer(from, this.partOfType(getNamedType(a.type).name));
      }
    }
  }

  private refer(from: string, to: string): void {
    if (from === to || to === '') return;
    const set = this.references.get(from) ?? new Set<string>();
    set.add(to);
    this.references.set(from, set);
  }

  /** Part that registers a type; '' = always there. */
  partOfType(name: string): string {
    if (name.startsWith('__') || ALWAYS.has(name)) return '';
    if (name.startsWith('FlxSettings')) return 'settings';
    const owner = this.owners.types.get(name);
    if (owner === undefined) return ''; // A built-in scalar.
    if (owner === '') return name.startsWith('Flx') ? '' : 'wp';
    if (owner === KIT) return kitPart(name);
    return owner.split('/')[1] ?? '';
  }

  /** Part that registers a field; '' = always there. */
  partOfField(type: string, field: string): string {
    if (field.startsWith('__')) return '';
    if (type.startsWith('FlxSettings') || (ALWAYS.has(type) && field.startsWith('flxSettings'))) return 'settings';
    const owner = this.owners.fields.get(`${type}.${field}`);
    if (owner === undefined || owner === '') return ALWAYS.has(type) ? (type === 'Node' ? '' : 'wp') : this.partOfType(type);
    if (owner === KIT) return ALWAYS.has(type) ? kitPart(field) : this.partOfType(type);
    return owner.split('/')[1] ?? '';
  }

  /** Every part the operation needs, sorted. */
  of(op: Pick<Operation, 'document' | 'plugin'>): string[] {
    const parts = new Set<string>();
    const seen = new Set<string>();
    let abstract = false;
    const addPart = (p: string) => {
      if (p !== '') parts.add(p);
    };
    /** The type itself, the interfaces it implements, and for an input everything inside it (variables carry it). */
    const addType = (t: GraphQLNamedType | null | undefined): void => {
      if (!t || seen.has(t.name) || isSpecifiedScalarType(t)) return;
      seen.add(t.name);
      addPart(this.partOfType(t.name));
      if (isObjectType(t) || isInterfaceType(t)) for (const i of t.getInterfaces()) addPart(this.partOfType(i.name));
      if (isInputObjectType(t)) for (const f of Object.values(t.getFields())) addType(getNamedType(f.type));
      // Returned or matched as an interface: the answer can be any type that implements it.
      if (isAbstractType(t)) {
        abstract = true;
        for (const p of this.schema.getPossibleTypes(t)) addType(p);
      }
    };
    const info = new TypeInfo(this.schema);
    visit(
      parse(op.document),
      visitWithTypeInfo(info, {
        Field: (node) => {
          const parent = info.getParentType();
          const def = info.getFieldDef();
          if (!parent || !def || node.name.value.startsWith('__')) return;
          addPart(this.partOfField(parent.name, def.name));
          addType(getNamedType(def.type));
          for (const a of def.args) addType(getNamedType(a.type));
          // On an interface the record's own type answers: its field may be typed more narrowly.
          if (isAbstractType(parent)) {
            for (const p of this.schema.getPossibleTypes(parent)) {
              const own = p.getFields()[def.name];
              if (!own) continue;
              addPart(this.partOfField(p.name, def.name));
              addType(getNamedType(own.type));
            }
          }
        },
        VariableDefinition: (node) => {
          const type = typeFromAST(this.schema, node.type);
          if (type) addType(getNamedType(type));
        },
        InlineFragment: () => addType(getNamedType(info.getType() ?? undefined)),
        FragmentDefinition: () => addType(getNamedType(info.getType() ?? undefined)),
      }),
    );
    if (op.plugin !== 'flx-graphql') parts.add(op.plugin);
    // An interface or union makes graphql-php read every registered type once, with all types it refers to.
    if (abstract) {
      const queue = ['', ...parts];
      while (queue.length) {
        for (const to of this.references.get(queue.pop()!) ?? []) {
          if (parts.has(to)) continue;
          parts.add(to);
          queue.push(to);
        }
      }
    }
    return [...parts].sort();
  }
}

/** plugins/<slug>/graphql/persisted-needs.json contents, per plugin. */
export function needsManifests(schema: GraphQLSchema, parts: Part[], ops: Operation[]): Map<string, string> {
  const needs = new Needs(schema, ownership(parts));
  const by = new Map<string, Record<string, string>>();
  for (const op of ops) {
    const m = by.get(op.plugin) ?? {};
    by.set(op.plugin, m);
    const other = needs.of(op).filter((p) => p !== op.plugin);
    if (other.length) m[op.id] = other.join(' ');
  }
  const out = new Map<string, string>();
  for (const [plugin, m] of by) {
    out.set(plugin, JSON.stringify(Object.fromEntries(Object.entries(m).sort(([a], [b]) => a.localeCompare(b))), null, 2) + '\n');
  }
  return out;
}
