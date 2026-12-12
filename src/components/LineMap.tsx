import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useMemo } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { toKana } from 'wanakana';
import { Icon } from '@/components/Icon';
import { Mascot } from '@/components/Mascot';
import { MetroMap, type MetroStop, type StopStatus } from '@/components/MetroMap';
import { T } from '@/components/ui';
import { curriculum } from '@/content/loader';
import { LEVELS, type GrammarPoint, type JlptLevel } from '@/content/types';
import { stationCode, stationOf, unitsFor } from '@/content/units';
import { markKnown } from '@/db/repo';
import { katakanaToHiragana } from '@/review/normalize';
import { isMastered, type StoredCard } from '@/srs/scheduler';
import { useApp } from '@/state/AppProvider';
import { spacing, TAP } from '@/theme/colors';
import { sidePadding } from '@/theme/layout';

const fold = (s: string) => katakanaToHiragana(s.toLowerCase());
// Japanese side (title + structure) and English side (meaning) are searched separately
// so a romaji query like "mo" matches も without matching every English word containing "mo".
const INDEX = new Map(curriculum.map((p) => [p.id, { jp: fold([p.title, ...p.structure].join(' ')), en: fold(`${p.meaning} ${p.id}`) }]));

function matches(p: GrammarPoint, q: string): boolean {
  const idx = INDEX.get(p.id)!;
  if (/[a-z]/.test(q)) {
    const kana = toKana(q);
    // "wa" / "e" / "o" should also find the particles は / へ / を.
    const particle = kana.replace(/わ/g, 'は').replace(/え/g, 'へ').replace(/お/g, 'を');
    if (!/[a-z]/.test(kana) && (idx.jp.includes(kana) || idx.jp.includes(particle))) return true;
    return q.length >= 3 && (idx.en.includes(q) || idx.jp.includes(q));
  }
  return idx.jp.includes(q) || idx.en.includes(q);
}

/** Grammar points whose title, structure or meaning match a search (Japanese, romaji or English), across every line. */
export function searchGrammar(query: string): GrammarPoint[] {
  const q = fold(query.trim());
  return q ? curriculum.filter((p) => matches(p, q)) : [];
}

/** The next grammar stop across every line: the first one not learned yet, as Go has it. */
function nextStopId(cardsById: ReadonlyMap<string, StoredCard>): string | undefined {
  return curriculum.find((p) => !cardsById.has(p.id))?.id;
}

/** Where a stop stands. A paused point (its reviews paused, not skipped as known) has its own look. */
function stopStatus(card: StoredCard | undefined, isNext: boolean): StopStatus {
  if (!card) return isNext ? 'current' : 'ahead';
  if (card.suspended && card.learned_at !== 0) return 'paused';
  return isMastered(card) ? 'mastered' : 'learned';
}

const STATUS_WORDS: Record<StopStatus, string> = { mastered: 'mastered', learned: 'learned', paused: 'learned, reviews paused', current: 'next stop', ahead: 'not learned yet' };

/** One line of the map, drawn as a metro line from its first stop to its last, opening at the next stop. */
export function LineMap({
  level,
  dueIds,
  sentenceDone,
  padTop = 0,
  padBottom,
  side,
  margin,
  onChangeLine,
}: {
  level: JlptLevel;
  /** Stops due for review today: they get an amber dot. */
  dueIds: ReadonlySet<string>;
  /** Stops with a correct practice sentence get a pencil (sentence practice on). */
  sentenceDone: ReadonlySet<string> | null;
  padTop?: number;
  padBottom: number;
  side: number;
  /** Room kept clear of the track on each side (iPad's next-stop column); the city still fills the width. */
  margin?: { left: number; right: number };
  /** Change to another line, from the transfer at the end of this one. */
  onChangeLine?: (level: JlptLevel) => void;
}) {
  const db = useSQLiteContext();
  const { lines, cardsById, refresh } = useApp();
  const line = lines[level];
  const nextLevel = LEVELS[LEVELS.indexOf(level) + 1];

  const skip = async (points: GrammarPoint[]) => {
    await markKnown(db, points);
    await refresh();
  };

  /** Skip ahead from a stop: everything before its unit, or just its unit, becomes known. */
  const unitOptions = (unit: number, points: readonly GrammarPoint[]) => {
    const unlearned = (list: readonly GrammarPoint[]) => list.filter((p) => !cardsById.has(p.id));
    const inUnit = unlearned(points);
    const firstIndex = curriculum.findIndex((p) => p.id === points[0]?.id);
    const before = unlearned(curriculum.slice(0, Math.max(0, firstIndex)));
    const n = (k: number) => `${k} grammar point${k === 1 ? '' : 's'}`;
    const confirm = (title: string, list: GrammarPoint[]) =>
      Alert.alert(title, `${n(list.length)} will be marked as known and won't come up in reviews.`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Mark as known', onPress: () => skip(list) },
      ]);
    const actions = [
      ...(before.length > 0 ? [{ text: 'Start from here', onPress: () => confirm(`Skip to ${level} Unit ${unit}?`, before) }] : []),
      ...(inUnit.length > 0 ? [{ text: 'I know this unit', onPress: () => confirm(`Mark ${level} Unit ${unit} as known?`, inUnit) }] : []),
    ];
    if (actions.length === 0) Alert.alert(`${level} Unit ${unit}`, 'Everything up to here is already learned.');
    else Alert.alert(`${level} Unit ${unit}`, undefined, [...actions, { text: 'Cancel', style: 'cancel' }]);
  };

  const units = unitsFor(level);
  const stations = units.flatMap((u) => u.stations.map((s) => ({ s, points: u.stations.map((x) => x.point) })));
  // Only the one next stop across every line (the one Go teaches) is "next stop"; on other lines it's all ahead.
  const currentId = nextStopId(cardsById);
  const stops: MetroStop[] = stations.map(({ s, points }) => {
    const card = cardsById.get(s.point.id);
    const status = stopStatus(card, s.point.id === currentId);
    const due = !!card && dueIds.has(s.point.id);
    return {
      id: s.point.id,
      label: s.point.title.replace(/^〜/, ''),
      status,
      due,
      pencil: !!sentenceDone?.has(s.point.id),
      a11y: `${stationCode(s)} ${s.point.title}, ${s.point.meaning}, ${STATUS_WORDS[status]}${due ? ', due for review' : ''}`,
      onPress: () => router.push(`/grammar/${s.point.id}`),
      onLongPress: () => unitOptions(s.unit, points),
    };
  });

  return (
    <MetroMap
      seed={level}
      // A fresh map per line, so switching lines opens at that line's next stop too.
      key={level}
      stops={stops}
      line={line}
      padTop={padTop}
      padBottom={padBottom}
      inset={side + 22}
      margin={margin}
      transfer={nextLevel && onChangeLine ? { label: `Change to the ${nextLevel} line`, line: lines[nextLevel], onPress: () => onChangeLine(nextLevel) } : undefined}
    />
  );
}

