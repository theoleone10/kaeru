import { StyleSheet, View } from 'react-native';
import { T } from '../../components/ui';
import { useApp } from '../../state/AppProvider';
import { radius, spacing } from '../../theme/colors';
import { levelStops } from './data';

const STOPS = levelStops();

/**
 * The whole course as one line: a station per JLPT level with how many points it has, what it
 * covers and a few of its points. Across the page on a wide screen, down it on a phone.
 */
export function LineStops({ wide }: { wide: boolean }) {
  const { colors, lines } = useApp();

  if (wide) {
    return (
      <View>
        <View style={styles.trackRow}>
          {STOPS.map((s, i) => (
            <View key={s.level} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <View style={[styles.hTrack, { backgroundColor: lines[s.level]!.line, left: i === 0 ? '50%' : 0, right: i === STOPS.length - 1 ? '50%' : 0 }]} />
              <View style={[styles.station, { borderColor: lines[s.level]!.line, backgroundColor: colors.surface }]} />
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row' }}>
          {STOPS.map((s) => (
            <Stop key={s.level} stop={s} centered />
          ))}
        </View>
      </View>
    );
  }

  return (
    <View>
      {STOPS.map((s, i) => (
        <View key={s.level} style={{ flexDirection: 'row', gap: spacing.lg }}>
          <View style={{ width: 28, alignItems: 'center' }}>
            <View style={[styles.vTrack, { backgroundColor: lines[s.level]!.line, top: i === 0 ? 14 : 0, bottom: i === STOPS.length - 1 ? undefined : 0, height: i === STOPS.length - 1 ? 14 : undefined }]} />
            <View style={[styles.station, { borderColor: lines[s.level]!.line, backgroundColor: colors.surface }]} />
          </View>
          <View style={{ flex: 1, paddingBottom: i === STOPS.length - 1 ? 0 : spacing.xl }}>
            <Stop stop={s} />
          </View>
        </View>
      ))}
    </View>
  );
}

function Stop({ stop, centered }: { stop: (typeof STOPS)[number]; centered?: boolean }) {
  const { colors, lines } = useApp();
  const line = lines[stop.level]!;
  return (
    <View style={[{ flex: 1, gap: spacing.xs }, centered ? { alignItems: 'center', paddingHorizontal: spacing.sm } : null]}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm }}>
        <T variant="title" color={line.ink} jp={false} style={{ fontSize: 26, lineHeight: 32 }}>
          {stop.level}
        </T>
        <T variant="small" jp={false} style={{ fontWeight: '700' }}>
          {stop.count} stops
        </T>
      </View>
      <T variant="muted" style={[{ fontSize: 15, lineHeight: 21 }, centered ? { textAlign: 'center' } : null]}>
        {stop.blurb}
      </T>
      <View style={[styles.samples, centered ? { justifyContent: 'center' } : null]}>
        {stop.samples.map((t) => (
          <View key={t} style={[styles.sample, { backgroundColor: line.soft }]}>
            <T variant="small" color={colors.text} style={{ fontSize: 13 }} numberOfLines={1}>
              {t}
            </T>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  trackRow: { flexDirection: 'row', height: 30, marginBottom: spacing.lg, gap: 0 },
  hTrack: { position: 'absolute', height: 8, top: 11 },
  vTrack: { position: 'absolute', width: 8, left: 10 },
  station: { width: 26, height: 26, borderRadius: 13, borderWidth: 6, marginTop: 2 },
  samples: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: spacing.xs },
  sample: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.sm, maxWidth: '100%' },
});
