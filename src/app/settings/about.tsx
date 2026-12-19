import { Linking, Platform, Share, View } from 'react-native';
import { startTour } from '@/tour/tour';
import { Group, LinkRow, Page } from '@/components/SettingsRows';
import { ShareMilestone } from '@/components/ShareMilestone';
import { T } from '@/components/ui';
import { supportEmail } from '@/legal/text';
import { TELL_A_FRIEND_MESSAGE, WRITE_REVIEW_URL } from '@/share/rating';

const HELP: { title: string; text: string }[] = [
  { title: 'The Line', text: 'Your grammar is a train line, one stop per grammar point. Tap the level buttons at the top to see another line.' },
  { title: 'Go', text: 'The big Go button always starts the next thing to do today: a new stop, your reviews, your flashcards or study time.' },
  { title: 'Cards', text: 'The Cards tab holds your flashcard decks. Add a deck there, or import one from Anki.' },
  { title: 'Study time', text: 'Tap the clock button to start a timer for study outside the app. Time counts toward your goals and your streak.' },
  { title: 'Saving words', text: 'Tap or hold a Japanese word to look it up and save it to a deck.' },
];

export default function About() {
  return (
    <Page>
      <View style={{ gap: 10 }}>
        <T variant="small" style={{ fontWeight: '700' }}>
          Help
        </T>
        {HELP.map((h) => (
          <T key={h.title} variant="small">
            <T variant="small" style={{ fontWeight: '700' }}>
              {h.title}.
            </T>{' '}
            {h.text}
          </T>
        ))}
      </View>
      {Platform.OS === 'ios' && (
        <Group>
          <LinkRow label="Rate Kaeru" chevron onPress={() => Linking.openURL(WRITE_REVIEW_URL)} />
          <LinkRow label="Tell a friend" chevron onPress={() => Share.share({ message: TELL_A_FRIEND_MESSAGE })} />
        </Group>
      )}
      <Group>
        <LinkRow label="Take the tour again" chevron onPress={startTour} />
      </Group>
      <Group>
        <LinkRow label="Privacy Policy" href="/legal/privacy" />
        <LinkRow label="Terms of Use" href="/legal/terms" />
        {supportEmail !== '' && (
          <LinkRow label="Contact support" chevron onPress={() => Linking.openURL(`mailto:${supportEmail}?subject=Kaeru%20support`)} />
        )}
      </Group>
      <View style={{ gap: 6 }}>
        <T variant="small" style={{ fontWeight: '700' }}>
          Dictionary
        </T>
        <T variant="small">
          Word meanings come from JMdict, by the Electronic Dictionary Research and Development Group, used under the Creative Commons Attribution-ShareAlike 3.0 licence.
        </T>
      </View>
      <Group>
        <LinkRow label="About JMdict" chevron onPress={() => Linking.openURL('https://www.edrdg.org/wiki/index.php/JMdict-EDICT_Dictionary_Project')} />
      </Group>
      {__DEV__ && <ShareCardPreviews />}
    </Page>
  );
}

/**
 * Development builds only: open each share card with this device's real progress, so the
 * cards can be checked without finishing a level or waiting for a streak milestone.
 */
function ShareCardPreviews() {
  return (
    <View style={{ gap: 10 }}>
      <T variant="small" style={{ fontWeight: '700' }}>
        Share cards (development builds only)
      </T>
      <ShareMilestone moment={{ kind: 'level', level: 'N5' }} label="Try the N5 finished card" />
      <ShareMilestone moment={{ kind: 'streak', days: 30 }} label="Try the 30-day streak card" />
    </View>
  );
}
