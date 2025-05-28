import { useState } from "react";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import Header from "@/components/header";
import Editor from "@/components/editor";
import MDXPreview from "@/components/mdx-preview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Paste } from "@shared/schema";

export default function Home() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"text" | "preview" | "how">("text");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [showPreview, setShowPreview] = useState(false);

  const createPasteMutation = useMutation({
    mutationFn: async (data: { title?: string; content: string }) => {
      const response = await apiRequest("POST", "/api/pastes", data);
      return response.json() as Promise<Paste>;
    },
    onSuccess: (paste) => {
      toast({
        title: "Paste created successfully!",
        description: `Your paste is available at /${paste.slug}`,
      });
      setLocation(`/${paste.slug}`);
    },
    onError: (error) => {
      toast({
        title: "Error creating paste",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleSave = () => {
    if (!content.trim()) {
      toast({
        title: "Content required",
        description: "Please enter some content before saving.",
        variant: "destructive",
      });
      return;
    }

    createPasteMutation.mutate({
      title: title.trim() || undefined,
      content: content.trim(),
    });
  };

  const howContent = `# How to use MDX Paste

MDX Paste allows you to create rich, formatted text content using **MDX** (Markdown + JSX).

## What is MDX?

MDX is a format that combines the simplicity of Markdown with the power of JSX components. You can write:

- **Regular Markdown**: headings, lists, links, code blocks
- **JSX Components**: interactive elements and custom components
- **JavaScript expressions**: dynamic content with variables

## Basic Markdown Syntax

### Headings
\`\`\`markdown
# Heading 1
## Heading 2
### Heading 3
\`\`\`

### Text Formatting
\`\`\`markdown
**Bold text**
*Italic text*
\`Inline code\`
\`\`\`

### Lists
\`\`\`markdown
- Unordered list item
- Another item

1. Ordered list item
2. Another item
\`\`\`

### Code Blocks
\`\`\`markdown
\`\`\`javascript
const greeting = "Hello, world!";
console.log(greeting);
\`\`\`
\`\`\`

### Links and Images
\`\`\`markdown
[Link text](https://example.com)
![Alt text](image-url)
\`\`\`

## Advanced MDX Features

### Variables and Expressions
\`\`\`mdx
export const name = "John"
export const year = 2024

Hello, my name is {name} and the year is {year}.
\`\`\`

### Custom Components
\`\`\`mdx
import {Button} from './components/button'

<Button variant="primary">
  Click me!
</Button>
\`\`\`

## Tips for Better Content

1. **Use headings** to structure your content
2. **Add code syntax highlighting** by specifying the language
3. **Break up text** with lists and blockquotes
4. **Test your content** using the Preview tab

> **Pro tip**: Use the Preview tab to see how your content will look before publishing!
`;

  return (
    <div className="min-h-screen bg-background">
      <Header onCreateNew={() => {
        setTitle("");
        setContent("");
        setActiveTab("text");
      }} />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="mb-6 space-y-4">
          <Input
            placeholder="Enter a title for your paste (optional)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="text-lg font-medium"
          />
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-4">
              <span className="text-sm text-muted-foreground">
                {content.split('\n').length} lines • {content.length} characters
              </span>
            </div>
            <Button 
              onClick={handleSave}
              disabled={createPasteMutation.isPending || !content.trim()}
              className="bg-secondary hover:bg-secondary/90"
            >
              {createPasteMutation.isPending ? "Saving..." : "Save Paste"}
            </Button>
          </div>
        </div>

        <div className="bg-card rounded-lg border border-border overflow-hidden">
          {/* Tab Navigation */}
          <div className="border-b border-border">
            <nav className="flex" role="tablist">
              <button 
                className={`px-6 py-3 text-sm font-medium ${
                  activeTab === "text" ? "tab-active" : "tab-inactive"
                }`}
                onClick={() => setActiveTab("text")}
                role="tab"
              >
                Text
              </button>
              <button 
                className={`px-6 py-3 text-sm font-medium ${
                  activeTab === "preview" ? "tab-active" : "tab-inactive"
                }`}
                onClick={() => setActiveTab("preview")}
                role="tab"
              >
                Preview
              </button>
              <button 
                className={`px-6 py-3 text-sm font-medium ${
                  activeTab === "how" ? "tab-active" : "tab-inactive"
                }`}
                onClick={() => setActiveTab("how")}
                role="tab"
              >
                How
              </button>
              
              {/* Mobile toggle for preview */}
              <button 
                className="ml-auto px-4 py-3 lg:hidden text-muted-foreground hover:text-foreground"
                onClick={() => setShowPreview(!showPreview)}
              >
                <i className="fas fa-eye"></i>
                <span className="sr-only">Toggle Preview</span>
              </button>
            </nav>
          </div>

          {/* Content Area */}
          <div className="lg:grid lg:grid-cols-2 lg:divide-x lg:divide-border min-h-[600px]">
            {/* Editor Panel */}
            <div className={`${showPreview ? 'hidden lg:block' : 'block'}`}>
              {activeTab === "text" && (
                <Editor 
                  content={content}
                  onChange={setContent}
                />
              )}
              {activeTab === "preview" && (
                <div className="lg:hidden">
                  <MDXPreview content={content} />
                </div>
              )}
              {activeTab === "how" && (
                <div className="lg:hidden">
                  <MDXPreview content={howContent} />
                </div>
              )}
            </div>

            {/* Preview Panel - Hidden on mobile unless toggled */}
            <div className={`hidden lg:block`}>
              {activeTab === "text" && <MDXPreview content={content} />}
              {activeTab === "preview" && <MDXPreview content={content} />}
              {activeTab === "how" && <MDXPreview content={howContent} />}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
