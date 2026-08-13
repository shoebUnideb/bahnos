const ALLOWED = new Set([
  'b', 'strong', 'i', 'em', 'u', 'ul', 'ol', 'li',
  'a', 'br', 'p', 'div', 'span', 'img',
]);

const SAFE_STYLE_RE = /expression|javascript|vbscript|data:/i;

function sanitizeStyleValue(val: string): string | null {
  return SAFE_STYLE_RE.test(val) ? null : val;
}

function sanitizeNode(node: Node): void {
  const children = [...node.childNodes];
  for (const child of children) {
    if (child.nodeType === Node.ELEMENT_NODE) {
      const el = child as Element;
      const tag = el.tagName.toLowerCase();

      if (!ALLOWED.has(tag)) {
        while (el.firstChild) node.insertBefore(el.firstChild, el);
        node.removeChild(el);
        continue;
      }

      // Per-tag allowed attributes
      let allowedAttrs: string[];
      if (tag === 'a') {
        allowedAttrs = ['href', 'target', 'rel'];
      } else if (tag === 'img') {
        allowedAttrs = ['src', 'alt', 'style', 'width', 'height'];
      } else {
        allowedAttrs = ['style'];
      }

      for (const attr of [...el.attributes]) {
        if (!allowedAttrs.includes(attr.name)) {
          el.removeAttribute(attr.name);
        } else if (attr.name === 'style') {
          const safe = sanitizeStyleValue(attr.value);
          if (!safe) el.removeAttribute('style');
        }
      }

      if (tag === 'a') {
        const href = el.getAttribute('href') ?? '';
        if (/^javascript:/i.test(href)) el.removeAttribute('href');
        el.setAttribute('target', '_blank');
        el.setAttribute('rel', 'noopener noreferrer');
      }

      if (tag === 'img') {
        const src = el.getAttribute('src') ?? '';
        if (/^javascript:/i.test(src) || /^data:(?!image)/i.test(src)) {
          el.removeAttribute('src');
        }
      }

      sanitizeNode(el);
    }
  }
}

export function sanitizeHtml(html: string): string {
  if (!html || !html.trim()) return '';
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  sanitizeNode(doc.body);
  return doc.body.innerHTML;
}
