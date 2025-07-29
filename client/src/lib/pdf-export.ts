import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

interface PDFExportOptions {
  element?: HTMLElement;
  markdownContent?: string;
  filename?: string;
  title?: string;
}

// Browser canvas size limits
const MAX_CANVAS_HEIGHT = 16384; // Most browsers limit
const MAX_SAFE_HEIGHT = 14000; // Safe limit with buffer
const CHUNK_HEIGHT = 10000; // Height per chunk for large documents

export async function exportToPDF(options: PDFExportOptions): Promise<void> {
  const { element, markdownContent, filename = 'paste-export', title } = options;

  // Always prefer element-based capture to preserve styling
  if (element) {
    await captureStyledPreview(element, filename);
    return;
  }

  // If no element but we have markdown, render it first
  if (markdownContent) {
    await renderAndCaptureMarkdown(markdownContent, filename, title);
    return;
  }

  throw new Error('Either element or markdownContent must be provided');
}

// Main export function that preserves all styling with chunking for large content
async function captureStyledPreview(element: HTMLElement, filename: string): Promise<void> {
  try {
    // Get current theme colors for background
    const isDark = document.documentElement.classList.contains('dark');
    const bgColor = isDark ? '#141414' : '#ffffff';

    // Clone the preview element
    const clone = element.cloneNode(true) as HTMLElement;

    // Create a container that matches the preview styling exactly
    const container = document.createElement('div');
    container.style.cssText = `
      position: fixed;
      left: -10000px;
      top: 0;
      width: 794px;
      background: ${bgColor};
      color: ${isDark ? '#E8E5F0' : '#333333'};
      padding: 40px;
      box-sizing: border-box;
      font-family: 'Inter', system-ui, sans-serif;
    `;

    // Preserve the mdx-content class and all styling
    container.className = 'mdx-content';
    if (isDark) {
      container.classList.add('dark');
    }

    // Add all content
    container.appendChild(clone);
    document.body.appendChild(container);

    // Ensure all styles are loaded
    await injectRequiredStyles(container);

    // Process special elements to ensure proper structure
    await enhanceSpecialElements(container);

    // Wait for fonts and rendering
    await waitForFontsAndImages(container);

    // Check content height
    const totalHeight = container.scrollHeight;
    const scale = totalHeight > MAX_SAFE_HEIGHT ? 1 : 2; // Reduce scale for large content

    // Determine if we need chunking
    if (totalHeight * scale > MAX_SAFE_HEIGHT) {
      // Use chunked capture for very large content
      await captureInChunks(container, filename, bgColor, isDark);
    } else {
      // Single capture for normal content
      await captureSinglePage(container, filename, bgColor, scale);
    }

    // Cleanup
    document.body.removeChild(container);
  } catch (error) {
    console.error('PDF export error:', error);
    throw new Error('Failed to generate PDF. Please try again.');
  }
}

// Capture content in a single pass (for normal-sized content)
async function captureSinglePage(
  container: HTMLElement, 
  filename: string, 
  bgColor: string, 
  scale: number = 2
): Promise<void> {
  const canvas = await html2canvas(container, {
    scale: scale,
    useCORS: true,
    allowTaint: true,
    backgroundColor: bgColor,
    logging: false,
    windowWidth: 794,
    windowHeight: container.scrollHeight,
    onclone: (clonedDoc, clonedElement) => {
      // Ensure dark mode and styles are preserved
      const isDark = container.classList.contains('dark');
      if (isDark) {
        clonedDoc.documentElement.classList.add('dark');
      }

      // Copy all computed styles
      const styles = clonedDoc.createElement('style');
      styles.textContent = getAllCSSText();
      clonedDoc.head.appendChild(styles);
    }
  });

  await generatePDFFromCanvas(canvas, filename);
}

