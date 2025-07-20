// @ts-nocheck
import MarkdownIt from 'markdown-it';
import markdownItImsize from 'markdown-it-imsize';

// Initialize markdown-it with the imsize plugin
const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
  breaks: true
});

// Add the imsize plugin
md.use(markdownItImsize);

// Custom plugin to handle float syntax
function floatPlugin(md) {
  const defaultRender = md.renderer.rules.image;

  md.renderer.rules.image = function (tokens, idx, options, env, renderer) {
    const token = tokens[idx];
    const altIndex = token.attrIndex('alt');

    if (altIndex >= 0) {
      const alt = token.attrs[altIndex][1];
      // Check if alt contains float directive
      const floatMatch = alt.match(/^(.*)#(left|right)$/);

      if (floatMatch) {
        const [, cleanAlt, float] = floatMatch;
        token.attrs[altIndex][1] = cleanAlt.trim();

        // Add or update style attribute
        const styleIndex = token.attrIndex('style');
        const existingStyle = styleIndex >= 0 ? token.attrs[styleIndex][1] : '';
        const newStyle = existingStyle + ` float: ${float}; margin: 10px;`;

        if (styleIndex >= 0) {
          token.attrs[styleIndex][1] = newStyle;
        } else {
          token.attrPush(['style', newStyle]);
        }
      }
    }

    // Call the default renderer
    return defaultRender(tokens, idx, options, env, renderer);
  };
}

// Use the float plugin
md.use(floatPlugin);

// Custom renderer for headings with IDs
md.renderer.rules.heading_open = function(tokens, idx, options, env, renderer) {
  const token = tokens[idx];
  const nextToken = tokens[idx + 1];
  const content = nextToken ? nextToken.content : '';
  const id = content.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-');

  // Add id attribute
  token.attrSet('id', id);

  // Store heading info in env for TOC generation
  if (!env.headings) {
    env.headings = [];
  }
  const level = parseInt(token.tag.substr(1));
  env.headings.push({ level, text: content, id });

  return renderer.renderToken(tokens, idx, options);
};

// Plugin for admonitions
function admonitionPlugin(md) {
  const admonitionRegex = /^!!!\s*(\w+)(?:\s+"([^"]*)"|\s+(.+?))?$/;

  md.block.ruler.before('paragraph', 'admonition', function(state, startLine, endLine, silent) {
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
    let token = state.push('admonition_open', 'div', 1);
    token.attrSet('class', `admonition admonition-${type}`);
    token.map = [startLine, nextLine];

    token = state.push('admonition_title_open', 'p', 1);
    token.attrSet('class', 'admonition-title');

    token = state.push('text', '', 0);
    token.content = title;

    token = state.push('admonition_title_close', 'p', -1);

    token = state.push('admonition_content_open', 'div', 1);
    token.attrSet('class', 'admonition-content');

    // Parse content as markdown
    state.md.block.parse(contentLines.join('\n'), state.md, state.env, state.tokens);

    token = state.push('admonition_content_close', 'div', -1);
    token = state.push('admonition_close', 'div', -1);

    state.line = nextLine;
    return true;
  });
}

md.use(admonitionPlugin);

// Plugin for text alignment
function alignmentPlugin(md) {
  md.block.ruler.before('paragraph', 'alignment', function(state, startLine, endLine, silent) {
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

    let token = state.push('div_open', 'div', 1);
    token.attrSet('style', `text-align: ${alignment};`);

    token = state.push('inline', '', 0);
    token.content = content;
    token.map = [startLine, startLine + 1];
    token.children = [];

    token = state.push('div_close', 'div', -1);

    state.line = startLine + 1;
    return true;
  });
}

md.use(alignmentPlugin);

