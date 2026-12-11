import { useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { SentenceStatus } from '../sentence/repo';
import { targetSpan } from '../sentence/precheck';
import { hintFor } from '../sentence/hints';
import { timeAgo } from '../sentence/beta';
import { STAGES, type PointProgress } from '../srs/pointProgress';
import { useApp } from '../state/AppProvider';
import { FONTS, radius, spacing } from '../theme/colors';
import { maxFontScale } from '../theme/textScale';
import { Icon } from './Icon';
import { Label } from './LessonContent';
import { SpeakButton } from './SpeakButton';
import { Button, Pill, ProgressBar, T } from './ui';

/** A white card with a soft border, for the grammar page's progress and sentence. */
function Card({ label, right, children }: { label: string; right?: ReactNode; children: ReactNode }) {
  const { colors } = useApp();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.cardHead}>
        <Label>{label}</Label>
        {right}
      </View>
      {children}
    </View>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  const { colors } = useApp();
  return (
    <View style={styles.detailRow}>
      <T variant="body" color={colors.textMuted} style={{ fontSize: 15 }} jp={false}>
        {label}
      </T>
      <T variant="body" style={{ fontSize: 15, fontWeight: '700' }} jp={false}>
        {value}
      </T>
    </View>
  );
}

/**
 * One card for where a point stands: its stage on a New → Mastered track, when it's next
 * reviewed, recall and accuracy, with the rarer numbers folded under Details.
 */
export function ProgressCard({
  progress,
  details,
  onAddToReviews,
}: {
  progress: PointProgress;
  details: { label: string; value: string }[];
  onAddToReviews: () => void;
}) {
  const { colors } = useApp();
  const [open, setOpen] = useState(false);
  const p = progress;
  const rule = { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: colors.border };
  return (
    <Card label="Your progress" right={<Pill label={p.badge.label} tone={p.badge.tone} />}>
      <View style={{ gap: 2 }}>
        <T variant="heading" color={p.dueNow ? colors.blueText : colors.text} style={{ fontSize: 22, lineHeight: 28 }} jp={false}>
          {p.head}
        </T>
        <T variant="small" style={{ fontSize: 14, lineHeight: 20 }} jp={false}>
          {p.sub}
        </T>
      </View>

      <View style={styles.track} accessible accessibilityLabel={`Stage: ${STAGES[p.stage]}, ${p.stage + 1} of ${STAGES.length}`}>
        {STAGES.map((label, i) => {
          const reached = i <= p.stage;
          const bar = !reached ? colors.border : p.stage === 3 ? colors.gold : p.paused ? colors.textFaint : colors.accent;
          const current = i === p.stage;
          return (
            <View key={label} style={{ flex: 1, gap: 6 }}>
              <View style={{ height: 8, borderRadius: 4, backgroundColor: bar }} />
              <T variant="small" color={current ? colors.text : colors.textMuted} style={{ fontSize: 12, lineHeight: 16, fontWeight: current ? '800' : '500' }} numberOfLines={1} jp={false}>
                {label}
              </T>
            </View>
          );
        })}
      </View>

      <View style={[styles.numbers, rule]}>
        <View style={{ flex: 1 }}>
          <T variant="heading" style={{ fontSize: 26, lineHeight: 32 }} jp={false}>
            {p.recall === null ? '—' : `${p.recall}%`}
          </T>
          <T variant="small" style={{ fontSize: 13, lineHeight: 18 }} jp={false}>
            Recall right now
          </T>
          {p.recall !== null && (
            <View style={{ marginTop: 6 }}>
              <ProgressBar value={p.recall / 100} height={6} color={colors.blue} />
            </View>
          )}
        </View>
        <View style={{ flex: 1 }}>
          <T variant="heading" style={{ fontSize: 26, lineHeight: 32 }} jp={false}>
            {p.accuracy ? `${p.accuracy.pct}%` : '—'}
          </T>
          <T variant="small" style={{ fontSize: 13, lineHeight: 18 }} jp={false}>
            {p.accuracy ? `Accuracy · ${p.accuracy.correct} of ${p.accuracy.reviews}` : 'Accuracy · no reviews yet'}
          </T>
        </View>
      </View>

      {p.paused && <Button label="Add to reviews" kind="secondary" onPress={onAddToReviews} />}

      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [styles.detailsHead, rule, { opacity: pressed ? 0.6 : 1 }]}
      >
        <T variant="body" color={colors.accentInk} style={{ fontSize: 15, fontWeight: '700' }} jp={false}>
          {open ? 'Hide details' : 'Details'}
        </T>
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
          <Icon name="chevronDown" size={18} color={colors.textFaint} strokeWidth={2.6} />
        </View>
      </Pressable>
      {open && (
        <View style={{ marginTop: -6 }}>
          {details.map((d) => (
            <DetailRow key={d.label} label={d.label} value={d.value} />
          ))}
        </View>
      )}
    </Card>
  );
}

/** A sentence with one span picked out in indigo with a soft underline, like the examples. */
function Highlighted({ text, span }: { text: string; span: [number, number] | null }) {
  const { colors } = useApp();
  const base = { fontSize: 20, lineHeight: 30, color: colors.text, fontFamily: FONTS.jpBold };
  const max = maxFontScale(base.fontSize);
  if (!span)
    return (
      <Text style={base} maxFontSizeMultiplier={max}>
        {text}
      </Text>
    );
  return (
    <Text style={base} maxFontSizeMultiplier={max}>
      {text.slice(0, span[0])}
      <Text style={{ color: colors.accentInk, textDecorationLine: 'underline', textDecorationColor: `${colors.accentInk}66` }}>{text.slice(span[0], span[1])}</Text>
      {text.slice(span[1])}
    </Text>
  );
}

