import { demoItems, isRight, levelStops } from '../src/web/landing/data';

describe('landing page demo', () => {
  const items = demoItems();

  it('has a question from N5, N3 and N1, each with four choices and one right answer', () => {
    expect(items.map((d) => d.point.level)).toEqual(['N5', 'N3', 'N1']);
    for (const d of items) {
      expect(d.choices).toHaveLength(4);
      expect(new Set(d.choices).size).toBe(4);
      expect(d.choices.filter((c) => isRight(d, c))).toEqual([d.example.cloze_target]);
      expect(d.example.japanese).toContain(d.example.cloze_target);
    }
  });

  it("doesn't always put the answer in the same place", () => {
    const spots = new Set(items.map((d) => d.choices.indexOf(d.example.cloze_target)));
    expect(spots.size).toBeGreaterThan(1);
  });
});

describe('landing page line', () => {
  it('lists the five levels with their point counts and three samples each', () => {
    const stops = levelStops();
    expect(stops.map((s) => s.level)).toEqual(['N5', 'N4', 'N3', 'N2', 'N1']);
    for (const s of stops) {
      expect(s.count).toBeGreaterThan(0);
      expect(s.samples).toHaveLength(3);
    }
  });
});
