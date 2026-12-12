import * as Haptics from 'expo-haptics';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar } from '@/components/Avatar';
import { ClockButton } from '@/components/ClockButton';
import { DayDoneCelebration } from '@/components/DayDoneCelebration';
import { Flame } from '@/components/Flame';
import { Icon } from '@/components/Icon';
import { LineMap, LineSearchResults } from '@/components/LineMap';
import { useTabBarSpace, useTabBarTop } from '@/components/LineTabBar';
import { fontStyle, T } from '@/components/ui';
import { LEVELS, type JlptLevel } from '@/content/types';
import { stationCode, stationOf } from '@/content/units';
import { goColor, useGo, type Go } from '@/daily/useGo';
import { HIRAGANA, KANA_LESSONS } from '@/kana/data';
import { passedKanaLessons } from '@/kana/repo';
import { sentencePracticeOn } from '@/sentence/grader';
import { useModelState } from '@/sentence/model';
import { sentenceDoneIds } from '@/sentence/repo';
import { todaysReviews } from '@/srs/queue';
import { useDayMilestones } from '@/sound/useMilestoneSounds';
import { useApp } from '@/state/AppProvider';
import { maxFontScale } from '@/theme/textScale';
import { radius, spacing } from '@/theme/colors';
import { isTwoColumn, READABLE_WIDTH, sidePadding, WIDE_WIDTH } from '@/theme/layout';

type LineId = JlptLevel | 'kana';
const SHADOW = '0px 1px 6px rgba(27,31,51,0.10)';

/**
 * The Line: your grammar as a train line, with the next stop on a card above Go. The frog opens
 * You, the flame is your streak, the clock starts a timer and the magnifier searches every line.
 */
