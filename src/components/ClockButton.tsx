import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp, useNow } from '../state/AppProvider';
import { startOfNextLocalDay } from '../stats/dates';
import { dailyPracticeMinutes } from '../time/goals';
import { entryDuration, formatClock, startOfDay, totalsByActivity } from '../time/model';
import { useTime } from '../time/TimeProvider';
import { radius, spacing } from '../theme/colors';
import { Icon } from './Icon';
import { T } from './ui';

const SHADOW = '0px 1px 6px rgba(27,31,51,0.10)';

/**
 * The clock in the corner of the Line and Cards pages: start a timer from
 * there, see it running, and get to Study time. While a timer runs it shows the time in the
 * activity's colour.
 */
export function ClockButton({ flat = false }: { flat?: boolean }) {
  const { colors, isDark } = useApp();
  const { running, activityById } = useTime();
  const now = useNow(running ? 1000 : 60_000);
  const [open, setOpen] = useState(false);
  // Where the button is, so the popover opens right under it on a phone or a wide iPad window.
  const [anchor, setAnchor] = useState<{ bottom: number; right: number } | null>(null);
  const button = useRef<View>(null);
  const { width } = useWindowDimensions();
  const activity = running ? activityById.get(running.activity_id) : undefined;
  const color = activity?.color ?? colors.blue;

  const toggle = () => {
    Haptics.selectionAsync().catch(() => undefined);
    const view = button.current;
    if (!view) return setOpen(true);
    view.measureInWindow((x, y, w, h) => {
      if (Number.isFinite(x) && w > 0) setAnchor({ bottom: y + h, right: width - (x + w) });
      setOpen(true);
    });
  };

  return (
    <View ref={button} collapsable={false}>
      {running ? (
        <Pressable
          onPress={toggle}
          accessibilityRole="button"
          accessibilityLabel={`Open ${activity?.name ?? 'timer'} timer, ${formatClock(entryDuration(running, now))}`}
          hitSlop={4}
          style={({ pressed }) => [styles.running, { backgroundColor: color, transform: [{ scale: pressed ? 0.96 : 1 }] }]}
        >
          <Icon name="timer" size={16} color="#FFFFFF" />
          <T variant="body" color="#FFFFFF" jp={false} maxScale={1.3} style={styles.time}>
            {formatClock(entryDuration(running, now))}
          </T>
        </Pressable>
      ) : (
        <Pressable
          onPress={toggle}
          accessibilityRole="button"
          accessibilityLabel="Start a timer"
          hitSlop={4}
          style={({ pressed }) => [
            styles.idle,
            { backgroundColor: flat ? colors.surfaceAlt : colors.surface, boxShadow: flat || isDark ? undefined : SHADOW, transform: [{ scale: pressed ? 0.94 : 1 }] },
          ]}
        >
          <Icon name="timer" size={20} color={colors.text} />
        </Pressable>
      )}
      <ClockPopover open={open} anchor={anchor} onClose={() => setOpen(false)} />
    </View>
  );
}

