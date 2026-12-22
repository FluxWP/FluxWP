// Parts used by more than one tab of the assistant page: counters, usage, diff, test state, small dialogs.
import { useState, type ReactNode } from 'react';
import type { FlxChatTestBackgroundFieldsFragment, FlxChatAiUsageFieldsFragment } from '@fluxwp/graphql/types';
import { Badge, Button, Input, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { ChatDialog, Note, useAdminUrl, useTexts, type T } from '../common';
import { ModelPicker } from '../ModelPicker';
import { lineDiff } from './diff';
import { useStudio, type Month } from './studio';

export type Usage = FlxChatAiUsageFieldsFragment;
export type Background = FlxChatTestBackgroundFieldsFragment;
export type BadgeKind = 'success-light' | 'warning-light' | 'destructive-light' | 'info-light' | 'secondary';

export const money = (c: number, estimated = false): string => (estimated ? '≈ ' : '') + '$' + (c === 0 ? '0' : c < 0.01 ? c.toFixed(5) : c.toFixed(4));
export const seconds = (ms: number, t: T): string => (ms < 1000 ? ms + ' ms' : t('{n} sec', { n: (ms / 1000).toFixed(1) }));

export function Stats({ children }: { children: ReactNode }) {
  return <dl className="flxca-stats">{children}</dl>;
}
export function Stat({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

/* ---------- usage ---------- */

export type Totals = Omit<Usage, 'context' | 'model'>;
export const noUsage: Totals = { tokensIn: 0, tokensOut: 0, calls: 0, cost: 0, estimated: false, cacheRead: 0, cacheWrite: 0, fullCost: 0 };
export const addUsage = (a: Totals, b: Usage): Totals => ({
  tokensIn: a.tokensIn + b.tokensIn,
  tokensOut: a.tokensOut + b.tokensOut,
  calls: a.calls + b.calls,
  cost: a.cost + b.cost,
  estimated: a.estimated || b.estimated,
  cacheRead: a.cacheRead + b.cacheRead,
  cacheWrite: a.cacheWrite + b.cacheWrite,
  fullCost: a.fullCost + b.fullCost,
});

export function useUsageText(): (u: Usage) => string {
  const { t, num } = useTexts();
  return (u) => {
    const saved = u.fullCost - u.cost;
    return [
      '↑ ' + num(u.tokensIn) + ' ' + t('in'),
      '↓ ' + num(u.tokensOut) + ' ' + t('out'),
      money(u.cost, u.estimated),
      u.calls > 1 ? t('{n} requests', { n: num(u.calls) }) : '',
      u.model,
      u.cacheRead || u.cacheWrite ? '⚡ ' + t('cache {r} read, {w} written', { r: num(u.cacheRead), w: num(u.cacheWrite) }) : '',
      (u.cacheRead || u.cacheWrite) && Math.abs(saved) > 0.000001 ? (saved > 0 ? t('saved {c}', { c: money(saved) }) : t('first write +{c}', { c: money(-saved) })) : '',
    ]
      .filter(Boolean)
      .join(' · ');
  };
}

function partName(name: string, t: T): string {
  switch (name) {
    case 'prompt': return t('Instructions');
    case 'rules': return t('Rules');
    case 'info': return t('Tool map');
    case 'known': return t('Known facts');
    case 'staff': return t('Staff');
    case 'memory': return t('Memory');
    case 'reminders': return t('Reminders');
    case 'docs': return t('Documents');
    case 'tools': return t('Tool definitions');
    case 'history': return t('Chat history');
    case 'last': return t('Last message');
    case 'results': return t('Tool calls and results');
    default: return name;
  }
}

/** Usage of one answer; opens to show what the model's input was made of. */
export function UsageLine({ usage }: { usage: Usage }) {
  const { t, num } = useTexts();
  const text = useUsageText();
  const [open, setOpen] = useState(false);
  const c = usage.context;
  const sub = (title: string, list: { name: string; tokens: number }[]) =>
    list.length > 0 && (
      <p>
        <b>{title}</b> {list.map((x) => x.name + ' ' + num(x.tokens)).join(' · ')}
      </p>
    );
  return (
    <div className="flxca-usage">
      <span>{text(usage)}</span>
      {c && c.parts.length > 0 && (
        <Button type="button" variant="link" size="xs" aria-expanded={open} title={t('What the model input for this reply is made of')} onClick={() => setOpen(!open)}>
          {t('Context')}
        </Button>
      )}
      {c && open && (
        <div className="flxca-context">
          <p>{t('Input {n} tokens · {c} model calls', { n: num(c.total), c: c.calls })}</p>
          <div className="flxca-context__bar" aria-hidden="true">
            {c.parts.map((p, i) => (
              <span key={p.name} data-tone={i % 8} style={{ width: Math.max(0.5, p.percent) + '%' }} />
            ))}
          </div>
          <ul>
            {c.parts.map((p, i) => (
              <li key={p.name}>
                <i data-tone={i % 8} aria-hidden="true" />
                <span>{partName(p.name, t)}</span>
                <b>{num(p.percent, 1)}% · {num(p.tokens)}</b>
              </li>
            ))}
          </ul>
          {sub(t('Largest instruction sections:'), c.heads)}
          {sub(t('Largest tool definitions:'), c.tools)}
        </div>
      )}
    </div>
  );
}

/** Totals of the open conversation, the month's total and the model used only here. */
export function UsagePanel({ usage, model, onModel, fallback, extra }: { usage: Totals | Month; model: string; onModel: (id: string) => void; fallback: string; extra?: ReactNode }) {
  const { t, num } = useTexts();
  const { month } = useStudio();
  const u = { ...noUsage, ...usage };
  return (
    <div className="flxca-use">
      <Stats>
        <Stat value={num(u.tokensIn)} label={t('Input tokens')} />
        <Stat value={num(u.tokensOut)} label={t('Output tokens')} />
        <Stat value={money(u.cost, u.estimated)} label={t('Cost')} />
        <Stat value={num(u.calls)} label={t('Requests')} />
        {(u.cacheRead > 0 || u.cacheWrite > 0) && <Stat value={money(u.fullCost - u.cost)} label={t('Cache savings')} />}
      </Stats>
      <div className="flxca-use__model">
        <ModelPicker value={model} onChange={onModel} empty={t('Main model')} fallback={fallback} tools label={t('Model')} />
        {extra}
      </div>
      <p className="flxca-small">
        {t('This month total (all AI)')}: ↑ {num(month.tokensIn)} · ↓ {num(month.tokensOut)} · {money(month.cost)} · {t('{n} requests', { n: num(month.calls) })}
        <br />
        {t('Prices are input / output per 1M tokens (USD). The selected model is used only here.')}
      </p>
    </div>
  );
}

export function cacheLabel(mode: string, t: T): string {
  return mode === 'off' ? t('Closed') : mode === '5m' ? t('On, 5 minutes') : mode === '1h' ? t('On, 1 hour') : mode;
}
/** Claude cache of this test only; empty follows the settings. */
export function CacheSelect({ value, onChange, id }: { value: string; onChange: (v: string) => void; id?: string }) {
  const { t } = useTexts();
  const { data } = useStudio();
  return (
    <SelectField id={id} value={value} title={t('Claude prompt caching (only for Claude models with the Anthropic key)')} aria-label={t('Claude cache')} onValueChange={onChange}>
      <SelectOption value="">{t('Cache: from settings ({m})', { m: cacheLabel(data.cacheMode, t) })}</SelectOption>
      {['5m', '1h', 'off'].map((m) => (
        <SelectOption key={m} value={m}>{t('Cache: {m}', { m: cacheLabel(m, t) })}</SelectOption>
      ))}
    </SelectField>
  );
}

/* ---------- texts ---------- */

export function DiffView({ before, after }: { before: string; after: string }) {
  const { t } = useTexts();
  const d = lineDiff(before, after);
  return (
    <div className="flxca-diff">
      <p className="flxca-small">{t('{a} lines added, {d} lines removed', { a: d.added, d: d.removed })}</p>
      <div>
        {d.lines.map((l, i) => (
          <div key={i} className={'is-' + l.kind}>
            <span aria-hidden="true">{l.kind === 'add' ? '+' : l.kind === 'del' ? '−' : ''}</span>
            <span>{l.kind === 'add' ? <ins>{l.text || ' '}</ins> : l.kind === 'del' ? <del>{l.text || ' '}</del> : l.text || ' '}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function useCopy(): (text: string) => void {
  const { t } = useTexts();
  const { say, fail } = useStudio();
  return (text) => void navigator.clipboard.writeText(text).then(() => say(t('Copied')), fail);
}

/** Asks for one value (name of a session, a cost limit). */
export function AskDialog({ title, value, type = 'text', onSave, onClose }: { title: string; value: string; type?: 'text' | 'number'; onSave: (v: string) => void; onClose: () => void }) {
  const { t } = useTexts();
  const [text, setText] = useState(value);
  return (
    <ChatDialog title={title} onClose={onClose}>
      <form
        className="flxca-ask"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) onSave(text.trim());
        }}
      >
        <Input autoFocus type={type} step={type === 'number' ? '0.01' : undefined} min={type === 'number' ? '0.01' : undefined} value={text} aria-label={title} onChange={(e) => setText(e.currentTarget.value)} />
        <Button type="submit" disabled={!text.trim()}>{t('Save')}</Button>
      </form>
    </ChatDialog>
  );
}

export function TextDialog({ title, text, onClose }: { title: string; text: string; onClose: () => void }) {
  return (
    <ChatDialog title={title} className="is-wide" onClose={onClose}>
      <pre className="flxca-pre">{text}</pre>
    </ChatDialog>
  );
}

/* ---------- test state ---------- */

const record = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? { ...v } : {});
const word = (v: unknown): string => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');

/** Test state kept by the screen and sent back with every turn. PHP writes an empty map as []. */
export const toState = record;

/** "What the assistant knows" in the test chat and in a benchmark result. */
export function StateText({ state }: { state: unknown }) {
  const { t } = useTexts();
  const s = record(state);
  const order = record(s.order);
  const rows: [string, string][] = [
    [t('Address'), word(s.name)],
    [t('Full name'), word(s.full)],
    [t('Email'), word(s.email)],
    [t('Selected donation'), s.order && word(order.qty) ? word(order.qty) + ' × ' + (word(order.label) || word(order.option)) : ''],
    [t('Donation record'), word(s.donation) && word(s.donation) !== '0' ? '#' + word(s.donation) + ' · ' + t('test') : ''],
  ];
  return (
    <dl className="flxca-known">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value || '–'}</dd>
        </div>
      ))}
    </dl>
  );
}

