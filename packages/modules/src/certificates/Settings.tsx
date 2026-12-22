// Certificate settings (page-settings.php): one form, and the fonts added for the templates below it.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxCertificateFontAdd, FlxCertificateFontDelete, FlxCertificateSettings, FlxCertificateSettingsSave } from '@fluxwp/graphql/operations';
import type { FlxCertificateChannel, FlxCertificateSettingsQuery } from '@fluxwp/graphql/types';
import { useHost } from '../host';
import { guardNavigation } from '../leaveGuard';
import { msg, type Translate } from './i18n';
import { LoadError, Rich, Skeleton, ask, errText, useCurrent, useHead, type Notice } from './shared';
import { uploadFile } from './upload';

type Data = FlxCertificateSettingsQuery['flxCertificateSettings'];
type Form = Omit<Data, 'homeUrl' | 'cronUrl' | 'runner' | 'tablePrefix' | 'fonts' | '__typename'>;
type Props = { t: Translate; onNotice: (n: Notice | null) => void };
const CHANNELS: [FlxCertificateChannel, string][] = [
  ['EMAIL', msg('E-mail')],
  ['SMS', msg('SMS')],
  ['WHATSAPP', msg('WhatsApp')],
];

function formOf(d: Data): Form {
  const { homeUrl: _h, cronUrl: _c, runner: _r, tablePrefix: _p, fonts: _f, ...form } = d;
  return form;
}

export function Settings({ t, onNotice }: Props) {
  const q = useFlxQuery(FlxCertificateSettings, {});
  const current = useCurrent(q);
  useHead(t('Certificate settings'));
  if (!current && q.isFetching) return <Skeleton t={t} rows={8} />;
  if (!current || !q.data) return <LoadError t={t} error={q.error ?? new Error(t('Something went wrong.'))} onRetry={() => void q.refetch()} />;
  return <SettingsForm t={t} data={q.data.flxCertificateSettings} onNotice={onNotice} />;
}

