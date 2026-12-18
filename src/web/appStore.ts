import { Platform } from 'react-native';

/**
 * Whether a browser is on an iPhone, iPad or iPod, where Kaeru's app is one tap away on the
 * App Store. iPadOS Safari reports itself as a Mac, so a "Macintosh" with a touch screen counts too.
 */
export function isAppleMobileAgent(userAgent: string, maxTouchPoints: number): boolean {
  if (/\b(iPhone|iPad|iPod)\b/.test(userAgent)) return true;
  return /\bMacintosh\b/.test(userAgent) && maxTouchPoints > 1;
}

/** True in a web browser on an iPhone or iPad; always false in the apps themselves. */
export function onAppleMobileWeb(): boolean {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined') return false;
  return isAppleMobileAgent(navigator.userAgent ?? '', navigator.maxTouchPoints ?? 0);
}
