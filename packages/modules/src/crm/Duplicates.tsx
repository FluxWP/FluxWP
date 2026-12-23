// CRM › Possible duplicates: pick the card to keep, merge the others into it.
import { useState } from 'react';
import { CircleCheck } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxCrmContactMerge, FlxCrmDuplicates } from '@fluxwp/graphql/operations';
import type { FlxCrmDuplicatesQuery } from '@fluxwp/graphql/types';
import { Check, DataTable, Loading, type DataTableColumn } from '@fluxwp/ui';
import { Button } from '@fluxwp/ui/reui';
import { ConfirmDialog } from '../parts';
import { Blank, Failed, Head, errText, href, useCrm } from './ui';

type Group = FlxCrmDuplicatesQuery['flxContactDuplicates'][number];
type Item = Group['items'][number];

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

  const columns = (gi: number, g: Group): DataTableColumn<Item>[] => [
    { id: 'keep', label: t('Keep'), minPreset: 'simple', render: (i) => <Check radio name={'keep' + gi} disabled={!can} checked={keptOf(gi, g) === i.contact.id} onChange={() => setKeep({ ...keep, [gi]: i.contact.id })} aria-label={t('Keep') + ' · ' + (i.contact.name || '#' + i.contact.databaseId)} /> },
    {
      id: 'merge',
      label: t('Merge'),
      minPreset: 'simple',
      render: (i) => {
        const kept = keptOf(gi, g) === i.contact.id;
        return <Check disabled={!can || kept} checked={!kept && !skip[i.contact.id]} onChange={(on) => setSkip({ ...skip, [i.contact.id]: !on })} aria-label={t('Merge') + ' · ' + (i.contact.name || '#' + i.contact.databaseId)} />;
      },
    },
    {
      id: 'name',
      label: t('Name'),
      locked: true,
      minPreset: 'simple',
      render: (i) => (
        <a href={href('contact/' + i.contact.databaseId)}>
          <strong>{i.contact.name || '#' + i.contact.databaseId}</strong>
        </a>
      ),
    },
    { id: 'phone', label: t('Phone'), minPreset: 'simple', render: (i) => (i.contact.phone ? <span className="flxpt-amount">{i.contact.phone.display}</span> : '—') },
    { id: 'email', label: t('E-mail'), minPreset: 'simple', render: (i) => i.contact.email ?? '—' },
    { id: 'usedBy', label: t('Used by'), render: (i) => (i.usedBy.length ? i.usedBy.join(', ') : '—') },
  ];

  return (
    <>
      <Head
        title={t('Possible duplicates')}
        lead={t('The same person can arrive twice, e.g. once with only a phone and later with only an e-mail. Pick the card to keep: the others are merged into it, and every package moves its records (certificates, donations…) to it.')}
        back={{ to: 'contacts', label: t('Contacts') }}
      />
      {q.isError ? (
        <Failed error={q.error} />
      ) : groups.length === 0 ? (
        <Blank icon={CircleCheck} title={t('No likely duplicates.')} />
      ) : (
        groups.map((g, gi) => (
          <DataTable<Item>
            key={gi}
            id="flxcrm-duplicates"
            label={g.why === 'phone' ? t('Same phone number') : t('Same name')}
            locale={crm.lang}
            header={
              <div className="flxpt-row">
                <h2 className="flxpt-head">{g.why === 'phone' ? t('Same phone number') : t('Same name')}</h2>
                {can && (
                  <Button className="is-last" size="sm" type="button" disabled={merge.isPending} onClick={() => setAsk({ gi, group: g })}>
                    {t('Merge into the kept card')}
                  </Button>
                )}
              </div>
            }
            rows={g.items}
            rowId={(i) => i.contact.id}
            columns={columns(gi, g)}
            features={['resizing', 'reordering']}
          />
        ))
      )}
      {ask && (
        <ConfirmDialog
          title={t('Merge into the kept card')}
          text={t('The other cards are merged into the kept one. This cannot be undone.')}
          cancel={t('Cancel')}
          action={t('Merge')}
          onConfirm={() => void run()}
          onClose={() => setAsk(null)}
        />
      )}
    </>
  );
}
