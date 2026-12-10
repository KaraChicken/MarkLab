import {
  CustomFontRecord,
  DEFAULT_OUTPUT_SETTINGS,
  DEFAULT_SHORTCUTS,
  OutputSettings,
  SavedStylePreset,
  ShortcutActionId,
  ShortcutMap,
  WatermarkLayer,
  sanitizeLayerPatch,
} from './layersEngine';
import { PreviewBackdrop } from './watermarkEngine';

const AUTOSAVE_KEY = 'clearmark_autosave_v2';
const PRESETS_KEY = 'clearmark_presets_v1';
const SHORTCUTS_KEY = 'clearmark_shortcuts_v1';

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

function getSafeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadSavedPresets(): SavedStylePreset[] {
  const storage = getSafeStorage();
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

export function savePresets(presets: SavedStylePreset[]): boolean {
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    storage.setItem(PRESETS_KEY, JSON.stringify(presets));
    return true;
  } catch {
    return false;
  }
}

export function loadAutoSavedWorkspace(): AutoSavedWorkspace | null {
  const storage = getSafeStorage();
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

export function saveAutoSavedWorkspace(data: AutoSavedWorkspace): boolean {
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    storage.setItem(AUTOSAVE_KEY, JSON.stringify(data));
    return true;
  } catch {
    // If large custom font or image blows localStorage quota, retry without inline font binaries
    try {
      const stripped: AutoSavedWorkspace = {
        ...data,
        customFonts: data.customFonts.map((f) => ({ ...f, dataUrl: undefined })),
      };
      storage.setItem(AUTOSAVE_KEY, JSON.stringify(stripped));
      return true;
    } catch {
      return false;
    }
  }
}

export function clearAutoSavedWorkspace(): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.removeItem(AUTOSAVE_KEY);
  } catch {
    // Ignore
  }
}

export function loadShortcuts(): ShortcutMap {
  const storage = getSafeStorage();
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

export function saveShortcuts(shortcuts: ShortcutMap): boolean {
  const storage = getSafeStorage();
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