function SettingsForm({ t, data, onNotice }: Props & { data: Data }) {
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  const save = useFlxMutation(FlxCertificateSettingsSave);
  const [saved, setSaved] = useState<Form>(() => formOf(data));
  const [form, setForm] = useState<Form>(saved);
  const dirty = useRef(false);
  dirty.current = JSON.stringify(form) !== JSON.stringify(saved);
  useEffect(() => guardNavigation(() => dirty.current), []);
  const store = (settings: Data) => qc.setQueryData(flxQueryKey(scope, FlxCertificateSettings, {}), { flxCertificateSettings: settings });

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((cur) => ({ ...cur, [key]: value }));
  const text = (key: 'orgName' | 'numberFormat' | 'emailSubject' | 'slug') => ({ type: 'text', value: form[key], onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(key, e.target.value) });
  const area = (key: 'messageSms' | 'messageWhatsapp' | 'emailBody') => ({ value: form[key], onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => set(key, e.target.value) });
  const num = (key: 'codeLength' | 'queueBatch' | 'maxAttempts' | 'logRetentionDays', min: number, max?: number) => ({
    type: 'number',
    min,
    max,
    required: true,
    value: Number.isNaN(form[key]) ? '' : form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(key, e.target.valueAsNumber),
  });
  const check = (key: 'noindex' | 'staffBulk' | 'staffOwnOnly' | 'lookupEnabled' | 'deleteOnUninstall', label: string) => (
    <label className="flxs-check">
      <input type="checkbox" checked={form[key]} onChange={(e) => set(key, e.target.checked)} /> {label}
    </label>
  );

  const submit = async () => {
    onNotice(null);
    try {
      const res = (await save.mutateAsync({ input: form })).flxCertificateSettingsSave;
      if (!res?.settings || res.errors.length) {
        onNotice({ kind: 'err', text: errText(res?.errors) || t('Something went wrong.') });
        return;
      }
      // The server keeps the numbers inside their limits and cleans the address: show what was stored.
      setSaved(formOf(res.settings));
      setForm(formOf(res.settings));
      store(res.settings);
      onNotice({ kind: 'ok', text: t('Settings saved.') });
    } catch (e) {
      onNotice({ kind: 'err', text: e instanceof Error ? e.message : t('Something went wrong.') });
    }
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <form
        className="flxs-settings"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Card title={t('General')}>
          <div className="flxs-grid">
            <label className="flxs-field">
              <span>{t('Link address')}</span>
              <span className="flxs-prefix">
                <span>{data.homeUrl}</span>
                <input {...text('slug')} style={{ width: 110 }} />/{t('code')}
              </span>
            </label>
            <label className="flxs-field">
              <span>{t('Code length')}</span>
              <input {...num('codeLength', 8, 32)} />
            </label>
            <label className="flxs-field">
              <span>{t('Certificate number format')}</span>
              <input {...text('numberFormat')} />
              <small className="flxs-muted">{'{yil} {sira} {id} {kod}'}</small>
            </label>
          </div>
          <label className="flxs-field">
            <span>{t('Issuing organization (on the certificate page and LinkedIn)')}</span>
            <input {...text('orgName')} />
          </label>
          {check('noindex', t('Hide certificate pages from search engines (noindex, recommended for personal data)'))}
        </Card>

        <Card title={t('Default messages')}>
          <p className="description">
            <Rich
              text={t(
                'Used when the template has no message of its own. Placeholders: `{ad}` `{ad_soyad}` `{soyad}` `{link}` `{sertifika}` `{sertifika_no}` `{tarih}` `{site}` `{kurum}`, the template fields (e.g. `{fidan_sayisi}`), and `{buton}` in e-mails.',
              )}
            />
          </p>
          <label className="flxs-field">
            <span>SMS</span>
            <textarea rows={3} {...area('messageSms')} />
          </label>
          <label className="flxs-field">
            <span>{t('WhatsApp (*bold*, _italic_)')}</span>
            <textarea rows={5} {...area('messageWhatsapp')} />
          </label>
          <label className="flxs-field">
            <span>{t('Email subject')}</span>
            <input {...text('emailSubject')} />
          </label>
          <label className="flxs-field">
            <span>{t('Email body')}</span>
            <textarea rows={6} {...area('emailBody')} />
          </label>
        </Card>

        <Card title={t('Staff permissions')}>
          <p className="description">
            <Rich text={t('For staff: Users › Add New › Role: **Certificate Staff**. This role only creates certificates, sees people and sends; it cannot see templates, connections, settings or logs.')} />
          </p>
          {check('staffBulk', t('Allow staff to send in bulk'))}
          {check('staffOwnOnly', t('Staff can only see the certificates they create'))}
        </Card>

        <Card title={t('Queue')}>
          <div className="flxs-grid">
            <label className="flxs-field">
              <span>{t('Maximum messages per run')}</span>
              <input {...num('queueBatch', 1, 200)} />
            </label>
            <label className="flxs-field">
              <span>{t('Maximum retry attempts')}</span>
              <input {...num('maxAttempts', 1, 10)} />
            </label>
          </div>
          <p className="description">
            <Rich text={t('Handler: **%s**. On a live server a server cron job is recommended so that it runs regularly:', data.runner)} /> <code className="flxs-cron">{`* * * * * wget -q -O - ${data.cronUrl} >/dev/null 2>&1`}</code>
          </p>
        </Card>

        <Card title={t('“Find my certificate” page')}>
          {check('lookupEnabled', t('Enabled'))}
          <p className="description">
            <Rich
              text={t(
                'Add the `[flx_sertifika_sorgula]` shortcode to a page. The person enters a phone number or e-mail; certificate links are sent only to that number or address and nothing is shown on the page. 10 requests per hour per IP, 1 request per 15 minutes for the same number.',
              )}
            />
          </p>
          <div className="flxs-checks">
            {CHANNELS.map(([key, label]) => (
              <label key={key}>
                <input
                  type="checkbox"
                  checked={form.lookupChannels.includes(key)}
                  onChange={(e) =>
                    set(
                      'lookupChannels',
                      CHANNELS.map(([c]) => c).filter((c) => (c === key ? e.target.checked : form.lookupChannels.includes(c))),
                    )
                  }
                />{' '}
                {t(label)}
              </label>
            ))}
          </div>
        </Card>

        <Card title={t('Data')}>
          <label className="flxs-field flxs-field--inline">
            <span>{t('Keep logs (days, 0 = indefinitely)')}</span>
            <input {...num('logRetentionDays', 0)} />
          </label>
          {check('deleteOnUninstall', t('Delete all certificate data when uninstalling the plugin'))}
          <p className="description">
            <Rich text={t('All data is in the `%s*` tables and the files are in the `wp-content/uploads/flx-certificates/` folder. A full site migration (All-in-One WP Migration, Duplicator) moves both.', data.tablePrefix)} />
          </p>
        </Card>

        <p>
          <button type="submit" className="button button-primary button-large" disabled={save.isPending}>
            {save.isPending ? t('Saving…') : t('Save settings')}
          </button>
        </p>
      </form>
      <Fonts t={t} fonts={data.fonts} onNotice={onNotice} onSaved={store} />
    </>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flxs-card">
      <h2 className="flxs-card__title">{title}</h2>
      {children}
    </section>
  );
}

