export const LATEST_URL = 'https://github.com/theoleone10/kaeru/releases/download/grader-latest/latest.json';
export const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;
/** Fallback size shown before a manifest has been fetched (r4-130m fp16-mixed is ~265 MB). */
export const DEFAULT_MODEL_SIZE_MB = 265;
export const EXPECTED_MAX_LEN = 192;
export const EXPECTED_ERROR_TYPE_COUNT = 7;

export interface Thresholds {
  accept: number;
  reject: number;
}

export interface ManifestThresholds {
  global: Thresholds;
  per_level?: Partial<Record<string, Thresholds>>;
}

export interface FileDigest {
  sha256: string;
  bytes: number;
}

export interface PackageEntry extends FileDigest {
  members: Record<string, FileDigest>;
}

export interface LatestInfo {
  version: string;
  baseUrl: string;
  paused: boolean;
  message: string | null;
}

export interface ModelManifest {
  version: string;
  maxLen: number;
  errorTypes: string[];
  temperature: number;
  thresholds: {
    global: Thresholds;
    per_level: Partial<Record<string, Thresholds>>;
  };
  minAppVersion: string;
  contentHash: string | null;
  files: {
    'KaeruGrader.mlpackage': PackageEntry;
    'tokenizer.json': FileDigest;
  };
}

export interface DownloadFileSpec {
  /** Path relative to the version directory, e.g. "KaeruGrader.mlpackage/Manifest.json". */
  relativePath: string;
  /** Remote asset URL. */
  url: string;
  /** Local file:// URI inside the version directory. */
  localUri: string;
  /** Expected lowercase SHA-256 hex digest. */
  sha256: string;
  bytes: number;
}

const SAFE_VERSION = /^[A-Za-z0-9._-]+$/;
const SEMVER_CORE = /^\d+(\.\d+){0,2}$/;
const SHA256_HEX = /^[0-9a-fA-F]{64}$/;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function assertSafeVersion(v: unknown, label: string): string {
  if (typeof v !== 'string' || !SAFE_VERSION.test(v) || v === '.' || v === '..') {
    throw new Error(`${label} must be a valid version identifier`);
  }
  return v;
}

function parseVersionParts(v: string): number[] | null {
  const cleaned = v.trim().replace(/^v/i, '').split(/[-+]/)[0];
  if (!cleaned || !/^\d+(\.\d+)*$/.test(cleaned)) return null;
  return cleaned.split('.').map((s) => Number.parseInt(s, 10));
}

/** Compare dotted numeric versions (e.g. "1.2.0" vs "1.10.0"). Returns -1, 0 or 1. */
export function compareVersions(a: string, b: string): number {
  const pa = parseVersionParts(a);
  const pb = parseVersionParts(b);
  if (!pa || !pb) throw new Error(`Invalid version string: "${!pa ? a : b}"`);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const na = pa[i] ?? 0;
    const nb = pb[i] ?? 0;
    if (na < nb) return -1;
    if (na > nb) return 1;
  }
  return 0;
}

/** Whether `appVersion` meets `minAppVersion` (skips models that require a newer app). */
export function isAppVersionSupported(minAppVersion: string, appVersion: string | null | undefined): boolean {
  if (!appVersion) return false;
  try {
    return compareVersions(appVersion, minAppVersion) >= 0;
  } catch {
    return false;
  }
}

function validateThresholds(raw: unknown, label: string): Thresholds {
  if (!isRecord(raw)) throw new Error(`${label} must be an object`);
  const { accept, reject } = raw;
  if (typeof accept !== 'number' || !Number.isFinite(accept) || accept < 0 || accept > 1) {
    throw new Error(`${label}.accept must be a number in [0, 1]`);
  }
  if (typeof reject !== 'number' || !Number.isFinite(reject) || reject < 0 || reject > 1) {
    throw new Error(`${label}.reject must be a number in [0, 1]`);
  }
  if (reject > accept) throw new Error(`${label}.reject must be <= accept`);
  return { accept, reject };
}

function validateFileDigest(raw: unknown, label: string, allowZeroBytes = false): FileDigest {
  if (!isRecord(raw)) throw new Error(`${label} must be an object`);
  const { sha256, bytes } = raw;
  if (typeof sha256 !== 'string' || !SHA256_HEX.test(sha256)) {
    throw new Error(`${label}.sha256 must be a 64-character hex string`);
  }
  if (typeof bytes !== 'number' || !Number.isInteger(bytes) || (allowZeroBytes ? bytes < 0 : bytes <= 0)) {
    throw new Error(`${label}.bytes must be a positive integer`);
  }
  return { sha256: sha256.toLowerCase(), bytes };
}