/** Search results across every line, with where each stop stands: learned, the next stop, or not yet. */
export function LineSearchResults({ query, padTop = 0, padBottom }: { query: string; padTop?: number; padBottom: number }) {
  const { colors, lines, cardsById } = useApp();
  const { width } = useWindowDimensions();
  const results = useMemo(() => searchGrammar(query), [query]);
  const nextId = useMemo(() => nextStopId(cardsById), [cardsById]);
  return (
    <FlatList
      data={results}
      keyExtractor={(p) => p.id}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={{ paddingHorizontal: sidePadding(width), paddingTop: padTop, paddingBottom: padBottom }}
      ListHeaderComponent={
        results.length > 0 ? (
          <T variant="small" style={{ fontWeight: '800', letterSpacing: 0.6, paddingBottom: spacing.xs }} jp={false}>
            {`${results.length} ${results.length === 1 ? 'STOP' : 'STOPS'} ACROSS ALL LINES`}
          </T>
        ) : null
      }
      ListEmptyComponent={
        <View style={{ alignItems: 'center', gap: spacing.md, marginTop: spacing.xl }}>
          <Mascot size={80} mood={query.trim() ? 'sad' : 'think'} />
          <T variant="muted" style={{ textAlign: 'center' }}>
            {query.trim() ? 'No matches.' : 'Japanese, romaji or English'}
          </T>
        </View>
      }
      renderItem={({ item }) => {
        const card = cardsById.get(item.id);
        const station = stationOf(item.id);
        const isNext = item.id === nextId;
        const status = stopStatus(card, isNext);
        return (
          <Pressable
            onPress={() => router.push(`/grammar/${item.id}`)}
            accessibilityRole="button"
            accessibilityLabel={`${station ? `${stationCode(station)} ` : ''}${item.title}, ${item.meaning}, ${STATUS_WORDS[status]}`}
            style={({ pressed }) => [styles.result, { borderBottomColor: colors.border, opacity: pressed ? 0.6 : 1 }]}
          >
            <View style={[styles.lineDot, { borderColor: lines[item.level].line }]} />
            <View style={{ flex: 1 }}>
              <T variant="body" style={{ fontSize: 17, fontWeight: '700' }}>
                {item.title}
              </T>
              <T variant="small" numberOfLines={1}>
                {`${station ? `${stationCode(station)} · ` : ''}${item.meaning}`}
              </T>
            </View>
            {status === 'paused' ? (
              <T variant="small" color={colors.textFaint} style={{ fontWeight: '800' }} jp={false}>
                Paused
              </T>
            ) : card ? (
              <Icon name={isMastered(card) ? 'star' : 'check'} size={20} filled={isMastered(card)} strokeWidth={2.8} color={isMastered(card) ? colors.gold : lines[item.level].line} />
            ) : (
              <T variant="small" color={isNext ? colors.accentInk : colors.textFaint} style={{ fontWeight: '800' }} jp={false}>
                {isNext ? 'Next stop' : 'Not yet'}
              </T>
            )}
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  result: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, minHeight: TAP + 8, borderBottomWidth: StyleSheet.hairlineWidth * 2 },
  lineDot: { width: 16, height: 16, borderRadius: 8, borderWidth: 3 },
});