export default function Line() {
  const db = useSQLiteContext();
  const { colors, lines, cards, settings, isDark } = useApp();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // On a wide iPad window the next stop sits in a column on the left and the line scrolls on the right.
  const twoColumn = isTwoColumn(width);
  const side = sidePadding(width, twoColumn ? WIDE_WIDTH : READABLE_WIDTH);
  const go = useGo();
  const { today, nextStop, kanaNext } = go;
  const { plan, streak } = today;
  useDayMilestones({ loaded: today.loaded, allDone: plan.allDone, streak: streak.days, goalMetToday: streak.goalMetToday });
  const params = useLocalSearchParams<{ level?: string }>();

  // Which line is showing: the one you picked, else the kana line while you're on it, else the next stop's.
  const [chosen, setChosen] = useState<LineId | null>(null);
  // Opening a line from Progress (?level=) wins over the one picked here before.
  const [seenLevel, setSeenLevel] = useState(params.level);
  if (params.level !== seenLevel) {
    setSeenLevel(params.level);
    setChosen(null);
  }
  const fromParams = (LEVELS as readonly string[]).includes(params.level ?? '') ? (params.level as JlptLevel) : null;
  const lineId: LineId = chosen ?? fromParams ?? (kanaNext ? 'kana' : (nextStop?.level ?? 'N5'));
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');

  const model = useModelState();
  const sentencesOn = sentencePracticeOn(settings, model.paused);
  const [sentenceDone, setSentenceDone] = useState<Set<string> | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (sentencesOn) sentenceDoneIds(db).then(setSentenceDone);
      else setSentenceDone(null);
    }, [db, sentencesOn]),
  );

  const day = new Date(today.now).toDateString();
  const dueIds = useMemo(
    () => new Set(todaysReviews(cards, Date.parse(day) + 12 * 60 * 60 * 1000, { maxPerDay: settings.grammarMaxReviewsPerDay, rng: () => 0.5 }).queue.map((c) => c.grammar_id)),
    [cards, settings.grammarMaxReviewsPerDay, day],
  );

  const space = useTabBarSpace();
  const barTop = useTabBarTop();
  const [cardH, setCardH] = useState(150);
  // The card floats just above the raised Go button.
  const cardBottom = barTop + 50;
  const lift = isDark ? undefined : SHADOW;

  const lineIds: LineId[] = [...(settings.studyKana ? (['kana'] as const) : []), ...LEVELS];
  const levelPicker = (
    <View style={[styles.levels, { backgroundColor: colors.surface, boxShadow: lift }]} accessibilityRole="tablist">
      {lineIds.map((l) => {
        const active = l === lineId;
        const c = l === 'kana' ? { line: colors.accent, ink: colors.accentInk } : lines[l];
        return (
          <Pressable
            key={l}
            onPress={() => {
              Haptics.selectionAsync().catch(() => undefined);
              setChosen(l);
            }}
            accessibilityRole="tab"
            accessibilityLabel={l === 'kana' ? 'Kana line' : `${l} line`}
            accessibilityState={{ selected: active }}
            hitSlop={{ top: 6, bottom: 6 }}
            style={[styles.level, active && { backgroundColor: c.line }]}
          >
            <T variant="small" color={active ? '#FFFFFF' : c.ink} jp={l === 'kana'} maxScale={1.2} style={{ fontSize: 13, lineHeight: 17, fontWeight: '800' }}>
              {l === 'kana' ? 'かな' : l}
            </T>
          </Pressable>
        );
      })}
    </View>
  );

  const topBar = (
    <View style={[styles.topBar, { paddingTop: insets.top + spacing.sm, paddingHorizontal: side }]}>
      <View style={styles.row}>
        <Pressable
          onPress={() => router.push('/profile')}
          accessibilityRole="button"
          accessibilityLabel="You: your progress and settings"
          hitSlop={4}
          style={({ pressed }) => [styles.round, { backgroundColor: colors.surface, boxShadow: lift, transform: [{ scale: pressed ? 0.94 : 1 }] }]}
        >
          <Avatar size={40} />
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 2, paddingVertical: 6 }} style={{ flexGrow: 0 }}>
            {levelPicker}
          </ScrollView>
        </View>
        <ClockButton />
      </View>
      <View style={styles.row}>
        <Pressable
          onPress={() => router.push('/progress')}
          accessibilityRole="button"
          accessibilityLabel={`${streak.days} day streak. Open progress.`}
          hitSlop={4}
          style={({ pressed }) => [styles.streak, { backgroundColor: colors.surface, boxShadow: lift, transform: [{ scale: pressed ? 0.96 : 1 }] }]}
        >
          <Flame size={18} color={streak.goalMetToday ? colors.flame : colors.textFaint} core={streak.goalMetToday ? undefined : colors.surface} />
          <T variant="body" color={streak.goalMetToday ? colors.flameText : colors.textMuted} jp={false} maxScale={1.3} style={{ fontWeight: '800', fontSize: 15, lineHeight: 20, fontVariant: ['tabular-nums'] }}>
            {streak.days}
          </T>
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable
          onPress={() => {
            setSearching(!searching);
            setQuery('');
          }}
          accessibilityRole="button"
          accessibilityLabel={searching ? 'Close search' : 'Search every line'}
          hitSlop={4}
          style={({ pressed }) => [styles.round, { backgroundColor: colors.surface, boxShadow: lift, transform: [{ scale: pressed ? 0.94 : 1 }] }]}
        >
          <Icon name={searching ? 'close' : 'search'} size={20} color={colors.text} />
        </Pressable>
      </View>
      {searching && (
        <TextInput
          value={query}
          onChangeText={setQuery}
          maxFontSizeMultiplier={maxFontScale(17)}
          autoFocus
          placeholder="Search grammar on every line"
          placeholderTextColor={colors.textFaint}
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="while-editing"
          style={[styles.search, fontStyle({ fontWeight: '500' }, false), { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
          accessibilityLabel="Search grammar"
        />
      )}
    </View>
  );

  const lineBody = (padBottom: number, padSide: number) =>
    lineId === 'kana' ? (
      <KanaLine side={padSide} padBottom={padBottom} />
    ) : (
      <LineMap level={lineId} dueIds={dueIds} sentenceDone={sentenceDone} side={padSide} padTop={spacing.sm} padBottom={padBottom} />
    );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {topBar}
      {searching ? (
        <LineSearchResults query={query} padBottom={space + spacing.lg} />
      ) : twoColumn ? (
        <View style={[styles.columns, { paddingHorizontal: side }]}>
          <View style={styles.sideColumn}>
            <NextStopCard go={go} />
          </View>
          <View style={{ flex: 1, alignSelf: 'stretch' }}>{lineBody(space + spacing.lg, 0)}</View>
        </View>
      ) : (
        lineBody(cardH + cardBottom + spacing.lg, side)
      )}
      {!searching && !twoColumn && (
        <View style={[styles.cardWrap, { bottom: cardBottom, paddingHorizontal: side }]} pointerEvents="box-none" onLayout={(e) => setCardH(e.nativeEvent.layout.height)}>
          <NextStopCard go={go} />
        </View>
      )}
      <DayDoneCelebration loaded={today.loaded} allDone={plan.allDone} streak={streak.days} />
    </View>
  );
}

