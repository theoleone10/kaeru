import * as Sharing from 'expo-sharing';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Modal, Platform, Share, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';
import { curriculum } from '../content/loader';
import { shareCardContent, type ShareMoment } from '../share/milestones';
import { useApp } from '../state/AppProvider';
import { spacing } from '../theme/colors';
import { Confetti } from './Confetti';
import { Flame } from './Flame';
import { Icon } from './Icon';
import { Mascot } from './Mascot';
import { setPopupOpen, useOtherPopupOpen } from './popupGate';
import { SHARE_CARD_HEIGHT, SHARE_CARD_WIDTH, ShareCard } from './ShareCard';
import { Button, T } from './ui';

/** Save the card as a PNG and open the share sheet with it (and a line of text with the App Store link). */
export async function shareCard(view: View, message: string): Promise<void> {
  const uri = await captureRef(view, { format: 'png', quality: 1, result: 'tmpfile' });
  if (Platform.OS === 'ios') {
    // The system sheet takes the picture and the text together (Messages, Instagram, Save Image…).
    await Share.share({ url: uri, message });
  } else {
    await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share your progress' });
  }
}

const PANEL_PADDING = spacing.lg;
const OUTER_PADDING = spacing.md;

/**
 * A popup with a preview of the share card and Share / Not now, so people see exactly what
 * they're posting. `top` goes above the card (a heading, or a congratulation). The card
 * shrinks to fit both the width and the height of the screen; the saved picture keeps its
 * own size.
 */