// Plugin for colored text
function colorPlugin(md) {
  md.inline.ruler.before('emphasis', 'color', function(state, silent) {
    const start = state.pos;
    const marker = state.src.charCodeAt(start);

    if (marker !== 0x25 /* % */) return false;

    const match = state.src.slice(start).match(/^%(\w+)%\s*([^%]+?)\s*%%/);
    if (!match) return false;

    if (!silent) {
      const color = match[1];
      const text = match[2];
      const colorValue = getColorValue(color);

      let token = state.push('span_open', 'span', 1);
      token.attrSet('style', `color: ${colorValue};`);

      token = state.push('text', '', 0);
      token.content = text;

      token = state.push('span_close', 'span', -1);
    }

    state.pos = start + match[0].length;
    return true;
  });
}

md.use(colorPlugin);

// Plugin for spoilers
function spoilerPlugin(md) {
  md.inline.ruler.before('emphasis', 'spoiler', function(state, silent) {
    const start = state.pos;

    if (state.src.charCodeAt(start) !== 0x21 /* ! */ ||
        state.src.charCodeAt(start + 1) !== 0x3E /* > */) {
      return false;
    }

    const endMarker = state.src.indexOf('<', start + 2);
    if (endMarker === -1) return false;

    if (!silent) {
      const content = state.src.slice(start + 2, endMarker);

      let token = state.push('span_open', 'span', 1);
      token.attrSet('class', 'spoiler');

      token = state.push('text', '', 0);
      token.content = content;

      token = state.push('span_close', 'span', -1);
    }

    state.pos = endMarker + 1;
    return true;
  });
}

md.use(spoilerPlugin);

// Plugin for underlined text
function underlinePlugin(md) {
  md.inline.ruler.before('emphasis', 'underline', function(state, silent) {
    const start = state.pos;

    if (state.src.slice(start, start + 2) !== '!~') return false;

    const endMarker = state.src.indexOf('~!', start + 2);
    if (endMarker === -1) return false;

    if (!silent) {
      const content = state.src.slice(start + 2, endMarker);

      let token = state.push('span_open', 'span', 1);
      token.attrSet('style', 'text-decoration: underline;');

      token = state.push('text', '', 0);
      token.content = content;

      token = state.push('span_close', 'span', -1);
    }

    state.pos = endMarker + 2;
    return true;
  });
}

md.use(underlinePlugin);

