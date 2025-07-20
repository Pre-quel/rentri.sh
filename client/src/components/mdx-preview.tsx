import { useMemo, useEffect, useRef } from "react";
import { renderMarkdownIt } from "@/lib/mdx";

interface MDXPreviewProps {
  content: string;
}

export default function MDXPreview({ content }: MDXPreviewProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const compiledContent = useMemo(() => {
    try {
      const result = renderMarkdownIt(content);
      return {
        success: true,
        ...result
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to compile MDX'
      };
    }
  }, [content]);

  const isIframe = useMemo(() => {
    // Simple iframe detection
    const trimmed = content.trim();
    return trimmed.startsWith('<iframe') && trimmed.endsWith('</iframe>');
  }, [content]);
  
  // Insert code content as text to prevent HTML interpretation
  useEffect(() => {
    if (contentRef.current && compiledContent.success && 'codeBlocks' in compiledContent) {
      const codeBlocks = (compiledContent as any).codeBlocks;
      if (codeBlocks && Array.isArray(codeBlocks)) {
        codeBlocks.forEach((block: { id: string; content: string }) => {
          const element = contentRef.current?.querySelector(`#${block.id}`);
          if (element) {
            // Use textContent to insert as plain text, not HTML
            element.textContent = block.content;
          }
        });
      }
    }
  }, [compiledContent]);

  // Handle citation popover functionality
  useEffect(() => {
    if (!contentRef.current) return;

    let popover: HTMLDivElement | null = null;
    let currentTarget: HTMLElement | null = null;

    const handleCitationHover = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.classList.contains('citation-tag')) return;

      currentTarget = target;
      const citation = target.dataset.citation;
      const url = target.dataset.url;
      const title = target.dataset.title;

      if (!citation || !url) return;

      // Create or update popover
      if (!popover) {
        popover = document.createElement('div');
        popover.className = 'citation-popover';
        document.body.appendChild(popover);
      }

      // Update popover content
      popover.innerHTML = `
        <div class="citation-popover-title">[${citation}] ${title}</div>
        <a href="${url}" target="_blank" rel="noopener noreferrer" class="citation-popover-url">
          ${url}
        </a>
      `;

      // Position popover
      const rect = target.getBoundingClientRect();
      const popoverWidth = 320; // max-w-sm equivalent
      
      // Calculate position
      let left = rect.left + rect.width / 2 - popoverWidth / 2;
      let top = rect.bottom + 8;

      // Adjust if it goes off screen
      if (left < 8) left = 8;
      if (left + popoverWidth > window.innerWidth - 8) {
        left = window.innerWidth - popoverWidth - 8;
      }

      // Show above if near bottom of viewport
      if (top + 100 > window.innerHeight) {
        top = rect.top - 8;
        popover.style.transform = 'translateY(-100%)';
      } else {
        popover.style.transform = 'translateY(0)';
      }

      popover.style.left = `${left}px`;
      popover.style.top = `${top}px`;
      popover.classList.add('show');
    };

    const handleCitationLeave = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target !== currentTarget) return;
      
      if (popover) {
        popover.classList.remove('show');
      }
    };

    // Add event listeners
    contentRef.current.addEventListener('mouseover', handleCitationHover);
    contentRef.current.addEventListener('mouseout', handleCitationLeave);

    // Cleanup
    return () => {
      if (contentRef.current) {
        contentRef.current.removeEventListener('mouseover', handleCitationHover);
        contentRef.current.removeEventListener('mouseout', handleCitationLeave);
      }
      if (popover && popover.parentNode) {
        popover.parentNode.removeChild(popover);
      }
    };
  }, [compiledContent]);

  if (!content.trim()) {
    return (
      <div className="p-4 bg-white dark:bg-gray-800">
      </div>
    );
  }

  if (!compiledContent.success) {
    return (
      <div className="p-8">
        <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4">
          <div className="flex items-start space-x-3">
            <div className="flex-shrink-0">
              <i className="fas fa-exclamation-triangle text-destructive"></i>
            </div>
            <div>
              <h3 className="text-sm font-medium text-destructive mb-1">
                MDX Compilation Error
              </h3>
              <pre className="text-xs text-destructive/80 whitespace-pre-wrap font-mono">
                {compiledContent.error}
              </pre>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Special handling for iframe content - render full-width without padding
  if (isIframe) {
    return (
      <div className="h-full flex">
        <div className="flex-1 bg-white dark:bg-gray-800 overflow-y-auto">
          <div 
            className="w-full"
            dangerouslySetInnerHTML={{ __html: (compiledContent as any).html }}
          />
        </div>
      </div>
    );
  }

  // Regular markdown content with padding
  return (
    <div className="h-full flex">
      <div className="flex-1 p-4 bg-white dark:bg-gray-800 overflow-y-auto">
        <div 
          ref={contentRef}
          className="mdx-content text-gray-900 dark:text-gray-100"
          dangerouslySetInnerHTML={{ __html: (compiledContent as any).html }}
        />
      </div>
    </div>
  );
}
