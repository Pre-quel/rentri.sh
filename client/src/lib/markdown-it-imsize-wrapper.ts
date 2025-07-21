// Wrapper for markdown-it-imsize to fix bundling issues
import type MarkdownIt from 'markdown-it';

// Polyfill implementation of markdown-it-imsize that handles all its syntax
// This matches the behavior of the actual plugin
const imsizePlugin = function(md: MarkdownIt, options?: any) {
  const defaultImageRenderer = md.renderer.rules.

  md.renderer.rules.image = function(tokens, idx, options, env, renderer) {
    const token = tokens[idx];
    const srcIndex = token.attrIndex('src');
    const altIndex = token.attrIndex('alt');

    if (srcIndex < 0) return '';

    let src = token.attrs[srcIndex][1];
    let alt = altIndex >= 0 ? token.attrs[altIndex][1] : '';
    let title = token.attrGet('title');

    // Check for size syntax in src: image.jpg =100x200
    const sizeMatch = src.match(/^(.+?)\s*=\s*(\d*%?|\d*px)?x?(\d*%?|\d*px)?$/);
    if (sizeMatch) {
      src = sizeMatch[1].trim();
      const width = sizeMatch[2] || '';
      const height = sizeMatch[3] || '';

      // Update src
      token.attrs[srcIndex][1] = src;

      // Build style
      let style = 'max-width: 100%; height: auto;';
      if (width) {
        style += ` width: ${width.includes('%') || width.includes('px') ? width : width + 'px'};`;
      }
      if (height) {
        style += ` height: ${height.includes('%') || height.includes('px') ? height : height + 'px'};`;
      }

      // Check for float in alt text
      const floatMatch = alt.match(/^(.*)#(left|right)$/);
      if (floatMatch) {
        alt = floatMatch[1].trim();
        const float = floatMatch[2];
        style += ` float: ${float}; margin: 10px;`;
        if (altIndex >= 0) {
          token.attrs[altIndex][1] = alt;
        }
      }

      token.attrSet('style', style);
    } else {
      // Just check for float syntax without size
      const floatMatch = alt.match(/^(.*)#(left|right)$/);
      if (floatMatch) {
        alt = floatMatch[1].trim();
        const float = floatMatch[2];
        if (altIndex >= 0) {
          token.attrs[altIndex][1] = alt;
        }
        token.attrSet('style', `max-width: 100%; height: auto; float: ${float}; margin: 10px;`);
      }
    }

    // Use default renderer
    return defaultImageRenderer(tokens, idx, options, env, renderer);
  };
};

export default imsizePlugin;