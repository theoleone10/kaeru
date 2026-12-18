import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Mascot } from '../components/Mascot';
import { SPLASH_BLUE } from '../components/LoadingScreen';
import { FONTS } from '../theme/colors';

const LOCK = 'kaeru-database';
const CHANNEL = 'kaeru-tabs';
/** Set just before a tab reloads to step aside, so it comes back to the "open in another tab" screen. */
const STEPPED_ASIDE = 'kaeru-stepped-aside';

/** Whether this tab just reloaded to make way for another one (and forget it, so a later reload opens normally). */
function steppedAside(): boolean {
  try {
    const was = sessionStorage.getItem(STEPPED_ASIDE) === '1';
    sessionStorage.removeItem(STEPPED_ASIDE);
    return was;
  } catch {
    return false;
  }
}

type State = 'starting' | 'mine' | 'busy' | 'moved';

/** Older browsers have no Web Locks or BroadcastChannel: there's nothing to coordinate with. */
function canCoordinate(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.locks && typeof BroadcastChannel !== 'undefined';
}

/**
 * The browser keeps Kaeru's database in one file that only one tab can have open, so only one
 * tab runs the app. A second tab says so and offers to take over: the first tab reloads into a
 * "stepped aside" screen (a reload is the only sure way to let go of the database file), and
 * the second opens. A tab waiting its turn opens by itself when the other one is closed.
 */
export function SingleTab({ children }: { children: ReactNode }) {
  const [initial] = useState<State>(() => (!canCoordinate() ? 'mine' : steppedAside() ? 'moved' : 'starting'));
  const [state, setState] = useState<State>(initial);
  const release = useRef<(() => void) | null>(null);
  const channel = useRef<BroadcastChannel | null>(null);
  const waiting = useRef(false);

  /** Wait for the lock (forever if need be), then run the app and hold the lock until told to let go. */
  const queue = () => {
    if (waiting.current) return;
    waiting.current = true;
    navigator.locks.request(LOCK, () => {
      waiting.current = false;
      // A beat for the other tab's database worker to finish shutting down.
      setTimeout(() => setState('mine'), 500);
      return new Promise<void>((resolve) => {
        release.current = resolve;
      });
    });
  };

  useEffect(() => {
    if (!canCoordinate()) return;
    const ch = new BroadcastChannel(CHANNEL);
    channel.current = ch;
    ch.onmessage = (e) => {
      if (e.data !== 'take-over' || !release.current) return;
      // Another tab wants Kaeru. Reloading closes our database for certain, and the lock goes
      // with the old page; the other tab is already queued for it.
      try {
        sessionStorage.setItem(STEPPED_ASIDE, '1');
      } catch {
        // Without session storage this tab simply opens again behind the other one's lock.
      }
      window.location.reload();
    };
    if (initial === 'moved') return () => ch.close();
    navigator.locks.request(LOCK, { ifAvailable: true }, (lock) => {
      if (!lock) {
        setState('busy');
        queue();
        return;
      }
      setState('mine');
      return new Promise<void>((resolve) => {
        release.current = resolve;
      });
    });
    return () => {
      ch.close();
      release.current?.();
    };
  }, [initial]);

  const takeOver = () => {
    queue();
    channel.current?.postMessage('take-over');
  };

  if (state === 'mine') return children;
  if (state === 'starting') return <View style={styles.root} />;
  return (
    <View style={styles.root}>
      <Mascot size={110} mood={state === 'moved' ? 'sleep' : 'think'} />
      <Text style={styles.title}>{state === 'moved' ? 'Kaeru is open in another tab' : 'Kaeru is already open'}</Text>
      <Text style={styles.body}>
        {state === 'moved'
          ? 'You opened Kaeru somewhere else, so this tab stepped aside to keep your progress in one place.'
          : 'Kaeru runs in one tab at a time, so your progress stays in one place. This tab opens by itself when the other one is closed.'}
      </Text>
      <Pressable accessibilityRole="button" onPress={takeOver} style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.button, { opacity: pressed ? 0.8 : hovered ? 0.92 : 1 }]}>
        <Text style={styles.buttonText}>Use Kaeru in this tab</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, minHeight: '100%', backgroundColor: SPLASH_BLUE, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 },
  title: { color: '#FFFFFF', fontFamily: FONTS.extra, fontSize: 26, textAlign: 'center' },
  body: { color: '#E6E9F7', fontFamily: FONTS.regular, fontSize: 16, lineHeight: 24, textAlign: 'center', maxWidth: 440 },
  button: { marginTop: 8, backgroundColor: '#FFFFFF', borderRadius: 16, paddingHorizontal: 28, minHeight: 52, justifyContent: 'center' },
  buttonText: { color: SPLASH_BLUE, fontFamily: FONTS.extra, fontSize: 17 },
});
