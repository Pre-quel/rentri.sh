import MarkdownIt from 'markdown-it';
// Temporarily comment out most plugins to isolate bundling issue
import anchor from 'markdown-it-anchor';
import toc from 'markdown-it-toc-done-right';
import admonition from 'markdown-it-admonition';
import checkbox from 'markdown-it-checkbox';
import attrs from 'markdown-it-attrs';
// import imsize from 'markdown-it-imsize';
import taskLists from 'markdown-it-task-lists';
import mtable from 'markdown-it-multimd-table';
import color from 'markdown-it-color';
import { spoiler } from '@mdit/plugin-spoiler';
import underline from 'markdown-it-ins';
// import container from 'markdown-it-container';
// import Prism from 'prismjs';
// Using any for state types since markdown-it doesn't export proper types for these
type StateCore = any;
type StateBlock = any;
type StateInline = any;

// Load Prism languages - temporarily disabled due to bundling issues
// import 'prismjs/components/prism-javascript';
// import 'prismjs/components/prism-typescript';
// import 'prismjs/components/prism-jsx';
// import 'prismjs/components/prism-tsx';
// import 'prismjs/components/prism-css';
// import 'prismjs/components/prism-python';
// import 'prismjs/components/prism-java';
// import 'prismjs/components/prism-sql';
// import 'prismjs/components/prism-bash';
// import 'prismjs/components/prism-json';
// import 'prismjs/components/prism-yaml';
// import 'prismjs/components/prism-markdown';

// Code blocks storage
let codeBlocks: Array<{ id: string; content: string }> = [];

// Custom highlighter that matches the existing code block structure
function prismHighlighter(code: string, lang: string): string {
  const language = lang || 'text';
  // Temporarily disable syntax highlighting due to bundling issues
  // Just escape HTML entities for now
  let highlightedCode = code
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
  
  const unique = `code-content-${Math.random().toString(36).slice(2)}`;
  codeBlocks.push({ id: unique, content: code });
  
  const lines = code.split('\n');
  const lineNumbers = lines.map((_, i) => `<span class="line-number">${i + 1}</span>`).join('');
  
  return `<div class="code-block-wrapper">
    <div class="code-block-header">
      <div class="code-block-dots">
        <span class="dot dot-red"></span>
        <span class="dot dot-yellow"></span>
        <span class="dot dot-green"></span>
      </div>
      <span class="code-block-language">${language}</span>
    </div>
    <div class="code-block-content">
      <div class="line-numbers">${lineNumbers}</div>
      <pre><code class="language-${language}" id="${unique}">${highlightedCode}</code></pre>
    </div>
  </div>`;
}

// Arrow alignment plugin
function arrowAlignPlugin(md: MarkdownIt): void {
  const alignRE = /^(->)\s*(.*?)\s*(<-|->)$/;
  
  md.block.ruler.before('paragraph', 'arrow_align', (state: StateBlock, startLine: number): boolean => {
    const line = state.getLines(startLine, startLine + 1, 0, false).trim();
    const m = alignRE.exec(line);
    if (!m) return false;
    
    const token = state.push('html_block', '', 0);
    const dir = m[3] === '<-' ? 'center' : 'right';
    const content = state.md.utils.escapeHtml(m[2]);
    token.content = `<div style="text-align:${dir};">${content}</div>`;
    token.map = [startLine, state.line];
    state.line = startLine + 1;
    return true;
  });
}

// Float clear plugin
function floatClearPlugin(md: MarkdownIt): void {
  md.block.ruler.before('paragraph', 'float_clear', (state: StateBlock, startLine: number): boolean => {
    const line = state.getLines(startLine, startLine + 1, 0, false).trim();
    if (line === '!;') {
      const token = state.push('html_block', '', 0);
      token.content = '<div style="clear: both;"></div>';
      token.map = [startLine, state.line];
      state.line = startLine + 1;
      return true;
    }
    return false;
  });
}

