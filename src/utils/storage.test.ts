import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultTextLayer, createQrLayer, DEFAULT_OUTPUT_SETTINGS } from './layersEngine';
import { parseWorkspaceBackup, serializeWorkspaceBackup } from './storage';

test('serializeWorkspaceBackup and parseWorkspaceBackup roundtrip valid workspace JSON', () => {
  const textLayer = createDefaultTextLayer({ id: 'txt-1', text: 'ClearMark Test' });
  const qrLayer = createQrLayer({ id: 'qr-1', content: 'https://example.com' });

  const json = serializeWorkspaceBackup({
    layers: [textLayer, qrLayer],
    selectedLayerId: qrLayer.id,
    activePresetId: 'custom',
    backdrop: 'dark',
    output: { ...DEFAULT_OUTPUT_SETTINGS, format: 'webp', quality: 0.85 },
    customFonts: [{ id: 'f1', name: 'TestFont', familyName: 'ClearMarkCustom_f1' }],
    savedPresets: [],
  });

  const restored = parseWorkspaceBackup(json);
  assert.equal(restored.layers.length, 2);
  assert.equal(restored.selectedLayerId, 'qr-1');
  assert.equal(restored.backdrop, 'dark');
  assert.equal(restored.output.format, 'webp');
  assert.equal(restored.output.quality, 0.85);
  assert.equal(restored.customFonts.length, 1);
});

test('parseWorkspaceBackup rejects malformed JSON or missing layers', () => {
  assert.throws(() => parseWorkspaceBackup('{bad json'), /JSON 格式無效/);
  assert.throws(() => parseWorkspaceBackup('{"layers": []}'), /缺少有效的浮水印圖層/);
  assert.throws(
    () => parseWorkspaceBackup('{"layers": [{"type": "unknown", "id": "x"}]}'),
    /找不到可匯入/
  );
});

import { createImageLayer } from './layersEngine';
import {
  AutoSavedWorkspace,
  hydrateWorkspaceWithAssetsMap,
  stripHeavyWorkspaceAssets,
} from './storage';

test('stripHeavyWorkspaceAssets removes inline Base64 when assetId exists and hydrates cleanly', () => {
  const imgLayer = createImageLayer({
    imageAssetId: 'asset-img-1',
    imageDataUrl: 'data:image/png;base64,HUGE_BASE64_PAYLOAD',
    imageName: 'brand.png',
    naturalWidth: 200,
    naturalHeight: 100,
  });

  const fullWorkspace: AutoSavedWorkspace = {
    layers: [imgLayer],
    selectedLayerId: imgLayer.id,
    activePresetId: 'custom',
    backdrop: 'checkerboard',
    output: DEFAULT_OUTPUT_SETTINGS,
    customFonts: [
      {
        id: 'font-1',
        assetId: 'asset-font-1',
        name: 'CustomFont',
        familyName: 'ClearMarkCustom_font-1',
        dataUrl: 'data:font/ttf;base64,HUGE_FONT_BYTES',
      },
    ],
    savedAt: 1700000000000,
  };

  const stripped = stripHeavyWorkspaceAssets(fullWorkspace);
  assert.equal((stripped.layers[0] as typeof imgLayer).imageDataUrl, '');
  assert.equal(stripped.customFonts[0].dataUrl, undefined);

  const assetMap = new Map([
    [
      'asset-img-1',
      {
        id: 'asset-img-1',
        kind: 'image' as const,
        name: 'brand.png',
        mimeType: 'image/png',
        dataUrl: 'data:image/png;base64,HUGE_BASE64_PAYLOAD',
        byteSize: 40,
        createdAt: 1,
      },
    ],
    [
      'asset-font-1',
      {
        id: 'asset-font-1',
        kind: 'font' as const,
        name: 'CustomFont',
        mimeType: 'font/ttf',
        dataUrl: 'data:font/ttf;base64,HUGE_FONT_BYTES',
        byteSize: 40,
        createdAt: 1,
      },
    ],
  ]);

  const hydrated = hydrateWorkspaceWithAssetsMap(stripped, assetMap);
  assert.equal(
    (hydrated.layers[0] as typeof imgLayer).imageDataUrl,
    'data:image/png;base64,HUGE_BASE64_PAYLOAD'
  );
  assert.equal(
    hydrated.customFonts[0].dataUrl,
    'data:font/ttf;base64,HUGE_FONT_BYTES'
  );
});

import {
  clearAllLocalStorage,
  createWorkspaceAutoBackup,
  hydrateWorkspaceFromStorage,
  listAutoBackups,
  measureStorageQuotaUsage,
  persistWorkspaceToStorage,
  restoreAutoBackupEntry,
} from './storage';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

test('LocalStorage persistence, auto backups, quota measurement, and clearAllLocalStorage work end-to-end', () => {
  const storage = createMemoryStorage();
  const imgLayer = createImageLayer({
    imageDataUrl: 'data:image/png;base64,LOGO_TEST_BYTES',
    imageName: 'logo.png',
    naturalWidth: 120,
    naturalHeight: 80,
  });

  const workspace: AutoSavedWorkspace = {
    layers: [imgLayer],
    selectedLayerId: imgLayer.id,
    activePresetId: 'custom',
    backdrop: 'checkerboard',
    output: DEFAULT_OUTPUT_SETTINGS,
    customFonts: [],
    savedAt: 1700000001000,
  };

  const persistResult = persistWorkspaceToStorage(workspace, storage);
  assert.equal(persistResult.ok, true);

  const hydrated = hydrateWorkspaceFromStorage(storage);
  assert.ok(hydrated.workspace);
  assert.equal(hydrated.workspace.layers.length, 1);
  assert.equal(
    (hydrated.workspace.layers[0] as typeof imgLayer).imageDataUrl,
    'data:image/png;base64,LOGO_TEST_BYTES'
  );

  const backup = createWorkspaceAutoBackup(hydrated.workspace, '手動備份', storage);
  assert.ok(backup);
  assert.equal(listAutoBackups(storage).length, 1);
  const restored = restoreAutoBackupEntry(backup, storage);
  assert.equal(
    (restored.layers[0] as typeof imgLayer).imageDataUrl,
    'data:image/png;base64,LOGO_TEST_BYTES'
  );

  const stats = measureStorageQuotaUsage(storage);
  assert.equal(stats.assetCount, 1);
  assert.equal(stats.backupCount, 1);
  assert.ok(stats.totalAppBytes > 0);

  clearAllLocalStorage(storage);
  assert.equal(storage.length, 0);
  assert.equal(measureStorageQuotaUsage(storage).totalAppBytes, 0);
});
