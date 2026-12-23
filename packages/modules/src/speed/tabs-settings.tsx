// Performance › PageSpeed, Cache and Settings (administrators).
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxSpeedCache, FlxSpeedCacheRun, FlxSpeedConfig, FlxSpeedPageSpeed, FlxSpeedPageSpeedClear, FlxSpeedPageSpeedSave, FlxSpeedSettings, FlxSpeedSettingsSave } from '@fluxwp/graphql/operations';
import type { FlxSpeedCacheFieldsFragment, FlxSpeedCacheOp, FlxSpeedPageSpeedFieldsFragment, FlxSpeedSettingsFieldsFragment } from '@fluxwp/graphql/types';
import { CircleCheck, CircleMinus, CircleX } from 'lucide-react';
import { Check, Loading } from '@fluxwp/ui';
import { Alert, AlertAction, AlertDescription, AlertTitle, Badge, Button, Field, Input, SaveBar, Textarea } from '@fluxwp/ui/reui';
import { guardNavigation } from '../leaveGuard';
import { Ask, DataList, Failed, Note, Section, errorText, fmtBytes, num, useSpeed, useT } from './ui';
import { psSections } from './pagespeed-rows';

/** Asks the browser to warn while a form has changes that are not saved. */
function useLeaveGuard(dirty: boolean) {
  useEffect(() => (dirty ? guardNavigation() : undefined), [dirty]);
}
const differs = (a: unknown, b: unknown): boolean => JSON.stringify(a) !== JSON.stringify(b);

type PS = FlxSpeedPageSpeedFieldsFragment;
type CacheState = FlxSpeedCacheFieldsFragment;

/* ------------------------------------------------------------ PageSpeed */

interface PsDraft {
  on: Record<string, boolean>;
  cssScope: 'THEME' | 'LOCAL';
  inlineKb: string;
  safelist: string;
  exclude: string;
  skipUrls: string;
}
const psDraft = (p: PS): PsDraft => ({
  on: Object.fromEntries(p.toggles.map((x) => [x.key, x.on])),
  cssScope: p.cssScope,
  inlineKb: String(p.inlineKb),
  safelist: p.safelist,
  exclude: p.exclude,
  skipUrls: p.skipUrls,
});

