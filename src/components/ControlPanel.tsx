import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { EditableValue } from './EditableValue';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  CopyPlus,
  Crop,
  Eye,
  EyeOff,
  FileDown,
  FileUp,
  HardDrive,
  History,
  Image as ImageIcon,
  Link2,
  Lock,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  RotateCw,
  Trash2,
  Type,
  Unlink2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { SUPPORTED_IMAGE_ACCEPT } from '../utils/canvasRenderer';
import { AutoBackupEntry, StorageQuotaStats } from '../utils/storage';
import {
  BatchSettings,
  CustomFontRecord,
  DEFAULT_IMAGE_CROP,
  ImageCropRect,
  OutputCanvasPreset,
  OutputSettings,
  QuarterRotation,
  SavedStylePreset,
  WatermarkLayer,
  clampDimension,
  clampLogoSize,
  clampQrSize,
  clampQuality,
  computeAspectLockedDimension,
  computeImageLayerDimensions,
  formatBatchFilename,
  formatBytes,
  normalizeCropRect,
  rotateQuarter,
} from '../utils/layersEngine';
import {
  COLOR_SWATCHES,
  ExportFormat,
  FONT_PRESETS,
  POSITION_GRID,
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
  layers: WatermarkLayer[];
  selectedLayerId: string;
  output: OutputSettings;
  batchSettings: BatchSettings;
  customFonts: CustomFontRecord[];
  savedPresets: SavedStylePreset[];
  activePresetId: string;
  isPhotoBackdropActive: boolean;
  estimatedFileSize: number | null;
  validationError?: string;
  fontUploadError?: string | null;
  storageQuota: StorageQuotaStats | null;
  storageError: string | null;
  autoBackups: AutoBackupEntry[];
  onSelectLayer: (id: string) => void;
  onUpdateLayer: (layerId: string, patch: Record<string, unknown>) => void;
  onAddTextLayer: () => void;
  onAddLogoFile: (file: File) => void;
  onReplaceLogoFile: (layerId: string, file: File) => void;
  onAddQrLayer: () => void;
  onDuplicateLayer: (layerId: string) => void;
  onMoveLayer: (layerId: string, direction: 'up' | 'down') => void;
  onDeleteLayer: (layerId: string) => void;
  onUploadFontFile: (file: File) => void;
  onRenameCustomFont: (fontId: string, name: string) => void;
  onDeleteCustomFont: (fontId: string) => void;
  onUpdateOutput: (patch: Partial<OutputSettings>) => void;
  onUpdateBatchSettings: (patch: Partial<BatchSettings>) => void;
  onApplyPreset: (presetId: string) => void;
  onSaveStylePreset: (name: string) => void;
  onApplySavedPreset: (preset: SavedStylePreset) => void;
  onRenameSavedPreset: (id: string, name: string) => void;
  onDeleteSavedPreset: (id: string) => void;
  onExportWorkspaceJson: () => void;
  onImportWorkspaceJson: (file: File) => void;
  onRetryStorageSave: () => void;
  onCreateBackupNow: () => void;
  onRestoreBackup: (entry: AutoBackupEntry) => void;
  onClearLocalStorage: () => void;
}

type InspectorTab = 'layers' | 'output' | 'styles';

const QUICK_PRESETS = [
  { id: 'diagonal-stamp', label: '斜角印記' },
  { id: 'tiled-grid', label: '滿版防盜' },
  { id: 'minimal-corner', label: '極簡橫標' },
];

const CANVAS_PRESETS: { value: OutputCanvasPreset; label: string }[] = [
  { value: 'auto', label: '自動' },
  { value: 'square', label: '1:1' },
  { value: 'landscape', label: '16:9' },
  { value: 'portrait', label: '9:16' },
  { value: 'custom', label: '自訂' },
];

const EXPORT_FORMATS: { value: ExportFormat; label: string }[] = [
  { value: 'png', label: 'PNG' },
  { value: 'webp', label: 'WEBP' },
  { value: 'jpg', label: 'JPG' },
];

