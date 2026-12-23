// Forms › Responses: every response with filters, bulk read/unread/delete, and one response with its fields,
// replies and the reply box (close/open the conversation).
import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Inbox } from 'lucide-react';
import type { FlxFormsEntriesQuery } from '@fluxwp/graphql/types';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxFormsAdminForms, FlxFormsDashboard, FlxFormsEntries, FlxFormsEntriesDelete, FlxFormsEntriesMark, FlxFormsEntry, FlxFormsEntryReply, FlxFormsFormOptions } from '@fluxwp/graphql/operations';
import { DataTable, ListFilters, Loading, type DataTableColumn } from '@fluxwp/ui';
import { Button, SelectField, SelectOption, Textarea } from '@fluxwp/ui/reui';
import { ConfirmDialog, EmptyBox, Note, Section, StatusBadge, useTyped } from '../parts';
import { FormsError, errorText, payloadError, useForms, useGrowing } from './common';

type Row = FlxFormsEntriesQuery['flxFormsEntries']['nodes'][number];

export function ResponsesPage({ form, entry }: { form: number; entry: number }) {
  return entry ? <EntryView id={entry} /> : <EntryList form={form} />;
}

function useRefresh() {
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  return () => {
    for (const op of [FlxFormsEntries, FlxFormsAdminForms, FlxFormsDashboard]) void qc.invalidateQueries({ queryKey: flxQueryKey(scope, op) });
  };
}

