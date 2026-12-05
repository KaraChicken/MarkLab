import { useState } from 'react';
import { X } from 'lucide-react';
import {
  COLOR_SWATCHES,
  CanvasPreset,
  FONT_PRESETS,
  POSITION_GRID,
  WatermarkConfig,
  WatermarkMode,
  WatermarkPosition,
  clampAngle,
  clampFontSize,
  clampLetterSpacing,
  clampMargin,
  clampOpacity,
  clampSpacing,
  clampStrokeWidth,
} from '../utils/watermarkEngine';

interface ControlPanelProps {
  config: WatermarkConfig;
  activePresetId: string;
  isPhotoBackdropActive: boolean;
  validationError?: string;
  onChange: (patch: Partial<WatermarkConfig>) => void;
  onApplyPreset: (presetId: string) => void;
}

type InspectorTab = 'basic' | 'style';

const MOBILE_PRESETS = [
  { id: 'diagonal-stamp', label: '斜角印記' },
  { id: 'tiled-grid', label: '滿版防盜' },
  { id: 'minimal-corner', label: '極簡橫標' },
];

const CANVAS_PRESETS: { value: CanvasPreset; label: string }[] = [
  { value: 'auto', label: '自動裁切' },
  { value: 'square', label: '1:1' },
  { value: 'landscape', label: '16:9' },
  { value: 'portrait', label: '9:16' },
];

