/**
 * Pure helpers for reading Japanese aloud (no native imports, so tests can use them).
 * The speaking itself is in `speech.ts`.
 */

/** The parts of an expo-speech `Voice` we look at. */
export interface VoiceInfo {
  identifier: string;
  language: string;
  quality?: string;
  name?: string;
}

/** True for a Japanese voice (`ja-JP`, `ja_JP`, `ja`). */
export function isJapaneseVoice(v: Pick<VoiceInfo, 'language'>): boolean {
  return /^ja(?:[-_]|$)/i.test(v.language);
}

/**
 * The Japanese voice to use: an "Enhanced" (downloaded, higher quality) one first,
 * then any Japanese voice. `undefined` when the phone has none.
 */
export function pickJapaneseVoice(voices: readonly VoiceInfo[]): VoiceInfo | undefined {
  const ja = voices.filter(isJapaneseVoice);
  return ja.find((v) => v.quality === 'Enhanced') ?? ja[0];
}

/**
 * Text to hand to the speech engine: furigana markup (`{漢字|かんじ}`) reduced to the written
 * form, the 〜 placeholder dropped, whitespace tidied. The engine reads kanji itself.
 */
export function speechText(text: string): string {
  return text
    .replace(/\{([^|{}]+)\|[^{}]*\}/g, '$1')
    .replace(/[〜～]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
