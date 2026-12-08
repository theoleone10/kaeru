import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Keyboard, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useApp } from '../state/AppProvider';
import { radius, spacing } from '../theme/colors';
import { Icon } from './Icon';
import { Mascot, type Mood } from './Mascot';
import { T } from './ui';

export type DockTone = 'idle' | 'correct' | 'wrong' | 'unsure';
export type VerdictKind = 'correct' | 'wrong' | 'unsure';

/** Whether the on-screen keyboard is up (so the bottom safe-area padding can go). */
export function useKeyboardShown(): boolean {
  const [shown, setShown] = useState(() => Keyboard.isVisible?.() ?? false);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setShown(true));
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setShown(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return shown;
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
          paddingBottom: keyboardShown ? spacing.md : spacing.lg + bottomInset,
        },
      ]}
    >
      <View style={quizDockStyles.perch} pointerEvents="none">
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
  undo: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 2 },
  badge: { width: 34, height: 37 },
  resultIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
