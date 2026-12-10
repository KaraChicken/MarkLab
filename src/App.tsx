import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ControlPanel } from './components/ControlPanel';
import { PreviewStage } from './components/PreviewStage';
import { PWAUpdateBanner } from './components/PWAStatusControls';
import { TopBar } from './components/TopBar';
import {
  UploadedPhoto,
  clearStaleImageCache,
  createDownsampledPreviewUrl,
  createPhotoThumbnailUrl,
  evictCachedImage,
  exportBatchWorkspaceZip,
  exportCompositeWorkspaceBlob,
  exportWorkspaceBlob,
  isSupportedImageFile,
  loadImageElement,
  sanitizeAndLoadLogoFile,
} from './utils/canvasRenderer';
import {
  registerCustomFontFromFile,
  restoreCustomFonts,
  unregisterCustomFont,
} from './utils/fontLoader';
import {
  DiffHistoryState,
  canDiffRedo,
  canDiffUndo,
  createDiffHistory,
  pushDiffHistory,
  redoDiffHistory,
  replaceDiffPresent,
  undoDiffHistory,
} from './utils/historyState';
import {
  BatchSettings,
  ComparisonMode,
  CustomFontRecord,
  DEFAULT_BATCH_SETTINGS,
  DEFAULT_IMAGE_CROP,
  DEFAULT_OUTPUT_SETTINGS,
  DEFAULT_SHORTCUTS,
  ImageCropRect,
  OutputSettings,
  QuarterRotation,
  SavedStylePreset,
  ShortcutActionId,
  ShortcutBinding,
  ShortcutMap,
  WatermarkLayer,
  WorkspaceHistorySnapshot,
  createDefaultTextLayer,
  createImageLayer,
  createQrLayer,
  duplicateLayer,
  estimateOutputFileSize,
  matchesShortcut,
  moveLayerInStack,
  rotateQuarter,
  sanitizeBatchFilenamePattern,
  sanitizeLayerPatch,
  validateLayers,
  workspaceSnapshotDiffCodec,
} from './utils/layersEngine';
import {
  AutoBackupEntry,
  StorageQuotaStats,
  clearAllLocalStorage,
  createWorkspaceAutoBackup,
  deleteStoredAsset,
  hydratePresetsFromLocalStorage,
  hydrateWorkspaceFromStorage,
  listAutoBackups,
  loadAutoSavedWorkspace,
  loadBatchSettings,
  loadSavedPresets,
  loadShortcuts,
  measureStorageQuotaUsage,
  parseWorkspaceBackup,
  persistWorkspaceToStorage,
  restoreAutoBackupEntry,
  saveBatchSettings,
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

function cloneLayersShallow(list: WatermarkLayer[]): WatermarkLayer[] {
  return list.map((l) =>
    l.type === 'image' ? { ...l, crop: l.crop ? { ...l.crop } : undefined } : { ...l }
  );
}

function createInitialSnapshot(): {
  snapshot: WorkspaceHistorySnapshot;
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
  if (photo.previewUrl && photo.previewUrl !== photo.url) {
    URL.revokeObjectURL(photo.previewUrl);
    evictCachedImage(photo.previewUrl);
  }
  if (photo.thumbUrl && photo.thumbUrl !== photo.url && photo.thumbUrl !== photo.previewUrl) {
    URL.revokeObjectURL(photo.thumbUrl);
  }
  evictCachedImage(photo.url);
}

export default function App() {
  const initialState = useMemo(() => createInitialSnapshot(), []);

  const [history, setHistory] = useState<DiffHistoryState<WorkspaceHistorySnapshot>>(() =>
    createDiffHistory(initialState.snapshot)
  );
  const { layers, selectedLayerId, output, activePresetId } = history.present;
  const canUndo = canDiffUndo(history);
  const canRedo = canDiffRedo(history);

  const [backdrop, setBackdrop] = useState<PreviewBackdrop>(initialState.backdrop);
  const [customFonts, setCustomFonts] = useState<CustomFontRecord[]>(initialState.customFonts);
  const [savedPresets, setSavedPresets] = useState<SavedStylePreset[]>(() =>
    loadSavedPresets()
  );
  const [batchSettings, setBatchSettings] = useState<BatchSettings>(() =>
    loadBatchSettings()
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
  const [storageError, setStorageError] = useState<string | null>(null);
  const [storageQuota, setStorageQuota] = useState<StorageQuotaStats | null>(null);
  const [autoBackups, setAutoBackups] = useState<AutoBackupEntry[]>([]);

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

  const userDirtyBeforeHydrationRef = useRef(false);
  const hydrationCompletedRef = useRef(false);
  const lastBackupAtRef = useRef<number>(Date.now());

  const validation = useMemo(() => validateLayers(layers), [layers]);

  const refreshStorageStats = useCallback(() => {
    setStorageQuota(measureStorageQuotaUsage());
    setAutoBackups(listAutoBackups());
  }, []);

  // Revoke any remaining Object URLs on full unmount
  useEffect(() => {
    return () => {
      batchAbortRef.current?.abort();
      photosRef.current.forEach(revokePhotoUrls);
    };
  }, []);

  // Hydrate binary assets (Logos + Custom Fonts), LocalStorage workspace, and presets on mount
  useEffect(() => {
    let cancelled = false;

    const hydrate = async () => {
      const { workspace, error } = hydrateWorkspaceFromStorage();
      const presetsHydrated = hydratePresetsFromLocalStorage(loadSavedPresets());
      if (cancelled) return;

      if (error) {
        setStorageError(error);
      }

      if (presetsHydrated.length > 0) {
        setSavedPresets(presetsHydrated);
      }

      if (workspace && !userDirtyBeforeHydrationRef.current) {
        const firstId = workspace.layers[0].id;
        const validSelected = workspace.layers.some(
          (l) => l.id === workspace.selectedLayerId
        )
          ? workspace.selectedLayerId
          : firstId;

        setHistory(
          createDiffHistory({
            layers: workspace.layers,
            selectedLayerId: validSelected,
            output: { ...DEFAULT_OUTPUT_SETTINGS, ...workspace.output },
            activePresetId: workspace.activePresetId || 'custom',
          })
        );
        setBackdrop(
          workspace.backdrop === 'photo'
            ? 'checkerboard'
            : workspace.backdrop || 'checkerboard'
        );

        const loadedFonts = Array.isArray(workspace.customFonts)
          ? workspace.customFonts
          : [];
        if (loadedFonts.length > 0) {
          const { failedErrors } = await restoreCustomFonts(loadedFonts);
          if (!cancelled) {
            setCustomFonts(
              loadedFonts.map((f) =>
                failedErrors[f.id]
                  ? { ...f, status: 'error', errorMessage: failedErrors[f.id] }
                  : { ...f, status: 'loaded', errorMessage: undefined }
              )
            );
          }
        }
      }

      hydrationCompletedRef.current = true;
      refreshStorageStats();
    };

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [refreshStorageStats]);

  // Keep customFonts restored into document.fonts whenever updated
  useEffect(() => {
    if (customFonts.length === 0) return;
    let cancelled = false;
    void restoreCustomFonts(customFonts).then(({ failedErrors }) => {
      if (cancelled || Object.keys(failedErrors).length === 0) return;
      setCustomFonts((prev) =>
        prev.map((f) =>
          failedErrors[f.id] && f.status !== 'error'
            ? { ...f, status: 'error', errorMessage: failedErrors[f.id] }
            : f
        )
      );
    });
    return () => {
      cancelled = true;
    };
  }, [customFonts]);

  const performWorkspacePersist = useCallback(
    (createRollingBackupIfDue = false) => {
      const payload = {
        layers,
        selectedLayerId,
        activePresetId,
        backdrop: backdrop === 'photo' ? ('checkerboard' as const) : backdrop,
        output,
        customFonts,
        savedAt: Date.now(),
      };
      const result = persistWorkspaceToStorage(payload);
      if (!result.ok) {
        setStorageError(result.error ?? '儲存工作區至 LocalStorage 失敗，請點擊重試');
      } else {
        setStorageError(null);
        if (
          createRollingBackupIfDue &&
          Date.now() - lastBackupAtRef.current >= 90_000
        ) {
          lastBackupAtRef.current = Date.now();
          createWorkspaceAutoBackup(payload);
        }
      }
      setSaveStatus('saved');
      refreshStorageStats();
    },
    [
      activePresetId,
      backdrop,
      customFonts,
      layers,
      output,
      refreshStorageStats,
      selectedLayerId,
    ]
  );

  // Debounced auto-save to LocalStorage
  useEffect(() => {
    if (!hydrationCompletedRef.current) return;
    setSaveStatus('saving');
    const timer = window.setTimeout(() => {
      performWorkspacePersist(true);
    }, 360);
    return () => window.clearTimeout(timer);
  }, [performWorkspacePersist]);

  const handleRetryStorageSave = useCallback(() => {
    setSaveStatus('saving');
    performWorkspacePersist(false);
  }, [performWorkspacePersist]);

  const handleCreateBackupNow = useCallback(() => {
    const payload = {
      layers,
      selectedLayerId,
      activePresetId,
      backdrop: backdrop === 'photo' ? ('checkerboard' as const) : backdrop,
      output,
      customFonts,
      savedAt: Date.now(),
    };
    const created = createWorkspaceAutoBackup(
      payload,
      `手動備份 (${new Date().toLocaleTimeString('zh-Hant', { hour12: false })})`
    );
    if (created) {
      refreshStorageStats();
      setExportMessage('已建立可還原的工作區備份版本');
    } else {
      setStorageError('建立備份版本失敗，請檢查 LocalStorage 儲存空間');
    }
  }, [
    activePresetId,
    backdrop,
    customFonts,
    layers,
    output,
    refreshStorageStats,
    selectedLayerId,
  ]);

  const handleRestoreBackup = useCallback(async (entry: AutoBackupEntry) => {
    userDirtyBeforeHydrationRef.current = true;
    try {
      const restored = restoreAutoBackupEntry(entry);
      const validSelected = restored.layers.some((l) => l.id === restored.selectedLayerId)
        ? restored.selectedLayerId
        : restored.layers[0].id;
      setHistory((prev) =>
        pushDiffHistory(
          prev,
          {
            layers: restored.layers,
            selectedLayerId: validSelected,
            output: { ...DEFAULT_OUTPUT_SETTINGS, ...restored.output },
            activePresetId: restored.activePresetId || 'custom',
          },
          workspaceSnapshotDiffCodec
        )
      );
      if (restored.customFonts.length > 0) {
        const { failedErrors } = await restoreCustomFonts(restored.customFonts);
        setCustomFonts(
          restored.customFonts.map((f) =>
            failedErrors[f.id]
              ? { ...f, status: 'error', errorMessage: failedErrors[f.id] }
              : { ...f, status: 'loaded', errorMessage: undefined }
          )
        );
      }
      setBackdrop(
        restored.backdrop === 'photo'
          ? 'checkerboard'
          : restored.backdrop || 'checkerboard'
      );
      setExportMessage(`已還原至「${entry.label}」`);
    } catch {
      setExportMessage('還原備份失敗，資料可能已遺失');
    }
  }, []);

  // P0: Instant mathematical file size estimation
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
      return replaceDiffPresent(prev, {
        ...prev.present,
        selectedLayerId: layerId,
      });
    });
  }, []);

  const handleUpdateLayer = useCallback(
    (layerId: string, patch: Record<string, unknown>, explicitCoalesceKey?: string) => {
      userDirtyBeforeHydrationRef.current = true;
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
        return pushDiffHistory(
          prev,
          {
            ...prev.present,
            layers: nextLayers,
            activePresetId: 'custom',
          },
          workspaceSnapshotDiffCodec,
          { coalesceKey: inferredCoalesce }
        );
      });
    },
    []
  );

  const handleAddTextLayer = useCallback(() => {
    userDirtyBeforeHydrationRef.current = true;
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
      return pushDiffHistory(
        prev,
        {
          ...prev.present,
          layers: [...prev.present.layers, newLayer],
          selectedLayerId: newLayer.id,
          activePresetId: 'custom',
        },
        workspaceSnapshotDiffCodec
      );
    });
  }, [backdrop]);

  const handleAddLogoFile = useCallback(
    async (file: File) => {
      userDirtyBeforeHydrationRef.current = true;
      try {
        const loaded = await sanitizeAndLoadLogoFile(file);
        const newLayer = createImageLayer({
          imageAssetId: loaded.assetId,
          imageDataUrl: loaded.dataUrl,
          imageName: file.name,
          naturalWidth: loaded.naturalWidth,
          naturalHeight: loaded.naturalHeight,
        });

        setHistory((prev) =>
          pushDiffHistory(
            prev,
            {
              ...prev.present,
              layers: [...prev.present.layers, newLayer],
              selectedLayerId: newLayer.id,
              activePresetId: 'custom',
            },
            workspaceSnapshotDiffCodec
          )
        );
        void refreshStorageStats();
        setExportMessage(
          loaded.warnings.length > 0
            ? `已安全清理 SVG 並新增 Logo：${file.name}`
            : `已新增 Logo 圖層：${file.name}`
        );
      } catch (err) {
        setExportMessage(
          err instanceof Error ? err.message : 'Logo 圖片載入失敗，請確認檔案未損毀'
        );
      }
    },
    [refreshStorageStats]
  );

  const handleReplaceLogoFile = useCallback(
    async (layerId: string, file: File) => {
      userDirtyBeforeHydrationRef.current = true;
      try {
        const loaded = await sanitizeAndLoadLogoFile(file);
        setHistory((prev) =>
          pushDiffHistory(
            prev,
            {
              ...prev.present,
              layers: prev.present.layers.map((layer) =>
                layer.id === layerId && layer.type === 'image'
                  ? {
                      ...layer,
                      imageAssetId: loaded.assetId,
                      imageDataUrl: loaded.dataUrl,
                      imageName: file.name,
                      naturalWidth: loaded.naturalWidth,
                      naturalHeight: loaded.naturalHeight,
                      crop: { ...DEFAULT_IMAGE_CROP },
                      sourceRotation: 0,
                    }
                  : layer
              ),
              activePresetId: 'custom',
            },
            workspaceSnapshotDiffCodec
          )
        );
        void refreshStorageStats();
        setExportMessage(
          loaded.warnings.length > 0
            ? `已安全清理 SVG 並更換 Logo：${file.name}`
            : `已更換 Logo：${file.name}`
        );
      } catch (err) {
        setExportMessage(
          err instanceof Error ? err.message : 'Logo 圖片更換失敗，請確認格式或重試'
        );
      }
    },
    [refreshStorageStats]
  );

  const handleAddQrLayer = useCallback(() => {
    userDirtyBeforeHydrationRef.current = true;
    setHistory((prev) => {
      const count = prev.present.layers.filter((l) => l.type === 'qrcode').length;
      const newLayer = createQrLayer({
        name: count > 0 ? `QR Code ${count + 1}` : 'QR Code',
        isFreePosition: true,
        xNorm: 0.78,
        yNorm: 0.76,
      });
      return pushDiffHistory(
        prev,
        {
          ...prev.present,
          layers: [...prev.present.layers, newLayer],
          selectedLayerId: newLayer.id,
          activePresetId: 'custom',
        },
        workspaceSnapshotDiffCodec
      );
    });
  }, []);

  const handleDuplicateLayer = useCallback((layerId: string) => {
    userDirtyBeforeHydrationRef.current = true;
    setHistory((prev) => {
      const idx = prev.present.layers.findIndex((l) => l.id === layerId);
      if (idx === -1) return prev;
      const copy = duplicateLayer(prev.present.layers[idx]);
      const nextLayers = [...prev.present.layers];
      nextLayers.splice(idx + 1, 0, copy);
      return pushDiffHistory(
        prev,
        {
          ...prev.present,
          layers: nextLayers,
          selectedLayerId: copy.id,
          activePresetId: 'custom',
        },
        workspaceSnapshotDiffCodec
      );
    });
  }, []);

  const handleMoveLayer = useCallback((layerId: string, direction: 'up' | 'down') => {
    userDirtyBeforeHydrationRef.current = true;
    setHistory((prev) => {
      const nextLayers = moveLayerInStack(prev.present.layers, layerId, direction);
      if (nextLayers === prev.present.layers) return prev;
      return pushDiffHistory(
        prev,
        {
          ...prev.present,
          layers: nextLayers,
          activePresetId: 'custom',
        },
        workspaceSnapshotDiffCodec
      );
    });
  }, []);

  const handleDeleteLayer = useCallback((layerId: string) => {
    userDirtyBeforeHydrationRef.current = true;
    setHistory((prev) => {
      if (prev.present.layers.length <= 1) return prev;
      const idx = prev.present.layers.findIndex((l) => l.id === layerId);
      if (idx === -1) return prev;
      const targetLayer = prev.present.layers[idx];
      const nextLayers = prev.present.layers.filter((l) => l.id !== layerId);
      const nextSelected =
        prev.present.selectedLayerId === layerId
          ? nextLayers[Math.max(0, idx - 1)].id
          : prev.present.selectedLayerId;

      if (
        targetLayer.type === 'image' &&
        targetLayer.imageAssetId &&
        !nextLayers.some(
          (l) => l.type === 'image' && l.imageAssetId === targetLayer.imageAssetId
        )
      ) {
        deleteStoredAsset(targetLayer.imageAssetId);
      }

      return pushDiffHistory(
        prev,
        {
          ...prev.present,
          layers: nextLayers,
          selectedLayerId: nextSelected,
          activePresetId: 'custom',
        },
        workspaceSnapshotDiffCodec
      );
    });
  }, []);

  const handleUploadFontFile = useCallback(
    async (file: File) => {
      userDirtyBeforeHydrationRef.current = true;
      setFontUploadError(null);
      try {
        const fontRecord = await registerCustomFontFromFile(file);
        setCustomFonts((prev) => [...prev, fontRecord]);
        setHistory((prev) => {
          const targetId = prev.present.selectedLayerId;
          const targetLayer = prev.present.layers.find((l) => l.id === targetId);
          if (!targetLayer || targetLayer.type !== 'text') return prev;
          return pushDiffHistory(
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
            workspaceSnapshotDiffCodec
          );
        });
        void refreshStorageStats();
        setExportMessage(`已載入自訂字型「${fontRecord.name}」`);
      } catch (err) {
        setFontUploadError(err instanceof Error ? err.message : '字型載入失敗');
      }
    },
    [refreshStorageStats]
  );

  const handleRenameCustomFont = useCallback((fontId: string, newName: string) => {
    const trimmed = newName.trim().slice(0, 24);
    if (!trimmed) return;
    setCustomFonts((prev) =>
      prev.map((f) => (f.id === fontId ? { ...f, name: trimmed } : f))
    );
    setExportMessage(`已將字型重新命名為「${trimmed}」`);
  }, []);

  const handleDeleteCustomFont = useCallback(
    async (fontId: string) => {
      const target = customFonts.find((f) => f.id === fontId);
      if (!target) return;
      await unregisterCustomFont(target);
      setCustomFonts((prev) => prev.filter((f) => f.id !== fontId));
      setHistory((prev) => {
        const usesDeleted = prev.present.layers.some(
          (l) => l.type === 'text' && l.customFontId === fontId
        );
        if (!usesDeleted) return prev;
        return pushDiffHistory(
          prev,
          {
            ...prev.present,
            layers: prev.present.layers.map((l) =>
              l.type === 'text' && l.customFontId === fontId
                ? { ...l, fontStyle: 'default', customFontId: undefined }
                : l
            ),
          },
          workspaceSnapshotDiffCodec
        );
      });
      void refreshStorageStats();
      setExportMessage(`已刪除自訂字型「${target.name}」`);
    },
    [customFonts, refreshStorageStats]
  );

  const handleUpdateOutput = useCallback((patch: Partial<OutputSettings>) => {
    userDirtyBeforeHydrationRef.current = true;
    const keys = Object.keys(patch);
    const coalesceKey =
      keys.length === 1 && CONTINUOUS_OUTPUT_KEYS.has(keys[0])
        ? `output:${keys[0]}`
        : undefined;

    setHistory((prev) =>
      pushDiffHistory(
        prev,
        {
          ...prev.present,
          output: { ...prev.present.output, ...patch },
        },
        workspaceSnapshotDiffCodec,
        { coalesceKey }
      )
    );
  }, []);

  const handleUpdateBatchSettings = useCallback((patch: Partial<BatchSettings>) => {
    setBatchSettings((prev) => {
      const next: BatchSettings = {
        ...prev,
        ...patch,
        filenamePattern:
          patch.filenamePattern !== undefined
            ? sanitizeBatchFilenamePattern(patch.filenamePattern)
            : prev.filenamePattern,
      };
      saveBatchSettings(next);
      return next;
    });
  }, []);

  const handleApplyPreset = useCallback((presetId: string) => {
    userDirtyBeforeHydrationRef.current = true;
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

      return pushDiffHistory(
        prev,
        {
          ...prev.present,
          layers: nextLayers,
          output: nextOutput,
          activePresetId: presetId,
        },
        workspaceSnapshotDiffCodec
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
        layers: cloneLayersShallow(layers),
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
    userDirtyBeforeHydrationRef.current = true;
    const [hydratedPreset] = hydratePresetsFromLocalStorage([preset]);
    const clonedLayers = cloneLayersShallow(hydratedPreset.layers);
    if (clonedLayers.length === 0) return;

    setHistory((prev) =>
      pushDiffHistory(
        prev,
        {
          layers: clonedLayers,
          selectedLayerId: clonedLayers[0].id,
          output: { ...DEFAULT_OUTPUT_SETTINGS, ...hydratedPreset.output },
          activePresetId: hydratedPreset.id,
        },
        workspaceSnapshotDiffCodec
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
    userDirtyBeforeHydrationRef.current = true;
    try {
      const raw = await file.text();
      const restored = parseWorkspaceBackup(raw);
      if (restored.customFonts.length > 0) {
        const { failedErrors } = await restoreCustomFonts(restored.customFonts);
        setCustomFonts(
          restored.customFonts.map((f) =>
            failedErrors[f.id]
              ? { ...f, status: 'error', errorMessage: failedErrors[f.id] }
              : { ...f, status: 'loaded', errorMessage: undefined }
          )
        );
      }
      if (restored.savedPresets.length > 0) {
        setSavedPresets(restored.savedPresets);
        savePresets(restored.savedPresets);
      }
      setBackdrop(restored.backdrop);
      setHistory((prev) =>
        pushDiffHistory(
          prev,
          {
            layers: restored.layers,
            selectedLayerId: restored.selectedLayerId,
            output: restored.output,
            activePresetId: restored.activePresetId,
          },
          workspaceSnapshotDiffCodec
        )
      );
      setExportMessage(`已成功還原專案備份（${restored.layers.length} 個圖層）`);
    } catch (err) {
      setExportMessage(err instanceof Error ? err.message : '專案檔案匯入失敗');
    }
  }, []);

  const handleUndo = useCallback(() => {
    setHistory((prev) => undoDiffHistory(prev));
  }, []);

  const handleRedo = useCallback(() => {
    setHistory((prev) => redoDiffHistory(prev));
  }, []);

  const handleAddPhotos = useCallback(async (fileList: FileList) => {
    const newPhotos: UploadedPhoto[] = [];
    const failedNames: string[] = [];

    for (const file of Array.from(fileList)) {
      if (!isSupportedImageFile(file)) {
        failedNames.push(`${file.name}（格式不支援）`);
        continue;
      }
      if (file.size === 0) {
        failedNames.push(`${file.name}（空檔案）`);
        continue;
      }

      const url = URL.createObjectURL(file);
      try {
        const img = await loadImageElement(url);
        const [previewUrl, thumbUrl] = await Promise.all([
          createDownsampledPreviewUrl(img, url, 1400),
          createPhotoThumbnailUrl(img, url, 96),
        ]);
        newPhotos.push({
          id: `${file.name}-${file.size}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          url,
          previewUrl,
          thumbUrl,
          width: img.naturalWidth || img.width,
          height: img.naturalHeight || img.height,
          crop: { ...DEFAULT_IMAGE_CROP },
          sourceRotation: 0,
          status: 'pending',
        });
      } catch {
        URL.revokeObjectURL(url);
        failedNames.push(`${file.name}（圖片損毀或無法解碼）`);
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
    }

    if (newPhotos.length > 0 && failedNames.length > 0) {
      setExportMessage(
        `已載入 ${newPhotos.length} 張圖片；另 ${failedNames.length} 張損毀或無法載入`
      );
    } else if (newPhotos.length > 0) {
      setExportMessage(`已載入 ${newPhotos.length} 張圖片至批次佇列`);
    } else if (failedNames.length > 0) {
      setExportMessage(`圖片載入失敗：${failedNames[0]}`);
    }
  }, []);

  const handleRotateActivePhoto = useCallback(() => {
    setPhotos((prev) =>
      prev.map((p, idx) =>
        idx === activePhotoIndex
          ? {
              ...p,
              sourceRotation: rotateQuarter((p.sourceRotation ?? 0) as QuarterRotation, 90),
            }
          : p
      )
    );
  }, [activePhotoIndex]);

  const handleCropActivePhoto = useCallback(
    (ratioKey: 'full' | '1:1' | '4:3' | '16:9') => {
      setPhotos((prev) =>
        prev.map((p, idx) => {
          if (idx !== activePhotoIndex) return p;
          if (ratioKey === 'full') {
            return { ...p, crop: { ...DEFAULT_IMAGE_CROP } };
          }
          const targetRatio =
            ratioKey === '1:1' ? 1 : ratioKey === '4:3' ? 4 / 3 : 16 / 9;
          const srcRatio = Math.max(1, p.width) / Math.max(1, p.height);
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
          return { ...p, crop: nextCrop };
        })
      );
    },
    [activePhotoIndex]
  );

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
        return replaceDiffPresent(prev, {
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
    userDirtyBeforeHydrationRef.current = true;
    setHasCustomColor(false);
    const freshLayer = createDefaultTextLayer({ id: 'layer-text-default' });
    setHistory((prev) =>
      pushDiffHistory(
        prev,
        {
          layers: [freshLayer],
          selectedLayerId: freshLayer.id,
          output: DEFAULT_OUTPUT_SETTINGS,
          activePresetId: 'diagonal-stamp',
        },
        workspaceSnapshotDiffCodec
      )
    );
    handleClearPhotos();
    handleResetView();
    setBackdrop('checkerboard');
    setExportMessage(null);
  }, [handleClearPhotos, handleResetView]);

  const handleClearLocalStorage = useCallback(async () => {
    userDirtyBeforeHydrationRef.current = true;
    for (const font of customFonts) {
      await unregisterCustomFont(font);
    }
    clearAllLocalStorage();
    setCustomFonts([]);
    setSavedPresets([]);
    setBatchSettings({ ...DEFAULT_BATCH_SETTINGS });
    setShortcuts({ ...DEFAULT_SHORTCUTS });
    setHasCustomColor(false);
    handleClearPhotos();
    handleResetView();
    setBackdrop('checkerboard');
    const freshLayer = createDefaultTextLayer({ id: 'layer-text-default' });
    setHistory(
      createDiffHistory<WorkspaceHistorySnapshot>({
        layers: [freshLayer],
        selectedLayerId: freshLayer.id,
        output: DEFAULT_OUTPUT_SETTINGS,
        activePresetId: 'diagonal-stamp',
      })
    );
    setStorageError(null);
    refreshStorageStats();
    setExportMessage('已清除 LocalStorage 本地儲存空間');
  }, [customFonts, handleClearPhotos, handleResetView, refreshStorageStats]);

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
      userDirtyBeforeHydrationRef.current = true;
      setHistory((prev) =>
        pushDiffHistory(
          prev,
          {
            ...prev.present,
            output: { ...prev.present.output, format },
          },
          workspaceSnapshotDiffCodec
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

  const runBatchJob = useCallback(
    async (onlyPhotoIds?: Set<string>) => {
      if (!validation.valid || photos.length === 0 || isExportingComposite) return;
      setIsExportingComposite(true);
      setExportMessage(null);

      const controller = new AbortController();
      batchAbortRef.current = controller;

      try {
        if (photos.length === 1 && !onlyPhotoIds) {
          const photo = photos[0];
          setPhotos((prev) =>
            prev.map((p, i) =>
              i === 0 ? { ...p, status: 'processing', error: undefined } : p
            )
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
          const targetIds = onlyPhotoIds ?? new Set(photos.map((p) => p.id));
          setPhotos((prev) =>
            prev.map((p) =>
              targetIds.has(p.id) ? { ...p, status: 'pending', error: undefined } : p
            )
          );
          setBatchProgress({ completed: 0, total: targetIds.size });

          const result = await exportBatchWorkspaceZip(
            photos,
            layers,
            output,
            customFonts,
            {
              concurrency: batchSettings.concurrency,
              filenamePattern: batchSettings.filenamePattern,
              zipChunkSize: batchSettings.zipChunkSize,
              onlyPhotoIds,
              signal: controller.signal,
              onProgress: (photoId, status, completedCount, totalCount, error) => {
                setBatchProgress({ completed: completedCount, total: totalCount });
                setPhotos((prev) =>
                  prev.map((p) => (p.id === photoId ? { ...p, status, error } : p))
                );
              },
            }
          );

          result.zipBlobs.forEach((part, idx) => {
            window.setTimeout(() => {
              triggerDownload(part.blob, part.filename);
            }, idx * 250);
          });

          const chunkMsg =
            result.zipBlobs.length > 1
              ? `，已分成 ${result.zipBlobs.length} 個 ZIP 打包下載`
              : '並下載 ZIP';

          setExportMessage(
            result.failCount > 0
              ? `批次完成：成功 ${result.successCount} 張、失敗 ${result.failCount} 張`
              : `已完成 ${result.successCount} 張批次合成${chunkMsg}`
          );
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          setPhotos((prev) =>
            prev.map((p) =>
              p.status === 'pending' || p.status === 'processing'
                ? { ...p, status: 'cancelled' }
                : p
            )
          );
          setExportMessage('已取消後續待處理工作');
        } else {
          setExportMessage('合成匯出失敗，請重試。');
        }
      } finally {
        batchAbortRef.current = null;
        setIsExportingComposite(false);
        const keepUrls = new Set<string>();
        const currentActive = photosRef.current[activePhotoIndex];
        if (currentActive) {
          keepUrls.add(currentActive.url);
          if (currentActive.previewUrl) keepUrls.add(currentActive.previewUrl);
        }
        for (const l of layers) {
          if (l.type === 'image' && l.imageDataUrl) keepUrls.add(l.imageDataUrl);
        }
        clearStaleImageCache(keepUrls);
      }
    },
    [
      activePhotoIndex,
      batchSettings.concurrency,
      batchSettings.filenamePattern,
      batchSettings.zipChunkSize,
      customFonts,
      isExportingComposite,
      layers,
      output,
      photos,
      validation.valid,
    ]
  );

  const handleExportComposite = useCallback(() => {
    void runBatchJob();
  }, [runBatchJob]);

  const handleRetryFailedBatch = useCallback(() => {
    const failedIds = new Set(
      photos.filter((p) => p.status === 'error').map((p) => p.id)
    );
    if (failedIds.size === 0) return;
    void runBatchJob(failedIds);
  }, [photos, runBatchJob]);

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

      if (
        matchesShortcut(ev, shortcuts.redo) ||
        ((event.ctrlKey || event.metaKey) &&
          !event.shiftKey &&
          event.key.toLowerCase() === 'y')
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

      const nudgeStep = event.shiftKey ? 0.05 : 0.01;
      const evNoShift = { ...ev, shiftKey: false };
      let dx = 0;
      let dy = 0;
      if (
        matchesShortcut(ev, shortcuts.nudgeLeft) ||
        matchesShortcut(evNoShift, shortcuts.nudgeLeft)
      ) {
        dx = -nudgeStep;
      } else if (
        matchesShortcut(ev, shortcuts.nudgeRight) ||
        matchesShortcut(evNoShift, shortcuts.nudgeRight)
      ) {
        dx = nudgeStep;
      } else if (
        matchesShortcut(ev, shortcuts.nudgeUp) ||
        matchesShortcut(evNoShift, shortcuts.nudgeUp)
      ) {
        dy = -nudgeStep;
      } else if (
        matchesShortcut(ev, shortcuts.nudgeDown) ||
        matchesShortcut(evNoShift, shortcuts.nudgeDown)
      ) {
        dy = nudgeStep;
      }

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
          batchSettings={batchSettings}
          customFonts={customFonts}
          savedPresets={savedPresets}
          activePresetId={activePresetId}
          isPhotoBackdropActive={backdrop === 'photo' && photos.length > 0}
          estimatedFileSize={estimatedFileSize}
          validationError={validation.error}
          fontUploadError={fontUploadError}
          storageQuota={storageQuota}
          storageError={storageError}
          autoBackups={autoBackups}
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
          onRenameCustomFont={handleRenameCustomFont}
          onDeleteCustomFont={(id) => void handleDeleteCustomFont(id)}
          onUpdateOutput={handleUpdateOutput}
          onUpdateBatchSettings={handleUpdateBatchSettings}
          onApplyPreset={handleApplyPreset}
          onSaveStylePreset={handleSaveStylePreset}
          onApplySavedPreset={handleApplySavedPreset}
          onRenameSavedPreset={handleRenameSavedPreset}
          onDeleteSavedPreset={handleDeleteSavedPreset}
          onExportWorkspaceJson={handleExportWorkspaceJson}
          onImportWorkspaceJson={(file) => void handleImportWorkspaceJson(file)}
          onRetryStorageSave={handleRetryStorageSave}
          onCreateBackupNow={handleCreateBackupNow}
          onRestoreBackup={(entry) => void handleRestoreBackup(entry)}
          onClearLocalStorage={() => void handleClearLocalStorage()}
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
          storageError={storageError}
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
          onRotateActivePhoto={handleRotateActivePhoto}
          onCropActivePhoto={handleCropActivePhoto}
          onDimensionsChange={setDimensions}
          onSelectLayer={handleSelectLayer}
          onUpdateLayer={handleUpdateLayer}
          onCopyPng={handleCopyPng}
          onExportComposite={handleExportComposite}
          onRetryFailedBatch={handleRetryFailedBatch}
          onCancelBatch={handleCancelBatch}
          onRetryStorageSave={handleRetryStorageSave}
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
