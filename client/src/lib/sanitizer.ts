import DOMPurify from 'dompurify';

/**
 * Simple and safe HTML sanitizer configuration for MDX content
 */
const createSecureDOMPurify = () => {
  return DOMPurify;
};

/**
 * Sanitizes HTML content to prevent XSS attacks while preserving safe formatting
 */
export function sanitizeHTML(html: string): string {
  const purify = createSecureDOMPurify();
  
  // Use DOMPurify with a more conservative but reliable configuration
  const clean = purify.sanitize(html, {
    ALLOWED_TAGS: [
      'p', 'br', 'strong', 'b', 'em', 'i', 'u', 'del', 'mark', 'code', 'pre',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'ul', 'ol', 'li',
      'table', 'thead', 'tbody', 'tr', 'th', 'td',
      'a', 'img',
      'div', 'span', 'blockquote',
      'input', 'label',
      'hr', 'iframe'
    ],
    ALLOWED_ATTR: [
      'id', 'class', 'style', 'href', 'target', 'rel', 'src', 'alt', 'title',
      'width', 'height', 'colspan', 'rowspan', 'type', 'checked', 'disabled',
      'frameborder', 'allowfullscreen', 'sandbox',
      // Allow specific data attributes for citations
      'data-citation', 'data-url', 'data-title'
    ],
    ALLOW_DATA_ATTR: false,
    ALLOW_UNKNOWN_PROTOCOLS: false,
    SANITIZE_DOM: true,
    KEEP_CONTENT: true
  });

  // Post-process to ensure links open in new tab and are secure
  return clean.replace(/<a\s+([^>]*href[^>]*)>/gi, (match, attrs) => {
    if (!attrs.includes('target=')) {
      attrs += ' target="_blank"';
    }
    if (!attrs.includes('rel=')) {
      attrs += ' rel="noopener noreferrer"';
    }
    return `<a ${attrs}>`;
  });
}

/**
 * Sanitizes text content for safe display (escapes HTML entities)
 */
export function sanitizeText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

/**
 * Creates a safe iframe with security restrictions for embedding content
 */
export function createSecureIframe(src: string, width?: string, height?: string): string {
  // Only allow HTTPS URLs
  if (!src.startsWith('https://')) {
    console.warn('Iframe source must use HTTPS');
    return '<div class="error">Iframe source must use HTTPS</div>';
  }

  // Basic URL validation
  try {
    new URL(src);
  } catch {
    console.warn('Invalid iframe URL');
    return '<div class="error">Invalid iframe URL</div>';
  }

  const iframeSrc = sanitizeText(src);
  const iframeWidth = width ? sanitizeText(width) : '100%';
  const iframeHeight = height ? sanitizeText(height) : '400px';

  return `<iframe 
    src="${iframeSrc}" 
    width="${iframeWidth}" 
    height="${iframeHeight}"
    frameborder="0"
    sandbox="allow-scripts allow-same-origin allow-presentation"
    referrerpolicy="no-referrer"
    loading="lazy"
    style="max-width: 100%; border: 1px solid #ccc;">
  </iframe>`;
}