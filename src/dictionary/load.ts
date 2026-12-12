import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { gunzipSync, strFromU8 } from 'fflate';
import { Platform } from 'react-native';
import { buildDictionary, type Dictionary, type RawDictionary } from './dictionary';

/*
 * The word list ships gzipped as an asset (about 0.8 MB, 1.9 MB unpacked) and is read the first
 * time a word is pressed, then kept for the rest of the session.
 */
// Expo's lint allows require() for known asset types; .gz isn't on its list.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const DATA = require('../../assets/dictionary/words.json.gz');

let loading: Promise<Dictionary> | null = null;

async function readBytes(): Promise<Uint8Array> {
  const asset = await Asset.fromModule(DATA).downloadAsync();
  const uri = asset.localUri ?? asset.uri;
  if (Platform.OS === 'web') return new Uint8Array(await (await fetch(uri)).arrayBuffer());
  return new Uint8Array(await new File(uri).arrayBuffer());
}

export function loadDictionary(): Promise<Dictionary> {
  loading ??= (async () => {
    const bytes = await readBytes();
    // A web server may already have unzipped it (served as .gz with Content-Encoding).
    const json = bytes[0] === 0x1f && bytes[1] === 0x8b ? strFromU8(gunzipSync(bytes)) : strFromU8(bytes);
    return buildDictionary(JSON.parse(json) as RawDictionary);
  })().catch((e) => {
    loading = null;
    throw e;
  });
  return loading;
}
