export type ExportFormat = 'png' | 'webp' | 'jpg';
export type WatermarkMode = 'single' | 'tiled';
export type CanvasPreset = 'auto' | 'square' | 'landscape' | 'portrait';
export type FontStyleKey = 'sans' | 'serif' | 'mono';
export type PreviewBackdrop = 'checkerboard' | 'light' | 'dark' | 'photo';

export interface WatermarkConfig {
  text: string;
  opacity: number; // 0.05 to 1.0
  fontSize: number; // 12 to 200 px
  angle: number; // -90 to 90 degrees
  color: string; // hex color
  mode: WatermarkMode;
  spacing: number; // 40 to 320 px gap between tiled marks
  canvasPreset: CanvasPreset;
  fontStyle: FontStyleKey;
  fontWeight: '400' | '600' | '700';
  format: ExportFormat;
}

export const DEFAULT_WATERMARK_CONFIG: WatermarkConfig = {
  text: '© ClearMark 僅供授權使用',
  opacity: 0.45,
  fontSize: 48,
  angle: -24,
  color: '#0F172A',
  mode: 'single',
  spacing: 110,
  canvasPreset: 'auto',
  fontStyle: 'sans',
  fontWeight: '600',
  format: 'png',
};

export const PRESET_DIMENSIONS: Record<Exclude<CanvasPreset, 'auto'>, { width: number; height: number; label: string }> = {
  square: { width: 1024, height: 1024, label: '1024 × 1024' },
  landscape: { width: 1280, height: 720, label: '1280 × 720' },
  portrait: { width: 720, height: 1280, label: '720 × 1280' },
};

export const FONT_FAMILY_MAP: Record<FontStyleKey, string> = {
  sans: '"Plus Jakarta Sans", "Noto Sans TC", sans-serif',
  serif: '"Noto Serif TC", Georgia, serif',
  mono: '"JetBrains Mono", "Noto Sans TC", monospace',
};

export const COLOR_SWATCHES = [
  { label: '深墨黑', hex: '#0F172A' },
  { label: '純淨白', hex: '#FFFFFF' },
  { label: '中性灰', hex: '#64748B' },
  { label: '鈷藍', hex: '#2563EB' },
  { label: '印章紅', hex: '#DC2626' },
] as const;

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

  // For 'auto' tight-fit watermark asset:
  // If tiled mode is selected with 'auto', provide a generous 1024x1024 pattern tile canvas.
  if (mode === 'tiled') {
    return { width: 1024, height: 1024 };
  }

  const safeW = Math.max(40, textBox.width);
  const safeH = Math.max(24, textBox.height);
  const rad = (Math.abs(angleDeg) * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));

  const rotatedW = safeW * cos + safeH * sin;
  const rotatedH = safeW * sin + safeH * cos;
  const padding = Math.max(48, Math.round(safeH * 0.65));

  return {
    width: Math.min(2400, Math.max(240, Math.ceil(rotatedW + padding * 2))),
    height: Math.min(2400, Math.max(160, Math.ceil(rotatedH + padding * 2))),
  };
}

export interface TilePoint {
  x: number;
  y: number;
}

/**
 * Generates brick-staggered tile coordinates in rotated coordinate space
 * covering the full diagonal of the canvas so rotated watermarks never clip at corners.
 */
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
    for (let x = -halfDiag; x <= halfDiag; x += stepX) {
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
