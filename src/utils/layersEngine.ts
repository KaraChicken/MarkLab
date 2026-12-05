import {
  DEFAULT_WATERMARK_CONFIG,
  ExportFormat,
  FontStyleKey,
  PRESET_DIMENSIONS,
  WatermarkMode,
  WatermarkPosition,
  clampAngle,
  clampFontSize,
  clampOpacity,
} from './watermarkEngine';

export type LayerType = 'text' | 'image' | 'qrcode';
export type OutputCanvasPreset = 'auto' | 'square' | 'landscape' | 'portrait' | 'custom';
export type ComparisonMode = 'composite' | 'side-by-side' | 'slider' | 'original';
export type BatchItemStatus = 'pending' | 'processing' | 'success' | 'error';

export interface BaseWatermarkLayer {
  id: string;
  type: LayerType;
  name: string;
  visible: boolean;
  locked: boolean;
  opacity: number; // 0.05 to 1.0
  angle: number; // -90 to 90 degrees
  mode: WatermarkMode;
  position: WatermarkPosition;
  isFreePosition: boolean;
  xNorm: number; // 0 to 1 normalized canvas X center when isFreePosition is true
  yNorm: number; // 0 to 1 normalized canvas Y center when isFreePosition is true
  margin: number; // 0 to 200 px
  spacing: number; // 32 to 320 px
}

export interface TextWatermarkLayer extends BaseWatermarkLayer {
  type: 'text';
  text: string;
  fontSize: number; // 12 to 200 px
  color: string;
  fontStyle: FontStyleKey | 'custom';
  fontWeight: '400' | '500' | '600' | '700' | '800';
  customFontId?: string;
  letterSpacing: number;
  strokeWidth: number;
  strokeColor: string;
  shadowEnabled: boolean;
}

export interface ImageWatermarkLayer extends BaseWatermarkLayer {
  type: 'image';
  imageDataUrl: string;
  imageName: string;
  naturalWidth: number;
  naturalHeight: number;
  size: number; // 24 to 1200 px width
}

export interface QrWatermarkLayer extends BaseWatermarkLayer {
  type: 'qrcode';
  content: string;
  size: number; // 40 to 800 px
  foregroundColor: string;
  backgroundColor: string; // 'transparent' | '#FFFFFF' | custom hex
  quietZone: number; // 0 to 4 modules
}

export type WatermarkLayer = TextWatermarkLayer | ImageWatermarkLayer | QrWatermarkLayer;

export interface OutputSettings {
  canvasPreset: OutputCanvasPreset;
  customWidth: number;
  customHeight: number;
  lockAspectRatio: boolean;
  format: ExportFormat;
  quality: number; // 0.1 to 1.0
}

export interface CustomFontRecord {
  id: string;
  name: string;
  familyName: string;
  dataUrl?: string;
}

export interface SavedStylePreset {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  layers: WatermarkLayer[];
  output: OutputSettings;
}

export interface LayerHitBox {
  layerId: string;
  centerX: number;
  centerY: number;
  width: number;
  height: number;
  angle: number;
}

export const DEFAULT_OUTPUT_SETTINGS: OutputSettings = {
  canvasPreset: 'auto',
  customWidth: 1024,
  customHeight: 1024,
  lockAspectRatio: true,
  format: 'png',
  quality: 0.92,
};

export function createLayerId(prefix: LayerType): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createDefaultTextLayer(overrides?: Partial<TextWatermarkLayer>): TextWatermarkLayer {
  return {
    id: overrides?.id ?? createLayerId('text'),
    type: 'text',
    name: overrides?.name ?? '文字浮水印',
    visible: true,
    locked: false,
    opacity: DEFAULT_WATERMARK_CONFIG.opacity,
    angle: DEFAULT_WATERMARK_CONFIG.angle,
    mode: DEFAULT_WATERMARK_CONFIG.mode,
    position: DEFAULT_WATERMARK_CONFIG.position,
    isFreePosition: false,
    xNorm: 0.5,
    yNorm: 0.5,
    margin: DEFAULT_WATERMARK_CONFIG.margin,
    spacing: DEFAULT_WATERMARK_CONFIG.spacing,
    text: DEFAULT_WATERMARK_CONFIG.text,
    fontSize: DEFAULT_WATERMARK_CONFIG.fontSize,
    color: DEFAULT_WATERMARK_CONFIG.color,
    fontStyle: DEFAULT_WATERMARK_CONFIG.fontStyle,
    fontWeight: DEFAULT_WATERMARK_CONFIG.fontWeight,
    letterSpacing: DEFAULT_WATERMARK_CONFIG.letterSpacing,
    strokeWidth: DEFAULT_WATERMARK_CONFIG.strokeWidth,
    strokeColor: DEFAULT_WATERMARK_CONFIG.strokeColor,
    shadowEnabled: DEFAULT_WATERMARK_CONFIG.shadowEnabled,
    ...overrides,
  };
}

