import {
  CustomFontRecord,
  ImageCropRect,
  OutputSettings,
  QuarterRotation,
  WatermarkLayer,
} from '../utils/layersEngine';
import {
  DrawableImageSource,
  ImageSourceTransform,
  computeCompositeRenderSizing,
  renderCompositeSceneToContext,
} from '../utils/canvasDrawCore';
import { restoreCustomFonts } from '../utils/fontLoader';
import { getMimeType } from '../utils/watermarkEngine';

interface WorkerInitMessage {
  type: 'init';
  layers: WatermarkLayer[];
  output: OutputSettings;
  customFonts: CustomFontRecord[];
  logos: { url: string; bitmap: ImageBitmap }[];
}

interface WorkerProcessPhotoMessage {
  type: 'process';
  photoId: string;
  name: string;
  index: number;
  bitmap: ImageBitmap;
  crop?: ImageCropRect;
  sourceRotation?: QuarterRotation;
}

interface WorkerDisposeMessage {
  type: 'dispose';
}

type WorkerInMessage =
  | WorkerInitMessage
  | WorkerProcessPhotoMessage
  | WorkerDisposeMessage;

interface WorkerScopeMinimal {
  fonts?: FontFaceSet;
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
  addEventListener: (
    type: 'message',
    listener: (ev: MessageEvent<WorkerInMessage>) => void
  ) => void;
}

const ctxScope = self as unknown as WorkerScopeMinimal;

let currentLayers: WatermarkLayer[] = [];
let currentOutput: OutputSettings | null = null;
let currentCustomFonts: CustomFontRecord[] = [];
const logoBitmaps = new Map<string, DrawableImageSource>();
let reusableCanvas: OffscreenCanvas | null = null;
let disposed = false;

function cleanupWorkerMemory(): void {
  logoBitmaps.forEach((bmp) => {
    if ('close' in bmp && typeof bmp.close === 'function') {
      bmp.close();
    }
  });
  logoBitmaps.clear();
  if (reusableCanvas) {
    reusableCanvas.width = 0;
    reusableCanvas.height = 0;
    reusableCanvas = null;
  }
}

ctxScope.addEventListener('message', async (event: MessageEvent<WorkerInMessage>) => {
  const msg = event.data;

  if (msg.type === 'dispose') {
    disposed = true;
    cleanupWorkerMemory();
    return;
  }

  if (msg.type === 'init') {
    disposed = false;
    cleanupWorkerMemory();
    currentLayers = msg.layers;
    currentOutput = msg.output;
    currentCustomFonts = msg.customFonts;

    for (const logo of msg.logos) {
      logoBitmaps.set(logo.url, logo.bitmap);
    }

    if (currentCustomFonts.length > 0 && ctxScope.fonts) {
      await restoreCustomFonts(currentCustomFonts, ctxScope.fonts);
    }

    ctxScope.postMessage({ type: 'ready' });
    return;
  }

  if (msg.type === 'process') {
    if (disposed || !currentOutput) {
      msg.bitmap.close();
      return;
    }

    try {
      const photoTransform: ImageSourceTransform | undefined =
        msg.crop || Boolean(msg.sourceRotation)
          ? { crop: msg.crop, sourceRotation: msg.sourceRotation }
          : undefined;

      const sizing = computeCompositeRenderSizing(
        msg.bitmap.width,
        msg.bitmap.height,
        currentOutput,
        { photoTransform }
      );

      if (!reusableCanvas) {
        reusableCanvas = new OffscreenCanvas(sizing.drawWidth, sizing.drawHeight);
      } else if (
        reusableCanvas.width !== sizing.drawWidth ||
        reusableCanvas.height !== sizing.drawHeight
      ) {
        reusableCanvas.width = sizing.drawWidth;
        reusableCanvas.height = sizing.drawHeight;
      }

      const offCtx = reusableCanvas.getContext('2d');
      if (!offCtx) {
        throw new Error('Worker 無法建立 OffscreenCanvas 繪圖環境');
      }

      renderCompositeSceneToContext(
        offCtx,
        msg.bitmap,
        sizing.drawWidth,
        sizing.drawHeight,
        sizing.scaleFactor,
        currentLayers,
        currentOutput,
        currentCustomFonts,
        logoBitmaps,
        undefined,
        photoTransform
      );

      const mime = getMimeType(currentOutput.format);
      const effectiveQuality =
        currentOutput.format === 'png'
          ? undefined
          : Math.min(1, Math.max(0.1, currentOutput.quality));

      const blob = await reusableCanvas.convertToBlob({
        type: mime,
        quality: effectiveQuality,
      });

      const arrayBuffer = await blob.arrayBuffer();
      ctxScope.postMessage(
        {
          type: 'photo-done',
          photoId: msg.photoId,
          index: msg.index,
          name: msg.name,
          buffer: arrayBuffer,
        },
        [arrayBuffer]
      );
    } catch (err) {
      ctxScope.postMessage({
        type: 'photo-error',
        photoId: msg.photoId,
        error: err instanceof Error ? err.message : '圖片渲染處理失敗',
      });
    } finally {
      msg.bitmap.close();
    }
  }
});
