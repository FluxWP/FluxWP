// Flux AI › Scheduled tasks: the list with run now / pause / delete, and the form (instructions, skill, repeat,
// notifications with recipients, files). Everything goes over the flxAiTask* operations.
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { FlxAiRecipients, FlxAiTaskDelete, FlxAiTaskRun, FlxAiTaskSave, FlxAiTaskSetActive, FlxAiTasks, FlxAiTasksToggle } from '@fluxwp/graphql/operations';
import type { FlxAiRecipientFieldsFragment, FlxAiTaskFieldsFragment, FlxAiTaskOverviewFieldsFragment } from '@fluxwp/graphql/types';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { Bell, CalendarClock, Play, Plus, X } from 'lucide-react';
import { Check, DataTable, DatePicker, Empty, Loading, PageActions, type DataTableColumn } from '@fluxwp/ui';
import { Alert, AlertDescription, Badge, Button, DropdownMenuItem, Field, Input, SaveBar, SelectField, SelectOption, Stat, StatGroup, Textarea } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { BackLink, ConfirmDialog, Failed, Lead, NoticeBar, RowMenu, Section, errText, firstError, useAi, useLeaveGuard, type AiT, type Notice } from './common';

type Task = FlxAiTaskFieldsFragment;
type Overview = FlxAiTaskOverviewFieldsFragment;
type Recipient = FlxAiRecipientFieldsFragment;

const FREQS: [string, string][] = [
  ['daily', 'Every day'],
  ['weekdays', 'Weekdays'],
  ['weekly', 'Selected days of the week'],
  ['monthly', 'Every month'],
  ['hourly', 'Every few hours'],
  ['once', 'Once'],
];

function StateBadge({ task, t }: { task: Task; t: AiT['t'] }) {
  if (task.status === 'paused') return <Badge variant="secondary">{t('Paused')}</Badge>;
  if (task.status === 'done') return <Badge variant="secondary">{t('Done')}</Badge>;
  const map: Record<string, ['success-light' | 'info-light' | 'warning-light' | 'destructive-light', string]> = {
    ok: ['success-light', 'Completed'],
    running: ['info-light', 'Running'],
    approval: ['warning-light', 'Awaiting approval'],
    waiting: ['warning-light', 'Skipped: approval pending'],
    error: ['destructive-light', 'Error'],
  };
  const m = map[task.lastState];
  return m ? <Badge variant={m[0]}>{t(m[1])}</Badge> : <Badge variant="success-light">{t('Active')}</Badge>;
}

const EXAMPLES = [
  "Give me an AI briefing every morning at 9: yesterday's donations, new messages and anything that needs me.",
  'Every Monday at 10, review donors who have not given in 3 months and suggest who to call.',
  'Check the site speed every 6 hours and tell me only if something got worse.',
];

