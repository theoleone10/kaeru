import { router } from 'expo-router';
import { KanaCourseCard } from '@/components/KanaCourseCard';
import { Group, LinkRow, Page, Row, Toggle } from '@/components/SettingsRows';
import { T } from '@/components/ui';
import { useApp } from '@/state/AppProvider';
import { spacing } from '@/theme/colors';

export default function KanaSettings() {
  const { settings, updateSettings } = useApp();
  return (
    <Page>
      <Group label="Kana">
        <KanaCourseCard flat />
        <Row label="Show on Today">
          <Toggle value={settings.studyKana} onValueChange={(v) => updateSettings({ studyKana: v })} label="Show the kana course on Today" />
        </Row>
      </Group>

      <Group label="Find your station">
        <T variant="body" style={{ fontSize: 15, lineHeight: 22, paddingBottom: spacing.sm }}>
          A short quiz on the grammar lines. Everything before the station it finds is marked as known.
        </T>
        <LinkRow label="Take the placement quiz" chevron onPress={() => router.push('/placement')} />
      </Group>
    </Page>
  );
}
