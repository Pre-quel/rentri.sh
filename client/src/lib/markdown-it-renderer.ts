import MarkdownIt from 'markdown-it';
import type { PluginSimple } from 'markdown-it';
import markdownItPrism from 'markdown-it-prism';

// Type definitions for markdown-it internal types
type StateCore = any;
type StateInline = any;
type StateBlock = any;
type Token = any;
import 'prismjs/themes/prism-tomorrow.css';
// Import core Prism first
import 'prismjs';
// Import dependencies first
import 'prismjs/components/prism-clike';
import 'prismjs/components/prism-markup';
import 'prismjs/components/prism-markup-templating';
// Import common languages
import 'prismjs/components/prism-javascript';
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-jsx';
import 'prismjs/components/prism-tsx';
import 'prismjs/components/prism-css';
import 'prismjs/components/prism-json';
import 'prismjs/components/prism-python';
import 'prismjs/components/prism-java';
import 'prismjs/components/prism-c';
import 'prismjs/components/prism-cpp';
import 'prismjs/components/prism-csharp';
import 'prismjs/components/prism-php';
import 'prismjs/components/prism-ruby';
import 'prismjs/components/prism-go';
import 'prismjs/components/prism-rust';
import 'prismjs/components/prism-sql';
import 'prismjs/components/prism-bash';
import 'prismjs/components/prism-yaml';
import 'prismjs/components/prism-markdown';

// Initialize markdown-it
const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
  breaks: true
});

// Custom plugin for image sizing (replacement for markdown-it-imsize)
const imageSizePlugin: PluginSimple = (md: MarkdownIt) => {
  // Override the image inline rule to handle {width:height} syntax
  md.inline.ruler.before('image', 'image_with_size', function(state: StateInline, silent: boolean) {
    const oldPos = state.pos;
    const max = state.posMax;

    // Check for ![
    if (state.src.charCodeAt(state.pos) !== 0x21 /* ! */) return false;
    if (state.src.charCodeAt(state.pos + 1) !== 0x5B /* [ */) return false;

    const labelStart = state.pos + 2;
    const labelEnd = state.md.helpers.parseLinkLabel(state, state.pos + 1, false);

    // parser failed to find ']', so it's not a valid link
    if (labelEnd < 0) return false;

    let pos = labelEnd + 1;
    if (pos < max && state.src.charCodeAt(pos) === 0x28 /* ( */) {
      //
      // Inline link
      //

      // [link](  <href>  "title"  )
      //        ^^ skipping these spaces
      pos++;
      for (; pos < max; pos++) {
        const code = state.src.charCodeAt(pos);
        if (!md.utils.isSpace(code) && code !== 0x0A) break;
      }
      if (pos >= max) return false;

      // [link](  <href>  "title"  )
      //          ^^^^^^ parsing link destination
      const start = pos;
      const res = state.md.helpers.parseLinkDestination(state.src, pos, state.posMax);
      if (res.ok) {
        let href = state.md.normalizeLink(res.str);
        if (state.md.validateLink(href)) {
          pos = res.pos;

          // [link](  <href>  "title"  )
          //                ^^ skipping these spaces
          for (; pos < max; pos++) {
            const code = state.src.charCodeAt(pos);
            if (!md.utils.isSpace(code) && code !== 0x0A) break;
          }

          // [link](  <href>  "title"  )
          //                  ^^^^^^^ parsing link title
          let title = '';
          if (pos < max && state.src.charCodeAt(pos) === 0x22 /* " */) {
            const titleRes = state.md.helpers.parseLinkTitle(state.src, pos, state.posMax);
            if (titleRes.ok) {
              title = titleRes.str;
              pos = titleRes.pos;

              // [link](  <href>  "title"  )
              //                         ^^ skipping these spaces
              for (; pos < max; pos++) {
                const code = state.src.charCodeAt(pos);
                if (!md.utils.isSpace(code) && code !== 0x0A) break;
              }
            }
          }

          if (pos >= max || state.src.charCodeAt(pos) !== 0x29 /* ) */) {
            // parsing a valid link failed, restore old pos
            state.pos = oldPos;
            return false;
          }
          pos++;

          // NOW CHECK FOR OUR CUSTOM {width:height} SYNTAX AFTER THE )
          let width = '';
          let height = '';
          let hasSize = false;

          if (pos < max && state.src.charCodeAt(pos) === 0x7B /* { */) {
            const sizeMatch = state.src.slice(pos).match(/^\{([^:}]*):?([^}]*)\}/);
            if (sizeMatch) {
              width = sizeMatch[1] ? sizeMatch[1].trim() : '';
              height = sizeMatch[2] ? sizeMatch[2].trim() : '';
              hasSize = true;
              pos += sizeMatch[0].length;
            }
          }

          // Check for #left or #right float syntax after size (or after ) if no size)
          let float = '';
          if (pos < max && state.src.charCodeAt(pos) === 0x23 /* # */) {
            const floatMatch = state.src.slice(pos).match(/^#(left|right)/);
            if (floatMatch) {
              float = floatMatch[1];
              pos += floatMatch[0].length;
            }
          }

          if (!silent) {
            const label = state.src.slice(labelStart, labelEnd);
            const token = state.push('image', 'img', 0);
            token.attrs = [['src', href], ['alt', label]];
            if (title) {
              token.attrPush(['title', title]);
            }

            // Build style attribute
            let style = 'max-width: 100%; height: auto;';

            if (width || height) {
              if (width) {
                const widthValue = width.includes('%') || width.includes('px') || width.includes('em') || width.includes('rem') 
                  ? width 
                  : width + 'px';
                style += ` width: ${widthValue};`;
              }

              if (height) {
                const heightValue = height.includes('%') || height.includes('px') || height.includes('em') || height.includes('rem')
                  ? height
                  : height + 'px';
                style += ` height: ${heightValue};`;
              }
            }

            if (float) {
              style += ` float: ${float}; margin: 10px;`;
            }

            token.attrPush(['style', style]);
            token.children = [];
          }

          state.pos = pos;
          state.posMax = max;
          return true;
        }
      }
    }

    // Could not parse as our custom image, let the default image rule handle it
    return false;
  });

  // Disable the default image rule since we're handling it
  md.inline.ruler.disable('image');

  // Re-enable it after our rule so it can handle cases we don't
  md.inline.ruler.enable('image');
}

