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

export function compileMDX(content: string): CompilationResult | CompilationError {
  try {
    // For now, we'll use a simple markdown-to-HTML conversion
    // In a production app, you'd want to use @mdx-js/mdx properly
    const html = convertMarkdownToHTML(content);
    return { success: true, html };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown compilation error'
    };
  }
}

function convertMarkdownToHTML(markdown: string): string {
  let html = markdown;
  const headings: Array<{level: number, text: string, id: string}> = [];

  // Convert headings and collect for TOC (with alignment support)
  html = html.replace(/^(#{1,6})\s*(->\s*)?(.*?)(\s*<-)?$/gim, (match, hashes, rightAlign, text, leftAlign) => {
    const level = hashes.length;
    const id = text.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-');
    headings.push({ level, text, id });
    let alignClass = '';
    if (rightAlign && leftAlign) alignClass = ' style="text-align: center;"';
    else if (rightAlign) alignClass = ' style="text-align: right;"';
    return `<h${level} id="${id}"${alignClass}>${text}</h${level}>`;
  });

  // Generate TOC variants
  if (headings.length > 0) {
    html = html.replace(/\[TOC(\d)?\]/gi, (match, level) => {
      const minLevel = level ? parseInt(level) : 1;
      return generateTOC(headings, minLevel);
    });
  }

  // Convert comments (remove them)
  html = html.replace(/^\[\/\/\]:\s*\(.*\)$/gim, '');

  // Convert admonitions
  html = html.replace(/^!!! (\w+)(?:\s+(.*))?$((?:\n    .*)*)/gim, (match, type, title, content) => {
    const cleanContent = content.replace(/\n    /g, '\n').trim();
    const admonitionTitle = title || (type.charAt(0).toUpperCase() + type.slice(1));
    return `<div class="admonition admonition-${type}">
      <div class="admonition-title">${admonitionTitle}</div>
      <div class="admonition-content">${cleanContent}</div>
    </div>`;
  });

  // Convert text alignment
  html = html.replace(/^->\s*(.*?)\s*<-$/gim, '<div style="text-align: center;">$1</div>');
  html = html.replace(/^->\s*(.*?)\s*->$/gim, '<div style="text-align: right;">$1</div>');

  // Convert float clear
  html = html.replace(/^!;\s*$/gim, '<div style="clear: both;"></div>');

  // Convert spoilers
  html = html.replace(/!>(.*?)</g, '<span class="spoiler">$1</span>');

  // Convert colored text
  html = html.replace(/%([^%]+)%\s*(.*?)\s*%%/g, (match, color, text) => {
    const colorValue = color.startsWith('#') ? color : getColorValue(color);
    return `<span style="color: ${colorValue};">${text}</span>`;
  });

  // Convert underlined text with advanced options
  html = html.replace(/!~([^;]*);?([^;]*);?([^;]*);?([^;]*);?\s*(.*?)\s*~!/g, (match, color, style, decoration, thickness, text) => {
    let styleAttr = 'text-decoration: underline;';
    if (color && color !== 'default') styleAttr += ` color: ${getColorValue(color)};`;
    if (style && style !== 'default') styleAttr += ` text-decoration-style: ${style};`;
    if (decoration && decoration !== 'default') styleAttr += ` text-decoration-line: ${decoration};`;
    if (thickness && thickness !== 'default') styleAttr += ` text-decoration-thickness: ${thickness}px;`;
    return `<span style="${styleAttr}">${text}</span>`;
  });

  // Convert simple underlined text
  html = html.replace(/!~\s*(.*?)\s*~!/g, '<span style="text-decoration: underline;">$1</span>');

  // Convert strikethrough
  html = html.replace(/~~(.*?)~~/g, '<del>$1</del>');

  // Convert mark/highlight
  html = html.replace(/==(.*?)==/g, '<mark>$1</mark>');

  // Convert tables
  html = convertTables(html);

  // Convert checkboxes
  html = html.replace(/^- \[ \] (.*)$/gim, '<label><input type="checkbox" disabled> $1</label>');
  html = html.replace(/^- \[x\] (.*)$/gim, '<label><input type="checkbox" checked disabled> $1</label>');

  // Convert images with advanced options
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

  // Convert autolinks
  html = html.replace(/(^|\s)(https?:\/\/[^\s]+)/g, '$1<a href="$2" target="_blank" rel="noopener noreferrer">$2</a>');
  html = html.replace(/(^|\s)([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g, '$1<a href="http://$2" target="_blank" rel="noopener noreferrer">$2</a>');

  // Convert links
  html = html.replace(/\[([^\]]*)\]\(([^)]*)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

  // Convert bold and italic
  html = html.replace(/\*\*([^*]*)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*([^*]*)\*/g, '<em>$1</em>');

  // Convert inline code
  html = html.replace(/`([^`]*)`/g, '<code>$1</code>');

  // Convert code blocks
  html = html.replace(/```(\w+)?\n([\s\S]*?)```/g, (match, lang, code) => {
    return `<pre><code class="language-${lang || 'text'}">${code.trim()}</code></pre>`;
  });

  // Convert horizontal rules
  html = html.replace(/^(\*{3,}|-{3,}|_{3,})$/gm, '<hr>');

  // Convert blockquotes
  html = html.replace(/^>{1,2}\s(.*)$/gm, '<blockquote>$1</blockquote>');

  // Convert lists (enhanced with nesting support)
  html = convertLists(html);

  // Escape sequences
  html = html.replace(/\\(.)/g, '$1');

  // Convert line breaks to paragraphs
  html = html.replace(/\n\n+/g, '</p><p>');
  html = html.replace(/\n/g, '<br>');
  
  // Wrap in paragraph tags if not already wrapped
  if (!html.startsWith('<')) {
    html = '<p>' + html + '</p>';
  }

  return html;
}

function generateTOC(headings: Array<{level: number, text: string, id: string}>, minLevel: number = 1): string {
  const filteredHeadings = headings.filter(h => h.level >= minLevel);
  if (filteredHeadings.length === 0) return '';
  
  let toc = '<div class="table-of-contents"><h3>Table of Contents</h3><ol>';
  
  for (const heading of filteredHeadings) {
    toc += `<li><a href="#${heading.id}">${heading.text}</a></li>`;
  }
  
  toc += '</ol></div>';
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
    const isTableRow = line.includes('|') && line.trim().length > 0;
    
    if (isTableRow) {
      if (!inTable) {
        inTable = true;
        tableLines = [];
      }
      tableLines.push(line);
    } else {
      if (inTable) {
        result.push(processTable(tableLines));
        inTable = false;
        tableLines = [];
      }
      result.push(line);
    }
  }
  
  if (inTable) {
    result.push(processTable(tableLines));
  }
  
  return result.join('\n');
}

function processTable(lines: string[]): string {
  if (lines.length < 2) return lines.join('\n');
  
  const headers = lines[0].split('|').map(h => h.trim()).filter(h => h);
  const separator = lines[1];
  const rows = lines.slice(2).map(line => 
    line.split('|').map(cell => cell.trim()).filter(cell => cell)
  );
  
  let table = '<table><thead><tr>';
  headers.forEach(header => {
    table += `<th>${header}</th>`;
  });
  table += '</tr></thead><tbody>';
  
  rows.forEach(row => {
    table += '<tr>';
    row.forEach(cell => {
      table += `<td>${cell}</td>`;
    });
    table += '</tr>';
  });
  
  table += '</tbody></table>';
  return table;
}

function convertLists(html: string): string {
  const lines = html.split('\n');
  let result: string[] = [];
  let i = 0;
  
  while (i < lines.length) {
    const line = lines[i];
    
    if (/^(\s*)[-*+]\s/.test(line) || /^(\s*)\d+\.\s/.test(line)) {
      const [listHtml, nextIndex] = processList(lines, i);
      result.push(listHtml);
      i = nextIndex;
    } else {
      result.push(line);
      i++;
    }
  }
  
  return result.join('\n');
}

function processList(lines: string[], startIndex: number): [string, number] {
  const isOrdered = /^\s*\d+\.\s/.test(lines[startIndex]);
  const tag = isOrdered ? 'ol' : 'ul';
  let html = `<${tag}>`;
  let i = startIndex;
  
  while (i < lines.length) {
    const line = lines[i];
    const match = line.match(/^(\s*)[-*+\d.]\s(.*)/) || line.match(/^(\s*)\d+\.\s(.*)/);
    
    if (!match) break;
    
    const [, indent, content] = match;
    html += `<li>${content}</li>`;
    i++;
  }
  
  html += `</${tag}>`;
  return [html, i];
}
