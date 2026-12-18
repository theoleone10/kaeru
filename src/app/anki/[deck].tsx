import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { deleteNote } from '@/anki/notes';
import { cardContent, renderCard } from '@/anki/render';
import {
  ALL_DECKS,
  answerCard,
  buildStudyQueue,
  getStudyCard,
  LEARN_AHEAD_MS,
  learnMoreToday,
  newCardsLeft,
  nextDue,
  replacementCards,
  setCardSuspended,
  topDeckPaths,
  undoAnswer,
  type StudyCard,
} from '@/anki/repo';
import { formatInterval, GRADES, previewGrades, schedulerFor, State, type AnkiSched } from '@/anki/schedule';
import { AnkiCardView } from '@/components/AnkiCardView';
import { Celebration } from '@/components/Celebration';
import { NextUp } from '@/components/DayPlan';
import { Icon } from '@/components/Icon';
import { Button, T } from '@/components/ui';
import { playSound } from '@/sound/sounds';
import { useApp } from '@/state/AppProvider';
import { LIP, radius, spacing } from '@/theme/colors';
import { READABLE_WIDTH, useSidePadding } from '@/theme/layout';
import { useKeys } from '@/web/keys';

/** New cards one tap on "Learn more today" adds. */
const MORE_NEW = 10;

const COUNT_COLORS = { new: '#2F7FC1', learn: '#C8562F', review: '#2E8B3E' };
const GRADE_COLORS: Record<number, { face: string; lip: string }> = {
  1: { face: '#DD4B3E', lip: '#AE3226' },
  2: { face: '#B7791F', lip: '#8A5A0B' },
  3: { face: '#3FA34D', lip: '#2E7D39' },
  4: { face: '#2F7FC1', lip: '#1F5F95' },
};

interface Session {
  queue: number[];
  /** Cards in (re)learning, waiting for their step to come due. */
  learning: { id: number; due: number }[];
  states: Record<number, number>;
  history: { logId: number; cardId: number }[];
}

interface Showing {
  card: StudyCard;
  side: 'question' | 'answer';
  shownAt: number;
  /** Set when the answer is revealed: the result of each button and when it was computed. */
  previews: { at: number; byRating: Record<1 | 2 | 3 | 4, AnkiSched> } | null;
}

/** Take the next card: learning cards that are due, then the main queue, then learning cards due soon. */
async function takeNext(db: SQLiteDatabase, s: Session, now: number): Promise<{ session: Session; card: StudyCard | null }> {
  const learning = [...s.learning].sort((a, b) => a.due - b.due);
  const queue = [...s.queue];
  for (;;) {
    let id: number | undefined;
    if (learning[0] && learning[0].due <= now) id = learning.shift()!.id;
    else if (queue.length) id = queue.shift();
    else if (learning[0] && learning[0].due <= now + LEARN_AHEAD_MS) id = learning.shift()!.id;
    if (id === undefined) return { session: { ...s, queue, learning }, card: null };
    const card = await getStudyCard(db, id);
    if (card) return { session: { ...s, queue, learning }, card };
  }
}

/** Event handlers read the time through this (keeps Date.now() out of render for the compiler lint). */
const clock = () => Date.now();

/** The decks a session covers: one deck (and its subdecks), or every top-level deck for Go on Cards. */
const sessionDecks = async (db: SQLiteDatabase, path: string) => (path === ALL_DECKS ? topDeckPaths(db) : [path]);

function stateKey(s: number | undefined): 'new' | 'learn' | 'review' {
  return s === State.New ? 'new' : s === State.Review ? 'review' : 'learn';
}

