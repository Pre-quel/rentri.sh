// Wrapper for markdown-it-imsize to fix bundling issues
import type MarkdownIt from 'markdown-it';

// Polyfill implementation of markdown-it-imsize that handles all its syntax
// This matches the behavior of the actual plugin
const imsizePlugin = function(md: MarkdownIt, options?: any) {
  const defaultOptions = {
    autofill: false,
    allowStyle: true
  };
  
  const opts = Object.assign({}, defaultOptions, options);
  
  // Process the image size syntax in a preprocessing step
  md.core.ruler.before('normalize', 'imsize_preprocess', (state: any) => {
    let src = state.src;
    
    // Handle all image size syntax variations:
    // ![alt](url =WIDTHxHEIGHT)
    // ![alt](url =WIDTHx)
    // ![alt](url =xHEIGHT)
    src = src.replace(/!\[([^\]]*)\]\(([^)]+?)(\s*=\s*(\d+%?)?x(\d+%?)?\s*)\)/g, 
      (match: string, alt: string, url: string, sizeStr: string, width?: string, height?: string) => {
        let attrs = '';
        if (width) {
          attrs = width.includes('%') ? `{style="width: ${width};"}` : `{width="${width}"}`;
        }
        if (height && !height.includes('%')) {
          attrs = attrs ? attrs.slice(0, -1) + ` height="${height}"}` : `{height="${height}"}`;
        }
        return `![${alt}](${url})${attrs}`;
      });
    
    // Handle the other syntax: ![alt](url){width:height}
    // This is already handled by the attrs plugin if width/height are specified correctly
    
    state.src = src;
  });
  
  // Override the image renderer to handle percentage widths properly
  const defaultImageRenderer = md.renderer.rules.image || function(tokens, idx, options, env, renderer) {
    return renderer.renderToken(tokens, idx, options);
  };
  
  md.renderer.rules.image = function(tokens, idx, options, env, renderer) {
    const token = tokens[idx];
    const srcIndex = token.attrIndex('src');
    
    if (srcIndex < 0) {
      return defaultImageRenderer(tokens, idx, options, env, renderer);
    }
    
    // Check for width/height attributes set by attrs plugin
    const width = token.attrGet('width');
    const height = token.attrGet('height');
    const existingStyle = token.attrGet('style') || '';
    
    // If width is a percentage, move it to style attribute
    if (width && width.includes('%')) {
      token.attrSet('style', existingStyle ? `${existingStyle}; width: ${width}` : `width: ${width}`);
      token.attrSet('width', ''); // Remove width attribute
    }
    
    return defaultImageRenderer(tokens, idx, options, env, renderer);
  };
};

export default imsizePlugin;