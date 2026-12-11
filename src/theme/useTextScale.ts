import { useWindowDimensions } from 'react-native';
import { textScale } from './textScale';

/** How much text of `fontSize` grows on this phone right now (see `textScale`). Updates when the setting changes. */
export function useTextScale(fontSize: number, cap?: number): number {
  return textScale(useWindowDimensions().fontScale, fontSize, cap);
}

/** The phone's text size setting as a multiplier (1 is the default size). */
export function useFontScale(): number {
  return useWindowDimensions().fontScale;
}
