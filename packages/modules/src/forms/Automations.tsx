// Forms › Automations: the flow list with the ready-made donation flow, and the run log
// (flxFormsAutomations / flxFormsAutomationRuns). One flow opens the editor (FlowEditor).
import { Fragment, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ClipboardList, CreditCard, Plus, Sprout, Workflow, Zap } from 'lucide-react';
import type { FlxFormsAutomationRunsQuery, FlxFormsAutomationsQuery } from '@fluxwp/graphql/types';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import {
  FlxFormsAutomationDefault,
  FlxFormsAutomationDelete,
  FlxFormsAutomationDonationForm,
  FlxFormsAutomationDuplicate,
  FlxFormsAutomationRuns,
  FlxFormsAutomationRunsClear,
  FlxFormsAutomationToggle,
  FlxFormsAutomations,
} from '@fluxwp/graphql/operations';
import { Check, DataTable, Loading, PageActions, usePageHead, type DataTableColumn } from '@fluxwp/ui';
import { Button, DropdownMenuItem, DropdownMenuSeparator, Segmented } from '@fluxwp/ui/reui';
import { ConfirmDialog, EmptyBox, Note, RowMenu, Section, StatusBadge, type Tone } from '../parts';
import { FormsError, copyText, errorText, follow, payloadError, useForms } from './common';
import { FlowEditor, actionLabel } from './FlowEditor';

type Flow = FlxFormsAutomationsQuery['flxFormsAutomations']['flows'][number];
type Run = NonNullable<FlxFormsAutomationRunsQuery['flxFormsAutomationRuns']>[number];

export function AutomationsPage({ flow, tab }: { flow: number; tab: string }) {
  if (flow) return <FlowEditor id={flow} />;
  return <AutomationsList runs={tab === 'runs'} />;
}

function AutomationsList({ runs }: { runs: boolean }) {
  const { t, go, num } = useForms();
  const q = useFlxQuery(FlxFormsAutomations, {});
  const d = q.data?.flxFormsAutomations;
  usePageHead(t('Automations'), t('Run steps automatically after a form is submitted or a payment is completed: create and send certificates, show them on the thank-you screen, e-mail, webhook.'));
  if (q.isError) return <FormsError error={q.error} retry={() => void q.refetch()} />;
  if (!d) return <Loading />;
  return (
    <>
      <PageActions>
        <Button type="button" onClick={() => go('automations', { flow: -1 })}>
          <Plus aria-hidden="true" />
          {t('New automation')}
        </Button>
      </PageActions>
      {!d.certAvailable ? (
        <Note kind="warn">
          <strong>{t('Flux Certificates is not active.')}</strong> {t('Certificate steps are disabled until the Flux Certificates plugin is activated. E-mail and webhook steps keep working.')}
        </Note>
      ) : null}
      <Segmented
        aria-label={t('Automations')}
        value={runs ? 'runs' : 'flows'}
        onValueChange={(tab) => go('automations', tab === 'runs' ? { tab } : undefined)}
        options={[
          { value: 'flows', label: t('Flows') },
          {
            value: 'runs',
            label: (
              <>
                {t('Run log')} <small className="flxpt-tabular">{num(d.runCount)}</small>
              </>
            ),
          },
        ]}
      />
      {runs ? <RunLog max={d.maxRuns} /> : <Flows d={d} busy={q.isFetching} />}
    </>
  );
}

