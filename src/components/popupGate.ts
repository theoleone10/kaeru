import { useSyncExternalStore } from 'react';

/**
 * Only one Modal can be up at a time on iOS, so the celebration popups take turns: each waits
 * while another one is open.
 */
export type Popup = 'goal' | 'dayDone' | 'milestone' | 'tour';

const open = new Set<Popup>();
const listeners = new Set<() => void>();
let version = 0;

export function setPopupOpen(name: Popup, isOpen: boolean): void {
  if (open.has(name) === isOpen) return;
  if (isOpen) open.add(name);
  else open.delete(name);
  version++;
  for (const l of listeners) l();
}

/** Whether a popup other than `self` is open right now (for checks outside render). */
export function otherPopupOpen(self?: Popup): boolean {
  for (const name of open) if (name !== self) return true;
  return false;
}

/** Re-renders when a popup opens or closes; true while one other than `self` is open. */
export function useOtherPopupOpen(self?: Popup): boolean {
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => version,
  );
  return otherPopupOpen(self);
}

export function setGoalPopupOpen(isOpen: boolean): void {
  setPopupOpen('goal', isOpen);
}
