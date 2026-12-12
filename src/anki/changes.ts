import { useSyncExternalStore } from 'react';

/**
 * A counter that goes up whenever flashcard decks change in place (an import, the starter deck,
 * a delete) without leaving the screen. The tab bar's Go reads today's decks only on focus, so
 * without this it kept saying "Add deck" after the first deck went in.
 */
let version = 0;
const listeners = new Set<() => void>();

export function ankiChanged(): void {
  version++;
  for (const l of listeners) l();
}

export function getAnkiVersion(): number {
  return version;
}

export function subscribeAnkiChanges(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAnkiVersion(): number {
  return useSyncExternalStore(subscribeAnkiChanges, getAnkiVersion, getAnkiVersion);
}
