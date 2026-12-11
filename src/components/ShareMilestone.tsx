import * as Sharing from 'expo-sharing';
import { useRef, useState } from 'react';
import { Modal, Platform, Share, useWindowDimensions, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { curriculum } from '../content/loader';
import { shareCardContent, type ShareMoment } from '../share/milestones';
import { useApp } from '../state/AppProvider';
import { spacing } from '../theme/colors';
import { Icon } from './Icon';
import { SHARE_CARD_HEIGHT, SHARE_CARD_WIDTH, ShareCard } from './ShareCard';
import { Button, T } from './ui';

/** Save the card as a PNG and open the share sheet with it (and a line of text with the App Store link). */
async function shareCard(view: View, message: string): Promise<void> {
  const uri = await captureRef(view, { format: 'png', quality: 1, result: 'tmpfile' });
  if (Platform.OS === 'ios') {
    // The system sheet takes the picture and the text together (Messages, Instagram, Save Image…).
    await Share.share({ url: uri, message });
  } else {
    await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share your progress' });
  }
}

/**
 * "Share your progress" for the end of a session or the day's celebration. Opens a preview of
 * the share card first, so people see exactly what they're posting. Renders nothing when there's
 * no milestone, or on the web.
 */
export function ShareMilestone({ moment, label = 'Share your progress', kind = 'secondary' }: { moment: ShareMoment | null; label?: string; kind?: 'secondary' | 'ghost' }) {
  const { colors, cards } = useApp();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const card = useRef<View>(null);
  const { width } = useWindowDimensions();
  if (!moment || Platform.OS === 'web') return null;

  const content = shareCardContent(moment, curriculum, cards);
  // The preview shrinks to fit narrow phones; the saved picture keeps the card's own size.
  const scale = Math.min(1, (width - 2 * (spacing.md + spacing.lg)) / SHARE_CARD_WIDTH);
  const close = () => setOpen(false);
  const share = async () => {
    if (!card.current || busy) return;
    setBusy(true);
    try {
      await shareCard(card.current, content.message);
      close();
    } catch (e) {
      console.warn('Could not share the progress card', e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button label={label} kind={kind} icon={<Icon name="upload" size={20} color={colors.accentInk} strokeWidth={2.4} />} onPress={() => setOpen(true)} sound={false} />
      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <View style={{ flex: 1, backgroundColor: 'rgba(16,19,31,0.5)', alignItems: 'center', justifyContent: 'center', padding: spacing.md }}>
          <View accessibilityViewIsModal style={{ alignItems: 'center', gap: spacing.lg, padding: spacing.lg, borderRadius: 28, backgroundColor: colors.background }}>
            <T variant="heading" style={{ textAlign: 'center' }}>
              {moment.kind === 'level' ? `Share your ${moment.level} finish` : 'Share your streak'}
            </T>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${content.headline}. ${content.subline} ${content.learnedTotal} of ${content.pointsTotal} grammar points learned.`}
              style={{ width: SHARE_CARD_WIDTH * scale, height: SHARE_CARD_HEIGHT * scale, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}
            >
              <View style={{ width: SHARE_CARD_WIDTH, height: SHARE_CARD_HEIGHT, transform: [{ scale }], transformOrigin: 'top left' }}>
                <ShareCard ref={card} moment={moment} content={content} />
              </View>
            </View>
            <View style={{ gap: spacing.sm, width: SHARE_CARD_WIDTH * scale }}>
              <Button label="Share" onPress={share} loading={busy} />
              <Button label="Not now" kind="ghost" onPress={close} />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
