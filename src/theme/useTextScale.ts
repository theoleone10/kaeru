import { useWindowDimensions } from 'react-native';
import { textScale } from './textScale';

/** How much text of `fontSize` grows on this phone right now (see `textScale`). Updates when the setting changes. */
export function useTextScale(fontSize: number, cap?: number): number {
  return textScale(useWindowDimensions().fontScale, fontSize, cap);
}
