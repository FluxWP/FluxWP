import { useState } from 'react';
import type { FlxPosProviderGroup } from '@fluxwp/graphql/types';
import { Button, Input } from '@fluxwp/ui/reui';
import { ChevronRight, CreditCard, Gift, Landmark, Search, Wallet } from 'lucide-react';
import { EmptyBox, FieldGroup, FormDialog, StatusBadge } from '../parts';
import type { Translate } from './i18n';
import type { Provider } from './types';

const groupsInOrder: FlxPosProviderGroup[] = ['BANK', 'PSP', 'WALLET', 'MEAL'];
const groupIcons = { BANK: Landmark, PSP: CreditCard, WALLET: Wallet, MEAL: Gift };
export const providerIcon = (group?: FlxPosProviderGroup) => (group ? groupIcons[group] : Landmark);

export function ProviderPicker({
  t,
  providers,
  onPick,
  onClose,
}: {
  t: Translate;
  providers: Provider[];
  onPick: (p: Provider) => void;
  onClose: () => void;
}) {
  const [s, setS] = useState('');
  const groups: Record<FlxPosProviderGroup, string> = {
    BANK: t('Banks'),
    PSP: t('Payment institutions'),
    WALLET: t('Wallets and other methods'),
    MEAL: t('Meal and gift cards'),
  };
  const norm = (x: string) => x.toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g, '');
  const hit = providers.filter((p) => norm(p.name + ' ' + p.id).includes(norm(s.trim())));
  return (
    <FormDialog title={t('Pick a provider')} size="lg" onClose={onClose}>
      <Input
        type="search"
        autoFocus
        value={s}
        aria-label={t('Search: bank or company name')}
        placeholder={t('Search: bank or company name')}
        onChange={(e) => setS(e.currentTarget.value)}
      />
      {groupsInOrder.map((g) => {
        const rows = hit.filter((p) => p.group === g);
        if (!rows.length) return null;
        const Icon = providerIcon(g);
        return (
          <FieldGroup key={g} icon={Icon} title={groups[g]}>
            <div className="flxpos-providers">
              {rows.map((p) => (
                <Button key={p.id} type="button" variant="outline" size={null} className="flxpos-provider" onClick={() => onPick(p)}>
                  <span className="flxpt-cell">
                    <strong>{p.name}</strong>
                    <small>{p.currencies.slice(0, 4).join(' · ')}</small>
                    {!p.ready && <StatusBadge tone="warn">{t('needs a live test')}</StatusBadge>}
                  </span>
                  <ChevronRight size={16} aria-hidden="true" className="flxpt-flip" />
                </Button>
              ))}
            </div>
          </FieldGroup>
        );
      })}
      {hit.length === 0 && <EmptyBox icon={Search} title={t('Nothing found.')} />}
    </FormDialog>
  );
}
