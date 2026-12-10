import { putStoredAsset } from './storage';
import {
  BatchItemStatus,
  CustomFontRecord,
  ImageCropRect,
  ImageWatermarkLayer,
  LayerHitBox,
  OutputSettings,
  QuarterRotation,
  TextWatermarkLayer,
  WatermarkLayer,
  formatBatchFilename,
  normalizeCropRect,
} from './layersEngine';
import {
  hasLoadedFontKey,
  markLoadedFontKey,
  resolveLayerFontString,
  restoreCustomFonts,
} from './fontLoader';
import {
  Canvas2DContext,
  DrawableImageSource,
  ImageSourceTransform,
  PreviewOverlayOptions,
  RenderResult,
  applyLiveLayerOverride,
  computeCompositeRenderSizing,
  drawPreviewSelectionOverlay,
  drawSingleWatermarkLayer,
  drawTransformedImageSource,
  renderCompositeSceneToContext,
  resolveWorkspaceCanvasBounds,
} from './canvasDrawCore';
import { svgTextToSafeDataUrl } from './svgSanitizer';
import { getMimeType, supportsTransparency } from './watermarkEngine';

export type { PreviewOverlayOptions, RenderResult };

export interface UploadedPhoto {
  id: string;
  name: string;
  url: string; // Full-resolution ObjectURL for final high-res export
  previewUrl: string; // Downsampled <= 1400px ObjectURL for responsive preview
  thumbUrl: string; // Compact 96px ObjectURL for filmstrip queue
  width: number;
  height: number;
  crop?: ImageCropRect;
  sourceRotation?: QuarterRotation;
  status?: BatchItemStatus;
  error?: string;
}

export const SUPPORTED_IMAGE_ACCEPT =
  'image/png,image/svg+xml,image/jpeg,image/webp,image/avif,image/gif,.png,.svg,.jpg,.jpeg,.webp,.avif,.gif';

const SUPPORTED_IMAGE_MIME_SET = new Set([
  'image/png',
  'image/svg+xml',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/avif',
  'image/gif',
]);

const SUPPORTED_IMAGE_EXT_RE = /\.(png|svg|jpe?g|webp|avif|gif)$/i;

export function isSupportedImageFile(file: File): boolean {
  const mime = (file.type || '').toLowerCase();
  if (SUPPORTED_IMAGE_MIME_SET.has(mime)) return true;
  return SUPPORTED_IMAGE_EXT_RE.test(file.name);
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
      const nw = img.naturalWidth || img.width;
      const nh = img.naturalHeight || img.height;
      if (nw <= 0 || nh <= 0) {
        reject(new Error('圖片尺寸異常或檔案已損毀'));
        return;
      }
      setCachedImageLru(src, img);
      resolve(img);
    };
    img.onerror = () => {
      pendingImageLoads.delete(src);
      reject(new Error('圖片無法解碼，可能格式不支援或檔案已損毀'));
    };
    img.src = src;
  });

  pendingImageLoads.set(src, promise);
  return promise;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('無法讀取圖片內容'));
    };
    reader.onerror = () => reject(new Error('無法讀取圖片檔案'));
    reader.readAsDataURL(file);
  });
}

