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

  const id = `font-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const cleanLabel = file.name.replace(/\.(ttf|otf)$/i, '').trim() || '自訂字型';
  const familyName = `ClearMarkCustom_${id}`;
  const dataUrl = await fileToDataUrl(file);

  if (typeof FontFace !== 'undefined' && typeof document !== 'undefined') {
    const face = new FontFace(familyName, `url(${dataUrl})`);
    await face.load();
    document.fonts.add(face);
    restoredCustomFontIds.add(id);
    await document.fonts.ready;
  }

  return {
    id,
    name: cleanLabel.slice(0, 24),
    familyName,
    dataUrl,
  };
}

export async function restoreCustomFonts(
  fonts: CustomFontRecord[],
  targetFonts?: FontFaceSet
): Promise<void> {
  const fontSet =
    targetFonts ??
    (typeof document !== 'undefined' ? document.fonts : undefined);
  if (typeof FontFace === 'undefined' || !fontSet) return;

  const loadedFamilies = new Set<string>();
  fontSet.forEach((f) => {
    loadedFamilies.add(f.family.replace(/["']/g, ''));
  });

  const pending = fonts.filter(
    (font) => font.dataUrl && !loadedFamilies.has(font.familyName)
  );
  if (pending.length === 0) return;

  await Promise.all(
    pending.map(async (font) => {
      if (!font.dataUrl) return;
      try {
        const face = new FontFace(font.familyName, `url(${font.dataUrl})`);
        await face.load();
        fontSet.add(face);
        if (!targetFonts) {
          restoredCustomFontIds.add(font.id);
        }
      } catch {
        // Ignore broken persisted font entries gracefully
      }
    })
  );

  try {
    await fontSet.ready;
  } catch {
    // Ignore
  }
}

export function resolveLayerFontString(
  layer: Pick<TextWatermarkLayer, 'fontStyle' | 'fontWeight' | 'customFontId'>,
  fontSize: number,
  customFonts: CustomFontRecord[] = []
): { fontFamily: string; fontWeight: string; fontString: string } {
  if (layer.fontStyle === 'custom' && layer.customFontId) {
    const customFont = customFonts.find((f) => f.id === layer.customFontId);
    if (customFont) {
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
