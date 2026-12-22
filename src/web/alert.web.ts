import { Alert, type AlertButton, type AlertOptions } from 'react-native';

export interface WebAlert {
  id: number;
  title: string;
  message?: string;
  buttons: AlertButton[];
  options?: AlertOptions;
}

let nextId = 1;
let queue: WebAlert[] = [];
const listeners = new Set<(q: WebAlert[]) => void>();

function emit() {
  for (const l of listeners) l(queue);
}

/** Whether one of Kaeru's dialogs is on screen (page shortcuts wait while it is). */
export function alertOpen(): boolean {
  return queue.length > 0;
}

/** The dialogs waiting to be answered, oldest first (the first one is on screen). */
export function subscribeAlerts(listener: (q: WebAlert[]) => void): () => void {
  listeners.add(listener);
  listener(queue);
  return () => listeners.delete(listener);
}

/** Close a dialog, then run the pressed button's action (as the phone does). */
export function closeAlert(id: number, button?: AlertButton): void {
  const alert = queue.find((a) => a.id === id);
  queue = queue.filter((a) => a.id !== id);
  emit();
  if (button) (button.onPress as (() => void) | undefined)?.();
  else alert?.options?.onDismiss?.();
}

/** Alert.alert for the browser: queues a dialog that WebAlertHost draws. */
export function showAlert(title: string, message?: string, buttons?: AlertButton[], options?: AlertOptions): void {
  queue = [...queue, { id: nextId++, title, message: message ?? undefined, buttons: buttons?.length ? buttons : [{ text: 'OK' }], options }];
  emit();
}

let installed = false;

/** Route every Alert.alert in the app to Kaeru's own dialog. */
export function installWebAlert(): void {
  if (installed) return;
  installed = true;
  (Alert as unknown as { alert: typeof showAlert }).alert = showAlert;
}
