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
import { MetroMap, type MetroStop, type StopStatus } from '@/components/MetroMap';
import { useTabBarSpace, useTabBarTop } from '@/components/LineTabBar';
import { fontStyle, T } from '@/components/ui';
import { LEVELS, type JlptLevel } from '@/content/types';
import { stationCode, stationOf } from '@/content/units';
import { goColor, useGo, type Go } from '@/daily/useGo';
import { KANA_LESSONS } from '@/kana/data';
import { passedKanaLessons } from '@/kana/repo';
import { sentencePracticeOn } from '@/sentence/grader';
import { useModelState } from '@/sentence/model';
import { sentenceDoneIds } from '@/sentence/repo';
import { todaysReviews } from '@/srs/queue';
import { startOfLocalDay } from '@/stats/dates';
import { useDayMilestones } from '@/sound/useMilestoneSounds';
import { useTourTarget } from '@/tour/useTourTarget';
import { useApp } from '@/state/AppProvider';
import { useWebNav } from '@/web/nav';
import { maxFontScale } from '@/theme/textScale';
import { radius, spacing } from '@/theme/colors';
import { isTwoColumn, READABLE_WIDTH, sidePadding, TOP_BAR_HEIGHT, WIDE_WIDTH } from '@/theme/layout';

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
  const { today, nextStop, card } = go;
  const { plan, streak } = today;
  useDayMilestones({ loaded: today.loaded, allDone: plan.allDone, streak: streak.days, goalMetToday: streak.goalMetToday });
  const params = useLocalSearchParams<{ level?: string; at?: string }>();

  // Which line is showing: the one you picked, else the kana line while Go is on it, else the next stop's.
  const [chosen, setChosen] = useState<LineId | null>(null);
  // Opening a line from Progress (?level=, with ?at= so the same level again counts too) wins over the one picked here before.
  const opened = `${params.level ?? ''}@${params.at ?? ''}`;
  const [seenOpened, setSeenOpened] = useState(opened);
  if (opened !== seenOpened) {
    setSeenOpened(opened);
    setChosen(null);
  }
  const fromParams = (LEVELS as readonly string[]).includes(params.level ?? '') ? (params.level as JlptLevel) : null;
  // The kana line only while kana is studied: turned off, a kana line picked before falls back.
  const picked = chosen === 'kana' && !settings.studyKana ? null : chosen;
  const lineId: LineId = picked ?? fromParams ?? (card.kind === 'kana' ? 'kana' : (nextStop?.level ?? 'N5'));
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

  // Noon today: the same for the whole day, so the dots don't change with the clock.
  const noon = startOfLocalDay(today.now) + 12 * 60 * 60 * 1000;
  const dueIds = useMemo(
    () => new Set(todaysReviews(cards, noon, { maxPerDay: settings.grammarMaxReviewsPerDay, rng: () => 0.5 }).queue.map((c) => c.grammar_id)),
    [cards, settings.grammarMaxReviewsPerDay, noon],
  );

  const space = useTabBarSpace();
  const barTop = useTabBarTop();
  const [cardH, setCardH] = useState(150);
  // The buttons float over the map, as on a metro map app; the map starts under them.
  const [barH, setBarH] = useState(insets.top + 112);
  // The card floats just above the raised Go button (in a wide browser, Go is in the menu bar at the top).
  const webNav = useWebNav();
  const cardBottom = webNav ? spacing.xl : barTop + 50;
  const lift = isDark ? undefined : SHADOW;

  const levelsTarget = useTourTarget('lineLevels');
  const streakTarget = useTourTarget('streak');
  const clockTarget = useTourTarget('clock');
  const searchTarget = useTourTarget('search');
  const nextStopTarget = useTourTarget('nextStop');

  const lineIds: LineId[] = [...(settings.studyKana ? (['kana'] as const) : []), ...LEVELS];
  const levelPicker = (
    <View {...levelsTarget} style={[styles.levels, { backgroundColor: colors.surface, boxShadow: lift }]} accessibilityRole="tablist">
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
    <View style={[styles.topBar, { paddingTop: insets.top + spacing.sm, paddingHorizontal: side }]} pointerEvents="box-none" onLayout={(e) => setBarH(e.nativeEvent.layout.height)}>
      {/* Same height and spacing as the Cards page's top bar, so the buttons line up on both. */}
      <View style={[styles.row, styles.barRow]}>
        {/* In a wide browser You and the streak are in the menu bar. */}
        {webNav ? (
          <View style={styles.round} />
        ) : (
          <Pressable
            onPress={() => router.push('/profile')}
            accessibilityRole="button"
            accessibilityLabel="You: your progress and settings"
            hitSlop={4}
            style={({ pressed }) => [styles.round, { backgroundColor: colors.surface, boxShadow: lift, transform: [{ scale: pressed ? 0.94 : 1 }] }]}
          >
            <Avatar size={40} />
          </Pressable>
        )}
        <View style={{ flex: 1, alignItems: 'center' }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 2, paddingVertical: 6 }} style={{ flexGrow: 0, marginVertical: -3 }}>
            {levelPicker}
          </ScrollView>
        </View>
        <View {...clockTarget}>
          <ClockButton />
        </View>
      </View>
      <View style={styles.row}>
        {!webNav && (
          <Pressable
            {...streakTarget}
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
        )}
        <View style={{ flex: 1 }} />
        <Pressable
          {...searchTarget}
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

  const lineBody = (padTop: number, padBottom: number, padSide: number, margin?: { left: number; right: number }) =>
    lineId === 'kana' ? (
      <KanaLine side={padSide} padTop={padTop} padBottom={padBottom} margin={margin} />
    ) : (
      <LineMap level={lineId} dueIds={dueIds} sentenceDone={sentenceDone} side={padSide} padTop={padTop} padBottom={padBottom} margin={margin} onChangeLine={setChosen} />
    );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {searching ? (
        <LineSearchResults query={query} padTop={barH} padBottom={space + spacing.lg} />
      ) : twoColumn ? (
        // The map fills the whole page, with its city behind the next-stop card too; the track keeps
        // to the right of the card's column.
        <>
          <View style={StyleSheet.absoluteFill}>{lineBody(barH + spacing.lg, space + spacing.lg, 0, { left: side + SIDE_COLUMN + spacing.xxl, right: side })}</View>
          <View style={[styles.sideColumn, { left: side, top: barH }]} pointerEvents="box-none">
            <View {...nextStopTarget}>
              <NextStopCard go={go} />
            </View>
          </View>
        </>
      ) : (
        <View style={StyleSheet.absoluteFill}>{lineBody(barH + spacing.sm, cardH + cardBottom + spacing.lg, side)}</View>
      )}
      <View style={styles.floatTop} pointerEvents="box-none">
        {topBar}
      </View>
      {!searching && !twoColumn && (
        <View style={[styles.cardWrap, { bottom: cardBottom, paddingHorizontal: side }]} pointerEvents="box-none" onLayout={(e) => setCardH(e.nativeEvent.layout.height)}>
          <View {...nextStopTarget}>
            <NextStopCard go={go} />
          </View>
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
      title = `${card.count} ${card.count === 1 ? 'stop' : 'stops'} to relight`;
      detail = 'The amber rings on the line are due again. Each review lights one back up.';
      break;
    case 'grammarDone':
      eyebrow = 'GRAMMAR DONE FOR TODAY';
      eyebrowColor = goColor(colors, 'cards').ink;
      title = `${card.cardsDue} ${card.cardsDue === 1 ? 'card' : 'cards'} still due`;
      detail = nextStop ? `Tomorrow: ${nextStop.title}` : null;
      if (nextStop) extra = { label: 'New lesson', soft: colors.accentSoft, ink: colors.accentInk, onPress: () => router.push({ pathname: '/lessons', params: { extra: '1' } }) };
      break;
    case 'allDone':
      eyebrow = 'ALL DONE FOR TODAY';
      eyebrowColor = colors.correctText;
      title = nextStop ? `Next stop: ${nextStop.title}` : 'Every stop learned';
      detail = nextStop ? 'It comes tomorrow, or learn it now with Go' : 'Reviews keep it all fresh';
      break;
  }

  const label = `${eyebrow}. ${title}. ${detail ?? ''}`;
  const face = (
    <>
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
    </>
  );

  // The card's face and its extra button are siblings, so VoiceOver can reach both.
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: isDark ? colors.border : 'transparent', boxShadow: isDark ? undefined : '0px 4px 20px rgba(27,31,51,0.10)' },
      ]}
    >
      {open ? (
        <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.face, { opacity: pressed ? 0.85 : 1 }]}>
          {face}
        </Pressable>
      ) : (
        <View accessible accessibilityLabel={label} style={styles.face}>
          {face}
        </View>
      )}
      {extra && (
        <Pressable onPress={extra.onPress} accessibilityRole="button" accessibilityLabel={extra.label} style={({ pressed }) => [styles.extra, { backgroundColor: extra.soft, opacity: pressed ? 0.7 : 1 }]}>
          <T variant="body" color={extra.ink} style={{ fontWeight: '800', fontSize: 15, lineHeight: 20 }}>
            {extra.label}
          </T>
        </Pressable>
      )}
    </View>
  );
}

