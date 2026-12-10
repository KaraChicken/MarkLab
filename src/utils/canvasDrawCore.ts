import QRCode from 'qrcode';
import {
  CustomFontRecord,
  ImageCropRect,
  ImageWatermarkLayer,
  LayerHitBox,
  OutputSettings,
  QrWatermarkLayer,
  QuarterRotation,
  TextWatermarkLayer,
  WatermarkLayer,
  computeEffectiveImageSourceDimensions,
  computeImageLayerDimensions,
  getRotatedBoxCorners,
  isLayerContentValid,
  normalizeCropRect,
  resolveOutputDimensions,
} from './layersEngine';
import { resolveLayerFontString } from './fontLoader';
import {
  computeAnchorCenter,
  computeOverlayScaleFactor,
  computeRotatedBox,
  computeTiledPositions,
  hexToRgba,
  resolveCanvasDimensions,
  supportsTransparency,
} from './watermarkEngine';

export type Canvas2DContext =
  | CanvasRenderingContext2D
  | OffscreenCanvasRenderingContext2D;

export type DrawableImageSource = HTMLImageElement | ImageBitmap;

export interface DrawableImageEntry {
  source: DrawableImageSource;
  width: number;
  height: number;
}

export interface RenderResult {
  width: number;
  height: number;
  hitBoxes: LayerHitBox[];
}

export interface PreviewOverlayOptions {
  selectedLayerId?: string | null;
  lockedLayerIds?: Set<string>;
  snapGuides?: { x: boolean; y: boolean };
  showSelectionOverlay?: boolean;
}

interface QrMatrixEntry {
  size: number;
  data: Uint8Array;
}

interface TextBlockMetrics {
  width: number;
  height: number;
  lineHeight: number;
}

const MAX_QR_CACHE_ENTRIES = 128;
const MAX_TEXT_METRICS_CACHE_ENTRIES = 256;

const qrMatrixCache = new Map<string, QrMatrixEntry>();
const textMetricsCache = new Map<string, TextBlockMetrics>();

export function clearQrMatrixCache(): void {
  qrMatrixCache.clear();
}

export function getQrMatrixCacheSize(): number {
  return qrMatrixCache.size;
}

export function clearTextMetricsCache(): void {
  textMetricsCache.clear();
}

export function getTextMetricsCacheSize(): number {
  return textMetricsCache.size;
}

export function getCachedQrMatrix(content: string): QrMatrixEntry | null {
  const safeContent = content.trim() || 'https://clearmark.app';
  const cached = qrMatrixCache.get(safeContent);
  if (cached) {
    // Refresh LRU order
    qrMatrixCache.delete(safeContent);
    qrMatrixCache.set(safeContent, cached);
    return cached;
  }

  try {
    const qr = QRCode.create(safeContent, { errorCorrectionLevel: 'M' });
    const entry: QrMatrixEntry = {
      size: qr.modules.size,
      data: new Uint8Array(qr.modules.data),
    };
    if (qrMatrixCache.size >= MAX_QR_CACHE_ENTRIES) {
      const oldestKey = qrMatrixCache.keys().next().value;
      if (oldestKey !== undefined) {
        qrMatrixCache.delete(oldestKey);
      }
    }
    qrMatrixCache.set(safeContent, entry);
    return entry;
  } catch {
    return null;
  }
}

function measureLineWidth(
  ctx: Canvas2DContext,
  line: string,
  letterSpacing: number
): number {
  if (!line) return 0;
  if (letterSpacing === 0) {
    return ctx.measureText(line).width;
  }
  const chars = [...line];
  let total = 0;
  for (let i = 0; i < chars.length; i += 1) {
    total += ctx.measureText(chars[i]).width;
    if (i < chars.length - 1) {
      total += letterSpacing;
    }
  }
  return Math.max(0, total);
}

