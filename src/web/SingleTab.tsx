import type { ReactNode } from 'react';

/** The phone runs one copy of the app; see SingleTab.web.tsx for the browser. */
export function SingleTab({ children }: { children: ReactNode }) {
  return children;
}
