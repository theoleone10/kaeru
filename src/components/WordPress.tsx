import * as Haptics from 'expo-haptics';
import { createContext, useContext, type ReactNode } from 'react';
import { Text } from 'react-native';
import { isJapaneseChar } from '../dictionary/dictionary';

/*
 * Press and hold any Japanese word to save it to a deck. Text that can be pressed calls
 * `openWord` with the whole sentence (furigana markup or plain text) and the index of the
 * character under the finger; the word sheet (app/word.tsx) works out the word from there.
 */

/** How long a hold takes on furigana units (Pressable). Plain text spans use the system hold. */
export const WORD_HOLD_MS = 380;

/** A second press this soon after one that opened the sheet is a double tap, not a new word. */
const REOPEN_MS = 500;
let lastOpen = -Infinity;
let sheetOpen = false;

/** The word sheet says when it's showing, so presses behind it don't stack another one. */
export function setWordSheetOpen(open: boolean): void {
  sheetOpen = open;
}

/** Whether a press may open the sheet now (and if so, counts it as the one that did). */
export function claimWordSheet(now = Date.now()): boolean {
  if (sheetOpen || now - lastOpen < REOPEN_MS) return false;
  lastOpen = now;
  return true;
}

export function openWord(markup: string, index: number): void {
  if (!claimWordSheet()) return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
  // The router loads on first use, so plain text components (ui.tsx) don't pull it in.
  void import('expo-router').then(({ router }) => router.push({ pathname: '/word', params: { s: markup, at: String(index) } }));
}

/**
 * Inside a lesson, a plain tap on a word opens the sheet too (the word is what you'd tap there);
 * elsewhere a tap keeps doing what the text sits in, and a hold opens the sheet.
 */
const WordTap = createContext(false);
export const WordTapProvider = WordTap.Provider;
export const useWordTap = () => useContext(WordTap);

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
      out.push(<WordChar key={at} ch={ch} markup={markup} at={at} onPress={opts.onPress} />);
    }
    i += ch.length;
  }
  if (run) out.push(run);
  return out;
}

function WordChar({ ch, markup, at, onPress }: { ch: string; markup: string; at: number; onPress?: () => void }) {
  const tap = useWordTap();
  return (
    <Text onLongPress={() => openWord(markup, at)} onPress={tap ? () => openWord(markup, at) : onPress}>
      {ch}
    </Text>
  );
}