export function measureTextBlock(
  ctx: Canvas2DContext,
  lines: string[],
  fontSize: number,
  fontString: string,
  letterSpacing: number
): TextBlockMetrics {
  const cacheKey = `${fontString}|${letterSpacing}|${lines.join('\n')}`;
  const cached = textMetricsCache.get(cacheKey);
  if (cached) {
    textMetricsCache.delete(cacheKey);
    textMetricsCache.set(cacheKey, cached);
    return cached;
  }

  ctx.save();
  ctx.font = fontString;
  const lineHeight = Math.round(fontSize * 1.28);
  let maxWidth = 0;

  for (const line of lines) {
    const w = measureLineWidth(ctx, line || ' ', letterSpacing);
    if (w > maxWidth) {
      maxWidth = w;
    }
  }
  ctx.restore();

  const metrics: TextBlockMetrics = {
    width: Math.max(24, Math.ceil(maxWidth)),
    height: Math.max(fontSize, Math.ceil(lines.length * lineHeight)),
    lineHeight,
  };

  if (textMetricsCache.size >= MAX_TEXT_METRICS_CACHE_ENTRIES) {
    const oldestKey = textMetricsCache.keys().next().value;
    if (oldestKey !== undefined) {
      textMetricsCache.delete(oldestKey);
    }
  }
  textMetricsCache.set(cacheKey, metrics);
  return metrics;
}

function drawLineText(
  ctx: Canvas2DContext,
  line: string,
  centerX: number,
  y: number,
  letterSpacing: number,
  mode: 'fill' | 'stroke'
): void {
  if (letterSpacing === 0) {
    if (mode === 'stroke') {
      ctx.strokeText(line, centerX, y);
    } else {
      ctx.fillText(line, centerX, y);
    }
    return;
  }

  const chars = [...line];
  if (chars.length === 0) return;

  const totalWidth = measureLineWidth(ctx, line, letterSpacing);
  let cursorX = centerX - totalWidth / 2;

  ctx.save();
  ctx.textAlign = 'left';
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    if (mode === 'stroke') {
      ctx.strokeText(ch, cursorX, y);
    } else {
      ctx.fillText(ch, cursorX, y);
    }
    cursorX += ctx.measureText(ch).width + letterSpacing;
  }
  ctx.restore();
}

function drawTextLines(
  ctx: Canvas2DContext,
  lines: string[],
  x: number,
  y: number,
  lineHeight: number,
  letterSpacing: number,
  hasStroke: boolean,
  hasShadow: boolean,
  shadowColor: string,
  shadowBlur: number,
  shadowOffsetY: number
): void {
  const totalHeight = (lines.length - 1) * lineHeight;
  const startY = y - totalHeight / 2;

  for (let i = 0; i < lines.length; i += 1) {
    const lineY = startY + i * lineHeight;

    if (hasShadow) {
      ctx.shadowColor = shadowColor;
      ctx.shadowBlur = shadowBlur;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = shadowOffsetY;
    } else {
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
    }

    if (hasStroke) {
      drawLineText(ctx, lines[i], x, lineY, letterSpacing, 'stroke');
      if (hasShadow) {
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
      }
    }

    drawLineText(ctx, lines[i], x, lineY, letterSpacing, 'fill');
  }
}

function drawQrCodeCentered(
  ctx: Canvas2DContext,
  layer: QrWatermarkLayer,
  centerX: number,
  centerY: number,
  sizePx: number
): void {
  const matrix = getCachedQrMatrix(layer.content);
  if (!matrix) return;

  const moduleCount = matrix.size;
  const quiet = Math.max(0, Math.min(4, Math.round(layer.quietZone)));
  const totalModules = moduleCount + quiet * 2;
  const moduleSize = sizePx / totalModules;
  const halfSize = sizePx / 2;
  const originX = centerX - halfSize;
  const originY = centerY - halfSize;

  ctx.save();
  ctx.globalAlpha = layer.opacity;

  if (layer.backgroundColor && layer.backgroundColor !== 'transparent') {
    ctx.fillStyle = layer.backgroundColor;
    ctx.fillRect(originX, originY, sizePx, sizePx);
  }

  ctx.fillStyle = layer.foregroundColor || '#0F172A';
  const overlap = moduleSize + 0.35;
  const { data } = matrix;
  for (let row = 0; row < moduleCount; row += 1) {
    const py = originY + (row + quiet) * moduleSize;
    const rowOffset = row * moduleCount;
    for (let col = 0; col < moduleCount; col += 1) {
      if (data[rowOffset + col]) {
        const px = originX + (col + quiet) * moduleSize;
        ctx.fillRect(px, py, overlap, overlap);
      }
    }
  }

  ctx.restore();
}

