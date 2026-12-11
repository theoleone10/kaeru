import type { ReviewsWidgetEntry } from './reviewsWidgetData';

/**
 * Widgets are iOS-only (ReviewsWidget.ios.tsx). Elsewhere this stands in for it, so the app
 * never loads the SwiftUI views on Android or the web.
 */
export const reviewsWidget: { updateTimeline(entries: ReviewsWidgetEntry[]): void } | null = null;
