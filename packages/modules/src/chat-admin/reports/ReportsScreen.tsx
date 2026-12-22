// Scheduled WhatsApp reports (wp-admin page flx-chat-raporlar): one card per report. Sending first saves the cards,
// because the server sends the saved report.
import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxChatReportAdd, FlxChatReportDelete, FlxChatReportPreview, FlxChatReports, FlxChatReportsSave, FlxChatReportSend } from '@fluxwp/graphql/operations';
import type { FlxChatReportAudience, FlxChatReportContent, FlxChatReportFreq, FlxChatReportPeriod, FlxChatReportsQuery } from '@fluxwp/graphql/types';
import { Check, confirmDialog, Empty, Loading, Screen } from '@fluxwp/ui';
import { Button, Input, SelectField, SelectOption, Textarea } from '@fluxwp/ui/reui';
import { Plus } from 'lucide-react';
import { useHost } from '../../host';
import { guardNavigation } from '../../leaveGuard';
import { Block, ChatAdminRoot, errorText, Field, Note, NoticeBar, payloadError, SaveBar, useTexts, type Notice } from '../common';

type Reports = FlxChatReportsQuery['flxChatReports'];
type Saved = Reports['rules'][number];
type Rule = Omit<Saved, 'recipientCount' | 'lastSent'>;
type Drafts = Record<string, Partial<Rule>>;

const rule = ({ id, title, active, audience, users, content, period, freq, weekday, monthday, time, motivation }: Saved): Rule => ({ id, title, active, audience, users, content, period, freq, weekday, monthday, time, motivation });

export function ReportsScreen() {
  return (
    <ChatAdminRoot>
      <ReportsPage />
    </ChatAdminRoot>
  );
}

