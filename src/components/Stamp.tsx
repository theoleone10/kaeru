import { View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { stampTitle, type StampState } from '../stamps/stamps';
import type { Palette } from '../theme/colors';
import { useApp } from '../state/AppProvider';
import { T } from './ui';

/** A slight tilt for each stamp, so a page of them looks stamped by hand. Fixed per stop. */
const TILTS = [-7, 4, -3, 6, -5, 2];
export function tiltFor(n: number): number {
  return TILTS[n % TILTS.length];
}

/** The stop's name on the stamp: smaller for longer names, so it stays inside the ring. */
function titleSize(title: string, size: number): number {
  const n = [...title].length;
  const share = n <= 2 ? 0.22 : n === 3 ? 0.19 : n === 4 ? 0.155 : n === 5 ? 0.13 : n === 6 ? 0.11 : n === 7 ? 0.095 : 0.1;
  return size * share;
}

const STAR = 'M0 -12 L3.5 -4 L12 -3.5 L5.5 2 L7.5 10.5 L0 6 L-7.5 10.5 L-5.5 2 L-12 -3.5 L-3.5 -4z';

/**
 * An eki-style station stamp: a double ring in the line's colour, the stop's code on top, its
 * name in the middle and a little train. Gold stamps get a gold ring and a star, fading ones are
 * pale with an amber ring badge (due for review), and stops ahead are an empty dashed circle.
 * The size is in points and doesn't grow with text size, so the text inside is capped too.
 */
export function Stamp({
  code,
  title,
  state,
  color,
  size = 92,
  tilt = -6,
  label,
  palette,
}: {
  code: string;
  title: string;
  state: StampState;
  /** The line's colour. */
  color: string;
  size?: number;
  tilt?: number;
  /** Read out instead of the default "title stamp, code, state". */
  label?: string;
  /** Draw with this palette instead of the theme's (share pictures are always light). */
  palette?: Palette;
}) {
  const app = useApp();
  const colors = palette ?? app.colors;
  const s = size;
  const r = s / 2;
  const a11y = label ?? (state === 'ahead' ? `${code}, not stamped yet` : `${title} stamp, ${code}${state === 'gold' ? ', gold' : state === 'fading' ? ', fading, due for review' : ''}`);

  if (state === 'ahead') {
    return (
      <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }} accessible accessibilityLabel={a11y}>
        <Svg width={s} height={s} viewBox={`${-r} ${-r} ${s} ${s}`} style={{ position: 'absolute' }}>
          <Circle r={r - 3} fill="none" stroke={colors.textFaint} strokeOpacity={0.55} strokeWidth={2} strokeDasharray="5 5" />
        </Svg>
        <T variant="small" color={colors.textFaint} maxScale={1} jp={false} style={{ fontSize: s * 0.15, lineHeight: s * 0.2, fontWeight: '700' }}>
          {code}
        </T>
      </View>
    );
  }

  const ring = state === 'gold' ? colors.gold : color;
  const short = stampTitle(title);
  const twoLines = [...short].length > 7;
  const js = titleSize(short, s);
  return (
    <View style={{ width: s, height: s }} accessible accessibilityRole="image" accessibilityLabel={a11y}>
      <View style={{ width: s, height: s, opacity: state === 'fading' ? 0.32 : 0.95, transform: [{ rotate: `${tilt}deg` }], alignItems: 'center' }}>
        <Svg width={s} height={s} viewBox={`${-r} ${-r} ${s} ${s}`} style={{ position: 'absolute' }}>
          <Circle r={r - 3} fill="none" stroke={ring} strokeWidth={s * 0.04} />
          <Circle r={r - 3 - s * 0.07} fill="none" stroke={color} strokeWidth={s * 0.015 + 0.5} />
          <G transform={`translate(0 ${r * 0.5}) scale(${s / 130})`} stroke={color} strokeLinecap="round">
            <Path d="M-9 -5 h18 a4 4 0 0 1 4 4 v7 h-26 v-7 a4 4 0 0 1 4 -4z" fill="none" strokeWidth={2.2} />
            <Path d="M-7 -1 h5 M2 -1 h5" strokeWidth={2.2} />
            <Circle cx={-6} cy={9} r={2} strokeWidth={2} fill="none" />
            <Circle cx={6} cy={9} r={2} strokeWidth={2} fill="none" />
          </G>
        </Svg>
        <T color={color} maxScale={1} jp={false} numberOfLines={1} style={{ position: 'absolute', top: s * 0.2, fontSize: s * 0.11, lineHeight: s * 0.14, fontWeight: '800', letterSpacing: 1 }}>
          {code}
        </T>
        <View style={{ position: 'absolute', top: 0, bottom: 0, left: s * 0.14, right: s * 0.14, alignItems: 'center', justifyContent: 'center' }}>
          <T color={color} maxScale={1} jp numberOfLines={twoLines ? 2 : 1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ fontSize: js, lineHeight: js * (twoLines ? 1.15 : 1.3), fontWeight: '900', textAlign: 'center' }}>
            {short}
          </T>
        </View>
      </View>
      {state === 'gold' && (
        <Svg width={s} height={s} viewBox={`${-r} ${-r} ${s} ${s}`} style={{ position: 'absolute' }}>
          <Path transform={`translate(${r * 0.58} ${-r * 0.58}) scale(${s / 160})`} d={STAR} fill={colors.gold} stroke={colors.surface} strokeWidth={2} />
        </Svg>
      )}
      {state === 'fading' && (
        <Svg width={s} height={s} viewBox={`${-r} ${-r} ${s} ${s}`} style={{ position: 'absolute' }}>
          <Circle cx={r * 0.62} cy={-r * 0.62} r={s * 0.12} fill={colors.surface} stroke={colors.review} strokeWidth={s * 0.045} />
        </Svg>
      )}
    </View>
  );
}

