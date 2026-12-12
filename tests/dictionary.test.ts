/// <reference types="node" />
import { readFileSync } from 'fs';
import { join } from 'path';
import { gunzipSync, strFromU8 } from 'fflate';
import { addWordNote, decksWithWord, getNote } from '@/anki/notes';
import { migrate } from '@/db/migrations';
import { deinflect } from '@/dictionary/deinflect';
import { buildDictionary, cardFor, lookup, segment, wordAt, type RawDictionary } from '@/dictionary/dictionary';
import { exampleHtml, furiganaAt, sentenceText } from '@/dictionary/sentence';
import { openNodeDb } from './helpers/nodeDb';

const raw = JSON.parse(strFromU8(gunzipSync(readFileSync(join(__dirname, '..', 'assets', 'dictionary', 'words.json.gz'))))) as RawDictionary;
const dict = buildDictionary(raw);

const words = (text: string) => segment(dict, text).map((t) => t.text);
const best = (text: string, hint?: string) => {
  const m = lookup(dict, text, hint)[0];
  return m ? cardFor(m, hint) : null;
};

describe('deinflect', () => {
  const forms = (s: string) => deinflect(s).map((d) => d.term);
  it('undoes chains of endings', () => {
    expect(forms('食べていました')).toContain('食べる');
    expect(forms('行かなかった')).toContain('行く');
    expect(forms('飲みたくない')).toContain('飲む');
    expect(forms('高かったら')).toContain('高い');
    expect(forms('勉強しています')).toContain('勉強');
    expect(forms('来られない')).toContain('来る');
    expect(forms('読まされた')).toContain('読む');
  });
});

describe('lookup', () => {
  it('finds plain and inflected words', () => {
    expect(best('食べた')).toMatchObject({ word: '食べる', reading: 'たべる' });
    expect(best('行って', 'い')).toMatchObject({ word: '行く', reading: 'いく' });
    expect(best('高くて')).toMatchObject({ word: '高い', reading: 'たかい' });
    expect(best('勉強します')).toMatchObject({ word: '勉強', reading: 'べんきょう' });
  });
  it('reads kana as the kana word, not a kanji word with the same sound', () => {
    expect(best('は')?.meaning).toMatch(/topic/);
    expect(best('する')).toMatchObject({ word: 'する', reading: '' });
  });
  it('uses furigana to choose between readings', () => {
    const [m] = lookup(dict, '方', 'かた');
    expect(cardFor(m, 'かた').reading).toBe('かた');
    const [n] = lookup(dict, '方', 'ほう');
    expect(cardFor(n, 'ほう').reading).toBe('ほう');
  });
});

describe('segment', () => {
  it('splits a sentence into words', () => {
    expect(words('私は学生です。')).toEqual(['私', 'は', '学生', 'です', '。']);
    expect(words('毎朝コーヒーを飲みます。')).toEqual(['毎朝', 'コーヒー', 'を', '飲みます', '。']);
    expect(words('日本語を勉強しています')).toEqual(['日本語', 'を', '勉強しています']);
  });
  it('covers every character, words or not', () => {
    const text = 'Tanakaさんは2時に来た！';
    expect(segment(dict, text).map((t) => t.text).join('')).toBe(text);
  });
  it('splits every lesson example without losing text', () => {
    for (const level of ['n5', 'n4', 'n3', 'n2', 'n1']) {
      const content = JSON.parse(readFileSync(join(__dirname, '..', 'content', `${level}.json`), 'utf8')) as { points: { examples: { japanese: string }[] }[] };
      for (const p of content.points) {
        for (const ex of p.examples) expect(segment(dict, ex.japanese).map((t) => t.text).join('')).toBe(ex.japanese);
      }
    }
  });
});

describe('wordAt', () => {
  it('gives the word under a character and the other words there', () => {
    const at = wordAt(dict, '日本語を話します', 1)!;
    expect(at.word.text).toBe('日本語');
    expect(at.others.map((o) => o.text)).toEqual(expect.arrayContaining(['日本']));
  });
  it('is null outside the text', () => {
    expect(wordAt(dict, 'abc', 5)).toBeNull();
  });
});

describe('sentence helpers', () => {
  const markup = '{私|わたし}は{学生|がくせい}です。';
  it('reads furigana at a spot', () => {
    expect(sentenceText(markup)).toBe('私は学生です。');
    const at = furiganaAt(markup);
    expect(at(0)).toBe('わたし');
    expect(at(2)).toBe('がくせい');
    expect(at(1)).toBeUndefined();
  });
  it('bolds the word in the example', () => {
    expect(exampleHtml(markup, 2, 4)).toBe('<ruby>私<rt>わたし</rt></ruby>は<b><ruby>学生<rt>がくせい</rt></ruby></b>です。');
    expect(exampleHtml('毎朝<飲む>', 2, 3)).toBe('毎朝<b>&lt;</b>飲む&gt;');
  });
});

describe('saving a word', () => {
  it('adds a vocab card and finds it again', async () => {
    const db = openNodeDb();
    await migrate(db);
    const made = await addWordNote(db, 'Words::Lessons', { word: '学生', reading: 'がくせい', meaning: 'student', exampleHtml: exampleHtml('{私|わたし}は{学生|がくせい}です。', 2, 4) });
    expect(made).toBe(1);
    expect(await decksWithWord(db, '学生')).toEqual(['Words::Lessons']);
    expect(await decksWithWord(db, '先生')).toEqual([]);
    const row = await db.getFirstAsync<{ id: number }>('SELECT id FROM anki_notes');
    const note = await getNote(db, row!.id);
    expect(note?.notetype.name).toBe('Kaeru Japanese Vocab');
    expect(note?.values.slice(0, 3)).toEqual(['学生', 'がくせい', 'student']);
  });
  it('drops a reading that just repeats a kana word', async () => {
    const db = openNodeDb();
    await migrate(db);
    await addWordNote(db, 'Words', { word: 'する', reading: 'する', meaning: 'to do', exampleHtml: '' });
    const row = await db.getFirstAsync<{ fields: string }>('SELECT fields FROM anki_notes');
    expect(JSON.parse(row!.fields)).toEqual(['する', '', 'to do', '']);
  });
});