// Capture very large content in chunks
async function captureInChunks(
  container: HTMLElement, 
  filename: string, 
  bgColor: string,
  isDark: boolean
): Promise<void> {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 210; // A4 width in mm
  const pageHeight = 297; // A4 height in mm
  const contentWidth = 794; // Container width in px

  // Calculate chunks
  const totalHeight = container.scrollHeight;
  const chunks = Math.ceil(totalHeight / CHUNK_HEIGHT);

  for (let i = 0; i < chunks; i++) {
    const yOffset = i * CHUNK_HEIGHT;
    const currentChunkHeight = Math.min(CHUNK_HEIGHT, totalHeight - yOffset);

    // Create a wrapper for this chunk
    const chunkWrapper = document.createElement('div');
    chunkWrapper.style.cssText = `
      position: fixed;
      left: -10000px;
      top: 0;
      width: 794px;
      height: ${currentChunkHeight}px;
      overflow: hidden;
      background: ${bgColor};
    `;

    // Clone container for this chunk
    const chunkClone = container.cloneNode(true) as HTMLElement;
    chunkClone.style.position = 'absolute';
    chunkClone.style.top = `-${yOffset}px`;
    chunkClone.style.left = '0';

    chunkWrapper.appendChild(chunkClone);
    document.body.appendChild(chunkWrapper);

    try {
      // Capture this chunk with scale 1 to avoid size issues
      const canvas = await html2canvas(chunkWrapper, {
        scale: 1,
        useCORS: true,
        allowTaint: true,
        backgroundColor: bgColor,
        logging: false,
        width: contentWidth,
        height: currentChunkHeight,
        windowWidth: contentWidth,
        windowHeight: currentChunkHeight,
        onclone: (clonedDoc) => {
          if (isDark) {
            clonedDoc.documentElement.classList.add('dark');
          }
          const styles = clonedDoc.createElement('style');
          styles.textContent = getAllCSSText();
          clonedDoc.head.appendChild(styles);
        }
      });

      // Convert to image
      const imgData = canvas.toDataURL('image/png', 0.95);

      // Calculate dimensions for this chunk
      const imgWidth = pageWidth;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      // Add pages for this chunk
      const chunkPages = Math.ceil(imgHeight / pageHeight);
      for (let j = 0; j < chunkPages; j++) {
        if (i > 0 || j > 0) {
          pdf.addPage();
        }

        const pageYOffset = -(j * pageHeight);
        pdf.addImage(
          imgData,
          'PNG',
          0,
          pageYOffset,
          imgWidth,
          imgHeight,
          undefined,
          'FAST'
        );
      }
    } finally {
      // Clean up chunk wrapper
      document.body.removeChild(chunkWrapper);
    }
  }

  // Save the complete PDF
  pdf.save(`${filename}.pdf`);
}

// Render markdown content with full styling
async function renderAndCaptureMarkdown(
  markdownContent: string, 
  filename: string, 
  title?: string
): Promise<void> {
  try {
    // Import the markdown renderer
    const { renderMarkdownIt } = await import('./markdown-it-renderer');

    // Get theme
    const isDark = document.documentElement.classList.contains('dark');
    const bgColor = isDark ? '#141414' : '#ffffff';

    // Create container
    const container = document.createElement('div');
    container.style.cssText = `
      position: fixed;
      left: -10000px;
      top: 0;
      width: 794px;
      background: ${bgColor};
      padding: 40px;
      box-sizing: border-box;
    `;

    container.className = 'mdx-content';
    if (isDark) {
      container.classList.add('dark');
    }

    // Add title if provided
    if (title) {
      const titleEl = document.createElement('h1');
      titleEl.textContent = title;
      titleEl.style.marginBottom = '24px';
      container.appendChild(titleEl);
    }

    // Render markdown
    const { html } = renderMarkdownIt(markdownContent);
    const contentWrapper = document.createElement('div');
    contentWrapper.innerHTML = html;
    container.appendChild(contentWrapper);

    document.body.appendChild(container);

    // Inject styles and enhance elements
    await injectRequiredStyles(container);
    await enhanceSpecialElements(container);
    await waitForFontsAndImages(container);

    // Capture
    await captureStyledPreview(container, filename);

    // Cleanup
    document.body.removeChild(container);
  } catch (error) {
    console.error('Markdown render error:', error);
    throw new Error('Failed to render markdown for PDF export.');
  }
}

// Inject all required styles into the container
async function injectRequiredStyles(container: HTMLElement): Promise<void> {
  const style = document.createElement('style');
  style.textContent = `
    /* Import fonts */
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Fira+Code:wght@400;500&display=swap');

    /* Ensure print colors */
    * {
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
      color-adjust: exact !important;
    }

    /* Prevent page breaks in components */
    .code-block-wrapper,
    .custom-blockquote,
    .admonition,
    .table-wrapper,
    table {
      page-break-inside: avoid !important;
      break-inside: avoid !important;
    }

    h1, h2, h3, h4, h5, h6 {
      page-break-after: avoid !important;
      break-after: avoid !important;
    }

    /* Fix code block backgrounds */
    .code-block-wrapper {
      background-color: #1f2937 !important;
    }

    .code-block-header {
      background-color: #111827 !important;
    }

    /* Ensure dark mode colors work */
    .dark .mdx-content {
      color: #E8E5F0 !important;
    }

    /* Force backgrounds to render */
    .admonition,
    .custom-blockquote,
    pre,
    code {
      background-color: inherit !important;
    }
  `;

  container.appendChild(style);
}

