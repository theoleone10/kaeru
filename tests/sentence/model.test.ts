import {
  buildDownloadPlan,
  CHECK_INTERVAL_MS,
  compareVersions,
  formatSizeMb,
  isAppVersionSupported,
  isUpdateCheckDue,
  manifestTotalBytes,
  overallProgress,
  parentDirUri,
  resolveModelPath,
  toRelativeModelPath,
  validateLatest,
  validateManifest,
} from '@/sentence/modelPure';

const HEX = (ch: string) => ch.repeat(64);
const at = (d: number, h = 12, m = 0) => +new Date(2026, 11, d, h, m);

function sampleManifest() {
  return {
    version: 'r2-130m',
    maxLen: 192,
    errorTypes: ['connection', 'meaning', 'register', 'particle', 'lookalike', 'ungrammatical', 'unnatural'],
    temperature: 1.15,
    thresholds: {
      global: { accept: 0.62, reject: 0.45 },
      per_level: {
        N5: { accept: 0.6, reject: 0.4 },
        N1: { accept: 0.7, reject: 0.5 },
      },
    },
    minAppVersion: '1.2.0',
    contentHash: HEX('a'),
    files: {
      'KaeruGrader.mlpackage': {
        sha256: HEX('0'),
        bytes: 554_700_000,
        members: {
          'Manifest.json': { sha256: HEX('1'), bytes: 612 },
          'Data/com.apple.CoreML/model.mlmodel': { sha256: HEX('2'), bytes: 299_388 },
          'Data/com.apple.CoreML/weights/weight.bin': { sha256: HEX('3'), bytes: 554_400_000 },
        },
      },
      'tokenizer.json': {
        sha256: HEX('4'),
        bytes: 3_500_000,
      },
    },
  };
}

describe('compareVersions & isAppVersionSupported', () => {
  it('compares semver strings numerically by segment', () => {
    expect(compareVersions('1.2.0', '1.2.0')).toBe(0);
    expect(compareVersions('1.2', '1.2.0')).toBe(0);
    expect(compareVersions('1.2.0', '1.10.0')).toBe(-1);
    expect(compareVersions('1.10.0', '1.2.0')).toBe(1);
    expect(compareVersions('2.0.0', '1.99.99')).toBe(1);
    expect(compareVersions('v1.2.1-beta.1', '1.2.0')).toBe(1);
  });

  it('rejects malformed version strings', () => {
    expect(() => compareVersions('abc', '1.0.0')).toThrow();
    expect(() => compareVersions('1.0.0', '')).toThrow();
  });

  it('skips models whose minAppVersion is greater than the app version', () => {
    expect(isAppVersionSupported('1.2.0', '1.2.0')).toBe(true);
    expect(isAppVersionSupported('1.2.0', '1.3.0')).toBe(true);
    expect(isAppVersionSupported('1.2.1', '1.2.0')).toBe(false);
    expect(isAppVersionSupported('2.0.0', '1.9.9')).toBe(false);
    expect(isAppVersionSupported('1.2.0', null)).toBe(false);
    expect(isAppVersionSupported('1.2.0', undefined)).toBe(false);
  });
});

describe('validateLatest', () => {
  it('accepts valid latest.json payloads and normalizes trailing slashes', () => {
    expect(
      validateLatest({
        version: 'r2-130m',
        baseUrl: 'https://github.com/theoleone10/kaeru/releases/download/grader-r2-130m',
      }),
    ).toEqual({
      version: 'r2-130m',
      baseUrl: 'https://github.com/theoleone10/kaeru/releases/download/grader-r2-130m/',
      paused: false,
      message: null,
    });

    expect(
      validateLatest({
        version: 'r2-130m',
        baseUrl: 'https://example.com/r2/',
        paused: true,
        message: '  Under maintenance  ',
      }),
    ).toEqual({
      version: 'r2-130m',
      baseUrl: 'https://example.com/r2/',
      paused: true,
      message: 'Under maintenance',
    });
  });

  it('rejects malformed or unsafe latest.json payloads', () => {
    expect(() => validateLatest(null)).toThrow();
    expect(() => validateLatest([])).toThrow();
    expect(() => validateLatest({ version: '../evil', baseUrl: 'https://example.com/' })).toThrow();
    expect(() => validateLatest({ version: '..', baseUrl: 'https://example.com/' })).toThrow();
    expect(() => validateLatest({ version: 'r2', baseUrl: 'http://example.com/' })).toThrow();
    expect(() => validateLatest({ version: 'r2', baseUrl: 'https://example.com/', paused: 'yes' })).toThrow();
    expect(() => validateLatest({ version: 'r2', baseUrl: 'https://example.com/', message: 123 })).toThrow();
  });
});

