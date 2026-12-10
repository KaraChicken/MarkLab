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
      const imgArea = layer.size * layer.size * (layer.naturalHeight / Math.max(1, layer.naturalWidth));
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

