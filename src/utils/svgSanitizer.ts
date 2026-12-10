export interface SvgSanitizeResult {
  safeSvg: string;
  removedCount: number;
  warnings: string[];
}

const DANGEROUS_ELEMENTS = [
  'script',
  'foreignObject',
  'iframe',
  'object',
  'embed',
  'applet',
  'frame',
  'frameset',
  'meta',
  'link',
  'base',
];

const DANGEROUS_ATTR_RE =
  /\s+(on[a-z]+)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;

const UNSAFE_URI_ATTR_RE =
  /\s+((?:xlink:)?href|src|formaction|action|data)\s*=\s*(?:"\s*(?:javascript|vbscript|data:text\/html)[^"]*"|'\s*(?:javascript|vbscript|data:text\/html)[^']*')/gi;

const UNSAFE_CSS_URL_RE = /url\(\s*['"]?\s*(?:javascript|vbscript|data:text\/html)[^)]*\)/gi;

export function sanitizeSvgContent(rawSvg: string): SvgSanitizeResult {
  const trimmed = rawSvg.trim();
  if (!trimmed || !/<svg[\s>]/i.test(trimmed)) {
    throw new Error('無效的 SVG 檔案：缺少 <svg> 根元素');
  }

  let working = trimmed;
  let removedCount = 0;
  const warnings: string[] = [];

  // Strip XML/DOCTYPE entity declarations (blocks XXE / Billion Laughs payloads)
  working = working.replace(/<!DOCTYPE[\s\S]*?>/gi, () => {
    removedCount += 1;
    warnings.push('已移除 DOCTYPE 宣告');
    return '';
  });
  working = working.replace(/<!ENTITY[\s\S]*?>/gi, () => {
    removedCount += 1;
    warnings.push('已移除 ENTITY 宣告');
    return '';
  });

  // In browser contexts, verify XML parses cleanly before/after sanitization
  if (typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(working, 'image/svg+xml');
    const parseError = doc.querySelector('parsererror');
    if (parseError) {
      throw new Error('SVG 語法錯誤，無法安全解析此檔案');
    }
    const root = doc.documentElement;
    if (!root || root.tagName.toLowerCase() !== 'svg') {
      throw new Error('SVG 檔案結構不完整');
    }

    for (const tag of DANGEROUS_ELEMENTS) {
      const nodes = Array.from(doc.getElementsByTagName(tag));
      for (const node of nodes) {
        node.parentNode?.removeChild(node);
        removedCount += 1;
      }
      if (nodes.length > 0) {
        warnings.push(`已移除不安全的 <${tag}> 元素`);
      }
    }

    // Walk all elements to strip inline event handlers and dangerous URIs
    const allElements = [root, ...Array.from(root.getElementsByTagName('*'))];
    for (const el of allElements) {
      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        const val = attr.value.trim();

        if (name.startsWith('on')) {
          el.removeAttribute(attr.name);
          removedCount += 1;
          continue;
        }

        if (
          (name === 'href' || name === 'xlink:href' || name === 'src') &&
          /^(?:javascript:|vbscript:|data:text\/html)/i.test(val)
        ) {
          el.removeAttribute(attr.name);
          removedCount += 1;
          warnings.push('已移除不安全的連結屬性');
          continue;
        }

        if (name === 'style' && UNSAFE_CSS_URL_RE.test(val)) {
          el.setAttribute(attr.name, val.replace(UNSAFE_CSS_URL_RE, 'none'));
          removedCount += 1;
          warnings.push('已清理樣式中的不安全 URL');
        }
      }

      if (el.tagName.toLowerCase() === 'style' && el.textContent) {
        if (UNSAFE_CSS_URL_RE.test(el.textContent) || /@import/i.test(el.textContent)) {
          el.textContent = el.textContent
            .replace(UNSAFE_CSS_URL_RE, 'none')
            .replace(/@import[^;]+;/gi, '');
          removedCount += 1;
          warnings.push('已清理內嵌樣式風險規則');
        }
      }
    }

    const serializer = new XMLSerializer();
    working = serializer.serializeToString(root);
  } else {
    // Pure runtime fallback (e.g. Node unit tests)
    for (const tag of DANGEROUS_ELEMENTS) {
      const pairRe = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}>`, 'gi');
      const selfCloseRe = new RegExp(`<${tag}\\b[^>]*\\/?>`, 'gi');
      working = working.replace(pairRe, () => {
        removedCount += 1;
        return '';
      });
      working = working.replace(selfCloseRe, () => {
        removedCount += 1;
        return '';
      });
    }

    working = working.replace(DANGEROUS_ATTR_RE, () => {
      removedCount += 1;
      return '';
    });

    working = working.replace(UNSAFE_URI_ATTR_RE, () => {
      removedCount += 1;
      return '';
    });

    working = working.replace(UNSAFE_CSS_URL_RE, () => {
      removedCount += 1;
      return 'none';
    });
  }

  return {
    safeSvg: working,
    removedCount,
    warnings: Array.from(new Set(warnings)),
  };
}

export function svgTextToSafeDataUrl(svgText: string): {
  dataUrl: string;
  removedCount: number;
  warnings: string[];
} {
  const { safeSvg, removedCount, warnings } = sanitizeSvgContent(svgText);
  const encoded = encodeURIComponent(safeSvg);
  return {
    dataUrl: `data:image/svg+xml;charset=utf-8,${encoded}`,
    removedCount,
    warnings,
  };
}
