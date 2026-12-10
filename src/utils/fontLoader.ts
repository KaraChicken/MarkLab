import { deleteStoredAsset, putStoredAsset } from './storage';
import { CustomFontRecord, TextWatermarkLayer } from './layersEngine';
import { resolveWatermarkFont } from './watermarkEngine';

const loadedFontCacheKeys = new Set<string>();
const restoredCustomFontIds = new Set<string>();

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('無法讀取字型檔案'));
      }
    };
    reader.onerror = () => reject(new Error('無法讀取字型檔案'));
    reader.readAsDataURL(file);
  });
}

export function clearFontLoadingCache(): void {
  loadedFontCacheKeys.clear();
  restoredCustomFontIds.clear();
}

export function hasLoadedFontKey(cacheKey: string): boolean {
  return loadedFontCacheKeys.has(cacheKey);
}

export function markLoadedFontKey(cacheKey: string): void {
  loadedFontCacheKeys.add(cacheKey);
}

export async function registerCustomFontFromFile(file: File): Promise<CustomFontRecord> {
  const lowerName = file.name.toLowerCase();
  if (!lowerName.endsWith('.ttf') && !lowerName.endsWith('.otf')) {
    throw new Error('僅支援 .ttf 或 .otf 字型檔案');
  }
  if (file.size === 0) {
    throw new Error('字型檔案內容為空，請重新選擇');
  }

  const id = `font-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const assetId = `asset-${id}`;
  const cleanLabel = file.name.replace(/\.(ttf|otf)$/i, '').trim() || '自訂字型';
  const familyName = `ClearMarkCustom_${id}`;
  const dataUrl = await fileToDataUrl(file);

  if (typeof FontFace !== 'undefined' && typeof document !== 'undefined') {
    try {
      const face = new FontFace(familyName, `url(${dataUrl})`);
      await face.load();
      document.fonts.add(face);
      restoredCustomFontIds.add(id);
      await document.fonts.ready;
    } catch (err) {
      throw new Error(
        err instanceof Error && err.message
          ? `字型解析失敗（可能檔案已損毀）：${err.message}`
          : '字型無法解析，請確認檔案未損毀且為有效的 TTF / OTF'
      );
    }
  }

  try {
    putStoredAsset({
      id: assetId,
      kind: 'font',
      name: cleanLabel.slice(0, 24),
      mimeType: lowerName.endsWith('.otf') ? 'font/otf' : 'font/ttf',
      dataUrl,
      byteSize: dataUrl.length,
      createdAt: Date.now(),
    });
  } catch {
    // Non-fatal if LocalStorage quota is temporarily full; caller handles storage warning
  }

  return {
    id,
    assetId,
    name: cleanLabel.slice(0, 24),
    familyName,
    dataUrl,
    status: 'loaded',
  };
}

export async function unregisterCustomFont(font: CustomFontRecord): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts) {
    const cleanTarget = font.familyName.replace(/["']/g, '');
    for (const face of Array.from(document.fonts)) {
      if (face.family.replace(/["']/g, '') === cleanTarget) {
        document.fonts.delete(face);
      }
    }
  }

  restoredCustomFontIds.delete(font.id);
  for (const key of Array.from(loadedFontCacheKeys)) {
    if (key.includes(font.familyName)) {
      loadedFontCacheKeys.delete(key);
    }
  }

  if (font.assetId) {
    deleteStoredAsset(font.assetId);
  }
}

export interface RestoreFontsResult {
  failedErrors: Record<string, string>;
}

export async function restoreCustomFonts(
  fonts: CustomFontRecord[],
  targetFonts?: FontFaceSet
): Promise<RestoreFontsResult> {
  const failedErrors: Record<string, string> = {};
  const fontSet =
    targetFonts ??
    (typeof document !== 'undefined' ? document.fonts : undefined);
  if (typeof FontFace === 'undefined' || !fontSet) return { failedErrors };

  const loadedFamilies = new Set<string>();
  fontSet.forEach((f) => {
    loadedFamilies.add(f.family.replace(/["']/g, ''));
  });

  const pending = fonts.filter(
    (font) => !loadedFamilies.has(font.familyName)
  );
  if (pending.length === 0) return { failedErrors };

  await Promise.all(
    pending.map(async (font) => {
      if (!font.dataUrl) {
        failedErrors[font.id] = '找不到字型檔案內容，請重新上傳';
        return;
      }
      try {
        const face = new FontFace(font.familyName, `url(${font.dataUrl})`);
        await face.load();
        fontSet.add(face);
        if (!targetFonts) {
          restoredCustomFontIds.add(font.id);
        }
      } catch {
        failedErrors[font.id] = '字型載入失敗，檔案可能已損毀或不相容';
      }
    })
  );

  try {
    await fontSet.ready;
  } catch {
    // Ignore
  }

  return { failedErrors };
}

export function resolveLayerFontString(
  layer: Pick<TextWatermarkLayer, 'fontStyle' | 'fontWeight' | 'customFontId'>,
  fontSize: number,
  customFonts: CustomFontRecord[] = []
): { fontFamily: string; fontWeight: string; fontString: string } {
  if (layer.fontStyle === 'custom' && layer.customFontId) {
    const customFont = customFonts.find((f) => f.id === layer.customFontId);
    if (customFont && customFont.status !== 'error') {
      const fontFamily = `"${customFont.familyName}", "Plus Jakarta Sans", "Noto Sans TC", sans-serif`;
      const fontWeight = layer.fontWeight || '500';
      return {
        fontFamily,
        fontWeight,
        fontString: `${fontWeight} ${fontSize}px ${fontFamily}`,
      };
    }
  }

  const fallbackStyle = layer.fontStyle === 'custom' ? 'default' : layer.fontStyle;
  return resolveWatermarkFont(
    { fontStyle: fallbackStyle, fontWeight: layer.fontWeight },
    fontSize
  );
}
