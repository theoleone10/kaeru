/// <reference types="node" />
import fs from 'fs';
import path from 'path';
import {
  createTokenizer,
  fromTokenizerJson,
  graderInputText,
  type TokenizerSpec,
} from '../../src/sentence/tokenizer';

interface GoldenCase {
  text: string;
  ids: number[];
  /** Unpadded length n (compact form) or full attention mask array. */
  mask: number | number[];
}

interface GoldenFixture {
  spec: TokenizerSpec;
  cases: GoldenCase[];
}

interface Mismatch {
  caseIndex: number;
  text: string;
  field: 'inputIds' | 'attentionMask';
  position: number;
  expected: number;
  actual: number;
}

const FIXTURE_PATH = path.resolve(__dirname, '../fixtures/sentence/tokenizer-golden.json');

function expandCase(c: GoldenCase, maxLen: number, padId: number): { ids: number[]; mask: number[] } {
  if (Array.isArray(c.mask)) {
    const ids: number[] = new Array(maxLen).fill(padId);
    for (let i = 0; i < c.ids.length; i++) ids[i] = c.ids[i];
    return { ids, mask: c.mask };
  }
  const n = c.mask;
  const ids: number[] = new Array(maxLen).fill(padId);
  const mask: number[] = new Array(maxLen).fill(0);
  for (let i = 0; i < n; i++) {
    ids[i] = c.ids[i];
    mask[i] = 1;
  }
  return { ids, mask };
}

describe('graderInputText', () => {
  it('formats level, title, full-width colon, meaning, <sep>, and sentence', () => {
    expect(
      graderInputText('N5', 'です', 'to be (is / am / are), polite', '私は学生です。'),
    ).toBe('[N5] です：to be (is / am / are), polite<sep>私は学生です。');
  });

  it('handles an empty sentence', () => {
    expect(graderInputText('N2', '〜ばかりに', 'just because… (bad result)', '')).toBe(
      '[N2] 〜ばかりに：just because… (bad result)<sep>',
    );
  });
});

describe('fromTokenizerJson and createTokenizer', () => {
  it('parses HF tokenizer.json structure and handles added tokens, byte fallback, and truncation', () => {
    const rawJson = {
      truncation: { direction: 'Right', max_length: 8 },
      padding: { direction: 'Right', pad_id: 3 },
      added_tokens: [
        { id: 0, content: '<unk>', normalized: false, special: true },
        { id: 1, content: '<s>', normalized: false, special: true },
        { id: 2, content: '</s>', normalized: false, special: true },
        { id: 3, content: '<pad>', normalized: false, special: true },
        { id: 4, content: '<sep>', normalized: false, special: true },
      ],
      post_processor: {
        type: 'TemplateProcessing',
        single: [
          { SpecialToken: { id: '<s>', type_id: 0 } },
          { Sequence: { id: 'A', type_id: 0 } },
          { SpecialToken: { id: '</s>', type_id: 0 } },
        ],
        special_tokens: {
          '<s>': { id: '<s>', ids: [1], tokens: ['<s>'] },
          '</s>': { id: '</s>', ids: [2], tokens: ['</s>'] },
        },
      },
      model: {
        type: 'Unigram',
        unk_id: 0,
        byte_fallback: true,
        vocab: [
          ['<unk>', 0.0],
          ['<s>', 0.0],
          ['</s>', 0.0],
          ['<pad>', 0.0],
          ['<sep>', 0.0],
          ['<0xF0>', 0.0],
          ['<0xA0>', 0.0],
          ['<0xAE>', 0.0],
          ['<0xB7>', 0.0],
          ['▁', -2.0],
          ['あ', -3.0],
        ],
      },
    };

    const spec = fromTokenizerJson(rawJson);
    expect(spec.minScore).toBe(-3.0);
    expect(spec.bosId).toBe(1);
    expect(spec.eosId).toBe(2);
    expect(spec.padId).toBe(3);
    expect(spec.maxLen).toBe(8);

    const tok = createTokenizer(spec);
    // "あ <sep>𠮷" -> <s>(1), あ(10), ▁(9), <sep>(4), <0xF0>(5), <0xA0>(6), <0xAE>(7), </s>(2) (truncated at 8)
    expect(tok.encode('あ <sep>\u{20BB7}')).toEqual({
      inputIds: [1, 10, 9, 4, 5, 6, 7, 2],
      attentionMask: [1, 1, 1, 1, 1, 1, 1, 1],
    });
    // Consecutive unks without byte pieces fuse to a single <unk> (id 0).
    expect(tok.encode('いぅ')).toEqual({
      inputIds: [1, 0, 2, 3, 3, 3, 3, 3],
      attentionMask: [1, 1, 1, 0, 0, 0, 0, 0],
    });
  });
});

describe('sentence tokenizer golden fixture', () => {
  it('matches Python AutoTokenizer exactly on every golden case', () => {
    const fixture: GoldenFixture = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8'));
    const tokenizer = createTokenizer(fixture.spec);
    const { maxLen, padId } = fixture.spec;

    expect(fixture.cases.length).toBeGreaterThanOrEqual(2000);

    let mismatch: Mismatch | null = null;

    for (let i = 0; i < fixture.cases.length; i++) {
      const c = fixture.cases[i];
      const expected = expandCase(c, maxLen, padId);
      const actual = tokenizer.encode(c.text);

      if (actual.inputIds.length !== maxLen) {
        mismatch = {
          caseIndex: i,
          text: c.text,
          field: 'inputIds',
          position: actual.inputIds.length,
          expected: maxLen,
          actual: actual.inputIds.length,
        };
        break;
      }

      if (actual.attentionMask.length !== maxLen) {
        mismatch = {
          caseIndex: i,
          text: c.text,
          field: 'attentionMask',
          position: actual.attentionMask.length,
          expected: maxLen,
          actual: actual.attentionMask.length,
        };
        break;
      }

      for (let pos = 0; pos < maxLen; pos++) {
        if (actual.inputIds[pos] !== expected.ids[pos]) {
          mismatch = {
            caseIndex: i,
            text: c.text,
            field: 'inputIds',
            position: pos,
            expected: expected.ids[pos],
            actual: actual.inputIds[pos],
          };
          break;
        }
        if (actual.attentionMask[pos] !== expected.mask[pos]) {
          mismatch = {
            caseIndex: i,
            text: c.text,
            field: 'attentionMask',
            position: pos,
            expected: expected.mask[pos],
            actual: actual.attentionMask[pos],
          };
          break;
        }
      }

      if (mismatch !== null) break;
    }

    expect(mismatch).toBeNull();
  });
});
