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
  const [customUrl, setCustomUrl] = useState("");
  const [editCode, setEditCode] = useState("");
  const [showPreview, setShowPreview] = useState(false);

  const createPasteMutation = useMutation({
    mutationFn: async (data: { title?: string; content: string; slug?: string; editCode?: string }) => {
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
      slug: customUrl.trim() || undefined,
      editCode: editCode.trim() || undefined,
    });
  };

  const howContent = `# Markdown Cheatsheet

[TOC]

## Basic Text Formatting

**Bold text** with \`**text**\`
*Italic text* with \`*text*\`
~~Strikethrough~~ with \`~~text~~\`
==Highlighted text== with \`==text==\`

## Colored Text

%red% This is red text %%
%blue% This is blue text %%
%#FF5733% This is custom hex color %%

Use: \`%color% text %%\` or \`%#hexcode% text %%\`

## Underlined Text

!~ Simple underlined text ~!
!~red; Colored underlined text ~!
!~green;double; Double underlined ~!
!~blue;default;line-through; Strike + underline ~!

## Text Alignment

-> Centered text <-
-> Right-aligned text ->

## Spoilers

!>This is a spoiler< - hover to reveal!

## Lists and Checkboxes

- Regular list item
- Another item
  - Nested item (4 spaces)

1. Numbered list
2. Another numbered item

- [ ] Unchecked checkbox
- [x] Checked checkbox

## Tables

| Header 1 | Header 2 |
|----------|----------|
| Cell 1   | Cell 2   |
| Cell 3   | Cell 4   |

## Code

Inline \`code\` with backticks.

\`\`\`javascript
// Code block with syntax highlighting
const example = "Hello world!";
console.log(example);
\`\`\`

## Images

![Alt text](https://via.placeholder.com/300x200)
![With title](https://via.placeholder.com/150x100 "Hover title")
![Sized image](https://via.placeholder.com/200x150){100px:75px}
![Float left](https://via.placeholder.com/100x100#left)

## Links

[Regular link](https://example.com)
Auto-link: https://example.com

## Blockquotes

> Single quote
>> Nested quote

## Headings with Alignment

# -> Centered Heading <-
## -> Right-aligned Heading ->

## Table of Contents

Use \`[TOC]\` for full TOC, \`[TOC2]\` from h2, \`[TOC3]\` from h3, etc.

## Admonitions

!!! info Information Box
    This is an info admonition with custom content.

!!! warning
    This is a warning without custom title.

!!! danger Critical Alert
    This is a danger/error admonition.

!!! note
    Simple note admonition.

## Horizontal Rules

Use three or more dashes, asterisks, or underscores:

---

## Comments

\`[//]: (This is a comment and won't appear in the output)\`

## Escape Characters

Use backslash to escape: \\*not italic\\* \\~not strikethrough\\~

## Float Clear

After floating images, use \`!;\` to clear floats:

!;

> **Pro tip**: This paste service replicates all rentry.co markdown features!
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              placeholder="Custom URL (optional, min 4 chars)"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              className="text-sm"
            />
            <Input
              placeholder="Edit code (optional, min 4 chars)"
              value={editCode}
              onChange={(e) => setEditCode(e.target.value)}
              type="password"
              className="text-sm"
            />
          </div>
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-4">
              <span className="text-sm text-muted-foreground">
                {content.split('\n').length} lines • {content.length} characters
              </span>
              {customUrl && (
                <span className="text-sm text-muted-foreground">
                  URL: /{customUrl}
                </span>
              )}
              {editCode && (
                <span className="text-sm text-green-600">
                  Editable
                </span>
              )}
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
            <div className={`${activeTab === "preview" || activeTab === "how" ? 'hidden lg:block' : 'block'}`}>
              <Editor 
                content={content}
                onChange={setContent}
              />
            </div>

            {/* Preview Panel */}
            <div className={`${activeTab === "text" ? 'hidden lg:block' : 'block'}`}>
              {activeTab === "preview" && <MDXPreview content={content} />}
              {activeTab === "how" && <MDXPreview content={howContent} />}
              {activeTab === "text" && <MDXPreview content={content} />}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
