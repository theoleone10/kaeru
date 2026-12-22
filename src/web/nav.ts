import { Platform, useWindowDimensions } from 'react-native';

/**
 * In a desktop browser the app gets a website's menu bar across the top in place of the
 * floating tab bar. A narrow browser window (a phone) keeps the app's own bar at the bottom.
 */
export const WEB_NAV_MIN = 760;
/** Height of the top menu bar. */
export const WEB_NAV_HEIGHT = 64;

/** True in a browser window wide enough for the top menu bar. Always false in the apps. */
export function useWebNav(): boolean {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= WEB_NAV_MIN;
}
