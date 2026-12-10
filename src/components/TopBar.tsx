import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Download, Keyboard } from 'lucide-react';
import { ExportFormat } from '../utils/watermarkEngine';
import { PWAInstallButton } from './PWAStatusControls';

export interface PresetOption {
  id: string;
  label: string;
}

interface FormatOption {
  value: ExportFormat;
  label: string;
  description: string;
}

interface TopBarProps {
  activePresetId: string;
  onApplyPreset: (presetId: string) => void;
  format: ExportFormat;
  canExport: boolean;
  isExporting: boolean;
  onSelectFormatAndExport: (format: ExportFormat) => void;
  onExport: () => void;
  onOpenShortcuts: () => void;
}

const PRESETS: PresetOption[] = [
  { id: 'diagonal-stamp', label: '斜角印記' },
  { id: 'tiled-grid', label: '滿版防盜' },
  { id: 'minimal-corner', label: '極簡橫標' },
];

const FORMAT_OPTIONS: FormatOption[] = [
  { value: 'png', label: 'PNG', description: '預設 · 支援透明背景' },
  { value: 'webp', label: 'WEBP', description: '輕量 · 支援透明背景' },
  { value: 'jpg', label: 'JPG', description: '純白底 · 無透明通道' },
];

export function TopBar({
  activePresetId,
  onApplyPreset,
  format,
  canExport,
  isExporting,
  onSelectFormatAndExport,
  onExport,
  onOpenShortcuts,
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const formatUpper = format.toUpperCase();

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-30 h-14 shrink-0 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 lg:gap-8">
      <a
        href="#top"
        onClick={(e) => e.preventDefault()}
        className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
      >
        ClearMark 水印工坊
      </a>

      <nav aria-label="快速樣式範本" className="hidden md:flex items-center gap-6">
        {PRESETS.map((preset) => {
          const isActive = activePresetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onApplyPreset(preset.id)}
              className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand cursor-pointer ${
                isActive
                  ? 'text-brand-hover border-brand'
                  : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </nav>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <PWAInstallButton />

        <button
          type="button"
          onClick={onOpenShortcuts}
          aria-label="快捷鍵設定"
          title="快捷鍵設定"
          className="inline-flex items-center gap-1.5 p-2 sm:px-2.5 sm:py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Keyboard className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">快捷鍵</span>
        </button>

        <div ref={menuContainerRef} className="relative flex items-center shrink-0">
          <div className="inline-flex items-stretch rounded-lg shadow-xs overflow-hidden">
            <button
              type="button"
              onClick={onExport}
              disabled={!canExport || isExporting}
              className="inline-flex items-center gap-1.5 sm:gap-2 pl-3 pr-2.5 sm:pl-4 sm:pr-3 py-2 text-xs sm:text-sm font-semibold text-white bg-brand hover:bg-brand-hover active:bg-brand-active disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{isExporting ? '匯出中...' : `下載 ${formatUpper} 素材`}</span>
            </button>

            <button
              type="button"
              aria-label="選擇輸出格式"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              disabled={isExporting}
              onClick={() => setMenuOpen((prev) => !prev)}
              className={`inline-flex items-center justify-center px-2 sm:px-2.5 border-l transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                !canExport || isExporting
                  ? 'bg-slate-300 text-slate-600 border-slate-400/50 hover:bg-slate-300/90'
                  : 'bg-brand text-white border-white/25 hover:bg-brand-hover active:bg-brand-active'
              }`}
            >
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-150 ${menuOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>

          {menuOpen && (
            <div
              role="menu"
              aria-label="輸出格式選單"
              className="absolute right-0 top-full mt-2 w-60 bg-white rounded-xl border border-slate-200 shadow-lg py-1.5 z-50"
            >
              <div className="px-3 py-1.5 text-xs font-semibold text-slate-500 border-b border-slate-100">
                {canExport ? '輸出格式（點擊立即下載）' : '選擇輸出格式'}
              </div>
              <div className="py-1">
                {FORMAT_OPTIONS.map((opt) => {
                  const selected = format === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="menuitemradio"
                      aria-checked={selected}
                      onClick={() => {
                        setMenuOpen(false);
                        onSelectFormatAndExport(opt.value);
                      }}
                      className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        selected
                          ? 'bg-brand-soft text-brand-strong'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold leading-tight">{opt.label}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{opt.description}</div>
                      </div>
                      {selected && (
                        <Check className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
