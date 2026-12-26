// The ⋮ menu's windows: assistant usage, contact memory, reminders, blocklist, export and clearing the history. They
// were on the classic screen; the server side (flx-chat/v1) is the same.
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { ApiClient, FlxcChat } from '@fluxwp/core';
import { Badge, Button, Field, Input, SelectField, SelectOption, Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { Check } from '@fluxwp/ui';
import { useHost } from '../host';
import type { WaEngine } from './engine';
import { Modal, fmt, store, useL, useUi, type L, type MenuItem } from './ui';

export type ToolKind = 'usage' | 'memory' | 'reminders' | 'block' | 'blocklist' | 'export' | 'clear';
export interface Tool {
  kind: ToolKind;
  chat?: FlxcChat;
}

interface Usage {
  today: UsageSum;
  all: UsageSum;
  days: (UsageSum & { day: string })[];
  replies: number;
  limit: number;
  limited: boolean;
}
interface UsageSum {
  calls: number;
  in: number;
  out: number;
  cost: number;
}
interface Memory {
  enabled: boolean;
  tokens: number;
  items: { id: number; key: string; value: string; kind: string; source: string; created: number; updated: number }[];
}
interface Reminder {
  id: number;
  title: string;
  task: string;
  when: string;
  who: string;
  status: string;
  next: number;
  runs: number;
  note: string;
  url: string;
}
interface Blocked {
  id: number;
  title: string;
  phone: string;
  email: string;
  reason: string;
  source: string;
  by: string;
  at: number;
}

const V1 = 'flx-chat/v1/';

/** Menu rows for one chat. Memory, reminders, the blocklist and clearing are for managers, as on the server. */
export function chatToolItems(c: FlxcChat, manage: boolean, L: L, open: (t: Tool) => void, unblock: (c: FlxcChat) => void): (MenuItem | null)[] {
  const person = !c.group;
  return [
    { icon: 'download', label: L('Sohbeti dışa aktar'), fn: () => open({ kind: 'export', chat: c }) },
    person ? { sep: true } : null,
    person ? { icon: 'ai', label: L('Asistan kullanımı'), fn: () => open({ kind: 'usage', chat: c }) } : null,
    person && manage ? { icon: 'memory', label: L('Kişi hafızası'), fn: () => open({ kind: 'memory', chat: c }) } : null,
    person && manage ? { icon: 'alarm', label: L('Hatırlatıcılar'), fn: () => open({ kind: 'reminders', chat: c }) } : null,
    manage ? { sep: true } : null,
    person && manage
      ? c.optout
        ? { icon: 'block', label: L('Kara listeden çıkar'), fn: () => unblock(c) }
        : { icon: 'block', danger: true, label: L('Kara listeye al (mesaj gönderme)'), fn: () => open({ kind: 'block', chat: c }) }
      : null,
    manage ? { icon: 'trash', danger: true, label: L('Sohbet geçmişini temizle'), fn: () => open({ kind: 'clear', chat: c }) } : null,
  ];
}

export async function unblockChat(client: ApiClient, engine: WaEngine, c: FlxcChat) {
  const r = await client<{ chat: FlxcChat }>(V1 + 'chats/' + c.id + '/unblock', { method: 'POST' });
  engine.upsert(r.chat);
}

export function ChatTool({ tool, engine, onClose, onCleared }: { tool: Tool; engine: WaEngine; onClose: () => void; onCleared: (id: number) => void }) {
  const c = tool.chat;
  switch (tool.kind) {
    case 'reminders':
      return <Reminders c={c} onClose={onClose} />;
    case 'blocklist':
      return <Blocklist engine={engine} onClose={onClose} />;
  }
  if (!c) return null;
  switch (tool.kind) {
    case 'usage':
      return <UsageBox c={c} engine={engine} onClose={onClose} />;
    case 'memory':
      return <MemoryBox c={c} onClose={onClose} />;
    case 'block':
      return <BlockBox c={c} engine={engine} onClose={onClose} />;
    case 'export':
      return <ExportBox c={c} onClose={onClose} />;
    case 'clear':
      return <ClearBox c={c} engine={engine} onClose={onClose} onCleared={onCleared} />;
  }
}

/** Runs a request; an error is shown and the buttons come back. */
function useRun() {
  const { toast } = useUi();
  const [busy, setBusy] = useState(false);
  const run = useCallback(
    async (fn: () => Promise<void>) => {
      setBusy(true);
      try {
        await fn();
      } catch (e) {
        toast((e as Error).message, 'err');
      } finally {
        setBusy(false);
      }
    },
    [toast],
  );
  return { busy, run, toast };
}

const when = (lang: string, ms: number) => {
  const f = fmt(lang);
  return ms ? f.long(ms) + ' ' + f.time(ms) : '';
};

function Row({ title, meta, body, note, actions }: { title: ReactNode; meta?: string; body?: string; note?: string; actions?: ReactNode }) {
  return (
    <li>
      <div className="flxc-tool-t">
        <strong>{title}</strong>
        {meta && <small>{meta}</small>}
      </div>
      {body && <p>{body}</p>}
      {note && <small>{note}</small>}
      {actions && <div className="flxc-tool-a">{actions}</div>}
    </li>
  );
}
const Act = ({ onClick, danger, disabled, children }: { onClick: () => void; danger?: boolean; disabled?: boolean; children: ReactNode }) => (
  <Button type="button" variant={danger ? 'destructive' : 'outline'} size="xs" disabled={disabled} onClick={onClick}>
    {children}
  </Button>
);

/* ---------- asistan kullanımı ---------- */

function UsageBox({ c, engine, onClose }: { c: FlxcChat; engine: WaEngine; onClose: () => void }) {
  const { L, lang } = useL();
  const { client } = useHost();
  const { busy, run, toast } = useRun();
  const [u, setU] = useState<Usage | null>(null);
  useEffect(() => void run(async () => setU(await client<Usage>(V1 + 'chats/' + c.id + '/usage'))), [client, c.id, run]);
  const n = (x: number) => new Intl.NumberFormat(lang).format(x);
  const usd = (x: number) => '$' + x.toFixed(x >= 1 ? 2 : 4);
  const reset = () =>
    run(async () => {
      const r = await client<{ usage: Usage; chat: FlxcChat }>(V1 + 'chats/' + c.id + '/usage/reset', { method: 'POST' });
      engine.upsert(r.chat);
      setU(r.usage);
      toast(L('Günlük sınır sıfırlandı'));
    });
  return (
    <Modal title={L('Asistan kullanımı') + ' · ' + c.title} onClose={onClose} foot={<Button type="button" variant="outline" disabled={busy || !u?.replies} onClick={() => void reset()}>{L('Günlük sınırı sıfırla')}</Button>}>
      {!u ? (
        <Wait busy={busy} />
      ) : (
        <>
          <p className="flxc-tool-n">
            <Badge variant={u.limited ? 'warning-light' : 'success-light'}>{u.replies + ' / ' + u.limit}</Badge> {u.limited ? L('Bugünkü cevap sınırı doldu, sohbet ekipte.') : L('Asistanın bugünkü cevapları')}
          </p>
          <Table className="flxc-tool-use">
            <TableHeader>
              <TableRow>
                <TableHead>{L('Gün')}</TableHead>
                <TableHead>{L('İstek')}</TableHead>
                <TableHead>{L('Giriş / çıkış token')}</TableHead>
                <TableHead>{L('Maliyet')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {u.days.map((d) => (
                <TableRow key={d.day}>
                  <TableCell>{new Intl.DateTimeFormat(lang, { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(d.day + 'T12:00:00'))}</TableCell>
                  <TableCell>{n(d.calls)}</TableCell>
                  <TableCell>{n(d.in) + ' / ' + n(d.out)}</TableCell>
                  <TableCell>{usd(d.cost)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell>{L('Toplam')}</TableCell>
                <TableCell>{n(u.all.calls)}</TableCell>
                <TableCell>{n(u.all.in) + ' / ' + n(u.all.out)}</TableCell>
                <TableCell>{usd(u.all.cost)}</TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </>
      )}
    </Modal>
  );
}

const Wait = ({ busy }: { busy: boolean }) => (busy ? <span className="flxc-spin" /> : null);

/* ---------- kişi hafızası ---------- */

function MemoryBox({ c, onClose }: { c: FlxcChat; onClose: () => void }) {
  const { L, lang } = useL();
  const { client } = useHost();
  const { busy, run, toast } = useRun();
  const [m, setM] = useState<Memory | null>(null);
  const [edit, setEdit] = useState<{ id: number; key: string; value: string; sum: boolean }>({ id: 0, key: '', value: '', sum: false });
  const [all, setAll] = useState(false);
  const path = V1 + 'memory/chat/' + c.id;
  useEffect(() => void run(async () => setM(await client<Memory>(path))), [client, path, run]);
  const clean = { id: 0, key: '', value: '', sum: false };
  const src: Record<string, string> = { bot: L('asistan'), summary: L('özet'), agent: L('ekip') };
  const save = () =>
    run(async () => {
      setM(await client<Memory>(path, { method: 'POST', body: { item: edit.id, key: edit.key, value: edit.value } }));
      setEdit(clean);
      toast(L('Kaydedildi'));
    });
  return (
    <Modal
      title={L('Kişi hafızası') + ' · ' + c.title}
      onClose={onClose}
      foot={
        <>
          {all ? (
            <>
              <Button type="button" variant="outline" onClick={() => setAll(false)}>{L('Vazgeç')}</Button>
              <Button
                type="button"
                variant="destructive"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    setM(await client<Memory>(path, { method: 'DELETE', query: { confirm: 'yes' } }));
                    setAll(false);
                    toast(L('Silindi'));
                  })
                }
              >
                {L('Evet, tüm hafızayı sil')}
              </Button>
            </>
          ) : (
            <>
              <Button type="button" variant="outline" disabled={busy || !m?.items.length} onClick={() => setAll(true)}>{L('Tümünü sil')}</Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    setM(await client<Memory>(path + '/summarize', { method: 'POST' }));
                    toast(L('Özet sıraya alındı'));
                  })
                }
              >
                {L('Şimdi özetle')}
              </Button>
            </>
          )}
        </>
      }
    >
      {!m ? (
        <Wait busy={busy} />
      ) : (
        <>
          <p className="flxc-tool-n">
            {m.enabled ? L('{n} kayıt · yaklaşık {t} token · asistan her cevapta okur', { n: m.items.length, t: m.tokens }) : L('Kişi hafızası ayarlardan kapalı; kayıtlar asistana gitmiyor.')}
          </p>
          <ul className="flxc-tool-l">
            {!m.items.length && <li className="is-empty">{L('Bu kişi için kayıt yok.')}</li>}
            {m.items.map((it) => {
              const sum = it.kind === 'summary';
              return (
                <Row
                  key={it.id}
                  title={sum ? L('Konuşma özeti') : it.key}
                  meta={when(lang, sum ? it.created : it.updated) + ' · ' + (src[it.source] ?? it.source)}
                  body={it.value}
                  actions={
                    <>
                      <Act onClick={() => setEdit({ id: it.id, key: sum ? L('Konuşma özeti') : it.key, value: it.value, sum })}>{L('Düzenle')}</Act>
                      <Act
                        danger
                        disabled={busy}
                        onClick={() =>
                          void run(async () => {
                            setM(await client<Memory>(V1 + 'memory/item/' + it.id, { method: 'DELETE' }));
                            if (edit.id === it.id) setEdit(clean);
                            toast(L('Silindi'));
                          })
                        }
                      >
                        {L('Sil')}
                      </Act>
                    </>
                  }
                />
              );
            })}
          </ul>
          <form
            className="flxc-tool-f"
            onSubmit={(e) => {
              e.preventDefault();
              if (edit.key.trim() && edit.value.trim()) void save();
            }}
          >
            <Field label={L('Bilgi')} help={L('Ör. eşinin adı')}>
              <Input value={edit.key} maxLength={120} disabled={edit.sum} onChange={(e) => setEdit({ ...edit, key: e.target.value })} />
            </Field>
            <Field label={L('Değer')}>
              <Input value={edit.value} maxLength={1500} onChange={(e) => setEdit({ ...edit, value: e.target.value })} />
            </Field>
            <div className="flxc-tool-a">
              <Button type="submit" size="sm" disabled={busy || !edit.key.trim() || !edit.value.trim()}>{edit.id ? L('Kaydet') : L('Hafızaya ekle')}</Button>
              {edit.id > 0 && <Button type="button" size="sm" variant="ghost" onClick={() => setEdit(clean)}>{L('Vazgeç')}</Button>}
            </div>
          </form>
        </>
      )}
    </Modal>
  );
}

/* ---------- hatırlatıcılar ---------- */

function Reminders({ c, onClose }: { c?: FlxcChat | undefined; onClose: () => void }) {
  const { L, lang } = useL();
  const host = useHost();
  const { client } = host;
  const { busy, run, toast } = useRun();
  const [r, setR] = useState<{ enabled: boolean; items: Reminder[] } | null>(null);
  const load = useCallback(async () => setR(await client(V1 + 'reminders', { query: c ? { chat: c.id } : {} })), [client, c]);
  useEffect(() => void run(load), [load, run]);
  const st: Record<string, string> = { active: L('Etkin'), paused: L('Durduruldu'), done: L('Bitti') };
  return (
    <Modal title={L('Hatırlatıcılar') + (c ? ' · ' + c.title : '')} onClose={onClose}>
      {!r ? (
        <Wait busy={busy} />
      ) : (
        <>
          <p className="flxc-tool-n">{r.enabled ? L('{n} hatırlatıcı', { n: r.items.length }) : L('Hatırlatıcılar ayarlardan kapalı; zamanı gelenler gönderilmez.')}</p>
          <ul className="flxc-tool-l">
            {!r.items.length && <li className="is-empty">{L('Hatırlatıcı yok. Kişi asistana "her ay bana hatırlat" gibi bir şey yazınca burada görünür.')}</li>}
            {r.items.map((it) => (
              <Row
                key={it.id}
                title={(c ? '' : it.who + ' · ') + it.title}
                meta={[it.when, st[it.status] ?? it.status, it.next ? L('Sonraki: {d}', { d: when(lang, it.next) }) : '', it.runs ? L('{n} kez gönderildi', { n: it.runs }) : ''].filter(Boolean).join(' · ')}
                body={it.task !== it.title ? it.task : ''}
                note={it.note}
                actions={
                  <>
                    {!c && it.url && <Act onClick={() => host.openUrl(it.url)}>{L('Sohbete git')}</Act>}
                    {it.status !== 'done' && (
                      <Act
                        disabled={busy}
                        onClick={() =>
                          void run(async () => {
                            await client(V1 + 'reminders/' + it.id, { method: 'POST', body: { status: it.status === 'active' ? 'paused' : 'active' } });
                            await load();
                          })
                        }
                      >
                        {it.status === 'active' ? L('Durdur') : L('Yeniden başlat')}
                      </Act>
                    )}
                    <Act
                      danger
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          await client(V1 + 'reminders/' + it.id, { method: 'DELETE' });
                          await load();
                          toast(L('Silindi'));
                        })
                      }
                    >
                      {L('Sil')}
                    </Act>
                  </>
                }
              />
            ))}
          </ul>
        </>
      )}
    </Modal>
  );
}

