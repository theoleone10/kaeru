import Ionicons from '@expo/vector-icons/Ionicons';
import { Link, Redirect, router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { Icon, type IconName } from '@/components/Icon';
import { Mascot } from '@/components/Mascot';
import { Button, fontStyle, IconTile, T } from '@/components/ui';
import { curriculum } from '@/content/loader';
import { LEVELS } from '@/content/types';
import { APP_STORE_URL } from '@/share/milestones';
import { useApp } from '@/state/AppProvider';
import { radius, spacing, TAP, type Palette } from '@/theme/colors';
import { onAppleMobileWeb } from '@/web/appStore';

/** Widest the page's content grows. */
const PAGE_MAX = 1120;
/** From this width up the hero has two columns. */
const HERO_TWO_COLUMN = 900;

const POINTS = Math.floor(curriculum.length / 50) * 50;
const FIRST = curriculum[0];

type Tone = (c: Palette, dark: boolean) => { color: string; soft: string };

const FEATURES: { icon: IconName; title: string; text: string; tone: Tone }[] = [
  { icon: 'grammar', title: 'Every JLPT grammar point', text: `Over ${POINTS} points from N5 to N1, laid out as a train line you ride one stop at a time.`, tone: (c) => ({ color: c.accentInk, soft: c.accentSoft }) },
  { icon: 'review', title: 'Reviews at the right time', text: 'Spaced repetition brings each point back just before you forget it, with fill-in-the-blank sentences.', tone: (c, d) => ({ color: d ? c.correctText : c.correctShadow, soft: c.correctSoft }) },
  { icon: 'cards', title: 'Flashcards, Anki too', text: '600 starter words as flashcards. Bring your own Anki decks and take them back out again.', tone: (c) => ({ color: c.blueText, soft: c.blueSoft }) },
  { icon: 'timer', title: 'A daily study goal', text: 'Time your study, keep a streak, and see the whole week on your progress page.', tone: (c, d) => ({ color: d ? c.notice : c.goldShadow, soft: c.goldSoft }) },
];

const STEPS: { title: string; text: string }[] = [
  { title: 'Find your station', text: 'A short quiz places you on the line, or start from the very first stop.' },
  { title: 'Learn a stop', text: 'Each point comes with a clear explanation and example sentences, then a quick quiz.' },
  { title: 'Keep it lit', text: 'Reviews come back on their own schedule. Each one you get right keeps the stop lit.' },
];

/** A text link in the header and footer, underlined on hover like a website's. */
function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useApp();
  const [hovered, setHovered] = useState(false);
  return (
    <Pressable onPress={onPress} onHoverIn={() => setHovered(true)} onHoverOut={() => setHovered(false)} accessibilityRole="link" hitSlop={6}>
      <T variant="body" color={colors.text} jp={false} style={{ fontWeight: '700', fontSize: 15, textDecorationLine: hovered ? 'underline' : 'none' }}>
        {label}
      </T>
    </Pressable>
  );
}

/** Goes to Kaeru's page on the App Store in this tab (Safari hands it to the App Store app). */
const openAppStore = () => window.location.assign(APP_STORE_URL);

/** The App Store's black "Download on the App Store" button, for iPhones and iPads. */
function AppStoreButton({ inverted }: { inverted?: boolean }) {
  const bg = inverted ? '#FFFFFF' : '#000000';
  const fg = inverted ? '#000000' : '#FFFFFF';
  return (
    <Pressable
      onPress={openAppStore}
      accessibilityRole="link"
      accessibilityLabel="Download Kaeru on the App Store"
      style={({ pressed }) => [styles.storeButton, { backgroundColor: bg, opacity: pressed ? 0.85 : 1 }]}
    >
      <Ionicons name="logo-apple" size={30} color={fg} />
      <View>
        <T variant="small" color={fg} jp={false} style={{ fontSize: 12, lineHeight: 14, fontWeight: '600' }}>
          Download on the
        </T>
        <T variant="body" color={fg} jp={false} style={{ fontSize: 22, lineHeight: 26, fontWeight: '700', letterSpacing: -0.3 }}>
          App Store
        </T>
      </View>
    </Pressable>
  );
}

