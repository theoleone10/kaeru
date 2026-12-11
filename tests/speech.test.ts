import { isJapaneseVoice, pickJapaneseVoice, speechText } from '@/sound/speechText';
import { curriculum } from '@/content/loader';

describe('speechText', () => {
  it('reads plain sentences as they are', () => {
    expect(speechText('私は学生です。')).toBe('私は学生です。');
  });

  it('drops furigana readings and keeps the written form', () => {
    expect(speechText('{私|わたし}は{学生|がくせい}です。')).toBe('私は学生です。');
  });

  it('drops the 〜 placeholder and tidies spaces', () => {
    expect(speechText('  〜たいです ')).toBe('たいです');
    expect(speechText('〜')).toBe('');
  });

  it('gives every example sentence something to read', () => {
    for (const p of curriculum) for (const ex of p.examples) expect(speechText(ex.japanese).length).toBeGreaterThan(0);
  });
});

describe('pickJapaneseVoice', () => {
  const v = (identifier: string, language: string, quality = 'Default') => ({ identifier, language, quality });

  it('recognises Japanese voices in any spelling', () => {
    expect(isJapaneseVoice({ language: 'ja-JP' })).toBe(true);
    expect(isJapaneseVoice({ language: 'ja_JP' })).toBe(true);
    expect(isJapaneseVoice({ language: 'ja' })).toBe(true);
    expect(isJapaneseVoice({ language: 'jv-ID' })).toBe(false);
    expect(isJapaneseVoice({ language: 'en-US' })).toBe(false);
  });

  it('prefers an Enhanced Japanese voice', () => {
    const voices = [v('en', 'en-US', 'Enhanced'), v('kyoko', 'ja-JP'), v('kyoko-hq', 'ja-JP', 'Enhanced')];
    expect(pickJapaneseVoice(voices)?.identifier).toBe('kyoko-hq');
  });

  it('takes any Japanese voice when none is Enhanced', () => {
    expect(pickJapaneseVoice([v('en', 'en-US'), v('otoya', 'ja-JP')])?.identifier).toBe('otoya');
  });

  it('finds nothing when the phone has no Japanese voice', () => {
    expect(pickJapaneseVoice([v('en', 'en-US')])).toBeUndefined();
    expect(pickJapaneseVoice([])).toBeUndefined();
  });
});
