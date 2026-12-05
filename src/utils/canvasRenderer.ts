import JSZip from 'jszip';
import QRCode from 'qrcode';
import {
  BatchItemStatus,
  CustomFontRecord,
  ImageWatermarkLayer,
  LayerHitBox,
  OutputSettings,
  QrWatermarkLayer,
  TextWatermarkLayer,
  WatermarkLayer,
  computeImageLayerDimensions,
  getRotatedBoxCorners,
  isLayerContentValid,
  resolveOutputDimensions,
} from './layersEngine';
import { resolveLayerFontString, restoreCustomFonts } from './fontLoader';
import {
  computeAnchorCenter,
  computeOverlayScaleFactor,
  computeRotatedBox,
  computeTiledPositions,
  getMimeType,
  hexToRgba,
  resolveCanvasDimensions,
  supportsTransparency,
} from './watermarkEngine';

export interface RenderResult {
  width: number;
  height: number;
  hitBoxes: LayerHitBox[];
}

export interface UploadedPhoto {
  id: string;
  name: string;
  url: string;
  width: number;
  height: number;
  status?: BatchItemStatus;
  error?: string;
}

export interface PreviewOverlayOptions {
  selectedLayerId?: string | null;
  lockedLayerIds?: Set<string>;
  snapGuides?: { x: boolean; y: boolean };
  showSelectionOverlay?: boolean;
}

const imageElementCache = new Map<string, HTMLImageElement>();

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  const cached = imageElementCache.get(src);
  if (cached && cached.complete && cached.naturalWidth > 0) {
    return Promise.resolve(cached);
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      imageElementCache.set(src, img);
      resolve(img);
    };
    img.onerror = () => reject(new Error('無法載入圖片'));
    img.src = src;
  });
}

export async function preloadLayerAssets(
  layers: WatermarkLayer[]
): Promise<Map<string, HTMLImageElement>> {
  const result = new Map<string, HTMLImageElement>();
  const imageUrls = layers
    .filter((l): l is ImageWatermarkLayer => l.type === 'image' && Boolean(l.imageDataUrl))
    .map((l) => l.imageDataUrl);

  await Promise.all(
    imageUrls.map(async (url) => {
      try {
        const el = await loadImageElement(url);
        result.set(url, el);
      } catch {
        // Ignore individual broken layer image
      }
    })
  );

  return result;
}

export async function ensureAllLayerFontsLoaded(
  layers: WatermarkLayer[],
  customFonts: CustomFontRecord[] = []
): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts?.load) return;
  await restoreCustomFonts(customFonts);

  const textLayers = layers.filter((l): l is TextWatermarkLayer => l.type === 'text');
  await Promise.all(
    textLayers.map(async (layer) => {
      const { fontString } = resolveLayerFontString(
        layer,
        Math.max(16, layer.fontSize),
        customFonts
      );
      const sampleText = `${layer.text?.trim() || ''} ClearMark © 授權`;
      try {
        await document.fonts.load(fontString, sampleText);
      } catch {
        // Fallback gracefully to system fonts
      }
    })
  );

  try {
    await document.fonts.ready;
  } catch {
    // Ignore
  }
}

