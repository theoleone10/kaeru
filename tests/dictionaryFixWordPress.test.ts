import { claimWordSheet, setWordSheetOpen } from '@/components/WordPress';

jest.mock('expo-haptics', () => ({ impactAsync: () => Promise.resolve(), ImpactFeedbackStyle: { Medium: 'medium' } }));

// openWord pushes the /word sheet only when claimWordSheet says so.
describe('claimWordSheet', () => {
  afterEach(() => setWordSheetOpen(false));

  it('lets one press of a fast double tap through', () => {
    expect(claimWordSheet(10_000)).toBe(true);
    expect(claimWordSheet(10_120)).toBe(false);
    expect(claimWordSheet(10_450)).toBe(false);
  });
  it('lets a press through again once the moment has passed', () => {
    expect(claimWordSheet(20_000)).toBe(true);
    expect(claimWordSheet(20_600)).toBe(true);
  });
  it('ignores presses while the sheet is open', () => {
    setWordSheetOpen(true);
    expect(claimWordSheet(30_000)).toBe(false);
    expect(claimWordSheet(40_000)).toBe(false);
    setWordSheetOpen(false);
    expect(claimWordSheet(40_100)).toBe(true);
  });
});
