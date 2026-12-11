import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type EmitterSubscription,
  type KeyboardEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useApp } from '../state/AppProvider';
import { radius, spacing } from '../theme/colors';
import { READABLE_WIDTH, useSidePadding } from '../theme/layout';
import { Icon } from './Icon';
import { Mascot, type Mood } from './Mascot';
import { T } from './ui';

export type DockTone = 'idle' | 'correct' | 'wrong' | 'unsure';
export type VerdictKind = 'correct' | 'wrong' | 'unsure';

interface KeyboardFrame {
  /** Whether the on-screen keyboard is currently visible. */
  visible: boolean;
  /** Top edge of the keyboard in window/screen coordinates, or null when hidden/unknown. */
  screenY: number | null;
  /** Event animation duration in ms (0 for post-animation / instant updates). */
  duration: number;
  /** True for `keyboardDid*` notifications (settle/correction pass, not a new animation). */
  settled: boolean;
}

type KeyboardListener = (frame: KeyboardFrame) => void;

const keyboardListeners = new Set<KeyboardListener>();
let keyboardSubs: EmitterSubscription[] = [];
let currentKeyboardFrame: KeyboardFrame = { visible: false, screenY: null, duration: 0, settled: true };

function readInitialKeyboardFrame(): KeyboardFrame {
  const visible = Keyboard.isVisible?.() ?? false;
  if (!visible) return { visible: false, screenY: null, duration: 0, settled: true };
  const metrics = Keyboard.metrics?.();
  const windowHeight = Dimensions.get('window').height;
  if (metrics && metrics.height > 0) {
    const screenY =
      metrics.screenY > 0 && metrics.screenY < windowHeight - 1
        ? metrics.screenY
        : Math.max(0, windowHeight - metrics.height);
    return { visible: true, screenY, duration: 0, settled: true };
  }
  return { visible: true, screenY: null, duration: 0, settled: true };
}

function frameFromKeyboardEvent(e: KeyboardEvent, hiding: boolean, settled: boolean): KeyboardFrame {
  const duration = settled
    ? 0
    : typeof e?.duration === 'number'
      ? e.duration
      : Platform.OS === 'ios'
        ? 250
        : 0;
  if (hiding) return { visible: false, screenY: null, duration, settled };
  const coords = e?.endCoordinates;
  if (!coords || coords.height <= 0) return { visible: false, screenY: null, duration, settled };
  if (Platform.OS === 'ios') {
    const windowHeight = Dimensions.get('window').height;
    // On iOS, keyboardWillChangeFrame / keyboardDidChangeFrame also fire when dismissing,
    // reporting the off-screen keyboard's height with screenY at or below windowHeight.
    if (coords.screenY >= windowHeight - 1) return { visible: false, screenY: null, duration, settled };
    const screenY = coords.screenY > 0 ? coords.screenY : Math.max(0, windowHeight - coords.height);
    return { visible: true, screenY, duration, settled };
  }
  return { visible: true, screenY: coords.screenY, duration, settled };
}

function notifyKeyboard(frame: KeyboardFrame): void {
  currentKeyboardFrame = frame;
  keyboardListeners.forEach((fn) => fn(frame));
}

