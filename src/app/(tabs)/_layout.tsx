import { Tabs } from 'expo-router/js-tabs';
import { LineTabBar } from '@/components/LineTabBar';
import { useApp } from '@/state/AppProvider';

/**
 * Two tabs, Line (grammar) and Cards, with Go raised between them. The bar is drawn by
 * LineTabBar and floats over the screens, so each screen leaves room for it at the bottom.
 */
export default function TabLayout() {
  const { colors } = useApp();
  return (
    <Tabs
      tabBar={(props) => <LineTabBar {...props} />}
      // No fade between tabs: a faded-out tab that gets detached can come back still see-through,
      // which left Cards as a blank screen now and then.
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background } }}
    >
      <Tabs.Screen name="index" options={{ title: 'Line' }} />
      <Tabs.Screen name="decks" options={{ title: 'Cards' }} />
    </Tabs>
  );
}
