import { LegalLinks } from '../components/LegalLinks';
import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, KeyRound, Loader2, LogIn, Shield } from 'lucide-react';
import {
  ApiError, accountsStore, brand, discoverSite, DiscoveryError, loginApiKey, loginAppPassword, loginDemo, loginOAuth, loginOtp, OAuthError, otpStart, platform, type SiteInfo,
} from '@fluxwp/core';
import type { Bootstrap } from '@fluxwp/manifest';
import { brandGate, loadBootstrap, siteMark, SiteNotAllowedError } from '@fluxwp/runtime';
import { Avatar } from '@fluxwp/ui';
import { Alert, AlertDescription, Button, Card, Field, Input } from '@fluxwp/ui/reui';
import { BrandLogo } from '../components/BrandLogo';
import { hideSplash } from '../boot/splash';

function errorKey(e: unknown): string {
  if (e instanceof SiteNotAllowedError) return 'addSite.notAllowed';
  if (e instanceof DiscoveryError) return `errors.${e.reason}`;
  if (e instanceof OAuthError) return e.code === 'access_denied' ? 'errors.access_denied' : 'errors.oauth_failed';
  if (e instanceof ApiError) return e.status === 401 || e.status === 403 ? 'errors.bad_credentials' : 'errors.server';
  if (e instanceof Error && (e.message === 'oauth_unsupported' || e.message === 'cancelled')) return e.message === 'cancelled' ? 'addSite.cancelled' : 'errors.oauth_unsupported';
  return 'errors.unknown';
}

const sameHost = (siteUrl: string) => {
  let host = '';
  try { host = new URL(siteUrl).host; } catch { return false; }
  return accountsStore.getState().accounts.some((a) => { try { return new URL(a.siteUrl).host === host; } catch { return false; } });
};