function subscribeKeyboard(listener: KeyboardListener): () => void {
  if (keyboardListeners.size === 0) {
    currentKeyboardFrame = readInitialKeyboardFrame();
    if (Platform.OS === 'ios') {
      keyboardSubs = [
        Keyboard.addListener('keyboardWillShow', (e) => notifyKeyboard(frameFromKeyboardEvent(e, false, false))),
        Keyboard.addListener('keyboardWillChangeFrame', (e) => notifyKeyboard(frameFromKeyboardEvent(e, false, false))),
        Keyboard.addListener('keyboardWillHide', (e) => notifyKeyboard(frameFromKeyboardEvent(e, true, false))),
        Keyboard.addListener('keyboardDidShow', (e) => notifyKeyboard(frameFromKeyboardEvent(e, false, true))),
        Keyboard.addListener('keyboardDidChangeFrame', (e) => notifyKeyboard(frameFromKeyboardEvent(e, false, true))),
        Keyboard.addListener('keyboardDidHide', (e) => notifyKeyboard(frameFromKeyboardEvent(e, true, true))),
      ];
    } else {
      keyboardSubs = [
        Keyboard.addListener('keyboardDidShow', (e) => notifyKeyboard(frameFromKeyboardEvent(e, false, true))),
        Keyboard.addListener('keyboardDidHide', (e) => notifyKeyboard(frameFromKeyboardEvent(e, true, true))),
      ];
    }
  }
  keyboardListeners.add(listener);
  return () => {
    keyboardListeners.delete(listener);
    if (keyboardListeners.size === 0) {
      keyboardSubs.forEach((sub) => sub.remove());
      keyboardSubs = [];
    }
  };
}

function getLatestKeyboardFrame(): KeyboardFrame {
  return keyboardListeners.size > 0 ? currentKeyboardFrame : readInitialKeyboardFrame();
}

function subscribeKeyboardShown(onStoreChange: () => void): () => void {
  return subscribeKeyboard(() => onStoreChange());
}

function getKeyboardShownSnapshot(): boolean {
  return getLatestKeyboardFrame().visible;
}

/** Whether the on-screen keyboard is up (so the bottom safe-area padding can go). */
export function useKeyboardShown(): boolean {
  return useSyncExternalStore(subscribeKeyboardShown, getKeyboardShownSnapshot, () => false);
}

/**
 * Compute bottom padding needed to keep a container's bottom edge above the keyboard.
 * On iOS, both full-screen routes and page-sheet modals reach the bottom of the screen
 * (`windowHeight`), whereas Fabric's `measureInWindow` inside a modal sheet reports `y`
 * relative to the sheet (~54–62pt short). Computing directly in screen coordinates avoids
 * mixing sheet-local and screen coordinates while still supporting an explicit `bottomOffset`.
 * On Android (`softwareKeyboardLayoutMode: "resize"`), the OS shrinks the window itself, so
 * comparing the measured `containerBottom` against `keyboardScreenY` avoids double-padding.
 */
export function computeKeyboardOverlap({
  platform,
  windowHeight,
  keyboardScreenY,
  containerBottom,
  bottomOffset = 0,
}: {
  platform: string;
  windowHeight: number;
  keyboardScreenY: number | null;
  containerBottom?: number;
  bottomOffset?: number;
}): number {
  if (keyboardScreenY === null) return 0;
  if (platform === 'ios') {
    return Math.max(0, Math.ceil(windowHeight - keyboardScreenY - bottomOffset));
  }
  if (containerBottom === undefined) return 0;
  const clampedBottom = Math.min(containerBottom, windowHeight);
  return Math.max(0, Math.ceil(clampedBottom - keyboardScreenY));
}

/**
 * Container that keeps its bottom edge directly above the keyboard across full-screen routes,
 * headers, safe-area wrappers, and iOS modal sheets, without relying on `keyboardVerticalOffset`.
 */
