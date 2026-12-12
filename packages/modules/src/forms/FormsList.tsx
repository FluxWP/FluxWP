// Forms › Forms: every form with its responses, shortcode, builder link, copy and delete.
import { Badge, Button, Card, Input, NativeSelect, NativeSelectOption, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { FlxFormsAdminFormsQuery } from '@fluxwp/graphql/types';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxFormsAdminForms, FlxFormsDashboard, FlxFormsFormDelete, FlxFormsFormDuplicate, FlxFormsFormOptions } from '@fluxwp/graphql/operations';
import { Loading } from '@fluxwp/ui';
import { useHost } from '../host';
import { FormsError, FormsDialog, errorText, payloadError, typeLabel, useForms } from './common';

type Row = FlxFormsAdminFormsQuery['flxFormsAdminForms']['nodes'][number];

const TYPES = ['form', 'survey', 'subscribe', 'payment', 'register', 'login', 'smart'];

export function FormsPage() {
  const { t, go, toast, num, wp } = useForms();
  const host = useHost();
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const [rows, setRows] = useState<Row[]>([]);
  const [ask, setAsk] = useState<Row | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setQ(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    setCursor(undefined);
  }, [q, type]);

  const list = useFlxQuery(FlxFormsAdminForms, { first: 50, after: cursor, search: q || undefined, type: type || undefined });
  useEffect(() => {
    const nodes = list.data?.flxFormsAdminForms.nodes;
    if (!nodes) return;
    setRows((prev) => {
      const next = cursor ? [...prev, ...nodes] : nodes;
      const seen = new Set<number>();
      return next.filter((r) => (seen.has(r.databaseId) ? false : (seen.add(r.databaseId), true)));
    });
  }, [list.dataUpdatedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = () => {
    setCursor(undefined);
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxFormsAdminForms) });
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxFormsFormOptions) });
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxFormsDashboard) });
  };
  const dup = useFlxMutation(FlxFormsFormDuplicate);
  const del = useFlxMutation(FlxFormsFormDelete);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(t('Copied.'));
    } catch {
      toast(text);
    }
  };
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

  const total = list.data?.flxFormsAdminForms.totalCount ?? rows.length;

  return (
    <div>
      <div className="flxfrm-filters">
        <Input type="search" value={search} placeholder={t('Search name or id')} aria-label={t('Search name or id')} onChange={(e) => setSearch(e.target.value)} />
        <NativeSelect aria-label={t('Type')} value={type} onChange={(e) => setType(e.target.value)}>
          <NativeSelectOption value="">{t('All types')}</NativeSelectOption>
          {TYPES.map((x) => (
            <NativeSelectOption key={x} value={x}>
              {typeLabel(x, t)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <span className="flxfrm-muted">{t('{n} forms', { n: num(total) })}</span>
        {wp ? (
          <Button size="sm" type="button" className="flxfrm-push" onClick={() => go('create')}>
            {t('New form')}
          </Button>
        ) : null}
      </div>
      {list.isLoading && !rows.length ? <Loading /> : null}
      {list.isError ? <FormsError>{errorText(list.error, t('Something went wrong.'))}</FormsError> : null}
      <Card size="sm" className="flxfrm-card is-flush">
        <Table className="flxfrm-table">
          <TableHeader>
            <TableRow>
              <TableHead>{t('Name')}</TableHead>
              <TableHead>{t('Type')}</TableHead>
              <TableHead className="is-num">{t('Responses')}</TableHead>
              <TableHead>{t('Last response')}</TableHead>
              <TableHead>{t('Shortcode')}</TableHead>
              <TableHead aria-label={t('Edit')} />
            </TableRow>
          </TableHeader>
          <TableBody>
            {!rows.length && list.isSuccess ? (
              <TableRow>
                <TableCell colSpan={6} className="flxfrm-muted">
                  {t('No forms yet.')}
                </TableCell>
              </TableRow>
            ) : null}
            {rows.map((row) => (
              <TableRow key={row.databaseId}>
                <TableCell data-label={t('Name')}>
                  <Button variant="link" size="sm" type="button" className="flxfrm-link" onClick={() => go('responses', { form: row.databaseId })}>
                    <strong>{row.title}</strong>
                  </Button>
                  <div className="flxfrm-muted">
                    #{row.databaseId} · {t('Created')} {row.createdAt.label}
                  </div>
                </TableCell>
                <TableCell data-label={t('Type')}>
                  <Badge radius="full" variant="secondary" className="flxfrm-badge">{typeLabel(row.formType, t)}</Badge>
                </TableCell>
                <TableCell data-label={t('Responses')} className="is-num">
                  {num(row.responses)}
                  {row.unread ? <Badge radius="full" variant="primary-light" className="flxfrm-badge is-new">{t('{n} unread', { n: num(row.unread) })}</Badge> : null}
                </TableCell>
                <TableCell data-label={t('Last response')}>{row.lastResponseAt ? <span title={row.lastResponseAt.label}>{row.lastResponseAt.relative}</span> : <span className="flxfrm-muted">—</span>}</TableCell>
                <TableCell data-label={t('Shortcode')}>
                  <Button variant="secondary" size="xs" type="button" className="flxfrm-code" title={t('Copy shortcode')} onClick={() => void copy(row.shortcode)}>
                    {row.shortcode}
                  </Button>
                </TableCell>
                <TableCell className="flxfrm-rowactions">
                  {wp ? (
                    <Button variant="outline" size="sm" type="button" onClick={() => host.openUrl(row.editUrl)}>
                      {t('Edit')}
                    </Button>
                  ) : null}
                  <Button variant="outline" size="sm" type="button" disabled={dup.isPending} onClick={() => void duplicate(row)}>
                    {t('Duplicate')}
                  </Button>
                  <Button variant="outline" size="sm" type="button" className="is-danger-text" onClick={() => setAsk(row)}>
                    {t('Delete')}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      {list.data?.flxFormsAdminForms.pageInfo.hasNextPage ? (
        <Button variant="outline" size="sm" type="button" disabled={list.isFetching} onClick={() => setCursor(list.data?.flxFormsAdminForms.pageInfo.endCursor ?? undefined)}>
          {t('Load more')}
        </Button>
      ) : null}
      {ask ? (
        <FormsDialog title={t('Delete')} onClose={() => setAsk(null)} description={t('Delete the form "{name}" and its {n} responses? This cannot be undone.', { name: ask.title, n: num(ask.responses) })}>
          <Button variant="outline" size="sm" type="button" onClick={() => setAsk(null)}>
            {t('Cancel')}
          </Button>
          <Button variant="destructive" size="sm" type="button" disabled={del.isPending} onClick={() => void remove(ask)}>
            {t('Delete')}
          </Button>
        </FormsDialog>
      ) : null}
    </div>
  );
}
