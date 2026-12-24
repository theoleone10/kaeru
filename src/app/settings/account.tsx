import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { accountLabel, useAuth } from '@/auth/AuthProvider';
import { exportBackup, pickBackup, restoreBackup } from '@/backup/exportImport';
import { backupCounts, describeCounts } from '@/backup/format';
import { Group, LinkRow, Page, rowStyles } from '@/components/SettingsRows';
import { Button, IconTile, T } from '@/components/ui';
import { getKv, setKv } from '@/db/repo';
import { useApp } from '@/state/AppProvider';
import { sanitizeSettings } from '@/state/settings';
import { ANKI_MEDIA_NOTE } from '@/sync/cloud';
import { recheckCloudLink, syncCloudNow } from '@/sync/useCloudSync';
import { useTime } from '@/time/TimeProvider';
import { spacing } from '@/theme/colors';
import { ON_THIS_DEVICE } from '@/platform/device';

/** Account, cloud sync, backup files, sign out and delete. */
function AccountCard({ fileRows }: { fileRows: React.ReactNode }) {
  const db = useSQLiteContext();
  const { colors } = useApp();
  const { configured, user, signOut, deleteAccount } = useAuth();
  const [busy, setBusy] = useState<'sync' | 'signout' | 'delete' | null>(null);
  const [lastSync, setLastSync] = useState<number | null>(null);

  useEffect(() => {
    getKv(db, 'meta').then((m) => setLastSync(typeof m.lastCloudSync === 'number' ? m.lastCloudSync : null));
  }, [db, user, busy]);

  if (!configured || !user) {
    return (
      <View>
        {configured && (
          <View style={{ gap: spacing.md, paddingBottom: spacing.md }}>
            <T variant="muted">{`Progress is only ${ON_THIS_DEVICE}. Sign in to back it up and sync it between your devices.`}</T>
            <Button label="Sign in" onPress={() => router.push('/sign-in')} />
          </View>
        )}
        <View style={{ borderBottomWidth: StyleSheet.hairlineWidth * 2, borderBottomColor: colors.border }}>{fileRows}</View>
      </View>
    );
  }

  const run = async (which: 'sync' | 'signout' | 'delete', task: () => Promise<void>, failTitle: string) => {
    setBusy(which);
    try {
      await task();
    } catch (e) {
      Alert.alert(failTitle, e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  /** Whether this phone's progress belongs to this account. Until it does, uploading would overwrite the account's copy. */
  const isLinked = async () => (await getKv(db, 'meta')).syncedUserId === user.id;

  const syncNow = () => run('sync', async () => {
    if (!(await isLinked())) {
      // The first check of this account (keep the phone's progress or the account's) hasn't finished, e.g. it failed offline.
      recheckCloudLink();
      throw new Error("This phone isn't linked to your account yet, so nothing was synced. Kaeru is checking your account's progress again; try again once that's done.");
    }
    await syncCloudNow();
  }, 'Sync failed');

  const confirmSignOut = () =>
    Alert.alert('Sign out?', `Your progress stays ${ON_THIS_DEVICE}. Sign in again any time to keep it in sync.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: () =>
          run('signout', async () => {
            // Best effort: sync the latest progress first, but only with the account this phone is linked to.
            if (await isLinked().catch(() => false)) await syncCloudNow().catch(() => undefined);
            await signOut();
          }, 'Sign-out failed'),
      },
    ]);

  const confirmDelete = () =>
    Alert.alert(
      'Delete your account?',
      `This permanently deletes your account and the progress backed up to it. Progress ${ON_THIS_DEVICE} is kept. This cannot be undone.${user.app_metadata?.provider === 'apple' ? ' Apple will ask you to confirm.' : ''}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete account',
          style: 'destructive',
          onPress: () =>
            run('delete', async () => {
              await deleteAccount();
              await setKv(db, 'meta', 'syncedUserId', null);
              await setKv(db, 'meta', 'lastCloudSync', null);
              await setKv(db, 'meta', 'syncedRevision', null);
              Alert.alert('Account deleted', 'Your account and its backed-up progress have been deleted.');
            }, 'Could not delete account'),
        },
      ],
    );

  return (
    <Group>
      <View style={[rowStyles.row, { borderTopColor: colors.border }]}>
        <IconTile icon="person" color={colors.accentInk} soft={colors.accentSoft} size={34} />
        <View style={{ flex: 1, gap: 1 }}>
          <T variant="body" style={{ fontWeight: '700' }} numberOfLines={1}>
            {accountLabel(user)}
          </T>
          <T variant="small">{lastSync ? `Syncs automatically · last ${new Date(lastSync).toLocaleString()}` : 'Syncs automatically · not synced yet'}</T>
        </View>
      </View>
      <LinkRow label="Sync now" icon="cloudUp" onPress={syncNow} busy={busy === 'sync'} />
      {fileRows}
      <LinkRow label="Sign out" icon="logout" onPress={confirmSignOut} busy={busy === 'signout'} />
      <LinkRow label="Delete account" icon="trash" onPress={confirmDelete} busy={busy === 'delete'} danger />
    </Group>
  );
}

export default function AccountSettings() {
  const db = useSQLiteContext();
  const { updateSettings, refresh } = useApp();
  const { refresh: refreshTime } = useTime();
  const [busy, setBusy] = useState<'export' | 'import' | null>(null);

  const doExport = async () => {
    setBusy('export');
    try {
      await exportBackup(db);
    } catch (e) {
      Alert.alert('Export failed', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const doImport = async () => {
    setBusy('import');
    try {
      const backup = await pickBackup();
      if (!backup) return;
      Alert.alert(
        'Replace all progress?',
        `This backup from ${new Date(backup.exported_at).toLocaleString()} has ${describeCounts(backupCounts(backup))}. Your current progress will be replaced.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Replace',
            style: 'destructive',
            onPress: async () => {
              try {
                await restoreBackup(db, backup);
                await updateSettings(sanitizeSettings(await getKv(db, 'settings')));
                await Promise.all([refresh(), refreshTime()]);
                Alert.alert('Backup restored', backupCounts(backup).flashcards > 0 ? ANKI_MEDIA_NOTE : undefined);
              } catch (e) {
                Alert.alert('Import failed', e instanceof Error ? e.message : String(e));
              }
            },
          },
        ],
      );
    } catch (e) {
      Alert.alert('Import failed', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Page>
      <AccountCard
        fileRows={
          <>
            <LinkRow label="Export progress to a file" icon="upload" onPress={doExport} busy={busy === 'export'} />
            <LinkRow label="Restore from a file" icon="download" onPress={doImport} busy={busy === 'import'} />
          </>
        }
      />
    </Page>
  );
}