export function AddSite({ onCancel, initialUrl }: { onCancel?: () => void; initialUrl?: string }) {
  const { t } = useTranslation();
  useEffect(() => hideSplash(), []);
  const [url, setUrl] = useState(initialUrl || brand.defaultSite || '');
  const [site, setSite] = useState<SiteInfo | null>(null);
  const [boot, setBoot] = useState<Bootstrap | null>(null);
  const [busy, setBusy] = useState<null | 'discover' | 'oauth' | 'key' | 'demo' | 'otp' | 'apppass'>(null);
  const [error, setError] = useState<string | null>(null);
  const [keyMode, setKeyMode] = useState(!brand.loginMethods.includes('oauth'));
  const [key, setKey] = useState('');
  const [otpLogin, setOtpLogin] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  const run = async (kind: NonNullable<typeof busy>, fn: () => Promise<unknown>) => {
    setBusy(kind);
    setError(null);
    try { await fn(); } catch (e) { setError(errorKey(e)); } finally { setBusy(null); }
  };

  const discover = (e?: FormEvent) => {
    e?.preventDefault();
    void run('discover', async () => {
      const found = brand.allowedSites?.length || brand.lockSite ? await brandGate(brand).findSite(url) : await discoverSite(url);
      const next = await loadBootstrap(found.url).catch(() => null);
      const mark = siteMark(found.icon, next?.brand?.icon, next?.site?.icon, next?.brand?.logo, next?.brand?.logo_dark);
      setSite(mark ? { ...found, icon: mark } : found);
      setBoot(next);
    });
  };

  useEffect(() => {
    if (initialUrl || (brand.lockSite && brand.defaultSite)) discover();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const methods = new Set(brand.loginMethods);
  if (!brand.lockSite) for (const m of boot?.auth.methods ?? []) methods.add(m);
  const flux = !!(site && (site.hasFluxApp || site.hasYtApp));
  if (site && !flux && site.appPasswordsUrl) methods.add('apppass');
  const allowOAuth = flux && methods.has('oauth');
  const allowKey = flux && methods.has('apikey');
  const allowOtp = flux && methods.has('otp');
  const allowPass = methods.has('apppass') && !!site?.appPasswordsUrl;
  const canBrowser = platform().kind !== 'web';

  return (
    <div className="auth flx-reui">
      <Card className="auth-card">
        {onCancel && (
          <Button type="button" variant="ghost" size="sm" className="auth-back" onClick={onCancel}>
            <ArrowLeft /> {t('common.back')}
          </Button>
        )}
        <div className="auth-brand"><BrandLogo className="auth-logo" /></div>
        {!site ? (
          <>
            <h1>{brand.lockSite ? t('auth.welcome', { name: brand.name }) : t('auth.addSiteTitle')}</h1>
            <p className="muted">{brand.lockSite ? t('auth.connecting') : t('auth.addSiteHint')}</p>
            {!brand.lockSite && (
              <form onSubmit={discover} className="auth-form">
                <Field label={t('auth.siteUrl')}>
                  <Input autoFocus value={url} onChange={(e) => setUrl(e.target.value)} placeholder={t('auth.siteUrlPlaceholder')} inputMode="url" autoCapitalize="off" spellCheck={false} />
                </Field>
                <Button type="submit" size="lg" disabled={!url.trim() || busy !== null}>
                  {busy === 'discover' ? <Loader2 className="spin" /> : null}
                  {t('auth.continue')}
                </Button>
              </form>
            )}
            {brand.lockSite && busy === 'discover' && <Loader2 className="spin center" size={22} />}
            {brand.lockSite && error && <Button type="button" size="lg" onClick={() => discover()}>{t('common.retry')}</Button>}
          </>
        ) : (
          <>
            <div className="site-chip">
              <Avatar src={site.icon} name={site.name} size={40} square />
              <div>
                <strong>{site.name}</strong>
                <span className="muted">{site.url.replace(/^https?:\/\//, '')}</span>
              </div>
              {!brand.lockSite && <Button type="button" variant="link" size={null} onClick={() => (setSite(null), setBoot(null), setError(null), setOtpSent(false))}>{t('auth.change')}</Button>}
            </div>
            {!flux && <Alert><AlertDescription>{t('auth.noYtApp')}</AlertDescription></Alert>}
            {allowOAuth && !keyMode && !otpSent && (
              <div className="auth-form">
                <Button type="button" size="lg" disabled={!canBrowser || busy !== null} onClick={() => run('oauth', () => loginOAuth(site, sameHost(site.url) ? { prompt: 'login' } : undefined))}>
                  {busy === 'oauth' ? <Loader2 className="spin" /> : <LogIn />}
                  {busy === 'oauth' ? t('auth.waitingBrowser') : t('auth.loginBrowser')}
                </Button>
                {allowOAuth && !canBrowser && <p className="muted small">{t('errors.oauth_unsupported')}</p>}
                {allowKey && <Button type="button" variant="outline" size="lg" onClick={() => setKeyMode(true)}><KeyRound /> {t('auth.useApiKey')}</Button>}
                {allowOtp && <Button type="button" variant="outline" size="lg" onClick={() => { setKeyMode(false); setOtpSent(true); }}><Shield /> {t('auth.otpLogin')}</Button>}
              </div>
            )}
            {allowOtp && otpSent && (
              <form className="auth-form" onSubmit={(e) => { e.preventDefault(); void run('otp', async () => { if (!otpCode) { await otpStart(site.url, otpLogin); setOtpCode(''); return; } await loginOtp(site, otpLogin, otpCode); }); }}>
                <p className="muted small">{otpCode ? t('auth.codeSent') : t('auth.otpHint')}</p>
                <Field label={t('auth.otpLogin')}>
                  <Input value={otpLogin} onChange={(e) => setOtpLogin(e.target.value)} autoComplete="username" />
                </Field>
                <Field label={t('auth.otpCode')}>
                  <Input value={otpCode} onChange={(e) => setOtpCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" />
                </Field>
                <Button type="submit" size="lg" disabled={!otpLogin.trim() || busy !== null}>
                  {busy === 'otp' ? <Loader2 className="spin" /> : null}
                  {otpCode.trim() ? t('auth.verify') : t('auth.sendCode')}
                </Button>
                <Button type="button" variant="outline" size="lg" onClick={() => setOtpSent(false)}>{t('common.back')}</Button>
              </form>
            )}
            {flux && keyMode && (
              <form className="auth-form" onSubmit={(e) => (e.preventDefault(), void run('key', () => loginApiKey(site, key)))}>
                <Field label={t('auth.apiKey')} help={t('auth.apiKeyHint')}>
                  <Input autoFocus value={key} onChange={(e) => setKey(e.target.value)} placeholder="flxak_…" spellCheck={false} autoCapitalize="off" />
                </Field>
                <Button type="submit" size="lg" disabled={!key.trim() || busy !== null}>{busy === 'key' ? <Loader2 className="spin" /> : null}{t('auth.login')}</Button>
                {allowOAuth && <Button type="button" variant="outline" size="lg" onClick={() => setKeyMode(false)}>{t('auth.loginBrowser')}</Button>}
              </form>
            )}
            {allowPass && !keyMode && !otpSent && (
              <Button type="button" variant="outline" size="lg" disabled={!canBrowser || busy !== null} onClick={() => run('apppass', () => loginAppPassword(site, brand.name))}>
                {busy === 'apppass' ? <Loader2 className="spin" /> : <KeyRound />} {t('auth.appPassword')}
              </Button>
            )}
          </>
        )}
        {error && <Alert variant="destructive"><AlertDescription>{t(error)}</AlertDescription></Alert>}
        {!brand.lockSite && !site && (
          <Button type="button" variant="link" size={null} className="demo-link" disabled={busy !== null} onClick={() => run('demo', loginDemo)}>
            {busy === 'demo' ? <Loader2 className="spin" /> : null}
            {t('auth.tryDemo')}
          </Button>
        )}
      </Card>
      <p className="auth-foot muted small">{t('auth.footer', { name: brand.name })}</p>
      <LegalLinks />
    </div>
  );
}