export function createImageLayer(params: {
  imageDataUrl: string;
  imageName: string;
  naturalWidth: number;
  naturalHeight: number;
  size?: number;
  name?: string;
}): ImageWatermarkLayer {
  return {
    id: createLayerId('image'),
    type: 'image',
    name: params.name ?? (params.imageName.replace(/\.[^/.]+$/, '').slice(0, 18) || '圖片 Logo'),
    visible: true,
    locked: false,
    opacity: 0.85,
    angle: 0,
    mode: 'single',
    position: 'bottom-right',
    isFreePosition: false,
    xNorm: 0.5,
    yNorm: 0.5,
    margin: 40,
    spacing: 120,
    imageDataUrl: params.imageDataUrl,
    imageName: params.imageName,
    naturalWidth: Math.max(1, params.naturalWidth),
    naturalHeight: Math.max(1, params.naturalHeight),
    size: clampLogoSize(params.size ?? 160),
  };
}

export function createQrLayer(overrides?: Partial<QrWatermarkLayer>): QrWatermarkLayer {
  return {
    id: overrides?.id ?? createLayerId('qrcode'),
    type: 'qrcode',
    name: overrides?.name ?? 'QR Code',
    visible: true,
    locked: false,
    opacity: 0.9,
    angle: 0,
    mode: 'single',
    position: 'bottom-right',
    isFreePosition: false,
    xNorm: 0.5,
    yNorm: 0.5,
    margin: 36,
    spacing: 140,
    content: 'https://clearmark.app',
    size: 132,
    foregroundColor: '#0F172A',
    backgroundColor: '#FFFFFF',
    quietZone: 1,
    ...overrides,
  };
}

export function duplicateLayer(layer: WatermarkLayer): WatermarkLayer {
  const copySuffix = ' 副本';
  const offsetX = layer.isFreePosition ? Math.min(0.92, layer.xNorm + 0.04) : 0.54;
  const offsetY = layer.isFreePosition ? Math.min(0.92, layer.yNorm + 0.04) : 0.54;

  return {
    ...layer,
    id: createLayerId(layer.type),
    name: `${layer.name}${copySuffix}`.slice(0, 28),
    locked: false,
    isFreePosition: layer.mode === 'single' ? true : layer.isFreePosition,
    xNorm: offsetX,
    yNorm: offsetY,
  };
}

export function moveLayerInStack(
  layers: WatermarkLayer[],
  layerId: string,
  direction: 'up' | 'down'
): WatermarkLayer[] {
  const index = layers.findIndex((item) => item.id === layerId);
  if (index === -1) return layers;

  const targetIndex = direction === 'up' ? index + 1 : index - 1;
  if (targetIndex < 0 || targetIndex >= layers.length) return layers;

  const next = [...layers];
  const [moved] = next.splice(index, 1);
  next.splice(targetIndex, 0, moved);
  return next;
}

export function clampLogoSize(value: number): number {
  if (!Number.isFinite(value)) return 160;
  return Math.min(1200, Math.max(24, Math.round(value)));
}

export function clampQrSize(value: number): number {
  if (!Number.isFinite(value)) return 132;
  return Math.min(800, Math.max(40, Math.round(value)));
}

export function clampDimension(value: number): number {
  if (!Number.isFinite(value)) return 1024;
  return Math.min(4096, Math.max(64, Math.round(value)));
}

export function clampQuality(value: number): number {
  if (!Number.isFinite(value)) return 0.92;
  return Math.min(1, Math.max(0.1, Math.round(value * 100) / 100));
}

export function computeAspectLockedDimension(
  changedAxis: 'width' | 'height',
  newValue: number,
  prevWidth: number,
  prevHeight: number
): { width: number; height: number } {
  const safePrevW = Math.max(64, prevWidth);
  const safePrevH = Math.max(64, prevHeight);
  const ratio = safePrevW / safePrevH;

  if (changedAxis === 'width') {
    const width = clampDimension(newValue);
    const height = clampDimension(width / ratio);
    return { width, height };
  }

  const height = clampDimension(newValue);
  const width = clampDimension(height * ratio);
  return { width, height };
}

export function snapDragPosition(
  xNorm: number,
  yNorm: number,
  snapThreshold = 0.018
): { xNorm: number; yNorm: number; snappedX: boolean; snappedY: boolean } {
  const clampedX = Math.min(0.98, Math.max(0.02, xNorm));
  const clampedY = Math.min(0.98, Math.max(0.02, yNorm));

  const snappedX = Math.abs(clampedX - 0.5) <= snapThreshold;
  const snappedY = Math.abs(clampedY - 0.5) <= snapThreshold;

  return {
    xNorm: snappedX ? 0.5 : Number(clampedX.toFixed(4)),
    yNorm: snappedY ? 0.5 : Number(clampedY.toFixed(4)),
    snappedX,
    snappedY,
  };
}

