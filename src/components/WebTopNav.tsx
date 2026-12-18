import type { NativeStackHeaderProps } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useAuth } from '../auth/AuthProvider';
import { goColor, useGo } from '../daily/useGo';
import { useApp } from '../state/AppProvider';
import { radius, spacing } from '../theme/colors';
import { WEB_NAV_HEIGHT } from '../web/nav';
import { Avatar } from './Avatar';
import { Flame } from './Flame';
import { Icon, type IconName } from './Icon';
import { Mascot } from './Mascot';
import { T } from './ui';

/** Widest the menu bar's contents grow; past this it sits in the middle like a website's. */
const NAV_MAX = 1180;

const TABS: { name: 'index' | 'decks'; label: string; icon: IconName }[] = [
  { name: 'index', label: 'Line', icon: 'grammar' },
  { name: 'decks', label: 'Cards', icon: 'cards' },
];

const PAGES: { href: '/progress' | '/timer'; label: string; icon: IconName }[] = [
  { href: '/progress', label: 'Progress', icon: 'chart' },
  { href: '/timer', label: 'Study time', icon: 'timer' },
];

/** A Pressable that knows when the mouse is over it, for a website's hover look. */
function Hover({ children, onPress, label, selected, role = 'link', style }: { children: (hovered: boolean) => ReactNode; onPress: () => void; label: string; selected?: boolean; role?: 'link' | 'tab' | 'button'; style?: object }) {
  const [hovered, setHovered] = useState(false);
  return (
    <Pressable
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={role === 'tab' ? { selected: !!selected } : undefined}
      style={({ pressed }) => [style, { opacity: pressed ? 0.7 : 1 }]}
    >
      {children(hovered)}
    </Pressable>
  );
}

type Place = 'index' | 'decks' | '/progress' | '/timer' | null;

/**
 * The browser's menu bar, in place of the apps' floating tab bar: Kaeru's name, the two main
 * pages and two more, then the streak, Go and You on the right. Only used in a wide browser
 * window (see useWebNav); the iPhone and iPad apps never show it. `current` is the page that's
 * open, and `openTab` goes to Line or Cards.
 */
