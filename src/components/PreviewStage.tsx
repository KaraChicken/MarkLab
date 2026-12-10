import {
  ChangeEvent,
  PointerEvent as ReactPointerEvent,
  WheelEvent as ReactWheelEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { EditableValue } from './EditableValue';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Copy,
  Download,
  Eye,
  Hand,
  ImagePlus,
  Maximize2,
  MoveHorizontal,
  Redo2,
  RefreshCw,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Trash2,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CanvasPreviewEngine,
  SUPPORTED_IMAGE_ACCEPT,
  UploadedPhoto,
  ensureAllLayerFontsLoaded,
  loadImageElement,
  preloadLayerAssets,
} from '../utils/canvasRenderer';
import {
  BatchItemStatus,
  ComparisonMode,
  CustomFontRecord,
  ImageCropRect,
  LayerHitBox,
  OutputSettings,
  QuarterRotation,
  WatermarkLayer,
  clampLogoSize,
  clampQrSize,
  hitTestCornerHandle,
  hitTestRotatedBox,
  snapDragPosition,
  validateLayers,
} from '../utils/layersEngine';
import {
  PreviewBackdrop,
  clampFontSize,
  supportsTransparency,
} from '../utils/watermarkEngine';

interface PreviewStageProps {
  layers: WatermarkLayer[];
  selectedLayerId: string;
  output: OutputSettings;
  customFonts: CustomFontRecord[];
  dimensions: { width: number; height: number };
  backdrop: PreviewBackdrop;
  photos: UploadedPhoto[];
  activePhotoIndex: number;
  comparisonMode: ComparisonMode;
  isExportingComposite: boolean;
  batchProgress: { completed: number; total: number } | null;
  exportMessage: string | null;
  saveStatus: 'saved' | 'saving';
  storageError: string | null;
  zoom: number;
  pan: { x: number; y: number };
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onZoomChange: (nextZoom: number) => void;
  onPanChange: (nextPan: { x: number; y: number }) => void;
  onResetView: () => void;
  onBackdropChange: (backdrop: PreviewBackdrop) => void;
  onComparisonModeChange: (mode: ComparisonMode) => void;
  onAddPhotos: (files: FileList) => void;
  onSelectPhotoIndex: (index: number) => void;
  onMovePhoto: (index: number, direction: 'left' | 'right') => void;
  onDeletePhoto: (index: number) => void;
  onClearPhotos: () => void;
  onRotateActivePhoto: () => void;
  onCropActivePhoto: (ratio: 'full' | '1:1' | '4:3' | '16:9') => void;
  onDimensionsChange: (dims: { width: number; height: number }) => void;
  onSelectLayer: (layerId: string) => void;
  onUpdateLayer: (
    layerId: string,
    patch: Record<string, unknown>,
    coalesceKey?: string
  ) => void;
  onCopyPng: () => Promise<boolean>;
  onExportComposite: () => void;
  onRetryFailedBatch: () => void;
  onCancelBatch: () => void;
  onRetryStorageSave: () => void;
  onReset: () => void;
}

type DragSession =
  | {
      kind: 'move';
      layerId: string;
      pointerId: number;
      offsetX: number;
      offsetY: number;
    }
  | {
      kind: 'resize';
      layerId: string;
      pointerId: number;
      layerType: WatermarkLayer['type'];
      centerX: number;
      centerY: number;
      startDist: number;
      startSize: number;
    }
  | {
      kind: 'pan';
      pointerId: number;
      startClientX: number;
      startClientY: number;
      startPanX: number;
      startPanY: number;
    };

const BACKDROP_OPTIONS: { value: Exclude<PreviewBackdrop, 'photo'>; label: string }[] = [
  { value: 'checkerboard', label: '透明棋盤' },
  { value: 'light', label: '淺色底' },
  { value: 'dark', label: '深色底' },
];

const COMPARISON_OPTIONS: { value: ComparisonMode; label: string }[] = [
  { value: 'composite', label: '成品預覽' },
  { value: 'side-by-side', label: '左右並排' },
  { value: 'slider', label: '滑動對比' },
  { value: 'original', label: '檢視原圖' },
];

function getStatusLabel(status?: BatchItemStatus): { text: string; className: string } {
  switch (status) {
    case 'processing':
      return { text: '處理中', className: 'text-brand-strong' };
    case 'success':
      return { text: '完成', className: 'text-emerald-700' };
    case 'error':
      return { text: '失敗', className: 'text-red-600' };
    case 'cancelled':
      return { text: '已取消', className: 'text-slate-500' };
    default:
      return { text: '待處理', className: 'text-slate-500' };
  }
}