export function isLayerContentValid(layer: WatermarkLayer): boolean {
  if (layer.type === 'text') {
    return layer.text.trim().length > 0;
  }
  if (layer.type === 'image') {
    return layer.imageDataUrl.length > 0;
  }
  return layer.content.trim().length > 0;
}

export function validateLayers(layers: WatermarkLayer[]): {
  valid: boolean;
  error?: string;
} {
  const visibleLayers = layers.filter((layer) => layer.visible);
  if (visibleLayers.length === 0) {
    return { valid: false, error: '請至少保留一個顯示中的浮水印圖層' };
  }

  const hasValidVisible = visibleLayers.some(isLayerContentValid);
  if (!hasValidVisible) {
    return { valid: false, error: '請為顯示中的浮水印圖層填入文字、Logo 或 QR 內容' };
  }

  return { valid: true };
}

export function resolveOutputDimensions(
  output: OutputSettings,
  autoFallback: { width: number; height: number }
): { width: number; height: number } {
  if (output.canvasPreset === 'auto') {
    return autoFallback;
  }
  if (output.canvasPreset === 'custom') {
    return {
      width: clampDimension(output.customWidth),
      height: clampDimension(output.customHeight),
    };
  }
  return {
    width: PRESET_DIMENSIONS[output.canvasPreset].width,
    height: PRESET_DIMENSIONS[output.canvasPreset].height,
  };
}

export function computeImageLayerDimensions(
  layer: Pick<ImageWatermarkLayer, 'naturalWidth' | 'naturalHeight' | 'size'>
): { width: number; height: number } {
  const w = clampLogoSize(layer.size);
  const ratio = Math.max(1, layer.naturalHeight) / Math.max(1, layer.naturalWidth);
  return {
    width: w,
    height: Math.max(12, Math.round(w * ratio)),
  };
}

export function hitTestRotatedBox(
  pointX: number,
  pointY: number,
  box: Pick<LayerHitBox, 'centerX' | 'centerY' | 'width' | 'height' | 'angle'>,
  padding = 8
): boolean {
  const dx = pointX - box.centerX;
  const dy = pointY - box.centerY;
  const rad = (-box.angle * Math.PI) / 180;
  const localX = dx * Math.cos(rad) - dy * Math.sin(rad);
  const localY = dx * Math.sin(rad) + dy * Math.cos(rad);
  return (
    Math.abs(localX) <= box.width / 2 + padding &&
    Math.abs(localY) <= box.height / 2 + padding
  );
}

export function getRotatedBoxCorners(
  box: Pick<LayerHitBox, 'centerX' | 'centerY' | 'width' | 'height' | 'angle'>
): { x: number; y: number }[] {
  const hw = box.width / 2;
  const hh = box.height / 2;
  const rad = (box.angle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const corners = [
    { x: -hw, y: -hh },
    { x: hw, y: -hh },
    { x: hw, y: hh },
    { x: -hw, y: hh },
  ];

  return corners.map((c) => ({
    x: box.centerX + c.x * cos - c.y * sin,
    y: box.centerY + c.x * sin + c.y * cos,
  }));
}

export function hitTestCornerHandle(
  pointX: number,
  pointY: number,
  box: Pick<LayerHitBox, 'centerX' | 'centerY' | 'width' | 'height' | 'angle'>,
  hitRadius = 14
): number {
  const corners = getRotatedBoxCorners(box);
  for (let i = 0; i < corners.length; i += 1) {
    const dist = Math.hypot(pointX - corners[i].x, pointY - corners[i].y);
    if (dist <= hitRadius) {
      return i;
    }
  }
  return -1;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function parseNumericInput(
  raw: string,
  min: number,
  max: number,
  step = 1
): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return null;

  const clamped = Math.min(max, Math.max(min, parsed));
  if (step > 0 && step < 1) {
    const decimals = String(step).split('.')[1]?.length ?? 1;
    const snapped = Math.round(clamped / step) * step;
    return Number(Math.min(max, Math.max(min, snapped)).toFixed(decimals));
  }
  return Math.round(clamped);
}

export function sanitizeLayerPatch(
  layer: WatermarkLayer,
  patch: Record<string, unknown>
): WatermarkLayer {
  const next = { ...layer, ...patch } as WatermarkLayer;
  next.opacity = clampOpacity(next.opacity);
  next.angle = clampAngle(next.angle);
  if (next.type === 'text') {
    next.fontSize = clampFontSize(next.fontSize);
  } else if (next.type === 'image') {
    next.size = clampLogoSize(next.size);
  } else {
    next.size = clampQrSize(next.size);
  }
  return next;
}
