/**
 * On the phone, Alert.alert is the system dialog. React Native Web has no dialog of its own
 * (Alert.alert does nothing there), so the web build swaps in Kaeru's own: see alert.web.ts and
 * WebAlertHost. Nothing to do on the phone.
 */
export function installWebAlert(): void {}
