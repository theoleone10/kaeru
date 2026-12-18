import { curriculum, getPoint, pointsForLevel } from '../../content/loader';
import { LEVELS, type Example, type GrammarPoint, type JlptLevel } from '../../content/types';

/** Grammar points in the course, rounded down to a tidy number for headlines ("Over 400"). */
export const POINTS_ROUNDED = Math.floor(curriculum.length / 50) * 50;

/** A question in the landing page's "try it" demo: a real example sentence and the grammar to pick. */
export interface DemoItem {
  point: GrammarPoint;
  example: Example;
  /** The right answer (the example's cloze target) and the near misses, in the order shown. */
  choices: string[];
}

/**
 * The demo's questions: one from the start, middle and end of the line, each with near misses a
 * learner would really confuse it with. A point that's been renamed or removed is left out.
 */
const DEMO: { id: string; wrong: string[] }[] = [
  { id: 'n5-de-place', wrong: ['に', 'を', 'が'] },
  { id: 'n3-okage-de', wrong: ['せいで', 'ために', 'ばかりで'] },
  { id: 'n1-omoikiya', wrong: ['どころか', 'ばかりか', 'とはいえ'] },
];

/** Puts the answer among the near misses at a fixed spot per question, so it's never always first. */
export function demoItems(): DemoItem[] {
  const items: DemoItem[] = [];
  DEMO.forEach(({ id, wrong }, i) => {
    const point = getPoint(id);
    const example = point?.examples[0];
    if (!point || !example) return;
    const choices = wrong.filter((w) => w !== example.cloze_target).slice(0, 3);
    choices.splice((i * 2 + 1) % (choices.length + 1), 0, example.cloze_target);
    items.push({ point, example, choices });
  });
  return items;
}

/** Whether a choice counts as right for a demo item. */
export function isRight(item: DemoItem, choice: string): boolean {
  return item.example.accepted_answers.includes(choice) || choice === item.example.cloze_target;
}

/** What each level of the line is like, in a few words, for the landing page's map. */
const LEVEL_BLURBS: Record<JlptLevel, string> = {
  N5: 'The basics: particles, です and your first verb forms.',
  N4: 'Everyday Japanese: giving and receiving, if and when.',
  N3: 'Real conversations: reasons, results and reported speech.',
  N2: 'News and work: formal links and fine shades of meaning.',
  N1: 'Literary and formal Japanese, the last stop.',
};

export interface LevelStop {
  level: JlptLevel;
  count: number;
  blurb: string;
  /** A few of the level's points, to show what's on it. */
  samples: string[];
}

/** The five levels with how many points each has and a few of their titles. */
export function levelStops(): LevelStop[] {
  return LEVELS.map((level) => {
    const points = pointsForLevel(level);
    // Short titles only, so each fits on one chip; spread over the level.
    const short = points.filter((p) => [...p.title].length <= 10);
    const step = Math.max(1, Math.floor(short.length / 3));
    const samples = [short[1], short[step + 1], short[2 * step + 1]].filter((p): p is GrammarPoint => !!p).map((p) => p.title);
    return { level, count: points.length, blurb: LEVEL_BLURBS[level], samples };
  });
}
