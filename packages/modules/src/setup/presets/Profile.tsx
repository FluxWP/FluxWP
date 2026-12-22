// Organisation profile: the details presets, plugins and templates read (flx_profile). Colours and social accounts are
// lists of named values; a name nobody knows here is kept and can be edited like the others.
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxQuery } from '@fluxwp/graphql/react';
import { FlxSetupProfile, FlxSetupProfileSave } from '@fluxwp/graphql/operations';
import type { FlxSetupProfileQuery } from '@fluxwp/graphql/types';
import { useWpGlobal } from '@fluxwp/ui';
import {
  Alert,
  AlertAction,
  AlertDescription,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ColorField,
  Field,
  Input,
  SaveBar,
  SelectField,
  SelectOption,
  Skeleton,
  Textarea,
} from '@fluxwp/ui/reui';
import { CircleX, ImagePlus, Plus, Trash2 } from 'lucide-react';
import { guardNavigation } from '../../leaveGuard';
import { errorText } from '../shared';
import type { Translate } from '../i18n';
import { Refused, usePresets, useSend } from './shared';

type ProfileField = FlxSetupProfileQuery['flxSetupProfile'][number];
type Item = ProfileField['items'][number];

const NETWORKS: Record<string, string> = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  x: 'X (Twitter)',
  youtube: 'YouTube',
  linkedin: 'LinkedIn',
  tiktok: 'TikTok',
  whatsapp: 'WhatsApp',
  telegram: 'Telegram',
  threads: 'Threads',
  pinterest: 'Pinterest',
};
const colorNames = (t: Translate): Record<string, string> => ({
  primary: t('Primary colour'),
  accent: t('Accent colour'),
  text: t('Text'),
  base: t('Background'),
  dark_primary: t('Primary colour (dark)'),
  dark_accent: t('Accent colour (dark)'),
});

/** Fields under one heading; what a plugin adds comes last. */
const SECTIONS = (t: Translate): { title: string; keys: string[] }[] => [
  { title: t('Identity'), keys: ['name', 'legal_name', 'tagline', 'about', 'signature', 'founded'] },
  { title: t('Logos'), keys: ['logo', 'logo_light', 'icon'] },
  { title: t('Contact'), keys: ['phone', 'whatsapp', 'email', 'address', 'map_url'] },
  { title: t('Bank and tax'), keys: ['iban', 'bank_name', 'bank_holder', 'bic', 'tax_office', 'tax_no'] },
  { title: t('Colours'), keys: ['colors'] },
  { title: t('Social media'), keys: ['social'] },
];

