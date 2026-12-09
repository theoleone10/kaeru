import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { useApp } from '@/state/AppProvider';
import { useTime } from '@/time/TimeProvider';

export default function TabLayout() {
  const { colors } = useApp();
  const { running, activityById } = useTime();
  const runningColor = running ? (activityById.get(running.activity_id)?.color ?? colors.blue) : undefined;

  return (
    <NativeTabs tintColor={colors.accentInk} badgeBackgroundColor={runningColor}>
      {/* Today lays out to fit the screen (timers pinned above the bar), so it insets itself. */}
      <NativeTabs.Trigger name="index" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Icon src={require('../../../assets/tab-frog.png')} renderingMode="template" />
        <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="grammar">
        <NativeTabs.Trigger.Icon sf={{ default: 'text.book.closed', selected: 'text.book.closed.fill' }} />
        <NativeTabs.Trigger.Label>Grammar</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="decks">
        <NativeTabs.Trigger.Icon sf={{ default: 'rectangle.on.rectangle.angled', selected: 'rectangle.fill.on.rectangle.angled.fill' }} />
        <NativeTabs.Trigger.Label>Cards</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="timer">
        <NativeTabs.Trigger.Icon sf={{ default: 'stopwatch', selected: 'stopwatch.fill' }} />
        <NativeTabs.Trigger.Label>Timer</NativeTabs.Trigger.Label>
        {running ? (
          <NativeTabs.Trigger.Badge selectedBackgroundColor={runningColor}>{' '}</NativeTabs.Trigger.Badge>
        ) : (
          <NativeTabs.Trigger.Badge hidden />
        )}
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
