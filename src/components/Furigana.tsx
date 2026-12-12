import { memo, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { clusters, parseFurigana, plainText, splitCloze, takeLeadingPunctuation, type RubyToken } from '../content/furigana';
import type { Example } from '../content/types';
import { isJapaneseChar } from '../dictionary/dictionary';
import { useApp } from '../state/AppProvider';
import { FONTS } from '../theme/colors';
import { maxFontScale } from '../theme/textScale';
import { useTextScale } from '../theme/useTextScale';
import { holdableSpans, openWord, useWordTap, WORD_HOLD_MS } from './WordPress';

interface Sizing {
  size: number;
}

/**
 * Press-and-hold for a run of ruby units: `markup` is the whole sentence handed to the word
 * sheet, `base` where these tokens start in it. `onPress` passes a short tap on to the parent.
 */
interface Hold {
  markup: string;
  base: number;
  onPress?: () => void;
}

function RubyUnits({ tokens, showFurigana, size, color, mutedColor, hold }: { tokens: RubyToken[]; showFurigana: boolean; size: number; color: string; mutedColor: string; hold?: Hold }) {
  const { colors } = useApp();
  const tap = useWordTap();
  const rubySize = Math.round(size * 0.5);
  // Furigana grows exactly as much as the text under it, so the two stay lined up.
  const max = maxFontScale(size);
  const unit = (u: RubyToken, key: number, at: number) => {
    const body = (
      <>
        {showFurigana && (
          <Text style={{ fontSize: rubySize, lineHeight: rubySize + 3, color: mutedColor, fontFamily: FONTS.jpBold }} numberOfLines={1} maxFontSizeMultiplier={max}>
            {u.reading ?? ' '}
          </Text>
        )}
        <Text style={{ fontSize: size, lineHeight: size * 1.35, color, fontFamily: FONTS.jpBold }} maxFontSizeMultiplier={max}>
          {u.text}
        </Text>
      </>
    );
    if (!hold || !isJapaneseChar(u.text[0])) {
      return (
        <View key={key} style={styles.unit}>
          {body}
        </View>
      );
    }
    return (
      <Pressable
        key={key}
        accessible={false}
        onLongPress={() => openWord(hold.markup, at)}
        onPress={tap ? () => openWord(hold.markup, at) : hold.onPress}
        delayLongPress={WORD_HOLD_MS}
        style={({ pressed }) => [styles.unit, pressed && { backgroundColor: colors.accentSoft, borderRadius: 4 }]}
      >
        {body}
      </Pressable>
    );
  };
  const placed = placeUnits(tokens, hold?.base ?? 0);
  return (
    <>
      {placed.map((c, i) =>
        c.length === 1 ? (
          unit(c[0].u, i, c[0].at)
        ) : (
          <View key={i} style={styles.cluster}>
            {c.map(({ u, at }, j) => unit(u, j, at))}
          </View>
        ),
      )}
    </>
  );
}

/**
 * The line-break clusters of `tokens`, each unit with where its own text starts in the sentence
 * (`base` is where the tokens start). Each unit needs its own offset: an opening bracket shares a
 * cluster with the next character, and pressing 出 in 「出ていけ」 must send 出's index, not 「's.
 */
export function placeUnits(tokens: RubyToken[], base: number): { u: RubyToken; at: number }[][] {
  const placed: { u: RubyToken; at: number }[][] = [];
  let pos = base;
  for (const cluster of clusters(tokens)) {
    placed.push(
      cluster.map((u) => {
        const at = pos;
        pos += u.text.length;
        return { u, at };
      }),
    );
  }
  return placed;
}

/** Where a slice of a sentence's tokens starts, for `hold`. */
const holdAt = (markup: string, base: number, onPress?: () => void): Hold => ({ markup, base, onPress });
const len = (tokens: RubyToken[]) => plainText(tokens).length;

/** A Japanese sentence with optional furigana above kanji. */
export const FuriganaText = memo(function FuriganaText({
  markup,
  size = 22,
  showFurigana,
  holdable = true,
  onPress,
}: { markup: string; showFurigana?: boolean; /** Press and hold a word to save it (default on). */ holdable?: boolean; onPress?: () => void } & Partial<Sizing>) {
  const { colors, settings } = useApp();
  const show = showFurigana ?? settings.furigana;
  if (!show) {
    const text = plainText(parseFurigana(markup));
    return (
      <Text style={{ fontSize: size, lineHeight: size * 1.45, color: colors.text, fontFamily: FONTS.jpBold }} maxFontSizeMultiplier={maxFontScale(size)} onPress={onPress}>
        {holdable ? holdableSpans(text, markup, 0, { onPress }) : text}
      </Text>
    );
  }
  return (
    <View style={styles.row}>
      <RubyUnits tokens={parseFurigana(markup)} showFurigana size={size} color={colors.text} mutedColor={colors.textMuted} hold={holdable ? holdAt(markup, 0, onPress) : undefined} />
    </View>
  );
});

/**
 * An example sentence with its grammar (the cloze target) picked out in indigo with a soft underline,
 * for lessons and the grammar page. Falls back to the plain sentence when the target can't be found.
 */
export const ExampleSentence = memo(function ExampleSentence({ example, size = 20, onPress }: { example: Example; size?: number; /** A short tap on the sentence (long presses save words). */ onPress?: () => void }) {
  const { colors, settings } = useApp();
  const markup = example.furigana;
  const tokens = parseFurigana(markup);
  const split = splitCloze(tokens, example.cloze_target, example.cloze_occurrence ?? 1);
  if (!split) return <FuriganaText markup={markup} size={size} onPress={onPress} />;
  const show = settings.furigana;
  const underline = `${colors.accentInk}66`;
  const b = len(split.before);
  const a = b + len(split.blank);
  if (!show) {
    const text = (list: RubyToken[]) => list.map((t) => t.text).join('');
    return (
      <Text style={{ fontSize: size, lineHeight: size * 1.5, color: colors.text, fontFamily: FONTS.jpBold }} maxFontSizeMultiplier={maxFontScale(size)} onPress={onPress}>
        {holdableSpans(text(split.before), markup, 0, { onPress })}
        <Text style={{ color: colors.accentInk, textDecorationLine: 'underline', textDecorationColor: underline }}>{holdableSpans(text(split.blank), markup, b, { onPress })}</Text>
        {holdableSpans(text(split.after), markup, a, { onPress })}
      </Text>
    );
  }
  const common = { showFurigana: true, size, mutedColor: colors.textMuted };
  const [lead, rest] = takeLeadingPunctuation(split.after);
  return (
    <View style={styles.row}>
      <RubyUnits tokens={split.before} {...common} color={colors.text} hold={holdAt(markup, 0, onPress)} />
      <View style={styles.cluster}>
        <View style={[styles.row, { borderBottomWidth: 2, borderBottomColor: underline }]}>
          <RubyUnits tokens={split.blank} {...common} color={colors.accentInk} hold={holdAt(markup, b, onPress)} />
        </View>
        <RubyUnits tokens={lead} {...common} color={colors.text} hold={holdAt(markup, a, onPress)} />
      </View>
      <RubyUnits tokens={rest} {...common} color={colors.text} hold={holdAt(markup, a + len(lead), onPress)} />
    </View>
  );
});

export type BlankState = 'empty' | 'correct' | 'wrong' | 'revealed';

/**
 * Cloze sentence. The blank shows a placeholder (or `typed`, the answer as it's being
 * typed), or once answered, the target grammar highlighted as correct / wrong.
 */
export function ClozeSentence({ example, state, size = 24, typed }: { example: Example; state: BlankState; size?: number; typed?: string }) {
  const { colors, settings } = useApp();
  // The blank is drawn in points, so it grows with the text around it.
  const k = useTextScale(size);
  const split = splitCloze(parseFurigana(example.furigana), example.cloze_target, example.cloze_occurrence ?? 1);
  // Words can be saved once the answer is out; before that the sheet would show the answer.
  const answered = state !== 'empty';
  if (!split) return <FuriganaText markup={example.furigana} size={size} holdable={answered} />;

  const show = settings.furigana;
  const common = { showFurigana: show, size, mutedColor: colors.textMuted };
  const markup = example.furigana;
  const b = len(split.before);
  const a = b + len(split.blank);
  const hold = (base: number) => (answered ? holdAt(markup, base) : undefined);
  const max = maxFontScale(size);
  let blank: ReactNode;
  if (state === 'empty') {
    const width = Math.max(2, [...example.cloze_target].length) * size * 0.9 * k;
    const height = size * 1.35 * k;
    blank = (
      <View style={styles.unit}>
        {show && (
          <Text style={{ fontSize: size * 0.5, lineHeight: size * 0.5 + 3 }} maxFontSizeMultiplier={max}>
            {' '}
          </Text>
        )}
        {typed ? (
          <View style={[styles.blank, { minWidth: width, height, borderBottomColor: colors.accentInk, paddingHorizontal: 2, alignItems: 'center' }]}>
            <Text style={{ fontSize: size, lineHeight: size * 1.35, color: colors.accentInk, fontFamily: FONTS.jpBold }} numberOfLines={1} maxFontSizeMultiplier={max}>
              {typed}
            </Text>
          </View>
        ) : (
          <View style={[styles.blank, { width, height, borderBottomColor: colors.accentInk }]} />
        )}
      </View>
    );
  } else {
    const line = state === 'correct' ? colors.correct : state === 'wrong' ? colors.wrong : colors.accent;
    const ink = state === 'correct' ? colors.correctText : state === 'wrong' ? colors.wrongText : colors.accentInk;
    blank = (
      <View style={[styles.row, { borderBottomWidth: 3, borderBottomColor: line, paddingHorizontal: 2, marginHorizontal: 2 }]}>
        <RubyUnits tokens={split.blank} {...common} color={ink} hold={hold(b)} />
      </View>
    );
  }

  // Keep punctuation right after the blank on the same line as the blank.
  const [lead, rest] = takeLeadingPunctuation(split.after);
  return (
    <View style={styles.row} accessibilityLabel={example.japanese.replace(example.cloze_target, '（　）')}>
      <RubyUnits tokens={split.before} {...common} color={colors.text} hold={hold(0)} />
      <View style={styles.cluster}>
        {blank}
        <RubyUnits tokens={lead} {...common} color={colors.text} hold={hold(a)} />
      </View>
      <RubyUnits tokens={rest} {...common} color={colors.text} hold={hold(a + len(lead))} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end' },
  unit: { alignItems: 'center' },
  cluster: { flexDirection: 'row', alignItems: 'flex-end' },
  blank: { borderBottomWidth: 3, marginHorizontal: 4 },
});
