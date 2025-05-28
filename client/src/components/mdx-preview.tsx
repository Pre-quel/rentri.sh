import { useMemo } from "react";
import { compileMDX } from "@/lib/mdx";

interface MDXPreviewProps {
  content: string;
}

export default function MDXPreview({ content }: MDXPreviewProps) {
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

  if (!content.trim()) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        <div className="mb-4">
          <i className="fas fa-file-alt text-4xl"></i>
        </div>
        <h3 className="text-lg font-medium mb-2">Start writing to see a preview</h3>
        <p className="text-sm">
          Type some MDX content in the editor to see it rendered here.
        </p>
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

  return (
    <div className="p-6 overflow-auto h-full">
      <div 
        className="mdx-content"
        dangerouslySetInnerHTML={{ __html: compiledContent.html }}
      />
    </div>
  );
}
