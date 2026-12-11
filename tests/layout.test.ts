import type { ExpoConfig } from 'expo/config';
import { IOSConfig } from 'expo/config-plugins';
import { BASE_SIDE, isTwoColumn, READABLE_WIDTH, sidePadding, TWO_COLUMN_MIN, WIDE_WIDTH } from '@/theme/layout';
import appJson from '../app.json';

const content = (width: number, max = READABLE_WIDTH, base = BASE_SIDE) => width - 2 * sidePadding(width, max, base);

describe('sidePadding', () => {
  it('keeps the phone margin on every iPhone', () => {
    for (const w of [320, 375, 390, 393, 402, 430, 440]) expect(sidePadding(w)).toBe(20);
    expect(sidePadding(430, READABLE_WIDTH, 24)).toBe(24);
  });

  it('stops content at the readable width on iPad, in both orientations', () => {
    for (const w of [744, 768, 810, 820, 834, 1024, 1133, 1180, 1194, 1366]) {
      expect(content(w)).toBeLessThanOrEqual(READABLE_WIDTH + 1);
      expect(content(w)).toBeGreaterThanOrEqual(READABLE_WIDTH - 1);
    }
    expect(sidePadding(1024)).toBe(192);
  });

  it('only adds margin once the window is wider than the content', () => {
    // iPad split view and Slide Over windows can be phone-sized.
    expect(sidePadding(READABLE_WIDTH + 2 * BASE_SIDE)).toBe(BASE_SIDE);
    expect(sidePadding(507)).toBe(20);
    expect(sidePadding(678)).toBe(20);
    expect(sidePadding(694)).toBe(27);
  });

  it('uses the wide width for two-column pages', () => {
    expect(content(1366, WIDE_WIDTH)).toBe(WIDE_WIDTH);
    expect(content(TWO_COLUMN_MIN, WIDE_WIDTH)).toBe(TWO_COLUMN_MIN - 2 * BASE_SIDE);
  });

  it('falls back to the phone margin before the window is measured', () => {
    expect(sidePadding(0)).toBe(BASE_SIDE);
    expect(sidePadding(NaN)).toBe(BASE_SIDE);
  });
});

describe('isTwoColumn', () => {
  it('is one column on phones, iPad portrait and split view', () => {
    for (const w of [390, 507, 678, 744, 768, 820, 834]) expect(isTwoColumn(w)).toBe(false);
  });

  it('is two columns on iPad landscape and the 13-inch iPad in portrait', () => {
    for (const w of [1024, 1133, 1180, 1194, 1366]) expect(isTwoColumn(w)).toBe(true);
  });
});

describe('app config', () => {
  const expo = appJson.expo as unknown as ExpoConfig;

  it('runs on iPhone and iPad', () => {
    expect(IOSConfig.DeviceFamily.getDeviceFamilies(expo)).toEqual([1, 2]);
  });

  it('keeps iPhone in portrait and lets iPad rotate and multitask', () => {
    expect(IOSConfig.Orientation.setOrientation(expo, {}).UISupportedInterfaceOrientations).toEqual(IOSConfig.Orientation.PORTRAIT_ORIENTATIONS);
    const ipad = IOSConfig.RequiresFullScreen.setRequiresFullScreen(expo, {});
    expect(ipad.UIRequiresFullScreen).toBe(false);
    // App Store Connect rejects a multitasking iPad app without all four orientations.
    expect(ipad['UISupportedInterfaceOrientations~ipad']).toEqual(expect.arrayContaining([...IOSConfig.Orientation.PORTRAIT_ORIENTATIONS, ...IOSConfig.Orientation.LANDSCAPE_ORIENTATIONS]));
  });
});
