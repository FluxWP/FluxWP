// Toast, confirm dialog and prompt sheet: the RendererUI ports. One store, one host at the root.
// (RN's Alert has no buttons on web, so the confirm is our own modal on every platform.)
import { useMemo, useState } from 'react';
import { FlatList, Pressable, TextInput, View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import type { FormField } from '@fluxwp/manifest';
import type { ConfirmRequest } from '@fluxwp/runtime';
import { i18n } from '@/i18n';
import { Icon } from './Icon';
import { Button, Field, Text } from './primitives';
import { Select } from './Select';
import { Sheet } from './Sheet';

interface Overlay {
  toast: { id: number; text: string; tone: 'ok' | 'error' } | null;
  confirm: (ConfirmRequest & { resolve: (ok: boolean) => void }) | null;
  prompt: { title: string; fields: FormField[]; resolve: (v: Record<string, unknown> | null) => void } | null;
  menu: { title: string; items: MenuItem[]; resolve: (id: string | null) => void } | null;
  pick: { title: string; options: PickOption[]; resolve: (index: number | null) => void } | null;
}

/** An option of a site dropdown opened as the app's own list (flx-app embed-native `select`). */
export interface PickOption {
  label: string;
  hint?: string;
  group?: string;
  selected?: boolean;
  disabled?: boolean;
}

export interface MenuItem {
  id: string;
  label: string;
  icon?: string;
  danger?: boolean;
}

const useOverlay = create<Overlay>(() => ({ toast: null, confirm: null, prompt: null, menu: null, pick: null }));
let seq = 0;

export const overlays = {
  toast(text: string, tone: 'ok' | 'error' = 'ok') {
    const id = ++seq;
    useOverlay.setState({ toast: { id, text, tone } });
    setTimeout(() => useOverlay.getState().toast?.id === id && useOverlay.setState({ toast: null }), 2800);
  },
  confirm: (req: ConfirmRequest) => new Promise<boolean>((resolve) => useOverlay.setState({ confirm: { ...req, resolve } })),
  prompt: (req: { title: string; fields: FormField[] }) => new Promise<Record<string, unknown> | null>((resolve) => useOverlay.setState({ prompt: { ...req, resolve } })),
  /** Action sheet; resolves with the chosen item id or null. */
  menu: (title: string, items: MenuItem[]) => new Promise<string | null>((resolve) => useOverlay.setState({ menu: { title, items, resolve } })),
  /** Searchable option list (native sheet); resolves with the chosen option's index or null. */
  pick: (title: string, options: PickOption[]) => new Promise<number | null>((resolve) => useOverlay.setState({ pick: { title, options, resolve } })),
};

export function OverlayHost() {
  const { toast, confirm, prompt, menu, pick } = useOverlay();
  const insets = useSafeAreaInsets();
  const close = (ok: boolean) => {
    confirm?.resolve(ok);
    useOverlay.setState({ confirm: null });
  };
  return (
    <>
      {toast ? (
        <View pointerEvents="none" style={[styles.toastWrap, { bottom: insets.bottom + 88 }]} accessibilityLiveRegion="polite">
          <View style={[styles.toast, toast.tone === 'error' && styles.toastError]}>
            <Text style={styles.toastText}>{toast.text}</Text>
          </View>
        </View>
      ) : null}
      <Sheet visible={!!confirm} title={confirm?.title} onDismiss={() => close(false)}>
        {confirm?.body ? <Text tone="muted">{confirm.body}</Text> : null}
        <View style={[styles.row, styles.actions]}>
          <Button kind="ghost" label={i18n.t('common.cancel')} onPress={() => close(false)} />
          <Button kind={confirm?.tone === 'danger' ? 'danger' : 'primary'} label={confirm?.ok ?? i18n.t('action.confirm')} onPress={() => close(true)} />
        </View>
      </Sheet>
      {prompt ? <PromptSheet key={prompt.title} {...prompt} /> : null}
      {menu ? <MenuSheet {...menu} /> : null}
      {pick ? <PickSheet {...pick} /> : null}
    </>
  );
}

function MenuSheet({ title, items, resolve }: NonNullable<Overlay['menu']>) {
  const { theme } = useUnistyles();
  const done = (id: string | null) => {
    resolve(id);
    useOverlay.setState({ menu: null });
  };
  return (
    <Sheet visible title={title} onDismiss={() => done(null)}>
      <View>
        {items.map((it) => (
          <Pressable key={it.id} accessibilityRole="button" onPress={() => done(it.id)} style={({ pressed }) => [styles.menuItem, pressed && styles.menuPressed]}>
            <Icon name={it.icon} size={20} color={it.danger ? theme.colors.danger : theme.colors.text} />
            <Text tone={it.danger ? 'danger' : undefined}>{it.label}</Text>
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}

/** Long lists get a search box; groups show as small headers, the current option has a tick. */
function PickSheet({ title, options, resolve }: NonNullable<Overlay['pick']>) {
  const { theme } = useUnistyles();
  const [q, setQ] = useState('');
  const done = (i: number | null) => {
    resolve(i);
    useOverlay.setState({ pick: null });
  };
  const rows = useMemo(() => {
    const needle = q.trim().toLocaleLowerCase();
    const out: ({ kind: 'group'; label: string } | { kind: 'opt'; i: number; o: PickOption })[] = [];
    let group = '';
    options.forEach((o, i) => {
      if (needle && !(o.label + ' ' + (o.hint ?? '')).toLocaleLowerCase().includes(needle)) return;
      if (o.group && o.group !== group) out.push({ kind: 'group', label: o.group });
      group = o.group ?? '';
      out.push({ kind: 'opt', i, o });
    });
    return out;
  }, [options, q]);
  const tall = options.length > 8;
  return (
    <Sheet visible title={title} onDismiss={() => done(null)} snapPoints={tall ? [{ fraction: 0.6 }, { fraction: 0.95 }] : undefined}>
      {tall ? (
        <View style={[styles.search, { backgroundColor: theme.colors.surface2 }]}>
          <Icon name="search" size={18} color={theme.colors.textMuted} />
          <TextInput value={q} onChangeText={setQ} placeholder={i18n.t('mobile.web.search')} placeholderTextColor={theme.colors.textMuted} autoCorrect={false} autoCapitalize="none" clearButtonMode="while-editing" style={[styles.searchInput, { color: theme.colors.text }]} accessibilityLabel={i18n.t('mobile.web.search')} />
        </View>
      ) : null}
      <FlatList
        data={rows}
        keyboardShouldPersistTaps="handled"
        scrollEnabled={tall}
        keyExtractor={(r, n) => (r.kind === 'group' ? 'g' + n : 'o' + r.i)}
        ListEmptyComponent={<Text tone="muted" style={styles.pickEmpty}>{i18n.t('mobile.web.noOptions')}</Text>}
        renderItem={({ item: r }) =>
          r.kind === 'group' ? (
            <Text variant="small" tone="muted" style={styles.pickGroup}>{r.label}</Text>
          ) : (
            <Pressable accessibilityRole="button" accessibilityState={{ selected: !!r.o.selected, disabled: !!r.o.disabled }} disabled={r.o.disabled} onPress={() => done(r.i)} style={({ pressed }) => [styles.pickRow, pressed && styles.menuPressed, r.o.disabled && styles.pickOff]}>
              <View style={styles.flex}>
                <Text numberOfLines={2} style={r.o.selected ? styles.pickOn : undefined}>{r.o.label}</Text>
                {r.o.hint ? <Text variant="small" tone="muted" numberOfLines={1}>{r.o.hint}</Text> : null}
              </View>
              {r.o.selected ? <Icon name="check" size={18} color={theme.colors.primary} /> : null}
            </Pressable>
          )
        }
      />
    </Sheet>
  );
}

function PromptSheet({ title, fields, resolve }: NonNullable<Overlay['prompt']>) {
  const [values, setValues] = useState<Record<string, unknown>>(() => Object.fromEntries(fields.map((f) => [f.name, f.default ?? ''])));
  const done = (v: Record<string, unknown> | null) => {
    resolve(v);
    useOverlay.setState({ prompt: null });
  };
  const missing = fields.some((f) => f.required && !values[f.name]);
  return (
    <Sheet visible title={title} onDismiss={() => done(null)}>
      <View style={{ gap: 12 }}>
        {fields.map((f) =>
          (f.type === 'segmented' || f.type === 'radio' || f.type === 'select') && Array.isArray(f.options) ? (
            <Select key={f.name} label={f.label} options={f.options} value={String(values[f.name] ?? '')} onChange={(v) => setValues((s) => ({ ...s, [f.name]: v }))} />
          ) : (
            <Field key={f.name} label={f.label} value={String(values[f.name] ?? '')} multiline={f.type === 'textarea'} onChangeText={(v) => setValues((s) => ({ ...s, [f.name]: v }))} />
          ),
        )}
        <Button label={i18n.t('action.confirm')} disabled={missing} onPress={() => done(values)} full />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create((theme) => ({
  toastWrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  toast: { backgroundColor: theme.mode === 'dark' ? '#E8EBF0' : '#14171C', borderRadius: theme.radius.lg, paddingHorizontal: 16, paddingVertical: 12, maxWidth: 480 },
  toastError: { backgroundColor: theme.colors.danger },
  toastText: { color: theme.mode === 'dark' ? '#14171C' : '#FFFFFF', fontWeight: '600' },
  row: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  actions: { paddingTop: 8 },
  gap: { gap: 6 },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 48, paddingHorizontal: 4, borderRadius: theme.radius.md },
  menuPressed: { opacity: 0.6 },
  flex: { flex: 1 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40, borderRadius: theme.radius.md, paddingHorizontal: 12, marginBottom: 6 },
  searchInput: { flex: 1, fontSize: 16, paddingVertical: 8 },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingHorizontal: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.colors.border },
  pickOn: { fontWeight: '700' },
  pickOff: { opacity: 0.45 },
  pickGroup: { paddingTop: 14, paddingBottom: 4, paddingHorizontal: 4, textTransform: 'uppercase', letterSpacing: 0.4 },
  pickEmpty: { paddingVertical: 16, textAlign: 'center' },
}));
