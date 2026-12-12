import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system/legacy';
import * as Network from 'expo-network';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import * as KaeruGrader from '../../modules/kaeru-grader';
import { getKv, setKv } from '../db/repo';
import { createTokenizer, fromTokenizerJson, type Tokenizer } from './tokenizer';
import {
  buildDownloadPlan,
  DEFAULT_MODEL_SIZE_MB,
  formatSizeMb,
  isAppVersionSupported,
  isUpdateCheckDue,
  LATEST_URL,
  manifestTotalBytes,
  overallProgress,
  parentDirUri,
  resolveModelPath,
  toRelativeModelPath,
  validateLatest,
  validateManifest,
  type LatestInfo,
  type ModelManifest,
} from './modelPure';

export * from './modelPure';

export type ModelStatus = 'idle' | 'not_downloaded' | 'downloading' | 'loading' | 'ready' | 'failed';

export interface ModelState {
  status: ModelStatus;
  /** Download progress in [0, 1] while `status === 'downloading'` or `updating`. */
  progress: number;
  /**
   * A newer version is downloading while an installed one exists. `status` stays the installed
   * model's own (usually `'ready'`), so checking keeps working during the update.
   */
  updating: boolean;
  installedVersion: string | null;
  installedBytes: number | null;
  availableBytes: number | null;
  paused: boolean;
  pausedMessage: string | null;
  downloadError: string | null;
}

export interface LoadedModel {
  manifest: ModelManifest;
  tokenizer: Tokenizer;
}

const META_VERSION = 'grader_model_version';
const META_PATH = 'grader_model_path';
const META_BYTES = 'grader_model_bytes';
const META_LATEST_BYTES = 'grader_latest_bytes';
const META_LAST_CHECK = 'grader_last_check';
const META_PAUSED = 'grader_paused';
const META_PAUSED_MESSAGE = 'grader_paused_message';

let state: ModelState = {
  status: 'idle',
  progress: 0,
  updating: false,
  installedVersion: null,
  installedBytes: null,
  availableBytes: null,
  paused: false,
  pausedMessage: null,
  downloadError: null,
};

let loadedModel: LoadedModel | null = null;
let activeDownload: FileSystem.DownloadResumable | null = null;
let downloadCancelled = false;
/** True while a finished download is loading its new model (ensureModelLoaded waits for it). */
let activatingDownload = false;
let inFlightDownload: Promise<boolean> | null = null;
let inFlightLoad: Promise<LoadedModel | null> | null = null;
let inFlightCheck: Promise<LatestInfo | null> | null = null;

const listeners = new Set<() => void>();

function setState(patch: Partial<ModelState>): void {
  state = { ...state, ...patch };
  for (const l of listeners) l();
}

export function getModelState(): ModelState {
  return state;
}

export function subscribeModelState(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useModelState(): ModelState {
  return useSyncExternalStore(subscribeModelState, getModelState, getModelState);
}

export function isModelPaused(): boolean {
  return state.paused;
}

export function getLoadedModel(): LoadedModel | null {
  return loadedModel;
}

/** Display size in whole MB using the manifest size when known, else the default (~265 MB). */
export function modelSizeDisplayMb(s: Pick<ModelState, 'installedBytes' | 'availableBytes'> = state): number {
  const bytes = s.installedBytes ?? s.availableBytes;
  return bytes && bytes > 0 ? formatSizeMb(bytes) : DEFAULT_MODEL_SIZE_MB;
}

function isNativeIos(): boolean {
  return Platform.OS === 'ios' && KaeruGrader.isAvailable();
}

function getAppVersion(): string | null {
  return Constants.expoConfig?.version ?? null;
}

function getModelsDir(): string {
  if (!FileSystem.documentDirectory) throw new Error('Document directory is unavailable');
  return `${FileSystem.documentDirectory}grader-models/`;
}

function versionDirFor(version: string): string {
  return `${getModelsDir()}${version}/`;
}

function logContentHashIfMismatch(manifest: ModelManifest, expectedContentHash?: string): void {
  if (__DEV__ && expectedContentHash && manifest.contentHash && manifest.contentHash !== expectedContentHash) {
    console.warn(`Grader contentHash mismatch: manifest=${manifest.contentHash}, app=${expectedContentHash}`);
  }
}

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
  return res.json();
}