/** The line's own stamp, earned at the end of a line: a big gold stamp with "全線". */
export function LineStamp({ level, color, size = 200 }: { level: string; color: string; size?: number }) {
  const { colors } = useApp();
  const s = size;
  const r = s / 2;
  return (
    <View style={{ width: s, height: s }} accessible accessibilityRole="image" accessibilityLabel={`${level} line stamp, every stop stamped`}>
      <View style={{ width: s, height: s, transform: [{ rotate: '-6deg' }], alignItems: 'center' }}>
        <Svg width={s} height={s} viewBox={`${-r} ${-r} ${s} ${s}`} style={{ position: 'absolute' }}>
          <Circle r={r - 4} fill="none" stroke={colors.gold} strokeWidth={s * 0.05} />
          <Circle r={r - 4 - s * 0.08} fill="none" stroke={color} strokeWidth={s * 0.018} />
          <G transform={`translate(0 ${r * 0.52}) scale(${s / 120})`} stroke={color} strokeLinecap="round">
            <Path d="M-9 -5 h18 a4 4 0 0 1 4 4 v7 h-26 v-7 a4 4 0 0 1 4 -4z" fill="none" strokeWidth={2.2} />
            <Path d="M-7 -1 h5 M2 -1 h5" strokeWidth={2.2} />
            <Circle cx={-6} cy={9} r={2} strokeWidth={2} fill="none" />
            <Circle cx={6} cy={9} r={2} strokeWidth={2} fill="none" />
          </G>
        </Svg>
        <T color={color} maxScale={1} jp={false} numberOfLines={1} style={{ position: 'absolute', top: s * 0.2, fontSize: s * 0.1, lineHeight: s * 0.13, fontWeight: '800', letterSpacing: 1 }}>
          {`${level} LINE`}
        </T>
        <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' }}>
          <T color={color} maxScale={1} jp style={{ fontSize: s * 0.22, lineHeight: s * 0.3, fontWeight: '900' }}>
            全線
          </T>
        </View>
      </View>
      <Svg width={s} height={s} viewBox={`${-r} ${-r} ${s} ${s}`} style={{ position: 'absolute' }}>
        <Path transform={`translate(${r * 0.6} ${-r * 0.6}) scale(${s / 140})`} d={STAR} fill={colors.gold} stroke={colors.surface} strokeWidth={2} />
      </Svg>
    </View>
  );
}
