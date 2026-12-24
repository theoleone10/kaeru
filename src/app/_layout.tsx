import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Inter_800ExtraBold } from '@expo-google-fonts/inter/800ExtraBold';
import { ZenKakuGothicNew_500Medium } from '@expo-google-fonts/zen-kaku-gothic-new/500Medium';
import { ZenKakuGothicNew_700Bold } from '@expo-google-fonts/zen-kaku-gothic-new/700Bold';
import { ZenKakuGothicNew_900Black } from '@expo-google-fonts/zen-kaku-gothic-new/900Black';
import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider, type NativeStackHeaderProps } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '@/auth/AuthProvider';
import { GoalCelebration } from '@/components/GoalCelebration';
import { LoadingScreen } from '@/components/LoadingScreen';
import { ToastHost } from '@/components/Toast';
import { TourOverlay } from '@/components/TourOverlay';
import { WebStackHeader } from '@/components/WebTopNav';
import { migrate } from '@/db/migrations';
import { AppProvider, useApp } from '@/state/AppProvider';
import { useMilestoneSounds } from '@/sound/useMilestoneSounds';
import { useCloudSync } from '@/sync/useCloudSync';
import { useAppTimeTracking } from '@/time/useAppTimeTracking';
import { TimeProvider } from '@/time/TimeProvider';
import { FONTS } from '@/theme/colors';
import { installWebAlert } from '@/web/alert';
import { useWebNav } from '@/web/nav';
import { keepBrowserStorage } from '@/web/storage';
import { SingleTab } from '@/web/SingleTab';
import { WebAlertHost } from '@/web/WebAlertHost';
import { useReviewsWidget } from '@/widget/useReviewsWidget';

// The native splash (plain blue) stays up until the loading screen has drawn over it.
SplashScreen.preventAutoHideAsync().catch(() => undefined);
// In the browser: Kaeru's own dialogs for Alert.alert, and ask the browser to keep progress.
installWebAlert();
keepBrowserStorage();