export function PageSpeedTab() {
  const { t, lang } = useT();
  const { notify } = useSpeed();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxSpeedPageSpeed, {});
  const [d, setD] = useState<PsDraft | null>(null);
  useEffect(() => {
    if (q.data) setD(psDraft(q.data.flxSpeedPageSpeed));
  }, [q.data]);
  const put = (p: PS) => qc.setQueryData(flxQueryKey(scope, FlxSpeedPageSpeed, {}), { flxSpeedPageSpeed: p });
  const fail = (e: unknown) => notify('error', errorText(e, t('The action could not be completed.')));
  const save = useFlxMutation(FlxSpeedPageSpeedSave, {
    onSuccess: (r) => {
      const p = r.flxSpeedPageSpeedSave;
      if (p?.errors.length) return notify('error', p.errors.map((e) => e.message).join(' '));
      if (p?.pageSpeed) put(p.pageSpeed);
      notify('success', t('Saved. The cache and the LiteSpeed page cache were cleared; browse a few pages to check.'));
    },
    onError: fail,
  });
  const clear = useFlxMutation(FlxSpeedPageSpeedClear, {
    onSuccess: (r) => {
      const p = r.flxSpeedPageSpeedClear;
      if (p?.errors.length) return notify('error', p.errors.map((e) => e.message).join(' '));
      if (p?.pageSpeed) put(p.pageSpeed);
      notify('success', t('PageSpeed cache cleared.'));
    },
    onError: fail,
  });
  const dirty = !!d && !!q.data && differs(d, psDraft(q.data.flxSpeedPageSpeed));
  useLeaveGuard(dirty);
  if (q.isLoading || (!d && !q.isError)) return <Loading />;
  if (q.isError || !q.data || !d) return <Failed error={q.error} />;
  const p = q.data.flxSpeedPageSpeed;
  const forced = (k: string) => p.toggles.find((x) => x.key === k)?.forced ?? false;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const kb = Number.parseInt(d.inlineKb, 10);
    const on = (k: string) => d.on[k] ?? false;
    save.mutate({
      input: {
        viewport: on('ps_viewport'),
        emoji: on('ps_emoji'),
        css: on('ps_css'),
        minCss: on('ps_min_css'),
        minJs: on('ps_min_js'),
        defer: on('ps_defer'),
        deferJquery: on('ps_defer_jquery'),
        fonts: on('ps_fonts'),
        preload: on('ps_preload'),
        cssScope: d.cssScope,
        inlineKb: Number.isFinite(kb) ? Math.max(0, Math.min(500, kb)) : 0,
        safelist: d.safelist,
        exclude: d.exclude,
        skipUrls: d.skipUrls,
      },
    });
  };
  const sub = (kind: 'css' | 'defer'): ReactNode =>
    kind === 'css' ? (
      <div className="flxpf-sub flx-stack">
        <Field group label={t('Scope')}>
          <div className="flxpf-choices">
            <Check radio name="ps-scope" checked={d.cssScope === 'THEME'} onChange={() => setD({ ...d, cssScope: 'THEME' })}>
            {t('Theme CSS only (recommended)')}
            </Check>
            <Check radio name="ps-scope" checked={d.cssScope === 'LOCAL'} onChange={() => setD({ ...d, cssScope: 'LOCAL' })}>
            {t('Theme + plugins (all CSS under wp-content)')}
            </Check>
          </div>
        </Field>
        <Field group label={t('Inline limit')} help={t('Trimmed CSS is written into <head> up to this size; anything beyond is loaded as a separate cached file. 0 = always a file.')}>
          <span className="flxpf-unit">
            <Input type="number" aria-label={t('Inline limit')} min={0} max={500} className="flxpf-small" value={d.inlineKb} onChange={(e) => setD({ ...d, inlineKb: e.currentTarget.value })} /> KB
          </span>
        </Field>
        <Field label={t('Always keep these classes')} help={t('One class or id per line, * as wildcard. If a style added later by JavaScript breaks, add its class here. is-*, has-*, wp-*, swiper-* are always kept.')}>
          <Textarea rows={3} className="flxpf-mono" placeholder={'menu-open\nswiper-*'} value={d.safelist} onChange={(e) => setD({ ...d, safelist: e.currentTarget.value })} />
        </Field>
      </div>
    ) : (
      <p className="flxpf-sub flxpf-desc">{t('jQuery stays blocking unless "Defer jQuery too" is on. WordPress itself drops defer for scripts that have an inline script after them or that a blocking script depends on.')}</p>
    );
  return (
    <>
      <p className="flxpf-desc">
        {t(
          'Google PageSpeed / Lighthouse suggestions that can be applied without changing the theme. Each one is switched on separately; after enabling a "Test first" item, check a few pages of the site (home, a post, donation/checkout).',
        )}
      </p>
      <form className="flx-stack" onSubmit={submit}>
        {psSections(t).map((s) => (
          <Section key={s.title} title={s.title}>
            {s.rows.map((r) => (
              <div key={r.key} className="flxpf-option">
                <Check switch checked={d.on[r.key] ?? false} onChange={(v) => setD({ ...d, on: { ...d.on, [r.key]: v } })} note={r.desc}>
                  <strong>{r.title}</strong> <Badge variant={r.risk === 'safe' ? 'success-light' : 'warning-light'}>{r.risk === 'safe' ? t('Safe') : t('Test first')}</Badge>
                </Check>
                {forced(r.key) && <Note tone="warning">{t('The theme or a preset overrides this feature in code (flxp_pagespeed_enabled); this setting may not take effect.')}</Note>}
                {r.extra && sub(r.extra)}
              </div>
            ))}
          </Section>
        ))}
        <Section title={t('Exclusions')}>
          <Field layout="row" label={t('Files to leave alone')} help={t('One handle or part of a URL per line. Trimming, minifying and defer are not applied to these files.')}>
            <Textarea rows={3} className="flxpf-mono" placeholder={'woocommerce\nflx-donate'} value={d.exclude} onChange={(e) => setD({ ...d, exclude: e.currentTarget.value })} />
          </Field>
          <Field layout="row" label={t('Pages to leave alone')} help={t('One URL part per line. No PageSpeed optimization runs on these pages.')}>
            <Textarea rows={2} className="flxpf-mono" placeholder={'/checkout/\n/my-account/'} value={d.skipUrls} onChange={(e) => setD({ ...d, skipUrls: e.currentTarget.value })} />
          </Field>
        </Section>
        <SaveBar label={t('Save and clear cache')} busy={save.isPending} dirty={dirty} />
      </form>

      <Section
        title={t('Status')}
        actions={
          <Button type="button" variant="outline" size="sm" disabled={clear.isPending} onClick={() => clear.mutate({})}>
            {t('Clear cache')}
          </Button>
        }
      >
        <dl className="flxpf-facts">
          <div>
            <dt>{t('Cache')}</dt>
            <dd>
              {t('%1$d CSS, %2$d JS copies · %3$s', p.cssFiles, p.jsFiles, fmtBytes(p.cacheBytes, lang)) + ' '}
              <code>wp-content/uploads/flx-speed/</code>
            </dd>
          </div>
          <div>
            <dt>{t('Compare')}</dt>
            <dd>
              <a href={p.homeUrl} target="_blank" rel="noopener noreferrer">
                {t('Optimized')}
              </a>{' '}
              ·{' '}
              <a href={p.offUrl} target="_blank" rel="noopener noreferrer">
                {t('Off (?flxp_off=1)')}
              </a>
              <p className="flxpf-desc">{t('Adding ?flxp_off=1 to a URL opens the page without optimizations; if the page looks different, the cause is here.')}</p>
            </dd>
          </div>
          <div>
            <dt>{t('Measure')}</dt>
            <dd>
              {p.auditUrl ? (
                <>
                  <a href={p.auditUrl}>{t('Flux SEO › Site audit')}</a>
                  <p className="flxpf-desc">{t('The site audit suggests these settings itself and turns them on with one click.')}</p>
                </>
              ) : (
                <a href={'https://pagespeed.web.dev/analysis?url=' + encodeURIComponent(p.homeUrl)} target="_blank" rel="noopener noreferrer">
                  PageSpeed Insights
                </a>
              )}
            </dd>
          </div>
        </dl>
      </Section>
      <Section title={t('Animations not running on the GPU')}>
        <p className="flxpf-desc">
          {t(
            'Lighthouse "non-composited animations": properties other than transform and opacity (stroke-dashoffset, background, width…) repaint every frame. A setting cannot fix this; the theme or preset must rewrite them with transform/opacity.',
          )}
        </p>
        {p.animations.length > 0 ? (
          <DataList
            label={t('Animations not running on the GPU')}
            head={[t('Animation'), t('Properties'), t('File')]}
            empty={t('No records.')}
            rows={p.animations.map((a) => [
              <code>@keyframes {a.name}</code>,
              a.props.join(', '),
              <>
                {a.file} {!a.reduced && <Badge variant="warning-light">{t('no prefers-reduced-motion')}</Badge>}
              </>,
            ])}
          />
        ) : (
          <Note tone="success">{t('All good: animations in the CSS files seen use transform/opacity.')}</Note>
        )}
        <p className="flxpf-desc">
          {p.seenAt && p.seenFiles !== null
            ? t('Scanned %1$d CSS files seen on the front end (%2$s).', p.seenFiles, p.seenAt.relative)
            : t('The front end has not been seen yet, so the theme folder was scanned. Once the site is opened, the files the page loads are scanned.')}
        </p>
      </Section>
    </>
  );
}

