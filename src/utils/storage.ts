import {
  BatchSettings,
  CustomFontRecord,
  DEFAULT_BATCH_SETTINGS,
  DEFAULT_OUTPUT_SETTINGS,
  DEFAULT_SHORTCUTS,
  OutputSettings,
  SavedStylePreset,
  ShortcutActionId,
  ShortcutMap,
  WatermarkLayer,
  sanitizeBatchFilenamePattern,
  sanitizeLayerPatch,
} from './layersEngine';
import { PreviewBackdrop } from './watermarkEngine';

const AUTOSAVE_KEY = 'clearmark_autosave_v2';
const PRESETS_KEY = 'clearmark_presets_v1';
const SHORTCUTS_KEY = 'clearmark_shortcuts_v1';
const BATCH_SETTINGS_KEY = 'clearmark_batch_settings_v1';
const ASSETS_KEY = 'clearmark_assets_v1';
const BACKUPS_KEY = 'clearmark_backups_v1';

const MAX_AUTO_BACKUPS = 5;

export interface StoredBinaryAsset {
  id: string;
  kind: 'image' | 'font';
  name: string;
  mimeType: string;
  dataUrl: string;
  byteSize: number;
  createdAt: number;
}

export interface AutoBackupEntry {
  id: string;
  label: string;
  savedAt: number;
  byteSize: number;
  layerCount: number;
  payload: AutoSavedWorkspace;
}

export interface StorageQuotaStats {
  localStorageBytes: number;
  assetBytes: number;
  backupBytes: number;
  totalAppBytes: number;
  assetCount: number;
  backupCount: number;
}

export interface AutoSavedWorkspace {
  layers: WatermarkLayer[];
  selectedLayerId: string;
  activePresetId: string;
  backdrop: PreviewBackdrop;
  output: OutputSettings;
  customFonts: CustomFontRecord[];
  savedAt: number;
}

export interface WorkspaceBackupPayload {
  app: 'ClearMark';
  version: number;
  exportedAt: number;
  layers: WatermarkLayer[];
  selectedLayerId: string;
  activePresetId: string;
  backdrop: Exclude<PreviewBackdrop, 'photo'>;
  output: OutputSettings;
  customFonts: CustomFontRecord[];
  savedPresets: SavedStylePreset[];
}

