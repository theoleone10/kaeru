/**
 * Large text: text follows the phone's text size setting (iOS Dynamic Type, Android font size),
 * but each size has a ceiling so layouts hold together at the largest settings.
 *
 * Reading text (body, sentences) can double; big text grows less, since a 32pt title is
 * already readable and has the least room. Pure functions, so layouts and tests can share them.
 */

/** Smallest tap target, in points (Apple's guideline; Android's 48dp is close). */
export const MIN_TAP = 44;

/** Text never grows past about this size... */
const MAX_SCALED_PT = 36;
/** ...but always gets at least this much of the phone's setting... */
const MIN_MULTIPLIER = 1.2;
/** ...and at most this much. */
const MAX_MULTIPLIER = 2;

/** The largest multiplier for text of `fontSize` points (for `maxFontSizeMultiplier`). */
export function maxFontScale(fontSize: number | undefined): number {
  if (!fontSize || !Number.isFinite(fontSize) || fontSize <= 0) return MAX_MULTIPLIER;
  const m = Math.min(MAX_MULTIPLIER, Math.max(MIN_MULTIPLIER, MAX_SCALED_PT / fontSize));
  return Math.round(m * 100) / 100;
}

/**
 * How much text of `fontSize` actually grows on this phone: the phone's `fontScale` (from
 * `useWindowDimensions`), capped like the text itself. Use it to size boxes that hold text.
 */
export function textScale(fontScale: number, fontSize: number, cap = maxFontScale(fontSize)): number {
  if (!Number.isFinite(fontScale) || fontScale <= 0) return 1;
  return Math.min(fontScale, cap);
}

/** Extra space for text that's `lineHeight` tall at normal size, when it grows by `scale`. */
export function grow(lineHeight: number, scale: number): number {
  return Math.max(0, Math.ceil(lineHeight * (scale - 1)));
}

/** hitSlop that brings a `size`-point control up to the minimum tap target. */
export function tapSlop(size: number): number {
  return Math.max(0, Math.ceil((MIN_TAP - size) / 2));
}