async function isOnWifi(): Promise<boolean> {
  const net = await Network.getNetworkStateAsync();
  return Boolean(net.isConnected) && net.type === Network.NetworkStateType.WIFI;
}

/** Sentence practice switched off in Settings: nothing may download (spec §8). */
async function practiceSwitchedOff(db: SQLiteDatabase): Promise<boolean> {
  return (await getKv(db, 'settings')).sentencePracticeEnabled === false;
}

/** The status to return to when a download stops: the installed model's own, else not downloaded. */
function statusAfterDownload(failedLoading = false): ModelStatus {
  if (loadedModel) return 'ready';
  if (state.installedVersion) return state.status === 'downloading' ? 'idle' : state.status;
  return failedLoading ? 'failed' : 'not_downloaded';
}

/** No usable model on disk. A running update becomes a plain download. */
function markNotInstalled(): void {
  if (inFlightDownload) {
    if (state.updating) setState({ status: 'downloading', updating: false, installedVersion: null, installedBytes: null });
    return;
  }
  setState({ status: 'not_downloaded', installedVersion: null, installedBytes: null });
}

async function persistPaused(db: SQLiteDatabase, latest: LatestInfo, now: number): Promise<void> {
  await setKv(db, 'meta', META_LAST_CHECK, now);
  await setKv(db, 'meta', META_PAUSED, latest.paused);
  await setKv(db, 'meta', META_PAUSED_MESSAGE, latest.message);
  setState({ paused: latest.paused, pausedMessage: latest.message });
}

/** Hydrate cached model metadata (version, size, paused state) from SQLite meta on startup. */
export async function initModelState(db: SQLiteDatabase): Promise<ModelState> {
  const meta = await getKv(db, 'meta');
  const installedVersion = typeof meta[META_VERSION] === 'string' ? (meta[META_VERSION] as string) : null;
  const installedBytes = typeof meta[META_BYTES] === 'number' && Number.isFinite(meta[META_BYTES]) ? (meta[META_BYTES] as number) : null;
  const availableBytes = typeof meta[META_LATEST_BYTES] === 'number' && Number.isFinite(meta[META_LATEST_BYTES]) ? (meta[META_LATEST_BYTES] as number) : null;
  const paused = meta[META_PAUSED] === true;
  const pausedMessage = typeof meta[META_PAUSED_MESSAGE] === 'string' ? (meta[META_PAUSED_MESSAGE] as string) : null;
  const nextStatus: ModelStatus =
    state.status === 'ready' || state.status === 'downloading' || state.status === 'loading' || state.status === 'failed'
      ? state.status
      : installedVersion
        ? 'idle'
        : 'not_downloaded';
  setState({ status: nextStatus, installedVersion, installedBytes, availableBytes, paused, pausedMessage });
  return state;
}

/**
 * Load an already-downloaded model and its tokenizer from disk into memory.
 * Returns null if no model is installed (status becomes `'not_downloaded'`) or loading fails (`'failed'`).
 */
