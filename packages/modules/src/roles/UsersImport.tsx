// Users in Excel (1.10.0): "Download users" (the filtered list as .xlsx, same columns the import reads), the
// template, and the import window: choose a file → the server reads it and plans every row (new, update, unchanged,
// conflict) without writing → "Add and update" writes it in small steps. Talks to the Flux Roles REST routes
// (flx-roles/v1/users/…): the file bytes do not fit GraphQL.
import { useState, type ChangeEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useGraphQL } from '@fluxwp/graphql/react';
import { FlxRolesScreen, FlxUsersScreen } from '@fluxwp/graphql/operations';
import { Check, Modal, Select, type SelectOption } from '@fluxwp/ui';
import { useHost } from '../host';
import type { Translate } from './i18n';
import type { Notice, RoleChoice } from './UserForm';

const NS = 'flx-roles/v1/users/';

type Status = 'new' | 'update' | 'same' | 'skip' | 'error';
type Item = {
  n: number;
  status: Status;
  name: string;
  email: string;
  phone: string;
  role: string;
  org: string;
  orgNew: boolean;
  iban: string;
  changes: string[];
  errors: string[];
};
type Plan = { token: string; counts: Record<Status, number>; items: Item[]; orgsNew: string[]; notes: string[]; total: number; step: number };
type Applied = { done: boolean; next: number; total: number; created: number; updated: number; failed: { n: number; name: string; msg: string }[] };
type FileReply = { filename: string; data: string; count: number };

