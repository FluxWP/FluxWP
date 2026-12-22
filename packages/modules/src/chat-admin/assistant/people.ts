// People of the test chat. Each tab is one person; test records are shared between them, and a message sent to
// someone lands in that person's tab.
import { addUsage, noUsage, toState, type Background, type Totals, type Usage } from './parts';

export interface Call {
  turn: number;
  tool: string;
  args: unknown;
  result: unknown;
  ok: boolean;
}
export interface Attachment {
  id: number;
  name: string;
  mime: string;
  /** Data URL sent to the server; empty while it is prepared. */
  data: string;
  /** Picture shown in the chat; empty for documents. */
  thumb: string;
}
export interface Contact {
  name: string;
  phone: string;
}
export interface Line {
  id: number;
  role: 'user' | 'assistant' | 'trace';
  /** What the model gets. */
  content: string;
  /** What the screen shows, when it differs. */
  show?: string;
  /** Written by the server or an automation, not by the model. */
  auto?: boolean;
  /** Tab the message came from. */
  from?: string;
  /** A line of the screen (an error); the model does not get it. */
  local?: boolean;
  image?: string;
  files?: Attachment[];
  contact?: Contact;
  downloads?: { name: string; data: string }[];
  calls?: Call[];
  usage?: Usage;
}
export interface Person {
  id: number;
  label: string;
  role: string;
  name: string;
  phone: string;
  userId: number;
  tail: string;
  think: string;
  trace: boolean;
  lines: Line[];
  state: Record<string, unknown>;
  calls: Call[];
  turn: number;
  usage: Totals;
  background: Background | null;
  unread: number;
}
export interface Room {
  people: Person[];
  current: number;
  shared: Record<string, unknown>;
}
export interface Out {
  to: string;
  name: string;
  role: string;
  text: string;
}

let seq = 0;
export const nextId = (): number => ++seq;
/** Last ten digits: how two spellings of a number are matched. */
export const tail10 = (phone: string): string => phone.replace(/\D/g, '').slice(-10);

export function newPerson(p: Partial<Person> & { label: string }): Person {
  const phone = p.phone ?? '';
  return {
    role: 'donor', name: '', userId: 0, think: 'role', trace: false, ...p,
    phone, tail: p.tail || tail10(phone), id: nextId(),
    lines: [], state: {}, calls: [], turn: 0, usage: noUsage, background: null, unread: 0,
  };
}
export const newRoom = (label: string): Room => {
  const first = newPerson({ label });
  return { people: [first], current: first.id, shared: {} };
};
/** Same people, empty chats and records. */
export const resetRoom = (r: Room): Room => {
  const people = r.people.map((p) => newPerson(p));
  return { people, current: people[r.people.findIndex((p) => p.id === r.current)]?.id ?? people[0]?.id ?? 0, shared: {} };
};
export const patchPerson = (r: Room, id: number, change: (p: Person) => Person): Room => ({ ...r, people: r.people.map((p) => (p.id === id ? change(p) : p)) });
export const addLine = (r: Room, id: number, line: Omit<Line, 'id'>): Room => patchPerson(r, id, (p) => ({ ...p, lines: [...p.lines, { ...line, id: nextId() }] }));

/** State of a turn: the person's own state, the shared records and who is writing. */
export function turnState(p: Person, shared: Record<string, unknown>, sharedKeys: string[]): Record<string, unknown> {
  const s: Record<string, unknown> = { ...p.state };
  for (const k of [...sharedKeys, 'sim_name', 'sim_phone', 'as_user']) delete s[k];
  for (const k of sharedKeys) if (shared[k] !== undefined) s[k] = shared[k];
  return { ...s, think: p.think, trace: p.trace ? 1 : 0, sim_role: p.role, ...(p.name && { sim_name: p.name }), ...(p.phone && { sim_phone: p.phone }), ...(p.userId && { as_user: p.userId }) };
}
export function takeShared(shared: Record<string, unknown>, state: Record<string, unknown>, sharedKeys: string[]): Record<string, unknown> {
  const next = { ...shared };
  for (const k of sharedKeys) if (state[k] !== undefined) next[k] = state[k];
  return next;
}

/** Messages to other people go to their tab; a tab is opened for someone new. */
export function deliver(r: Room, list: Out[], from: string, roleName: (role: string) => string): Room {
  let room = r;
  for (const o of list) {
    const tail = tail10(o.to);
    let to = tail ? room.people.find((p) => p.tail === tail) : undefined;
    if (!to) {
      const phone = o.to && !o.to.startsWith('+') ? '+' + o.to : o.to;
      const role = o.role || 'donor';
      to = newPerson({ role, label: o.name || phone || roleName(role), name: o.name, phone, tail });
      room = { ...room, people: [...room.people, to] };
    }
    const { id } = to;
    room = patchPerson(room, id, (p) => ({
      ...p,
      ...(!p.name && o.name && { name: o.name, label: o.name }),
      lines: [...p.lines, { id: nextId(), role: 'assistant', content: o.text, auto: true, from }],
      unread: id === room.current ? 0 : p.unread + 1,
    }));
  }
  return room;
}

/** Changes the payment state of a test donation everywhere it is kept. The assistant sees it in the next message. */
export function setDonation(r: Room, index: number, status: string): Room {
  const change = (state: Record<string, unknown>): Record<string, unknown> => {
    const list = state.tdons;
    if (Array.isArray(list)) return { ...state, tdons: list.map((d: unknown, i) => (i === index ? { ...toState(d), status } : d)) };
    return state;
  };
  return {
    ...r,
    shared: change(r.shared),
    people: r.people.map((p) => ({
      ...p,
      state: change(p.state),
      background: p.background && { ...p.background, donations: p.background.donations.map((d) => (d.index === index ? { ...d, status } : d)) },
    })),
  };
}
export const withUsage = (p: Person, u: Usage | null | undefined): Totals => (u ? addUsage(p.usage, u) : p.usage);
