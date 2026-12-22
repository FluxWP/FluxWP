import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxPaymentAccounts, FlxPaymentMatchDecide, FlxPaymentMatchScan, FlxPaymentMatches, FlxPaymentMoves } from '@fluxwp/graphql/operations';
import { DataTable, ListFilters, Loading, PageActions, usePageHead, type DataTableColumn } from '@fluxwp/ui';
import { Button, DropdownMenuItem, Field, SelectField, SelectOption, Segmented } from '@fluxwp/ui/reui';
import { Check, Combine, MessageCircleQuestionMark, ScanSearch, Sparkles, X } from 'lucide-react';
import { EmptyBox, FormDialog, Note, RowMenu, StatusBadge, type Tone } from '../parts';
import { Amount, Failed, PAGE_SIZE, msg, payloadError } from './components';
import type { Match, TabProps } from './types';

const tones: Record<string, Tone> = { asked: 'warn', accepted: 'ok' };

/** Payments › Matching: which open donation or order an incoming payment belongs to. Drafts until merged. */
export function MatchTab({ t, say }: TabProps) {
  usePageHead(
    undefined,
    t(
      'The system compares incoming payments with open, unpaid donations and orders and suggests a match. Nothing changes until you merge it; when unsure, ask the staff member.',
    ),
  );
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [ask, setAsk] = useState<Match | null>(null);
  const [user, setUser] = useState(0);
  const [err, setErr] = useState('');
  const q = useFlxQuery(FlxPaymentMatches, {
    status: status || null,
    mine: null,
    page,
  });
  const accounts = useFlxQuery(FlxPaymentAccounts, {});
  const canManage = accounts.data?.flxPaymentAccounts.canManage ?? false;
  const reload = () => {
    void qc.invalidateQueries({
      queryKey: flxQueryKey(scope, FlxPaymentMatches),
    });
    void qc.invalidateQueries({
      queryKey: flxQueryKey(scope, FlxPaymentMoves),
    });
    void qc.invalidateQueries({
      queryKey: flxQueryKey(scope, FlxPaymentAccounts, {}),
    });
  };
  const decide = useFlxMutation(FlxPaymentMatchDecide, {
    onSuccess: (r) => {
      const p = r.flxPaymentMatchDecide;
      const error = payloadError(p, t);
      if (!p || error) return ask ? setErr(error) : say({ kind: 'bad', text: error });
      setAsk(null);
      reload();
      say({ kind: 'ok', text: p.message });
    },
    onError: (e) => (ask ? setErr(msg(e, t)) : say({ kind: 'bad', text: msg(e, t) })),
  });
  const scan = useFlxMutation(FlxPaymentMatchScan, {
    onSuccess: (r) => {
      const p = r.flxPaymentMatchScan;
      const error = payloadError(p, t);
      if (!p || error) return say({ kind: 'bad', text: error });
      reload();
      say({ kind: p.count ? 'ok' : 'warn', text: p.message });
    },
    onError: (e) => say({ kind: 'bad', text: msg(e, t) }),
  });
  const data = q.data?.flxPaymentMatches;
  const busy = decide.isPending || scan.isPending;
  const open = (m: Match) => m.status === 'draft' || m.status === 'asked';


  const columns: DataTableColumn<Match>[] = [
    {
      id: 'payment',
      label: t('Payment'),
      className: 'flxpt-block',
      render: (m) => (
        <div className="flxpt-cell">
          <Amount>{m.moveAmountLabel}</Amount>
          <span>{m.moveParty || '—'}</span>
          <small>{[m.moveDate, m.moveRef, m.moveAccount].filter(Boolean).join(' · ')}</small>
          {m.moveNote && <small>{m.moveNote}</small>}
        </div>
      ),
    },
    {
      id: 'score',
      label: t('Score'),
      minPreset: 'simple',
      render: (m) => (
        <div className="flxpt-cell">
          <span className={'flxpay-score' + (m.score >= 75 ? ' is-high' : m.score >= 55 ? ' is-mid' : '')}>{m.score}</span>
          {m.source === 'ai' && (
            <StatusBadge>
              <Sparkles aria-hidden="true" /> {t('AI')}
            </StatusBadge>
          )}
        </div>
      ),
    },
    {
      id: 'target',
      label: t('Belongs to'),
      minPreset: 'simple',
      className: 'flxpt-block',
      render: (m) => (
        <div className="flxpt-cell">
          <small>{m.targetTypeLabel}</small>
          <strong>{m.targetUrl ? <a href={m.targetUrl}>{m.targetLabel}</a> : m.targetLabel}</strong>
          <span>{m.targetParty || '—'}</span>
          <small className="flxpt-tabular">{m.targetAmountLabel + (m.staffName ? ' · ' + m.staffName : '')}</small>
        </div>
      ),
    },
    {
      id: 'reasons',
      label: t('Reasons'),
      className: 'flxpt-block',
      render: (m) => (
        <ul className="flxpay-why">
          {m.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      ),
    },
    {
      id: 'status',
      label: t('Status'),
      minPreset: 'simple',
      render: (m) => (
        <div className="flxpt-cell">
          <StatusBadge tone={tones[m.status]}>{m.statusLabel}</StatusBadge>
          {m.askedName && <small>{t('asked to %s', m.askedName)}</small>}
        </div>
      ),
    },
  ];
  if (canManage)
    columns.push({
      id: 'actions',
      label: t('Actions'),
      locked: true,
      className: 'flxpt-num',
      render: (m) =>
        open(m) && (
          <div className="flxpt-row is-tight is-end">
            <Button type="button" size="sm" disabled={busy} onClick={() => decide.mutate({ input: { id: m.databaseId, decision: 'accept' } })}>
              <Check aria-hidden="true" />
              {t('Merge')}
            </Button>
            <RowMenu label={t('Actions')} name={m.moveRef} disabled={busy}>
              <DropdownMenuItem
                onSelect={() => {
                  setErr('');
                  setUser(m.staffId);
                  setAsk(m);
                }}
              >
                <MessageCircleQuestionMark aria-hidden="true" />
                {t('Ask staff')}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => decide.mutate({ input: { id: m.databaseId, decision: 'reject' } })}>
                <X aria-hidden="true" />
                {t('Reject')}
              </DropdownMenuItem>
            </RowMenu>
          </div>
        ),
    });

  return (
    <>
      {canManage && (
        <PageActions>
          <Button type="button" disabled={busy} onClick={() => scan.mutate({ input: {} })}>
            <ScanSearch aria-hidden="true" />
            {scan.isPending ? t('Looking…') : t('Look for matches')}
          </Button>
        </PageActions>
      )}
      <DataTable<Match>
        id="flxpay-matches"
        label={t('Matching')}
        rows={data?.nodes ?? []}
        rowId={(m) => String(m.databaseId)}
        columns={columns}
        features={['pagination', 'resizing', 'reordering']}
        busy={q.isFetching}
        toolbar={() => (
          <ListFilters
            id="flxpay-matches"
            chips={
              <Segmented
                aria-label={t('Status')}
                value={status}
                onValueChange={(v) => {
                  setStatus(v);
                  setPage(1);
                }}
                options={[
                  { value: '', label: t('Waiting for a decision') },
                  { value: 'asked', label: t('Asked to staff') },
                  { value: 'accepted', label: t('Merged') },
                  { value: 'rejected', label: t('Rejected') },
                ]}
              />
            }
          />
        )}
        {...(data
          ? {
              header: <span className="flxpt-muted">{data.ai ? t('Rules and AI suggest matches.') : t('Rules suggest matches; AI suggestions are off (Flux AI).')}</span>,
            }
          : {})}
        status={
          q.isLoading ? (
            <Loading />
          ) : q.isError || !data ? (
            <Failed t={t} error={q.error} />
          ) : data.nodes.length === 0 ? (
            <EmptyBox
              icon={Combine}
              title={t('No suggestions.')}
              body={t('Suggestions appear here by themselves when a payment comes in; "Look for matches" checks the last 60 days again.')}
            />
          ) : undefined
        }
        {...(data && data.pages > 1 ? { pagination: { total: data.total, per: PAGE_SIZE, page: data.page, onPage: setPage } } : {})}
      />
      {ask && data && (
        <FormDialog
          title={t('Ask the staff member')}
          text={ask.question}
          busy={decide.isPending}
          onClose={() => setAsk(null)}
          footer={
            <>
              <Button type="button" variant="outline" disabled={decide.isPending} onClick={() => setAsk(null)}>
                {t('Cancel')}
              </Button>
              <Button type="button" disabled={decide.isPending || !user} onClick={() => decide.mutate({ input: { id: ask.databaseId, decision: 'ask', user } })}>
                <MessageCircleQuestionMark aria-hidden="true" />
                {t('Ask')}
              </Button>
            </>
          }
        >
          <Field label={t('Staff member')} help={t('The staff member gets a notification; their yes merges, their no rejects.')}>
            <SelectField value={user} onValueChange={(v) => setUser(Number(v))}>
              <SelectOption value={0}>{t('Choose…')}</SelectOption>
              {data.users.map((u) => (
                <SelectOption key={u.value} value={u.value}>
                  {u.label}
                </SelectOption>
              ))}
            </SelectField>
          </Field>
          {err && <Note kind="bad">{err}</Note>}
        </FormDialog>
      )}
    </>
  );
}
