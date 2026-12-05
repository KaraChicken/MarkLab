import { ChangeEvent, useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ImagePlus,
  Redo2,
  RotateCcw,
  Undo2,
  X,
} from 'lucide-react';
import {
  UploadedPhoto,
  ensureWatermarkFontLoaded,
  loadImageElement,
  renderCompositeToCanvas,
  renderWatermarkToCanvas,
} from '../utils/canvasRenderer';
import {
  PreviewBackdrop,
  WatermarkConfig,
  supportsTransparency,
  validateWatermarkConfig,
} from '../utils/watermarkEngine';

interface PreviewStageProps {
  config: WatermarkConfig;
  dimensions: { width: number; height: number };
  backdrop: PreviewBackdrop;
  photos: UploadedPhoto[];
  activePhotoIndex: number;
  isExportingComposite: boolean;
  exportMessage: string | null;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onBackdropChange: (backdrop: PreviewBackdrop) => void;
  onAddPhotos: (files: FileList) => void;
  onSelectPhotoIndex: (index: number) => void;
  onClearPhotos: () => void;
  onDimensionsChange: (dims: { width: number; height: number }) => void;
  onCopyPng: () => Promise<boolean>;
  onExportComposite: () => void;
  onReset: () => void;
}

const BACKDROP_OPTIONS: { value: Exclude<PreviewBackdrop, 'photo'>; label: string }[] = [
  { value: 'checkerboard', label: '透明棋盤' },
  { value: 'light', label: '淺色底' },
  { value: 'dark', label: '深色底' },
];

export function PreviewStage({
  config,
  dimensions,
  backdrop,
  photos,
  activePhotoIndex,
  isExportingComposite,
  exportMessage,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onBackdropChange,
  onAddPhotos,
  onSelectPhotoIndex,
  onClearPhotos,
  onDimensionsChange,
  onCopyPng,
  onExportComposite,
  onReset,
}: PreviewStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const loadedImageRef = useRef<{ url: string; element: HTMLImageElement } | null>(null);
  const [copied, setCopied] = useState(false);

  const validation = validateWatermarkConfig(config);
  const activePhoto = photos[activePhotoIndex] ?? null;
  const isPhotoMode = backdrop === 'photo' && activePhoto !== null;

  useEffect(() => {
    let cancelled = false;

    const draw = async () => {
      if (cancelled || !canvasRef.current) return;

      if (isPhotoMode && activePhoto) {
        let imgEl =
          loadedImageRef.current?.url === activePhoto.url
            ? loadedImageRef.current.element
            : null;
        if (!imgEl) {
          try {
            imgEl = await loadImageElement(activePhoto.url);
            loadedImageRef.current = { url: activePhoto.url, element: imgEl };
          } catch {
            return;
          }
        }
        if (cancelled || !canvasRef.current) return;
        const rendered = renderCompositeToCanvas(canvasRef.current, imgEl, config, {
          maxPreviewDimension: 1400,
        });
        onDimensionsChange(rendered);
      } else {
        const rendered = renderWatermarkToCanvas(canvasRef.current, config, { previewScale: 1 });
        onDimensionsChange(rendered);
      }
    };

    void draw();

    void ensureWatermarkFontLoaded(config).then(() => {
      if (!cancelled) void draw();
    });

    return () => {
      cancelled = true;
    };
  }, [config, isPhotoMode, activePhoto, onDimensionsChange]);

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

  return (
    <main
      data-testid="preview-stage"
      data-text={config.text}
      data-opacity={Math.round(config.opacity * 100)}
      data-fontsize={config.fontSize}
      data-fontstyle={config.fontStyle}
      data-color={config.color}
      data-format={config.format}
      data-mode={config.mode}
      data-position={config.position}
      data-dimensions={`${dimensions.width}x${dimensions.height}`}
      data-can-undo={canUndo}
      data-can-redo={canRedo}
      className="order-1 lg:order-2 flex-1 flex flex-col min-w-0 bg-[#F3F4F6]"
    >
      {/* Subtle Stage Toolbar */}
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
                      ? '處理中...'
                      : photos.length > 1
                      ? `批次匯出 (${photos.length} 張 ZIP)`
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

        {/* Unboxed Metadata Readout + Undo/Redo + Copy PNG + Reset */}
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 sm:gap-3 w-full sm:w-auto sm:ml-auto">
          <div className="flex items-center gap-2 text-xs text-slate-500 font-mono-tabular whitespace-nowrap">
            <span data-testid="canvas-dimensions">
              {dimensions.width} × {dimensions.height} px
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {isPhotoMode
                ? `合成 ${config.format.toUpperCase()}`
                : `${config.format.toUpperCase()} ${
                    supportsTransparency(config.format) ? '透明背景' : '純白底'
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

      {/* Live Preview Canvas Frame */}
      <div className="flex-1 p-3 sm:p-6 lg:p-8 flex flex-col items-center justify-center relative overflow-hidden min-h-[210px] sm:min-h-[280px] lg:min-h-[380px]">
        {isPhotoMode && photos.length > 1 && (
          <div className="mb-2.5 inline-flex items-center gap-2 px-2.5 py-1 bg-white/90 border border-slate-200 rounded-lg text-xs text-slate-700">
            <button
              type="button"
              aria-label="上一張圖片"
              onClick={() =>
                onSelectPhotoIndex((activePhotoIndex - 1 + photos.length) % photos.length)
              }
              className="p-0.5 hover:text-slate-900 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <span className="font-mono-tabular whitespace-nowrap">
              {activePhotoIndex + 1} / {photos.length} · {activePhoto?.name}
            </span>
            <button
              type="button"
              aria-label="下一張圖片"
              onClick={() => onSelectPhotoIndex((activePhotoIndex + 1) % photos.length)}
              className="p-0.5 hover:text-slate-900 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <div
          className={`relative max-w-full max-h-[220px] sm:max-h-[280px] lg:max-h-[calc(100vh-210px)] flex items-center justify-center rounded-xl border border-slate-300/80 shadow-sm overflow-hidden ${stageSurfaceClass}`}
        >
          <canvas
            ref={canvasRef}
            data-testid="watermark-canvas"
            aria-label="即時浮水印素材預覽畫布"
            className="relative z-10 block max-w-full max-h-[212px] sm:max-h-[270px] lg:max-h-[calc(100vh-220px)] w-auto h-auto object-contain"
          />

          {!validation.valid && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center p-6 text-center bg-white/85 backdrop-blur-[1px]">
              <p className="text-sm font-semibold text-slate-800">尚未輸入浮水印文字</p>
              <p className="mt-1 text-xs text-slate-500">請輸入文字，即可即時檢視透明背景素材</p>
            </div>
          )}
        </div>

        {/* Transient Export Confirmation (non-shifting overlay) */}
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
    </main>
  );
}
