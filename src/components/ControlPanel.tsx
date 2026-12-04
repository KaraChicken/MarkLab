import { X } from 'lucide-react';
import {
  COLOR_SWATCHES,
  CanvasPreset,
  ExportFormat,
  FontStyleKey,
  WatermarkConfig,
  WatermarkMode,
  clampAngle,
  clampFontSize,
  clampOpacity,
  clampSpacing,
  supportsTransparency,
} from '../utils/watermarkEngine';

interface ControlPanelProps {
  config: WatermarkConfig;
  activePresetId: string;
  validationError?: string;
  onChange: (patch: Partial<WatermarkConfig>) => void;
  onApplyPreset: (presetId: string) => void;
}

const MOBILE_PRESETS = [
  { id: 'diagonal-stamp', label: '斜角印記' },
  { id: 'tiled-grid', label: '滿版防盜' },
  { id: 'minimal-corner', label: '極簡橫標' },
];

const FORMAT_OPTIONS: { value: ExportFormat; label: string }[] = [
  { value: 'png', label: 'PNG' },
  { value: 'webp', label: 'WEBP' },
  { value: 'jpg', label: 'JPG' },
];

const CANVAS_PRESETS: { value: CanvasPreset; label: string }[] = [
  { value: 'auto', label: '自動裁切' },
  { value: 'square', label: '1:1' },
  { value: 'landscape', label: '16:9' },
  { value: 'portrait', label: '9:16' },
];

const FONT_STYLES: { value: FontStyleKey; label: string }[] = [
  { value: 'sans', label: '無襯線' },
  { value: 'serif', label: '襯線體' },
  { value: 'mono', label: '等寬體' },
];

