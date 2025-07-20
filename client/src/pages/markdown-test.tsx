import { useState, useEffect, useRef } from "react";
import { renderMarkdownIt } from "@/lib/mdx";
import { renderMarkdownIt as renderMarkdownItOld } from "@/lib/markdown-it-renderer";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

const sampleMarkdown = `# Markdown Test Document

This is a test document to compare the **old** and **new** markdown implementations.

## Features to Test

### Basic Formatting
- **Bold text**
- *Italic text*
- ~~Strikethrough~~
- ==Highlighted text==

### Lists with Emoji Bullets
Crystal HCl
💠 100mg ............ $45
💠 250mg ............ $80
➡️ 500mg .......... $160
➡️ 1 gram ........... $240
➡️ 2 grams ......... $420
➡️ 3.5 grams ..... $600
➡️ 7 grams ........ $1.0k
➡️ 14 grams ....... $1.6k
➡️ 28 grams ...... $2.8k

### Code Blocks
\`\`\`javascript
function hello() {
  console.log("Hello, World!");
}
\`\`\`

### Tables
| Feature | Old | New |
|---------|-----|-----|
| Speed | Slow | Fast |
| Maintainability | Hard | Easy |

### Admonitions
!!! note "Important Note"
    This is an admonition block

### Custom Syntax
- Spoiler: !>This is hidden text<
- Underline: !~This is underlined~!
- Color: %red%This is red text%%
- Citation: This is a citation [1]

[1]: https://example.com "Example Citation"

### Alignment
-> Centered Text <-
-> Right Aligned Text ->

### Comments (should be removed)
[//]: # (This comment should not appear)

### Task Lists
- [ ] Unchecked task
- [x] Checked task

### Images with attributes
![Test Image](https://via.placeholder.com/150){width:100px}#right

### Image with 50% resize
![2C-I](https://i.imgur.com/jEICTUj.jpeg){50%:50%}

### Table of Contents
[TOC]

## Heading 1
### Subheading 1.1
### Subheading 1.2
## Heading 2
`;

// Component to render the result with code block content insertion
function RenderResult({ result }: { result: any }) {
  const contentRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    if (contentRef.current && result.codeBlocks) {
      result.codeBlocks.forEach((block: any) => {
        const element = contentRef.current?.querySelector(`#${block.id}`);
        if (element) {
          element.textContent = block.content;
        }
      });
    }
  }, [result]);
  
  return (
    <div 
      ref={contentRef}
      className="prose dark:prose-invert max-w-none"
      dangerouslySetInnerHTML={{ __html: result.html }}
    />
  );
}

export default function MarkdownTestPage() {
  const [content, setContent] = useState(sampleMarkdown);
  const [useMarkdownIt, setUseMarkdownIt] = useState(
    localStorage.getItem('USE_MARKDOWN_IT') === 'true'
  );
  const [oldResult, setOldResult] = useState<any>(null);
  const [newResult, setNewResult] = useState<any>(null);

  useEffect(() => {
    // Compile with both implementations for side-by-side comparison
    const oldImplementationResult = renderMarkdownItOld(content);
    const newImplementationResult = renderMarkdownIt(content);
    
    setOldResult(oldImplementationResult);
    setNewResult(newImplementationResult);
  }, [content]);

  const toggleImplementation = (checked: boolean) => {
    setUseMarkdownIt(checked);
    if (checked) {
      localStorage.setItem('USE_MARKDOWN_IT', 'true');
    } else {
      localStorage.removeItem('USE_MARKDOWN_IT');
    }
    // Force reload to apply changes
    window.location.reload();
  };

  return (
    <div className="container mx-auto p-6 max-w-7xl">
      <h1 className="text-3xl font-bold mb-6">Markdown Implementation Test</h1>
      
      <div className="mb-6 flex items-center space-x-4">
        <Label htmlFor="use-markdown-it">Use Markdown-it Implementation:</Label>
        <Switch
          id="use-markdown-it"
          checked={useMarkdownIt}
          onCheckedChange={toggleImplementation}
        />
        <span className="text-sm text-muted-foreground">
          Currently using: {useMarkdownIt ? "New (markdown-it)" : "Old (legacy)"}
        </span>
      </div>

      <div className="mb-6">
        <Label htmlFor="markdown-input">Markdown Input:</Label>
        <Textarea
          id="markdown-input"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="h-64 font-mono text-sm"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Old Implementation</CardTitle>
          </CardHeader>
          <CardContent>
            {oldResult?.success ? (
              <RenderResult result={oldResult} />
            ) : (
              <div className="text-red-500">
                Error: {oldResult?.error}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>New Implementation (markdown-it)</CardTitle>
          </CardHeader>
          <CardContent>
            {newResult?.success ? (
              <RenderResult result={newResult} />
            ) : (
              <div className="text-red-500">
                Error: {newResult?.error}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 p-4 bg-muted rounded-lg">
        <h3 className="font-semibold mb-2">Implementation Status:</h3>
        <ul className="list-disc list-inside space-y-1 text-sm">
          <li>✅ Basic markdown (headings, bold, italic, etc.)</li>
          <li>✅ Code blocks with syntax highlighting</li>
          <li>✅ Tables</li>
          <li>✅ Admonitions</li>
          <li>✅ Task lists</li>
          <li>✅ Custom syntax (spoilers, underline, colors)</li>
          <li>✅ Citations</li>
          <li>✅ Alignment arrows</li>
          <li>✅ Comment removal</li>
          <li>✅ Table of Contents</li>
          <li>✅ Image attributes</li>
        </ul>
      </div>
    </div>
  );
}