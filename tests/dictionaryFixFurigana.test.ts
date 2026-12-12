import { placeUnits } from '@/components/Furigana';
import { parseFurigana, plainText } from '@/content/furigana';

// Furigana.tsx reads the theme from the app state; only its pure helper is tested here.
jest.mock('@/state/AppProvider', () => ({ useApp: () => ({}) }));

describe('placeUnits', () => {
  const at = (markup: string, base = 0) => placeUnits(parseFurigana(markup), base).map((c) => c.map(({ u, at: i }) => `${u.text}@${i}`));

  it('gives each unit in a cluster its own index, so 出 after 「 is pressed as 出', () => {
    const markup = '「{出|で}ていけ」';
    expect(at(markup)).toEqual([['「@0', '出@1'], ['て@2'], ['い@3'], ['け@4', '」@5']]);
    expect(plainText(parseFurigana(markup))[1]).toBe('出');
  });
  it('counts from where the tokens start in the sentence', () => {
    expect(at('（{本|ほん}）を', 3)).toEqual([['（@3', '本@4', '）@5'], ['を@6']]);
  });
});
