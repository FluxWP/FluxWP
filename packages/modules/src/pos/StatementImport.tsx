import { useState } from 'react';
import { useFlxMutation } from '@fluxwp/graphql/react';
import { FlxPaymentStatementImport } from '@fluxwp/graphql/operations';
import { Button, Field, SelectField, SelectOption, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { Upload } from 'lucide-react';
import { FileDrop, FormDialog, Note, StatusBadge, Steps, type Tone } from '../parts';
import { Amount, msg } from './components';
import type { Translate } from './i18n';
import { readBase64 } from './ledger-files';
import type { Ledger, StatementResult } from './types';

const MAX = 5 * 1024 * 1024;
const tones: Record<string, Tone> = { new: 'ok', error: 'bad' };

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
    <FormDialog
      title={t('Upload bank statement')}
      size="lg"
      busy={run.isPending}
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="outline" disabled={run.isPending} onClick={onClose}>
            {t('Cancel')}
          </Button>
          {result && (
            <Button
              type="button"
              variant="outline"
              disabled={run.isPending}
              onClick={() => {
                setErr('');
                setResult(null);
              }}
            >
              {t('Back')}
            </Button>
          )}
          {!result && file && (
            <Button type="button" variant="outline" disabled={run.isPending} onClick={() => check(file, account, bank)}>
              {t('Check the rows')}
            </Button>
          )}
          <Button
            type="button"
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
            <Upload aria-hidden="true" />
            {run.isPending && result ? t('Importing…') : t('Write %d lines', result?.created ?? 0)}
          </Button>
        </>
      }
    >
      <Steps items={[t('Choose a file'), t('Check and import')]} current={result ? 1 : 0} />
      {!result && (
        <>
          <p className="flxpt-muted">
            {t(
              'Download the account movements from internet banking (xls, xlsx or CSV) and upload them. Money in becomes income, money out an expense; the sender and the bank number are read from the description. Lines already written are skipped. Incoming payments go to Matching.',
            )}
          </p>
          <div className="flxpt-fields">
            <Field label={t('Account')}>
              <SelectField
                value={account}
                disabled={run.isPending}
                onValueChange={(value) => {
                  setAccount(Number(value));
                  check(file, Number(value), bank);
                }}
              >
                <SelectOption value={0}>{t('Find by the IBAN in the file')}</SelectOption>
                {banks.map((a) => (
                  <SelectOption key={a.databaseId} value={a.databaseId}>
                    {a.name}
                  </SelectOption>
                ))}
              </SelectField>
            </Field>
            <Field label={t('Bank')}>
              <SelectField
                value={bank}
                disabled={run.isPending}
                onValueChange={(value) => {
                  setBank(value);
                  check(file, account, value);
                }}
              >
                <SelectOption value="">{t('Recognize from the file')}</SelectOption>
                {data.banks.map((b) => (
                  <SelectOption key={b.value} value={b.value}>
                    {b.label}
                  </SelectOption>
                ))}
              </SelectField>
            </Field>
          </div>
          <FileDrop label={file ? file.name : t('Choose a file')} accept=".xls,.xlsx,.csv,.htm,.html" disabled={run.isPending} onFile={(f) => void pick(f)} />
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
            <StatusBadge>{result.bankLabel}</StatusBadge>
            <StatusBadge>{result.accountName}</StatusBadge>
            <StatusBadge tone="ok">{t('%d new', result.created)}</StatusBadge>
            <StatusBadge>{t('%d already written', result.same)}</StatusBadge>
            {result.failed > 0 && <StatusBadge tone="bad">{t('%d with errors', result.failed)}</StatusBadge>}
          </div>
          <div className="flxpt-scroll">
            <Table aria-label={t('Upload bank statement')}>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">{t('Date')}</TableHead>
                  <TableHead scope="col" className="flxpt-num">
                    {t('Amount')}
                  </TableHead>
                  <TableHead scope="col">{t('Sender / receiver')}</TableHead>
                  <TableHead scope="col">{t('Description')}</TableHead>
                  <TableHead scope="col">{t('Result')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.rows.map((r) => (
                  <TableRow key={r.row}>
                    <TableCell className="flxpt-nowrap">{r.date}</TableCell>
                    <TableCell className="flxpt-num">
                      <Amount>{r.amountLabel}</Amount>
                    </TableCell>
                    <TableCell>
                      <div className="flxpt-cell">
                        {r.party || '—'}
                        {r.partyIban && <code className="flxpt-iban">{r.partyIban}</code>}
                        {r.bankRef && (
                          <small>
                            {t('Bank no')} <code>{r.bankRef}</code>
                          </small>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <small>{r.description}</small>
                    </TableCell>
                    <TableCell>
                      <div className="flxpt-cell">
                        <StatusBadge tone={tones[r.status]}>{r.statusLabel}</StatusBadge>
                        {r.message && <small>{r.message}</small>}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
      {err && <Note kind="bad">{err}</Note>}
    </FormDialog>
  );
}
