export type ExportFormat = 'png' | 'webp' | 'jpg';
export type WatermarkMode = 'single' | 'tiled';
export type CanvasPreset = 'auto' | 'square' | 'landscape' | 'portrait';
export type FontStyleKey = 'default' | 'bold' | 'handwriting' | 'serif' | 'mono';
export type PreviewBackdrop = 'checkerboard' | 'light' | 'dark' | 'photo';

export type WatermarkPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'middle-left'
  | 'center'
  | 'middle-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

export interface WatermarkConfig {
  text: string;
  opacity: number; // 0.05 to 1.0
  fontSize: number; // 12 to 200 px
  angle: number; // -90 to 90 degrees
  color: string; // hex color
  mode: WatermarkMode;
  position: WatermarkPosition;
  margin: number; // 0 to 200 px
  spacing: number; // 32 to 320 px gap between tiled marks
  canvasPreset: CanvasPreset;
  fontStyle: FontStyleKey;
  fontWeight: '400' | '500' | '600' | '700' | '800';
  letterSpacing: number; // -2 to 24 px
  strokeWidth: number; // 0 to 8 px
  strokeColor: string; // hex color
  shadowEnabled: boolean;
  format: ExportFormat;
}

export const DEFAULT_WATERMARK_CONFIG: WatermarkConfig = {
  text: '© ClearMark 僅供授權使用',
  opacity: 0.45,
  fontSize: 48,
  angle: -24,
  color: '#0F172A',
  mode: 'single',
  position: 'center',
  margin: 48,
  spacing: 110,
  canvasPreset: 'auto',
  fontStyle: 'default',
  fontWeight: '500',
  letterSpacing: 0,
  strokeWidth: 0,
  strokeColor: '#FFFFFF',
  shadowEnabled: false,
  format: 'png',
};

export const PRESET_DIMENSIONS: Record<Exclude<CanvasPreset, 'auto'>, { width: number; height: number; label: string }> = {
  square: { width: 1024, height: 1024, label: '1024 × 1024' },
  landscape: { width: 1280, height: 720, label: '1280 × 720' },
  portrait: { width: 720, height: 1280, label: '720 × 1280' },
};

export interface FontPresetDefinition {
  value: FontStyleKey;
  label: string;
  family: string;
  weight: '400' | '500' | '600' | '700' | '800';
}

export const FONT_PRESETS: FontPresetDefinition[] = [
  {
    value: 'default',
    label: '預設',
    family: '"Plus Jakarta Sans", "Noto Sans TC", sans-serif',
    weight: '500',
  },
  {
    value: 'bold',
    label: '粗體',
    family: '"Plus Jakarta Sans", "Noto Sans TC", sans-serif',
    weight: '800',
  },
  {
    value: 'handwriting',
    label: '手寫體',
    family: '"Caveat", "Klee One", "BiauKai", "DFKai-SB", cursive',
    weight: '600',
  },
  {
    value: 'serif',
    label: '襯線體',
    family: '"Noto Serif TC", Georgia, serif',
    weight: '600',
  },
  {
    value: 'mono',
    label: '等寬體',
    family: '"JetBrains Mono", "Noto Sans TC", monospace',
    weight: '500',
  },
];

export const FONT_FAMILY_MAP: Record<FontStyleKey, string> = {
  default: FONT_PRESETS[0].family,
  bold: FONT_PRESETS[1].family,
  handwriting: FONT_PRESETS[2].family,
  serif: FONT_PRESETS[3].family,
  mono: FONT_PRESETS[4].family,
};

export function resolveWatermarkFont(
  config: Pick<WatermarkConfig, 'fontStyle' | 'fontWeight'>,
  fontSize: number
): { fontFamily: string; fontWeight: string; fontString: string } {
  const preset = FONT_PRESETS.find((item) => item.value === config.fontStyle) ?? FONT_PRESETS[0];
  const fontFamily = preset.family;
  const fontWeight = preset.value === 'default' ? config.fontWeight || preset.weight : preset.weight;
  return {
    fontFamily,
    fontWeight,
    fontString: `${fontWeight} ${fontSize}px ${fontFamily}`,
  };
}

