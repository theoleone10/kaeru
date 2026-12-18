import { createElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { useApp } from '../state/AppProvider';
import { FONTS, spacing } from '../theme/colors';
import { T } from './ui';

const pad = (n: number) => String(n).padStart(2, '0');
/** Local date (and time) in the form the browser's date inputs take. */
const toDateValue = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toLocalValue = (d: Date) => `${toDateValue(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** The browser's own date (and time) picker, in the row layout of the phone's field. */
export function DateTimeField({
  label,
  value,
  onChange,
  mode = 'datetime',
  maximumDate,
}: {
  label: string;
  value: number;
  onChange: (t: number) => void;
  mode?: 'datetime' | 'date';
  maximumDate?: number;
}) {
  const { colors, isDark } = useApp();
  const d = new Date(value);
  const toValue = mode === 'date' ? toDateValue : toLocalValue;
  return (
    <View style={styles.row}>
      <T variant="body" style={styles.label}>
        {label}
      </T>
      {createElement('input', {
        type: mode === 'date' ? 'date' : 'datetime-local',
        value: toValue(d),
        max: maximumDate === undefined ? undefined : toValue(new Date(maximumDate)),
        'aria-label': label,
        onChange: (e: { target: { value: string } }) => {
          const v = e.target.value;
          if (!v) return;
          // Parsed as local time; a date alone keeps the time of day it had.
          const next = mode === 'date' ? new Date(`${v}T${pad(d.getHours())}:${pad(d.getMinutes())}`) : new Date(v);
          if (!Number.isNaN(next.getTime())) onChange(next.getTime());
        },
        style: {
          minHeight: 36,
          padding: '0 12px',
          border: 0,
          borderRadius: 10,
          backgroundColor: colors.surfaceAlt,
          color: colors.text,
          colorScheme: isDark ? 'dark' : 'light',
          fontFamily: FONTS.bold,
          fontSize: 15,
          fontVariantNumeric: 'tabular-nums',
          cursor: 'pointer',
        },
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 54, gap: spacing.md },
  label: { fontWeight: '700' },
});