function Section({ children, background, padV = 72 }: { children: ReactNode; background?: string; padV?: number }) {
  return (
    <View style={{ backgroundColor: background, paddingVertical: padV, paddingHorizontal: spacing.xl, alignItems: 'center' }}>
      <View style={{ width: '100%', maxWidth: PAGE_MAX }}>{children}</View>
    </View>
  );
}

/**
 * The browser's landing page, shown the first time someone opens Kaeru on the web: what it is,
 * how it works, and the way in. The apps open on their own welcome screen (welcome.tsx) instead.
 * On an iPhone or iPad the way in is the App Store, with the browser version a step below it.
 */
export default function Landing() {
  const { colors, lines, isDark } = useApp();
  const { configured, returning } = useAuth();
  const { width } = useWindowDimensions();
  const wide = width >= HERO_TWO_COLUMN;
  const shadow = isDark ? undefined : '0px 12px 40px rgba(27,31,51,0.12)';
  const [appleMobile] = useState(onAppleMobileWeb);

  // Logged out of an account: straight to logging in.
  if (returning) return <Redirect href="/login" />;

  const start = () => router.push('/setup');
  const signIn = () => router.push('/login');

  const preview = (
    <View style={[styles.preview, { backgroundColor: colors.surface, borderColor: isDark ? colors.border : 'transparent', boxShadow: shadow }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.track}>
        <View style={styles.trackLine}>
          {LEVELS.map((l) => (
            <View key={l} style={{ flex: 1, height: 8, backgroundColor: lines[l].line }} />
          ))}
        </View>
        <View style={styles.stations}>
          {LEVELS.map((l, i) => (
            <View key={l} style={{ alignItems: 'center', gap: 6 }}>
              <View style={[styles.station, { borderColor: lines[l].line, backgroundColor: i === 0 ? lines[l].line : colors.surface }]} />
              <T variant="small" color={lines[l].ink} jp={false} style={{ fontWeight: '800', fontSize: 13 }}>
                {l}
              </T>
            </View>
          ))}
        </View>
      </View>
      <View style={{ position: 'absolute', left: 6, top: -6 }}>
        <Mascot size={64} mood="cheer" bounce />
      </View>
      {FIRST ? (
        <View style={[styles.stopCard, { backgroundColor: colors.background }]}>
          <T variant="small" color={colors.accentInk} jp={false} style={{ fontWeight: '800', letterSpacing: 0.6, fontSize: 12 }}>
            NEXT STOP · N5
          </T>
          <T variant="title" style={{ fontSize: 30, lineHeight: 38 }} numberOfLines={1}>
            {FIRST.title}
          </T>
          <T variant="muted" numberOfLines={2}>
            {FIRST.meaning}
          </T>
        </View>
      ) : null}
    </View>
  );

  return (
    <ScrollView style={{ backgroundColor: colors.background }}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <View style={styles.headerInner}>
          <View style={styles.brand}>
            <Mascot size={36} />
            <T variant="title" jp={false} style={{ fontSize: 21, lineHeight: 26 }}>
              Kaeru
            </T>
          </View>
          <View style={{ flex: 1 }} />
          {configured && <TextLink label="Sign in" onPress={signIn} />}
          {/* On a phone the hero's own button is right below; the header keeps just Sign in. */}
          {width >= 600 &&
            (appleMobile ? (
              <Button label="Get the app" onPress={openAppStore} small style={{ minWidth: 140 }} />
            ) : (
              <Button label="Get started" onPress={start} small style={{ minWidth: 140 }} />
            ))}
        </View>
      </View>

      {/* Hero */}
      <Section padV={wide ? 88 : 48}>
        <View style={[styles.hero, wide ? { flexDirection: 'row', alignItems: 'center' } : null]}>
          <View style={[{ gap: spacing.lg }, wide ? { flex: 1.1 } : null]}>
            <View style={[styles.pill, { backgroundColor: colors.accentSoft }]}>
              <T variant="small" color={colors.accentInk} jp={false} style={{ fontWeight: '800' }}>
                JLPT N5 to N1 · かえる
              </T>
            </View>
            <View accessibilityRole="header">
              <T variant="title" style={{ fontSize: wide ? 54 : 40, lineHeight: wide ? 62 : 48, letterSpacing: -0.5 }}>
                Learn Japanese grammar, one stop at a time.
              </T>
            </View>
            <T variant="muted" style={{ fontSize: 19, lineHeight: 28, maxWidth: 520 }}>
              Kaeru lays out every JLPT grammar point as a train line. Learn a stop, review it when it is due, and watch your line light up.
            </T>
            {appleMobile ? (
              <View style={[styles.ctaRow, { flexDirection: 'column', alignItems: wide ? 'flex-start' : 'stretch' }]}>
                <AppStoreButton />
                <T variant="small" color={colors.textMuted}>
                  {"Kaeru is made for iPhone and iPad, with daily reminders that a browser can't send."}
                </T>
                <Pressable onPress={start} accessibilityRole="link" hitSlop={8} style={styles.browserLink}>
                  <T variant="body" color={colors.accentInk} jp={false} style={{ fontWeight: '700' }}>
                    Or use Kaeru in this browser
                  </T>
                </Pressable>
              </View>
            ) : (
              <>
                <View style={[styles.ctaRow, wide ? null : { flexDirection: 'column', alignItems: 'stretch' }]}>
                  <Button label="Get started" onPress={start} style={wide ? { minWidth: 200 } : undefined} />
                  {configured && <Button label="I already have an account" kind="secondary" onPress={signIn} style={wide ? { minWidth: 240 } : undefined} />}
                </View>
                <T variant="small" color={colors.textMuted}>
                  {configured ? 'You can start without an account and add one later.' : 'No account needed. Your progress stays in this browser.'}
                </T>
              </>
            )}
          </View>
          <View style={[wide ? { flex: 1, paddingLeft: spacing.xxl } : { marginTop: spacing.xl }]}>{preview}</View>
        </View>
      </Section>

      {/* Features */}
      <Section background={colors.surface}>
        <T variant="title" style={styles.sectionTitle}>
          Everything for the grammar part of the JLPT
        </T>
        <View style={styles.grid}>
          {FEATURES.map((f) => {
            const tone = f.tone(colors, isDark);
            return (
              <View key={f.icon} style={[styles.feature, { backgroundColor: colors.background, flexBasis: wide ? '22%' : width >= 600 ? '45%' : '100%' }]}>
                <IconTile icon={f.icon} color={tone.color} soft={tone.soft} size={44} filled={false} />
                <T variant="body" style={{ fontWeight: '800', fontSize: 18, lineHeight: 24 }}>
                  {f.title}
                </T>
                <T variant="muted" style={{ fontSize: 15, lineHeight: 22 }}>
                  {f.text}
                </T>
              </View>
            );
          })}
        </View>
      </Section>

      {/* How it works */}
      <Section>
        <T variant="title" style={styles.sectionTitle}>
          How it works
        </T>
        <View style={[styles.steps, wide ? { flexDirection: 'row' } : null]}>
          {STEPS.map((s, i) => (
            <View key={s.title} style={[styles.step, wide ? { flex: 1 } : null]}>
              <View style={[styles.stepNumber, { backgroundColor: lines[LEVELS[i] ?? 'N5'].line }]}>
                <T variant="body" color="#FFFFFF" jp={false} style={{ fontWeight: '800', fontSize: 18 }}>
                  {i + 1}
                </T>
              </View>
              <T variant="body" style={{ fontWeight: '800', fontSize: 19, lineHeight: 25 }}>
                {s.title}
              </T>
              <T variant="muted" style={{ fontSize: 16, lineHeight: 24 }}>
                {s.text}
              </T>
            </View>
          ))}
        </View>
      </Section>

      {/* Closing call to action */}
      <Section background={colors.accent} padV={64}>
        <View style={[styles.closing, wide ? { flexDirection: 'row', alignItems: 'center' } : null]}>
          <View style={{ flex: wide ? 1 : undefined, gap: spacing.sm }}>
            <T variant="title" color={colors.accentText} style={{ fontSize: 34, lineHeight: 42 }}>
              Ready for your first stop?
            </T>
            <T variant="body" color={colors.accentText} style={{ fontSize: 17, lineHeight: 25, opacity: 0.9 }}>
              It takes a minute to set up, and your first lesson is a few minutes more.
            </T>
          </View>
          {appleMobile ? (
            <AppStoreButton inverted />
          ) : (
            <Pressable onPress={start} accessibilityRole="button" style={({ pressed }) => [styles.closingButton, { backgroundColor: colors.surface, opacity: pressed ? 0.85 : 1 }]}>
              <T variant="body" color={colors.accentInk} jp={false} style={{ fontWeight: '800', fontSize: 17 }}>
                Get started
              </T>
              <Icon name="chevronRight" size={18} color={colors.accentInk} strokeWidth={2.6} />
            </Pressable>
          )}
        </View>
      </Section>

      {/* Footer */}
      <View style={[styles.footer, { borderTopColor: colors.border }]}>
        <View style={styles.footerInner}>
          <View style={styles.brand}>
            <Mascot size={24} />
            <T variant="small" color={colors.textMuted} jp={false} style={{ fontWeight: '700' }}>
              Kaeru, Japanese grammar for the JLPT
            </T>
          </View>
          <View style={{ flex: 1 }} />
          <Link href="/legal/privacy" style={[{ color: colors.textMuted, fontSize: 14 }, fontStyle({ fontWeight: '700' }, false)]}>
            Privacy Policy
          </Link>
          <Link href="/legal/terms" style={[{ color: colors.textMuted, fontSize: 14 }, fontStyle({ fontWeight: '700' }, false)]}>
            Terms of Use
          </Link>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header: { height: 64, borderBottomWidth: 1, alignItems: 'center', paddingHorizontal: spacing.xl },
  headerInner: { flex: 1, width: '100%', maxWidth: PAGE_MAX, flexDirection: 'row', alignItems: 'center', gap: spacing.xl },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  hero: { gap: spacing.xl },
  pill: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  ctaRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm },
  preview: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.xl, paddingTop: 72, gap: spacing.xl },
  track: { justifyContent: 'center' },
  trackLine: { position: 'absolute', left: 12, right: 12, top: 7, flexDirection: 'row', borderRadius: 4, overflow: 'hidden' },
  stations: { flexDirection: 'row', justifyContent: 'space-between' },
  station: { width: 22, height: 22, borderRadius: 11, borderWidth: 4 },
  stopCard: { borderRadius: radius.md, padding: spacing.lg, gap: 4 },
  sectionTitle: { fontSize: 32, lineHeight: 40, marginBottom: spacing.xl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  feature: { flexGrow: 1, borderRadius: radius.lg, padding: spacing.xl, gap: spacing.md },
  steps: { gap: spacing.xl },
  step: { gap: spacing.sm },
  stepNumber: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
  closing: { gap: spacing.xl },
  storeButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, minHeight: TAP + 14, paddingHorizontal: 24, paddingVertical: 8, borderRadius: radius.md },
  browserLink: { alignSelf: 'center', paddingVertical: spacing.xs },
  closingButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, height: 56, paddingHorizontal: 28, borderRadius: radius.md },
  footer: { borderTopWidth: 1, paddingVertical: spacing.xl, paddingHorizontal: spacing.xl, alignItems: 'center' },
  footerInner: { width: '100%', maxWidth: PAGE_MAX, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.lg },
});