export interface ImageSourceTransform {
  crop?: ImageCropRect;
  sourceRotation?: QuarterRotation;
}

function getSourceDimensions(imgSource: DrawableImageSource): { width: number; height: number } {
  if ('naturalWidth' in imgSource) {
    return {
      width: Math.max(1, imgSource.naturalWidth || imgSource.width || 1),
      height: Math.max(1, imgSource.naturalHeight || imgSource.height || 1),
    };
  }
  return {
    width: Math.max(1, imgSource.width || 1),
    height: Math.max(1, imgSource.height || 1),
  };
}

export function drawTransformedImageSource(
  ctx: Canvas2DContext,
  imgSource: DrawableImageSource,
  centerX: number,
  centerY: number,
  drawWidth: number,
  drawHeight: number,
  transform?: ImageSourceTransform
): void {
  const srcDims = getSourceDimensions(imgSource);
  const crop = normalizeCropRect(transform?.crop);
  const rot = transform?.sourceRotation ?? 0;

  const sx = Math.max(0, Math.min(srcDims.width - 1, Math.round(crop.x * srcDims.width)));
  const sy = Math.max(0, Math.min(srcDims.height - 1, Math.round(crop.y * srcDims.height)));
  const sw = Math.max(1, Math.min(srcDims.width - sx, Math.round(crop.width * srcDims.width)));
  const sh = Math.max(1, Math.min(srcDims.height - sy, Math.round(crop.height * srcDims.height)));

  if (rot === 0) {
    ctx.drawImage(
      imgSource,
      sx,
      sy,
      sw,
      sh,
      centerX - drawWidth / 2,
      centerY - drawHeight / 2,
      drawWidth,
      drawHeight
    );
    return;
  }

  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.rotate((rot * Math.PI) / 180);
  const boxW = rot === 90 || rot === 270 ? drawHeight : drawWidth;
  const boxH = rot === 90 || rot === 270 ? drawWidth : drawHeight;
  ctx.drawImage(imgSource, sx, sy, sw, sh, -boxW / 2, -boxH / 2, boxW, boxH);
  ctx.restore();
}

function drawImageCentered(
  ctx: Canvas2DContext,
  imgSource: DrawableImageSource,
  layer: ImageWatermarkLayer,
  centerX: number,
  centerY: number,
  width: number,
  height: number
): void {
  ctx.save();
  ctx.globalAlpha = layer.opacity;
  drawTransformedImageSource(ctx, imgSource, centerX, centerY, width, height, {
    crop: layer.crop,
    sourceRotation: layer.sourceRotation ?? 0,
  });
  ctx.restore();
}

export function applyLiveLayerOverride(
  layer: WatermarkLayer,
  liveOverrides?: Map<string, Partial<WatermarkLayer>>
): WatermarkLayer {
  const override = liveOverrides?.get(layer.id);
  if (!override) return layer;
  return { ...layer, ...override } as WatermarkLayer;
}

