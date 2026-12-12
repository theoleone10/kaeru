import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { T } from '@/components/ui';
import { layoutMetro, mix, polylinePath, type PlacedStop } from '@/map/metroLayout';
import { useApp } from '@/state/AppProvider';
import { dark, type LineColors } from '@/theme/colors';

export type StopStatus = 'mastered' | 'learned' | 'current' | 'ahead';

export interface MetroStop {
  id: string;
  label: string;
  status: StopStatus;
  /** Learned and due for review today: an amber dot. */
  due?: boolean;
  /** A sentence written for it (sentence practice). */
  pencil?: boolean;
  a11y: string;
  onPress: () => void;
  onLongPress?: () => void;
}

/** The amber of a stop that's due for review (the same amber as Go when it's Cards). */
export const DUE_AMBER = '#F2B33D';
const TRACK = 7;
const DOT = 6;
const HIT = 44;
const TRANSFER_RUN = 96;

/**
 * A line drawn like a metro map: the track snakes down the page, solid where you've travelled and
 * lighter ahead, with each stop's name beside it and you (your avatar) at the next stop. It fills
 * the space it's given and scrolls; it opens with the next stop in view.
 */
export function MetroMap({
  stops,
  line,
  padTop,
  padBottom,
  inset,
  transfer,
}: {
  stops: MetroStop[];
  line: LineColors;
  padTop: number;
  padBottom: number;
  /** Space from the map's edges to the track. */
  inset: number;
  /** Where this line meets the next one, after its last stop. */
  transfer?: { label: string; line: LineColors; onPress: () => void };
}) {
  const { colors } = useApp();
  const { height: windowH } = useWindowDimensions();
  const [width, setWidth] = useState(0);
  const isDark = colors === dark;
  const bg = colors.background;

  const map = useMemo(() => (width > 0 ? layoutMetro(stops.length, width, padTop, { inset }) : null), [stops.length, width, padTop, inset]);
  const currentIndex = stops.findIndex((s) => s.status === 'current');
  // The track is travelled up to the next stop, or to the end when every stop is learned.
  const travelledTo = map ? (currentIndex >= 0 ? map.stops[currentIndex].trackIndex : stops.every((s) => s.status !== 'ahead') ? map.track.length - 1 : 0) : 0;
  const ahead = mix(line.line, bg, isDark ? 0.68 : 0.62);
  const aheadDot = mix(line.line, bg, isDark ? 0.5 : 0.42);
  const contentH = map ? map.height + (transfer ? TRANSFER_RUN + 40 : 0) + padBottom : windowH;
  const startY = map && currentIndex >= 0 ? Math.max(0, map.stops[currentIndex].y - windowH * 0.42) : 0;
  const end = map?.end;
  const transferDown = end ? { x: end.x, y: end.y + TRANSFER_RUN } : null;

  return (
    <View style={{ flex: 1 }} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}>
      {map && (
        <ScrollView contentOffset={{ x: 0, y: startY }} showsVerticalScrollIndicator={false} contentContainerStyle={{ height: contentH }}>
          <Svg width={width} height={contentH} style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {transfer && end && transferDown && (
              <Path d={polylinePath([end, transferDown])} stroke={mix(transfer.line.line, bg, isDark ? 0.6 : 0.5)} strokeWidth={TRACK} strokeLinecap="round" fill="none" />
            )}
            <Path d={polylinePath(map.track)} stroke={ahead} strokeWidth={TRACK} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            {travelledTo > 0 && (
              <Path d={polylinePath(map.track.slice(0, travelledTo + 1))} stroke={line.line} strokeWidth={TRACK} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            )}
            {transfer && end && <Circle cx={end.x} cy={end.y} r={10} fill={colors.surface} stroke={colors.text} strokeWidth={3} />}
            {map.stops.map((p, i) => (
              <StopDot key={stops[i].id} p={p} stop={stops[i]} line={line} aheadDot={aheadDot} />
            ))}
          </Svg>
          {map.stops.map((p, i) => (
            <StopLabel key={stops[i].id} p={p} stop={stops[i]} line={line} />
          ))}
          {transfer && transferDown && (
            <Pressable
              onPress={transfer.onPress}
              accessibilityRole="button"
              accessibilityLabel={transfer.label}
              style={({ pressed }) => [
                styles.transfer,
                transferDown.x < width / 2 ? { left: transferDown.x - 14 } : { right: width - transferDown.x - 14 },
                { top: transferDown.y - 4, backgroundColor: transfer.line.soft, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <T variant="small" color={transfer.line.ink} jp={false} style={{ fontWeight: '800' }} maxScale={1.3}>
                {transfer.label}
              </T>
            </Pressable>
          )}
        </ScrollView>
      )}
    </View>
  );
}

function StopDot({ p, stop, line, aheadDot }: { p: PlacedStop; stop: MetroStop; line: LineColors; aheadDot: string }) {
  const { colors } = useApp();
  if (stop.status === 'current') {
    return (
      <>
        <Circle cx={p.x} cy={p.y} r={18} fill={line.line} opacity={0.2} />
        <Circle cx={p.x} cy={p.y} r={10} fill={colors.surface} stroke={line.line} strokeWidth={5} />
      </>
    );
  }
  if (stop.status === 'ahead') return <Circle cx={p.x} cy={p.y} r={DOT} fill={colors.surface} stroke={aheadDot} strokeWidth={3} />;
  return (
    <>
      <Circle cx={p.x} cy={p.y} r={DOT} fill={line.line} stroke={stop.status === 'mastered' ? colors.gold : colors.background} strokeWidth={stop.status === 'mastered' ? 2.5 : 1.5} />
      {stop.due && <Circle cx={p.x + 8} cy={p.y - 8} r={4} fill={DUE_AMBER} stroke={colors.background} strokeWidth={1.5} />}
    </>
  );
}

/** The stop's name beside it (on the sides) or under it (across), and the tap target over both. */
function StopLabel({ p, stop, line }: { p: PlacedStop; stop: MetroStop; line: LineColors }) {
  const { colors } = useApp();
  const current = stop.status === 'current';
  const color = current ? colors.text : stop.status === 'ahead' ? colors.textMuted : colors.text;
  const text = (
    <View style={[styles.labelRow, p.leg === 'right' && { flexDirection: 'row-reverse' }, p.leg === 'across' && { justifyContent: 'center' }]}>
      <T
        variant="small"
        color={color}
        maxScale={1.3}
        numberOfLines={p.leg === 'across' ? 2 : 1}
        style={[
          { fontSize: current ? 15 : 13, lineHeight: current ? 20 : 17, fontWeight: current ? '800' : stop.status === 'ahead' ? '500' : '600', flexShrink: 1 },
          p.leg === 'right' && { textAlign: 'right' },
          p.leg === 'across' && { textAlign: 'center' },
        ]}
      >
        {stop.label}
      </T>
      {stop.pencil && <Icon name="pencil" size={12} color={colors.correctText} strokeWidth={2.6} />}
    </View>
  );

  // Where the name goes: right of a stop on the left side, left of one on the right, under one across (over it for you).
  const box =
    p.leg === 'left'
      ? { left: p.x + 18, top: p.y - 10, width: p.labelWidth }
      : p.leg === 'right'
        ? { left: p.x - 18 - p.labelWidth, top: p.y - 10, width: p.labelWidth }
        : current
          ? { left: p.x - p.labelWidth / 2, top: p.y - 64, width: p.labelWidth, height: 40, justifyContent: 'flex-end' as const }
          : { left: p.x - p.labelWidth / 2, top: p.y + 13, width: p.labelWidth };

  return (
    <>
      <Pressable
        onPress={stop.onPress}
        onLongPress={stop.onLongPress}
        accessibilityRole="button"
        accessibilityLabel={stop.a11y}
        accessibilityHint={stop.onLongPress ? 'Long-press to skip ahead' : undefined}
        style={({ pressed }) => [styles.hit, { left: p.x - HIT / 2, top: p.y - HIT / 2, opacity: pressed ? 0.6 : 1 }]}
      />
      <Pressable onPress={stop.onPress} onLongPress={stop.onLongPress} accessible={false} importantForAccessibility="no" style={[styles.label, box]}>
        {text}
      </Pressable>
      {current && (
        <View pointerEvents="none" style={[styles.you, { left: p.x - 12, top: p.y + 13 }]}>
          <Avatar size={24} />
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  hit: { position: 'absolute', width: HIT, height: HIT, borderRadius: HIT / 2 },
  label: { position: 'absolute' },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  you: { position: 'absolute', width: 24, height: 24 },
  transfer: { position: 'absolute', minHeight: 32, paddingHorizontal: 12, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
