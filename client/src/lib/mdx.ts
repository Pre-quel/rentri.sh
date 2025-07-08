import { run } from '@mdx-js/mdx';
import * as runtime from 'react/jsx-runtime';

interface CompilationResult {
  success: true;
  html: string;
}

interface CompilationError {
  success: false;
  error: string;
}

export function detectSingleIframe(content: string): string | null {
  // Remove whitespace and normalize content
  const normalizedContent = content.trim();
  
  // Enhanced regex to handle self-closing and multi-line iframes
  const iframeRegex = /<iframe[^>]*(?:\s*\/\s*>|>[\s\S]*?<\/iframe>)/gi;
  const matches = normalizedContent.match(iframeRegex);
  
  if (matches && matches.length === 1) {
    // Check if the iframe is the only substantial content (ignoring whitespace and code blocks)
    let contentWithoutIframe = normalizedContent.replace(iframeRegex, '').trim();
    
    // Remove common markdown code block markers that might wrap the iframe
    contentWithoutIframe = contentWithoutIframe.replace(/^```[\s\S]*?```$/gm, '').trim();
    contentWithoutIframe = contentWithoutIframe.replace(/^`[\s\S]*?`$/gm, '').trim();
    
    if (contentWithoutIframe === '' || contentWithoutIframe.match(/^\s*$/)) {
      return matches[0];
    }
  }
  
  return null;
}

export interface CodeBlockData {
  id: string;
  content: string;
}

export interface ExtendedCompilationResult {
  success: true;
  html: string;
  codeBlocks?: CodeBlockData[];
}

export function compileMDX(content: string): ExtendedCompilationResult | CompilationError {
  try {
    // Check for single iframe first
    const iframe = detectSingleIframe(content);
    if (iframe) {
      return { success: true, html: iframe };
    }
    
    // Otherwise, use markdown conversion
    const result = convertMarkdownToHTML(content);
    return { success: true, ...result };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown compilation error'
    };
  }
}