function ReportsPage() {
  const host = useHost();
  const { t } = useTexts();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxChatReports, {});
  const [drafts, setDrafts] = useState<Drafts>({});
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState('');
  const [fresh, setFresh] = useState('');
  const save = useFlxMutation(FlxChatReportsSave, {});
  const add = useFlxMutation(FlxChatReportAdd, {});
  const del = useFlxMutation(FlxChatReportDelete, {});
  const send = useFlxMutation(FlxChatReportSend, {});
  const data = q.data?.flxChatReports;
  const dirty = Object.keys(drafts).length > 0;
  useEffect(() => (dirty ? guardNavigation() : undefined), [dirty]);
  // The new report's card comes into view; an old #rule link opens its card too.
  const ready = !!data;
  useEffect(() => {
    const id = fresh || window.location.hash.slice(1);
    if (ready && id) document.getElementById(id)?.scrollIntoView({ block: 'center' });
  }, [fresh, ready]);

  const put = (r: Reports | null | undefined) => {
    if (r) qc.setQueryData<FlxChatReportsQuery>(flxQueryKey(scope, FlxChatReports, {}), { flxChatReports: r });
  };
  const patch = (id: string, change: Partial<Rule>) => {
    setNotice(null);
    setDrafts((d) => ({ ...d, [id]: { ...d[id], ...change } }));
  };
  const edited = (r: Saved): Rule => ({ ...rule(r), ...drafts[r.id] });

  const store = async (): Promise<void> => {
    if (!dirty || !data) return;
    const { flxChatReportsSave: p } = await save.mutateAsync({ input: { rules: data.rules.filter((r) => drafts[r.id]).map(edited) } });
    const problem = payloadError(p, t);
    if (problem) throw new Error(problem);
    put(p?.reports);
    setDrafts({});
  };
  /** One action at a time; whatever it says ends in the notice. */
  const act = async (name: string, work: () => Promise<string>) => {
    setBusy(name);
    setNotice(null);
    try {
      setNotice({ kind: 'success', text: await work() });
    } catch (e) {
      setNotice({ kind: 'destructive', text: errorText(e, t) });
    }
    setBusy('');
  };

  const onAdd = () =>
    act('add', async () => {
      await store();
      const { flxChatReportAdd: p } = await add.mutateAsync({ input: {} });
      const problem = payloadError(p, t);
      if (problem) throw new Error(problem);
      put(p?.reports);
      setFresh(p?.id ?? '');
      return t('Saved.');
    });
  const onDelete = async (id: string) => {
    if (!(await confirmDialog(t('Delete this report?'), true))) return;
    await act('delete' + id, async () => {
      const { flxChatReportDelete: p } = await del.mutateAsync({ input: { id } });
      const problem = payloadError(p, t);
      if (problem) throw new Error(problem);
      put(p?.reports);
      setDrafts(({ [id]: _gone, ...rest }) => rest);
      return t('Saved.');
    });
  };
  const onSend = async (id: string, mode: 'TEST' | 'ALL') => {
    if (mode === 'ALL' && !(await confirmDialog(t('Send the report to all recipients now?')))) return;
    await act(mode + id, async () => {
      await store();
      let sent = 0;
      let after: number | null = 0;
      while (after !== null) {
        const r: Awaited<ReturnType<typeof send.mutateAsync>> = await send.mutateAsync({ input: { id, mode, after } });
        const p = r.flxChatReportSend;
        const problem = payloadError(p, t);
        if (problem) throw new Error(problem);
        sent += p?.sent ?? 0;
        after = p?.next ?? null;
        if (after !== null) setNotice({ kind: 'info', text: t('Sending… %1$d / %2$d', p?.done ?? 0, p?.total ?? 0) });
      }
      return t('%d messages sent.', sent);
    });
  };

  return (
    <Screen
      className="flxca flx-reui"
      icon={host.appIcon}
      title={t('WhatsApp reports')}
      subtitle={t('Scheduled donation reports for staff and managers; a short motivational line can be added at the end.')}
      actions={
        <Button type="button" disabled={!data || busy !== ''} onClick={() => void onAdd()}>
          <Plus size={16} />
          {t('New report')}
        </Button>
      }
      notice={<NoticeBar notice={notice} onClose={() => setNotice(null)} />}
    >
      {!data ? (
        q.isError ? <Note kind="destructive">{errorText(q.error, t)}</Note> : <Loading />
      ) : (
        <>
          {!data.on && <Note kind="destructive">{t('Reports need Flux Roles 1.1.0 and Flux Donations.')}</Note>}
          {!data.rules.length && <Empty title={t('No report yet')} />}
          {data.rules.map((r) => (
            <ReportCard key={r.id} saved={r} value={edited(r)} on={data.on} days={data.days} people={data.people} busy={busy} onChange={(c) => patch(r.id, c)} onSend={(mode) => void onSend(r.id, mode)} onDelete={() => void onDelete(r.id)} />
          ))}
          <p className="flxca-small">{t("The recipient's number comes from Users › Profile › WhatsApp number; permissions from Users › Roles and access (receive reports, view overall report, manage reports). Reports go out at the chosen time; without a server scheduler they are sent on the next site visit or chat panel use.")}</p>
          {data.rules.length > 0 && (
            <SaveBar
              dirty={dirty}
              busy={busy !== ''}
              onReset={() => setDrafts({})}
              onSave={() =>
                void act('save', async () => {
                  await store();
                  return t('Saved.');
                })
              }
            />
          )}
        </>
      )}
    </Screen>
  );
}

interface CardProps {
  saved: Saved;
  value: Rule;
  on: boolean;
  days: Reports['days'];
  people: Reports['people'];
  busy: string;
  onChange: (change: Partial<Rule>) => void;
  onSend: (mode: 'TEST' | 'ALL') => void;
  onDelete: () => void;
}

