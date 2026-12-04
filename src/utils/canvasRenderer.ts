import {
  FONT_FAMILY_MAP,
  WatermarkConfig,
  computeTiledPositions,
  getMimeType,
  hexToRgba,
  resolveCanvasDimensions,
  supportsTransparency,
  validateWatermarkConfig,
} from './watermarkEngine';

export interface RenderResult {
  width: number;
  height: number;
}

function measureTextBlock(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  fontSize: number,
  fontString: string
): { width: number; height: number; lineHeight: number } {
  ctx.save();
  ctx.font = fontString;
  const lineHeight = Math.round(fontSize * 1.28);
  let maxWidth = 0;

  for (const line of lines) {
    const metrics = ctx.measureText(line || ' ');
    if (metrics.width > maxWidth) {
      maxWidth = metrics.width;
    }
  }
  ctx.restore();

  return {
    width: Math.max(24, Math.ceil(maxWidth)),
    height: Math.max(fontSize, Math.ceil(lines.length * lineHeight)),
    lineHeight,
  };
}

function drawTextLines(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  x: number,
  y: number,
  lineHeight: number
) {
  const totalHeight = (lines.length - 1) * lineHeight;
  const startY = y - totalHeight / 2;

  for (let i = 0; i < lines.length; i += 1) {
    ctx.fillText(lines[i], x, startY + i * lineHeight);
  }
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

  const fontString = `${config.fontWeight} ${config.fontSize}px ${FONT_FAMILY_MAP[config.fontStyle]}`;
  const validation = validateWatermarkConfig(config);
  const lines = validation.valid ? config.text.split('\n') : [''];

  const textBox = measureTextBlock(ctx, lines, config.fontSize, fontString);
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

  // JPEG does not support alpha transparency; fill clean white base when JPG is selected
  if (!supportsTransparency(config.format)) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, dimensions.width, dimensions.height);
  }

  if (!validation.valid) {
    ctx.restore();
    return dimensions;
  }

  ctx.font = fontString;
  ctx.fillStyle = hexToRgba(config.color, config.opacity);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const rad = (config.angle * Math.PI) / 180;
  ctx.translate(dimensions.width / 2, dimensions.height / 2);
  ctx.rotate(rad);

  if (config.mode === 'single') {
    drawTextLines(ctx, lines, 0, 0, textBox.lineHeight);
  } else {
    const positions = computeTiledPositions(
      dimensions.width,
      dimensions.height,
      textBox.width,
      textBox.height,
      config.spacing
    );
    for (const pt of positions) {
      drawTextLines(ctx, lines, pt.x, pt.y, textBox.lineHeight);
    }
  }

  ctx.restore();
  return dimensions;
}

export async function exportWatermarkBlob(config: WatermarkConfig): Promise<{
  blob: Blob;
  width: number;
  height: number;
}> {
  const offscreen = document.createElement('canvas');
  const dimensions = renderWatermarkToCanvas(offscreen, config, { previewScale: 1 });
  const mime = getMimeType(config.format);
  const quality = config.format === 'png' ? undefined : 0.94;

  const blob = await new Promise<Blob>((resolve, reject) => {
    offscreen.toBlob(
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

  return { blob, width: dimensions.width, height: dimensions.height };
}
