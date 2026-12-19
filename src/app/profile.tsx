import Constants from 'expo-constants';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { accountLabel, useAuth } from '@/auth/AuthProvider';
import { Avatar } from '@/components/Avatar';
import { Flame } from '@/components/Flame';
import { Icon } from '@/components/Icon';
import { Group, Page, rowStyles } from '@/components/SettingsRows';
import { Stamp, tiltFor } from '@/components/Stamp';
import { Section, T } from '@/components/ui';
import { curriculum } from '@/content/loader';
import { stationCode, stationOf } from '@/content/units';
import { useToday } from '@/daily/useToday';
import { AVATAR_COLORS, AVATAR_NAMES, AVATAR_NAMES_JA, AVATARS, type AvatarColor, type AvatarId } from '@/profile/avatars';
import { graderAvailable, nativeGraderAvailable } from '@/sentence/grader';
import { checkForModelUpdate } from '@/sentence/model';
import { recentStamps, stampBook, stampCode } from '@/stamps/stamps';
import { useApp, useNow } from '@/state/AppProvider';
import { resolveRange } from '@/stats/range';
import { formatDuration, totalsByActivity } from '@/time/model';
import { useTime } from '@/time/TimeProvider';
import { useTourTarget } from '@/tour/useTourTarget';
import { spacing } from '@/theme/colors';

const THEME_NAMES = { system: 'Auto', light: 'Light', dark: 'Dark' };

type SettingsPage = 'daily' | 'flashcards' | 'sentence' | 'kana' | 'notifications' | 'display' | 'account' | 'about';

/** A row opening one settings page: a glyph tile, the label and its current value. */
function NavRow({ glyph, label, detail, page }: { glyph: string; label: string; detail?: string; page: SettingsPage }) {
  const { colors } = useApp();
  return (
    <Pressable
      onPress={() => router.push(`/settings/${page}`)}
      accessibilityRole="button"
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      style={({ pressed }) => [rowStyles.row, { borderTopColor: colors.border, opacity: pressed ? 0.6 : 1 }]}
    >
      <View style={[styles.tile, { backgroundColor: colors.accentSoft }]}>
        <T variant="body" color={colors.accentInk} style={{ fontWeight: '800' }}>
          {glyph}
        </T>
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <T variant="body" style={{ fontWeight: '700' }}>
          {label}
        </T>
        {detail && (
          <T variant="small" numberOfLines={1}>
            {detail}
          </T>
        )}
      </View>
      <Icon name="chevronRight" size={18} color={colors.textFaint} strokeWidth={2.4} />
    </Pressable>
  );
}

/** One number in the stats strip. */
function Figure({ value, label, color, icon }: { value: string; label: string; color?: string; icon?: React.ReactNode }) {
  return (
    <View style={styles.column}>
      <View style={styles.figure}>
        {icon}
        <T variant="heading" color={color} numberOfLines={1} adjustsFontSizeToFit jp={false} style={{ flexShrink: 1 }}>
          {value}
        </T>
      </View>
      <T variant="small" numberOfLines={1}>
        {label}
      </T>
    </View>
  );
}