const donationBadge = (status: string, t: T): [string, BadgeKind] =>
  status === 'pending' ? [t('Awaiting payment'), 'warning-light'] : status === 'completed' ? [t('Approved'), 'success-light'] : status === 'canceled' ? [t('Cancel'), 'destructive-light'] : [status, 'secondary'];

/** Donations, memory, reminders and verified contacts of a test. With onDonation their payment state can be changed (test only). */
export function BackgroundBox({ value: b, onDonation }: { value: Background | null; onDonation?: (index: number, status: string) => void }) {
  const { t } = useTexts();
  const verified = b ? [...b.phones.map((p) => '📱 ' + p), ...b.emails.map((p) => '✉ ' + p), ...(b.locked ? ['🔒 ' + t('Code verification locked for 24 hours')] : [])] : [];
  const part = (title: string, empty: string, items: ReactNode[]) => (
    <>
      <h3>{title}</h3>
      {items.length ? <ul className="flxca-bg">{items}</ul> : <p className="flxca-small">{empty}</p>}
    </>
  );
  return (
    <div>
      {b?.code && (
        <div className="flxca-code">
          <span>{t('Verification code (not sent, shown only here)')}</span>
          <b>{b.code.code}</b>
          <small>{b.code.to} · {b.code.channel} · {t('until {h}', { h: b.code.until })}</small>
        </div>
      )}
      {part(
        t('Test donations'),
        t('No donation in this test.'),
        (b?.donations ?? []).map((d) => {
          const [text, kind] = donationBadge(d.status, t);
          return (
            <li key={d.index}>
              <div className="flxca-bg__top">
                <b>#{d.databaseId}</b>
                <Badge variant={kind}>{text}</Badge>
                <span>{d.amount}</span>
              </div>
              <small>{(d.sample ? t('Sample past donation') + ' · ' : '') + [d.title, d.method, d.date].join(' · ')}</small>
              {onDonation && (
                <div className="flxca-links">
                  {d.status !== 'completed' && <Button type="button" variant="link" size="xs" onClick={() => onDonation(d.index, 'completed')}>{t('Mark as paid')}</Button>}
                  {d.status !== 'pending' && <Button type="button" variant="link" size="xs" onClick={() => onDonation(d.index, 'pending')}>{t('Set to pending')}</Button>}
                  {d.status !== 'canceled' && <Button type="button" variant="link" size="xs" className="is-danger" onClick={() => onDonation(d.index, 'canceled')}>{t('Cancel')}</Button>}
                </div>
              )}
            </li>
          );
        }),
      )}
      {part(t('Memory'), t('Nothing remembered yet.'), (b?.memory ?? []).map((m, i) => <li key={i}><b>{m.value}</b> {m.label}</li>))}
      {part(t('Scheduled'), t('No reminders set.'), [
        ...(b?.reminders ?? []).map((r, i) => (
          <li key={i}>
            <b>{r.title || r.task}</b>
            <small>{r.when + (r.next ? ' · ' + t('Next: {d}', { d: r.next }) : '')}</small>
          </li>
        )),
        ...(b?.reminderDraft ? [<li key="draft"><b>{t('Reminder awaiting approval')}</b><small className="is-lines">{b.reminderDraft}</small></li>] : []),
      ])}
      {part(t('Verified'), t('No verified number or e-mail.'), verified.map((x) => <li key={x}>{x}</li>))}
    </div>
  );
}

