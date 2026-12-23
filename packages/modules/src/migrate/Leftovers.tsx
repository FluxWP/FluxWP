// What is left under the old names after the old-name transfer; deleting cannot be undone.
import { useEffect, useState } from 'react';
import { useFlxMutation, useFlxQuery } from '@fluxwp/graphql/react';
import { FlxMigrateCleanup, FlxMigrateLeftovers } from '@fluxwp/graphql/operations';
import { Check, confirmDialog, Empty, Loading } from '@fluxwp/ui';
import { Button, Card, CardContent } from '@fluxwp/ui/reui';
import type { Translate } from './i18n';
import { Failure } from './shared';

interface Props {
  busy: boolean;
  t: Translate;
  onDone: (text: string) => void;
  onFail: (e: unknown) => void;
}

export function Leftovers({ busy, t, onDone, onFail }: Props) {
  const q = useFlxQuery(FlxMigrateLeftovers, {});
  const rows = q.data?.flxMigrateLeftovers;
  const [sel, setSel] = useState<Set<string> | null>(null);
  useEffect(() => {
    if (rows && sel === null) setSel(new Set(rows.filter((r) => r.checked).map((r) => r.id)));
  }, [rows, sel]);
  const del = useFlxMutation(FlxMigrateCleanup, {
    onSuccess: (r) => {
      const p = r.flxMigrateCleanup;
      if (p?.errors.length || !p?.result) return onFail(new Error(p?.errors[0]?.message));
      setSel(new Set(p.result.leftovers.filter((x) => x.checked).map((x) => x.id)));
      onDone(p.result.failed.length ? t('%1$s items deleted. Could not delete: %2$s', p.result.deleted, p.result.failed.join(', ')) : t('%s items deleted.', p.result.deleted));
    },
    onError: onFail,
  });
  if (!rows || !sel) return q.isError ? <Failure text={t('The list could not be loaded. Reload the page.')} /> : <Loading />;
  if (!rows.length) return <Empty title={t('No tables, folders, plugins or settings with old names are left.')} />;
  const toggle = (id: string, on: boolean) =>
    setSel((o) => {
      const n = new Set(o ?? []);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
  const groups = [...new Set(rows.map((r) => r.group))];
  const go = async () => {
    if (await confirmDialog(t('The selected items will be deleted permanently. Did you take a backup?'), true)) del.mutate({ input: { ids: [...sel] } });
  };
  return (
    <Card>
      <CardContent className="flxmg-stack">
        <p>{t('What is left under the old names after the migration. Delete it once you have checked that the site works with the new plugins; deleting cannot be undone.')}</p>
        {groups.map((g) => (
          <section key={g} className="flxmg-group">
            <h2>{rows.find((r) => r.group === g)?.groupLabel}</h2>
            {rows
              .filter((r) => r.group === g)
              .map((r) => (
                <Check key={r.id} checked={sel.has(r.id)} note={r.detail || undefined} onChange={(on) => toggle(r.id, on)}>
                  <code>{r.label}</code>
                </Check>
              ))}
          </section>
        ))}
        <div className="flxmg-actions">
          <Button type="button" variant="destructive" disabled={busy || del.isPending || sel.size === 0} onClick={() => void go()}>
            {t('Delete selected')}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