export function KeyboardAvoidView({
  style,
  bottomOffset = 0,
  children,
}: {
  style?: StyleProp<ViewStyle>;
  /** Distance from this view's bottom edge to the bottom of the screen (e.g. a tab bar height). */
  bottomOffset?: number;
  children: ReactNode;
}) {
  const outerRef = useRef<View>(null);
  const [paddingAnim] = useState(() => new Animated.Value(0));
  const targetPaddingRef = useRef(0);
  const animRef = useRef<Animated.CompositeAnimation | null>(null);
  const latestFrameRef = useRef<KeyboardFrame | null>(null);
  const mountedRef = useRef(true);

  const applyPadding = useCallback(
    (next: number, duration: number) => {
      if (Math.abs(next - targetPaddingRef.current) < 0.5) return;
      targetPaddingRef.current = next;
      animRef.current?.stop();
      if (duration > 0) {
        const anim = Animated.timing(paddingAnim, {
          toValue: next,
          duration,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        });
        animRef.current = anim;
        anim.start(({ finished }) => {
          if (finished && animRef.current === anim) animRef.current = null;
        });
      } else {
        animRef.current = null;
        paddingAnim.setValue(next);
      }
    },
    [paddingAnim],
  );

  const measureAndApply = useCallback(
    (frame: KeyboardFrame, allowAnimate: boolean) => {
      const duration = allowAnimate ? frame.duration : 0;
      if (frame.screenY === null) {
        applyPadding(0, duration);
        return;
      }
      if (Platform.OS === 'ios') {
        const overlap = computeKeyboardOverlap({
          platform: 'ios',
          windowHeight: Dimensions.get('window').height,
          keyboardScreenY: frame.screenY,
          bottomOffset,
        });
        applyPadding(overlap, duration);
        return;
      }
      const node = outerRef.current;
      if (!node || typeof node.measureInWindow !== 'function') return;
      const targetScreenY = frame.screenY;
      node.measureInWindow((_x, y, _width, height) => {
        if (!mountedRef.current) return;
        if (latestFrameRef.current?.screenY !== targetScreenY) return;
        if (height <= 0) return;
        const overlap = computeKeyboardOverlap({
          platform: Platform.OS,
          windowHeight: Dimensions.get('window').height,
          keyboardScreenY: targetScreenY,
          containerBottom: y + height,
          bottomOffset,
        });
        applyPadding(overlap, duration);
      });
    },
    [applyPadding, bottomOffset],
  );

  useLayoutEffect(() => {
    mountedRef.current = true;
    const unsubscribe = subscribeKeyboard((frame) => {
      latestFrameRef.current = frame;
      measureAndApply(frame, !frame.settled);
    });
    const initial = getLatestKeyboardFrame();
    latestFrameRef.current = initial;
    measureAndApply(initial, false);

    const dimSub = Dimensions.addEventListener('change', () => {
      measureAndApply(latestFrameRef.current ?? getLatestKeyboardFrame(), false);
    });
    const rafId = requestAnimationFrame(() => {
      measureAndApply(latestFrameRef.current ?? getLatestKeyboardFrame(), false);
    });

    return () => {
      mountedRef.current = false;
      unsubscribe();
      dimSub.remove();
      cancelAnimationFrame(rafId);
      animRef.current?.stop();
    };
  }, [measureAndApply]);

  const handleLayout = useCallback(() => {
    measureAndApply(latestFrameRef.current ?? getLatestKeyboardFrame(), false);
  }, [measureAndApply]);

  return (
    <View ref={outerRef} style={style} onLayout={handleLayout}>
      <Animated.View style={{ flex: 1, minHeight: 0, paddingBottom: paddingAnim }}>{children}</Animated.View>
    </View>
  );
}

/**
 * Bottom tray that sits directly above the keyboard for quiz items (cloze & sentence writing).
 * Cloze keeps its input inside the tray; sentence writing keeps its input in the page content
 * above the tray and uses the tray for the Check button and verdict.
 */
export function QuizDock({
  tone = 'idle',
  keyboardShown,
  bottomInset = 0,
  children,
}: {
  tone?: DockTone;
  keyboardShown: boolean;
  bottomInset?: number;
  children: ReactNode;
}) {
  const { colors } = useApp();
  // The tray spans the screen; on a wide screen its contents line up with the page above.
  const side = useSidePadding(READABLE_WIDTH + 8, 16);
  const backgroundColor =
    tone === 'correct'
      ? colors.correctSoft
      : tone === 'wrong'
        ? colors.wrongSoft
        : tone === 'unsure'
          ? colors.noticeSoft
          : colors.bar;
  const mood: Mood = tone === 'correct' ? 'cheer' : tone === 'wrong' ? 'sad' : 'think';

  return (
    <View
      style={[
        quizDockStyles.dock,
        {
          backgroundColor,
          borderColor: tone === 'idle' ? colors.border : 'transparent',
          paddingHorizontal: side,
          paddingBottom: keyboardShown ? spacing.md : spacing.lg + bottomInset,
        },
      ]}
    >
      <View style={[quizDockStyles.perch, { right: side + 6 }]} pointerEvents="none">
        <Mascot size={56} mood={mood} />
      </View>
      {children}
    </View>
  );
}