/* ------------------------------------------------------------ Cache */

type Op = FlxSpeedCacheOp;

export function CacheTab() {
  const { t, lang } = useT();
  const { notify } = useSpeed();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxSpeedCache, {});
  const [ask, setAsk] = useState<{ text: string; label: string; op: Op } | null>(null);
  const run = useFlxMutation(FlxSpeedCacheRun, {
    onSuccess: (r) => {
      const p = r.flxSpeedCacheRun;
      if (p?.errors.length) return notify('error', p.errors.map((e) => e.message).join(' '));
      if (p?.cache) qc.setQueryData(flxQueryKey(scope, FlxSpeedCache, {}), { flxSpeedCache: p.cache });
      if (p?.message) notify('success', p.message);
    },
    onError: (e) => notify('error', errorText(e, t('The action could not be completed.'))),
  });
  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <Failed error={q.error} />;
  const st: CacheState = q.data.flxSpeedCache;
  const ls = st.litespeed;
  const sq = st.sqlite;
  const ext = st.extensions;
  const busy = run.isPending;
  const btn = (op: Op, label: string, primary = false, confirmText = '') => (
    <Button key={op} type="button" variant={primary ? 'default' : 'outline'} disabled={busy} onClick={() => (confirmText ? setAsk({ text: confirmText, label, op }) : run.mutate({ input: { op } }))}>
      {label}
    </Button>
  );
  const owners: Record<string, string> = { litespeed: 'LiteSpeed Cache', sqlite: 'SQLite Object Cache', redis: 'Redis', memcached: 'Memcached', other: st.dropinName || t('another plugin'), none: t('None') };
  const provider = owners[st.provider] ?? st.provider;
  const req = (state: boolean | 'opt', label: string, hint = '') => {
    const Icon = state === true ? CircleCheck : state === 'opt' ? CircleMinus : CircleX;
    return (
      <li data-state={state === true ? 'ok' : state === 'opt' ? 'optional' : 'missing'}>
        <Icon size={18} aria-hidden="true" />
        <span>
          {label} {hint && <span className="flxpf-hint">{hint}</span>}
        </span>
      </li>
    );
  };
  const needPlugin = (key: 'litespeed' | 'sqlite', feature: string) => {
    const p = key === 'litespeed' ? ls : sq;
    if (p.active) return null;
    return (
      <Alert variant="warning" role="note">
        <AlertDescription>
          <p>{p.installed ? t('%1$s needs the %2$s plugin to be active. It is installed but turned off.', feature, p.name) : t('%1$s needs the %2$s plugin. It is not installed yet.', feature, p.name)}</p>
          {!p.installed && !st.canInstall && <p>{t('Ask an administrator who can install plugins.')}</p>}
        </AlertDescription>
        {(p.installed || st.canInstall) && (
          <AlertAction>
            {p.installed
              ? btn(key === 'litespeed' ? 'ACTIVATE_LITESPEED' : 'ACTIVATE_SQLITE', t('Activate'), true)
              : btn(key === 'litespeed' ? 'INSTALL_LITESPEED' : 'INSTALL_SQLITE', t('Install and activate'), true)}
          </AlertAction>
        )}
      </Alert>
    );
  };
  // Redis (ya da başka kalıcı bir drop-in) zaten çalışıyorsa öneri yok: SQLite/LiteSpeed rozeti çıkmaz.
  const foreign = (st.persistent && !['sqlite', 'litespeed'].includes(st.dropinOwner)) || st.conflicts.some((c) => c.code === 'redis_dropin_missing');
  const rec = foreign ? 'none' : ext.memcached ? 'litespeed' : 'sqlite';
  const usedSqlite = sq.active && st.dropinOwner === 'sqlite';
  const usedLs = ls.active && ls.object && st.dropinOwner === 'litespeed';
  const back = ext.memcached || ext.redis;
  const verLabel = (p: { active: boolean; installed: boolean; version: string }, notInstalled: string) => (p.active ? t('version %s', p.version) : p.installed ? t('installed, not active') : notInstalled);
  const testLine = () => {
    const x = st.test;
    if (!x) return <p className="flxpf-desc">{t('Test: writes a value in this request and reads it in a separate request. Only then is the cache really shared between visitors.')}</p>;
    const prov = owners[x.provider] ?? (x.provider || owners.none || '');
    if (x.error) return <Note tone="warning">{t('Last test (%1$s) could not finish: %2$s', x.at.relative, x.error)}</Note>;
    if (x.persistent) return <Note tone="success">{t('Last test (%1$s): works, %2$s keeps values between requests. 100 writes + 100 reads took %3$s ms.', x.at.relative, prov, num(x.ms, lang, 1))}</Note>;
    return <Note tone="warning">{t('Last test (%s): values are lost after the request ends, so there is no persistent object cache.', x.at.relative)}</Note>;
  };
  const badge = (used: boolean, recommended: boolean) => (used ? <Badge variant="success-light">{t('In use')}</Badge> : recommended ? <Badge variant="info-light">{t('Recommended here')}</Badge> : null);
  return (
    <>
      <p className="flxpf-desc">
        {t(
          'Two layers make the site fast: the page cache serves ready HTML without running PHP, the object cache keeps database results between requests. Only one object cache can run at a time; this screen keeps it that way.',
        )}
      </p>
      {st.pendingError && <Note tone="warning">{st.pendingError}</Note>}
      {st.conflicts.map((c) => (
        <Alert key={c.code} variant="destructive">
          <AlertTitle>{t('Cache conflict')}</AlertTitle>
          <AlertDescription>{c.text}</AlertDescription>
          {c.repairable && <AlertAction>{btn('REPAIR', t('Repair'), true)}</AlertAction>}
        </Alert>
      ))}

      <Section
        title={
          <>
            {t('Page cache')} <small>LiteSpeed Cache</small>
          </>
        }
      >
        <ul className="flxpf-reqs">
          {req(st.litespeedServer, t('LiteSpeed web server'), st.litespeedServer ? '' : t('Not detected: LiteSpeed page cache works only on a LiteSpeed server (or through QUIC.cloud).'))}
          {req(ls.active, t('LiteSpeed Cache plugin'), verLabel(ls, t('not installed')))}
        </ul>
        {needPlugin('litespeed', t('Page cache'))}
        {ls.active && (
          <>
            <div className="flxpf-line">
              <div className="flx-acts">
                {t('Page cache')} <Badge variant={ls.pageCache ? 'success-light' : 'secondary'}>{ls.pageCache ? t('On') : t('Off')}</Badge>
              </div>
              <div className="flx-acts">
                {ls.pageCache ? btn('PAGE_OFF', t('Turn off')) : btn('PAGE_ON', t('Turn on'), true)}
                {btn('PURGE', t('Purge all'))}
                <a href={st.settingsUrls.litespeedPage}>{t('LiteSpeed settings')}</a>
              </div>
            </div>
            <p className="flxpf-desc">{t('Logged-in users, cart and checkout are not cached by LiteSpeed by default. Purge after changing the theme or menus.')}</p>
          </>
        )}
      </Section>

      <Section title={t('Object cache')}>
        <div className="flxpf-line">
          <div className="flx-acts">
            {t('In use:')} <strong>{provider}</strong> <Badge variant={st.persistent ? 'success-light' : 'secondary'}>{st.persistent ? t('Persistent') : t('Not persistent')}</Badge>
          </div>
          <div className="flx-acts">
            {btn('TEST', t('Test'))}
            {st.persistent && btn('FLUSH', t('Empty object cache'))}
          </div>
        </div>
        {testLine()}
        <div className="flxpf-pair">
          <div className="flxpf-engine" data-used={usedSqlite || undefined}>
            <h3>SQLite Object Cache {badge(usedSqlite, rec === 'sqlite')}</h3>
            <p className="flxpf-desc">{t('Keeps the cache in a SQLite file in wp-content. Needs no extra service, so it fits shared hosting without Redis/Memcached.')}</p>
            <ul className="flxpf-reqs">
              {req(ext.sqlite3, t('PHP sqlite3 extension'), ext.sqlite3 ? '' : t('required; enable it in the hosting PHP settings'))}
              {req(ext.igbinary ? true : 'opt', t('PHP igbinary extension'), ext.igbinary ? '' : t('optional, makes it smaller and faster'))}
              {req(sq.active, t('SQLite Object Cache plugin'), verLabel(sq, t('not installed, installed from wordpress.org with one click')))}
            </ul>
            {usedSqlite && sq.fileName && (
              <p className="flxpf-desc">
                {t('Cache file %1$s, %2$s.', sq.fileName, fmtBytes(sq.fileSize, lang))} <a href={st.settingsUrls.sqlitePlugin}>{t('Plugin settings')}</a>
              </p>
            )}
            {!usedSqlite &&
              (ext.sqlite3 ? (
                btn(
                  'USE_SQLITE',
                  sq.installed ? t('Use SQLite Object Cache') : t('Install and use SQLite Object Cache'),
                  rec === 'sqlite' || !st.dropinExists,
                  st.dropinExists ? t('The current object cache is turned off and SQLite Object Cache takes over. Continue?') : '',
                )
              ) : (
                <p className="flxpf-bad">{t('Cannot be used on this server without the sqlite3 extension.')}</p>
              ))}
          </div>
          <div className="flxpf-engine" data-used={usedLs || undefined}>
            <h3>
              {t('LiteSpeed Cache + Memcached')} {badge(usedLs, rec === 'litespeed')}
            </h3>
            <p className="flxpf-desc">{t("LiteSpeed Cache's own object cache, kept in Memcached memory. On Hostinger, Memcached is switched on per site in hPanel.")}</p>
            <ul className="flxpf-reqs">
              {req(
                ext.memcached ? true : ext.redis ? 'opt' : false,
                t('Memcached PHP extension'),
                ext.memcached ? '' : ext.redis ? t('missing; Redis is used instead') : t('missing; on Hostinger: hPanel › Advanced › PHP Configuration › Memcached'),
              )}
              {req(ls.active, t('LiteSpeed Cache plugin'), verLabel(ls, t('not installed, installed from wordpress.org with one click')))}
            </ul>
            {usedLs && (
              <p className="flxpf-desc">
                {(ls.objectKind === 'REDIS' ? 'Redis' : 'Memcached') + ' ' + ls.objectHost} <a href={st.settingsUrls.litespeedObject}>{t('Plugin settings')}</a>
              </p>
            )}
            {!usedLs &&
              (back ? (
                btn(
                  'USE_LITESPEED',
                  ls.installed ? t('Use LiteSpeed object cache') : t('Install LiteSpeed Cache and use it'),
                  rec === 'litespeed' || !st.dropinExists,
                  st.dropinExists ? t('The current object cache is turned off and LiteSpeed Cache takes over. Continue?') : '',
                )
              ) : (
                <p className="flxpf-bad">{t('Enable Memcached for this site in the hosting panel first; this option unlocks afterwards.')}</p>
              ))}
          </div>
        </div>
        {st.dropinExists && (st.provider === 'sqlite' || st.provider === 'litespeed') && (
          <div className="flx-acts">{btn('OBJECT_OFF', t('Turn object cache off'), false, t('Turn the object cache off? The site keeps working, only slower on database-heavy pages.'))}</div>
        )}
      </Section>
      {ask && <Ask title={ask.label} text={ask.text} action={ask.label} onClose={() => setAsk(null)} onYes={() => run.mutate({ input: { op: ask.op } })} />}
    </>
  );
}

