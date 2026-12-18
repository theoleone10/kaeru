import { useEffect, useLayoutEffect, useRef } from 'react';
import { alertOpen } from './alert.web';
import type { KeyHandlers } from './keys';

export type { KeyHandlers } from './keys';

/** Whether a key press belongs to a text box (or other control) rather than to the page. */
function typing(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

/**
 * Page-wide keyboard shortcuts for the browser version, keyed by `KeyboardEvent.key`
 * ('Enter', 'Escape', ' ', '1'…). They're ignored while typing in a box, while a dialog is
 * open (it handles its own keys first), and with Ctrl, Cmd or Alt held, so the browser's own
 * shortcuts keep working. Space and Enter also skip a focused button, which presses itself.
 */
export function useKeys(handlers: KeyHandlers, enabled = true): void {
  const ref = useRef(handlers);
  useLayoutEffect(() => {
    ref.current = handlers;
  });
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      if (typing(e.target)) return;
      if ((e.key === ' ' || e.key === 'Enter') && e.target instanceof HTMLElement && e.target.getAttribute('role') === 'button') return;
      if (alertOpen()) return;
      const h = ref.current[e.key] ?? ref.current[e.key.toLowerCase()];
      if (!h) return;
      e.preventDefault();
      h(e);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}
