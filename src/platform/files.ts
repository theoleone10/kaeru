import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/** A file the user picked: its name and contents. */
export interface PickedFile {
  name: string;
  size: number;
  text(): Promise<string>;
  bytes(): Promise<Uint8Array>;
}

/** Let the user pick a file. Null if they cancel. (files.web.ts does the same in the browser.) */
export async function pickFile(mimeTypes: string[]): Promise<PickedFile | null> {
  const picked = await File.pickFileAsync({ mimeTypes: mimeTypes.length === 1 ? mimeTypes[0] : mimeTypes });
  if (picked.canceled) return null;
  const file = picked.result;
  return {
    name: decodeURIComponent(file.uri.split('/').pop() ?? 'file'),
    size: file.size,
    text: () => file.text(),
    bytes: () => file.bytes(),
  };
}

/** Write a file to the cache and open the share sheet, so it can go to Files, AirDrop or another app. */
export async function saveFile(name: string, data: string | Uint8Array, mimeType: string, uti: string, dialogTitle: string): Promise<void> {
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.write(data);
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(file.uri, { mimeType, UTI: uti, dialogTitle });
}