export function PreviewStage({
  layers,
  selectedLayerId,
  output,
  customFonts,
  dimensions,
  backdrop,
  photos,
  activePhotoIndex,
  comparisonMode,
  isExportingComposite,
  batchProgress,
  exportMessage,
  saveStatus,
  storageError,
  zoom,
  pan,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onZoomChange,
  onPanChange,
  onResetView,
  onBackdropChange,
  onComparisonModeChange,
  onAddPhotos,
  onSelectPhotoIndex,
  onMovePhoto,
  onDeletePhoto,
  onClearPhotos,
  onRotateActivePhoto,
  onCropActivePhoto,
  onDimensionsChange,
  onSelectLayer,
  onUpdateLayer,
  onCopyPng,
  onExportComposite,
  onRetryFailedBatch,
  onCancelBatch,
  onRetryStorageSave,
  onReset,
}: PreviewStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const engineRef = useRef<CanvasPreviewEngine | null>(null);
  const loadedPhotoRef = useRef<{ url: string; element: HTMLImageElement } | null>(null);
  const assetsMapRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const hitBoxesRef = useRef<LayerHitBox[]>([]);
  const dragSessionRef = useRef<DragSession | null>(null);

  // Ref-based transient overrides prevent React state churn during 60fps drag & resize
  const liveOverridesRef = useRef<Map<string, Partial<WatermarkLayer>>>(new Map());
  const activeDragLayerIdRef = useRef<string | null>(null);
  const snapGuidesRef = useRef<{ x: boolean; y: boolean }>({ x: false, y: false });
  const rafIdRef = useRef<number | null>(null);
  const lastDimsRef = useRef<{ width: number; height: number }>({ width: 0, height: 0 });
  const spaceKeyPressedRef = useRef(false);

  const sliderStageRef = useRef<HTMLDivElement | null>(null);
  const sliderDraggingRef = useRef<number | null>(null);
  const batchFillRef = useRef<HTMLDivElement | null>(null);
  const viewportBoxRef = useRef<HTMLDivElement | null>(null);

  const [copied, setCopied] = useState(false);
  const [panToolActive, setPanToolActive] = useState(false);
  const [cursorStyle, setCursorStyle] = useState<
    'default' | 'grab' | 'grabbing' | 'nwse-resize'
  >('default');
  const [splitPercent, setSplitPercent] = useState(50);

  const validation = useMemo(() => validateLayers(layers), [layers]);
  const activePhoto = photos[activePhotoIndex] ?? null;
  const isPhotoMode = backdrop === 'photo' && activePhoto !== null;
  const effectiveComparison: ComparisonMode = isPhotoMode ? comparisonMode : 'composite';

  const selectedLayer = useMemo(
    () => layers.find((layer) => layer.id === selectedLayerId) ?? layers[0],
    [layers, selectedLayerId]
  );

  const lockedLayerIds = useMemo(
    () => new Set(layers.filter((l) => l.locked).map((l) => l.id)),
    [layers]
  );

  const primaryTextLayer = useMemo(
    () =>
      selectedLayer?.type === 'text'
        ? selectedLayer
        : layers.find((l) => l.type === 'text'),
    [layers, selectedLayer]
  );

  const canDragOnCanvas =
    effectiveComparison === 'composite' || effectiveComparison === 'side-by-side';

  // Store latest render inputs in a ref so rAF loop always renders freshest state
  const latestRenderStateRef = useRef({
    layers,
    output,
    customFonts,
    selectedLayerId,
    lockedLayerIds,
    isPhotoMode,
    activePhoto,
    effectiveComparison,
    validationValid: validation.valid,
  });
  latestRenderStateRef.current = {
    layers,
    output,
    customFonts,
    selectedLayerId,
    lockedLayerIds,
    isPhotoMode,
    activePhoto,
    effectiveComparison,
    validationValid: validation.valid,
  };

  // Dispose offscreen engine buffers on unmount
  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
      }
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  // Track Spacebar for quick canvas pan
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !spaceKeyPressedRef.current) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
          spaceKeyPressedRef.current = true;
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        spaceKeyPressedRef.current = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Sync split slider CSS variable
  useEffect(() => {
    if (sliderStageRef.current) {
      sliderStageRef.current.style.setProperty('--split-pct', `${splitPercent}%`);
    }
  }, [splitPercent, effectiveComparison, activePhoto]);

  // Sync batch progress CSS width
  useEffect(() => {
    if (batchFillRef.current && batchProgress && batchProgress.total > 0) {
      const pct = Math.min(100, Math.round((batchProgress.completed / batchProgress.total) * 100));
      batchFillRef.current.style.setProperty('width', `${pct}%`);
    }
  }, [batchProgress]);

  // Apply viewport zoom/pan via DOM transform without re-rendering canvas bitmaps
  useEffect(() => {
    if (viewportBoxRef.current) {
      viewportBoxRef.current.style.setProperty(
        'transform',
        `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`
      );
    }
  }, [zoom, pan, effectiveComparison]);

  const executeRenderFrame = useCallback(() => {
    rafIdRef.current = null;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const state = latestRenderStateRef.current;
    if (state.effectiveComparison === 'original') return;

    if (!engineRef.current) {
      engineRef.current = new CanvasPreviewEngine();
    }

    let photoPayload: {
      url: string;
      element: HTMLImageElement;
      fullWidth: number;
      fullHeight: number;
      crop?: ImageCropRect;
      sourceRotation?: QuarterRotation;
    } | null = null;
    if (state.isPhotoMode && state.activePhoto) {
      const targetPreviewUrl = state.activePhoto.previewUrl || state.activePhoto.url;
      if (loadedPhotoRef.current?.url === targetPreviewUrl) {
        photoPayload = {
          url: targetPreviewUrl,
          element: loadedPhotoRef.current.element,
          fullWidth: state.activePhoto.width,
          fullHeight: state.activePhoto.height,
          crop: state.activePhoto.crop,
          sourceRotation: state.activePhoto.sourceRotation,
        };
      } else {
        return; // Async loader effect will schedule re-render once image resolves
      }
    }

    const overlayOptions = {
      selectedLayerId: state.selectedLayerId,
      lockedLayerIds: state.lockedLayerIds,
      snapGuides: snapGuidesRef.current,
      showSelectionOverlay:
        state.validationValid &&
        state.effectiveComparison !== 'slider' &&
        state.layers.some(
          (l) => l.id === state.selectedLayerId && l.visible && l.mode === 'single'
        ),
    };

    const rendered = engineRef.current.render({
      canvas,
      layers: state.layers,
      output: state.output,
      customFonts: state.customFonts,
      assetsMap: assetsMapRef.current,
      photo: photoPayload,
      overlay: overlayOptions,
      liveOverrides: liveOverridesRef.current,
      dragLayerId: activeDragLayerIdRef.current,
      minPreviewDimension: photoPayload ? 520 : undefined,
      maxPreviewDimension: photoPayload ? 1400 : undefined,
    });

    hitBoxesRef.current = rendered.hitBoxes;
    if (
      rendered.width !== lastDimsRef.current.width ||
      rendered.height !== lastDimsRef.current.height
    ) {
      lastDimsRef.current = { width: rendered.width, height: rendered.height };
      onDimensionsChange({ width: rendered.width, height: rendered.height });
    }
  }, [onDimensionsChange]);

  const scheduleRender = useCallback(() => {
    if (rafIdRef.current !== null) return;
    rafIdRef.current = window.requestAnimationFrame(executeRenderFrame);
  }, [executeRenderFrame]);

  // Preload image & font assets only when actual image URLs/fonts/photo URL change
  const assetKey = useMemo(() => {
    const imgUrls = layers
      .filter((l) => l.type === 'image')
      .map((l) => l.imageDataUrl)
      .join('|');
    const fontKeys = customFonts.map((f) => `${f.id}:${f.status ?? 'loaded'}`).join('|');
    const textKeys = layers
      .filter((l) => l.type === 'text')
      .map((l) => `${l.fontStyle}:${l.fontWeight}:${l.customFontId ?? ''}:${l.text}`)
      .join('|');
    const activePreviewUrl = activePhoto ? activePhoto.previewUrl || activePhoto.url : '';
    return `${isPhotoMode ? activePreviewUrl : ''}|${imgUrls}|${fontKeys}|${textKeys}`;
  }, [layers, customFonts, isPhotoMode, activePhoto]);

  useEffect(() => {
    let cancelled = false;

    const loadAssets = async () => {
      const tasks: Promise<unknown>[] = [
        preloadLayerAssets(layers).then((map) => {
          assetsMapRef.current = map;
        }),
        ensureAllLayerFontsLoaded(layers, customFonts),
      ];

      const activePreviewUrl = activePhoto ? activePhoto.previewUrl || activePhoto.url : '';
      if (
        isPhotoMode &&
        activePreviewUrl &&
        loadedPhotoRef.current?.url !== activePreviewUrl
      ) {
        tasks.push(
          loadImageElement(activePreviewUrl)
            .then((el) => {
              if (!cancelled) {
                loadedPhotoRef.current = { url: activePreviewUrl, element: el };
              }
            })
            .catch(() => {
              // Ignore failed image load
            })
        );
      }

      await Promise.all(tasks);
      if (!cancelled) {
        scheduleRender();
      }
    };

    void loadAssets();
    return () => {
      cancelled = true;
    };
  }, [assetKey, activePhoto, customFonts, isPhotoMode, layers, scheduleRender]);

  // Trigger single coalesced rAF render on layer/output/selection/comparison changes
  useEffect(() => {
    if (effectiveComparison === 'original') return;
    scheduleRender();
  }, [
    layers,
    output,
    customFonts,
    selectedLayerId,
    lockedLayerIds,
    isPhotoMode,
    activePhoto,
    effectiveComparison,
    validation.valid,
    scheduleRender,
  ]);

  const clientToCanvasPoint = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0, width: 1, height: 1 };
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return { x: 0, y: 0, width: canvas.width, height: canvas.height };
    }
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
      width: canvas.width,
      height: canvas.height,
    };
  }, []);

  const handleStageWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.15 : -0.15;
    onZoomChange(Number(Math.min(3, Math.max(0.25, zoom + delta)).toFixed(2)));
  };

  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!canDragOnCanvas) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Middle-mouse button, Space+drag, or explicit pan tool initiates canvas pan
    if (e.button === 1 || panToolActive || spaceKeyPressedRef.current) {
      e.preventDefault();
      dragSessionRef.current = {
        kind: 'pan',
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startPanX: pan.x,
        startPanY: pan.y,
      };
      setCursorStyle('grabbing');
      canvas.setPointerCapture(e.pointerId);
      return;
    }

    if (e.button !== 0) return;

    const pt = clientToCanvasPoint(e.clientX, e.clientY);

    // 1. Prioritize corner resize handles on currently selected unlocked single-mode layer
    const activeLayer = layers.find((l) => l.id === selectedLayerId);
    const activeBox = hitBoxesRef.current.find((b) => b.layerId === selectedLayerId);
    if (activeLayer && activeBox && !activeLayer.locked && activeLayer.mode === 'single') {
      const handleRadius = Math.max(18, canvas.width / 52);
      const hitCorner = hitTestCornerHandle(pt.x, pt.y, activeBox, handleRadius);
      if (hitCorner !== -1) {
        dragSessionRef.current = {
          kind: 'resize',
          layerId: activeLayer.id,
          pointerId: e.pointerId,
          layerType: activeLayer.type,
          centerX: activeBox.centerX,
          centerY: activeBox.centerY,
          startDist: Math.max(
            12,
            Math.hypot(pt.x - activeBox.centerX, pt.y - activeBox.centerY)
          ),
          startSize: activeLayer.type === 'text' ? activeLayer.fontSize : activeLayer.size,
        };
        activeDragLayerIdRef.current = activeLayer.id;
        setCursorStyle('nwse-resize');
        canvas.setPointerCapture(e.pointerId);
        return;
      }
    }

    // 2. Otherwise hit-test layers from top-most to bottom-most
    const hitPadding = Math.max(10, canvas.width / 75);
    for (let i = hitBoxesRef.current.length - 1; i >= 0; i -= 1) {
      const box = hitBoxesRef.current[i];
      if (hitTestRotatedBox(pt.x, pt.y, box, hitPadding)) {
        onSelectLayer(box.layerId);
        const layer = layers.find((l) => l.id === box.layerId);
        if (layer && !layer.locked && layer.mode === 'single') {
          dragSessionRef.current = {
            kind: 'move',
            layerId: layer.id,
            pointerId: e.pointerId,
            offsetX: pt.x - box.centerX,
            offsetY: pt.y - box.centerY,
          };
          activeDragLayerIdRef.current = layer.id;
          setCursorStyle('grabbing');
          canvas.setPointerCapture(e.pointerId);
        }
        return;
      }
    }
  };

  const handleCanvasPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!canDragOnCanvas) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const session = dragSessionRef.current;
    if (session && session.pointerId === e.pointerId) {
      if (session.kind === 'pan') {
        onPanChange({
          x: Math.round(session.startPanX + (e.clientX - session.startClientX)),
          y: Math.round(session.startPanY + (e.clientY - session.startClientY)),
        });
        return;
      }

      const pt = clientToCanvasPoint(e.clientX, e.clientY);
      if (session.kind === 'move') {
        const nextCenterX = pt.x - session.offsetX;
        const nextCenterY = pt.y - session.offsetY;
        const rawXNorm = nextCenterX / Math.max(1, pt.width);
        const rawYNorm = nextCenterY / Math.max(1, pt.height);
        const snapped = snapDragPosition(rawXNorm, rawYNorm);

        snapGuidesRef.current = { x: snapped.snappedX, y: snapped.snappedY };
        liveOverridesRef.current.set(session.layerId, {
          isFreePosition: true,
          xNorm: snapped.xNorm,
          yNorm: snapped.yNorm,
        });
        scheduleRender();
      } else {
        const currentDist = Math.max(
          8,
          Math.hypot(pt.x - session.centerX, pt.y - session.centerY)
        );
        const ratio = currentDist / session.startDist;
        const scaled = session.startSize * ratio;

        if (session.layerType === 'text') {
          liveOverridesRef.current.set(session.layerId, {
            fontSize: clampFontSize(scaled),
          });
        } else if (session.layerType === 'image') {
          liveOverridesRef.current.set(session.layerId, {
            size: clampLogoSize(scaled),
          });
        } else {
          liveOverridesRef.current.set(session.layerId, {
            size: clampQrSize(scaled),
          });
        }
        scheduleRender();
      }
      return;
    }

    if (panToolActive || spaceKeyPressedRef.current) {
      setCursorStyle('grab');
      return;
    }

    const pt = clientToCanvasPoint(e.clientX, e.clientY);
    const activeLayer = layers.find((l) => l.id === selectedLayerId);
    const activeBox = hitBoxesRef.current.find((b) => b.layerId === selectedLayerId);
    if (activeLayer && activeBox && !activeLayer.locked && activeLayer.mode === 'single') {
      const handleRadius = Math.max(18, canvas.width / 52);
      if (hitTestCornerHandle(pt.x, pt.y, activeBox, handleRadius) !== -1) {
        setCursorStyle('nwse-resize');
        return;
      }
    }

    const hitPadding = Math.max(10, canvas.width / 75);
    const hovered = hitBoxesRef.current.some((box) =>
      hitTestRotatedBox(pt.x, pt.y, box, hitPadding)
    );
    setCursorStyle(hovered ? 'grab' : 'default');
  };

  const endCanvasDrag = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;
    dragSessionRef.current = null;

    if (session.kind === 'move' || session.kind === 'resize') {
      const pendingPatch = liveOverridesRef.current.get(session.layerId);
      liveOverridesRef.current.delete(session.layerId);
      activeDragLayerIdRef.current = null;
      snapGuidesRef.current = { x: false, y: false };

      if (pendingPatch) {
        onUpdateLayer(
          session.layerId,
          pendingPatch as Record<string, unknown>,
          `${session.kind}:${session.layerId}`
        );
      } else {
        scheduleRender();
      }
    }

    setCursorStyle(panToolActive ? 'grab' : 'default');
    try {
      canvasRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if capture already released
    }
  };

  const updateSliderFromClientX = (clientX: number) => {
    const container = sliderStageRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = Math.min(98, Math.max(2, Math.round(((clientX - rect.left) / rect.width) * 100)));
    container.style.setProperty('--split-pct', `${pct}%`);
    setSplitPercent(pct);
  };

  const handleSliderPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    sliderDraggingRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateSliderFromClientX(e.clientX);
  };

  const handleSliderPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (sliderDraggingRef.current !== e.pointerId) return;
    updateSliderFromClientX(e.clientX);
  };

  const handleSliderPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (sliderDraggingRef.current !== e.pointerId) return;
    sliderDraggingRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onAddPhotos(e.target.files);
    }
    e.target.value = '';
  };

  const handleCopyClick = async () => {
    const ok = await onCopyPng();
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const stageSurfaceClass =
    backdrop === 'dark'
      ? 'bg-slate-900'
      : backdrop === 'light' || isPhotoMode
      ? 'bg-white'
      : 'checkerboard-surface';

  const cursorClass =
    cursorStyle === 'grabbing'
      ? 'cursor-grabbing'
      : cursorStyle === 'grab'
      ? 'cursor-grab'
      : cursorStyle === 'nwse-resize'
      ? 'cursor-nwse-resize'
      : 'cursor-default';

  const isViewModified = zoom !== 1 || pan.x !== 0 || pan.y !== 0;

  return (
    <main
      data-testid="preview-stage"
      data-text={primaryTextLayer?.text ?? ''}
      data-opacity={Math.round((selectedLayer?.opacity ?? 0.45) * 100)}
      data-fontsize={primaryTextLayer?.fontSize ?? 48}
      data-fontstyle={primaryTextLayer?.fontStyle ?? 'sans'}
      data-color={primaryTextLayer?.color ?? '#0F172A'}
      data-format={output.format}
      data-mode={selectedLayer?.mode ?? 'single'}
      data-position={
        selectedLayer?.isFreePosition ? 'free' : selectedLayer?.position ?? 'center'
      }
      data-dimensions={`${dimensions.width}x${dimensions.height}`}
      data-layer-count={layers.length}
      data-comparison-mode={effectiveComparison}
      data-zoom={Math.round(zoom * 100)}
      data-can-undo={canUndo}
      data-can-redo={canRedo}
      className="order-1 lg:order-2 flex-1 flex flex-col min-w-0 bg-[#F3F4F6]"
    >
      {/* Stage Toolbar */}
      <div className="px-3 sm:px-6 py-2.5 bg-white/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-between sm:justify-start">
          <div
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
            role="group"
            aria-label="預覽背景切換"
          >
            {BACKDROP_OPTIONS.map((opt) => {
              const active = backdrop === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onBackdropChange(opt.value)}
                  className={`px-2.5 py-1.5 sm:py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
            {photos.length > 0 && (
              <button
                type="button"
                aria-pressed={backdrop === 'photo'}
                onClick={() => onBackdropChange('photo')}
                className={`px-2.5 py-1.5 sm:py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  backdrop === 'photo'
                    ? 'bg-white text-brand-hover font-semibold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                合成預覽
              </button>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept={SUPPORTED_IMAGE_ACCEPT}
            multiple
            onChange={handleFileChange}
            className="hidden"
            aria-label="載入圖片進行預覽與合成匯出"
          />

          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              <span>{photos.length > 0 ? '新增圖片' : '載入圖片合成'}</span>
            </button>

            {photos.length > 0 && (
              <>
                <button
                  type="button"
                  disabled={!validation.valid || isExportingComposite}
                  onClick={onExportComposite}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:bg-slate-300 disabled:text-slate-500 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {isExportingComposite
                      ? batchProgress
                        ? `處理中 ${batchProgress.completed}/${batchProgress.total}`
                        : '處理中...'
                      : photos.length > 1
                      ? `批次套用並匯出 ZIP (${photos.length})`
                      : '匯出合成圖'}
                  </span>
                </button>
                {isExportingComposite && photos.length > 1 && (
                  <button
                    type="button"
                    data-testid="cancel-batch-button"
                    onClick={onCancelBatch}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>取消批次</span>
                  </button>
                )}
                {!isExportingComposite && (
                  <button
                    type="button"
                    aria-label="清除已載入圖片"
                    onClick={onClearPhotos}
                    className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-200/70 transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Metadata + AutoSave + Zoom + Undo/Redo + Copy + Reset */}
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 sm:gap-2.5 w-full sm:w-auto sm:ml-auto">
          <div className="flex items-center gap-2 text-xs text-slate-500 font-mono-tabular whitespace-nowrap">
            <span data-testid="canvas-dimensions">
              {dimensions.width} × {dimensions.height} px
            </span>
            <span aria-hidden="true" className="hidden sm:inline">
              ·
            </span>
            <span className="hidden sm:inline">
              {isPhotoMode
                ? `合成 ${output.format.toUpperCase()}`
                : `${output.format.toUpperCase()} ${
                    supportsTransparency(output.format) ? '透明背景' : '純白底'
                  }`}
            </span>
            <span aria-hidden="true">·</span>
            <span data-testid="autosave-status" className="text-slate-500">
              {saveStatus === 'saving' ? '儲存中...' : '已自動儲存'}
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5 ml-auto sm:ml-0">
            {/* Canvas Zoom & Pan Toolbar */}
            <div
              className="inline-flex items-center rounded-lg border border-slate-200 bg-white overflow-hidden divide-x divide-slate-200"
              role="group"
              aria-label="畫布縮放與平移"
            >
              <button
                type="button"
                aria-label="縮小畫布"
                title="縮小 (-)"
                onClick={() =>
                  onZoomChange(Number(Math.max(0.25, zoom - 0.25).toFixed(2)))
                }
                className="p-1.5 text-slate-700 hover:bg-slate-50 hover:text-brand-hover transition-colors cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-testid="zoom-reset-btn"
                onClick={onResetView}
                title="重設縮放與位置 (0)"
                className="px-2 py-1 text-[11px] font-semibold font-mono-tabular text-slate-700 hover:bg-slate-50 min-w-[46px] text-center cursor-pointer"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                aria-label="放大畫布"
                title="放大 (+)"
                onClick={() =>
                  onZoomChange(Number(Math.min(3, zoom + 0.25).toFixed(2)))
                }
                className="p-1.5 text-slate-700 hover:bg-slate-50 hover:text-brand-hover transition-colors cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-pressed={panToolActive}
                aria-label="畫布平移手掌工具"
                title="拖曳平移畫布（或按住空白鍵拖曳）"
                onClick={() => setPanToolActive((v) => !v)}
                className={`p-1.5 transition-colors cursor-pointer ${
                  panToolActive
                    ? 'bg-brand-soft text-brand-strong'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Hand className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              {isViewModified && (
                <button
                  type="button"
                  aria-label="置中復原畫布視角"
                  title="復原置中"
                  onClick={onResetView}
                  className="p-1.5 text-brand-hover hover:bg-brand-soft transition-colors cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div
              className="inline-flex items-center rounded-lg border border-slate-200 bg-white overflow-hidden divide-x divide-slate-200"
              role="group"
              aria-label="操作歷史記錄"
            >
              <button
                type="button"
                disabled={!canUndo}
                onClick={onUndo}
                aria-label="撤銷"
                title="撤銷 (Ctrl+Z)"
                className="p-1.5 text-slate-700 hover:bg-slate-50 hover:text-brand-hover disabled:text-slate-300 disabled:hover:bg-white disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={!canRedo}
                onClick={onRedo}
                aria-label="重做"
                title="重做 (Ctrl+Shift+Z)"
                className="p-1.5 text-slate-700 hover:bg-slate-50 hover:text-brand-hover disabled:text-slate-300 disabled:hover:bg-white disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              disabled={!validation.valid}
              onClick={() => void handleCopyClick()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              )}
              <span>{copied ? '已複製 PNG' : '複製 PNG'}</span>
            </button>

            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>重設</span>
            </button>
          </div>
        </div>
      </div>

      {storageError && (
        <div
          role="alert"
          data-testid="storage-error-banner"
          className="px-3 sm:px-6 py-2 bg-red-50 border-b border-red-200 flex items-center justify-between gap-2 text-xs text-red-700"
        >
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{storageError}</span>
          </span>
          <button
            type="button"
            onClick={onRetryStorageSave}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-white border border-red-200 rounded hover:bg-red-100 shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" />
            <span>重試儲存</span>
          </button>
        </div>
      )}

      {/* Original vs Composite Comparison Bar */}
      {isPhotoMode && activePhoto && (
        <div className="px-3 sm:px-6 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-lg"
              role="group"
              aria-label="原圖與成品比較模式"
            >
              {COMPARISON_OPTIONS.map((opt) => {
                const active = effectiveComparison === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onComparisonModeChange(opt.value)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-white text-brand-hover font-semibold shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.value === 'side-by-side' && (
                      <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    {opt.value === 'slider' && (
                      <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    {opt.value === 'original' && (
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="inline-flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-0.5 text-xs">
              <button
                type="button"
                onClick={onRotateActivePhoto}
                title="旋轉目前照片 90°"
                className="inline-flex items-center gap-1 px-2 py-1 font-medium text-slate-700 hover:text-brand-hover rounded cursor-pointer"
              >
                <RotateCw className="w-3 h-3" aria-hidden="true" />
                <span>旋轉 ({activePhoto.sourceRotation ?? 0}°)</span>
              </button>
              <span aria-hidden="true" className="text-slate-200">|</span>
              {(['full', '1:1', '16:9'] as const).map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  onClick={() => onCropActivePhoto(ratio)}
                  className="px-1.5 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded cursor-pointer"
                  title={`裁切照片比例為 ${ratio === 'full' ? '原比例' : ratio}`}
                >
                  {ratio === 'full' ? '原比例' : ratio}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            {effectiveComparison === 'composite' && (
              <span className="hidden sm:inline">
                拖曳圖層移動、拖曳橘色角點縮放，或按住空白鍵平移畫布
              </span>
            )}
            {effectiveComparison === 'slider' && (
              <span className="inline-flex items-center gap-1 font-mono-tabular">
                <span>對比分割：</span>
                <EditableValue
                  value={splitPercent}
                  min={2}
                  max={98}
                  step={1}
                  unit="%"
                  ariaLabel="對比分割百分比"
                  testId="comparison-split-value"
                  className="text-xs font-semibold text-slate-700 font-mono-tabular"
                  onCommit={(val) => setSplitPercent(val)}
                />
              </span>
            )}
            {photos.length > 1 && (
              <div className="inline-flex items-center gap-1 bg-white border border-slate-200 rounded-md px-1.5 py-0.5 text-slate-700">
                <button
                  type="button"
                  aria-label="上一張圖片"
                  onClick={() =>
                    onSelectPhotoIndex((activePhotoIndex - 1 + photos.length) % photos.length)
                  }
                  className="p-0.5 hover:text-slate-900 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <span className="font-mono-tabular whitespace-nowrap">
                  {activePhotoIndex + 1}/{photos.length}
                </span>
                <button
                  type="button"
                  aria-label="下一張圖片"
                  onClick={() => onSelectPhotoIndex((activePhotoIndex + 1) % photos.length)}
                  className="p-0.5 hover:text-slate-900 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Live Preview Canvas Frame */}
      <div
        onWheel={handleStageWheel}
        className="flex-1 p-3 sm:p-5 lg:p-6 flex flex-col items-center justify-center relative overflow-hidden min-h-[220px] sm:min-h-[280px] lg:min-h-[360px]"
      >
        {effectiveComparison === 'original' && activePhoto ? (
          <div className="relative w-full max-w-3xl h-[240px] sm:h-[320px] lg:h-[calc(100vh-280px)] flex items-center justify-center rounded-xl border border-slate-300/80 shadow-sm overflow-hidden bg-white p-2">
            {activePhoto.url && (
              <img
                src={activePhoto.url}
                alt={`原圖 ${activePhoto.name}`}
                className="block w-full h-full object-contain"
              />
            )}
            <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-slate-900/80 text-white text-[11px] font-medium">
              原圖
            </span>
          </div>
        ) : effectiveComparison === 'side-by-side' && activePhoto ? (
          <div className="w-full max-w-5xl grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <div className="relative flex flex-col items-center justify-center rounded-xl border border-slate-300/80 shadow-sm overflow-hidden bg-white p-2">
              {activePhoto.url && (
                <img
                  src={activePhoto.url}
                  alt={`原圖 ${activePhoto.name}`}
                  className="block w-full h-[190px] sm:h-[260px] lg:h-[calc(100vh-310px)] object-contain rounded"
                />
              )}
              <span className="mt-1.5 text-xs font-medium text-slate-600">原圖</span>
            </div>

            <div className="relative flex flex-col items-center justify-center rounded-xl border border-slate-300/80 shadow-sm overflow-hidden bg-white p-2">
              <div
                ref={viewportBoxRef}
                className="will-change-transform origin-center flex items-center justify-center"
              >
                <canvas
                  ref={canvasRef}
                  data-testid="watermark-canvas"
                  aria-label="即時浮水印成品預覽畫布"
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={endCanvasDrag}
                  onPointerCancel={endCanvasDrag}
                  className={`block max-w-full max-h-[190px] sm:max-h-[280px] lg:max-h-[calc(100vh-310px)] w-auto h-auto object-contain rounded touch-none select-none ${cursorClass}`}
                />
              </div>
              <span className="mt-1.5 text-xs font-semibold text-brand-hover">成品預覽</span>
            </div>
          </div>
        ) : effectiveComparison === 'slider' && activePhoto ? (
          <div
            ref={sliderStageRef}
            data-testid="comparison-slider-stage"
            className="relative max-w-full max-h-[240px] sm:max-h-[320px] lg:max-h-[calc(100vh-280px)] flex items-center justify-center rounded-xl border border-slate-300/80 shadow-sm overflow-hidden bg-white select-none"
          >
            <canvas
              ref={canvasRef}
              data-testid="watermark-canvas"
              aria-label="滑動對比畫布"
              className="block max-w-full max-h-[236px] sm:max-h-[316px] lg:max-h-[calc(100vh-286px)] w-auto h-auto object-contain"
            />
            {activePhoto.url && (
              <img
                src={activePhoto.url}
                alt={`原圖對照 ${activePhoto.name}`}
                className="absolute inset-0 w-full h-full object-fill pointer-events-none select-none [clip-path:inset(0_calc(100%-var(--split-pct,50%))_0_0)]"
              />
            )}
            <span className="absolute top-2.5 left-2.5 z-20 px-2 py-0.5 rounded bg-slate-900/75 text-white text-[11px] font-medium pointer-events-none">
              原圖
            </span>
            <span className="absolute top-2.5 right-2.5 z-20 px-2 py-0.5 rounded bg-brand/90 text-white text-[11px] font-medium pointer-events-none">
              成品
            </span>
            <div
              role="slider"
              tabIndex={0}
              aria-label="原圖與成品比較滑桿"
              aria-valuemin={2}
              aria-valuemax={98}
              aria-valuenow={splitPercent}
              onPointerDown={handleSliderPointerDown}
              onPointerMove={handleSliderPointerMove}
              onPointerUp={handleSliderPointerUp}
              onPointerCancel={handleSliderPointerUp}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') setSplitPercent((v) => Math.max(2, v - 4));
                if (e.key === 'ArrowRight') setSplitPercent((v) => Math.min(98, v + 4));
              }}
              className="absolute inset-y-0 left-[var(--split-pct,50%)] -translate-x-1/2 z-30 w-8 flex items-center justify-center cursor-ew-resize touch-none focus:outline-none"
            >
              <div className="w-0.5 h-full bg-brand shadow-xs" />
              <div className="absolute w-7 h-7 rounded-full bg-brand text-white shadow-md border-2 border-white flex items-center justify-center">
                <MoveHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              </div>
            </div>
          </div>
        ) : (
          <div
            ref={viewportBoxRef}
            className="will-change-transform origin-center max-w-full flex items-center justify-center"
          >
            <div
              className={`relative max-w-full max-h-[240px] sm:max-h-[300px] lg:max-h-[calc(100vh-250px)] flex items-center justify-center rounded-xl border border-slate-300/80 shadow-sm overflow-hidden ${stageSurfaceClass}`}
            >
              <canvas
                ref={canvasRef}
                data-testid="watermark-canvas"
                aria-label="即時浮水印素材預覽畫布"
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={endCanvasDrag}
                onPointerCancel={endCanvasDrag}
                className={`relative z-10 block max-w-full max-h-[234px] sm:max-h-[294px] lg:max-h-[calc(100vh-258px)] w-auto h-auto object-contain touch-none select-none ${cursorClass}`}
              />

              {!validation.valid && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center p-6 text-center bg-white/85 backdrop-blur-[1px]">
                  <p className="text-sm font-semibold text-slate-800">尚未設定有效浮水印圖層</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {validation.error ?? '請輸入文字、上傳 Logo 或啟用圖層顯示'}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Drag hint bar */}
        {!isPhotoMode && validation.valid && (
          <p className="mt-2 text-[11px] text-slate-500 hidden sm:block">
            提示：可直接於畫布拖曳圖層定位（靠近中心自動吸附），或拖曳橘色角點縮放、Ctrl+滾輪縮放畫布
          </p>
        )}

        {/* Transient Export Confirmation */}
        {exportMessage && (
          <div
            role="status"
            aria-live="polite"
            className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium shadow-md whitespace-nowrap"
          >
            {exportMessage}
          </div>
        )}
      </div>

      {/* Enhanced Batch Queue Strip */}
      {photos.length > 0 && (
        <section
          aria-label="批次處理圖片佇列"
          className="px-3 sm:px-6 py-2.5 bg-white border-t border-slate-200 space-y-2 shrink-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <h2 className="text-xs font-semibold text-slate-800 whitespace-nowrap">
                批次佇列（{photos.length} 張）
              </h2>
              {batchProgress && (
                <div className="flex items-center gap-2 min-w-[140px]">
                  <div className="w-24 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      ref={batchFillRef}
                      className="h-full bg-brand transition-all duration-150"
                    />
                  </div>
                  <span className="text-[11px] font-mono-tabular text-slate-600 whitespace-nowrap">
                    {batchProgress.completed}/{batchProgress.total}
                  </span>
                </div>
              )}
            </div>

            <div className="inline-flex items-center gap-2.5">
              {photos.some((p) => p.status === 'error') && !isExportingComposite && (
                <button
                  type="button"
                  data-testid="retry-failed-batch"
                  onClick={onRetryFailedBatch}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-brand-hover bg-brand-soft hover:bg-brand/15 rounded-md transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  <span>
                    重試失敗 ({photos.filter((p) => p.status === 'error').length})
                  </span>
                </button>
              )}

              <button
                type="button"
                disabled={isExportingComposite}
                onClick={onClearPhotos}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-red-600 disabled:opacity-40 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>全部清空</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {photos.map((photo, index) => {
              const isSelected = index === activePhotoIndex;
              const statusInfo = getStatusLabel(photo.status);
              return (
                <div
                  key={photo.id}
                  data-testid={`batch-photo-item-${index}`}
                  className={`w-48 shrink-0 rounded-lg border p-1.5 flex items-center gap-2 transition-colors ${
                    isSelected
                      ? 'border-brand bg-brand-soft/40'
                      : photo.status === 'error'
                      ? 'border-red-200 bg-red-50/40'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectPhotoIndex(index);
                      onBackdropChange('photo');
                    }}
                    className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    {photo.thumbUrl ? (
                      <img
                        src={photo.thumbUrl}
                        alt={photo.name}
                        loading="lazy"
                        decoding="async"
                        className="w-9 h-9 rounded object-cover shrink-0 bg-slate-100"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded shrink-0 bg-slate-100" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-medium text-slate-800 truncate">
                        {photo.name}
                      </p>
                      <p
                        title={photo.error}
                        className={`text-[10px] font-medium truncate ${statusInfo.className}`}
                      >
                        {photo.status === 'error' && photo.error
                          ? `失敗：${photo.error}`
                          : statusInfo.text}
                      </p>
                    </div>
                  </button>

                  <div className="flex flex-col items-center gap-0.5 shrink-0">
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        disabled={index === 0 || isExportingComposite}
                        aria-label={`前移 ${photo.name}`}
                        onClick={() => onMovePhoto(index, 'left')}
                        className="p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowLeft className="w-3 h-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={index === photos.length - 1 || isExportingComposite}
                        aria-label={`後移 ${photo.name}`}
                        onClick={() => onMovePhoto(index, 'right')}
                        className="p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowRight className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={isExportingComposite}
                      aria-label={`移除 ${photo.name}`}
                      onClick={() => onDeletePhoto(index)}
                      className="p-0.5 text-slate-400 hover:text-red-600 disabled:opacity-30 cursor-pointer"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}