// Citation plugin
function citationPlugin(md: MarkdownIt): void {
  // Store citation data
  const citations = new Map<string, { url: string; title: string }>();
  
  // Process citation definitions at the bottom of the document
  md.core.ruler.push('citation_definitions', (state: StateCore): void => {
    const tokens = state.tokens;
    for (let i = tokens.length - 1; i >= 0; i--) {
      const token = tokens[i];
      if (token.type === 'inline' && token.content) {
        const citationMatch = token.content.match(/^\[(\d+)\](?::|\s)\s*([^\s]+)(?:\s+"([^"]+)")?$/);
        if (citationMatch) {
          const [, num, url, title] = citationMatch;
          let cleanTitle = title || url;
          cleanTitle = cleanTitle.replace(/\s*\[[^\]]+\]\s*$/, '').trim();
          citations.set(num, { url, title: cleanTitle });
          
          // Remove this token and its parent paragraph
          if (i > 0 && tokens[i - 1].type === 'paragraph_open' && 
              i < tokens.length - 1 && tokens[i + 1].type === 'paragraph_close') {
            tokens.splice(i - 1, 3);
            i -= 2;
          }
        }
      }
    }
  });
  
  // Replace citation markers with interactive elements
  md.inline.ruler.push('citation_markers', (state: StateInline): boolean => {
    const pos = state.pos;
    const max = state.posMax;
    
    if (state.src.charCodeAt(pos) !== 0x5B /* [ */) return false;
    
    // Check for [number] pattern
    const match = state.src.slice(pos).match(/^\[(\d+)\]/);
    if (!match) return false;
    
    const num = match[1];
    const citation = citations.get(num);
    
    if (citation) {
      const token = state.push('html_inline', '', 0);
      token.content = `<span class="citation-tag" data-citation="${md.utils.escapeHtml(num)}" data-url="${md.utils.escapeHtml(citation.url)}" data-title="${md.utils.escapeHtml(citation.title)}">[${md.utils.escapeHtml(num)}]</span>`;
      state.pos = pos + match[0].length;
      return true;
    }
    
    return false;
  });
}

// Percent color shim plugin
function percentColorShim(md: MarkdownIt): void {
  md.inline.ruler.push('percent_color', (state: StateInline): boolean => {
    const pos = state.pos;
    const max = state.posMax;
    
    if (state.src.charCodeAt(pos) !== 0x25 /* % */) return false;
    
    const match = state.src.slice(pos).match(/^%(\w+)%\s*([^%]+)\s*%%/);
    if (!match) return false;
    
    const color = match[1];
    const text = match[2];
    const colorValue = getColorValue(color);
    
    const token = state.push('html_inline', '', 0);
    token.content = `<span style="color: ${colorValue};">${md.utils.escapeHtml(text)}</span>`;
    state.pos = pos + match[0].length;
    return true;
  });
}

// Legacy spoiler syntax plugin (!>text<)
function legacySpoilerPlugin(md: MarkdownIt): void {
  md.inline.ruler.push('legacy_spoiler', (state: StateInline): boolean => {
    const pos = state.pos;
    const max = state.posMax;
    
    if (state.src.charCodeAt(pos) !== 0x21 /* ! */ || pos + 1 >= max) return false;
    if (state.src.charCodeAt(pos + 1) !== 0x3E /* > */) return false;
    
    const match = state.src.slice(pos).match(/^!>([^<]+)</);
    if (!match) return false;
    
    const token = state.push('html_inline', '', 0);
    token.content = `<span class="spoiler">${md.utils.escapeHtml(match[1])}</span>`;
    state.pos = pos + match[0].length;
    return true;
  });
}

// Legacy underline syntax plugin (!~text~!)
function legacyUnderlinePlugin(md: MarkdownIt): void {
  md.inline.ruler.push('legacy_underline', (state: StateInline): boolean => {
    const pos = state.pos;
    const max = state.posMax;
    
    if (state.src.charCodeAt(pos) !== 0x21 /* ! */ || pos + 1 >= max) return false;
    if (state.src.charCodeAt(pos + 1) !== 0x7E /* ~ */) return false;
    
    const match = state.src.slice(pos).match(/^!~([^~]+)~!/);
    if (!match) return false;
    
    const token = state.push('html_inline', '', 0);
    token.content = `<span style="text-decoration: underline;">${md.utils.escapeHtml(match[1])}</span>`;
    state.pos = pos + match[0].length;
    return true;
  });
}