// Enhance special elements to match the preview exactly
async function enhanceSpecialElements(container: HTMLElement): Promise<void> {
  // Fix code blocks to have the custom wrapper structure
  container.querySelectorAll('pre').forEach(pre => {
    if (!pre.parentElement?.classList.contains('code-block-wrapper')) {
      const code = pre.querySelector('code');
      const language = code?.className.replace('language-', '') || 'text';
      const lines = (code?.textContent || '').split('\n').filter(l => l !== '');

      // Create wrapper
      const wrapper = document.createElement('div');
      wrapper.className = 'code-block-wrapper';
      wrapper.style.cssText = 'background-color: #1f2937; border-radius: 0.5rem; overflow: hidden; margin-bottom: 1.5rem; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);';

      // Create header
      const header = document.createElement('div');
      header.className = 'code-block-header';
      header.style.cssText = 'background-color: #111827; padding: 0.75rem; display: flex; align-items: center; position: relative;';

      // Add dots
      const dots = document.createElement('div');
      dots.className = 'code-block-dots';
      dots.style.cssText = 'display: flex; gap: 0.375rem;';
      dots.innerHTML = `
        <span class="dot dot-red" style="width: 12px; height: 12px; border-radius: 50%; background-color: #ef4444;"></span>
        <span class="dot dot-yellow" style="width: 12px; height: 12px; border-radius: 50%; background-color: #f59e0b;"></span>
        <span class="dot dot-green" style="width: 12px; height: 12px; border-radius: 50%; background-color: #22c55e;"></span>
      `;

      // Add language label
      const langLabel = document.createElement('span');
      langLabel.className = 'code-block-language';
      langLabel.textContent = language.toUpperCase();
      langLabel.style.cssText = 'position: absolute; left: 50%; transform: translateX(-50%); font-size: 0.75rem; color: #9ca3af; font-weight: 500; letter-spacing: 0.1em;';

      header.appendChild(dots);
      header.appendChild(langLabel);

      // Create content wrapper
      const content = document.createElement('div');
      content.className = 'code-block-content';
      content.style.cssText = 'display: flex; background-color: #1f2937; overflow-x: auto;';

      // Add line numbers
      const lineNumbers = document.createElement('div');
      lineNumbers.className = 'line-numbers';
      lineNumbers.style.cssText = 'display: flex; flex-direction: column; color: #6b7280; font-size: 0.875rem; padding: 1rem 0.75rem 1rem 1rem; user-select: none;';

      lines.forEach((_, i) => {
        const lineNum = document.createElement('span');
        lineNum.className = 'line-number';
        lineNum.textContent = (i + 1).toString();
        lineNum.style.cssText = 'line-height: 1.5rem; text-align: right;';
        lineNumbers.appendChild(lineNum);
      });

      // Clone and style the pre
      const newPre = pre.cloneNode(true) as HTMLElement;
      newPre.style.cssText = 'flex: 1; padding: 1rem 1rem 1rem 0.75rem; margin: 0; background: transparent; color: #f3f4f6;';

      const newCode = newPre.querySelector('code');
      if (newCode) {
        newCode.style.cssText = 'font-size: 0.875rem; line-height: 1.5rem; color: #f3f4f6; font-family: "Fira Code", monospace;';
      }

      // Assemble
      content.appendChild(lineNumbers);
      content.appendChild(newPre);
      wrapper.appendChild(header);
      wrapper.appendChild(content);

      // Replace original
      pre.parentElement?.replaceChild(wrapper, pre);
    }
  });

  // Fix blockquotes to have custom styling
  container.querySelectorAll('blockquote').forEach(quote => {
    if (!quote.classList.contains('custom-blockquote')) {
      quote.classList.add('custom-blockquote');
      const isDark = container.classList.contains('dark');
      quote.style.cssText = `
        position: relative;
        padding-left: 1.5rem;
        padding-top: 0.75rem;
        padding-bottom: 0.75rem;
        margin: 1.5rem 0;
        border-left: 4px solid #a855f7;
        background-color: ${isDark ? 'rgba(168, 85, 247, 0.1)' : '#faf5ff'};
        border-radius: 0 0.5rem 0.5rem 0;
      `;

      // Add quote mark
      const quoteMark = document.createElement('span');
      quoteMark.textContent = '"';
      quoteMark.style.cssText = 'position: absolute; left: 0.5rem; top: -0.5rem; font-size: 2.25rem; color: #c084fc; font-family: serif;';
      quote.insertBefore(quoteMark, quote.firstChild);

      // Style paragraphs
      quote.querySelectorAll('p').forEach(p => {
        p.style.cssText = 'margin: 0; color: #6b7280; font-style: italic;';
      });
    }
  });

  // Fix tables
  container.querySelectorAll('table').forEach(table => {
    if (!table.parentElement?.classList.contains('table-wrapper')) {
      const wrapper = document.createElement('div');
      wrapper.className = 'table-wrapper';
      wrapper.style.cssText = 'overflow-x: auto; border-radius: 0.5rem; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); margin: 1.5rem 0;';

      table.parentElement?.insertBefore(wrapper, table);
      wrapper.appendChild(table);

      table.classList.add('custom-table');
      table.style.cssText = 'width: 100%; border-collapse: collapse; background: white;';

      // Style headers
      table.querySelectorAll('th').forEach(th => {
        th.style.cssText = 'padding: 0.75rem 1.5rem; text-align: left; font-size: 0.75rem; font-weight: 500; color: #374151; text-transform: uppercase; letter-spacing: 0.05em; border-bottom: 2px solid #e5e7eb; background: linear-gradient(to right, #f9fafb, #f3f4f6);';
      });

      // Style cells
      table.querySelectorAll('td').forEach(td => {
        td.style.cssText = 'padding: 1rem 1.5rem; font-size: 0.875rem; color: #374151;';
      });

      // Stripe rows
      table.querySelectorAll('tbody tr').forEach((tr, i) => {
        if (i % 2 === 1) {
          (tr as HTMLElement).style.backgroundColor = '#f9fafb';
        }
      });
    }
  });

  // Fix lists to have purple bullets/numbers
  container.querySelectorAll('ul > li').forEach(li => {
    const liEl = li as HTMLElement;
    liEl.style.cssText = 'position: relative; padding-left: 1.5rem; margin-bottom: 0.5rem; list-style: none;';

    // Add custom bullet
    const bullet = document.createElement('span');
    bullet.textContent = '▸';
    bullet.style.cssText = 'position: absolute; left: 0; color: #a855f7; font-weight: bold;';
    liEl.insertBefore(bullet, liEl.firstChild);
  });

  container.querySelectorAll('ol > li').forEach((li, i) => {
    const liEl = li as HTMLElement;
    liEl.style.cssText = 'position: relative; padding-left: 2rem; margin-bottom: 0.5rem; list-style: none;';
    liEl.style.setProperty('--li-index', `"${i + 1}."`);
  });
}

