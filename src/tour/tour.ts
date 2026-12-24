import { useSyncExternalStore } from 'react';
import { TOUR_STEPS, type Rect, type TourTargetId } from './steps';

/*
 * The tour's state: which step is showing (null when it isn't running) and where each target
 * last measured itself. `TourOverlay` draws it; screens mark their targets with `useTourTarget`.
 */

export interface TourState {
  step: number | null;
  rects: Partial<Record<TourTargetId, Rect>>;
}

/** Set by setup (in meta); cleared once the tour is finished or skipped, so it runs once per phone. */
export const TOUR_PENDING = 'tourPending';

let state: TourState = { step: null, rects: {} };
const listeners = new Set<() => void>();

function set(next: TourState): void {
  state = next;
  for (const l of listeners) l();
}

export function tourState(): TourState {
  return state;
}

/** Starts the tour from its first step (again, if it already ran). */
export function startTour(): void {
  set({ step: 0, rects: {} });
}

/** The next step, or the end after the last one. Returns false when that ended the tour. */
export function nextTourStep(): boolean {
  if (state.step === null) return false;
  if (state.step >= TOUR_STEPS.length - 1) {
    endTour();
    return false;
  }
  set({ ...state, step: state.step + 1 });
  return true;
}

export function previousTourStep(): void {
  if (state.step === null || state.step === 0) return;
  set({ ...state, step: state.step - 1 });
}

export function endTour(): void {
  if (state.step === null) return;
  set({ step: null, rects: {} });
}

/** A target's place on the screen, saved only while it's the one the tour points at. */
export function setTourRect(id: TourTargetId, rect: Rect): void {
  const old = state.rects[id];
  if (old && old.x === rect.x && old.y === rect.y && old.width === rect.width && old.height === rect.height) return;
  set({ ...state, rects: { ...state.rects, [id]: rect } });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function useTour(): TourState {
  return useSyncExternalStore(subscribe, tourState, tourState);
}
