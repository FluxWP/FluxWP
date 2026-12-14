// FluxWP Panel › Packages › History: the update records with the backup of each, pagination, the
// retention of update backups and deleting them (Flux Backup).
import { Badge, Button, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery } from '@fluxwp/graphql/react';
import { FlxSetupBackupsDelete, FlxSetupHistory, FlxSetupRetentionSave } from '@fluxwp/graphql/operations';
import type { FlxSetupHistoryQuery } from '@fluxwp/graphql/types';
import { DataTable, Loading, Modal, tableText, textKey, type DataTableColumn } from '@fluxwp/ui';
import { useSetupTable, type SetupField } from './useSetupTable';
import { useSetup, errorText, type Notice } from './shared';

type Tr = ReturnType<typeof useSetup>['t'];
type Tn = ReturnType<typeof useSetup>['tn'];

type Entry = FlxSetupHistoryQuery['flxSetupHistory']['rows'][number];
type Row = Entry & { key: string; backupId?: string };

function historyFields(t: Tr): SetupField<Row>[] {
  return [
    { id: 'package', label: t('Package'), type: 'text', read: r => r.name },
    { id: 'date', label: t('Date'), type: 'text', read: r => r.time.label,
      compare: (a, b) => Date.parse(a.time.iso) - Date.parse(b.time.iso) },
    { id: 'action', label: t('Action'), type: 'text', read: r => r.action },
    { id: 'result', label: t('Result'), type: 'option', read: r => r.success ? 'success' : 'error',
      options: [{ value: 'success', label: t('Success') }, { value: 'error', label: t('Error') }] },
    { id: 'by', label: t('By'), type: 'text', read: r => r.by },
    { id: 'backup', label: t('Backup'), type: 'option',
      read: r => !r.backup ? '' : r.backup.deleted ? 'deleted' : r.backup.locked ? 'locked' : 'available',
      options: [{ value: 'available', label: t('Backup') }, { value: 'locked', label: t('Locked') }, { value: 'deleted', label: t('Deleted') }] },
  ];
}