export function ControlPanel({
  config,
  activePresetId,
  isPhotoBackdropActive,
  validationError,
  onChange,
  onApplyPreset,
}: ControlPanelProps) {
  const [activeTab, setActiveTab] = useState<InspectorTab>('basic');
  const opacityPercent = Math.round(config.opacity * 100);

  const handleSelectPosition = (pos: WatermarkPosition) => {
    const patch: Partial<WatermarkConfig> = { position: pos };
    if (pos !== 'center' && config.canvasPreset === 'auto' && !isPhotoBackdropActive) {
      patch.canvasPreset = 'square';
    }
    onChange(patch);
  };

  return (
    <aside
      aria-label="浮水印參數設定"
      className="order-2 lg:order-1 w-full lg:w-[360px] shrink-0 bg-white border-t lg:border-t-0 lg:border-r border-slate-200 flex flex-col lg:overflow-y-auto"
    >
      {/* Inspector Tab Bar */}
      <div className="px-4 sm:px-5 pt-3 pb-2 border-b border-slate-200/80 bg-white shrink-0">
        <div
          className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg"
          role="tablist"
          aria-label="設定分頁"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'basic'}
            onClick={() => setActiveTab('basic')}
            className={`py-1.5 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'basic'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            基本設定
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'style'}
            onClick={() => setActiveTab('style')}
            className={`py-1.5 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'style'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            進階樣式
          </button>
        </div>
      </div>

      <div className="p-4 sm:p-5 space-y-4">
        {activeTab === 'basic' ? (
          <>
            {/* Mobile Quick Presets */}
            <section className="space-y-1.5 md:hidden">
              <span className="block text-xs font-semibold text-slate-500">快速樣式範本</span>
              <div
                className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg"
                role="group"
                aria-label="快速樣式範本"
              >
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
                          ? 'bg-white text-brand-hover shadow-xs'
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
              {/* Column 1: Text, Opacity, Font Size */}
              <div className="space-y-4">
                <section className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="watermark-text-input"
                      className="text-sm font-semibold text-slate-900"
                    >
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
                        : 'border-slate-300 focus:border-brand focus:ring-brand-ring'
                    }`}
                  />
                  {validationError && (
                    <p role="alert" className="text-xs font-medium text-red-600">
                      {validationError}
                    </p>
                  )}
                </section>

                <hr className="border-slate-200/80" />

                <section className="space-y-3.5">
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
                      onChange={(e) =>
                        onChange({ opacity: clampOpacity(Number(e.target.value) / 100) })
                      }
                      className="studio-slider w-full"
                    />
                  </div>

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

                  <div className="space-y-1.5 pt-0.5">
                    <span className="block text-sm font-semibold text-slate-900">字體</span>
                    <div
                      className="grid grid-cols-5 gap-1 p-1 bg-slate-100 rounded-lg"
                      role="group"
                      aria-label="字體選項"
                    >
                      {FONT_PRESETS.map((preset) => {
                        const active = config.fontStyle === preset.value;
                        return (
                          <button
                            key={preset.value}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              onChange({
                                fontStyle: preset.value,
                                fontWeight: preset.weight,
                              })
                            }
                            className={`py-1.5 px-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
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

              <hr className="border-slate-200/80 md:hidden lg:block" />

              {/* Column 2: Layout Mode, 9-Grid Position / Spacing, Angle, Canvas Ratio */}
              <div className="space-y-4">
                <section className="space-y-3.5">
                  <div className="space-y-2">
                    <span className="block text-sm font-semibold text-slate-900">排版模式</span>
                    <div
                      className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg"
                      role="group"
                      aria-label="排版模式"
                    >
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
                            className={`py-1.5 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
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

                  {config.mode === 'single' ? (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                        <span className="text-sm font-semibold text-slate-900 whitespace-nowrap">
                          對齊位置
                        </span>
                        <div
                          className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg shrink-0"
                          role="group"
                          aria-label="九宮格對齊位置"
                        >
                          {POSITION_GRID.map((pos) => {
                            const active = config.position === pos.value;
                            return (
                              <button
                                key={pos.value}
                                type="button"
                                title={pos.label}
                                aria-label={`位置：${pos.label}`}
                                aria-pressed={active}
                                onClick={() => handleSelectPosition(pos.value)}
                                className={`group w-8 h-8 rounded-md flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand ${
                                  active
                                    ? 'bg-brand shadow-xs'
                                    : 'bg-white/75 hover:bg-white'
                                }`}
                              >
                                <span
                                  aria-hidden="true"
                                  className={`block transition-transform ${
                                    active
                                      ? 'w-2.5 h-2.5 rounded-[3px] bg-white'
                                      : 'w-1.5 h-1.5 rounded-full bg-slate-400 group-hover:bg-slate-600'
                                  }`}
                                />
                              </button>
                            );
                          })}
                        </div>
                        <div
                          data-testid="position-status"
                          className="flex flex-col items-end text-right min-w-0"
                        >
                          <span className="text-[11px] font-medium text-slate-400 leading-tight whitespace-nowrap">
                            目前
                          </span>
                          <span className="text-2xl font-bold tracking-tight text-brand leading-tight whitespace-nowrap">
                            {POSITION_GRID.find((p) => p.value === config.position)?.label ?? '置中'}
                          </span>
                        </div>
                      </div>

                      {config.position !== 'center' && (
                        <div className="space-y-1.5 pt-0.5">
                          <div className="flex items-center justify-between">
                            <label htmlFor="margin-slider" className="text-xs font-semibold text-slate-700">
                              安全邊距
                            </label>
                            <span
                              data-testid="margin-value"
                              className="text-xs font-semibold text-slate-700 font-mono-tabular"
                            >
                              {config.margin} px
                            </span>
                          </div>
                          <input
                            id="margin-slider"
                            type="range"
                            min={0}
                            max={200}
                            step={2}
                            value={config.margin}
                            onChange={(e) => onChange({ margin: clampMargin(Number(e.target.value)) })}
                            className="studio-slider w-full"
                          />
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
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

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label htmlFor="angle-slider" className="text-sm font-semibold text-slate-900">
                        旋轉角度
                      </label>
                      <div className="flex items-center gap-2">
                        {config.angle !== 0 && (
                          <button
                            type="button"
                            onClick={() => onChange({ angle: 0 })}
                            className="text-xs font-medium text-brand-hover hover:text-brand-strong cursor-pointer"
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

                  {!isPhotoBackdropActive && (
                    <div className="space-y-1.5">
                      <span className="block text-sm font-semibold text-slate-900">素材畫布比例</span>
                      <div
                        className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg"
                        role="group"
                        aria-label="素材畫布比例"
                      >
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
                  )}
                </section>
              </div>
            </div>
          </>
        ) : (
          /* Tab 2: Advanced Style (Color, Font, Letter Spacing, Stroke, Shadow) */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-5 lg:gap-4 items-start">
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900">文字顏色</span>
                  <span className="text-xs text-slate-500 font-mono-tabular uppercase">
                    {config.color}
                  </span>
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
                        className={`w-8 h-8 rounded-full border transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                          selected
                            ? 'ring-2 ring-brand ring-offset-2 scale-105 border-slate-300'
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

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="letter-spacing-slider" className="text-sm font-semibold text-slate-900">
                    字距微調
                  </label>
                  <span
                    data-testid="letter-spacing-value"
                    className="text-sm font-semibold text-slate-800 font-mono-tabular"
                  >
                    {config.letterSpacing} px
                  </span>
                </div>
                <input
                  id="letter-spacing-slider"
                  type="range"
                  min={-2}
                  max={24}
                  step={1}
                  value={config.letterSpacing}
                  onChange={(e) =>
                    onChange({ letterSpacing: clampLetterSpacing(Number(e.target.value)) })
                  }
                  className="studio-slider w-full"
                />
              </div>
            </div>

            <hr className="border-slate-200/80 md:hidden lg:block" />

            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="stroke-width-slider" className="text-sm font-semibold text-slate-900">
                    文字外框描邊
                  </label>
                  <span
                    data-testid="stroke-width-value"
                    className="text-sm font-semibold text-slate-800 font-mono-tabular"
                  >
                    {config.strokeWidth} px
                  </span>
                </div>
                <input
                  id="stroke-width-slider"
                  type="range"
                  min={0}
                  max={8}
                  step={0.5}
                  value={config.strokeWidth}
                  onChange={(e) =>
                    onChange({ strokeWidth: clampStrokeWidth(Number(e.target.value)) })
                  }
                  className="studio-slider w-full"
                />

                {config.strokeWidth > 0 && (
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs font-medium text-slate-600">描邊顏色</span>
                    <div className="inline-flex items-center gap-1.5">
                      {[
                        { hex: '#FFFFFF', label: '白色描邊' },
                        { hex: '#0F172A', label: '深墨描邊' },
                      ].map((opt) => {
                        const active =
                          config.strokeColor.toUpperCase() === opt.hex.toUpperCase();
                        return (
                          <button
                            key={opt.hex}
                            type="button"
                            aria-label={opt.label}
                            aria-pressed={active}
                            onClick={() => onChange({ strokeColor: opt.hex })}
                            className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                              active
                                ? 'border-brand bg-brand-soft text-brand-strong'
                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            {opt.hex === '#FFFFFF' ? '純白' : '深墨'}
                          </button>
                        );
                      })}
                      <input
                        type="color"
                        aria-label="自訂描邊顏色"
                        value={config.strokeColor}
                        onChange={(e) => onChange({ strokeColor: e.target.value })}
                        className="w-6 h-6 p-0 border border-slate-300 rounded cursor-pointer"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between py-2 border-t border-slate-200/80">
                <div>
                  <span className="block text-sm font-semibold text-slate-900">文字微陰影</span>
                  <span className="text-xs text-slate-500">提升複雜背景下的立體感與辨識度</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={config.shadowEnabled}
                  aria-label="切換文字微陰影"
                  onClick={() => onChange({ shadowEnabled: !config.shadowEnabled })}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                    config.shadowEnabled ? 'bg-brand' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                      config.shadowEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