function useNotificationTaps() {
  useEffect(() => {
    if (Platform.OS === 'web') return; // notifications are phone-only
    const open = (response: Notifications.NotificationResponse | null) => {
      const url = response?.notification.request.content.data?.url;
      if (url === '/review' || url === '/progress' || url === '/timer') router.push(url);
      else if (url === '/' || url === '/decks') router.navigate(url);
    };
    open(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, []);
}

/**
 * In a browser someone can open (or reload) any screen by its address. Putting the tabs under
 * it means that screen's back button and close button still lead home.
 */
export const unstable_settings = Platform.OS === 'web' ? { initialRouteName: '(tabs)' } : {};

function ThemedStack({ onReady }: { onReady: () => void }) {
  const { colors, isDark } = useApp();
  const { onboarded } = useAuth();
  const webNav = useWebNav();
  useNotificationTaps();
  useCloudSync();
  useAppTimeTracking();
  useMilestoneSounds();
  useReviewsWidget();
  useEffect(onReady, [onReady]);
  const base = isDark ? DarkTheme : DefaultTheme;
  const theme = {
    ...base,
    colors: { ...base.colors, primary: colors.accent, background: colors.background, card: colors.surface, text: colors.text, border: colors.border },
  };
  return (
    <ThemeProvider value={theme}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: colors.background },
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.background },
          headerTitleStyle: { fontFamily: FONTS.extra, fontSize: 17, color: colors.text },
          headerTintColor: colors.accentInk,
          headerBackButtonDisplayMode: 'minimal',
          // In a wide browser window every page with a header keeps the site's menu bar (WebTopNav.tsx).
          ...(webNav ? { header: (props: NativeStackHeaderProps) => <WebStackHeader {...props} /> } : null),
        }}
      >
        <Stack.Protected guard={onboarded}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="lessons" options={{ headerShown: false, gestureEnabled: false }} />
          <Stack.Screen name="review" options={{ headerShown: false }} />
          <Stack.Screen name="grammar/[id]" options={{ title: '' }} />
          <Stack.Screen name="sentence/[id]" options={{ title: '' }} />
          <Stack.Screen name="settings/daily" options={{ title: 'Daily plan' }} />
          <Stack.Screen name="settings/flashcards" options={{ title: 'Flashcards' }} />
          <Stack.Screen name="settings/sentence" options={{ title: 'Sentence practice' }} />
          <Stack.Screen name="settings/kana" options={{ title: 'Kana and placement' }} />
          <Stack.Screen name="settings/notifications" options={{ title: 'Notifications' }} />
          <Stack.Screen name="settings/display" options={{ title: 'Display and sound' }} />
          <Stack.Screen name="settings/account" options={{ title: 'Account and backup' }} />
          <Stack.Screen name="settings/about" options={{ title: 'Help and about' }} />
          <Stack.Screen name="progress" options={{ title: 'Progress' }} />
          <Stack.Screen name="sign-in" options={{ title: 'Sign in', presentation: 'modal' }} />
          <Stack.Screen name="new-password" options={{ title: 'New password' }} />
          <Stack.Screen name="anki/[deck]" options={{ title: 'Study' }} />
          <Stack.Screen name="anki/limits" options={{ title: 'Deck options', presentation: 'modal' }} />
          <Stack.Screen name="anki/note" options={{ title: 'Add cards', presentation: 'modal' }} />
          <Stack.Screen name="anki/new-deck" options={{ title: 'New deck', presentation: 'modal' }} />
          <Stack.Screen name="word" options={{ title: 'Add to a deck', presentation: 'modal' }} />
          <Stack.Screen name="track/entry" options={{ title: 'Entry', presentation: 'modal' }} />
          <Stack.Screen name="track/shortcuts" options={{ title: 'Shortcuts' }} />
          <Stack.Screen name="track/activities" options={{ title: 'Activities' }} />
          <Stack.Screen name="track/goals" options={{ title: 'Time goals' }} />
          <Stack.Screen name="track/goal" options={{ title: 'Goal', presentation: 'modal' }} />
          <Stack.Screen name="placement" options={{ title: 'Find your station', presentation: 'modal' }} />
          <Stack.Screen name="profile" options={{ title: 'You' }} />
          <Stack.Screen name="stamps" options={{ title: 'Stamp book' }} />
          <Stack.Screen name="timer/index" options={{ title: 'Study time' }} />
          <Stack.Screen name="kana/index" options={{ title: 'Kana' }} />
          <Stack.Screen name="kana/[lesson]" options={{ title: '' }} />
          <Stack.Screen name="kana/review" options={{ title: 'Kana practice' }} />
        </Stack.Protected>
        <Stack.Protected guard={!onboarded}>
          <Stack.Screen name="welcome" options={{ headerShown: false }} />
          <Stack.Screen name="setup" options={{ headerShown: false }} />
          <Stack.Screen name="login" options={{ title: 'Log in' }} />
        </Stack.Protected>
        <Stack.Screen name="email-auth" options={{ title: 'Sign in' }} />
        <Stack.Screen name="auth-callback" options={{ headerShown: false }} />
        <Stack.Screen name="timer/[action]" options={{ headerShown: false, animation: 'none' }} />
        <Stack.Screen name="legal/privacy" options={{ title: 'Privacy Policy' }} />
        <Stack.Screen name="legal/terms" options={{ title: 'Terms of Use' }} />
        <Stack.Screen name="support" options={{ title: 'Support' }} />
      </Stack>
      {onboarded && <GoalCelebration />}
      {onboarded && <TourOverlay />}
      <ToastHost />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  // Keep the splash screen up until the fonts are ready (no flash of system font).
  const [fontsLoaded, fontError] = useFonts({
    Inter_500Medium,
    Inter_700Bold,
    Inter_800ExtraBold,
    ZenKakuGothicNew_500Medium,
    ZenKakuGothicNew_700Bold,
    ZenKakuGothicNew_900Black,
  });
  if (!fontsLoaded && !fontError) return null;
  return (
    <SafeAreaProvider>
      {/* In the browser only one tab can have the database open (see SingleTab.web.tsx). */}
      <SingleTab>
        <App />
      </SingleTab>
    </SafeAreaProvider>
  );
}

function App() {
  const [ready, setReady] = useState(false);
  const markReady = useCallback(() => setReady(true), []);
  return (
    <>
      <SQLiteProvider databaseName="grammar.db" onInit={migrate}>
        <AppProvider>
          <AuthProvider>
            <TimeProvider>
              <ThemedStack onReady={markReady} />
              <WebAlertHost />
            </TimeProvider>
          </AuthProvider>
        </AppProvider>
      </SQLiteProvider>
      <LoadingScreen ready={ready} />
    </>
  );
}
