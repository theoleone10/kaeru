import { useWindowDimensions } from 'react-native';

/**
 * Screen-width rules for bigger screens (iPad, and iPad split view).
 *
 * On a phone nothing changes: content keeps its 20pt side margins. On a wider window the
 * content stops growing at a comfortable width and sits in the middle, with the extra space
 * becoming side margin. Scroll views stay full width (so you can scroll from anywhere); only
 * their content is padded in.
 */

/** Widest single column of text, lists and forms (about 70 characters of body text). */
export const READABLE_WIDTH = 640;
/** Widest two-column page (Today, the grammar map). */
export const WIDE_WIDTH = 1040;
/** From this window width up, pages that have a two-column layout use it. */
export const TWO_COLUMN_MIN = 900;
/** The side margin on a phone. */
export const BASE_SIDE = 20;

/** Side padding that keeps content at most `maxContent` wide and never less than `base` from the edge. */
export function sidePadding(windowWidth: number, maxContent = READABLE_WIDTH, base = BASE_SIDE): number {
  if (!Number.isFinite(windowWidth) || windowWidth <= 0) return base;
  return Math.max(base, Math.floor((windowWidth - maxContent) / 2));
}

/** Whether a window this wide gets the two-column layout. */
export function isTwoColumn(windowWidth: number): boolean {
  return windowWidth >= TWO_COLUMN_MIN;
}

/** Side padding for the current window; updates on rotation and split view resizes. */
export function useSidePadding(maxContent = READABLE_WIDTH, base = BASE_SIDE): number {
  const { width } = useWindowDimensions();
  return sidePadding(width, maxContent, base);
}

/** Whether the current window is wide enough for a two-column layout. */
export function useTwoColumn(): boolean {
  const { width } = useWindowDimensions();
  return isTwoColumn(width);
}

/** Height of the row of round buttons at the top of the Line and Cards pages, so they line up on both. */
export const TOP_BAR_HEIGHT = 44;
