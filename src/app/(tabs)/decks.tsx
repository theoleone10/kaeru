import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { exportDeck } from '@/anki/exporter';
import { ankiChanged, useAnkiVersion } from '@/anki/changes';
import { pickAndImportAnki, type ImportPhase } from '@/anki/importer';
import { ALL_DECKS, deleteDeck, listDecks, type DeckNode } from '@/anki/repo';
import { addStarterDeck, STARTER_DECK, STARTER_WORDS, starterWordsAdded } from '@/anki/starter';
import { Avatar } from '@/components/Avatar';
import { ClockButton } from '@/components/ClockButton';
import { Icon } from '@/components/Icon';
import { useTabBarSpace } from '@/components/LineTabBar';
import { Mascot } from '@/components/Mascot';
import { Button, ProgressBar, Section, T } from '@/components/ui';
import type { Palette } from '@/theme/colors';
import { useApp, useNow } from '@/state/AppProvider';
import { useTourTarget } from '@/tour/useTourTarget';
import { useWebNav } from '@/web/nav';
import { dayKey } from '@/stats/dates';
import { spacing } from '@/theme/colors';
import { isTwoColumn, READABLE_WIDTH, sidePadding, TOP_BAR_HEIGHT, WIDE_WIDTH } from '@/theme/layout';

/** New / Learn / Due: blue, red, green (the counts), with darker inks for the column heads. Their columns are a fixed width, so their text grows at most 1.3x. */
const countColors = (c: Palette) => ({
  new: { n: c.blue, head: c.blueText },
  learn: { n: c.wrong, head: c.wrongText },
  review: { n: c.correct, head: c.correctText },
});
const PHASE_LABEL: Record<ImportPhase, string> = {
  unpacking: 'Unpacking…',
  reading: 'Reading the collection…',
  saving: 'Saving cards and progress…',
  media: 'Copying images and audio…',
};

function Count({ n, color, small, wide }: { n: number; color: string; small?: boolean; wide?: boolean }) {
  const { colors } = useApp();
  return (
    <T variant="body" jp={false} maxScale={1.3} color={n > 0 ? color : colors.textFaint} style={[styles.count, wide && { width: 48 }, n === 0 && { opacity: 0.55 }, small && { fontSize: 15 }]}>
      {n}
    </T>
  );
}

