import { useState } from 'react';
import { useFlxMutation } from '@fluxwp/graphql/react';
import { FlxPaymentKindsSave } from '@fluxwp/graphql/operations';
import { Check } from '@fluxwp/ui';
import { Plus, Trash2 } from 'lucide-react';
import { Badge, Dialog, InlineNotice, msg } from './components';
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
    <Dialog
      t={t}
      title={t('Account types')}
      onClose={() => !save.isPending && onClose()}
      wide
      actions={
        <>
          <button type="button" className="btn-ghost" disabled={save.isPending} onClick={onClose}>
            {t('Cancel')}
          </button>
          <button type="button" className="btn-primary" disabled={save.isPending} onClick={submit}>
            {save.isPending ? t('Saving…') : t('Save')}
          </button>
        </>
      }
    >
      <p className="flxpos-muted">
        {t(
          'Add a type for anything else you keep (silver, cheque, crypto…). Give it a unit code when its amounts are not money (XAG, ADET); leave it empty and each account picks its currency. A switched off type is not offered for new accounts; its accounts stay.',
        )}
      </p>
      <div className="flxpos-tablewrap">
        <table className="flxpos-table flxpay-kinds">
          <thead>
            <tr>
              <th scope="col">{t('Name')}</th>
              <th scope="col">{t('Unit code')}</th>
              <th scope="col">{t('Unit label')}</th>
              <th scope="col">{t('IBAN required')}</th>
              <th scope="col">{t('On')}</th>
              <th scope="col">
                <span className="flxpos-sr">{t('Actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.key || 'new-' + i}>
                <td data-label={t('Name')}>
                  <input type="text" value={r.label} aria-label={t('Name')} onChange={(e) => put(i, { label: e.currentTarget.value })} />
                  <small className="flxpos-cell-sub">
                    {r.builtin && <Badge>{t('built-in')}</Badge>}
                    {r.accounts > 0 && t('%d accounts', r.accounts)}
                  </small>
                </td>
                <td data-label={t('Unit code')}>
                  <input
                    type="text"
                    className="code"
                    value={r.unit}
                    maxLength={8}
                    disabled={r.builtin || r.accounts > 0}
                    placeholder={t('currency')}
                    aria-label={t('Unit code')}
                    onChange={(e) => put(i, { unit: e.currentTarget.value.toUpperCase() })}
                  />
                </td>
                <td data-label={t('Unit label')}>
                  <input
                    type="text"
                    value={r.unitLabel}
                    disabled={!r.unit}
                    aria-label={t('Unit label')}
                    onChange={(e) => put(i, { unitLabel: e.currentTarget.value })}
                  />
                </td>
                <td data-label={t('IBAN required')}>
                  <Check checked={r.iban} disabled={r.builtin} onChange={(v) => put(i, { iban: v })}>
                    <span className="flxpos-sr">{t('IBAN required')}</span>
                  </Check>
                </td>
                <td data-label={t('On')}>
                  <Check switch checked={r.active} onChange={(v) => put(i, { active: v })}>
                    <span className="flxpos-sr">{t('On')}</span>
                  </Check>
                </td>
                <td data-label={t('Actions')}>
                  {!r.builtin && r.accounts === 0 && (
                    <button
                      type="button"
                      className="icon-btn flxpos-danger"
                      aria-label={t('Remove')}
                      title={t('Remove')}
                      onClick={() => setRows((o) => o.filter((_x, j) => j !== i))}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button
        type="button"
        className="btn-ghost small flxpay-gap"
        onClick={() => setRows((o) => [...o, { key: '', label: '', unit: '', unitLabel: '', iban: false, active: true, builtin: false, accounts: 0 }])}
      >
        <Plus size={14} aria-hidden="true" />
        {t('Add type')}
      </button>
      {err && <InlineNotice kind="bad">{err}</InlineNotice>}
    </Dialog>
  );
}
