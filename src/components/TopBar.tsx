import { Download } from 'lucide-react';
import { ExportFormat } from '../utils/watermarkEngine';

export interface PresetOption {
  id: string;
  label: string;
}

interface TopBarProps {
  activePresetId: string;
  onApplyPreset: (presetId: string) => void;
  format: ExportFormat;
  canExport: boolean;
  isExporting: boolean;
  onExport: () => void;
}

const PRESETS: PresetOption[] = [
  { id: 'diagonal-stamp', label: '斜角印記' },
  { id: 'tiled-grid', label: '滿版防盜' },
  { id: 'minimal-corner', label: '極簡橫標' },
];

export function TopBar({
  activePresetId,
  onApplyPreset,
  format,
  canExport,
  isExporting,
  onExport,
}: TopBarProps) {
  const formatUpper = format.toUpperCase();

  return (
    <header className="sticky top-0 z-30 h-14 shrink-0 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-3 sm:px-6 flex items-center justify-between gap-3 lg:gap-8">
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
              className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 cursor-pointer ${
                isActive
                  ? 'text-blue-600 border-blue-600'
                  : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </nav>

      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onExport}
          disabled={!canExport || isExporting}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 active:bg-blue-800 disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{isExporting ? '匯出中...' : `下載 ${formatUpper} 素材`}</span>
        </button>
      </div>
    </header>
  );
}
