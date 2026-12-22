import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { Icon, type IconName } from '@/components/Icon';
import { Mascot } from '@/components/Mascot';
import { PAGE_MAX, SiteFooter, SiteHeader, TextLink } from '@/components/SiteChrome';
import { Button, IconTile, T } from '@/components/ui';
import { curriculum } from '@/content/loader';
import { LEVELS } from '@/content/types';
import { APP_STORE_URL } from '@/share/milestones';
import { useApp } from '@/state/AppProvider';
import { radius, spacing, TAP, type Palette } from '@/theme/colors';
import { onAppleMobileWeb } from '@/web/appStore';
import { POINTS_ROUNDED } from '@/web/landing/data';
import { HeroLine } from '@/web/landing/HeroLine';
import { LineStops } from '@/web/landing/LineStops';
import { TryIt } from '@/web/landing/TryIt';

/** From this width up the hero and the demo have two columns. */
const TWO_COLUMN = 900;
/** From this width up the header shows links to the page's sections. */
const HEADER_LINKS = 760;

type Tone = (c: Palette, dark: boolean) => { color: string; soft: string };

const FEATURES: { icon: IconName; title: string; text: string; tone: Tone }[] = [
  { icon: 'grammar', title: 'Every JLPT grammar point', text: `All ${curriculum.length} points from N5 to N1, each with a clear explanation, example sentences and the mistakes people make.`, tone: (c) => ({ color: c.accentInk, soft: c.accentSoft }) },
  { icon: 'review', title: 'Reviews at the right time', text: 'Spaced repetition brings each point back just before you forget it, as a fill-in-the-blank sentence.', tone: (c) => ({ color: c.reviewInk, soft: c.reviewSoft }) },
  { icon: 'cards', title: 'Flashcards, Anki too', text: '600 starter words to begin with. Bring your own Anki decks, and save any word you see with a long press.', tone: (c) => ({ color: c.cardsInk, soft: c.cardsSoft }) },
  { icon: 'star', title: 'A stamp for every station', text: 'Collect a station stamp for each point you learn. Master it and the stamp turns gold.', tone: (c, d) => ({ color: d ? c.notice : c.goldShadow, soft: c.goldSoft }) },
  { icon: 'flame', title: 'Streaks and a daily goal', text: 'Time your study, keep your streak alive and see the whole week on your progress page.', tone: (c) => ({ color: c.flame, soft: c.flameSoft }) },
  { icon: 'bell', title: 'Reminders and a widget', text: 'On iPhone and iPad, a gentle daily reminder and a Lock Screen widget with your reviews due.', tone: (c) => ({ color: c.blueText, soft: c.blueSoft }) },
];

const STEPS: { title: string; text: string }[] = [
  { title: 'Find your station', text: 'A short quiz places you on the line, or start from the very first stop.' },
  { title: 'Learn a stop', text: 'A clear explanation, real example sentences, then a quick quiz. A few minutes each.' },
  { title: 'Keep it lit', text: 'Reviews come back on their own schedule. Each one you get right keeps the stop lit.' },
];

/** Goes to Kaeru's page on the App Store in this tab (Safari hands it to the App Store app). */
const openAppStore = () => window.location.assign(APP_STORE_URL);
/** Opens the installed app through its URL scheme. */
const openApp = () => window.location.assign('kaeru://');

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

function Section({ children, background, padV = 88, id, onY }: { children: ReactNode; background?: string; padV?: number; /** Reported to `onY` with the section's position, for the header's links. */ id?: string; onY?: (id: string, y: number) => void }) {
  return (
    <View
      onLayout={id && onY ? (e) => onY(id, e.nativeEvent.layout.y) : undefined}
      style={{ backgroundColor: background, paddingVertical: padV, paddingHorizontal: spacing.xl, alignItems: 'center', overflow: 'hidden' }}
    >
      <View style={{ width: '100%', maxWidth: PAGE_MAX }}>{children}</View>
    </View>
  );
}

