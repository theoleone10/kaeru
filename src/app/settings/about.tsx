import { Linking, View } from 'react-native';
import { Group, LinkRow, Page } from '@/components/SettingsRows';
import { ShareMilestone } from '@/components/ShareMilestone';
import { T } from '@/components/ui';
import { supportEmail } from '@/legal/text';

export default function About() {
  return (
    <Page>
      <Group>
        <LinkRow label="Privacy Policy" href="/legal/privacy" />
        <LinkRow label="Terms of Use" href="/legal/terms" />
        {supportEmail !== '' && (
          <LinkRow label="Contact support" chevron onPress={() => Linking.openURL(`mailto:${supportEmail}?subject=Kaeru%20support`)} />
        )}
      </Group>
      {__DEV__ && <ShareCardPreviews />}
    </Page>
  );
}

/**
 * Development builds only: open each share card with this device's real progress, so the
 * cards can be checked without finishing a level or waiting for a streak milestone.
 */
function ShareCardPreviews() {
  return (
    <View style={{ gap: 10 }}>
      <T variant="small" style={{ fontWeight: '700' }}>
        Share cards (development builds only)
      </T>
      <ShareMilestone moment={{ kind: 'level', level: 'N5' }} label="Try the N5 finished card" />
      <ShareMilestone moment={{ kind: 'streak', days: 30 }} label="Try the 30-day streak card" />
    </View>
  );
}
