import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, View, type LayoutChangeEvent } from 'react-native';
import { playSound, type SoundName } from '../sound/sounds';
import { useApp } from '../state/AppProvider';
import { spacing } from '../theme/colors';
import { READABLE_WIDTH, useSidePadding } from '../theme/layout';
import { fitCelebration, ROOMY, type CelebrationSizes } from './celebrationFit';
import { Confetti } from './Confetti';
import { Mascot, type Mood } from './Mascot';
import { T } from './ui';

export interface Stat {
  label: string;
  value: string;
  tone?: 'accent' | 'blue' | 'green' | 'gold';
}

type Part = keyof CelebrationSizes;

/**
 * End-of-session screen: Kaeru the frog, a headline, big numbers side by side, then actions.
 *
 * It always fits the screen without scrolling (`fitCelebration`): on short screens the spacing
 * tightens and the hero shrinks, or is left out. Only when even that can't fit (very large
 * text) does the page scroll, as a last resort.
 */
export function Celebration({
  title,
  subtitle,
  stats = [],
  mood = 'cheer',
  confetti = false,
  sound = 'complete',
  hero,
  children,
}: {
  title: string;
  subtitle?: string;
  stats?: Stat[];
  mood?: Mood;
  confetti?: boolean;
  /** Jingle played with the confetti. */
  sound?: SoundName;
  /** Shown in place of the frog, e.g. the stamps a lesson earned. */
  hero?: ReactNode;
  children?: ReactNode;
}) {
  const side = useSidePadding(READABLE_WIDTH, spacing.xl);
  const { colors } = useApp();
  const tone = { accent: colors.accentInk, blue: colors.blueText, green: colors.correctText, gold: colors.notice };
  useEffect(() => {
    if (confetti) playSound(sound);
  }, [confetti, sound]);

  // Natural heights of each part, measured before any shrinking (transforms don't change layout).
  const [sizes, setSizes] = useState<Partial<CelebrationSizes>>({});
  const measure = (part: Part) => (e: LayoutChangeEvent) => {
    const h = Math.round(e.nativeEvent.layout.height);
    setSizes((cur) => (cur[part] === h ? cur : { ...cur, [part]: h }));
  };
  const hasStats = stats.length > 0;
  const hasActions = !!children;
  const measured =
    sizes.available !== undefined && sizes.hero !== undefined && sizes.text !== undefined && (!hasStats || sizes.stats !== undefined) && (!hasActions || sizes.actions !== undefined);
  const fit = measured
    ? fitCelebration({ available: sizes.available!, hero: sizes.hero!, text: sizes.text!, stats: hasStats ? sizes.stats! : 0, actions: hasActions ? sizes.actions! : 0 })
    : { ...ROOMY, heroScale: 1, overflow: false };
  const heroHeight = measured ? sizes.hero! * fit.heroScale : undefined;

  return (
    <View style={{ flex: 1 }} onLayout={measure('available')}>
      <ScrollView
        scrollEnabled={fit.overflow}
        bounces={false}
        showsVerticalScrollIndicator={fit.overflow}
        // Hidden for the first frame, until every part has been measured, so nothing jumps.
        style={{ flex: 1, opacity: measured ? 1 : 0 }}
        contentContainerStyle={{ flexGrow: 1, paddingVertical: fit.padding, paddingHorizontal: side, gap: fit.gap, justifyContent: 'center' }}
      >
        <View style={{ alignItems: 'center', gap: fit.heroScale > 0 ? fit.heroGap : 0 }}>
          <View
            style={{ height: heroHeight, alignSelf: 'stretch', alignItems: 'center', overflow: fit.heroScale > 0 ? 'visible' : 'hidden', opacity: fit.heroScale > 0 ? 1 : 0 }}
            accessibilityElementsHidden={fit.heroScale === 0}
            importantForAccessibility={fit.heroScale === 0 ? 'no-hide-descendants' : 'auto'}
          >
            <View onLayout={measure('hero')} style={{ alignItems: 'center', transform: [{ scale: fit.heroScale || 1 }], transformOrigin: ['50%', 0, 0] }}>
              {hero ?? <Mascot size={124} mood={mood} bounce />}
            </View>
          </View>
          <View onLayout={measure('text')} style={{ alignSelf: 'stretch', alignItems: 'center', gap: ROOMY.heroGap }}>
            <T variant="title" style={{ textAlign: 'center' }}>
              {title}
            </T>
            {subtitle ? (
              <T variant="muted" style={{ textAlign: 'center', fontSize: 16, lineHeight: 24 }}>
                {subtitle}
              </T>
            ) : null}
          </View>
        </View>
        {hasStats && (
          <View onLayout={measure('stats')} style={{ flexDirection: 'row', justifyContent: 'center', gap: 40, paddingVertical: spacing.xs }}>
            {stats.map((s) => (
              <View key={s.label} style={{ alignItems: 'center' }}>
                <T variant="title" color={s.tone ? tone[s.tone] : colors.text} style={{ fontSize: 28, lineHeight: 34 }} jp={false}>
                  {s.value}
                </T>
                <T variant="small">{s.label}</T>
              </View>
            ))}
          </View>
        )}
        {hasActions && (
          <View onLayout={measure('actions')} style={{ gap: spacing.md }}>
            {children}
          </View>
        )}
      </ScrollView>
      {confetti && <Confetti />}
    </View>
  );
}