export async function sanitizeAndLoadLogoFile(file: File): Promise<{
  assetId: string;
  dataUrl: string;
  naturalWidth: number;
  naturalHeight: number;
  warnings: string[];
}> {
  if (!isSupportedImageFile(file)) {
    throw new Error('僅支援 PNG、SVG、JPG、WebP、AVIF 或 GIF 圖片格式');
  }
  if (file.size === 0) {
    throw new Error('圖片檔案內容為空或已損毀');
  }

  const isSvg =
    file.type.toLowerCase() === 'image/svg+xml' || /\.svg$/i.test(file.name);

  let dataUrl: string;
  let warnings: string[] = [];

  if (isSvg) {
    const rawSvg = await file.text();
    const sanitized = svgTextToSafeDataUrl(rawSvg);
    dataUrl = sanitized.dataUrl;
    warnings = sanitized.warnings;
  } else {
    dataUrl = await readFileAsDataUrl(file);
  }

  const img = await loadImageElement(dataUrl);
  const naturalWidth = Math.max(1, img.naturalWidth || img.width || 300);
  const naturalHeight = Math.max(1, img.naturalHeight || img.height || 300);
  const assetId = `asset-img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

  try {
    putStoredAsset({
      id: assetId,
      kind: 'image',
      name: file.name,
      mimeType: isSvg ? 'image/svg+xml' : file.type || 'image/png',
      dataUrl,
      byteSize: dataUrl.length,
      createdAt: Date.now(),
    });
  } catch {
    // Caller continues even if LocalStorage quota warns
  }

  return {
    assetId,
    dataUrl,
    naturalWidth,
    naturalHeight,
    warnings,
  };
}

/**
 * Generates a downsampled preview ObjectURL (<= maxEdge px) for huge photos
 * so canvas dragging & UI interactions stay at 60fps, while preserving full-res `photo.url` for final export.
 */
export async function createDownsampledPreviewUrl(
  img: HTMLImageElement,
  fallbackUrl: string,
  maxEdge = 1400
): Promise<string> {
  try {
    const nw = Math.max(1, img.naturalWidth || img.width);
    const nh = Math.max(1, img.naturalHeight || img.height);
    if (Math.max(nw, nh) <= maxEdge) {
      return fallbackUrl;
    }

    const scale = maxEdge / Math.max(nw, nh);
    const pw = Math.max(1, Math.round(nw * scale));
    const ph = Math.max(1, Math.round(nh * scale));

    if (typeof OffscreenCanvas !== 'undefined' && 'convertToBlob' in OffscreenCanvas.prototype) {
      const offscreen = new OffscreenCanvas(pw, ph);
      const ctx = offscreen.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, pw, ph);
        const blob = await offscreen.convertToBlob({ type: 'image/png' });
        offscreen.width = 0;
        offscreen.height = 0;
        return URL.createObjectURL(blob);
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = pw;
    canvas.height = ph;
    const ctx = canvas.getContext('2d');
    if (!ctx) return fallbackUrl;
    ctx.drawImage(img, 0, 0, pw, ph);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png')
    );
    canvas.width = 0;
    canvas.height = 0;
    return blob ? URL.createObjectURL(blob) : fallbackUrl;
  } catch {
    return fallbackUrl;
  }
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
  const imageLayers = layers.filter(
    (l): l is ImageWatermarkLayer => l.type === 'image' && Boolean(l.imageDataUrl)
  );
  const uniqueUrls = Array.from(new Set(imageLayers.map((l) => l.imageDataUrl)));

  await Promise.all(
    uniqueUrls.map(async (url) => {
      try {
        const el = await loadImageElement(url);
        result.set(url, el);
        for (const layer of imageLayers) {
          if (layer.imageDataUrl === url && layer.imageAssetId) {
            result.set(layer.imageAssetId, el);
          }
        }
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

type BufferSurface = HTMLCanvasElement | OffscreenCanvas;

function createBufferSurface(): BufferSurface {
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(1, 1);
  }
  return document.createElement('canvas');
}

function getLayerRenderSignature(layer: WatermarkLayer): string {
  const base = `${layer.id}|${layer.type}|${layer.visible}|${layer.opacity}|${layer.angle}|${layer.mode}|${layer.position}|${layer.isFreePosition}|${layer.xNorm}|${layer.yNorm}|${layer.margin}|${layer.spacing}`;
  if (layer.type === 'text') {
    return `${base}|${layer.text}|${layer.fontSize}|${layer.color}|${layer.fontStyle}|${layer.fontWeight}|${layer.customFontId ?? ''}|${layer.letterSpacing}|${layer.strokeWidth}|${layer.strokeColor}|${layer.shadowEnabled}`;
  }
  if (layer.type === 'image') {
    const crop = normalizeCropRect(layer.crop);
    return `${base}|${layer.imageAssetId ?? layer.imageName}|${layer.imageDataUrl.length}|${layer.size}|${layer.sourceRotation ?? 0}|${crop.x},${crop.y},${crop.width},${crop.height}`;
  }
  return `${base}|${layer.content}|${layer.size}|${layer.foregroundColor}|${layer.backgroundColor}|${layer.quietZone}`;
}

/**
 * Standalone incremental Canvas Renderer Engine (P0/P3):
 * - Prefers OffscreenCanvas offscreen buffers when supported (HTMLCanvasElement fallback)
 * - Caches static base scene + below/above layer split buffers
 * - Separates preview resolution from full-resolution final export
 * - Eliminates JSON.stringify cache key overhead
 */
export class CanvasPreviewEngine {
  private sceneCanvas: BufferSurface;
  private belowCanvas: BufferSurface;
  private aboveCanvas: BufferSurface;

  private lastSceneKey = '';
  private cachedSceneHitBoxes: LayerHitBox[] = [];
  private cachedSceneDimensions = { width: 1024, height: 768 };

  private lastDragKey = '';
  private cachedDragPrefixHitBoxes: LayerHitBox[] = [];
  private cachedDragSuffixHitBoxes: LayerHitBox[] = [];

  constructor() {
    this.sceneCanvas = createBufferSurface();
    this.belowCanvas = createBufferSurface();
    this.aboveCanvas = createBufferSurface();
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
    photo?: {
      url: string;
      element: HTMLImageElement;
      fullWidth?: number;
      fullHeight?: number;
      crop?: ImageCropRect;
      sourceRotation?: QuarterRotation;
    } | null;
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

    const customFontSig = customFonts.map((f) => `${f.id}:${f.status ?? 'loaded'}`).join(',');
    const outputSig = `${output.canvasPreset}|${output.customWidth}|${output.customHeight}|${output.format}`;
    const photoCrop = normalizeCropRect(photo?.crop);
    const photoTransform: ImageSourceTransform | undefined = photo
      ? { crop: photo.crop, sourceRotation: photo.sourceRotation ?? 0 }
      : undefined;
    const photoSig = photo
      ? `${photo.url}|${photo.fullWidth ?? 0}x${photo.fullHeight ?? 0}|${photo.sourceRotation ?? 0}|${photoCrop.x},${photoCrop.y},${photoCrop.width},${photoCrop.height}`
      : 'none';

    let drawW: number;
    let drawH: number;
    let exportWidth: number;
    let exportHeight: number;
    let scaleFactor: number;

    if (photo) {
      const sizing = computeCompositeRenderSizing(
        photo.fullWidth ?? (photo.element.naturalWidth || photo.element.width),
        photo.fullHeight ?? (photo.element.naturalHeight || photo.element.height),
        output,
        { minPreviewDimension, maxPreviewDimension, photoTransform }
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

    if (activeOverrideLayerId) {
      const dragIdx = layers.findIndex((l) => l.id === activeOverrideLayerId);
      if (dragIdx !== -1) {
        const staticLayersSig = layers
          .map((l, idx) => (idx === dragIdx ? `DRAG:${l.id}` : getLayerRenderSignature(l)))
          .join('||');
        const dragKey = `${photoSig}|${drawW}x${drawH}|${outputSig}|${customFontSig}|${assetsMap.size}|${staticLayersSig}`;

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
            photoTransform,
          });
          this.lastDragKey = dragKey;
        }

        targetCtx.save();
        targetCtx.setTransform(1, 0, 0, 1, 0, 0);
        targetCtx.clearRect(0, 0, drawW, drawH);
        targetCtx.drawImage(this.belowCanvas as CanvasImageSource, 0, 0);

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

        targetCtx.drawImage(this.aboveCanvas as CanvasImageSource, 0, 0);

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

    const allLayersSig = layers.map(getLayerRenderSignature).join('||');
    const sceneKey = `${photoSig}|${drawW}x${drawH}|${outputSig}|${customFontSig}|${assetsMap.size}|${allLayersSig}`;

    if (this.lastSceneKey !== sceneKey) {
      if (this.sceneCanvas.width !== drawW || this.sceneCanvas.height !== drawH) {
        this.sceneCanvas.width = drawW;
        this.sceneCanvas.height = drawH;
      }
      const sceneCtx = this.sceneCanvas.getContext('2d') as Canvas2DContext | null;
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
            assetsMap,
            undefined,
            photoTransform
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
    targetCtx.drawImage(this.sceneCanvas as CanvasImageSource, 0, 0);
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
    photoTransform?: ImageSourceTransform;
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
      photoTransform,
    } = params;

    if (this.belowCanvas.width !== drawW || this.belowCanvas.height !== drawH) {
      this.belowCanvas.width = drawW;
      this.belowCanvas.height = drawH;
    }
    if (this.aboveCanvas.width !== drawW || this.aboveCanvas.height !== drawH) {
      this.aboveCanvas.width = drawW;
      this.aboveCanvas.height = drawH;
    }

    const belowCtx = this.belowCanvas.getContext('2d') as Canvas2DContext | null;
    const aboveCtx = this.aboveCanvas.getContext('2d') as Canvas2DContext | null;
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
        drawTransformedImageSource(
          belowCtx,
          photoElement,
          drawW / 2,
          drawH / 2,
          drawW,
          drawH,
          photoTransform
        );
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
    photoTransform?: ImageSourceTransform;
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
    assetsMap,
    undefined,
    options?.photoTransform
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
  // Always load original full-resolution `photo.url` for final exports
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
      assetsMap,
      {
        photoTransform: {
          crop: photo.crop,
          sourceRotation: photo.sourceRotation ?? 0,
        },
      }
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

function makeUniqueZipFilename(
  usedNames: Set<string>,
  pattern: string,
  originalName: string,
  index: number,
  format: OutputSettings['format'],
  timestamp: number
): string {
  let filename = formatBatchFilename(pattern, {
    originalName,
    index,
    format,
    timestamp,
  });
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

export interface BatchExportOptions {
  concurrency?: 1 | 2 | 3 | 4;
  filenamePattern?: string;
  zipChunkSize?: number; // 0 = single zip
  onlyPhotoIds?: Set<string>;
  signal?: AbortSignal;
  onProgress?: (
    photoId: string,
    status: BatchItemStatus,
    completedCount: number,
    totalCount: number,
    error?: string
  ) => void;
}

export interface BatchExportResult {
  zipBlobs: { blob: Blob; filename: string; itemCount: number }[];
  successCount: number;
  failCount: number;
  cancelledCount: number;
}

class WorkerRenderSlot {
  private worker: Worker;

  constructor() {
    this.worker = new Worker(
      new URL('../workers/batchExport.worker.ts', import.meta.url),
      { type: 'module' }
    );
  }

  public async init(params: {
    layers: WatermarkLayer[];
    output: OutputSettings;
    customFonts: CustomFontRecord[];
    assetsMap: Map<string, HTMLImageElement>;
    signal?: AbortSignal;
  }): Promise<void> {
    const { layers, output, customFonts, assetsMap, signal } = params;
    const logoEntries: { url: string; bitmap: ImageBitmap }[] = [];
    for (const [url, img] of assetsMap.entries()) {
      const bitmap = await imageElementToBitmap(img);
      logoEntries.push({ url, bitmap });
    }

    await new Promise<void>((resolve, reject) => {
      const cleanup = () => {
        signal?.removeEventListener('abort', onAbort);
        this.worker.removeEventListener('message', onMessage);
        this.worker.removeEventListener('error', onError);
      };
      const onAbort = () => {
        cleanup();
        reject(new DOMException('批次處理已取消', 'AbortError'));
      };
      const onMessage = (ev: MessageEvent<{ type: string }>) => {
        if (ev.data.type === 'ready') {
          cleanup();
          resolve();
        }
      };
      const onError = (err: ErrorEvent) => {
        cleanup();
        reject(new Error(err.message || 'Worker 初始化失敗'));
      };
      if (signal?.aborted) {
        onAbort();
        return;
      }
      signal?.addEventListener('abort', onAbort, { once: true });
      this.worker.addEventListener('message', onMessage);
      this.worker.addEventListener('error', onError);
      this.worker.postMessage(
        {
          type: 'init',
          layers,
          output,
          customFonts,
          logos: logoEntries,
        },
        logoEntries.map((l) => l.bitmap)
      );
    });
  }

  public processPhoto(
    photo: UploadedPhoto,
    index: number,
    bitmap: ImageBitmap,
    signal?: AbortSignal
  ): Promise<ArrayBuffer> {
    return new Promise<ArrayBuffer>((resolve, reject) => {
      const cleanup = () => {
        signal?.removeEventListener('abort', onAbort);
        this.worker.removeEventListener('message', onMessage);
        this.worker.removeEventListener('error', onError);
      };
      const onAbort = () => {
        cleanup();
        reject(new DOMException('批次處理已取消', 'AbortError'));
      };
      const onMessage = (
        ev: MessageEvent<{
          type: string;
          photoId?: string;
          buffer?: ArrayBuffer;
          error?: string;
        }>
      ) => {
        if (ev.data.photoId !== photo.id) return;
        if (ev.data.type === 'photo-done' && ev.data.buffer) {
          cleanup();
          resolve(ev.data.buffer);
        } else if (ev.data.type === 'photo-error') {
          cleanup();
          reject(new Error(ev.data.error || '圖片渲染失敗'));
        }
      };
      const onError = (err: ErrorEvent) => {
        cleanup();
        reject(new Error(err.message || 'Worker 執行失敗'));
      };

      if (signal?.aborted) {
        bitmap.close();
        onAbort();
        return;
      }
      signal?.addEventListener('abort', onAbort, { once: true });
      this.worker.addEventListener('message', onMessage);
      this.worker.addEventListener('error', onError);

      this.worker.postMessage(
        {
          type: 'process',
          photoId: photo.id,
          name: photo.name,
          index,
          bitmap,
          crop: photo.crop,
          sourceRotation: photo.sourceRotation ?? 0,
        },
        [bitmap]
      );
    });
  }

  public dispose(): void {
    try {
      this.worker.postMessage({ type: 'dispose' });
    } catch {
      // Ignore
    }
    this.worker.terminate();
  }
}

export async function exportBatchWorkspaceZip(
  photos: UploadedPhoto[],
  layers: WatermarkLayer[],
  output: OutputSettings,
  customFonts: CustomFontRecord[] = [],
  options: BatchExportOptions = {}
): Promise<BatchExportResult> {
  const {
    concurrency = 2,
    filenamePattern = '{name}-watermarked',
    zipChunkSize = 0,
    onlyPhotoIds,
    signal,
    onProgress,
  } = options;

  const targetList = photos
    .map((photo, originalIndex) => ({ photo, originalIndex }))
    .filter(({ photo }) => !onlyPhotoIds || onlyPhotoIds.has(photo.id));

  if (targetList.length === 0) {
    return { zipBlobs: [], successCount: 0, failCount: 0, cancelledCount: 0 };
  }

  const [assetsMap] = await Promise.all([
    preloadLayerAssets(layers),
    ensureAllLayerFontsLoaded(layers, customFonts),
  ]);

  if (signal?.aborted) {
    for (const { photo } of targetList) {
      onProgress?.(photo.id, 'cancelled', 0, targetList.length);
    }
    throw new DOMException('批次處理已取消', 'AbortError');
  }

  const { default: JSZip } = await import('jszip');
  const batchTimestamp = Date.now();
  const effectiveConcurrency = Math.min(
    4,
    Math.max(1, Math.min(concurrency, targetList.length))
  );

  const supportsWorkerBatch =
    typeof Worker !== 'undefined' &&
    typeof OffscreenCanvas !== 'undefined' &&
    typeof createImageBitmap === 'function' &&
    'convertToBlob' in OffscreenCanvas.prototype;

  const workers: WorkerRenderSlot[] = [];
  if (supportsWorkerBatch) {
    try {
      for (let i = 0; i < effectiveConcurrency; i += 1) {
        const slot = new WorkerRenderSlot();
        await slot.init({ layers, output, customFonts, assetsMap, signal });
        workers.push(slot);
      }
    } catch (err) {
      workers.forEach((w) => w.dispose());
      workers.length = 0;
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
    }
  }

  let nextCursor = 0;
  let successCount = 0;
  let failCount = 0;
  const startedPhotoIds = new Set<string>();

  let currentZip = new JSZip();
  let currentZipCount = 0;
  let currentUsedNames = new Set<string>();
  const zipBlobs: { blob: Blob; filename: string; itemCount: number }[] = [];
  let partNumber = 1;

  const flushCurrentZip = async (isFinal: boolean) => {
    if (currentZipCount === 0) return;
    const blob = await currentZip.generateAsync({
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 3 },
    });
    const isMultiPart = zipChunkSize > 0 && (zipBlobs.length > 0 || !isFinal);
    const filename = isMultiPart
      ? `watermarked-photos-part${partNumber}.zip`
      : `watermarked-photos-${successCount}.zip`;
    zipBlobs.push({ blob, filename, itemCount: currentZipCount });
    partNumber += 1;
    currentZip = new JSZip();
    currentZipCount = 0;
    currentUsedNames = new Set<string>();
  };

  // Serialize zip appending so parallel workers do not collide on filename deduplication or JSZip chunks
  let appendChain = Promise.resolve();

  const enqueueFileToZip = (
    photoName: string,
    index: number,
    data: ArrayBuffer | Blob
  ): Promise<void> => {
    appendChain = appendChain.then(async () => {
      const filename = makeUniqueZipFilename(
        currentUsedNames,
        filenamePattern,
        photoName,
        index,
        output.format,
        batchTimestamp
      );
      currentZip.file(filename, data);
      currentZipCount += 1;
      if (zipChunkSize > 0 && currentZipCount >= zipChunkSize) {
        await flushCurrentZip(false);
      }
    });
    return appendChain;
  };

  try {
    const runnerCount = workers.length > 0 ? workers.length : 1;

    const runLane = async (laneIndex: number) => {
      const workerSlot = workers[laneIndex];

      while (true) {
        if (signal?.aborted) return;
        const jobIdx = nextCursor;
        if (jobIdx >= targetList.length) return;
        nextCursor += 1;

        const { photo, originalIndex } = targetList[jobIdx];
        startedPhotoIds.add(photo.id);
        onProgress?.(
          photo.id,
          'processing',
          successCount + failCount,
          targetList.length
        );

        try {
          if (workerSlot) {
            const response = await fetch(photo.url, { signal });
            if (!response.ok) {
              throw new Error('讀取原始圖片資源失敗');
            }
            const srcBlob = await response.blob();
            const bitmap = await createImageBitmap(srcBlob).catch(() => {
              throw new Error('圖片格式損毀或無法解碼');
            });
            const encodedBuffer = await workerSlot.processPhoto(
              photo,
              originalIndex,
              bitmap,
              signal
            );
            await enqueueFileToZip(photo.name, originalIndex, encodedBuffer);
          } else {
            const { blob } = await exportCompositeWorkspaceBlob(
              photo,
              layers,
              output,
              customFonts,
              assetsMap
            );
            await enqueueFileToZip(photo.name, originalIndex, blob);
            await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
          }

          successCount += 1;
          onProgress?.(
            photo.id,
            'success',
            successCount + failCount,
            targetList.length
          );
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            onProgress?.(
              photo.id,
              'cancelled',
              successCount + failCount,
              targetList.length
            );
            return;
          }
          failCount += 1;
          onProgress?.(
            photo.id,
            'error',
            successCount + failCount,
            targetList.length,
            err instanceof Error ? err.message : '處理失敗'
          );
        }
      }
    };

    await Promise.all(
      Array.from({ length: runnerCount }, (_, laneIdx) => runLane(laneIdx))
    );
    await appendChain;

    if (signal?.aborted) {
      let cancelledCount = 0;
      for (const { photo } of targetList) {
        if (!startedPhotoIds.has(photo.id)) {
          cancelledCount += 1;
          onProgress?.(photo.id, 'cancelled', successCount + failCount, targetList.length);
        }
      }
      // If user had already completed items, pack completed chunks before surfacing abort so progress isn't wasted if needed, or clean exit
      const abortErr = new DOMException('批次處理已取消', 'AbortError');
      (abortErr as DOMException & { cancelledCount?: number }).cancelledCount = cancelledCount;
      throw abortErr;
    }

    await flushCurrentZip(true);

    return {
      zipBlobs,
      successCount,
      failCount,
      cancelledCount: 0,
    };
  } finally {
    workers.forEach((w) => w.dispose());
  }
}