function measureLineWidth(
  ctx: CanvasRenderingContext2D,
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

function measureTextBlock(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  fontSize: number,
  fontString: string,
  letterSpacing: number
): { width: number; height: number; lineHeight: number } {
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

  return {
    width: Math.max(24, Math.ceil(maxWidth)),
    height: Math.max(fontSize, Math.ceil(lines.length * lineHeight)),
    lineHeight,
  };
}

function drawLineText(
  ctx: CanvasRenderingContext2D,
  line: string,
  centerX: number,
  y: number,
  letterSpacing: number,
  mode: 'fill' | 'stroke'
) {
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
  ctx: CanvasRenderingContext2D,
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
) {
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
  ctx: CanvasRenderingContext2D,
  layer: QrWatermarkLayer,
  centerX: number,
  centerY: number,
  sizePx: number
) {
  const safeContent = layer.content.trim() || 'https://clearmark.app';
  let qr;
  try {
    qr = QRCode.create(safeContent, { errorCorrectionLevel: 'M' });
  } catch {
    return;
  }

  const moduleCount = qr.modules.size;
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
  for (let row = 0; row < moduleCount; row += 1) {
    for (let col = 0; col < moduleCount; col += 1) {
      if (qr.modules.get(row, col)) {
        const px = originX + (col + quiet) * moduleSize;
        const py = originY + (row + quiet) * moduleSize;
        // Slight +0.35px overlap avoids hairline anti-aliasing seams between adjacent modules
        ctx.fillRect(px, py, moduleSize + 0.35, moduleSize + 0.35);
      }
    }
  }

  ctx.restore();
}

function drawImageCentered(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  layer: ImageWatermarkLayer,
  centerX: number,
  centerY: number,
  width: number,
  height: number
) {
  ctx.save();
  ctx.globalAlpha = layer.opacity;
  ctx.drawImage(img, centerX - width / 2, centerY - height / 2, width, height);
  ctx.restore();
}

function drawSingleWatermarkLayer(
  ctx: CanvasRenderingContext2D,
  targetWidth: number,
  targetHeight: number,
  layer: WatermarkLayer,
  customFonts: CustomFontRecord[],
  assetsMap: Map<string, HTMLImageElement>,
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
    const img =
      assetsMap.get(layer.imageDataUrl) ?? imageElementCache.get(layer.imageDataUrl);
    if (!img) return null;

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
      drawImageCentered(ctx, img, layer, 0, 0, drawW, drawH);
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
      drawImageCentered(ctx, img, layer, pt.x, pt.y, drawW, drawH);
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

function drawPreviewSelectionOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  hitBoxes: LayerHitBox[],
  overlay?: PreviewOverlayOptions
) {
  if (!overlay?.showSelectionOverlay) return;

  // Draw center alignment snap lines when dragging near canvas center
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

function resolveWorkspaceCanvasBounds(
  ctx: CanvasRenderingContext2D,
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

export function renderWorkspaceToCanvas(
  canvas: HTMLCanvasElement,
  layers: WatermarkLayer[],
  output: OutputSettings,
  customFonts: CustomFontRecord[] = [],
  assetsMap: Map<string, HTMLImageElement> = imageElementCache,
  options?: PreviewOverlayOptions
): RenderResult {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { width: 1024, height: 768, hitBoxes: [] };
  }

  const dimensions = resolveWorkspaceCanvasBounds(ctx, layers, output, customFonts);
  if (canvas.width !== dimensions.width || canvas.height !== dimensions.height) {
    canvas.width = dimensions.width;
    canvas.height = dimensions.height;
  }

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, dimensions.width, dimensions.height);

  if (!supportsTransparency(output.format)) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, dimensions.width, dimensions.height);
  }

  const hitBoxes: LayerHitBox[] = [];
  for (const layer of layers) {
    const hitBox = drawSingleWatermarkLayer(
      ctx,
      dimensions.width,
      dimensions.height,
      layer,
      customFonts,
      assetsMap,
      1
    );
    if (hitBox) {
      hitBoxes.push(hitBox);
    }
  }

  drawPreviewSelectionOverlay(ctx, dimensions.width, dimensions.height, hitBoxes, options);
  ctx.restore();

  return {
    width: dimensions.width,
    height: dimensions.height,
    hitBoxes,
  };
}

export function renderCompositeWorkspaceToCanvas(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  layers: WatermarkLayer[],
  output: OutputSettings,
  customFonts: CustomFontRecord[] = [],
  assetsMap: Map<string, HTMLImageElement> = imageElementCache,
  options?: PreviewOverlayOptions & {
    maxPreviewDimension?: number;
    minPreviewDimension?: number;
  }
): RenderResult {
  const ctx = canvas.getContext('2d');
  const naturalW = Math.max(1, image.naturalWidth || image.width);
  const naturalH = Math.max(1, image.naturalHeight || image.height);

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

  if (canvas.width !== drawW || canvas.height !== drawH) {
    canvas.width = drawW;
    canvas.height = drawH;
  }

  if (!ctx) return { width: targetOut.width, height: targetOut.height, hitBoxes: [] };

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, drawW, drawH);

  if (!supportsTransparency(output.format)) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, drawW, drawH);
  }

  // Draw base image scaled cleanly (preserving cover or full stretch to custom output bounds)
  ctx.drawImage(image, 0, 0, drawW, drawH);

  const exportScale = computeOverlayScaleFactor(targetOut.width, targetOut.height);
  const previewRatio = drawW / targetOut.width;
  const hitBoxes: LayerHitBox[] = [];

  for (const layer of layers) {
    const hitBox = drawSingleWatermarkLayer(
      ctx,
      drawW,
      drawH,
      layer,
      customFonts,
      assetsMap,
      exportScale * previewRatio
    );
    if (hitBox) {
      hitBoxes.push(hitBox);
    }
  }

  drawPreviewSelectionOverlay(ctx, drawW, drawH, hitBoxes, options);
  ctx.restore();

  return {
    width: targetOut.width,
    height: targetOut.height,
    hitBoxes,
  };
}