/* ------------------------------------------------------------ Settings */

type SettingsData = FlxSpeedSettingsFieldsFragment;
interface SDraft {
  panel: boolean;
  panelFront: boolean;
  caps: boolean;
  record: boolean;
  recordAdmins: boolean;
  sample: string;
  slowMs: string;
  slowQueryMs: string;
  keepDays: string;
  maxRows: string;
  diskQuotaGb: string;
  loginSlug: string;
  loginBlocked: 'NOT_FOUND' | 'HOME';
}
const sDraft = (s: SettingsData): SDraft => ({
  panel: s.panel,
  panelFront: s.panelFront,
  caps: s.caps,
  record: s.record,
  recordAdmins: s.recordAdmins,
  sample: String(s.sample),
  slowMs: String(s.slowMs),
  slowQueryMs: String(s.slowQueryMs),
  keepDays: String(s.keepDays),
  maxRows: String(s.maxRows),
  diskQuotaGb: s.diskQuotaGb ? String(s.diskQuotaGb) : '',
  loginSlug: s.loginSlug,
  loginBlocked: s.loginBlocked,
});

export function SettingsTab() {
  const { t } = useT();
  const { notify } = useSpeed();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxSpeedSettings, {});
  const [d, setD] = useState<SDraft | null>(null);
  const [moved, setMoved] = useState<{ url: string; left: number; stopped: boolean } | null>(null);
  const [copied, setCopied] = useState(false);
  const [fieldError, setFieldError] = useState('');
  useEffect(() => {
    if (q.data) setD(sDraft(q.data.flxSpeedSettings));
  }, [q.data]);
  const save = useFlxMutation(FlxSpeedSettingsSave, {
    onSuccess: (r) => {
      const p = r.flxSpeedSettingsSave;
      if (p?.errors.length) {
        setFieldError(p.errors.map((e) => e.message).join(' '));
        return notify('error', p.errors.map((e) => e.message).join(' '));
      }
      setFieldError('');
      if (p?.settings) qc.setQueryData(flxQueryKey(scope, FlxSpeedSettings, {}), { flxSpeedSettings: p.settings });
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxSpeedConfig) });
      if (p?.loginChanged && p.loginRemoved) notify('success', t('Custom login URL turned off; login is back on wp-login.php.'));
      else if (p?.loginChanged && p.settings?.loginMovedUrl) setMoved({ url: p.settings.loginMovedUrl, left: 5, stopped: false });
      else notify('success', t('Settings saved.'));
    },
    onError: (e) => notify('error', errorText(e, t('The action could not be completed.'))),
  });
  useEffect(() => {
    if (!moved || moved.stopped) return undefined;
    if (moved.left <= 0) {
      window.location.href = moved.url;
      return undefined;
    }
    const id = window.setTimeout(() => setMoved((m) => m && { ...m, left: m.left - 1 }), 1000);
    return () => window.clearTimeout(id);
  }, [moved]);
  const dirty = !!d && !!q.data && differs(d, sDraft(q.data.flxSpeedSettings));
  useLeaveGuard(dirty && !moved);
  if (q.isLoading || (!d && !q.isError)) return <Loading />;
  if (q.isError || !q.data || !d) return <Failed error={q.error} />;
  const s = q.data.flxSpeedSettings;
  const int = (v: string, fb: number) => (Number.isFinite(Number.parseInt(v, 10)) ? Number.parseInt(v, 10) : fb);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const quota = Number.parseFloat(d.diskQuotaGb.replace(',', '.'));
    save.mutate({
      input: {
        panel: d.panel,
        panelFront: d.panelFront,
        caps: d.caps,
        record: d.record,
        recordAdmins: d.recordAdmins,
        sample: int(d.sample, 2),
        slowMs: int(d.slowMs, 1500),
        slowQueryMs: int(d.slowQueryMs, 100),
        keepDays: int(d.keepDays, 7),
        maxRows: int(d.maxRows, 5000),
        diskQuotaGb: Number.isFinite(quota) ? quota : 0,
        loginBlocked: d.loginBlocked,
        ...(s.loginSlugLocked ? {} : { loginSlug: d.loginSlug }),
      },
    });
  };
  const num2 = (k: keyof SDraft, props: { min?: number; max?: number; step?: number; 'aria-label': string }) => (
    <Input {...props} type="number" className="flxpf-small" value={String(d[k])} onChange={(e) => setD({ ...d, [k]: e.currentTarget.value })} />
  );
  const copy = () => {
    void navigator.clipboard?.writeText(s.loginUrl).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    });
  };
  return (
    <>
      {moved && (
        <Alert variant="warning">
          <AlertTitle>{t('Login URL changed.')}</AlertTitle>
          <AlertDescription>
            <p>
              {t('New address:')} <code>{s.loginUrl}</code>
            </p>
            <p>
              {!moved.stopped
                ? t('You are being logged out so you can see the new address work; you will be redirected to the new login page in %s seconds. After logging in you come back to this screen.', String(moved.left))
                : t('Redirect stopped. You are still logged in; the new address is used the next time you log in.')}
            </p>
            <div className="flx-acts">
              <Button asChild>
                <a href={moved.url}>{t('Go now')}</a>
              </Button>
              {!moved.stopped && (
                <Button type="button" variant="outline" onClick={() => setMoved({ ...moved, stopped: true })}>
                  {t('Stay logged in')}
                </Button>
              )}
            </div>
          </AlertDescription>
        </Alert>
      )}
      <form onSubmit={submit} className="flx-stack">
        <Section title={t('Developer panel')}>
          <div className="flxpf-choices">
            <Check switch checked={d.panel} onChange={(v) => setD({ ...d, panel: v })}>
              {t('Show a summary in the admin bar and a bottom panel to authorized users')}
            </Check>
            <Check switch checked={d.panelFront} onChange={(v) => setD({ ...d, panelFront: v })}>
              {t('Show on the front end too')}
            </Check>
            <Check switch checked={d.caps} onChange={(v) => setD({ ...d, caps: v })}>
              {t('Collect capability checks')}
            </Check>
          </div>
          <p className="flxpf-desc">{t('The panel is visible to administrators and to staff granted "View performance" by Flux Roles.')}</p>
        </Section>

        <Section title={t('Recording')}>
          <div className="flxpf-choices">
            <Check switch checked={d.record} onChange={(v) => setD({ ...d, record: v })}>
              {t('Record slow and failing requests')}
            </Check>
            <Check switch checked={d.recordAdmins} onChange={(v) => setD({ ...d, recordAdmins: v })}>
              {t('Also record my own requests while the panel is on (only when something is wrong)')}
            </Check>
          </div>
          <Field layout="row" group label={t('Sampling')} help={t('This share of requests is collected in detail (with the query list) and recorded. 1-5 is recommended on Hostinger; 0 turns it off.')}>
            <span className="flxpf-unit">{num2('sample', { 'aria-label': t('Sampling'), min: 0, max: 100 })} %</span>
          </Field>
          <Field layout="row" group label={t('Slow request threshold')}>
            <span className="flxpf-unit">{num2('slowMs', { 'aria-label': t('Slow request threshold'), min: 100, step: 100 })} ms</span>
          </Field>
          <Field layout="row" group label={t('Slow query threshold')}>
            <span className="flxpf-unit">{num2('slowQueryMs', { 'aria-label': t('Slow query threshold'), min: 1 })} ms</span>
          </Field>
          <Field layout="row" group label={t('Retention')}>
            <span className="flxpf-unit">
              {num2('keepDays', { 'aria-label': t('Retention') + ': ' + t('days'), min: 1, max: 90 })} {t('days')}, {t('at most')}{' '}
              {num2('maxRows', { 'aria-label': t('Retention') + ': ' + t('records'), min: 100, max: 50000, step: 100 })} {t('records')}
            </span>
          </Field>
          <Field
            layout="row"
            group
            label={t('Disk quota')}
            help={t(
              "Your shared hosting plan's disk limit (Hostinger: hPanel › Account resources). PHP cannot read it; when set, the Disk card shows account usage as a percentage. Leave empty to show used space only.",
            )}
          >
            <span className="flxpf-unit">{num2('diskQuotaGb', { 'aria-label': t('Disk quota'), min: 0, step: 0.1 })} GB</span>
          </Field>
        </Section>

        <Section id="flxpf-login" title={t('Admin login URL')}>
          <p>
            {t('Opens the login screen at an address of your own instead of wp-login.php. wp-login.php and wp-admin requests from logged-out visitors no longer respond, which cuts bot password guessing and server load.')}
          </p>
          {s.loginDisabled ? (
            <Note tone="warning">{t('FLXP_LOGIN_DISABLE is defined in wp-config.php: the custom URL is off and login uses wp-login.php. Remove that line once the problem is solved.')}</Note>
          ) : (
            s.loginActive && (
              <Field layout="row" group label={t('Your login URL')} help={t('Bookmark this address and share it with everyone who logs in. If you forget it, use the recovery step below.')}>
                <span className="flxpf-unit">
                  <code className="flxpf-code">{s.loginUrl}</code>
                  <Button type="button" variant="outline" size="sm" onClick={copy}>
                    {copied ? t('Copied') : t('Copy')}
                  </Button>
                </span>
              </Field>
            )
          )}
          <Field
            layout="row"
            group
            label={t('Login URL')}
            error={fieldError}
            help={
              s.loginSlugLocked
                ? t('The address comes from the FLXP_LOGIN_SLUG constant in wp-config.php; edit or remove the constant to change it.')
                : t(
                    'Leave empty to use the standard WordPress address (wp-login.php). 3-40 characters: lowercase letters, digits, hyphen, underscore. Pick something hard to guess (admin and login are not allowed).',
                  )
            }
          >
            <span className="flxpf-unit" dir="ltr">
              <span className="flxpf-hint">{s.loginPrefix}</span>
              <Input
                type="text"
                aria-label={t('Login URL')}
                aria-invalid={!!fieldError}
                className="flxpf-slug"
                value={d.loginSlug}
                maxLength={40}
                placeholder="fluxadmin"
                autoComplete="off"
                spellCheck={false}
                disabled={s.loginSlugLocked}
                onChange={(e) => setD({ ...d, loginSlug: e.currentTarget.value })}
              />
            </span>
          </Field>
          <Field
            layout="row"
            group
            label={t('Visitors to the old addresses')}
            help={t(
              'Applies to wp-login.php and to wp-admin requests from logged-out visitors. admin-ajax.php, admin-post.php, the REST API, wp-cron, WooCommerce My Account login and the Flux App connection are not affected.',
            )}
          >
            <div className="flxpf-choices">
              <Check radio name="flxpf-blocked" checked={d.loginBlocked === 'NOT_FOUND'} onChange={() => setD({ ...d, loginBlocked: 'NOT_FOUND' })}>
                {t('Show the 404 page (recommended)')}
              </Check>
              <Check radio name="flxpf-blocked" checked={d.loginBlocked === 'HOME'} onChange={() => setD({ ...d, loginBlocked: 'HOME' })}>
                {t('Redirect to the home page')}
              </Check>
            </div>
          </Field>
          <Field
            layout="row"
            group
            label={t('Recovery')}
            help={t(
              "If you forget the address or login won't open: add the line below to wp-config.php using your file manager (Hostinger hPanel › File Manager). Login goes back to wp-login.php; once you're in, fix the address here and remove the line.",
            )}
          >
            <code className="flxpf-code">define( &apos;FLXP_LOGIN_DISABLE&apos;, true );</code>
          </Field>
        </Section>

        <Section title={t('AI (MCP)')}>
          <p>
            {t(
              'The data is read by read-only tools on the Flux AI & MCP server and in Flux AI chat: flxp_summary, flxp_requests, flxp_request, flxp_slow_queries, flxp_php_errors, flxp_http_calls, flxp_environment, flxp_server, flxp_database, flxp_autoload, flxp_cron, flxp_profile_url.',
            )}
          </p>
          <p>{s.mcpActive ? t('Flux AI & MCP is active: tools are registered.') : t('Flux AI & MCP is not active: tools are available in Flux AI chat only.')}</p>
        </Section>
        <SaveBar label={t('Save Changes')} busy={save.isPending} dirty={dirty} />
      </form>
    </>
  );
}
