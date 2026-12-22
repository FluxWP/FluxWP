import { useState } from 'react';
import { useFlxMutation } from '@fluxwp/graphql/react';
import { FlxPaymentAccountsImport } from '@fluxwp/graphql/operations';
import { Button, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { Upload } from 'lucide-react';
import { FileDrop, FormDialog, Note, StatusBadge, Steps, type Tone } from '../parts';
import { msg } from './components';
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
  const labels: Record<string, [string, Tone?]> = {
    new: [t('new'), 'ok'],
    update: [t('update'), 'warn'],
    same: [t('no change')],
    error: [t('error'), 'bad'],
  };
  const writable = result ? result.created + result.updated : 0;

  return (
    <FormDialog
      title={t('Upload accounts from Excel')}
      size="lg"
      busy={run.isPending}
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="outline" disabled={run.isPending} onClick={onClose}>
            {t('Cancel')}
          </Button>
          {result && (
            <Button type="button" variant="outline" disabled={run.isPending} onClick={() => void pick(undefined)}>
              {t('Back')}
            </Button>
          )}
          <Button
            type="button"
            disabled={!file || !result || writable === 0 || run.isPending}
            onClick={() => file && run.mutate({ input: { file: file.data, name: file.name, apply: true } })}
          >
            <Upload aria-hidden="true" />
            {run.isPending && result ? t('Importing…') : t('Import %d rows', writable)}
          </Button>
        </>
      }
    >
      <Steps items={[t('Choose a file'), t('Check and import')]} current={result ? 1 : 0} />
      {!result && (
        <>
          <p className="flxpt-muted">
            {t(
              'Fill in the template (xlsx or CSV). Rows with an IBAN that is already saved update that account; an organization or partner that is not found by name is created. Nothing is written before you confirm.',
            )}
          </p>
          <FileDrop
            label={file ? file.name : t('Choose a file')}
            accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
            disabled={run.isPending}
            onFile={(f) => void pick(f)}
          />
          {run.isPending && (
            <p className="flxpt-muted" role="status">
              {t('Checking the rows…')}
            </p>
          )}
        </>
      )}
      {result && (
        <>
          <div className="flxpt-row">
            {file && <strong>{file.name}</strong>}
            <StatusBadge tone="ok">{t('%d new', result.created)}</StatusBadge>
            <StatusBadge tone="warn">{t('%d update', result.updated)}</StatusBadge>
            <StatusBadge>{t('%d without change', result.same)}</StatusBadge>
            {result.failed > 0 && <StatusBadge tone="bad">{t('%d with errors', result.failed)}</StatusBadge>}
          </div>
          {result.failed > 0 && <Note kind="warn">{t('Rows with errors are skipped. Fix them in the file and upload it again, or import the rest now.')}</Note>}
          <div className="flxpt-scroll">
            <Table aria-label={t('Upload accounts from Excel')}>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">{t('Row')}</TableHead>
                  <TableHead scope="col">{t('Result')}</TableHead>
                  <TableHead scope="col">{t('Account')}</TableHead>
                  <TableHead scope="col">{t('IBAN')}</TableHead>
                  <TableHead scope="col">{t('Owner')}</TableHead>
                  <TableHead scope="col">{t('Note')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.rows.map((r) => {
                  const [label, tone] = labels[r.action] ?? [r.action];
                  return (
                    <TableRow key={r.line}>
                      <TableCell>{r.line}</TableCell>
                      <TableCell>
                        <StatusBadge tone={tone}>{label}</StatusBadge>
                      </TableCell>
                      <TableCell>
                        <div className="flxpt-cell">
                          {r.name || '—'}
                          {r.kind && <small>{r.kind}</small>}
                        </div>
                      </TableCell>
                      <TableCell>{r.iban ? <code className="flxpt-iban">{r.iban}</code> : '—'}</TableCell>
                      <TableCell>{r.owner || '—'}</TableCell>
                      <TableCell>{r.message}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </>
      )}
      {err && <Note kind="bad">{err}</Note>}
    </FormDialog>
  );
}
