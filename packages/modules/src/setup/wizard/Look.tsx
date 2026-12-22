// How the site looks: name and logo, preset, colour and starter pages, with a small drawing of the site beside them.
import { useState, type CSSProperties } from 'react';
import { FlxSetupWizardLogo } from '@fluxwp/graphql/operations';
import { Check } from '@fluxwp/ui';
import { Button, Field, Input, Segmented } from '@fluxwp/ui/reui';
import { ImagePlus } from 'lucide-react';
import { useHost } from '../../host';
import { errorText, useSetup } from '../shared';
import { useSend } from '../presets/shared';
import { presetOf, shownPresets, styleOf, type Choices, type LookTab, type WizardData, type WizardStyle } from './model';
import { Head } from './Steps';

/** POST /flx/v1/upload by its query address: a new site may still have plain permalinks, where /wp-json/ is not served. */
const UPLOAD = '../?rest_route=/flx/v1/upload';

interface LookProps {
  d: WizardData;
  c: Choices;
  set: (patch: Partial<Choices>) => void;
}

export function Look({ d, c, set, tab, tabs, setTab }: LookProps & { tab: LookTab; tabs: LookTab[]; setTab: (tab: LookTab) => void }) {
  const { t } = useSetup();
  const names: Record<LookTab, string> = { identity: t('Identity'), preset: t('Preset'), color: t('Colour'), pages: t('Pages') };
  return (
    <div className="flxkw-look">
      <div>
        <Head kicker={t('Appearance')} title={t('How should your site look?')} lead={t('Your name and logo first, then preset, colour and pages. The preview on the right updates right away.')} />
        <Segmented aria-label={t('Appearance')} value={tab} onValueChange={setTab} options={tabs.map((x) => ({ value: x, label: names[x] }))} />
        <div className="flxkw-pane">
          {tab === 'identity' && <Identity d={d} c={c} set={set} />}
          {tab === 'preset' && <Presets d={d} c={c} set={set} />}
          {tab === 'color' && <Colors d={d} c={c} set={set} />}
          {tab === 'pages' && <Pages d={d} c={c} set={set} />}
        </div>
      </div>
      <SitePreview d={d} c={c} />
    </div>
  );
}

function Identity({ d, c, set }: LookProps) {
  const { t } = useSetup();
  const host = useHost();
  const send = useSend();
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [error, setError] = useState('');
  const upload = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const form = new FormData();
      form.append('context', 'flx-setup/logo');
      form.append('file', file);
      const up = await host.client<{ uploadId?: string }>(UPLOAD, { method: 'POST', formData: form });
      const r = await send(FlxSetupWizardLogo, { input: { uploadId: up.uploadId ?? '' } }, (x) => x.flxSetupWizardLogo);
      set({ logo: { id: r.attachmentId ?? 0, url: r.url ?? '' } });
    } catch (e) {
      setError(errorText(e, t('Could not reach the server. Check your connection and try again.')));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Field label={t('Site name')} help={t('Also shown in e-mails and certificates.')}>
        <Input value={c.name} onChange={(e) => set({ name: e.target.value })} />
      </Field>
      <Field label={t('Tagline')} help={t('Shown under the name on the home page and in search results.')}>
        <Input value={c.tagline} onChange={(e) => set({ tagline: e.target.value })} />
      </Field>
      {d.canUpload && (
        <Field group label={t('Logo')} error={error || null}>
          <div className="flxkw-row">
            <label
              className="flxkw-drop"
              data-over={over ? '' : undefined}
              aria-busy={busy}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(true);
              }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setOver(false);
                void upload(e.dataTransfer.files[0]);
              }}
            >
              <span className="flxkw-drop__logo">{c.logo ? <img src={c.logo.url} alt="" /> : <ImagePlus aria-hidden="true" />}</span>
              <span>
                <strong>{busy ? t('Uploading…') : c.logo ? t('Change') : t('Upload logo')}</strong>
                <small>{t('A square or wide image (PNG, JPG, WebP). You can change it later.')}</small>
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                disabled={busy}
                onChange={(e) => {
                  void upload(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
            {c.logo && (
              <Button type="button" variant="ghost" onClick={() => set({ logo: null })}>
                {t('Delete')}
              </Button>
            )}
          </div>
        </Field>
      )}
    </>
  );
}

const colors = (s: WizardStyle | undefined): CSSProperties =>
  ({
    '--p': s?.primary ?? '#1F2937',
    '--pd': s?.primaryDark ?? '#111827',
    '--l': s?.accent ?? '#3B82F6',
    '--m': s?.tint ?? '#F2EEE7',
    '--ms': s?.tintSoft ?? '#F8F5F0',
    '--sl': s?.line ?? '#E6E0D6',
    '--ink': s?.ink ?? '#111827',
  }) as CSSProperties;

/** A thumbnail of a site: header, hero, three cards. */
function Mini({ style, blank }: { style: WizardStyle | undefined; blank?: boolean }) {
  return (
    <span className="flxkw-mini" style={colors(style)} aria-hidden="true">
      <span className="mh">
        <i className="lg" />
        <i className="t" />
        <i className="n" />
        <i className="n" />
        <i className="c" />
      </span>
      {blank ? (
        <span className="mx is-blank">
          <i />
          <i />
        </span>
      ) : (
        <>
          <span className="mx">
            <i className="hh" />
            <i className="hp" />
            <i className="hb" />
          </span>
          <span className="mc">
            <i />
            <i />
            <i />
          </span>
        </>
      )}
    </span>
  );
}

