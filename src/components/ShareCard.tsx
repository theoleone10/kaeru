import { forwardRef } from 'react';
import { StyleSheet, Text, View, type TextStyle } from 'react-native';
import type { ShareCardContent, ShareMoment } from '../share/milestones';
import { fontFor, LEVEL_COLORS, light } from '../theme/colors';
import { Flame } from './Flame';
import { Logo, Mascot } from './Mascot';

/** The card is drawn at this size (points) and saved at the screen's scale, so about 1080 px wide on a 3x phone (3:4). */
export const SHARE_CARD_WIDTH = 360;
export const SHARE_CARD_HEIGHT = 480;

const PAD = 24;
const PANEL_PAD = 14;
const CHIP_W = 38;
const COUNT_W = 54;
const GAP = 10;
/** Width of each line's track inside the panel. */
const TRACK_W = SHARE_CARD_WIDTH - 2 * PAD - 2 * PANEL_PAD - CHIP_W - COUNT_W - 2 * GAP;
const TRACK_H = 10;
const FROG = 26;

const c = light;

/** Text that keeps its size whatever the phone's text size: the card is a fixed-size picture. */
function CardText({ children, style, numberOfLines }: { children: string; style: TextStyle; numberOfLines?: number }) {
  return (
    <Text allowFontScaling={false} numberOfLines={numberOfLines} style={[style, { fontFamily: fontFor(style.fontWeight), fontWeight: 'normal' }]}>
      {children}
    </Text>
  );
}

/**
 * The picture someone shares when they finish a JLPT level or reach a streak milestone:
 * Kaeru cheering, the news, and the five JLPT lines of the grammar map filled up to where
 * they are, with the frog at their current station. Always drawn in the light palette, so it
 * looks the same wherever it's posted.
 */
export const ShareCard = forwardRef<View, { moment: ShareMoment; content: ShareCardContent }>(function ShareCard({ moment, content }, ref) {
  const accent = moment.kind === 'level' ? LEVEL_COLORS[moment.level] : { line: c.flame, ink: c.flameText, soft: c.flameSoft };
  return (
    <View ref={ref} collapsable={false} style={[styles.card, { backgroundColor: c.background }]}>
      <View style={[styles.band, { backgroundColor: accent.line }]} />
      <View style={styles.top}>
        <Mascot size={78} mood="cheer" />
        {moment.kind === 'level' ? (
          <View style={[styles.badge, { backgroundColor: accent.line }]}>
            <CardText style={styles.badgeText}>{moment.level}</CardText>
          </View>
        ) : (
          <View style={[styles.streak, { backgroundColor: accent.soft }]}>
            <Flame size={34} color={c.flame} />
            <CardText style={{ ...styles.streakText, color: accent.ink }}>{String(moment.days)}</CardText>
          </View>
        )}
      </View>

      <View style={{ gap: 2 }}>
        <CardText style={{ ...styles.kicker, color: accent.ink }}>{content.kicker}</CardText>
        <CardText style={styles.headline} numberOfLines={2}>
          {content.headline}
        </CardText>
        <CardText style={styles.subline} numberOfLines={2}>
          {content.subline}
        </CardText>
      </View>

      <View style={[styles.panel, { backgroundColor: c.surface, borderColor: c.border }]}>
        {content.lines.map((l) => {
          const line = LEVEL_COLORS[l.level];
          const fill = Math.round(TRACK_W * l.fraction);
          return (
            <View key={l.level} style={styles.row}>
              <View style={[styles.chip, { backgroundColor: line.line }]}>
                <CardText style={styles.chipText}>{l.level}</CardText>
              </View>
              <View style={{ width: TRACK_W, height: FROG, justifyContent: 'center' }}>
                <View style={[styles.track, { backgroundColor: line.soft }]}>
                  {fill > 0 && <View style={{ width: Math.max(fill, TRACK_H), height: TRACK_H, borderRadius: TRACK_H / 2, backgroundColor: line.line }} />}
                </View>
                {l.here && (
                  <View style={{ position: 'absolute', left: Math.min(Math.max(fill - FROG / 2, 0), TRACK_W - FROG), top: 0 }}>
                    <Mascot size={FROG} mood="happy" />
                  </View>
                )}
              </View>
              <CardText style={{ ...styles.count, color: l.complete ? line.ink : c.textMuted }}>{l.complete ? '完' : `${l.learned}/${l.total}`}</CardText>
            </View>
          );
        })}
      </View>

      <View style={styles.footer}>
        <View style={styles.brand}>
          <Logo size={22} color={c.accent} cutout={c.background} />
          <CardText style={styles.brandText}>Kaeru</CardText>
          <CardText style={styles.brandSub}>JLPT grammar map</CardText>
        </View>
        <CardText style={styles.total}>{`${content.learnedTotal} of ${content.pointsTotal} points`}</CardText>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: { width: SHARE_CARD_WIDTH, height: SHARE_CARD_HEIGHT, padding: PAD, paddingTop: PAD + 8, justifyContent: 'space-between', overflow: 'hidden' },
  band: { position: 'absolute', top: 0, left: 0, right: 0, height: 8 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badge: { minWidth: 72, height: 56, paddingHorizontal: 14, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontSize: 30, lineHeight: 36, fontWeight: '800', color: '#FFFFFF' },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 56, paddingLeft: 12, paddingRight: 18, borderRadius: 28 },
  streakText: { fontSize: 30, lineHeight: 36, fontWeight: '800' },
  kicker: { fontSize: 15, lineHeight: 22, fontWeight: '800' },
  headline: { fontSize: 27, lineHeight: 33, fontWeight: '800', color: c.text },
  subline: { fontSize: 14, lineHeight: 20, fontWeight: '500', color: c.textMuted },
  panel: { padding: PANEL_PAD, paddingVertical: PANEL_PAD - 4, borderRadius: 16, borderWidth: 1, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: GAP },
  chip: { width: CHIP_W, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontSize: 12, lineHeight: 16, fontWeight: '800', color: '#FFFFFF' },
  track: { height: TRACK_H, borderRadius: TRACK_H / 2, overflow: 'hidden' },
  count: { width: COUNT_W, textAlign: 'right', fontSize: 13, lineHeight: 18, fontWeight: '700' },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  brandText: { fontSize: 16, lineHeight: 22, fontWeight: '800', color: c.accent },
  brandSub: { fontSize: 12, lineHeight: 18, fontWeight: '500', color: c.textMuted },
  total: { fontSize: 12, lineHeight: 18, fontWeight: '700', color: c.textMuted },
});
