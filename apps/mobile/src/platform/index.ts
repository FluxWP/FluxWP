// @fluxwp/core Platform for React Native: SecureStore tokens, MMKV storage, AppState visibility,
// in-app auth session (ASWebAuthenticationSession / Custom Tabs) for OAuth and Application Passwords.
import { AppState, Platform as RN } from 'react-native';
import { focusManager } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import Constants from 'expo-constants';
import { setPlatform, type Platform, type Visibility } from '@fluxwp/core';
import { brand } from '@/brand';
import { authRedirects } from './redirect';
import { secure } from './secure';
import { storage } from './storage';
import { usageHeaders } from '@/privacy';
import './crypto';

WebBrowser.maybeCompleteAuthSession();

export const APP_VERSION = Constants.expoConfig?.version ?? '0.0.0';
const OS = RN.OS === 'ios' ? 'ios' : RN.OS === 'android' ? 'android' : 'web';

/** App language sent as X-Flux-Locale so the site answers shell labels in it (set by i18n). */
let requestLocale = '';
export const setRequestLocale = (locale: string) => { requestLocale = locale; };

const redirects = authRedirects(() => {
  if (OS === 'ios') WebBrowser.dismissAuthSession();
});
export const completeAuthRedirect = redirects.complete;

async function prepareOAuthRedirect(path = 'oauth/callback') {
  return redirects.prepare(Linking.createURL(path, { scheme: brand.scheme }));
}

async function openExternal(url: string): Promise<void> {
  if (/action=flxapp_authorize|authorize-application\.php/.test(url) &&
      redirects.launch((uri) => WebBrowser.openAuthSessionAsync(url, uri, { preferEphemeralSession: /prompt=login/.test(url) }))) return;
  if (/^https?:/i.test(url)) await WebBrowser.openBrowserAsync(url);
  else await Linking.openURL(url);
}

const visibility: Visibility = {
  visible: () => AppState.currentState === 'active',
  subscribe: (fn) => {
    const sub = AppState.addEventListener('change', (s) => fn(s === 'active'));
    return () => sub.remove();
  },
};

export const mobilePlatform: Platform = {
  kind: 'mobile',
  fetch: (...a) => fetch(...a),
  secure,
  storage,
  openExternal,
  prepareOAuthRedirect,
  visibility,
  // flx-app maps ios/android to the mobile shell; the web preview asks for it by name.
  headers: () => ({ 'X-FluxWP-Platform': OS === 'web' ? 'mobile' : OS, ...(requestLocale ? { 'X-Flux-Locale': requestLocale } : null), ...usageHeaders() }),
  // Local notifications arrive with push (a6); until then nothing to show outside the app.
  notify: async () => undefined,
};

setPlatform(mobilePlatform);

// React Native has no window focus: back in the foreground counts as focus, so stale queries (site config,
// plugin manifests after a plugin update, lists) refresh when the user returns to the app.
if (OS !== 'web') focusManager.setEventListener((setFocused) => visibility.subscribe(setFocused));
