import { forwardRef } from 'react';
import { StyleSheet, Text, View, type TextStyle } from 'react-native';
import type { ShareCardContent, ShareMoment } from '../share/milestones';
import { fontFor, LEVEL_COLORS, light } from '../theme/colors';
import { Flame } from './Flame';
import { Logo, Mascot } from './Mascot';

/** The card is drawn at this size (points) and saved at the screen's scale, so about 1080 px wide on a 3x phone (3:4). */
export const SHARE_CARD_WIDTH = 360;
export const SHARE_CARD_HEIGHT = 480;

const PAD = 28;
const PANEL_PAD = 16;
const CHIP_W = 38;
const GAP = 10;
/** Width of each line's track inside the panel. */
const TRACK_W = SHARE_CARD_WIDTH - 2 * PAD - 2 * PANEL_PAD - CHIP_W - GAP;
const TRACK_H = 10;
const FROG = 26;
const HERO = 124;
const STICKER = 56;

const c = light;

/** Text that keeps its size whatever the phone's text size: the card is a fixed-size picture. */
function CardText({ children, style }: { children: string; style: TextStyle }) {
  return (
    <Text allowFontScaling={false} numberOfLines={1} style={[style, { fontFamily: fontFor(style.fontWeight), fontWeight: 'normal' }]}>
      {children}
    </Text>
  );
}

/**
 * The picture someone shares when they finish a JLPT level or reach a streak milestone. Mostly
 * pictures and one line of words: Kaeru cheering with a sticker (完, "done", for a level, or the
 * streak flame), the headline, and the five JLPT lines of the grammar map filled up to where
 * they are, with the frog at their current station. The numbers go in the share sheet's text.
 * Always drawn in the light palette, so it looks the same wherever it's posted.
 */
export const ShareCard = forwardRef<View, { moment: ShareMoment; content: ShareCardContent }>(function ShareCard({ moment, content }, ref) {
  const level = moment.kind === 'level' ? LEVEL_COLORS[moment.level] : null;
  const accent = level ? level.line : c.flame;
  return (
    <View ref={ref} collapsable={false} style={[styles.card, { backgroundColor: c.background }]}>
      <View style={[styles.band, { backgroundColor: accent }]} />

      <View style={styles.hero}>
        <View style={{ width: HERO, height: HERO }}>
          <Mascot size={HERO} mood="cheer" />
          <View style={[styles.sticker, { backgroundColor: accent, borderColor: c.background }]}>
            {level ? <CardText style={styles.stickerText}>完</CardText> : <Flame size={36} color="#FFFFFF" core={c.flame} />}
          </View>
        </View>
        <CardText style={{ ...styles.headline, color: level ? level.ink : c.flameText }}>{content.headline}</CardText>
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
            </View>
          );
        })}
      </View>

      <View style={styles.brand}>
        <Logo size={22} color={c.accent} cutout={c.background} />
        <CardText style={styles.brandText}>Kaeru</CardText>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: { width: SHARE_CARD_WIDTH, height: SHARE_CARD_HEIGHT, padding: PAD, paddingTop: PAD + 6, paddingBottom: PAD - 6, justifyContent: 'space-between', overflow: 'hidden' },
  band: { position: 'absolute', top: 0, left: 0, right: 0, height: 8 },
  hero: { alignItems: 'center', gap: 6 },
  sticker: {
    position: 'absolute',
    top: -2,
    right: -22,
    width: STICKER,
    height: STICKER,
    borderRadius: STICKER / 2,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '12deg' }],
  },
  stickerText: { fontSize: 26, lineHeight: 32, fontWeight: '800', color: '#FFFFFF' },
  headline: { fontSize: 32, lineHeight: 40, fontWeight: '800', textAlign: 'center' },
  panel: { padding: PANEL_PAD, paddingVertical: PANEL_PAD - 4, borderRadius: 18, borderWidth: 1, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: GAP },
  chip: { width: CHIP_W, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontSize: 12, lineHeight: 16, fontWeight: '800', color: '#FFFFFF' },
  track: { height: TRACK_H, borderRadius: TRACK_H / 2, overflow: 'hidden' },
  brand: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  brandText: { fontSize: 16, lineHeight: 22, fontWeight: '800', color: c.accent },
});
