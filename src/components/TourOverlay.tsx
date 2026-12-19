import * as Haptics from 'expo-haptics';
import { router, usePathname } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, BackHandler, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { getKv, setKv } from '../db/repo';
import { playSound } from '../sound/sounds';
import { useApp } from '../state/AppProvider';
import { spacing } from '../theme/colors';
import { dimPath, holeFor, moveFor, PAGE_PATH, placeCard, stopLabel, TOUR_STEPS } from '../tour/steps';
import { endTour, nextTourStep, previousTourStep, startTour, TOUR_PENDING, useTour } from '../tour/tour';
import { Confetti } from './Confetti';
import { Mascot } from './Mascot';
import { otherPopupOpen, setPopupOpen, useOtherPopupOpen } from './popupGate';
import { Button, T } from './ui';

/** A beat after the Line first shows, so the tour starts on a settled page. */
const START_DELAY_MS = 800;
/** How long a step waits for its target to measure itself before showing its card in the middle. */
const TARGET_WAIT_MS = 1200;

/**
 * The first-run tour, drawn over the whole app from the root layout. It starts on the Line the
 * first time someone gets there from setup, then walks them through the Line, Cards and You,
 * dimming everything but the thing each step is about. Tapping that thing also moves on.
 */
export function TourOverlay() {
  const db = useSQLiteContext();
  const pathname = usePathname();
  const { step, rects } = useTour();
  const otherOpen = useOtherPopupOpen('tour');
  const { colors, isDark } = useApp();
  const screen = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const current = step === null ? null : TOUR_STEPS[step];

  // Start once, on the Line, after setup asked for it and nothing else is popping up.
  const checked = useRef(false);
  useEffect(() => {
    if (step !== null || checked.current || pathname !== '/' || otherOpen) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      getKv(db, 'meta')
        .then((meta) => {
          checked.current = true;
          if (cancelled || meta[TOUR_PENDING] !== true || otherPopupOpen('tour')) return;
          startTour();
        })
        .catch(() => undefined);
    }, START_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [db, step, pathname, otherOpen]);

  // Other popups (goal met, day done, milestones) wait until the tour is over.
  const running = step !== null;
  useEffect(() => {
    if (!running) return;
    setPopupOpen('tour', true);
    return () => setPopupOpen('tour', false);
  }, [running]);

  // Open the page the step is on.
  useEffect(() => {
    if (!current) return;
    const move = moveFor(pathname, current.page);
    const path = PAGE_PATH[current.page];
    if (move === 'push') router.push(path);
    else if (move === 'tab') router.navigate(path);
    else if (move === 'dismiss') router.dismissTo(path);
  }, [current, pathname]);

  // Read each step's title out, and give its target a moment to measure before showing the card.
  const [waitedFor, setWaitedFor] = useState<number | null>(null);
  useEffect(() => {
    if (!current || step === null) return;
    AccessibilityInfo.announceForAccessibility(`${current.title}. ${current.body}`);
    const timer = setTimeout(() => setWaitedFor(step), TARGET_WAIT_MS);
    return () => clearTimeout(timer);
  }, [current, step]);

  // Each card hops in: a quick rise and bounce, or just appears when Reduce Motion is on.
  const pop = useState(() => new Animated.Value(1))[0];
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    if (!running) return;
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => {
        if (!cancelled) setReduceMotion(reduce);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [running]);

  const finish = () => quitTour(db);
  const next = () => {
    Haptics.selectionAsync().catch(() => undefined);
    if (!nextTourStep()) finish();
  };

  // Android's back button quits the tour (and only the tour: the page under it stays put).
  useEffect(() => {
    if (!running) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      quitTour(db);
      return true;
    });
    return () => sub.remove();
  }, [running, db]);

  const onPage = current ? moveFor(pathname, current.page) === 'none' : false;
  const rect = current?.target && onPage ? rects[current.target] : undefined;
  const hole = holeFor(rect, screen);
  // A target that hasn't measured yet: keep the screen dimmed and wait a moment before giving up on it.
  const showCard = !!current && onPage && (!current.target || hole !== null || waitedFor === step);
  const last = step === TOUR_STEPS.length - 1;

  useEffect(() => {
    if (!showCard) return;
    if (reduceMotion) {
      pop.setValue(1);
      return;
    }
    pop.setValue(0);
    const anim = Animated.spring(pop, { toValue: 1, friction: 6, tension: 90, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [showCard, step, reduceMotion, pop]);

  // The last card is the end of the line: a cheer and a burst of confetti.
  useEffect(() => {
    if (showCard && last) playSound('goal');
  }, [showCard, last]);

  if (!current || step === null) return null;

  const place = placeCard(showCard ? hole : null, screen, insets);
  const first = step === 0;
  const count = stopLabel(step);

  const cardPosition =
    place.kind === 'below'
      ? { top: place.top }
      : place.kind === 'above'
        ? { bottom: place.bottom }
        : { top: 0, bottom: 0, justifyContent: 'center' as const };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {/* Catches every tap outside the hole, so the page underneath stays still. */}
      <Pressable style={StyleSheet.absoluteFill} accessible={false} onPress={() => undefined} />
      <Svg width={screen.width} height={screen.height} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Path d={dimPath(screen, showCard ? hole : null)} fill={isDark ? 'rgba(0,0,0,0.66)' : 'rgba(16,19,31,0.58)'} fillRule="evenodd" />
      </Svg>
      {showCard && hole && (
        <Pressable
          onPress={next}
          accessibilityRole="button"
          accessibilityLabel={`${current.title}. Next`}
          style={[styles.hole, { left: hole.x, top: hole.y, width: hole.width, height: hole.height, borderColor: colors.accent }]}
        />
      )}
      {/* While a step is still waiting for its page or its target, there's no card yet, so keep a way out on screen. */}
      {!showCard && (
        <View style={[styles.floatingClose, { top: insets.top + spacing.sm }]} pointerEvents="box-none">
          <CloseButton onPress={finish} color={colors.text} background={colors.surface} />
        </View>
      )}
      {showCard && (
        <View style={[styles.cardWrap, cardPosition]} pointerEvents="box-none">
          <Animated.View
            accessibilityViewIsModal
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: isDark ? colors.border : 'transparent' },
              {
                opacity: pop.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1] }),
                transform: [
                  { translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) },
                  { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) },
                ],
              },
            ]}
          >
            <View style={styles.header}>
              <Mascot size={first || last ? 64 : 44} mood={current.mood} bounce={first || last} />
              <View style={styles.headerText}>
                {count && (
                  <T variant="small" color={colors.accentInk} jp={false} style={styles.count}>
                    {count.toUpperCase()}
                  </T>
                )}
                <T variant="heading">{current.title}</T>
              </View>
              <View style={styles.closeInCard}>
                <CloseButton onPress={finish} color={colors.textMuted} />
              </View>
            </View>
            <T variant="body" color={colors.textMuted}>
              {current.body}
            </T>
            <View style={styles.actions}>
              {!last && (
                <Pressable onPress={finish} accessibilityRole="button" accessibilityLabel="Skip the tour" hitSlop={8} style={styles.skip}>
                  <T variant="body" color={colors.textMuted} style={{ fontWeight: '700' }}>
                    Skip
                  </T>
                </Pressable>
              )}
              <View style={{ flex: 1 }} />
              {!first && !last && <Button label="Back" kind="secondary" small onPress={previousTourStep} sound={false} />}
              <Button label={first ? 'Show me' : last ? 'Let’s go' : 'Next'} small onPress={last ? finish : next} sound={false} haptic={false} />
            </View>
          </Animated.View>
        </View>
      )}
      {showCard && last && <Confetti />}
    </View>
  );
}