function WebMenuBar({ current, openTab }: { current: Place; openTab: (name: 'index' | 'decks') => void }) {
  const { colors } = useApp();
  const go = useGo();
  const action = current === 'decks' ? go.cards : go.line;
  const tone = goColor(colors, action.kind);
  const { streak } = go.today;

  const link = (key: string, label: string, icon: IconName, active: boolean, onPress: () => void, role: 'link' | 'tab') => (
    <Hover key={key} onPress={onPress} label={label} selected={active} role={role}>
      {(hovered) => (
        <View style={[styles.link, { backgroundColor: active ? colors.accentSoft : hovered ? colors.surfaceAlt : 'transparent' }]}>
          <Icon name={icon} size={20} color={active ? colors.accentInk : colors.textMuted} filled={active} cutout={colors.accentSoft} />
          <T variant="body" color={active ? colors.accentInk : colors.text} jp={false} maxScale={1.2} style={{ fontSize: 15, lineHeight: 20, fontWeight: active ? '800' : '700' }}>
            {label}
          </T>
        </View>
      )}
    </Hover>
  );

  return (
    <View style={[styles.bar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
      <View style={styles.inner}>
        <Hover onPress={() => openTab('index')} label="Kaeru home" style={styles.brand}>
          {() => (
            <>
              <Mascot size={36} />
              <T variant="title" jp={false} style={{ fontSize: 21, lineHeight: 26, letterSpacing: 0.2 }}>
                Kaeru
              </T>
            </>
          )}
        </Hover>

        <View style={styles.links} accessibilityRole="tablist">
          {TABS.map((t) => link(t.name, t.label, t.icon, current === t.name, () => openTab(t.name), 'tab'))}
          {PAGES.map((p) => link(p.href, p.label, p.icon, current === p.href, () => (current === p.href ? undefined : router.push(p.href)), 'link'))}
        </View>

        <View style={{ flex: 1 }} />

        <View style={styles.right}>
          <Hover onPress={() => router.push('/progress')} label={`${streak.days} day streak. Open progress.`} role="button">
            {(hovered) => (
              <View style={[styles.streak, { backgroundColor: hovered ? colors.surfaceAlt : colors.background }]}>
                <Flame size={18} color={streak.goalMetToday ? colors.flame : colors.textFaint} core={streak.goalMetToday ? undefined : colors.surface} />
                <T variant="body" color={streak.goalMetToday ? colors.flameText : colors.textMuted} jp={false} style={{ fontWeight: '800', fontSize: 15, lineHeight: 20, fontVariant: ['tabular-nums'] }}>
                  {streak.days}
                </T>
              </View>
            )}
          </Hover>

          <Hover onPress={() => go.run(action)} label={go.ready ? `Go: ${action.label}` : 'Go: loading'} role="button">
            {(hovered) => (
              <View style={[styles.go, { backgroundColor: go.ready ? tone.face : colors.textFaint, opacity: hovered ? 0.9 : 1 }]}>
                {go.ready ? (
                  <>
                    <Icon name="play" size={14} color={tone.text} filled />
                    <T variant="body" color={tone.text} jp={false} numberOfLines={1} style={{ fontWeight: '800', fontSize: 15, lineHeight: 20 }}>
                      {action.verb}
                    </T>
                    {action.detail ? (
                      <T variant="body" color={tone.text} numberOfLines={1} style={{ fontWeight: '700', fontSize: 15, lineHeight: 20, opacity: 0.85, maxWidth: 180 }}>
                        {action.detail}
                      </T>
                    ) : null}
                  </>
                ) : (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                )}
              </View>
            )}
          </Hover>

          <Hover onPress={() => router.push('/profile')} label="You: your progress and settings" role="button">
            {(hovered) => (
              <View style={[styles.avatar, { borderColor: hovered ? colors.accent : colors.border }]}>
                <Avatar size={34} />
              </View>
            )}
          </Hover>
        </View>
      </View>
    </View>
  );
}

/** The menu bar as the Line and Cards tabs' tab bar. */
export function WebTopNav({ state, navigation }: BottomTabBarProps) {
  const current = state.routes[state.index]?.name;
  const openTab = (name: 'index' | 'decks') => {
    const route = state.routes.find((r) => r.name === name);
    if (!route) return;
    const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (current !== name && !event.defaultPrevented) navigation.navigate(name);
  };
  return <WebMenuBar current={current === 'decks' ? 'decks' : 'index'} openTab={openTab} />;
}

const PAGE_OF: Record<string, Place> = { progress: '/progress', 'timer/index': '/timer' };

/**
 * The menu bar as the header of every other page in a wide browser window, with Back and the
 * page's title under it, so the site keeps its menu wherever you go. Before setup is done (the
 * legal pages, opened from the landing page) it shows only Kaeru's name and Back.
 */
export function WebStackHeader({ route, options, back }: NativeStackHeaderProps) {
  const { colors } = useApp();
  const { onboarded } = useAuth();
  const title = typeof options.title === 'string' ? options.title : '';
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <View style={{ backgroundColor: colors.background }}>
      {onboarded ? (
        <WebMenuBar current={PAGE_OF[route.name] ?? null} openTab={(name) => router.dismissTo(name === 'decks' ? '/decks' : '/')} />
      ) : (
        <View style={[styles.bar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          <View style={styles.inner}>
            <View style={styles.brand}>
              <Mascot size={36} />
              <T variant="title" jp={false} style={{ fontSize: 21, lineHeight: 26 }}>
                Kaeru
              </T>
            </View>
          </View>
        </View>
      )}
      <View style={styles.subBar}>
        <View style={[styles.inner, { gap: spacing.md }]}>
          {back || !onboarded ? (
            <Hover onPress={goBack} label="Back" role="button">
              {(hovered) => (
                <View style={[styles.back, { backgroundColor: hovered ? colors.surfaceAlt : 'transparent' }]}>
                  <Icon name="chevronLeft" size={18} color={colors.accentInk} strokeWidth={2.6} />
                  <T variant="body" color={colors.accentInk} jp={false} style={{ fontWeight: '700', fontSize: 15 }}>
                    Back
                  </T>
                </View>
              )}
            </Hover>
          ) : null}
          {title ? (
            <T variant="title" numberOfLines={1} style={{ fontSize: 22, lineHeight: 28, flexShrink: 1 }}>
              {title}
            </T>
          ) : null}
          <View style={{ flex: 1 }} />
          {/* A page's own header buttons (Study's menu, a timer's edit button) stay on the right. */}
          {options.headerRight?.({ tintColor: colors.accentInk, canGoBack: !!back })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { height: WEB_NAV_HEIGHT, borderBottomWidth: 1, alignItems: 'center' },
  inner: { flex: 1, width: '100%', maxWidth: NAV_MAX, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.xl, gap: spacing.lg },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginRight: spacing.md },
  links: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  link: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, height: 40, paddingHorizontal: 14, borderRadius: radius.sm },
  right: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 12, borderRadius: 20 },
  go: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, height: 40, paddingHorizontal: 18, borderRadius: 20, maxWidth: 320 },
  subBar: { height: 56, alignItems: 'center', paddingHorizontal: 0 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 36, paddingHorizontal: 10, marginLeft: -10, borderRadius: radius.sm },
  avatar: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