export async function ensureModelLoaded(db: SQLiteDatabase, opts?: { expectedContentHash?: string }): Promise<LoadedModel | null> {
  if (!isNativeIos()) return null;
  if (loadedModel) return loadedModel;
  // A finished download loads its own model; wait for it instead of loading the old one over it.
  if (inFlightDownload && activatingDownload) {
    await inFlightDownload;
    if (loadedModel) return loadedModel;
  }
  if (inFlightLoad) return inFlightLoad;

  inFlightLoad = (async () => {
    try {
      const meta = await getKv(db, 'meta');
      const version = typeof meta[META_VERSION] === 'string' ? (meta[META_VERSION] as string) : null;
      const storedPath = typeof meta[META_PATH] === 'string' ? (meta[META_PATH] as string) : null;
      if (!version || !storedPath || !FileSystem.documentDirectory) {
        markNotInstalled();
        return null;
      }
      const modelPath = resolveModelPath(storedPath, FileSystem.documentDirectory);

      const dir = parentDirUri(modelPath);
      const manifestUri = `${dir}manifest.json`;
      const tokenizerUri = `${dir}tokenizer.json`;
      const [pkgInfo, manifestInfo, tokInfo] = await Promise.all([
        FileSystem.getInfoAsync(modelPath),
        FileSystem.getInfoAsync(manifestUri),
        FileSystem.getInfoAsync(tokenizerUri),
      ]);
      if (!pkgInfo.exists || !manifestInfo.exists || !tokInfo.exists) {
        await setKv(db, 'meta', META_VERSION, null);
        await setKv(db, 'meta', META_PATH, null);
        await setKv(db, 'meta', META_BYTES, null);
        markNotInstalled();
        return null;
      }

      setState({ status: 'loading', downloadError: null });
      const manifest = validateManifest(JSON.parse(await FileSystem.readAsStringAsync(manifestUri)));
      if (!isAppVersionSupported(manifest.minAppVersion, getAppVersion())) {
        if (__DEV__) console.warn(`Installed grader model requires app >= ${manifest.minAppVersion}`);
        setState({ status: 'failed' });
        return null;
      }
      logContentHashIfMismatch(manifest, opts?.expectedContentHash);

      const tokJson = JSON.parse(await FileSystem.readAsStringAsync(tokenizerUri));
      const tokenizer = createTokenizer({ ...fromTokenizerJson(tokJson), maxLen: manifest.maxLen });
      // KaeruGraderModule.swift accepts file:// URIs directly via URL(string:).
      await KaeruGrader.loadModel(modelPath);

      const bytes = manifestTotalBytes(manifest);
      loadedModel = { manifest, tokenizer };
      setState({ status: 'ready', installedVersion: manifest.version, installedBytes: bytes, ...(state.updating ? {} : { progress: 1 }) });
      return loadedModel;
    } catch (e) {
      if (__DEV__) console.warn('Failed to load sentence grader model:', e);
      loadedModel = null;
      setState({ status: 'failed' });
      return null;
    } finally {
      inFlightLoad = null;
    }
  })();

  return inFlightLoad;
}

/**
 * Download, verify, exclude from backup, load, and activate the model.
 * Cleans up older version directories only after the new model loads successfully.
 */
