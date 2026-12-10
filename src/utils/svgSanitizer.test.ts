import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeSvgContent, svgTextToSafeDataUrl } from './svgSanitizer';

test('sanitizeSvgContent preserves clean vector graphics and removes scripts, foreignObject, and event handlers', () => {
  const maliciousSvg = `<!DOCTYPE svg [<!ENTITY xxe "bad">]>
<svg xmlns="http://www.w3.org/2000/svg" width="120" height="60" onload="alert(1)">
  <script>alert('xss')</script>
  <foreignObject width="100" height="50"><body><iframe src="https://evil.test"></iframe></body></foreignObject>
  <a xlink:href="javascript:alert(1)"><rect x="4" y="4" width="112" height="52" fill="#ef7e1c" onclick="evil()" /></a>
  <text x="20" y="34" fill="#fff">ClearMark</text>
</svg>`;

  const result = sanitizeSvgContent(maliciousSvg);
  assert.ok(result.removedCount >= 4);
  assert.equal(/<script/i.test(result.safeSvg), false);
  assert.equal(/<foreignObject/i.test(result.safeSvg), false);
  assert.equal(/onload=/i.test(result.safeSvg), false);
  assert.equal(/onclick=/i.test(result.safeSvg), false);
  assert.equal(/javascript:/i.test(result.safeSvg), false);
  assert.equal(/<!DOCTYPE/i.test(result.safeSvg), false);
  assert.equal(/ClearMark/.test(result.safeSvg), true);
  assert.equal(/#ef7e1c/i.test(result.safeSvg), true);
});

test('sanitizeSvgContent rejects invalid non-SVG text', () => {
  assert.throws(() => sanitizeSvgContent('<html><body>Not SVG</body></html>'));
  assert.throws(() => sanitizeSvgContent('   '));
});

test('svgTextToSafeDataUrl generates encoded UTF-8 SVG data URL', () => {
  const res = svgTextToSafeDataUrl(
    '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><circle cx="20" cy="20" r="16" fill="#ef7e1c"/></svg>'
  );
  assert.equal(res.removedCount, 0);
  assert.ok(res.dataUrl.startsWith('data:image/svg+xml;charset=utf-8,'));
  assert.equal(decodeURIComponent(res.dataUrl.split(',')[1]).includes('#ef7e1c'), true);
});