function getSafeStorage(storageOverride?: Storage | null): Storage | null {
  if (storageOverride !== undefined) return storageOverride;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function makeAssetId(prefix: 'img' | 'font'): string {
  return `asset-${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function extractMimeFromDataUrl(dataUrl: string): string {
  const match = /^data:([^;,]+)/i.exec(dataUrl);
  return match?.[1] || 'application/octet-stream';
}

function estimateStringBytes(value: unknown): number {
  try {
    const str = typeof value === 'string' ? value : JSON.stringify(value);
    if (typeof Blob !== 'undefined') {
      return new Blob([str]).size;
    }
    return Buffer.byteLength(str, 'utf8');
  } catch {
    return 0;
  }
}

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const name = (err as { name?: string }).name;
  return (
    name === 'QuotaExceededError' ||
    name === 'NS_ERROR_DOM_QUOTA_REACHED'
  );
}

/**
 * Strips heavy Base64 binary payloads from layers/fonts that already have assetId references
 * so the workspace index remains compact while `clearmark_assets_v1` holds shared binary assets.
 */
export function stripHeavyWorkspaceAssets(data: AutoSavedWorkspace): AutoSavedWorkspace {
  return {
    ...data,
    layers: data.layers.map((layer) => {
      if (layer.type === 'image' && layer.imageAssetId) {
        return { ...layer, imageDataUrl: '' };
      }
      return layer;
    }),
    customFonts: data.customFonts.map((font) => ({
      ...font,
      dataUrl: font.assetId ? undefined : font.dataUrl,
    })),
  };
}

function stripHeavyPresetAssets(presets: SavedStylePreset[]): SavedStylePreset[] {
  return presets.map((preset) => ({
    ...preset,
    layers: preset.layers.map((layer) => {
      if (layer.type === 'image' && layer.imageAssetId) {
        return { ...layer, imageDataUrl: '' };
      }
      return layer;
    }),
  }));
}

export function hydrateWorkspaceWithAssetsMap(
  workspace: AutoSavedWorkspace,
  assetsMap: Map<string, StoredBinaryAsset>
): AutoSavedWorkspace {
  return {
    ...workspace,
    layers: workspace.layers.map((layer) => {
      if (layer.type === 'image' && layer.imageAssetId) {
        const asset = assetsMap.get(layer.imageAssetId);
        if (asset?.dataUrl) {
          return { ...layer, imageDataUrl: asset.dataUrl };
        }
      }
      return layer;
    }),
    customFonts: workspace.customFonts.map((font) => {
      if (font.assetId && !font.dataUrl) {
        const asset = assetsMap.get(font.assetId);
        if (asset?.dataUrl) {
          return { ...font, dataUrl: asset.dataUrl };
        }
      }
      return font;
    }),
  };
}

export function getAllStoredAssets(storageOverride?: Storage | null): StoredBinaryAsset[] {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return [];
  try {
    const raw = storage.getItem(ASSETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredBinaryAsset[]) : [];
  } catch {
    return [];
  }
}

export function putStoredAsset(
  asset: StoredBinaryAsset,
  storageOverride?: Storage | null
): void {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return;
  const existing = getAllStoredAssets(storage).filter((item) => item.id !== asset.id);
  existing.push(asset);
  try {
    storage.setItem(ASSETS_KEY, JSON.stringify(existing));
  } catch (err) {
    if (isQuotaError(err)) {
      throw new Error('LocalStorage 儲存空間已滿，無法寫入大型圖片或字型資源');
    }
    throw new Error('無法寫入 LocalStorage 資源');
  }
}

export function deleteStoredAsset(
  id: string,
  storageOverride?: Storage | null
): void {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return;
  try {
    const remaining = getAllStoredAssets(storage).filter((item) => item.id !== id);
    if (remaining.length === 0) {
      storage.removeItem(ASSETS_KEY);
    } else {
      storage.setItem(ASSETS_KEY, JSON.stringify(remaining));
    }
  } catch {
    // Ignore cleanup errors
  }
}

function pruneUnreferencedAssets(
  referencedIds: Set<string>,
  storageOverride?: Storage | null
): void {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return;
  try {
    const current = getAllStoredAssets(storage);
    const filtered = current.filter((asset) => referencedIds.has(asset.id));
    if (filtered.length !== current.length) {
      if (filtered.length === 0) {
        storage.removeItem(ASSETS_KEY);
      } else {
        storage.setItem(ASSETS_KEY, JSON.stringify(filtered));
      }
    }
  } catch {
    // Ignore pruning issues
  }
}

export function loadSavedPresets(storageOverride?: Storage | null): SavedStylePreset[] {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return [];
  try {
    const raw = storage.getItem(PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePresets(
  presets: SavedStylePreset[],
  storageOverride?: Storage | null
): boolean {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return false;
  try {
    const compact = stripHeavyPresetAssets(presets);
    storage.setItem(PRESETS_KEY, JSON.stringify(compact));
    return true;
  } catch {
    return false;
  }
}

export function hydratePresetsFromLocalStorage(
  presets: SavedStylePreset[],
  storageOverride?: Storage | null
): SavedStylePreset[] {
  const assets = getAllStoredAssets(storageOverride);
  if (assets.length === 0) return presets;
  const assetMap = new Map(assets.map((a) => [a.id, a]));
  return presets.map((preset) => ({
    ...preset,
    layers: preset.layers.map((layer) => {
      if (layer.type === 'image' && layer.imageAssetId && !layer.imageDataUrl) {
        const asset = assetMap.get(layer.imageAssetId);
        if (asset?.dataUrl) {
          return { ...layer, imageDataUrl: asset.dataUrl };
        }
      }
      return layer;
    }),
  }));
}

export function loadAutoSavedWorkspace(
  storageOverride?: Storage | null
): AutoSavedWorkspace | null {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return null;
  try {
    const raw = storage.getItem(AUTOSAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AutoSavedWorkspace;
    if (!parsed || !Array.isArray(parsed.layers) || parsed.layers.length === 0) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveAutoSavedWorkspace(
  data: AutoSavedWorkspace,
  storageOverride?: Storage | null
): boolean {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return false;
  const lightweight = stripHeavyWorkspaceAssets(data);
  try {
    storage.setItem(AUTOSAVE_KEY, JSON.stringify(lightweight));
    return true;
  } catch {
    try {
      const minimal: AutoSavedWorkspace = {
        ...lightweight,
        customFonts: lightweight.customFonts.map((f) => ({ ...f, dataUrl: undefined })),
      };
      storage.setItem(AUTOSAVE_KEY, JSON.stringify(minimal));
      return true;
    } catch {
      return false;
    }
  }
}

function collectReferencedAssetIds(
  workspace: AutoSavedWorkspace,
  storageOverride?: Storage | null
): Set<string> {
  const ids = new Set<string>();
  for (const layer of workspace.layers) {
    if (layer.type === 'image' && layer.imageAssetId) {
      ids.add(layer.imageAssetId);
    }
  }
  for (const font of workspace.customFonts) {
    if (font.assetId) {
      ids.add(font.assetId);
    }
  }
  for (const preset of loadSavedPresets(storageOverride)) {
    for (const layer of preset.layers) {
      if (layer.type === 'image' && layer.imageAssetId) {
        ids.add(layer.imageAssetId);
      }
    }
  }
  for (const backup of listAutoBackups(storageOverride)) {
    for (const layer of backup.payload.layers) {
      if (layer.type === 'image' && layer.imageAssetId) {
        ids.add(layer.imageAssetId);
      }
    }
    for (const font of backup.payload.customFonts) {
      if (font.assetId) {
        ids.add(font.assetId);
      }
    }
  }
  return ids;
}

/**
 * Persists lightweight workspace index and shared binary assets strictly into LocalStorage.
 */
export function persistWorkspaceToStorage(
  data: AutoSavedWorkspace,
  storageOverride?: Storage | null
): {
  ok: boolean;
  error?: string;
} {
  try {
    const pendingAssets: StoredBinaryAsset[] = [];

    const normalizedLayers = data.layers.map((layer) => {
      if (layer.type === 'image' && layer.imageDataUrl && !layer.imageAssetId) {
        const assetId = makeAssetId('img');
        pendingAssets.push({
          id: assetId,
          kind: 'image',
          name: layer.imageName,
          mimeType: extractMimeFromDataUrl(layer.imageDataUrl),
          dataUrl: layer.imageDataUrl,
          byteSize: layer.imageDataUrl.length,
          createdAt: Date.now(),
        });
        return { ...layer, imageAssetId: assetId };
      }
      return layer;
    });

    const normalizedFonts = data.customFonts.map((font) => {
      if (font.dataUrl && !font.assetId) {
        const assetId = makeAssetId('font');
        pendingAssets.push({
          id: assetId,
          kind: 'font',
          name: font.name,
          mimeType: extractMimeFromDataUrl(font.dataUrl),
          dataUrl: font.dataUrl,
          byteSize: font.dataUrl.length,
          createdAt: Date.now(),
        });
        return { ...font, assetId };
      }
      return font;
    });

    const normalizedData: AutoSavedWorkspace = {
      ...data,
      layers: normalizedLayers,
      customFonts: normalizedFonts,
    };

    for (const asset of pendingAssets) {
      putStoredAsset(asset, storageOverride);
    }

    const lightweight = stripHeavyWorkspaceAssets(normalizedData);
    const saved = saveAutoSavedWorkspace(lightweight, storageOverride);
    if (!saved) {
      return {
        ok: false,
        error: 'LocalStorage 儲存空間不足，請清除舊備份或精簡圖片後重試',
      };
    }

    pruneUnreferencedAssets(
      collectReferencedAssetIds(normalizedData, storageOverride),
      storageOverride
    );

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : '工作區寫入 LocalStorage 失敗，請重試',
    };
  }
}

export function hydrateWorkspaceFromStorage(storageOverride?: Storage | null): {
  workspace: AutoSavedWorkspace | null;
  error?: string;
} {
  try {
    const localWorkspace = loadAutoSavedWorkspace(storageOverride);
    if (
      !localWorkspace ||
      !Array.isArray(localWorkspace.layers) ||
      localWorkspace.layers.length === 0
    ) {
      return { workspace: null };
    }

    const assets = getAllStoredAssets(storageOverride);
    const assetsMap = new Map(assets.map((a) => [a.id, a]));
    const hydrated = hydrateWorkspaceWithAssetsMap(localWorkspace, assetsMap);

    const needsMigration =
      hydrated.layers.some((l) => l.type === 'image' && l.imageDataUrl && !l.imageAssetId) ||
      hydrated.customFonts.some((f) => f.dataUrl && !f.assetId);

    if (needsMigration) {
      persistWorkspaceToStorage(hydrated, storageOverride);
    }

    return { workspace: hydrated };
  } catch (err) {
    return {
      workspace: loadAutoSavedWorkspace(storageOverride),
      error: err instanceof Error ? err.message : '讀取 LocalStorage 時發生異常',
    };
  }
}

export function listAutoBackups(storageOverride?: Storage | null): AutoBackupEntry[] {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return [];
  try {
    const raw = storage.getItem(BACKUPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as AutoBackupEntry[]).sort((a, b) => b.savedAt - a.savedAt);
  } catch {
    return [];
  }
}

export function createWorkspaceAutoBackup(
  data: AutoSavedWorkspace,
  label?: string,
  storageOverride?: Storage | null
): AutoBackupEntry | null {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return null;

  const compact = stripHeavyWorkspaceAssets(data);
  const now = Date.now();
  const entry: AutoBackupEntry = {
    id: `bak-${now.toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    label:
      label ??
      `自動備份 (${new Date(now).toLocaleTimeString('zh-Hant', { hour12: false })})`,
    savedAt: now,
    byteSize: estimateStringBytes(compact),
    layerCount: compact.layers.length,
    payload: compact,
  };

  let list = [entry, ...listAutoBackups(storage)].slice(0, MAX_AUTO_BACKUPS);
  while (list.length > 0) {
    try {
      storage.setItem(BACKUPS_KEY, JSON.stringify(list));
      return entry;
    } catch {
      list = list.slice(0, list.length - 1);
    }
  }
  return null;
}

export function restoreAutoBackupEntry(
  entry: AutoBackupEntry,
  storageOverride?: Storage | null
): AutoSavedWorkspace {
  const assets = getAllStoredAssets(storageOverride);
  const assetsMap = new Map(assets.map((a) => [a.id, a]));
  return hydrateWorkspaceWithAssetsMap(entry.payload, assetsMap);
}

export function clearAutoSavedWorkspace(storageOverride?: Storage | null): void {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return;
  try {
    storage.removeItem(AUTOSAVE_KEY);
  } catch {
    // Ignore
  }
}

export function clearAllLocalStorage(storageOverride?: Storage | null): void {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key && key.startsWith('clearmark_')) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      storage.removeItem(key);
    }
  } catch {
    // Ignore
  }
}