// Apply the custom image size plugin
md.use(imageSizePlugin);

// Apply syntax highlighting plugin
md.use(markdownItPrism);

// Custom renderer for headings with IDs
md.renderer.rules.heading_open = function(tokens, idx, options, env, renderer) {
  const token = tokens[idx];
  const nextToken = tokens[idx + 1];
  const content = nextToken ? nextToken.content : '';

  // Create ID from plain text (no formatting)
  const plainText = content.replace(/~~/g, '').replace(/\*\*/g, '').replace(/\*/g, '').replace(/_/g, '');
  const id = plainText.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-');

  // Add id attribute
  token.attrSet('id', id);

  // Store heading info in env for TOC generation
  if (!env.headings) {
    env.headings = [];
  }
  const level = parseInt(token.tag.substr(1));

  // Process the inline content to get HTML with formatting preserved
  let formattedText = content;
  if (nextToken && nextToken.children) {
    // Render the inline tokens to get formatted HTML
    formattedText = md.renderer.renderInline(nextToken.children, options, env);
  }

  env.headings.push({ 
    level, 
    text: content,           // Plain text for ID generation
    formattedText: formattedText,  // HTML with formatting
    id 
  });

  return renderer.renderToken(tokens, idx, options);
};

// Plugin for admonitions
const admonitionPlugin: PluginSimple = (md: MarkdownIt) => {
  const admonitionRegex = /^!!!\s*(\w+)(?:\s+"([^"]*)"|\s+(.+?))?$/;

  md.block.ruler.before('paragraph', 'admonition', function(state: StateBlock, startLine: number, endLine: number, silent: boolean) {
    let pos = state.bMarks[startLine] + state.tShift[startLine];
    let max = state.eMarks[startLine];

    // Check if line matches admonition syntax
    const lineText = state.src.slice(pos, max);
    const match = lineText.match(admonitionRegex);

    if (!match) return false;
    if (silent) return true;

    const type = match[1].toLowerCase();
    const title = match[2] || match[3] || type.charAt(0).toUpperCase() + type.slice(1);

    let nextLine = startLine;
    let contentLines = [];

    // Find all content lines (4-space indented)
    for (nextLine = startLine + 1; nextLine < endLine; nextLine++) {
      pos = state.bMarks[nextLine] + state.tShift[nextLine];
      max = state.eMarks[nextLine];
      const line = state.src.slice(pos, max);

      if (line.trim() === '') {
        contentLines.push('');
        continue;
      }

      if (!line.startsWith('    ')) {
        break;
      }

      contentLines.push(line.substring(4));
    }

    // Create tokens
    let token = state.push('html_block', '', 0);
    token.content = `<div class="admonition admonition-${type}"><p class="admonition-title">${title}</p><div class="admonition-content">`;

    // Parse content as markdown
    if (contentLines.length > 0) {
      const oldLineMax = state.lineMax;
      state.lineMax = state.line + contentLines.length;

      // Create a temporary state for parsing the content
      const contentMd = contentLines.join('\n');
      const tempTokens: Token[] = [];
      state.md.block.parse(contentMd, state.md, state.env, tempTokens);

      // Add parsed tokens
      tempTokens.forEach(t => state.tokens.push(t));

      state.lineMax = oldLineMax;
    }

    token = state.push('html_block', '', 0);
    token.content = '</div></div>';

    state.line = nextLine;
    return true;
  });
}