/** What the clock opens: today's time against the goal, a row per activity to start, switch or stop, and the way to Study time. */
function ClockPopover({ open, anchor, onClose }: { open: boolean; anchor: { bottom: number; right: number } | null; onClose: () => void }) {
  const { colors, isDark, settings } = useApp();
  const { activities, entries, running, start, stop } = useTime();
  const now = useNow(running ? 1000 : 30_000);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // A hidden activity still shows while it runs, so it can be stopped.
  const visible = activities.filter((a) => !a.archived || a.id === running?.activity_id);
  const totals = totalsByActivity(entries, startOfDay(now), startOfNextLocalDay(now), now);
  const todayMin = Math.floor([...totals.values()].reduce((a, b) => a + b, 0) / 60000);
  const goalMin = dailyPracticeMinutes(settings.timeGoals, now);

  const go = (href: '/timer' | '/track/activities') => {
    onClose();
    router.push(href);
  };

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} supportedOrientations={['portrait', 'landscape']}>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: isDark ? 'rgba(0,0,0,0.45)' : 'rgba(27,31,51,0.18)' }]} onPress={onClose} accessibilityLabel="Close timer" accessibilityRole="button" />
      <View
        style={[
          styles.popover,
          {
            top: anchor ? anchor.bottom + spacing.sm : insets.top + 60,
            right: anchor ? Math.max(spacing.sm, anchor.right) : Math.max(spacing.lg, (width - 640) / 2),
            width: Math.min(320, width - 2 * spacing.lg),
            backgroundColor: colors.surface,
            borderColor: isDark ? colors.border : 'transparent',
          },
        ]}
        accessibilityViewIsModal
      >
        <View style={styles.head}>
          <T variant="body" style={{ flex: 1, fontWeight: '800' }}>
            {running ? 'Timer running' : 'Start a timer'}
          </T>
          {goalMin > 0 && (
            <T variant="small" jp={false} style={{ fontWeight: '700', fontVariant: ['tabular-nums'] }}>
              {`${todayMin} of ${goalMin} min`}
            </T>
          )}
        </View>
        <ScrollView style={{ maxHeight: 320 }} bounces={false}>
          {visible.map((a) => {
            const active = running?.activity_id === a.id;
            return (
              <Pressable
                key={a.id}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => undefined);
                  if (active) stop();
                  else start(a.id);
                  onClose();
                }}
                accessibilityRole="button"
                accessibilityLabel={active ? `Stop ${a.name}` : running ? `Switch to ${a.name}` : `Start ${a.name}`}
                style={({ pressed }) => [styles.row, { borderTopColor: colors.border, opacity: pressed ? 0.6 : 1 }]}
              >
                <View style={[styles.dot, { backgroundColor: active ? a.color : 'transparent', borderColor: a.color }]}>
                  <Icon name={active ? 'stop' : 'play'} size={12} color={active ? '#FFFFFF' : a.color} filled />
                </View>
                <T variant="body" style={{ flex: 1, fontWeight: '700' }} numberOfLines={1}>
                  {a.name}
                </T>
                <T variant="small" jp={false} color={active ? colors.text : colors.textMuted} style={{ fontVariant: ['tabular-nums'], fontWeight: active ? '800' : '500' }}>
                  {active && running ? formatClock(entryDuration(running, now)) : `${Math.floor((totals.get(a.id) ?? 0) / 60000)} min`}
                </T>
              </Pressable>
            );
          })}
        </ScrollView>
        <Pressable onPress={() => go('/track/activities')} accessibilityRole="button" style={({ pressed }) => [styles.row, { borderTopColor: colors.border, opacity: pressed ? 0.6 : 1 }]}>
          <View style={[styles.dot, { borderColor: colors.borderStrong }]}>
            <Icon name="plus" size={14} color={colors.textMuted} strokeWidth={2.6} />
          </View>
          <T variant="body" color={colors.textMuted} style={{ flex: 1, fontWeight: '700' }}>
            New activity
          </T>
        </Pressable>
        <Pressable onPress={() => go('/timer')} accessibilityRole="button" style={({ pressed }) => [styles.open, { backgroundColor: colors.surfaceAlt, opacity: pressed ? 0.7 : 1 }]}>
          <T variant="body" color={colors.accentInk} style={{ fontWeight: '800' }}>
            Open study time
          </T>
          <Icon name="chevronRight" size={16} color={colors.accentInk} strokeWidth={2.6} />
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  idle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  running: { minHeight: 44, paddingLeft: 12, paddingRight: 14, borderRadius: 22, flexDirection: 'row', alignItems: 'center', gap: 6 },
  time: { fontSize: 15, lineHeight: 20, fontWeight: '800', fontVariant: ['tabular-nums'] },
  popover: { position: 'absolute', borderRadius: radius.lg, borderWidth: 1, padding: spacing.md, gap: spacing.xs, boxShadow: '0px 8px 30px rgba(27,31,51,0.18)' },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.xs, paddingBottom: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 48, paddingHorizontal: spacing.xs, borderTopWidth: StyleSheet.hairlineWidth * 2 },
  dot: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  open: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 46, borderRadius: radius.md, marginTop: spacing.xs },
});
