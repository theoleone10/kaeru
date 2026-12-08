import { calibrate, sigmoid, thresholdsForLevel, type ManifestThresholds } from '@/sentence/grader';

const TYPES = [
  'connection',
  'meaning',
  'register',
  'particle',
  'lookalike',
  'ungrammatical',
  'unnatural',
] as const;

const logit = (p: number) => Math.log(p / (1 - p));

describe('sigmoid', () => {
  it('maps 0 to 0.5 and stays finite for extreme logits', () => {
    expect(sigmoid(0)).toBeCloseTo(0.5, 10);
    expect(sigmoid(2) + sigmoid(-2)).toBeCloseTo(1, 10);
    expect(sigmoid(1000)).toBeCloseTo(1, 10);
    expect(sigmoid(-1000)).toBeCloseTo(0, 10);
    expect(Number.isFinite(sigmoid(1e9))).toBe(true);
    expect(Number.isFinite(sigmoid(-1e9))).toBe(true);
  });
});

describe('thresholdsForLevel', () => {
  const thresholds: ManifestThresholds = {
    global: { accept: 0.75, reject: 0.25 },
    per_level: {
      N5: { accept: 0.7, reject: 0.2 },
      N1: { accept: 0.85, reject: 0.35 },
    },
  };

  it('uses per-level thresholds when defined and falls back to global otherwise', () => {
    expect(thresholdsForLevel(thresholds, 'N5')).toEqual({ accept: 0.7, reject: 0.2 });
    expect(thresholdsForLevel(thresholds, 'N1')).toEqual({ accept: 0.85, reject: 0.35 });
    expect(thresholdsForLevel(thresholds, 'N3')).toEqual({ accept: 0.75, reject: 0.25 });
    expect(thresholdsForLevel(thresholds, undefined)).toEqual({ accept: 0.75, reject: 0.25 });
    expect(thresholdsForLevel({ global: { accept: 0.8, reject: 0.3 } }, 'N5')).toEqual({ accept: 0.8, reject: 0.3 });
  });
});

describe('calibrate', () => {
  const baseThresholds: ManifestThresholds = {
    global: { accept: 0.8, reject: 0.3 },
    per_level: {
      N1: { accept: 0.9, reject: 0.4 },
    },
  };

  it('splits probabilities into correct, unsure, and incorrect bands', () => {
    const ok = calibrate(logit(0.9), [0, 0, 0, 0, 0, 0, 0], TYPES, 1, baseThresholds);
    expect(ok.verdict).toBe('correct');
    expect(ok.errorType).toBeNull();
    expect(ok.p).toBeCloseTo(0.9, 6);

    const mid = calibrate(logit(0.5), [0, 5, 0, 0, 0, 0, 0], TYPES, 1, baseThresholds);
    expect(mid.verdict).toBe('unsure');
    expect(mid.errorType).toBeNull();
    expect(mid.p).toBeCloseTo(0.5, 6);

    const bad = calibrate(logit(0.1), [0.1, 2.5, -1, 0, 0.2, -3, 1], TYPES, 1, baseThresholds);
    expect(bad.verdict).toBe('incorrect');
    expect(bad.errorType).toBe('meaning');
    expect(bad.p).toBeCloseTo(0.1, 6);
  });

  it('handles exact band boundaries and collapsed accept === reject thresholds', () => {
    const exactThresholds: ManifestThresholds = {
      global: { accept: sigmoid(1.5), reject: sigmoid(-1.5) },
    };
    const exactAccept = calibrate(1.5, [1, 0, 0, 0, 0, 0, 0], TYPES, 1, exactThresholds);
    expect(exactAccept.verdict).toBe('correct');

    const exactReject = calibrate(-1.5, [0, 0, 3, 0, 0, 0, 0], TYPES, 1, exactThresholds);
    expect(exactReject.verdict).toBe('incorrect');
    expect(exactReject.errorType).toBe('register');

    const collapsed: ManifestThresholds = { global: { accept: 0.5, reject: 0.5 } };
    expect(calibrate(0, [1, 0, 0, 0, 0, 0, 0], TYPES, 1, collapsed).verdict).toBe('correct');
    expect(calibrate(-0.001, [0, 0, 0, 2, 0, 0, 0], TYPES, 1, collapsed)).toMatchObject({
      verdict: 'incorrect',
      errorType: 'particle',
    });
  });

  it('applies temperature scaling before comparing to thresholds', () => {
    // Raw logit 2 -> sigmoid(2) ~= 0.881 (correct at T=1), but at T=4 -> sigmoid(0.5) ~= 0.622 (unsure).
    const hot = calibrate(2, [0, 0, 0, 0, 0, 0, 0], TYPES, 4, baseThresholds);
    expect(hot.p).toBeCloseTo(sigmoid(0.5), 10);
    expect(hot.verdict).toBe('unsure');

    // Raw logit -0.5 -> sigmoid(-0.5) ~= 0.378 (unsure at T=1), but at T=0.25 -> sigmoid(-2) ~= 0.119 (incorrect).
    const cold = calibrate(-0.5, [0, 0, 0, 0, 4, 0, 0], TYPES, 0.25, baseThresholds);
    expect(cold.p).toBeCloseTo(sigmoid(-2), 10);
    expect(cold.verdict).toBe('incorrect');
    expect(cold.errorType).toBe('lookalike');
  });

  it('uses per-level thresholds when available and falls back to global', () => {
    // p = 0.85 is correct globally (>= 0.8), but unsure under N1 (< 0.9).
    expect(calibrate(logit(0.85), [0, 0, 0, 0, 0, 0, 0], TYPES, 1, baseThresholds, 'N5').verdict).toBe('correct');
    expect(calibrate(logit(0.85), [0, 0, 0, 0, 0, 0, 0], TYPES, 1, baseThresholds, 'N1').verdict).toBe('unsure');

    // p = 0.35 is unsure globally (> 0.3), but incorrect under N1 (<= 0.4).
    expect(calibrate(logit(0.35), [0, 0, 0, 0, 0, 0, 9], TYPES, 1, baseThresholds, 'N4').verdict).toBe('unsure');
    expect(calibrate(logit(0.35), [0, 0, 0, 0, 0, 0, 9], TYPES, 1, baseThresholds, 'N1')).toMatchObject({
      verdict: 'incorrect',
      errorType: 'unnatural',
    });
  });

  it('picks argmax error type including all-negative logits and falls back when empty', () => {
    expect(calibrate(-5, [-4, -3, -2, -5, -1, -6, -7], TYPES, 1, baseThresholds).errorType).toBe('lookalike');
    expect(calibrate(-5, [5, 5, 1, 0, 0, 0, 0], TYPES, 1, baseThresholds).errorType).toBe('connection');
    expect(calibrate(-5, [], TYPES, 1, baseThresholds).errorType).toBe('ungrammatical');
    expect(calibrate(-5, [0, 10], ['connection'], 1, baseThresholds).errorType).toBe('ungrammatical');
  });

  it('rejects non-positive or non-finite temperature', () => {
    expect(() => calibrate(0, [0], TYPES, 0, baseThresholds)).toThrow();
    expect(() => calibrate(0, [0], TYPES, -1, baseThresholds)).toThrow();
    expect(() => calibrate(0, [0], TYPES, Number.NaN, baseThresholds)).toThrow();
  });
});