/**
 * The learner's own sentence: the latest one that passed, with the grammar highlighted, or
 * what was off in the last try, and one button to write (another).
 */
export function SentenceCard({
  pointId,
  title,
  status,
  now,
  unavailable,
  onWrite,
}: {
  pointId: string;
  title: string;
  status: SentenceStatus | null;
  now: number;
  /** Sentence checking can't run on this device right now. */
  unavailable: boolean;
  onWrite: () => void;
}) {
  const { colors } = useApp();
  const best = status?.done ? status.best : undefined;
  const done = !!best;
  const last = status?.lastAttempt;
  // A miss only matters if nothing has passed since it.
  const missed = !done && last?.verdict === 'incorrect' ? last : undefined;
  const earned = (
    <View style={[styles.earned, { backgroundColor: colors.correctSoft }]}>
      <Icon name="check" size={14} color={colors.correctText} strokeWidth={3} />
      <T variant="small" color={colors.correctText} style={{ fontSize: 13, fontWeight: '800' }} jp={false}>
        Earned
      </T>
    </View>
  );
  return (
    <Card label="Your sentence" right={done ? earned : undefined}>
      {best ? (
        <View style={{ gap: 2 }}>
          <View style={styles.sentenceRow}>
            <View style={{ flex: 1 }}>
              <Highlighted text={best.sentence} span={targetSpan(pointId, best.sentence)} />
            </View>
            <SpeakButton text={best.sentence} id={`sentence-${pointId}-${best.created_at}`} />
          </View>
          <T variant="small" style={{ fontSize: 13 }} jp={false}>
            {`Checked ${timeAgo(best.created_at, now)}`}
          </T>
        </View>
      ) : missed ? (
        <View style={{ gap: 2 }}>
          <T variant="body" color={colors.textMuted} style={{ fontSize: 17, lineHeight: 26, fontWeight: '700' }}>
            {missed.sentence}
          </T>
          <T variant="small" color={colors.wrongText} style={{ fontSize: 13, lineHeight: 18, fontWeight: '700' }} jp={false}>
            {`Not quite · ${timeAgo(missed.created_at, now)}. ${hintFor(pointId, missed.error_type ?? 'ungrammatical')}`}
          </T>
        </View>
      ) : (
        <T variant="small" style={{ fontSize: 15, lineHeight: 22 }}>
          {`Write your own sentence with ${title} to earn the ✓.`}
        </T>
      )}
      {unavailable ? (
        <T variant="small" color={colors.textFaint} jp={false}>
          Sentence checking isn&apos;t available on this device right now.
        </T>
      ) : (
        <Button label={done ? 'Write another' : missed ? 'Try again' : 'Try a sentence'} kind="secondary" onPress={onWrite} />
      )}
    </Card>
  );
}

export interface MenuItem {
  label: string;
  onPress: () => void;
  destructive?: boolean;
}

/** A ⋯ button for a screen's top bar that opens a small menu under it. */
export function MoreMenu({ items, label = 'More options' }: { items: MenuItem[]; label?: string }) {
  const { colors } = useApp();
  const { width } = useWindowDimensions();
  const button = useRef<View>(null);
  const [anchor, setAnchor] = useState<{ top: number; right: number } | null>(null);
  const open = () => button.current?.measureInWindow((x, y, w, h) => setAnchor({ top: y + h + 4, right: Math.max(spacing.md, width - x - w) }));
  const close = () => setAnchor(null);
  return (
    <>
      <Pressable ref={button} onPress={open} accessibilityRole="button" accessibilityLabel={label} hitSlop={8} style={({ pressed }) => [styles.moreButton, { opacity: pressed ? 0.6 : 1 }]}>
        <Icon name="more" size={22} color={colors.textMuted} />
      </Pressable>
      <Modal visible={anchor !== null} transparent animationType="fade" statusBarTranslucent onRequestClose={close}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close menu" />
        {anchor && (
          <View accessibilityRole="menu" style={[styles.menu, { top: anchor.top, right: anchor.right, backgroundColor: colors.surface, borderColor: colors.border }]}>
            {items.map((item) => (
              <Pressable
                key={item.label}
                accessibilityRole="menuitem"
                onPress={() => {
                  close();
                  item.onPress();
                }}
                style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: colors.surfaceAlt }]}
              >
                <T variant="body" color={item.destructive ? colors.wrongText : colors.text} style={{ fontSize: 15, fontWeight: '700' }} jp={false}>
                  {item.label}
                </T>
              </Pressable>
            ))}
          </View>
        )}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 2, borderRadius: radius.md, padding: spacing.lg, gap: 14 },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  track: { flexDirection: 'row', gap: spacing.xs },
  numbers: { flexDirection: 'row', gap: spacing.md, paddingTop: spacing.md },
  detailsHead: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  earned: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  sentenceRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  moreButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  menu: {
    position: 'absolute',
    minWidth: 210,
    padding: 6,
    borderRadius: radius.md,
    borderWidth: 2,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  menuItem: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.sm },
});
