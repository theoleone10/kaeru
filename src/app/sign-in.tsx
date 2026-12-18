import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { Mascot } from '@/components/Mascot';
import { LegalNote, SignInOptions } from '@/components/SignInOptions';
import { T } from '@/components/ui';
import { useApp } from '@/state/AppProvider';
import { spacing } from '@/theme/colors';
import { READABLE_WIDTH, useSidePadding } from '@/theme/layout';
import { ANOTHER_DEVICE, ON_THIS_DEVICE } from '@/platform/device';

/** Sign in later, from Settings, after starting without an account. */
export default function SignIn() {
  const side = useSidePadding(READABLE_WIDTH, spacing.xl);
  const { colors } = useApp();
  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ paddingVertical: spacing.xl, paddingHorizontal: side, gap: spacing.xl }}>
      <View style={{ alignItems: 'center' }}>
        <Mascot size={96} mood="happy" bounce />
      </View>
      <T variant="muted" style={{ textAlign: 'center' }}>
        {`Sign in to back up your progress to your account and pick it up on ${ANOTHER_DEVICE}. Your current progress ${ON_THIS_DEVICE} is kept.`}
      </T>
      <SignInOptions onSignedIn={() => router.back()} />
      <LegalNote />
    </ScrollView>
  );
}
