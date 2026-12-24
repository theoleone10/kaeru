/**
 * The hour (local time) a new study day starts. Like Anki, the day rolls over at 4 AM rather
 * than midnight, so a late-night session still counts for the evening it started in.
 */
export const DAY_START_HOUR = 4;

/** The local calendar date whose study day contains `ts`: before 4 AM it's still yesterday. */
function studyDate(ts: number): Date {
  const d = new Date(ts);
  if (d.getHours() < DAY_START_HOUR) d.setDate(d.getDate() - 1);
  return d;
}

/** Date key of the study day containing `ts`, e.g. "2026-09-28" (until 4 AM on the 29th). */
export function dayKey(ts: number): string {
  const d = studyDate(ts);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/** 4 AM local time at the start of the study day containing `ts`. */
export function startOfLocalDay(ts: number): number {
  const d = studyDate(ts);
  d.setHours(DAY_START_HOUR, 0, 0, 0);
  return d.getTime();
}

/** 4 AM local time at the start of the next study day (DST-safe). */
export function startOfNextLocalDay(ts: number): number {
  const d = studyDate(ts);
  d.setDate(d.getDate() + 1);
  d.setHours(DAY_START_HOUR, 0, 0, 0);
  return d.getTime();
}

/** Same local clock time on the previous calendar day (DST-safe). */
export function previousDay(ts: number): number {
  const d = new Date(ts);
  d.setDate(d.getDate() - 1);
  return d.getTime();
}
