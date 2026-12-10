import {
  BatchItemStatus,
  CustomFontRecord,
  ImageWatermarkLayer,
  LayerHitBox,
  OutputSettings,
  TextWatermarkLayer,
  WatermarkLayer,
} from './layersEngine';
import {
  hasLoadedFontKey,
  markLoadedFontKey,
  resolveLayerFontString,
  restoreCustomFonts,
} from './fontLoader';
import {
  DrawableImageSource,
  PreviewOverlayOptions,
  RenderResult,
  applyLiveLayerOverride,
  computeCompositeRenderSizing,
  drawPreviewSelectionOverlay,
  drawSingleWatermarkLayer,
  renderCompositeSceneToContext,
  resolveWorkspaceCanvasBounds,
} from './canvasDrawCore';
import { buildCompositeFilename, getMimeType, supportsTransparency } from './watermarkEngine';

export type { PreviewOverlayOptions, RenderResult };

export interface UploadedPhoto {
  id: string;
  name: string;
  url: string;
  thumbUrl: string;
  width: number;
  height: number;
  status?: BatchItemStatus;
  error?: string;
}

const MAX_IMAGE_CACHE_SIZE = 40;
const imageElementCache = new Map<string, HTMLImageElement>();
const pendingImageLoads = new Map<string, Promise<HTMLImageElement>>();

export function getImageCacheSize(): number {
  return imageElementCache.size;
}

export function evictCachedImage(src: string): void {
  imageElementCache.delete(src);
  pendingImageLoads.delete(src);
}

export function clearStaleImageCache(activeUrls: Set<string>): number {
  let evicted = 0;
  for (const key of Array.from(imageElementCache.keys())) {
    if (!activeUrls.has(key)) {
      imageElementCache.delete(key);
      evicted += 1;
    }
  }
  return evicted;
}

function setCachedImageLru(src: string, img: HTMLImageElement): void {
  if (imageElementCache.has(src)) {
    imageElementCache.delete(src);
  } else if (imageElementCache.size >= MAX_IMAGE_CACHE_SIZE) {
    const oldestKey = imageElementCache.keys().next().value;
    if (oldestKey !== undefined) {
      imageElementCache.delete(oldestKey);
    }
  }
  imageElementCache.set(src, img);
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  const cached = imageElementCache.get(src);
  if (cached && cached.complete && cached.naturalWidth > 0) {
    setCachedImageLru(src, cached);
    return Promise.resolve(cached);
  }

  const inflight = pendingImageLoads.get(src);
  if (inflight) {
    return inflight;
  }

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      pendingImageLoads.delete(src);
      setCachedImageLru(src, img);
      resolve(img);
    };
    img.onerror = () => {
      pendingImageLoads.delete(src);
      reject(new Error('無法載入圖片'));
    };
    img.src = src;
  });

  pendingImageLoads.set(src, promise);
  return promise;
}

/**
 * Generates a compact thumbnail Object URL (max 96x96) so large batch filmstrips
 * avoid decoding dozens of multi-megapixel photos inside the DOM.
 */
export async function createPhotoThumbnailUrl(
  img: HTMLImageElement,
  fallbackUrl: string,
  maxSize = 96
): Promise<string> {
  try {
    const nw = Math.max(1, img.naturalWidth || img.width);
    const nh = Math.max(1, img.naturalHeight || img.height);
    const scale = Math.min(1, maxSize / Math.max(nw, nh));
    const tw = Math.max(24, Math.round(nw * scale));
    const th = Math.max(24, Math.round(nh * scale));

    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = tw;
    thumbCanvas.height = th;
    const ctx = thumbCanvas.getContext('2d');
    if (!ctx) return fallbackUrl;

    ctx.drawImage(img, 0, 0, tw, th);
    const blob = await new Promise<Blob | null>((resolve) =>
      thumbCanvas.toBlob((b) => resolve(b), 'image/jpeg', 0.78)
    );
    thumbCanvas.width = 0;
    thumbCanvas.height = 0;
    return blob ? URL.createObjectURL(blob) : fallbackUrl;
  } catch {
    return fallbackUrl;
  }
}

