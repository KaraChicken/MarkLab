import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_OUTPUT_SETTINGS,
  DEFAULT_SHORTCUTS,
  computeAspectLockedDimension,
  computeImageLayerDimensions,
  createDefaultTextLayer,
  createImageLayer,
  createQrLayer,
  duplicateLayer,
  estimateOutputFileSize,
  formatBytes,
  formatShortcutBinding,
  hitTestCornerHandle,
  hitTestRotatedBox,
  matchesShortcut,
  moveLayerInStack,
  parseNumericInput,
  resolveOutputDimensions,
  snapDragPosition,
  validateLayers,
} from './layersEngine';
import { resolveLayerFontString } from './fontLoader';
import { clearQrMatrixCache, getCachedQrMatrix, getQrMatrixCacheSize } from './canvasDrawCore';

test('layer creation and validation handle text, image logo, and qr layers', () => {
  const textLayer = createDefaultTextLayer({ text: '' });
  const qrLayer = createQrLayer({ content: 'https://clearmark.app' });
  const imgLayer = createImageLayer({
    imageDataUrl: 'data:image/png;base64,AAA',
    imageName: 'brand.png',
    naturalWidth: 400,
    naturalHeight: 200,
    size: 120,
  });

  assert.equal(validateLayers([textLayer]).valid, false);
  assert.equal(validateLayers([{ ...qrLayer, visible: false }]).valid, false);
  assert.equal(validateLayers([textLayer, qrLayer]).valid, true);
  assert.equal(validateLayers([imgLayer]).valid, true);
  assert.deepEqual(computeImageLayerDimensions(imgLayer), { width: 120, height: 60 });
});

test('moveLayerInStack and duplicateLayer update layer ordering and offset cleanly', () => {
  const a = createDefaultTextLayer({ id: 'a', name: 'Layer A' });
  const b = createQrLayer({ id: 'b', name: 'Layer B' });
  const c = createDefaultTextLayer({ id: 'c', name: 'Layer C' });

  const movedUp = moveLayerInStack([a, b, c], 'a', 'up');
  assert.deepEqual(
    movedUp.map((l) => l.id),
    ['b', 'a', 'c']
  );

  const movedDown = moveLayerInStack(movedUp, 'c', 'down');
  assert.deepEqual(
    movedDown.map((l) => l.id),
    ['b', 'c', 'a']
  );

  const copy = duplicateLayer(a);
  assert.notEqual(copy.id, a.id);
  assert.equal(copy.isFreePosition, true);
  assert.equal(copy.locked, false);
});

test('snapDragPosition snaps near canvas center on X and Y independently', () => {
  const nearCenter = snapDragPosition(0.508, 0.492);
  assert.equal(nearCenter.snappedX, true);
  assert.equal(nearCenter.snappedY, true);
  assert.equal(nearCenter.xNorm, 0.5);
  assert.equal(nearCenter.yNorm, 0.5);

  const offCenter = snapDragPosition(0.25, 0.505);
  assert.equal(offCenter.snappedX, false);
  assert.equal(offCenter.snappedY, true);
  assert.equal(offCenter.xNorm, 0.25);
  assert.equal(offCenter.yNorm, 0.5);
});

test('hitTestRotatedBox and hitTestCornerHandle detect body and corner resize handles', () => {
  const box = { centerX: 200, centerY: 150, width: 100, height: 60, angle: 0 };
  assert.equal(hitTestRotatedBox(210, 155, box), true);
  assert.equal(hitTestRotatedBox(320, 150, box), false);

  // Top-left corner is at (150, 120)
  assert.equal(hitTestCornerHandle(152, 122, box), 0);
  // Bottom-right corner is at (250, 180)
  assert.equal(hitTestCornerHandle(249, 179, box), 2);
  assert.equal(hitTestCornerHandle(200, 150, box), -1);
});

test('computeAspectLockedDimension and resolveOutputDimensions handle custom sizing', () => {
  const locked = computeAspectLockedDimension('width', 2000, 1000, 500);
  assert.deepEqual(locked, { width: 2000, height: 1000 });

  const customOut = resolveOutputDimensions(
    { ...DEFAULT_OUTPUT_SETTINGS, canvasPreset: 'custom', customWidth: 1600, customHeight: 900 },
    { width: 640, height: 320 }
  );
  assert.deepEqual(customOut, { width: 1600, height: 900 });

  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(1572864), '1.50 MB');
});

test('resolveLayerFontString resolves uploaded custom font family when selected', () => {
  const customFonts = [
    { id: 'f1', name: 'MyFont', familyName: 'ClearMarkCustom_f1' },
  ];
  const resolved = resolveLayerFontString(
    { fontStyle: 'custom', fontWeight: '600', customFontId: 'f1' },
    42,
    customFonts
  );
  assert.match(resolved.fontFamily, /ClearMarkCustom_f1/);
  assert.match(resolved.fontString, /^600 42px/);
});

test('parseNumericInput parses, clamps, and handles decimal steps and invalid values', () => {
  assert.equal(parseNumericInput('64', 12, 200), 64);
  assert.equal(parseNumericInput('999', 12, 200), 200);
  assert.equal(parseNumericInput('3', 12, 200), 12);
  assert.equal(parseNumericInput('-45', -90, 90), -45);
  assert.equal(parseNumericInput('2.7', 0, 8, 0.5), 2.5);
  assert.equal(parseNumericInput('', 0, 100), null);
  assert.equal(parseNumericInput('abc', 0, 100), null);
});