export function drawSingleWatermarkLayer(
  ctx: Canvas2DContext,
  targetWidth: number,
  targetHeight: number,
  layer: WatermarkLayer,
  customFonts: CustomFontRecord[],
  assetsMap: Map<string, DrawableImageSource>,
  scaleFactor = 1
): LayerHitBox | null {
  if (!layer.visible || !isLayerContentValid(layer)) {
    return null;
  }

  const effectiveMargin = layer.margin * scaleFactor;
  const effectiveSpacing = layer.spacing * scaleFactor;
  const rad = (layer.angle * Math.PI) / 180;

  if (layer.type === 'text') {
    const effectiveFontSize = Math.max(8, layer.fontSize * scaleFactor);
    const effectiveLetterSpacing = layer.letterSpacing * scaleFactor;
    const effectiveStrokeWidth = layer.strokeWidth * scaleFactor;
    const { fontString } = resolveLayerFontString(layer, effectiveFontSize, customFonts);
    const lines = layer.text.split('\n');
    const textBox = measureTextBlock(
      ctx,
      lines,
      effectiveFontSize,
      fontString,
      effectiveLetterSpacing
    );

    ctx.save();
    ctx.font = fontString;
    ctx.fillStyle = hexToRgba(layer.color, layer.opacity);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const hasStroke = effectiveStrokeWidth > 0;
    if (hasStroke) {
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      ctx.lineWidth = effectiveStrokeWidth * 2;
      ctx.strokeStyle = hexToRgba(layer.strokeColor, layer.opacity);
    }

    const shadowColor = `rgba(0, 0, 0, ${Math.min(0.65, 0.38 * layer.opacity)})`;
    const shadowBlur = Math.max(4, effectiveFontSize * 0.14);
    const shadowOffsetY = Math.max(2, effectiveFontSize * 0.05);

    if (layer.mode === 'single') {
      const rotated = computeRotatedBox(textBox.width, textBox.height, layer.angle);
      const anchor = layer.isFreePosition
        ? {
            x: Math.round(layer.xNorm * targetWidth),
            y: Math.round(layer.yNorm * targetHeight),
          }
        : computeAnchorCenter(
            targetWidth,
            targetHeight,
            rotated.width,
            rotated.height,
            layer.position,
            effectiveMargin
          );

      ctx.translate(anchor.x, anchor.y);
      ctx.rotate(rad);
      drawTextLines(
        ctx,
        lines,
        0,
        0,
        textBox.lineHeight,
        effectiveLetterSpacing,
        hasStroke,
        layer.shadowEnabled,
        shadowColor,
        shadowBlur,
        shadowOffsetY
      );
      ctx.restore();

      return {
        layerId: layer.id,
        centerX: anchor.x,
        centerY: anchor.y,
        width: textBox.width,
        height: textBox.height,
        angle: layer.angle,
      };
    }

    ctx.translate(targetWidth / 2, targetHeight / 2);
    ctx.rotate(rad);
    const positions = computeTiledPositions(
      targetWidth,
      targetHeight,
      textBox.width,
      textBox.height,
      effectiveSpacing
    );
    for (const pt of positions) {
      drawTextLines(
        ctx,
        lines,
        pt.x,
        pt.y,
        textBox.lineHeight,
        effectiveLetterSpacing,
        hasStroke,
        layer.shadowEnabled,
        shadowColor,
        shadowBlur,
        shadowOffsetY
      );
    }
    ctx.restore();
    return null;
  }

  if (layer.type === 'image') {
    const imgSource =
      assetsMap.get(layer.imageDataUrl) ??
      (layer.imageAssetId ? assetsMap.get(layer.imageAssetId) : undefined);
    if (!imgSource) return null;

    const baseDims = computeImageLayerDimensions(layer);
    const drawW = Math.max(12, baseDims.width * scaleFactor);
    const drawH = Math.max(12, baseDims.height * scaleFactor);

    ctx.save();
    if (layer.mode === 'single') {
      const rotated = computeRotatedBox(drawW, drawH, layer.angle);
      const anchor = layer.isFreePosition
        ? {
            x: Math.round(layer.xNorm * targetWidth),
            y: Math.round(layer.yNorm * targetHeight),
          }
        : computeAnchorCenter(
            targetWidth,
            targetHeight,
            rotated.width,
            rotated.height,
            layer.position,
            effectiveMargin
          );

      ctx.translate(anchor.x, anchor.y);
      ctx.rotate(rad);
      drawImageCentered(ctx, imgSource, layer, 0, 0, drawW, drawH);
      ctx.restore();

      return {
        layerId: layer.id,
        centerX: anchor.x,
        centerY: anchor.y,
        width: drawW,
        height: drawH,
        angle: layer.angle,
      };
    }

    ctx.translate(targetWidth / 2, targetHeight / 2);
    ctx.rotate(rad);
    const positions = computeTiledPositions(
      targetWidth,
      targetHeight,
      drawW,
      drawH,
      effectiveSpacing
    );
    for (const pt of positions) {
      drawImageCentered(ctx, imgSource, layer, pt.x, pt.y, drawW, drawH);
    }
    ctx.restore();
    return null;
  }

  // QR Code layer
  const qrSize = Math.max(24, layer.size * scaleFactor);
  ctx.save();
  if (layer.mode === 'single') {
    const rotated = computeRotatedBox(qrSize, qrSize, layer.angle);
    const anchor = layer.isFreePosition
      ? {
          x: Math.round(layer.xNorm * targetWidth),
          y: Math.round(layer.yNorm * targetHeight),
        }
      : computeAnchorCenter(
          targetWidth,
          targetHeight,
          rotated.width,
          rotated.height,
          layer.position,
          effectiveMargin
        );

    ctx.translate(anchor.x, anchor.y);
    ctx.rotate(rad);
    drawQrCodeCentered(ctx, layer, 0, 0, qrSize);
    ctx.restore();

    return {
      layerId: layer.id,
      centerX: anchor.x,
      centerY: anchor.y,
      width: qrSize,
      height: qrSize,
      angle: layer.angle,
    };
  }

  ctx.translate(targetWidth / 2, targetHeight / 2);
  ctx.rotate(rad);
  const positions = computeTiledPositions(
    targetWidth,
    targetHeight,
    qrSize,
    qrSize,
    effectiveSpacing
  );
  for (const pt of positions) {
    drawQrCodeCentered(ctx, layer, pt.x, pt.y, qrSize);
  }
  ctx.restore();
  return null;
}