export async function preloadLayerAssets(
  layers: WatermarkLayer[]
): Promise<Map<string, HTMLImageElement>> {
  const result = new Map<string, HTMLImageElement>();
  const uniqueUrls = Array.from(
    new Set(
      layers
        .filter((l): l is ImageWatermarkLayer => l.type === 'image' && Boolean(l.imageDataUrl))
        .map((l) => l.imageDataUrl)
    )
  );

  await Promise.all(
    uniqueUrls.map(async (url) => {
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
  const pendingLoads: Promise<unknown>[] = [];

  for (const layer of textLayers) {
    const { fontString } = resolveLayerFontString(
      layer,
      Math.max(16, layer.fontSize),
      customFonts
    );
    const sampleText = `${layer.text?.trim() || ''} ClearMark © 授權`;
    const cacheKey = `${fontString}|${sampleText}`;
    if (hasLoadedFontKey(cacheKey)) continue;

    pendingLoads.push(
      document.fonts
        .load(fontString, sampleText)
        .then(() => markLoadedFontKey(cacheKey))
        .catch(() => {
          // Fallback gracefully to system fonts
        })
    );
  }

  if (pendingLoads.length > 0) {
    await Promise.all(pendingLoads);
    try {
      await document.fonts.ready;
    } catch {
      // Ignore
    }
  }
}

/**
 * Standalone incremental Canvas Renderer Engine (P0/P3):
 * - Caches static base scene + below/above layer split buffers offscreen
 * - Separates watermark scene rendering from selection overlay drawing
 * - Supports live ref-based drag/resize overrides with zero React state churn
 */
export class CanvasPreviewEngine {
  private sceneCanvas: HTMLCanvasElement;
  private belowCanvas: HTMLCanvasElement;
  private aboveCanvas: HTMLCanvasElement;

  private lastSceneKey = '';
  private cachedSceneHitBoxes: LayerHitBox[] = [];
  private cachedSceneDimensions = { width: 1024, height: 768 };

  private lastDragKey = '';
  private cachedDragPrefixHitBoxes: LayerHitBox[] = [];
  private cachedDragSuffixHitBoxes: LayerHitBox[] = [];

  constructor() {
    this.sceneCanvas = document.createElement('canvas');
    this.belowCanvas = document.createElement('canvas');
    this.aboveCanvas = document.createElement('canvas');
  }

  public invalidate(): void {
    this.lastSceneKey = '';
    this.lastDragKey = '';
  }

  public dispose(): void {
    this.invalidate();
    this.sceneCanvas.width = 0;
    this.sceneCanvas.height = 0;
    this.belowCanvas.width = 0;
    this.belowCanvas.height = 0;
    this.aboveCanvas.width = 0;
    this.aboveCanvas.height = 0;
  }

  public render(params: {
    canvas: HTMLCanvasElement;
    layers: WatermarkLayer[];
    output: OutputSettings;
    customFonts: CustomFontRecord[];
    assetsMap: Map<string, HTMLImageElement>;
    photo?: { url: string; element: HTMLImageElement } | null;
    overlay?: PreviewOverlayOptions;
    liveOverrides?: Map<string, Partial<WatermarkLayer>>;
    dragLayerId?: string | null;
    minPreviewDimension?: number;
    maxPreviewDimension?: number;
  }): RenderResult {
    const {
      canvas,
      layers,
      output,
      customFonts,
      assetsMap,
      photo,
      overlay,
      liveOverrides,
      dragLayerId,
      minPreviewDimension,
      maxPreviewDimension,
    } = params;

    const targetCtx = canvas.getContext('2d');
    if (!targetCtx) {
      return { width: 1024, height: 768, hitBoxes: [] };
    }

    const customFontSig = customFonts.map((f) => f.id).join(',');
    const outputSig = `${output.canvasPreset}|${output.customWidth}|${output.customHeight}|${output.format}`;

    // Determine canvas pixel dimensions & render scale
    let drawW: number;
    let drawH: number;
    let exportWidth: number;
    let exportHeight: number;
    let scaleFactor: number;

    if (photo) {
      const sizing = computeCompositeRenderSizing(
        photo.element.naturalWidth || photo.element.width,
        photo.element.naturalHeight || photo.element.height,
        output,
        { minPreviewDimension, maxPreviewDimension }
      );
      drawW = sizing.drawWidth;
      drawH = sizing.drawHeight;
      exportWidth = sizing.targetWidth;
      exportHeight = sizing.targetHeight;
      scaleFactor = sizing.scaleFactor;
    } else {
      const bounds = resolveWorkspaceCanvasBounds(targetCtx, layers, output, customFonts);
      drawW = bounds.width;
      drawH = bounds.height;
      exportWidth = bounds.width;
      exportHeight = bounds.height;
      scaleFactor = 1;
    }

    if (canvas.width !== drawW || canvas.height !== drawH) {
      canvas.width = drawW;
      canvas.height = drawH;
    }

    const activeOverrideLayerId =
      dragLayerId && liveOverrides?.has(dragLayerId) ? dragLayerId : null;

    // Fast incremental drag/resize path: reuse offscreen below/above layer buffers
    if (activeOverrideLayerId) {
      const dragIdx = layers.findIndex((l) => l.id === activeOverrideLayerId);
      if (dragIdx !== -1) {
        const staticLayersSig = layers
          .map((l, idx) => (idx === dragIdx ? `DRAG:${l.id}` : JSON.stringify(l)))
          .join('|');
        const dragKey = `${photo?.url ?? 'none'}|${drawW}x${drawH}|${outputSig}|${customFontSig}|${assetsMap.size}|${staticLayersSig}`;

        if (this.lastDragKey !== dragKey) {
          this.rebuildIncrementalDragBuffers({
            layers,
            dragIdx,
            drawW,
            drawH,
            scaleFactor,
            output,
            customFonts,
            assetsMap,
            photoElement: photo?.element,
          });
          this.lastDragKey = dragKey;
        }

        targetCtx.save();
        targetCtx.setTransform(1, 0, 0, 1, 0, 0);
        targetCtx.clearRect(0, 0, drawW, drawH);
        targetCtx.drawImage(this.belowCanvas, 0, 0);

        const activeLayer = applyLiveLayerOverride(layers[dragIdx], liveOverrides);
        const activeHitBox = drawSingleWatermarkLayer(
          targetCtx,
          drawW,
          drawH,
          activeLayer,
          customFonts,
          assetsMap,
          scaleFactor
        );

        targetCtx.drawImage(this.aboveCanvas, 0, 0);

        const combinedHitBoxes = [
          ...this.cachedDragPrefixHitBoxes,
          ...(activeHitBox ? [activeHitBox] : []),
          ...this.cachedDragSuffixHitBoxes,
        ];
        drawPreviewSelectionOverlay(targetCtx, drawW, drawH, combinedHitBoxes, overlay);
        targetCtx.restore();

        return {
          width: exportWidth,
          height: exportHeight,
          hitBoxes: combinedHitBoxes,
        };
      }
    }

    // Standard / Selection-only path: cache entire scene offscreen when layer data is unchanged
    const sceneKey = `${photo?.url ?? 'none'}|${drawW}x${drawH}|${outputSig}|${customFontSig}|${assetsMap.size}|${JSON.stringify(layers)}`;

    if (this.lastSceneKey !== sceneKey) {
      if (this.sceneCanvas.width !== drawW || this.sceneCanvas.height !== drawH) {
        this.sceneCanvas.width = drawW;
        this.sceneCanvas.height = drawH;
      }
      const sceneCtx = this.sceneCanvas.getContext('2d');
      if (sceneCtx) {
        if (photo) {
          this.cachedSceneHitBoxes = renderCompositeSceneToContext(
            sceneCtx,
            photo.element,
            drawW,
            drawH,
            scaleFactor,
            layers,
            output,
            customFonts,
            assetsMap
          );
        } else {
          sceneCtx.save();
          sceneCtx.setTransform(1, 0, 0, 1, 0, 0);
          sceneCtx.clearRect(0, 0, drawW, drawH);
          if (!supportsTransparency(output.format)) {
            sceneCtx.fillStyle = '#FFFFFF';
            sceneCtx.fillRect(0, 0, drawW, drawH);
          }
          const boxes: LayerHitBox[] = [];
          for (const layer of layers) {
            const hb = drawSingleWatermarkLayer(
              sceneCtx,
              drawW,
              drawH,
              layer,
              customFonts,
              assetsMap,
              1
            );
            if (hb) boxes.push(hb);
          }
          sceneCtx.restore();
          this.cachedSceneHitBoxes = boxes;
        }
        this.cachedSceneDimensions = { width: exportWidth, height: exportHeight };
        this.lastSceneKey = sceneKey;
      }
    }

    targetCtx.save();
    targetCtx.setTransform(1, 0, 0, 1, 0, 0);
    targetCtx.clearRect(0, 0, drawW, drawH);
    targetCtx.drawImage(this.sceneCanvas, 0, 0);
    drawPreviewSelectionOverlay(
      targetCtx,
      drawW,
      drawH,
      this.cachedSceneHitBoxes,
      overlay
    );
    targetCtx.restore();

    return {
      width: this.cachedSceneDimensions.width,
      height: this.cachedSceneDimensions.height,
      hitBoxes: this.cachedSceneHitBoxes,
    };
  }

  private rebuildIncrementalDragBuffers(params: {
    layers: WatermarkLayer[];
    dragIdx: number;
    drawW: number;
    drawH: number;
    scaleFactor: number;
    output: OutputSettings;
    customFonts: CustomFontRecord[];
    assetsMap: Map<string, HTMLImageElement>;
    photoElement?: HTMLImageElement;
  }): void {
    const {
      layers,
      dragIdx,
      drawW,
      drawH,
      scaleFactor,
      output,
      customFonts,
      assetsMap,
      photoElement,
    } = params;

    if (this.belowCanvas.width !== drawW || this.belowCanvas.height !== drawH) {
      this.belowCanvas.width = drawW;
      this.belowCanvas.height = drawH;
    }
    if (this.aboveCanvas.width !== drawW || this.aboveCanvas.height !== drawH) {
      this.aboveCanvas.width = drawW;
      this.aboveCanvas.height = drawH;
    }

    const belowCtx = this.belowCanvas.getContext('2d');
    const aboveCtx = this.aboveCanvas.getContext('2d');
    const prefixBoxes: LayerHitBox[] = [];
    const suffixBoxes: LayerHitBox[] = [];

    if (belowCtx) {
      belowCtx.save();
      belowCtx.setTransform(1, 0, 0, 1, 0, 0);
      belowCtx.clearRect(0, 0, drawW, drawH);
      if (!supportsTransparency(output.format)) {
        belowCtx.fillStyle = '#FFFFFF';
        belowCtx.fillRect(0, 0, drawW, drawH);
      }
      if (photoElement) {
        belowCtx.drawImage(photoElement, 0, 0, drawW, drawH);
      }
      for (let i = 0; i < dragIdx; i += 1) {
        const hb = drawSingleWatermarkLayer(
          belowCtx,
          drawW,
          drawH,
          layers[i],
          customFonts,
          assetsMap,
          scaleFactor
        );
        if (hb) prefixBoxes.push(hb);
      }
      belowCtx.restore();
    }

    if (aboveCtx) {
      aboveCtx.save();
      aboveCtx.setTransform(1, 0, 0, 1, 0, 0);
      aboveCtx.clearRect(0, 0, drawW, drawH);
      for (let i = dragIdx + 1; i < layers.length; i += 1) {
        const hb = drawSingleWatermarkLayer(
          aboveCtx,
          drawW,
          drawH,
          layers[i],
          customFonts,
          assetsMap,
          scaleFactor
        );
        if (hb) suffixBoxes.push(hb);
      }
      aboveCtx.restore();
    }

    this.cachedDragPrefixHitBoxes = prefixBoxes;
    this.cachedDragSuffixHitBoxes = suffixBoxes;
  }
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
  const sizing = computeCompositeRenderSizing(
    image.naturalWidth || image.width,
    image.naturalHeight || image.height,
    output,
    options
  );

  if (canvas.width !== sizing.drawWidth || canvas.height !== sizing.drawHeight) {
    canvas.width = sizing.drawWidth;
    canvas.height = sizing.drawHeight;
  }

  if (!ctx) {
    return { width: sizing.targetWidth, height: sizing.targetHeight, hitBoxes: [] };
  }

  const hitBoxes = renderCompositeSceneToContext(
    ctx,
    image,
    sizing.drawWidth,
    sizing.drawHeight,
    sizing.scaleFactor,
    layers,
    output,
    customFonts,
    assetsMap
  );

  drawPreviewSelectionOverlay(ctx, sizing.drawWidth, sizing.drawHeight, hitBoxes, options);

  return {
    width: sizing.targetWidth,
    height: sizing.targetHeight,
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
  try {
    const rendered = renderWorkspaceToCanvas(offscreen, layers, output, customFonts, assetsMap);
    const blob = await canvasToBlob(offscreen, output.format, output.quality);
    return { blob, width: rendered.width, height: rendered.height };
  } finally {
    offscreen.width = 0;
    offscreen.height = 0;
  }
}

export async function exportCompositeWorkspaceBlob(
  photo: UploadedPhoto,
  layers: WatermarkLayer[],
  output: OutputSettings,
  customFonts: CustomFontRecord[] = [],
  preloadedAssets?: Map<string, HTMLImageElement>
): Promise<{
  blob: Blob;
  width: number;
  height: number;
}> {
  const [image, assetsMap] = await Promise.all([
    loadImageElement(photo.url),
    preloadedAssets ? Promise.resolve(preloadedAssets) : preloadLayerAssets(layers),
    ensureAllLayerFontsLoaded(layers, customFonts),
  ]);
  const offscreen = document.createElement('canvas');
  try {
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
  } finally {
    offscreen.width = 0;
    offscreen.height = 0;
  }
}

async function imageElementToBitmap(img: HTMLImageElement): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(img);
  } catch {
    // Fallback for SVGs where direct createImageBitmap fails: rasterize via tiny canvas
    const w = Math.max(1, img.naturalWidth || img.width || 512);
    const h = Math.max(1, img.naturalHeight || img.height || 512);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0, w, h);
    }
    try {
      return await createImageBitmap(c);
    } finally {
      c.width = 0;
      c.height = 0;
    }
  }
}