/** The card above Go: the next stop, what comes after a lesson, or that grammar is done for today. */
function NextStopCard({ go }: { go: Go }) {
  const { colors, isDark } = useApp();
  const { nextStop, kanaNext, card } = go;
  const station = nextStop ? stationOf(nextStop.id) : undefined;
  const review = goColor(colors, 'review');

  let eyebrow: string;
  let eyebrowColor = colors.accentInk;
  let title: string;
  let detail: string | null;
  let extra: { label: string; soft: string; ink: string; onPress: () => void } | null = null;
  let open: (() => void) | undefined;

  switch (card.kind) {
    case 'kana':
      eyebrow = `KANA LINE · ${kanaNext?.script === 'katakana' ? 'KATAKANA' : 'HIRAGANA'}`;
      title = card.title;
      detail = kanaNext ? kanaNext.kana.map((k) => k.kana).join(' ') : null;
      open = () => router.push('/kana');
      break;
    case 'stop':
      eyebrow = `NEXT STOP${station ? ` · ${stationCode(station)}` : ''}`;
      title = card.title;
      detail = nextStop?.meaning ?? null;
      open = nextStop ? () => router.push(`/grammar/${nextStop.id}`) : undefined;
      if (card.reviewsFirst > 0) {
        extra = { label: `Do ${card.reviewsFirst} ${card.reviewsFirst === 1 ? 'review' : 'reviews'} first`, soft: review.soft, ink: review.ink, onPress: () => router.push('/review') };
      }
      break;
    case 'reviews':
      eyebrow = card.learned ? `${card.learned} LEARNED · NEXT, REVIEWS` : 'NEXT, REVIEWS';
      eyebrowColor = review.ink;
      title = `${card.count} ${card.count === 1 ? 'review' : 'reviews'}`;
      detail = 'Stops you learned before, due again today';
      break;
    case 'grammarDone':
      eyebrow = 'GRAMMAR DONE FOR TODAY';
      eyebrowColor = goColor(colors, 'cards').ink;
      title = `${card.cardsDue} ${card.cardsDue === 1 ? 'card' : 'cards'} still due`;
      detail = nextStop ? `Tomorrow: ${nextStop.title}` : null;
      if (nextStop) extra = { label: 'Learn one more anyway', soft: colors.accentSoft, ink: colors.accentInk, onPress: () => router.push({ pathname: '/lessons', params: { extra: '1' } }) };
      break;
    case 'allDone':
      eyebrow = 'ALL DONE FOR TODAY';
      eyebrowColor = review.ink;
      title = nextStop ? `Next stop: ${nextStop.title}` : 'Every stop learned';
      detail = nextStop ? 'It comes tomorrow, or learn it now with Go' : 'Reviews keep it all fresh';
      break;
  }

  return (
    <Pressable
      onPress={open}
      disabled={!open}
      accessibilityRole={open ? 'button' : undefined}
      accessibilityLabel={`${eyebrow}. ${title}. ${detail ?? ''}`}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.surface, borderColor: isDark ? colors.border : 'transparent', boxShadow: isDark ? undefined : '0px 4px 20px rgba(27,31,51,0.10)', opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <T variant="small" color={eyebrowColor} jp={false} style={{ fontWeight: '800', letterSpacing: 0.6, fontSize: 12 }} numberOfLines={1}>
        {eyebrow}
      </T>
      <T variant="title" style={{ fontSize: 28, lineHeight: 36 }} numberOfLines={1} adjustsFontSizeToFit>
        {title}
      </T>
      {detail ? (
        <T variant="muted" numberOfLines={2}>
          {detail}
        </T>
      ) : null}
      {extra && (
        <Pressable onPress={extra.onPress} accessibilityRole="button" style={({ pressed }) => [styles.extra, { backgroundColor: extra.soft, opacity: pressed ? 0.7 : 1 }]}>
          <T variant="body" color={extra.ink} style={{ fontWeight: '800', fontSize: 15, lineHeight: 20 }}>
            {extra.label}
          </T>
        </Pressable>
      )}
    </Pressable>
  );
}

