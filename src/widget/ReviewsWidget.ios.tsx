import { AccessoryWidgetBackground, HStack, Image, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { containerBackground, font, foregroundStyle, frame, lineLimit, minimumScaleFactor, padding, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { ReviewsWidgetProps } from './reviewsWidgetData';

/**
 * The "Reviews due" widget: on the Lock Screen (round, rectangular and inline) and as a small
 * Home Screen widget. Tapping it opens the reviews, or Today when nothing is due.
 *
 * The 'widget' directive turns this function into source that runs inside the widget extension,
 * so it can't use anything from outside itself (no constants, helpers or hooks): only its props,
 * the environment, and @expo/ui's SwiftUI views and modifiers, written with their own names.
 * The app sends new props with `syncReviewsWidget` (useReviewsWidget.ts).
 */
const ReviewsDue = (props: ReviewsWidgetProps, environment: WidgetEnvironment) => {
  'widget';
  const reviews = props.reviews ?? 0;
  const flashcards = props.flashcards ?? 0;
  const streak = props.streak ?? 0;
  const url = reviews > 0 ? 'kaeru://review' : 'kaeru://';
  const reviewWord = reviews === 1 ? 'review' : 'reviews';
  const cardLine = flashcards > 0 ? String(flashcards) + (flashcards === 1 ? ' flashcard' : ' flashcards') : '';
  const streakLine = streak > 0 ? String(streak) + '-day streak' : '';
  const idle = flashcards > 0 ? 'No reviews due' : 'All caught up';
  const family = environment.widgetFamily;

  if (family === 'accessoryCircular') {
    return (
      <ZStack modifiers={[widgetURL(url)]}>
        <AccessoryWidgetBackground />
        {reviews > 0 ? (
          <VStack spacing={-2}>
            <Text modifiers={[font({ size: 22, weight: 'bold', design: 'rounded' }), minimumScaleFactor(0.5), lineLimit(1)]}>{String(reviews)}</Text>
            <Text modifiers={[font({ size: 10, weight: 'semibold', design: 'rounded' })]}>復習</Text>
          </VStack>
        ) : (
          <Image systemName="checkmark" size={22} />
        )}
      </ZStack>
    );
  }

  if (family === 'accessoryInline') {
    return (
      <Text modifiers={[widgetURL(url)]}>{reviews > 0 ? String(reviews) + ' ' + reviewWord + ' due' : 'No reviews due'}</Text>
    );
  }

  if (family === 'accessoryRectangular') {
    const second = [cardLine, streakLine].filter((s) => s !== '').join(' · ');
    return (
      <VStack alignment="leading" spacing={1} modifiers={[frame({ maxWidth: 1000, alignment: 'leading' }), widgetURL(url)]}>
        <Text modifiers={[font({ size: 13, weight: 'semibold', design: 'rounded' }), foregroundStyle({ type: 'hierarchical', style: 'secondary' })]}>Kaeru</Text>
        <Text modifiers={[font({ size: 17, weight: 'bold', design: 'rounded' }), lineLimit(1), minimumScaleFactor(0.7)]}>
          {reviews > 0 ? String(reviews) + ' ' + reviewWord + ' due' : idle}
        </Text>
        {second !== '' ? (
          <Text modifiers={[font({ size: 13, weight: 'medium', design: 'rounded' }), lineLimit(1), minimumScaleFactor(0.7)]}>{second}</Text>
        ) : null}
      </VStack>
    );
  }

  // Home Screen (systemSmall): Kaeru's indigo, the count large, flashcards and streak below.
  const dark = environment.colorScheme === 'dark';
  return (
    <VStack
      alignment="leading"
      spacing={2}
      modifiers={[
        frame({ maxWidth: 1000, maxHeight: 1000, alignment: 'topLeading' }),
        containerBackground(dark ? '#1C2031' : '#3D4FA8', 'widget'),
        widgetURL(url),
      ]}
    >
      <Text modifiers={[font({ size: 14, weight: 'bold', design: 'rounded' }), foregroundStyle('#C9D2FF')]}>Kaeru</Text>
      <Spacer />
      {reviews > 0 ? (
        <Text modifiers={[font({ size: 46, weight: 'heavy', design: 'rounded' }), foregroundStyle('#FFFFFF'), lineLimit(1), minimumScaleFactor(0.5)]}>{String(reviews)}</Text>
      ) : (
        <Image systemName="checkmark.circle.fill" size={38} color="#86D891" />
      )}
      <Text modifiers={[font({ size: 15, weight: 'bold', design: 'rounded' }), foregroundStyle('#FFFFFF')]}>{reviews > 0 ? reviewWord + ' due' : idle}</Text>
      {cardLine !== '' ? <Text modifiers={[font({ size: 12, weight: 'medium', design: 'rounded' }), foregroundStyle('#C9D2FF')]}>{cardLine}</Text> : null}
      {streak > 0 ? (
        <HStack spacing={3} modifiers={[padding({ top: 2 })]}>
          <Image systemName="flame.fill" size={12} color={props.goalMetToday ? '#F59A55' : '#C9D2FF'} />
          <Text modifiers={[font({ size: 12, weight: 'semibold', design: 'rounded' }), foregroundStyle(props.goalMetToday ? '#F8B07A' : '#C9D2FF')]}>{streakLine}</Text>
        </HStack>
      ) : null}
    </VStack>
  );
};

export const reviewsWidget = createWidget<ReviewsWidgetProps>('ReviewsDue', ReviewsDue);
