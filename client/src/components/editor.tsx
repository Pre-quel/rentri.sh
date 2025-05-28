import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Bold, Italic, Code, Link, Undo, Redo } from "lucide-react";

interface EditorProps {
  content: string;
  onChange: (content: string) => void;
}

export default function Editor({ content, onChange }: EditorProps) {
  const [textareaRef, setTextareaRef] = useState<HTMLTextAreaElement | null>(null);

  const insertAtCursor = (before: string, after: string = "") => {
    if (!textareaRef) return;

    const start = textareaRef.selectionStart;
    const end = textareaRef.selectionEnd;
    const selectedText = content.substring(start, end);
    
    const newText = content.substring(0, start) + before + selectedText + after + content.substring(end);
    onChange(newText);
    
    // Reset cursor position
    setTimeout(() => {
      if (textareaRef) {
        textareaRef.focus();
        textareaRef.setSelectionRange(
          start + before.length,
          start + before.length + selectedText.length
        );
      }
    }, 0);
  };

  const handleBold = () => insertAtCursor("**", "**");
  const handleItalic = () => insertAtCursor("*", "*");
  const handleCode = () => insertAtCursor("`", "`");
  const handleLink = () => insertAtCursor("[", "](url)");

  const lineCount = content.split('\n').length;
  const charCount = content.length;

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="editor-toolbar">
        <div className="flex items-center space-x-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleBold}
            className="p-2 h-8 w-8"
            title="Bold"
          >
            <Bold className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleItalic}
            className="p-2 h-8 w-8"
            title="Italic"
          >
            <Italic className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleCode}
            className="p-2 h-8 w-8"
            title="Code"
          >
            <Code className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleLink}
            className="p-2 h-8 w-8"
            title="Link"
          >
            <Link className="h-4 w-4" />
          </Button>
          <div className="w-px h-6 bg-border"></div>
          <Button
            variant="ghost"
            size="sm"
            className="p-2 h-8 w-8"
            title="Undo"
            disabled
          >
            <Undo className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="p-2 h-8 w-8"
            title="Redo"
            disabled
          >
            <Redo className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex items-center space-x-2 text-sm text-muted-foreground">
          <span>{lineCount} lines</span>
          <span>•</span>
          <span>{charCount} chars</span>
        </div>
      </div>

      {/* Text Editor */}
      <textarea
        ref={setTextareaRef}
        className="editor-textarea flex-1 min-h-[500px]"
        placeholder="Start typing your MDX content...

# Example heading

This is a paragraph with **bold** and *italic* text.

```javascript
const example = 'code block';
console.log(example);
```

- List item 1
- List item 2

> This is a blockquote

[Link text](https://example.com)"
        value={content}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
      />
    </div>
  );
}