/** Hands a base64 file to the browser as a download. */
export function saveBase64(f: FileReply): void {
  const bin = atob(f.data);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = f.filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** The Users screen's filter: the download follows what the list shows. */
export type ExportFilter = { search: string; role: string; org: number; orderby: string; order: string };

export function useUsersDownload(t: Translate, onNotice: (n: Notice) => void) {
  const host = useHost();
  const [busy, setBusy] = useState(false);
  const run = async (kind: 'export' | 'template', f?: ExportFilter) => {
    setBusy(true);
    try {
      const r = await host.client<FileReply>(NS + kind, { query: kind === 'export' && f ? { search: f.search, role: f.role, org: f.org || undefined, orderby: f.orderby, order: f.order } : undefined });
      saveBase64(r);
      if (kind === 'export') onNotice({ kind: 'success', text: t('%s users downloaded.', r.count) });
    } catch (e) {
      onNotice({ kind: 'error', text: (e as Error).message || t('The action could not be completed.') });
    } finally {
      setBusy(false);
    }
  };
  return { busy, download: (f: ExportFilter) => run('export', f), template: () => run('template') };
}

const STATUS_LABEL = (t: Translate): Record<Status, string> => ({
  new: t('New'),
  update: t('Update'),
  same: t('Unchanged'),
  skip: t('Skipped'),
  error: t('Conflict'),
});

export function UsersImport({ t, roles, onClose, onNotice }: { t: Translate; roles: RoleChoice[]; onClose: () => void; onNotice: (n: Notice) => void }) {
  const host = useHost();
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  const dl = useUsersDownload(t, onNotice);
  const assignable = roles.filter((r) => r.assignable);
  const [defaultRole, setDefaultRole] = useState(() => assignable.find((r) => r.key === 'subscriber')?.key ?? assignable[0]?.key ?? '');
  const [update, setUpdate] = useState(true);
  const [notify, setNotify] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [fileName, setFileName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [only, setOnly] = useState<Status | ''>('');
  const [run, setRun] = useState<Applied | null>(null);

  const preview = async (file: File | null, token: string, role: string, upd: boolean) => {
    setBusy(true);
    setError('');
    try {
      const fd = new FormData();
      if (file) fd.append('file', file);
      else fd.append('token', token);
      fd.append('defaultRole', role);
      fd.append('update', upd ? '1' : '0');
      setPlan(await host.client<Plan>(NS + 'import/preview', { method: 'POST', formData: fd }));
      setOnly('');
    } catch (e) {
      setPlan(null);
      setError((e as Error).message || t('The action could not be completed.'));
    } finally {
      setBusy(false);
    }
  };
  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!f) return;
    setFileName(f.name);
    setRun(null);
    void preview(f, '', defaultRole, update);
  };
  const again = (role: string, upd: boolean) => plan && void preview(null, plan.token, role, upd);

  const apply = async () => {
    if (!plan) return;
    setBusy(true);
    setError('');
    let offset = 0;
    try {
      for (;;) {
        const fd = new FormData();
        fd.append('token', plan.token);
        fd.append('offset', String(offset));
        fd.append('notify', notify ? '1' : '0');
        const r = await host.client<Applied>(NS + 'import/apply', { method: 'POST', formData: fd });
        setRun(r);
        if (r.done) break;
        offset = r.next;
      }
      setPlan(null);
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxUsersScreen) });
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxRolesScreen) });
    } catch (e) {
      setError((e as Error).message || t('The action could not be completed.'));
    } finally {
      setBusy(false);
    }
  };

  const labels = STATUS_LABEL(t);
  const roleOptions: SelectOption[] = assignable.map((r) => ({ value: r.key, label: r.label, group: r.flux ? t('Staff roles') : t('Other roles') }));
  const writes = plan ? plan.counts.new + plan.counts.update : 0;
  const finished = !!run?.done;
  const shown = plan ? plan.items.filter((i) => !only || i.status === only) : [];

  const close = () => {
    if (finished) onNotice({ kind: run && run.failed.length ? 'error' : 'success', text: t('Import finished: %s added, %s updated.', run?.created ?? 0, run?.updated ?? 0) });
    onClose();
  };

  return (
    <Modal title={t('Import users')} onClose={busy ? () => undefined : close} wide>
      <div className="flxr-pform flxr-imp">
        {!finished && (
          <>
            <p className="flxr-muted">{t('Upload an Excel (.xlsx) or CSV file. Nothing is saved until you check the list and press the button.')}</p>
            <div className="flxr-imp__file">
              <label className="flxr-btn is-primary">
                {fileName ? t('Choose another file') : t('Choose file')}
                <input type="file" accept=".xlsx,.csv,.tsv,.txt" hidden onChange={pick} disabled={busy} />
              </label>
              <button type="button" className="flxr-btn" onClick={() => void dl.template()} disabled={dl.busy}>
                {t('Download template')}
              </button>
              {fileName && <span className="flxr-muted flxr-imp__name">{fileName}</span>}
            </div>
            <div className="flxr-imp__opts">
              <label className="flxr-imp__opt">
                <span>{t('Role of new users without a role in the file')}</span>
                <Select
                  value={defaultRole}
                  onChange={(v) => {
                    setDefaultRole(v);
                    again(v, update);
                  }}
                  options={roleOptions}
                  aria-label={t('Role')}
                />
              </label>
              <Check
                checked={update}
                onChange={(on) => {
                  setUpdate(on);
                  again(defaultRole, on);
                }}
              >
                {t('Update users that already exist')}
              </Check>
              <Check checked={notify} onChange={setNotify}>
                {t('Send new users the e-mail to set their password')}
              </Check>
            </div>
          </>
        )}

        {error && (
          <div className="flxr-notice is-error" role="alert">
            <span>{error}</span>
          </div>
        )}
        {busy && !run && <p className="flxr-muted">{t('Reading the file…')}</p>}

        {plan && !finished && (
          <>
            <div className="flxr-imp__counts" role="group" aria-label={t('Rows by result')}>
              {(['new', 'update', 'same', 'skip', 'error'] as Status[])
                .filter((s) => plan.counts[s] > 0)
                .map((s) => (
                  <button key={s} type="button" className={'flxr-imp__chip is-' + s + (only === s ? ' is-on' : '')} onClick={() => setOnly(only === s ? '' : s)}>
                    <strong>{plan.counts[s]}</strong> {labels[s]}
                  </button>
                ))}
            </div>
            {plan.orgsNew.length > 0 && (
              <p className="flxr-imp__note">
                {t('These organizations do not exist yet and will be added: %s', plan.orgsNew.join(', '))}
              </p>
            )}
            {plan.notes.map((n) => (
              <p key={n} className="flxr-imp__note">
                {n}
              </p>
            ))}
            <div className="flxr-imp__list">
              <table className="flxr-utable">
                <thead>
                  <tr>
                    <th scope="col">{t('Row')}</th>
                    <th scope="col">{t('Result')}</th>
                    <th scope="col">{t('Name')}</th>
                    <th scope="col">{t('E-mail')}</th>
                    <th scope="col">{t('WhatsApp number')}</th>
                    <th scope="col">{t('Role')}</th>
                    <th scope="col">{t('Organization')}</th>
                    <th scope="col">{t('Note')}</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((i) => (
                    <tr key={i.n} className={'is-' + i.status}>
                      <td data-label={t('Row')}>{i.n}</td>
                      <td data-label={t('Result')}>
                        <span className={'flxr-imp__st is-' + i.status}>{labels[i.status]}</span>
                      </td>
                      <td data-label={t('Name')}>{i.name || '—'}</td>
                      <td data-label={t('E-mail')}>{i.email || '—'}</td>
                      <td data-label={t('WhatsApp number')}>{i.phone || '—'}</td>
                      <td data-label={t('Role')}>{i.role || '—'}</td>
                      <td data-label={t('Organization')}>
                        {i.org || '—'}
                        {i.orgNew && <span className="flxr-badge is-wait">{t('New')}</span>}
                      </td>
                      <td data-label={t('Note')}>
                        {i.errors.length > 0 ? <span className="flxr-imp__err">{i.errors.join(' ')}</span> : i.status === 'update' ? t('Changes: %s', i.changes.join(', ')) : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {plan.counts.error > 0 && <p className="flxr-muted">{t('Rows with a conflict are left out; fix them in the file and upload it again if you need them.')}</p>}
          </>
        )}

        {run && (
          <div className="flxr-imp__done" role="status">
            {!finished && (
              <p>
                {t('Writing… %s of %s', Math.min(run.next, run.total), run.total)}
              </p>
            )}
            {finished && (
              <>
                <p>
                  <strong>{t('Import finished: %s added, %s updated.', run.created, run.updated)}</strong>
                </p>
                {run.failed.length > 0 && (
                  <>
                    <p className="flxr-imp__err">{t('%s rows could not be saved:', run.failed.length)}</p>
                    <ul className="flxr-imp__fail">
                      {run.failed.map((f) => (
                        <li key={f.n}>
                          {t('Row %s', f.n)} {f.name && '· ' + f.name} — {f.msg}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </>
            )}
          </div>
        )}

        <div className="flxr-modal-actions">
          <button type="button" className="flxr-btn" onClick={close} disabled={busy}>
            {finished ? t('Close') : t('Cancel')}
          </button>
          {!finished && (
            <button type="button" className="flxr-btn is-primary" disabled={busy || writes === 0} onClick={() => void apply()}>
              {writes > 0 ? t('Import %s users', writes) : t('Import')}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