/**
 * The verdict at the top of the tray: 3D icon badge, 正解！ / Not quite / Not sure,
 * an optional right-side pill action (Undo / Try again), and details. Pops in with a spring.
 */
export function QuizVerdict({
  kind,
  action,
  children,
}: {
  kind: VerdictKind;
  action?: {
    label: string;
    accessibilityHint?: string;
    onPress: () => void;
  };
  children?: ReactNode;
}) {
  const { colors } = useApp();
  const enter = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    Animated.spring(enter, { toValue: 1, friction: 6, tension: 90, useNativeDriver: true }).start();
  }, [enter]);

  const ink = kind === 'correct' ? colors.correctText : kind === 'wrong' ? colors.wrongText : colors.notice;
  const badgeBg = kind === 'correct' ? colors.correct : kind === 'wrong' ? colors.wrong : colors.gold;
  const badgeShadow = kind === 'correct' ? colors.correctShadow : kind === 'wrong' ? colors.wrongShadow : colors.goldShadow;
  const iconName = kind === 'correct' ? 'check' : kind === 'wrong' ? 'close' : 'info';
  const iconSize = kind === 'correct' ? 20 : 18;
  const title = kind === 'correct' ? '正解！' : kind === 'wrong' ? 'Not quite' : 'Not sure';
  const a11yLabel = kind === 'correct' ? 'Nice! 正解' : title;

  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      style={{
        gap: 6,
        opacity: enter,
        transform: [
          { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
          { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }) },
        ],
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }} accessible accessibilityLabel={a11yLabel}>
          <View style={quizDockStyles.badge}>
            <View style={[quizDockStyles.resultIcon, { top: 3, position: 'absolute', backgroundColor: badgeShadow }]} />
            <View style={[quizDockStyles.resultIcon, { backgroundColor: badgeBg }]}>
              <Icon name={iconName} size={iconSize} color="#FFFFFF" strokeWidth={kind === 'unsure' ? 2.6 : 3.2} />
            </View>
          </View>
          <T variant="title" color={ink} style={{ fontSize: 24, lineHeight: 30 }}>
            {title}
          </T>
          {kind === 'correct' && (
            <T variant="body" color={ink} style={{ fontSize: 15 }}>
              Nice!
            </T>
          )}
        </View>
        {action && (
          <Pressable
            onPress={action.onPress}
            accessibilityRole="button"
            accessibilityLabel={action.label}
            accessibilityHint={action.accessibilityHint}
            hitSlop={10}
            style={({ pressed }) => [quizDockStyles.undo, { borderColor: `${badgeBg}66`, opacity: pressed ? 0.6 : 1 }]}
          >
            <Icon name="undo" size={15} color={ink} strokeWidth={2.6} />
            <T variant="small" color={ink} style={{ fontSize: 14, fontWeight: '700' }} jp={false}>
              {action.label}
            </T>
          </Pressable>
        )}
      </View>
      {children}
    </Animated.View>
  );
}

export const quizDockStyles = StyleSheet.create({
  // Bottom padding leaves room for the frog perched on the tray.
  scroll: { paddingHorizontal: 20, paddingTop: spacing.lg, paddingBottom: 56, gap: 22, flexGrow: 1 },
  dock: {
    flexShrink: 0,
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 12,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderBottomWidth: 0,
  },
  perch: { position: 'absolute', right: 22, top: -46 },
  composer: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: { flex: 1, minWidth: 0, width: 0, minHeight: 56, borderWidth: 2, borderRadius: radius.md, paddingHorizontal: spacing.lg, fontSize: 22 },
  action: { minWidth: 118 },
  undo: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 2 },
  badge: { width: 34, height: 37 },
  resultIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