/** Your corner of Kaeru: icon, key numbers and the way into every settings page. */
export default function Profile() {
  const db = useSQLiteContext();
  const { colors, settings, updateSettings, cards, cardsById, lines } = useApp();
  const { user } = useAuth();
  const { streak } = useToday();
  const { entries } = useTime();
  const now = useNow();
  const [picking, setPicking] = useState(false);
  const progressTarget = useTourTarget('youProgress');
  const stampsTarget = useTourTarget('youStamps');
  const settingsTarget = useTourTarget('youSettings');
  const hasNativeGrader = nativeGraderAvailable();

  const { sentencePracticeEnabled, graderAutoDownload } = settings;
  useEffect(() => {
    if (hasNativeGrader && sentencePracticeEnabled) {
      checkForModelUpdate(db, { sentencePracticeEnabled, graderAutoDownload }).catch(() => undefined);
    }
  }, [db, hasNativeGrader, sentencePracticeEnabled, graderAutoDownload]);

  const learned = new Set(cards.map((c) => c.grammar_id));
  const next = curriculum.find((p) => !learned.has(p.id));
  const station = next ? stationOf(next.id) : undefined;
  // Time logged in the last 7 calendar days, today included, as on Progress (the part of each entry inside them).
  const lastWeek = resolveRange('7d', now);
  const weekMs = [...totalsByActivity(entries, lastWeek.from, lastWeek.to, now).values()].reduce((sum, ms) => sum + ms, 0);

  const pick = (patch: { avatar?: AvatarId; avatarColor?: AvatarColor }) => {
    Haptics.selectionAsync().catch(() => undefined);
    updateSettings(patch).catch(() => undefined);
  };

  const selectedRing = (on: boolean) => ({ borderColor: on ? colors.accent : 'transparent' });

  const email = user?.email ?? 'Not signed in';
  const stationName = station ? stationCode(station) : 'All';
  const week = formatDuration(weekMs);
  const bookLevel = next?.level ?? curriculum[curriculum.length - 1]?.level ?? 'N5';
  const book = stampBook(bookLevel, cardsById, now);
  const recent = recentStamps(cards, now);

  return (
    <Page>
      <Pressable
        onPress={() => setPicking((p) => !p)}
        accessibilityRole="button"
        accessibilityLabel={`${email}. Edit icon`}
        accessibilityState={{ expanded: picking }}
        style={({ pressed }) => [styles.identity, { opacity: pressed ? 0.6 : 1 }]}
      >
        <Avatar size={72} />
        <View style={{ flex: 1, gap: 2 }}>
          <T variant="body" style={{ fontWeight: '700' }} numberOfLines={1}>
            {email}
          </T>
          <T variant="small" color={colors.accentInk} style={{ fontWeight: '700' }}>
            Edit icon
          </T>
        </View>
      </Pressable>

      {picking && (
        <Section label="Your icon">
          <View style={styles.grid}>
            {AVATARS.map((a) => {
              const on = a === settings.avatar;
              return (
                <Pressable
                  key={a}
                  onPress={() => pick({ avatar: a })}
                  accessibilityRole="button"
                  accessibilityLabel={`${AVATAR_NAMES_JA[a]}, ${AVATAR_NAMES[a]}`}
                  accessibilityState={{ selected: on }}
                  style={({ pressed }) => [styles.cell, { transform: [{ scale: pressed ? 0.94 : 1 }] }]}
                >
                  <View style={[styles.cellRing, selectedRing(on)]}>
                    <Avatar size={64} avatar={a} />
                  </View>
                  <T variant="small" color={on ? colors.accentInk : colors.textMuted} style={{ fontSize: 13, lineHeight: 18, fontWeight: on ? '800' : '600' }} numberOfLines={1}>
                    {AVATAR_NAMES_JA[a]}
                  </T>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.colors} accessibilityRole="radiogroup" accessibilityLabel="Background colour">
            {(Object.keys(AVATAR_COLORS) as AvatarColor[]).map((c) => (
              <Pressable
                key={c}
                onPress={() => pick({ avatarColor: c })}
                accessibilityRole="radio"
                accessibilityLabel={`${c} background`}
                accessibilityState={{ checked: c === settings.avatarColor }}
                hitSlop={4}
                style={[styles.swatchRing, selectedRing(c === settings.avatarColor)]}
              >
                <View style={[styles.swatch, { backgroundColor: colors[AVATAR_COLORS[c]] }]} />
              </Pressable>
            ))}
          </View>
        </Section>
      )}

      <Pressable
        {...progressTarget}
        onPress={() => router.push('/progress')}
        accessibilityRole="button"
        accessibilityLabel={`${streak.days} day streak${streak.goalMetToday ? ', kept today' : ''}, ${learned.size} grammar learned, your station ${stationName}, ${week} in the last 7 days. Opens progress`}
        style={({ pressed }) => [styles.stats, { borderColor: colors.border, opacity: pressed ? 0.6 : 1 }]}
      >
        <View style={styles.statsHead}>
          <T variant="body" style={{ flex: 1, fontWeight: '700' }}>
            Progress
          </T>
          <Icon name="chevronRight" size={18} color={colors.textFaint} strokeWidth={2.4} />
        </View>
        <View style={styles.figures}>
          <Figure
            value={String(streak.days)}
            label="streak"
            icon={<Flame size={20} color={streak.goalMetToday ? colors.flame : colors.textFaint} core={streak.goalMetToday ? undefined : colors.surfaceAlt} />}
          />
          <Figure value={String(learned.size)} label="grammar" />
          <Figure value={week} label="last 7 days" />
        </View>
      </Pressable>

      <Pressable
        {...stampsTarget}
        onPress={() => router.push('/stamps')}
        accessibilityRole="button"
        accessibilityLabel={`Stamp book, ${book.stamped} of ${book.total} stamps on the ${bookLevel} line. Opens the stamp book`}
        style={({ pressed }) => [styles.stats, { borderColor: colors.border, borderTopWidth: 0, paddingTop: 0, opacity: pressed ? 0.6 : 1 }]}
      >
        <View style={styles.statsHead}>
          <T variant="body" style={{ flex: 1, fontWeight: '700' }}>
            Stamp book
          </T>
          <T variant="small" style={{ fontWeight: '700' }}>
            {`${book.stamped} of ${book.total}`}
          </T>
          <Icon name="chevronRight" size={18} color={colors.textFaint} strokeWidth={2.4} />
        </View>
        {recent.length > 0 ? (
          <View style={styles.stamps} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            {recent.map((e) => (
              <Stamp
                key={e.station.point.id}
                code={stampCode(e.station)}
                title={e.station.point.title}
                state={e.state}
                color={lines[e.station.point.level]?.line ?? colors.accent}
                size={64}
                tilt={tiltFor(e.station.number)}
              />
            ))}
          </View>
        ) : (
          <T variant="small">Every stop you learn gives you a stamp.</T>
        )}
      </Pressable>

      <View {...settingsTarget}>
        <Group label="Settings">
          <NavRow glyph="日" label="Daily plan" detail={`${settings.dailyNewGrammar} new ${settings.dailyNewGrammar === 1 ? 'stop' : 'stops'} a day`} page="daily" />
          <NavRow glyph="札" label="Flashcards" detail={`${settings.ankiNewPerDay} new cards a day`} page="flashcards" />
          {graderAvailable() && <NavRow glyph="文" label="Sentence practice" detail={sentencePracticeEnabled ? 'On · beta' : 'Off'} page="sentence" />}
          <NavRow glyph="あ" label="Kana and placement" page="kana" />
          {/* Reminders are phone notifications; the browser version has none. */}
          {Platform.OS !== 'web' && <NavRow glyph="鈴" label="Notifications" detail={settings.notificationsEnabled ? 'On' : 'Off'} page="notifications" />}
          <NavRow glyph="色" label="Display and sound" detail={THEME_NAMES[settings.theme]} page="display" />
          <NavRow glyph="人" label="Account and backup" detail={user ? accountLabel(user) : 'Not signed in'} page="account" />
          <NavRow glyph="?" label="Help and about" page="about" />
        </Group>
      </View>

      <T variant="small" color={colors.textFaint} style={{ textAlign: 'center' }}>
        Version {Constants.expoConfig?.version ?? '—'}
      </T>
    </Page>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.md },
  cell: { width: '25%', alignItems: 'center', gap: 4 },
  cellRing: { padding: 3, borderRadius: 40, borderWidth: 2.5 },
  colors: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: spacing.sm, marginTop: spacing.sm },
  swatchRing: { padding: 3, borderRadius: 26, borderWidth: 2.5 },
  swatch: { width: 36, height: 36, borderRadius: 18, borderWidth: 2, borderColor: 'rgba(0,0,0,0.06)' },
  stats: { gap: spacing.md, paddingVertical: spacing.md, borderTopWidth: StyleSheet.hairlineWidth * 2, borderBottomWidth: StyleSheet.hairlineWidth * 2 },
  statsHead: { flexDirection: 'row', alignItems: 'center' },
  figures: { flexDirection: 'row', gap: spacing.xs },
  stamps: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'space-between' },
  column: { flex: 1, alignItems: 'center' },
  figure: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tile: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