test('estimateOutputFileSize scales plausibly with format, quality, dimensions, and composite mode', () => {
  const layer = createDefaultTextLayer();
  const pngAsset = estimateOutputFileSize({
    width: 1024,
    height: 1024,
    format: 'png',
    quality: 0.92,
    layers: [layer],
    isComposite: false,
  });
  const jpgLow = estimateOutputFileSize({
    width: 1024,
    height: 1024,
    format: 'jpg',
    quality: 0.4,
    layers: [layer],
    isComposite: true,
  });
  const jpgHigh = estimateOutputFileSize({
    width: 1024,
    height: 1024,
    format: 'jpg',
    quality: 0.95,
    layers: [layer],
    isComposite: true,
  });
  const webpHigh = estimateOutputFileSize({
    width: 1024,
    height: 1024,
    format: 'webp',
    quality: 0.95,
    layers: [layer],
    isComposite: true,
  });

  assert.ok(pngAsset > 2048);
  assert.ok(jpgHigh > jpgLow);
  assert.ok(webpHigh < jpgHigh);
});

test('getCachedQrMatrix caches repeated QR content matrices cleanly', () => {
  clearQrMatrixCache();
  const first = getCachedQrMatrix('https://clearmark.app');
  const second = getCachedQrMatrix('https://clearmark.app');
  assert.ok(first);
  assert.equal(first, second);
  assert.equal(getQrMatrixCacheSize(), 1);
});

test('matchesShortcut and formatShortcutBinding handle modifiers accurately', () => {
  assert.equal(
    matchesShortcut(
      { key: 'z', ctrlKey: true, metaKey: false, shiftKey: false, altKey: false },
      DEFAULT_SHORTCUTS.undo
    ),
    true
  );
  assert.equal(
    matchesShortcut(
      { key: 'Z', ctrlKey: true, metaKey: false, shiftKey: true, altKey: false },
      DEFAULT_SHORTCUTS.redo
    ),
    true
  );
  assert.equal(
    matchesShortcut(
      { key: 'z', ctrlKey: false, metaKey: false, shiftKey: false, altKey: false },
      DEFAULT_SHORTCUTS.undo
    ),
    false
  );
  assert.equal(formatShortcutBinding(DEFAULT_SHORTCUTS.undo), 'Ctrl/⌘ + Z');
});

import {
  areWorkspaceSnapshotsEqual,
  formatBatchFilename,
  rotateQuarter,
} from './layersEngine';

test('computeImageLayerDimensions accounts for crop rect and 90/270 sourceRotation', () => {
  const croppedAndRotated = createImageLayer({
    imageDataUrl: 'data:image/png;base64,AAA',
    imageName: 'wide.png',
    naturalWidth: 800,
    naturalHeight: 400,
    size: 100,
    crop: { x: 0.25, y: 0, width: 0.5, height: 1 }, // cropped to 400x400 (1:1)
    sourceRotation: 90,
  });
  assert.deepEqual(computeImageLayerDimensions(croppedAndRotated), { width: 100, height: 100 });

  const uncroppedRotated = createImageLayer({
    imageDataUrl: 'data:image/png;base64,BBB',
    imageName: 'banner.png',
    naturalWidth: 800,
    naturalHeight: 400,
    size: 100,
    sourceRotation: 90, // swapped effective dimensions: 400w x 800h (ratio 2:1 height/width)
  });
  assert.deepEqual(computeImageLayerDimensions(uncroppedRotated), { width: 100, height: 200 });
  assert.equal(rotateQuarter(270, 90), 0);
});

test('formatBatchFilename renders {name}, {index}, and {date} tokens safely', () => {
  const ts = Date.UTC(2026, 11, 9);
  const formatted = formatBatchFilename('{date}_{index}_{name}', {
    originalName: 'my photo/test?.jpg',
    index: 4,
    format: 'webp',
    timestamp: ts,
  });
  assert.equal(formatted, '20261209_005_my-phototest.webp');
});

test('areWorkspaceSnapshotsEqual compares layer structures accurately without JSON.stringify', () => {
  const aLayer = createDefaultTextLayer({ id: 't1', text: 'Hello' });
  const bLayer = createDefaultTextLayer({ id: 't1', text: 'Hello' });
  const cLayer = createDefaultTextLayer({ id: 't1', text: 'Changed' });

  const snapA = {
    layers: [aLayer],
    selectedLayerId: 't1',
    output: DEFAULT_OUTPUT_SETTINGS,
    activePresetId: 'custom',
  };
  const snapB = {
    layers: [bLayer],
    selectedLayerId: 't1',
    output: DEFAULT_OUTPUT_SETTINGS,
    activePresetId: 'custom',
  };
  const snapC = {
    layers: [cLayer],
    selectedLayerId: 't1',
    output: DEFAULT_OUTPUT_SETTINGS,
    activePresetId: 'custom',
  };

  assert.equal(areWorkspaceSnapshotsEqual(snapA, snapB), true);
  assert.equal(areWorkspaceSnapshotsEqual(snapA, snapC), false);
});