/** A section's small coloured label and big title. */
function Heading({ kicker, title, text, center }: { kicker: string; title: string; text?: string; center?: boolean }) {
  const { colors } = useApp();
  const { width } = useWindowDimensions();
  const align = center ? ({ textAlign: 'center' } as const) : null;
  return (
    <View style={[{ gap: spacing.sm, marginBottom: spacing.xxl, maxWidth: 680 }, center ? { alignSelf: 'center', alignItems: 'center' } : null]}>
      <T variant="small" color={colors.accentInk} jp={false} style={[{ fontWeight: '800', letterSpacing: 1.2, fontSize: 13 }, align]}>
        {kicker.toUpperCase()}
      </T>
      <View accessibilityRole="header">
        <T variant="title" style={[{ fontSize: width >= 600 ? 38 : 30, lineHeight: width >= 600 ? 46 : 38, letterSpacing: -0.4 }, align]}>
          {title}
        </T>
      </View>
      {text ? (
        <T variant="muted" style={[{ fontSize: 18, lineHeight: 27 }, align]}>
          {text}
        </T>
      ) : null}
    </View>
  );
}

/**
 * The browser's landing page, shown the first time someone opens Kaeru on the web: what it is, a
 * three-question taste of it, the whole course as a train line, and the way in. The apps open on
 * their own welcome screen (welcome.tsx) instead. On an iPhone or iPad the way in is the App Store
 * (with "open the app" for someone who has it, and the browser version a step below).
 */
