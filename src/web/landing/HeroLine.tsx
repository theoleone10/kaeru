import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Text as SvgText } from 'react-native-svg';
import { Icon } from '../../components/Icon';
import { Mascot } from '../../components/Mascot';
import { T } from '../../components/ui';
import { curriculum } from '../../content/loader';
import { LEVELS } from '../../content/types';
import { useApp } from '../../state/AppProvider';
import { FONTS, radius, spacing } from '../../theme/colors';

/** The drawing's own size; it's scaled to whatever width it gets. */
const W = 560;
const H = 330;
/** Each level is a flat run (where its station sits) and then a 45° climb to the next. */
const RUN = 72;
const STEP_X = 112;
const STEP_Y = 58;
const X0 = 20;
const Y0 = 290;

const levelStart = (i: number) => ({ x: X0 + i * STEP_X, y: Y0 - i * STEP_Y });

/** The corners of the line, start to end, which the frog rides through. */
const VERTICES = LEVELS.flatMap((_, i) => {
  const s = levelStart(i);
  return [s, { x: s.x + RUN, y: s.y }];
});

/** How far along the line each corner is, from 0 to 1. */
const PROGRESS = (() => {
  const d = [0];
  for (let i = 1; i < VERTICES.length; i++) {
    const a = VERTICES[i - 1]!;
    const b = VERTICES[i]!;
    d.push(d[i - 1]! + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const total = d[d.length - 1]!;
  return d.map((v) => v / total);
})();

const FROG = 54;
const FIRST = curriculum[0];

/**
 * The hero's picture: Kaeru's five JLPT levels as one stepped metro line, with the frog riding it
 * from N5 to N1, and the app's "next stop" and "reviews" cards floating beside it. Decoration only:
 * hidden from screen readers.
 */
export function HeroLine({ compact }: { compact: boolean }) {
  const { colors, lines, isDark } = useApp();
  const [width, setWidth] = useState(0);
  const ride = useState(() => new Animated.Value(0))[0];
  const k = width / W;

  useEffect(() => {
    let loop: Animated.CompositeAnimation | undefined;
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (cancelled || reduce) return;
        loop = Animated.loop(
          Animated.sequence([
            Animated.delay(900),
            Animated.timing(ride, { toValue: 1, duration: 11000, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
            Animated.delay(1400),
            Animated.timing(ride, { toValue: 0, duration: 0, useNativeDriver: false }),
          ]),
        );
        loop.start();
      });
    return () => {
      cancelled = true;
      loop?.stop();
    };
  }, [ride]);

  const frogX = useMemo(() => ride.interpolate({ inputRange: PROGRESS, outputRange: VERTICES.map((v) => v.x * k - FROG / 2) }), [ride, k]);
  const frogY = useMemo(() => ride.interpolate({ inputRange: PROGRESS, outputRange: VERTICES.map((v) => v.y * k - FROG * 0.86) }), [ride, k]);

  const shadow = isDark ? undefined : '0px 14px 36px rgba(27,31,51,0.14)';
  const card = [styles.card, { backgroundColor: colors.surface, borderColor: isDark ? colors.border : 'transparent', boxShadow: shadow }];

  const nextStop = FIRST ? (
    <View style={[card, compact ? { width: '100%' } : { position: 'absolute', right: 0, bottom: -12, width: 230 }]}>
      <T variant="small" color={colors.accentInk} jp={false} style={{ fontWeight: '800', letterSpacing: 0.6, fontSize: 11 }}>
        NEXT STOP · N5
      </T>
      <T variant="title" style={{ fontSize: 26, lineHeight: 34 }} numberOfLines={1}>
        {FIRST.title}
      </T>
      <T variant="muted" numberOfLines={2} style={{ fontSize: 14, lineHeight: 19 }}>
        {FIRST.meaning}
      </T>
    </View>
  ) : null;

  const chips = (
    <View style={[{ gap: spacing.sm }, compact ? { flexDirection: 'row', width: '100%' } : { position: 'absolute', left: 0, top: 4 }]}>
      <View style={[card, styles.chip, compact ? { flex: 1, alignSelf: 'stretch' } : null]}>
        <View style={[styles.chipIcon, { backgroundColor: colors.reviewSoft }]}>
          <Icon name="review" size={18} color={colors.reviewInk} strokeWidth={2.4} />
        </View>
        <View>
          <T variant="body" jp={false} style={{ fontWeight: '800', fontSize: 15, lineHeight: 19 }}>
            6 reviews due
          </T>
          {!compact && (
            <T variant="small" jp={false} style={{ fontSize: 12, lineHeight: 16 }}>
              Right before you forget
            </T>
          )}
        </View>
      </View>
      <View style={[card, styles.chip, compact ? { flex: 1, alignSelf: 'stretch' } : null]}>
        <View style={[styles.chipIcon, { backgroundColor: colors.flameSoft }]}>
          <Icon name="flame" size={18} color={colors.flame} filled />
        </View>
        <T variant="body" jp={false} style={{ fontWeight: '800', fontSize: 15, lineHeight: 19 }}>
          12-day streak
        </T>
      </View>
    </View>
  );

  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ width: '100%', height: width ? H * k : undefined, aspectRatio: width ? undefined : W / H }}>
        {width > 0 && (
          <>
            <Svg width={width} height={H * k} viewBox={`0 0 ${W} ${H}`}>
              {LEVELS.map((l, i) => {
                const s = levelStart(i);
                return <Line key={`run-${l}`} x1={s.x} y1={s.y} x2={s.x + RUN} y2={s.y} stroke={lines[l]!.line} strokeWidth={11} strokeLinecap="round" />;
              })}
              {LEVELS.slice(1).map((l, j) => {
                const a = levelStart(j);
                const b = levelStart(j + 1);
                return <Line key={`climb-${l}`} x1={a.x + RUN} y1={a.y} x2={b.x} y2={b.y} stroke={lines[l]!.line} strokeWidth={11} strokeLinecap="round" />;
              })}
              {LEVELS.map((l, i) => {
                const s = levelStart(i);
                const cx = s.x + RUN / 2;
                const color = lines[l]!.line;
                return (
                  <Circle key={`st-${l}`} cx={cx} cy={s.y} r={10} fill={i === 0 ? color : colors.surface} stroke={i === 0 ? colors.surface : color} strokeWidth={i === 0 ? 3 : 5} />
                );
              })}
              {LEVELS.map((l, i) => {
                const s = levelStart(i);
                return (
                  <SvgText key={`lb-${l}`} x={s.x + RUN / 2} y={s.y + 34} fontSize={17} fontWeight="800" fontFamily={FONTS.extra} fill={lines[l]!.ink} textAnchor="middle">
                    {l}
                  </SvgText>
                );
              })}
            </Svg>
            <Animated.View style={{ position: 'absolute', left: 0, top: 0, transform: [{ translateX: frogX }, { translateY: frogY }] }}>
              <Mascot size={FROG} mood="cheer" />
            </Animated.View>
            {!compact && chips}
            {!compact && nextStop}
          </>
        )}
      </View>
      {compact && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.xl }}>
          {nextStop}
          {chips}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.md, borderWidth: 1, padding: spacing.lg, gap: 2 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 10, paddingHorizontal: 12, alignSelf: 'flex-start' },
  chipIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
