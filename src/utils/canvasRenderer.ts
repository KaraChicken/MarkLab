import JSZip from 'jszip';
import {
  WatermarkConfig,
  buildCompositeFilename,
  computeAnchorCenter,
  computeOverlayScaleFactor,
  computeRotatedBox,
  computeTiledPositions,
  getMimeType,
  hexToRgba,
  resolveCanvasDimensions,
  resolveWatermarkFont,
  supportsTransparency,
  validateWatermarkConfig,
} from './watermarkEngine';

export async function ensureWatermarkFontLoaded(
  config: Pick<WatermarkConfig, 'fontStyle' | 'fontWeight' | 'fontSize' | 'text'>
): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts?.load) return;
  const { fontString } = resolveWatermarkFont(config, Math.max(16, config.fontSize));
  const sampleText = `${config.text?.trim() || ''} ClearMark © 授權`;
  try {
    await document.fonts.load(fontString, sampleText);
    await document.fonts.ready;
  } catch {
    // Fallback silently to system fonts if a remote web font fails to load
  }
}

export interface RenderResult {
  width: number;
  height: number;
}

export interface UploadedPhoto {
  id: string;
  name: string;
  url: string;
  width: number;
  height: number;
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
      // Avoid double-casting shadow on fill when stroke already cast it
      if (hasShadow) {
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
      }
    }

    drawLineText(ctx, lines[i], x, lineY, letterSpacing, 'fill');
  }
}

function drawWatermarkLayer(
  ctx: CanvasRenderingContext2D,
  targetWidth: number,
  targetHeight: number,
  config: WatermarkConfig,
  scaleFactor = 1
) {
  const validation = validateWatermarkConfig(config);
  if (!validation.valid) return;

  const effectiveFontSize = Math.max(8, config.fontSize * scaleFactor);
  const effectiveLetterSpacing = config.letterSpacing * scaleFactor;
  const effectiveStrokeWidth = config.strokeWidth * scaleFactor;
  const effectiveMargin = config.margin * scaleFactor;
  const effectiveSpacing = config.spacing * scaleFactor;

  const { fontString } = resolveWatermarkFont(config, effectiveFontSize);
  const lines = config.text.split('\n');
  const textBox = measureTextBlock(ctx, lines, effectiveFontSize, fontString, effectiveLetterSpacing);

  ctx.save();
  ctx.font = fontString;
  ctx.fillStyle = hexToRgba(config.color, config.opacity);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const hasStroke = effectiveStrokeWidth > 0;
  if (hasStroke) {
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.lineWidth = effectiveStrokeWidth * 2;
    ctx.strokeStyle = hexToRgba(config.strokeColor, config.opacity);
  }

  const shadowColor = `rgba(0, 0, 0, ${Math.min(0.65, 0.38 * config.opacity)})`;
  const shadowBlur = Math.max(4, effectiveFontSize * 0.14);
  const shadowOffsetY = Math.max(2, effectiveFontSize * 0.05);

  const rad = (config.angle * Math.PI) / 180;

  if (config.mode === 'single') {
    const rotated = computeRotatedBox(textBox.width, textBox.height, config.angle);
    const anchor = computeAnchorCenter(
      targetWidth,
      targetHeight,
      rotated.width,
      rotated.height,
      config.position,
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
      config.shadowEnabled,
      shadowColor,
      shadowBlur,
      shadowOffsetY
    );
  } else {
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
        config.shadowEnabled,
        shadowColor,
        shadowBlur,
        shadowOffsetY
      );
    }
  }

  ctx.restore();
}

