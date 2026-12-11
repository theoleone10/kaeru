import { setAudioModeAsync } from 'expo-audio';
import * as Speech from 'expo-speech';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { applyEffectsAudioMode } from './sounds';
import { pickJapaneseVoice, speechText } from './speechText';

/**
 * Sentence audio with the phone's own Japanese voice (free, offline, nothing to download).
 * One sentence at a time: starting another one stops the first. Never throws.
 */

/** A touch slower than normal, for learners. */
const RATE = 0.9;

let voice: Promise<string | null> | null = null;

/**
 * The Japanese voice's identifier (an Enhanced one when the phone has it), `null` when there's
 * no Japanese voice. Looked up once.
 */
function japaneseVoice(): Promise<string | null> {
  voice ??= Speech.getAvailableVoicesAsync()
    .then((voices) => pickJapaneseVoice(voices)?.identifier ?? null)
    .catch(() => null);
  return voice;
}

// What's speaking now, so each speaker button can show whether it's the one playing.
let speakingKey: string | null = null;
const listeners = new Set<() => void>();

function setSpeaking(key: string | null): void {
  if (speakingKey === key) return;
  speakingKey = key;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** True while the sentence started with `key` is being read. */
export function useSpeaking(key: string): boolean {
  return useSyncExternalStore(
    subscribe,
    () => speakingKey === key,
    () => false,
  );
}

/**
 * Whether sentence audio can work on this phone. iOS always has a Japanese voice; on Android
 * and the web it depends on the installed voices, so the speaker button hides without one.
 */
export function useSpeechAvailable(): boolean {
  const [available, setAvailable] = useState(Platform.OS === 'ios');
  useEffect(() => {
    if (Platform.OS === 'ios') return;
    let live = true;
    japaneseVoice().then((v) => live && setAvailable(v !== null));
    return () => {
      live = false;
    };
  }, []);
  return available;
}

/** Back to the effects' audio mode once the sentence is over (iOS). */
function finished(key: string): void {
  if (speakingKey !== key) return;
  setSpeaking(null);
  if (Platform.OS === 'ios') applyEffectsAudioMode();
}

/** Stop the sentence being read (only if it's the one started with `key`, when given). */
export function stopSpeaking(key?: string): void {
  if (speakingKey === null || (key !== undefined && speakingKey !== key)) return;
  setSpeaking(null);
  Speech.stop().catch(() => undefined);
  if (Platform.OS === 'ios') applyEffectsAudioMode();
}

/**
 * Read `text` aloud in Japanese. `key` names the sentence (its example id) for `useSpeaking`.
 * Tapping the sentence that's playing stops it.
 */
export async function speakJapanese(text: string, key: string): Promise<void> {
  const say = speechText(text);
  if (!say) return;
  if (speakingKey === key) {
    stopSpeaking();
    return;
  }
  try {
    if (speakingKey !== null) await Speech.stop();
    setSpeaking(key);
    if (Platform.OS === 'ios') {
      // Effects stay quiet on silent, but a sentence the learner asked to hear should play.
      // Duck (not stop) their podcast or music while it speaks.
      await setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers', shouldPlayInBackground: false }).catch(() => undefined);
    }
    const id = await japaneseVoice();
    // The voice lookup can take a moment: skip if another sentence started (or this was stopped) meanwhile.
    if (speakingKey !== key) return;
    Speech.speak(say, {
      language: 'ja-JP',
      voice: id ?? undefined,
      rate: RATE,
      onDone: () => finished(key),
      onStopped: () => finished(key),
      onError: () => finished(key),
    });
  } catch {
    finished(key);
  }
}
