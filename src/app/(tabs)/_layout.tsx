import { Tabs } from 'expo-router/js-tabs';
import { LineTabBar } from '@/components/LineTabBar';
import { WebTopNav } from '@/components/WebTopNav';
import { useApp } from '@/state/AppProvider';
import { useWebNav } from '@/web/nav';

/**
 * Two tabs, Line (grammar) and Cards, with Go raised between them. The bar is drawn by
 * LineTabBar and floats over the screens, so each screen leaves room for it at the bottom.
 * In a wide browser window a website's menu bar runs across the top instead (WebTopNav).
 */
export default function TabLayout() {
  const { colors } = useApp();
  const webNav = useWebNav();
  return (
    <Tabs
      tabBar={(props) => (webNav ? <WebTopNav {...props} /> : <LineTabBar {...props} />)}
      // No fade between tabs: a faded-out tab that gets detached can come back still see-through,
      // which left Cards as a blank screen now and then.
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background }, tabBarPosition: webNav ? 'top' : 'bottom' }}
    >
      <Tabs.Screen name="index" options={{ title: 'Line' }} />
      <Tabs.Screen name="decks" options={{ title: 'Cards' }} />
    </Tabs>
  );
}