describe('validateManifest', () => {
  it('accepts a valid manifest and normalizes hex digests to lowercase', () => {
    const raw = sampleManifest();
    raw.files['tokenizer.json'].sha256 = HEX('F');
    const m = validateManifest(raw);
    expect(m.version).toBe('r2-130m');
    expect(m.maxLen).toBe(192);
    expect(m.files['tokenizer.json'].sha256).toBe(HEX('f'));
    expect(m.thresholds.per_level.N1).toEqual({ accept: 0.7, reject: 0.5 });
  });

  it('rejects invalid manifest fields and unsafe member paths', () => {
    expect(() => validateManifest('nope')).toThrow();
    expect(() => validateManifest({ ...sampleManifest(), maxLen: 256 })).toThrow();
    expect(() => validateManifest({ ...sampleManifest(), errorTypes: ['connection'] })).toThrow();
    expect(() => validateManifest({ ...sampleManifest(), temperature: 0 })).toThrow();
    expect(() => validateManifest({ ...sampleManifest(), minAppVersion: 'latest' })).toThrow();

    const badThresh = sampleManifest();
    badThresh.thresholds.global = { accept: 0.4, reject: 0.6 };
    expect(() => validateManifest(badThresh)).toThrow();

    const badHash = sampleManifest();
    badHash.files['tokenizer.json'].sha256 = 'not-a-sha';
    expect(() => validateManifest(badHash)).toThrow();

    const traversal = sampleManifest();
    (traversal.files['KaeruGrader.mlpackage'].members as Record<string, { sha256: string; bytes: number }>)['../escape.bin'] = {
      sha256: HEX('9'),
      bytes: 10,
    };
    expect(() => validateManifest(traversal)).toThrow();

    const dupBasename = sampleManifest();
    (dupBasename.files['KaeruGrader.mlpackage'].members as Record<string, { sha256: string; bytes: number }>)['sub/Manifest.json'] = {
      sha256: HEX('8'),
      bytes: 10,
    };
    expect(() => validateManifest(dupBasename)).toThrow();
  });
});

describe('buildDownloadPlan & manifestTotalBytes', () => {
  it('maps each mlpackage member to mlpackage.<basename> and tokenizer.json to tokenizer.json', () => {
    const m = validateManifest(sampleManifest());
    const base = 'https://github.com/theoleone10/kaeru/releases/download/grader-r2-130m/';
    const plan = buildDownloadPlan(m, base, 'file:///app/grader-models/r2-130m');

    expect(plan).toEqual([
      {
        relativePath: 'KaeruGrader.mlpackage/Data/com.apple.CoreML/model.mlmodel',
        url: `${base}mlpackage.model.mlmodel`,
        localUri: 'file:///app/grader-models/r2-130m/KaeruGrader.mlpackage/Data/com.apple.CoreML/model.mlmodel',
        sha256: HEX('2'),
        bytes: 299_388,
      },
      {
        relativePath: 'KaeruGrader.mlpackage/Data/com.apple.CoreML/weights/weight.bin',
        url: `${base}mlpackage.weight.bin`,
        localUri: 'file:///app/grader-models/r2-130m/KaeruGrader.mlpackage/Data/com.apple.CoreML/weights/weight.bin',
        sha256: HEX('3'),
        bytes: 554_400_000,
      },
      {
        relativePath: 'KaeruGrader.mlpackage/Manifest.json',
        url: `${base}mlpackage.Manifest.json`,
        localUri: 'file:///app/grader-models/r2-130m/KaeruGrader.mlpackage/Manifest.json',
        sha256: HEX('1'),
        bytes: 612,
      },
      {
        relativePath: 'tokenizer.json',
        url: `${base}tokenizer.json`,
        localUri: 'file:///app/grader-models/r2-130m/tokenizer.json',
        sha256: HEX('4'),
        bytes: 3_500_000,
      },
    ]);
  });

  it('computes total bytes, MB rounding, overall progress, and parent dir URIs', () => {
    const m = validateManifest(sampleManifest());
    const total = manifestTotalBytes(m);
    expect(total).toBe(612 + 299_388 + 554_400_000 + 3_500_000);
    expect(formatSizeMb(total)).toBe(532);

    expect(overallProgress(0, 0, total)).toBe(0);
    expect(overallProgress(100, 150, 1000)).toBeCloseTo(0.25, 10);
    expect(overallProgress(900, 200, 1000)).toBe(1);
    expect(overallProgress(0, 50, 0)).toBe(0);

    expect(parentDirUri('file:///app/grader-models/r2-130m/KaeruGrader.mlpackage/Data/com.apple.CoreML/weights/weight.bin')).toBe(
      'file:///app/grader-models/r2-130m/KaeruGrader.mlpackage/Data/com.apple.CoreML/weights/',
    );
  });
});

describe('isUpdateCheckDue', () => {
  it('checks at most once per 24 hours', () => {
    const t0 = at(7, 10, 0);
    expect(isUpdateCheckDue(undefined, t0)).toBe(true);
    expect(isUpdateCheckDue(null, t0)).toBe(true);
    expect(isUpdateCheckDue(t0, t0 + CHECK_INTERVAL_MS - 1)).toBe(false);
    expect(isUpdateCheckDue(t0, t0 + CHECK_INTERVAL_MS)).toBe(true);
    expect(isUpdateCheckDue(at(6, 9, 0), t0)).toBe(true);
  });
});

describe('toRelativeModelPath & resolveModelPath', () => {
  const newDocDir = 'file:///var/mobile/Containers/Data/Application/NEW-UUID/Documents/';
  const rel = 'grader-models/r4-130m/KaeruGrader.mlpackage';
  const legacyAbs = `file:///var/mobile/Containers/Data/Application/OLD-UUID/Documents/${rel}`;

  it('strips a legacy absolute container path and re-resolves under the new container', () => {
    expect(toRelativeModelPath(legacyAbs)).toBe(rel);
    expect(resolveModelPath(legacyAbs, newDocDir)).toBe(`${newDocDir}${rel}`);
  });

  it('keeps an already-relative path and resolves it under documentDirectory', () => {
    expect(toRelativeModelPath(rel)).toBe(rel);
    expect(resolveModelPath(rel, newDocDir)).toBe(`${newDocDir}${rel}`);
  });

  it('leaves a path without grader-models/ unchanged in toRelativeModelPath and resolves it against documentDirectory', () => {
    const other = 'custom/r4-130m/KaeruGrader.mlpackage';
    expect(toRelativeModelPath(other)).toBe(other);
    expect(resolveModelPath(other, newDocDir)).toBe(`${newDocDir}${other}`);
  });
});