// Highlight plugin for ==text== syntax
function highlightPlugin(md: MarkdownIt): void {
  md.inline.ruler.push('highlight', (state: StateInline): boolean => {
    const pos = state.pos;
    const max = state.posMax;
    
    if (state.src.charCodeAt(pos) !== 0x3D /* = */ || pos + 1 >= max) return false;
    if (state.src.charCodeAt(pos + 1) !== 0x3D /* = */) return false;
    
    const match = state.src.slice(pos).match(/^==([^=]+)==/);
    if (!match) return false;
    
    const token = state.push('html_inline', '', 0);
    token.content = `<mark>${md.utils.escapeHtml(match[1])}</mark>`;
    state.pos = pos + match[0].length;
    return true;
  });
}

// Custom blockquote class
function customBlockquoteClass(md: MarkdownIt): void {
  const defaultRender = md.renderer.rules.blockquote_open || function(tokens, idx, options, env, renderer) {
    return renderer.renderToken(tokens, idx, options);
  };
  
  md.renderer.rules.blockquote_open = function(tokens, idx, options, env, renderer) {
    const token = tokens[idx];
    token.attrSet('class', 'custom-blockquote');
    return defaultRender(tokens, idx, options, env, renderer);
  };
}

// Image resizing plugin for {width:height} syntax
function imageResizingPlugin(md: MarkdownIt): void {
  md.core.ruler.after('inline', 'image_resize', (state: StateCore): void => {
    const tokens = state.tokens;
    
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].type !== 'inline') continue;
      
      const children = tokens[i].children || [];
      
      for (let j = 0; j < children.length; j++) {
        const token = children[j];
        
        if (token.type === 'image') {
          // Look for {width%:height%} pattern after the image
          if (j + 1 < children.length && children[j + 1].type === 'text') {
            const match = children[j + 1].content.match(/^\{(\d+%?):(\d+%?)\}/);
            if (match) {
              const width = match[1];
              const height = match[2];
              
              // Set width attribute
              if (width && width !== '0' && width !== '0%') {
                token.attrSet('width', width.includes('%') ? width : width + 'px');
              }
              
              // Set height attribute if not just a percentage placeholder
              if (height && height !== '0' && height !== '0%' && !height.includes('%')) {
                token.attrSet('height', height + 'px');
              }
              
              // Remove the resize syntax from the text
              children[j + 1].content = children[j + 1].content.substring(match[0].length);
              if (children[j + 1].content === '') {
                children.splice(j + 1, 1);
              }
            }
          }
        }
      }
    }
  });
}

