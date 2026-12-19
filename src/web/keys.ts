/** Keyboard shortcuts are for the browser version (keys.web.ts); the phone has none. */
export type KeyHandlers = Record<string, ((e: KeyboardEvent) => void) | undefined>;

export function useKeys(_handlers: KeyHandlers, _enabled = true): void {}
