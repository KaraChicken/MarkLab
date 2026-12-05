import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_WATERMARK_CONFIG,
  clampOpacity,
  clampFontSize,
  clampAngle,
  clampSpacing,
  clampMargin,
  clampLetterSpacing,
  clampStrokeWidth,
  validateWatermarkConfig,
  getMimeType,
  supportsTransparency,
  resolveCanvasDimensions,
  computeAnchorCenter,
  computeOverlayScaleFactor,
  computeTiledPositions,
  buildExportFilename,
  buildCompositeFilename,
  hexToRgba,
  resolveBackdropTextColor,
  resolveWatermarkFont,
} from './watermarkEngine';

test('default export format is png and defaults are valid', () => {
  assert.equal(DEFAULT_WATERMARK_CONFIG.format, 'png');
  assert.equal(DEFAULT_WATERMARK_CONFIG.position, 'center');
  assert.equal(DEFAULT_WATERMARK_CONFIG.fontStyle, 'default');
  assert.equal(validateWatermarkConfig(DEFAULT_WATERMARK_CONFIG).valid, true);
});

test('resolveWatermarkFont returns expected family and weight for all font presets', () => {
  const def = resolveWatermarkFont({ fontStyle: 'default', fontWeight: '500' }, 48);
  assert.match(def.fontString, /^500 48px/);

  const bold = resolveWatermarkFont({ fontStyle: 'bold', fontWeight: '500' }, 48);
  assert.equal(bold.fontWeight, '800');
  assert.match(bold.fontString, /^800 48px/);

  const handwriting = resolveWatermarkFont({ fontStyle: 'handwriting', fontWeight: '500' }, 64);
  assert.match(handwriting.fontFamily, /Caveat/);
  assert.match(handwriting.fontFamily, /Klee One/);

  const serif = resolveWatermarkFont({ fontStyle: 'serif', fontWeight: '500' }, 36);
  assert.match(serif.fontFamily, /Noto Serif TC/);
});

test('clamp helpers constrain opacity, fontSize, angle, spacing, margin, letterSpacing, and strokeWidth', () => {
  assert.equal(clampOpacity(0), 0.05);
  assert.equal(clampOpacity(1.5), 1);
  assert.equal(clampOpacity(Number.NaN), DEFAULT_WATERMARK_CONFIG.opacity);

  assert.equal(clampFontSize(4), 12);
  assert.equal(clampFontSize(320), 200);
  assert.equal(clampFontSize(53.6), 54);

  assert.equal(clampAngle(-120), -90);
  assert.equal(clampAngle(145), 90);
  assert.equal(clampSpacing(10), 32);
  assert.equal(clampSpacing(500), 320);

  assert.equal(clampMargin(-10), 0);
  assert.equal(clampMargin(300), 200);
  assert.equal(clampLetterSpacing(-5), -2);
  assert.equal(clampLetterSpacing(40), 24);
  assert.equal(clampStrokeWidth(-1), 0);
  assert.equal(clampStrokeWidth(12), 8);
  assert.equal(clampStrokeWidth(2.4), 2.5);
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

test('computeAnchorCenter positions 9-grid anchors accurately within margins', () => {
  const center = computeAnchorCenter(1000, 800, 200, 100, 'center', 40);
  assert.deepEqual(center, { x: 500, y: 400 });

  const topLeft = computeAnchorCenter(1000, 800, 200, 100, 'top-left', 40);
  assert.deepEqual(topLeft, { x: 140, y: 90 });

  const bottomRight = computeAnchorCenter(1000, 800, 200, 100, 'bottom-right', 40);
  assert.deepEqual(bottomRight, { x: 860, y: 710 });

  const clampedMargin = computeAnchorCenter(300, 200, 260, 180, 'top-left', 100);
  assert.deepEqual(clampedMargin, { x: 150, y: 100 });
});

test('computeOverlayScaleFactor scales watermark proportionally to image size', () => {
  assert.equal(computeOverlayScaleFactor(1024, 768), 1);
  assert.equal(computeOverlayScaleFactor(2048, 1024), 2);
  assert.equal(computeOverlayScaleFactor(256, 256), 0.25);
  assert.equal(computeOverlayScaleFactor(6000, 4000), 4);
});

test('computeTiledPositions generates brick-staggered points across diagonal', () => {
  const points = computeTiledPositions(800, 600, 200, 48, 100);
  assert.ok(points.length > 9);
  const uniqueRows = new Set(points.map((p) => p.y));
  assert.ok(uniqueRows.size >= 3);
});

test('buildExportFilename and buildCompositeFilename sanitize unsafe characters', () => {
  assert.equal(buildExportFilename('© Studio: Test/2026', 'png'), '©-Studio-Test2026.png');
  assert.equal(buildExportFilename('   ', 'webp'), 'watermark.webp');
  assert.equal(buildExportFilename('///:::', 'webp'), 'watermark-asset.webp');
  assert.equal(buildExportFilename('第一行\n第二行', 'jpg'), '第一行.jpg');

  assert.equal(buildCompositeFilename('vacation photo.jpg', 'png'), 'vacation-photo-watermarked.png');
  assert.equal(buildCompositeFilename('IMG_001.HEIC', 'jpg'), 'IMG_001-watermarked.jpg');
});

test('hexToRgba converts hex colors with clamped opacity', () => {
  assert.equal(hexToRgba('#2563EB', 0.5), 'rgba(37, 99, 235, 0.5)');
  assert.equal(hexToRgba('invalid', 0.8), 'rgba(15, 23, 42, 0.8)');
});

test('resolveBackdropTextColor defaults to white on dark backdrop unless custom color is set', () => {
  assert.equal(resolveBackdropTextColor('dark', '#0F172A', false), '#FFFFFF');
  assert.equal(resolveBackdropTextColor('light', '#FFFFFF', false), '#0F172A');
  assert.equal(resolveBackdropTextColor('checkerboard', '#FFFFFF', false), '#0F172A');
  assert.equal(resolveBackdropTextColor('photo', '#FFFFFF', false), '#FFFFFF');
  assert.equal(resolveBackdropTextColor('dark', '#2563EB', false), '#2563EB');
  assert.equal(resolveBackdropTextColor('dark', '#0F172A', true), '#0F172A');
  assert.equal(resolveBackdropTextColor('light', '#FFFFFF', true), '#FFFFFF');
});