function Presets({ d, c, set }: LookProps) {
  const { t } = useSetup();
  const on = presetOf(d, c.preset)?.id;
  return (
    <>
      <p className="flxkw-hint">{t('Pages and menus are created from it.')}</p>
      <div className="flxkw-tiles">
        {shownPresets(d).map((p) => (
          <Button key={p.id} type="button" variant={null} size={null} className="flxkw-tile" aria-pressed={on === p.id} onClick={() => set({ preset: p.id })}>
            <Mini style={styleOf(d, c.style)} blank={p.id === 'blank'} />
            <strong>{p.name}</strong>
            {p.desc && <small>{p.desc}</small>}
          </Button>
        ))}
      </div>
    </>
  );
}

function Colors({ d, c, set }: LookProps) {
  const { t } = useSetup();
  return (
    <>
      <p className="flxkw-hint">{t('The theme and plugins share this colour.')}</p>
      <div className="flxkw-tiles">
        {d.styles.map((s) => (
          <Button key={s.key} type="button" variant={null} size={null} className="flxkw-tile" aria-pressed={c.style === s.key} onClick={() => set({ style: s.key })}>
            <Mini style={s} />
            <span className="flxkw-tile__name">
              <strong>{s.name}</strong>
              <span className="flxkw-dots" aria-hidden="true">
                {[s.primary, s.accent, s.tint].map((x, i) => (
                  <i key={i} style={{ background: x }} />
                ))}
              </span>
            </span>
            {s.desc && <small>{s.desc}</small>}
          </Button>
        ))}
      </div>
    </>
  );
}

function Pages({ d, c, set }: LookProps) {
  const { t } = useSetup();
  return (
    <>
      <p className="flxkw-hint">{t('Selected pages are created empty for you to fill in later. Existing pages are not created again.')}</p>
      <div className="flxkw-pages">
        {d.pages.map((p) => (
          <Check
            key={p.key}
            switch
            checked={c.pages.has(p.key)}
            onChange={(on) => {
              const next = new Set(c.pages);
              next[on ? 'add' : 'delete'](p.key);
              set({ pages: next });
            }}
          >
            {p.title}
          </Check>
        ))}
      </div>
    </>
  );
}

/** Drawing of the site with the chosen name, logo, colours, pages and packages. */
function SitePreview({ d, c }: { d: WizardData; c: Choices }) {
  const { t } = useSetup();
  const name = c.name.trim() || 'Site';
  const preset = presetOf(d, c.preset);
  const blank = !preset || preset.id === 'blank';
  const has = (slug: string) => c.picked.has(slug) || d.packages.some((p) => p.slug === slug && p.active);
  const donate = has('flx-donate');
  const shop = has('flx-commerce');
  const nav = [t('Home'), ...(shop ? [t('Store')] : []), ...d.pages.filter((p) => c.pages.has(p.key)).map((p) => p.title)];
  const about = c.pages.has('about') ? d.pages.find((p) => p.key === 'about')?.title : '';
  const line = (width: number, strong = false) => <i className={'ln' + (strong ? ' is-strong' : '')} style={{ width: width + '%' }} />;
  return (
    <div className="flxkw-browser" role="img" aria-label={t('Preview of the site')}>
      <div className="flxkw-chrome">
        <i />
        <i />
        <i />
        <span>{d.host}</span>
      </div>
      <div className="flxkw-site" style={colors(styleOf(d, c.style))}>
        <div className="s-head">
          {c.logo ? <img src={c.logo.url} alt="" /> : <span className="s-logo">{name.charAt(0).toLocaleUpperCase()}</span>}
          <b>{name}</b>
          <span className="s-nav">
            {nav.slice(0, 5).map((n) => (
              <span key={n}>{n}</span>
            ))}
          </span>
          {donate && <span className="s-cta">{t('Donate')}</span>}
        </div>
        <div className="s-hero">
          <div>
            <b>{blank ? name : c.tagline || preset.name}</b>
            <p>{blank ? c.tagline : preset.desc || c.tagline}</p>
            {!blank && <span className="s-cta">{donate ? t('Donate') : shop ? t('Store') : t('Open site')}</span>}
            {!blank && about && <span className="s-ghost">{about}</span>}
          </div>
          {!blank && <i className="s-art" />}
        </div>
        {!blank && (
          <div className="s-cards">
            {[72, 45, 88].map((n, i) => (
              <div key={n}>
                <i className={'ph' + (shop && !donate ? ' is-tall' : '')} />
                {line(74 - i * 9, true)}
                {donate ? (
                  <span className="s-meter">
                    <i style={{ width: n + '%' }} />
                  </span>
                ) : (
                  line(88)
                )}
                {line(donate ? 40 : 60)}
              </div>
            ))}
          </div>
        )}
        {c.pages.has('blog') && (
          <div className="s-blog">
            <b>{t('Latest posts')}</b>
            <div>
              {[0, 1, 2].map((i) => (
                <span key={i}>
                  <i className="th" />
                  <span>
                    {line(86 - i * 12, true)}
                    {line(94)}
                    {line(52 + i * 9)}
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}
        <div className="s-foot">
          <b>{name}</b>
          <span className="s-nav">
            {nav.slice(1, 5).map((n) => (
              <span key={n}>{n}</span>
            ))}
          </span>
        </div>
      </div>
    </div>
  );
}