export async function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: OutputSettings['format'],
  quality = 0.92
): Promise<Blob> {
  const mime = getMimeType(format);
  const effectiveQuality = format === 'png' ? undefined : Math.min(1, Math.max(0.1, quality));

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) {
          resolve(result);
        } else {
          reject(new Error('無法產生圖片檔案'));
        }
      },
      mime,
      effectiveQuality
    );
  });
}

export async function exportWorkspaceBlob(
  layers: WatermarkLayer[],
  output: OutputSettings,
  customFonts: CustomFontRecord[] = []
): Promise<{
  blob: Blob;
  width: number;
  height: number;
}> {
  const [assetsMap] = await Promise.all([
    preloadLayerAssets(layers),
    ensureAllLayerFontsLoaded(layers, customFonts),
  ]);
  const offscreen = document.createElement('canvas');
  const rendered = renderWorkspaceToCanvas(offscreen, layers, output, customFonts, assetsMap);
  const blob = await canvasToBlob(offscreen, output.format, output.quality);
  return { blob, width: rendered.width, height: rendered.height };
}

export async function exportCompositeWorkspaceBlob(
  photo: UploadedPhoto,
  layers: WatermarkLayer[],
  output: OutputSettings,
  customFonts: CustomFontRecord[] = []
): Promise<{
  blob: Blob;
  width: number;
  height: number;
}> {
  const [image, assetsMap] = await Promise.all([
    loadImageElement(photo.url),
    preloadLayerAssets(layers),
    ensureAllLayerFontsLoaded(layers, customFonts),
  ]);
  const offscreen = document.createElement('canvas');
  const rendered = renderCompositeWorkspaceToCanvas(
    offscreen,
    image,
    layers,
    output,
    customFonts,
    assetsMap
  );
  const blob = await canvasToBlob(offscreen, output.format, output.quality);
  return { blob, width: rendered.width, height: rendered.height };
}

export async function exportBatchWorkspaceZip(
  photos: UploadedPhoto[],
  layers: WatermarkLayer[],
  output: OutputSettings,
  customFonts: CustomFontRecord[] = [],
  onProgress?: (
    photoId: string,
    status: BatchItemStatus,
    completedCount: number,
    totalCount: number,
    error?: string
  ) => void
): Promise<{ zipBlob: Blob; successCount: number; failCount: number }> {
  const zip = new JSZip();
  const usedNames = new Set<string>();
  let successCount = 0;
  let failCount = 0;

  await Promise.all([
    preloadLayerAssets(layers),
    ensureAllLayerFontsLoaded(layers, customFonts),
  ]);

  for (let i = 0; i < photos.length; i += 1) {
    const photo = photos[i];
    onProgress?.(photo.id, 'processing', successCount + failCount, photos.length);

    try {
      const { blob } = await exportCompositeWorkspaceBlob(photo, layers, output, customFonts);
      const withoutExt = photo.name.replace(/\.[^/.]+$/, '').trim() || 'photo';
      const sanitized = withoutExt
        .replace(/[\\/:*?"<>|]/g, '')
        .replace(/\s+/g, '-')
        .slice(0, 36);
      let filename = `${sanitized || 'photo'}-watermarked.${output.format}`;

      if (usedNames.has(filename)) {
        const dotIdx = filename.lastIndexOf('.');
        const stem = dotIdx > 0 ? filename.slice(0, dotIdx) : filename;
        const ext = dotIdx > 0 ? filename.slice(dotIdx) : '';
        let counter = 2;
        while (usedNames.has(`${stem}-${counter}${ext}`)) {
          counter += 1;
        }
        filename = `${stem}-${counter}${ext}`;
      }

      usedNames.add(filename);
      zip.file(filename, blob);
      successCount += 1;
      onProgress?.(photo.id, 'success', successCount + failCount, photos.length);
    } catch (err) {
      failCount += 1;
      onProgress?.(
        photo.id,
        'error',
        successCount + failCount,
        photos.length,
        err instanceof Error ? err.message : '處理失敗'
      );
    }
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  return { zipBlob, successCount, failCount };
}
