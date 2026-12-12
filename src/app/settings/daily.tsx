import { router } from 'expo-router';
import { Group, LinkRow, Page, Row, Toggle } from '@/components/SettingsRows';
import { Stepper } from '@/components/ui';
import { useApp } from '@/state/AppProvider';
import { LIMITS } from '@/state/settings';

export default function DailySettings() {
  const { settings, updateSettings } = useApp();
  return (
    <Page>
      <Group>
        <Row label="New stops per day" detail="Go on the Line follows this plan: new stops first, then reviews">
          <Stepper value={settings.dailyNewGrammar} {...LIMITS.dailyNewGrammar} onChange={(v) => updateSettings({ dailyNewGrammar: v })} />
        </Row>
        <Row label="Max grammar reviews per day">
          <Stepper
            value={settings.grammarMaxReviewsPerDay}
            {...LIMITS.grammarMaxReviewsPerDay}
            step={10}
            onChange={(v) => updateSettings({ grammarMaxReviewsPerDay: v })}
          />
        </Row>
        <LinkRow label="Edit time goals" onPress={() => router.push('/track/goals')} chevron />
        <Row label="Track time in Kaeru" detail="Counted as Study on Progress">
          <Toggle value={settings.autoTrackStudy} onValueChange={(v) => updateSettings({ autoTrackStudy: v })} label="Track time in Kaeru" />
        </Row>
      </Group>
    </Page>
  );
}
