import { CustomFontRecord, TextWatermarkLayer } from './layersEngine';
import { resolveWatermarkFont } from './watermarkEngine';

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
    await document.fonts.ready;
  }

  return {
    id,
    name: cleanLabel.slice(0, 24),
    familyName,
    dataUrl,
  };
}

export async function restoreCustomFonts(fonts: CustomFontRecord[]): Promise<void> {
  if (typeof FontFace === 'undefined' || typeof document === 'undefined') return;
  const loadedFamilies = new Set<string>();
  document.fonts.forEach((f) => {
    loadedFamilies.add(f.family.replace(/["']/g, ''));
  });

  await Promise.all(
    fonts.map(async (font) => {
      if (!font.dataUrl || loadedFamilies.has(font.familyName)) return;
      try {
        const face = new FontFace(font.familyName, `url(${font.dataUrl})`);
        await face.load();
        document.fonts.add(face);
      } catch {
        // Ignore broken persisted font entries gracefully
      }
    })
  );

  try {
    await document.fonts.ready;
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