export function ControlPanel({
  config,
  activePresetId,
  validationError,
  onChange,
  onApplyPreset,
}: ControlPanelProps) {
  const opacityPercent = Math.round(config.opacity * 100);

  return (
    <aside
      aria-label="浮水印參數設定"
      className="order-2 lg:order-1 w-full lg:w-[360px] shrink-0 bg-white border-t lg:border-t-0 lg:border-r border-slate-200 flex flex-col lg:overflow-y-auto"
    >
      <div className="p-4 sm:p-5 space-y-4">
        {/* Mobile Quick Presets (Desktop uses TopBar nav) */}
        <section className="space-y-1.5 md:hidden">
          <span className="block text-xs font-semibold text-slate-500">快速樣式範本</span>
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg" role="group" aria-label="快速樣式範本">
            {MOBILE_PRESETS.map((preset) => {
              const active = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onApplyPreset(preset.id)}
                  className={`py-2 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white text-blue-600 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-5 lg:gap-4 items-start">
          <div className="space-y-4">
            {/* Watermark Text */}
            <section className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="watermark-text-input" className="text-sm font-semibold text-slate-900">
              浮水印文字
            </label>
            {config.text.length > 0 && (
              <button
                type="button"
                onClick={() => onChange({ text: '' })}
                aria-label="清除浮水印文字"
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 px-1.5 py-0.5 rounded transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>清除</span>
              </button>
            )}
          </div>
          <textarea
            id="watermark-text-input"
            rows={2}
            value={config.text}
            onChange={(e) => onChange({ text: e.target.value })}
            placeholder="輸入文字（可按 Enter 換行）..."
            className={`w-full rounded-lg border px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 resize-none transition-colors focus:outline-none focus:ring-2 ${
              validationError
                ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                : 'border-slate-300 focus:border-blue-600 focus:ring-blue-100'
            }`}
          />
          {validationError && (
            <p role="alert" className="text-xs font-medium text-red-600">
              {validationError}
            </p>
          )}
        </section>

        <hr className="border-slate-200/80" />

        {/* Core Controls: Opacity & Font Size */}
        <section className="space-y-3.5">
          {/* Opacity */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="opacity-slider" className="text-sm font-semibold text-slate-900">
                透明度
              </label>
              <span
                data-testid="opacity-value"
                className="text-sm font-semibold text-slate-800 font-mono-tabular"
              >
                {opacityPercent}%
              </span>
            </div>
            <input
              id="opacity-slider"
              type="range"
              min={5}
              max={100}
              step={1}
              value={opacityPercent}
              onChange={(e) => onChange({ opacity: clampOpacity(Number(e.target.value) / 100) })}
              className="studio-slider w-full"
            />
          </div>

          {/* Font Size */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="fontsize-slider" className="text-sm font-semibold text-slate-900">
                字體大小
              </label>
              <span
                data-testid="fontsize-value"
                className="text-sm font-semibold text-slate-800 font-mono-tabular"
              >
                {config.fontSize} px
              </span>
            </div>
            <input
              id="fontsize-slider"
              type="range"
              min={12}
              max={200}
              step={1}
              value={config.fontSize}
              onChange={(e) => onChange({ fontSize: clampFontSize(Number(e.target.value)) })}
              className="studio-slider w-full"
            />
          </div>
        </section>
          </div>

          <hr className="border-slate-200/80 md:hidden lg:block" />

          <div className="space-y-4">
        {/* Layout, Angle, Color & Typography */}
        <section className="space-y-3.5">
          {/* Layout Mode */}
          <div className="space-y-2">
            <span className="block text-sm font-semibold text-slate-900">排版模式</span>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg" role="group" aria-label="排版模式">
              {(
                [
                  { value: 'single', label: '單一印記' },
                  { value: 'tiled', label: '滿版平鋪' },
                ] as { value: WatermarkMode; label: string }[]
              ).map((item) => {
                const active = config.mode === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange({ mode: item.value })}
                    className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tiled Spacing (Conditional) */}
          {config.mode === 'tiled' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="spacing-slider" className="text-sm font-semibold text-slate-900">
                  平鋪間距
                </label>
                <span className="text-sm font-semibold text-slate-800 font-mono-tabular">
                  {config.spacing} px
                </span>
              </div>
              <input
                id="spacing-slider"
                type="range"
                min={32}
                max={320}
                step={2}
                value={config.spacing}
                onChange={(e) => onChange({ spacing: clampSpacing(Number(e.target.value)) })}
                className="studio-slider w-full"
              />
            </div>
          )}

          {/* Angle */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="angle-slider" className="text-sm font-semibold text-slate-900">
                旋轉角度
              </label>
              <div className="flex items-center gap-2">
                {config.angle !== 0 && (
                  <button
                    type="button"
                    onClick={() => onChange({ angle: 0 })}
                    className="text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
                  >
                    歸零
                  </button>
                )}
                <span
                  data-testid="angle-value"
                  className="text-sm font-semibold text-slate-800 font-mono-tabular"
                >
                  {config.angle}°
                </span>
              </div>
            </div>
            <input
              id="angle-slider"
              type="range"
              min={-90}
              max={90}
              step={1}
              value={config.angle}
              onChange={(e) => onChange({ angle: clampAngle(Number(e.target.value)) })}
              className="studio-slider w-full"
            />
          </div>

          {/* Color */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900">文字顏色</span>
              <span className="text-xs text-slate-500 font-mono-tabular uppercase">{config.color}</span>
            </div>
            <div className="flex items-center gap-2.5">
              {COLOR_SWATCHES.map((swatch) => {
                const selected = config.color.toUpperCase() === swatch.hex.toUpperCase();
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    aria-label={`選擇顏色 ${swatch.label}`}
                    aria-pressed={selected}
                    onClick={() => onChange({ color: swatch.hex })}
                    className={`w-8 h-8 rounded-full border transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                      selected
                        ? 'ring-2 ring-blue-600 ring-offset-2 scale-105 border-slate-300'
                        : 'border-slate-300 hover:scale-105'
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  />
                );
              })}
              <label
                htmlFor="custom-color-picker"
                className="ml-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                <span>自訂</span>
                <input
                  id="custom-color-picker"
                  type="color"
                  aria-label="自訂文字顏色"
                  value={config.color}
                  onChange={(e) => onChange({ color: e.target.value })}
                  className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer"
                />
              </label>
            </div>
          </div>

          {/* Font Family */}
          <div className="space-y-2">
            <span className="block text-sm font-semibold text-slate-900">字體風格</span>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg" role="group" aria-label="字體風格">
              {FONT_STYLES.map((font) => {
                const active = config.fontStyle === font.value;
                return (
                  <button
                    key={font.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange({ fontStyle: font.value })}
                    className={`py-1.5 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {font.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <hr className="border-slate-200/80" />

        {/* Output Format & Canvas Size */}
        <section className="space-y-3">
          <div className="space-y-1.5">
            <span className="block text-sm font-semibold text-slate-900">輸出格式</span>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg" role="group" aria-label="輸出格式">
              {FORMAT_OPTIONS.map((fmt) => {
                const active = config.format === fmt.value;
                return (
                  <button
                    key={fmt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange({ format: fmt.value })}
                    className={`py-1.5 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-white text-blue-600 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {fmt.label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-slate-500">
              {supportsTransparency(config.format)
                ? '支援透明背景，可直接疊加於任何圖片。'
                : 'JPG 不支援透明背景，匯出將填白底。'}
            </p>
          </div>

          <div className="space-y-1.5">
            <span className="block text-sm font-semibold text-slate-900">素材畫布比例</span>
            <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg" role="group" aria-label="素材畫布比例">
              {CANVAS_PRESETS.map((preset) => {
                const active = config.canvasPreset === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange({ canvasPreset: preset.value })}
                    className={`py-1.5 px-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
          </div>
        </div>
      </div>
    </aside>
  );
}