/** The kana line: each kana lesson as a stop, learned ones ticked, the next one where you are. */
function KanaLine({ side, padTop, padBottom, margin }: { side: number; padTop: number; padBottom: number; margin?: { left: number; right: number } }) {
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
  const stops: MetroStop[] = KANA_LESSONS.map((l) => {
    const status: StopStatus = passed.has(l.id) ? 'learned' : l === next ? 'current' : 'ahead';
    return {
      id: l.id,
      label: l.kana.map((k) => k.kana).join(''),
      status,
      a11y: `${l.script === 'katakana' ? 'Katakana' : 'Hiragana'}, ${l.title}, ${status === 'learned' ? 'learned' : status === 'current' ? 'next stop' : 'not learned yet'}`,
      onPress: () => router.push({ pathname: '/kana/[lesson]', params: { lesson: l.id } }),
    };
  });
  return <MetroMap seed="kana" stops={stops} line={{ line: colors.accent, ink: colors.accentInk, soft: colors.accentSoft }} padTop={padTop} padBottom={padBottom} inset={side + 22} margin={margin} />;
}

/** Width of the next-stop card's column beside the map on iPad. */
const SIDE_COLUMN = 380;

const styles = StyleSheet.create({
  topBar: { gap: spacing.sm, paddingBottom: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  barRow: { height: TOP_BAR_HEIGHT },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  levels: { flexDirection: 'row', padding: 3, borderRadius: 999, gap: 2 },
  level: { minWidth: 40, minHeight: 32, paddingHorizontal: 10, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 12, borderRadius: 20 },
  search: { minHeight: 46, borderRadius: radius.md, borderWidth: 2, paddingHorizontal: spacing.lg, fontSize: 17 },
  cardWrap: { position: 'absolute', left: 0, right: 0 },
  floatTop: { position: 'absolute', top: 0, left: 0, right: 0 },
  sideColumn: { position: 'absolute', width: SIDE_COLUMN, paddingTop: spacing.sm },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.lg, alignSelf: 'center', width: '100%', maxWidth: READABLE_WIDTH },
  face: { gap: 2 },
  extra: { alignSelf: 'flex-start', minHeight: 40, paddingHorizontal: 14, borderRadius: 20, justifyContent: 'center', marginTop: spacing.sm },
});