export async function downloadModel(
  db: SQLiteDatabase,
  preloaded?: { latest: LatestInfo; manifest: ModelManifest },
  opts?: { expectedContentHash?: string },
): Promise<boolean> {
  if (!isNativeIos()) return false;
  if (inFlightDownload) return inFlightDownload;

  downloadCancelled = false;
  inFlightDownload = (async () => {
    let versionDir: string | null = null;
    let targetVersion: string | null = null;
    let loadingPhase = false;
    // Remove a cancelled, corrupt or partial download unless it's the installed version.
    const discardPartial = async () => {
      if (versionDir && targetVersion && targetVersion !== state.installedVersion) {
        await FileSystem.deleteAsync(versionDir, { idempotent: true }).catch(() => undefined);
      }
    };
    const stopped = async () => {
      await discardPartial();
      setState({ status: statusAfterDownload(), updating: false, progress: 0 });
      return false;
    };
    try {
      if (await practiceSwitchedOff(db)) return false;
      // With a model installed this is an update: keep its status so checking still works.
      if (loadedModel || state.installedVersion) setState({ updating: true, progress: 0, downloadError: null });
      else setState({ status: 'downloading', updating: false, progress: 0, downloadError: null });

      const now = Date.now();
      let latest: LatestInfo;
      let manifest: ModelManifest;
      if (preloaded) {
        latest = preloaded.latest;
        manifest = preloaded.manifest;
      } else {
        latest = validateLatest(await fetchJson(LATEST_URL));
        await persistPaused(db, latest, now);
        if (latest.paused) return await stopped();
        manifest = validateManifest(await fetchJson(`${latest.baseUrl}manifest.json`));
      }

      if (manifest.version !== latest.version) {
        throw new Error(`Manifest version (${manifest.version}) does not match latest.json (${latest.version})`);
      }

      const totalBytes = manifestTotalBytes(manifest);
      await setKv(db, 'meta', META_LATEST_BYTES, totalBytes);
      setState({ availableBytes: totalBytes });

      if (!isAppVersionSupported(manifest.minAppVersion, getAppVersion())) {
        setState({
          status: statusAfterDownload(),
          updating: false,
          progress: 0,
          downloadError: `Requires Kaeru ${manifest.minAppVersion} or newer.`,
        });
        return false;
      }
      logContentHashIfMismatch(manifest, opts?.expectedContentHash);

      targetVersion = manifest.version;
      versionDir = versionDirFor(manifest.version);
      const plan = buildDownloadPlan(manifest, latest.baseUrl, versionDir);
      await FileSystem.makeDirectoryAsync(versionDir, { intermediates: true });

      let completedBytes = 0;
      for (const file of plan) {
        if (downloadCancelled || (await practiceSwitchedOff(db))) return await stopped();
        await FileSystem.makeDirectoryAsync(parentDirUri(file.localUri), { intermediates: true });

        // Reuse an already-downloaded file whose size and SHA-256 already match (resumes multi-file downloads).
        const existing = await FileSystem.getInfoAsync(file.localUri);
        if (existing.exists && !existing.isDirectory && existing.size === file.bytes) {
          const existingHash = (await KaeruGrader.sha256File(file.localUri)).toLowerCase();
          if (existingHash === file.sha256) {
            completedBytes += file.bytes;
            setState({ progress: overallProgress(completedBytes, 0, totalBytes) });
            continue;
          }
        }

        // Notify subscribers only when the whole percent changes; per-chunk updates re-render the app.
        let lastPercent = -1;
        const dl = FileSystem.createDownloadResumable(file.url, file.localUri, {}, (p) => {
          const progress = overallProgress(completedBytes, p.totalBytesWritten, totalBytes);
          const percent = Math.floor(progress * 100);
          if (percent === lastPercent) return;
          lastPercent = percent;
          setState({ progress });
        });
        activeDownload = dl;
        const res = await dl.downloadAsync();
        activeDownload = null;
        if (!res || downloadCancelled) return await stopped();
        if (res.status < 200 || res.status >= 300) {
          throw new Error(`Download failed (HTTP ${res.status}) for ${file.relativePath}`);
        }
        completedBytes += file.bytes;
        setState({ progress: overallProgress(completedBytes, 0, totalBytes) });
      }

      // 1. Verify every downloaded file with SHA-256.
      setState(state.updating ? { progress: 1 } : { status: 'loading', progress: 1 });
      for (const file of plan) {
        const digest = (await KaeruGrader.sha256File(file.localUri)).toLowerCase();
        if (digest !== file.sha256) {
          throw new Error(`Checksum mismatch for ${file.relativePath}`);
        }
      }

      // 2. Save manifest.json next to the files.
      await FileSystem.writeAsStringAsync(`${versionDir}manifest.json`, JSON.stringify(manifest));

      // 3. Exclude the version directory from iCloud backups.
      await KaeruGrader.excludeFromBackup(versionDir);

      // 4. Load the tokenizer and Core ML model (no trailing slash on .mlpackage for Swift's deletingPathExtension).
      loadingPhase = true;
      activatingDownload = true;
      if (inFlightLoad) await inFlightLoad;
      const mlpackageUri = `${versionDir}KaeruGrader.mlpackage`;
      const tokJson = JSON.parse(await FileSystem.readAsStringAsync(`${versionDir}tokenizer.json`));
      const tokenizer = createTokenizer({ ...fromTokenizerJson(tokJson), maxLen: manifest.maxLen });
      await KaeruGrader.loadModel(mlpackageUri);

      // 5. Record active model metadata in SQLite.
      await setKv(db, 'meta', META_VERSION, manifest.version);
      await setKv(db, 'meta', META_PATH, toRelativeModelPath(mlpackageUri));
      await setKv(db, 'meta', META_BYTES, totalBytes);

      loadedModel = { manifest, tokenizer };
      setState({
        status: 'ready',
        updating: false,
        progress: 1,
        installedVersion: manifest.version,
        installedBytes: totalBytes,
        availableBytes: totalBytes,
        downloadError: null,
      });

      // 6. Delete older version directories only after the new model loaded cleanly.
      try {
        const entries = await FileSystem.readDirectoryAsync(getModelsDir());
        for (const entry of entries) {
          if (entry !== manifest.version) {
            await FileSystem.deleteAsync(`${getModelsDir()}${entry}`, { idempotent: true }).catch(() => undefined);
          }
        }
      } catch {
        // Best-effort cleanup of old versions.
      }

      return true;
    } catch (e) {
      activeDownload = null;
      if (downloadCancelled) return await stopped();
      await discardPartial();
      const msg = e instanceof Error ? e.message : String(e);
      if (__DEV__) console.warn('Model download failed:', msg);
      setState({
        status: statusAfterDownload(loadingPhase),
        updating: false,
        progress: 0,
        downloadError: msg,
      });
      return false;
    } finally {
      activeDownload = null;
      activatingDownload = false;
      inFlightDownload = null;
    }
  })();

  return inFlightDownload;
}

