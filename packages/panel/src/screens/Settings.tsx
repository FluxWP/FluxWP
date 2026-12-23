import { useTranslation } from 'react-i18next';
import { ExternalLink, LogOut, Monitor, Moon, Sun, RefreshCw } from 'lucide-react';
import { brand, locales, platform, type Account, type PanelBundle } from '@fluxwp/core';
import { useEffect, useState, type ReactNode } from 'react';
import { useUpdate } from '../state/update';
import { logoutAccount } from '../lib/logout';
import { Avatar } from '@fluxwp/ui';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Field, Segmented, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { useAccounts } from '../state/hooks';
import { usePrefs, type ThemePref } from '../state/prefs';
import { homeRoute, useRoute } from '../state/route';
import { webUI } from '@fluxwp/render-web';
import { APP_VERSION } from '../version';
import { LegalLinks } from '../components/LegalLinks';

const FLUXWP_URL = 'https://fluxwp.com';

export function Settings() {
  const { t, i18n } = useTranslation();
  const { accounts, activeId } = useAccounts();
  const prefs = usePrefs();
  const go = useRoute((s) => s.go);
  const ui = webUI((key) => t(key));

  const logout = async (a: Account) => {
    if (!await ui.confirm({ title: t('accounts.logout'), body: t('settings.logoutConfirm', { site: a.siteName }), ok: t('accounts.logout'), tone: 'danger' })) return;
    try {
      await logoutAccount(a);
      go(homeRoute());
    } catch {
      ui.toast(t('settings.logoutFailed'), 'error');
    }
  };

  const themes: { id: ThemePref; icon: typeof Sun }[] = [
    { id: 'system', icon: Monitor },
    { id: 'light', icon: Sun },
    { id: 'dark', icon: Moon },
  ];

  return (
    <div className="page narrow">
      <header className="page-head"><h1>{t('settings.title')}</h1></header>

      <Part title={t('settings.appearance')}>
        <Field layout="row" group label={t('settings.theme')}>
          <Segmented aria-label={t('settings.theme')} value={prefs.theme} onValueChange={(theme) => prefs.setTheme(theme)} options={themes.map(({ id, icon: I }) => ({ value: id, label: t(`settings.themes.${id}`), icon: <I size={14} /> }))} />
        </Field>
        <Field layout="row" label={t('settings.language')}>
          <SelectField className="set-pick" value={i18n.language} onValueChange={(l) => prefs.setLocale(l as (typeof locales)[number])}>
            {locales.map((l) => <SelectOption key={l} value={l}>{t(`languages.${l}`)}</SelectOption>)}
          </SelectField>
        </Field>
      </Part>

      <Part title={t('accounts.title')}>
        <ul className="set-list">
          {accounts.map((a) => (
            <li key={a.id}>
              <Avatar src={a.siteIcon} name={a.siteName} size={32} square />
              <div className="set-site">
                <strong>{a.siteName} {a.id === activeId && <Badge variant="primary-light">{t('accounts.active')}</Badge>}</strong>
                <small className="muted">{a.userName} · {a.siteUrl.replace(/^https?:\/\//, '')} · {t(`accounts.kind.${a.authKind}`)}</small>
              </div>
              <div className="row">
                <Button type="button" variant="outline" size="sm" onClick={() => go({ kind: 'add-account', siteUrl: a.siteUrl })}><RefreshCw /> {t('accounts.relogin')}</Button>
                <Button type="button" variant="destructive" size="sm" onClick={() => void logout(a)}><LogOut /> {t('accounts.logout')}</Button>
              </div>
            </li>
          ))}
        </ul>
      </Part>

      <Part title={t('settings.about')}>
        <Button type="button" variant="ghost" size={null} className="about-flux" onClick={() => void platform().openExternal(FLUXWP_URL)} title={t('settings.website')} aria-label={t('settings.website')}>
          <img className="brand-img-light" src="./brand/fluxwp.svg" alt="FluxWP" draggable={false} />
          <img className="brand-img-dark" src="./brand/fluxwp-dark.svg" alt="" aria-hidden draggable={false} />
          <span className="muted small">{t('settings.poweredBy')} · fluxwp.com <ExternalLink size={12} /></span>
        </Button>
        <Row label={t('settings.app')}><span className="muted">{brand.name} {APP_VERSION}</span></Row>
        {platform().checkUpdate && <UpdateRow />}
        {platform().panelBundle && <PanelBundleRows />}
        {brand.slug === 'flux' && <Row label={t('legal.title')}><LegalLinks /></Row>}
        {brand.supportUrl && <Row label={t('settings.support')}><a href={brand.supportUrl} target="_blank" rel="noreferrer">{t('settings.contact')}</a></Row>}
      </Part>
    </div>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent className="set-part">{children}</CardContent>
    </Card>
  );
}

/** A line that only tells something, or has one button. */
const Row = ({ label, children }: { label: string; children: ReactNode }) => <div className="set-row"><span>{label}</span>{children}</div>;

/** Desktop: which panel bundle runs (built in or an OTA update) and the device code for the beta list. */
function PanelBundleRows() {
  const { t } = useTranslation();
  const [b, setB] = useState<PanelBundle | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let on = true;
    void platform().panelBundle?.().then((v) => on && setB(v)).catch(() => undefined);
    return () => {
      on = false;
    };
  }, []);
  if (!b) return null;
  const copy = () =>
    void navigator.clipboard?.writeText(b.device).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  return (
    <>
      <Row label={t('settings.panelBundle')}>
        <span className="muted" title={b.update ?? undefined}>
          {b.update ? b.update.slice(0, 8) : t('settings.panelBuiltIn')}
          {b.channel !== 'production' ? ` · ${b.channel}` : ''}
        </span>
      </Row>
      {b.device && (
        <Row label={t('settings.deviceCode')}>
          <Button type="button" variant="outline" size="sm" onClick={copy} title={b.device}><code>{copied ? t('settings.copied') : b.device.slice(0, 8)}</code></Button>
        </Row>
      )}
    </>
  );
}

function UpdateRow() {
  const { t } = useTranslation();
  const { status, update, progress, error, failedAt, check, download, install } = useUpdate();
  const busy = status === 'checking' || status === 'downloading' || status === 'installing';
  const downloadFailed = status === 'error' && failedAt === 'download' && !!update;
  let text = '';
  if (status === 'checking') text = t('update.checking');
  else if (status === 'none') text = t('update.upToDate');
  else if (status === 'downloading') text = t('update.downloading', { version: update?.version, pct: progress > 0 ? Math.round(progress * 100) + '%' : '' });
  else if (status === 'available') text = t('update.available', { version: update?.version });
  else if (status === 'ready') text = t('update.newVersion', { version: update?.version });
  else if (status === 'installing') text = t('update.installing');
  else if (downloadFailed) text = t('update.downloadFailed');
  else if (status === 'error') text = t('update.failed');
  return (
    <Row label={t('update.title')}>
      <span className="row">
        <span className={'muted small' + (status === 'error' ? ' text-danger' : '')} title={error || undefined} role="status">{text}</span>
        {status === 'ready' ? (
          <Button type="button" size="sm" onClick={() => void install()}>{t('update.restart')}</Button>
        ) : status === 'available' || downloadFailed ? (
          <Button type="button" size="sm" onClick={() => void download()}>{t(downloadFailed ? 'update.retry' : 'update.download')}</Button>
        ) : (
          <Button type="button" variant="outline" size="sm" onClick={() => void check(true)} disabled={busy}>{t('update.check')}</Button>
        )}
      </span>
    </Row>
  );
}
