import JSZip from 'jszip';
import {
  CustomFontRecord,
  OutputSettings,
  WatermarkLayer,
} from '../utils/layersEngine';
import {
  DrawableImageSource,
  computeCompositeRenderSizing,
  renderCompositeSceneToContext,
} from '../utils/canvasDrawCore';
import { restoreCustomFonts } from '../utils/fontLoader';
import { buildCompositeFilename, getMimeType } from '../utils/watermarkEngine';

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
  bitmap: ImageBitmap;
}

interface WorkerFinalizeMessage {
  type: 'finalize';
}

interface WorkerCancelMessage {
  type: 'cancel';
}

type WorkerInMessage =
  | WorkerInitMessage
  | WorkerProcessPhotoMessage
  | WorkerFinalizeMessage
  | WorkerCancelMessage;

interface WorkerScopeMinimal {
  fonts?: FontFaceSet;
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
  addEventListener: (type: 'message', listener: (ev: MessageEvent<WorkerInMessage>) => void) => void;
}

const ctxScope = self as unknown as WorkerScopeMinimal;

let currentLayers: WatermarkLayer[] = [];
let currentOutput: OutputSettings | null = null;
let currentCustomFonts: CustomFontRecord[] = [];
const logoBitmaps = new Map<string, DrawableImageSource>();
const usedNames = new Set<string>();
let zip: JSZip | null = null;
let reusableCanvas: OffscreenCanvas | null = null;
let cancelled = false;

function cleanupWorkerMemory(): void {
  logoBitmaps.forEach((bmp) => {
    if ('close' in bmp && typeof bmp.close === 'function') {
      bmp.close();
    }
  });
  logoBitmaps.clear();
  usedNames.clear();
  zip = null;
  if (reusableCanvas) {
    reusableCanvas.width = 0;
    reusableCanvas.height = 0;
    reusableCanvas = null;
  }
}

function resolveUniqueZipFilename(originalName: string, format: OutputSettings['format']): string {
  let filename = buildCompositeFilename(originalName, format);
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
  return filename;
}

ctxScope.addEventListener('message', async (event: MessageEvent<WorkerInMessage>) => {
  const msg = event.data;

  if (msg.type === 'cancel') {
    cancelled = true;
    cleanupWorkerMemory();
    ctxScope.postMessage({ type: 'cancelled' });
    return;
  }

  if (msg.type === 'init') {
    cancelled = false;
    cleanupWorkerMemory();
    currentLayers = msg.layers;
    currentOutput = msg.output;
    currentCustomFonts = msg.customFonts;
    zip = new JSZip();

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
    if (cancelled || !currentOutput || !zip) {
      msg.bitmap.close();
      return;
    }

    try {
      const sizing = computeCompositeRenderSizing(
        msg.bitmap.width,
        msg.bitmap.height,
        currentOutput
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
        logoBitmaps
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
      const filename = resolveUniqueZipFilename(msg.name, currentOutput.format);
      zip.file(filename, arrayBuffer);

      ctxScope.postMessage({ type: 'photo-done', photoId: msg.photoId });
    } catch (err) {
      ctxScope.postMessage({
        type: 'photo-error',
        photoId: msg.photoId,
        error: err instanceof Error ? err.message : '處理失敗',
      });
    } finally {
      msg.bitmap.close();
    }
    return;
  }

  if (msg.type === 'finalize') {
    if (cancelled || !zip) {
      cleanupWorkerMemory();
      return;
    }
    try {
      const buffer = await zip.generateAsync({
        type: 'arraybuffer',
        compression: 'DEFLATE',
        compressionOptions: { level: 3 },
      });
      cleanupWorkerMemory();
      ctxScope.postMessage({ type: 'done', zipBuffer: buffer }, [buffer]);
    } catch (err) {
      cleanupWorkerMemory();
      ctxScope.postMessage({
        type: 'fatal-error',
        error: err instanceof Error ? err.message : 'ZIP 打包失敗',
      });
    }
  }
});
