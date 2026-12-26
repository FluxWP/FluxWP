// The account screen as a card: while the side panel opens (drawerType "back"), the screen slides right,
// its corners round and a hairline edge appears, so the panel reads as sitting behind it. No shadow: the
// navigator clips it at the card's box, which left a grey patch with a straight edge in the rounded corners.
import type { ReactNode } from 'react';
import { Platform } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedStyle } from 'react-native-reanimated';
import { useDrawerProgress } from 'expo-router/drawer';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

// iPhone display corners are ~47-55 pt; Android devices vary, a Material "extra large" shape fits.
const RADIUS = Platform.OS === 'ios' ? 44 : 28;
const HAIRLINE = StyleSheet.hairlineWidth;

export function DrawerCard({ children }: { children: ReactNode }) {
  const { theme } = useUnistyles();
  const progress = useDrawerProgress();
  // A light shade on the part of the screen still visible beside the open panel.
  const dim = theme.mode === 'dark' ? 0.35 : 0.12;
  const card = useAnimatedStyle(() => {
    const r = interpolate(progress.value, [0, 0.12], [0, RADIUS], Extrapolation.CLAMP);
    return {
      borderRadius: r,
      borderWidth: progress.value > 0.01 ? HAIRLINE : 0,
    };
  });
  const shade = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0, dim], Extrapolation.CLAMP),
  }));
  return (
    <Animated.View style={[styles.card, card]}>
      {children}
      <Animated.View pointerEvents="none" style={[styles.shade, shade]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create((theme) => ({
  card: { flex: 1, overflow: 'hidden', backgroundColor: theme.colors.bg, borderColor: theme.mode === 'dark' ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.08)' },
  shade: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#000' },
}));