// Plugin for citations
function citationPlugin(md) {
  md.block.ruler.after('reference', 'citation_def', function(state, startLine, endLine, silent) {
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

  md.inline.ruler.after('link', 'citation_ref', function(state, silent) {
    const start = state.pos;
    const match = state.src.slice(start).match(/^(?:\[[^\]]+\])?\[(\d+)\]/);

    if (!match) return false;
    if (!silent && state.env.citations && state.env.citations.has(match[1])) {
      const citation = state.env.citations.get(match[1]);
      const num = match[1];

      let token = state.push('span_open', 'span', 1);
      token.attrSet('class', 'citation-tag');
      token.attrSet('data-citation', escapeHtml(num));
      token.attrSet('data-url', escapeHtml(citation.url));
      token.attrSet('data-title', escapeHtml(citation.title));

      token = state.push('text', '', 0);
      token.content = `[${num}]`;

      token = state.push('span_close', 'span', -1);
    }

    state.pos = start + match[0].length;
    return true;
  });
}

md.use(citationPlugin);

// Plugin for checkboxes
function checkboxPlugin(md) {
  md.block.ruler.after('list_item', 'checkbox', function(state) {
    const tokens = state.tokens;
    for (let i = 2; i < tokens.length; i++) {
      if (tokens[i].type === 'inline' &&
          tokens[i-1].type === 'paragraph_open' &&
          tokens[i-2].type === 'list_item_open') {

        const content = tokens[i].content;
        const checkedMatch = content.match(/^\[x\]\s+(.+)$/);
        const uncheckedMatch = content.match(/^\[ \]\s+(.+)$/);

        if (checkedMatch || uncheckedMatch) {
          const isChecked = !!checkedMatch;
          const text = checkedMatch ? checkedMatch[1] : uncheckedMatch[1];

          tokens[i].content = '';
          tokens[i].children = [
            {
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
            }
          ];
        }
      }
    }
    return true;
  });
}

md.use(checkboxPlugin);

// Custom renderer for code blocks
md.renderer.rules.fence = function(tokens, idx, options, env, renderer) {
  const token = tokens[idx];
  const language = token.info || 'text';
  const code = token.content;

  const lines = code.split('\n').filter(line => line !== '');
  const lineNumbers = lines.map((_, i) => `<span class="line-number">${i + 1}</span>`).join('');

  const codeId = `code-content-${idx}-${Date.now()}`;

  // Store code block data in env
  if (!env.codeBlocks) {
    env.codeBlocks = [];
  }
  env.codeBlocks.push({
    id: codeId,
    content: code.trim()
  });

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
      <pre><code class="language-${language}" id="${codeId}"></code></pre>
    </div>
  </div>`;
};

// Helper functions
function getColorValue(color) {
  const colors = {
    red: '#ff0000', green: '#008000', blue: '#0000ff', yellow: '#ffff00',
    orange: '#ffa500', purple: '#800080', pink: '#ffc0cb', brown: '#a52a2a',
    black: '#000000', white: '#ffffff', gray: '#808080', grey: '#808080',
    violet: '#8b00ff', cyan: '#00ffff', magenta: '#ff00ff', lime: '#00ff00',
    maroon: '#800000', navy: '#000080', olive: '#808000', teal: '#008080',
    silver: '#c0c0c0', aqua: '#00ffff', fuchsia: '#ff00ff'
  };
  return colors[color.toLowerCase()] || color;
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

function generateTOC(headings, minLevel = 1) {
  const filteredHeadings = headings.filter(h => h.level >= minLevel);
  if (filteredHeadings.length === 0) return '';

  let toc = '<div class="table-of-contents"><h3>Table of Contents</h3>';

  function buildNestedList(headings, startIndex, currentLevel) {
    let html = '<ol>';
    let i = startIndex;

    while (i < headings.length) {
      const heading = headings[i];

      if (heading.level < currentLevel) {
        break;
      } else if (heading.level === currentLevel) {
        html += `<li><a href="#${heading.id}">${heading.text}</a>`;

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
function preprocessMarkdown(content) {
  // Remove comments
  content = content.replace(/^\[\/\/\]:\s*\(.*\)$/gm, '');
  content = content.replace(/^\[\/\/\]:\s*#.*$/gm, '');

  // Convert float clear
  content = content.replace(/^!;\s*$/gm, '<div style="clear: both;"></div>');

  // Convert image syntax
  content = content.replace(
    /!\[([^\]]*)\]\(([^)]+?)(?:\s+"([^"]*)")?\)(?:\{([^}]+)\})?(?:#(left|right))?/g,
    (match, alt, src, title, size, float) => {
      let result = '![';

      // Add alt text
      result += alt || '';

      // Add float to alt if specified
      if (float) {
        result += `#${float}`;
      }

      result += '](';
      result += src;

      // Convert size syntax
      if (size) {
        const [width, height] = size.split(':');
        result += ' =';

        if (width && width !== '') {
          const cleanWidth = width.replace('px', '');
          result += cleanWidth;
        }

        if (height && height !== '') {
          const cleanHeight = height.replace('px', '');
          result += 'x' + cleanHeight;
        } else if (width) {
          result += 'x';
        }
      }

      if (title) {
        result += ` "${title}"`;
      }

      result += ')';

      return result;
    }
  );

  return content;
}

// Function to postprocess HTML for TOC
function postprocessHTML(html, env) {
  if (env.headings && env.headings.length > 0) {
    html = html.replace(/\[TOC\]/gi, () => generateTOC(env.headings));
  }
  return html;
}

// Main render function
export function renderMarkdownIt(content) {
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