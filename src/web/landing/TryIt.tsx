import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ClozeSentence } from '../../components/Furigana';
import { Mascot } from '../../components/Mascot';
import { Button, T } from '../../components/ui';
import { playSound } from '../../sound/sounds';
import { useApp } from '../../state/AppProvider';
import { radius, spacing } from '../../theme/colors';
import { demoItems, isRight } from './data';

const ITEMS = demoItems();

/**
 * The landing page's playable demo: three real review questions (N5, N3, N1). Pick the grammar
 * that fills the blank, see whether it was right and what the point means, then go on.
 */
export function TryIt({ onStart, startLabel }: { onStart: () => void; startLabel: string }) {
  const { colors, lines, isDark } = useApp();
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [right, setRight] = useState(0);
  const done = index >= ITEMS.length;
  const item = ITEMS[Math.min(index, ITEMS.length - 1)];
  const shadow = isDark ? undefined : '0px 14px 40px rgba(27,31,51,0.10)';
  if (!item) return null;

  const answered = picked !== null;
  const correct = answered && isRight(item, picked);
  const line = lines[item.point.level]!;

  const pick = (choice: string) => {
    if (answered) return;
    setPicked(choice);
    const ok = isRight(item, choice);
    if (ok) setRight((n) => n + 1);
    playSound(ok ? 'correct' : 'wrong');
  };
  const next = () => {
    setPicked(null);
    setIndex((i) => i + 1);
  };
  const again = () => {
    setPicked(null);
    setRight(0);
    setIndex(0);
  };

  const card = [styles.card, { backgroundColor: colors.surface, borderColor: isDark ? colors.border : 'transparent', boxShadow: shadow }];

  if (done) {
    return (
      <View style={[card, { alignItems: 'center', gap: spacing.md, paddingVertical: 40 }]}>
        <Mascot size={96} mood={right === ITEMS.length ? 'cheer' : 'happy'} bounce />
        <T variant="title" style={{ fontSize: 28, lineHeight: 36, textAlign: 'center' }}>
          {right === ITEMS.length ? 'All three! Next stop: you.' : `${right} of ${ITEMS.length}. Not bad for a first ride.`}
        </T>
        <T variant="muted" style={{ textAlign: 'center', maxWidth: 420 }}>
          {"That was N5, N3 and N1. Kaeru teaches every point before it asks, and brings each one back right before you'd forget it."}
        </T>
        <View style={[styles.doneRow]}>
          <Button label={startLabel} onPress={onStart} style={{ minWidth: 200 }} />
          <Button label="Play again" kind="secondary" onPress={again} style={{ minWidth: 140 }} />
        </View>
      </View>
    );
  }

  return (
    <View style={card}>
      <View style={styles.top}>
        <View style={[styles.level, { backgroundColor: line.line }]}>
          <T variant="small" color="#FFFFFF" jp={false} style={{ fontWeight: '800', fontSize: 12 }}>
            {item.point.level}
          </T>
        </View>
        <T variant="small" jp={false} style={{ fontWeight: '700' }}>
          Question {index + 1} of {ITEMS.length}
        </T>
        <View style={{ flex: 1 }} />
        <View style={styles.dots}>
          {ITEMS.map((d, i) => (
            <View key={d.point.id} style={[styles.dot, { backgroundColor: i < index || (i === index && answered) ? lines[d.point.level]!.line : colors.border }]} />
          ))}
        </View>
      </View>

      <T variant="muted" jp={false} style={{ fontSize: 16 }}>
        {item.example.english}
      </T>
      <View style={{ minHeight: 72, justifyContent: 'flex-end' }}>
        <ClozeSentence example={item.example} state={!answered ? 'empty' : correct ? 'correct' : 'revealed'} size={28} />
      </View>
      {!answered && item.example.hint ? (
        <T variant="small" jp={false}>
          Hint: {item.example.hint}
        </T>
      ) : null}

      <View style={styles.choices}>
        {item.choices.map((c) => {
          const isAnswer = isRight(item, c);
          const kind = !answered ? 'secondary' : isAnswer ? 'success' : c === picked ? 'danger' : 'secondary';
          return (
            <Button
              key={c}
              label={c}
              kind={kind}
              onPress={() => pick(c)}
              disabled={answered && !isAnswer && c !== picked}
              sound={false}
              style={styles.choice}
            />
          );
        })}
      </View>

      {answered && (
        <View style={[styles.feedback, { backgroundColor: correct ? colors.correctSoft : colors.accentSoft }]}>
          <Mascot size={56} mood={correct ? 'cheer' : 'think'} />
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="body" color={correct ? colors.correctText : colors.accentInk} jp={false} style={{ fontWeight: '800' }}>
              {correct ? 'Nice, that one stays lit.' : `Not quite: it's ${item.example.cloze_target}.`}
            </T>
            <T variant="body" style={{ fontWeight: '800', fontSize: 17 }}>
              {item.point.title}
            </T>
            <T variant="muted" style={{ fontSize: 14, lineHeight: 20 }}>
              {item.point.meaning}
            </T>
          </View>
          <Button label={index === ITEMS.length - 1 ? 'Finish' : 'Next'} onPress={next} small style={{ minWidth: 96, alignSelf: 'center' }} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.xl, gap: spacing.md },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  level: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 22, height: 6, borderRadius: 3 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  choice: { flexGrow: 1, flexBasis: '45%' },
  feedback: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.md, borderRadius: radius.md, padding: spacing.md },
  doneRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.md, marginTop: spacing.sm },
});
