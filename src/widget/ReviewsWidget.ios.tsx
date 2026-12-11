import { AccessoryWidgetBackground, HStack, Image, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { containerBackground, font, foregroundStyle, frame, lineLimit, minimumScaleFactor, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { ReviewsWidgetProps } from './reviewsWidgetData';

/**
 * The "Reviews due" widget: on the Lock Screen (round, rectangular and inline) and as a small
 * Home Screen widget. Kept to a number and a frog: how many reviews are waiting, or "All done!"
 * once they're finished, when the Home Screen widget turns from Kaeru's indigo to frog green.
 * Tapping it opens the reviews, or Today when nothing is due.
 *
 * The 'widget' directive turns this function into source that runs inside the widget extension,
 * so it can't use anything from outside itself (no constants, helpers or hooks): only its props,
 * the environment, and @expo/ui's SwiftUI views and modifiers, written with their own names.
 * The app sends new props with `syncReviewsWidget` (useReviewsWidget.ts).
 */
const ReviewsDue = (props: ReviewsWidgetProps, environment: WidgetEnvironment) => {
  'widget';
  const reviews = props.reviews ?? 0;
  const streak = props.streak ?? 0;
  const lit = props.goalMetToday === true;
  const url = reviews > 0 ? 'kaeru://review' : 'kaeru://';
  const label = reviews > 0 ? String(reviews) + (reviews === 1 ? ' review' : ' reviews') : 'All done!';
  const family = environment.widgetFamily;

  if (family === 'accessoryCircular') {
    return (
      <ZStack modifiers={[widgetURL(url)]}>
        <AccessoryWidgetBackground />
        {reviews > 0 ? (
          <VStack spacing={-2}>
            <Text modifiers={[font({ size: 24, weight: 'heavy', design: 'rounded' }), minimumScaleFactor(0.5), lineLimit(1)]}>{String(reviews)}</Text>
            <Text modifiers={[font({ size: 10, weight: 'bold', design: 'rounded' })]}>復習</Text>
          </VStack>
        ) : (
          <Text modifiers={[font({ size: 28 })]}>🐸</Text>
        )}
      </ZStack>
    );
  }

  if (family === 'accessoryInline') {
    return <Text modifiers={[widgetURL(url)]}>{'🐸 ' + label}</Text>;
  }

  if (family === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={2} modifiers={[frame({ maxWidth: 1000, alignment: 'leading' }), widgetURL(url)]}>
        <Text modifiers={[font({ size: 20, weight: 'heavy', design: 'rounded' }), lineLimit(1), minimumScaleFactor(0.7)]}>{'🐸 ' + label}</Text>
        {streak > 0 ? (
          <HStack spacing={3}>
            <Image systemName="flame.fill" size={12} />
            <Text modifiers={[font({ size: 13, weight: 'semibold', design: 'rounded' }), lineLimit(1)]}>{String(streak) + '-day streak'}</Text>
          </HStack>
        ) : null}
      </VStack>
    );
  }

  // Home Screen (systemSmall): the frog and the streak on top, the count large below.
  const dark = environment.colorScheme === 'dark';
  const done = reviews === 0;
  const background = done ? (dark ? '#173A20' : '#2E8B3D') : dark ? '#1C2031' : '#3D4FA8';
  const soft = done ? '#C4EEC8' : '#C9D2FF';
  return (
    <VStack
      alignment="leading"
      spacing={0}
      modifiers={[frame({ maxWidth: 1000, maxHeight: 1000, alignment: 'topLeading' }), containerBackground(background, 'widget'), widgetURL(url)]}
    >
      <HStack spacing={3}>
        <Text modifiers={[font({ size: 32 })]}>🐸</Text>
        <Spacer />
        {streak > 0 ? <Image systemName="flame.fill" size={15} color={lit ? '#FFB067' : soft} /> : null}
        {streak > 0 ? <Text modifiers={[font({ size: 16, weight: 'heavy', design: 'rounded' }), foregroundStyle(lit ? '#FFC48F' : soft)]}>{String(streak)}</Text> : null}
      </HStack>
      <Spacer />
      {done ? (
        <Text modifiers={[font({ size: 26, weight: 'heavy', design: 'rounded' }), foregroundStyle('#FFFFFF'), lineLimit(1), minimumScaleFactor(0.6)]}>All done!</Text>
      ) : (
        <Text modifiers={[font({ size: 54, weight: 'heavy', design: 'rounded' }), foregroundStyle('#FFFFFF'), lineLimit(1), minimumScaleFactor(0.5)]}>{String(reviews)}</Text>
      )}
      <Text modifiers={[font({ size: 15, weight: 'bold', design: 'rounded' }), foregroundStyle(soft)]}>{done ? 'ケロケロ' : reviews === 1 ? 'review' : 'reviews'}</Text>
    </VStack>
  );
};

export const reviewsWidget = createWidget<ReviewsWidgetProps>('ReviewsDue', ReviewsDue);