export default function Decks() {
  const { width } = useWindowDimensions();
  const twoColumn = isTwoColumn(width);
  const side = sidePadding(width, twoColumn ? WIDE_WIDTH : READABLE_WIDTH);
  const db = useSQLiteContext();
  const { colors, settings, isDark } = useApp();
  const insets = useSafeAreaInsets();
  const space = useTabBarSpace();
  const webNav = useWebNav();
  const [decks, setDecks] = useState<DeckNode[] | null>(null);
  const [progress, setProgress] = useState<{ phase: ImportPhase; fraction: number } | null>(null);
  /** Starter words not in the collection (all of them until it's added). */
  const [starterMissing, setStarterMissing] = useState(0);
  const [addingStarter, setAddingStarter] = useState(false);
  /** Set when the decks couldn't be read, so the page says so instead of staying empty. */
  const [loadError, setLoadError] = useState<string | null>(null);
  const { ankiNewPerDay, ankiMaxReviewsPerDay } = settings;
  const ankiVersion = useAnkiVersion();
  const today = dayKey(useNow(60_000));
  const addTarget = useTourTarget('cardsAdd');
  const upNextTarget = useTourTarget('cardsUpNext');

  const load = useCallback(async () => {
    try {
      setDecks(await listDecks(db, Date.now(), { newPerDay: ankiNewPerDay, reviewsPerDay: ankiMaxReviewsPerDay }));
      setStarterMissing(STARTER_WORDS.length - (await starterWordsAdded(db)));
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : String(e));
    }
    // `ankiVersion` and `today` are deliberate triggers: decks change in place, or the 4 AM day rollover.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, ankiNewPerDay, ankiMaxReviewsPerDay, ankiVersion, today]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const importDeck = async () => {
    try {
      const result = await pickAndImportAnki(db, (phase, fraction) => setProgress({ phase, fraction }));
      if (!result) return;
      const lines = [
        `${result.cards} new cards from ${result.notes} notes${result.media ? `, ${result.media} media files` : ''}.`,
        result.reviews ? `${result.reviews} past reviews imported with your progress.` : '',
        result.updated ? `${result.updated} cards updated with newer progress from Anki.` : '',
        result.keptNewer ? `${result.keptNewer} cards kept this app’s newer progress.` : '',
      ].filter(Boolean);
      Alert.alert(`Imported ${result.fileName}`, lines.join('\n'));
    } catch (e) {
      Alert.alert('Import failed', e instanceof Error ? e.message : String(e));
    } finally {
      setProgress(null);
      await load();
      ankiChanged();
    }
  };

  const addStarter = async () => {
    setAddingStarter(true);
    try {
      const n = await addStarterDeck(db);
      Alert.alert(STARTER_DECK, `${n} words added. They come in a few at a time: your new-cards-per-day limit sets the pace.`);
    } catch (e) {
      Alert.alert('Could not add the deck', e instanceof Error ? e.message : String(e));
    } finally {
      setAddingStarter(false);
      await load();
      ankiChanged();
    }
  };

  const openLimits = (d: DeckNode) => router.push({ pathname: '/anki/limits', params: { deck: encodeURIComponent(d.path) } });
  const addCards = (path?: string) => router.push({ pathname: '/anki/note', params: path ? { deck: encodeURIComponent(path) } : {} });

  const doExport = async (d: DeckNode) => {
    try {
      await exportDeck(db, d.path);
    } catch (e) {
      Alert.alert('Export failed', e instanceof Error ? e.message : String(e));
    }
  };

  const addMenu = () =>
    Alert.alert('Flashcards', undefined, [
      ...((decks?.length ?? 0) > 0 ? [{ text: 'Add cards', onPress: () => addCards() }] : []),
      { text: 'New deck', onPress: () => router.push('/anki/new-deck') },
      { text: 'Import an Anki deck', onPress: importDeck },
      ...(starterMissing > 0 ? [{ text: `Add ${STARTER_DECK} (beginner words)`, onPress: addStarter }] : []),
      { text: 'Cancel', style: 'cancel' as const },
    ]);

  // Go on Cards with no decks opens the add menu here (?add=<time>).
  const { add } = useLocalSearchParams<{ add?: string }>();
  const shownAdd = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (add && add !== shownAdd.current) {
      shownAdd.current = add;
      addMenu();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- open once per Go press
  }, [add]);

  const options = (d: DeckNode) =>
    Alert.alert(d.path, `${d.total} cards`, [
      { text: 'Add cards', onPress: () => addCards(d.path) },
      ...(d.total > 0 ? [{ text: 'Export as Anki deck', onPress: () => doExport(d) }] : []),
      { text: 'Rename or deck options', onPress: () => openLimits(d) },
      {
        text: 'Delete deck',
        style: 'destructive',
        onPress: () =>
          Alert.alert(`Delete ${d.path}?`, `This removes its ${d.total} cards${d.depth === 0 ? ' and subdecks' : ''} and your progress on them from this app. Your Anki collection isn’t affected.`, [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Delete',
              style: 'destructive',
              onPress: async () => {
                await deleteDeck(db, d.path);
                await load();
                ankiChanged();
              },
            },
          ]),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);


  // Each top-level deck, then its subdecks under it.
  const ordered = (decks ?? []).filter((d) => d.depth === 0).flatMap((top) => [top, ...(decks ?? []).filter((d) => d.path.startsWith(`${top.path}::`))]);
  const study = (d: DeckNode) => router.push({ pathname: '/anki/[deck]', params: { deck: encodeURIComponent(d.path) } });
  const studyAll = () => router.push({ pathname: '/anki/[deck]', params: { deck: ALL_DECKS } });

  const cc = countColors(colors);
  const tops = (decks ?? []).filter((d) => d.depth === 0);
  const sum = (k: 'newCount' | 'learnCount' | 'reviewCount') => tops.reduce((a, d) => a + d[k], 0);
  const fresh = sum('newCount');
  const due = sum('learnCount') + sum('reviewCount');
  const todo = fresh + due;
  const empty = !!decks && decks.length === 0 && !progress;
  const lift = isDark ? undefined : SHADOW;

  return (
    // The page pads itself under the status bar, the same way the Line does, so iOS mustn't add its own inset too.
    <ScrollView contentInsetAdjustmentBehavior="never" automaticallyAdjustContentInsets={false} style={{ backgroundColor: colors.background }} contentContainerStyle={[styles.content, { paddingHorizontal: side, paddingTop: insets.top + spacing.sm, paddingBottom: space + spacing.lg }]}>
      <View style={styles.topBar}>
        {/* In a wide browser You is in the menu bar. */}
        {webNav ? (
          <View />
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
        <View style={styles.topRight}>
          <ClockButton />
          <Pressable
            {...addTarget}
            onPress={addMenu}
            accessibilityRole="button"
            accessibilityLabel="Add cards, a new deck, or import"
            hitSlop={4}
            style={({ pressed }) => [styles.round, { backgroundColor: colors.accentSoft, transform: [{ scale: pressed ? 0.94 : 1 }] }]}
          >
            <Icon name="plus" size={22} color={colors.accentInk} strokeWidth={2.4} />
          </Pressable>
        </View>
      </View>
      <T variant="title" style={{ fontSize: 34, lineHeight: 40 }}>
        Cards
      </T>

      {/* On a wide iPad window the Up next card sits on the left and your decks on the right. */}
      <View style={twoColumn ? styles.columns : styles.stack}>
        <View style={twoColumn ? styles.sideColumn : styles.stack}>
          {loadError && !decks && (
            <Section label="Couldn't open your decks">
              <T variant="body" color={colors.textMuted}>{loadError}</T>
              <Button label="Try again" kind="secondary" onPress={load} />
            </Section>
          )}

          {progress && (
            <Section label={PHASE_LABEL[progress.phase]}>
              <ProgressBar value={progress.fraction} color={colors.blue} />
              <T variant="small">Keep the app open.</T>
            </Section>
          )}

          {decks && decks.length > 0 && (
            <Pressable
              {...upNextTarget}
              onPress={todo > 0 ? studyAll : undefined}
              disabled={todo === 0}
              accessibilityRole={todo > 0 ? 'button' : undefined}
              accessibilityLabel={todo > 0 ? `Up next: ${todo} cards from ${tops.length} ${tops.length === 1 ? 'deck' : 'decks'}, ${fresh} new and ${due} due. Study them` : 'All caught up on cards for today'}
              style={({ pressed }) => [styles.upNext, { backgroundColor: todo > 0 ? colors.cardsSoft : colors.correctSoft, opacity: pressed ? 0.8 : 1 }]}
            >
              <T variant="small" color={todo > 0 ? colors.cardsInk : colors.correctText} jp={false} style={styles.eyebrow}>
                {todo > 0 ? 'UP NEXT' : 'ALL CAUGHT UP'}
              </T>
              <T variant="title" style={{ fontSize: 30, lineHeight: 38 }}>
                {todo > 0 ? `${todo} ${todo === 1 ? 'card' : 'cards'}` : 'Nothing due'}
              </T>
            </Pressable>
          )}

          {empty && (
            <View style={{ gap: spacing.xl }}>
              {/* With no decks yet, the tour's "Cards for today" step points here instead. */}
              <View {...upNextTarget} style={[styles.upNext, { backgroundColor: colors.cardsSoft, gap: spacing.sm }]}>
                <T variant="small" color={colors.cardsInk} jp={false} style={styles.eyebrow}>
                  NO DECKS YET
                </T>
                <View style={styles.frog}>
                  <Mascot size={72} mood="happy" bounce />
                  <T variant="heading" style={{ flex: 1, fontSize: 20, lineHeight: 27 }}>
                    Make cards, or bring your Anki decks
                  </T>
                </View>
                <T variant="body" color={colors.textMuted}>{`${STARTER_DECK}: the ${STARTER_WORDS.length} everyday words to learn first, each with its reading, meaning and an example sentence.`}</T>
                <Button label={`Add ${STARTER_DECK}`} kind="success" onPress={addStarter} loading={addingStarter} style={{ marginTop: spacing.xs }} />
                <Button label="Import an Anki deck" kind="secondary" onPress={importDeck} />
                <Button label="Start a new deck" kind="ghost" onPress={() => router.push('/anki/new-deck')} />
              </View>
            </View>
          )}
        </View>
        <View style={twoColumn ? styles.mainColumn : styles.stack}>
          {empty && (
            <View>
              <Section label="Importing from Anki">
                {(Platform.OS === 'web'
                  ? [
                      'In Anki: File → Export → “Anki Deck Package”, with scheduling included.',
                      'Click Import an Anki deck and pick the file. Pictures and audio stay in Anki: the browser version brings over the text and your progress.',
                    ]
                  : [
                      'In Anki on your computer: File → Export → “Anki Deck Package”, with scheduling and media included.',
                      'Save it where your iPhone or iPad can reach it, like iCloud Drive or AirDrop to Files.',
                      'Tap Import an Anki deck and pick the file.',
                    ]
                ).map((t, i) => (
                  <View key={i} style={styles.howRow}>
                    <View style={[styles.howNum, { backgroundColor: colors.accentSoft }]}>
                      <T variant="small" color={colors.accentInk} style={{ fontWeight: '800' }} jp={false} maxScale={1.3}>
                        {i + 1}
                      </T>
                    </View>
                    <T variant="body" color={colors.textMuted} style={{ flex: 1 }}>
                      {t}
                    </T>
                  </View>
                ))}
              </Section>
            </View>
          )}
          {decks && decks.length > 0 && (
            <View>
              <View style={[styles.deckRow, { minHeight: 30 }]}>
                <T variant="small" style={[styles.countHead, { flex: 1, textAlign: 'left' }]}>
                  Decks
                </T>
                <T variant="small" style={styles.countHead} color={cc.new.head} maxScale={1.3}>
                  New
                </T>
                <T variant="small" style={[styles.countHead, { width: 48 }]} color={cc.learn.head} maxScale={1.3}>
                  Learn
                </T>
                <T variant="small" style={styles.countHead} color={cc.review.head} maxScale={1.3}>
                  Due
                </T>
                <View style={{ width: 32 }} />
              </View>
              {ordered.map((d) => {
                const top = d.depth === 0;
                const left = d.newCount + d.learnCount + d.reviewCount;
                return (
                  // The row and its options button are siblings, so neither button sits inside the other.
                  <View key={d.path} style={[styles.deckRow, top ? styles.topRow : styles.subRow, top && { borderTopColor: colors.border, borderTopWidth: 1 }]}>
                    <Pressable
                      onPress={() => study(d)}
                      onLongPress={() => options(d)}
                      accessibilityRole="button"
                      accessibilityLabel={`${d.path}: ${d.newCount} new, ${d.learnCount} learning, ${d.reviewCount} due`}
                      accessibilityHint="Long-press for options"
                      style={({ pressed }) => [styles.deckPress, { paddingLeft: (d.depth > 0 ? 18 : 0) + Math.max(0, d.depth - 1) * spacing.lg, opacity: pressed ? 0.6 : 1 }]}
                    >
                      <View style={styles.name}>
                        {!top && <View style={[styles.dash, { backgroundColor: colors.textFaint }]} />}
                        <T variant="body" color={left > 0 ? colors.text : colors.textMuted} numberOfLines={1} style={{ flex: 1, fontSize: top ? 18 : 16, lineHeight: top ? 24 : 22, fontWeight: top ? '700' : '500' }}>
                          {d.name}
                        </T>
                      </View>
                      <Count n={d.newCount} color={cc.new.n} small={!top} />
                      <Count n={d.learnCount} color={cc.learn.n} small={!top} wide />
                      <Count n={d.reviewCount} color={cc.review.n} small={!top} />
                    </Pressable>
                    {top ? (
                      <Pressable onPress={() => openLimits(d)} accessibilityRole="button" accessibilityLabel={`Options for ${d.name}`} hitSlop={10} style={styles.gear}>
                        <Icon name="more" size={20} color={colors.textFaint} filled />
                      </Pressable>
                    ) : (
                      <View style={{ width: 32 }} />
                    )}
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const SHADOW = '0px 1px 6px rgba(27,31,51,0.10)';

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, gap: 22, paddingBottom: spacing.xxl },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: TOP_BAR_HEIGHT },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  upNext: { borderRadius: 22, padding: spacing.lg, gap: 2 },
  eyebrow: { fontWeight: '800', letterSpacing: 0.6, fontSize: 12 },
  frog: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  howRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  howNum: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  deckRow: { flexDirection: 'row', alignItems: 'center', minHeight: 46 },
  deckPress: { flex: 1, flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  topRow: { minHeight: 58 },
  subRow: { minHeight: 46 },
  name: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dash: { width: 8, height: 2, borderRadius: 1, opacity: 0.6 },
  gear: { width: 32, height: 32, alignItems: 'flex-end', justifyContent: 'center' },
  stack: { gap: 22 },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xxl },
  sideColumn: { width: 380, gap: 22 },
  mainColumn: { flex: 1, gap: 22 },
  countHead: { width: 44, textAlign: 'right', fontSize: 12, lineHeight: 16, fontWeight: '700' },
  count: { width: 44, textAlign: 'right', fontSize: 16, lineHeight: 22, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
