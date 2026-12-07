import { Platform } from 'react-native';
import * as KaeruGrader from '../../modules/kaeru-grader';
import { getPoint } from '../content/loader';
import { getLoadedModel, isModelPaused, type ManifestThresholds, type Thresholds } from './model';
import { normalizeSentence, precheck } from './precheck';
import type { Verdict } from './repo';
import { graderInputText } from './tokenizer';

export type { ManifestThresholds, Thresholds };

export interface GradeResult {
  verdict: Verdict;
  /** A precheck key or a model error type; null when correct or unsure. */
  errorType: string | null;
  modelVersion: string;
  /** The model's calibrated probability that it's correct; absent when the prechecks or the dev grader decided. */
  p?: number;
  /** The sentence as it was graded (normalized). */
  sentence: string;
}

export interface Grader {
  grade(pointId: string, text: string): Promise<GradeResult>;
}

export interface CalibrateResult {
  verdict: Verdict;
  errorType: string | null;
  p: number;
}

export function sigmoid(x: number): number {
  const clamped = Math.max(-60, Math.min(60, x));
  return 1 / (1 + Math.exp(-clamped));
}

export function thresholdsForLevel(thresholds: ManifestThresholds, level?: string): Thresholds {
  if (level && thresholds.per_level && thresholds.per_level[level]) {
    return thresholds.per_level[level]!;
  }
  return thresholds.global;
}

/**
 * Turn the model's logits into a calibrated probability, verdict and error type using
 * temperature scaling and per-level thresholds (falling back to global).
 */
export function calibrate(
  pLogit: number,
  errLogits: readonly number[],
  errorTypes: readonly string[],
  temperature: number,
  thresholds: ManifestThresholds,
  level?: string,
): CalibrateResult {
  if (!(temperature > 0) || !Number.isFinite(temperature)) {
    throw new Error(`Invalid calibration temperature: ${temperature}`);
  }
  const t = thresholdsForLevel(thresholds, level);
  const p = sigmoid(pLogit / temperature);
  if (p >= t.accept) return { verdict: 'correct', errorType: null, p };
  if (p <= t.reject) {
    if (errLogits.length === 0) return { verdict: 'incorrect', errorType: 'ungrammatical', p };
    let best = 0;
    for (let i = 1; i < errLogits.length; i++) if (errLogits[i] > errLogits[best]) best = i;
    return { verdict: 'incorrect', errorType: errorTypes[best] ?? 'ungrammatical', p };
  }
  return { verdict: 'unsure', errorType: null, p };
}

/**
 * Development grader: only the instant checks, so the flow can be built and tried in
 * Expo Go or on Android. Never used in release builds.
 */
export const devGrader: Grader = {
  async grade(pointId, text) {
    const sentence = normalizeSentence(text);
    const problem = precheck(pointId, sentence);
    if (problem) return { verdict: 'incorrect', errorType: problem, modelVersion: 'precheck', sentence };
    return { verdict: 'correct', errorType: null, modelVersion: 'dev', sentence };
  },
};

/** On-device Core ML grader: prechecks first, then SentencePiece tokenize -> Core ML predict -> calibrate. */
export const modelGrader: Grader = {
  async grade(pointId, text) {
    const sentence = normalizeSentence(text);
    const problem = precheck(pointId, sentence);
    if (problem) return { verdict: 'incorrect', errorType: problem, modelVersion: 'precheck', sentence };
    const point = getPoint(pointId);
    if (!point) throw new Error(`Unknown grammar point: ${pointId}`);
    const loaded = getLoadedModel();
    if (!loaded) throw new Error('Sentence checker model is not loaded');
    const input = graderInputText(point.level, point.title, point.meaning, sentence);
    const { inputIds, attentionMask } = loaded.tokenizer.encode(input);
    const { pLogit, errLogits } = await KaeruGrader.predict(inputIds, attentionMask);
    const { verdict, errorType, p } = calibrate(
      pLogit,
      errLogits,
      loaded.manifest.errorTypes,
      loaded.manifest.temperature,
      loaded.manifest.thresholds,
      point.level,
    );
    return { verdict, errorType, modelVersion: loaded.manifest.version, p, sentence };
  },
};

/** Whether the native iOS Core ML grader module is linked in this build. */
export function nativeGraderAvailable(): boolean {
  return Platform.OS === 'ios' && KaeruGrader.isAvailable();
}

/**
 * Whether this build can check sentences at all: the native Core ML module on iOS,
 * or the dev-only precheck grader in development builds (Expo Go / Android).
 */
export function graderAvailable(): boolean {
  return nativeGraderAvailable() || (__DEV__ && Platform.OS !== 'web');
}

export function sentencePracticeOn(settings: { sentencePracticeEnabled: boolean }, paused = isModelPaused()): boolean {
  return graderAvailable() && settings.sentencePracticeEnabled && !paused;
}

export function getGrader(): Grader {
  if (nativeGraderAvailable() && getLoadedModel() !== null) return modelGrader;
  if (__DEV__) return devGrader;
  throw new Error('Sentence checker model is not available');
}
