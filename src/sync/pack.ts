import { DecodeUTF8, Gunzip, Gzip, strToU8 } from 'fflate';

/** Characters (or bytes) handled between pauses, so a large copy doesn't freeze the screen. */
const CHUNK = 256 * 1024;

const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

function concat(parts: Uint8Array[]): Uint8Array {
  let size = 0;
  for (const p of parts) size += p.length;
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** Gzip a string (UTF-8) in slices, yielding between them. */
export async function gzipText(text: string): Promise<Uint8Array> {
  const parts: Uint8Array[] = [];
  const gz = new Gzip({ level: 6 }, (data) => parts.push(data));
  let at = 0;
  while (at < text.length) {
    let end = Math.min(at + CHUNK, text.length);
    // Never split a surrogate pair: each slice is encoded on its own.
    const last = text.charCodeAt(end - 1);
    if (end < text.length && last >= 0xd800 && last <= 0xdbff) end -= 1;
    gz.push(strToU8(text.slice(at, end)), false);
    at = end;
    await pause();
  }
  gz.push(new Uint8Array(0), true);
  return concat(parts);
}

/** Undo `gzipText`. */
export async function gunzipText(bytes: Uint8Array): Promise<string> {
  const out: string[] = [];
  const utf8 = new DecodeUTF8((s) => out.push(s));
  const gz = new Gunzip((data, final) => utf8.push(data, final));
  // Compressed bytes expand several times over, so feed smaller slices.
  const step = CHUNK / 4;
  for (let at = 0; at < bytes.length; at += step) {
    gz.push(bytes.subarray(at, Math.min(at + step, bytes.length)), false);
    await pause();
  }
  gz.push(new Uint8Array(0), true);
  return out.join('');
}
