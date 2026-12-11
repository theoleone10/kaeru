import { grow, maxFontScale, MIN_TAP, tapSlop, textScale } from '@/theme/textScale';

describe('maxFontScale', () => {
  it('lets reading text double', () => {
    expect(maxFontScale(13)).toBe(2);
    expect(maxFontScale(16)).toBe(2);
  });

  it('lets bigger text grow less, up to about 36pt', () => {
    expect(maxFontScale(19)).toBeCloseTo(1.89);
    expect(maxFontScale(22)).toBeCloseTo(1.64);
    expect(22 * maxFontScale(22)).toBeLessThanOrEqual(36.1);
  });

  it('always allows some growth, even for titles', () => {
    expect(maxFontScale(32)).toBe(1.2);
    expect(maxFontScale(36)).toBe(1.2);
  });

  it('falls back to the reading cap without a size', () => {
    expect(maxFontScale(undefined)).toBe(2);
    expect(maxFontScale(0)).toBe(2);
    expect(maxFontScale(Number.NaN)).toBe(2);
  });
});

describe('textScale', () => {
  it("follows the phone's setting under the cap", () => {
    expect(textScale(1, 16)).toBe(1);
    expect(textScale(1.3, 16)).toBe(1.3);
    expect(textScale(0.85, 16)).toBe(0.85);
  });

  it('stops at the cap', () => {
    expect(textScale(3.1, 16)).toBe(2);
    expect(textScale(3.1, 30)).toBe(1.2);
    expect(textScale(3.1, 13, 1.3)).toBe(1.3);
  });

  it('ignores a bad reading', () => {
    expect(textScale(Number.NaN, 16)).toBe(1);
    expect(textScale(0, 16)).toBe(1);
  });
});

describe('grow', () => {
  it('adds the extra height of the scaled line', () => {
    expect(grow(24, 1)).toBe(0);
    expect(grow(24, 1.5)).toBe(12);
    expect(grow(18, 1.89)).toBe(17);
  });

  it('never shrinks a row for small text', () => {
    expect(grow(24, 0.85)).toBe(0);
  });
});

describe('tapSlop', () => {
  it('brings small controls up to the minimum tap target', () => {
    expect(MIN_TAP).toBe(44);
    expect(34 + 2 * tapSlop(34)).toBeGreaterThanOrEqual(44);
    expect(38 + 2 * tapSlop(38)).toBeGreaterThanOrEqual(44);
    expect(tapSlop(44)).toBe(0);
    expect(tapSlop(52)).toBe(0);
  });
});