export function ControlPanel({
  layers,
  selectedLayerId,
  output,
  batchSettings,
  customFonts,
  savedPresets,
  activePresetId,
  isPhotoBackdropActive,
  estimatedFileSize,
  validationError,
  fontUploadError,
  storageQuota,
  storageError,
  autoBackups,
  onSelectLayer,
  onUpdateLayer,
  onAddTextLayer,
  onAddLogoFile,
  onReplaceLogoFile,
  onAddQrLayer,
  onDuplicateLayer,
  onMoveLayer,
  onDeleteLayer,
  onUploadFontFile,
  onRenameCustomFont,
  onDeleteCustomFont,
  onUpdateOutput,
  onUpdateBatchSettings,
  onApplyPreset,
  onSaveStylePreset,
  onApplySavedPreset,
  onRenameSavedPreset,
  onDeleteSavedPreset,
  onExportWorkspaceJson,
  onImportWorkspaceJson,
  onRetryStorageSave,
  onCreateBackupNow,
  onRestoreBackup,
  onClearLocalStorage,
}: ControlPanelProps) {
  const [activeTab, setActiveTab] = useState<InspectorTab>('layers');
  const [showAdvancedText, setShowAdvancedText] = useState(false);
  const [newStyleName, setNewStyleName] = useState('');
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [editingPresetName, setEditingPresetName] = useState('');
  const [editingFontId, setEditingFontId] = useState<string | null>(null);
  const [editingFontName, setEditingFontName] = useState('');
  const [confirmClearLocal, setConfirmClearLocal] = useState(false);
  const [widthDraft, setWidthDraft] = useState(String(output.customWidth));
  const [heightDraft, setHeightDraft] = useState(String(output.customHeight));

  useEffect(() => {
    setWidthDraft(String(output.customWidth));
  }, [output.customWidth]);

  useEffect(() => {
    setHeightDraft(String(output.customHeight));
  }, [output.customHeight]);

  const addLogoInputRef = useRef<HTMLInputElement | null>(null);
  const replaceLogoInputRef = useRef<HTMLInputElement | null>(null);
  const fontInputRef = useRef<HTMLInputElement | null>(null);
  const projectJsonInputRef = useRef<HTMLInputElement | null>(null);

  const selectedLayer = layers.find((l) => l.id === selectedLayerId) ?? layers[0];
  const displayLayers = [...layers].reverse();
  const opacityPercent = Math.round((selectedLayer?.opacity ?? 0.45) * 100);

  const handleSelectPosition = (pos: WatermarkPosition) => {
    if (!selectedLayer) return;
    onUpdateLayer(selectedLayer.id, { position: pos, isFreePosition: false });
    if (pos !== 'center' && output.canvasPreset === 'auto' && !isPhotoBackdropActive) {
      onUpdateOutput({ canvasPreset: 'square' });
    }
  };

  const handleAddLogoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onAddLogoFile(file);
    e.target.value = '';
  };

  const handleReplaceLogoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && selectedLayer?.type === 'image') {
      onReplaceLogoFile(selectedLayer.id, file);
    }
    e.target.value = '';
  };

  const handleFontFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onUploadFontFile(file);
    e.target.value = '';
  };

  const commitDimensionValue = (axis: 'width' | 'height', rawValue: string) => {
    const num = Number(rawValue);
    if (!Number.isFinite(num) || num <= 0) {
      setWidthDraft(String(output.customWidth));
      setHeightDraft(String(output.customHeight));
      return;
    }

    if (output.lockAspectRatio) {
      const dims = computeAspectLockedDimension(
        axis,
        num,
        output.customWidth,
        output.customHeight
      );
      onUpdateOutput({
        canvasPreset: 'custom',
        customWidth: dims.width,
        customHeight: dims.height,
      });
    } else if (axis === 'width') {
      onUpdateOutput({ canvasPreset: 'custom', customWidth: clampDimension(num) });
    } else {
      onUpdateOutput({ canvasPreset: 'custom', customHeight: clampDimension(num) });
    }
  };

  const handleDimensionInput = (axis: 'width' | 'height', rawValue: string) => {
    if (axis === 'width') setWidthDraft(rawValue);
    else setHeightDraft(rawValue);

    const num = Number(rawValue);
    if (!Number.isFinite(num) || num < 64) return;
    commitDimensionValue(axis, rawValue);
  };

  const handleSavePresetSubmit = () => {
    const trimmed = newStyleName.trim();
    if (!trimmed) return;
    onSaveStylePreset(trimmed);
    setNewStyleName('');
  };

  const currentPositionLabel = selectedLayer?.isFreePosition
    ? '自由'
    : POSITION_GRID.find((p) => p.value === selectedLayer?.position)?.label ?? '置中';

  return (
    <aside
      aria-label="浮水印參數設定"
      className="order-2 lg:order-1 w-full lg:w-[360px] shrink-0 bg-white border-t lg:border-t-0 lg:border-r border-slate-200 flex flex-col lg:overflow-y-auto"
    >
      <input
        ref={addLogoInputRef}
        type="file"
        accept={SUPPORTED_IMAGE_ACCEPT}
        onChange={handleAddLogoChange}
        className="hidden"
        aria-label="上傳 Logo 圖層（PNG/SVG/JPG/WebP/AVIF/GIF）"
      />
      <input
        ref={replaceLogoInputRef}
        type="file"
        accept={SUPPORTED_IMAGE_ACCEPT}
        onChange={handleReplaceLogoChange}
        className="hidden"
        aria-label="更換 Logo 圖片"
      />
      <input
        ref={fontInputRef}
        type="file"
        accept=".ttf,.otf,font/ttf,font/otf"
        onChange={handleFontFileChange}
        className="hidden"
        aria-label="上傳 TTF 或 OTF 自訂字型"
      />
      <input
        ref={projectJsonInputRef}
        type="file"
        accept=".json,application/json"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onImportWorkspaceJson(file);
          e.target.value = '';
        }}
        className="hidden"
        aria-label="匯入專案 JSON 備份檔案"
      />

      {/* Inspector Tab Bar */}
      <div className="px-4 sm:px-5 pt-3 pb-2 border-b border-slate-200/80 bg-white shrink-0 sticky top-0 z-10">
        <div
          className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg"
          role="tablist"
          aria-label="設定分頁"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'layers'}
            onClick={() => setActiveTab('layers')}
            className={`py-1.5 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'layers'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            圖層屬性
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'output'}
            onClick={() => setActiveTab('output')}
            className={`py-1.5 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'output'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            尺寸壓縮
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'styles'}
            onClick={() => setActiveTab('styles')}
            className={`py-1.5 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'styles'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            樣式庫
          </button>
        </div>
      </div>

      <div className="p-4 sm:p-5 space-y-4">
        {activeTab === 'layers' && selectedLayer && (
          <>
            {/* Multi-Layer Stack Manager */}
            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900">
                  圖層管理 ({layers.length})
                </span>
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={onAddTextLayer}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                    title="新增文字圖層"
                  >
                    <Plus className="w-3 h-3" aria-hidden="true" />
                    <span>文字</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => addLogoInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                    title="上傳 PNG/SVG Logo"
                  >
                    <Plus className="w-3 h-3" aria-hidden="true" />
                    <span>Logo</span>
                  </button>
                  <button
                    type="button"
                    onClick={onAddQrLayer}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                    title="新增 QR Code 圖層"
                  >
                    <Plus className="w-3 h-3" aria-hidden="true" />
                    <span>QR</span>
                  </button>
                </div>
              </div>

              <div
                className="space-y-1 max-h-40 overflow-y-auto pr-0.5"
                role="listbox"
                aria-label="浮水印圖層列表"
              >
                {displayLayers.map((layer, displayIdx) => {
                  const selected = layer.id === selectedLayer.id;
                  const canMoveUp = displayIdx > 0;
                  const canMoveDown = displayIdx < displayLayers.length - 1;

                  return (
                    <div
                      key={layer.id}
                      role="option"
                      aria-selected={selected}
                      onClick={() => onSelectLayer(layer.id)}
                      className={`flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                        selected
                          ? 'border-brand bg-brand-soft/60 text-slate-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        {layer.type === 'text' ? (
                          <Type className="w-3.5 h-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                        ) : layer.type === 'image' ? (
                          <ImageIcon
                            className="w-3.5 h-3.5 shrink-0 text-slate-500"
                            aria-hidden="true"
                          />
                        ) : (
                          <QrCode className="w-3.5 h-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                        )}
                        <span
                          className={`truncate font-medium ${
                            !layer.visible ? 'line-through text-slate-400' : ''
                          }`}
                        >
                          {layer.type === 'text'
                            ? layer.text.split('\n')[0]?.trim() || layer.name
                            : layer.name}
                        </span>
                      </div>

                      <div
                        className="inline-flex items-center gap-0.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          disabled={!canMoveUp}
                          onClick={() => onMoveLayer(layer.id, 'up')}
                          aria-label={`上移圖層 ${layer.name}`}
                          title="上移一層"
                          className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30 disabled:cursor-not-allowed rounded cursor-pointer"
                        >
                          <ArrowUp className="w-3 h-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={!canMoveDown}
                          onClick={() => onMoveLayer(layer.id, 'down')}
                          aria-label={`下移圖層 ${layer.name}`}
                          title="下移一層"
                          className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30 disabled:cursor-not-allowed rounded cursor-pointer"
                        >
                          <ArrowDown className="w-3 h-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateLayer(layer.id)}
                          aria-label={`複製圖層 ${layer.name}`}
                          title="複製圖層"
                          className="p-1 text-slate-500 hover:text-slate-900 rounded cursor-pointer"
                        >
                          <CopyPlus className="w-3 h-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateLayer(layer.id, { visible: !layer.visible })}
                          aria-label={layer.visible ? `隱藏圖層 ${layer.name}` : `顯示圖層 ${layer.name}`}
                          title={layer.visible ? '隱藏' : '顯示'}
                          className={`p-1 rounded cursor-pointer ${
                            layer.visible
                              ? 'text-slate-600 hover:text-slate-900'
                              : 'text-slate-400 hover:text-slate-700'
                          }`}
                        >
                          {layer.visible ? (
                            <Eye className="w-3 h-3" aria-hidden="true" />
                          ) : (
                            <EyeOff className="w-3 h-3" aria-hidden="true" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateLayer(layer.id, { locked: !layer.locked })}
                          aria-label={layer.locked ? `解鎖圖層 ${layer.name}` : `鎖定圖層 ${layer.name}`}
                          title={layer.locked ? '解鎖' : '鎖定'}
                          className={`p-1 rounded cursor-pointer ${
                            layer.locked
                              ? 'text-brand-hover'
                              : 'text-slate-500 hover:text-slate-900'
                          }`}
                        >
                          {layer.locked ? (
                            <Lock className="w-3 h-3" aria-hidden="true" />
                          ) : (
                            <Unlock className="w-3 h-3" aria-hidden="true" />
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={layers.length <= 1}
                          onClick={() => onDeleteLayer(layer.id)}
                          aria-label={`刪除圖層 ${layer.name}`}
                          title="刪除圖層"
                          className="p-1 text-slate-400 hover:text-red-600 disabled:opacity-30 disabled:cursor-not-allowed rounded cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <hr className="border-slate-200/80" />

            {selectedLayer.locked && (
              <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-100 text-xs text-slate-600">
                <span>此圖層已鎖定，畫布上無法拖曳或縮放</span>
                <button
                  type="button"
                  onClick={() => onUpdateLayer(selectedLayer.id, { locked: false })}
                  className="font-semibold text-brand-hover hover:text-brand-strong whitespace-nowrap cursor-pointer"
                >
                  解除鎖定
                </button>
              </div>
            )}

            {/* Selected Layer Specific Controls */}
            <fieldset disabled={selectedLayer.locked} className="space-y-4 disabled:opacity-60">
              {selectedLayer.type === 'text' && (
                <>
                  <section className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="watermark-text-input"
                        className="text-sm font-semibold text-slate-900"
                      >
                        浮水印文字
                      </label>
                      {selectedLayer.text.length > 0 && (
                        <button
                          type="button"
                          onClick={() => onUpdateLayer(selectedLayer.id, { text: '' })}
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
                      value={selectedLayer.text}
                      onChange={(e) => onUpdateLayer(selectedLayer.id, { text: e.target.value })}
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

                  <section className="space-y-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="fontsize-slider"
                          className="text-sm font-semibold text-slate-900"
                        >
                          字體大小
                        </label>
                        <EditableValue
                          value={selectedLayer.fontSize}
                          min={12}
                          max={200}
                          step={1}
                          unit=" px"
                          ariaLabel="字體大小"
                          disabled={selectedLayer.locked}
                          testId="fontsize-value"
                          onCommit={(val) =>
                            onUpdateLayer(selectedLayer.id, {
                              fontSize: clampFontSize(val),
                            })
                          }
                        />
                      </div>
                      <input
                        id="fontsize-slider"
                        type="range"
                        min={12}
                        max={200}
                        step={1}
                        value={selectedLayer.fontSize}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, {
                            fontSize: clampFontSize(Number(e.target.value)),
                          })
                        }
                        className="studio-slider w-full"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">字體</span>
                        <button
                          type="button"
                          onClick={() => fontInputRef.current?.click()}
                          className="inline-flex items-center gap-1 text-xs font-medium text-brand-hover hover:text-brand-strong cursor-pointer"
                        >
                          <Upload className="w-3 h-3" aria-hidden="true" />
                          <span>上傳 TTF/OTF</span>
                        </button>
                      </div>
                      <div
                        className="grid grid-cols-5 gap-1 p-1 bg-slate-100 rounded-lg"
                        role="group"
                        aria-label="字體選項"
                      >
                        {FONT_PRESETS.map((preset) => {
                          const active = selectedLayer.fontStyle === preset.value;
                          return (
                            <button
                              key={preset.value}
                              type="button"
                              aria-pressed={active}
                              onClick={() =>
                                onUpdateLayer(selectedLayer.id, {
                                  fontStyle: preset.value,
                                  fontWeight: preset.weight,
                                  customFontId: undefined,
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

                      {customFonts.length > 0 && (
                        <div className="space-y-1.5 pt-1" data-testid="custom-fonts-list">
                          {customFonts.map((font) => {
                            const active =
                              selectedLayer.fontStyle === 'custom' &&
                              selectedLayer.customFontId === font.id;
                            const usageCount = layers.filter(
                              (l) =>
                                l.type === 'text' &&
                                l.fontStyle === 'custom' &&
                                l.customFontId === font.id
                            ).length;
                            const isError = font.status === 'error';
                            const isEditing = editingFontId === font.id;

                            return (
                              <div
                                key={font.id}
                                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-xs transition-colors ${
                                  isError
                                    ? 'border-red-300 bg-red-50/70'
                                    : active
                                    ? 'border-brand bg-brand-soft/60'
                                    : 'border-slate-200 bg-white'
                                }`}
                              >
                                {isEditing ? (
                                  <div className="flex items-center gap-1 flex-1 min-w-0">
                                    <input
                                      type="text"
                                      value={editingFontName}
                                      onChange={(e) => setEditingFontName(e.target.value)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter' && editingFontName.trim()) {
                                          onRenameCustomFont(font.id, editingFontName.trim());
                                          setEditingFontId(null);
                                        }
                                      }}
                                      aria-label="重新命名自訂字型"
                                      className="w-full rounded border border-brand px-2 py-0.5 text-xs text-slate-900 focus:outline-none"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (editingFontName.trim()) {
                                          onRenameCustomFont(font.id, editingFontName.trim());
                                        }
                                        setEditingFontId(null);
                                      }}
                                      aria-label="確認字型名稱"
                                      className="p-1 text-emerald-600 hover:bg-emerald-50 rounded cursor-pointer"
                                    >
                                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                    </button>
                                  </div>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      disabled={isError}
                                      aria-pressed={active}
                                      onClick={() =>
                                        onUpdateLayer(selectedLayer.id, {
                                          fontStyle: 'custom',
                                          customFontId: font.id,
                                        })
                                      }
                                      className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer disabled:cursor-not-allowed"
                                      title={font.errorMessage}
                                    >
                                      <span
                                        className={`font-semibold truncate ${
                                          isError
                                            ? 'text-red-700'
                                            : active
                                            ? 'text-brand-strong'
                                            : 'text-slate-800'
                                        }`}
                                      >
                                        {font.name}
                                      </span>
                                      <span
                                        className={`shrink-0 px-1.5 py-0.5 text-[10px] font-medium rounded ${
                                          isError
                                            ? 'bg-red-100 text-red-700'
                                            : usageCount > 0
                                            ? 'bg-emerald-100 text-emerald-700'
                                            : 'bg-slate-100 text-slate-500'
                                        }`}
                                      >
                                        {isError
                                          ? '載入失敗'
                                          : usageCount > 0
                                          ? `使用中 (${usageCount})`
                                          : '未使用'}
                                      </span>
                                    </button>

                                    <div className="inline-flex items-center gap-0.5 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingFontId(font.id);
                                          setEditingFontName(font.name);
                                        }}
                                        aria-label={`重新命名 ${font.name}`}
                                        title="重新命名字型"
                                        className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                                      >
                                        <Pencil className="w-3 h-3" aria-hidden="true" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => onDeleteCustomFont(font.id)}
                                        aria-label={`刪除字型 ${font.name}`}
                                        title="刪除字型"
                                        className="p-1 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                                      >
                                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                                      </button>
                                    </div>
                                  </>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {fontUploadError && (
                        <p role="alert" className="text-xs font-medium text-red-600">
                          {fontUploadError}
                        </p>
                      )}
                    </div>

                    {/* Text Color Row */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-slate-900">文字顏色</span>
                        <span className="text-xs text-slate-500 font-mono-tabular uppercase">
                          {selectedLayer.color}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {COLOR_SWATCHES.map((swatch) => {
                          const selected =
                            selectedLayer.color.toUpperCase() === swatch.hex.toUpperCase();
                          return (
                            <button
                              key={swatch.hex}
                              type="button"
                              aria-label={`選擇顏色 ${swatch.label}`}
                              aria-pressed={selected}
                              onClick={() =>
                                onUpdateLayer(selectedLayer.id, { color: swatch.hex })
                              }
                              className={`w-7 h-7 rounded-full border transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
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
                          className="ml-auto inline-flex items-center gap-1.5 px-2 py-1 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                        >
                          <span>自訂</span>
                          <input
                            id="custom-color-picker"
                            type="color"
                            aria-label="自訂文字顏色"
                            value={selectedLayer.color}
                            onChange={(e) =>
                              onUpdateLayer(selectedLayer.id, { color: e.target.value })
                            }
                            className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer"
                          />
                        </label>
                      </div>
                    </div>
                  </section>
                </>
              )}

              {selectedLayer.type === 'image' && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-slate-200 bg-slate-50/70">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {selectedLayer.imageDataUrl ? (
                        <img
                          src={selectedLayer.imageDataUrl}
                          alt={selectedLayer.imageName}
                          className="w-10 h-10 object-contain rounded bg-white border border-slate-200 p-1 shrink-0"
                        />
                      ) : (
                        <div
                          aria-label={selectedLayer.imageName}
                          className="w-10 h-10 flex items-center justify-center rounded bg-white border border-slate-200 p-1 shrink-0 text-slate-400"
                        >
                          <ImageIcon className="w-4 h-4" aria-hidden="true" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-800 truncate">
                          {selectedLayer.imageName}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono-tabular">
                          {selectedLayer.naturalWidth} × {selectedLayer.naturalHeight} px
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => replaceLogoInputRef.current?.click()}
                      className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                    >
                      更換
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label htmlFor="logo-size-slider" className="text-sm font-semibold text-slate-900">
                        Logo 寬度（等比例）
                      </label>
                      <EditableValue
                        value={selectedLayer.size}
                        min={24}
                        max={1200}
                        step={1}
                        unit=" px"
                        displayText={`${selectedLayer.size} × ${computeImageLayerDimensions(selectedLayer).height} px`}
                        ariaLabel="Logo 寬度"
                        disabled={selectedLayer.locked}
                        testId="logosize-value"
                        className="text-xs font-semibold text-slate-700 font-mono-tabular"
                        onCommit={(val) =>
                          onUpdateLayer(selectedLayer.id, {
                            size: clampLogoSize(val),
                          })
                        }
                      />
                    </div>
                    <input
                      id="logo-size-slider"
                      type="range"
                      min={24}
                      max={600}
                      step={2}
                      value={selectedLayer.size}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, {
                          size: clampLogoSize(Number(e.target.value)),
                        })
                      }
                      className="studio-slider w-full"
                    />
                  </div>

                  {/* Logo Image Crop & Quarter Rotation */}
                  <div className="space-y-2 pt-1 border-t border-slate-200/80">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                        <Crop className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                        <span>來源裁切與旋轉</span>
                      </span>
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateLayer(selectedLayer.id, {
                              sourceRotation: rotateQuarter(
                                (selectedLayer.sourceRotation ?? 0) as QuarterRotation,
                                90
                              ),
                            })
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
                          title="順時針旋轉圖片 90°"
                        >
                          <RotateCw className="w-3 h-3" aria-hidden="true" />
                          <span>旋轉 90° ({selectedLayer.sourceRotation ?? 0}°)</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg">
                      {(
                        [
                          { id: 'full', label: '原比例' },
                          { id: '1:1', label: '1:1' },
                          { id: '4:3', label: '4:3' },
                          { id: '16:9', label: '16:9' },
                        ] as const
                      ).map((preset) => {
                        const natW = Math.max(1, selectedLayer.naturalWidth);
                        const natH = Math.max(1, selectedLayer.naturalHeight);
                        const currCrop = normalizeCropRect(selectedLayer.crop);
                        const isFull =
                          currCrop.x === 0 &&
                          currCrop.y === 0 &&
                          currCrop.width === 1 &&
                          currCrop.height === 1;

                        const applyRatioCrop = (ratioKey: typeof preset.id) => {
                          if (ratioKey === 'full') {
                            onUpdateLayer(selectedLayer.id, {
                              crop: { ...DEFAULT_IMAGE_CROP },
                            });
                            return;
                          }
                          const targetRatio =
                            ratioKey === '1:1' ? 1 : ratioKey === '4:3' ? 4 / 3 : 16 / 9;
                          const srcRatio = natW / natH;
                          let cropW = 1;
                          let cropH = 1;
                          if (srcRatio > targetRatio) {
                            cropW = Math.max(0.1, targetRatio / srcRatio);
                          } else if (srcRatio < targetRatio) {
                            cropH = Math.max(0.1, srcRatio / targetRatio);
                          }
                          const nextCrop: ImageCropRect = {
                            x: Number(((1 - cropW) / 2).toFixed(4)),
                            y: Number(((1 - cropH) / 2).toFixed(4)),
                            width: Number(cropW.toFixed(4)),
                            height: Number(cropH.toFixed(4)),
                          };
                          onUpdateLayer(selectedLayer.id, { crop: nextCrop });
                        };

                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => applyRatioCrop(preset.id)}
                            className={`py-1 text-[11px] font-semibold rounded transition-colors cursor-pointer ${
                              preset.id === 'full' && isFull
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </section>
              )}

              {selectedLayer.type === 'qrcode' && (
                <section className="space-y-3">
                  <div className="space-y-1.5">
                    <label htmlFor="qr-content-input" className="text-sm font-semibold text-slate-900">
                      QR Code 網址或文字
                    </label>
                    <input
                      id="qr-content-input"
                      type="text"
                      value={selectedLayer.content}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, { content: e.target.value })
                      }
                      placeholder="https://example.com 或文字..."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand-ring"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label htmlFor="qr-size-slider" className="text-sm font-semibold text-slate-900">
                        QR 尺寸
                      </label>
                      <EditableValue
                        value={selectedLayer.size}
                        min={40}
                        max={800}
                        step={1}
                        unit=" px"
                        ariaLabel="QR 尺寸"
                        disabled={selectedLayer.locked}
                        testId="qrsize-value"
                        onCommit={(val) =>
                          onUpdateLayer(selectedLayer.id, {
                            size: clampQrSize(val),
                          })
                        }
                      />
                    </div>
                    <input
                      id="qr-size-slider"
                      type="range"
                      min={40}
                      max={480}
                      step={4}
                      value={selectedLayer.size}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, {
                          size: clampQrSize(Number(e.target.value)),
                        })
                      }
                      className="studio-slider w-full"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-slate-700">底色與模組色</span>
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateLayer(selectedLayer.id, {
                            backgroundColor:
                              selectedLayer.backgroundColor === 'transparent'
                                ? '#FFFFFF'
                                : 'transparent',
                          })
                        }
                        className={`px-2 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                          selectedLayer.backgroundColor === 'transparent'
                            ? 'border-brand bg-brand-soft text-brand-strong'
                            : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        {selectedLayer.backgroundColor === 'transparent' ? '透明底' : '純白底'}
                      </button>
                      <input
                        type="color"
                        aria-label="QR Code 前景顏色"
                        value={selectedLayer.foregroundColor}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, { foregroundColor: e.target.value })
                        }
                        className="w-7 h-7 p-0 border border-slate-300 rounded cursor-pointer"
                      />
                    </div>
                  </div>
                </section>
              )}

              {/* Shared Opacity, Layout Mode, 9-Grid Alignment, Angle */}
              <section className="space-y-3.5 pt-1">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="opacity-slider" className="text-sm font-semibold text-slate-900">
                      透明度
                    </label>
                    <EditableValue
                      value={opacityPercent}
                      min={5}
                      max={100}
                      step={1}
                      unit="%"
                      ariaLabel="透明度"
                      disabled={selectedLayer.locked}
                      testId="opacity-value"
                      onCommit={(val) =>
                        onUpdateLayer(selectedLayer.id, {
                          opacity: clampOpacity(val / 100),
                        })
                      }
                    />
                  </div>
                  <input
                    id="opacity-slider"
                    type="range"
                    min={5}
                    max={100}
                    step={1}
                    value={opacityPercent}
                    onChange={(e) =>
                      onUpdateLayer(selectedLayer.id, {
                        opacity: clampOpacity(Number(e.target.value) / 100),
                      })
                    }
                    className="studio-slider w-full"
                  />
                </div>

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
                      const active = selectedLayer.mode === item.value;
                      return (
                        <button
                          key={item.value}
                          type="button"
                          aria-pressed={active}
                          onClick={() => onUpdateLayer(selectedLayer.id, { mode: item.value })}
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

                {selectedLayer.mode === 'single' ? (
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
                          const active =
                            !selectedLayer.isFreePosition && selectedLayer.position === pos.value;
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
                          {currentPositionLabel}
                        </span>
                      </div>
                    </div>

                    {selectedLayer.isFreePosition && (
                      <div className="flex items-center justify-between gap-3 pt-0.5 text-xs text-slate-600">
                        <span className="font-semibold text-slate-700">自由座標</span>
                        <div className="inline-flex items-center gap-3">
                          <span className="inline-flex items-center gap-1">
                            <span className="text-slate-400">X</span>
                            <EditableValue
                              value={Math.round(selectedLayer.xNorm * 100)}
                              min={2}
                              max={98}
                              step={1}
                              unit="%"
                              ariaLabel="自由座標 X 百分比"
                              disabled={selectedLayer.locked}
                              testId="free-x-value"
                              className="text-xs font-semibold text-slate-700 font-mono-tabular"
                              onCommit={(val) =>
                                onUpdateLayer(selectedLayer.id, {
                                  isFreePosition: true,
                                  xNorm: Number((val / 100).toFixed(4)),
                                })
                              }
                            />
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <span className="text-slate-400">Y</span>
                            <EditableValue
                              value={Math.round(selectedLayer.yNorm * 100)}
                              min={2}
                              max={98}
                              step={1}
                              unit="%"
                              ariaLabel="自由座標 Y 百分比"
                              disabled={selectedLayer.locked}
                              testId="free-y-value"
                              className="text-xs font-semibold text-slate-700 font-mono-tabular"
                              onCommit={(val) =>
                                onUpdateLayer(selectedLayer.id, {
                                  isFreePosition: true,
                                  yNorm: Number((val / 100).toFixed(4)),
                                })
                              }
                            />
                          </span>
                        </div>
                      </div>
                    )}

                    {!selectedLayer.isFreePosition && selectedLayer.position !== 'center' && (
                      <div className="space-y-1.5 pt-0.5">
                        <div className="flex items-center justify-between">
                          <label htmlFor="margin-slider" className="text-xs font-semibold text-slate-700">
                            安全邊距
                          </label>
                          <EditableValue
                            value={selectedLayer.margin}
                            min={0}
                            max={200}
                            step={1}
                            unit=" px"
                            ariaLabel="安全邊距"
                            disabled={selectedLayer.locked}
                            testId="margin-value"
                            className="text-xs font-semibold text-slate-700 font-mono-tabular"
                            onCommit={(val) =>
                              onUpdateLayer(selectedLayer.id, {
                                margin: clampMargin(val),
                              })
                            }
                          />
                        </div>
                        <input
                          id="margin-slider"
                          type="range"
                          min={0}
                          max={200}
                          step={2}
                          value={selectedLayer.margin}
                          onChange={(e) =>
                            onUpdateLayer(selectedLayer.id, {
                              margin: clampMargin(Number(e.target.value)),
                            })
                          }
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
                      <EditableValue
                        value={selectedLayer.spacing}
                        min={32}
                        max={320}
                        step={1}
                        unit=" px"
                        ariaLabel="平鋪間距"
                        disabled={selectedLayer.locked}
                        testId="spacing-value"
                        onCommit={(val) =>
                          onUpdateLayer(selectedLayer.id, {
                            spacing: clampSpacing(val),
                          })
                        }
                      />
                    </div>
                    <input
                      id="spacing-slider"
                      type="range"
                      min={32}
                      max={320}
                      step={2}
                      value={selectedLayer.spacing}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, {
                          spacing: clampSpacing(Number(e.target.value)),
                        })
                      }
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
                      {selectedLayer.angle !== 0 && (
                        <button
                          type="button"
                          onClick={() => onUpdateLayer(selectedLayer.id, { angle: 0 })}
                          className="text-xs font-medium text-brand-hover hover:text-brand-strong cursor-pointer"
                        >
                          歸零
                        </button>
                      )}
                      <EditableValue
                        value={selectedLayer.angle}
                        min={-90}
                        max={90}
                        step={1}
                        unit="°"
                        ariaLabel="旋轉角度"
                        disabled={selectedLayer.locked}
                        testId="angle-value"
                        onCommit={(val) =>
                          onUpdateLayer(selectedLayer.id, {
                            angle: clampAngle(val),
                          })
                        }
                      />
                    </div>
                  </div>
                  <input
                    id="angle-slider"
                    type="range"
                    min={-90}
                    max={90}
                    step={1}
                    value={selectedLayer.angle}
                    onChange={(e) =>
                      onUpdateLayer(selectedLayer.id, {
                        angle: clampAngle(Number(e.target.value)),
                      })
                    }
                    className="studio-slider w-full"
                  />
                </div>

                {/* Collapsible Advanced Text FX (Letter spacing, Stroke, Shadow) */}
                {selectedLayer.type === 'text' && (
                  <div className="pt-1 border-t border-slate-200/80">
                    <button
                      type="button"
                      onClick={() => setShowAdvancedText((v) => !v)}
                      className="w-full py-1.5 flex items-center justify-between text-xs font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
                    >
                      <span>進階文字細節（字距 · 外框描邊 · 陰影）</span>
                      <ChevronDown
                        className={`w-4 h-4 transition-transform ${
                          showAdvancedText ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    {showAdvancedText && (
                      <div className="pt-2.5 space-y-3.5">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <label
                              htmlFor="letter-spacing-slider"
                              className="text-xs font-semibold text-slate-700"
                            >
                              字距微調
                            </label>
                            <EditableValue
                              value={selectedLayer.letterSpacing}
                              min={-2}
                              max={24}
                              step={1}
                              unit=" px"
                              ariaLabel="字距微調"
                              disabled={selectedLayer.locked}
                              testId="letter-spacing-value"
                              className="text-xs font-semibold text-slate-700 font-mono-tabular"
                              onCommit={(val) =>
                                onUpdateLayer(selectedLayer.id, {
                                  letterSpacing: clampLetterSpacing(val),
                                })
                              }
                            />
                          </div>
                          <input
                            id="letter-spacing-slider"
                            type="range"
                            min={-2}
                            max={24}
                            step={1}
                            value={selectedLayer.letterSpacing}
                            onChange={(e) =>
                              onUpdateLayer(selectedLayer.id, {
                                letterSpacing: clampLetterSpacing(Number(e.target.value)),
                              })
                            }
                            className="studio-slider w-full"
                          />
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <label
                              htmlFor="stroke-width-slider"
                              className="text-xs font-semibold text-slate-700"
                            >
                              文字外框描邊
                            </label>
                            <EditableValue
                              value={selectedLayer.strokeWidth}
                              min={0}
                              max={8}
                              step={0.5}
                              unit=" px"
                              ariaLabel="文字外框描邊"
                              disabled={selectedLayer.locked}
                              testId="stroke-width-value"
                              className="text-xs font-semibold text-slate-700 font-mono-tabular"
                              onCommit={(val) =>
                                onUpdateLayer(selectedLayer.id, {
                                  strokeWidth: clampStrokeWidth(val),
                                })
                              }
                            />
                          </div>
                          <input
                            id="stroke-width-slider"
                            type="range"
                            min={0}
                            max={8}
                            step={0.5}
                            value={selectedLayer.strokeWidth}
                            onChange={(e) =>
                              onUpdateLayer(selectedLayer.id, {
                                strokeWidth: clampStrokeWidth(Number(e.target.value)),
                              })
                            }
                            className="studio-slider w-full"
                          />

                          {selectedLayer.strokeWidth > 0 && (
                            <div className="flex items-center justify-between pt-1">
                              <span className="text-xs text-slate-600">描邊顏色</span>
                              <div className="inline-flex items-center gap-1.5">
                                {[
                                  { hex: '#FFFFFF', label: '白色描邊' },
                                  { hex: '#0F172A', label: '深墨描邊' },
                                ].map((opt) => {
                                  const active =
                                    selectedLayer.strokeColor.toUpperCase() === opt.hex;
                                  return (
                                    <button
                                      key={opt.hex}
                                      type="button"
                                      onClick={() =>
                                        onUpdateLayer(selectedLayer.id, { strokeColor: opt.hex })
                                      }
                                      className={`px-2 py-0.5 text-xs font-medium rounded border cursor-pointer ${
                                        active
                                          ? 'border-brand bg-brand-soft text-brand-strong'
                                          : 'border-slate-200 bg-white text-slate-600'
                                      }`}
                                    >
                                      {opt.hex === '#FFFFFF' ? '純白' : '深墨'}
                                    </button>
                                  );
                                })}
                                <input
                                  type="color"
                                  aria-label="自訂描邊顏色"
                                  value={selectedLayer.strokeColor}
                                  onChange={(e) =>
                                    onUpdateLayer(selectedLayer.id, {
                                      strokeColor: e.target.value,
                                    })
                                  }
                                  className="w-6 h-6 p-0 border border-slate-300 rounded cursor-pointer"
                                />
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between py-1">
                          <div>
                            <span className="block text-xs font-semibold text-slate-800">
                              文字微陰影
                            </span>
                            <span className="text-[11px] text-slate-500">
                              提升複雜背景下的立體感
                            </span>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={selectedLayer.shadowEnabled}
                            aria-label="切換文字微陰影"
                            onClick={() =>
                              onUpdateLayer(selectedLayer.id, {
                                shadowEnabled: !selectedLayer.shadowEnabled,
                              })
                            }
                            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                              selectedLayer.shadowEnabled ? 'bg-brand' : 'bg-slate-300'
                            }`}
                          >
                            <span
                              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                                selectedLayer.shadowEnabled ? 'translate-x-6' : 'translate-x-1'
                              }`}
                            />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </section>
            </fieldset>
          </>
        )}

        {activeTab === 'output' && (
          <div className="space-y-4">
            <section className="space-y-2">
              <span className="block text-sm font-semibold text-slate-900">畫布與輸出比例</span>
              <div
                className="grid grid-cols-5 gap-1 p-1 bg-slate-100 rounded-lg"
                role="group"
                aria-label="畫布尺寸比例"
              >
                {CANVAS_PRESETS.map((preset) => {
                  const active = output.canvasPreset === preset.value;
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateOutput({ canvasPreset: preset.value })}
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
            </section>

            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-900">自訂輸出尺寸 (px)</span>
                <button
                  type="button"
                  aria-pressed={output.lockAspectRatio}
                  onClick={() =>
                    onUpdateOutput({ lockAspectRatio: !output.lockAspectRatio })
                  }
                  className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                    output.lockAspectRatio
                      ? 'border-brand bg-brand-soft text-brand-strong'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  {output.lockAspectRatio ? (
                    <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Unlink2 className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{output.lockAspectRatio ? '已鎖定比例' : '自由比例'}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label htmlFor="output-width-input" className="text-xs font-medium text-slate-600">
                    寬度
                  </label>
                  <input
                    id="output-width-input"
                    type="text"
                    inputMode="numeric"
                    value={widthDraft}
                    onChange={(e) => handleDimensionInput('width', e.target.value)}
                    onBlur={() => commitDimensionValue('width', widthDraft)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitDimensionValue('width', widthDraft);
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono-tabular text-slate-900 focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand-ring"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="output-height-input" className="text-xs font-medium text-slate-600">
                    高度
                  </label>
                  <input
                    id="output-height-input"
                    type="text"
                    inputMode="numeric"
                    value={heightDraft}
                    onChange={(e) => handleDimensionInput('height', e.target.value)}
                    onBlur={() => commitDimensionValue('height', heightDraft)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitDimensionValue('height', heightDraft);
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono-tabular text-slate-900 focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand-ring"
                  />
                </div>
              </div>
              <p className="text-xs text-slate-500">
                套用自訂寬高時，素材與合成匯出皆會等比例輸出為指定解析度。
              </p>
            </section>

            <hr className="border-slate-200/80" />

            <section className="space-y-3">
              <div className="space-y-1.5">
                <span className="block text-sm font-semibold text-slate-900">輸出格式</span>
                <div
                  className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg"
                  role="group"
                  aria-label="輸出檔案格式"
                >
                  {EXPORT_FORMATS.map((fmt) => {
                    const active = output.format === fmt.value;
                    return (
                      <button
                        key={fmt.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onUpdateOutput({ format: fmt.value })}
                        className={`py-1.5 px-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                          active
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {fmt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="quality-slider" className="text-sm font-semibold text-slate-900">
                    壓縮品質
                  </label>
                  <EditableValue
                    value={Math.round(output.quality * 100)}
                    min={10}
                    max={100}
                    step={1}
                    unit="%"
                    displayText={
                      output.format === 'png'
                        ? '無損 PNG'
                        : `${Math.round(output.quality * 100)}%`
                    }
                    ariaLabel="壓縮品質"
                    disabled={output.format === 'png'}
                    testId="quality-value"
                    onCommit={(val) =>
                      onUpdateOutput({ quality: clampQuality(val / 100) })
                    }
                  />
                </div>
                <input
                  id="quality-slider"
                  type="range"
                  min={10}
                  max={100}
                  step={2}
                  disabled={output.format === 'png'}
                  value={Math.round(output.quality * 100)}
                  onChange={(e) =>
                    onUpdateOutput({ quality: clampQuality(Number(e.target.value) / 100) })
                  }
                  className="studio-slider w-full disabled:opacity-40"
                />
                <div className="flex items-center justify-between text-xs text-slate-500 pt-0.5">
                  <span>預估檔案大小</span>
                  <span data-testid="estimated-filesize" className="font-semibold text-slate-800 font-mono-tabular">
                    {estimatedFileSize !== null ? formatBytes(estimatedFileSize) : '計算中...'}
                  </span>
                </div>
              </div>
            </section>

            <hr className="border-slate-200/80" />

            {/* Batch Processing & Filename Settings */}
            <section className="space-y-3" aria-label="批次匯出設定">
              <span className="block text-sm font-semibold text-slate-900">批次處理與命名規則</span>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">同時處理併發數（佇列上限）</span>
                  <span className="font-mono-tabular font-semibold text-brand-strong">
                    {batchSettings.concurrency} 執行緒
                  </span>
                </div>
                <div
                  className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg"
                  role="group"
                  aria-label="批次併發數"
                >
                  {([1, 2, 3, 4] as const).map((count) => {
                    const active = batchSettings.concurrency === count;
                    return (
                      <button
                        key={count}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onUpdateBatchSettings({ concurrency: count })}
                        className={`py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                          active
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {count}x
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="batch-filename-pattern"
                  className="block text-xs font-medium text-slate-700"
                >
                  批次檔名規則（可用 {'{name}'} {'{index}'} {'{date}'}）
                </label>
                <input
                  id="batch-filename-pattern"
                  type="text"
                  value={batchSettings.filenamePattern}
                  onChange={(e) =>
                    onUpdateBatchSettings({ filenamePattern: e.target.value })
                  }
                  placeholder="{name}-watermarked"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono-tabular text-slate-900 focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand-ring"
                />
                <p className="text-[11px] text-slate-500 font-mono-tabular truncate">
                  範例預覽：
                  {formatBatchFilename(batchSettings.filenamePattern, {
                    originalName: 'product.jpg',
                    index: 0,
                    format: output.format,
                  })}
                </p>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-slate-700">大量圖片分批打包 ZIP</span>
                <div
                  className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg"
                  role="group"
                  aria-label="ZIP 分批數量"
                >
                  {[
                    { value: 0, label: '單一 ZIP' },
                    { value: 20, label: '每 20 張' },
                    { value: 50, label: '每 50 張' },
                  ].map((opt) => {
                    const active = batchSettings.zipChunkSize === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onUpdateBatchSettings({ zipChunkSize: opt.value })}
                        className={`py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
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
              </div>
            </section>
          </div>
        )}

        {activeTab === 'styles' && (
          <div className="space-y-4">
            <section className="space-y-2">
              <span className="block text-sm font-semibold text-slate-900">儲存目前浮水印樣式</span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newStyleName}
                  onChange={(e) => setNewStyleName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSavePresetSubmit();
                  }}
                  placeholder="例如：電商商品白標..."
                  className="flex-1 min-w-0 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand-ring"
                />
                <button
                  type="button"
                  disabled={!newStyleName.trim()}
                  onClick={handleSavePresetSubmit}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-brand hover:bg-brand-hover disabled:bg-slate-300 disabled:text-slate-500 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  儲存樣式
                </button>
              </div>
            </section>

            <section className="space-y-2">
              <span className="block text-xs font-semibold text-slate-500">
                已儲存樣式 ({savedPresets.length})
              </span>
              {savedPresets.length === 0 ? (
                <div className="p-4 rounded-lg border border-dashed border-slate-300 text-center text-xs text-slate-500">
                  尚未儲存自訂樣式，輸入名稱即可將目前的圖層組合與設定保存在本機。
                </div>
              ) : (
                <div className="space-y-1.5">
                  {savedPresets.map((preset) => {
                    const isEditing = editingPresetId === preset.id;
                    return (
                      <div
                        key={preset.id}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 bg-white"
                      >
                        <div className="min-w-0 flex-1">
                          {isEditing ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={editingPresetName}
                                onChange={(e) => setEditingPresetName(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' && editingPresetName.trim()) {
                                    onRenameSavedPreset(preset.id, editingPresetName.trim());
                                    setEditingPresetId(null);
                                  }
                                }}
                                aria-label="重新命名樣式"
                                className="w-full rounded border border-brand px-2 py-0.5 text-xs text-slate-900 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  if (editingPresetName.trim()) {
                                    onRenameSavedPreset(preset.id, editingPresetName.trim());
                                  }
                                  setEditingPresetId(null);
                                }}
                                aria-label="確認重新命名"
                                className="p-1 text-emerald-600 hover:bg-emerald-50 rounded cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          ) : (
                            <>
                              <div className="text-xs font-semibold text-slate-900 truncate">
                                {preset.name}
                              </div>
                              <div className="text-[11px] text-slate-500 font-mono-tabular">
                                {preset.layers.length} 個圖層 · {preset.output.format.toUpperCase()}
                              </div>
                            </>
                          )}
                        </div>

                        {!isEditing && (
                          <div className="inline-flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onApplySavedPreset(preset)}
                              className="px-2 py-1 text-xs font-semibold text-brand-hover hover:bg-brand-soft rounded transition-colors cursor-pointer"
                            >
                              套用
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPresetId(preset.id);
                                setEditingPresetName(preset.name);
                              }}
                              aria-label={`重新命名 ${preset.name}`}
                              title="重新命名"
                              className="p-1 text-slate-500 hover:text-slate-800 rounded cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteSavedPreset(preset.id)}
                              aria-label={`刪除樣式 ${preset.name}`}
                              title="刪除"
                              className="p-1 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <hr className="border-slate-200/80" />

            <section className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-500">快速預設範本</span>
              <div
                className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg"
                role="group"
                aria-label="快速樣式範本"
              >
                {QUICK_PRESETS.map((preset) => {
                  const active = activePresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onApplyPreset(preset.id)}
                      className={`py-1.5 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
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

            <hr className="border-slate-200/80" />

            <section className="space-y-2">
              <div className="space-y-0.5">
                <span className="block text-sm font-semibold text-slate-900">
                  工作區專案備份與還原
                </span>
                <p className="text-[11px] text-slate-500">
                  匯出完整 JSON 檔案（包含圖層、字型與樣式庫），可跨裝置快速還原編輯環境。
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="export-project-json"
                  onClick={onExportWorkspaceJson}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
                  <span>匯出專案 JSON</span>
                </button>
                <button
                  type="button"
                  data-testid="import-project-json"
                  onClick={() => projectJsonInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FileUp className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                  <span>匯入專案 JSON</span>
                </button>
              </div>
            </section>

            <hr className="border-slate-200/80" />

            {/* Local Storage Management & Auto-Backup Version Restore */}
            <section className="space-y-3" aria-label="本地儲存空間與備份還原">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                  <HardDrive className="w-4 h-4 text-slate-500" aria-hidden="true" />
                  <span>本地儲存空間</span>
                </span>
                <span
                  data-testid="storage-usage-text"
                  className="text-xs font-mono-tabular font-semibold text-slate-700"
                >
                  {storageQuota ? formatBytes(storageQuota.totalAppBytes) : '計算中...'}
                </span>
              </div>

              {storageQuota && (
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/90 space-y-1.5 text-[11px] text-slate-600">
                  <div className="flex items-center justify-between font-mono-tabular">
                    <span>設定與索引 (LocalStorage)</span>
                    <span>{formatBytes(storageQuota.localStorageBytes)}</span>
                  </div>
                  <div className="flex items-center justify-between font-mono-tabular">
                    <span>資源與字型 (LocalStorage)</span>
                    <span>
                      {storageQuota.assetCount} 項 · {formatBytes(storageQuota.assetBytes)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between font-mono-tabular">
                    <span>版本備份 (LocalStorage)</span>
                    <span>
                      {storageQuota.backupCount} 版 · {formatBytes(storageQuota.backupBytes)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between font-mono-tabular text-slate-500 pt-1 border-t border-slate-200/70">
                    <span>儲存方式</span>
                    <span className="font-semibold text-slate-700">瀏覽器 LocalStorage</span>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                {!confirmClearLocal ? (
                  <button
                    type="button"
                    data-testid="clear-local-storage-btn"
                    onClick={() => setConfirmClearLocal(true)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-red-600 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>清除本地儲存</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2 w-full justify-between p-2 rounded-lg bg-red-50 border border-red-200 text-xs">
                    <span className="text-red-700 font-medium">清除所有 LocalStorage 設定與資源？</span>
                    <div className="inline-flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        data-testid="confirm-clear-local-storage"
                        onClick={() => {
                          setConfirmClearLocal(false);
                          onClearLocalStorage();
                        }}
                        className="px-2 py-0.5 rounded bg-red-600 text-white font-semibold hover:bg-red-700 cursor-pointer"
                      >
                        確定
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearLocal(false)}
                        className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                      >
                        取消
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {storageError && (
                <div
                  role="alert"
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{storageError}</span>
                  </span>
                  <button
                    type="button"
                    onClick={onRetryStorageSave}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold bg-white border border-red-200 rounded hover:bg-red-100 shrink-0 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" aria-hidden="true" />
                    <span>重試</span>
                  </button>
                </div>
              )}

              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <History className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                    <span>本地備份版本 ({autoBackups.length})</span>
                  </span>
                  <button
                    type="button"
                    data-testid="create-backup-now"
                    onClick={onCreateBackupNow}
                    className="px-2 py-1 text-xs font-semibold text-brand-hover hover:bg-brand-soft rounded transition-colors cursor-pointer"
                  >
                    立即建立備份
                  </button>
                </div>

                {autoBackups.length === 0 ? (
                  <p className="text-[11px] text-slate-500">
                    系統會自動保存於瀏覽器 LocalStorage，亦可隨時手動建立可還原的本地版本。
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
                    {autoBackups.map((bak) => (
                      <div
                        key={bak.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-800 truncate">
                            {bak.label}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono-tabular">
                            {bak.layerCount} 圖層 · {formatBytes(bak.byteSize)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRestoreBackup(bak)}
                          className="px-2 py-1 text-xs font-semibold text-brand-hover hover:bg-brand-soft rounded transition-colors shrink-0 cursor-pointer"
                        >
                          還原
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    </aside>
  );
}