/**
 * Ends the tour from wherever it is and marks it seen, so it won't start again by itself
 * ("Take the tour again" still starts it). It leaves them on whatever page they're looking at.
 */
function quitTour(db: ReturnType<typeof useSQLiteContext>): void {
  endTour();
  setKv(db, 'meta', TOUR_PENDING, null).catch(() => undefined);
}

/** The X that quits the tour, on every card (and on its own while a card is on its way). */
function CloseButton({ onPress, color, background }: { onPress: () => void; color: string; background?: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Quit the tour"
      hitSlop={10}
      style={[styles.close, background ? { backgroundColor: background } : null]}
    >
      <Svg width={14} height={14} viewBox="0 0 14 14">
        <Path d="M2 2 L12 12 M12 2 L2 12" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
      </Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hole: { position: 'absolute', borderRadius: 18, borderWidth: 3 },
  cardWrap: { position: 'absolute', left: 0, right: 0, paddingHorizontal: spacing.lg, alignItems: 'center' },
  card: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 22,
    borderWidth: 1,
    padding: spacing.lg + 2,
    gap: spacing.sm,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  closeInCard: { alignSelf: 'flex-start', marginTop: -spacing.sm, marginRight: -spacing.sm },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  floatingClose: { position: 'absolute', right: spacing.lg },
  headerText: { flex: 1, gap: 2 },
  count: { fontWeight: '800', letterSpacing: 0.6, fontSize: 12 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm },
  skip: { minHeight: 44, justifyContent: 'center' },
});
