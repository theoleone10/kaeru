import { curriculum } from "@/content/loader";
import {
  addReport,
  INVITE_AFTER_LESSONS,
  lessonsFinished,
  MAX_REPORTS,
  sentenceCountsByLevel,
  shouldInvite,
  timeAgo,
  type GraderReport,
} from "@/sentence/beta";

const at = (d: number, h = 12, m = 0) => +new Date(2026, 10, d, h, m);

describe("lessonsFinished", () => {
  it("counts distinct learned_at values and ignores skipped (0) cards", () => {
    expect(lessonsFinished([])).toBe(0);
    expect(lessonsFinished([{ learned_at: 0 }, { learned_at: 0 }])).toBe(0);
    expect(
      lessonsFinished([
        { learned_at: 5 },
        { learned_at: 5 },
        { learned_at: 9 },
        { learned_at: 0 },
      ]),
    ).toBe(2);
  });
});

describe("shouldInvite", () => {
  const base = {
    available: true,
    enabled: false,
    dismissed: false,
    lessons: INVITE_AFTER_LESSONS,
  };
  it("invites from the 3rd lesson on", () => {
    expect(shouldInvite(base)).toBe(true);
    expect(shouldInvite({ ...base, lessons: 10 })).toBe(true);
    expect(shouldInvite({ ...base, lessons: 2 })).toBe(false);
  });
  it("never invites when unavailable, already on, or dismissed", () => {
    expect(shouldInvite({ ...base, available: false })).toBe(false);
    expect(shouldInvite({ ...base, enabled: true })).toBe(false);
    expect(shouldInvite({ ...base, dismissed: true })).toBe(false);
  });
});

describe("addReport", () => {
  const r = (n: number): GraderReport => ({
    pointId: "p",
    sentence: `s${n}`,
    p: null,
    errorType: null,
    modelVersion: "dev",
    at: n,
  });
  it("appends to a list and ignores a malformed stored value", () => {
    expect(addReport(undefined, r(1))).toEqual([r(1)]);
    expect(addReport("junk", r(1))).toEqual([r(1)]);
    expect(addReport([r(1)], r(2))).toEqual([r(1), r(2)]);
  });
  it("keeps the newest MAX_REPORTS", () => {
    const full = Array.from({ length: MAX_REPORTS }, (_, i) => r(i));
    const out = addReport(full, r(999));
    expect(out).toHaveLength(MAX_REPORTS);
    expect(out[0]).toEqual(r(1));
    expect(out[out.length - 1]).toEqual(r(999));
  });
});

describe("sentenceCountsByLevel", () => {
  it("counts learned points per level and how many have a sentence", () => {
    const first = curriculum[0];
    const second = curriculum.find(
      (p) => p.level === first.level && p.id !== first.id,
    )!;
    const other = curriculum.find((p) => p.level !== first.level)!;
    const counts = sentenceCountsByLevel(
      curriculum,
      new Set([first.id, second.id, other.id]),
      new Set([first.id, "not-learned-id"]),
    );
    const row = counts.find((c) => c.level === first.level)!;
    expect(row).toEqual({ level: first.level, learned: 2, done: 1 });
    expect(counts.find((c) => c.level === other.level)!.learned).toBe(1);
    expect(counts.find((c) => c.level === other.level)!.done).toBe(0);
  });
  it("is all zeros when nothing is learned", () => {
    for (const c of sentenceCountsByLevel(curriculum, new Set(), new Set()))
      expect([c.learned, c.done]).toEqual([0, 0]);
  });
});

describe("timeAgo", () => {
  const now = at(20, 15, 0);
  it("handles minutes", () => {
    expect(timeAgo(now - 20_000, now)).toBe("just now");
    expect(timeAgo(now - 60_000, now)).toBe("1 minute ago");
    expect(timeAgo(now - 5 * 60_000, now)).toBe("5 minutes ago");
  });
  it("handles hours on the same calendar day", () => {
    expect(timeAgo(at(20, 14, 0), now)).toBe("1 hour ago");
    expect(timeAgo(at(20, 9, 30), now)).toBe("5 hours ago");
  });
  it("goes by calendar day, not 24-hour blocks", () => {
    expect(timeAgo(at(19, 23, 30), at(20, 0, 10))).toBe("40 minutes ago");
    expect(timeAgo(at(19, 23, 0), at(20, 8, 0))).toBe("yesterday");
    expect(timeAgo(at(19, 8, 0), now)).toBe("yesterday");
    expect(timeAgo(at(16, 20, 0), now)).toBe("4 days ago");
  });
});
