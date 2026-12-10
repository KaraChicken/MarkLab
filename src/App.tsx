import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ControlPanel } from './components/ControlPanel';
import { PreviewStage } from './components/PreviewStage';
import { PWAUpdateBanner } from './components/PWAStatusControls';
import { TopBar } from './components/TopBar';
import {
  UploadedPhoto,
  clearStaleImageCache,
  createPhotoThumbnailUrl,
  evictCachedImage,
  exportBatchWorkspaceZip,
  exportCompositeWorkspaceBlob,
  exportWorkspaceBlob,
  loadImageElement,
} from './utils/canvasRenderer';
import { registerCustomFontFromFile, restoreCustomFonts } from './utils/fontLoader';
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
import {
  ComparisonMode,
  CustomFontRecord,
  DEFAULT_OUTPUT_SETTINGS,
  DEFAULT_SHORTCUTS,
  OutputSettings,
  SavedStylePreset,
  ShortcutActionId,
  ShortcutBinding,
  ShortcutMap,
  WatermarkLayer,
  createDefaultTextLayer,
  createImageLayer,
  createQrLayer,
  duplicateLayer,
  estimateOutputFileSize,
  matchesShortcut,
  moveLayerInStack,
  sanitizeLayerPatch,
  validateLayers,
} from './utils/layersEngine';
import {
  loadAutoSavedWorkspace,
  loadSavedPresets,
  loadShortcuts,
  parseWorkspaceBackup,
  saveAutoSavedWorkspace,
  savePresets,
  saveShortcuts,
  serializeWorkspaceBackup,
} from './utils/storage';
import {
  ExportFormat,
  PreviewBackdrop,
  buildCompositeFilename,
  buildExportFilename,
  resolveBackdropTextColor,
} from './utils/watermarkEngine';

const ShortcutsModal = lazy(() => import('./components/ShortcutsModal'));

interface WorkspaceSnapshot {
  layers: WatermarkLayer[];
  selectedLayerId: string;
  output: OutputSettings;
  activePresetId: string;
}

const CONTINUOUS_LAYER_KEYS = new Set([
  'text',
  'opacity',
  'fontSize',
  'size',
  'angle',
  'margin',
  'spacing',
  'letterSpacing',
  'strokeWidth',
  'content',
]);

const CONTINUOUS_OUTPUT_KEYS = new Set(['customWidth', 'customHeight', 'quality']);

function areSnapshotsEqual(a: WorkspaceSnapshot, b: WorkspaceSnapshot): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function createInitialSnapshot(): {
  snapshot: WorkspaceSnapshot;
  backdrop: PreviewBackdrop;
  customFonts: CustomFontRecord[];
} {
  const saved = loadAutoSavedWorkspace();
  if (saved && saved.layers.length > 0) {
    const firstId = saved.layers[0].id;
    const validSelected = saved.layers.some((l) => l.id === saved.selectedLayerId)
      ? saved.selectedLayerId
      : firstId;
    return {
      snapshot: {
        layers: saved.layers,
        selectedLayerId: validSelected,
        output: { ...DEFAULT_OUTPUT_SETTINGS, ...saved.output },
        activePresetId: saved.activePresetId || 'custom',
      },
      backdrop: saved.backdrop === 'photo' ? 'checkerboard' : saved.backdrop || 'checkerboard',
      customFonts: Array.isArray(saved.customFonts) ? saved.customFonts : [],
    };
  }

  const initialLayer = createDefaultTextLayer({ id: 'layer-text-default' });
  return {
    snapshot: {
      layers: [initialLayer],
      selectedLayerId: initialLayer.id,
      output: DEFAULT_OUTPUT_SETTINGS,
      activePresetId: 'diagonal-stamp',
    },
    backdrop: 'checkerboard',
    customFonts: [],
  };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('無法讀取檔案'));
    };
    reader.onerror = () => reject(new Error('無法讀取檔案'));
    reader.readAsDataURL(file);
  });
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

function revokePhotoUrls(photo: UploadedPhoto): void {
  URL.revokeObjectURL(photo.url);
  if (photo.thumbUrl && photo.thumbUrl !== photo.url) {
    URL.revokeObjectURL(photo.thumbUrl);
  }
  evictCachedImage(photo.url);
}

