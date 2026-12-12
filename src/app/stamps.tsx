import { useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { LineStamp, Stamp, tiltFor } from '@/components/Stamp';
import { StampSheet } from '@/components/StampSheet';
import { T } from '@/components/ui';
import { curriculum } from '@/content/loader';
import { LEVELS, type JlptLevel } from '@/content/types';
import { stampBook, stampCode, type StampEntry } from '@/stamps/stamps';
import { useApp, useNow } from '@/state/AppProvider';
import { startOfLocalDay } from '@/stats/dates';
import { radius, spacing } from '@/theme/colors';
import { useSidePadding } from '@/theme/layout';

const STAMP = 92;

/** A ring that fills with the share of stops stamped. */
function Ring({ value, color, track, size = 56 }: { value: number; color: string; track: string; size?: number }) {
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={7} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={7} fill="none" strokeLinecap="round" strokeDasharray={`${c * value} ${c}`} />
      </Svg>
      <T variant="small" color={color} maxScale={1} jp={false} style={{ fontSize: 12, fontWeight: '800' }}>
        {`${Math.round(value * 100)}%`}
      </T>
    </View>
  );
}

/**
 * The station stamp book: a stamp for every stop learned, one page per line. Reviews keep a
 * stamp bright, a due stop fades until it's reviewed, mastery turns it gold, and stamping every
 * stop on a line earns the line's own stamp. Opens on the line you're riding now.
 */
export default function Stamps() {
  const { colors, lines, cards, cardsById } = useApp();
  const now = useNow();
  const side = useSidePadding();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ level?: string }>();

  // The line you're on: the level of your next stop, or of your newest stamp once all are done.
  const current = useMemo<JlptLevel>(() => {
    const learned = new Set(cards.map((c) => c.grammar_id));
    return curriculum.find((p) => !learned.has(p.id))?.level ?? curriculum[curriculum.length - 1]?.level ?? 'N5';
  }, [cards]);
  const [level, setLevel] = useState<JlptLevel>(() => (LEVELS.includes(params.level as JlptLevel) ? (params.level as JlptLevel) : current));
  const [open, setOpen] = useState<StampEntry | null>(null);
  const book = useMemo(() => stampBook(level, cardsById, now), [level, cardsById, now]);
  const today = startOfLocalDay(now);
  const line = lines[level] ?? { line: colors.accent, ink: colors.accentInk, soft: colors.accentSoft };

  // Scroll to the unit with the newest stamp on this line, once its place is known.
  const scroll = useRef<ScrollView>(null);
  const target = useMemo(() => {
    let best: { unit: number; at: number } | null = null;
    for (const u of book.units) for (const e of u.entries) if (e.stampedAt && (!best || e.stampedAt > best.at)) best = { unit: u.number, at: e.stampedAt };
    return best?.unit ?? 1;
  }, [book]);
  const scrolled = useRef<string | null>(null);

  const counts = [book.gold > 0 && `${book.gold} gold`, book.fading > 0 && `${book.fading} fading`].filter(Boolean).join(' · ');

  return (
    <>
      <ScrollView
        ref={scroll}
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ paddingHorizontal: side, paddingTop: spacing.md, paddingBottom: insets.bottom + spacing.xxl, gap: spacing.lg }}
      >
        <View style={[styles.levels, { backgroundColor: colors.surface, borderColor: colors.border }]} accessibilityRole="tablist">
          {LEVELS.map((l) => {
            const on = l === level;
            const c = lines[l] ?? line;
            return (
              <Pressable
                key={l}
                onPress={() => setLevel(l)}
                accessibilityRole="tab"
                accessibilityLabel={`${l} line`}
                accessibilityState={{ selected: on }}
                hitSlop={6}
                style={[styles.level, { backgroundColor: on ? c.line : 'transparent' }]}
              >
                <T variant="small" color={on ? '#FFFFFF' : c.ink} maxScale={1.3} jp={false} style={{ fontWeight: '800', fontSize: 15 }}>
                  {l}
                </T>
              </Pressable>
            );
          })}
        </View>

        {book.complete ? (
          <View style={{ alignItems: 'center', gap: spacing.sm }}>
            <LineStamp level={level} color={line.line} size={190} />
            <T variant="title" style={{ textAlign: 'center' }}>{`End of the ${level} line`}</T>
            <T variant="muted" style={{ textAlign: 'center' }}>
              {`All ${book.total} stops stamped. ${counts ? `${counts}.` : ''}`}
            </T>
          </View>
        ) : (
          <View style={[styles.summary, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <T variant="heading">{`${book.stamped} of ${book.total} stamps`}</T>
              <T variant="small">{counts || (book.stamped === 0 ? 'Your first lesson on this line gives you a stamp.' : 'Reviews keep them bright.')}</T>
            </View>
            <Ring value={book.total ? book.stamped / book.total : 0} color={line.line} track={colors.surfaceAlt} />
          </View>
        )}

        {book.units.map((u) => {
          const first = u.entries[0]?.station.number ?? 0;
          const last = u.entries[u.entries.length - 1]?.station.number ?? 0;
          return (
            <View
              key={`${level}-${u.number}`}
              style={{ gap: spacing.sm }}
              onLayout={(e) => {
                const key = `${level}-${target}`;
                if (u.number === target && scrolled.current !== key && target > 1) {
                  scrolled.current = key;
                  scroll.current?.scrollTo({ y: e.nativeEvent.layout.y - spacing.md, animated: false });
                }
              }}
            >
              <T variant="small" color={colors.textMuted} style={{ fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase' }}>
                {`Unit ${u.number} · Stops ${first} to ${last}`}
              </T>
              <View style={styles.grid}>
                {u.entries.map((e) => {
                  const isNew = e.stampedAt !== null && e.stampedAt >= today && e.state !== 'ahead';
                  const under =
                    e.state === 'gold' ? 'Gold' : e.state === 'fading' ? 'Fading' : e.state === 'ahead' ? 'Ahead' : isNew ? 'New today' : e.station.point.title;
                  const underColor =
                    e.state === 'gold' ? colors.notice : e.state === 'fading' ? colors.reviewInk : e.state === 'ahead' ? colors.textFaint : isNew ? line.ink : colors.textMuted;
                  return (
                    <Pressable
                      key={e.station.point.id}
                      onPress={() => setOpen(e)}
                      accessibilityRole="button"
                      accessibilityHint="Opens this stamp"
                      style={({ pressed }) => [styles.cell, isNew && { borderColor: line.line, borderWidth: 2 }, { opacity: pressed ? 0.7 : 1 }]}
                    >
                      <Stamp code={stampCode(e.station)} title={e.station.point.title} state={e.state} color={line.line} size={STAMP} tilt={tiltFor(e.station.number)} />
                      <T variant="small" color={underColor} numberOfLines={1} maxScale={1.3} style={{ fontSize: 12, lineHeight: 16, fontWeight: e.state === 'stamped' && !isNew ? '600' : '700' }}>
                        {under}
                      </T>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        })}
      </ScrollView>
      <StampSheet entry={open} onClose={() => setOpen(null)} />
    </>
  );
}

const styles = StyleSheet.create({
  levels: { flexDirection: 'row', alignSelf: 'center', gap: 2, padding: 4, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth * 2 },
  level: { minWidth: 48, minHeight: 36, paddingHorizontal: 10, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  summary: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth * 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 },
  cell: { width: '33.333%', alignItems: 'center', gap: 2, paddingVertical: 6, borderRadius: 18, borderColor: 'transparent', borderWidth: 2 },
});