function ReportCard({ saved, value: v, on, days, people, busy, onChange, onSend, onDelete }: CardProps) {
  const { t } = useTexts();
  const audiences: [FlxChatReportAudience, string][] = [['RECEIVE', t('Everyone who can receive reports')], ['VIEW', t('Those who can see the overall report (managers)')], ['USERS', t('Selected people')]];
  const contents: [FlxChatReportContent, string][] = [['OWN', t("The person's own donations")], ['GENERAL', t('Overall totals + per staff')]];
  const periods: [FlxChatReportPeriod, string][] = [['TODAY', t('Today')], ['YESTERDAY', t('Yesterday')], ['WEEK', t('Last 7 days')], ['MONTH', t('This month')]];
  const freqs: [FlxChatReportFreq, string][] = [['DAILY', t('Every day')], ['WEEKLY', t('Every week')], ['MONTHLY', t('Every month')]];
  return (
    <Block id={v.id} className="flxca-report">
      <div className="flxca-line__head">
        <Input value={v.title} aria-label={t('Report name')} onChange={(e) => onChange({ title: e.currentTarget.value })} />
        <Check checked={v.active} onChange={(active) => onChange({ active })}>{t('Active')}</Check>
      </div>
      <div className="flxca-grid is-3">
        <Choice label={t('To')} value={v.audience} options={audiences} onChange={(audience) => onChange({ audience })} />
        <Choice label={t('Content')} value={v.content} options={contents} onChange={(content) => onChange({ content })} />
        <Choice label={t('Period')} value={v.period} options={periods} onChange={(period) => onChange({ period })} />
        <Choice label={t('Frequency')} value={v.freq} options={freqs} onChange={(freq) => onChange({ freq })} />
        {v.freq === 'WEEKLY' && <Choice label={t('Day of week')} value={String(v.weekday)} options={days.map((d): [string, string] => [String(d.value), d.label])} onChange={(d) => onChange({ weekday: Number(d) })} />}
        {v.freq === 'MONTHLY' && (
          <Field label={t('Day of month')} className="is-short">
            {(id) => <Input id={id} type="number" min={1} max={28} value={v.monthday || ''} onChange={(e) => onChange({ monthday: Number(e.currentTarget.value) })} />}
          </Field>
        )}
        <Field label={t('Time')} className="is-short">
          {(id) => <Input id={id} type="time" value={v.time} onChange={(e) => onChange({ time: e.currentTarget.value })} />}
        </Field>
      </div>
      {v.audience === 'USERS' && people.length > 0 && (
        <fieldset className="flxca-ticks">
          <legend>{t('Selected people')}</legend>
          <div className="flxca-people">
            {people.map((p) => (
              <Check key={p.databaseId} checked={v.users.includes(p.databaseId)} onChange={(yes) => onChange({ users: yes ? [...v.users, p.databaseId] : v.users.filter((x) => x !== p.databaseId) })}>
                {p.name}
                {!p.hasNumber && <small> ({t('no number')})</small>}
              </Check>
            ))}
          </div>
        </fieldset>
      )}
      <Field label={t('Motivational lines (one per line; one is added at random to each report)')}>
        {(id) => <Textarea id={id} rows={3} value={v.motivation} onChange={(e) => onChange({ motivation: e.currentTarget.value })} />}
      </Field>
      <p className="flxca-small">
        {t('%d recipients (with a registered number and permission).', saved.recipientCount)}
        {saved.lastSent && ' ' + t('Last sent: %s.', saved.lastSent.label)}
      </p>
      {on && <Preview value={v} />}
      <div className="flxca-actions">
        <Button type="button" variant="outline" disabled={busy !== ''} aria-busy={busy === 'TEST' + v.id} onClick={() => onSend('TEST')}>{t('Send me a test')}</Button>
        <Button type="button" variant="outline" disabled={busy !== ''} aria-busy={busy === 'ALL' + v.id} onClick={() => onSend('ALL')}>{t('Send to everyone now')}</Button>
        <Button type="button" variant="destructive" disabled={busy !== ''} onClick={onDelete}>{t('Delete')}</Button>
      </div>
    </Block>
  );
}

function Choice<V extends string>({ label, value, options, onChange }: { label: string; value: V; options: [V, string][]; onChange: (v: V) => void }) {
  return (
    <Field label={label}>
      {(id) => (
        <SelectField
          id={id}
          value={value}
          onValueChange={(next) => {
            const hit = options.find(([v]) => v === next);
            if (hit) onChange(hit[0]);
          }}
        >
          {options.map(([v, text]) => (
            <SelectOption key={v} value={v}>{text}</SelectOption>
          ))}
        </SelectField>
      )}
    </Field>
  );
}

/** The message as the viewer would get it, with what is typed now. */
function Preview({ value }: { value: Rule }) {
  const { t } = useTexts();
  const [open, setOpen] = useState(false);
  const [asked, setAsked] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setAsked(value), 600);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(value)]);
  const q = useFlxQuery(FlxChatReportPreview, { rule: asked }, { enabled: open, staleTime: 0, placeholderData: (last) => last });
  return (
    <details className="flxca-details" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{t('Preview (for you)')}</summary>
      {q.isError ? <Note kind="destructive">{errorText(q.error, t)}</Note> : q.data ? <pre className="flxca-pre">{q.data.flxChatReportPreview}</pre> : open && <Loading />}
    </details>
  );
}
