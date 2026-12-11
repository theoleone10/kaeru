import type { GrammarPoint, JlptLevel } from '@/content/types';
import { APP_STORE_URL, completedLevels, newlyCompleted, shareCardContent, shareLines, shareMomentFor, streakMilestone } from '@/share/milestones';
import { newCard, type StoredCard } from '@/srs/scheduler';

const NOW = +new Date(2026, 0, 1, 12);

function point(id: string, level: JlptLevel): GrammarPoint {
  return { id, level } as GrammarPoint;
}

/** Two N5 points, three N4 points, one N3 point (N2 and N1 empty in this little curriculum). */
const POINTS = [point('a', 'N5'), point('b', 'N5'), point('c', 'N4'), point('d', 'N4'), point('e', 'N4'), point('f', 'N3')];

function cards(...ids: string[]): StoredCard[] {
  return ids.map((id) => newCard(id, POINTS.find((p) => p.id === id)!.level, NOW));
}

describe('completedLevels', () => {
  it('lists levels whose every point has a card, in order, and skips empty levels', () => {
    expect(completedLevels(POINTS, [])).toEqual([]);
    expect(completedLevels(POINTS, cards('a'))).toEqual([]);
    expect(completedLevels(POINTS, cards('a', 'b'))).toEqual(['N5']);
    expect(completedLevels(POINTS, cards('a', 'b', 'f'))).toEqual(['N5', 'N3']);
  });

  it('finds the level a lesson just finished', () => {
    const before = completedLevels(POINTS, cards('a', 'c', 'd'));
    const after = completedLevels(POINTS, cards('a', 'b', 'c', 'd', 'e'));
    expect(newlyCompleted(before, after)).toEqual(['N5', 'N4']);
    expect(newlyCompleted(after, after)).toEqual([]);
  });
});

describe('share moments', () => {
  it('counts a streak milestone only once today counts', () => {
    expect(streakMilestone({ days: 7, goalMetToday: true })).toBe(7);
    expect(streakMilestone({ days: 7, goalMetToday: false })).toBeNull();
    expect(streakMilestone({ days: 8, goalMetToday: true })).toBeNull();
  });

  it('prefers a finished level (the highest one) over a streak milestone', () => {
    expect(shareMomentFor(['N5', 'N4'], { days: 30, goalMetToday: true })).toEqual({ kind: 'level', level: 'N4' });
    expect(shareMomentFor([], { days: 30, goalMetToday: true })).toEqual({ kind: 'streak', days: 30 });
    expect(shareMomentFor([], { days: 29, goalMetToday: true })).toBeNull();
  });
});

describe('shareLines', () => {
  it('fills each JLPT line and puts the frog on the first unfinished one', () => {
    const lines = shareLines(POINTS, cards('a', 'b', 'c'));
    expect(lines.map((l) => [l.level, l.learned, l.total, l.complete, l.here])).toEqual([
      ['N5', 2, 2, true, false],
      ['N4', 1, 3, false, true],
      ['N3', 0, 1, false, false],
      ['N2', 0, 0, false, false],
      ['N1', 0, 0, false, false],
    ]);
    expect(lines[1].fraction).toBeCloseTo(1 / 3);
  });

  it('keeps the frog at the end of the map once everything is learned', () => {
    const lines = shareLines(POINTS.slice(0, 2), cards('a', 'b'));
    expect(lines.filter((l) => l.here).map((l) => l.level)).toEqual(['N1']);
  });
});

describe('shareCardContent', () => {
  it('writes the level card with the point count and the App Store link', () => {
    const c = shareCardContent({ kind: 'level', level: 'N4' }, POINTS, cards('a', 'b', 'c', 'd', 'e'));
    expect(c.headline).toBe('JLPT N4 grammar complete');
    expect(c.subline).toBe('Every N4 grammar point learned: 3 points.');
    expect(c.learnedTotal).toBe(5);
    expect(c.pointsTotal).toBe(6);
    expect(c.message).toContain('all 3 JLPT N4 grammar points');
    expect(c.message.endsWith(APP_STORE_URL)).toBe(true);
  });

  it('writes the streak card', () => {
    const c = shareCardContent({ kind: 'streak', days: 30 }, POINTS, cards('a'));
    expect(c.kicker).toBe('30日連続！');
    expect(c.headline).toBe('30-day streak');
    expect(c.subline).toBe('Japanese grammar 30 days in a row.');
    expect(c.message).toContain('30 days in a row');
  });
});