export default function App() {
  const initialState = useMemo(() => createInitialSnapshot(), []);

  const [history, setHistory] = useState<HistoryState<WorkspaceSnapshot>>(() =>
    createHistoryState(initialState.snapshot)
  );
  const { layers, selectedLayerId, output, activePresetId } = history.present;
  const canUndo = hasUndoHistory(history);
  const canRedo = hasRedoHistory(history);

  const [backdrop, setBackdrop] = useState<PreviewBackdrop>(initialState.backdrop);
  const [customFonts, setCustomFonts] = useState<CustomFontRecord[]>(initialState.customFonts);
  const [savedPresets, setSavedPresets] = useState<SavedStylePreset[]>(() =>
    loadSavedPresets()
  );
  const [shortcuts, setShortcuts] = useState<ShortcutMap>(() => loadShortcuts());
  const [shortcutsModalOpen, setShortcutsModalOpen] = useState(false);

  const [photos, setPhotos] = useState<UploadedPhoto[]>([]);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [comparisonMode, setComparisonMode] = useState<ComparisonMode>('composite');
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({
    width: 720,
    height: 360,
  });

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');

  const [isExporting, setIsExporting] = useState(false);
  const [isExportingComposite, setIsExportingComposite] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{
    completed: number;
    total: number;
  } | null>(null);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [fontUploadError, setFontUploadError] = useState<string | null>(null);
  const [hasCustomColor, setHasCustomColor] = useState(false);

  const batchAbortRef = useRef<AbortController | null>(null);
  const photosRef = useRef<UploadedPhoto[]>(photos);
  photosRef.current = photos;

  const validation = useMemo(() => validateLayers(layers), [layers]);

  // Revoke any remaining Object URLs on full unmount
  useEffect(() => {
    return () => {
      batchAbortRef.current?.abort();
      photosRef.current.forEach(revokePhotoUrls);
    };
  }, []);

  // Restore any persisted custom fonts into document.fonts on mount
  useEffect(() => {
    if (customFonts.length > 0) {
      void restoreCustomFonts(customFonts);
    }
  }, [customFonts]);

  // Auto-save current editing workspace to localStorage with clear save status indicator
  useEffect(() => {
    setSaveStatus('saving');
    const timer = window.setTimeout(() => {
      saveAutoSavedWorkspace({
        layers,
        selectedLayerId,
        activePresetId,
        backdrop: backdrop === 'photo' ? 'checkerboard' : backdrop,
        output,
        customFonts,
        savedAt: Date.now(),
      });
      setSaveStatus('saved');
    }, 320);
    return () => window.clearTimeout(timer);
  }, [layers, selectedLayerId, activePresetId, backdrop, output, customFonts]);

  // P0: Instant mathematical file size estimation — eliminates full-canvas Blob generation per slider tick
  const estimatedFileSize = useMemo(() => {
    if (!validation.valid) return null;
    const isComposite = backdrop === 'photo' && photos.length > 0;
    return estimateOutputFileSize({
      width: dimensions.width,
      height: dimensions.height,
      format: output.format,
      quality: output.quality,
      layers,
      isComposite,
    });
  }, [
    validation.valid,
    backdrop,
    photos.length,
    dimensions.width,
    dimensions.height,
    output.format,
    output.quality,
    layers,
  ]);

  const handleSelectLayer = useCallback((layerId: string) => {
    setHistory((prev) => {
      if (prev.present.selectedLayerId === layerId) return prev;
      return replacePresentState(prev, {
        ...prev.present,
        selectedLayerId: layerId,
      });
    });
  }, []);

  const handleUpdateLayer = useCallback(
    (layerId: string, patch: Record<string, unknown>, explicitCoalesceKey?: string) => {
      if ('color' in patch) {
        setHasCustomColor(true);
      }

      const keys = Object.keys(patch);
      const inferredCoalesce =
        explicitCoalesceKey ??
        (keys.length === 1 && CONTINUOUS_LAYER_KEYS.has(keys[0])
          ? `${layerId}:${keys[0]}`
          : undefined);

      setHistory((prev) => {
        const nextLayers = prev.present.layers.map((layer) =>
          layer.id === layerId ? sanitizeLayerPatch(layer, patch) : layer
        );
        return pushHistoryState(
          prev,
          {
            ...prev.present,
            layers: nextLayers,
            activePresetId: 'custom',
          },
          {
            coalesceKey: inferredCoalesce,
            isEqual: areSnapshotsEqual,
          }
        );
      });
    },
    []
  );

  const handleAddTextLayer = useCallback(() => {
    setHistory((prev) => {
      const count = prev.present.layers.filter((l) => l.type === 'text').length;
      const newLayer = createDefaultTextLayer({
        name: `文字圖層 ${count + 1}`,
        text: '© ClearMark 浮水印',
        color: backdrop === 'dark' ? '#FFFFFF' : '#0F172A',
        isFreePosition: true,
        xNorm: 0.5,
        yNorm: Math.min(0.85, 0.42 + count * 0.1),
      });
      return pushHistoryState(
        prev,
        {
          ...prev.present,
          layers: [...prev.present.layers, newLayer],
          selectedLayerId: newLayer.id,
          activePresetId: 'custom',
        },
        { isEqual: areSnapshotsEqual }
      );
    });
  }, [backdrop]);

  const handleAddLogoFile = useCallback(async (file: File) => {
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const img = await loadImageElement(dataUrl);
      const naturalWidth = Math.max(1, img.naturalWidth || img.width || 300);
      const naturalHeight = Math.max(1, img.naturalHeight || img.height || 300);

      const newLayer = createImageLayer({
        imageDataUrl: dataUrl,
        imageName: file.name,
        naturalWidth,
        naturalHeight,
      });

      setHistory((prev) =>
        pushHistoryState(
          prev,
          {
            ...prev.present,
            layers: [...prev.present.layers, newLayer],
            selectedLayerId: newLayer.id,
            activePresetId: 'custom',
          },
          { isEqual: areSnapshotsEqual }
        )
      );
      setExportMessage(`已新增 Logo 圖層：${file.name}`);
    } catch {
      setExportMessage('Logo 圖片載入失敗，請確認格式為 PNG 或 SVG');
    }
  }, []);

  const handleReplaceLogoFile = useCallback(async (layerId: string, file: File) => {
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const img = await loadImageElement(dataUrl);
      const naturalWidth = Math.max(1, img.naturalWidth || img.width || 300);
      const naturalHeight = Math.max(1, img.naturalHeight || img.height || 300);

      setHistory((prev) =>
        pushHistoryState(
          prev,
          {
            ...prev.present,
            layers: prev.present.layers.map((layer) =>
              layer.id === layerId && layer.type === 'image'
                ? {
                    ...layer,
                    imageDataUrl: dataUrl,
                    imageName: file.name,
                    naturalWidth,
                    naturalHeight,
                  }
                : layer
            ),
            activePresetId: 'custom',
          },
          { isEqual: areSnapshotsEqual }
        )
      );
      setExportMessage(`已更換 Logo：${file.name}`);
    } catch {
      setExportMessage('Logo 圖片更換失敗，請重試');
    }
  }, []);

  const handleAddQrLayer = useCallback(() => {
    setHistory((prev) => {
      const count = prev.present.layers.filter((l) => l.type === 'qrcode').length;
      const newLayer = createQrLayer({
        name: count > 0 ? `QR Code ${count + 1}` : 'QR Code',
        isFreePosition: true,
        xNorm: 0.78,
        yNorm: 0.76,
      });
      return pushHistoryState(
        prev,
        {
          ...prev.present,
          layers: [...prev.present.layers, newLayer],
          selectedLayerId: newLayer.id,
          activePresetId: 'custom',
        },
        { isEqual: areSnapshotsEqual }
      );
    });
  }, []);

  const handleDuplicateLayer = useCallback((layerId: string) => {
    setHistory((prev) => {
      const idx = prev.present.layers.findIndex((l) => l.id === layerId);
      if (idx === -1) return prev;
      const copy = duplicateLayer(prev.present.layers[idx]);
      const nextLayers = [...prev.present.layers];
      nextLayers.splice(idx + 1, 0, copy);
      return pushHistoryState(
        prev,
        {
          ...prev.present,
          layers: nextLayers,
          selectedLayerId: copy.id,
          activePresetId: 'custom',
        },
        { isEqual: areSnapshotsEqual }
      );
    });
  }, []);

  const handleMoveLayer = useCallback((layerId: string, direction: 'up' | 'down') => {
    setHistory((prev) => {
      const nextLayers = moveLayerInStack(prev.present.layers, layerId, direction);
      if (nextLayers === prev.present.layers) return prev;
      return pushHistoryState(
        prev,
        {
          ...prev.present,
          layers: nextLayers,
          activePresetId: 'custom',
        },
        { isEqual: areSnapshotsEqual }
      );
    });
  }, []);

  const handleDeleteLayer = useCallback((layerId: string) => {
    setHistory((prev) => {
      if (prev.present.layers.length <= 1) return prev;
      const idx = prev.present.layers.findIndex((l) => l.id === layerId);
      if (idx === -1) return prev;
      const nextLayers = prev.present.layers.filter((l) => l.id !== layerId);
      const nextSelected =
        prev.present.selectedLayerId === layerId
          ? nextLayers[Math.max(0, idx - 1)].id
          : prev.present.selectedLayerId;
      return pushHistoryState(
        prev,
        {
          ...prev.present,
          layers: nextLayers,
          selectedLayerId: nextSelected,
          activePresetId: 'custom',
        },
        { isEqual: areSnapshotsEqual }
      );
    });
  }, []);

  const handleUploadFontFile = useCallback(async (file: File) => {
    setFontUploadError(null);
    try {
      const fontRecord = await registerCustomFontFromFile(file);
      setCustomFonts((prev) => [...prev, fontRecord]);
      setHistory((prev) => {
        const targetId = prev.present.selectedLayerId;
        const targetLayer = prev.present.layers.find((l) => l.id === targetId);
        if (!targetLayer || targetLayer.type !== 'text') return prev;
        return pushHistoryState(
          prev,
          {
            ...prev.present,
            layers: prev.present.layers.map((l) =>
              l.id === targetId && l.type === 'text'
                ? { ...l, fontStyle: 'custom', customFontId: fontRecord.id }
                : l
            ),
            activePresetId: 'custom',
          },
          { isEqual: areSnapshotsEqual }
        );
      });
      setExportMessage(`已載入自訂字型「${fontRecord.name}」`);
    } catch (err) {
      setFontUploadError(err instanceof Error ? err.message : '字型載入失敗');
    }
  }, []);

  const handleUpdateOutput = useCallback((patch: Partial<OutputSettings>) => {
    const keys = Object.keys(patch);
    const coalesceKey =
      keys.length === 1 && CONTINUOUS_OUTPUT_KEYS.has(keys[0])
        ? `output:${keys[0]}`
        : undefined;

    setHistory((prev) =>
      pushHistoryState(
        prev,
        {
          ...prev.present,
          output: { ...prev.present.output, ...patch },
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
      const targetId = prev.present.selectedLayerId;
      let nextOutput = { ...prev.present.output };

      const nextLayers = prev.present.layers.map((layer) => {
        if (layer.id !== targetId) return layer;
        if (presetId === 'diagonal-stamp') {
          nextOutput = { ...nextOutput, canvasPreset: 'auto' };
          return sanitizeLayerPatch(layer, {
            mode: 'single',
            position: 'center',
            isFreePosition: false,
            angle: -24,
            opacity: 0.45,
            ...(layer.type === 'text' ? { fontSize: 48 } : {}),
          });
        }
        if (presetId === 'tiled-grid') {
          nextOutput = { ...nextOutput, canvasPreset: 'square' };
          return sanitizeLayerPatch(layer, {
            mode: 'tiled',
            position: 'center',
            isFreePosition: false,
            angle: -28,
            opacity: 0.25,
            spacing: 110,
            ...(layer.type === 'text' ? { fontSize: 36 } : {}),
          });
        }
        if (presetId === 'minimal-corner') {
          nextOutput = { ...nextOutput, canvasPreset: 'landscape' };
          return sanitizeLayerPatch(layer, {
            mode: 'single',
            position: 'bottom-right',
            isFreePosition: false,
            margin: 48,
            angle: 0,
            opacity: 0.65,
            ...(layer.type === 'text' ? { fontSize: 32 } : {}),
          });
        }
        return layer;
      });

      return pushHistoryState(
        prev,
        {
          ...prev.present,
          layers: nextLayers,
          output: nextOutput,
          activePresetId: presetId,
        },
        { isEqual: areSnapshotsEqual }
      );
    });
  }, []);

  const handleSaveStylePreset = useCallback(
    (name: string) => {
      const now = Date.now();
      const preset: SavedStylePreset = {
        id: `style-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        createdAt: now,
        updatedAt: now,
        layers: JSON.parse(JSON.stringify(layers)) as WatermarkLayer[],
        output: { ...output },
      };
      setSavedPresets((prev) => {
        const next = [preset, ...prev];
        savePresets(next);
        return next;
      });
      setExportMessage(`已儲存樣式「${name}」`);
    },
    [layers, output]
  );

  const handleApplySavedPreset = useCallback((preset: SavedStylePreset) => {
    const clonedLayers = JSON.parse(JSON.stringify(preset.layers)) as WatermarkLayer[];
    if (clonedLayers.length === 0) return;

    setHistory((prev) =>
      pushHistoryState(
        prev,
        {
          layers: clonedLayers,
          selectedLayerId: clonedLayers[0].id,
          output: { ...DEFAULT_OUTPUT_SETTINGS, ...preset.output },
          activePresetId: preset.id,
        },
        { isEqual: areSnapshotsEqual }
      )
    );
    setExportMessage(`已套用樣式「${preset.name}」`);
  }, []);

  const handleRenameSavedPreset = useCallback((id: string, name: string) => {
    setSavedPresets((prev) => {
      const next = prev.map((p) =>
        p.id === id ? { ...p, name, updatedAt: Date.now() } : p
      );
      savePresets(next);
      return next;
    });
  }, []);

  const handleDeleteSavedPreset = useCallback((id: string) => {
    setSavedPresets((prev) => {
      const next = prev.filter((p) => p.id !== id);
      savePresets(next);
      return next;
    });
  }, []);

  const handleExportWorkspaceJson = useCallback(() => {
    const json = serializeWorkspaceBackup({
      layers,
      selectedLayerId,
      activePresetId,
      backdrop,
      output,
      customFonts,
      savedPresets,
    });
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename = `clearmark-workspace-${dateStamp}.json`;
    triggerDownload(new Blob([json], { type: 'application/json' }), filename);
    setExportMessage(`已匯出專案備份 ${filename}`);
  }, [activePresetId, backdrop, customFonts, layers, output, savedPresets, selectedLayerId]);

  const handleImportWorkspaceJson = useCallback(async (file: File) => {
    try {
      const raw = await file.text();
      const restored = parseWorkspaceBackup(raw);
      if (restored.customFonts.length > 0) {
        setCustomFonts(restored.customFonts);
        await restoreCustomFonts(restored.customFonts);
      }
      if (restored.savedPresets.length > 0) {
        setSavedPresets(restored.savedPresets);
        savePresets(restored.savedPresets);
      }
      setBackdrop(restored.backdrop);
      setHistory((prev) =>
        pushHistoryState(
          prev,
          {
            layers: restored.layers,
            selectedLayerId: restored.selectedLayerId,
            output: restored.output,
            activePresetId: restored.activePresetId,
          },
          { isEqual: areSnapshotsEqual }
        )
      );
      setExportMessage(`已成功還原專案備份（${restored.layers.length} 個圖層）`);
    } catch (err) {
      setExportMessage(err instanceof Error ? err.message : '專案檔案匯入失敗');
    }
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
        const thumbUrl = await createPhotoThumbnailUrl(img, url);
        newPhotos.push({
          id: `${file.name}-${file.size}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          url,
          thumbUrl,
          width: img.naturalWidth || img.width,
          height: img.naturalHeight || img.height,
          status: 'pending',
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
      setComparisonMode('composite');
      setExportMessage(`已載入 ${newPhotos.length} 張圖片至批次佇列`);
    }
  }, []);

  const handleMovePhoto = useCallback((index: number, direction: 'left' | 'right') => {
    setPhotos((prev) => {
      const targetIndex = direction === 'left' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
    setActivePhotoIndex((curr) => {
      const targetIndex = direction === 'left' ? index - 1 : index + 1;
      if (curr === index) return targetIndex;
      if (curr === targetIndex) return index;
      return curr;
    });
  }, []);

  const handleDeletePhoto = useCallback((index: number) => {
    setPhotos((prev) => {
      const target = prev[index];
      if (target) revokePhotoUrls(target);
      const next = prev.filter((_, idx) => idx !== index);
      if (next.length === 0) {
        setBackdrop((b) => (b === 'photo' ? 'checkerboard' : b));
        setComparisonMode('composite');
        setActivePhotoIndex(0);
      } else {
        setActivePhotoIndex((curr) =>
          curr >= next.length ? next.length - 1 : curr > index ? curr - 1 : curr
        );
      }
      return next;
    });
  }, []);

  const handleClearPhotos = useCallback(() => {
    setPhotos((prev) => {
      prev.forEach(revokePhotoUrls);
      return [];
    });
    setActivePhotoIndex(0);
    setBatchProgress(null);
    setComparisonMode('composite');
    setBackdrop((prev) => (prev === 'photo' ? 'checkerboard' : prev));
  }, []);

  const handleBackdropChange = useCallback(
    (nextBackdrop: PreviewBackdrop) => {
      setBackdrop(nextBackdrop);
      setHistory((prev) => {
        let changed = false;
        const nextLayers = prev.present.layers.map((layer) => {
          if (layer.type !== 'text') return layer;
          const nextColor = resolveBackdropTextColor(
            nextBackdrop,
            layer.color,
            hasCustomColor
          );
          if (nextColor !== layer.color) {
            changed = true;
            return { ...layer, color: nextColor };
          }
          return layer;
        });
        if (!changed) return prev;
        return replacePresentState(prev, {
          ...prev.present,
          layers: nextLayers,
        });
      });
    },
    [hasCustomColor]
  );

  const handleResetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const handleReset = useCallback(() => {
    setHasCustomColor(false);
    const freshLayer = createDefaultTextLayer({ id: 'layer-text-default' });
    setHistory((prev) =>
      pushHistoryState(
        prev,
        {
          layers: [freshLayer],
          selectedLayerId: freshLayer.id,
          output: DEFAULT_OUTPUT_SETTINGS,
          activePresetId: 'diagonal-stamp',
        },
        { isEqual: areSnapshotsEqual }
      )
    );
    handleClearPhotos();
    handleResetView();
    setBackdrop('checkerboard');
    setExportMessage(null);
  }, [handleClearPhotos, handleResetView]);

  const handleExport = useCallback(
    async (formatOverride?: ExportFormat) => {
      const targetOutput = formatOverride ? { ...output, format: formatOverride } : output;
      if (!validation.valid || isExporting) return;
      setIsExporting(true);
      setExportMessage(null);

      try {
        const primaryText = layers.find((l) => l.type === 'text');
        const label = primaryText?.type === 'text' ? primaryText.text : 'clearmark';
        const { blob, width, height } = await exportWorkspaceBlob(
          layers,
          targetOutput,
          customFonts
        );
        const filename = buildExportFilename(label, targetOutput.format);
        triggerDownload(blob, filename);
        setExportMessage(`已匯出 ${filename}（${width} × ${height} px）`);
      } catch {
        setExportMessage('匯出失敗，請重試。');
      } finally {
        setIsExporting(false);
      }
    },
    [customFonts, isExporting, layers, output, validation.valid]
  );

  const handleSelectFormatAndExport = useCallback(
    (format: ExportFormat) => {
      setHistory((prev) =>
        pushHistoryState(
          prev,
          {
            ...prev.present,
            output: { ...prev.present.output, format },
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
      const { blob } = await exportWorkspaceBlob(
        layers,
        { ...output, format: 'png' },
        customFonts
      );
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
  }, [customFonts, layers, output, validation.valid]);

  const handleCancelBatch = useCallback(() => {
    batchAbortRef.current?.abort();
  }, []);

  const handleExportComposite = useCallback(async () => {
    if (!validation.valid || photos.length === 0 || isExportingComposite) return;
    setIsExportingComposite(true);
    setExportMessage(null);

    const controller = new AbortController();
    batchAbortRef.current = controller;

    try {
      if (photos.length === 1) {
        const photo = photos[0];
        setPhotos((prev) =>
          prev.map((p, i) => (i === 0 ? { ...p, status: 'processing', error: undefined } : p))
        );
        const { blob, width, height } = await exportCompositeWorkspaceBlob(
          photo,
          layers,
          output,
          customFonts
        );
        const filename = buildCompositeFilename(photo.name, output.format);
        triggerDownload(blob, filename);
        setPhotos((prev) =>
          prev.map((p, i) => (i === 0 ? { ...p, status: 'success' } : p))
        );
        setExportMessage(`已匯出合成圖 ${filename}（${width} × ${height} px）`);
      } else {
        setPhotos((prev) =>
          prev.map((p) => ({ ...p, status: 'pending', error: undefined }))
        );
        setBatchProgress({ completed: 0, total: photos.length });

        const { zipBlob, successCount, failCount } = await exportBatchWorkspaceZip(
          photos,
          layers,
          output,
          customFonts,
          (photoId, status, completedCount, totalCount, error) => {
            setBatchProgress({ completed: completedCount, total: totalCount });
            setPhotos((prev) =>
              prev.map((p) => (p.id === photoId ? { ...p, status, error } : p))
            );
          },
          controller.signal
        );

        triggerDownload(zipBlob, `watermarked-photos-${photos.length}.zip`);
        setExportMessage(
          failCount > 0
            ? `批次完成：成功 ${successCount} 張、失敗 ${failCount} 張`
            : `已完成全部 ${successCount} 張批次合成並下載 ZIP`
        );
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setExportMessage('已取消批次處理');
      } else {
        setExportMessage('合成匯出失敗，請重試。');
      }
    } finally {
      batchAbortRef.current = null;
      setIsExportingComposite(false);
      // Release stale non-active image cache entries after large batch exports (P1)
      const keepUrls = new Set<string>();
      const currentActive = photosRef.current[activePhotoIndex];
      if (currentActive) keepUrls.add(currentActive.url);
      for (const l of layers) {
        if (l.type === 'image' && l.imageDataUrl) keepUrls.add(l.imageDataUrl);
      }
      clearStaleImageCache(keepUrls);
    }
  }, [activePhotoIndex, customFonts, isExportingComposite, layers, output, photos, validation.valid]);

  const handleUpdateShortcut = useCallback(
    (action: ShortcutActionId, binding: ShortcutBinding) => {
      setShortcuts((prev) => {
        const next = { ...prev, [action]: binding };
        saveShortcuts(next);
        return next;
      });
    },
    []
  );

  const handleResetShortcuts = useCallback(() => {
    const fresh = { ...DEFAULT_SHORTCUTS };
    setShortcuts(fresh);
    saveShortcuts(fresh);
  }, []);

  useEffect(() => {
    if (!exportMessage) return;
    const timer = window.setTimeout(() => setExportMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [exportMessage]);

  useEffect(() => {
    if (!fontUploadError) return;
    const timer = window.setTimeout(() => setFontUploadError(null), 5000);
    return () => window.clearTimeout(timer);
  }, [fontUploadError]);

  // Global customizable keyboard & accessibility shortcut handler
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (shortcutsModalOpen) return;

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

      const ev = {
        key: event.key,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        shiftKey: event.shiftKey,
        altKey: event.altKey,
      };

      // Also support standard Ctrl+Y redo alongside customizable redo
      if (
        matchesShortcut(ev, shortcuts.redo) ||
        ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === 'y')
      ) {
        if (canRedo) {
          event.preventDefault();
          handleRedo();
        }
        return;
      }

      if (matchesShortcut(ev, shortcuts.undo)) {
        if (canUndo) {
          event.preventDefault();
          handleUndo();
        }
        return;
      }

      if (matchesShortcut(ev, shortcuts.duplicateLayer)) {
        event.preventDefault();
        handleDuplicateLayer(selectedLayerId);
        return;
      }

      if (matchesShortcut(ev, shortcuts.deleteLayer)) {
        if (layers.length > 1) {
          event.preventDefault();
          handleDeleteLayer(selectedLayerId);
        }
        return;
      }

      if (matchesShortcut(ev, shortcuts.toggleLock)) {
        const layer = layers.find((l) => l.id === selectedLayerId);
        if (layer) {
          event.preventDefault();
          handleUpdateLayer(selectedLayerId, { locked: !layer.locked });
        }
        return;
      }

      if (matchesShortcut(ev, shortcuts.toggleVisible)) {
        const layer = layers.find((l) => l.id === selectedLayerId);
        if (layer) {
          event.preventDefault();
          handleUpdateLayer(selectedLayerId, { visible: !layer.visible });
        }
        return;
      }

      if (matchesShortcut(ev, shortcuts.zoomIn)) {
        event.preventDefault();
        setZoom((z) => Number(Math.min(3, z + 0.25).toFixed(2)));
        return;
      }

      if (matchesShortcut(ev, shortcuts.zoomOut)) {
        event.preventDefault();
        setZoom((z) => Number(Math.max(0.25, z - 0.25).toFixed(2)));
        return;
      }

      if (matchesShortcut(ev, shortcuts.zoomReset)) {
        event.preventDefault();
        handleResetView();
        return;
      }

      if (matchesShortcut(ev, shortcuts.exportAsset)) {
        event.preventDefault();
        void handleExport();
        return;
      }

      // Keyboard nudge (supports Shift+Arrow for 5% steps, default 1% steps)
      const nudgeStep = event.shiftKey ? 0.05 : 0.01;
      const evNoShift = { ...ev, shiftKey: false };
      let dx = 0;
      let dy = 0;
      if (matchesShortcut(ev, shortcuts.nudgeLeft) || matchesShortcut(evNoShift, shortcuts.nudgeLeft)) dx = -nudgeStep;
      else if (matchesShortcut(ev, shortcuts.nudgeRight) || matchesShortcut(evNoShift, shortcuts.nudgeRight)) dx = nudgeStep;
      else if (matchesShortcut(ev, shortcuts.nudgeUp) || matchesShortcut(evNoShift, shortcuts.nudgeUp)) dy = -nudgeStep;
      else if (matchesShortcut(ev, shortcuts.nudgeDown) || matchesShortcut(evNoShift, shortcuts.nudgeDown)) dy = nudgeStep;

      if (dx !== 0 || dy !== 0) {
        const activeLayer = layers.find((l) => l.id === selectedLayerId);
        if (activeLayer && !activeLayer.locked && activeLayer.mode === 'single') {
          event.preventDefault();
          handleUpdateLayer(
            selectedLayerId,
            {
              isFreePosition: true,
              xNorm: Number(Math.min(0.98, Math.max(0.02, activeLayer.xNorm + dx)).toFixed(4)),
              yNorm: Number(Math.min(0.98, Math.max(0.02, activeLayer.yNorm + dy)).toFixed(4)),
            },
            `nudge:${selectedLayerId}`
          );
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    canRedo,
    canUndo,
    handleDeleteLayer,
    handleDuplicateLayer,
    handleExport,
    handleRedo,
    handleResetView,
    handleUndo,
    handleUpdateLayer,
    layers,
    selectedLayerId,
    shortcuts,
    shortcutsModalOpen,
  ]);

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#F6F7F9] text-slate-900">
      <TopBar
        activePresetId={activePresetId}
        onApplyPreset={handleApplyPreset}
        format={output.format}
        canExport={validation.valid}
        isExporting={isExporting}
        onSelectFormatAndExport={handleSelectFormatAndExport}
        onExport={() => void handleExport()}
        onOpenShortcuts={() => setShortcutsModalOpen(true)}
      />

      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        <ControlPanel
          layers={layers}
          selectedLayerId={selectedLayerId}
          output={output}
          customFonts={customFonts}
          savedPresets={savedPresets}
          activePresetId={activePresetId}
          isPhotoBackdropActive={backdrop === 'photo' && photos.length > 0}
          estimatedFileSize={estimatedFileSize}
          validationError={validation.error}
          fontUploadError={fontUploadError}
          onSelectLayer={handleSelectLayer}
          onUpdateLayer={handleUpdateLayer}
          onAddTextLayer={handleAddTextLayer}
          onAddLogoFile={(file) => void handleAddLogoFile(file)}
          onReplaceLogoFile={(id, file) => void handleReplaceLogoFile(id, file)}
          onAddQrLayer={handleAddQrLayer}
          onDuplicateLayer={handleDuplicateLayer}
          onMoveLayer={handleMoveLayer}
          onDeleteLayer={handleDeleteLayer}
          onUploadFontFile={(file) => void handleUploadFontFile(file)}
          onUpdateOutput={handleUpdateOutput}
          onApplyPreset={handleApplyPreset}
          onSaveStylePreset={handleSaveStylePreset}
          onApplySavedPreset={handleApplySavedPreset}
          onRenameSavedPreset={handleRenameSavedPreset}
          onDeleteSavedPreset={handleDeleteSavedPreset}
          onExportWorkspaceJson={handleExportWorkspaceJson}
          onImportWorkspaceJson={(file) => void handleImportWorkspaceJson(file)}
        />

        <PreviewStage
          layers={layers}
          selectedLayerId={selectedLayerId}
          output={output}
          customFonts={customFonts}
          dimensions={dimensions}
          backdrop={backdrop}
          photos={photos}
          activePhotoIndex={activePhotoIndex}
          comparisonMode={comparisonMode}
          isExportingComposite={isExportingComposite}
          batchProgress={batchProgress}
          exportMessage={exportMessage}
          saveStatus={saveStatus}
          zoom={zoom}
          pan={pan}
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onZoomChange={setZoom}
          onPanChange={setPan}
          onResetView={handleResetView}
          onBackdropChange={handleBackdropChange}
          onComparisonModeChange={setComparisonMode}
          onAddPhotos={(files) => void handleAddPhotos(files)}
          onSelectPhotoIndex={setActivePhotoIndex}
          onMovePhoto={handleMovePhoto}
          onDeletePhoto={handleDeletePhoto}
          onClearPhotos={handleClearPhotos}
          onDimensionsChange={setDimensions}
          onSelectLayer={handleSelectLayer}
          onUpdateLayer={handleUpdateLayer}
          onCopyPng={handleCopyPng}
          onExportComposite={() => void handleExportComposite()}
          onCancelBatch={handleCancelBatch}
          onReset={handleReset}
        />
      </div>

      {shortcutsModalOpen && (
        <Suspense fallback={null}>
          <ShortcutsModal
            isOpen={shortcutsModalOpen}
            shortcuts={shortcuts}
            onUpdateShortcut={handleUpdateShortcut}
            onResetShortcuts={handleResetShortcuts}
            onClose={() => setShortcutsModalOpen(false)}
          />
        </Suspense>
      )}

      <PWAUpdateBanner />
    </div>
  );
}
