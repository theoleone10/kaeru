import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { getPoint } from '../content/loader';
import { parseMistake, splitExplanation, splitStructure } from '../content/lessonLayout';
import type { GrammarPoint } from '../content/types';
import { useApp } from '../state/AppProvider';
import { stationOf } from '../content/units';
import { radius, spacing } from '../theme/colors';
import { ExampleSentence } from './Furigana';
import { Icon } from './Icon';
import { SpeakButton } from './SpeakButton';
import { WordTapProvider } from './WordPress';
import { RichText, T } from './ui';

/** How many examples show before "Show more". */
const EXAMPLES_SHOWN = 3;

/** A quiet small-caps label over a section; sections are told apart by space and rules, not boxes. */
export function Label({ children }: { children: string }) {
  const { colors } = useApp();
  return (
    <T variant="small" color={colors.textMuted} jp={false} style={{ fontWeight: '800', letterSpacing: 0.8, marginBottom: spacing.xs }}>
      {children.toUpperCase()}
    </T>
  );
}

const KANA_ONLY = /^[〜～ぁ-ゟ゠-ヿ一-鿿・ー…]+$/;

/** Formula lines as chips: slots on soft chips, the grammar itself on a filled indigo chip. */
function Formula({ point, lines }: { point: GrammarPoint; lines: string[] }) {
  const { colors } = useApp();
  const title = point.title.replace(/[〜～]/g, '');
  return (
    <View style={{ gap: spacing.sm }}>
      {lines.map((line, i) => {
        const parts = line.split(/\s+\+\s+/);
        return (
          <View key={i} style={styles.structureRow}>
            {parts.map((part, j) => {
              const bare = part.trim().replace(/[〜～]/g, '');
              const isGrammar = KANA_ONLY.test(part.trim()) && bare.length > 0 && title.includes(bare);
              return (
                <View key={j} style={styles.structurePart}>
                  {j > 0 && (
                    <T variant="body" color={colors.textFaint} style={{ fontSize: 18, fontWeight: '700' }} jp={false}>
                      +
                    </T>
                  )}
                  {part.trim() === '' ? null : (
                    <View style={[styles.chip, { backgroundColor: isGrammar ? colors.accent : colors.accentSoft }]}>
                      <T variant="body" color={isGrammar ? colors.accentText : colors.accentInk} style={{ fontSize: isGrammar ? 17 : 15, lineHeight: 22, fontWeight: isGrammar ? '800' : '700' }}>
                        {part.trim()}
                      </T>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

/** "Polite: 〜たいです" structure lines as a two-column table. */
function Forms({ rows }: { rows: { label: string; form: string }[] }) {
  const { colors } = useApp();
  return (
    <View style={{ borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: colors.border }}>
      {rows.map((r, i) => (
        <View key={i} style={[styles.formRow, { borderBottomColor: colors.border }]}>
          <T variant="small" style={{ flex: 2, fontSize: 14 }}>
            {r.label}
          </T>
          <T variant="body" style={{ flex: 3, fontSize: 17, fontWeight: '700' }} holdable>
            {r.form}
          </T>
        </View>
      ))}
    </View>
  );
}

/** A text button in the accent colour (Show more, related points). */
function TextLink({ label, onPress, role = 'button' }: { label: string; onPress: () => void; role?: 'button' | 'link' }) {
  const { colors } = useApp();
  return (
    <Pressable onPress={onPress} accessibilityRole={role} hitSlop={6} style={({ pressed }) => [styles.textLink, { opacity: pressed ? 0.6 : 1 }]}>
      <T variant="body" color={colors.accentInk} style={{ fontSize: 15, fontWeight: '700' }}>
        {label}
      </T>
    </Pressable>
  );
}

function Mistakes({ lines }: { lines: string[] }) {
  const { colors } = useApp();
  return (
    <View>
      {lines.map((line, i) => {
        const m = parseMistake(line);
        return (
          <View key={i} style={[styles.row, i < lines.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth * 2, borderBottomColor: colors.border }]}>
            {m.bad ? (
              <View style={styles.pair} accessible accessibilityLabel={`Wrong: ${m.bad}.${m.good ? ` Right: ${m.good}.` : ''}`}>
                <T variant="body" color={colors.wrongText} style={{ fontSize: 17, fontWeight: '700', textDecorationLine: 'line-through' }} holdable>
                  {m.bad}
                </T>
                {m.good ? (
                  <>
                    <Icon name="arrowRight" size={16} color={colors.textFaint} strokeWidth={2.6} />
                    <T variant="body" color={colors.correctText} style={{ fontSize: 17, fontWeight: '700' }} holdable>
                      {m.good}
                    </T>
                  </>
                ) : null}
              </View>
            ) : null}
            {m.note ? (
              <T variant={m.bad ? 'small' : 'body'} style={m.bad ? undefined : { fontSize: 15, lineHeight: 22 }} holdable>
                {m.note}
              </T>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

/** Extra explanation, nuances and comparisons, folded away until asked for. */
function GoodToKnow({ more, nuances, comparisons }: { more: string[]; nuances: string[]; comparisons: { id: string; note: string }[] }) {
  const { colors } = useApp();
  const [open, setOpen] = useState(false);
  const count = more.length + nuances.length + comparisons.length;
  if (count === 0) return null;
  const rule = { borderColor: colors.border };
  return (
    <View style={[styles.fold, rule]}>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [styles.foldHead, { opacity: pressed ? 0.6 : 1 }]}
      >
        <T variant="body" style={{ flex: 1, fontWeight: '700' }} jp={false}>
          Good to know{' '}
          <T variant="body" color={colors.textFaint} jp={false}>
            {`· ${count} ${count === 1 ? 'note' : 'notes'}`}
          </T>
        </T>
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
          <Icon name="chevronDown" size={18} color={colors.textFaint} strokeWidth={2.6} />
        </View>
      </Pressable>
      {open && (
        <View style={{ gap: spacing.md, paddingBottom: spacing.md }}>
          {more.length > 0 && <RichText text={more.join('\n\n')} holdable />}
          {nuances.map((n, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: spacing.sm }}>
              <T variant="body" color={colors.textFaint} jp={false}>
                •
              </T>
              <T variant="body" style={{ flex: 1, fontSize: 15, lineHeight: 22 }} holdable>
                {n}
              </T>
            </View>
          ))}
          {comparisons.map((c) => {
            const p = getPoint(c.id);
            if (!p) return null;
            return (
              <Pressable key={c.id} onPress={() => router.push(`/grammar/${c.id}?view=1`)} accessibilityRole="link" style={({ pressed }) => [styles.compare, { opacity: pressed ? 0.6 : 1 }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <T variant="body" color={colors.accentInk} style={{ fontWeight: '700' }}>
                    {`vs. ${p.title}`}
                  </T>
                  <T variant="small">{c.note}</T>
                </View>
                <Icon name="chevronRight" size={18} color={colors.textFaint} strokeWidth={2.6} />
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

/** "Show English" for the examples, as a small pill like the furigana switch. */
function EnglishSwitch({ on, onPress }: { on: boolean; onPress: () => void }) {
  const { colors } = useApp();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel="Show English"
      hitSlop={6}
      style={({ pressed }) => [
        styles.englishSwitch,
        { borderColor: on ? colors.accentInk : colors.border, backgroundColor: on ? colors.accentSoft : 'transparent', opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <T variant="small" color={on ? colors.accentInk : colors.textMuted} style={{ fontSize: 13, fontWeight: '700' }} jp={false}>
        {on ? 'Hide English' : 'Show English'}
      </T>
    </Pressable>
  );
}

/** The furigana switch as a small pill, for a screen's top bar. */
export function FuriganaToggle() {
  const { settings, updateSettings, colors } = useApp();
  const on = settings.furigana;
  return (
    <Pressable
      onPress={() => updateSettings({ furigana: !on })}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel="Show furigana"
      hitSlop={6}
      style={({ pressed }) => [
        styles.furi,
        { borderColor: on ? colors.accentInk : colors.border, backgroundColor: on ? colors.accentSoft : 'transparent', opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <T variant="small" color={on ? colors.accentInk : colors.textMuted} style={{ fontWeight: '700' }}>
        ふりがな
      </T>
    </Pressable>
  );
}

/**
 * Full lesson content for a grammar point (used by lessons and the grammar detail screen).
 * One flat column: the rule, examples, mistakes, then extra notes folded away.
 * `kicker` picks the small line over the title; `afterHeader` goes between the title and the lesson (the grammar page's progress).
 */
export function LessonContent({
  point,
  kicker = 'station',
  afterHeader,
  afterExamples,
  hideEnglish = false,
  tapToAdd = false,
}: {
  point: GrammarPoint;
  kicker?: 'station' | 'new';
  afterHeader?: ReactNode;
  /** Goes right under the examples (the grammar page's sentence card). */
  afterExamples?: ReactNode;
  /** Examples start with their English hidden, shown by tapping a sentence or the Show English switch (the grammar page, to test yourself). */
  hideEnglish?: boolean;
  /** A tap on any Japanese word opens the add-to-deck sheet (in a lesson; elsewhere it takes a hold). */
  tapToAdd?: boolean;
}) {
  const { colors, lines } = useApp();
  const [allExamples, setAllExamples] = useState(false);
  const [allEnglish, setAllEnglish] = useState(false);
  const [opened, setOpened] = useState<ReadonlySet<string>>(() => new Set());
  const station = stationOf(point.id);
  const line = lines[point.level] ?? lines.N5;
  const label = [
    point.level,
    station ? `Unit ${station.unit}` : null,
    kicker === 'new' ? 'New grammar' : station ? `Station ${station.number}` : null,
    point.formality && point.formality !== 'neutral' ? point.formality[0].toUpperCase() + point.formality.slice(1) : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const { formula, forms } = splitStructure(point.structure);
  const { lead, more } = splitExplanation(point.explanation);
  const hidden = point.examples.length - EXAMPLES_SHOWN;
  const examples = allExamples || hidden <= 0 ? point.examples : point.examples.slice(0, EXAMPLES_SHOWN);
  const related = point.related_ids.map(getPoint).filter((p): p is GrammarPoint => !!p);

  return (
    <WordTapProvider value={tapToAdd}>
      <View style={{ gap: 28 }}>
      <View style={{ gap: 2 }}>
        <T variant="small" color={line.ink} style={{ fontWeight: '700' }} jp={false}>
          {label}
        </T>
        <T variant="title" style={{ fontSize: 36, lineHeight: 46 }} holdable>
          {point.title}
        </T>
        <T variant="muted" style={{ fontSize: 18, lineHeight: 24, fontWeight: '700' }}>
          {point.meaning}
        </T>
      </View>

      {afterHeader}

      <View style={{ gap: 14 }}>
        <Formula point={point} lines={formula} />
        {lead ? <RichText text={lead} holdable /> : null}
        {forms.length > 0 && <Forms rows={forms} />}
      </View>

      <View>
        {hideEnglish ? (
          <View style={styles.labelRow}>
            <Label>Examples</Label>
            <EnglishSwitch
              on={allEnglish}
              onPress={() => {
                setAllEnglish((a) => !a);
                setOpened(new Set());
              }}
            />
          </View>
        ) : (
          <Label>Examples</Label>
        )}
        {tapToAdd && (
          <T variant="small" jp={false} style={{ marginBottom: 4 }}>
            Tap any Japanese word to add it to a deck.
          </T>
        )}
        {examples.map((ex, i) => {
          const rowStyle = [styles.row, { borderBottomColor: colors.border }, i < examples.length - 1 || hidden > 0 ? styles.ruled : null];
          if (!hideEnglish) {
            return (
              <View key={ex.id} style={rowStyle}>
                <View style={styles.sentenceRow}>
                  <View style={{ flex: 1 }}>
                    <ExampleSentence example={ex} size={20} />
                  </View>
                  <SpeakButton text={ex.japanese} id={ex.id} />
                </View>
                <T variant="small" style={{ fontSize: 14, lineHeight: 20 }}>
                  {ex.english}
                </T>
              </View>
            );
          }
          const shown = allEnglish || opened.has(ex.id);
          const toggle = () =>
            setOpened((o) => {
              const next = new Set(o);
              if (next.has(ex.id)) next.delete(ex.id);
              else next.add(ex.id);
              return next;
            });
          return (
            <Pressable
              key={ex.id}
              onPress={toggle}
              disabled={allEnglish}
              accessibilityRole="button"
              accessibilityState={{ expanded: shown }}
              accessibilityHint={shown ? undefined : 'Shows the English'}
              style={({ pressed }) => [...rowStyle, { opacity: pressed ? 0.7 : 1 }]}
            >
              <View style={styles.sentenceRow}>
                <View style={{ flex: 1 }}>
                  {/* A tap on a word still shows the English; a long press saves the word. */}
                  <ExampleSentence example={ex} size={20} onPress={allEnglish ? undefined : toggle} />
                </View>
                <SpeakButton text={ex.japanese} id={ex.id} />
              </View>
              <T variant="small" color={shown ? colors.textMuted : colors.textFaint} style={{ fontSize: 14, lineHeight: 20 }} jp={shown ? undefined : false}>
                {shown ? ex.english : 'Tap to see the English'}
              </T>
            </Pressable>
          );
        })}
        {hidden > 0 && <TextLink label={allExamples ? 'Show fewer' : `Show ${hidden} more ${hidden === 1 ? 'example' : 'examples'}`} onPress={() => setAllExamples((a) => !a)} />}
      </View>

      {afterExamples}

      {point.common_mistakes.length > 0 && (
        <View>
          <Label>Watch out</Label>
          <Mistakes lines={point.common_mistakes} />
        </View>
      )}

      <GoodToKnow more={more} nuances={point.nuances} comparisons={point.comparisons ?? []} />

      {related.length > 0 && (
        <View style={styles.related}>
          <T variant="small" color={colors.textMuted} jp={false} style={{ fontWeight: '800', letterSpacing: 0.8 }}>
            RELATED
          </T>
          {related.map((p) => (
            <TextLink key={p.id} label={p.title} role="link" onPress={() => router.push(`/grammar/${p.id}?view=1`)} />
          ))}
        </View>
      )}
      </View>
    </WordTapProvider>
  );
}

const styles = StyleSheet.create({
  structureRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, flexShrink: 1 },
  // One "+ chip" pair. It must not wrap internally, or the "+" and its chip split onto two lines;
  // the outer row does the wrapping. maxWidth lets a very long chip wrap its own text instead.
  structurePart: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, maxWidth: '100%' },
  chip: { minHeight: 34, paddingHorizontal: 12, paddingVertical: 5, borderRadius: radius.sm, justifyContent: 'center', flexShrink: 1 },
  formRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth * 2 },
  row: { paddingVertical: 10, gap: 2 },
  // The sentence with its speaker button on the right, at the first line's height.
  sentenceRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  ruled: { borderBottomWidth: StyleSheet.hairlineWidth * 2 },
  pair: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  textLink: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  fold: { borderTopWidth: StyleSheet.hairlineWidth * 2, borderBottomWidth: StyleSheet.hairlineWidth * 2 },
  foldHead: { flexDirection: 'row', alignItems: 'center', minHeight: 52, gap: spacing.sm },
  compare: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48 },
  related: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.lg },
  furi: { minHeight: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  englishSwitch: { minHeight: 32, paddingHorizontal: 12, borderRadius: 16, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
});
