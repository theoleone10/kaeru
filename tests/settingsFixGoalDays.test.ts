import { dayKey } from '@/stats/dates';
import { dailyGoalDays } from '@/stats/goalDays';
import type { TimeGoal } from '@/time/goals';
import type { TimeEntry } from '@/time/model';

// A Wednesday, noon local time.
const NOW = +new Date(2026, 11, 9, 12);
const MIN = 60 * 1000;
const DAY = 24 * 60 * MIN;
const STUDY = 1;
const READING = 2;

const entry = (activity: number, start: number, mins: number): TimeEntry => ({
  id: start,
  activity_id: activity,
  started_at: start,
  ended_at: start + mins * MIN,
  note: '',
  source: 'shortcut',
});
const goal = (over: Partial<TimeGoal>): TimeGoal => ({ id: 'g', activityId: null, period: 'day', minutes: 30, ...over });
const daysAgo = (n: number) => NOW - n * DAY;

describe('dailyGoalDays', () => {
  it('counts a day met by a per-activity daily goal, against that activity only', () => {
    const entries = [entry(READING, daysAgo(1), 20), entry(STUDY, daysAgo(2), 15), entry(READING, daysAgo(2), 10)];
    const goals = [goal({ activityId: null, minutes: 60 }), goal({ id: 'r', activityId: READING, minutes: 15 })];
    expect(dailyGoalDays(entries, goals, NOW)).toEqual([dayKey(daysAgo(1))]);
  });

  it('still counts the all-activities goal from the total', () => {
    const entries = [entry(STUDY, daysAgo(3), 20), entry(READING, daysAgo(3), 15)];
    expect(dailyGoalDays(entries, [goal({ minutes: 30 })], NOW)).toEqual([dayKey(daysAgo(3))]);
  });

  it('checks each day against the goals for that weekday', () => {
    // Weekdays only (Mon-Fri). Sunday the 6th is an off day; Monday the 7th counts.
    const weekdays = goal({ days: [1, 2, 3, 4, 5], minutes: 30 });
    const sunday = +new Date(2026, 11, 6, 10);
    const monday = +new Date(2026, 11, 7, 10);
    const entries = [entry(STUDY, sunday, 45), entry(STUDY, monday, 45)];
    expect(dailyGoalDays(entries, [weekdays], NOW)).toEqual([dayKey(monday)]);
    // A weekend goal for one activity picks up the Sunday.
    const weekend = goal({ id: 'w', activityId: STUDY, days: [0, 6], minutes: 40 });
    expect(dailyGoalDays(entries, [weekdays, weekend], NOW)).toEqual([dayKey(sunday), dayKey(monday)]);
  });

  it('ignores weekly goals and needs some goal', () => {
    const entries = [entry(STUDY, daysAgo(1), 600)];
    expect(dailyGoalDays(entries, [goal({ period: 'week', minutes: 60 })], NOW)).toEqual([]);
    expect(dailyGoalDays(entries, [], NOW)).toEqual([]);
  });

  it('counts a session past midnight for the evening it started in', () => {
    const lateNight = +new Date(2026, 11, 7, 23, 30);
    const entries = [entry(STUDY, lateNight, 60)];
    expect(dailyGoalDays(entries, [goal({ minutes: 60 })], NOW)).toEqual([dayKey(lateNight)]);
  });

  it('splits an entry across 4 AM between the two days', () => {
    const early = +new Date(2026, 11, 7, 3, 30);
    const entries = [entry(STUDY, early, 60)];
    expect(dailyGoalDays(entries, [goal({ minutes: 30 })], NOW)).toEqual([dayKey(early), dayKey(early + 60 * 60 * 1000)]);
    expect(dailyGoalDays(entries, [goal({ minutes: 31 })], NOW)).toEqual([]);
  });
});
