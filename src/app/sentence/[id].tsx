import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SentenceWriter } from '@/components/SentenceWriter';
import { T } from '@/components/ui';
import { getPoint } from '@/content/loader';
import { useApp } from '@/state/AppProvider';

/** Try a sentence again from a grammar point's screen. */
export default function TrySentence() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useApp();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  // On iOS `presentation: 'modal'` (pageSheet), the modal starts below the screen top and has a
  // native header, so KeyboardAvoidingView needs the exact top offset to sit flush above the keyboard.
  const [keyboardOffset, setKeyboardOffset] = useState(
    Platform.OS === 'ios' ? (Platform.isPad ? 60 : 120) : 0,
  );
  const point = getPoint(id);

  return (
    <View
      style={{ flex: 1, backgroundColor: colors.background }}
      onLayout={(e) => {
        if (Platform.OS !== 'ios' || Platform.isPad) return;
        const height = e.nativeEvent.layout.height;
        if (height <= 0) return;
        const next = Math.round(windowHeight - height);
        if (next >= 0 && next < windowHeight * 0.4 && next !== keyboardOffset) {
          setKeyboardOffset(next);
        }
      }}
    >
      <Stack.Screen options={{ title: '' }} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={keyboardOffset}>
        {point ? (
          <SentenceWriter point={point} source="point" bottomInset={insets.bottom} onDone={() => router.back()} />
        ) : (
          <View style={{ padding: 20 }}>
            <T variant="body">Grammar point not found.</T>
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}