export const COLOR_SWATCHES = [
  { label: '深墨黑', hex: '#0F172A' },
  { label: '純淨白', hex: '#FFFFFF' },
  { label: '中性灰', hex: '#64748B' },
  { label: '鈷藍', hex: '#2563EB' },
  { label: '印章紅', hex: '#DC2626' },
] as const;

export const POSITION_GRID: { value: WatermarkPosition; label: string }[] = [
  { value: 'top-left', label: '左上' },
  { value: 'top-center', label: '中上' },
  { value: 'top-right', label: '右上' },
  { value: 'middle-left', label: '左中' },
  { value: 'center', label: '置中' },
  { value: 'middle-right', label: '右中' },
  { value: 'bottom-left', label: '左下' },
  { value: 'bottom-center', label: '中下' },
  { value: 'bottom-right', label: '右下' },
];

export function clampOpacity(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_WATERMARK_CONFIG.opacity;
  return Math.min(1, Math.max(0.05, Math.round(value * 100) / 100));
}

export function clampFontSize(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_WATERMARK_CONFIG.fontSize;
  return Math.min(200, Math.max(12, Math.round(value)));
}

export function clampAngle(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_WATERMARK_CONFIG.angle;
  return Math.min(90, Math.max(-90, Math.round(value)));
}

export function clampSpacing(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_WATERMARK_CONFIG.spacing;
  return Math.min(320, Math.max(32, Math.round(value)));
}

export function clampMargin(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_WATERMARK_CONFIG.margin;
  return Math.min(200, Math.max(0, Math.round(value)));
}

export function clampLetterSpacing(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_WATERMARK_CONFIG.letterSpacing;
  return Math.min(24, Math.max(-2, Math.round(value)));
}

export function clampStrokeWidth(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_WATERMARK_CONFIG.strokeWidth;
  return Math.min(8, Math.max(0, Math.round(value * 2) / 2));
}

export function validateWatermarkConfig(config: Pick<WatermarkConfig, 'text'>): {
  valid: boolean;
  error?: string;
} {
  if (!config.text || config.text.trim().length === 0) {
    return { valid: false, error: '請輸入浮水印文字以產生素材' };
  }
  return { valid: true };
}

export function getMimeType(format: ExportFormat): string {
  switch (format) {
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'jpg':
      return 'image/jpeg';
  }
}

export function supportsTransparency(format: ExportFormat): boolean {
  return format === 'png' || format === 'webp';
}