export function Tasks() {
  const { t, lang, num, usd, ms } = useAi();
  const host = useHost();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const [notice, setNotice] = useState<Notice | null>(null);
  const [editing, setEditing] = useState<Task | 'new' | null>(null);
  const [asking, setAsking] = useState<Task | null>(null);
  const q = useFlxQuery(FlxAiTasks, {});
  const key = flxQueryKey(scope, FlxAiTasks, {});
  const fail = (e: unknown) => setNotice({ kind: 'error', text: errText(e, t('The action could not be completed.')) });
  const refresh = () => qc.invalidateQueries({ queryKey: key });
  const check = (errors: { message: string }[] | undefined | null) => {
    if (errors?.length) {
      setNotice({ kind: 'error', text: errors.map((e) => e.message).join(' ') });
      return false;
    }
    return true;
  };
  const run = useFlxMutation(FlxAiTaskRun, {
    onSuccess: (r) => {
      if (check(r.flxAiTaskRun?.errors)) setNotice({ kind: 'success', text: t('The task will start in a few seconds. Its report appears in the task chat.') });
      refresh();
    },
    onError: fail,
  });
  const pause = useFlxMutation(FlxAiTaskSetActive, {
    onSuccess: (r) => {
      check(r.flxAiTaskSetActive?.errors);
      refresh();
    },
    onError: fail,
  });
  const del = useFlxMutation(FlxAiTaskDelete, {
    onSuccess: (r) => {
      if (check(r.flxAiTaskDelete?.errors)) setNotice({ kind: 'success', text: t('Task deleted. Its chat was kept.') });
      setAsking(null);
      refresh();
    },
    onError: fail,
  });
  const toggle = useFlxMutation(FlxAiTasksToggle, {
    onSuccess: (r) => {
      check(r.flxAiTasksToggle?.errors);
      refresh();
    },
    onError: fail,
  });

  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <Failed error={q.error} />;
  const o: Overview = q.data.flxAiTasks;
  const adminUrl = host.adminUrl ?? '';
  const chatUrl = (id: number) => `${adminUrl}admin.php?page=flx-ai-tasks&open=${id}`;
  const active = o.tasks.filter((x) => x.status === 'active');
  const busy = run.isPending || pause.isPending || del.isPending || toggle.isPending;

  if (editing)
    return (
      <>
        <NoticeBar notice={notice} onClose={() => setNotice(null)} t={t} />
        <TaskForm
          task={editing === 'new' ? null : editing}
          o={o}
          onCancel={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setNotice({ kind: 'success', text: t('Saved.') });
            refresh();
          }}
        />
      </>
    );

  const columns: DataTableColumn<Task>[] = [
    {
      id: 'task',
      label: t('Tasks'),
      minPreset: 'simple',
      className: 'flxai-col-wide',
      render: (k) => (
        <div className="flxai-cell">
          <span className="flxai-row">
            {k.chatId ? (
              <a className="flxai-title" href={chatUrl(k.id)}>
                {k.title}
              </a>
            ) : (
              <strong>{k.title}</strong>
            )}
            <StateBadge task={k} t={t} />
            {k.unread && <Badge variant="info-light">{t('New report')}</Badge>}
            {k.skill && <code>/{k.skill}</code>}
          </span>
          {!k.mine && <small>{t('Runs as %s', k.owner)}</small>}
          {!k.lastRun ? (
            <small>{k.prompt.split(/\s+/).slice(0, 30).join(' ')}</small>
          ) : k.lastError && k.lastState === 'error' ? (
            <small className="flxai-err">{k.lastError.slice(0, 300)}</small>
          ) : (
            <details className="flxai-details" open={k.unread}>
              <summary>
                {t('Last output')} <small>{k.lastRun.label}</small>
              </summary>
              {k.lastOutput ? <div className="flxai-prewrap">{k.lastOutput}</div> : <p className="flxai-note">{t('No details were kept for this run.')}</p>}
              {k.chatId > 0 && <a href={chatUrl(k.id)}>{t('Open in the AI chat: reasoning, tool calls and follow-up')}</a>}
            </details>
          )}
        </div>
      ),
    },
    {
      id: 'schedule',
      label: t('Repeat'),
      minPreset: 'simple',
      render: (k) => (
        <div className="flxai-cell">
          <span>{k.scheduleLabel}</span>
          {k.nextRun && k.status === 'active' && <small>{t('Next: %s', k.nextRun.label)}</small>}
        </div>
      ),
    },
    {
      id: 'runs',
      label: t('Runs'),
      minPreset: 'standard',
      render: (k) =>
        k.runs > 0 ? (
          <div className="flxai-cell">
            <span>{t('Runs: %s', num(k.runs))}</span>
            <small>{[k.avgMs ? t('avg. %s', ms(k.avgMs)) : '', k.cost > 0 ? usd(k.cost) : ''].filter(Boolean).join(' · ')}</small>
          </div>
        ) : (
          '—'
        ),
    },
    {
      id: 'notify',
      label: t('Notifications'),
      minPreset: 'standard',
      render: (k) =>
        k.notify.label ? (
          <span className="flxai-row is-tight">
            <Bell size={14} aria-hidden="true" /> {k.notify.label}
          </span>
        ) : (
          '—'
        ),
    },
    {
      id: 'actions',
      label: t('Actions'),
      minPreset: 'simple',
      locked: true,
      render: (k) => (
        <div className="flxai-row is-end is-tight">
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => run.mutate({ input: { id: k.id } })}>
            <Play aria-hidden="true" /> {t('Run now')}
          </Button>
          <RowMenu name={k.title} disabled={busy}>
            {k.chatId > 0 && (
              <DropdownMenuItem asChild>
                <a href={chatUrl(k.id)}>{t('Details')}</a>
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={() => pause.mutate({ input: { id: k.id, active: k.status !== 'active' } })}>{k.status === 'active' ? t('Pause') : t('Resume')}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setEditing(k)}>{t('Edit')}</DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onSelect={() => setAsking(k)}>
              {t('Delete')}
            </DropdownMenuItem>
          </RowMenu>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageActions>
        <Button type="button" variant="outline" disabled={busy} onClick={() => toggle.mutate({ input: { enabled: !o.enabled } })}>
          {o.enabled ? t('Turn off all tasks') : t('Turn on tasks')}
        </Button>
        <Button type="button" onClick={() => setEditing('new')}>
          <Plus aria-hidden="true" /> {t('New task')}
        </Button>
      </PageActions>
      <NoticeBar notice={notice} onClose={() => setNotice(null)} t={t} />
      <Lead text={t("Instructions the assistant runs on its own at set times: a daily briefing, a weekly donor review, a site performance check. Each task runs with its owner's permissions and writes its report to its own chat; changes wait for approval.")} />
      <StatGroup className="flxai-stats">
        <Stat label={t('Active')} value={num(active.length)} note={t('%s in total', num(o.tasks.length))} />
        <Stat label={t('Next run')} value={o.nextRun?.label ?? '—'} />
        <Stat label={t('Awaiting approval')} value={num(o.awaiting)} note={t('Across all your chats and tasks')} tone={o.awaiting > 0 ? 'warning' : 'default'} />
        <Stat label={t('Last check')} value={o.lastCheck?.label ?? '—'} note={o.enabled ? t('Checked every 5 minutes') : t('Tasks are turned off')} tone={o.enabled ? 'default' : 'warning'} />
      </StatGroup>
      {o.awaiting > 0 && (
        <Alert variant="warning" role="status" className="flxai-notice">
          <AlertDescription>
            <span>
              {t('%s actions are waiting for your approval.', num(o.awaiting))} <a href={`${adminUrl}admin.php?page=flx-ai-approvals`}>{t('Review approvals')}</a>
            </span>
          </AlertDescription>
        </Alert>
      )}
      <DataTable<Task>
        id="flxai-tasks"
        label={t('Tasks')}
        locale={lang}
        rows={o.tasks}
        rowId={(k) => String(k.id)}
        columns={columns}
        features={['resizing', 'reordering']}
        busy={busy}
        status={
          o.tasks.length === 0 ? (
            <>
              <Empty icon={<CalendarClock size={22} aria-hidden="true" />} title={t('No scheduled tasks yet.')} body={t('Add one here, or just tell the assistant, for example:')} />
              <ul className="flxai-examples">
                {EXAMPLES.map((ex) => (
                  <li key={ex}>“{t(ex)}”</li>
                ))}
              </ul>
            </>
          ) : undefined
        }
      />
      {o.tasks.length > 0 && <p className="flxai-note">{t('Tip: you can also create and change tasks from the chat, e.g. "move my daily briefing to 8:30 and add the weather".')}</p>}
      {asking && <ConfirmDialog title={t('Delete')} text={t('Delete the task "%s"? Its chat is kept.', asking.title)} action={t('Delete')} busy={del.isPending} onConfirm={() => del.mutate({ input: { id: asking.id } })} onClose={() => setAsking(null)} />}
    </>
  );
}

const rec = (r: Recipient) => ({ kind: r.kind, id: r.id, name: r.name, email: r.email, phone: r.phone, jid: r.jid, channels: r.channels });

function TaskForm({ task, o, onCancel, onSaved }: { task: Task | null; o: Overview; onCancel: () => void; onSaved: () => void }) {
  const { t } = useAi();
  const [err, setErr] = useState<{ text: string; field?: string } | null>(null);
  const [start] = useState(() => ({
    title: task?.title ?? '',
    prompt: task?.prompt ?? '',
    skill: task?.skill ?? '',
    freq: task?.schedule.freq ?? 'daily',
    time: task?.schedule.time ?? '09:00',
    days: task?.schedule.days ?? [1],
    day: task?.schedule.day ?? 1,
    every: task?.schedule.every ?? 6,
    at: (task?.schedule.at ?? '').replace(' ', 'T'),
    active: !task || task.status === 'active',
    mode: task?.notify.mode ?? 'important',
    panel: task?.notify.panel ?? true,
    email: task?.notify.email ?? false,
    wa: !!task?.notify.whatsapp,
    whatsapp: task?.notify.whatsapp ? '+' + task.notify.whatsapp : '',
    promo: task?.notify.promo ?? false,
    to: (task?.notify.to ?? []).map(rec),
    access: task?.workspace?.access === 'site' ? 'site' : 'workspace',
    folders: (task?.workspace?.folders ?? []).join('\n'),
  }));
  const [f, setF] = useState(start);
  const dirty = JSON.stringify(f) !== JSON.stringify(start);
  useLeaveGuard(dirty);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const save = useFlxMutation(FlxAiTaskSave, {
    onSuccess: (r) => {
      const e = firstError(r.flxAiTaskSave?.errors);
      if (e) return setErr(e);
      onSaved();
    },
    onError: (e) => setErr({ text: errText(e, t('The action could not be completed.')) }),
  });
  const submit = () =>
    save.mutate({
      input: {
        id: task?.id ?? null,
        title: f.title,
        prompt: f.prompt,
        skill: f.skill,
        active: f.active,
        schedule: { freq: f.freq, time: f.time, days: f.days, day: f.day, every: f.every, at: f.at },
        notify: { mode: f.mode, email: f.email, panel: f.panel, whatsapp: f.wa ? f.whatsapp : '', promo: f.promo, to: f.to },
        workspace: o.workspaceReady || task?.workspace ? { access: f.access, folders: f.folders.split('\n').map((x) => x.trim()).filter(Boolean) } : undefined,
      },
    });
  const wd = (d: number) => new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(new Date(2024, 0, d)); // 2024-01-01 is a Monday
  return (
    <>
      <BackLink label={t('Scheduled tasks')} onClick={onCancel} />
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Section title={task ? t('Edit task') : t('New task')}>
          {err && (
            <Alert variant="destructive">
              <AlertDescription>{err.text}</AlertDescription>
            </Alert>
          )}
          <Field layout="row" label={t('Name')}>
            <Input maxLength={190} value={f.title} placeholder={t('Daily AI briefing')} onChange={(e) => set('title', e.target.value)} />
          </Field>
          <Field layout="row" label={t('Instructions')} help={t('Written to the assistant as if you sent it in the chat. It uses the same tools (CRM, Donate, SEO, Speed…) with your permissions.')}>
            <Textarea rows={7} value={f.prompt} placeholder={t("Summarise yesterday's donations, unanswered messages and site issues. Keep it short, with headings.")} onChange={(e) => set('prompt', e.target.value)} />
          </Field>
          <Field layout="row" label={t('Skill')} help={t("The skill's instructions are added on every run, always in their latest version. The instructions above can stay short (e.g. \"only donations\").")}>
            <SelectField value={f.skill} onValueChange={(v) => set('skill', v)}>
              <SelectOption value="">{t('None')}</SelectOption>
              {o.skills.map((s) => (
                <SelectOption key={s.slug} value={s.slug}>
                  {s.name + (s.active ? '' : ' (' + t('Off') + ')')}
                </SelectOption>
              ))}
            </SelectField>
          </Field>
          <Field layout="row" label={t('Repeat')}>
            <SelectField value={f.freq} onValueChange={(v) => set('freq', v)}>
              {FREQS.map(([k, l]) => (
                <SelectOption key={k} value={k}>
                  {t(l)}
                </SelectOption>
              ))}
            </SelectField>
          </Field>
          {f.freq === 'weekly' && (
            <Field layout="row" group label={t('Days')}>
              <div className="flxai-checks">
                {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                  <Check key={d} checked={f.days.includes(d)} onChange={(v) => set('days', v ? [...f.days, d] : f.days.filter((x) => x !== d))}>
                    {wd(d)}
                  </Check>
                ))}
              </div>
            </Field>
          )}
          {f.freq === 'monthly' && (
            <Field layout="row" label={t('Day of month')} help={t('In shorter months the task runs on the last day.')}>
              <Input className="flxai-short" type="number" min={1} max={31} value={f.day} onChange={(e) => set('day', Number(e.target.value))} />
            </Field>
          )}
          {f.freq === 'hourly' && (
            <Field layout="row" group label={t('Every')}>
              <span className="flxai-unit">
                <Input className="flxai-short" type="number" min={1} max={24} aria-label={t('Every')} value={f.every} onChange={(e) => set('every', Number(e.target.value))} /> {t('hours')}
              </span>
            </Field>
          )}
          {f.freq !== 'once' && (
            <Field layout="row" label={t('Time')} help={t('Site time zone: %s.', o.timezone)}>
              <Input className="flxai-short" type="time" value={f.time} onChange={(e) => set('time', e.target.value)} />
            </Field>
          )}
          {f.freq === 'once' && (
            <Field layout="row" label={t('Date and time')}>
              <DatePicker time value={f.at} onChange={(v) => set('at', v)} />
            </Field>
          )}
          <Field layout="row" group label={t('Status')}>
            <Check checked={f.active} onChange={(v) => set('active', v)}>
              {t('Active')}
            </Check>
          </Field>
          <Field layout="row" label={t('Notify me')} help={t('"Important": the assistant decides there is something you should know now, an action waits for your approval, or the task failed.')}>
            <SelectField value={f.mode} onValueChange={(v) => set('mode', v)}>
              <SelectOption value="important">{t('Only when something important comes up')}</SelectOption>
              <SelectOption value="always">{t('After every run')}</SelectOption>
              <SelectOption value="none">{t('Never')}</SelectOption>
            </SelectField>
          </Field>
          <Field layout="row" group label={t('Channels')} help={o.whatsappReady ? undefined : t('WhatsApp needs Flux Mail with a WhatsApp connection.')}>
            <Check checked={f.panel} onChange={(v) => set('panel', v)}>
              {t('In the admin panel (badge on the menu)')}
            </Check>
            <Check checked={f.email} onChange={(v) => set('email', v)}>
              {t('By e-mail (%s)', o.ownerEmail)}
            </Check>
            <Check checked={f.wa} disabled={!o.whatsappReady} onChange={(v) => set('wa', v)}>
              {t('By WhatsApp')}
            </Check>
            {o.whatsappReady && f.wa && <Input className="flxai-medium" type="tel" aria-label="WhatsApp" value={f.whatsapp} placeholder="905321234567" onChange={(e) => set('whatsapp', e.target.value)} />}
          </Field>
          <Field layout="row" group label={t('Also notify')} help={t('People from Flux CRM, site users or WhatsApp groups. Pick a channel for each.')}>
            <Recipients to={f.to} channels={o.channels} onChange={(v) => set('to', v)} />
          </Field>
          <Field layout="row" group label={t('Promotional content')}>
            <Check checked={f.promo} onChange={(v) => set('promo', v)}>
              {t('Promotional content: skip people who opted out (STOP) and add an opt-out line')}
            </Check>
          </Field>
          {(o.workspaceReady || task?.workspace) && (
            <Field
              layout="row"
              group
              label={t('Files')}
              help={
                <>
                  {t('Allowed folders (one per line, relative to the site root)')}. {t("The task writes freely only in its own folder. Any change to other files waits for your approval as a change request. Other chats' folders, passwords and WordPress core are always off limits.")} {task?.workspace?.dir && <code>{task.workspace.dir}</code>}
                </>
              }
            >
              {!o.workspaceReady && <p className="flxai-note">{t('Install Flux Files to give tasks a workspace folder (reports, notes, drafts).')}</p>}
              <Check radio name="ws" checked={f.access === 'workspace'} onChange={() => set('access', 'workspace')}>
                {t('Only its own folder and the folders below')}
              </Check>
              <Check radio name="ws" checked={f.access === 'site'} onChange={() => set('access', 'site')}>
                {t('Can read all site files')}
              </Check>
              <Textarea rows={3} value={f.folders} placeholder="wp-content/uploads/raporlar" aria-label={t('Allowed folders (one per line, relative to the site root)')} onChange={(e) => set('folders', e.target.value)} />
            </Field>
          )}
          <SaveBar label={t('Save')} busyLabel={t('Saving…')} busy={save.isPending} dirty={dirty} dirtyLabel={t('Unsaved changes')}>
            <Button type="button" variant="outline" onClick={onCancel}>
              {t('Cancel')}
            </Button>
          </SaveBar>
        </Section>
      </form>
    </>
  );
}

