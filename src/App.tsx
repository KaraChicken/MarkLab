import { useCallback, useEffect, useState } from 'react';
import { ControlPanel } from './components/ControlPanel';
import { PreviewStage } from './components/PreviewStage';
import { TopBar } from './components/TopBar';
import {
  UploadedPhoto,
  exportBatchCompositeZip,
  exportCompositeBlob,
  exportWatermarkBlob,
  loadImageElement,
} from './utils/canvasRenderer';
import {
  DEFAULT_WATERMARK_CONFIG,
  ExportFormat,
  PreviewBackdrop,
  WatermarkConfig,
  buildCompositeFilename,
  buildExportFilename,
  resolveBackdropTextColor,
  validateWatermarkConfig,
} from './utils/watermarkEngine';
import {
  HistoryState,
  canRedo as hasRedoHistory,
  canUndo as hasUndoHistory,
  createHistoryState,
  pushHistoryState,
  redoHistoryState,
  replacePresentState,
  undoHistoryState,
} from './utils/historyState';

interface WorkspaceSnapshot {
  config: WatermarkConfig;
  activePresetId: string;
}

const CONTINUOUS_KEYS: ReadonlySet<keyof WatermarkConfig> = new Set([
  'text',
  'opacity',
  'fontSize',
  'angle',
  'margin',
  'spacing',
  'letterSpacing',
  'strokeWidth',
]);

function areWatermarkConfigsEqual(a: WatermarkConfig, b: WatermarkConfig): boolean {
  return (
    a.text === b.text &&
    a.opacity === b.opacity &&
    a.fontSize === b.fontSize &&
    a.angle === b.angle &&
    a.color === b.color &&
    a.mode === b.mode &&
    a.position === b.position &&
    a.margin === b.margin &&
    a.spacing === b.spacing &&
    a.canvasPreset === b.canvasPreset &&
    a.fontStyle === b.fontStyle &&
    a.fontWeight === b.fontWeight &&
    a.letterSpacing === b.letterSpacing &&
    a.strokeWidth === b.strokeWidth &&
    a.strokeColor === b.strokeColor &&
    a.shadowEnabled === b.shadowEnabled &&
    a.format === b.format
  );
}

function areSnapshotsEqual(a: WorkspaceSnapshot, b: WorkspaceSnapshot): boolean {
  return a.activePresetId === b.activePresetId && areWatermarkConfigsEqual(a.config, b.config);
}

