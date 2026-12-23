// Backups › Settings: every backup setting, saved through flxBackupSettingsSave.
import { useEffect, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxBackupSettingsSave, FlxBackupSettingsScreen } from '@fluxwp/graphql/operations';
import type { FlxBackupPreScope, FlxBackupSchedule, FlxBackupSettingsFieldsFragment } from '@fluxwp/graphql/types';
import { Check, Loading } from '@fluxwp/ui';
import { Field, Input, SaveBar, SelectField, SelectOption, Textarea } from '@fluxwp/ui/reui';
import { guardNavigation } from '../leaveGuard';
import { errText, Note, Section, useBackup } from './shared';

export function Settings() {
  const { t, told, failed, refresh } = useBackup();
  const q = useFlxQuery(FlxBackupSettingsScreen, {});
  const [f, setF] = useState<FlxBackupSettingsFieldsFragment | null>(null);
  const [err, setErr] = useState<Record<string, string>>({});
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  useEffect(() => {
    if (q.data && !f) setF(q.data.flxBackupSettings);
  }, [q.data, f]);
  const save = useFlxMutation(FlxBackupSettingsSave, {
    onSuccess: (r) => {
      const p = r.flxBackupSettingsSave;
      if (!p) return failed(null);
      if (p.errors.length) {
        setErr(Object.fromEntries(p.errors.map((e) => [e.field ?? '', e.message])));
        return failed(new Error(p.errors.map((e) => e.message).join(' ')));
      }
      setErr({});
      if (p.settings) {
        const settings = p.settings;
        setF(settings);
        qc.setQueryData(flxQueryKey(scope, FlxBackupSettingsScreen, {}), (old: typeof q.data) => old && { ...old, flxBackupSettings: settings });
      }
      refresh();
      told(t('Settings saved.'));
    },
    onError: failed,
  });
  const saved = q.data?.flxBackupSettings;
  const dirty = !!f && !!saved && (Object.keys(f) as (keyof FlxBackupSettingsFieldsFragment)[]).some((k) => f[k] !== saved[k]);
  useEffect(() => (dirty ? guardNavigation() : undefined), [dirty]);
  if (q.isLoading || (!f && !q.isError)) return <Loading />;
  if (q.isError || !q.data || !f) return <Note tone="destructive">{errText(q.error, t)}</Note>;
  const set = <K extends keyof FlxBackupSettingsFieldsFragment>(k: K, v: FlxBackupSettingsFieldsFragment[K]) => setF((o) => (o ? { ...o, [k]: v } : o));
  const num = (v: string) => (v === '' ? 0 : Number(v));
  const days = [
    [1, t('Monday')],
    [2, t('Tuesday')],
    [3, t('Wednesday')],
    [4, t('Thursday')],
    [5, t('Friday')],
    [6, t('Saturday')],
    [0, t('Sunday')],
  ] as const;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate({
      input: {
        quotaGb: f.quotaGb,
        preScope: f.preScope,
        preKeepDays: f.preKeepDays,
        schedule: f.schedule,
        scheduleDay: f.scheduleDay,
        scheduleHour: f.scheduleHour,
        scheduleKeep: f.scheduleKeep,
        includeCore: f.includeCore,
        exclude: f.exclude,
        safetyRestore: f.safetyRestore,
        deleteOnUninstall: f.deleteOnUninstall,
      },
    });
  };
  const H = q.data.flxBackupHealth;
  const pre: [FlxBackupPreScope, string][] = [
    ['ALL', t('All plugin and theme updates')],
    ['FLX', t('FluxWP packages only (flx-… plugins and FluxWP themes)')],
    ['OFF', t('Off')],
  ];
  return (
    <form className="flxy-stack flxy-form" noValidate onSubmit={submit}>
      <Section title={t('Storage')}>
        <Field
          layout="row"
          group
          label={t('Quota')}
          error={err.quotaGb}
          help={
            <>
              <p>{t('The total size of backups never exceeds this: before a new backup, the oldest unlocked backups are deleted. Locked backups are never deleted automatically; if no room can be made, the backup is not taken.')}</p>
              <p>{t('Currently using %1$s. Folder: %2$s', q.data.flxBackupCounts.usedLabel, H.folder)}</p>
            </>
          }
        >
          <span className="flxy-unit">
            <Input type="number" aria-label={t('Quota')} aria-invalid={!!err.quotaGb} className="flxy-small" min="0.1" step="0.1" value={f.quotaGb} onChange={(e) => set('quotaGb', num(e.target.value))} /> GB
          </span>
        </Field>
      </Section>

      <Section title={t('Pre-update backup')}>
        <Field layout="row" group label={t('Scope')} help={t("In manual, bulk and automatic updates, the database and the updated package's folder are backed up right before the package is installed. A bulk update produces a single backup.")}>
          <div className="flxy-radios">
            {pre.map(([v, label]) => (
              <Check key={v} radio name="pre" checked={f.preScope === v} onChange={() => set('preScope', v)}>
                {label}
              </Check>
            ))}
          </div>
        </Field>
        <Field layout="row" group label={t('Retention period')} error={err.preKeepDays} help={t('If the update went fine, the backup is deleted after this period. Lock the ones you want to keep in the list.')}>
          <span className="flxy-unit">
            <Input type="number" aria-label={t('Retention period')} aria-invalid={!!err.preKeepDays} className="flxy-small" min="1" max="365" value={f.preKeepDays} onChange={(e) => set('preKeepDays', num(e.target.value))} /> {t('days')}
          </span>
        </Field>
      </Section>

      <Section title={t('Scheduled full backup')}>
        <Field layout="row" group label={t('Frequency')} help={t("In the site's time zone. Choose night hours; WP-Cron is triggered by visits, so it may run a few minutes late.")}>
          <span className="flxy-unit">
            <SelectField aria-label={t('Frequency')} value={f.schedule} onValueChange={(v) => set('schedule', v as FlxBackupSchedule)}>
              <SelectOption value="OFF">{t('Off')}</SelectOption>
              <SelectOption value="DAILY">{t('Daily')}</SelectOption>
              <SelectOption value="WEEKLY">{t('Weekly')}</SelectOption>
            </SelectField>
            <SelectField aria-label={t('Day')} value={f.scheduleDay} onValueChange={(v) => set('scheduleDay', num(v))}>
              {days.map(([n, label]) => (
                <SelectOption key={n} value={n}>
                  {label}
                </SelectOption>
              ))}
            </SelectField>
            <SelectField aria-label={t('Time')} value={f.scheduleHour} onValueChange={(v) => set('scheduleHour', num(v))}>
              {Array.from({ length: 24 }, (_, h) => (
                <SelectOption key={h} value={h}>
                  {String(h).padStart(2, '0') + ':00'}
                </SelectOption>
              ))}
            </SelectField>
          </span>
        </Field>
        <Field layout="row" label={t('Number to keep')} error={err.scheduleKeep} help={t('Only this many of the latest scheduled backups are kept (locked ones are not counted).')}>
          <Input type="number" className="flxy-small" min="1" max="100" value={f.scheduleKeep} onChange={(e) => set('scheduleKeep', num(e.target.value))} />
        </Field>
        <Field layout="row" group label={t('WordPress core')} help={t('WordPress core can always be downloaded again from wordpress.org; leaving it out saves space.')}>
          <Check switch checked={f.includeCore} onChange={(v) => set('includeCore', v)}>
            {t('Add wp-admin, wp-includes and root files (including wp-config.php) to full backups')}
          </Check>
        </Field>
      </Section>

      <Section title={t('Exclusions')}>
        <Field
          layout="row"
          label={t('Extra paths')}
          help={
            <>
              <p>{t('One path per line, relative to the WordPress root folder. The * wildcard can be used.')}</p>
              <p>{t("Always excluded: the backup folder, wp-snapshots, other backup plugins' folders (ai1wm-backups, updraft, wpvividbackups, backups-dup-*), cache, litespeed, upgrade, upgrade-temp-backup.")}</p>
            </>
          }
        >
          <Textarea rows={5} className="flxy-mono" value={f.exclude} placeholder={'wp-content/uploads/videolar\nwp-content/uploads/*.log'} onChange={(e) => set('exclude', e.target.value)} />
        </Field>
      </Section>

      <Section title={t('Restore and uninstall')}>
        <Field layout="row" group label={t('Safety backup')}>
          <Check switch checked={f.safetyRestore} onChange={(v) => set('safetyRestore', v)}>
            {t('Back up the current database before restoring the database (kept for 7 days)')}
          </Check>
        </Field>
        <Field layout="row" group label={t('When the plugin is deleted')} help={t('When off (default), deleting the plugin removes only its settings; the zip files stay in the folder.')}>
          <Check switch checked={f.deleteOnUninstall} onChange={(v) => set('deleteOnUninstall', v)}>
            {t('Also delete backup files')}
          </Check>
        </Field>
      </Section>

      <SaveBar label={t('Save settings')} busy={save.isPending} dirty={dirty} />
    </form>
  );
}
