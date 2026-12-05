import {
  CustomFontRecord,
  OutputSettings,
  SavedStylePreset,
  WatermarkLayer,
} from './layersEngine';
import { PreviewBackdrop } from './watermarkEngine';

const AUTOSAVE_KEY = 'clearmark_autosave_v2';
const PRESETS_KEY = 'clearmark_presets_v1';

export interface AutoSavedWorkspace {
  layers: WatermarkLayer[];
  selectedLayerId: string;
  activePresetId: string;
  backdrop: PreviewBackdrop;
  output: OutputSettings;
  customFonts: CustomFontRecord[];
  savedAt: number;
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
