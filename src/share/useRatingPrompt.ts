import { useSQLiteContext } from 'expo-sqlite';
import * as StoreReview from 'expo-store-review';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { otherPopupOpen } from '@/components/popupGate';
import { getKv, setKv } from '@/db/repo';
import { META_RATING_ASKED, shouldAskForRating } from './rating';

/** Long enough for the end screen to settle and for any celebration popup to open first. */
const DELAY_MS = 2500;

/**
 * At the end of a review session, asks iOS to show its rating sheet when `shouldAskForRating`
 * says the session was a good one. It stays out of the way of the end screen's own popups: it
 * isn't asked when a milestone or the day-done popup is due, or while any popup is open.
 */
export function useRatingPrompt({
  reviewed,
  correct,
  streakDays,
  loaded,
  skip,
}: {
  reviewed: number;
  correct: number;
  streakDays: number;
  loaded: boolean;
  /** True when a milestone or day-done popup will show on this end screen. */
  skip: boolean;
}): void {
  const db = useSQLiteContext();
  useEffect(() => {
    if (Platform.OS !== 'ios' || !loaded || skip || reviewed === 0) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        if (cancelled || otherPopupOpen()) return;
        const meta = await getKv(db, 'meta');
        const last = typeof meta[META_RATING_ASKED] === 'number' ? (meta[META_RATING_ASKED] as number) : null;
        const now = Date.now();
        if (!shouldAskForRating({ reviewed, correct, streakDays, lastAskedAt: last, now })) return;
        if (!(await StoreReview.hasAction())) return;
        if (cancelled || otherPopupOpen()) return;
        await setKv(db, 'meta', META_RATING_ASKED, now);
        await StoreReview.requestReview();
      } catch {
        // A rating sheet is never worth an error on the end screen.
      }
    }, DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [db, reviewed, correct, streakDays, loaded, skip]);
}

/** `useRatingPrompt` as an element, for end screens drawn by a render function. */
export function RatingPrompt(props: Parameters<typeof useRatingPrompt>[0]): null {
  useRatingPrompt(props);
  return null;
}