export function ProfileForm() {
  const { t, toast, scope } = usePresets();
  const send = useSend();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxSetupProfile, {});
  const [draft, setDraft] = useState<Record<string, ProfileField>>({});
  const [error, setError] = useState<{ field: string; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const dirty = Object.keys(draft).length > 0;
  useEffect(() => (dirty ? guardNavigation() : undefined), [dirty]);
  const sections = useMemo(() => {
    const all = SECTIONS(t);
    const own = (q.data?.flxSetupProfile ?? []).map((f) => f.key).filter((k) => !all.some((s) => s.keys.includes(k)));
    return own.length ? [...all, { title: t('Other'), keys: own }] : all;
  }, [q.data, t]);

  if (!q.data) {
    return q.error ? (
      <Alert variant="destructive">
        <CircleX />
        <AlertDescription>{errorText(q.error, t('The profile could not be loaded.'))}</AlertDescription>
        <AlertAction>
          <Button type="button" size="sm" variant="outline" onClick={() => void q.refetch()}>
            {t('Try again')}
          </Button>
        </AlertAction>
      </Alert>
    ) : (
      <Skeleton style={{ height: 420 }} />
    );
  }
  const stored = Object.fromEntries(q.data.flxSetupProfile.map((f) => [f.key, f]));
  const field = (key: string) => draft[key] ?? stored[key];
  const edit = (f: ProfileField) => {
    setDraft({ ...draft, [f.key]: f });
    if (error?.field === f.key) setError(null);
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const fields = Object.values(draft).map((f) =>
        f.kind === 'COLORS' || f.kind === 'LINKS'
          ? { key: f.key, value: null, items: f.items.filter((i) => i.key.trim()).map((i) => ({ key: i.key, value: i.value })) }
          : { key: f.key, value: f.value, items: null },
      );
      const r = await send(FlxSetupProfileSave, { input: { fields } }, (x) => x.flxSetupProfileSave);
      if (r.fields) qc.setQueryData<FlxSetupProfileQuery>(flxQueryKey(scope, FlxSetupProfile, {}), { flxSetupProfile: r.fields });
      setDraft({});
      toast(t('The organisation profile was saved.'));
      void qc.invalidateQueries({ queryKey: [scope, 'gql'], refetchType: 'none' });
    } catch (x) {
      const message = errorText(x, t('The action could not be completed.'));
      if (x instanceof Refused && stored[x.field]) {
        setError({ field: x.field, message });
        // The field may be a screen away from the Save button.
        requestAnimationFrame(() => form.current?.querySelector('[role=alert], [aria-invalid=true]')?.scrollIntoView({ block: 'center' }));
      } else toast(message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form ref={form} className="flxkp-stack" onSubmit={(e) => void submit(e)}>
      <p className="flxkp-lead">
        {t(
          'Organisation identity. Plugins read the name, signature, WhatsApp, IBAN and similar details from here. The preset fills it on first install; preset updates never overwrite values you change here.',
        )}
      </p>
      {sections.map((s) => {
        const fields = s.keys.map(field).filter((f): f is ProfileField => !!f);
        if (!fields.length) return null;
        const single = fields.length === 1 && fields[0] && (fields[0].kind === 'COLORS' || fields[0].kind === 'LINKS') ? fields[0] : null;
        return (
          <Card key={s.title}>
            <CardHeader>
              <CardTitle>{s.title}</CardTitle>
              {single && (
                <CardDescription>
                  {single.kind === 'COLORS' ? t('Presets, the mobile app and templates use these colours by name.') : t('Shown wherever a template or plugin lists your accounts.')}
                </CardDescription>
              )}
            </CardHeader>
            <CardContent className="flxkp-stack">
              {fields.map((f) =>
                f.kind === 'COLORS' || f.kind === 'LINKS' ? (
                  <Items key={f.key} field={f} edit={edit} error={error?.field === f.key ? error.message : ''} busy={busy} t={t} />
                ) : f.kind === 'IMAGE' ? (
                  <ImageField key={f.key} field={f} edit={edit} error={error?.field === f.key ? error.message : ''} busy={busy} t={t} />
                ) : (
                  <Field key={f.key} layout="row" label={f.label} error={error?.field === f.key ? error.message : null}>
                    {f.kind === 'TEXTAREA' ? (
                      <Textarea rows={3} value={f.value} onChange={(e) => edit({ ...f, value: e.target.value })} />
                    ) : (
                      <Input
                        type={f.key === 'email' ? 'email' : f.key === 'map_url' ? 'url' : f.key === 'phone' || f.key === 'whatsapp' ? 'tel' : 'text'}
                        value={f.value}
                        onChange={(e) => edit({ ...f, value: e.target.value })}
                      />
                    )}
                  </Field>
                ),
              )}
            </CardContent>
          </Card>
        );
      })}
      <SaveBar
        label={t('Save')}
        busyLabel={t('Saving…')}
        busy={busy}
        dirty={dirty}
        dirtyLabel={t('Unsaved changes')}
        resetLabel={t('Discard')}
        onReset={() => {
          setDraft({});
          setError(null);
        }}
      />
    </form>
  );
}

interface FieldProps {
  field: ProfileField;
  edit: (f: ProfileField) => void;
  error: string;
  busy: boolean;
  t: Translate;
}

/** Named colours or addresses: one row each, plus a picker of the usual names and a free one. */
function Items({ field: f, edit, error, busy, t }: FieldProps) {
  const [name, setName] = useState('');
  const colors = f.kind === 'COLORS';
  const names = colors ? colorNames(t) : NETWORKS;
  const set = (items: Item[]) => edit({ ...f, items });
  const label = (key: string) => names[key] ?? key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, ' ');
  const add = (key: string) => {
    const k = key
      .trim()
      .normalize('NFD')
      .toLowerCase()
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/ı/g, 'i')
      .replace(/[^a-z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '');
    if (k && !f.items.some((i) => i.key === k)) set([...f.items, { key: k, value: '' }]);
    setName('');
  };
  const free = Object.keys(names).filter((k) => !f.items.some((i) => i.key === k));
  return (
    <div className="flxkp-stack">
      {error && (
        <Alert variant="destructive">
          <CircleX />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {f.items.length > 0 && (
        <ul className={'flxkp-pairs' + (colors ? ' is-colors' : '')}>
          {f.items.map((i, n) => {
            const change = (value: string) => set(f.items.map((x, j) => (j === n ? { ...x, value } : x)));
            return (
              <li key={i.key}>
                <Field label={label(i.key)} aside={colors ? <code className="flxkp-muted">{i.key}</code> : null}>
                  {colors ? (
                    <ColorField value={i.value} disabled={busy} onValueChange={change} />
                  ) : (
                    <Input type="url" value={i.value} disabled={busy} placeholder="https://" onChange={(e) => change(e.target.value)} />
                  )}
                </Field>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={busy}
                  aria-label={t('Remove %s', label(i.key))}
                  title={t('Remove %s', label(i.key))}
                  onClick={() => set(f.items.filter((_, j) => j !== n))}
                >
                  <Trash2 />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="flxkp-row">
        {free.length > 0 && (
          <SelectField value="" disabled={busy} aria-label={colors ? t('Add a colour') : t('Add an account')} onValueChange={(v) => v && add(v)}>
            <SelectOption value="">{colors ? t('Add a colour…') : t('Add an account…')}</SelectOption>
            {free.map((k) => (
              <SelectOption key={k} value={k}>
                {label(k)}
              </SelectOption>
            ))}
          </SelectField>
        )}
        <Input
          className="flxkp-name"
          value={name}
          disabled={busy}
          aria-label={t('Another name')}
          placeholder={t('Another name')}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            add(name);
          }}
        />
        <Button type="button" variant="outline" disabled={busy || !name.trim()} onClick={() => add(name)}>
          <Plus />
          {t('Add')}
        </Button>
      </div>
    </div>
  );
}

interface MediaItem {
  id: number;
  url: string;
  sizes?: { medium?: { url: string } };
}
interface MediaFrame {
  on: (event: 'select', done: () => void) => void;
  open: () => void;
  state: () => { get: (name: 'selection') => { first: () => { toJSON: () => MediaItem } | undefined } };
}
type WpMedia = (options: { title: string; button: { text: string }; library: { type: string }; multiple: boolean }) => MediaFrame;

function ImageField({ field: f, edit, error, busy, t }: FieldProps) {
  const media = useWpGlobal<WpMedia>('wp.media');
  const pick = async () => {
    const open = await media.load();
    if (!open) return;
    const frame = open({ title: f.label, button: { text: t('Use this image') }, library: { type: 'image' }, multiple: false });
    frame.on('select', () => {
      const a = frame.state().get('selection').first()?.toJSON();
      if (a) edit({ ...f, value: String(a.id), image: a.sizes?.medium?.url ?? a.url });
    });
    frame.open();
  };
  const has = !!f.value && f.value !== '0';
  return (
    <Field layout="row" group label={f.label} error={error || null}>
      <div className="flxkp-logo">
        {has && f.image && <img src={f.image} alt="" />}
        {has && !f.image && <span className="flxkp-muted">{t('The image is no longer in the media library.')}</span>}
        {media.can ? (
          <Button type="button" variant="outline" disabled={busy} onClick={() => void pick()}>
            <ImagePlus />
            {has ? t('Change image') : t('Choose image')}
          </Button>
        ) : (
          // Outside wp-admin there is no media library window: the attachment id still works.
          <Input
            className="flxkp-id"
            inputMode="numeric"
            aria-label={t('Media ID')}
            placeholder={t('Media ID')}
            value={has ? f.value : ''}
            disabled={busy}
            onChange={(e) => edit({ ...f, value: e.target.value.replace(/\D+/g, ''), image: '' })}
          />
        )}
        {has && (
          <Button type="button" variant="ghost" disabled={busy} onClick={() => edit({ ...f, value: '', image: '' })}>
            {t('Remove')}
          </Button>
        )}
      </div>
    </Field>
  );
}