/** The kana line: each kana lesson as a stop, learned ones ticked, the next one where you are. */
function KanaLine({ side, padBottom }: { side: number; padBottom: number }) {
  const db = useSQLiteContext();
  const { colors } = useApp();
  const [passed, setPassed] = useState<Set<string>>(new Set());
  useFocusEffect(
    useCallback(() => {
      passedKanaLessons(db)
        .then((p) => setPassed(new Set(p.keys())))
        .catch(() => undefined);
    }, [db]),
  );
  const next = KANA_LESSONS.find((l) => !passed.has(l.id));
  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: side, paddingTop: spacing.sm, paddingBottom: padBottom }} showsVerticalScrollIndicator={false}>
      {KANA_LESSONS.map((l, i) => {
        const done = passed.has(l.id);
        const current = l === next;
        return (
          <View key={l.id}>
            {(i === 0 || i === HIRAGANA.length) && (
              <T variant="small" color={colors.accentInk} jp={false} style={{ fontWeight: '800', paddingVertical: spacing.sm }}>
                {i === 0 ? 'Hiragana' : 'Katakana'}
              </T>
            )}
            <Pressable
              onPress={() => router.push({ pathname: '/kana/[lesson]', params: { lesson: l.id } })}
              accessibilityRole="button"
              accessibilityLabel={`${l.title}, ${done ? 'learned' : current ? 'next stop' : 'not learned yet'}`}
              style={({ pressed }) => [styles.kanaRow, { opacity: pressed ? 0.7 : 1 }]}
            >
              <View style={styles.kanaTrack}>
                <View style={[styles.kanaRail, { backgroundColor: done ? colors.accent : colors.border }]} />
                <View
                  style={[
                    styles.kanaDot,
                    done ? { backgroundColor: colors.accent, borderColor: colors.accent } : { backgroundColor: colors.surface, borderColor: current ? colors.accentInk : colors.borderStrong },
                    current && styles.kanaCurrent,
                  ]}
                >
                  {done && <Icon name="check" size={14} color="#FFFFFF" strokeWidth={3.2} />}
                </View>
              </View>
              <View style={{ flex: 1 }}>
                <T variant="body" color={current ? colors.accentInk : done ? colors.text : colors.textMuted} style={{ fontWeight: current ? '800' : '700' }}>
                  {l.title}
                </T>
                <T variant="small" numberOfLines={1}>
                  {current ? 'Next stop' : l.kana.map((k) => k.kana).join(' ')}
                </T>
              </View>
            </Pressable>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  topBar: { gap: spacing.sm, paddingBottom: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  levels: { flexDirection: 'row', padding: 3, borderRadius: 999, gap: 2 },
  level: { minWidth: 40, minHeight: 32, paddingHorizontal: 10, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 12, borderRadius: 20 },
  search: { minHeight: 46, borderRadius: radius.md, borderWidth: 2, paddingHorizontal: spacing.lg, fontSize: 17 },
  cardWrap: { position: 'absolute', left: 0, right: 0 },
  columns: { flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xxl },
  sideColumn: { width: 380, paddingTop: spacing.sm },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.lg, gap: 2, alignSelf: 'center', width: '100%', maxWidth: READABLE_WIDTH },
  extra: { alignSelf: 'flex-start', minHeight: 40, paddingHorizontal: 14, borderRadius: 20, justifyContent: 'center', marginTop: spacing.sm },
  kanaRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60 },
  kanaTrack: { width: 36, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  kanaRail: { position: 'absolute', top: 0, bottom: 0, width: 4 },
  kanaDot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  kanaCurrent: { width: 30, height: 30, borderRadius: 15, borderWidth: 3 },
});
