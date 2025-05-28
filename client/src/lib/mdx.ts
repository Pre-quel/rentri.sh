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

  // Convert headings and collect for TOC
  html = html.replace(/^(#{1,6}) (.*)$/gim, (match, hashes, text) => {
    const level = hashes.length;
    const id = text.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-');
    headings.push({ level, text, id });
    return `<h${level} id="${id}">${text}</h${level}>`;
  });

  // Generate TOC if headings exist
  if (headings.length > 0) {
    const tocHtml = generateTOC(headings);
    // Replace [TOC] placeholder with actual TOC
    html = html.replace(/\[TOC\]/gi, tocHtml);
  }

  // Convert images
  html = html.replace(/!\[([^\]]*)\]\(([^\)]*)\)/gim, '<img src="$2" alt="$1" style="max-width: 100%; height: auto;" />');

  // Convert links
  html = html.replace(/\[([^\]]*)\]\(([^\)]*)\)/gim, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

  // Convert bold and italic
  html = html.replace(/\*\*([^\*]*)\*\*/gim, '<strong>$1</strong>');
  html = html.replace(/\*([^\*]*)\*/gim, '<em>$1</em>');

  // Convert inline code
  html = html.replace(/`([^`]*)`/gim, '<code>$1</code>');

  // Convert code blocks
  html = html.replace(/```(\w+)?\n([\s\S]*?)```/gim, (match, lang, code) => {
    return `<pre><code class="language-${lang || 'text'}">${code.trim()}</code></pre>`;
  });

  // Convert blockquotes (handle multiple lines)
  html = html.replace(/^> (.*)$/gim, '<blockquote>$1</blockquote>');

  // Convert unordered lists
  const lines = html.split('\n');
  let inList = false;
  let listHtml = '';
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const isListItem = /^[\-\*\+] (.*)/.test(line);
    
    if (isListItem) {
      if (!inList) {
        listHtml += '<ul>';
        inList = true;
      }
      listHtml += `<li>${line.replace(/^[\-\*\+] /, '')}</li>`;
    } else {
      if (inList) {
        listHtml += '</ul>';
        inList = false;
      }
      if (line.trim()) {
        listHtml += line + '\n';
      }
    }
  }
  
  if (inList) {
    listHtml += '</ul>';
  }
  
  html = listHtml;

  // Convert ordered lists
  html = html.replace(/^\d+\. (.*)$/gim, '<li>$1</li>');
  html = html.replace(/(<li>.*<\/li>)/s, '<ol>$1</ol>');

  // Convert line breaks to paragraphs
  html = html.replace(/\n\n+/gim, '</p><p>');
  html = html.replace(/\n/gim, '<br>');
  
  // Wrap in paragraph tags if not already wrapped
  if (!html.startsWith('<')) {
    html = '<p>' + html + '</p>';
  }

  return html;
}

function generateTOC(headings: Array<{level: number, text: string, id: string}>): string {
  let toc = '<div class="table-of-contents"><h3>Table of Contents</h3><ul>';
  
  for (const heading of headings) {
    const indent = '  '.repeat(heading.level - 1);
    toc += `${indent}<li><a href="#${heading.id}">${heading.text}</a></li>`;
  }
  
  toc += '</ul></div>';
  return toc;
}