export default function Landing() {
  const { colors, lines, isDark } = useApp();
  const { configured, returning } = useAuth();
  const { width } = useWindowDimensions();
  const wide = width >= TWO_COLUMN;
  const [appleMobile] = useState(onAppleMobileWeb);
  const scroll = useRef<ScrollView>(null);
  const sectionY = useRef<Record<string, number>>({});

  // Logged out of an account: straight to logging in.
  if (returning) return <Redirect href="/login" />;

  const start = () => router.push('/setup');
  const signIn = () => router.push('/login');
  const goTo = (key: string) => scroll.current?.scrollTo({ y: Math.max(0, (sectionY.current[key] ?? 0) - 64), animated: true });
  const record = (key: string, y: number) => {
    sectionY.current[key] = y;
  };
  const primary = appleMobile ? openAppStore : start;
  const primaryLabel = appleMobile ? 'Get the app' : 'Start for free';

  const heroCta = appleMobile ? (
    <View style={{ gap: spacing.md, alignItems: wide ? 'flex-start' : 'stretch', marginTop: spacing.sm }}>
      <AppStoreButton />
      <View style={[styles.linkRow, wide ? null : { justifyContent: 'center' }]}>
        <Pressable onPress={openApp} accessibilityRole="link" hitSlop={8}>
          <T variant="body" color={colors.accentInk} jp={false} style={{ fontWeight: '700' }}>
            Have it? Open Kaeru
          </T>
        </Pressable>
        <T variant="body" color={colors.textFaint} jp={false}>
          ·
        </T>
        <Pressable onPress={start} accessibilityRole="link" hitSlop={8}>
          <T variant="body" color={colors.accentInk} jp={false} style={{ fontWeight: '700' }}>
            Use it in this browser
          </T>
        </Pressable>
      </View>
    </View>
  ) : (
    <>
      <View style={[styles.ctaRow, wide ? null : { flexDirection: 'column', alignItems: 'stretch' }]}>
        <Button label="Start for free" onPress={start} style={wide ? { minWidth: 200 } : undefined} />
        <Button label="Try a question" kind="secondary" onPress={() => goTo('try')} style={wide ? { minWidth: 180 } : undefined} />
      </View>
      <T variant="small" color={colors.textMuted} jp={false}>
        {configured ? 'No account needed to start. Add one later to sync with the iPhone app.' : 'No account needed. Your progress stays in this browser.'}
      </T>
    </>
  );

  return (
    // The header (first child) stays at the top while the page scrolls under it.
    <ScrollView ref={scroll} style={{ backgroundColor: colors.background }} stickyHeaderIndices={[0]}>
      <SiteHeader homeLink={false}>
        <View style={styles.headerLinks}>
          {width >= HEADER_LINKS && (
            <>
              <TextLink label="Try it" onPress={() => goTo('try')} />
              <TextLink label="The line" onPress={() => goTo('line')} />
              <TextLink label="Features" onPress={() => goTo('features')} />
            </>
          )}
          {configured && <TextLink label="Sign in" onPress={signIn} />}
          {/* On a phone the hero's own button is right below; the header keeps just Sign in. */}
          {width >= 600 && <Button label={primaryLabel} onPress={primary} small style={{ minWidth: 140 }} />}
        </View>
      </SiteHeader>

      {/* Hero */}
      <View style={{ overflow: 'hidden' }}>
        <View style={[styles.glow, { backgroundColor: colors.accentSoft, opacity: isDark ? 0.35 : 0.8, right: wide ? -120 : -220 }]} />
        <View style={[styles.glow, { backgroundColor: lines.N5!.soft, opacity: isDark ? 0.35 : 0.7, width: 360, height: 360, left: -160, top: 260 }]} />
        <Section padV={wide ? 96 : 40}>
          <View style={[styles.hero, wide ? { flexDirection: 'row', alignItems: 'center' } : null]}>
            <View style={[{ gap: spacing.lg }, wide ? { flex: 1 } : null]}>
              <View style={[styles.pill, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={{ flexDirection: 'row', gap: 3 }}>
                  {LEVELS.map((l) => (
                    <View key={l} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: lines[l]!.line }} />
                  ))}
                </View>
                <T variant="small" color={colors.text} jp={false} style={{ fontWeight: '800' }}>
                  JLPT N5 to N1 · Free
                </T>
              </View>
              <View accessibilityRole="header">
                <T variant="title" style={{ fontSize: wide ? 60 : 42, lineHeight: wide ? 66 : 48, letterSpacing: -1 }}>
                  Japanese grammar is a train line.{' '}
                  <T variant="title" color={colors.accentInk} style={{ fontSize: wide ? 60 : 42, lineHeight: wide ? 66 : 48, letterSpacing: -1 }}>
                    Ride it to N1.
                  </T>
                </T>
              </View>
              <T variant="muted" style={{ fontSize: wide ? 20 : 18, lineHeight: wide ? 30 : 27, maxWidth: 540 }}>
                {`Kaeru turns all ${POINTS_ROUNDED}+ JLPT grammar points into stops on one line. Learn a stop in a few minutes, review it right before you'd forget, and watch the whole line light up.`}
              </T>
              {heroCta}
            </View>
            <View style={[wide ? { flex: 1.05, paddingLeft: spacing.xxl } : { marginTop: spacing.lg }]}>
              <HeroLine compact={!wide} />
            </View>
          </View>
        </Section>
      </View>

      {/* Numbers */}
      <View style={[styles.statsBand, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={[styles.stats, { maxWidth: PAGE_MAX }]}>
          {[
            { value: String(curriculum.length), label: 'grammar points' },
            { value: String(curriculum.reduce((n, p) => n + p.examples.length, 0)), label: 'example sentences' },
            { value: '5', label: 'JLPT levels' },
            { value: '¥0', label: 'free to use' },
          ].map((s) => (
            <View key={s.label} style={[styles.stat, { flexBasis: width >= 700 ? '22%' : '45%' }]}>
              <T variant="title" color={colors.accentInk} jp={false} style={{ fontSize: 34, lineHeight: 40 }}>
                {s.value}
              </T>
              <T variant="muted" jp={false} style={{ fontSize: 14 }}>
                {s.label}
              </T>
            </View>
          ))}
        </View>
      </View>

      {/* Try it */}
      <Section id="try" onY={record}>
        <View style={[{ gap: spacing.xxl }, wide ? { flexDirection: 'row', alignItems: 'center' } : null]}>
          <View style={wide ? { flex: 0.8 } : null}>
            <Heading kicker="Try it now" title="Three stops, three levels." text="This is a real Kaeru review. Pick the grammar that fills the blank: one question from N5, one from N3 and one from N1." />
            {wide && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: -spacing.md }}>
                <Mascot size={64} mood="think" bounce />
                <T variant="muted" jp={false} style={{ flex: 1 }}>
                  {"Don't worry if N1 stumps you. That's what the other 400 stops are for."}
                </T>
              </View>
            )}
          </View>
          <View style={wide ? { flex: 1 } : null}>
            <TryIt onStart={primary} startLabel={appleMobile ? 'Get the app' : 'Start for free'} />
          </View>
        </View>
      </Section>

      {/* The line */}
      <Section background={colors.surface} id="line" onY={record}>
        <Heading center kicker="The line" title="From your first です to the last N1 stop." text="Every level is a stretch of track. Stops open in order, so you always know what to learn next." />
        <LineStops wide={wide} />
      </Section>

      {/* Features */}
      <Section id="features" onY={record}>
        <Heading kicker="Features" title="Everything for the grammar part of the JLPT." />
        <View style={styles.grid}>
          {FEATURES.map((f) => {
            const tone = f.tone(colors, isDark);
            return (
              <View key={f.icon} style={[styles.feature, { backgroundColor: colors.surface, borderColor: colors.border, flexBasis: wide ? '30%' : width >= 600 ? '45%' : '100%' }]}>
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
      <Section background={colors.surface}>
        <Heading kicker="How it works" title="A few minutes a day." />
        <View style={[styles.steps, wide ? { flexDirection: 'row' } : null]}>
          {wide && <View style={[styles.stepsTrack, { backgroundColor: colors.border }]} />}
          {STEPS.map((s, i) => (
            <View key={s.title} style={[styles.step, wide ? { flex: 1 } : null]}>
              <View style={[styles.stepNumber, { backgroundColor: lines[LEVELS[i] ?? 'N5']!.line, borderColor: colors.surface }]}>
                <T variant="body" color="#FFFFFF" jp={false} style={{ fontWeight: '800', fontSize: 18 }}>
                  {i + 1}
                </T>
              </View>
              <T variant="body" style={{ fontWeight: '800', fontSize: 20, lineHeight: 26 }}>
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
      <Section background={colors.accent} padV={wide ? 80 : 56}>
        <View style={[styles.closing, wide ? { flexDirection: 'row', alignItems: 'center' } : { alignItems: 'center' }]}>
          <Mascot size={wide ? 120 : 96} mood="cheer" bounce />
          <View style={{ flex: wide ? 1 : undefined, gap: spacing.sm }}>
            <T variant="title" color={colors.accentText} style={[{ fontSize: wide ? 40 : 32, lineHeight: wide ? 48 : 40 }, wide ? null : { textAlign: 'center' }]}>
              Your first stop is a few minutes away.
            </T>
            <T variant="body" color={colors.accentText} style={[{ fontSize: 17, lineHeight: 25, opacity: 0.9 }, wide ? null : { textAlign: 'center' }]}>
              {appleMobile
                ? 'Get Kaeru on your iPhone or iPad, with daily reminders and a Lock Screen widget.'
                : 'Learn in your browser, or get the app on iPhone and iPad.'}
            </T>
          </View>
          {appleMobile ? (
            <AppStoreButton inverted />
          ) : (
            <Pressable onPress={start} accessibilityRole="button" style={({ pressed }) => [styles.closingButton, { backgroundColor: colors.surface, opacity: pressed ? 0.85 : 1 }]}>
              <T variant="body" color={colors.accentInk} jp={false} style={{ fontWeight: '800', fontSize: 17 }}>
                Start for free
              </T>
              <Icon name="chevronRight" size={18} color={colors.accentInk} strokeWidth={2.6} />
            </Pressable>
          )}
        </View>
      </Section>

      <SiteFooter />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  headerLinks: { flexDirection: 'row', alignItems: 'center', gap: spacing.xl },
  glow: { position: 'absolute', width: 560, height: 560, borderRadius: 280, top: -120 },
  hero: { gap: spacing.xl },
  pill: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  ctaRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm },
  linkRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  statsBand: { borderTopWidth: 1, borderBottomWidth: 1, paddingVertical: spacing.xl, paddingHorizontal: spacing.xl, alignItems: 'center' },
  stats: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.lg, justifyContent: 'space-between' },
  stat: { alignItems: 'center', flexGrow: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  feature: { flexGrow: 1, borderRadius: radius.lg, borderWidth: 1, padding: spacing.xl, gap: spacing.md },
  steps: { gap: spacing.xl },
  stepsTrack: { position: 'absolute', left: 20, right: '33%', top: 19, height: 4, borderRadius: 2 },
  step: { gap: spacing.sm },
  stepNumber: { width: 42, height: 42, borderRadius: 21, borderWidth: 4, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
  closing: { gap: spacing.xl },
  storeButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, minHeight: TAP + 14, paddingHorizontal: 24, paddingVertical: 8, borderRadius: radius.md },
  closingButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, height: 56, paddingHorizontal: 28, borderRadius: radius.md },
});