function Fonts({ t, fonts, onNotice, onSaved }: Props & { fonts: Data['fonts']; onSaved: (s: Data) => void }) {
  const host = useHost();
  const add = useFlxMutation(FlxCertificateFontAdd);
  const del = useFlxMutation(FlxCertificateFontDelete);
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const run = async (work: () => Promise<{ settings?: Data | null; errors: { message: string }[] } | null | undefined>, done: string) => {
    setBusy(true);
    onNotice(null);
    try {
      const res = await work();
      if (!res?.settings || res.errors.length) onNotice({ kind: 'err', text: errText(res?.errors) || t('Something went wrong.') });
      else {
        onSaved(res.settings);
        setLabel('');
        onNotice({ kind: 'ok', text: done });
      }
    } catch (e) {
      onNotice({ kind: 'err', text: e instanceof Error ? e.message : t('Something went wrong.') });
    }
    setBusy(false);
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  };
  const pick = (file: File | undefined) => {
    if (!file) return;
    if (!/\.(ttf|otf)$/i.test(file.name)) {
      onNotice({ kind: 'err', text: t('Choose a TTF or OTF font file.') });
      return;
    }
    void run(async () => {
      const uploadId = await uploadFile(host.client, 'font', file, file.name);
      return (await add.mutateAsync({ input: { uploadId, label: label.trim() || file.name.replace(/\.[^.]+$/, '') } })).flxCertificateFontAdd;
    }, t('Font added; you can choose it in the template editor.'));
  };
  return (
    <Card title={t('Additional fonts')}>
      <p className="description">{t('Built-in fonts: Nunito, Montserrat, Playfair Display, Cinzel, EB Garamond, Great Vibes, Dancing Script. You can add your own TTF/OTF font (it must contain Turkish characters).')}</p>
      {fonts.map((f) => (
        <div className="flxs-li" key={f.databaseId}>
          <strong>{f.label}</strong>{' '}
          <button
            type="button"
            className="button-link flxs-danger"
            disabled={busy}
            onClick={async () => {
              if (await ask(t('Remove the font “%s”? Templates that use it fall back to Nunito.', f.label), true)) void run(async () => (await del.mutateAsync({ input: { id: f.databaseId } })).flxCertificateFontDelete, t('Font removed.'));
            }}
          >
            {t('remove')}
          </button>
        </div>
      ))}
      <div className="flxs-fontadd">
        <input type="text" value={label} placeholder={t('Font name')} aria-label={t('Font name')} onChange={(e) => setLabel(e.target.value)} />
        <button type="button" className="button" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? t('Uploading…') : t('Choose a font file (TTF/OTF)')}
        </button>
        <input
          ref={input}
          type="file"
          accept=".ttf,.otf"
          hidden
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>
    </Card>
  );
}
