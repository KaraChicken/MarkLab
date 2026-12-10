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
