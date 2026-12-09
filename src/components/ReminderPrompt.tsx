import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef } from 'react';
import { Alert, Platform } from 'react-native';
import { getKv, setKv } from '@/db/repo';
import { requestNotificationPermission } from '@/notifications/schedule';
import { useApp } from '@/state/AppProvider';

const DELAY_MS = 1500;

/**
 * Ask once for daily reminders right after the first finished lesson, after a short delay so
 * the celebration lands first. Remembered in `meta.askedReminders`.
 */
export function ReminderPrompt() {
  const db = useSQLiteContext();
  const { settings, updateSettings } = useApp();
  const latest = useRef({ db, settings, updateSettings });
  useEffect(() => {
    latest.current = { db, settings, updateSettings };
  }, [db, settings, updateSettings]);

  useEffect(() => {
    if (Platform.OS === 'web') return; // notifications are phone-only
    let cancelled = false;
    const timer = setTimeout(() => {
      (async () => {
        const { db: currentDb, settings: currentSettings, updateSettings: update } = latest.current;
        if (currentSettings.notificationsEnabled) return;
        const meta = await getKv(currentDb, 'meta');
        if (cancelled || meta.askedReminders === true) return;
        await setKv(currentDb, 'meta', 'askedReminders', true);
        if (cancelled) return;
        Alert.alert('Daily reminder?', 'Want a daily reminder to keep your streak?', [
          { text: 'Not now', style: 'cancel' },
          {
            text: 'Remind me',
            onPress: () => {
              (async () => {
                if (!(await requestNotificationPermission())) {
                  Alert.alert('Notifications are off', 'Allow notifications for Kaeru in your phone settings to get reminders.');
                  return;
                }
                await update({ notificationsEnabled: true });
              })().catch(() => undefined);
            },
          },
        ]);
      })().catch(() => undefined);
    }, DELAY_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  return null;
}
