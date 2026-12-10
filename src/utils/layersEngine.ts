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
export type BatchItemStatus = 'pending' | 'processing' | 'success' | 'error' | 'cancelled';
export type QuarterRotation = 0 | 90 | 180 | 270;

export interface ImageCropRect {
  x: number; // 0..1
  y: number; // 0..1
  width: number; // 0.1..1
  height: number; // 0.1..1
}

export interface BatchSettings {
  concurrency: 1 | 2 | 3 | 4;
  filenamePattern: string;
  zipChunkSize: number; // 0 = single zip, otherwise max items per zip part
}

export const DEFAULT_BATCH_SETTINGS: BatchSettings = {
  concurrency: 2,
  filenamePattern: '{name}-watermarked',
  zipChunkSize: 0,
};

export const DEFAULT_IMAGE_CROP: ImageCropRect = {
  x: 0,
  y: 0,
  width: 1,
  height: 1,
};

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
  imageAssetId?: string;
  imageDataUrl: string;
  imageName: string;
  naturalWidth: number;
  naturalHeight: number;
  size: number; // 24 to 1200 px width
  crop?: ImageCropRect;
  sourceRotation?: QuarterRotation;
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
  assetId?: string;
  name: string;
  familyName: string;
  dataUrl?: string;
  status?: 'loading' | 'loaded' | 'error';
  errorMessage?: string;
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

export function normalizeCropRect(crop?: Partial<ImageCropRect> | null): ImageCropRect {
  if (!crop) return { ...DEFAULT_IMAGE_CROP };
  const x = Number.isFinite(crop.x) ? Math.min(0.9, Math.max(0, Number(crop.x))) : 0;
  const y = Number.isFinite(crop.y) ? Math.min(0.9, Math.max(0, Number(crop.y))) : 0;
  const maxW = Math.max(0.1, 1 - x);
  const maxH = Math.max(0.1, 1 - y);
  const width = Number.isFinite(crop.width)
    ? Math.min(maxW, Math.max(0.1, Number(crop.width)))
    : maxW;
  const height = Number.isFinite(crop.height)
    ? Math.min(maxH, Math.max(0.1, Number(crop.height)))
    : maxH;
  return {
    x: Number(x.toFixed(4)),
    y: Number(y.toFixed(4)),
    width: Number(width.toFixed(4)),
    height: Number(height.toFixed(4)),
  };
}

export function rotateQuarter(
  current: QuarterRotation = 0,
  delta: 90 | -90 = 90
): QuarterRotation {
  const next = (((current + delta) % 360) + 360) % 360;
  if (next === 90 || next === 180 || next === 270) return next;
  return 0;
}