/** Loading, credit or on/off state of the assistant, with where to fix it. */
export function AssistantBanner({ cloud }: { cloud: { state: string; message: string; buyUrl: string; reconnectUrl: string } | undefined }) {
  const { t } = useTexts();
  const { data } = useStudio();
  const settings = <a href={useAdminUrl()('flx-chat-ayarlar&tab=ai')}>{t('Settings')}</a>;
  if (cloud?.message && (cloud.state === 'empty' || (!data.ready && ['off', 'unreachable', 'lost'].includes(cloud.state)))) {
    return (
      <Note kind="warning">
        {cloud.message}{' '}
        {cloud.state === 'empty' && cloud.buyUrl && <a href={cloud.buyUrl} target="_blank" rel="noopener noreferrer">{t('Buy credits')}</a>}
        {cloud.state === 'lost' && cloud.reconnectUrl && <a href={cloud.reconnectUrl}>{t('Sign in again')}</a>}
      </Note>
    );
  }
  if (!data.ready) return <Note kind="warning">{t('No AI key or model has been entered.')} {settings}</Note>;
  if (!data.enabled) return <Note kind="warning">{t('The assistant is off and does not reply to incoming messages.')}{data.problem && ' ' + data.problem} {settings}</Note>;
  if (data.testOnly) return <Note>{t('Test mode is on: the assistant only replies to test numbers.')} {settings}</Note>;
  return null;
}