md.use(admonitionPlugin);

// Plugin for text alignment
const alignmentPlugin: PluginSimple = (md: MarkdownIt) => {
  md.block.ruler.before('paragraph', 'alignment', function(state: StateBlock, startLine: number, endLine: number, silent: boolean) {
    const pos = state.bMarks[startLine] + state.tShift[startLine];
    const max = state.eMarks[startLine];
    const line = state.src.slice(pos, max);

    let match;
    let alignment = '';

    if ((match = line.match(/^->\s*(.*?)\s*<-$/))) {
      alignment = 'center';
    } else if ((match = line.match(/^->\s*(.*?)\s*->$/))) {
      alignment = 'right';
    }

    if (!match) return false;
    if (silent) return true;

    const content = match[1];

    let token = state.push('html_block', '', 0);
    token.content = `<div style="text-align: ${alignment};">${md.utils.escapeHtml(content)}</div>`;

    state.line = startLine + 1;
    return true;
  });
}

md.use(alignmentPlugin);

// Plugin for colored text
const colorPlugin: PluginSimple = (md: MarkdownIt) => {
  md.inline.ruler.before('emphasis', 'color', function(state: StateInline, silent: boolean) {
    const start = state.pos;
    const marker = state.src.charCodeAt(start);

    if (marker !== 0x25 /* % */) return false;

    const match = state.src.slice(start).match(/^%(\w+)%\s*([^%]+?)\s*%%/);
    if (!match) return false;

    if (!silent) {
      const color = match[1];
      const text = match[2];
      const colorValue = getColorValue(color);

      let token = state.push('html_inline', '', 0);
      token.content = `<span style="color: ${colorValue};">${md.utils.escapeHtml(text)}</span>`;
    }

    state.pos = start + match[0].length;
    return true;
  });
}

md.use(colorPlugin);