/* ---------- kara liste ---------- */

function BlockBox({ c, engine, onClose }: { c: FlxcChat; engine: WaEngine; onClose: () => void }) {
  const { L } = useL();
  const { client } = useHost();
  const { busy, run, toast } = useRun();
  const [reason, setReason] = useState('');
  const go = () =>
    run(async () => {
      const r = await client<{ chat?: FlxcChat }>(V1 + 'blocklist', { method: 'POST', body: { chat: c.id, reason } });
      if (r.chat) engine.upsert(r.chat);
      toast(L('Kara listeye alındı'));
      onClose();
    });
  return (
    <Modal title={L('Kara listeye al')} onClose={onClose} foot={<Button type="button" variant="destructive" disabled={busy} onClick={() => void go()}>{L('Kara listeye al')}</Button>}>
      <p className="flxc-tool-n">{L('{c} kişisine bundan sonra WhatsApp, e-posta ve SMS gitmez; asistan bu kişiyle konuşmaz. Kişinin yazdıkları yine panele düşer.', { c: c.title })}</p>
      <Field label={L('Neden')} help={L('Ör. kişi mesaj istemedi')}>
        <Input value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
    </Modal>
  );
}

function Blocklist({ engine, onClose }: { engine: WaEngine; onClose: () => void }) {
  const { L, lang } = useL();
  const { client } = useHost();
  const { busy, run, toast } = useRun();
  const [q, setQ] = useState('');
  const [add, setAdd] = useState({ phone: '', email: '' });
  const [r, setR] = useState<{ items: Blocked[]; total: number } | null>(null);
  const load = useCallback(async () => setR(await client(V1 + 'blocklist', { query: { q } })), [client, q]);
  useEffect(() => {
    const h = setTimeout(() => void run(load), q ? 300 : 0);
    return () => clearTimeout(h);
  }, [load, run, q]);
  const change = (fn: () => Promise<unknown>, ok: string) =>
    run(async () => {
      await fn();
      await load();
      void engine.sync();
      toast(ok);
    });
  return (
    <Modal title={L('Kara liste')} onClose={onClose}>
      <p className="flxc-tool-n">{L('Bu kişilere WhatsApp, e-posta ve SMS gitmez, asistan konuşmaz. "Bana mesaj atmayın" diyen kişiyi asistan kendisi ekler.')}</p>
      <Input type="search" aria-label={L('Telefon, e-posta ya da neden ara')} placeholder={L('Telefon, e-posta ya da neden ara')} value={q} onChange={(e) => setQ(e.target.value)} />
      {!r ? (
        <Wait busy={busy} />
      ) : (
        <ul className="flxc-tool-l">
          {!r.items.length && <li className="is-empty">{L('Kara liste boş.')}</li>}
          {r.items.map((it) => (
            <Row
              key={it.id}
              title={[it.title, it.phone, it.email].filter(Boolean).join(' · ') || L('Gizli numara (WhatsApp)')}
              meta={when(lang, it.at) + ' · ' + (it.source === 'bot' ? L('asistan') : it.by || L('ekip'))}
              body={it.reason}
              actions={<Act disabled={busy} onClick={() => void change(() => client(V1 + 'blocklist/' + it.id, { method: 'DELETE' }), L('Kara listeden çıkarıldı'))}>{L('Listeden çıkar')}</Act>}
            />
          ))}
        </ul>
      )}
      <form
        className="flxc-tool-f"
        onSubmit={(e) => {
          e.preventDefault();
          if (!add.phone.trim() && !add.email.trim()) return;
          void change(() => client(V1 + 'blocklist', { method: 'POST', body: { ...add, reason: L('Elle eklendi') } }), L('Kara listeye alındı')).then(() => setAdd({ phone: '', email: '' }));
        }}
      >
        <Field label={L('Telefon')}>
          <Input type="tel" value={add.phone} onChange={(e) => setAdd({ ...add, phone: e.target.value })} />
        </Field>
        <Field label={L('E-posta')}>
          <Input type="email" value={add.email} onChange={(e) => setAdd({ ...add, email: e.target.value })} />
        </Field>
        <div className="flxc-tool-a">
          <Button type="submit" size="sm" disabled={busy || (!add.phone.trim() && !add.email.trim())}>{L('Listeye ekle')}</Button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------- dışa aktar, temizle ---------- */

function ExportBox({ c, onClose }: { c: FlxcChat; onClose: () => void }) {
  const { L } = useL();
  const { client } = useHost();
  const { busy, run, toast } = useRun();
  const [format, setFormat] = useState(() => store('exp_fmt') || 'md');
  const [mask, setMask] = useState(true);
  const [notes, setNotes] = useState(true);
  const go = () =>
    run(async () => {
      const blob = await client<Blob>(V1 + 'chats/' + c.id + '/export', { method: 'POST', body: { format, mask, notes }, as: 'blob' });
      store('exp_fmt', format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'sohbet-' + c.id + '.' + format;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      toast(L('İndirme başladı'));
      onClose();
    });
  return (
    <Modal title={L('Sohbeti dışa aktar') + ' · ' + c.title} onClose={onClose} foot={<Button type="button" disabled={busy} onClick={() => void go()}>{L('İndir')}</Button>}>
      <Field label={L('Biçim')}>
        <SelectField value={format} onValueChange={setFormat}>
          <SelectOption value="md">{L('Metin (.md)')}</SelectOption>
          <SelectOption value="json">JSON</SelectOption>
        </SelectField>
      </Field>
      <Check checked={mask} onChange={setMask}>{L('Telefon ve e-postaları maskele')}</Check>
      <Check checked={notes} onChange={setNotes}>{L('Dahili notları ekle')}</Check>
    </Modal>
  );
}

function ClearBox({ c, engine, onClose, onCleared }: { c: FlxcChat; engine: WaEngine; onClose: () => void; onCleared: (id: number) => void }) {
  const { L, lang } = useL();
  const { client } = useHost();
  const { busy, run, toast } = useRun();
  const word = L('TEMİZLE');
  const [typed, setTyped] = useState('');
  const [keep, setKeep] = useState(true);
  const [forget, setForget] = useState(false);
  const ok = typed.trim().toLocaleUpperCase(lang) === word.toLocaleUpperCase(lang);
  const go = () =>
    run(async () => {
      const r = await client<{ deleted: number; chat: FlxcChat }>(V1 + 'chats/' + c.id + '/clear', { method: 'POST', body: { confirm: 'yes', keep_receipts: keep ? 1 : 0, forget_memory: forget ? 1 : 0 } });
      engine.upsert(r.chat);
      toast(L('{n} mesaj silindi', { n: r.deleted }));
      onClose();
      onCleared(c.id);
    });
  return (
    <Modal title={L('Sohbet geçmişini temizle')} onClose={onClose} foot={<Button type="button" variant="destructive" disabled={busy || !ok} onClick={() => void go()}>{L('Geçmişi kalıcı olarak sil')}</Button>}>
      <p className="flxc-tool-n">{L('{c} sohbetindeki tüm mesajlar ve dosyalar bu panelden kalıcı olarak silinir. Kişinin telefonundaki mesajlar silinmez. Geri alınamaz.', { c: c.title })}</p>
      <Check checked={keep} onChange={setKeep}>{L('Bağış kayıtlarına eklenmiş dekontları sakla')}</Check>
      <Check checked={forget} onChange={setForget}>{L('Kişi hafızasını da sil')}</Check>
      <Field label={L('Onaylamak için {w} yazın', { w: word })}>
        <Input value={typed} autoComplete="off" onChange={(e) => setTyped(e.target.value)} />
      </Field>
    </Modal>
  );
}