// Comment removal plugin
function commentRemovalPlugin(md: MarkdownIt): void {
  md.core.ruler.push('remove_comments', (state: StateCore): void => {
    const tokens = state.tokens;
    for (let i = tokens.length - 1; i >= 0; i--) {
      const token = tokens[i];
      if (token.type === 'inline' && token.content) {
        // Check if entire line is a comment
        if (token.content.match(/^\[\/\/\]:\s*(?:\(.*\)|#.*)$/)) {
          // Remove this token and its parent paragraph if it exists
          if (i > 0 && tokens[i - 1].type === 'paragraph_open' && 
              i < tokens.length - 1 && tokens[i + 1].type === 'paragraph_close') {
            tokens.splice(i - 1, 3);
            i -= 2;
          }
        }
      }
    }
  });
}

// Helper function for color values
function getColorValue(color: string): string {
  const colors: Record<string, string> = {
    red: '#ff0000', green: '#008000', blue: '#0000ff', yellow: '#ffff00',
    orange: '#ffa500', purple: '#800080', pink: '#ffc0cb', brown: '#a52a2a',
    black: '#000000', white: '#ffffff', gray: '#808080', grey: '#808080',
    violet: '#8b00ff', cyan: '#00ffff', magenta: '#ff00ff', lime: '#00ff00',
    maroon: '#800000', navy: '#000080', olive: '#808000', teal: '#008080',
    silver: '#c0c0c0', aqua: '#00ffff', fuchsia: '#ff00ff'
  };
  return colors[color.toLowerCase()] || color;
}

// Create and configure the markdown-it instance
export function createMarkdownItRenderer(): MarkdownIt {
  const md = new MarkdownIt({
    html: true,
    linkify: true,
    typographer: true,
    highlight: prismHighlighter
  });

  // Configure plugins in the correct order
  md.use(anchor, { 
    permalink: anchor.permalink.headerLink(),
    permalinkBefore: true,
    permalinkSymbol: ''
  })
    .use(toc, { 
      placeholder: '\\[TOC\\]',
      containerClass: 'table-of-contents',
      containerHeaderHtml: '<h3>Table of Contents</h3>',
      listType: 'ol',
      listClass: 'toc-list',
      itemClass: 'toc-item',
      linkClass: 'toc-link'
    })
    .use(admonition, {
      types: ['note', 'warning', 'tip', 'caution', 'important']
    })
    .use(checkbox)
    .use(attrs) // MUST come before imsize
    .use(taskLists, { enabled: true })
    .use(mtable, {
      multiline: true,
      rowspan: true,
      headerless: true
    })
    .use(color)
    .use(spoiler)
    .use(underline);
    // Temporarily disabled plugins due to bundling issues
    // .use(imsize)

  // Add custom plugins
  md.use(arrowAlignPlugin)
    .use(floatClearPlugin)
    .use(citationPlugin)
    .use(percentColorShim)
    .use(legacySpoilerPlugin)
    .use(legacyUnderlinePlugin)
    .use(highlightPlugin)
    .use(customBlockquoteClass)
    .use(imageResizingPlugin)
    .use(commentRemovalPlugin);

  // Override link renderer to add security attributes
  const defaultLinkRender = md.renderer.rules.link_open || function(tokens, idx, options, env, renderer) {
    return renderer.renderToken(tokens, idx, options);
  };
  
  md.renderer.rules.link_open = function(tokens, idx, options, env, renderer) {
    const token = tokens[idx];
    token.attrSet('target', '_blank');
    token.attrSet('rel', 'noopener noreferrer');
    return defaultLinkRender(tokens, idx, options, env, renderer);
  };

  // Override image renderer to support floating
  const defaultImageRender = md.renderer.rules.image || function(tokens, idx, options, env, renderer) {
    return renderer.renderToken(tokens, idx, options);
  };
  
  md.renderer.rules.image = function(tokens, idx, options, env, renderer) {
    const token = tokens[idx];
    const srcIndex = token.attrIndex('src');
    const altIndex = token.attrIndex('alt');
    
    if (srcIndex >= 0 && altIndex >= 0) {
      const src = token.attrs![srcIndex][1];
      const alt = token.attrs![altIndex][1];
      
      // Check for float attributes
      const floatLeft = token.attrGet('id') === 'left';
      const floatRight = token.attrGet('id') === 'right';
      
      let style = 'max-width: 100%; height: auto;';
      
      // Apply width/height from attrs
      const width = token.attrGet('width');
      const height = token.attrGet('height');
      if (width) style += ` width: ${width};`;
      if (height) style += ` height: ${height};`;
      
      // Apply float
      if (floatLeft) style += ' float: left; margin: 10px;';
      if (floatRight) style += ' float: right; margin: 10px;';
      
      return `<img src="${md.utils.escapeHtml(src)}" alt="${md.utils.escapeHtml(alt)}" style="${style}" />`;
    }
    
    return defaultImageRender(tokens, idx, options, env, renderer);
  };

  return md;
}

// Export the render function
export function renderMarkdownIt(content: string): { html: string; codeBlocks: Array<{ id: string; content: string }> } {
  // Reset code blocks array
  codeBlocks = [];
  
  const md = createMarkdownItRenderer();
  const html = md.render(content);
  
  return { html, codeBlocks: [...codeBlocks] };
}