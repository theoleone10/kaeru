import * as Haptics from 'expo-haptics';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { ActivityIndicator, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { goColor, useGo } from '../daily/useGo';
import { useApp } from '../state/AppProvider';
import { useTourTarget } from '../tour/useTourTarget';
import { useWebNav } from '../web/nav';
import { Icon, type IconName } from './Icon';
import { T } from './ui';

const BAR_H = 62;
const GO = 84;
const GO_RISE = 34;
const RING = 6;
const SHADOW = '0px 2px 6px rgba(27,31,51,0.08), 0px 8px 24px rgba(27,31,51,0.10)';

/** Gap under the bar: just above the home indicator, or a little off the screen's edge. */
const barBottom = (inset: number) => (inset > 0 ? Math.max(12, inset - 6) : 16);

/** How much room a tab screen leaves at its bottom so its last row clears the floating bar and the raised Go button. */
export function useTabBarSpace(): number {
  const insets = useSafeAreaInsets();
  // In a wide browser window the menu bar is at the top, so the bottom only needs a margin.
  const webNav = useWebNav();
  if (webNav) return 24;
  return barBottom(insets.bottom) + BAR_H + 24;
}

/** Where the floating bar's top edge sits above the bottom of the screen (for cards that float just above it). */
export function useTabBarTop(): number {
  const insets = useSafeAreaInsets();
  const webNav = useWebNav();
  if (webNav) return 0;
  return barBottom(insets.bottom) + BAR_H;
}

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Line', icon: 'grammar' },
  decks: { label: 'Cards', icon: 'cards' },
};

/**
 * The floating tab bar: Line on the left, Cards on the right, and Go raised in the middle.
 * Go always names the one next thing for the tab you're on, so it's one tap from anywhere.
 */
export function LineTabBar({ state, navigation }: BottomTabBarProps) {
  const { colors, isDark } = useApp();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const go = useGo();
  const goTarget = useTourTarget('go');
  const current = state.routes[state.index]?.name;
  const action = current === 'decks' ? go.cards : go.line;
  // Until today's state has loaded, Go doesn't know the next thing: it waits, faded, and does nothing.
  const ready = go.ready;
  const tone = goColor(colors, action.kind);
  const barWidth = Math.min(width - 32, 460);

  const onTab = (name: string, key: string, focused: boolean) => {
    const event = navigation.emit({ type: 'tabPress', target: key, canPreventDefault: true });
    if (!focused && !event.defaultPrevented) {
      Haptics.selectionAsync().catch(() => undefined);
      navigation.navigate(name);
    }
  };

  const tab = (name: string) => {
    const route = state.routes.find((r) => r.name === name);
    const meta = TABS[name];
    if (!route || !meta) return <View style={styles.tab} />;
    const focused = current === name;
    const color = focused ? colors.text : colors.textFaint;
    return (
      <Pressable
        onPress={() => onTab(name, route.key, focused)}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={meta.label}
        style={({ pressed }) => [styles.tab, { opacity: pressed ? 0.6 : 1 }]}
      >
        <Icon name={meta.icon} size={24} color={color} filled={focused} cutout={colors.surface} />
        <T variant="small" color={color} jp={false} maxScale={1.2} style={{ fontSize: 12, lineHeight: 15, fontWeight: focused ? '800' : '600' }}>
          {meta.label}
        </T>
      </Pressable>
    );
  };

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: barBottom(insets.bottom) }]}>
      <View style={[styles.bar, { width: barWidth, backgroundColor: colors.surface, boxShadow: isDark ? undefined : SHADOW, borderColor: isDark ? colors.border : 'transparent' }]} accessibilityRole="tablist">
        {tab('index')}
        <View style={styles.goSlot} />
        {tab('decks')}
      </View>
      <Pressable
        {...goTarget}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
          go.run(action);
        }}
        disabled={!ready}
        accessibilityRole="button"
        accessibilityLabel={ready ? `Go: ${action.label}` : 'Go: loading'}
        accessibilityState={{ disabled: !ready, busy: !ready }}
        hitSlop={4}
        style={({ pressed }) => [
          styles.go,
          { backgroundColor: ready ? tone.face : colors.textFaint, borderColor: colors.background, transform: [{ scale: pressed ? 0.95 : 1 }] },
        ]}
      >
        {!ready ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          /* Two lines when the words need them ("New / lesson"), so they stay full size; shrinks only past that. */
          <T variant="small" color={tone.text} jp={false} maxScale={1.15} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7} style={[action.detail ? styles.goVerb : styles.goAlone, styles.goText]}>
            {action.verb}
          </T>
        )}
        {ready && action.detail ? (
          <T variant="body" color={tone.text} maxScale={1.15} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.goDetail, styles.goText]}>
            {action.detail}
          </T>
        ) : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  bar: { height: BAR_H, borderRadius: BAR_H / 2, borderWidth: 1, flexDirection: 'row', alignItems: 'center' },
  tab: { flex: 1, height: BAR_H, alignItems: 'center', justifyContent: 'center', gap: 2 },
  goSlot: { width: GO + 8 },
  go: {
    position: 'absolute',
    bottom: BAR_H - GO + GO_RISE - RING,
    width: GO + RING * 2,
    height: GO + RING * 2,
    borderRadius: (GO + RING * 2) / 2,
    borderWidth: RING,
    alignItems: 'center',
    justifyContent: 'center',
    // Leaves about 76pt for the words: room for "lesson" or "Review" at the largest text size.
    paddingHorizontal: 4,
  },
  goText: { textAlign: 'center', maxWidth: GO - 8 },
  goVerb: { fontSize: 13, lineHeight: 16, fontWeight: '800', opacity: 0.92 },
  goAlone: { fontSize: 17, lineHeight: 20, fontWeight: '800' },
  goDetail: { fontSize: 16, lineHeight: 21, fontWeight: '800' },
});
