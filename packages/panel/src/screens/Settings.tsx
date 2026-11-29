import { useTranslation } from 'react-i18next';
import { ExternalLink, LogOut, Monitor, Moon, Sun, RefreshCw } from 'lucide-react';
import { brand, locales, platform, type Account, type PanelBundle } from '@fluxwp/core';
import { useEffect, useState } from 'react';
import { useUpdate } from '../state/update';
import { logoutAccount } from '../lib/logout';
import { Avatar } from '@fluxwp/ui';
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

      <section className="panel">
        <h2>{t('settings.appearance')}</h2>
        <div className="setting">
          <span>{t('settings.theme')}</span>
          <div className="seg">
            {themes.map(({ id, icon: I }) => (
              <button key={id} className={prefs.theme === id ? 'on' : ''} onClick={() => prefs.setTheme(id)}>
                <I size={14} /> {t(`settings.themes.${id}`)}
              </button>
            ))}
          </div>
        </div>
        <div className="setting">
          <span>{t('settings.language')}</span>
          <div className="seg">
            {locales.map((l) => (
              <button key={l} className={i18n.language === l ? 'on' : ''} onClick={() => prefs.setLocale(l)}>
                {t(`languages.${l}`)}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="panel">
        <h2>{t('accounts.title')}</h2>
        <ul>
          {accounts.map((a) => (
            <li key={a.id}>
              <Avatar src={a.siteIcon} name={a.siteName} size={32} square />
              <div className="grow">
                <div>{a.siteName} {a.id === activeId && <span className="pill">{t('accounts.active')}</span>}</div>
                <small className="muted">{a.userName} · {a.siteUrl.replace(/^https?:\/\//, '')} · {t(`accounts.kind.${a.authKind}`)}</small>
              </div>
              <button className="btn-ghost small" onClick={() => go({ kind: 'add-account', siteUrl: a.siteUrl })}>
                <RefreshCw size={14} /> {t('accounts.relogin')}
              </button>
              <button className="btn-ghost small danger" onClick={() => logout(a)}>
                <LogOut size={14} /> {t('accounts.logout')}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <h2>{t('settings.about')}</h2>
        <button type="button" className="about-flux" onClick={() => void platform().openExternal(FLUXWP_URL)} title={t('settings.website')} aria-label={t('settings.website')}>
          <img className="brand-img-light" src="./brand/fluxwp.svg" alt="FluxWP" draggable={false} />
          <img className="brand-img-dark" src="./brand/fluxwp-dark.svg" alt="" aria-hidden draggable={false} />
          <span className="muted small">{t('settings.poweredBy')} · fluxwp.com <ExternalLink size={12} /></span>
        </button>
        <div className="setting"><span>{t('settings.app')}</span><span className="muted">{brand.name} {APP_VERSION}</span></div>
        {platform().checkUpdate && <UpdateRow />}
        {platform().panelBundle && <PanelBundleRows />}
        {brand.slug === 'flux' && <div className="setting"><span>{t('legal.title')}</span><LegalLinks /></div>}
        {brand.supportUrl && (
          <div className="setting"><span>{t('settings.support')}</span><a href={brand.supportUrl} target="_blank" rel="noreferrer">{t('settings.contact')}</a></div>
        )}
      </section>
    </div>
  );
}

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
      <div className="setting">
        <span>{t('settings.panelBundle')}</span>
        <span className="muted" title={b.update ?? undefined}>
          {b.update ? b.update.slice(0, 8) : t('settings.panelBuiltIn')}
          {b.channel !== 'production' ? ` · ${b.channel}` : ''}
        </span>
      </div>
      {b.device && (
        <div className="setting">
          <span>{t('settings.deviceCode')}</span>
          <button type="button" className="btn-ghost small" onClick={copy} title={b.device}>
            <code>{copied ? t('settings.copied') : b.device.slice(0, 8)}</code>
          </button>
        </div>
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
    <div className="setting">
      <span>{t('update.title')}</span>
      <span className="row">
        <span className={'muted small' + (status === 'error' ? ' text-danger' : '')} title={error || undefined}>{text}</span>
        {status === 'ready' ? (
          <button className="btn-primary small" onClick={() => void install()}>{t('update.restart')}</button>
        ) : status === 'available' || downloadFailed ? (
          <button className="btn-primary small" onClick={() => void download()}>{t(downloadFailed ? 'update.retry' : 'update.download')}</button>
        ) : (
          <button className="btn-ghost small" onClick={() => void check(true)} disabled={busy}>{t('update.check')}</button>
        )}
      </span>
    </div>
  );
}
