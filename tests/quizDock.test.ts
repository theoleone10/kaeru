jest.mock('@/state/AppProvider', () => ({ useApp: () => ({}) }));
jest.mock('@/sound/sounds', () => ({ playSound: jest.fn() }));

import { computeKeyboardOverlap } from '@/components/QuizDock';

describe('computeKeyboardOverlap', () => {
  it('uses screen coordinates on iOS so modal sheets are not short by sheet top offset', () => {
    expect(computeKeyboardOverlap({ platform: 'ios', windowHeight: 852, keyboardScreenY: 516, containerBottom: 793 })).toBe(336);
    expect(computeKeyboardOverlap({ platform: 'ios', windowHeight: 852, keyboardScreenY: 516, containerBottom: 852 })).toBe(336);
    expect(computeKeyboardOverlap({ platform: 'ios', windowHeight: 852, keyboardScreenY: 516, bottomOffset: 84 })).toBe(252);
    expect(computeKeyboardOverlap({ platform: 'ios', windowHeight: 852, keyboardScreenY: null })).toBe(0);
  });

  it('uses measured containerBottom on Android to avoid double-padding resized windows', () => {
    expect(computeKeyboardOverlap({ platform: 'android', windowHeight: 800, keyboardScreenY: 500, containerBottom: 500 })).toBe(0);
    expect(computeKeyboardOverlap({ platform: 'android', windowHeight: 800, keyboardScreenY: 500, containerBottom: 800 })).toBe(300);
    expect(computeKeyboardOverlap({ platform: 'android', windowHeight: 800, keyboardScreenY: null, containerBottom: 800 })).toBe(0);
  });
});
