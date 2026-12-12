import type { SQLiteDatabase } from 'expo-sqlite';

// In-memory meta/settings tables and files, so model.ts can run its download flow in Jest.
const mockKv: Record<'settings' | 'meta', Record<string, unknown>> = { settings: {}, meta: {} };
const mockFiles = new Set<string>();
const mockDeleted: string[] = [];
const mockDownloads: { resolve: (r: { status: number } | null) => void }[] = [];

jest.mock('@/db/repo', () => ({
  getKv: async (_db: unknown, table: 'settings' | 'meta') => ({ ...mockKv[table] }),
  setKv: async (_db: unknown, table: 'settings' | 'meta', key: string, value: unknown) => {
    if (value === null || value === undefined) delete mockKv[table][key];
    else mockKv[table][key] = value;
  },
}));

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '9.0.0' } } }));
jest.mock('expo-network', () => ({ getNetworkStateAsync: async () => ({ isConnected: true, type: 'WIFI' }), NetworkStateType: { WIFI: 'WIFI' } }));

jest.mock('@/sentence/tokenizer', () => ({
  createTokenizer: () => ({ encode: () => ({ inputIds: [], attentionMask: [] }) }),
  fromTokenizerJson: () => ({}),
}));

jest.mock('../modules/kaeru-grader', () => ({
  isAvailable: () => true,
  loadModel: async () => ({ computeUnits: 'all' }),
  unloadModel: async () => undefined,
  sha256File: async () => 'f'.repeat(64),
  excludeFromBackup: async () => undefined,
  predict: async () => ({ pLogit: 0, errLogits: [] }),
}));

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///docs/',
  getInfoAsync: async (uri: string) => ({ exists: mockFiles.has(uri), isDirectory: false, size: 1 }),
  readAsStringAsync: async (uri: string) => (uri.endsWith('manifest.json') ? JSON.stringify(mockManifest(uri.split('/').slice(-2)[0])) : '{}'),
  writeAsStringAsync: async () => undefined,
  makeDirectoryAsync: async () => undefined,
  readDirectoryAsync: async () => [],
  deleteAsync: async (uri: string) => {
    mockDeleted.push(uri);
  },
  createDownloadResumable: () => ({
    downloadAsync: () => new Promise((resolve) => mockDownloads.push({ resolve })),
    cancelAsync: async () => {
      mockDownloads.shift()?.resolve(null);
    },
  }),
}));

function mockManifest(version: string) {
  const h = (c: string) => c.repeat(64);
  return {
    version,
    maxLen: 192,
    errorTypes: ['connection', 'meaning', 'register', 'particle', 'lookalike', 'ungrammatical', 'unnatural'],
    temperature: 1,
    thresholds: { global: { accept: 0.6, reject: 0.4 } },
    minAppVersion: '1.0.0',
    files: {
      'KaeruGrader.mlpackage': { sha256: h('0'), bytes: 100, members: { 'Manifest.json': { sha256: h('1'), bytes: 100 } } },
      'tokenizer.json': { sha256: h('2'), bytes: 10 },
    },
  };
}

// eslint-disable-next-line import/first
import * as model from '@/sentence/model';

const db = {} as SQLiteDatabase;
const flush = () => new Promise((r) => setTimeout(r, 0));
const update = () => ({
  latest: { version: 'r2', baseUrl: 'https://example.test/r2/', paused: false, message: null },
  manifest: model.validateManifest(mockManifest('r2')),
});

function installR1() {
  mockKv.meta.grader_model_version = 'r1';
  mockKv.meta.grader_model_path = 'grader-models/r1/KaeruGrader.mlpackage';
  for (const f of ['KaeruGrader.mlpackage', 'manifest.json', 'tokenizer.json']) mockFiles.add(`file:///docs/grader-models/r1/${f}`);
}

beforeEach(async () => {
  await model.deleteModel(db);
  mockKv.settings = {};
  mockKv.meta = {};
  mockFiles.clear();
  mockDeleted.length = 0;
  mockDownloads.length = 0;
});

describe('model update keeps the installed checker usable', () => {
  it('stays ready while a new version downloads, and cancelling returns to ready', async () => {
    installR1();
    await model.initModelState(db);
    expect(await model.ensureModelLoaded(db)).not.toBeNull();

    const done = model.downloadModel(db, update());
    await flush();
    expect(model.getModelState()).toMatchObject({ status: 'ready', updating: true });

    await model.cancelDownload();
    expect(await done).toBe(false);
    expect(model.getModelState()).toMatchObject({ status: 'ready', updating: false, installedVersion: 'r1' });
    // The partial r2 folder is removed; r1 stays.
    expect(mockDeleted).toEqual(['file:///docs/grader-models/r2/']);
  });

  it('loads the installed version while an update downloads', async () => {
    installR1();
    await model.initModelState(db);
    const done = model.downloadModel(db, update());
    await flush();
    const loaded = await model.ensureModelLoaded(db);
    expect(loaded?.manifest.version).toBe('r1');
    expect(model.getModelState()).toMatchObject({ status: 'ready', updating: true });
    await model.cancelDownload();
    await done;
  });
});

describe('download stops and cleans up', () => {
  it('a cancelled first download goes back to not downloaded and removes its files', async () => {
    await model.initModelState(db);
    const done = model.downloadModel(db, update());
    await flush();
    expect(model.getModelState().status).toBe('downloading');
    await model.cancelDownload();
    expect(await done).toBe(false);
    expect(model.getModelState().status).toBe('not_downloaded');
    expect(mockDeleted).toEqual(['file:///docs/grader-models/r2/']);
  });

  it('nothing downloads while sentence practice is off', async () => {
    mockKv.settings.sentencePracticeEnabled = false;
    await model.initModelState(db);
    expect(await model.downloadModel(db, update())).toBe(false);
    expect(mockDownloads).toHaveLength(0);
    expect(model.getModelState().status).toBe('not_downloaded');
  });

  it('stops before the next file once sentence practice is switched off', async () => {
    await model.initModelState(db);
    const done = model.downloadModel(db, update());
    await flush();
    mockKv.settings.sentencePracticeEnabled = false;
    mockDownloads.shift()?.resolve({ status: 200 });
    expect(await done).toBe(false);
    expect(mockDownloads).toHaveLength(0);
    expect(model.getModelState().status).toBe('not_downloaded');
  });
});
