import { router } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatMinuteOfDay } from '../notifications/plan';
import { useApp } from '../state/AppProvider';
import { spacing } from '../theme/colors';
import { Icon, type IconName } from './Icon';
import { IconTile, Stepper, T } from './ui';
import { useSidePadding } from '../theme/layout';

/** The scrolling body of a settings page. */
export function Page({ children }: { children: React.ReactNode }) {
  const side = useSidePadding();
  const insets = useSafeAreaInsets();
  const { colors } = useApp();
  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ paddingHorizontal: side, paddingTop: spacing.md, gap: 22, paddingBottom: insets.bottom + spacing.xxl }}>
      {children}
    </ScrollView>
  );
}

/** A settings row: a rule above, the label (and a quiet detail) on the left, a control on the right. */
export function Row({ label, detail, children }: { label: string; detail?: string; children: React.ReactNode }) {
  const { colors } = useApp();
  return (
    <View style={[rowStyles.row, { borderTopColor: colors.border }]}>
      <View style={{ flex: 1, gap: 1 }}>
        <T variant="body" style={{ fontWeight: '700' }}>
          {label}
        </T>
        {detail && <T variant="small">{detail}</T>}
      </View>
      {children}
    </View>
  );
}

/** A group of rows, with an optional small label, closed off with a rule under the last one. */
export function Group({ label, children }: { label?: string; children: React.ReactNode }) {
  const { colors } = useApp();
  return (
    <View style={{ gap: 6 }}>
      {label && (
        <T variant="small" style={{ fontWeight: '700' }}>
          {label}
        </T>
      )}
      <View style={{ borderBottomWidth: StyleSheet.hairlineWidth * 2, borderBottomColor: colors.border }}>{children}</View>
    </View>
  );
}

/** A switch in the app's colours. */
export function Toggle({ value, onValueChange, label }: { value: boolean; onValueChange: (v: boolean) => void; label: string }) {
  const { colors } = useApp();
  return (
    <Switch
      value={value}
      onValueChange={onValueChange}
      accessibilityLabel={label}
      trackColor={{ true: colors.correct, false: colors.borderStrong }}
      thumbColor="#FFFFFF"
      {...WEB_THUMB}
      ios_backgroundColor={colors.borderStrong}
    />
  );
}

const DAY_MIN = 24 * 60;
const wrap = (m: number) => ((m % DAY_MIN) + DAY_MIN) % DAY_MIN;

export function TimeStepper({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  // Wraps around midnight in 30-minute steps.
  return <Stepper value={1} display={formatMinuteOfDay(value)} min={0} max={2} onChange={(v) => onChange(wrap(value + (v - 1) * 30))} />;
}

export function LinkRow({
  label,
  icon,
  onPress,
  href,
  busy,
  danger,
  chevron,
}: {
  label: string;
  /** A small soft icon tile on the left (account rows). */
  icon?: IconName;
  onPress?: () => void;
  href?: '/legal/privacy' | '/legal/terms';
  busy?: boolean;
  danger?: boolean;
  chevron?: boolean;
}) {
  const { colors } = useApp();
  const tile =
    icon === 'cloudUp'
      ? { color: colors.accentInk, soft: colors.accentSoft }
      : icon === 'upload' || icon === 'download'
        ? { color: colors.blueText, soft: colors.blueSoft }
        : danger
          ? { color: colors.wrongText, soft: colors.wrongSoft }
          : { color: colors.textMuted, soft: colors.surfaceAlt };
  // A plain Pressable rather than <Link asChild>: on web the Link slot drops the function style, so the row lost its layout.
  return (
    <Pressable
      onPress={href ? () => router.push(href) : onPress}
      disabled={busy}
      accessibilityRole={href ? 'link' : 'button'}
      accessibilityLabel={label}
      style={({ pressed }) => [rowStyles.row, { borderTopColor: colors.border, opacity: pressed || busy ? 0.6 : 1 }]}
    >
      {icon && <IconTile icon={icon} color={tile.color} soft={tile.soft} size={34} filled={false} />}
      <T variant="body" color={danger ? colors.wrongText : colors.text} style={{ flex: 1, fontWeight: '700' }}>
        {label}
      </T>
      {busy ? <ActivityIndicator color={colors.textMuted} /> : (href || chevron) && <Icon name="chevronRight" size={18} color={colors.textFaint} strokeWidth={2.4} />}
    </Pressable>
  );
}

/** react-native-web's Switch takes the on-state thumb colour separately. */
const WEB_THUMB = { activeThumbColor: '#FFFFFF' } as object;

export const rowStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 54, paddingVertical: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth * 2 },
});
