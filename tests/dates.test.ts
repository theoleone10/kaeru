import { DAY_START_HOUR, dayKey, previousDay, startOfLocalDay, startOfNextLocalDay } from '@/stats/dates';

const at = (d: number, h: number, m = 0) => +new Date(2026, 11, d, h, m);

describe('study days start at 4 AM', () => {
  it('is 4 AM', () => {
    expect(DAY_START_HOUR).toBe(4);
  });

  it('counts the hours after midnight as the day before', () => {
    expect(dayKey(at(24, 23, 59))).toBe('2026-12-24');
    expect(dayKey(at(25, 0))).toBe('2026-12-24');
    expect(dayKey(at(25, 3, 59))).toBe('2026-12-24');
    expect(dayKey(at(25, 4))).toBe('2026-12-25');
  });

  it('starts and ends each day at 4 AM', () => {
    expect(startOfLocalDay(at(24, 12))).toBe(at(24, 4));
    expect(startOfLocalDay(at(25, 2))).toBe(at(24, 4));
    expect(startOfLocalDay(at(25, 4))).toBe(at(25, 4));
    expect(startOfNextLocalDay(at(24, 12))).toBe(at(25, 4));
    expect(startOfNextLocalDay(at(25, 2))).toBe(at(25, 4));
    expect(startOfNextLocalDay(at(25, 4))).toBe(at(26, 4));
  });

  it('crosses month and year ends', () => {
    expect(dayKey(+new Date(2027, 0, 1, 1))).toBe('2026-12-31');
    expect(startOfLocalDay(+new Date(2027, 0, 1, 1))).toBe(at(31, 4));
  });

  it('finds yesterday from just after midnight', () => {
    expect(dayKey(previousDay(at(25, 1)))).toBe('2026-12-23');
  });
});
