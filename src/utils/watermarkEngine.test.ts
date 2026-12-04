import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_WATERMARK_CONFIG,
  clampOpacity,
  clampFontSize,
  clampAngle,
  clampSpacing,
  validateWatermarkConfig,
  getMimeType,
  supportsTransparency,
  resolveCanvasDimensions,
  computeTiledPositions,
  buildExportFilename,
  hexToRgba,
} from './watermarkEngine';

test('default export format is png and defaults are valid', () => {
  assert.equal(DEFAULT_WATERMARK_CONFIG.format, 'png');
  assert.equal(validateWatermarkConfig(DEFAULT_WATERMARK_CONFIG).valid, true);
});

test('clampOpacity constrains values between 0.05 and 1', () => {
  assert.equal(clampOpacity(0), 0.05);
  assert.equal(clampOpacity(-0.5), 0.05);
  assert.equal(clampOpacity(1.5), 1);
  assert.equal(clampOpacity(0.456), 0.46);
  assert.equal(clampOpacity(Number.NaN), DEFAULT_WATERMARK_CONFIG.opacity);
});

test('clampFontSize constrains values between 12 and 200', () => {
  assert.equal(clampFontSize(4), 12);
  assert.equal(clampFontSize(320), 200);
  assert.equal(clampFontSize(53.6), 54);
  assert.equal(clampFontSize(Number.POSITIVE_INFINITY), DEFAULT_WATERMARK_CONFIG.fontSize);
});

test('clampAngle and clampSpacing keep values in valid ranges', () => {
  assert.equal(clampAngle(-120), -90);
  assert.equal(clampAngle(145), 90);
  assert.equal(clampSpacing(10), 32);
  assert.equal(clampSpacing(500), 320);
});

test('validateWatermarkConfig rejects empty or whitespace-only text', () => {
  assert.equal(validateWatermarkConfig({ text: '' }).valid, false);
  assert.equal(validateWatermarkConfig({ text: '   \n  ' }).valid, false);
  assert.equal(validateWatermarkConfig({ text: 'Sample' }).valid, true);
});

test('getMimeType and supportsTransparency match export formats', () => {
  assert.equal(getMimeType('png'), 'image/png');
  assert.equal(getMimeType('webp'), 'image/webp');
  assert.equal(getMimeType('jpg'), 'image/jpeg');
  assert.equal(supportsTransparency('png'), true);
  assert.equal(supportsTransparency('webp'), true);
  assert.equal(supportsTransparency('jpg'), false);
});

test('resolveCanvasDimensions calculates rotated tight-crop bounds for auto single mode', () => {
  const unrotated = resolveCanvasDimensions('auto', { width: 300, height: 60 }, 0, 'single');
  const rotated = resolveCanvasDimensions('auto', { width: 300, height: 60 }, -45, 'single');
  assert.ok(rotated.height > unrotated.height);
  assert.equal(resolveCanvasDimensions('square', { width: 300, height: 60 }, 0, 'single').width, 1024);
  assert.equal(resolveCanvasDimensions('auto', { width: 300, height: 60 }, 0, 'tiled').width, 1024);
});

test('computeTiledPositions generates brick-staggered points across diagonal', () => {
  const points = computeTiledPositions(800, 600, 200, 48, 100);
  assert.ok(points.length > 9);
  const uniqueRows = new Set(points.map((p) => p.y));
  assert.ok(uniqueRows.size >= 3);
});

test('buildExportFilename sanitizes unsafe characters and appends correct extension', () => {
  assert.equal(buildExportFilename('© Studio: Test/2026', 'png'), '©-Studio-Test2026.png');
  assert.equal(buildExportFilename('   ', 'webp'), 'watermark.webp');
  assert.equal(buildExportFilename('///:::', 'webp'), 'watermark-asset.webp');
  assert.equal(buildExportFilename('第一行\n第二行', 'jpg'), '第一行.jpg');
});

test('hexToRgba converts hex colors with clamped opacity', () => {
  assert.equal(hexToRgba('#2563EB', 0.5), 'rgba(37, 99, 235, 0.5)');
  assert.equal(hexToRgba('invalid', 0.8), 'rgba(15, 23, 42, 0.8)');
});
