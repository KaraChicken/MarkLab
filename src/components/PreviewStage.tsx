import { ChangeEvent, useEffect, useRef } from 'react';
import { ImagePlus, RotateCcw, X } from 'lucide-react';
import { renderWatermarkToCanvas } from '../utils/canvasRenderer';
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
  testImageUrl: string | null;
  exportMessage: string | null;
  onBackdropChange: (backdrop: PreviewBackdrop) => void;
  onUploadTestImage: (url: string | null) => void;
  onDimensionsChange: (dims: { width: number; height: number }) => void;
  onReset: () => void;
}

const BACKDROP_OPTIONS: { value: PreviewBackdrop; label: string }[] = [
  { value: 'checkerboard', label: '透明棋盤' },
  { value: 'light', label: '淺色底' },
  { value: 'dark', label: '深色底' },
];

export function PreviewStage({
  config,
  dimensions,
  backdrop,
  testImageUrl,
  exportMessage,
  onBackdropChange,
  onUploadTestImage,
  onDimensionsChange,
  onReset,
}: PreviewStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const validation = validateWatermarkConfig(config);

  useEffect(() => {
    let cancelled = false;

    const draw = () => {
      if (cancelled || !canvasRef.current) return;
      const rendered = renderWatermarkToCanvas(canvasRef.current, config, { previewScale: 1 });
      onDimensionsChange(rendered);
    };

    draw();

    // Re-render once web fonts finish loading so Chinese & custom display fonts draw crisply
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) draw();
      });
    }

    return () => {
      cancelled = true;
    };
  }, [config, onDimensionsChange]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadTestImage(reader.result);
        onBackdropChange('photo');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const stageSurfaceClass =
    backdrop === 'dark'
      ? 'bg-slate-900'
      : backdrop === 'light'
      ? 'bg-white'
      : 'checkerboard-surface';

  return (
    <main
      data-testid="preview-stage"
      data-text={config.text}
      data-opacity={Math.round(config.opacity * 100)}
      data-fontsize={config.fontSize}
      data-format={config.format}
      data-mode={config.mode}
      data-dimensions={`${dimensions.width}x${dimensions.height}`}
      className="order-1 lg:order-2 flex-1 flex flex-col min-w-0 bg-[#F3F4F6]"
    >
      {/* Subtle Stage Toolbar */}
      <div className="px-3 sm:px-6 py-2.5 bg-white/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-between sm:justify-start">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg" role="group" aria-label="預覽背景切換">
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
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
            aria-label="載入預覽測試底圖"
          />
          {testImageUrl ? (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                aria-pressed={backdrop === 'photo'}
                onClick={() => onBackdropChange('photo')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  backdrop === 'photo'
                    ? 'bg-blue-50 border-blue-200 text-blue-700'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span>底圖預覽</span>
              </button>
              <button
                type="button"
                aria-label="移除測試底圖"
                onClick={() => {
                  onUploadTestImage(null);
                  if (backdrop === 'photo') onBackdropChange('checkerboard');
                }}
                className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-200/70 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              <span>套用底圖測試</span>
            </button>
          )}
        </div>

        {/* Unboxed Metadata Readout + Reset */}
        <div className="flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto sm:ml-auto">
          <div className="flex items-center gap-2 text-xs text-slate-500 font-mono-tabular whitespace-nowrap">
            <span data-testid="canvas-dimensions">
              {dimensions.width} × {dimensions.height} px
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {config.format.toUpperCase()} {supportsTransparency(config.format) ? '透明背景' : '純白底'}
            </span>
          </div>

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

      {/* Live Preview Canvas Frame */}
      <div className="flex-1 p-3 sm:p-6 lg:p-8 flex flex-col items-center justify-center relative overflow-hidden min-h-[210px] sm:min-h-[280px] lg:min-h-[380px]">
        <div
          className={`relative max-w-full max-h-[220px] sm:max-h-[280px] lg:max-h-[calc(100vh-190px)] flex items-center justify-center rounded-xl border border-slate-300/80 shadow-sm overflow-hidden ${stageSurfaceClass}`}
        >
          {backdrop === 'photo' && testImageUrl && (
            <img
              src={testImageUrl}
              alt="預覽測試底圖"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
            />
          )}

          <canvas
            ref={canvasRef}
            data-testid="watermark-canvas"
            aria-label="即時浮水印素材預覽畫布"
            className="relative z-10 block max-w-full max-h-[212px] sm:max-h-[270px] lg:max-h-[calc(100vh-200px)] w-auto h-auto object-contain"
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
