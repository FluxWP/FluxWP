import { useState } from 'react';
import { useFlxMutation } from '@fluxwp/graphql/react';
import { FlxPaymentStatementImport } from '@fluxwp/graphql/operations';
import { FileSpreadsheet, Upload } from 'lucide-react';
import { Badge, Dialog, InlineNotice, msg } from './components';
import type { Translate } from './i18n';
import { readBase64 } from './ledger-files';
import type { Ledger, StatementResult } from './types';

const MAX = 5 * 1024 * 1024;
const tones: Record<string, string> = {
  new: 'is-ok',
  same: '',
  error: 'is-bad',
};

/** Upload a bank statement: every line is checked and shown, then the new lines become moves of the account. */
export function StatementImport({ t, data, onClose, onDone }: { t: Translate; data: Ledger; onClose: () => void; onDone: (message: string) => void }) {
  const [file, setFile] = useState<{ name: string; data: string } | null>(null);
  const [account, setAccount] = useState(0);
  const [bank, setBank] = useState('');
  const [result, setResult] = useState<StatementResult | null>(null);
  const [err, setErr] = useState('');
  const banks = data.items.filter((a) => a.active && a.kind === 'bank');
  const run = useFlxMutation(FlxPaymentStatementImport, {
    onSuccess: (r) => {
      const x = r.flxPaymentStatementImport;
      if (!x) return setErr(t('The action could not be completed.'));
      if (x.errors.length) return setErr(x.errors.map((e) => e.message).join(' '));
      if (x.applied) return onDone(t('%1$d lines written to %2$s; %3$d were already there.', x.created, x.accountName, x.same));
      setResult(x);
    },
    onError: (e) => setErr(msg(e, t)),
  });
  const check = (f: { name: string; data: string } | null, acc: number, b: string) => {
    setErr('');
    setResult(null);
    if (f)
      run.mutate({
        input: {
          file: f.data,
          name: f.name,
          account: acc || null,
          bank: b || null,
          apply: false,
        },
      });
  };
  const pick = async (f: File | undefined) => {
    setFile(null);
    setResult(null);
    setErr('');
    if (!f) return;
    if (f.size > MAX) return setErr(t('The file is larger than 5 MB.'));
    try {
      const next = { name: f.name, data: await readBase64(f) };
      setFile(next);
      check(next, account, bank);
    } catch {
      setErr(t('The file could not be read.'));
    }
  };

  return (
    <Dialog
      t={t}
      title={t('Upload bank statement')}
      onClose={() => !run.isPending && onClose()}
      wide
      actions={
        <>
          <button type="button" className="btn-ghost" disabled={run.isPending} onClick={onClose}>
            {t('Cancel')}
          </button>
          <button
            type="button"
            className="btn-primary"
            disabled={!file || !result || result.created === 0 || run.isPending}
            onClick={() =>
              file &&
              result &&
              run.mutate({
                input: {
                  file: file.data,
                  name: file.name,
                  account: result.account,
                  bank: result.bank === 'auto' ? null : result.bank,
                  apply: true,
                },
              })
            }
          >
            <Upload size={16} aria-hidden="true" />
            {run.isPending && result ? t('Importing…') : t('Write %d lines', result?.created ?? 0)}
          </button>
        </>
      }
    >
      <p className="flxpos-muted">
        {t(
          'Download the account movements from internet banking (xls, xlsx or CSV) and upload them. Money in becomes income, money out an expense; the sender and the bank number are read from the description. Lines already written are skipped. Incoming payments go to Matching.',
        )}
      </p>
      <div className="flxpos-fields">
        <label className="field flxpos-field">
          <span>{t('Account')}</span>
          <select
            value={account}
            onChange={(e) => {
              const v = Number(e.currentTarget.value);
              setAccount(v);
              check(file, v, bank);
            }}
          >
            <option value={0}>{t('Find by the IBAN in the file')}</option>
            {banks.map((a) => (
              <option key={a.databaseId} value={a.databaseId}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field flxpos-field">
          <span>{t('Bank')}</span>
          <select
            value={bank}
            onChange={(e) => {
              const v = e.currentTarget.value;
              setBank(v);
              check(file, account, v);
            }}
          >
            <option value="">{t('Recognize from the file')}</option>
            {data.banks.map((b) => (
              <option key={b.value} value={b.value}>
                {b.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="flxpay-drop flxpay-gap">
        <FileSpreadsheet size={22} aria-hidden="true" />
        <span>{file ? file.name : t('Choose a file')}</span>
        <input type="file" accept=".xls,.xlsx,.csv,.htm,.html" onChange={(e) => void pick(e.currentTarget.files?.[0])} />
      </label>
      {run.isPending && !result && <p className="flxpos-muted">{t('Checking the rows…')}</p>}
      {result && (
        <>
          <div className="flxpos-badges flxpay-gap">
            <Badge>{result.bankLabel}</Badge>
            <Badge>{result.accountName}</Badge>
            <Badge tone="is-ok">{t('%d new', result.created)}</Badge>
            <Badge>{t('%d already written', result.same)}</Badge>
            {result.failed > 0 && <Badge tone="is-bad">{t('%d with errors', result.failed)}</Badge>}
          </div>
          <div className="flxpos-tablewrap flxpay-preview">
            <table className="flxpos-table">
              <thead>
                <tr>
                  <th scope="col">{t('Date')}</th>
                  <th scope="col">{t('Amount')}</th>
                  <th scope="col">{t('Sender / receiver')}</th>
                  <th scope="col">{t('Description')}</th>
                  <th scope="col">{t('Result')}</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((r) => (
                  <tr key={r.row}>
                    <td data-label={t('Date')}>{r.date}</td>
                    <td data-label={t('Amount')}>
                      <strong className="flxpos-amount">{r.amountLabel}</strong>
                    </td>
                    <td data-label={t('Sender / receiver')}>
                      {r.party || '—'}
                      {r.partyIban && (
                        <small className="flxpos-cell-sub">
                          <code className="flxpay-iban">{r.partyIban}</code>
                        </small>
                      )}
                      {r.bankRef && (
                        <small className="flxpos-cell-sub">
                          {t('Bank no')} <code>{r.bankRef}</code>
                        </small>
                      )}
                    </td>
                    <td data-label={t('Description')}>
                      <small>{r.description}</small>
                    </td>
                    <td data-label={t('Result')}>
                      <Badge tone={tones[r.status] ?? ''}>{r.statusLabel}</Badge>
                      {r.message && <small className="flxpos-cell-sub">{r.message}</small>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {err && <InlineNotice kind="bad">{err}</InlineNotice>}
    </Dialog>
  );
}
