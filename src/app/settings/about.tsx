import { Linking } from 'react-native';
import { Group, LinkRow, Page } from '@/components/SettingsRows';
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
    </Page>
  );
}
