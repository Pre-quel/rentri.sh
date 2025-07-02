import { useMemo } from "react";
import { compileMDX, detectSingleIframe } from "@/lib/mdx";
import { sanitizeHTML, createSecureIframe } from "@/lib/sanitizer";

interface MDXPreviewProps {
  content: string;
}

export default function MDXPreview({ content }: MDXPreviewProps) {
  const compiledContent = useMemo(() => {
    try {
      const result = compileMDX(content);
      if (result.success) {
        // Sanitize the compiled HTML to prevent XSS attacks
        return {
          success: true,
          html: sanitizeHTML(result.html)
        };
      }
      return result;
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to compile MDX'
      };
    }
  }, [content]);

  const secureIframeContent = useMemo(() => {
    const iframe = detectSingleIframe(content);
    if (!iframe) return null;
    
    // Extract src from iframe HTML
    const srcMatch = iframe.match(/src=["']([^"']+)["']/i);
    if (!srcMatch) return null;
    
    const src = srcMatch[1];
    
    // Extract dimensions if present
    const widthMatch = iframe.match(/width=["']?([^"'\s>]+)["']?/i);
    const heightMatch = iframe.match(/height=["']?([^"'\s>]+)["']?/i);
    
    const width = widthMatch?.[1];
    const height = heightMatch?.[1];
    
    return createSecureIframe(src, width, height);
  }, [content]);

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
  if (secureIframeContent) {
    return (
      <div className="min-h-[500px] bg-white dark:bg-gray-800 w-full">
        <div 
          className="w-full h-full"
          dangerouslySetInnerHTML={{ __html: secureIframeContent }}
        />
      </div>
    );
  }

  // Regular markdown content with padding
  return (
    <div className="p-4 overflow-auto min-h-[500px] bg-white dark:bg-gray-800">
      <div 
        className="mdx-content text-gray-900 dark:text-gray-100"
        dangerouslySetInnerHTML={{ __html: (compiledContent as any).html }}
      />
    </div>
  );
}
