// Webview fallback (plan §9): one-time SSO address from flx-app, "FLXApp/" user agent (flx-app hides
// the admin bar, side menu and footer), navigation capture and the bridge whitelist from the runtime.
// 1.0.4: the page ends above the tab bar (not under it): the site's fixed and sticky bottom parts (save
// bars, the AI button, bottom sheets) then sit right above the tab bar instead of behind it.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Platform, View } from 'react-native';
import { WebView, type WebViewMessageEvent, type WebViewNavigation } from 'react-native-webview';
import { useNavigation } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { DEMO_SITE, WebSessionManager, classifyNavigation, dialogAnswer, embedUserAgent, parseBridgeMessage, useAccount, useApi, useBootstrap, useConfig, useMe, useRenderer, useResolveEnv, useShellModel } from '@fluxwp/runtime';
import { GlassButton } from '@/ui/Glass';
import { brand } from '@/brand';
import { APP_VERSION } from '@/platform';
import { EmptyState, Skeleton, Text } from '@/ui/primitives';
import { demoAdminHtml } from './demo-admin';
import { nativeDialog } from './nativeDialog';
import { ChromeFrame, TABBAR_HEIGHT, useChrome } from '@/shell/chrome';

export function WebScreen({ path, title, note }: { path: string; title?: string; note?: string }) {
  const chrome = useChrome();
  const tabs = useShellModel().tabs.length > 0;
  /** Bottom edge of the page: above the overlaid tab bar (iOS), or the home indicator when there are no tabs. */
  const bottom = chrome.bottom ? chrome.bottom + (tabs ? TABBAR_HEIGHT : 0) : 0;
  const { t } = useTranslation();
  const { theme, rt } = useUnistyles();
  const account = useAccount();
  const api = useApi();
  const me = useMe().data;
  const config = useConfig();
  const loginUrl = useBootstrap().data?.auth.login_url ?? null;
  const env = useResolveEnv();
  const renderer = useRenderer();
  const nav = useNavigation();
  const ref = useRef<ComponentRef<typeof WebView>>(null);
  const [src, setSrc] = useState<{ url: string } | { html: string } | null>(null);
  const [failed, setFailed] = useState(false);
  /** Shown under the error so a screenshot tells what broke (API error or WebKit/Chromium code). */
  const [reason, setReason] = useState('');
  const [pageTitle, setPageTitle] = useState(title ?? '');
  const retried = useRef(false);
  const demo = account.siteUrl === DEMO_SITE;
  /** The page's own background, so the areas around it (top bar, behind the tab bar) continue the same surface. */
  const [pageBg, setPageBg] = useState<string | null>(null);
  const session = useMemo(() => new WebSessionManager(account, api, (config.features?.web_session ?? true) && (me?.web_session ?? true)), [account, api, config.features?.web_session, me?.web_session]);
  const ua = embedUserAgent({ version: APP_VERSION, surface: 'mobile', brand: brand.slug, os: Platform.OS });

  const load = useCallback(async () => {
    setFailed(false);
    setReason('');
    try {
      if (demo) return setSrc({ html: demoAdminHtml(path, rt.themeName === 'dark') });
      setSrc({ url: (await session.open(path)).url });
    } catch (e) {
      setReason(e instanceof Error ? e.message : String(e));
      setFailed(true);
    }
  }, [demo, path, session, rt.themeName]);

  useEffect(() => void Promise.resolve().then(load), [load]);
  useLayoutEffect(() => {
    nav.setOptions({ title: pageTitle || title || '', headerRight: () => <GlassButton icon="refresh" label={t('mobile.web.reload')} onPress={() => ref.current?.reload()} /> });
  }, [nav, pageTitle, title, t]);

  const onRequest = (req: WebViewNavigation) => {
    if (demo) return true;
    const d = classifyNavigation(req.url, { siteUrl: account.siteUrl, env, allowHosts: config.webview?.allow_hosts, ssoUrl: 'url' in (src ?? {}) ? (src as { url: string }).url : null, loginUrl });
    switch (d.action) {
      case 'allow':
        return true;
      case 'native':
        renderer.nav.push(d.route);
        return false;
      case 'browser':
      case 'system':
        renderer.nav.openUrl(d.url);
        return false;
      case 'relogin':
        if (!retried.current) {
          retried.current = true;
          renderer.ui.toast(t('mobile.web.relogin'));
          void load();
        } else {
          setReason(t('mobile.web.sessionLost'));
          setFailed(true);
        }
        return false;
      case 'block':
        return false;
    }
  };

  if (failed) return <EmptyState icon="alert" title={t('mobile.web.error')} body={reason || undefined} action={{ label: t('mobile.web.reload'), onPress: () => (retried.current = false, void load()) }} />;
  if (!src) return <Skeleton variant="page" rows={4} />;
  return (
    <ChromeFrame style={[styles.screen, { backgroundColor: pageBg ?? theme.colors.bg }]} bottom={bottom}>
      {note || demo ? <Text variant="caption" style={styles.note}>{demo ? t('mobile.web.demo') : note}</Text> : null}
      <WebView
        ref={ref}
        automaticallyAdjustContentInsets={false}
        source={'html' in src ? { html: src.html, baseUrl: account.siteUrl } : { uri: src.url }}
        userAgent={ua}
        applicationNameForUserAgent={ua}
        sharedCookiesEnabled
        thirdPartyCookiesEnabled={false}
        cacheEnabled
        pullToRefreshEnabled
        allowsBackForwardNavigationGestures
        setSupportMultipleWindows={false}
        originWhitelist={['https://*', 'http://*', 'about:*']}
        onShouldStartLoadWithRequest={onRequest}
        injectedJavaScript={PAGE_BG}
        onMessage={(e: WebViewMessageEvent) => {
          const bg = pageBackground(e.nativeEvent.data);
          if (bg) return setPageBg(bg);
          const m = parseBridgeMessage(e.nativeEvent.data);
          if (m?.type === 'title') setPageTitle(m.title);
          else if (m?.type === 'toast') renderer.ui.toast(m.text, m.tone);
          else if (m?.type === 'dialog') void nativeDialog(m).then((a) => ref.current?.postMessage(dialogAnswer(m.id, a)));
          else if (m?.type === 'close') renderer.nav.back();
        }}
        // A load we cancelled ourselves (native screen, browser, relogin) ends with "cancelled" /
        // "frame load interrupted": that is not a broken page.
        onError={(e) => {
          const { code, description } = e.nativeEvent;
          if (isCancelledLoad(code, description)) return;
          setReason(`${description || t('mobile.web.error')} (${code})`);
          setFailed(true);
        }}
        onHttpError={(e) => {
          if (e.nativeEvent.statusCode < 500 || !e.nativeEvent.url.startsWith(account.siteUrl.replace(/\/$/, ''))) return;
          setReason(`HTTP ${e.nativeEvent.statusCode}`);
          setFailed(true);
        }}
        startInLoadingState
        renderLoading={() => <View style={styles.loading}><Skeleton variant="page" rows={4} /></View>}
        style={{ backgroundColor: pageBg ?? theme.colors.bg }}
      />
    </ChromeFrame>
  );
}

