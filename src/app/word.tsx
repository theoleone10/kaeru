import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { ankiChanged } from '@/anki/changes';
import { addWordNote, cleanDeckPath, deckPaths, decksWithWord, EmptyNoteError } from '@/anki/notes';
import { BottomBar, Chip, Input } from '@/components/FormControls';
import { FuriganaText } from '@/components/Furigana';
import { Icon } from '@/components/Icon';
import { Button, Section, T } from '@/components/ui';
import { getKv, setKv } from '@/db/repo';
import { cardFor, wordAt, type Dictionary, type Match, type Token } from '@/dictionary/dictionary';
import { loadDictionary } from '@/dictionary/load';
import { exampleHtml, furiganaAt, sentenceText } from '@/dictionary/sentence';
import { useApp } from '@/state/AppProvider';
import { spacing } from '@/theme/colors';
import { useSidePadding } from '@/theme/layout';

/** A deck to start when there are none yet. */
const FIRST_DECK = 'My words';

interface Pick {
  token: Token;
  match: Match | null;
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

/**
 * The sheet that opens when a Japanese word is pressed and held (see WordPress): the word
 * with its reading and meaning, other words at that spot, and a deck to save it to as a
 * Kaeru Japanese Vocab card with the sentence as its example.
 * Params: `s` the sentence's furigana markup, `at` the pressed character's index in its text.
 */
export default function WordSheet() {
  const side = useSidePadding();
  const db = useSQLiteContext();
  const { colors } = useApp();
  const params = useLocalSearchParams<{ s?: string; at?: string }>();
  const markup = one(params.s);
  const at = Number(one(params.at)) || 0;
  const text = useMemo(() => sentenceText(markup), [markup]);

  const [dict, setDict] = useState<Dictionary | null>(null);
  const [failed, setFailed] = useState(false);
  const [decks, setDecks] = useState<string[]>([]);
  const [deck, setDeck] = useState('');
  const [newDeck, setNewDeck] = useState<string | null>(null);
  const [pickIdx, setPickIdx] = useState(0);
  /** What's been typed over the suggested card, for the word picked at the time. */
  const [draft, setDraft] = useState<{ pick: number; word: string; reading: string; meaning: string } | null>(null);
  const [editingPick, setEditingPick] = useState<number | null>(null);
  const [already, setAlready] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState<{ pick: number; text: string } | null>(null);

  useEffect(() => {
    let alive = true;
    loadDictionary().then(
      (d) => alive && setDict(d),
      () => alive && setFailed(true),
    );
    (async () => {
      const [paths, meta] = await Promise.all([deckPaths(db), getKv(db, 'meta')]);
      if (!alive) return;
      setDecks(paths);
      const last = typeof meta.anki_add_deck === 'string' && paths.includes(meta.anki_add_deck) ? meta.anki_add_deck : (paths[0] ?? '');
      setDeck(last);
      if (paths.length === 0) setNewDeck(FIRST_DECK);
    })();
    return () => {
      alive = false;
    };
  }, [db]);

  const hintAt = useMemo(() => furiganaAt(markup), [markup]);
  const found = useMemo(() => (dict ? wordAt(dict, text, at, hintAt) : null), [dict, text, at, hintAt]);

  // The word under the finger first, then each other reading of that spot.
  const picks = useMemo<Pick[]>(() => {
    if (!found) return [];
    const list: Pick[] = found.word.matches.slice(0, 3).map((match) => ({ token: found.word, match }));
    for (const t of found.others) for (const match of t.matches.slice(0, 2)) list.push({ token: t, match });
    if (!list.length) list.push({ token: found.word, match: null });
    return list.slice(0, 9);
  }, [found]);
  const pick = picks[pickIdx] ?? null;
  // Nothing to look up yet (still loading, or the dictionary couldn't open): the pressed character.
  const span = pick?.token ?? { start: at, end: Math.min(text.length, at + 1), text: text.slice(at, at + 1), matches: [] };

  const suggested = useMemo(() => {
    if (pick?.match) return cardFor(pick.match, hintAt(pick.token.start));
    return { word: span.text, reading: '', meaning: '' };
  }, [pick, hintAt, span.text]);
  const card = draft && draft.pick === pickIdx ? draft : { pick: pickIdx, ...suggested };
  const { word, reading, meaning } = card;
  const setField = (f: 'word' | 'reading' | 'meaning') => (v: string) => setDraft({ ...card, [f]: v });
  // Nothing found: the fields are all there is, so they're open from the start.
  const editing = editingPick === pickIdx || !pick?.match;
  const addedText = added && added.pick === pickIdx ? added.text : null;

  useEffect(() => {
    let alive = true;
    if (!word) return;
    decksWithWord(db, word).then((d) => alive && setAlready(d));
    return () => {
      alive = false;
    };
  }, [db, word, addedText]);

  const targetDeck = cleanDeckPath(newDeck ?? deck);
  const canSave = word.trim() !== '' && meaning.trim() !== '' && targetDeck !== '' && !addedText;

  const save = async () => {
    setBusy(true);
    try {
      await addWordNote(db, targetDeck, { word, reading, meaning, exampleHtml: exampleHtml(markup, span.start, span.end) });
      await setKv(db, 'meta', 'anki_add_deck', targetDeck);
      ankiChanged();
      if (newDeck !== null) {
        setDecks(await deckPaths(db));
        setDeck(targetDeck);
        setNewDeck(null);
      }
      setAdded({ pick: pickIdx, text: `Added ${word.trim()} to ${targetDeck.replaceAll('::', ' › ')}` });
    } catch (e) {
      Alert.alert(e instanceof EmptyNoteError ? 'Nothing to study' : 'Could not save', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const loading = !dict && !failed;
  const senses = pick?.match?.entry.senses ?? [];
  const inflected = pick?.match && span.text !== pick.match.key ? span.text : null;
  const reasons = pick?.match?.reasons ?? [];
  const otherDecks = word ? already.filter((d) => !addedText || d !== targetDeck) : [];

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={100}>
      <ScrollView contentContainerStyle={[styles.content, { paddingHorizontal: side }]} keyboardShouldPersistTaps="handled">
        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.accentInk} />
            <T variant="small">Opening the dictionary…</T>
          </View>
        ) : (
          <>
            <View style={{ gap: spacing.sm }}>
              <FuriganaText markup={reading ? `{${word}|${reading}}` : word} size={34} holdable={false} showFurigana />
              {inflected && (
                <T variant="small">
                  In the sentence: {inflected}
                  {reasons.length ? ` (${reasons.join(', ')})` : ''}
                </T>
              )}
              {failed && <T variant="small">The dictionary couldn’t open, so type the card in yourself.</T>}
              {!failed && !pick?.match && <T variant="small">This isn’t in Kaeru’s dictionary. You can still type the card in yourself.</T>}
              {senses.length > 0 && (
                <View style={{ gap: 4 }}>
                  {senses.map((s, i) => (
                    <T key={i} variant="body">
                      {senses.length > 1 ? `${i + 1}. ${s}` : s}
                    </T>
                  ))}
                </View>
              )}
            </View>

            {picks.length > 1 && (
              <Section label="Other words here" style={styles.section}>
                <View style={styles.chips}>
                  {picks.map((p, i) => {
                    const c = p.match ? cardFor(p.match, hintAt(p.token.start)) : null;
                    const label = c ? (c.reading ? `${c.word} · ${c.reading}` : c.word) : p.token.text;
                    return <Chip key={`${i}-${label}`} label={label} active={i === pickIdx} onPress={() => setPickIdx(i)} role="radio" />;
                  })}
                </View>
              </Section>
            )}

            <Section label="From the sentence" style={styles.section}>
              <FuriganaText markup={markup} size={18} holdable={false} />
            </Section>

            <Section
              label="Card"
              style={styles.section}
              right={
                !editing && pick?.match ? (
                  <Button label="Edit" kind="ghost" small onPress={() => setEditingPick(pickIdx)} />
                ) : undefined
              }
            >
              {editing ? (
                <View style={{ gap: 10 }}>
                  <Input value={word} onChangeText={setField('word')} placeholder="Word" accessibilityLabel="Word" autoCapitalize="none" big />
                  <Input value={reading} onChangeText={setField('reading')} placeholder="Reading in kana" accessibilityLabel="Reading" autoCapitalize="none" />
                  <Input value={meaning} onChangeText={setField('meaning')} placeholder="Meaning" accessibilityLabel="Meaning" autoCapitalize="none" multiline style={styles.multiline} />
                </View>
              ) : (
                <T variant="muted">
                  {word}
                  {reading ? ` (${reading})` : ''} · {meaning}
                </T>
              )}
            </Section>

            <Section label="Deck" style={styles.section}>
              <View style={styles.chips}>
                {decks.map((d) => (
                  <Chip
                    key={d}
                    label={d.replaceAll('::', ' › ')}
                    active={newDeck === null && deck === d}
                    role="radio"
                    onPress={() => {
                      setDeck(d);
                      setNewDeck(null);
                    }}
                  />
                ))}
                <Chip label="New deck" icon="plus" active={newDeck !== null} onPress={() => setNewDeck(newDeck ?? '')} />
              </View>
              {newDeck !== null && (
                <Input value={newDeck} onChangeText={setNewDeck} placeholder="Deck name (use :: for a subdeck)" accessibilityLabel="New deck name" />
              )}
              {otherDecks.length > 0 && <T variant="small">Already in {otherDecks.map((d) => d.replaceAll('::', ' › ')).join(', ')}</T>}
            </Section>

            {addedText && (
              <View style={styles.added}>
                <Icon name="check" size={20} color={colors.correct} strokeWidth={2.6} />
                <T variant="small" color={colors.correctText} style={{ fontWeight: '700', flex: 1 }}>
                  {addedText}
                </T>
              </View>
            )}
          </>
        )}
      </ScrollView>
      <BottomBar>
        {addedText ? (
          <Button label="Done" onPress={() => router.back()} />
        ) : (
          <Button label={targetDeck ? `Add to ${targetDeck.replaceAll('::', ' › ')}` : 'Add card'} onPress={save} loading={busy} disabled={!canSave || loading} />
        )}
      </BottomBar>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 18, paddingBottom: spacing.xl, gap: 22 },
  loading: { alignItems: 'center', gap: spacing.sm, paddingVertical: 40 },
  section: { gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  multiline: { paddingTop: 11, paddingBottom: 11, textAlignVertical: 'top' },
  added: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
