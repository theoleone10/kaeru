import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';
import { useAuth } from '../auth/AuthProvider';
import { backupCounts, describeCounts } from '../backup/format';
import { settleWrites } from '../db/pendingWrites';
import { getKv, readAllForBackup, setKv } from '../db/repo';
import { useApp } from '../state/AppProvider';
import { sanitizeSettings } from '../state/settings';
import { useTime } from '../time/TimeProvider';
import {
  ANKI_MEDIA_NOTE,
  combineWithCloud,
  downloadProgress,
  fetchHead,
  reconcileAction,
  restoreFromCloud,
  shouldClearLink,
  syncProgress,
  uploadProgress,
  type CloudHead,
  type CloudSnapshot,
} from './cloud';

const recheckListeners = new Set<() => void>();
const syncListeners = new Set<() => Promise<void>>();

/** Sync now (the Account page's button). Resolves when done; throws what the sync threw. */
export async function syncCloudNow(): Promise<void> {
  await Promise.all([...syncListeners].map((run) => run()));
}

/** Once this phone is linked (at launch, or after the first-time check): sync in the background. */
function syncSoon(): void {
  syncCloudNow().catch((e) => console.warn('Cloud sync failed', e));
}

/**
 * Run the first-time account check again (it may have failed offline), so this phone gets linked
 * to the signed-in account. Does nothing while a check is already running or once it's linked.
 */
export function recheckCloudLink(): void {
  for (const again of recheckListeners) again();
}

/**
 * Keeps this phone and the signed-in account in step, so progress follows you between devices:
 * - the first time an account is used on this phone, the user chooses (combine both, or keep one);
 * - afterwards it syncs (see `syncProgress`) when the app opens, when it comes back to the
 *   foreground and when it goes to the background: changes from another device come in, this
 *   phone's go up, and when both changed they're merged.
 */
export function useCloudSync() {
  const db = useSQLiteContext();
  const { user } = useAuth();
  const { refresh, updateSettings } = useApp();
  const { refresh: refreshTime } = useTime();
  const userId = user?.id ?? null;
  const linked = useRef<string | null>(null);
  const prevUserId = useRef<string | null>(null);
  /** A check (or its keep-which question) is under way. */
  const checking = useRef(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const again = () => {
      if (!checking.current && !linked.current) setAttempt((a) => a + 1);
    };
    recheckListeners.add(again);
    return () => {
      recheckListeners.delete(again);
    };
  }, []);

  /** Reload the screens after this phone's progress was replaced or merged. */
  const reload = useCallback(async () => {
    await updateSettings(sanitizeSettings(await getKv(db, 'settings')));
    await Promise.all([refresh(), refreshTime()]);
  }, [db, refresh, refreshTime, updateSettings]);

  const applyRestore = useCallback(
    async (snapshot: CloudSnapshot, head: CloudHead | null) => {
      await restoreFromCloud(db, snapshot, head);
      await reload();
      if (backupCounts(snapshot.backup).flashcards > 0) Alert.alert('Progress restored', ANKI_MEDIA_NOTE);
    },
    [db, reload],
  );

  useEffect(() => {
    const prev = prevUserId.current;
    prevUserId.current = userId;
    if (!userId) {
      linked.current = null;
      if (shouldClearLink(prev, userId)) {
        setKv(db, 'meta', 'syncedUserId', null)
          .then(() => setKv(db, 'meta', 'lastCloudSync', null))
          .then(() => setKv(db, 'meta', 'syncedRevision', null))
          .catch((e) => console.warn('Cloud unlink failed', e));
      }
      return;
    }
    let alive = true;
    (async () => {
      const meta = await getKv(db, 'meta');
      if (meta.syncedUserId === userId) {
        linked.current = userId;
        syncSoon();
        return;
      }
      checking.current = true;
      let asking = false;
      try {
        const head = await fetchHead(userId);
        const [local, remote] = await Promise.all([readAllForBackup(db), downloadProgress(userId, head)]);
        if (!alive) return;
        const link = async () => {
          // Signed out meanwhile: linking now would undo the sign-out's unlink.
          if (!alive) return;
          await setKv(db, 'meta', 'syncedUserId', userId);
          linked.current = userId;
          syncSoon();
        };
        const action = reconcileAction(local, remote?.backup ?? null);
        if (action === 'upload') await uploadProgress(db, userId, { force: true });
        if (action === 'restore' && remote) await applyRestore(remote, head);
        if (action !== 'ask') return await link();
        asking = true;
        // Both phone and account hold progress: combine them, or keep one and replace the other.
        const choose = (keep: () => Promise<unknown>) => async () => {
          try {
            await keep();
            await link();
          } catch (e) {
            // Not linked, so the question comes back next launch.
            Alert.alert('Sync failed', `${e instanceof Error ? e.message : String(e)}\n\nNothing was changed. Kaeru will ask again next time it opens.`);
          } finally {
            checking.current = false;
          }
        };
        Alert.alert(
          'Progress found in your account',
          `Your account has ${describeCounts(backupCounts(remote!.backup))} (saved ${new Date(remote!.updatedAt).toLocaleString()}). ` +
            `This phone has ${describeCounts(backupCounts(local))}. Combine them, or keep only one? Keeping one replaces the other.`,
          [
            {
              text: 'Combine both',
              onPress: choose(async () => {
                await combineWithCloud(db, userId);
                await reload();
              }),
            },
            { text: 'Keep this phone’s', onPress: choose(() => uploadProgress(db, userId, { force: true })) },
            { text: 'Keep the account’s', onPress: choose(() => applyRestore(remote!, head)) },
          ],
          { cancelable: false },
        );
      } catch (e) {
        // Offline or server trouble: try again next launch; local progress is untouched.
        console.warn('Cloud sync failed', e);
      } finally {
        if (!asking) checking.current = false;
      }
    })();
    return () => {
      alive = false;
    };
    // `attempt` is a trigger: recheckCloudLink asks for the check again.
  }, [db, userId, applyRestore, reload, attempt]);

  useEffect(() => {
    /** The sync under way, so a second request waits for it instead of running alongside. */
    let running: Promise<void> | null = null;
    const run = (): Promise<void> => {
      const id = linked.current;
      if (!id) return Promise.resolve();
      if (running) return running;
      running = (async () => {
        try {
          // Let the time-in-app entry saved on going to the background land first.
          await settleWrites();
          const result = await syncProgress(db, id);
          if (result === 'restored' || result === 'merged') await reload();
        } finally {
          running = null;
        }
      })();
      return running;
    };
    const quiet = () => run().catch((e) => console.warn('Cloud sync failed', e));
    syncListeners.add(run);
    // Going to the background: send this phone's changes. Coming back: pick up another
    // device's, and retry in case iOS suspended the app before the last upload finished.
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background' || state === 'active') quiet();
    });
    return () => {
      syncListeners.delete(run);
      sub.remove();
    };
  }, [db, reload]);
}
