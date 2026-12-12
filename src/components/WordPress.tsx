import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Text } from 'react-native';
import { isJapaneseChar } from '../dictionary/dictionary';

/*
 * Press and hold any Japanese word to save it to a deck. Text that can be pressed calls
 * `openWord` with the whole sentence (furigana markup or plain text) and the index of the
 * character under the finger; the word sheet (app/word.tsx) works out the word from there.
 */

/** How long a hold takes on furigana units (Pressable). Plain text spans use the system hold. */
export const WORD_HOLD_MS = 380;

export function openWord(markup: string, index: number): void {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
  // The router loads on first use, so plain text components (ui.tsx) don't pull it in.
  void import('expo-router').then(({ router }) => router.push({ pathname: '/word', params: { s: markup, at: String(index) } }));
}

/** Lets a short tap still reach whatever the text sits in (a row that shows the English, say). */
export interface WordPressOptions {
  onPress?: () => void;
}

/**
 * Plain text as nested Text spans, with each Japanese character holdable. `base` is where `text`
 * starts in `markup` (the sentence handed to the sheet). Goes inside a parent <Text>.
 */
export function holdableSpans(text: string, markup: string, base = 0, opts: WordPressOptions = {}): ReactNode[] {
  const out: ReactNode[] = [];
  let run = '';
  let i = base; // index in UTF-16 units, like String.slice and the dictionary use
  for (const ch of text) {
    if (!isJapaneseChar(ch)) run += ch;
    else {
      if (run) out.push(run);
      run = '';
      const at = i;
      out.push(
        <Text key={at} onLongPress={() => openWord(markup, at)} onPress={opts.onPress}>
          {ch}
        </Text>,
      );
    }
    i += ch.length;
  }
  if (run) out.push(run);
  return out;
}