// Plugin for spoilers
const spoilerPlugin: PluginSimple = (md: MarkdownIt) => {
  md.inline.ruler.before('emphasis', 'spoiler', function(state: StateInline, silent: boolean) {
    const start = state.pos;

    if (state.src.charCodeAt(start) !== 0x21 /* ! */ ||
        state.src.charCodeAt(start + 1) !== 0x3E /* > */) {
      return false;
    }

    const endMarker = state.src.indexOf('<', start + 2);
    if (endMarker === -1) return false;

    if (!silent) {
      const content = state.src.slice(start + 2, endMarker);

      let token = state.push('html_inline', '', 0);
      token.content = `<span class="spoiler">${md.utils.escapeHtml(content)}</span>`;
    }

    state.pos = endMarker + 1;
    return true;
  });
}

md.use(spoilerPlugin);

// Plugin for underlined text
const underlinePlugin: PluginSimple = (md: MarkdownIt) => {
  md.inline.ruler.before('emphasis', 'underline', function(state: StateInline, silent: boolean) {
    const start = state.pos;

    if (state.src.slice(start, start + 2) !== '!~') return false;

    const endMarker = state.src.indexOf('~!', start + 2);
    if (endMarker === -1) return false;

    if (!silent) {
      const content = state.src.slice(start + 2, endMarker);

      let token = state.push('html_inline', '', 0);
      token.content = `<span style="text-decoration: underline;">${md.utils.escapeHtml(content)}</span>`;
    }

    state.pos = endMarker + 2;
    return true;
  });
}

md.use(underlinePlugin);

// Plugin for citations
const citationPlugin: PluginSimple = (md: MarkdownIt) => {
  md.block.ruler.after('reference', 'citation_def', function(state: StateBlock, startLine: number, endLine: number, silent: boolean) {
    const pos = state.bMarks[startLine] + state.tShift[startLine];
    const max = state.eMarks[startLine];
    const line = state.src.slice(pos, max);

    const match = line.match(/^\[(\d+)\](?::|\s)\s*([^\s]+)(?:\s+"([^"]+)")?$/);
    if (!match) return false;
    if (silent) return true;

    const [, number, url, title] = match;
    let cleanTitle = title || url;
    cleanTitle = cleanTitle.replace(/\s*\[[^\]]+\]\s*$/, '').trim();

    if (!state.env.citations) {
      state.env.citations = new Map();
    }
    state.env.citations.set(number, { url, title: cleanTitle });

    state.line = startLine + 1;
    return true;
  });

  md.inline.ruler.after('link', 'citation_ref', function(state: StateInline, silent: boolean) {
    const start = state.pos;
    const match = state.src.slice(start).match(/^(?:\[[^\]]+\])?\[(\d+)\]/);

    if (!match) return false;
    if (!silent && state.env.citations && state.env.citations.has(match[1])) {
      const citation = state.env.citations.get(match[1]);
      const num = match[1];

      let token = state.push('html_inline', '', 0);
      token.content = `<span class="citation-tag" data-citation="${escapeHtml(num)}" data-url="${escapeHtml(citation.url)}" data-title="${escapeHtml(citation.title)}">[${num}]</span>`;
    }

    state.pos = start + match[0].length;
    return true;
  });
}

md.use(citationPlugin);

// Plugin for checkboxes
const checkboxPlugin: PluginSimple = (md: MarkdownIt) => {
  md.core.ruler.after('inline', 'checkbox', function(state: StateCore) {
    const tokens = state.tokens;
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].type !== 'inline') continue;

      const content = tokens[i].content;
      const checkedMatch = content.match(/^- \[x\]\s+(.+)$/);
      const uncheckedMatch = content.match(/^- \[ \]\s+(.+)$/);

      if (checkedMatch || uncheckedMatch) {
        const isChecked = !!checkedMatch;
        const text = checkedMatch ? checkedMatch[1] : uncheckedMatch[1];

        tokens[i].content = '';
        tokens[i].children = [{
          type: 'html_inline',
          tag: '',
          attrs: null,
          map: null,
          nesting: 0,
          level: 0,
          children: null,
          content: `<label><input type="checkbox" ${isChecked ? 'checked' : ''} disabled> ${text}</label>`,
          markup: '',
          info: '',
          meta: null,
          block: false,
          hidden: false
        }];
      }
    }
    return true;
  });
}

