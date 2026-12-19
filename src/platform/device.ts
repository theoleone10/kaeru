import { Platform } from 'react-native';

/** What to call where progress is kept, in words to the user: "this phone", or "this browser". */
export const THIS_DEVICE = Platform.OS === 'web' ? 'this browser' : 'this phone';
/** "on this phone" / "in this browser". */
export const ON_THIS_DEVICE = Platform.OS === 'web' ? 'in this browser' : 'on this phone';
/** "another phone" / "another device" (the browser version pairs with phones and computers). */
export const ANOTHER_DEVICE = Platform.OS === 'web' ? 'another device' : 'another phone';
