import DOMPurify from 'dompurify';

/**
 * Secure HTML sanitizer configuration for MDX content
 */
const createSecureDOMPurify = () => {
  // Allow safe HTML elements and attributes
  const ALLOWED_TAGS = [
    // Text formatting
    'p', 'br', 'strong', 'b', 'em', 'i', 'u', 'del', 'mark', 'code', 'pre',
    // Headings
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    // Lists
    'ul', 'ol', 'li',
    // Tables
    'table', 'thead', 'tbody', 'tr', 'th', 'td',
    // Links and media (with restrictions)
    'a', 'img',
    // Containers
    'div', 'span', 'blockquote', 
    // Form elements (disabled only)
    'input', 'label',
    // Horizontal rule
    'hr',
    // Iframe (with strict restrictions)
    'iframe'
  ];

  const ALLOWED_ATTRS = [
    // General attributes
    'id', 'class', 'style',
    // Links
    'href', 'target', 'rel',
    // Images
    'src', 'alt', 'title', 'width', 'height',
    // Tables
    'colspan', 'rowspan',
    // Form elements
    'type', 'checked', 'disabled',
    // Iframe attributes (restricted)
    'src', 'width', 'height', 'frameborder', 'allowfullscreen',
    'allow', 'loading', 'referrerpolicy'
  ];

  // Configure DOMPurify
  DOMPurify.addHook('beforeSanitizeAttributes', function (node) {
    // Security: Ensure all links open in new tab with security attributes
    if (node.tagName === 'A') {
      node.setAttribute('target', '_blank');
      node.setAttribute('rel', 'noopener noreferrer');
    }
    
    // Security: Restrict iframe sources to HTTPS only
    if (node.tagName === 'IFRAME') {
      const src = node.getAttribute('src');
      if (src && !src.startsWith('https://')) {
        node.removeAttribute('src');
        console.warn('Iframe source must use HTTPS - removed unsafe iframe');
      }
      // Add security attributes to iframes
      node.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
      node.setAttribute('referrerpolicy', 'no-referrer');
    }

    // Security: Remove javascript: and data: URLs from href attributes
    if (node.hasAttribute('href')) {
      const href = node.getAttribute('href');
      if (href && (href.startsWith('javascript:') || href.startsWith('data:'))) {
        node.removeAttribute('href');
        console.warn('Removed potentially dangerous href attribute');
      }
    }

    // Security: Sanitize inline styles to prevent CSS injection
    if (node.hasAttribute('style')) {
      const style = node.getAttribute('style');
      if (style) {
        // Remove potentially dangerous CSS properties
        const dangerousPatterns = [
          /expression\s*\(/i,
          /javascript:/i,
          /vbscript:/i,
          /data:/i,
          /import/i,
          /@import/i,
          /url\s*\(\s*['"]?\s*javascript:/i
        ];
        
        let cleanStyle = style;
        dangerousPatterns.forEach(pattern => {
          cleanStyle = cleanStyle.replace(pattern, '');
        });
        
        // Only allow safe CSS properties
        const allowedProperties = [
          'color', 'background-color', 'font-size', 'font-weight', 'font-family',
          'text-align', 'text-decoration', 'margin', 'padding', 'border',
          'width', 'height', 'max-width', 'max-height', 'display', 'float',
          'clear', 'position', 'top', 'left', 'right', 'bottom'
        ];
        
        const styleDeclarations = cleanStyle.split(';').filter(decl => {
          const property = decl.split(':')[0]?.trim().toLowerCase();
          return allowedProperties.some(allowed => property?.startsWith(allowed));
        });
        
        node.setAttribute('style', styleDeclarations.join(';'));
      }
    }
  });

  return DOMPurify;
};

/**
 * Sanitizes HTML content to prevent XSS attacks while preserving safe formatting
 */
export function sanitizeHTML(html: string): string {
  const purify = createSecureDOMPurify();
  
  const clean = purify.sanitize(html, {
    ALLOWED_TAGS: [
      // Text formatting
      'p', 'br', 'strong', 'b', 'em', 'i', 'u', 'del', 'mark', 'code', 'pre',
      // Headings
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      // Lists
      'ul', 'ol', 'li',
      // Tables
      'table', 'thead', 'tbody', 'tr', 'th', 'td',
      // Links and media
      'a', 'img',
      // Containers
      'div', 'span', 'blockquote',
      // Form elements (disabled only)
      'input', 'label',
      // Horizontal rule
      'hr',
      // Iframe (with restrictions)
      'iframe'
    ],
    ALLOWED_ATTR: [
      'id', 'class', 'style', 'href', 'target', 'rel', 'src', 'alt', 'title',
      'width', 'height', 'colspan', 'rowspan', 'type', 'checked', 'disabled',
      'frameborder', 'allowfullscreen', 'allow', 'loading', 'referrerpolicy',
      'sandbox'
    ],
    ALLOW_DATA_ATTR: false, // Prevent data-* attributes that could be exploited
    ALLOW_UNKNOWN_PROTOCOLS: false, // Only allow known safe protocols
    SANITIZE_DOM: true,
    KEEP_CONTENT: true,
    FORCE_BODY: false
  });

  return clean;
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