// Forms › Forms: every form with its responses, shortcode, builder link, copy and delete.
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ClipboardList } from 'lucide-react';
import type { FlxFormsAdminFormsQuery } from '@fluxwp/graphql/types';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxFormsAdminForms, FlxFormsDashboard, FlxFormsFormDelete, FlxFormsFormDuplicate, FlxFormsFormOptions } from '@fluxwp/graphql/operations';
import { DataTable, ListFilters, Loading, PageActions, type DataTableColumn } from '@fluxwp/ui';
import { Button, DropdownMenuItem, DropdownMenuSeparator, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { ConfirmDialog, EmptyBox, RowMenu, StatusBadge, useTyped } from '../parts';
import { FormsError, copyText, errorText, payloadError, typeLabel, useForms, useGrowing } from './common';

type Row = FlxFormsAdminFormsQuery['flxFormsAdminForms']['nodes'][number];

const TYPES = ['form', 'survey', 'subscribe', 'payment', 'register', 'login', 'smart'];

export function FormsPage() {
  const { t, go, toast, num, wp } = useForms();
  const host = useHost();
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const first = () => setCursor(undefined);
  const [typed, setTyped, search, find] = useTyped('', first);
  const [type, setType] = useState('');
  const [ask, setAsk] = useState<Row | null>(null);

  const list = useFlxQuery(FlxFormsAdminForms, { first: 50, after: cursor, search: search || undefined, type: type || undefined });
  const page = list.data?.flxFormsAdminForms;
  const [rows, setRows] = useGrowing<Row>(page?.nodes, list.dataUpdatedAt, cursor !== undefined);

  const refresh = () => {
    first();
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxFormsAdminForms) });
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxFormsFormOptions) });
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxFormsDashboard) });
  };
  const dup = useFlxMutation(FlxFormsFormDuplicate);
  const del = useFlxMutation(FlxFormsFormDelete);

  const duplicate = async (row: Row) => {
    try {
      const r = (await dup.mutateAsync({ input: { id: row.databaseId } })).flxFormsFormDuplicate;
      const err = payloadError(r?.errors);
      if (err) throw new Error(err);
      toast(t('Form copied.'));
      refresh();
    } catch (e) {
      toast(errorText(e, t('Something went wrong.')), 'error');
    }
  };
  const remove = async (row: Row) => {
    try {
      const r = (await del.mutateAsync({ input: { id: row.databaseId } })).flxFormsFormDelete;
      const err = payloadError(r?.errors);
      if (err) throw new Error(err);
      setRows((l) => l.filter((x) => x.databaseId !== row.databaseId));
      toast(t('Form deleted.'));
      setAsk(null);
      refresh();
    } catch (e) {
      toast(errorText(e, t('Something went wrong.')), 'error');
    }
  };

  const total = page?.totalCount ?? rows.length;
  const columns: DataTableColumn<Row>[] = [
    {
      id: 'name',
      label: t('Name'),
      className: 'flxpt-block',
      render: (row) => (
        <span className="flxpt-cell">
          <Button variant="link" size={null} type="button" className="flxpt-link" onClick={() => go('responses', { form: row.databaseId })}>
            {row.title}
          </Button>
          <small>
            #{row.databaseId} · {t('Created')} {row.createdAt.label}
          </small>
        </span>
      ),
    },
    { id: 'type', label: t('Type'), render: (row) => <StatusBadge>{typeLabel(row.formType, t)}</StatusBadge> },
    {
      id: 'responses',
      label: t('Responses'),
      minPreset: 'simple',
      className: 'flxpt-num flxpt-tabular',
      render: (row) => (
        <span className="flxpt-cell">
          {num(row.responses)}
          {row.unread ? <StatusBadge tone="accent">{t('{n} unread', { n: num(row.unread) })}</StatusBadge> : null}
        </span>
      ),
    },
    { id: 'last', label: t('Last response'), className: 'flxpt-nowrap', render: (row) => (row.lastResponseAt ? <span title={row.lastResponseAt.label}>{row.lastResponseAt.relative}</span> : '—') },
    {
      id: 'shortcode',
      label: t('Shortcode'),
      render: (row) => (
        <Button variant="secondary" size="xs" type="button" className="flxfrm-code" title={t('Copy shortcode')} onClick={() => void copyText(row.shortcode, toast, t)}>
          {row.shortcode}
        </Button>
      ),
    },
    {
      id: 'actions',
      label: t('Actions'),
      locked: true,
      className: 'flxpt-num',
      render: (row) => (
        <span className="flxpt-row is-tight is-end">
          {wp ? (
            <Button variant="outline" size="sm" type="button" aria-label={t('Edit') + ': ' + row.title} onClick={() => host.openUrl(row.editUrl)}>
              {t('Edit')}
            </Button>
          ) : null}
          <RowMenu label={t('Actions')} name={row.title}>
            <DropdownMenuItem disabled={dup.isPending} onSelect={() => void duplicate(row)}>
              {t('Duplicate')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => setAsk(row)}>
              {t('Delete')}
            </DropdownMenuItem>
          </RowMenu>
        </span>
      ),
    },
  ];

  return (
    <>
      {wp ? (
        <PageActions>
          <Button type="button" onClick={() => go('create')}>
            {t('New form')}
          </Button>
        </PageActions>
      ) : null}
      <DataTable<Row>
        id="flxfrm-forms"
        label={t('Forms')}
        rows={rows}
        rowId={(row) => String(row.databaseId)}
        columns={columns}
        features={['search', 'filters', 'resizing', 'reordering']}
        busy={list.isFetching}
        searchActive={search !== ''}
        filtersActive={type !== ''}
        toolbar={(visible) => (
          <ListFilters
            id="flxfrm-forms"
            search={visible.search && { label: t('Search name or id'), value: typed, onChange: setTyped, onSubmit: () => find(), ...(typed ? { onClear: () => find('') } : {}) }}
            chips={
              visible.filters && (
                <div className="flxfrm-filters">
                  <SelectField
                    aria-label={t('Type')}
                    value={type}
                    onValueChange={(next) => {
                      setType(next);
                      first();
                    }}
                  >
                    <SelectOption value="">{t('All types')}</SelectOption>
                    {TYPES.map((x) => (
                      <SelectOption key={x} value={x}>
                        {typeLabel(x, t)}
                      </SelectOption>
                    ))}
                  </SelectField>
                  <span className="flxpt-muted">{t('{n} forms', { n: num(total) })}</span>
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
            <EmptyBox icon={ClipboardList} title={t('No forms yet.')} />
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
          text={t('Delete the form "{name}" and its {n} responses? This cannot be undone.', { name: ask.title, n: num(ask.responses) })}
          cancel={t('Cancel')}
          action={t('Delete')}
          busy={del.isPending}
          onConfirm={() => void remove(ask)}
          onClose={() => setAsk(null)}
        />
      ) : null}
    </>
  );
}
