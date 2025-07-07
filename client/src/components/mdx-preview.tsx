import { useMemo, useEffect, useRef } from "react";
import { compileMDX, detectSingleIframe } from "@/lib/mdx";

interface MDXPreviewProps {
  content: string;
}

export default function MDXPreview({ content }: MDXPreviewProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const compiledContent = useMemo(() => {
    try {
      return compileMDX(content);
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to compile MDX'
      };
    }
  }, [content]);

  const isIframe = useMemo(() => {
    return detectSingleIframe(content) !== null;
  }, [content]);
  
  // Insert code content as text to prevent HTML interpretation
  useEffect(() => {
    if (contentRef.current && compiledContent.success && 'codeBlocks' in compiledContent && compiledContent.codeBlocks) {
      compiledContent.codeBlocks.forEach(block => {
        const element = contentRef.current?.querySelector(`#${block.id}`);
        if (element) {
          // Use textContent to insert as plain text, not HTML
          element.textContent = block.content;
        }
      });
    }
  }, [compiledContent]);

  if (!content.trim()) {
    return (
      <div className="p-4 min-h-[500px] bg-white dark:bg-gray-800">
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
      <div className="min-h-[500px] bg-white dark:bg-gray-800 w-full">
        <div 
          className="w-full h-full"
          dangerouslySetInnerHTML={{ __html: (compiledContent as any).html }}
        />
      </div>
    );
  }

  // Regular markdown content with padding
  return (
    <div className="p-4 overflow-auto min-h-[500px] bg-white dark:bg-gray-800">
      <div 
        ref={contentRef}
        className="mdx-content text-gray-900 dark:text-gray-100"
        dangerouslySetInnerHTML={{ __html: (compiledContent as any).html }}
      />
    </div>
  );
}
