// Import from Excel (?page=flxb-import): the upload page with earlier imports, the preview of one import
// (?import=<id>: counts, summary, columns, options, matches, rows) and its run, which writes rows step by step
// while the page is open. The file upload stays a form post (the file goes with it).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxDonateImport, FlxDonationImportDelete, FlxDonationImportSave, FlxDonationImportStep } from '@fluxwp/graphql/operations';
import type { FlxDonateImportQuery } from '@fluxwp/graphql/types';
import { Check, DataTable, DatePicker, Loading, Screen, type DataTableColumn } from '@fluxwp/ui';
import { Button, Field, Input, Progress, SelectField, SelectOption, Stat, StatGroup, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { ConfirmDialog, Note, Section } from '../parts';
import { Failed, Go, Ico, Pill, useDonate } from './shared';
import { useStartNotice } from './Partners';

type D = NonNullable<FlxDonateImportQuery['flxDonationImport']>;
type Pv = NonNullable<D['preview']>;
type Run = NonNullable<D['run']>;

const Kpis = ({ k }: { k: { label: string; value: string }[] }) => (
  <StatGroup>
    {k.map((x) => (
      <Stat key={x.label} label={x.label} value={x.value} />
    ))}
  </StatGroup>
);

export function Import({ query, notice }: { query: string; notice: ReactNode }) {
  const host = useHost();
  const { t } = useDonate();
  useStartNotice(query);
  const [id, setId] = useState(() => new URLSearchParams(query).get('id') ?? '');
  const q = useFlxQuery(FlxDonateImport, { id });
  const d = q.data?.flxDonationImport;

  useEffect(() => {
    if (host.mode !== 'wp' || typeof history === 'undefined') return;
    const u = new URL(location.href);
    if (u.searchParams.get('page') !== 'flxb-import') return;
    const s = '?page=flxb-import' + (id ? '&import=' + encodeURIComponent(id) : '');
    if (u.search !== s) history.replaceState(history.state, '', u.pathname + s);
  }, [id, host.mode]);

  const back = id ? { label: t('Import from Excel'), onClick: () => setId('') } : undefined;
  const title = d && id ? d.file : t('Import from Excel');
  const subtitle = !d
    ? undefined
    : !id
      ? t('Bring in older donations and records from an Excel (.xlsx) or CSV file. You see everything before anything is written; a row is never imported twice.')
      : d.preview
        ? t('Check the columns and the matches, then start.')
        : d.run?.done
          ? t('Finished.')
          : t('Importing... Keep this page open; if it closes, opening it again continues where it stopped.');
  let body: ReactNode;
  if (!q.data) body = q.isError ? <Failed retry={() => void q.refetch()} /> : <Loading />;
  else if (!d) body = <Note>{t('The import was not found or has finished.')}</Note>;
  else if (!id) body = <Upload d={d} open={setId} />;
  else if (d.preview) body = <Preview key={JSON.stringify(d.preview.columns) + JSON.stringify(d.preview.options)} id={id} p={d.preview} onGone={() => setId('')} />;
  else if (d.run) body = <Running id={id} r={d.run} again={() => setId('')} />;
  return (
    <Screen className="flxdn" width="wide" icon={host.appIcon} title={title} subtitle={subtitle} {...(back ? { backButton: back } : {})} notice={notice}>
      {body}
    </Screen>
  );
}

function Upload({ d, open }: { d: D; open: (id: string) => void }) {
  const host = useHost();
  const { t } = useDonate();
  const [busy, setBusy] = useState(false);
  return (
    <div className="flxdn-grid is-wide">
      <Section title={t('Upload a file')}>
        {host.mode === 'wp' ? (
          <form className="flxpt-stack" method="post" action={d.uploadUrl} encType="multipart/form-data" onSubmit={() => setBusy(true)}>
            <input type="hidden" name="action" value="flxb_import_upload" />
            <input type="hidden" name="_wpnonce" value={d.uploadNonce} />
            <Field label={t('File')} help={t('Nothing is sent to donors or staff while importing (no e-mail, WhatsApp or certificate).')}>
              <Input type="file" name="file" accept=".xlsx,.csv,.txt,.tsv" required />
            </Field>
            <p className="flxpt-muted">
              {t('The first row names the columns. Recognised: date, donor, phone, e-mail, on behalf of, donation type, option, quantity, amount, currency, payment, status, partner, brought in by, target date, referral, note.')}
            </p>
            <div className="flxpt-row">
              <Button type="submit" disabled={busy}>
                <Ico name="download" /> {busy ? t('Reading...') : t('Read the file')}
              </Button>
            </div>
          </form>
        ) : (
          <p className="flxpt-muted">{t('Open this page in wp-admin to upload a file.')}</p>
        )}
      </Section>
      <Section title={t('Earlier imports')}>
        {!d.earlier.length ? (
          <p className="flxpt-muted">{t('None yet.')}</p>
        ) : (
          <ul className="flxdn-lines">
            {d.earlier.map((x) => (
              <li key={x.id}>
                <span className="flxpt-cell">
                  <Button variant="link" size={null} type="button" className="flxpt-link" onClick={() => open(x.id)}>
                    {x.file}
                  </Button>
                  <small>{x.sub}</small>
                </span>
                <span>{x.state}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

function Preview({ id, p, onGone }: { id: string; p: Pv; onGone: () => void }) {
  const { t, told } = useDonate();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const [map, setMap] = useState<Record<number, string>>(() => Object.fromEntries(p.columns.map((c) => [c.col, c.field])));
  const [opt, setOpt] = useState(p.options);
  const [res, setRes] = useState<Record<string, string>>(() => Object.fromEntries(p.matches.flatMap((m) => m.rows.map((r) => [m.group + '|' + r.key, r.to]))));
  const [stale, setStale] = useState(false);
  const [ask, setAsk] = useState<'run' | 'delete' | null>(null);
  const reload = () => void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonateImport) });
  const fail = (e: Error) => told({ kind: 'error', text: e.message || t('The action could not be completed.') });
  const save = useFlxMutation(FlxDonationImportSave, {
    onSuccess: (r) => {
      setAsk(null);
      const err = r.flxDonationImportSave?.errors?.[0]?.message;
      if (err) told({ kind: 'error', text: err });
      else told(null);
      reload();
    },
    onError: fail,
  });
  const del = useFlxMutation(FlxDonationImportDelete, {
    onSuccess: (r) => {
      setAsk(null);
      told({ kind: 'ok', text: r.flxDonationImportDelete?.message || t('Deleted.') });
      reload();
      onGone();
    },
    onError: fail,
  });
  const send = (run: boolean) =>
    save.mutate({
      input: {
        id,
        map: Object.entries(map).map(([col, field]) => ({ col: Number(col), field })),
        matches: Object.entries(res).map(([k, value]) => {
          const i = k.indexOf('|');
          return { group: k.slice(0, i), key: k.slice(i + 1), value };
        }),
        type: opt.type,
        paid: opt.paid,
        keepDate: opt.keepDate,
        nodate: opt.nodate,
        nodateDay: opt.nodateDay,
        run,
      },
    });
  const touch = <T,>(f: (x: T) => void) => (x: T) => {
    f(x);
    setStale(true);
  };
  const busy = save.isPending || del.isPending;
  const columns: DataTableColumn<Pv['rows'][number]>[] = [
    {
      id: 'who',
      label: t('Donor'),
      render: (r) => (
        <div className="flxpt-cell">
          <span>
            <small>{r.n}.</small> {r.who}
          </span>
          {r.sub ? <small>{r.sub}</small> : null}
        </div>
      ),
    },
    { id: 'date', label: t('Date'), className: 'flxpt-nowrap', render: (r) => <span className={r.dated ? undefined : 'flxpt-muted'}>{r.date}</span> },
    { id: 'type', label: t('Donation type'), render: (r) => r.type },
    { id: 'quantity', label: t('Quantity'), className: 'flxpt-num', render: (r) => r.quantity },
    { id: 'amount', label: t('Amount'), className: 'flxpt-num', render: (r) => <span className="flxpt-amount">{r.amount}</span> },
    { id: 'status', label: t('Status'), render: (r) => r.status },
    {
      id: 'check',
      label: t('Check'),
      render: (r) => (
        <span className="flxdn-chips">
          {r.checks.map((c, i) => (
            <Pill tone={c.tone} key={i}>
              {c.label}
            </Pill>
          ))}
        </span>
      ),
    },
  ];

  return (
    <>
      <Kpis k={p.stats} />
      <Section title={t('Summary')} description={t('Only ready rows are counted. After changing a match, press "Apply and check again" to update it.')}>
        <Kpis k={p.summary} />
        {p.byRef.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('Referral')}</TableHead>
                <TableHead className="flxpt-num">{t('Records')}</TableHead>
                <TableHead className="flxpt-num">{t('Units')}</TableHead>
                <TableHead className="flxpt-num">{t('Amount')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {p.byRef.map((r) => (
                <TableRow key={r.name}>
                  <TableCell>{r.name}</TableCell>
                  <TableCell className="flxpt-num">{r.rows}</TableCell>
                  <TableCell className="flxpt-num">{r.units}</TableCell>
                  <TableCell className="flxpt-num">{r.amount}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : null}
      </Section>

      <Section title={t('Columns')}>
        <div className="flxpt-fields">
          {p.columns.map((c) => (
            <Field key={c.col} label={c.header} help={c.example || undefined}>
              <SelectField value={map[c.col] ?? ''} onValueChange={touch((v: string) => setMap({ ...map, [c.col]: v }))}>
                {p.fields.map((f) => (
                  <SelectOption key={f.value} value={f.value}>
                    {f.label}
                  </SelectOption>
                ))}
              </SelectField>
            </Field>
          ))}
        </div>
      </Section>

      <Section title={t('Options')}>
        <div className="flxpt-fields">
          <Field label={t('Donation type when the row has none')}>
            <SelectField value={opt.type} onValueChange={touch((v: string) => setOpt({ ...opt, type: v }))}>
              {p.types.map((x) => (
                <SelectOption key={x.value} value={x.value}>
                  {x.label}
                </SelectOption>
              ))}
            </SelectField>
          </Field>
          <Field label={t('Payment when the row does not say')}>
            <SelectField value={opt.paid ? '1' : '0'} onValueChange={touch((v: string) => setOpt({ ...opt, paid: v === '1' }))}>
              <SelectOption value="1">{t('Paid')}</SelectOption>
              <SelectOption value="0">{t('Waiting for payment')}</SelectOption>
            </SelectField>
          </Field>
          <Field label={t('Date when the row has none')}>
            <SelectField value={opt.nodate} onValueChange={touch((v: string) => setOpt({ ...opt, nodate: v }))}>
              <SelectOption value="above">{t('Same as the row above')}</SelectOption>
              <SelectOption value="target">{t('The target date of the row')}</SelectOption>
              <SelectOption value="day">{t('A day I choose')}</SelectOption>
              <SelectOption value="today">{t('Today')}</SelectOption>
            </SelectField>
          </Field>
          {opt.nodate === 'day' ? (
            <Field label={t('Day')}>
              <DatePicker value={opt.nodateDay} onChange={(v: string) => touch((x: string) => setOpt({ ...opt, nodateDay: x }))(v)} />
            </Field>
          ) : null}
        </div>
        <p className="flxpt-muted">{t('Imported records are history: no e-mail, WhatsApp message, certificate or ad conversion is sent to anyone.')}</p>
        <Check switch checked={opt.keepDate} onChange={(x) => touch((v: boolean) => setOpt({ ...opt, keepDate: v }))(x)}>
          {t('Keep the date in the file (otherwise today)')}
        </Check>
      </Section>

      {p.matches.length ? (
        <Section title={t('Matches')} description={t('Each different value in the file is matched once.')}>
          <div className="flxdn-grid">
            {p.matches.map((m) => (
              <div key={m.group} className="flxpt-stack">
                <h3 className="flxpt-head">{m.title}</h3>
                <Table>
                  <TableBody>
                    {m.rows.map((r) => (
                      <TableRow key={r.key}>
                        <TableCell>
                          {r.raw} <small>×{r.count}</small>
                        </TableCell>
                        <TableCell>
                          <SelectField value={res[m.group + '|' + r.key] ?? ''} aria-label={r.raw} onValueChange={touch((v: string) => setRes({ ...res, [m.group + '|' + r.key]: v }))}>
                            {m.choices.map((c) => (
                              <SelectOption key={c.value} value={c.value}>
                                {c.label}
                              </SelectOption>
                            ))}
                          </SelectField>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ))}
          </div>
        </Section>
      ) : null}

      <div className="flxpt-row flxdn-sticky">
        <Button variant="outline" type="button" disabled={busy} onClick={() => send(false)}>
          {t('Apply and check again')}
        </Button>
        <Button type="button" disabled={busy || stale || !p.ready} onClick={() => setAsk('run')}>
          {p.runLabel}
        </Button>
        {stale ? <span className="flxpt-muted">{t('You changed something: press "Apply and check again" first.')}</span> : null}
      </div>

      <DataTable
        id="flxb-import-rows"
        label={t('Rows')}
        rows={p.rows}
        rowId={(r) => String(r.n)}
        columns={columns}
        header={
          <>
            <h2 className="flxpt-head">{t('Rows')}</h2>
            {p.more ? <span className="flxpt-muted">{p.more}</span> : null}
          </>
        }
      />
      <div className="flxpt-row">
        <Button variant="destructive" type="button" disabled={busy} onClick={() => setAsk('delete')}>
          {t('Discard this file')}
        </Button>
      </div>

      {ask ? (
        <ConfirmDialog
          title={ask === 'run' ? t('Start the import?') : t('Discard this file')}
          text={ask === 'run' ? p.confirm : t('Are you sure?')}
          cancel={t('Close')}
          action={ask === 'run' ? t('Import') : t('Delete')}
          safe={ask === 'run'}
          busy={busy}
          onConfirm={() => (ask === 'run' ? send(true) : del.mutate({ input: { id } }))}
          onClose={() => setAsk(null)}
        />
      ) : null}
    </>
  );
}

/** A running import writes its next rows while the page is open; a failed step is tried again (3 times). */
function Running({ id, r, again }: { id: string; r: Run; again: () => void }) {
  const { t, told } = useDonate();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const fails = useRef(0);
  const step = useFlxMutation(FlxDonationImportStep, {
    onSuccess: (x) => {
      const err = x.flxDonationImportStep?.errors?.[0]?.message;
      if (err) {
        told({ kind: 'error', text: err });
        return;
      }
      fails.current = 0;
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonateImport) });
    },
    onError: () => {
      fails.current += 1;
      if (fails.current < 4) setTimeout(() => step.mutate({ input: { id } }), 3000 * fails.current);
      else told({ kind: 'error', text: t('The action could not be completed.') });
    },
  });
  // Every new state of the run (after a step and its refetch) starts the next step.
  useEffect(() => {
    if (!r.done && !step.isPending) step.mutate({ input: { id } });
  }, [r.pos, r.done]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Section>
      <Progress value={r.percent} tone={r.done ? 'success' : 'default'} aria-label={r.progress} />
      <p>{r.progress}</p>
      <Kpis k={r.kpis} />
      {r.done ? (
        <div className="flxpt-row">
          <Button asChild>
            <Go href={r.nextUrl}>{r.nextLabel}</Go>
          </Button>
          <Button variant="outline" type="button" onClick={again}>
            {t('Another file')}
          </Button>
        </div>
      ) : null}
      {r.errors.length ? (
        <>
          <h3 className="flxpt-head">{t('Errors')}</h3>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>{t('Name')}</TableHead>
                <TableHead>{t('Reason')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {r.errors.map((e) => (
                <TableRow key={e.n + e.msg}>
                  <TableCell>{e.n}</TableCell>
                  <TableCell>{e.name}</TableCell>
                  <TableCell>{e.msg}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </>
      ) : null}
    </Section>
  );
}
