import { Group, Page, Row } from '@/components/SettingsRows';
import { Stepper } from '@/components/ui';
import { useApp } from '@/state/AppProvider';
import { LIMITS } from '@/state/settings';

export default function FlashcardSettings() {
  const { settings, updateSettings } = useApp();
  return (
    <Page>
      <Group>
        <Row label="New cards per day" detail="Each deck can change this">
          <Stepper value={settings.ankiNewPerDay} {...LIMITS.ankiNewPerDay} onChange={(v) => updateSettings({ ankiNewPerDay: v })} />
        </Row>
        <Row label="Max reviews per day">
          <Stepper value={settings.ankiMaxReviewsPerDay} min={50} max={2000} step={50} onChange={(v) => updateSettings({ ankiMaxReviewsPerDay: v })} />
        </Row>
        <Row label="Desired retention" detail="Higher: shorter gaps between reviews, more of them">
          <Stepper
            value={settings.ankiRetention}
            display={`${settings.ankiRetention}%`}
            {...LIMITS.ankiRetention}
            onChange={(v) => updateSettings({ ankiRetention: v })}
          />
        </Row>
      </Group>
    </Page>
  );
}
