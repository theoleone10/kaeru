import { useCallback, useEffect, useRef } from 'react';
import type { View } from 'react-native';
import { TOUR_STEPS, type TourTargetId } from './steps';
import { setTourRect, useTour } from './tour';

/** Measures again after the page has had time to open and settle. */
const SETTLE_MS = [0, 200, 500, 900];

/**
 * Marks a view as something the tour can point at: spread the result onto it
 * (`<Pressable {...useTourTarget('go')} />`). It only measures while its step is showing.
 */
export function useTourTarget(id: TourTargetId) {
  const ref = useRef<View>(null);
  const { step } = useTour();
  const wanted = step !== null && TOUR_STEPS[step]?.target === id;

  const measure = useCallback(() => {
    ref.current?.measureInWindow((x, y, width, height) => {
      if (Number.isFinite(x) && Number.isFinite(y) && width > 0 && height > 0) setTourRect(id, { x, y, width, height });
    });
  }, [id]);

  useEffect(() => {
    if (!wanted) return;
    const timers = SETTLE_MS.map((ms) => setTimeout(measure, ms));
    return () => timers.forEach(clearTimeout);
  }, [wanted, measure]);

  return { ref, onLayout: wanted ? measure : undefined, collapsable: false as const };
}
