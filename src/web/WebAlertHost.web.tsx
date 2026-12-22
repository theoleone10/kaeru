import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, View, type AlertButton } from 'react-native';
import { Button, T } from '../components/ui';
import { useApp } from '../state/AppProvider';
import { radius, spacing } from '../theme/colors';
import { closeAlert, subscribeAlerts, type WebAlert } from './alert.web';

/**
 * Kaeru's own dialog for Alert.alert in the browser, in the app's colours. Like the phone's:
 * one or two buttons side by side, more stacked, the cancel button last. Escape picks the
 * cancel button (or closes a dialog with only OK); Enter picks the main button, unless the
 * only other choice is destructive, so a stray Enter never deletes anything.
 */
export function WebAlertHost() {
  const [queue, setQueue] = useState<WebAlert[]>([]);
  useEffect(() => subscribeAlerts(setQueue), []);
  const alert = queue[0];
  if (!alert) return null;
  return <Dialog key={alert.id} alert={alert} />;
}

function Dialog({ alert }: { alert: WebAlert }) {
  const { colors } = useApp();
  const cancel = alert.buttons.find((b) => b.style === 'cancel');
  const others = alert.buttons.filter((b) => b !== cancel);
  // Enter's button: the last plain one; an OK-only dialog's OK.
  const plain = [...others].reverse().find((b) => b.style !== 'destructive');
  const enterButton = plain ?? (others.length === 0 ? cancel : undefined);
  const escButton = cancel ?? (alert.buttons.length === 1 ? alert.buttons[0] : undefined);
  const stacked = alert.buttons.length > 2;
  const ordered = stacked ? [...others, ...(cancel ? [cancel] : [])] : [...(cancel ? [cancel] : []), ...others];
  const done = useRef(false);

  const press = (b?: AlertButton) => {
    if (done.current) return;
    done.current = true;
    closeAlert(alert.id, b);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (escButton) press(escButton);
        else if (alert.options?.cancelable !== false && others.length === 0) press();
      } else if (e.key === 'Enter' && enterButton) {
        e.preventDefault();
        e.stopPropagation();
        press(enterButton);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alert.id]);

  // Take focus off the page behind (an answer box would otherwise keep typing).
  useEffect(() => {
    const el = document.activeElement as HTMLElement | null;
    el?.blur?.();
  }, []);

  return (
    <Modal transparent animationType="fade" visible onRequestClose={() => escButton && press(escButton)}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => escButton && cancel && press(cancel)} accessibilityElementsHidden />
        <View accessibilityRole="alert" aria-modal style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={{ gap: spacing.sm }}>
            <T variant="title" style={{ fontSize: 20, lineHeight: 26 }}>
              {alert.title}
            </T>
            {!!alert.message && (
              <T variant="body" color={colors.textMuted} style={{ fontSize: 15, lineHeight: 22 }}>
                {alert.message}
              </T>
            )}
          </View>
          <View style={stacked ? styles.stack : styles.row}>
            {ordered.map((b, i) => (
              <Button
                key={`${b.text}-${i}`}
                label={b.text ?? 'OK'}
                small
                haptic={false}
                kind={b.style === 'destructive' ? 'danger' : b.style === 'cancel' && alert.buttons.length > 1 ? 'secondary' : 'primary'}
                onPress={() => press(b)}
                style={stacked ? undefined : { flex: 1 }}
              />
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, backgroundColor: 'rgba(15, 18, 38, 0.45)' },
  card: { width: '100%', maxWidth: 420, borderRadius: radius.lg, borderWidth: 1, padding: spacing.xl, gap: spacing.xl, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 30, shadowOffset: { width: 0, height: 12 } },
  row: { flexDirection: 'row', gap: spacing.md },
  stack: { gap: spacing.sm },
});