export function measureStorageQuotaUsage(
  storageOverride?: Storage | null
): StorageQuotaStats {
  const storage = getSafeStorage(storageOverride);
  let totalAppBytes = 0;
  let assetBytes = 0;
  let backupBytes = 0;
  let localStorageBytes = 0;

  if (storage) {
    try {
      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i);
        if (!key || !key.startsWith('clearmark_')) continue;
        const val = storage.getItem(key) ?? '';
        const itemBytes = estimateStringBytes(key + val);
        totalAppBytes += itemBytes;
        if (key === ASSETS_KEY) {
          assetBytes = itemBytes;
        } else if (key === BACKUPS_KEY) {
          backupBytes = itemBytes;
        } else {
          localStorageBytes += itemBytes;
        }
      }
    } catch {
      // Ignore storage inspection issues
    }
  }

  const assets = getAllStoredAssets(storage);
  const backups = listAutoBackups(storage);

  return {
    localStorageBytes,
    assetBytes,
    backupBytes,
    totalAppBytes,
    assetCount: assets.length,
    backupCount: backups.length,
  };
}

export function loadBatchSettings(storageOverride?: Storage | null): BatchSettings {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return { ...DEFAULT_BATCH_SETTINGS };
  try {
    const raw = storage.getItem(BATCH_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_BATCH_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<BatchSettings>;
    const concurrency =
      parsed.concurrency === 1 ||
      parsed.concurrency === 2 ||
      parsed.concurrency === 3 ||
      parsed.concurrency === 4
        ? parsed.concurrency
        : DEFAULT_BATCH_SETTINGS.concurrency;
    const filenamePattern =
      typeof parsed.filenamePattern === 'string' && parsed.filenamePattern.trim()
        ? sanitizeBatchFilenamePattern(parsed.filenamePattern)
        : DEFAULT_BATCH_SETTINGS.filenamePattern;
    const zipChunkSize =
      typeof parsed.zipChunkSize === 'number' &&
      Number.isFinite(parsed.zipChunkSize) &&
      parsed.zipChunkSize >= 0
        ? Math.round(parsed.zipChunkSize)
        : DEFAULT_BATCH_SETTINGS.zipChunkSize;

    return {
      concurrency,
      filenamePattern,
      zipChunkSize,
    };
  } catch {
    return { ...DEFAULT_BATCH_SETTINGS };
  }
}

export function saveBatchSettings(
  settings: BatchSettings,
  storageOverride?: Storage | null
): boolean {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return false;
  try {
    storage.setItem(BATCH_SETTINGS_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

export function loadShortcuts(storageOverride?: Storage | null): ShortcutMap {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return { ...DEFAULT_SHORTCUTS };
  try {
    const raw = storage.getItem(SHORTCUTS_KEY);
    if (!raw) return { ...DEFAULT_SHORTCUTS };
    const parsed = JSON.parse(raw) as Partial<ShortcutMap>;
    const merged: ShortcutMap = { ...DEFAULT_SHORTCUTS };
    for (const action of Object.keys(DEFAULT_SHORTCUTS) as ShortcutActionId[]) {
      const candidate = parsed?.[action];
      if (candidate && typeof candidate.key === 'string' && candidate.key.length > 0) {
        merged[action] = {
          key: candidate.key,
          ...(candidate.mod ? { mod: true } : {}),
          ...(candidate.shift ? { shift: true } : {}),
          ...(candidate.alt ? { alt: true } : {}),
        };
      }
    }
    return merged;
  } catch {
    return { ...DEFAULT_SHORTCUTS };
  }
}

export function saveShortcuts(
  shortcuts: ShortcutMap,
  storageOverride?: Storage | null
): boolean {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return false;
  try {
    storage.setItem(SHORTCUTS_KEY, JSON.stringify(shortcuts));
    return true;
  } catch {
    return false;
  }
}

export function serializeWorkspaceBackup(params: {
  layers: WatermarkLayer[];
  selectedLayerId: string;
  activePresetId: string;
  backdrop: PreviewBackdrop;
  output: OutputSettings;
  customFonts: CustomFontRecord[];
  savedPresets: SavedStylePreset[];
}): string {
  const payload: WorkspaceBackupPayload = {
    app: 'ClearMark',
    version: 1,
    exportedAt: Date.now(),
    layers: params.layers,
    selectedLayerId: params.selectedLayerId,
    activePresetId: params.activePresetId,
    backdrop: params.backdrop === 'photo' ? 'checkerboard' : params.backdrop,
    output: params.output,
    customFonts: params.customFonts,
    savedPresets: params.savedPresets,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseWorkspaceBackup(rawJson: string): WorkspaceBackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('JSON 格式無效，請確認檔案未損毀');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('專案備份內容格式錯誤');
  }

  const record = parsed as Record<string, unknown>;
  if (!Array.isArray(record.layers) || record.layers.length === 0) {
    throw new Error('專案檔缺少有效的浮水印圖層資料');
  }

  const sanitizedLayers: WatermarkLayer[] = [];
  for (const item of record.layers) {
    if (!item || typeof item !== 'object') continue;
    const rawLayer = item as Record<string, unknown>;
    if (
      rawLayer.type !== 'text' &&
      rawLayer.type !== 'image' &&
      rawLayer.type !== 'qrcode'
    ) {
      continue;
    }
    if (typeof rawLayer.id !== 'string' || !rawLayer.id) continue;
    sanitizedLayers.push(sanitizeLayerPatch(rawLayer as unknown as WatermarkLayer, {}));
  }

  if (sanitizedLayers.length === 0) {
    throw new Error('找不到可匯入的文字、Logo 或 QR Code 圖層');
  }

  const rawSelected = typeof record.selectedLayerId === 'string' ? record.selectedLayerId : '';
  const selectedLayerId = sanitizedLayers.some((l) => l.id === rawSelected)
    ? rawSelected
    : sanitizedLayers[0].id;

  const rawBackdrop = record.backdrop;
  const backdrop: Exclude<PreviewBackdrop, 'photo'> =
    rawBackdrop === 'light' || rawBackdrop === 'dark' || rawBackdrop === 'checkerboard'
      ? rawBackdrop
      : 'checkerboard';

  const rawOutput =
    record.output && typeof record.output === 'object'
      ? (record.output as Partial<OutputSettings>)
      : {};

  const output: OutputSettings = {
    ...DEFAULT_OUTPUT_SETTINGS,
    ...rawOutput,
  };

  const customFonts: CustomFontRecord[] = Array.isArray(record.customFonts)
    ? (record.customFonts as CustomFontRecord[]).filter(
        (f) => f && typeof f.id === 'string' && typeof f.familyName === 'string'
      )
    : [];

  const savedPresets: SavedStylePreset[] = Array.isArray(record.savedPresets)
    ? (record.savedPresets as SavedStylePreset[]).filter(
        (p) => p && typeof p.id === 'string' && Array.isArray(p.layers)
      )
    : [];

  return {
    app: 'ClearMark',
    version: typeof record.version === 'number' ? record.version : 1,
    exportedAt: typeof record.exportedAt === 'number' ? record.exportedAt : Date.now(),
    layers: sanitizedLayers,
    selectedLayerId,
    activePresetId:
      typeof record.activePresetId === 'string' ? record.activePresetId : 'custom',
    backdrop,
    output,
    customFonts,
    savedPresets,
  };
}