export function drawPreviewSelectionOverlay(
  ctx: Canvas2DContext,
  width: number,
  height: number,
  hitBoxes: LayerHitBox[],
  overlay?: PreviewOverlayOptions
): void {
  if (!overlay?.showSelectionOverlay) return;

  if (overlay.snapGuides?.x || overlay.snapGuides?.y) {
    ctx.save();
    ctx.strokeStyle = '#ef7e1c';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    if (overlay.snapGuides.x) {
      ctx.beginPath();
      ctx.moveTo(width / 2, 0);
      ctx.lineTo(width / 2, height);
      ctx.stroke();
    }
    if (overlay.snapGuides.y) {
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (!overlay.selectedLayerId) return;
  const activeBox = hitBoxes.find((b) => b.layerId === overlay.selectedLayerId);
  if (!activeBox) return;

  const isLocked = overlay.lockedLayerIds?.has(activeBox.layerId) ?? false;
  const corners = getRotatedBoxCorners(activeBox);

  ctx.save();
  ctx.strokeStyle = isLocked ? '#94A3B8' : '#ef7e1c';
  ctx.lineWidth = Math.max(1.5, Math.min(3, width / 500));
  if (isLocked) {
    ctx.setLineDash([5, 4]);
  }
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  ctx.lineTo(corners[1].x, corners[1].y);
  ctx.lineTo(corners[2].x, corners[2].y);
  ctx.lineTo(corners[3].x, corners[3].y);
  ctx.closePath();
  ctx.stroke();

  if (!isLocked) {
    ctx.setLineDash([]);
    const handleSize = Math.max(8, Math.min(12, width / 95));
    const halfHandle = handleSize / 2;
    for (const corner of corners) {
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#ef7e1c';
      ctx.lineWidth = 2;
      ctx.fillRect(
        corner.x - halfHandle,
        corner.y - halfHandle,
        handleSize,
        handleSize
      );
      ctx.strokeRect(
        corner.x - halfHandle,
        corner.y - halfHandle,
        handleSize,
        handleSize
      );
    }
  }

  ctx.restore();
}

export function resolveWorkspaceCanvasBounds(
  ctx: Canvas2DContext,
  layers: WatermarkLayer[],
  output: OutputSettings,
  customFonts: CustomFontRecord[]
): { width: number; height: number } {
  const firstVisible = layers.find((l) => l.visible && isLayerContentValid(l));

  let autoFallback = { width: 1024, height: 768 };
  if (layers.some((l) => l.visible && l.mode === 'tiled')) {
    autoFallback = { width: 1024, height: 1024 };
  } else if (
    layers.filter((l) => l.visible).length === 1 &&
    firstVisible?.type === 'text' &&
    firstVisible.mode === 'single' &&
    !firstVisible.isFreePosition &&
    firstVisible.position === 'center'
  ) {
    const { fontString } = resolveLayerFontString(
      firstVisible,
      firstVisible.fontSize,
      customFonts
    );
    const lines = firstVisible.text.split('\n');
    const textBox = measureTextBlock(
      ctx,
      lines,
      firstVisible.fontSize,
      fontString,
      firstVisible.letterSpacing
    );
    autoFallback = resolveCanvasDimensions(
      'auto',
      textBox,
      firstVisible.angle,
      firstVisible.mode
    );
  }

  return resolveOutputDimensions(output, autoFallback);
}

export function computeCompositeRenderSizing(
  naturalWidth: number,
  naturalHeight: number,
  output: OutputSettings,
  options?: {
    maxPreviewDimension?: number;
    minPreviewDimension?: number;
    photoTransform?: ImageSourceTransform;
  }
): {
  targetWidth: number;
  targetHeight: number;
  drawWidth: number;
  drawHeight: number;
  scaleFactor: number;
} {
  const effectiveSrc = options?.photoTransform
    ? computeEffectiveImageSourceDimensions(
        naturalWidth,
        naturalHeight,
        options.photoTransform.crop,
        options.photoTransform.sourceRotation ?? 0
      )
    : { width: Math.max(1, naturalWidth), height: Math.max(1, naturalHeight) };

  const naturalW = effectiveSrc.width;
  const naturalH = effectiveSrc.height;
  const targetOut =
    output.canvasPreset === 'custom'
      ? resolveOutputDimensions(output, { width: naturalW, height: naturalH })
      : { width: naturalW, height: naturalH };

  let drawW = targetOut.width;
  let drawH = targetOut.height;

  if (options?.minPreviewDimension) {
    const maxDim = Math.max(drawW, drawH);
    if (maxDim > 0 && maxDim < options.minPreviewDimension) {
      const ratio = options.minPreviewDimension / maxDim;
      drawW = Math.max(1, Math.round(drawW * ratio));
      drawH = Math.max(1, Math.round(drawH * ratio));
    }
  }

  if (options?.maxPreviewDimension) {
    const maxDim = Math.max(drawW, drawH);
    if (maxDim > options.maxPreviewDimension) {
      const ratio = options.maxPreviewDimension / maxDim;
      drawW = Math.max(1, Math.round(drawW * ratio));
      drawH = Math.max(1, Math.round(drawH * ratio));
    }
  }

  const exportScale = computeOverlayScaleFactor(targetOut.width, targetOut.height);
  const previewRatio = drawW / targetOut.width;

  return {
    targetWidth: targetOut.width,
    targetHeight: targetOut.height,
    drawWidth: drawW,
    drawHeight: drawH,
    scaleFactor: exportScale * previewRatio,
  };
}

export function renderCompositeSceneToContext(
  ctx: Canvas2DContext,
  photoImage: DrawableImageSource,
  drawWidth: number,
  drawHeight: number,
  scaleFactor: number,
  layers: WatermarkLayer[],
  output: OutputSettings,
  customFonts: CustomFontRecord[],
  assetsMap: Map<string, DrawableImageSource>,
  liveOverrides?: Map<string, Partial<WatermarkLayer>>,
  photoTransform?: ImageSourceTransform
): LayerHitBox[] {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, drawWidth, drawHeight);

  if (!supportsTransparency(output.format)) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, drawWidth, drawHeight);
  }

  drawTransformedImageSource(
    ctx,
    photoImage,
    drawWidth / 2,
    drawHeight / 2,
    drawWidth,
    drawHeight,
    photoTransform
  );

  const hitBoxes: LayerHitBox[] = [];
  for (const rawLayer of layers) {
    const layer = applyLiveLayerOverride(rawLayer, liveOverrides);
    const hitBox = drawSingleWatermarkLayer(
      ctx,
      drawWidth,
      drawHeight,
      layer,
      customFonts,
      assetsMap,
      scaleFactor
    );
    if (hitBox) {
      hitBoxes.push(hitBox);
    }
  }

  ctx.restore();
  return hitBoxes;
}
