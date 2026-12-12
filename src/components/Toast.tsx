import { useEffect, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../state/AppProvider';
import { spacing } from '../theme/colors';
import { Icon } from './Icon';
import { T } from './ui';

/*
 * A short note at the top of the screen that goes away by itself ("Added 食べる to My words").
 * Call `showToast` from anywhere; `ToastHost` (in the root layout) draws the newest one.
 */

export interface Toast {
  text: string;
  tone: 'good' | 'bad';
}

const SHOWN_MS = 2600;
const FADE_MS = 180;

let current: (Toast & { id: number; leaving: boolean }) | null = null;
let nextId = 1;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function showToast(t: Toast): void {
  const id = nextId++;
  current = { ...t, id, leaving: false };
  emit();
  AccessibilityInfo.announceForAccessibility(t.text);
  clearTimeout(timer);
  timer = setTimeout(() => hideToast(id), SHOWN_MS);
}

/** Fades the toast out, then drops it. */
function hideToast(id: number): void {
  if (current?.id !== id || current.leaving) return;
  current = { ...current, leaving: true };
  emit();
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (current?.id !== id) return;
    current = null;
    emit();
  }, FADE_MS);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const get = () => current;

export function ToastHost() {
  const shown = useSyncExternalStore(subscribe, get, get);
  const insets = useSafeAreaInsets();
  const { colors } = useApp();
  const [fade] = useState(() => new Animated.Value(0));
  const [rise] = useState(() => fade.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }));

  useEffect(() => {
    if (!shown) return;
    Animated.timing(fade, { toValue: shown.leaving ? 0 : 1, duration: FADE_MS, useNativeDriver: true }).start();
  }, [shown, fade]);

  if (!shown) return null;
  const good = shown.tone === 'good';
  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { paddingTop: insets.top + spacing.sm }]}>
      <Animated.View
        style={[
          styles.wrap,
          { opacity: fade, transform: [{ translateY: rise }] },
        ]}
      >
        <Pressable
          onPress={() => hideToast(shown.id)}
          accessibilityRole="alert"
          accessibilityHint="Dismisses this message"
          style={[styles.toast, { backgroundColor: colors.surface, borderColor: good ? colors.correct : colors.wrong }]}
        >
          <Icon name={good ? 'check' : 'info'} size={20} color={good ? colors.correct : colors.wrong} strokeWidth={2.6} />
          <T variant="body" color={good ? colors.correctText : colors.wrongText} style={{ flex: 1, fontSize: 15, lineHeight: 21, fontWeight: '700' }}>
            {shown.text}
          </T>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingHorizontal: spacing.lg },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    width: '100%',
    maxWidth: 520,
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 2,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
});