function EntryList({ form: startForm }: { form: number }) {
  const { t, go, toast, num } = useForms();
  const refreshAll = useRefresh();
  const [form, setForm] = useState(startForm);
  const [status, setStatus] = useState('');
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [ask, setAsk] = useState(false);
  // Another filter is another list: it starts at its first page with nothing selected.
  const first = () => {
    setCursor(undefined);
    setPicked(new Set());
  };
  const [typed, setTyped, search, find] = useTyped('', first);

  useEffect(() => {
    setForm(startForm);
    first();
  }, [startForm]);

  const options = useFlxQuery(FlxFormsFormOptions, {});
  const list = useFlxQuery(FlxFormsEntries, { first: 50, after: cursor, form: form || undefined, status: status || undefined, search: search || undefined });
  const page = list.data?.flxFormsEntries;
  const [rows, setRows] = useGrowing<Row>(page?.nodes, list.dataUpdatedAt, cursor !== undefined);

  const mark = useFlxMutation(FlxFormsEntriesMark);
  const del = useFlxMutation(FlxFormsEntriesDelete);
  const ids = [...picked].map(Number);
  const busy = mark.isPending || del.isPending;

  const refresh = () => {
    first();
    refreshAll();
  };
  const setRead = async (read: boolean) => {
    try {
      const r = (await mark.mutateAsync({ input: { ids, read } })).flxFormsEntriesMark;
      const err = payloadError(r?.errors);
      if (err) throw new Error(err);
      setRows((l) => l.map((x) => (picked.has(String(x.databaseId)) ? { ...x, read } : x)));
      toast(read ? t('Marked as read.') : t('Marked as unread.'));
      refresh();
    } catch (e) {
      toast(errorText(e, t('Something went wrong.')), 'error');
    }
  };
  const remove = async () => {
    try {
      const r = (await del.mutateAsync({ input: { ids } })).flxFormsEntriesDelete;
      const err = payloadError(r?.errors);
      if (err) throw new Error(err);
      setRows((l) => l.filter((x) => !picked.has(String(x.databaseId))));
      toast(t('{n} responses deleted.', { n: num(r?.deleted ?? ids.length) }));
      setAsk(false);
      refresh();
    } catch (e) {
      toast(errorText(e, t('Something went wrong.')), 'error');
    }
  };

  const total = page?.totalCount ?? rows.length;
  const columns: DataTableColumn<Row>[] = [
    {
      id: 'response',
      label: t('Response'),
      className: 'flxpt-block',
      render: (row) => (
        <span className="flxpt-cell">
          <span className="flxpt-row">
            <Button variant="link" size={null} type="button" className="flxpt-link" onClick={() => go('responses', { entry: row.databaseId })}>
              {row.trackCode || '#' + row.databaseId}
            </Button>
            {row.read ? null : <StatusBadge tone="accent">{t('Unread')}</StatusBadge>}
          </span>
          <small className="flxfrm-clip">{row.preview}</small>
        </span>
      ),
    },
    { id: 'form', label: t('Form'), render: (row) => row.formTitle || '#' + row.formId },
    { id: 'date', label: t('Date'), minPreset: 'simple', className: 'flxpt-nowrap', render: (row) => <span title={row.createdAt.label}>{row.createdAt.relative}</span> },
  ];

  return (
    <>
      <DataTable<Row>
        id="flxfrm-responses"
        label={t('Responses')}
        rows={rows}
        rowId={(row) => String(row.databaseId)}
        columns={columns}
        features={['search', 'filters', 'selection', 'resizing', 'reordering']}
        busy={list.isFetching || busy}
        searchActive={search !== ''}
        filtersActive={form !== 0 || status !== ''}
        selection={{
          selected: picked,
          onChange: setPicked,
          label: (row) => t('Select') + ': ' + (row.trackCode || '#' + row.databaseId),
          actions: (
            <div className="flxpt-row flxfrm-bulk">
              <strong>{t('{n} selected', { n: num(ids.length) })}</strong>
              <Button variant="outline" size="sm" type="button" disabled={busy} onClick={() => void setRead(true)}>
                {t('Mark as read')}
              </Button>
              <Button variant="outline" size="sm" type="button" disabled={busy} onClick={() => void setRead(false)}>
                {t('Mark as unread')}
              </Button>
              <Button variant="destructive" size="sm" type="button" disabled={busy} onClick={() => setAsk(true)}>
                {t('Delete')}
              </Button>
            </div>
          ),
        }}
        toolbar={(visible) => (
          <ListFilters
            id="flxfrm-responses"
            search={visible.search && { label: t('Search track code or text'), value: typed, onChange: setTyped, onSubmit: () => find(), ...(typed ? { onClear: () => find('') } : {}) }}
            chips={
              visible.filters && (
                <div className="flxfrm-filters">
                  <SelectField
                    aria-label={t('All forms')}
                    value={form}
                    onValueChange={(next) => {
                      setForm(Number(next));
                      first();
                    }}
                  >
                    <SelectOption value={0}>{t('All forms')}</SelectOption>
                    {(options.data?.flxFormsFormOptions ?? []).map((f) => (
                      <SelectOption key={f.databaseId} value={f.databaseId}>
                        {f.title}
                      </SelectOption>
                    ))}
                  </SelectField>
                  <SelectField
                    aria-label={t('Status')}
                    value={status}
                    onValueChange={(next) => {
                      setStatus(next);
                      first();
                    }}
                  >
                    <SelectOption value="">{t('All')}</SelectOption>
                    <SelectOption value="unread">{t('Unread')}</SelectOption>
                    <SelectOption value="read">{t('Read')}</SelectOption>
                  </SelectField>
                  <span className="flxpt-muted">{t('{n} responses', { n: num(total) })}</span>
                </div>
              )
            }
          />
        )}
        status={
          list.isLoading && !rows.length ? (
            <Loading />
          ) : list.isError && !rows.length ? (
            <FormsError error={list.error} retry={() => void list.refetch()} />
          ) : !rows.length && list.isSuccess ? (
            <EmptyBox icon={Inbox} title={t('No responses yet.')} />
          ) : undefined
        }
      />
      {page?.pageInfo.hasNextPage ? (
        <div className="flxpt-row">
          <Button variant="outline" type="button" disabled={list.isFetching} onClick={() => setCursor(page.pageInfo.endCursor ?? undefined)}>
            {t('Load more')}
          </Button>
        </div>
      ) : null}
      {ask ? (
        <ConfirmDialog
          title={t('Delete')}
          text={t('Delete {n} responses? This cannot be undone.', { n: num(ids.length) })}
          cancel={t('Cancel')}
          action={t('Delete')}
          busy={del.isPending}
          onConfirm={() => void remove()}
          onClose={() => setAsk(false)}
        />
      ) : null}
    </>
  );
}

