import { useState } from 'react';
import { useFlxMutation } from '@fluxwp/graphql/react';
import { FlxPaymentAccountsImport } from '@fluxwp/graphql/operations';
import { FileSpreadsheet, Upload } from 'lucide-react';
import { Badge, Dialog, InlineNotice, msg } from './components';
import type { Translate } from './i18n';
import { readBase64 } from './ledger-files';
import type { ImportResult } from './types';

const MAX = 5 * 1024 * 1024;

/** Upload an accounts file: first every row is checked and shown, then the passing rows are written. */
export function LedgerImport({ t, onClose, onDone }: { t: Translate; onClose: () => void; onDone: (message: string) => void }) {
  const [file, setFile] = useState<{ name: string; data: string } | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [err, setErr] = useState('');
  const run = useFlxMutation(FlxPaymentAccountsImport, {
    onSuccess: (r) => {
      const x = r.flxPaymentAccountsImport;
      if (!x) return setErr(t('The action could not be completed.'));
      if (x.errors.length) return setErr(x.errors.map((e) => e.message).join(' '));
      if (x.applied) return onDone(t('%1$d accounts added, %2$d updated.', x.created, x.updated));
      setResult(x);
    },
    onError: (e) => setErr(msg(e, t)),
  });
  const pick = async (f: File | undefined) => {
    setErr('');
    setResult(null);
    setFile(null);
    if (!f) return;
    if (f.size > MAX) return setErr(t('The file is larger than 5 MB.'));
    try {
      const data = await readBase64(f);
      setFile({ name: f.name, data });
      run.mutate({ input: { file: data, name: f.name, apply: false } });
    } catch {
      setErr(t('The file could not be read.'));
    }
  };
  const labels: Record<string, [string, string]> = {
    new: [t('new'), 'is-ok'],
    update: [t('update'), 'is-warn'],
    same: [t('no change'), ''],
    error: [t('error'), 'is-bad'],
  };
  const writable = result ? result.created + result.updated : 0;

  return (
    <Dialog
      t={t}
      title={t('Upload accounts from Excel')}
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
            disabled={!file || !result || writable === 0 || run.isPending}
            onClick={() => file && run.mutate({ input: { file: file.data, name: file.name, apply: true } })}
          >
            <Upload size={16} aria-hidden="true" />
            {run.isPending && result ? t('Importing…') : t('Import %d rows', writable)}
          </button>
        </>
      }
    >
      <p className="flxpos-muted">
        {t(
          'Fill in the template (xlsx or CSV). Rows with an IBAN that is already saved update that account; an organization or partner that is not found by name is created. Nothing is written before you confirm.',
        )}
      </p>
      <label className="flxpay-drop">
        <FileSpreadsheet size={22} aria-hidden="true" />
        <span>{file ? file.name : t('Choose a file')}</span>
        <input
          type="file"
          accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
          onChange={(e) => void pick(e.currentTarget.files?.[0])}
        />
      </label>
      {run.isPending && !result && <p className="flxpos-muted">{t('Checking the rows…')}</p>}
      {result && (
        <>
          <div className="flxpos-badges flxpay-gap">
            <Badge tone="is-ok">{t('%d new', result.created)}</Badge>
            <Badge tone="is-warn">{t('%d update', result.updated)}</Badge>
            <Badge>{t('%d without change', result.same)}</Badge>
            {result.failed > 0 && <Badge tone="is-bad">{t('%d with errors', result.failed)}</Badge>}
          </div>
          {result.failed > 0 && (
            <InlineNotice kind="warn">{t('Rows with errors are skipped. Fix them in the file and upload it again, or import the rest now.')}</InlineNotice>
          )}
          <div className="flxpos-tablewrap flxpay-preview">
            <table className="flxpos-table">
              <thead>
                <tr>
                  <th scope="col">{t('Row')}</th>
                  <th scope="col">{t('Result')}</th>
                  <th scope="col">{t('Account')}</th>
                  <th scope="col">{t('IBAN')}</th>
                  <th scope="col">{t('Owner')}</th>
                  <th scope="col">{t('Note')}</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((r) => {
                  const [label, tone] = labels[r.action] ?? [r.action, ''];
                  return (
                    <tr key={r.line}>
                      <td data-label={t('Row')}>{r.line}</td>
                      <td data-label={t('Result')}>
                        <Badge tone={tone}>{label}</Badge>
                      </td>
                      <td data-label={t('Account')}>
                        {r.name || '—'}
                        {r.kind && <small className="flxpos-cell-sub">{r.kind}</small>}
                      </td>
                      <td data-label={t('IBAN')}>{r.iban ? <code className="flxpay-iban">{r.iban}</code> : '—'}</td>
                      <td data-label={t('Owner')}>{r.owner || '—'}</td>
                      <td data-label={t('Note')}>{r.message}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
      {err && <InlineNotice kind="bad">{err}</InlineNotice>}
    </Dialog>
  );
}