function SharePopup({ moment, visible, onClose, top, confetti = false }: { moment: ShareMoment; visible: boolean; onClose: () => void; top: ReactNode; confetti?: boolean }) {
  const { colors, cards } = useApp();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [busy, setBusy] = useState(false);
  const [chrome, setChrome] = useState({ top: 0, bottom: 0 });
  const card = useRef<View>(null);
  const content = shareCardContent(moment, curriculum, cards);

  const measure = (part: 'top' | 'bottom') => (e: LayoutChangeEvent) => {
    const h = Math.round(e.nativeEvent.layout.height);
    setChrome((cur) => (cur[part] === h ? cur : { ...cur, [part]: h }));
  };
  const panelWidth = Math.min(width - 2 * OUTER_PADDING, SHARE_CARD_WIDTH + 2 * PANEL_PADDING);
  const roomForCard = height - insets.top - insets.bottom - 2 * OUTER_PADDING - 2 * PANEL_PADDING - chrome.top - chrome.bottom - 2 * spacing.md;
  const scale = Math.max(0.3, Math.min(1, (panelWidth - 2 * PANEL_PADDING) / SHARE_CARD_WIDTH, roomForCard / SHARE_CARD_HEIGHT));

  const share = async () => {
    if (!card.current || busy) return;
    setBusy(true);
    try {
      await shareCard(card.current, content.message);
      onClose();
    } catch (e) {
      console.warn('Could not share the progress card', e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(16,19,31,0.5)',
          alignItems: 'center',
          justifyContent: 'center',
          paddingTop: insets.top + OUTER_PADDING,
          paddingBottom: insets.bottom + OUTER_PADDING,
          paddingHorizontal: OUTER_PADDING,
        }}
      >
        <View accessibilityViewIsModal style={{ width: panelWidth, alignItems: 'center', gap: spacing.md, padding: PANEL_PADDING, borderRadius: 28, backgroundColor: colors.background }}>
          <View onLayout={measure('top')} style={{ alignSelf: 'stretch', alignItems: 'center' }}>
            {top}
          </View>
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={`${content.headline} ${content.learnedTotal} of ${content.pointsTotal} grammar points learned.`}
            style={{ width: SHARE_CARD_WIDTH * scale, height: SHARE_CARD_HEIGHT * scale, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}
          >
            <View style={{ width: SHARE_CARD_WIDTH, height: SHARE_CARD_HEIGHT, transform: [{ scale }], transformOrigin: 'top left' }}>
              <ShareCard ref={card} moment={moment} content={content} />
            </View>
          </View>
          <View onLayout={measure('bottom')} style={{ gap: spacing.sm, alignSelf: 'stretch' }}>
            <Button
              label="Share"
              icon={<Icon name="upload" size={20} color="#FFFFFF" strokeWidth={2.4} />}
              onPress={share}
              loading={busy}
              sound={false}
            />
            <Button label="Not now" kind="ghost" onPress={onClose} />
          </View>
        </View>
        {confetti && <Confetti />}
      </View>
    </Modal>
  );
}

/**
 * "Share your progress" button, opening the share card popup. Used where sharing is the
 * point (the day's celebration, Help and about). Renders nothing when there's no milestone,
 * or on the web.
 */
export function ShareMilestone({ moment, label = 'Share your progress', kind = 'secondary' }: { moment: ShareMoment | null; label?: string; kind?: 'secondary' | 'ghost' }) {
  const { colors } = useApp();
  const [open, setOpen] = useState(false);
  if (!moment || Platform.OS === 'web') return null;
  return (
    <>
      <Button label={label} kind={kind} icon={<Icon name="upload" size={20} color={colors.accentInk} strokeWidth={2.4} />} onPress={() => setOpen(true)} sound={false} />
      <SharePopup
        moment={moment}
        visible={open}
        onClose={() => setOpen(false)}
        top={
          <T variant="heading" style={{ textAlign: 'center' }}>
            {moment.kind === 'level' ? `Share your ${moment.level} finish` : 'Share your streak'}
          </T>
        }
      />
    </>
  );
}

/** How long the end-of-session screen shows on its own before the milestone popup. */
const POPUP_DELAY_MS = 1200;

/**
 * At the end of a lesson or review session that reached a milestone (a streak milestone, or a
 * JLPT level finished), a "Congratulations!" popup over the end screen with the share card and
 * a Share button, so the end screen itself has no share button to push it off a short screen.
 *
 * It opens once per screen, after the end screen has shown for a moment, and waits for any other
 * popup to close. A streak milestone that also finishes the whole day's plan is left to the
 * day-done popup, which celebrates the streak and offers the same card. Nothing on the web.
 */
export function MilestonePopup({ moment, dayDone, loaded }: { moment: ShareMoment | null; dayDone: boolean; loaded: boolean }) {
  const { colors } = useApp();
  const otherOpen = useOtherPopupOpen('milestone');
  const [ready, setReady] = useState(false);
  const [closed, setClosed] = useState(false);
  const leftToDayDone = moment?.kind === 'streak' && dayDone;
  const show = !!moment && Platform.OS !== 'web' && ready && loaded && !closed && !leftToDayDone && !otherOpen;

  // The moment is rebuilt on every render of the end screen, so the timer keys on what it is.
  const which = moment ? (moment.kind === 'streak' ? `streak-${moment.days}` : `level-${moment.level}`) : null;
  useEffect(() => {
    if (!which || Platform.OS === 'web') return;
    const timer = setTimeout(() => setReady(true), POPUP_DELAY_MS);
    return () => clearTimeout(timer);
  }, [which]);

  useEffect(() => {
    if (!show) return;
    setPopupOpen('milestone', true);
    return () => setPopupOpen('milestone', false);
  }, [show]);

  if (!show || !moment) return null;
  const streak = moment.kind === 'streak';
  return (
    <SharePopup
      moment={moment}
      visible
      onClose={() => setClosed(true)}
      confetti
      top={
        <View style={{ alignItems: 'center', gap: spacing.xs }}>
          {streak ? (
            <View style={{ width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.flameSoft, marginBottom: spacing.xs }}>
              <Flame size={40} color={colors.flame} />
            </View>
          ) : (
            <Mascot size={72} mood="cheer" bounce />
          )}
          <T variant="small" color={colors.accentInk} style={{ textAlign: 'center', fontWeight: '800', fontSize: 14, lineHeight: 20 }}>
            Congratulations!
          </T>
          <T variant="title" style={{ textAlign: 'center', fontSize: 28, lineHeight: 34 }} jp={false}>
            {streak ? `${moment.days} days in a row!` : `You finished ${moment.level}!`}
          </T>
        </View>
      }
    />
  );
}
