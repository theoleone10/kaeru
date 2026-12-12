import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getPointLogs } from '../db/repo';
import { nextReviewIn } from '../srs/pointProgress';
import { goldSince, stampCode, type StampEntry } from '../stamps/stamps';
import { useApp, useNow } from '../state/AppProvider';
import { LEVEL_COLORS, light, radius, spacing } from '../theme/colors';
import { READABLE_WIDTH } from '../theme/layout';
import { shareCard } from './ShareMilestone';
import { Stamp } from './Stamp';
import { Button, Pill, T } from './ui';

function day(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' as const } : null) });
}

function Fact({ label, value, first }: { label: string; value: string; first?: boolean }) {
  const { colors } = useApp();
  return (
    <View style={[styles.fact, { borderTopColor: colors.border, borderTopWidth: first ? 0 : StyleSheet.hairlineWidth * 2 }]}>
      <T variant="body" style={{ fontWeight: '600' }}>
        {label}
      </T>
      <T variant="body" color={colors.textMuted} style={{ flexShrink: 1, textAlign: 'right' }}>
        {value}
      </T>
    </View>
  );
}

/** What a stamp means, opened by tapping it in the stamp book: its stop, its state and what to do next. */
export function StampSheet({ entry, onClose }: { entry: StampEntry | null; onClose: () => void }) {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { colors, lines, cardsById } = useApp();
  const [goldFor, setGoldFor] = useState<{ id: string; value: { at: number; reviews: number } | null } | null>(null);
  const now = useNow();
  const [busy, setBusy] = useState(false);
  const picture = useRef<View>(null);
  const id = entry?.station.point.id;
  const card = id ? cardsById.get(id) : undefined;

  const gold = goldFor && goldFor.id === id ? goldFor.value : null;

  useEffect(() => {
    if (!id || !card || entry?.state !== 'gold') return;
    let live = true;
    getPointLogs(db, id)
      .then((logs) => live && setGoldFor({ id, value: goldSince(logs, card) }))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [db, id, card, entry?.state]);

  if (!entry) return null;
  const { station, state } = entry;
  const point = station.point;
  const code = stampCode(station);
  const line = lines[point.level]?.line ?? colors.accent;
  const open = (path: () => void) => {
    onClose();
    path();
  };
  const share = async () => {
    if (!picture.current || busy) return;
    setBusy(true);
    try {
      await shareCard(picture.current, `${point.title}, stop ${station.number} on the ${point.level} line, stamped in Kaeru.`);
    } catch (e) {
      console.warn('Could not share the stamp', e);
    } finally {
      setBusy(false);
    }
  };

  const pill =
    state === 'gold' ? (
      <Pill label="Gold" tone="gold" />
    ) : state === 'fading' ? (
      <Pill label="Fading" tone="notice" />
    ) : state === 'ahead' ? (
      <Pill label="Ahead" />
    ) : (
      <Pill label="Stamped" tone="green" />
    );

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(16,19,31,0.45)' }]} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
      <View style={styles.dock} pointerEvents="box-none">
        <View accessibilityViewIsModal style={[styles.sheet, { backgroundColor: colors.background, paddingBottom: insets.bottom + spacing.lg }]}>
          <View style={[styles.grabber, { backgroundColor: colors.borderStrong }]} />
          <View style={styles.head}>
            <Stamp code={code} title={point.title} state={state} color={line} size={112} tilt={-6} />
            <View style={{ flex: 1, gap: 4 }}>
              <T variant="title" numberOfLines={2} style={{ fontSize: 30, lineHeight: 38 }}>
                {point.title}
              </T>
              <T variant="muted">{point.meaning}</T>
              <View style={{ flexDirection: 'row' }}>{pill}</View>
            </View>
          </View>

          {state === 'fading' && <T variant="muted">It’s due for review, so the stamp is fading. One review makes it bright again.</T>}
          {state === 'ahead' && <T variant="muted">{`Stop ${station.number} on the ${point.level} line. Its stamp comes with its lesson.`}</T>}
          {(state === 'gold' || state === 'stamped') && (
            <View style={[styles.facts, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Fact first label="Stamped" value={entry.stampedAt ? day(entry.stampedAt) : 'Already known'} />
              {state === 'gold' && gold && <Fact label="Gold since" value={`${day(gold.at)}, after ${gold.reviews} ${gold.reviews === 1 ? 'review' : 'reviews'}`} />}
              {state === 'stamped' && card && !card.suspended && <Fact label="Next review" value={nextReviewIn(card.due, now)} />}
              {state === 'stamped' && <Fact label="Gold" value="Once you’ve mastered it" />}
            </View>
          )}

          {state === 'fading' ? (
            <Button label="Relight this stamp" kind="review" onPress={() => open(() => router.push({ pathname: '/review', params: { id: point.id } }))} />
          ) : state === 'gold' && Platform.OS !== 'web' ? (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button label="Open stop" kind="secondary" style={{ flex: 1 }} onPress={() => open(() => router.push(`/grammar/${point.id}`))} />
              <Button label="Share stamp" loading={busy} style={{ flex: 1 }} onPress={share} />
            </View>
          ) : (
            <Button label="Open stop" kind="secondary" onPress={() => open(() => router.push(`/grammar/${point.id}`))} />
          )}
        </View>
      </View>

      {state === 'gold' && Platform.OS !== 'web' && (
        // The picture that's shared: drawn off screen, always in the light palette.
        <View style={styles.offscreen} pointerEvents="none">
          <View ref={picture} collapsable={false} style={[styles.picture, { backgroundColor: light.background }]}>
            <Stamp code={code} title={point.title} state="gold" color={LEVEL_COLORS[point.level]?.line ?? light.accent} size={200} tilt={-6} palette={light} />
            <T variant="title" color={light.text} style={{ textAlign: 'center', fontSize: 30, lineHeight: 38 }}>
              {point.title}
            </T>
            <T variant="muted" color={light.textMuted} style={{ textAlign: 'center' }}>
              {`Gold on the ${point.level} line · Kaeru`}
            </T>
          </View>
        </View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  dock: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: {
    width: '100%',
    maxWidth: READABLE_WIDTH,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    gap: spacing.lg,
  },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, marginBottom: spacing.xs },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  facts: { borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth * 2, paddingHorizontal: spacing.lg },
  fact: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md, paddingVertical: 14 },
  offscreen: { position: 'absolute', left: -2000, top: 0 },
  picture: { width: 360, padding: 32, gap: 14, alignItems: 'center' },
});