md.use(checkboxPlugin);

// Store the original fence renderer after prism processes it
const originalFenceRenderer = md.renderer.rules.fence;

// Custom renderer for code blocks that wraps prism output
md.renderer.rules.fence = function(tokens, idx, options, env, renderer) {
  const token = tokens[idx];
  const language = token.info || 'text';
  const code = token.content;

  // Let prism handle the syntax highlighting
  const prismRendered = originalFenceRenderer ? originalFenceRenderer(tokens, idx, options, env, renderer) : '';

  // Extract the highlighted code from prism output
  const prismMatch = prismRendered.match(/<pre[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre>/);
  const highlightedCode = prismMatch ? prismMatch[1] : code;

  const lines = code.split('\n').filter(line => line !== '');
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
      <pre><code class="language-${language}">${highlightedCode}</code></pre>
    </div>
  </div>`;
};

// Helper functions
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

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

interface Heading {
  level: number;
  text: string;
  formattedText?: string;
  id: string;
}

function generateTOC(headings: Heading[], minLevel = 1): string {
  const filteredHeadings = headings.filter((h: Heading) => h.level >= minLevel);
  if (filteredHeadings.length === 0) return '';

  let toc = '<div class="table-of-contents"><h3>Table of Contents</h3>';

  function buildNestedList(headings: Heading[], startIndex: number, currentLevel: number): [string, number] {
    let html = '<ol>';
    let i = startIndex;

    while (i < headings.length) {
      const heading = headings[i];

      if (heading.level < currentLevel) {
        break;
      } else if (heading.level === currentLevel) {
        // Use formattedText if available (with formatting), otherwise fall back to plain text
        const displayText = heading.formattedText || heading.text;
        html += `<li><a href="#${heading.id}">${displayText}</a>`;

        if (i + 1 < headings.length && headings[i + 1].level > currentLevel) {
          const [nestedHtml, newIndex] = buildNestedList(headings, i + 1, currentLevel + 1);
          html += nestedHtml;
          i = newIndex;
        } else {
          i++;
        }
        html += '</li>';
      } else {
        i++;
      }
    }

    html += '</ol>';
    return [html, i];
  }

  const [nestedToc] = buildNestedList(filteredHeadings, 0, minLevel);
  toc += nestedToc + '</div>';

  return toc;
}

// Function to preprocess markdown
function preprocessMarkdown(content: string): string {
  // Remove comments
  content = content.replace(/^\[\/\/\]:\s*\(.*\)$/gm, '');
  content = content.replace(/^\[\/\/\]:\s*#.*$/gm, '');

  // Convert float clear
  content = content.replace(/^!;\s*$/gm, '<div style="clear: both;"></div>');

  // DON'T convert image size syntax anymore - the plugin handles {width:height} directly
  // Just handle float syntax if it appears in alt text
  content = content.replace(
    /!\[([^\]]*?)#(left|right)\]/g,
    (match, alt, float) => {
      return `![${alt}]`;  // The plugin will handle float detection separately
    }
  );

  return content;
}

// Function to postprocess HTML for TOC
function postprocessHTML(html: string, env: any): string {
  if (env.headings && env.headings.length > 0) {
    html = html.replace(/\[TOC\]/gi, () => generateTOC(env.headings));
  }
  return html;
}

// Main render function
export function renderMarkdownIt(content: string) {
  // Initialize environment
  const env = {
    headings: [],
    codeBlocks: [],
    citations: new Map()
  };

  // Preprocess the content
  const preprocessedContent = preprocessMarkdown(content);

  // Render to HTML
  let html = md.render(preprocessedContent, env);

  // Postprocess for TOC
  html = postprocessHTML(html, env);

  return {
    html: html,
    codeBlocks: env.codeBlocks
  };
}