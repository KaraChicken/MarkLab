import {
  ChangeEvent,
  PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { EditableValue } from './EditableValue';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Copy,
  Download,
  Eye,
  ImagePlus,
  MoveHorizontal,
  Redo2,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import {
  UploadedPhoto,
  ensureAllLayerFontsLoaded,
  loadImageElement,
  preloadLayerAssets,
  renderCompositeWorkspaceToCanvas,
  renderWorkspaceToCanvas,
} from '../utils/canvasRenderer';
import {
  BatchItemStatus,
  ComparisonMode,
  CustomFontRecord,
  LayerHitBox,
  OutputSettings,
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
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onBackdropChange: (backdrop: PreviewBackdrop) => void;
  onComparisonModeChange: (mode: ComparisonMode) => void;
  onAddPhotos: (files: FileList) => void;
  onSelectPhotoIndex: (index: number) => void;
  onMovePhoto: (index: number, direction: 'left' | 'right') => void;
  onDeletePhoto: (index: number) => void;
  onClearPhotos: () => void;
  onDimensionsChange: (dims: { width: number; height: number }) => void;
  onSelectLayer: (layerId: string) => void;
  onUpdateLayer: (
    layerId: string,
    patch: Record<string, unknown>,
    coalesceKey?: string
  ) => void;
  onCopyPng: () => Promise<boolean>;
  onExportComposite: () => void;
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
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onBackdropChange,
  onComparisonModeChange,
  onAddPhotos,
  onSelectPhotoIndex,
  onMovePhoto,
  onDeletePhoto,
  onClearPhotos,
  onDimensionsChange,
  onSelectLayer,
  onUpdateLayer,
  onCopyPng,
  onExportComposite,
  onReset,
}: PreviewStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const loadedPhotoRef = useRef<{ url: string; element: HTMLImageElement } | null>(null);
  const assetsMapRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const hitBoxesRef = useRef<LayerHitBox[]>([]);
  const dragSessionRef = useRef<DragSession | null>(null);

  const sliderStageRef = useRef<HTMLDivElement | null>(null);
  const sliderDraggingRef = useRef<number | null>(null);
  const batchFillRef = useRef<HTMLDivElement | null>(null);

  const [copied, setCopied] = useState(false);
  const [snapGuides, setSnapGuides] = useState<{ x: boolean; y: boolean }>({
    x: false,
    y: false,
  });
  const [cursorStyle, setCursorStyle] = useState<'default' | 'grab' | 'grabbing' | 'nwse-resize'>(
    'default'
  );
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

  // Keep split slider CSS variable synced cleanly without inline JSX styles
  useEffect(() => {
    if (sliderStageRef.current) {
      sliderStageRef.current.style.setProperty('--split-pct', `${splitPercent}%`);
    }
  }, [splitPercent, effectiveComparison, activePhoto]);

  // Keep batch progress bar CSS width synced without inline JSX styles
  useEffect(() => {
    if (batchFillRef.current && batchProgress && batchProgress.total > 0) {
      const pct = Math.min(100, Math.round((batchProgress.completed / batchProgress.total) * 100));
      batchFillRef.current.style.setProperty('width', `${pct}%`);
    }
  }, [batchProgress]);

  // Draw workspace canvas (supports multi-layer text, image logo, QR code, and photo composite)
  useEffect(() => {
    if (effectiveComparison === 'original') return;
    let cancelled = false;

    const overlayOptions = {
      selectedLayerId,
      lockedLayerIds,
      snapGuides,
      showSelectionOverlay:
        validation.valid &&
        effectiveComparison !== 'slider' &&
        layers.some((l) => l.id === selectedLayerId && l.visible && l.mode === 'single'),
    };

    const drawFrame = async () => {
      if (cancelled || !canvasRef.current) return;

      if (isPhotoMode && activePhoto) {
        let imgEl =
          loadedPhotoRef.current?.url === activePhoto.url
            ? loadedPhotoRef.current.element
            : null;
        if (!imgEl) {
          try {
            imgEl = await loadImageElement(activePhoto.url);
            loadedPhotoRef.current = { url: activePhoto.url, element: imgEl };
          } catch {
            return;
          }
        }
        if (cancelled || !canvasRef.current) return;
        const rendered = renderCompositeWorkspaceToCanvas(
          canvasRef.current,
          imgEl,
          layers,
          output,
          customFonts,
          assetsMapRef.current,
          {
            ...overlayOptions,
            minPreviewDimension: 520,
            maxPreviewDimension: 1400,
          }
        );
        hitBoxesRef.current = rendered.hitBoxes;
        onDimensionsChange({ width: rendered.width, height: rendered.height });
      } else {
        const rendered = renderWorkspaceToCanvas(
          canvasRef.current,
          layers,
          output,
          customFonts,
          assetsMapRef.current,
          overlayOptions
        );
        hitBoxesRef.current = rendered.hitBoxes;
        onDimensionsChange({ width: rendered.width, height: rendered.height });
      }
    };

    void drawFrame();

    void Promise.all([
      preloadLayerAssets(layers).then((map) => {
        assetsMapRef.current = map;
      }),
      ensureAllLayerFontsLoaded(layers, customFonts),
    ]).then(() => {
      if (!cancelled) void drawFrame();
    });

    return () => {
      cancelled = true;
    };
  }, [
    layers,
    output,
    customFonts,
    selectedLayerId,
    lockedLayerIds,
    snapGuides,
    isPhotoMode,
    activePhoto,
    effectiveComparison,
    validation.valid,
    onDimensionsChange,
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

  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!canDragOnCanvas || e.button !== 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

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
    const pt = clientToCanvasPoint(e.clientX, e.clientY);

    const session = dragSessionRef.current;
    if (session && session.pointerId === e.pointerId) {
      if (session.kind === 'move') {
        const nextCenterX = pt.x - session.offsetX;
        const nextCenterY = pt.y - session.offsetY;
        const rawXNorm = nextCenterX / Math.max(1, pt.width);
        const rawYNorm = nextCenterY / Math.max(1, pt.height);
        const snapped = snapDragPosition(rawXNorm, rawYNorm);
        setSnapGuides({ x: snapped.snappedX, y: snapped.snappedY });
        onUpdateLayer(
          session.layerId,
          {
            isFreePosition: true,
            xNorm: snapped.xNorm,
            yNorm: snapped.yNorm,
          },
          `drag:${session.layerId}`
        );
      } else {
        const currentDist = Math.max(
          8,
          Math.hypot(pt.x - session.centerX, pt.y - session.centerY)
        );
        const ratio = currentDist / session.startDist;
        const scaled = session.startSize * ratio;
        if (session.layerType === 'text') {
          onUpdateLayer(
            session.layerId,
            { fontSize: clampFontSize(scaled) },
            `resize:${session.layerId}`
          );
        } else if (session.layerType === 'image') {
          onUpdateLayer(
            session.layerId,
            { size: clampLogoSize(scaled) },
            `resize:${session.layerId}`
          );
        } else {
          onUpdateLayer(
            session.layerId,
            { size: clampQrSize(scaled) },
            `resize:${session.layerId}`
          );
        }
      }
      return;
    }

    // Hover cursor feedback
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
    setSnapGuides({ x: false, y: false });
    setCursorStyle('default');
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
            accept="image/*"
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
                <button
                  type="button"
                  aria-label="清除已載入圖片"
                  onClick={onClearPhotos}
                  className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-200/70 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Metadata Readout + Undo/Redo + Copy PNG + Reset */}
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 sm:gap-3 w-full sm:w-auto sm:ml-auto">
          <div className="flex items-center gap-2 text-xs text-slate-500 font-mono-tabular whitespace-nowrap">
            <span data-testid="canvas-dimensions">
              {dimensions.width} × {dimensions.height} px
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {isPhotoMode
                ? `合成 ${output.format.toUpperCase()}`
                : `${output.format.toUpperCase()} ${
                    supportsTransparency(output.format) ? '透明背景' : '純白底'
                  }`}
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5 ml-auto sm:ml-0">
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

      {/* Original vs Composite Comparison Bar (shown when in Photo Mode) */}
      {isPhotoMode && activePhoto && (
        <div className="px-3 sm:px-6 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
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

          <div className="flex items-center gap-2 text-xs text-slate-500">
            {effectiveComparison === 'composite' && (
              <span className="hidden sm:inline">直接拖曳畫布圖層移動，或拖曳角落控制點縮放</span>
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
      <div className="flex-1 p-3 sm:p-5 lg:p-6 flex flex-col items-center justify-center relative overflow-hidden min-h-[220px] sm:min-h-[280px] lg:min-h-[360px]">
        {effectiveComparison === 'original' && activePhoto ? (
          <div className="relative w-full max-w-3xl h-[240px] sm:h-[320px] lg:h-[calc(100vh-280px)] flex items-center justify-center rounded-xl border border-slate-300/80 shadow-sm overflow-hidden bg-white p-2">
            <img
              src={activePhoto.url}
              alt={`原圖 ${activePhoto.name}`}
              className="block w-full h-full object-contain"
            />
            <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-slate-900/80 text-white text-[11px] font-medium">
              原圖
            </span>
          </div>
        ) : effectiveComparison === 'side-by-side' && activePhoto ? (
          <div className="w-full max-w-5xl grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <div className="relative flex flex-col items-center justify-center rounded-xl border border-slate-300/80 shadow-sm overflow-hidden bg-white p-2">
              <img
                src={activePhoto.url}
                alt={`原圖 ${activePhoto.name}`}
                className="block w-full h-[190px] sm:h-[260px] lg:h-[calc(100vh-310px)] object-contain rounded"
              />
              <span className="mt-1.5 text-xs font-medium text-slate-600">原圖</span>
            </div>

            <div className="relative flex flex-col items-center justify-center rounded-xl border border-slate-300/80 shadow-sm overflow-hidden bg-white p-2">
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
            <img
              src={activePhoto.url}
              alt={`原圖對照 ${activePhoto.name}`}
              className="absolute inset-0 w-full h-full object-fill pointer-events-none select-none [clip-path:inset(0_calc(100%-var(--split-pct,50%))_0_0)]"
            />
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
        )}

        {/* Drag hint bar when in standalone composite mode */}
        {!isPhotoMode && validation.valid && (
          <p className="mt-2 text-[11px] text-slate-500 hidden sm:block">
            提示：可直接於畫布拖曳單一圖層定位（靠近中心自動吸附對齊線），或拖曳橘色角落控制點縮放大小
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

            <button
              type="button"
              onClick={onClearPhotos}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-red-600 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>全部清空</span>
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {photos.map((photo, index) => {
              const isSelected = index === activePhotoIndex;
              const statusInfo = getStatusLabel(photo.status);
              return (
                <div
                  key={photo.id}
                  data-testid={`batch-photo-item-${index}`}
                  className={`w-44 shrink-0 rounded-lg border p-1.5 flex items-center gap-2 transition-colors ${
                    isSelected
                      ? 'border-brand bg-brand-soft/40'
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
                    <img
                      src={photo.url}
                      alt={photo.name}
                      className="w-9 h-9 rounded object-cover shrink-0 bg-slate-100"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-medium text-slate-800 truncate">
                        {photo.name}
                      </p>
                      <p className={`text-[10px] font-medium ${statusInfo.className}`}>
                        {statusInfo.text}
                      </p>
                    </div>
                  </button>

                  <div className="flex flex-col items-center gap-0.5 shrink-0">
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        disabled={index === 0}
                        aria-label={`前移 ${photo.name}`}
                        onClick={() => onMovePhoto(index, 'left')}
                        className="p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowLeft className="w-3 h-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={index === photos.length - 1}
                        aria-label={`後移 ${photo.name}`}
                        onClick={() => onMovePhoto(index, 'right')}
                        className="p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowRight className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                    <button
                      type="button"
                      aria-label={`移除 ${photo.name}`}
                      onClick={() => onDeletePhoto(index)}
                      className="p-0.5 text-slate-400 hover:text-red-600 cursor-pointer"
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