function convertMarkdownToHTML(markdown: string): { html: string; codeBlocks: CodeBlockData[] } {
  let html = markdown;
  
  // CRITICAL: Protect code blocks BEFORE any other processing
  const codeBlockMap = new Map<string, { language: string; code: string }>();
  let codeBlockCounter = 0;
  
  // Replace all code blocks with unique placeholders - use a unique marker that won't be processed
  html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (match, lang, code) => {
    const uniqueId = `CODEBLOCK_${codeBlockCounter++}_${Date.now()}`;
    const placeholder = `\n§§§${uniqueId}§§§\n`; // Add newlines to ensure it's on its own line
    const language = lang || 'text';
    
    // Store the raw code - we'll handle escaping differently
    codeBlockMap.set(uniqueId, { language, code: code.trim() });
    return placeholder;
  });
  
  // Also protect inline code
  const inlineCodeMap = new Map<string, string>();
  let inlineCodeCounter = 0;
  html = html.replace(/`([^`]+)`/g, (match, code) => {
    const placeholder = `INLINECODE_PLACEHOLDER_${inlineCodeCounter++}`;
    inlineCodeMap.set(placeholder, `<code>${code.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</code>`);
    return placeholder;
  });

  // Process MENU sections before other processing
  const menuMap = new Map<string, string>();
  let menuCounter = 0;
  html = html.replace(/\$\$MENU\$\$([\s\S]*?)\$\$ENDMENU\$\$/g, (match, menuContent) => {
    const menuId = `MENU_PLACEHOLDER_${menuCounter++}`;
    const processedMenu = processMenuContent(menuContent.trim());
    menuMap.set(menuId, processedMenu);
    return menuId;
  });

  const headings: Array<{level: number, text: string, id: string}> = [];

  // Now process the rest of the markdown
  const lines = html.split('\n');
  const processedLines: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    
    // Skip lines that contain placeholders
    if (line.includes('§§§CODEBLOCK_') || line.includes('INLINECODE_PLACEHOLDER_')) {
      processedLines.push(line);
      continue;
    }

    // Process headings
    const headingMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const id = text.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-');
      headings.push({ level, text, id });
      line = `<h${level} id="${id}">${text}</h${level}>`;
    }

    // Process comments (remove them) - handle with or without spaces
    if (line.match(/^\[\/\/\]:\s*\(.*\)$/) || line.match(/^\[\/\/\]:\s*#.*$/)) {
      continue; // Skip this line
    }

    // Process text alignment
    if (line.match(/^->\s*(.*?)\s*<-$/)) {
      line = line.replace(/^->\s*(.*?)\s*<-$/, '<div style="text-align: center;">$1</div>');
    } else if (line.match(/^->\s*(.*?)\s*->$/)) {
      line = line.replace(/^->\s*(.*?)\s*->$/, '<div style="text-align: right;">$1</div>');
    }

    // Process float clear
    if (line.match(/^!;\s*$/)) {
      line = '<div style="clear: both;"></div>';
    }

    // Process admonitions (callout boxes) - start of admonition
    const admonitionMatch = line.match(/^!!!\s*(\w+)(?:\s+"([^"]*)"|\s+(.+?))?$/);
    if (admonitionMatch) {
      const type = admonitionMatch[1].toLowerCase();
      const title = admonitionMatch[2] || admonitionMatch[3] || type.charAt(0).toUpperCase() + type.slice(1);
      processedLines.push(`<div class="admonition admonition-${type}"><p class="admonition-title">${title}</p><div class="admonition-content">`);
      
      // Process the content lines until we find a line that's not indented
      i++;
      const contentLines: string[] = [];
      while (i < lines.length && (lines[i].startsWith('    ') || lines[i].trim() === '')) {
        if (lines[i].trim() !== '') {
          contentLines.push(lines[i].substring(4)); // Remove 4 spaces of indentation
        } else {
          contentLines.push(''); // Keep empty lines for proper spacing
        }
        i++;
      }
      
      // Add content lines
      contentLines.forEach(contentLine => {
        processedLines.push(contentLine);
      });
      
      processedLines.push('</div></div>');
      i--; // Back up one line since we went too far
      continue; // Skip adding the current line again
    }

    processedLines.push(line);
  }

  html = processedLines.join('\n');

  // Generate TOC
  if (headings.length > 0) {
    html = html.replace(/\[TOC\]/gi, () => generateTOC(headings));
  }

  // Handle escape characters first - preserve backslash escapes
  const escapeMarkers = '§ESCAPED§';
  html = html.replace(/\\(.)/g, `${escapeMarkers}$1`);

  // Process lists BEFORE text formatting to avoid conflicts
  html = convertLists(html);
  
  // Simple text formatting (avoiding complex lookahead/lookbehind)
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  html = html.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  html = html.replace(/==([^=]+)==/g, '<mark>$1</mark>');

  // Restore escaped characters
  html = html.replace(new RegExp(escapeMarkers, 'g'), '');

  // Colored text
  html = html.replace(/%(\w+)%\s*([^%]+)\s*%%/g, (match, color, text) => {
    const colorValue = getColorValue(color);
    return `<span style="color: ${colorValue};">${text}</span>`;
  });

  // Simple spoilers
  html = html.replace(/!>([^<]+)</g, '<span class="spoiler">$1</span>');

  // Simple underlined text
  html = html.replace(/!~([^~]+)~!/g, '<span style="text-decoration: underline;">$1</span>');

  // Prepare code blocks data for safe text insertion
  const codeBlocks: CodeBlockData[] = [];
  
  // Restore code blocks with proper text content handling
  codeBlockMap.forEach((blockData, uniqueId) => {
    const placeholder = `§§§${uniqueId}§§§`;
    const lines = blockData.code.split('\n');
    const lineNumbers = lines.map((_, i) => `<span class="line-number">${i + 1}</span>`).join('');
    
    // Create a unique identifier for this code block
    const codeContentId = `code-content-${uniqueId}`;
    
    // Store the raw code content for later insertion
    codeBlocks.push({
      id: codeContentId,
      content: blockData.code
    });
    
    // Build the HTML structure with an ID for the code element
    const codeHtml = `<div class="code-block-wrapper"><div class="code-block-header"><div class="code-block-dots"><span class="dot dot-red"></span><span class="dot dot-yellow"></span><span class="dot dot-green"></span></div><span class="code-block-language">${blockData.language}</span></div><div class="code-block-content"><div class="line-numbers">${lineNumbers}</div><pre><code class="language-${blockData.language}" id="${codeContentId}"></code></pre></div></div>`;
    
    html = html.replace(placeholder, codeHtml);
  });
  
  // Restore inline code
  inlineCodeMap.forEach((codeHtml, placeholder) => {
    html = html.replace(placeholder, codeHtml);
  });

  // Images with sizing and floating support
  html = html.replace(/!\[([^\]]*)\]\(([^)]+?)(?:\s+"([^"]*)")?\)(?:\{([^}]+)\})?(?:#(left|right))?/g, 
    (match, alt, src, title, size, float) => {
      let imgTag = `<img src="${src}" alt="${alt}"`;
      if (title) imgTag += ` title="${title}"`;
      
      let style = 'max-width: 100%; height: auto;';
      if (size) {
        const [width, height] = size.split(':');
        if (width) style += ` width: ${width};`;
        if (height) style += ` height: ${height};`;
      }
      if (float) style += ` float: ${float}; margin: 10px;`;
      
      imgTag += ` style="${style}" />`;
      return imgTag;
    });

  // Parse citation references at the bottom first
  const citationMap = new Map<string, { url: string; title: string }>();
  const citationRegex = /^\[(\d+)\]:\s*([^\s]+)(?:\s+"([^"]+)")?$/gm;
  let citationMatch;
  
  while ((citationMatch = citationRegex.exec(html)) !== null) {
    const [fullMatch, number, url, title] = citationMatch;
    // Extract just the title without the domain in square brackets
    let cleanTitle = title || url;
    // Remove any trailing square-bracketed domains like [en.wikipedia.org]
    cleanTitle = cleanTitle.replace(/\s*\[[^\]]+\]\s*$/, '').trim();
    citationMap.set(number, { url, title: cleanTitle });
  }
  
  // Remove citation references from the HTML (they'll be used for popover data)
  html = html.replace(citationRegex, '');
  
  // Replace citation markers with interactive elements BEFORE general link processing
  // Handle both formats: [1] and [domain][1]
  html = html.replace(/(?:\[[^\]]+\])?\[(\d+)\]/g, (match, num) => {
    const citation = citationMap.get(num);
    if (citation) {
      // Only show the citation number, not the domain part
      return `<span class="citation-tag" data-citation="${num}" data-url="${citation.url}" data-title="${citation.title.replace(/"/g, '&quot;')}">[${num}]</span>`;
    }
    return match;
  });

  // Links (process after citations to avoid conflicts)
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

  // Process blockquotes (handle multi-line and nested)
  html = processBlockquotes(html);

  // Horizontal rules
  html = html.replace(/^(-{3,}|\*{3,}|_{3,})$/gm, '<hr>');

  // Checkboxes
  html = html.replace(/^- \[ \]\s+(.+)$/gm, '<label><input type="checkbox" disabled> $1</label>');
  html = html.replace(/^- \[x\]\s+(.+)$/gm, '<label><input type="checkbox" checked disabled> $1</label>');

  // Convert tables (before line break processing)
  html = convertTables(html);
  
  // Restore menu sections before line break processing
  menuMap.forEach((menuHtml, placeholder) => {
    html = html.replace(placeholder, menuHtml);
  });

  // Convert line breaks
  html = html.replace(/\n\n+/g, '</p><p>');
  html = html.replace(/\n/g, '<br>');
  
  // Wrap in paragraphs
  if (!html.startsWith('<')) {
    html = '<p>' + html + '</p>';
  }

  return { html, codeBlocks };
}