/** Sends the page's painted background as "flx-bg:r,g,b" (a canvas turns every CSS colour space into sRGB bytes). */
const PAGE_BG = `(function () {
  try {
    var c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    var els = [document.body, document.documentElement];
    for (var i = 0; i < els.length; i++) {
      c.clearRect(0, 0, 1, 1); c.fillStyle = 'rgba(0,0,0,0)'; c.fillStyle = getComputedStyle(els[i]).backgroundColor; c.fillRect(0, 0, 1, 1);
      var d = c.getImageData(0, 0, 1, 1).data;
      if (d[3] === 255) { window.ReactNativeWebView.postMessage('flx-bg:' + d[0] + ',' + d[1] + ',' + d[2]); break; }
    }
  } catch (e) {}
})(); true;`;

function pageBackground(data: string): string | null {
  const m = /^flx-bg:(\d{1,3}),(\d{1,3}),(\d{1,3})$/.exec(data);
  return m ? `rgb(${m[1]}, ${m[2]}, ${m[3]})` : null;
}

/** NSURLErrorCancelled (-999), WebKit "frame load interrupted" (102), Chromium ERR_ABORTED (-3). */
function isCancelledLoad(code: number, description = ''): boolean {
  return code === -999 || code === 102 || code === -3 || /cancel|interrupted|aborted/i.test(description);
}

const styles = StyleSheet.create((theme) => ({
  screen: { flex: 1, backgroundColor: theme.colors.bg },
  note: { textAlign: 'center', paddingVertical: 6, backgroundColor: theme.colors.surface2 },
  loading: { ...StyleSheet.absoluteFillObject, backgroundColor: theme.colors.bg },
}));