function Flows({ d, busy }: { d: FlxFormsAutomationsQuery['flxFormsAutomations']; busy: boolean }) {
  const { t, toast, go, num } = useForms();
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  const toggle = useFlxMutation(FlxFormsAutomationToggle);
  const dup = useFlxMutation(FlxFormsAutomationDuplicate);
  const [deleting, setDeleting] = useState<Flow | null>(null);
  const del = useFlxMutation(FlxFormsAutomationDelete);
  const def = useFlxMutation(FlxFormsAutomationDefault);
  const donation = useFlxMutation(FlxFormsAutomationDonationForm);
  const refresh = () => void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxFormsAutomations) });
  const run = async (fn: () => Promise<ReadonlyArray<{ message: string }> | undefined | null>, ok?: string) => {
    try {
      const err = payloadError(await fn());
      if (err) throw new Error(err);
      if (ok) toast(ok);
      refresh();
      return true;
    } catch (e) {
      toast(errorText(e, t('Something went wrong.')), 'error');
      return false;
    }
  };
  const setEnabled = (f: Flow, enabled: boolean) => {
    qc.setQueryData(flxQueryKey(scope, FlxFormsAutomations, {}), { flxFormsAutomations: { ...d, flows: d.flows.map((x) => (x.id === f.id ? { ...x, enabled } : x)) } });
    void run(async () => (await toggle.mutateAsync({ input: { id: f.id, enabled } })).flxFormsAutomationToggle?.errors);
  };
  const remove = async (f: Flow) => {
    await run(async () => (await del.mutateAsync({ input: { id: f.id } })).flxFormsAutomationDelete?.errors, t('Automation deleted.'));
    setDeleting(null);
  };
  const createDefault = async () => {
    try {
      const r = (await def.mutateAsync({ input: {} })).flxFormsAutomationDefault;
      const err = payloadError(r?.errors);
      if (err) throw new Error(err);
      refresh();
      if (r?.id) go('automations', { flow: r.id });
    } catch (e) {
      toast(errorText(e, t('Something went wrong.')), 'error');
    }
  };
  const createForm = async () => {
    try {
      const r = (await donation.mutateAsync({ input: {} })).flxFormsAutomationDonationForm;
      const err = payloadError(r?.errors);
      if (err) throw new Error(err);
      refresh();
      if (r?.shortcode) void copyText(r.shortcode, toast, t);
    } catch (e) {
      toast(errorText(e, t('Something went wrong.')), 'error');
    }
  };

  const columns: DataTableColumn<Flow>[] = [
    {
      id: 'flow',
      label: t('Automation'),
      className: 'flxpt-block flxfrm-flowcell',
      render: (f) => (
        <span className="flxpt-cell">
          <a href={'#/automations?flow=' + f.id} onClick={follow(() => go('automations', { flow: f.id }))}>
            <strong>{f.title}</strong>
          </a>
          <span className="flxpt-row flxfrm-steps">
            {f.steps.map((st, i) => (
              <Fragment key={i}>
                {i ? <span className="flxpt-flip" aria-hidden="true">→</span> : null}
                <StatusBadge>{actionLabel(st, t)}</StatusBadge>
              </Fragment>
            ))}
          </span>
        </span>
      ),
    },
    {
      id: 'enabled',
      label: t('Enabled'),
      minPreset: 'simple',
      render: (f) => <Check switch checked={f.enabled} aria-label={t('Enable {name}', { name: f.title })} onChange={(on) => setEnabled(f, on)} />,
    },
    {
      id: 'trigger',
      label: t('Trigger'),
      render: (f) => {
        const paid = f.triggerType === 'payment_completed';
        const Icon = paid ? CreditCard : ClipboardList;
        return (
          <span className="flxpt-row is-tight">
            <Icon size={16} aria-hidden="true" />
            {paid ? t('Payment completed') : t('Form submitted')}
          </span>
        );
      },
    },
    { id: 'form', label: t('Form'), render: (f) => (f.formId ? f.formTitle : t('Any form')) },
    { id: 'last', label: t('Last run'), className: 'flxpt-nowrap', render: (f) => (f.lastRun ? <time title={f.lastRun.relative}>{f.lastRun.label}</time> : '—') },
    { id: 'runs', label: t('Runs'), className: 'flxpt-num flxpt-tabular', render: (f) => num(f.runs) },
    {
      id: 'actions',
      label: t('Actions'),
      locked: true,
      className: 'flxpt-num',
      render: (f) => (
        <span className="flxpt-row is-tight is-end">
          <Button asChild variant="outline" size="sm">
            <a href={'#/automations?flow=' + f.id} aria-label={t('Edit') + ': ' + f.title} onClick={follow(() => go('automations', { flow: f.id }))}>
              {t('Edit')}
            </a>
          </Button>
          <RowMenu label={t('Actions')} name={f.title}>
            <DropdownMenuItem disabled={dup.isPending} onSelect={() => void run(async () => (await dup.mutateAsync({ input: { id: f.id } })).flxFormsAutomationDuplicate?.errors, t('Automation copied.'))}>
              {t('Duplicate')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" disabled={del.isPending} onSelect={() => setDeleting(f)}>
              {t('Delete')}
            </DropdownMenuItem>
          </RowMenu>
        </span>
      ),
    },
  ];

  return (
    <>
      <DataTable<Flow>
        id="flxfrm-flows"
        label={t('Automations')}
        rows={d.flows}
        rowId={(f) => String(f.id)}
        columns={columns}
        features={['resizing', 'reordering']}
        busy={busy}
        status={d.flows.length ? undefined : <EmptyBox icon={Workflow} title={t('No automations yet.')} />}
      />
      <Section icon={Sprout} title={t('Ready-made: sapling donation certificate')}>
        <p>{t('After a verified payment on the donation form: create a “Fidan Bağış Sertifikası” (sapling count = amount ÷ unit price), send it by WhatsApp and e-mail, and show it on the thank-you screen.')}</p>
        <div className="flxpt-row">
          <Button variant="outline" type="button" disabled={def.isPending} onClick={() => void createDefault()}>
            <Zap aria-hidden="true" />
            {t('Create default flow')}
          </Button>
          {d.donationFormId ? (
            <span className="flxpt-muted">{t('Donation form: {name}', { name: d.donationFormTitle })}</span>
          ) : (
            <Button variant="outline" type="button" disabled={donation.isPending} onClick={() => void createForm()}>
              <ClipboardList aria-hidden="true" />
              {t('Create the “Sapling Donation” form')}
            </Button>
          )}
        </div>
      </Section>
      {deleting ? (
        <ConfirmDialog
          title={t('Delete')}
          text={t('Delete this automation? This cannot be undone.')}
          cancel={t('Cancel')}
          action={t('Delete')}
          busy={del.isPending}
          onConfirm={() => void remove(deleting)}
          onClose={() => setDeleting(null)}
        />
      ) : null}
    </>
  );
}

