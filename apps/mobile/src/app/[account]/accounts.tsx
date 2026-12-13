// Accounts: switch, add, sign in again. Edit mode: clear an account's cache, remove it (revokes the token, ends the web session, deletes the
// account's cache store).
import { useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { useStore } from 'zustand';
import { accountsStore, dropClient, loadTokens, revokeToken, type Account } from '@fluxwp/core';
import { dropAccountCache, queryClientFor, signOutRemote } from '@fluxwp/runtime';
import { gate } from '@/brand';
import { accountCacheSize, clearAccountCacheStore, deleteAccountStore } from '@/platform/storage';
import { switchTo } from '@/shell/AccountSwitcher';
import { overlays } from '@/ui/overlays';
import { SimpleHeader } from '@/shell/SimpleHeader';
import { Icon } from '@/ui/Icon';
import { Avatar, Button, Card, Text } from '@/ui/primitives';

async function removeAccount(a: Account) {
  const deviceDeleted = await signOutRemote(a);
  // Signing out the web view may have rotated an expiring token.
  const tokens = await loadTokens(a.id);
  if (!deviceDeleted && tokens?.refresh && (a.authKind === 'oauth' || a.authKind === 'otp')) await revokeToken(a.siteUrl, tokens.refresh);
  await accountsStore.getState().remove(a.id);
  dropClient(a.id);
  dropAccountCache(a.id);
  deleteAccountStore(a.id);
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export default function Accounts() {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const [removing, setRemoving] = useState<string | null>(null);
  const { accounts, activeId } = useStore(accountsStore);
  const [editing, setEditing] = useState(false);
  const [, refresh] = useState(0);
  const clearCache = (a: Account) => {
    queryClientFor(a.id).clear();
    clearAccountCacheStore(a.id);
    refresh((n) => n + 1);
    overlays.toast(t('mobile.switcher.cacheCleared', { site: a.siteName }));
  };
  const remove = async (a: Account) => {
    if (removing || !(await overlays.confirm({ title: t('mobile.switcher.removeConfirm', { site: a.siteName }), ok: t('mobile.switcher.remove'), tone: 'danger' }))) return;
    setRemoving(a.id);
    try {
      await removeAccount(a);
      if (!accountsStore.getState().accounts.length) router.replace('/add-site');
      else if (a.id === activeId) router.replace('/');
    } catch {
      overlays.toast(t('errors.unknown'));
    } finally {
      setRemoving(null);
    }
  };

  const editAction = accounts.length ? (
    <Pressable
      testID="accounts-edit"
      accessibilityRole="button"
      disabled={!!removing}
      style={({ pressed }) => [styles.edit, pressed && styles.pressed]}
      onPress={() => setEditing((e) => !e)}
    >
      <Text tone="primary" style={styles.action}>{editing ? t('mobile.switcher.done') : t('mobile.switcher.edit')}</Text>
    </Pressable>
  ) : null;

  return (
    <>
      <SimpleHeader titleKey="mobile.switcher.title" right={editAction} />
      <ScrollView contentContainerStyle={[styles.wrap, { paddingBottom: insets.bottom + 24 }]}>
        {accounts.map((a) => {
          const current = a.id === activeId;
          const canSwitch = !editing && !current && !a.needsLogin;
          const relogin = () => router.push({ pathname: '/add-site', params: { url: a.siteUrl } });
          return (
            <Card key={a.id} style={styles.card}>
              <Pressable
                accessibilityRole={canSwitch ? 'button' : 'text'}
                accessibilityState={{ selected: current }}
                disabled={!canSwitch}
                onPress={() => switchTo(a)}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              >
                <Avatar image={a.siteIcon || undefined} text={a.siteName} size={44} square />
                <View style={styles.identity}>
                  <Text variant="heading">{a.siteName}</Text>
                  <Text variant="small" tone="muted">{a.userName} · {a.siteUrl.replace(/^https?:\/\//, '')}</Text>
                </View>
                {current ? <Icon name="check" size={22} color={theme.colors.primary} /> : canSwitch ? <Icon name="chevron" size={18} color={theme.colors.textMuted} /> : null}
              </Pressable>
              {a.needsLogin ? (
                <View style={styles.notice}>
                  <Icon name="warning" size={17} color={theme.colors.warning} />
                  <Text style={styles.identity} variant="small" accessibilityRole="alert">{t('accounts.needsLogin')}</Text>
                </View>
              ) : null}
              {a.needsLogin || (editing && a.authKind !== 'demo') ? (
                <Button kind={a.needsLogin ? 'primary' : 'secondary'} label={t('accounts.relogin')} disabled={!!removing} onPress={relogin} full />
              ) : null}
              {editing ? (
                <View style={styles.tools}>
                  <View style={styles.meta}>
                    <Text variant="small" tone="muted">{t(`accounts.kind.${a.authKind === 'otp' ? 'oauth' : a.authKind === 'apppass' ? 'apikey' : a.authKind}`)}</Text>
                    <Text variant="small" tone="muted">{t('mobile.switcher.cache', { size: formatBytes(accountCacheSize(a.id)) })}</Text>
                  </View>
                  <Pressable accessibilityRole="button" disabled={!!removing} style={styles.tool} onPress={() => clearCache(a)}>
                    <Icon name="refresh" size={18} color={theme.colors.primary} />
                    <Text tone="primary" style={styles.identity}>{t('mobile.switcher.clearCache')}</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" disabled={!!removing} accessibilityState={{ busy: removing === a.id }} style={styles.tool} onPress={() => void remove(a)}>
                    <Icon name="trash" size={18} color={theme.colors.danger} />
                    <Text tone="danger" style={styles.identity}>{t('mobile.switcher.remove')}</Text>
                  </Pressable>
                </View>
              ) : null}
            </Card>
          );
        })}
        {!editing && !gate.locked ? <Button kind="secondary" icon="plus" label={t('mobile.switcher.add')} onPress={() => router.push('/add-site')} full /> : null}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  wrap: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: theme.space[4], paddingTop: theme.space[2], gap: theme.space[3] },
  edit: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'flex-end', paddingHorizontal: 4 },
  action: { fontWeight: '600' },
  pressed: { opacity: 0.55 },
  card: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  identity: { flex: 1, gap: 3 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tools: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border, paddingTop: 12 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6, marginBottom: 6 },
  tool: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46 },
}));
