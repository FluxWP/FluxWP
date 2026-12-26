// Account scope: API client, per-account persisted cache (own MMKV instance), site theme, drawer.
import { useCallback, useEffect, useMemo } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Drawer } from 'expo-router/drawer';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { useStore } from 'zustand';
import { accountsStore } from '@fluxwp/core';
import { AccountScope, useAccount, useConfig, useDeviceRegistration, useRealtime, useRememberSiteMark, type AppInfo } from '@fluxwp/runtime';
import { brandLayer } from '@/brand';
import { APP_VERSION } from '@/platform';
import { accountStore } from '@/platform/storage';
import { usePushDevice } from '@/push';
import { useRenderer } from '@/render/renderer';
import { DrawerContent } from '@/shell/DrawerContent';
import { accountIdFromKey, accountKey } from '@/shell/routes';
import { SimpleHeader } from '@/shell/SimpleHeader';
import { SiteSync } from '@/shell/SiteSync';
import { applySiteTheme } from '@/theme/unistyles';
import { SessionExpiredNotice } from '@/shell/SessionExpiredNotice';

export default function AccountLayout() {
  const { account: key } = useLocalSearchParams<{ account: string }>();
  const id = accountIdFromKey(String(key ?? ''));
  const account = useStore(accountsStore, (s) => s.accounts.find((a) => a.id === id) ?? null);
  const activeId = useStore(accountsStore, (s) => s.activeId);
  const renderer = useRenderer(id);
  const app = useMemo<AppInfo>(() => ({ version: APP_VERSION, brand: brandLayer }), []);

  useEffect(() => {
    if (account && activeId !== account.id) void accountsStore.getState().setActive(account.id);
  }, [account, activeId]);

  if (!account) return <Redirect href="/" />;
  return (
    <AccountScope account={account} renderer={renderer} app={app} store={accountStore(account.id)}>
      <SiteTheme />
      <DeviceSync />
      <SiteSync />
      <View style={styles.frame}>
        <AccountDrawer />
        <SessionGate />
      </View>
    </AccountScope>
  );
}

/** Account whose site theme is on. While switching, the old account's screen can unmount after the new one is shown. */
let themed = '';

/** The account's site theme (config.theme) replaces the Unistyles themes while this account is in front. */
function SiteTheme() {
  const { id } = useAccount();
  const theme = useConfig().theme;
  useFocusEffect(useCallback(() => {
    themed = id;
    applySiteTheme(theme);
  }, [id, theme]));
  useEffect(() => () => {
    if (themed === id) applySiteTheme(undefined);
  }, [id]);
  return null;
}

function DeviceSync() {
  const info = usePushDevice();
  useDeviceRegistration(info);
  useRememberSiteMark();
  // Docker sites with Flux Realtime: one socket per open account; screens sync on its signals, polling slows down.
  useRealtime();
  return null;
}

/** Dead session: the sign-in button is on screen. The account stays; nothing has to be deleted. */
function SessionGate() {
  const account = useAccount();
  if (!account.needsLogin || account.authKind === 'demo') return null;
  return <SessionExpiredNotice key={account.id} siteName={account.siteName}
    onRelogin={() => router.push({ pathname: '/add-site', params: { url: account.siteUrl } })}
    onManage={() => router.push({ pathname: '/[account]/accounts', params: { account: accountKey(account.id) } })}/>;
}

/**
 * Side panel behind the screen (drawerType "back"): the screen slides right as a rounded card
 * (DrawerCard in the tabs layout) and follows the finger both ways; a tap on the card closes it.
 */
function AccountDrawer() {
  const { theme } = useUnistyles();
  const { width } = useWindowDimensions();
  const panel = Math.min(Math.round(width * 0.8), 360);
  // 1.0.4: the panel's colour fills the whole area behind the card, so around the card's rounded corners (top,
  // bottom) the white panel continues to the curve instead of ending in a straight edge with a grey gap.
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.sidebar }}>
      <Drawer
        drawerContent={(p) => <DrawerContent close={() => p.navigation.closeDrawer()} />}
        screenOptions={{
          headerShown: false,
          drawerType: 'back',
          swipeEdgeWidth: Math.round(width * 0.15),
          drawerStyle: { backgroundColor: theme.colors.sidebar, width: panel },
          overlayColor: 'transparent',
          sceneStyle: { backgroundColor: 'transparent' },
        }}
      >
        <Drawer.Screen name="(tabs)" />
        <Drawer.Screen name="accounts" options={{ swipeEnabled: false, sceneStyle: { backgroundColor: theme.colors.bg } }} />
        <Drawer.Screen name="settings" options={{ headerShown: true, header: () => <SimpleHeader titleKey="mobile.settings.title" />, swipeEnabled: false, sceneStyle: { backgroundColor: theme.colors.bg } }} />
      </Drawer>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  frame: { flex: 1, backgroundColor: theme.colors.sidebar },
}));
