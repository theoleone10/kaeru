import { AccessoryWidgetBackground, Capsule, Circle, Gauge, HStack, Image, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  background,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  gaugeStyle,
  lineLimit,
  minimumScaleFactor,
  offset,
  opacity,
  padding,
  resizable,
  shapes,
  strokeBorder,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { ReviewsWidgetProps } from './reviewsWidgetData';

/**
 * The "Reviews due" widget, built around Kaeru the frog and the streak, as Apple's widget
 * guidelines and Duolingo's widget suggest: one clear number, a character whose face changes
 * through the day, and a little more for a longer look.
 *
 * - Home Screen, small: today's count (or how the day stands), the streak, and Kaeru, who is
 *   happy in the day, watches the clock from 6 PM, worries from 9 PM if the streak is at risk,
 *   cheers when the day is done and falls asleep after 9.
 * - Home Screen, medium: the same, plus the last seven days.
 * - Lock Screen: a ring of today's progress with the count, a rectangle with the count, a
 *   progress bar and the streak, and an inline line.
 * The colours follow the state: indigo with reviews due, flame orange when the streak is at
 * risk, green when the day is done. Tapping opens the reviews, or Today when none are left.
 *
 * The 'widget' directive turns this function into source that runs inside the widget extension,
 * so it can't use anything from outside itself (no constants, helpers or hooks): only its props,
 * the environment, and @expo/ui's SwiftUI views and modifiers, written with their own names.
 * The app sends new props with `syncReviewsWidget` (useReviewsWidget.ts).
 */
const ReviewsDue = (props: ReviewsWidgetProps, environment: WidgetEnvironment) => {
  'widget';
  const reviews = props.reviews ?? 0;
  const done = props.done ?? 0;
  const streak = props.streak ?? 0;
  const lit = props.goalMetToday === true;
  const state = props.state ?? (reviews > 0 ? 'due' : 'done');
  const mood = props.mood ?? 'happy';
  const week = props.week ?? [];
  const progress = done + reviews > 0 ? done / (done + reviews) : 1;
  const url = reviews > 0 ? 'kaeru://review' : 'kaeru://';
  const family = environment.widgetFamily;

  const reviewWord = reviews === 1 ? 'review' : 'reviews';
  // The small widget gets the short version of each line.
  const short = family === 'systemSmall';
  const headline =
    state === 'risk'
      ? short
        ? 'Streak at risk!'
        : 'Save your streak!'
      : state === 'done'
        ? 'All done!'
        : state === 'clear'
          ? 'No reviews'
          : String(reviews);
  const subline =
    state === 'risk'
      ? reviews > 0
        ? String(reviews) + ' ' + reviewWord + (short ? ' left' : ' before midnight')
        : short
          ? 'Do a lesson'
          : 'Do a lesson before midnight'
      : state === 'done'
        ? mood === 'sleep'
          ? short
            ? 'おやすみ'
            : 'おやすみ, see you tomorrow'
          : short
            ? 'ケロケロ!'
            : 'ケロケロ! Back tomorrow'
        : state === 'clear'
          ? short
            ? 'Learn a new point'
            : 'Learn a new point today'
          : done > 0
            ? String(done) + ' done today'
            : mood === 'think'
              ? 'Still time tonight'
              : 'Ready when you are';

  // Lock Screen: the system draws these in one tint, so they rely on shapes and words, not colour.
  if (family === 'accessoryCircular') {
    if (reviews > 0) {
      return (
        <ZStack modifiers={[widgetURL(url)]}>
          <Gauge value={progress} modifiers={[gaugeStyle('circularCapacity')]} />
          <VStack spacing={-3}>
            <Text modifiers={[font({ size: 20, weight: 'heavy', design: 'rounded' }), minimumScaleFactor(0.5), lineLimit(1)]}>{String(reviews)}</Text>
            <Text modifiers={[font({ size: 9, weight: 'bold', design: 'rounded' })]}>復習</Text>
          </VStack>
        </ZStack>
      );
    }
    return (
      <ZStack modifiers={[widgetURL(url)]}>
        <AccessoryWidgetBackground />
        {streak > 0 ? (
          <VStack spacing={0}>
            <Image systemName="flame.fill" size={16} />
            <Text modifiers={[font({ size: 16, weight: 'heavy', design: 'rounded' }), minimumScaleFactor(0.5), lineLimit(1)]}>{String(streak)}</Text>
          </VStack>
        ) : (
          <Image systemName="checkmark" size={22} />
        )}
      </ZStack>
    );
  }

  if (family === 'accessoryInline') {
    const line =
      state === 'risk'
        ? 'Save your ' + String(streak) + '-day streak'
        : state === 'done'
          ? 'All done' + (streak > 0 ? ' · ' + String(streak) + '-day streak' : '')
          : state === 'clear'
            ? 'No reviews today'
            : String(reviews) + ' ' + reviewWord + ' due';
    return <Text modifiers={[widgetURL(url)]}>{'🐸 ' + line}</Text>;
  }

  if (family === 'accessoryRectangular') {
    const title = state === 'due' ? String(reviews) + ' ' + reviewWord + ' due' : state === 'clear' ? 'No reviews today' : headline;
    return (
      <VStack alignment="leading" spacing={3} modifiers={[frame({ maxWidth: 1000, alignment: 'leading' }), widgetURL(url)]}>
        <Text modifiers={[font({ size: 17, weight: 'heavy', design: 'rounded' }), lineLimit(1), minimumScaleFactor(0.7)]}>{title}</Text>
        <Gauge value={progress} modifiers={[gaugeStyle('linearCapacity')]} />
        <HStack spacing={3}>
          <Image systemName={streak > 0 ? 'flame.fill' : 'flame'} size={11} />
          <Text modifiers={[font({ size: 12, weight: 'semibold', design: 'rounded' }), lineLimit(1), minimumScaleFactor(0.8)]}>
            {streak > 0 ? String(streak) + '-day streak' + (lit ? ' · safe today' : '') : 'Start a streak today'}
          </Text>
        </HStack>
      </VStack>
    );
  }

  // Home Screen. Light and dark colours for each state: [gradient top, gradient bottom, ink].
  const dark = environment.colorScheme === 'dark';
  const palette =
    state === 'risk'
      ? dark
        ? ['#4A2E1A', '#2A1A0F', '#FFB98A']
        : ['#FFF4EA', '#FFD7B8', '#C2541F']
      : state === 'done'
        ? dark
          ? ['#1F4426', '#12281A', '#8EDB94']
          : ['#EEFAEE', '#C6ECCA', '#2E8B3D']
        : dark
          ? ['#283063', '#161A36', '#AFC0FF']
          : ['#F2F4FF', '#D6DDFA', '#3D4FA8'];
  const ink = palette[2];
  const textColor = dark ? '#FFFFFF' : '#1B1F33';
  const muted = dark ? '#C3C8E0' : '#5C6180';
  const flame = '#F08A3C';
  const backdrop = { type: 'linearGradient' as const, colors: [palette[0], palette[1]], startPoint: { x: 0, y: 0 }, endPoint: { x: 1, y: 1 } };
  const medium = family === 'systemMedium';
  const frogSize = medium ? 118 : 74;

  const frog = props.frog ? (
    <Image uiImage={props.frog} modifiers={[resizable(), frame({ width: frogSize, height: frogSize })]} />
  ) : (
    <Text modifiers={[font({ size: frogSize * 0.7 })]}>🐸</Text>
  );

  const streakPill =
    streak > 0 ? (
      <HStack spacing={2} modifiers={[padding({ horizontal: 7, vertical: 3 }), background(dark ? '#00000040' : '#FFFFFFB3', shapes.capsule())]}>
        <Image systemName="flame.fill" size={12} color={lit ? flame : muted} />
        <Text modifiers={[font({ size: 13, weight: 'heavy', design: 'rounded' }), foregroundStyle(lit ? flame : muted), lineLimit(1)]}>{String(streak)}</Text>
      </HStack>
    ) : null;

  const big = state === 'due';
  const title = (
    <VStack alignment="leading" spacing={-4}>
      <Text
        modifiers={[
          font({ size: big ? (medium ? 46 : 44) : medium ? 26 : 21, weight: 'heavy', design: 'rounded' }),
          foregroundStyle(ink),
          lineLimit(2),
          minimumScaleFactor(0.6),
        ]}
      >
        {headline}
      </Text>
      {big ? (
        <Text modifiers={[font({ size: 14, weight: 'bold', design: 'rounded' }), foregroundStyle(textColor), lineLimit(1)]}>{reviewWord + ' due'}</Text>
      ) : null}
    </VStack>
  );

  // Today's progress through the reviews, under the count.
  const bar =
    state === 'due' && done > 0 ? (
      <ZStack alignment="leading" modifiers={[frame({ width: 64, height: 6, alignment: 'leading' })]}>
        <Capsule modifiers={[foregroundStyle(ink), opacity(0.2), frame({ width: 64, height: 6 })]} />
        <Capsule modifiers={[foregroundStyle(ink), frame({ width: Math.max(6, 64 * progress), height: 6 })]} />
      </ZStack>
    ) : null;

  const sub = (
    <Text modifiers={[font({ size: 12, weight: 'semibold', design: 'rounded' }), foregroundStyle(muted), lineLimit(2), minimumScaleFactor(0.8)]}>{subline}</Text>
  );

  if (medium) {
    return (
      <HStack spacing={12} modifiers={[containerBackground(backdrop, 'widget'), widgetURL(url)]}>
        {frog}
        <VStack alignment="leading" spacing={0} modifiers={[frame({ maxWidth: 1000, maxHeight: 1000, alignment: 'topLeading' })]}>
          <HStack alignment="top" spacing={4}>
            {title}
            <Spacer />
            {streakPill}
          </HStack>
          <Spacer />
          {bar}
          {sub}
          <HStack spacing={5} modifiers={[padding({ top: 6 })]}>
            {week.map((day, i) => {
              const today = i === week.length - 1;
              return (
                <VStack key={i} spacing={2}>
                  {day.met ? (
                    <ZStack>
                      <Circle modifiers={[foregroundStyle(flame), frame({ width: 20, height: 20 })]} />
                      <Image systemName="flame.fill" size={10} color="#FFFFFF" />
                    </ZStack>
                  ) : today ? (
                    <Circle modifiers={[foregroundStyle(ink), opacity(0.12), strokeBorder({ content: ink, shape: 'circle', style: { lineWidth: 2, dash: [3, 2.5] } }), frame({ width: 20, height: 20 })]} />
                  ) : (
                    <Circle modifiers={[foregroundStyle(ink), opacity(0.15), frame({ width: 20, height: 20 })]} />
                  )}
                  <Text modifiers={[font({ size: 10, weight: today ? 'heavy' : 'semibold', design: 'rounded' }), foregroundStyle(today ? ink : muted)]}>{day.letter}</Text>
                </VStack>
              );
            })}
          </HStack>
        </VStack>
      </HStack>
    );
  }

  // systemSmall: headline and streak on top, then the subline (or progress) and Kaeru in the corner.
  return (
    <VStack alignment="leading" spacing={0} modifiers={[frame({ maxWidth: 1000, maxHeight: 1000, alignment: 'topLeading' }), containerBackground(backdrop, 'widget'), widgetURL(url)]}>
      <HStack alignment="top" spacing={2}>
        {title}
        <Spacer />
        {streakPill}
      </HStack>
      <Spacer />
      <HStack alignment="bottom" spacing={0}>
        <VStack alignment="leading" spacing={4}>
          {bar}
          {sub}
        </VStack>
        <Spacer />
        <ZStack modifiers={[offset({ x: 8, y: 8 })]}>{frog}</ZStack>
      </HStack>
    </VStack>
  );
};

export const reviewsWidget = createWidget<ReviewsWidgetProps>('ReviewsDue', ReviewsDue);