async function exportBatchWithWorker(params: {
  photos: UploadedPhoto[];
  layers: WatermarkLayer[];
  output: OutputSettings;
  customFonts: CustomFontRecord[];
  assetsMap: Map<string, HTMLImageElement>;
  signal?: AbortSignal;
  onProgress?: (
    photoId: string,
    status: BatchItemStatus,
    completedCount: number,
    totalCount: number,
    error?: string
  ) => void;
}): Promise<{ zipBlob: Blob; successCount: number; failCount: number }> {
  const { photos, layers, output, customFonts, assetsMap, signal, onProgress } = params;

  const worker = new Worker(
    new URL('../workers/batchExport.worker.ts', import.meta.url),
    { type: 'module' }
  );

  let successCount = 0;
  let failCount = 0;

  try {
    const logoEntries: { url: string; bitmap: ImageBitmap }[] = [];
    for (const [url, img] of assetsMap.entries()) {
      const bitmap = await imageElementToBitmap(img);
      logoEntries.push({ url, bitmap });
    }

    const waitForMessage = <T extends { type: string }>(
      matcher: (msg: T) => boolean
    ): Promise<T> =>
      new Promise<T>((resolve, reject) => {
        const onAbort = () => {
          worker.postMessage({ type: 'cancel' });
          reject(new DOMException('批次處理已取消', 'AbortError'));
        };
        if (signal?.aborted) {
          onAbort();
          return;
        }
        signal?.addEventListener('abort', onAbort, { once: true });

        const onMessage = (ev: MessageEvent<T>) => {
          if (matcher(ev.data)) {
            cleanup();
            resolve(ev.data);
          } else if (ev.data.type === 'fatal-error') {
            cleanup();
            reject(
              new Error((ev.data as unknown as { error?: string }).error || 'Worker 錯誤')
            );
          }
        };
        const onError = (err: ErrorEvent) => {
          cleanup();
          reject(new Error(err.message || 'Worker 執行失敗'));
        };
        const cleanup = () => {
          signal?.removeEventListener('abort', onAbort);
          worker.removeEventListener('message', onMessage);
          worker.removeEventListener('error', onError);
        };
        worker.addEventListener('message', onMessage);
        worker.addEventListener('error', onError);
      });

    const readyPromise = waitForMessage<{ type: string }>((m) => m.type === 'ready');
    worker.postMessage(
      {
        type: 'init',
        layers,
        output,
        customFonts,
        logos: logoEntries,
      },
      logoEntries.map((l) => l.bitmap)
    );
    await readyPromise;

    for (const photo of photos) {
      if (signal?.aborted) {
        throw new DOMException('批次處理已取消', 'AbortError');
      }

      onProgress?.(photo.id, 'processing', successCount + failCount, photos.length);

      try {
        const response = await fetch(photo.url, { signal });
        const blob = await response.blob();
        const photoBitmap = await createImageBitmap(blob);

        const resultPromise = waitForMessage<{
          type: string;
          photoId?: string;
          error?: string;
        }>((m) => (m.type === 'photo-done' || m.type === 'photo-error') && m.photoId === photo.id);

        worker.postMessage(
          {
            type: 'process',
            photoId: photo.id,
            name: photo.name,
            bitmap: photoBitmap,
          },
          [photoBitmap]
        );

        const result = await resultPromise;
        if (result.type === 'photo-done') {
          successCount += 1;
          onProgress?.(photo.id, 'success', successCount + failCount, photos.length);
        } else {
          failCount += 1;
          onProgress?.(
            photo.id,
            'error',
            successCount + failCount,
            photos.length,
            result.error || '處理失敗'
          );
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          throw err;
        }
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

    if (signal?.aborted) {
      throw new DOMException('批次處理已取消', 'AbortError');
    }

    const donePromise = waitForMessage<{ type: 'done'; zipBuffer: ArrayBuffer }>(
      (m) => m.type === 'done'
    );
    worker.postMessage({ type: 'finalize' });
    const doneMsg = await donePromise;

    return {
      zipBlob: new Blob([doneMsg.zipBuffer], { type: 'application/zip' }),
      successCount,
      failCount,
    };
  } finally {
    worker.terminate();
  }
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
  ) => void,
  signal?: AbortSignal
): Promise<{ zipBlob: Blob; successCount: number; failCount: number }> {
  const [assetsMap] = await Promise.all([
    preloadLayerAssets(layers),
    ensureAllLayerFontsLoaded(layers, customFonts),
  ]);

  if (signal?.aborted) {
    throw new DOMException('批次處理已取消', 'AbortError');
  }

  // Prefer off-main-thread Web Worker + OffscreenCanvas when available
  const supportsWorkerBatch =
    typeof Worker !== 'undefined' &&
    typeof OffscreenCanvas !== 'undefined' &&
    typeof createImageBitmap === 'function' &&
    'convertToBlob' in OffscreenCanvas.prototype;

  if (supportsWorkerBatch) {
    try {
      return await exportBatchWithWorker({
        photos,
        layers,
        output,
        customFonts,
        assetsMap,
        signal,
        onProgress,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      // Fall back cleanly to chunked main-thread export if Worker environment blocks execution
    }
  }

  // Lazy-load JSZip only when needed (P2)
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const usedNames = new Set<string>();
  let successCount = 0;
  let failCount = 0;

  for (let i = 0; i < photos.length; i += 1) {
    if (signal?.aborted) {
      throw new DOMException('批次處理已取消', 'AbortError');
    }

    const photo = photos[i];
    onProgress?.(photo.id, 'processing', successCount + failCount, photos.length);

    try {
      const { blob } = await exportCompositeWorkspaceBlob(
        photo,
        layers,
        output,
        customFonts,
        assetsMap
      );
      let filename = buildCompositeFilename(photo.name, output.format);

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

    // Yield to browser UI thread between heavy frames
    await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
  }

  if (signal?.aborted) {
    throw new DOMException('批次處理已取消', 'AbortError');
  }

  const zipBlob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 3 },
  });
  return { zipBlob, successCount, failCount };
}
