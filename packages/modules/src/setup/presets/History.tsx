// What presets, updates and proposed changes did to the site, newest first; the ones that kept a record can be undone.
import { useState } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxSetupPresetHistory, FlxSetupPresetRevert } from '@fluxwp/graphql/operations';
import type { FlxSetupPresetHistoryQuery } from '@fluxwp/graphql/types';
import { confirmDialog, Empty } from '@fluxwp/ui';
import { Alert, AlertAction, AlertDescription, Badge, Button, Card, CardContent, Skeleton, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, type BadgeProps } from '@fluxwp/ui/reui';
import { ChevronLeft, ChevronRight, CircleX, History, Undo2 } from 'lucide-react';
import { errorText } from '../shared';
import { usePresets, useSend } from './shared';

type Entry = FlxSetupPresetHistoryQuery['flxSetupPresetHistory']['rows'][number];
const TONE: Record<string, NonNullable<BadgeProps['variant']>> = {
  base: 'success-light',
  migration: 'primary-light',
  sync: 'primary-light',
  patch: 'info-light',
  revert: 'warning-light',
  remove: 'destructive-light',
};

export function PresetHistory() {
  const { t, toast, refresh } = usePresets();
  const send = useSend();
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState('');
  const q = useFlxQuery(FlxSetupPresetHistory, { page }, { placeholderData: keepPreviousData });

  const undo = async (e: Entry) => {
    if (!(await confirmDialog(t('Undo this change? What it changed goes back to how it was; pages it created move to the trash.')))) return;
    setBusy(e.run);
    try {
      const r = await send(FlxSetupPresetRevert, { input: { run: e.run } }, (x) => x.flxSetupPresetRevert);
      toast(r.message ?? t('Done.'));
      setPage(1);
    } catch (x) {
      toast(errorText(x, t('The action could not be completed.')), 'error');
    } finally {
      setBusy('');
      void refresh(true);
    }
  };

  if (!q.data) {
    return q.error ? (
      <Alert variant="destructive">
        <CircleX />
        <AlertDescription>{errorText(q.error, t('The history could not be loaded.'))}</AlertDescription>
        <AlertAction>
          <Button type="button" size="sm" variant="outline" onClick={() => void q.refetch()}>
            {t('Try again')}
          </Button>
        </AlertAction>
      </Alert>
    ) : (
      <Skeleton style={{ height: 320 }} />
    );
  }
  const h = q.data.flxSetupPresetHistory;
  if (!h.total) {
    return (
      <Card>
        <CardContent>
          <Empty icon={<History size={28} aria-hidden="true" />} title={t('Nothing applied yet.')} />
        </CardContent>
      </Card>
    );
  }
  return (
    <div className="flxkp-stack">
      <Card className="flxkp-table">
        <Table className="flxkp-history">
          <TableHeader>
            <TableRow>
              <TableHead>{t('Time')}</TableHead>
              <TableHead>{t('Action')}</TableHead>
              <TableHead>{t('Source')}</TableHead>
              <TableHead>{t('Result')}</TableHead>
              <TableHead>
                <span className="screen-reader-text">{t('Undo')}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {h.rows.map((e, i) => (
              <TableRow key={e.run + e.at + i}>
                <TableCell data-label={t('Time')}>{e.at}</TableCell>
                <TableCell data-label={t('Action')} className="flxkp-history__what">
                  <span className="flxkp-row">
                    <Badge variant={TONE[e.kind] ?? 'outline'}>{e.action}</Badge>
                    <strong>{e.title || e.preset}</strong>
                  </span>
                  {e.title && e.title !== e.preset && <span className="flxkp-muted">{e.preset}</span>}
                </TableCell>
                <TableCell data-label={t('Source')}>{[e.source, e.user].filter(Boolean).join(' · ')}</TableCell>
                <TableCell data-label={t('Result')}>
                  {e.counts
                    .filter((c) => c.count)
                    .map((c) => c.label + ': ' + c.count)
                    .join(', ') || '—'}
                </TableCell>
                <TableCell className="flxkp-history__end">
                  {e.canUndo && (
                    <Button type="button" size="sm" variant="outline" disabled={!!busy} onClick={() => void undo(e)}>
                      <Undo2 />
                      {t('Undo')}
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      {h.pages > 1 && (
        <nav className="flxkp-row flxkp-pages" aria-label={t('History pages')}>
          <Button type="button" variant="outline" size="icon" aria-label={t('Previous page')} disabled={h.page <= 1 || q.isFetching} onClick={() => setPage(h.page - 1)}>
            <ChevronLeft />
          </Button>
          <span>{t('Page %1$d of %2$d', h.page, h.pages)}</span>
          <Button type="button" variant="outline" size="icon" aria-label={t('Next page')} disabled={h.page >= h.pages || q.isFetching} onClick={() => setPage(h.page + 1)}>
            <ChevronRight />
          </Button>
        </nav>
      )}
    </div>
  );
}