function RunLog({ max }: { max: number }) {
  const { t, toast, go } = useForms();
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  const q = useFlxQuery(FlxFormsAutomationRuns, {});
  const [askClear, setAskClear] = useState(false);
  const clear = useFlxMutation(FlxFormsAutomationRunsClear);
  const rows = q.data?.flxFormsAutomationRuns;
  if (q.isError) return <FormsError error={q.error} retry={() => void q.refetch()} />;
  if (!rows) return <Loading />;
  const status: Record<string, string> = { ok: t('Done'), partial: t('Partly done'), error: t('Error'), skipped: t('Skipped'), running: t('Running') };
  const tones: Record<string, Tone> = { ok: 'ok', partial: 'warn', error: 'bad', running: 'info' };
  const doClear = async () => {
    try {
      const r = (await clear.mutateAsync({ input: {} })).flxFormsAutomationRunsClear;
      const err = payloadError(r?.errors);
      if (err) throw new Error(err);
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxFormsAutomationRuns) });
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxFormsAutomations) });
      setAskClear(false);
    } catch (e) {
      toast(errorText(e, t('Something went wrong.')), 'error');
    }
  };
  const columns: DataTableColumn<Run>[] = [
    {
      id: 'flow',
      label: t('Automation'),
      className: 'flxpt-block',
      render: (r) =>
        r.flowId ? (
          <a href={'#/automations?flow=' + r.flowId} onClick={follow(() => go('automations', { flow: r.flowId }))}>
            <strong>{r.flowTitle}</strong>
          </a>
        ) : (
          r.flowTitle
        ),
    },
    { id: 'time', label: t('Time'), minPreset: 'simple', className: 'flxpt-nowrap', render: (r) => (r.time ? <time title={r.time.relative}>{r.time.label}</time> : '—') },
    { id: 'form', label: t('Form'), render: (r) => r.formTitle },
    { id: 'track', label: t('Tracking code'), render: (r) => <code>{r.track}</code> },
    { id: 'status', label: t('Status'), minPreset: 'simple', render: (r) => <StatusBadge tone={tones[r.status]}>{status[r.status] ?? r.status}</StatusBadge> },
    {
      id: 'steps',
      label: t('Steps'),
      className: 'flxpt-block flxfrm-flowcell',
      render: (r) => (
        <ol className="flxfrm-steplog">
          {r.steps.map((st, i) => (
            <li key={i} data-tone={tones[st.status]}>
              <strong>{actionLabel(st.type, t)}</strong> <small>{status[st.status] ?? st.status}</small>
              {st.message ? (
                <small>
                  {st.type === 'show_on_thankyou' && st.message.startsWith('http') ? (
                    <a href={st.message} target="_blank" rel="noopener noreferrer">
                      {st.message}
                    </a>
                  ) : (
                    st.message
                  )}
                </small>
              ) : null}
            </li>
          ))}
        </ol>
      ),
    },
  ];
  return (
    <>
      <DataTable<Run>
        id="flxfrm-runs"
        label={t('Run log')}
        rows={rows}
        rowId={(r) => String(r.id)}
        columns={columns}
        features={['resizing', 'reordering']}
        busy={q.isFetching}
        header={
          rows.length ? (
            <div className="flxpt-row">
              <span className="flxpt-muted">{t('The latest {n} runs are kept.', { n: max })}</span>
              <Button variant="outline" size="sm" type="button" className="is-last" disabled={clear.isPending} onClick={() => setAskClear(true)}>
                {t('Clear log')}
              </Button>
            </div>
          ) : undefined
        }
        status={rows.length ? undefined : <EmptyBox icon={Zap} title={t('No runs yet. Runs appear here after a matching submission.')} />}
      />
      {askClear ? (
        <ConfirmDialog title={t('Clear log')} text={t('Clear the run log?')} cancel={t('Cancel')} action={t('Clear log')} busy={clear.isPending} onConfirm={() => void doClear()} onClose={() => setAskClear(false)} />
      ) : null}
    </>
  );
}
