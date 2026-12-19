import type { PickedFile } from './files';

export type { PickedFile } from './files';

/**
 * The browser's file chooser. Resolves null when it's closed without a file: browsers report
 * that with a `cancel` event (and older ones not at all, so focus coming back with no file
 * counts too, after a moment for the change event to arrive).
 */
export function pickFile(mimeTypes: string[]): Promise<PickedFile | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    const accept = mimeTypes.filter((m) => m !== '*/*');
    if (accept.length) input.accept = accept.join(',');
    input.style.display = 'none';
    let settled = false;
    const finish = (value: PickedFile | null) => {
      if (settled) return;
      settled = true;
      window.removeEventListener('focus', onFocus);
      input.remove();
      resolve(value);
    };
    const onFocus = () => setTimeout(() => finish(input.files?.[0] ? wrap(input.files[0]) : null), 800);
    input.addEventListener('change', () => finish(input.files?.[0] ? wrap(input.files[0]) : null));
    input.addEventListener('cancel', () => finish(null));
    window.addEventListener('focus', onFocus);
    document.body.appendChild(input);
    input.click();
  });
}

function wrap(file: File): PickedFile {
  return {
    name: file.name,
    size: file.size,
    text: () => file.text(),
    bytes: async () => new Uint8Array(await file.arrayBuffer()),
  };
}

/** Download a file (the browser saves it to Downloads, or asks where). */
export async function saveFile(name: string, data: string | Uint8Array, mimeType: string): Promise<void> {
  const blob = new Blob([typeof data === 'string' ? data : (data as Uint8Array<ArrayBuffer>)], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
