import { useEffect, useMemo, useRef, useState } from 'react';
import { type NativeScrollEvent, type NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Icon } from '@/components/Icon';
import { T } from '@/components/ui';
import { cityBackdrop, seasonOf, type CityStop, type Season } from '@/map/cityBackdrop';
import { layoutMetro, mix, polylinePath, type PlacedStop } from '@/map/metroLayout';
import { useApp, useNow } from '@/state/AppProvider';
import { dark, type LineColors } from '@/theme/colors';

/** `paused`: learned, with its reviews paused. `current` is the one next stop across every line. */
export type StopStatus = 'mastered' | 'learned' | 'paused' | 'current' | 'ahead';

export interface MetroStop {
  id: string;
  label: string;
  status: StopStatus;
  /** Learned and due for review today: an amber ring that goes back to a lit station once reviewed. */
  due?: boolean;
  /** A sentence written for it (sentence practice). */
  pencil?: boolean;
  a11y: string;
  onPress: () => void;
  onLongPress?: () => void;
}

const TRACK = 9;
/** How round the track's corners are. */
const CURVE = 22;
const DOT = 7;
const HIT = 44;
const TRANSFER_RUN = 96;
/** How close to the next stop a scroll has to end, as a share of the screen's height, to settle on it. */
const SNAP = 0.28;
/** How far from the next stop you scroll, as a share of the screen's height, before a button offers the way back. */
const AWAY = 0.45;

/**
 * A line drawn like a subway map: the track winds down the page on its own route, solid where
 * you've travelled and lighter ahead, with white stations, each stop's name beside it and a big
 * ringed station at the next stop. It fills the space it's given and scrolls; it opens with the
 * next stop in view.
 */