function Recipients({ to, channels, onChange }: { to: ReturnType<typeof rec>[]; channels: Overview['channels']; onChange: (v: ReturnType<typeof rec>[]) => void }) {
  const { t } = useAi();
  const [term, setTerm] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setQ(term.trim()), 300);
    return () => clearTimeout(id);
  }, [term]);
  const res = useFlxQuery(FlxAiRecipients, { search: q }, { enabled: q.length > 1 });
  const avail = (['email', 'sms', 'whatsapp'] as const).filter((c) => channels[c]);
  const label: Record<string, string> = { email: t('E-mail'), sms: 'SMS', whatsapp: 'WhatsApp' };
  const add = (r: Recipient) => {
    if (to.some((x) => x.kind === r.kind && x.id === r.id && x.email === r.email && x.phone === r.phone && x.jid === r.jid)) return;
    const ch = r.kind === 'group' ? ['whatsapp'] : r.email && channels.email ? ['email'] : avail.filter((c) => (c === 'email' ? r.email : r.phone)).slice(0, 1);
    onChange([...to, { ...rec(r), channels: ch.length ? ch : ['email'] }]);
    setTerm('');
  };
  return (
    <div className="flxai-rcp">
      {to.map((r, i) => (
        <div key={i} className="flxai-row" role="group" aria-label={r.name}>
          <strong>{r.name}</strong>
          {r.kind === 'group' ? (
            <span className="flxai-note">WhatsApp</span>
          ) : (
            avail.map((c) => (
              <Check key={c} checked={r.channels.includes(c)} onChange={(v) => onChange(to.map((x, j) => (j === i ? { ...x, channels: v ? [...x.channels, c] : x.channels.filter((y) => y !== c) } : x)))}>
                {label[c]}
              </Check>
            ))
          )}
          <Button type="button" variant="ghost" size="icon-xs" title={t('Remove')} aria-label={t('Remove') + ' · ' + r.name} onClick={() => onChange(to.filter((_, j) => j !== i))}>
            <X aria-hidden="true" />
          </Button>
        </div>
      ))}
      <Input
        type="search"
        autoComplete="off"
        value={term}
        placeholder={t('Search name, e-mail, phone or group…')}
        aria-label={t('Add recipient')}
        onChange={(e) => setTerm(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.preventDefault(); // searching must not save the form around it
        }}
      />
      {q.length > 1 && res.data && (
        <div className="flxai-row">
          {res.data.flxAiRecipients.items.map((r, i) => (
            <Button key={i} type="button" variant="outline" size="sm" onClick={() => add(r)}>
              {r.name} <span className="flxai-note">{r.sub}</span>
            </Button>
          ))}
          {!res.data.flxAiRecipients.items.length && <span className="flxai-note">{t('No matches')}</span>}
        </div>
      )}
    </div>
  );
}