export function createImageLayer(params: {
  imageAssetId?: string;
  imageDataUrl: string;
  imageName: string;
  naturalWidth: number;
  naturalHeight: number;
  size?: number;
  name?: string;
  crop?: ImageCropRect;
  sourceRotation?: QuarterRotation;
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
    imageAssetId: params.imageAssetId,
    imageDataUrl: params.imageDataUrl,
    imageName: params.imageName,
    naturalWidth: Math.max(1, params.naturalWidth),
    naturalHeight: Math.max(1, params.naturalHeight),
    size: clampLogoSize(params.size ?? 160),
    crop: params.crop ? normalizeCropRect(params.crop) : { ...DEFAULT_IMAGE_CROP },
    sourceRotation: params.sourceRotation ?? 0,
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

export function computeEffectiveImageSourceDimensions(
  naturalWidth: number,
  naturalHeight: number,
  crop?: ImageCropRect,
  sourceRotation: QuarterRotation = 0
): { width: number; height: number } {
  const norm = normalizeCropRect(crop);
  const croppedW = Math.max(1, Math.round(Math.max(1, naturalWidth) * norm.width));
  const croppedH = Math.max(1, Math.round(Math.max(1, naturalHeight) * norm.height));
  if (sourceRotation === 90 || sourceRotation === 270) {
    return { width: croppedH, height: croppedW };
  }
  return { width: croppedW, height: croppedH };
}

export function computeImageLayerDimensions(
  layer: Pick<
    ImageWatermarkLayer,
    'naturalWidth' | 'naturalHeight' | 'size' | 'crop' | 'sourceRotation'
  >
): { width: number; height: number } {
  const w = clampLogoSize(layer.size);
  const effective = computeEffectiveImageSourceDimensions(
    layer.naturalWidth,
    layer.naturalHeight,
    layer.crop,
    layer.sourceRotation ?? 0
  );
  const ratio = effective.height / Math.max(1, effective.width);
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

/**
 * Fast, allocation-free mathematical estimator for output file size (P0).
 * Eliminates expensive live full-canvas Blob encoding on every slider tweak.
 */
export function estimateOutputFileSize(params: {
  width: number;
  height: number;
  format: ExportFormat;
  quality: number;
  layers: WatermarkLayer[];
  isComposite: boolean;
}): number {
  const width = Math.max(64, Math.round(params.width));
  const height = Math.max(64, Math.round(params.height));
  const pixels = width * height;
  const activeLayers = params.layers.filter((l) => l.visible && isLayerContentValid(l));

  let activeCoverageRatio = 0;
  let contentWeight = 0;

  for (const layer of activeLayers) {
    const modeFactor = layer.mode === 'tiled' ? 0.34 : 0.08;
    if (layer.type === 'text') {
      const charFactor = Math.min(2.2, Math.max(0.4, layer.text.length / 18));
      activeCoverageRatio += modeFactor * charFactor * (layer.fontSize / 48);
      contentWeight += 1 + (layer.strokeWidth > 0 ? 0.25 : 0) + (layer.shadowEnabled ? 0.2 : 0);
    } else if (layer.type === 'image') {
      const dims = computeImageLayerDimensions(layer);
      const imgArea = dims.width * dims.height;
      activeCoverageRatio += layer.mode === 'tiled' ? 0.38 : Math.min(0.45, imgArea / pixels);
      contentWeight += 2.2;
    } else {
      const qrArea = layer.size * layer.size;
      activeCoverageRatio += layer.mode === 'tiled' ? 0.42 : Math.min(0.45, qrArea / pixels);
      contentWeight += 1.6;
    }
  }

  const clampedCoverage = Math.min(0.95, Math.max(0.03, activeCoverageRatio));
  const q = clampQuality(params.quality);
  const qCurve = 0.055 + Math.pow(q, 1.75) * 0.42;

  if (params.format === 'png') {
    if (params.isComposite) {
      return Math.max(4096, Math.round(pixels * (0.92 + contentWeight * 0.03)));
    }
    const nonEmptyPixels = pixels * clampedCoverage;
    return Math.max(2048, Math.round(3200 + nonEmptyPixels * (0.95 + contentWeight * 0.12)));
  }

  if (params.format === 'jpg') {
    const baseBpp = params.isComposite ? qCurve : qCurve * (0.28 + clampedCoverage * 0.35);
    return Math.max(1536, Math.round(1800 + pixels * baseBpp));
  }

  // WebP compresses roughly 28% smaller than JPEG/PNG at equivalent fidelity
  const webpFactor = params.isComposite ? qCurve * 0.72 : qCurve * (0.2 + clampedCoverage * 0.28);
  return Math.max(1280, Math.round(1400 + pixels * webpFactor));
}

export type ShortcutActionId =
  | 'undo'
  | 'redo'
  | 'duplicateLayer'
  | 'deleteLayer'
  | 'toggleLock'
  | 'toggleVisible'
  | 'zoomIn'
  | 'zoomOut'
  | 'zoomReset'
  | 'exportAsset'
  | 'nudgeLeft'
  | 'nudgeRight'
  | 'nudgeUp'
  | 'nudgeDown';

export interface ShortcutBinding {
  key: string;
  mod?: boolean;
  shift?: boolean;
  alt?: boolean;
}

export type ShortcutMap = Record<ShortcutActionId, ShortcutBinding>;

export const DEFAULT_SHORTCUTS: ShortcutMap = {
  undo: { key: 'z', mod: true },
  redo: { key: 'z', mod: true, shift: true },
  duplicateLayer: { key: 'd', mod: true },
  deleteLayer: { key: 'Delete' },
  toggleLock: { key: 'l', mod: true },
  toggleVisible: { key: 'h', mod: true },
  zoomIn: { key: '=' },
  zoomOut: { key: '-' },
  zoomReset: { key: '0' },
  exportAsset: { key: 's', mod: true },
  nudgeLeft: { key: 'ArrowLeft' },
  nudgeRight: { key: 'ArrowRight' },
  nudgeUp: { key: 'ArrowUp' },
  nudgeDown: { key: 'ArrowDown' },
};

export const SHORTCUT_LABELS: Record<ShortcutActionId, string> = {
  undo: '撤銷上一步',
  redo: '重做操作',
  duplicateLayer: '複製選取圖層',
  deleteLayer: '刪除選取圖層',
  toggleLock: '鎖定／解鎖圖層',
  toggleVisible: '顯示／隱藏圖層',
  zoomIn: '畫布放大',
  zoomOut: '畫布縮小',
  zoomReset: '畫布重設縮放',
  exportAsset: '匯出目前浮水印素材',
  nudgeLeft: '選取圖層左移',
  nudgeRight: '選取圖層右移',
  nudgeUp: '選取圖層上移',
  nudgeDown: '選取圖層下移',
};

export function normalizeShortcutKey(rawKey: string): string {
  if (rawKey === ' ') return 'Space';
  if (rawKey === '+') return '=';
  return rawKey.length === 1 ? rawKey.toLowerCase() : rawKey;
}

export function matchesShortcut(
  eventLike: {
    key: string;
    ctrlKey: boolean;
    metaKey: boolean;
    shiftKey: boolean;
    altKey: boolean;
  },
  binding: ShortcutBinding
): boolean {
  const pressedKey = normalizeShortcutKey(eventLike.key);
  const targetKey = normalizeShortcutKey(binding.key);
  if (pressedKey !== targetKey) return false;

  const isMod = eventLike.ctrlKey || eventLike.metaKey;
  if (Boolean(binding.mod) !== isMod) return false;
  if (Boolean(binding.shift) !== eventLike.shiftKey) return false;
  if (Boolean(binding.alt) !== eventLike.altKey) return false;
  return true;
}

export function formatShortcutBinding(binding: ShortcutBinding): string {
  const parts: string[] = [];
  if (binding.mod) parts.push('Ctrl/⌘');
  if (binding.alt) parts.push('Alt');
  if (binding.shift) parts.push('Shift');

  const keyDisplayMap: Record<string, string> = {
    ArrowLeft: '←',
    ArrowRight: '→',
    ArrowUp: '↑',
    ArrowDown: '↓',
    Delete: 'Del',
    Backspace: 'Backspace',
    '=': '+',
    '-': '-',
  };
  const label =
    keyDisplayMap[binding.key] ??
    (binding.key.length === 1 ? binding.key.toUpperCase() : binding.key);
  parts.push(label);
  return parts.join(' + ');
}

export function sanitizeBatchFilenamePattern(pattern: string): string {
  const cleaned = pattern
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, '-')
    .trim();
  return cleaned || '{name}-watermarked';
}

export function formatBatchFilename(
  pattern: string,
  params: {
    originalName: string;
    index: number;
    format: ExportFormat;
    timestamp?: number;
  }
): string {
  const withoutExt = params.originalName.replace(/\.[^/.]+$/, '').trim() || 'photo';
  const safeBase = withoutExt
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 36);

  const dateStr = new Date(params.timestamp ?? Date.now())
    .toISOString()
    .slice(0, 10)
    .replace(/-/g, '');
  const indexStr = String(Math.max(1, params.index + 1)).padStart(3, '0');

  const safePattern = sanitizeBatchFilenamePattern(pattern);
  const rendered = safePattern
    .replace(/\{name\}/gi, safeBase || 'photo')
    .replace(/\{index\}/gi, indexStr)
    .replace(/\{date\}/gi, dateStr)
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/-+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
    .slice(0, 64);

  const stem = rendered || `${safeBase || 'photo'}-watermarked`;
  return `${stem}.${params.format}`;
}

function areCropsEqual(a?: ImageCropRect, b?: ImageCropRect): boolean {
  if (a === b) return true;
  const na = normalizeCropRect(a);
  const nb = normalizeCropRect(b);
  return (
    na.x === nb.x &&
    na.y === nb.y &&
    na.width === nb.width &&
    na.height === nb.height
  );
}

export function areLayersStructurallyEqual(a: WatermarkLayer, b: WatermarkLayer): boolean {
  if (a === b) return true;
  if (a.type !== b.type) return false;

  if (
    a.id !== b.id ||
    a.name !== b.name ||
    a.visible !== b.visible ||
    a.locked !== b.locked ||
    a.opacity !== b.opacity ||
    a.angle !== b.angle ||
    a.mode !== b.mode ||
    a.position !== b.position ||
    a.isFreePosition !== b.isFreePosition ||
    a.xNorm !== b.xNorm ||
    a.yNorm !== b.yNorm ||
    a.margin !== b.margin ||
    a.spacing !== b.spacing
  ) {
    return false;
  }

  if (a.type === 'text' && b.type === 'text') {
    return (
      a.text === b.text &&
      a.fontSize === b.fontSize &&
      a.color === b.color &&
      a.fontStyle === b.fontStyle &&
      a.fontWeight === b.fontWeight &&
      a.customFontId === b.customFontId &&
      a.letterSpacing === b.letterSpacing &&
      a.strokeWidth === b.strokeWidth &&
      a.strokeColor === b.strokeColor &&
      a.shadowEnabled === b.shadowEnabled
    );
  }

  if (a.type === 'image' && b.type === 'image') {
    const assetMatch =
      a.imageAssetId && b.imageAssetId
        ? a.imageAssetId === b.imageAssetId
        : a.imageDataUrl === b.imageDataUrl;
    return (
      assetMatch &&
      a.imageName === b.imageName &&
      a.naturalWidth === b.naturalWidth &&
      a.naturalHeight === b.naturalHeight &&
      a.size === b.size &&
      (a.sourceRotation ?? 0) === (b.sourceRotation ?? 0) &&
      areCropsEqual(a.crop, b.crop)
    );
  }

  if (a.type === 'qrcode' && b.type === 'qrcode') {
    return (
      a.content === b.content &&
      a.size === b.size &&
      a.foregroundColor === b.foregroundColor &&
      a.backgroundColor === b.backgroundColor &&
      a.quietZone === b.quietZone
    );
  }

  return false;
}

export function areOutputSettingsEqual(a: OutputSettings, b: OutputSettings): boolean {
  if (a === b) return true;
  return (
    a.canvasPreset === b.canvasPreset &&
    a.customWidth === b.customWidth &&
    a.customHeight === b.customHeight &&
    a.lockAspectRatio === b.lockAspectRatio &&
    a.format === b.format &&
    a.quality === b.quality
  );
}

export interface WorkspaceHistorySnapshot {
  layers: WatermarkLayer[];
  selectedLayerId: string;
  output: OutputSettings;
  activePresetId: string;
}

export function areWorkspaceSnapshotsEqual(
  a: WorkspaceHistorySnapshot,
  b: WorkspaceHistorySnapshot
): boolean {
  if (a === b) return true;
  if (
    a.selectedLayerId !== b.selectedLayerId ||
    a.activePresetId !== b.activePresetId ||
    !areOutputSettingsEqual(a.output, b.output)
  ) {
    return false;
  }
  if (a.layers.length !== b.layers.length) return false;
  for (let i = 0; i < a.layers.length; i += 1) {
    if (!areLayersStructurallyEqual(a.layers[i], b.layers[i])) {
      return false;
    }
  }
  return true;
}

function cloneLayerRefSafe(layer: WatermarkLayer): WatermarkLayer {
  if (layer.type === 'image') {
    return {
      ...layer,
      crop: layer.crop ? { ...layer.crop } : undefined,
    };
  }
  return { ...layer };
}

function estimateLayerDeltaBytes(layer: WatermarkLayer): number {
  if (layer.type === 'image') {
    // Reference-based: when imageAssetId is used, heavy Base64 stays out of history deltas
    return layer.imageAssetId ? 320 : Math.min(2048, layer.imageDataUrl.length + 320);
  }
  if (layer.type === 'text') {
    return 240 + layer.text.length * 2;
  }
  return 220 + layer.content.length * 2;
}

/**
 * Field-level Differential Codec for WorkspaceHistorySnapshot.
 * Avoids duplicating untouched layers or large inline Base64 assets across history entries.
 */
export const workspaceSnapshotDiffCodec = {
  isEqual: areWorkspaceSnapshotsEqual,
  computeDelta(prev: WorkspaceHistorySnapshot, next: WorkspaceHistorySnapshot) {
    const prevOrder = prev.layers.map((l) => l.id);
    const nextOrder = next.layers.map((l) => l.id);
    const prevById = new Map(prev.layers.map((l) => [l.id, l]));
    const nextById = new Map(next.layers.map((l) => [l.id, l]));

    const changedPrev = new Map<string, WatermarkLayer>();
    const changedNext = new Map<string, WatermarkLayer>();
    const addedIds = new Set<string>();
    const removedPrev = new Map<string, WatermarkLayer>();
    let byteSize = 96;

    for (const [id, nextLayer] of nextById.entries()) {
      const prevLayer = prevById.get(id);
      if (!prevLayer) {
        addedIds.add(id);
        changedNext.set(id, cloneLayerRefSafe(nextLayer));
        byteSize += estimateLayerDeltaBytes(nextLayer);
      } else if (!areLayersStructurallyEqual(prevLayer, nextLayer)) {
        changedPrev.set(id, cloneLayerRefSafe(prevLayer));
        changedNext.set(id, cloneLayerRefSafe(nextLayer));
        byteSize += estimateLayerDeltaBytes(nextLayer);
      }
    }

    for (const [id, prevLayer] of prevById.entries()) {
      if (!nextById.has(id)) {
        removedPrev.set(id, cloneLayerRefSafe(prevLayer));
        byteSize += estimateLayerDeltaBytes(prevLayer);
      }
    }

    const orderChanged =
      prevOrder.length !== nextOrder.length ||
      prevOrder.some((id, idx) => id !== nextOrder[idx]);
    const outputChanged = !areOutputSettingsEqual(prev.output, next.output);
    const prevOutput = outputChanged ? { ...prev.output } : null;
    const nextOutput = outputChanged ? { ...next.output } : null;

    const prevSelected = prev.selectedLayerId;
    const nextSelected = next.selectedLayerId;
    const prevPreset = prev.activePresetId;
    const nextPreset = next.activePresetId;

    return {
      byteSize,
      undo(current: WorkspaceHistorySnapshot): WorkspaceHistorySnapshot {
        const currentById = new Map(current.layers.map((l) => [l.id, l]));
        const restoredLayers: WatermarkLayer[] = [];

        for (const id of prevOrder) {
          const oldChanged = changedPrev.get(id);
          if (oldChanged) {
            restoredLayers.push(cloneLayerRefSafe(oldChanged));
          } else {
            const removed = removedPrev.get(id);
            if (removed) {
              restoredLayers.push(cloneLayerRefSafe(removed));
            } else {
              const existing = currentById.get(id);
              if (existing) restoredLayers.push(existing);
            }
          }
        }

        return {
          layers: orderChanged || changedPrev.size > 0 || removedPrev.size > 0 || addedIds.size > 0
            ? restoredLayers
            : current.layers,
          selectedLayerId: prevSelected,
          output: prevOutput ? { ...prevOutput } : current.output,
          activePresetId: prevPreset,
        };
      },
      redo(current: WorkspaceHistorySnapshot): WorkspaceHistorySnapshot {
        const currentById = new Map(current.layers.map((l) => [l.id, l]));
        const updatedLayers: WatermarkLayer[] = [];

        for (const id of nextOrder) {
          const newLayer = changedNext.get(id);
          if (newLayer) {
            updatedLayers.push(cloneLayerRefSafe(newLayer));
          } else {
            const existing = currentById.get(id);
            if (existing) updatedLayers.push(existing);
          }
        }

        return {
          layers: orderChanged || changedNext.size > 0 || removedPrev.size > 0 || addedIds.size > 0
            ? updatedLayers
            : current.layers,
          selectedLayerId: nextSelected,
          output: nextOutput ? { ...nextOutput } : current.output,
          activePresetId: nextPreset,
        };
      },
    };
  },
};