export function MetroMap({
  stops,
  line,
  padTop,
  padBottom,
  inset,
  seed,
  transfer,
  margin,
}: {
  stops: MetroStop[];
  line: LineColors;
  padTop: number;
  padBottom: number;
  /** Space from the map's edges to the track. */
  inset: number;
  /** Picks this line's route, so each line has its own shape and keeps it. */
  seed: string;
  /** Where this line meets the next one, after its last stop. */
  transfer?: { label: string; line: LineColors; onPress: () => void };
  /** Room kept clear of the track on each side, such as for the next-stop card beside the map on
   * iPad. The city behind the line still fills the whole width. */
  margin?: { left: number; right: number };
}) {
  const { colors } = useApp();
  const { height: windowH } = useWindowDimensions();
  const [width, setWidth] = useState(0);
  const isDark = colors === dark;
  const bg = colors.background;

  const left = margin?.left ?? 0;
  const right = margin?.right ?? 0;
  const map = useMemo(() => {
    if (width <= 0) return null;
    const m = layoutMetro(stops.length, Math.max(120, width - left - right), padTop, { inset, seed });
    if (left === 0) return m;
    const move = <P extends { x: number }>(p: P): P => ({ ...p, x: p.x + left });
    return { ...m, stops: m.stops.map(move), track: m.track.map(move), end: move(m.end) };
  }, [stops.length, width, left, right, padTop, inset, seed]);
  // The next stop, or on a line that doesn't have it, the first stop not learned yet.
  const currentIndex = stops.findIndex((s) => s.status === 'current');
  const openIndex = currentIndex >= 0 ? currentIndex : stops.findIndex((s) => s.status === 'ahead');
  // The track is travelled up to that stop, or to the end when every stop is learned.
  const travelledTo = map ? (openIndex >= 0 ? map.stops[openIndex].trackIndex : map.track.length - 1) : 0;
  const ahead = mix(line.line, bg, isDark ? 0.68 : 0.62);
  const aheadDot = mix(line.line, bg, isDark ? 0.5 : 0.42);
  const contentH = map ? map.height + (transfer ? TRANSFER_RUN + 40 : 0) + padBottom : windowH;
  const startY = map && openIndex >= 0 ? Math.max(0, map.stops[openIndex].y - windowH * 0.42) : 0;
  // The map rests on the next stop: a scroll that ends near it settles back onto it, and once
  // you've scrolled away a button takes you back.
  const scroller = useRef<ScrollView>(null);
  // Which way the next stop lies once you've scrolled away from it; kept as state only when it
  // changes, so scrolling doesn't redraw the map.
  const [homeIs, setHomeIs] = useState<'up' | 'down' | null>(null);
  const hasHome = map !== null && openIndex >= 0;
  const goHome = () => scroller.current?.scrollTo({ y: startY, animated: true });
  const settle = (at: number) => {
    const off = Math.abs(at - startY);
    if (hasHome && off > 2 && off < windowH * SNAP) goHome();
  };
  // Open on the next stop, and move to the new one when it changes (contentOffset alone only
  // works on first draw, and not at all on the web).
  const placedAt = useRef<number | null>(null);
  const ready = map !== null;
  useEffect(() => {
    if (!ready || openIndex < 0 || placedAt.current === openIndex) return;
    const first = placedAt.current === null;
    placedAt.current = openIndex;
    scroller.current?.scrollTo({ y: startY, animated: !first });
    setHomeIs(null);
  }, [ready, openIndex, startY]);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const at = e.nativeEvent.contentOffset.y;
    const next = !hasHome || Math.abs(at - startY) <= windowH * AWAY ? null : at > startY ? 'up' : 'down';
    if (next !== homeIs) setHomeIs(next);
  };
  const onDragEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    // A fling keeps moving, so wait for it to stop before settling.
    if (Math.abs(e.nativeEvent.velocity?.y ?? 0) < 0.05) settle(e.nativeEvent.contentOffset.y);
  };
  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => settle(e.nativeEvent.contentOffset.y);
  const end = map?.end;
  const transferDown = end ? { x: end.x, y: end.y + TRANSFER_RUN } : null;

  return (
    <View style={{ flex: 1 }} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}>
      {map && (
        <ScrollView
          ref={scroller}
          contentOffset={{ x: 0, y: startY }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ height: contentH }}
          onScroll={onScroll}
          scrollEventThrottle={32}
          onScrollEndDrag={onDragEnd}
          onMomentumScrollEnd={onMomentumEnd}
        >
          <Svg width={width} height={contentH} style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <City width={width} height={contentH} seed={seed} stops={map.stops} />
            {transfer && end && transferDown && (
              <Path d={polylinePath([end, transferDown])} stroke={mix(transfer.line.line, bg, isDark ? 0.6 : 0.5)} strokeWidth={TRACK} strokeLinecap="round" fill="none" />
            )}
            <Path d={polylinePath(map.track, CURVE)} stroke={ahead} strokeWidth={TRACK} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            {travelledTo > 0 && (
              <Path d={polylinePath(map.track, CURVE, travelledTo)} stroke={line.line} strokeWidth={TRACK} strokeLinecap="round" strokeLinejoin="round" fill="none" />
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
      {homeIs && (
        <View style={[styles.homeRow, { bottom: padBottom - 8, left: margin?.left ?? 0, right: margin?.right ?? 0 }]} pointerEvents="box-none">
          <Pressable
            onPress={goHome}
            accessibilityRole="button"
            accessibilityLabel="Back to your next stop"
            hitSlop={8}
            style={({ pressed }) => [styles.home, { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.7 : 1 }]}
          >
            <View style={homeIs === 'up' ? { transform: [{ rotate: '180deg' }] } : undefined}>
              <Icon name="chevronDown" size={18} color={line.line} strokeWidth={2.6} />
            </View>
            <T variant="small" color={colors.text} jp={false} style={{ fontWeight: '800' }} maxScale={1.3}>
              Your stop
            </T>
          </Pressable>
        </View>
      )}
    </View>
  );
}

/** Colours for the city behind the line, in light and dark: the ground, streets, river, and each season's parks. */
const CITY = {
  light: { land: '#EDEFF5', road: '#FFFFFF', river: '#D3E4F6', trunk: '#C9B39E' },
  dark: { land: '#141827', road: '#1B2032', river: '#13253B', trunk: '#4A3A30' },
};
/** How far the city fades out at the edges of the map. */
const FADE = 36;
const SEASON: Record<Season, { light: { park: string; crown: string; drift: string }; dark: { park: string; crown: string; drift: string } }> = {
  spring: { light: { park: '#DCEEDE', crown: '#F5C6D6', drift: '#F3B6CB' }, dark: { park: '#14261A', crown: '#5A2E42', drift: '#7A4058' } },
  summer: { light: { park: '#D3EBD6', crown: '#A9D3AF', drift: '' }, dark: { park: '#13281A', crown: '#2B4A31', drift: '' } },
  autumn: { light: { park: '#EFE7D6', crown: '#EBA77A', drift: '#E9B07E' }, dark: { park: '#2A2418', crown: '#6B3A22', drift: '#7A4A2A' } },
  winter: { light: { park: '#E6ECF3', crown: '#B9D3C9', drift: '#C3CDE0' }, dark: { park: '#182031', crown: '#2D4A44', drift: '#55607F' } },
};

/**
 * A faint city under the line, like the streets on a real subway map. Its parks follow the
 * season, with a little snow, petals or leaves over the map. It only decorates, so it stays
 * quiet behind the stops and their names.
 */
function City({ width, height, seed, stops }: { width: number; height: number; seed: string; stops: readonly CityStop[] }) {
  const { colors } = useApp();
  const now = useNow(60 * 60_000);
  const season = seasonOf(new Date(now));
  const mode = colors === dark ? 'dark' : 'light';
  const c = CITY[mode];
  const s = SEASON[season][mode];
  const city = useMemo(() => cityBackdrop(width, height, seed, season, stops), [width, height, seed, season, stops]);
  const id = `city-${seed.replace(/[^A-Za-z0-9]/g, '')}-${mode}`;
  return (
    <>
      <Rect x={0} y={0} width={width} height={height} fill={c.land} />
      <Path d={city.river} stroke={c.river} strokeWidth={28} strokeLinecap="round" fill="none" />
      <Path d={city.streets} stroke={c.road} strokeWidth={3} fill="none" />
      <Path d={city.roads} stroke={c.road} strokeWidth={9} fill="none" />
      {city.parks.map((p, i) => (
        <Rect key={i} x={p.x} y={p.y} width={p.w} height={p.h} rx={14} fill={s.park} />
      ))}
      <Path d={city.trunks} fill={c.trunk} />
      <Path d={city.crowns} fill={s.crown} />
      {city.drift !== '' && <Path d={city.drift} fill={s.drift} />}
      {/* The city fades into the page at its edges, so on a wide screen it doesn't sit in a hard box. */}
      <Defs>
        <LinearGradient id={`${id}x`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={colors.background} stopOpacity={1} />
          <Stop offset="1" stopColor={colors.background} stopOpacity={0} />
        </LinearGradient>
        <LinearGradient id={`${id}y`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.background} stopOpacity={1} />
          <Stop offset="1" stopColor={colors.background} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={FADE} height={height} fill={`url(#${id}x)`} />
      <Rect x={width - FADE} y={0} width={FADE} height={height} fill={`url(#${id}x)`} transform={`rotate(180 ${width - FADE / 2} ${height / 2})`} />
      <Rect x={0} y={0} width={width} height={FADE} fill={`url(#${id}y)`} />
      <Rect x={0} y={height - FADE} width={width} height={FADE} fill={`url(#${id}y)`} transform={`rotate(180 ${width / 2} ${height - FADE / 2})`} />
    </>
  );
}

function StopDot({ p, stop, line, aheadDot }: { p: PlacedStop; stop: MetroStop; line: LineColors; aheadDot: string }) {
  const { colors } = useApp();
  // Stations are drawn the way a subway map draws them: white with a dark ring on the coloured line.
  if (stop.status === 'current') {
    return (
      <>
        <Circle cx={p.x} cy={p.y} r={19} fill={line.line} opacity={0.22} />
        <Circle cx={p.x} cy={p.y} r={11} fill={colors.surface} stroke={colors.text} strokeWidth={5} />
      </>
    );
  }
  if (stop.status === 'ahead') return <Circle cx={p.x} cy={p.y} r={DOT} fill={colors.surface} stroke={aheadDot} strokeWidth={3.5} />;
  // Paused: a hollow, faded station with a broken ring.
  if (stop.status === 'paused') return <Circle cx={p.x} cy={p.y} r={DOT} fill={colors.background} stroke={colors.textFaint} strokeWidth={3} strokeDasharray="4 3" />;
  // A stop due for review is a hollow amber ring with a soft halo; reviewing it lights it again.
  if (stop.due) {
    return (
      <>
        <Circle cx={p.x} cy={p.y} r={DOT + 6} fill={colors.review} opacity={0.24} />
        <Circle cx={p.x} cy={p.y} r={DOT} fill={colors.surface} stroke={colors.review} strokeWidth={3.5} />
      </>
    );
  }
  return <Circle cx={p.x} cy={p.y} r={DOT} fill={colors.surface} stroke={stop.status === 'mastered' ? colors.gold : colors.text} strokeWidth={3.5} />;
}

/** The stop's name beside it (on the sides) or under it (across), and the tap target over both. */
function StopLabel({ p, stop, line }: { p: PlacedStop; stop: MetroStop; line: LineColors }) {
  const { colors } = useApp();
  const current = stop.status === 'current';
  const color = current ? colors.text : stop.status === 'ahead' ? colors.textMuted : stop.status === 'paused' ? colors.textFaint : colors.text;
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

  // Where the name goes: right of a stop on the left side, left of one on the right, under one across.
  const room = current ? 24 : 18;
  const box =
    p.leg === 'left'
      ? { left: p.x + room, top: p.y - 10, width: p.labelWidth }
      : p.leg === 'right'
        ? { left: p.x - room - p.labelWidth, top: p.y - 10, width: p.labelWidth }
        : { left: p.x - p.labelWidth / 2, top: p.y + room - 4, width: p.labelWidth };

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
    </>
  );
}

const styles = StyleSheet.create({
  hit: { position: 'absolute', width: HIT, height: HIT, borderRadius: HIT / 2 },
  label: { position: 'absolute' },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  homeRow: { position: 'absolute', alignItems: 'center' },
  home: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingLeft: 14,
    paddingRight: 18,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  transfer: { position: 'absolute', minHeight: 32, paddingHorizontal: 12, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