function getCoalesceKey(patch: Partial<WatermarkConfig>): string | undefined {
  const keys = Object.keys(patch) as (keyof WatermarkConfig)[];
  if (keys.length === 1 && CONTINUOUS_KEYS.has(keys[0])) {
    return keys[0];
  }
  return undefined;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function App() {
  const [history, setHistory] = useState<HistoryState<WorkspaceSnapshot>>(() =>
    createHistoryState({
      config: DEFAULT_WATERMARK_CONFIG,
      activePresetId: 'diagonal-stamp',
    })
  );
  const { config, activePresetId } = history.present;
  const canUndo = hasUndoHistory(history);
  const canRedo = hasRedoHistory(history);

  const [backdrop, setBackdrop] = useState<PreviewBackdrop>('checkerboard');
  const [photos, setPhotos] = useState<UploadedPhoto[]>([]);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({
    width: 720,
    height: 360,
  });
  const [isExporting, setIsExporting] = useState(false);
  const [isExportingComposite, setIsExportingComposite] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [hasCustomColor, setHasCustomColor] = useState(false);

  const validation = validateWatermarkConfig(config);

  const handleConfigChange = useCallback((patch: Partial<WatermarkConfig>) => {
    if ('color' in patch) {
      setHasCustomColor(true);
    }
    const coalesceKey = getCoalesceKey(patch);
    setHistory((prev) =>
      pushHistoryState(
        prev,
        {
          config: { ...prev.present.config, ...patch },
          activePresetId: 'custom',
        },
        {
          coalesceKey,
          isEqual: areSnapshotsEqual,
        }
      )
    );
  }, []);

  const handleApplyPreset = useCallback((presetId: string) => {
    setHistory((prev) => {
      let nextConfig = prev.present.config;
      if (presetId === 'diagonal-stamp') {
        nextConfig = {
          ...prev.present.config,
          mode: 'single',
          position: 'center',
          angle: -24,
          opacity: 0.45,
          fontSize: 48,
          canvasPreset: 'auto',
        };
      } else if (presetId === 'tiled-grid') {
        nextConfig = {
          ...prev.present.config,
          mode: 'tiled',
          position: 'center',
          angle: -28,
          opacity: 0.25,
          fontSize: 36,
          spacing: 110,
          canvasPreset: 'square',
        };
      } else if (presetId === 'minimal-corner') {
        nextConfig = {
          ...prev.present.config,
          mode: 'single',
          position: 'bottom-right',
          margin: 48,
          angle: 0,
          opacity: 0.65,
          fontSize: 32,
          canvasPreset: 'landscape',
        };
      }
      return pushHistoryState(
        prev,
        { config: nextConfig, activePresetId: presetId },
        { isEqual: areSnapshotsEqual }
      );
    });
  }, []);

  const handleUndo = useCallback(() => {
    setHistory((prev) => undoHistoryState(prev));
  }, []);

  const handleRedo = useCallback(() => {
    setHistory((prev) => redoHistoryState(prev));
  }, []);

  const handleAddPhotos = useCallback(async (fileList: FileList) => {
    const newPhotos: UploadedPhoto[] = [];

    for (const file of Array.from(fileList)) {
      if (!file.type.startsWith('image/')) continue;
      const url = URL.createObjectURL(file);
      try {
        const img = await loadImageElement(url);
        newPhotos.push({
          id: `${file.name}-${file.size}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          url,
          width: img.naturalWidth || img.width,
          height: img.naturalHeight || img.height,
        });
      } catch {
        URL.revokeObjectURL(url);
      }
    }

    if (newPhotos.length > 0) {
      setPhotos((prev) => {
        const next = [...prev, ...newPhotos];
        if (prev.length === 0) setActivePhotoIndex(0);
        return next;
      });
      setBackdrop('photo');
      setExportMessage(`已載入 ${newPhotos.length} 張圖片，可調整浮水印後直接合成匯出`);
    }
  }, []);

  const handleClearPhotos = useCallback(() => {
    setPhotos((prev) => {
      prev.forEach((p) => URL.revokeObjectURL(p.url));
      return [];
    });
    setActivePhotoIndex(0);
    setBackdrop((prev) => (prev === 'photo' ? 'checkerboard' : prev));
  }, []);

  const handleBackdropChange = useCallback(
    (nextBackdrop: PreviewBackdrop) => {
      setBackdrop(nextBackdrop);
      setHistory((prev) => {
        const nextColor = resolveBackdropTextColor(
          nextBackdrop,
          prev.present.config.color,
          hasCustomColor
        );
        if (nextColor === prev.present.config.color) return prev;
        return replacePresentState(prev, {
          ...prev.present,
          config: { ...prev.present.config, color: nextColor },
        });
      });
    },
    [hasCustomColor]
  );

  const handleReset = useCallback(() => {
    setHasCustomColor(false);
    setHistory((prev) =>
      pushHistoryState(
        prev,
        {
          config: DEFAULT_WATERMARK_CONFIG,
          activePresetId: 'diagonal-stamp',
        },
        { isEqual: areSnapshotsEqual }
      )
    );
    handleClearPhotos();
    setBackdrop('checkerboard');
    setExportMessage(null);
  }, [handleClearPhotos]);

  const handleExport = useCallback(
    async (formatOverride?: ExportFormat) => {
      const targetConfig = formatOverride ? { ...config, format: formatOverride } : config;
      if (!validateWatermarkConfig(targetConfig).valid || isExporting) return;
      setIsExporting(true);
      setExportMessage(null);

      try {
        const { blob, width, height } = await exportWatermarkBlob(targetConfig);
        const filename = buildExportFilename(targetConfig.text, targetConfig.format);
        triggerDownload(blob, filename);
        setExportMessage(`已匯出 ${filename}（${width} × ${height} px）`);
      } catch {
        setExportMessage('匯出失敗，請重試。');
      } finally {
        setIsExporting(false);
      }
    },
    [config, isExporting]
  );

  const handleSelectFormatAndExport = useCallback(
    (format: ExportFormat) => {
      setHistory((prev) =>
        pushHistoryState(
          prev,
          {
            ...prev.present,
            config: { ...prev.present.config, format },
          },
          { isEqual: areSnapshotsEqual }
        )
      );
      if (validation.valid) {
        void handleExport(format);
      }
    },
    [handleExport, validation.valid]
  );

  const handleCopyPng = useCallback(async (): Promise<boolean> => {
    if (!validation.valid) return false;
    try {
      const { blob } = await exportWatermarkBlob({ ...config, format: 'png' });
      if (
        typeof navigator === 'undefined' ||
        !navigator.clipboard?.write ||
        typeof ClipboardItem === 'undefined'
      ) {
        setExportMessage('目前瀏覽器不支援直接複製圖片，請改用下載 PNG');
        return false;
      }
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setExportMessage('已複製透明 PNG 浮水印至剪貼簿');
      return true;
    } catch {
      setExportMessage('無法寫入剪貼簿，請確認瀏覽器權限或改用下載');
      return false;
    }
  }, [config, validation.valid]);

  const handleExportComposite = useCallback(async () => {
    if (!validation.valid || photos.length === 0 || isExportingComposite) return;
    setIsExportingComposite(true);
    setExportMessage(null);

    try {
      if (photos.length === 1) {
        const photo = photos[0];
        const { blob, width, height } = await exportCompositeBlob(photo, config);
        const filename = buildCompositeFilename(photo.name, config.format);
        triggerDownload(blob, filename);
        setExportMessage(`已匯出合成圖 ${filename}（${width} × ${height} px）`);
      } else {
        const zipBlob = await exportBatchCompositeZip(photos, config);
        triggerDownload(zipBlob, `watermarked-photos-${photos.length}.zip`);
        setExportMessage(`已完成批次合成，已下載 ${photos.length} 張圖片 ZIP 壓縮檔`);
      }
    } catch {
      setExportMessage('合成匯出失敗，請重試。');
    } finally {
      setIsExportingComposite(false);
    }
  }, [config, isExportingComposite, photos, validation.valid]);

  useEffect(() => {
    if (!exportMessage) return;
    const timer = window.setTimeout(() => setExportMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [exportMessage]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTextInput =
        target &&
        (target.tagName === 'TEXTAREA' ||
          (target.tagName === 'INPUT' &&
            !['range', 'checkbox', 'radio', 'button', 'color'].includes(
              (target as HTMLInputElement).type
            )) ||
          target.isContentEditable);
      if (isTextInput) return;

      const isMod = event.metaKey || event.ctrlKey;
      if (!isMod || event.altKey) return;

      const key = event.key.toLowerCase();
      if (key === 'z' && !event.shiftKey) {
        if (canUndo) {
          event.preventDefault();
          handleUndo();
        }
      } else if ((key === 'z' && event.shiftKey) || (key === 'y' && !event.shiftKey)) {
        if (canRedo) {
          event.preventDefault();
          handleRedo();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canUndo, canRedo, handleUndo, handleRedo]);

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#F6F7F9] text-slate-900">
      <TopBar
        activePresetId={activePresetId}
        onApplyPreset={handleApplyPreset}
        format={config.format}
        canExport={validation.valid}
        isExporting={isExporting}
        onSelectFormatAndExport={handleSelectFormatAndExport}
        onExport={() => void handleExport()}
      />

      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        <ControlPanel
          config={config}
          activePresetId={activePresetId}
          isPhotoBackdropActive={backdrop === 'photo' && photos.length > 0}
          validationError={validation.error}
          onChange={handleConfigChange}
          onApplyPreset={handleApplyPreset}
        />

        <PreviewStage
          config={config}
          dimensions={dimensions}
          backdrop={backdrop}
          photos={photos}
          activePhotoIndex={activePhotoIndex}
          isExportingComposite={isExportingComposite}
          exportMessage={exportMessage}
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onBackdropChange={handleBackdropChange}
          onAddPhotos={(files) => void handleAddPhotos(files)}
          onSelectPhotoIndex={setActivePhotoIndex}
          onClearPhotos={handleClearPhotos}
          onDimensionsChange={setDimensions}
          onCopyPng={handleCopyPng}
          onExportComposite={() => void handleExportComposite()}
          onReset={handleReset}
        />
      </div>
    </div>
  );
}
