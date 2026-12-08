import { requireOptionalNativeModule } from 'expo-modules-core';

export interface PredictResult {
  pLogit: number;
  errLogits: number[];
}

interface Native {
  loadModel(path: string): Promise<{ computeUnits: string }>;
  unloadModel(): Promise<void>;
  predict(inputIds: number[], attentionMask: number[]): Promise<PredictResult>;
  sha256File(path: string): Promise<string>;
  excludeFromBackup(path: string): Promise<void>;
}

// null on Android/web/Expo Go: the module is not linked there.
const native = requireOptionalNativeModule<Native>('KaeruGrader');

function need(): Native {
  if (!native) throw new Error('KaeruGrader native module is unavailable on this platform');
  return native;
}

export const isAvailable = (): boolean => native != null;
export const loadModel = (path: string) => need().loadModel(path);
export const unloadModel = () => need().unloadModel();
export const predict = (inputIds: number[], attentionMask: number[]) =>
  need().predict(inputIds, attentionMask);
export const sha256File = (path: string) => need().sha256File(path);
export const excludeFromBackup = (path: string) => need().excludeFromBackup(path);
