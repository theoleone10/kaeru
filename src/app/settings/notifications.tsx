import { Alert } from 'react-native';
import { Group, Page, Row, TimeStepper, Toggle } from '@/components/SettingsRows';
import { Stepper } from '@/components/ui';
import { requestNotificationPermission } from '@/notifications/schedule';
import { useApp } from '@/state/AppProvider';
import { LIMITS } from '@/state/settings';

export default function NotificationSettings() {
  const { settings, updateSettings } = useApp();

  const toggleNotifications = async (on: boolean) => {
    if (on && !(await requestNotificationPermission())) {
      Alert.alert('Notifications are off', 'Allow notifications for Kaeru in your phone settings to get reminders.');
      return;
    }
    await updateSettings({ notificationsEnabled: on });
  };

  return (
    <Page>
      <Group>
        <Row label="Notifications" detail="Timed around when you usually study">
          <Toggle value={settings.notificationsEnabled} onValueChange={toggleNotifications} label="Notifications" />
        </Row>
        {settings.notificationsEnabled && (
          <>
            <Row label="Reviews ready" detail="When grammar or flashcards come due">
              <Toggle value={settings.notifyReviews} onValueChange={(v) => updateSettings({ notifyReviews: v })} label="Reviews ready" />
            </Row>
            <Row label="Streak saver" detail="An evening nudge if no task is done yet today">
              <Toggle value={settings.notifyStreak} onValueChange={(v) => updateSettings({ notifyStreak: v })} label="Streak saver" />
            </Row>
            <Row label="Daily plan" detail="What's on today, before you usually start">
              <Toggle value={settings.notifyPlan} onValueChange={(v) => updateSettings({ notifyPlan: v })} label="Daily plan" />
            </Row>
            <Row label="Wins & milestones" detail="Goals reached, streaks, finished levels, long timers">
              <Toggle value={settings.notifyWins} onValueChange={(v) => updateSettings({ notifyWins: v })} label="Wins & milestones" />
            </Row>
            <Row label="Quiet from">
              <TimeStepper value={settings.quietStart} onChange={(v) => updateSettings({ quietStart: v })} />
            </Row>
            <Row label="Quiet until">
              <TimeStepper value={settings.quietEnd} onChange={(v) => updateSettings({ quietEnd: v })} />
            </Row>
            {settings.notifyReviews && (
              <Row label="Review reminders at most every">
                <Stepper
                  value={settings.minReminderGapHours}
                  display={`${settings.minReminderGapHours} h`}
                  {...LIMITS.minReminderGapHours}
                  onChange={(v) => updateSettings({ minReminderGapHours: v })}
                />
              </Row>
            )}
          </>
        )}
      </Group>
    </Page>
  );
}