function assertSafeRelativePath(rel: string, label: string): void {
  if (!rel || rel.startsWith('/') || rel.endsWith('/') || rel.includes('\\')) {
    throw new Error(`${label}: unsafe relative path "${rel}"`);
  }
  const parts = rel.split('/');
  if (parts.some((seg) => !seg || seg === '.' || seg === '..')) {
    throw new Error(`${label}: unsafe path segment in "${rel}"`);
  }
}

/** Validate untrusted `latest.json` from the network. */
export function validateLatest(raw: unknown): LatestInfo {
  if (!isRecord(raw)) throw new Error('latest.json must be an object');
  const version = assertSafeVersion(raw.version, 'latest.version');
  if (typeof raw.baseUrl !== 'string' || !raw.baseUrl.startsWith('https://')) {
    throw new Error('latest.baseUrl must be an https:// URL');
  }
  const baseUrl = raw.baseUrl.endsWith('/') ? raw.baseUrl : `${raw.baseUrl}/`;
  if (raw.paused !== undefined && typeof raw.paused !== 'boolean') {
    throw new Error('latest.paused must be a boolean');
  }
  if (raw.message !== undefined && raw.message !== null && typeof raw.message !== 'string') {
    throw new Error('latest.message must be a string');
  }
  const trimmed = typeof raw.message === 'string' ? raw.message.trim() : '';
  return {
    version,
    baseUrl,
    paused: raw.paused ?? false,
    message: trimmed.length > 0 ? trimmed : null,
  };
}

/** Validate untrusted `manifest.json` from the network or disk. */
export function validateManifest(raw: unknown): ModelManifest {
  if (!isRecord(raw)) throw new Error('manifest.json must be an object');
  const version = assertSafeVersion(raw.version, 'manifest.version');
  if (typeof raw.maxLen !== 'number' || !Number.isInteger(raw.maxLen) || raw.maxLen !== EXPECTED_MAX_LEN) {
    throw new Error(`manifest.maxLen must be ${EXPECTED_MAX_LEN}`);
  }
  if (
    !Array.isArray(raw.errorTypes) ||
    raw.errorTypes.length !== EXPECTED_ERROR_TYPE_COUNT ||
    !raw.errorTypes.every((t): t is string => typeof t === 'string' && t.length > 0)
  ) {
    throw new Error(`manifest.errorTypes must be an array of ${EXPECTED_ERROR_TYPE_COUNT} non-empty strings`);
  }
  if (typeof raw.temperature !== 'number' || !Number.isFinite(raw.temperature) || raw.temperature <= 0) {
    throw new Error('manifest.temperature must be a positive finite number');
  }
  if (!isRecord(raw.thresholds)) throw new Error('manifest.thresholds must be an object');
  const globalThresholds = validateThresholds(raw.thresholds.global, 'manifest.thresholds.global');
  const perLevel: Partial<Record<string, Thresholds>> = {};
  if (raw.thresholds.per_level !== undefined) {
    if (!isRecord(raw.thresholds.per_level)) throw new Error('manifest.thresholds.per_level must be an object');
    for (const [lvl, val] of Object.entries(raw.thresholds.per_level)) {
      perLevel[lvl] = validateThresholds(val, `manifest.thresholds.per_level.${lvl}`);
    }
  }
  if (typeof raw.minAppVersion !== 'string' || !SEMVER_CORE.test(raw.minAppVersion)) {
    throw new Error('manifest.minAppVersion must be a version string like "1.2.0"');
  }
  if (raw.contentHash !== undefined && raw.contentHash !== null && typeof raw.contentHash !== 'string') {
    throw new Error('manifest.contentHash must be a string or null');
  }
  if (!isRecord(raw.files)) throw new Error('manifest.files must be an object');

  const rawPkg = raw.files['KaeruGrader.mlpackage'];
  const pkgBase = validateFileDigest(rawPkg, 'manifest.files["KaeruGrader.mlpackage"]');
  if (!isRecord(rawPkg) || !isRecord(rawPkg.members)) {
    throw new Error('manifest.files["KaeruGrader.mlpackage"].members must be an object');
  }
  const memberEntries = Object.entries(rawPkg.members);
  if (memberEntries.length === 0) {
    throw new Error('manifest.files["KaeruGrader.mlpackage"].members must not be empty');
  }
  const members: Record<string, FileDigest> = {};
  const seenBasenames = new Set<string>();
  for (const [rel, digest] of memberEntries) {
    assertSafeRelativePath(rel, 'manifest.files["KaeruGrader.mlpackage"].members');
    const base = rel.split('/').pop()!;
    if (seenBasenames.has(base)) {
      throw new Error(`Duplicate mlpackage member basename: "${base}"`);
    }
    seenBasenames.add(base);
    members[rel] = validateFileDigest(digest, `mlpackage member "${rel}"`, true);
  }
  const tokenizer = validateFileDigest(raw.files['tokenizer.json'], 'manifest.files["tokenizer.json"]');

  return {
    version,
    maxLen: raw.maxLen,
    errorTypes: [...raw.errorTypes],
    temperature: raw.temperature,
    thresholds: {
      global: globalThresholds,
      per_level: perLevel,
    },
    minAppVersion: raw.minAppVersion,
    contentHash: typeof raw.contentHash === 'string' && raw.contentHash.length > 0 ? raw.contentHash : null,
    files: {
      'KaeruGrader.mlpackage': { ...pkgBase, members },
      'tokenizer.json': tokenizer,
    },
  };
}