// Wait for fonts and images to load
async function waitForFontsAndImages(container: HTMLElement): Promise<void> {
  // Wait for fonts
  if ('fonts' in document) {
    await document.fonts.ready;
  }

  // Wait for images
  const images = container.querySelectorAll('img');
  await Promise.all(Array.from(images).map(img => {
    if (img.complete) return Promise.resolve();
    return new Promise(resolve => {
      const handleLoad = () => {
        img.removeEventListener('load', handleLoad);
        img.removeEventListener('error', handleError);
        resolve(undefined);
      };
      const handleError = () => {
        img.removeEventListener('load', handleLoad);
        img.removeEventListener('error', handleError);
        resolve(undefined);
      };
      img.addEventListener('load', handleLoad);
      img.addEventListener('error', handleError);
    });
  }));

  // Additional wait for rendering
  await new Promise(resolve => setTimeout(resolve, 300));
}

// Generate PDF from canvas with proper pagination
async function generatePDFFromCanvas(canvas: HTMLCanvasElement, filename: string): Promise<void> {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 210; // A4 width in mm
  const pageHeight = 297; // A4 height in mm
  const imgWidth = pageWidth;
  const imgHeight = (canvas.height * imgWidth) / canvas.width;

  // Convert canvas to high quality image
  const imgData = canvas.toDataURL('image/png', 0.95);

  // Calculate pages needed
  const totalPages = Math.ceil(imgHeight / pageHeight);

  // Add pages
  for (let i = 0; i < totalPages; i++) {
    if (i > 0) {
      pdf.addPage();
    }

    const yOffset = -(i * pageHeight);
    pdf.addImage(
      imgData,
      'PNG',
      0,
      yOffset,
      imgWidth,
      imgHeight,
      undefined,
      'FAST'
    );
  }

  // Save PDF
  pdf.save(`${filename}.pdf`);
}

// Get all CSS text including computed styles
function getAllCSSText(): string {
  let cssText = '';

  // Get all stylesheets
  Array.from(document.styleSheets).forEach(sheet => {
    try {
      if (sheet.cssRules) {
        Array.from(sheet.cssRules).forEach(rule => {
          cssText += rule.cssText + '\n';
        });
      }
    } catch (e) {
      // Cross-origin stylesheets will throw
    }
  });

  // Add inline styles
  Array.from(document.querySelectorAll('style')).forEach(style => {
    cssText += style.textContent + '\n';
  });

  return cssText;
}