function EntryView({ id }: { id: number }) {
  const { t, go, toast } = useForms();
  const refreshAll = useRefresh();
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  const q = useFlxQuery(FlxFormsEntry, { id });
  const e = q.data?.flxFormsEntry;
  const mark = useFlxMutation(FlxFormsEntriesMark);
  const reply = useFlxMutation(FlxFormsEntryReply);
  const del = useFlxMutation(FlxFormsEntriesDelete);
  const [text, setText] = useState('');
  const [ask, setAsk] = useState(false);
  const marked = useRef(0);

  // Opening a response marks it read (once per response).
  useEffect(() => {
    if (!e || e.read || marked.current === e.databaseId) return;
    marked.current = e.databaseId;
    void mark.mutateAsync({ input: { ids: [e.databaseId], read: true } }).then(() => refreshAll());
  }, [e]); // eslint-disable-line react-hooks/exhaustive-deps

  const put = (next: NonNullable<typeof e>) => qc.setQueryData(flxQueryKey(scope, FlxFormsEntry, { id }), { flxFormsEntry: next });

  const send = async (close?: boolean) => {
    try {
      const r = (await reply.mutateAsync({ input: { id, message: text.trim(), close } })).flxFormsEntryReply;
      const err = payloadError(r?.errors);
      if (err) throw new Error(err);
      if (r?.entry) put(r.entry);
      setText('');
      toast(text.trim() ? t('Reply sent.') : close ? t('Conversation closed.') : t('Conversation opened.'));
      refreshAll();
    } catch (err) {
      toast(errorText(err, t('Something went wrong.')), 'error');
    }
  };
  const unread = async () => {
    try {
      const r = (await mark.mutateAsync({ input: { ids: [id], read: false } })).flxFormsEntriesMark;
      const err = payloadError(r?.errors);
      if (err) throw new Error(err);
      toast(t('Marked as unread.'));
      refreshAll();
      go('responses', { form: e?.formId });
    } catch (err) {
      toast(errorText(err, t('Something went wrong.')), 'error');
    }
  };
  const remove = async () => {
    try {
      const r = (await del.mutateAsync({ input: { ids: [id] } })).flxFormsEntriesDelete;
      const err = payloadError(r?.errors);
      if (err) throw new Error(err);
      toast(t('Response deleted.'));
      refreshAll();
      go('responses', { form: e?.formId });
    } catch (err) {
      toast(errorText(err, t('Something went wrong.')), 'error');
    }
  };

  return (
    <>
      <div className="flxpt-row">
        <Button variant="outline" size="sm" type="button" onClick={() => go('responses', { form: e?.formId })}>
          <ArrowLeft aria-hidden="true" className="flxpt-flip" />
          {t('Responses')}
        </Button>
        {e ? (
          <>
            <Button variant="outline" size="sm" type="button" className="is-last" disabled={mark.isPending} onClick={() => void unread()}>
              {t('Mark as unread')}
            </Button>
            <Button variant="destructive" size="sm" type="button" onClick={() => setAsk(true)}>
              {t('Delete')}
            </Button>
          </>
        ) : null}
      </div>
      {q.isLoading ? <Loading /> : null}
      {q.isError ? <FormsError error={q.error} retry={() => void q.refetch()} /> : null}
      {q.data && !e ? <Note kind="warn">{t('This response was not found.')}</Note> : null}
      {e ? (
        <div className="flxfrm-pair is-entry">
          <Section title={e.formTitle || '#' + e.formId} actions={e.closed ? <StatusBadge>{t('Closed')}</StatusBadge> : undefined}>
            <p className="flxpt-muted">
              {t('Track code')}: <strong>{e.trackCode}</strong> · {e.createdAt.label}
              {e.ip ? ' · IP ' + e.ip : ''}
            </p>
            <dl className="flxfrm-fields">
              {(e.fields ?? []).map((f, i) => (
                <div key={i}>
                  <dt>{f.label}</dt>
                  <dd>
                    {f.isLink ? (
                      <a href={f.value} target="_blank" rel="noopener noreferrer">
                        {f.value}
                      </a>
                    ) : (
                      f.value
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </Section>
          <Section title={t('Replies')}>
            {e.replies?.length ? (
              <ul className="flxfrm-replies">
                {e.replies.map((r) => (
                  <li key={r.databaseId} className={r.byStaff ? 'is-staff' : ''}>
                    <small>
                      {r.author || (r.byStaff ? t('Staff') : t('Visitor'))} · <span title={r.createdAt.label}>{r.createdAt.relative}</span>
                    </small>
                    {r.state ? <small>{r.state === 'closed' ? t('Closed the conversation.') : t('Opened the conversation.')}</small> : null}
                    {r.body ? <p>{r.body}</p> : null}
                    {r.attachments.map((a) => (
                      <a key={a} href={a} target="_blank" rel="noopener noreferrer" className="flxfrm-clip">
                        {a.split('/').pop()}
                      </a>
                    ))}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flxpt-muted">{t('No replies yet.')}</p>
            )}
            <Textarea rows={4} value={text} placeholder={t('Write a reply')} aria-label={t('Write a reply')} onChange={(ev) => setText(ev.target.value)} />
            <div className="flxpt-row">
              <Button type="button" disabled={reply.isPending || !text.trim()} onClick={() => void send()}>
                {t('Send reply')}
              </Button>
              <Button variant="outline" type="button" className="is-last" disabled={reply.isPending} onClick={() => void send(!e.closed)}>
                {e.closed ? t('Open conversation') : t('Close conversation')}
              </Button>
            </div>
          </Section>
        </div>
      ) : null}
      {ask ? (
        <ConfirmDialog
          title={t('Delete')}
          text={t('Delete this response and its replies? This cannot be undone.')}
          cancel={t('Cancel')}
          action={t('Delete')}
          busy={del.isPending}
          onConfirm={() => void remove()}
          onClose={() => setAsk(false)}
        />
      ) : null}
    </>
  );
}
