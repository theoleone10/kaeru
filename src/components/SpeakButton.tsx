import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { speakJapanese, stopSpeaking, useSpeaking, useSpeechAvailable } from '../sound/speech';
import { useApp } from '../state/AppProvider';
import { tapSlop } from '../theme/textScale';
import { Icon } from './Icon';

/**
 * A round speaker button that reads a Japanese sentence aloud with the phone's own voice.
 * Tap again to stop. Hidden when the phone has no Japanese voice.
 */
export function SpeakButton({ text, id, color, size = 36 }: { text: string; id: string; color?: string; size?: number }) {
  const { colors } = useApp();
  const available = useSpeechAvailable();
  const playing = useSpeaking(id);

  // Leaving the sentence (next card, closing the lesson) stops it.
  useEffect(() => () => stopSpeaking(id), [id]);

  if (!available) return null;
  const ink = color ?? colors.accentInk;
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => undefined);
        speakJapanese(text, id);
      }}
      accessibilityRole="button"
      accessibilityLabel={playing ? 'Stop reading aloud' : 'Read aloud'}
      accessibilityHint={playing ? undefined : 'Reads the Japanese sentence aloud'}
      accessibilityState={{ busy: playing }}
      hitSlop={tapSlop(size)}
      style={({ pressed }) => [
        styles.button,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: playing ? colors.accentSoft : 'transparent', opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <Icon name={playing ? 'stop' : 'volume'} size={Math.round(size * (playing ? 0.42 : 0.6))} color={ink} strokeWidth={2.2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
});