/**
 * Expand a validated manifest into the concrete files to download:
 * each `.mlpackage` member from `${baseUrl}mlpackage.<basename>` into
 * `<versionDir>/KaeruGrader.mlpackage/<memberPath>`, plus `tokenizer.json`.
 */
export function buildDownloadPlan(manifest: ModelManifest, baseUrl: string, versionDirUri: string): DownloadFileSpec[] {
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const dir = versionDirUri.endsWith('/') ? versionDirUri : `${versionDirUri}/`;
  const members = manifest.files['KaeruGrader.mlpackage'].members;
  const plan: DownloadFileSpec[] = Object.keys(members)
    .sort()
    .map((rel) => {
      const digest = members[rel];
      const basename = rel.split('/').pop()!;
      const relativePath = `KaeruGrader.mlpackage/${rel}`;
      return {
        relativePath,
        url: `${base}mlpackage.${basename}`,
        localUri: `${dir}${relativePath}`,
        sha256: digest.sha256,
        bytes: digest.bytes,
      };
    });
  const tok = manifest.files['tokenizer.json'];
  plan.push({
    relativePath: 'tokenizer.json',
    url: `${base}tokenizer.json`,
    localUri: `${dir}tokenizer.json`,
    sha256: tok.sha256,
    bytes: tok.bytes,
  });
  return plan;
}

/** Total bytes across all files in the download plan (mlpackage members + tokenizer.json). */
export function manifestTotalBytes(manifest: ModelManifest): number {
  let total = manifest.files['tokenizer.json'].bytes;
  for (const digest of Object.values(manifest.files['KaeruGrader.mlpackage'].members)) {
    total += digest.bytes;
  }
  return total;
}

/** Whole megabytes for UI copy (e.g. 530). */
export function formatSizeMb(bytes: number): number {
  return Math.max(1, Math.round(bytes / (1024 * 1024)));
}

/** Overall download progress in [0, 1] across finished files + current file bytes written. */
export function overallProgress(completedBytes: number, currentWritten: number, totalBytes: number): number {
  if (totalBytes <= 0) return 0;
  return Math.min(1, Math.max(0, (completedBytes + Math.max(0, currentWritten)) / totalBytes));
}

/** Whether at least 24 hours have passed since `lastCheckedAt`. */
export function isUpdateCheckDue(lastCheckedAt: unknown, now: number): boolean {
  if (typeof lastCheckedAt !== 'number' || !Number.isFinite(lastCheckedAt)) return true;
  return now - lastCheckedAt >= CHECK_INTERVAL_MS;
}

/** Parent directory URI (with trailing slash) for a file URI. */
export function parentDirUri(fileUri: string): string {
  const clean = fileUri.endsWith('/') ? fileUri.slice(0, -1) : fileUri;
  const idx = clean.lastIndexOf('/');
  return idx >= 0 ? clean.slice(0, idx + 1) : '';
}

const MODELS_DIR_SEGMENT = 'grader-models/';

/** Return the portion of `uri` from `grader-models/` onward, or `uri` unchanged if absent. */
export function toRelativeModelPath(uri: string): string {
  const idx = uri.indexOf(MODELS_DIR_SEGMENT);
  return idx >= 0 ? uri.slice(idx) : uri;
}

/** Resolve a stored model path (relative or legacy absolute) against `documentDirectory`. */
export function resolveModelPath(stored: string, documentDirectory: string): string {
  return `${documentDirectory}${toRelativeModelPath(stored)}`;
}
