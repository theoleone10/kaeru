import { router, Stack, useLocalSearchParams } from 'expo-router';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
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
  const point = getPoint(id);
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior="padding"
      keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
    >
      <Stack.Screen options={{ title: '' }} />
      {point ? (
        <SentenceWriter point={point} source="point" bottomInset={insets.bottom} onDone={() => router.back()} />
      ) : (
        <View style={{ padding: 20 }}>
          <T variant="body">Grammar point not found.</T>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}