export async function cancelDownload(): Promise<void> {
  downloadCancelled = true;
  const dl = activeDownload;
  activeDownload = null;
  if (dl) await dl.cancelAsync().catch(() => undefined);
}

/**
 * Check `latest.json` at most once per day while sentence practice is enabled.
 * Updates `grader_paused` / `grader_paused_message` in meta and starts an automatic download
 * when on Wi-Fi with `graderAutoDownload` enabled and a compatible newer version is available.
 */
export async function checkForModelUpdate(
  db: SQLiteDatabase,
  settings: { sentencePracticeEnabled: boolean; graderAutoDownload: boolean },
  opts?: { force?: boolean; now?: number; expectedContentHash?: string },
): Promise<LatestInfo | null> {
  if (!settings.sentencePracticeEnabled || !isNativeIos()) return null;
  if (inFlightCheck) return inFlightCheck;

  inFlightCheck = (async () => {
    try {
      const now = opts?.now ?? Date.now();
      const meta = await getKv(db, 'meta');
      if (!opts?.force && !isUpdateCheckDue(meta[META_LAST_CHECK], now)) {
        return null;
      }

      const latest = validateLatest(await fetchJson(LATEST_URL));
      await persistPaused(db, latest, now);
      if (latest.paused) return latest;

      const manifest = validateManifest(await fetchJson(`${latest.baseUrl}manifest.json`));
      if (manifest.version !== latest.version) return latest;

      const totalBytes = manifestTotalBytes(manifest);
      await setKv(db, 'meta', META_LATEST_BYTES, totalBytes);
      setState({ availableBytes: totalBytes });

      if (!isAppVersionSupported(manifest.minAppVersion, getAppVersion())) {
        return latest;
      }
      logContentHashIfMismatch(manifest, opts?.expectedContentHash);

      const installedVersion = typeof meta[META_VERSION] === 'string' ? (meta[META_VERSION] as string) : null;
      if (installedVersion !== latest.version && settings.graderAutoDownload) {
        if (await isOnWifi()) {
          void downloadModel(db, { latest, manifest }, { expectedContentHash: opts?.expectedContentHash });
        }
      }

      return latest;
    } catch (e) {
      if (__DEV__) console.warn('Grader update check failed:', e);
      return null;
    } finally {
      inFlightCheck = null;
    }
  })();

  return inFlightCheck;
}

/** Unload and delete all downloaded model files from disk and clear model meta keys. */
export async function deleteModel(db: SQLiteDatabase): Promise<void> {
  await cancelDownload();
  if (KaeruGrader.isAvailable()) {
    await KaeruGrader.unloadModel().catch(() => undefined);
  }
  loadedModel = null;
  if (FileSystem.documentDirectory) {
    await FileSystem.deleteAsync(getModelsDir(), { idempotent: true }).catch(() => undefined);
  }
  await setKv(db, 'meta', META_VERSION, null);
  await setKv(db, 'meta', META_PATH, null);
  await setKv(db, 'meta', META_BYTES, null);
  setState({
    status: 'not_downloaded',
    progress: 0,
    updating: false,
    installedVersion: null,
    installedBytes: null,
    downloadError: null,
  });
}