export function renderWatermarkToCanvas(
  canvas: HTMLCanvasElement,
  config: WatermarkConfig,
  options?: { previewScale?: number }
): RenderResult {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { width: 800, height: 600 };
  }

  const { fontString } = resolveWatermarkFont(config, config.fontSize);
  const validation = validateWatermarkConfig(config);
  const lines = validation.valid ? config.text.split('\n') : [''];

  const textBox = measureTextBlock(
    ctx,
    lines,
    config.fontSize,
    fontString,
    config.letterSpacing
  );
  const dimensions = resolveCanvasDimensions(
    config.canvasPreset,
    textBox,
    config.angle,
    config.mode
  );

  const scale = options?.previewScale ?? 1;
  const targetWidth = Math.max(1, Math.round(dimensions.width * scale));
  const targetHeight = Math.max(1, Math.round(dimensions.height * scale));

  if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
    canvas.width = targetWidth;
    canvas.height = targetHeight;
  }

  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, dimensions.width, dimensions.height);

  if (!supportsTransparency(config.format)) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, dimensions.width, dimensions.height);
  }

  if (validation.valid) {
    drawWatermarkLayer(ctx, dimensions.width, dimensions.height, config, 1);
  }

  ctx.restore();
  return dimensions;
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('無法載入圖片'));
    img.src = src;
  });
}

export function renderCompositeToCanvas(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  config: WatermarkConfig,
  options?: { maxPreviewDimension?: number }
): RenderResult {
  const ctx = canvas.getContext('2d');
  const naturalW = Math.max(1, image.naturalWidth || image.width);
  const naturalH = Math.max(1, image.naturalHeight || image.height);

  let drawW = naturalW;
  let drawH = naturalH;

  if (options?.maxPreviewDimension) {
    const maxDim = Math.max(naturalW, naturalH);
    if (maxDim > options.maxPreviewDimension) {
      const ratio = options.maxPreviewDimension / maxDim;
      drawW = Math.max(1, Math.round(naturalW * ratio));
      drawH = Math.max(1, Math.round(naturalH * ratio));
    }
  }

  if (canvas.width !== drawW || canvas.height !== drawH) {
    canvas.width = drawW;
    canvas.height = drawH;
  }

  if (!ctx) return { width: naturalW, height: naturalH };

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, drawW, drawH);

  if (!supportsTransparency(config.format)) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, drawW, drawH);
  }

  ctx.drawImage(image, 0, 0, drawW, drawH);

  const exportScale = computeOverlayScaleFactor(naturalW, naturalH);
  const previewRatio = drawW / naturalW;
  drawWatermarkLayer(ctx, drawW, drawH, config, exportScale * previewRatio);

  ctx.restore();
  return { width: naturalW, height: naturalH };
}

async function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: WatermarkConfig['format']
): Promise<Blob> {
  const mime = getMimeType(format);
  const quality = format === 'png' ? undefined : 0.94;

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
      quality
    );
  });
}

export async function exportWatermarkBlob(config: WatermarkConfig): Promise<{
  blob: Blob;
  width: number;
  height: number;
}> {
  await ensureWatermarkFontLoaded(config);
  const offscreen = document.createElement('canvas');
  const dimensions = renderWatermarkToCanvas(offscreen, config, { previewScale: 1 });
  const blob = await canvasToBlob(offscreen, config.format);
  return { blob, width: dimensions.width, height: dimensions.height };
}

export async function exportCompositeBlob(
  photo: UploadedPhoto,
  config: WatermarkConfig
): Promise<{
  blob: Blob;
  width: number;
  height: number;
}> {
  const [image] = await Promise.all([
    loadImageElement(photo.url),
    ensureWatermarkFontLoaded(config),
  ]);
  const offscreen = document.createElement('canvas');
  const dimensions = renderCompositeToCanvas(offscreen, image, config);
  const blob = await canvasToBlob(offscreen, config.format);
  return { blob, width: dimensions.width, height: dimensions.height };
}

export async function exportBatchCompositeZip(
  photos: UploadedPhoto[],
  config: WatermarkConfig
): Promise<Blob> {
  const zip = new JSZip();
  const usedNames = new Set<string>();

  for (const photo of photos) {
    const { blob } = await exportCompositeBlob(photo, config);
    let filename = buildCompositeFilename(photo.name, config.format);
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
  }

  return zip.generateAsync({ type: 'blob' });
}
