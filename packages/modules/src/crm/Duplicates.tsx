// CRM › Possible duplicates: pick the card to keep, merge the others into it.
import { Button, Card as ReCard, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxCrmContactMerge, FlxCrmDuplicates } from '@fluxwp/graphql/operations';
import type { FlxCrmDuplicatesQuery } from '@fluxwp/graphql/types';
import { Loading } from '@fluxwp/ui';
import { Modal, Empty, Head, errText, href, useCrm } from './ui';

type Group = FlxCrmDuplicatesQuery['flxContactDuplicates'][number];

export function Duplicates(_props: { go: (to: string) => void }) {
  const crm = useCrm();
  const { t, can } = crm;
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxCrmDuplicates, {});
  const merge = useFlxMutation(FlxCrmContactMerge);
  const [keep, setKeep] = useState<Record<number, string>>({});
  const [skip, setSkip] = useState<Record<string, boolean>>({});
  const [ask, setAsk] = useState<{ gi: number; group: Group } | null>(null);

  if (q.isLoading) return <Loading />;
  const groups = q.data?.flxContactDuplicates ?? [];
  const keptOf = (gi: number, g: Group) => keep[gi] ?? g.items[0]?.contact.id ?? '';
  const run = async () => {
    if (!ask) return;
    const kept = keptOf(ask.gi, ask.group);
    const dups = ask.group.items.map((i) => i.contact.id).filter((id) => id !== kept && !skip[id]);
    setAsk(null);
    try {
      if (!kept || dups.length === 0) throw new Error(t('Pick the card to keep and at least one other card.'));
      const r = (await merge.mutateAsync({ input: { keepId: kept, duplicateIds: dups } })).flxContactMerge;
      if (!r || r.errors.length) throw new Error(errText(r?.errors));
      crm.tell('ok', t('Cards merged.'));
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxCrmDuplicates) });
      void qc.invalidateQueries({ queryKey: [scope, 'gql'] });
    } catch (e) {
      crm.fail(e);
    }
  };

  return (
    <>
      <Head
        title={t('Possible duplicates')}
        lead={t('The same person can arrive twice, e.g. once with only a phone and later with only an e-mail. Pick the card to keep: the others are merged into it, and every package moves its records (certificates, donations…) to it.')}
        back={{ to: 'contacts', label: t('Contacts') }}
      />
      {groups.length === 0 ? (
        <Empty icon="check" title={t('No likely duplicates.')} />
      ) : (
        groups.map((g, gi) => (
          <ReCard key={gi} className="flxcrm-card flxcrm-card--flush">
            <p className="flxcrm-muted" style={{ padding: '12px 18px 0', margin: 0 }}>
              {g.why === 'phone' ? t('Same phone number') : t('Same name')}
            </p>
            <Table className="flxcrm-table">
              <TableHeader>
                <TableRow>
                  <TableHead>{t('Keep')}</TableHead>
                  <TableHead>{t('Merge')}</TableHead>
                  <TableHead>{t('Name')}</TableHead>
                  <TableHead>{t('Phone')}</TableHead>
                  <TableHead>{t('E-mail')}</TableHead>
                  <TableHead>{t('Used by')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {g.items.map((i) => (
                  <TableRow key={i.contact.id}>
                    <TableCell>
                      <input type="radio" name={'keep' + gi} disabled={!can} checked={keptOf(gi, g) === i.contact.id} onChange={() => setKeep({ ...keep, [gi]: i.contact.id })} aria-label={t('Keep')} />
                    </TableCell>
                    <TableCell>
                      <input type="checkbox" disabled={!can || keptOf(gi, g) === i.contact.id} checked={keptOf(gi, g) === i.contact.id ? false : !skip[i.contact.id]} onChange={(e) => setSkip({ ...skip, [i.contact.id]: !e.currentTarget.checked })} aria-label={t('Merge')} />
                    </TableCell>
                    <TableCell>
                      <a href={href('contact/' + i.contact.databaseId)}>
                        <strong>{i.contact.name || '#' + i.contact.databaseId}</strong>
                      </a>
                    </TableCell>
                    <TableCell>{i.contact.phone?.display ?? '—'}</TableCell>
                    <TableCell>{i.contact.email ?? '—'}</TableCell>
                    <TableCell>{i.usedBy.length ? i.usedBy.join(', ') : '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {can && (
              <p style={{ padding: '0 18px 14px' }}>
                <Button type="button" disabled={merge.isPending} onClick={() => setAsk({ gi, group: g })}>
                  {t('Merge into the kept card')}
                </Button>
              </p>
            )}
          </ReCard>
        ))
      )}
      {ask && (
        <Modal title={t('Merge into the kept card')} onClose={() => setAsk(null)}>
          <p>{t('The other cards are merged into the kept one. This cannot be undone.')}</p>
          <div className="flxcrm-modal-actions">
            <Button variant="outline" type="button" onClick={() => setAsk(null)}>
              {t('Cancel')}
            </Button>
            <Button type="button" onClick={() => void run()}>
              {t('Merge')}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