export function History({ t, tn, locale, notify }: { t: Tr; tn: Tn; locale: string; notify: (n: Notice) => void }) {
  const { refresh, client, scope } = useSetup();
  const [search, setSearch] = useState('');
  const labels = tableText(locale);
  const fields = useMemo(() => historyFields(t), [t]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<{ text: string; run: () => void } | null>(null);
  const [days, setDays] = useState<number | null>(null);
  const q = useFlxQuery(FlxSetupHistory, { page: 1 });
  const h = q.data?.flxSetupHistory;
  // The first page is preloaded by WordPress. The GraphQL client batches the remaining
  // pages (the log holds at most 1,000 entries) before applying local filters and sorting.
  const pages = h?.pages ?? 1;
  const rest = useQuery({
    queryKey: flxQueryKey(scope, FlxSetupHistory, { from: 2, pages }),
    enabled: pages > 1,
    queryFn: async ({ signal }) => {
      const responses = await Promise.all(Array.from({ length: pages - 1 }, (_, i) =>
        client.request(FlxSetupHistory, { page: i + 2 }, { signal })));
      return responses.flatMap(r => r.flxSetupHistory.rows);
    },
  });
  const entries = useMemo<Row[]>(() => {
    if (!h) return [];
    const seen = new Set<string>();
    return [...h.rows, ...(pages > 1 ? rest.data ?? [] : [])].map((entry, i) => {
      // A bulk backup can span API pages. Give it one selectable row and a stable ID.
      const b = entry.backup;
      const backupId = h.canDelete && b?.selectable && b.deletable && !b.deleted && !b.locked && !seen.has(b.id) ? b.id : undefined;
      if (backupId) seen.add(backupId);
      return { ...entry, key: backupId ? 'backup:' + backupId : 'entry:' + i, backupId };
    });
  }, [h, pages, rest.data]);
  const matches = useMemo(() => {
    const needle = textKey(search.trim(), locale);
    return !needle ? entries : entries.filter(e => textKey([
      e.name, e.time.label, e.action, e.by, e.message, e.success ? t('Success') : t('Error'),
      e.backup?.size, e.backup?.locked && t('Locked'), e.backup?.deleted && t('Deleted'),
    ].filter(Boolean).join(' '), locale).includes(needle));
  }, [entries, search, locale, t]);
  const table = useSetupTable('setup-history', locale, fields, matches, { key: 'date', direction: 'DESC' });
  const selected = table.rows.filter(r => r.backupId && picked.has(r.key));
  const chosen = selected.map(r => r.backupId!);
  const fail = (e: unknown) => notify({ kind: 'error', text: errorText(e, t('The action could not be completed.')) });

  const del = useFlxMutation(FlxSetupBackupsDelete, {
    onSuccess: (r) => {
      const p = r.flxSetupBackupsDelete;
      if (!p || p.errors.length) return fail(new Error(p?.errors[0]?.message));
      setPicked(new Set());
      const n = p.deleted ?? 0;
      notify({ kind: 'success', text: tn('%d backup deleted.', '%d backups deleted.', n, n) });
      void refresh();
    },
    onError: fail,
  });
  const keep = useFlxMutation(FlxSetupRetentionSave, {
    onSuccess: (r) => {
      const p = r.flxSetupRetentionSave;
      if (!p || p.errors.length) return fail(new Error(p?.errors[0]?.message));
      const n = p.deleted ?? 0;
      notify({ kind: 'success', text: t('Retention saved and applied to existing update backups.') + (n ? ' ' + tn('%d expired backup deleted.', '%d expired backups deleted.', n, n) : '') });
      void refresh();
    },
    onError: fail,
  });

  const error = q.error || (pages > 1 && rest.error);
  if (error) return <p role="alert" className="flxk-notice is-error">{error.message}</p>;
  if (!h || (pages > 1 && !rest.data)) return <Loading />;
  const ret = h.retention;
  const choices = [...new Set([...ret.choices, ...(ret.days ? [ret.days] : [])])].sort((a, b) => a - b);
  const sel = days ?? ret.days;
  const busy = keep.isPending || del.isPending || q.isFetching || rest.isFetching;
  const columns: DataTableColumn<Row>[] = fields.map(field => ({
    id: field.id, label: field.label, sortKey: field.id, filter: table.filter(field),
    group: ['result', 'backup'].includes(field.id) ? t('Result') : labels.details,
    minPreset: ['by', 'backup'].includes(field.id) ? 'standard' : 'simple',
    className: 'flxk-history-' + field.id,
    render: e => {
      switch (field.id) {
        case 'package': return <strong>{e.name}</strong>;
        case 'date': return <time dateTime={e.time.iso}>{e.time.label}</time>;
        case 'action': return e.action;
        case 'by': return e.by || '—';
        case 'result': return <div className="flxk-result">
          <Badge variant={e.success ? 'success-light' : 'destructive-light'} radius="full">{e.success ? t('Success') : t('Error')}</Badge>
          {e.message && <small className="flxk-muted">{e.message}</small>}
        </div>;
        default: {
          const b = e.backup;
          if (!b) return '—';
          if (b.deleted) return <span className="flxk-muted">{t('Deleted')}</span>;
          return <div className="flxk-backup-actions">
            <strong>{b.size}</strong>
            {b.locked ? <Badge variant="secondary" radius="full" title={t('Locked backups are never deleted automatically.')}>{t('Locked')}</Badge>
              : b.keepUntil && <small className="flxk-muted">{t('Deleted on %s', b.keepUntil.label)}</small>}
            {b.url && <Button asChild variant="outline"><a href={b.url}>{t('Open')}</a></Button>}
            {h.canDelete && b.deletable && !b.locked && <Button variant="ghost" type="button" disabled={busy} className="flxk-linkbtn is-danger"
              onClick={() => setConfirm({
                text: t('Delete this backup? It also holds the backup of the other packages in the same bulk update. This cannot be undone.'),
                run: () => del.mutate({ input: { mode: 'ONE', ids: [b.id] } }),
              })}>{t('Delete')}</Button>}
          </div>;
        }
      }
    },
  }));
  const total = (n: number) => n.toLocaleString(locale.replace('_', '-'));
  const successes = matches.filter(e => e.success).length;
  const backups = new Set(matches.flatMap(e => e.backup && !e.backup.deleted ? [e.backup.id] : []));

  return (
    <section className="flxk-history" id="flxu-history">
      {ret.available && (
        <div className="flxk-keep">
          <span className="dashicons dashicons-backup" aria-hidden="true" />
          <span className="flxk-keep__text">
            {ret.days ? (
              <>
                <label htmlFor="flxk-keep-days">{t('Update backups are deleted automatically after')}</label>
                <SelectField id="flxk-keep-days" value={sel} onValueChange={(value) => setDays(Number(value))}>
                  {choices.map((c) => (
                    <SelectOption key={c} value={c}>
                      {tn('%d day', '%d days', c, c)}
                    </SelectOption>
                  ))}
                </SelectField>
                {t('.')}
                <Button variant="outline" type="button" className="flxk-btn" disabled={busy} onClick={() => keep.mutate({ input: { days: sel } })}>
                  {t('Save')}
                </Button>
              </>
            ) : (
              <span>
                {t('Update backup retention is set on the Flux Backup settings page (with Flux Backup 1.2.0 you can also change it here).')} {ret.settingsUrl && <a href={ret.settingsUrl}>{t('Flux Backup settings')}</a>}
              </span>
            )}
            <small className="flxk-muted">{tn('Currently %1$d update backup, %2$s.', 'Currently %1$d update backups, %2$s.', ret.count, ret.count, ret.size)}</small>
          </span>
          {h.canDelete && ret.count > 0 && (
            <Button variant="outline"
              type="button"
              className="flxk-btn is-danger-outline" disabled={busy}
              onClick={() => setConfirm({ text: t('Delete all unlocked update backups? This cannot be undone.'), run: () => del.mutate({ input: { mode: 'ALL' } }) })}
            >
              {t('Delete all')}
            </Button>
          )}
        </div>
      )}

      <DataTable<Row> {...table.props} label={t('History')} columns={columns} rowId={r => r.key}
        tableClassName="flxk-history-table" busy={busy}
        header={<strong>{t('History')} · {total(table.rows.length)} / {total(entries.length)}</strong>}
        summary={[
          { label: labels.allValues, value: total(matches.length) },
          { label: t('Success'), value: total(successes) },
          { label: t('Error'), value: total(matches.length - successes) },
          { label: t('Backups'), value: total(backups.size) },
        ]}
        searchActive={!!search} toolbar={table.toolbar(labels.search + ' · ' + t('History'), search, setSearch)}
        status={!entries.length ? <p role="status">{t('No updates yet.')}</p> : null}
        selection={h.canDelete && entries.some(e => e.backupId) ? {
          selected: new Set(selected.map(r => r.key)), onChange: setPicked,
          allowed: r => !!r.backupId, label: r => r.name + ' · ' + r.time.label,
          actions: <div className="flxk-toolbar">
            <Badge variant="secondary" radius="full">{t('Backups')} · {total(chosen.length)}</Badge>
            <span className="flxk-spacer" />
            <Button variant="outline" type="button" className="flxk-btn is-danger-outline" disabled={busy || !chosen.length}
              onClick={() => setConfirm({
                text: t('Delete the selected update backups? This cannot be undone.'),
                run: () => del.mutate({ input: { mode: 'SELECTED', ids: chosen } }),
              })}>{t('Delete selected backups')}</Button>
          </div>,
        } : undefined}
      />

      {confirm && (
        <Modal title={t('Delete')} onClose={() => setConfirm(null)}>
          <p className="flxk-confirm">{confirm.text}</p>
          <div className="flxk-modal-actions">
            <Button variant="outline" type="button" className="flxk-btn" onClick={() => setConfirm(null)}>
              {t('Cancel')}
            </Button>
            <Button variant="destructive"
              type="button"
              className="flxk-btn is-danger"
              onClick={() => {
                confirm.run();
                setConfirm(null);
              }}
            >
              {t('Delete')}
            </Button>
          </div>
        </Modal>
      )}
    </section>
  );
}