export default function AnkiStudy() {
  const barSide = useSidePadding(READABLE_WIDTH + 12, 14);
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { colors, isDark, settings } = useApp();
  const { deck } = useLocalSearchParams<{ deck: string }>();
  const path = decodeURIComponent(deck ?? '');
  const { ankiNewPerDay, ankiMaxReviewsPerDay } = settings;

  const [session, setSession] = useState<Session | null>(null);
  const [showing, setShowing] = useState<Showing | null>(null);
  const [finished, setFinished] = useState<{ next: number | null; newLeft: number } | null>(null);
  /** Bumped to start a new session, e.g. after "Learn more today" lets more new cards in. */
  const [round, setRound] = useState(0);
  const allDecks = path === ALL_DECKS;
  const finish = async (now: number) => {
    const decks = await sessionDecks(db, path);
    const next = (await Promise.all(decks.map((d) => nextDue(db, d, now)))).filter((t): t is number => t != null);
    const newLeft = (await Promise.all(decks.map((d) => newCardsLeft(db, d)))).reduce((a, b) => a + b, 0);
    setFinished({ next: next.length ? Math.min(...next) : null, newLeft });
  };

  const show = async (s: Session) => {
    const now = clock();
    const { session: next, card } = await takeNext(db, s, now);
    setSession(next);
    if (!card) {
      setShowing(null);
      await finish(now);
    } else {
      setFinished(null);
      setShowing({ card, side: 'question', shownAt: clock(), previews: null });
    }
  };

  useEffect(() => {
    let alive = true;
    (async () => {
      const now = clock();
      const limits = { newPerDay: ankiNewPerDay, reviewsPerDay: ankiMaxReviewsPerDay };
      // Every deck: each one's queue in turn, within its own limits.
      const ids = (await Promise.all((await sessionDecks(db, path)).map((d) => buildStudyQueue(db, d, now, limits)))).flat();
      const rows = ids.length ? await db.getAllAsync<{ id: number; state: number }>(`SELECT id, state FROM anki_cards WHERE id IN (${ids.join(',')})`) : [];
      const initial: Session = { queue: ids, learning: [], states: Object.fromEntries(rows.map((r) => [r.id, r.state])), history: [] };
      const { session: next, card } = await takeNext(db, initial, now);
      if (!alive) return;
      setSession(next);
      if (card) setShowing({ card, side: 'question', shownAt: now, previews: null });
      else await finish(now);
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- finish only reads db and path
  }, [db, path, ankiNewPerDay, ankiMaxReviewsPerDay, round]);

  const learnMore = async (extra: number) => {
    await learnMoreToday(db, path, extra, clock(), { newPerDay: ankiNewPerDay, reviewsPerDay: ankiMaxReviewsPerDay });
    setFinished(null);
    setRound((r) => r + 1);
  };

  // Coming back from editing or deleting the card: show its new version, or move on.
  const latest = useRef({ showing, session });
  useEffect(() => {
    latest.current = { showing, session };
  }, [showing, session]);
  const left = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (left.current) {
        const { showing: cur, session: s } = latest.current;
        if (cur && s) {
          getStudyCard(db, cur.card.card.id).then((fresh) => {
            if (!fresh) show(s);
            else setShowing((sh) => (sh && sh.card.card.id === fresh.card.id ? { ...sh, card: fresh } : sh));
          });
        }
      }
      return () => {
        left.current = true;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [db]),
  );

  const studyCard = showing?.card;
  const rendered = useMemo(() => {
    if (!studyCard) return null;
    const card = studyCard;
    const nt = card.notetype;
    const tmpl = nt.isCloze ? nt.templates[0] : nt.templates[card.card.ord];
    if (!tmpl) return { question: '<p>This card’s template is missing.</p>', answer: '' };
    return renderCard(tmpl.qfmt, tmpl.afmt, {
      fields: card.fields,
      ord: card.card.ord,
      isCloze: nt.isCloze,
      tags: card.tags,
      deck: card.deck,
      notetype: nt.name,
      cardName: tmpl.name,
    });
  }, [studyCard]);

  const side = showing?.side;
  const content = useMemo(() => {
    if (!showing || !rendered) return null;
    return cardContent({
      body: side === 'question' ? rendered.question : rendered.answer,
      css: showing.card.notetype.css,
      ord: showing.card.card.ord,
      dark: isDark,
      autoplay: true,
    });
    // Rebuild only when the card, side or theme changes (not when previews are added).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showing?.card, side, rendered, isDark]);

  const reveal = () => {
    if (!showing) return;
    const at = clock();
    setShowing({ ...showing, side: 'answer', previews: { at, byRating: previewGrades(showing.card.card, at, schedulerFor(settings.ankiRetention / 100)) } });
  };

  /** Set while an answer is being saved, so a quick second tap doesn't answer the card twice. */
  const grading = useRef(false);
  const grade = async (rating: 1 | 2 | 3 | 4) => {
    if (!showing?.previews || !session || grading.current) return;
    grading.current = true;
    try {
      const now = clock();
      const after = showing.previews.byRating[rating];
      playSound(rating === 1 ? 'wrong' : 'tap');
      const logId = await answerCard(db, showing.card.card, after, rating, now, Math.min(now - showing.shownAt, 60_000));
      const id = showing.card.card.id;
      const inLearning = after.state === State.Learning || after.state === State.Relearning;
      await show({
        ...session,
        learning: inLearning ? [...session.learning, { id, due: after.due }] : session.learning,
        states: { ...session.states, [id]: after.state },
        history: [...session.history, { logId, cardId: id }],
      });
    } finally {
      grading.current = false;
    }
  };

  const undo = async () => {
    if (!session) return;
    const last = session.history[session.history.length - 1];
    if (!last) return;
    const cardId = await undoAnswer(db, last.logId);
    // Its note was deleted since: nothing to undo, so drop the entry (the next Undo goes further back).
    if (cardId == null) {
      setSession({ ...session, history: session.history.slice(0, -1) });
      return;
    }
    const card = await getStudyCard(db, cardId);
    if (!card) return;
    setSession({
      ...session,
      // Whatever was showing goes back to the front of the queue.
      queue: showing ? [showing.card.card.id, ...session.queue] : session.queue,
      learning: session.learning.filter((p) => p.id !== cardId),
      states: { ...session.states, [cardId]: card.card.state },
      history: session.history.slice(0, -1),
    });
    setFinished(null);
    setShowing({ card, side: 'question', shownAt: clock(), previews: null });
  };

  // Browser keys, as in Anki on a computer: Space or Enter shows the answer (then means Good),
  // 1 to 4 answer Again, Hard, Good, Easy, and Z undoes the last answer.
  const answering = !!showing?.previews;
  useKeys({
    ' ': () => (answering ? void grade(3) : reveal()),
    Enter: () => (answering ? void grade(3) : reveal()),
    '1': answering ? () => void grade(1) : undefined,
    '2': answering ? () => void grade(2) : undefined,
    '3': answering ? () => void grade(3) : undefined,
    '4': answering ? () => void grade(4) : undefined,
    z: () => void undo(),
  });

  const more = () => {
    if (!showing || !session) return;
    Alert.alert('Card', undefined, [
      ...(session.history.length ? [{ text: 'Undo last answer', onPress: undo }] : []),
      { text: 'Edit card', onPress: () => router.push({ pathname: '/anki/note', params: { note: String(showing.card.card.note_id) } }) },
      {
        text: 'Delete note',
        style: 'destructive' as const,
        onPress: () =>
          Alert.alert('Delete this note?', 'Its cards and your progress on them are deleted. This can’t be undone.', [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Delete',
              style: 'destructive',
              onPress: async () => {
                await deleteNote(db, showing.card.card.note_id);
                await show({ ...session, queue: session.queue.filter((id) => id !== showing.card.card.id) });
              },
            },
          ]),
      },
      {
        text: 'Suspend card',
        onPress: async () => {
          const { id, state } = showing.card.card;
          await setCardSuspended(db, id, true);
          // A suspended new card (or review) frees a slot in today's limit: the next card in line takes its place now.
          // In an every-deck session the replacement comes from the card's own top-level deck.
          const extra = await replacementCards(db, allDecks ? showing.card.deck.split('::')[0] : path, clock(), { newPerDay: ankiNewPerDay, reviewsPerDay: ankiMaxReviewsPerDay }, state, (c) => c === id || c in session.states);
          await show({
            ...session,
            queue: [...extra, ...session.queue],
            states: { ...session.states, ...Object.fromEntries(extra.map((c) => [c, state])) },
          });
        },
      },
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  };

  const counts = useMemo(() => {
    const c = { new: 0, learn: 0, review: 0 };
    if (!session) return c;
    c.learn += session.learning.length;
    for (const id of session.queue) c[stateKey(session.states[id])]++;
    if (showing) c[stateKey(showing.card.card.state)]++;
    return c;
  }, [session, showing]);

  const title = allDecks ? 'Cards' : (path.split('::').pop() ?? 'Deck');
  const answered = session?.history.length ?? 0;

  if (finished) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, paddingBottom: insets.bottom }}>
        <Stack.Screen options={{ title }} />
        <Celebration
          title={answered > 0 ? 'Deck cleared!' : 'Nothing due'}
          subtitle={
            finished.next
              ? `Next card due ${new Date(finished.next).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}.`
              : 'Nothing else is scheduled.'
          }
          mood={answered > 0 ? 'cheer' : 'sleep'}
          confetti={answered > 0}
          sound="deck"
          stats={answered > 0 ? [{ label: 'Answered', value: String(answered), tone: 'green' }] : []}
        >
          {finished.newLeft > 0 && !allDecks && (
            <>
              <Button label={`Learn ${Math.min(MORE_NEW, finished.newLeft)} more new cards today`} kind="secondary" onPress={() => learnMore(Math.min(MORE_NEW, finished.newLeft))} />
              <T variant="small" style={{ textAlign: 'center' }}>
                {`${finished.newLeft.toLocaleString()} new left in this deck. Just for today; tomorrow it's back to the usual number.`}
              </T>
            </>
          )}
          {answered > 0 && <Button label="Undo last answer" kind="ghost" onPress={undo} />}
          <NextUp from="cards" />
        </Celebration>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen
        options={{
          title,
          headerRight: () => (
            <Pressable onPress={more} accessibilityRole="button" accessibilityLabel="Card options" hitSlop={10} style={styles.headerBtn}>
              <Icon name="more" size={24} color={colors.text} filled />
            </Pressable>
          ),
        }}
      />
      <View style={styles.counts} accessible accessibilityLabel={`${counts.new} new, ${counts.learn} learning, ${counts.review} to review`}>
        {(['new', 'learn', 'review'] as const).map((k) => (
          <T
            key={k}
            variant="body"
            jp={false}
            color={COUNT_COLORS[k]}
            style={[styles.count, showing && stateKey(showing.card.card.state) === k && { borderBottomColor: COUNT_COLORS[k] }]}
          >
            {counts[k]}
          </T>
        ))}
      </View>

      <View style={{ flex: 1 }}>{content ? <AnkiCardView content={content} /> : null}</View>

      <View style={[styles.bar, { paddingHorizontal: barSide, paddingBottom: insets.bottom + spacing.md, borderTopColor: colors.border, backgroundColor: colors.background }]}>
        {!showing?.previews ? (
          <Button label="Show answer" onPress={reveal} disabled={!showing} haptic={false} />
        ) : (
          <View style={styles.grades}>
            {GRADES.map(({ rating, label }) => {
              const r = rating as 1 | 2 | 3 | 4;
              const interval = formatInterval(showing.previews!.byRating[r].due - showing.previews!.at);
              return (
                <Pressable
                  key={rating}
                  onPress={() => grade(r)}
                  accessibilityRole="button"
                  accessibilityLabel={`${label}, next in ${interval}`}
                  style={styles.grade}
                >
                  {({ pressed }) => (
                    <>
                      <View style={[StyleSheet.absoluteFill, styles.gradeLip, { backgroundColor: GRADE_COLORS[rating].lip }]} />
                      <View style={[styles.gradeFace, { backgroundColor: GRADE_COLORS[rating].face, transform: [{ translateY: pressed ? LIP : 0 }] }]}>
                        <T variant="small" color="#FFFFFF" style={{ fontSize: 12, lineHeight: 16, opacity: 0.9 }} jp={false}>
                          {interval}
                        </T>
                        <T variant="body" color="#FFFFFF" style={{ fontSize: 16, lineHeight: 22, fontWeight: '800' }} numberOfLines={1}>
                          {label}
                        </T>
                      </View>
                    </>
                  )}
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  counts: { flexDirection: 'row', justifyContent: 'center', gap: 22, paddingTop: 6, paddingBottom: spacing.xs },
  count: { fontSize: 16, lineHeight: 22, fontWeight: '700', fontVariant: ['tabular-nums'], borderBottomWidth: 2, borderBottomColor: 'transparent' },
  bar: { paddingHorizontal: 14, paddingTop: 14, borderTopWidth: 1 },
  grades: { flexDirection: 'row', gap: spacing.sm },
  grade: { flex: 1, minHeight: 66 + LIP, paddingBottom: LIP },
  gradeLip: { top: LIP, borderRadius: radius.md },
  // Grows with large text (two lines of it); the padding keeps it off the edges.
  gradeFace: { flexGrow: 1, minHeight: 66, paddingVertical: spacing.xs, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 1 },
});
