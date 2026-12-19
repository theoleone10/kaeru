/**
 * Progress lives in the browser's own storage. Browsers may clear "best effort" storage for a
 * site that's short on space; asking for persistent storage keeps it like an installed app's.
 * Chrome, Edge and Safari decide by themselves; Firefox asks, so it's asked on the first click
 * rather than as the page opens.
 */
export function keepBrowserStorage(): void {
  if (typeof window === 'undefined' || !navigator.storage?.persist) return;
  const ask = () => {
    navigator.storage
      .persisted()
      .then((already) => (already ? true : navigator.storage.persist()))
      .catch(() => undefined);
  };
  window.addEventListener('pointerdown', ask, { once: true, capture: true });
}