export function computeRotatedBox(
  width: number,
  height: number,
  angleDeg: number
): { width: number; height: number } {
  const rad = (Math.abs(angleDeg) * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  return {
    width: width * cos + height * sin,
    height: width * sin + height * cos,
  };
}

export function resolveCanvasDimensions(
  preset: CanvasPreset,
  textBox: { width: number; height: number },
  angleDeg: number,
  mode: WatermarkMode
): { width: number; height: number } {
  if (preset !== 'auto') {
    return {
      width: PRESET_DIMENSIONS[preset].width,
      height: PRESET_DIMENSIONS[preset].height,
    };
  }

  if (mode === 'tiled') {
    return { width: 1024, height: 1024 };
  }

  const safeW = Math.max(40, textBox.width);
  const safeH = Math.max(24, textBox.height);
  const rotated = computeRotatedBox(safeW, safeH, angleDeg);
  const padding = Math.max(48, Math.round(safeH * 0.65));

  return {
    width: Math.min(2400, Math.max(240, Math.ceil(rotated.width + padding * 2))),
    height: Math.min(2400, Math.max(160, Math.ceil(rotated.height + padding * 2))),
  };
}

export function computeAnchorCenter(
  canvasWidth: number,
  canvasHeight: number,
  rotatedWidth: number,
  rotatedHeight: number,
  position: WatermarkPosition,
  margin: number
): { x: number; y: number } {
  const halfW = rotatedWidth / 2;
  const halfH = rotatedHeight / 2;
  const maxMarginX = Math.max(0, canvasWidth / 2 - halfW);
  const maxMarginY = Math.max(0, canvasHeight / 2 - halfH);
  const safeMarginX = Math.min(margin, maxMarginX);
  const safeMarginY = Math.min(margin, maxMarginY);

  let x = canvasWidth / 2;
  if (position.endsWith('left')) {
    x = halfW + safeMarginX;
  } else if (position.endsWith('right')) {
    x = canvasWidth - halfW - safeMarginX;
  }

  let y = canvasHeight / 2;
  if (position.startsWith('top')) {
    y = halfH + safeMarginY;
  } else if (position.startsWith('bottom')) {
    y = canvasHeight - halfH - safeMarginY;
  }

  return { x: Math.round(x), y: Math.round(y) };
}

export function computeOverlayScaleFactor(imageWidth: number, imageHeight: number): number {
  const maxDim = Math.max(imageWidth, imageHeight);
  if (!Number.isFinite(maxDim) || maxDim <= 0) return 1;
  return Math.min(4, Math.max(0.12, maxDim / 1024));
}

export interface TilePoint {
  x: number;
  y: number;
}

export function computeTiledPositions(
  canvasWidth: number,
  canvasHeight: number,
  markWidth: number,
  markHeight: number,
  spacing: number
): TilePoint[] {
  const stepX = Math.max(48, markWidth + spacing);
  const stepY = Math.max(36, markHeight + spacing * 0.85);
  const diagonal = Math.ceil(Math.hypot(canvasWidth, canvasHeight));
  const halfDiag = diagonal / 2 + Math.max(stepX, stepY);

  const points: TilePoint[] = [];
  let rowIndex = 0;

  for (let y = -halfDiag; y <= halfDiag; y += stepY) {
    const xOffset = rowIndex % 2 === 1 ? stepX / 2 : 0;
    for (let x = -halfDiag; x += stepX, x <= halfDiag; ) {
      points.push({ x: Math.round(x + xOffset), y: Math.round(y) });
    }
    rowIndex += 1;
  }

  return points;
}

export function buildExportFilename(text: string, format: ExportFormat): string {
  const firstLine = text.split('\n')[0]?.trim() || 'watermark';
  const sanitized = firstLine
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 28)
    .replace(/-+$/, '');

  const base = sanitized.length > 0 ? sanitized : 'watermark-asset';
  return `${base}.${format}`;
}

export function buildCompositeFilename(originalName: string, format: ExportFormat): string {
  const withoutExt = originalName.replace(/\.[^/.]+$/, '').trim() || 'photo';
  const sanitized = withoutExt
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 36);
  return `${sanitized || 'photo'}-watermarked.${format}`;
}

export function hexToRgba(hex: string, opacity: number): string {
  const normalized = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) {
    return `rgba(15, 23, 42, ${clampOpacity(opacity)})`;
  }
  const r = parseInt(normalized.slice(0, 2), 16);
  const g = parseInt(normalized.slice(2, 4), 16);
  const b = parseInt(normalized.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${clampOpacity(opacity)})`;
}

export function resolveBackdropTextColor(
  nextBackdrop: PreviewBackdrop,
  currentColor: string,
  hasCustomColor: boolean
): string {
  if (hasCustomColor) return currentColor;
  const upper = currentColor.toUpperCase();
  if (nextBackdrop === 'dark' && upper === '#0F172A') {
    return '#FFFFFF';
  }
  if ((nextBackdrop === 'light' || nextBackdrop === 'checkerboard') && upper === '#FFFFFF') {
    return '#0F172A';
  }
  return currentColor;
}