function processMenuContent(content: string): string {
  // First, convert the content to HTML using our existing parser
  let menuHtml = convertMarkdownToHTML(content).html;
  
  // Generate table of contents if [TOC] is present
  const tocPlaceholder = '[TOC]';
  if (menuHtml.includes(tocPlaceholder)) {
    // Extract headings from the menu content for TOC
    const headingMatches = content.matchAll(/^(#{1,6})\s+(.+)$/gm);
    const menuHeadings: Array<{level: number, text: string, id: string}> = [];
    
    for (const match of headingMatches) {
      const level = match[1].length;
      const text = match[2];
      const id = text.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-');
      menuHeadings.push({ level, text, id });
    }
    
    const toc = generateMenuTOC(menuHeadings);
    menuHtml = menuHtml.replace(tocPlaceholder, toc);
  }
  
  // Wrap in menu container
  menuHtml = `<div class="menu-container">
    <div class="menu-content">
      ${menuHtml}
    </div>
  </div>`;
  
  // Process menu-specific elements
  // Enhance item rows with symbols - improved regex to handle dots pattern
  menuHtml = menuHtml.replace(/(💠|➡️|📦)\s*([^$]+?)\.{2,}\s*(\$[\d,.k]+)/g, 
    '<div class="menu-item"><span class="menu-symbol $1">$1</span><span class="menu-item-desc">$2</span><span class="menu-dots"></span><span class="menu-price">$3</span></div>');
  
  // Also handle items without dots
  menuHtml = menuHtml.replace(/(💠|➡️|📦)\s*([^$\n]+?)(\$[\d,.k]+)(?![^<]*<\/div>)/g, 
    '<div class="menu-item"><span class="menu-symbol $1">$1</span><span class="menu-item-desc">$2</span><span class="menu-dots"></span><span class="menu-price">$3</span></div>');
  
  // Process warning labels
  menuHtml = menuHtml.replace(/⚠️\s*([^<\n]+)/g, '<div class="menu-warning">⚠️ $1</div>');
  
  // Process out of stock indicators
  menuHtml = menuHtml.replace(/🕝\s*([^<\n]+)/g, '<div class="menu-out-of-stock">🕝 $1</div>');
  
  // Enhance category headers (h1 with emoji)
  menuHtml = menuHtml.replace(/<h1[^>]*>(.*?)<\/h1>/g, (match, content) => {
    if (content.match(/^[🌈💭🎢🤭ℹ️]/)) {
      return `<h1 class="menu-category">${content}</h1>`;
    }
    return match;
  });
  
  // Enhance subcategory headers (h2 with star)
  menuHtml = menuHtml.replace(/<h2[^>]*>(⭐\s*.*?)<\/h2>/g, '<h2 class="menu-subcategory">$1</h2>');
  
  return menuHtml;
}

function generateMenuTOC(headings: Array<{level: number, text: string, id: string}>): string {
  if (headings.length === 0) return '';
  
  let toc = '<nav class="menu-toc">';
  toc += '<div class="menu-toc-header">📋 Table of Contents</div>';
  toc += '<div class="menu-toc-content">';
  
  let currentLevel = 0;
  headings.forEach(heading => {
    const levelDiff = heading.level - currentLevel;
    
    if (levelDiff > 0) {
      for (let i = 0; i < levelDiff; i++) {
        toc += '<ul class="menu-toc-list">';
      }
    } else if (levelDiff < 0) {
      for (let i = 0; i < -levelDiff; i++) {
        toc += '</ul>';
      }
    }
    
    currentLevel = heading.level;
    toc += `<li class="menu-toc-item level-${heading.level}">
      <a href="#${heading.id}" class="menu-toc-link">${heading.text}</a>
    </li>`;
  });
  
  // Close any open lists
  for (let i = 0; i < currentLevel; i++) {
    toc += '</ul>';
  }
  
  toc += '</div></nav>';
  return toc;
}

function generateTOC(headings: Array<{level: number, text: string, id: string}>, minLevel: number = 1): string {
  const filteredHeadings = headings.filter(h => h.level >= minLevel);
  if (filteredHeadings.length === 0) return '';
  
  let toc = '<div class="table-of-contents"><h3>Table of Contents</h3>';
  
  // Build nested structure recursively
  function buildNestedList(headings: Array<{level: number, text: string, id: string}>, startIndex: number, currentLevel: number): [string, number] {
    let html = '<ol>';
    let i = startIndex;
    
    while (i < headings.length) {
      const heading = headings[i];
      
      if (heading.level < currentLevel) {
        // Back to previous level
        break;
      } else if (heading.level === currentLevel) {
        // Same level - add list item
        html += `<li><a href="#${heading.id}">${heading.text}</a>`;
        
        // Check if next heading is deeper (nested)
        if (i + 1 < headings.length && headings[i + 1].level > currentLevel) {
          const [nestedHtml, newIndex] = buildNestedList(headings, i + 1, currentLevel + 1);
          html += nestedHtml;
          i = newIndex;
        } else {
          i++;
        }
        html += '</li>';
      } else {
        // Deeper level - this shouldn't happen in our traversal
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

function convertTables(html: string): string {
  const lines = html.split('\n');
  let inTable = false;
  let tableLines: string[] = [];
  let result: string[] = [];
  
  for (const line of lines) {
    const trimmedLine = line.trim();
    const isTableRow = trimmedLine.includes('|') && trimmedLine.length > 0 && !trimmedLine.startsWith('<');
    
    if (isTableRow) {
      if (!inTable) {
        inTable = true;
        tableLines = [];
      }
      tableLines.push(line);
    } else {
      if (inTable) {
        const tableHtml = processTable(tableLines);
        if (tableHtml) {
          result.push(tableHtml);
        }
        inTable = false;
        tableLines = [];
      }
      if (trimmedLine.length > 0 || !inTable) {
        result.push(line);
      }
    }
  }
  
  if (inTable && tableLines.length > 0) {
    const tableHtml = processTable(tableLines);
    if (tableHtml) {
      result.push(tableHtml);
    }
  }
  
  return result.join('\n');
}

function processBlockquotes(html: string): string {
  const lines = html.split('\n');
  const result: string[] = [];
  let i = 0;
  
  while (i < lines.length) {
    const line = lines[i];
    
    // Check if this line starts a blockquote
    const blockquoteMatch = line.match(/^(>+)\s*(.*)$/);
    
    if (blockquoteMatch) {
      const [blockquoteHtml, endIndex] = processBlockquoteBlock(lines, i);
      result.push(blockquoteHtml);
      i = endIndex;
    } else {
      result.push(line);
      i++;
    }
  }
  
  return result.join('\n');
}

function processBlockquoteBlock(lines: string[], startIndex: number): [string, number] {
  const blockquoteLines: Array<{level: number, content: string}> = [];
  let i = startIndex;
  
  // Collect all consecutive blockquote lines
  while (i < lines.length) {
    const line = lines[i];
    const match = line.match(/^(>+)\s*(.*)$/);
    
    if (match) {
      const level = match[1].length;
      const content = match[2];
      blockquoteLines.push({ level, content });
      i++;
    } else if (line.trim() === '' && i + 1 < lines.length && lines[i + 1].match(/^>/)) {
      // Empty line within blockquote
      blockquoteLines.push({ level: 1, content: '' });
      i++;
    } else {
      break;
    }
  }
  
  // Build nested blockquotes
  function buildNestedBlockquotes(lines: Array<{level: number, content: string}>, index: number, currentLevel: number): [string, number] {
    let html = '<blockquote class="custom-blockquote">';
    let contentLines: string[] = [];
    let j = index;
    
    while (j < lines.length) {
      const line = lines[j];
      
      if (line.level < currentLevel) {
        // End this blockquote level
        break;
      } else if (line.level === currentLevel) {
        // Same level, add content
        contentLines.push(line.content);
        j++;
      } else if (line.level > currentLevel) {
        // Nested blockquote
        if (contentLines.length > 0) {
          html += contentLines.join('<br>') + '<br>';
          contentLines = [];
        }
        const [nestedHtml, newIndex] = buildNestedBlockquotes(lines, j, line.level);
        html += nestedHtml;
        j = newIndex;
      }
    }
    
    if (contentLines.length > 0) {
      html += contentLines.join('<br>');
    }
    
    html += '</blockquote>';
    return [html, j];
  }
  
  const [blockquoteHtml] = buildNestedBlockquotes(blockquoteLines, 0, 1);
  return [blockquoteHtml, i];
}

function convertLists(html: string): string {
  const lines = html.split('\n');
  const result: string[] = [];
  let i = 0;
  
  while (i < lines.length) {
    const line = lines[i];
    
    // Check if this line starts a list (with support for indentation)
    const unorderedMatch = line.match(/^(\s*)[-*+]\s+(.+)$/);
    const orderedMatch = line.match(/^(\s*)\d+\.\s+(.+)$/);
    
    if (unorderedMatch || orderedMatch) {
      const [listHtml, endIndex] = processList(lines, i);
      result.push(listHtml);
      i = endIndex;
    } else {
      result.push(line);
      i++;
    }
  }
  
  return result.join('\n');
}

// Helper function to process inline markdown formatting
function processInlineMarkdown(text: string): string {
  // Apply inline formatting
  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  text = text.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  text = text.replace(/==([^=]+)==/g, '<mark>$1</mark>');
  text = text.replace(/`([^`]+)`/g, '<code>$1</code>');
  text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  return text;
}

function processList(lines: string[], startIndex: number): [string, number] {
  interface ListItem {
    indent: number;
    content: string;
    type: 'ordered' | 'unordered';
    number?: number; // Add number field for ordered lists
  }
  
  const items: ListItem[] = [];
  let i = startIndex;
  
  // Collect all list items
  while (i < lines.length) {
    const line = lines[i];
    const unorderedMatch = line.match(/^(\s*)[-*+]\s+(.+)$/);
    const orderedMatch = line.match(/^(\s*)(\d+)\.\s+(.+)$/);
    
    if (unorderedMatch) {
      items.push({
        indent: unorderedMatch[1].length,
        content: unorderedMatch[2],
        type: 'unordered'
      });
      i++;
    } else if (orderedMatch) {
      items.push({
        indent: orderedMatch[1].length,
        content: orderedMatch[3],
        type: 'ordered',
        number: parseInt(orderedMatch[2]) // Capture the actual number
      });
      i++;
    } else {
      break;
    }
  }
  
  if (items.length === 0) {
    return ['', i];
  }
  
  // Build nested list structure
  function buildNestedList(items: ListItem[], index: number, currentIndent: number): [string, number] {
    const firstItem = items[index];
    const listTag = firstItem.type === 'ordered' ? 'ol' : 'ul';
    let html = `<${listTag}>`;
    let j = index;
    
    while (j < items.length) {
      const item = items[j];
      
      if (item.indent < currentIndent) {
        // Back to previous level
        break;
      } else if (item.indent === currentIndent) {
        // Same level
        if (item.type === 'ordered' && item.number) {
          html += `<li value="${item.number}">${processInlineMarkdown(item.content)}`;
        } else {
          html += `<li>${processInlineMarkdown(item.content)}`;
        }
        
        // Check for nested list
        if (j + 1 < items.length && items[j + 1].indent > currentIndent) {
          const [nestedHtml, newIndex] = buildNestedList(items, j + 1, items[j + 1].indent);
          html += nestedHtml;
          j = newIndex;
        } else {
          j++;
        }
        
        html += '</li>';
      } else {
        // Shouldn't happen in well-formed markdown
        j++;
      }
    }
    
    html += `</${listTag}>`;
    return [html, j];
  }
  
  const [listHtml] = buildNestedList(items, 0, items[0].indent);
  return [listHtml, i];
}

function processTable(lines: string[]): string {
  if (lines.length < 2) return '';
  
  // Parse headers
  const headerLine = lines[0].trim();
  if (!headerLine.startsWith('|') || !headerLine.endsWith('|')) {
    return '';
  }
  
  const headers = headerLine.split('|').slice(1, -1).map(h => h.trim());
  
  // Check for separator line
  const separatorLine = lines[1].trim();
  if (!separatorLine.includes('-')) {
    return '';
  }
  
  // Parse alignment from separator
  const alignments = separatorLine.split('|').slice(1, -1).map(sep => {
    const trimmed = sep.trim();
    if (trimmed.startsWith(':') && trimmed.endsWith(':')) return 'center';
    if (trimmed.endsWith(':')) return 'right';
    return 'left';
  });
  
  // Parse data rows
  const dataLines = lines.slice(2).filter(line => line.trim().length > 0);
  const rows = dataLines.map(line => {
    const trimmed = line.trim();
    if (!trimmed.startsWith('|') || !trimmed.endsWith('|')) {
      return line.split('|').map(cell => cell.trim());
    }
    return trimmed.split('|').slice(1, -1).map(cell => cell.trim());
  });
  
  // Build HTML table with enhanced styling
  let table = '<div class="table-wrapper"><table class="custom-table"><thead><tr>';
  headers.forEach((header, index) => {
    const align = alignments[index] || 'left';
    const style = align !== 'left' ? ` style="text-align: ${align}"` : '';
    table += `<th${style}>${processInlineMarkdown(header)}</th>`;
  });
  table += '</tr></thead><tbody>';
  
  rows.forEach(row => {
    table += '<tr>';
    row.forEach((cell, index) => {
      const align = alignments[index] || 'left';
      const style = align !== 'left' ? ` style="text-align: ${align}"` : '';
      table += `<td${style}>${processInlineMarkdown(cell || '')}</td>`;
    });
    table += '</tr>';
  });
  
  table += '</tbody></table></div>';
  return table;
}
