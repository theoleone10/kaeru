import { Asset } from 'expo-asset';
import { Directory, File } from 'expo-file-system';
import { widgetsDirectory } from 'expo-widgets';
import type { WidgetMood } from './reviewsWidgetData';

/**
 * Kaeru's faces for the Reviews due widget, drawn from the app's own frog (Mascot.tsx) at
 * 360×360 px. The widget extension can't reach the app's bundle, so they're copied into the
 * App Group folder that both share, and the widget is sent each picture's file URL.
 * Bump VERSION when the pictures change, so the new ones replace the old.
 */
const VERSION = 1;
const PICTURES: Record<WidgetMood, number> = {
  happy: require('../../assets/widget/frog-happy.png'),
  think: require('../../assets/widget/frog-think.png'),
  sad: require('../../assets/widget/frog-sad.png'),
  cheer: require('../../assets/widget/frog-cheer.png'),
  sleep: require('../../assets/widget/frog-sleep.png'),
};

let ready: Promise<Partial<Record<WidgetMood, string>>> | null = null;

/** Copy the pictures into the App Group (once per launch) and return their file URLs by mood. */
export function widgetFrogUrls(): Promise<Partial<Record<WidgetMood, string>>> {
  ready ??= copyFrogs().catch((e) => {
    console.warn('Could not copy the widget frogs', e);
    ready = null;
    return {};
  });
  return ready;
}

async function copyFrogs(): Promise<Partial<Record<WidgetMood, string>>> {
  if (!widgetsDirectory) return {};
  const dir = new Directory(widgetsDirectory);
  if (!dir.exists) dir.create({ intermediates: true });
  const urls: Partial<Record<WidgetMood, string>> = {};
  for (const mood of Object.keys(PICTURES) as WidgetMood[]) {
    const target = new File(dir, `frog-${mood}-v${VERSION}.png`);
    if (!target.exists) {
      const asset = await Asset.fromModule(PICTURES[mood]).downloadAsync();
      if (!asset.localUri) continue;
      new File(asset.localUri).copySync(target, { overwrite: true });
    }
    urls[mood] = target.uri;
  }
  return urls;
}
