import { useState } from 'react';
import { useFlxMutation } from '@fluxwp/graphql/react';
import { FlxPaymentKindsSave } from '@fluxwp/graphql/operations';
import { Check } from '@fluxwp/ui';
import { Button, Input, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { Plus, Trash2 } from 'lucide-react';
import { FormSheet, Note, StatusBadge } from '../parts';
import { msg } from './components';
import type { Translate } from './i18n';
import type { LedgerKind } from './types';

interface Row {
  key: string;
  label: string;
  unit: string;
  unitLabel: string;
  iban: boolean;
  active: boolean;
  builtin: boolean;
  accounts: number;
}

/** Account types: built-in ones can be renamed and switched off; new ones (silver, cheque, crypto…) added. */
export function LedgerKinds({
  t,
  kinds,
  onClose,
  onSaved,
}: {
  t: Translate;
  kinds: LedgerKind[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [rows, setRows] = useState<Row[]>(() => kinds.map((k) => ({ ...k })));
  const [err, setErr] = useState('');
  const put = (i: number, patch: Partial<Row>) => setRows((o) => o.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const save = useFlxMutation(FlxPaymentKindsSave, {
    onSuccess: (r) => {
      const x = r.flxPaymentKindsSave;
      if (!x) return setErr(t('The action could not be completed.'));
      if (x.errors.length) return setErr(x.errors.map((e) => e.message).join(' '));
      onSaved(x.message);
    },
    onError: (e) => setErr(msg(e, t)),
  });
  const submit = () => {
    setErr('');
    save.mutate({
      input: {
        kinds: rows
          .filter((r) => r.key || r.label.trim())
          .map((r) => ({
            key: r.key,
            label: r.label.trim(),
            unit: r.unit.trim().toUpperCase(),
            unitLabel: r.unitLabel.trim(),
            iban: r.iban,
            active: r.active,
          })),
      },
    });
  };

  return (
    <FormSheet
      title={t('Account types')}
      text={t(
        'Add a type for anything else you keep (silver, cheque, crypto…). Give it a unit code when its amounts are not money (XAG, ADET); leave it empty and each account picks its currency. A switched off type is not offered for new accounts; its accounts stay.',
      )}
      size="xl"
      busy={save.isPending}
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="outline" disabled={save.isPending} onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="button" disabled={save.isPending} onClick={submit}>
            {save.isPending ? t('Saving…') : t('Save')}
          </Button>
        </>
      }
    >
      <Table className="flxpay-kinds" aria-label={t('Account types')}>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">{t('Name')}</TableHead>
            <TableHead scope="col">{t('Unit code')}</TableHead>
            <TableHead scope="col">{t('Unit label')}</TableHead>
            <TableHead scope="col">{t('IBAN required')}</TableHead>
            <TableHead scope="col">{t('On')}</TableHead>
            <TableHead scope="col">
              <span className="sr-only">{t('Actions')}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r, i) => (
            <TableRow key={r.key || 'new-' + i}>
              <TableCell data-label={t('Name')}>
                <div className="flxpt-cell">
                  <Input value={r.label} aria-label={t('Name')} onChange={(e) => put(i, { label: e.currentTarget.value })} />
                  {(r.builtin || r.accounts > 0) && (
                    <span className="flxpt-row">
                      {r.builtin && <StatusBadge>{t('built-in')}</StatusBadge>}
                      {r.accounts > 0 && <small>{t('%d accounts', r.accounts)}</small>}
                    </span>
                  )}
                </div>
              </TableCell>
              <TableCell data-label={t('Unit code')}>
                <Input
                  className="flxpos-code"
                  value={r.unit}
                  maxLength={8}
                  disabled={r.builtin || r.accounts > 0}
                  placeholder={t('currency')}
                  aria-label={t('Unit code')}
                  onChange={(e) => put(i, { unit: e.currentTarget.value.toUpperCase() })}
                />
              </TableCell>
              <TableCell data-label={t('Unit label')}>
                <Input value={r.unitLabel} disabled={!r.unit} aria-label={t('Unit label')} onChange={(e) => put(i, { unitLabel: e.currentTarget.value })} />
              </TableCell>
              <TableCell data-label={t('IBAN required')}>
                <Check checked={r.iban} disabled={r.builtin} aria-label={t('IBAN required')} onChange={(iban) => put(i, { iban })} />
              </TableCell>
              <TableCell data-label={t('On')}>
                <Check switch checked={r.active} aria-label={t('On')} onChange={(active) => put(i, { active })} />
              </TableCell>
              <TableCell>
                {!r.builtin && r.accounts === 0 && (
                  <Button type="button" variant="ghost" size="icon-sm" aria-label={t('Remove')} title={t('Remove')} onClick={() => setRows((o) => o.filter((_x, j) => j !== i))}>
                    <Trash2 aria-hidden="true" />
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setRows((o) => [...o, { key: '', label: '', unit: '', unitLabel: '', iban: false, active: true, builtin: false, accounts: 0 }])}
        >
          <Plus aria-hidden="true" />
          {t('Add type')}
        </Button>
      </div>
      {err && <Note kind="bad">{err}</Note>}
    </FormSheet>
  );
}
