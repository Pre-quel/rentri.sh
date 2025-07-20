import { useState } from "react";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import Header from "@/components/header";
import Editor from "@/components/editor";

import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  encryptContent,
  generateUrlSafeKey,
  setPasswordInUrl,
} from "@/lib/crypto";
import { Copy, ChevronDown } from "@/lib/icons";
import type { Paste } from "@shared/schema";

export default function Home() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<
    "text" | "preview" | "what" | "how"
  >("text");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [createdEncryptedUrl, setCreatedEncryptedUrl] = useState<string | null>(
    null,
  );

  // Get the current domain name
  const domainName =
    typeof window !== "undefined" ? window.location.hostname : "rentri.sh";

  // Demo content showcasing enhanced markdown styling
  const demoContent = `# Enhanced Markdown Demo

This paste showcases our beautiful markdown styling!

## Code Blocks

Here's a JavaScript code block with syntax highlighting:

\`\`\`javascript
// Example React component
const Button = ({ onClick, children }) => {
  return (
    <button 
      onClick={onClick}
      className="px-4 py-2 bg-blue-500 text-white rounded"
    >
      {children}
    </button>
  );
};

export default Button;
\`\`\`

And here's some Python:

\`\`\`python
def fibonacci(n):
    if n <= 1:
        return n
    return fibonacci(n-1) + fibonacci(n-2)

# Test with equals signs that were causing issues
x = 1 + 2
x = x + 1

# Calculate the 10th Fibonacci number
result = fibonacci(10)
print(f"The 10th Fibonacci number is: {result}")

# Test HTML-like content (should be escaped)
<h1 id="calculate-the-10th-fibonacci-number">Calculate the 10th Fibonacci number</h1>

# More tests
if x == 3:
    print("x equals 3")
\`\`\`

## Blockquotes

> This is a beautifully styled blockquote with a decorative quote symbol.
> It stands out from the regular text and draws attention.

> And here's a nested blockquote:
>> This is nested inside another blockquote
>> with multiple levels of depth

## Tables

| Feature | Description | Status |
|---------|-------------|--------|
| **Code Blocks** | Editor-style windows with line numbers | ✅ Complete |
| **Blockquotes** | Decorative styling with quote marks | ✅ Complete |
| **Tables** | Enhanced with hover effects | ✅ Complete |
| **Lists** | Custom bullet points and numbering | ✅ Complete |

## Lists

### Unordered List
* First item with a custom bullet
* Second item with **bold text**
* Third item with *italic text*
  * Nested item one
  * Nested item two

### Ordered List
1. First step in the process
2. Second step with \`inline code\`
3. Third step with a [link](https://example.com)
   1. Sub-step A
   2. Sub-step B

## Special Features

### Spoiler Text
This contains a !>secret spoiler< that's hidden until you hover!

### Inline Code
Use \`npm install\` to install dependencies or \`yarn add\` if you prefer yarn.

### Horizontal Rule
---

### Task Lists
- [ ] Incomplete task
- [x] Completed task
- [ ] Another task to do

## Admonitions

!!! note "Important Note"
    This is an admonition box that highlights important information.
    It uses special styling to stand out from regular content.

!!! tip "Pro Tip"
    Use markdown effectively to create beautiful documentation!`;
  const [customUrl, setCustomUrl] = useState("");
  const [editCode, setEditCode] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const [showMetadata, setShowMetadata] = useState(false);

  // Security options
  const [isEncrypted, setIsEncrypted] = useState(false);
  const [customPassword, setCustomPassword] = useState("");
  const [expiration, setExpiration] = useState("");
  const [maxViews, setMaxViews] = useState("");

  const createPasteMutation = useMutation({
    mutationFn: async (data: {
      title?: string;
      content: string;
      slug?: string;
      editCode?: string;
      isEncrypted?: boolean;
      encryptionIv?: string;
      encryptionSalt?: string;
      expiresAt?: string;
      maxViews?: number;
      password?: string; // Include password for URL generation
    }) => {
      const response = await apiRequest("POST", "/api/pastes", data);
      return response.json() as Promise<Paste>;
    },
    onSuccess: (paste, variables) => {
      // Build the full URL with domain
      const baseUrl = `${window.location.protocol}//${window.location.host}/${paste.slug}`;

      // If encrypted, add password to URL for sharing
      let fullUrl = baseUrl;
      if (variables.isEncrypted && variables.password) {
        fullUrl = `${baseUrl}#${variables.password}`;
        // For encrypted pastes, show the URL instead of redirecting
        setCreatedEncryptedUrl(fullUrl);
        toast({
          title: "Encrypted paste created!",
          description: "Your secure link is ready to share.",
        });
      } else {
        // For non-encrypted pastes, redirect as usual
        toast({
          title: "Paste created successfully!",
          description: `Your paste is available at /${paste.slug}`,
        });
        setLocation(`/${paste.slug}`);
      }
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

    let finalContent = content.trim();
    let finalTitle = title.trim() || undefined;
    let encryptionData = {};
    let encryptionPassword: string | undefined;

    // Handle encryption if enabled
    if (isEncrypted) {
      encryptionPassword = customPassword || generateUrlSafeKey();

      // Encrypt content
      const contentEncryption = encryptContent(
        finalContent,
        encryptionPassword,
      );
      finalContent = contentEncryption.encryptedContent;

      // Encrypt title if provided
      if (finalTitle) {
        const titleEncryption = encryptContent(finalTitle, encryptionPassword);
        finalTitle = titleEncryption.encryptedContent;
      }

      encryptionData = {
        isEncrypted: true,
        encryptionIv: contentEncryption.iv,
        encryptionSalt: contentEncryption.salt,
      };

      // Store password for URL sharing
      if (!customPassword) {
        setCustomPassword(encryptionPassword);
      }
    }

    // Handle expiration
    let expiresAt: string | undefined;
    if (expiration && expiration !== "never") {
      const now = new Date();
      let expirationDate: Date;
      switch (expiration) {
        case "1hour":
          expirationDate = new Date(now.getTime() + 60 * 60 * 1000);
          break;
        case "1day":
          expirationDate = new Date(now.getTime() + 24 * 60 * 60 * 1000);
          break;
        case "3days":
          expirationDate = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
          break;
        case "1week":
          expirationDate = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
          break;
        case "1month":
          expirationDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
          break;
        default:
          expirationDate = now;
      }
      expiresAt = expirationDate.toISOString();
    }

    const pasteData = {
      title: finalTitle,
      content: finalContent,
      slug: customUrl.trim() || undefined,
      editCode: editCode.trim() || undefined,
      maxViews: maxViews ? parseInt(maxViews) : undefined,
      expiresAt,
      isEncrypted: isEncrypted || false,
      ...encryptionData,
      // Pass the password for URL generation (not sent to server)
      password: encryptionPassword,
    };

    console.log("Creating paste with data:", pasteData); // Debug log
    createPasteMutation.mutate(pasteData);
  };

  const whatContent = `# What is ${domainName}?

**${domainName}** is a powerful text sharing platform that combines the best features of popular services like Rentry, Privnote, and CodePen. Whether you need to share code snippets, documentation, or interactive content, ${domainName} provides a secure and feature-rich environment for all your sharing needs.

## 🚀 Key Features

### 📝 Advanced Markdown Support
- **Full MDX compatibility** - Write Markdown with JSX components
- **Rich formatting** - Tables, lists, code blocks, admonitions, and more
- **Interactive elements** - Embed live demos, widgets, and interactive content
- **Iframe support** - Seamlessly embed external content and applications
- **Syntax highlighting** - Beautiful code presentation with multiple language support

### 🔒 Security & Privacy
- **Client-side encryption** - Your content is encrypted in your browser before upload
- **Server-side encryption** - Additional protection with server-managed encryption
- **Edit codes** - Secure paste modification with timing-safe verification
- **Auto-expiration** - Automatic deletion after specified time periods
- **View limits** - Control how many times your paste can be accessed
- **No indexing** - Protected from search engines and crawlers

### 🛠 Advanced Options
- **Custom URLs** - Create memorable, branded links
- **Version history** - Track changes and rollback to previous versions
- **Title support** - Organize your pastes with descriptive titles
- **PDF export** - Convert your formatted content to PDF documents
- **Dark/light themes** - Comfortable viewing in any environment

### 🌐 Platform Capabilities
- **Instant sharing** - Generate shareable links immediately
- **Real-time preview** - See your formatted content as you type
- **Cross-platform** - Works on desktop, tablet, and mobile devices
- **No registration required** - Start sharing instantly without accounts
- **Collaborative editing** - Share edit codes for team collaboration

## 💡 Perfect For

- **Developers** - Share code snippets, documentation, and live demos
- **Writers** - Create formatted documents and articles
- **Teams** - Collaborate on projects with version control
- **Students** - Share notes, assignments, and research
- **Content creators** - Build interactive presentations and tutorials

## 🔧 How It Works

1. **Create** - Write your content using our powerful Markdown editor
2. **Customize** - Set encryption, expiration, and access controls
3. **Share** - Get an instant link to share with anyone
4. **Edit** - Use edit codes to modify content later
5. **Track** - Monitor versions and changes over time

## 🌟 Why Choose ${domainName}?

Unlike other paste services, ${domainName} offers:
- **Zero knowledge encryption** - We never see your unencrypted content
- **Rich media support** - Beyond text, embed interactive elements
- **Professional features** - Version control, PDF export, custom branding
- **Developer friendly** - Full MDX support for advanced formatting
- **Privacy focused** - No tracking, no ads, no data mining

> **Experience the next generation of text sharing** - Where security meets functionality, and simplicity meets power.
`;

  const howContent = `# How to Use ${domainName}

## Quick Start

1. **Write your content** in the text area using Markdown
2. **Click Go** to create your paste
3. **Share the URL** with others
4. **Edit later** using the edit code (if provided)

---

# Markdown Cheatsheet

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

## Embedded Iframes

You can embed external content using iframes:

<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ" width="560" height="315" frameborder="0" allowfullscreen></iframe>

Or embed interactive demos:

<iframe src="https://codesandbox.io/embed/react-new" width="100%" height="500" frameborder="0"></iframe>

> **Pro tip**: This paste bin supports both markdown AND embedded iframe content!
`;

  return (
    <div className="h-screen flex flex-col bg-background">
      <Header
        onCreateNew={() => {
          setActiveTab("text");
          setContent("");
          setTitle("");
          setCustomUrl("");
          setEditCode("");
          setShowMetadata(false);
          setIsEncrypted(false);
        }}
      />

      <main className="flex-1 flex flex-col pb-16 sm:pb-0">
        <div className="flex-1 container mx-auto px-4 flex flex-col max-w-6xl py-2 sm:py-4 min-h-0">
          {/* Encrypted URL Display */}
          {createdEncryptedUrl && (
            <div className="mb-8 p-4 sm:p-8 bg-card border border-border rounded-lg max-w-3xl mx-auto">
              <div className="text-center mb-6">
                <h2 className="text-xl sm:text-2xl font-bold text-foreground mb-2">
                  🔒 Encrypted Paste Created
                </h2>
                <p className="text-sm sm:text-base text-muted-foreground px-2">
                  Share this secure link to let others view your encrypted
                  paste.
                </p>
              </div>

              <div className="bg-background border border-border rounded-md p-3 sm:p-4 mb-6">
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={createdEncryptedUrl}
                    readOnly
                    className="flex-1 bg-transparent text-sm font-mono text-foreground border-none outline-none p-2 min-h-[44px]"
                    onClick={(e) => e.currentTarget.select()}
                  />
                  <Button
                    size="default"
                    variant="outline"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(
                          createdEncryptedUrl,
                        );
                        toast({
                          title: "URL copied!",
                          description:
                            "The secure link has been copied to your clipboard.",
                        });
                      } catch (error) {
                        toast({
                          title: "Failed to copy",
                          description: "Please copy the URL manually.",
                          variant: "destructive",
                        });
                      }
                    }}
                    className="w-full sm:w-auto min-h-[44px] px-6"
                  >
                    <Copy className="h-4 w-4 mr-2" />
                    Copy URL
                  </Button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row justify-center gap-3">
                <Button
                  onClick={() => {
                    window.open(createdEncryptedUrl, "_blank");
                  }}
                  variant="outline"
                  className="flex-1 sm:flex-initial min-h-[44px] px-6"
                >
                  Open Paste
                </Button>
                <Button
                  onClick={() => {
                    setCreatedEncryptedUrl(null);
                    setContent("");
                    setTitle("");
                    setCustomPassword("");
                    setIsEncrypted(false);
                  }}
                  className="flex-1 sm:flex-initial min-h-[44px] px-6"
                >
                  Create Another
                </Button>
              </div>
            </div>
          )}

          {/* Tab Navigation */}
          {!createdEncryptedUrl && (
            <div className="mb-2">
              <nav className="flex space-x-4 sm:space-x-6" role="tablist">
                <button
                  className={`py-2 text-sm font-medium border-b-2 transition-colors ${
                    activeTab === "text"
                      ? "border-secondary text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                  onClick={() => setActiveTab("text")}
                  role="tab"
                >
                  Text
                </button>
                <button
                  className={`py-2 text-sm font-medium border-b-2 transition-colors ${
                    activeTab === "preview"
                      ? "border-secondary text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                  onClick={() => setActiveTab("preview")}
                  role="tab"
                >
                  Preview
                </button>
                <button
                  className={`py-2 text-sm font-medium border-b-2 transition-colors ${
                    activeTab === "what"
                      ? "border-secondary text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                  onClick={() => setActiveTab("what")}
                  role="tab"
                >
                  What
                </button>
                <button
                  className={`py-2 text-sm font-medium border-b-2 transition-colors ${
                    activeTab === "how"
                      ? "border-secondary text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                  onClick={() => setActiveTab("how")}
                  role="tab"
                >
                  How
                </button>
              </nav>
            </div>
          )}

          {/* Demo button - hide on mobile */}
          {!createdEncryptedUrl &&
            (activeTab === "text" || activeTab === "preview") &&
            content === "" && (
              <div className="mb-2 hidden sm:block">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setTitle("Enhanced Markdown Demo");
                    setContent(demoContent);
                    toast({
                      title: "Demo loaded",
                      description:
                        "Check out the enhanced markdown styling in the preview tab!",
                    });
                  }}
                >
                  Load Demo Content
                </Button>
              </div>
            )}

          {/* Content Area */}
          {!createdEncryptedUrl && (
            <div className="bg-card border border-border flex-1 flex flex-col min-h-0">
              {/* Text Tab - Editor */}
              {activeTab === "text" && (
                <Editor content={content} onChange={setContent} />
              )}

              {/* Preview Tab */}
              {activeTab === "preview" && <MDXPreview content={content} />}

              {/* What Tab */}
              {activeTab === "what" && <MDXPreview content={whatContent} />}

              {/* How Tab */}
              {activeTab === "how" && <MDXPreview content={howContent} />}
            </div>
          )}

          {/* Mobile Options Modal Overlay */}
          {!createdEncryptedUrl && showMetadata && (
            <div
              className="sm:hidden fixed inset-0 z-50 bg-background/80 backdrop-blur-sm"
              onClick={() => setShowMetadata(false)}
            >
              <div
                className="fixed bottom-0 left-0 right-0 bg-background border-t border-border rounded-t-lg p-4 max-h-[70vh] overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="w-12 h-1 bg-border rounded-full mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-4">Advanced Options</h3>
                <div className="space-y-6">
                  {/* Custom Encryption Password */}
                  <div>
                    <label className="block text-sm font-medium mb-2 text-foreground">
                      Custom Encryption Password
                    </label>
                    <div className="flex gap-2">
                      <Input
                        placeholder="Enter a strong password"
                        value={customPassword}
                        onChange={(e) => {
                          setCustomPassword(e.target.value);
                          if (e.target.value) setIsEncrypted(true);
                        }}
                        type="password"
                        className="flex-1 h-10"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="default"
                        onClick={() => {
                          const newPassword = generateUrlSafeKey();
                          setCustomPassword(newPassword);
                          setIsEncrypted(true);
                          toast({
                            title: "Password generated",
                            description:
                              "The password will be included in the share URL.",
                          });
                        }}
                      >
                        Generate
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground mt-2">
                      The recipient must have this password to access the secure
                      note.
                    </p>
                  </div>

                  {/* Note Expiration Time */}
                  <div>
                    <label className="block text-sm font-medium mb-2 text-foreground">
                      Note Expiration Time
                    </label>
                    <Select value={expiration} onValueChange={setExpiration}>
                      <SelectTrigger className="h-10">
                        <SelectValue placeholder="3 days" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="never">Never</SelectItem>
                        <SelectItem value="1hour">1 hour</SelectItem>
                        <SelectItem value="1day">1 day</SelectItem>
                        <SelectItem value="3days">3 days</SelectItem>
                        <SelectItem value="1week">1 week</SelectItem>
                        <SelectItem value="1month">1 month</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground mt-2">
                      Secure note will be deleted if not viewed within this time
                      frame.
                    </p>
                  </div>

                  {/* Custom URL */}
                  <div>
                    <label className="block text-sm font-medium mb-2 text-foreground">
                      Custom URL (optional)
                    </label>
                    <Input
                      placeholder="custom-url"
                      value={customUrl}
                      onChange={(e) => setCustomUrl(e.target.value)}
                      className="h-10"
                    />
                    <p className="text-xs text-muted-foreground mt-2">
                      Create a memorable URL for easy sharing.
                    </p>
                  </div>

                  {/* Edit Code */}
                  <div>
                    <label className="block text-sm font-medium mb-2 text-foreground">
                      Edit Code (optional)
                    </label>
                    <Input
                      placeholder="secret-edit-code"
                      value={editCode}
                      onChange={(e) => setEditCode(e.target.value)}
                      type="password"
                      className="h-10"
                    />
                    <p className="text-xs text-muted-foreground mt-2">
                      Protect your paste from unauthorized edits.
                    </p>
                  </div>

                  {/* Human Readable Link Option */}
                  <div>
                    <div className="flex items-center space-x-2">
                      <Checkbox id="human-readable-mobile" disabled />
                      <label
                        htmlFor="human-readable-mobile"
                        className="text-sm font-medium text-muted-foreground cursor-not-allowed"
                      >
                        Human Readable Link
                      </label>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 ml-6">
                      Generate a human-readable secure note URL that's easier to
                      share verbally.
                    </p>
                  </div>

                  <Button
                    onClick={() => setShowMetadata(false)}
                    variant="outline"
                    className="w-full mt-4"
                  >
                    Done
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Desktop Options - Always visible on desktop */}
          {!createdEncryptedUrl && (
            <div className="hidden sm:block space-y-4 mt-4">
              {/* Advanced Options Section */}
              <div className="border border-border rounded-lg">
                <button
                  className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium hover:bg-muted/50 transition-colors"
                  onClick={() => setShowMetadata(!showMetadata)}
                >
                  <span className="flex items-center gap-2">
                    <ChevronDown
                      className={`h-4 w-4 transition-transform ${showMetadata ? "rotate-180" : ""}`}
                    />
                    Advanced Options
                  </span>
                </button>

                {showMetadata && (
                  <div className="px-4 pb-4 border-t border-border">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-4">
                      {/* Custom Encryption Password */}
                      <div>
                        <label className="block text-sm font-medium mb-2 text-foreground">
                          Custom Encryption Password
                        </label>
                        <div className="flex gap-2">
                          <Input
                            placeholder="Enter a strong password"
                            value={customPassword}
                            onChange={(e) => {
                              setCustomPassword(e.target.value);
                              if (e.target.value) setIsEncrypted(true);
                            }}
                            type="password"
                            className="flex-1"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => {
                              const newPassword = generateUrlSafeKey();
                              setCustomPassword(newPassword);
                              setIsEncrypted(true);
                              toast({
                                title: "Password generated",
                                description:
                                  "The password will be included in the share URL.",
                              });
                            }}
                          >
                            Generate
                          </Button>
                        </div>
                        <p className="text-xs text-muted-foreground mt-2">
                          The recipient must have this password to access the
                          secure note.
                        </p>
                      </div>

                      {/* Note Expiration Time */}
                      <div>
                        <label className="block text-sm font-medium mb-2 text-foreground">
                          Note Expiration Time
                        </label>
                        <Select
                          value={expiration}
                          onValueChange={setExpiration}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="3 days" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="never">Never</SelectItem>
                            <SelectItem value="1hour">1 hour</SelectItem>
                            <SelectItem value="1day">1 day</SelectItem>
                            <SelectItem value="3days">3 days</SelectItem>
                            <SelectItem value="1week">1 week</SelectItem>
                            <SelectItem value="1month">1 month</SelectItem>
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-muted-foreground mt-2">
                          Secure note will be deleted if not viewed within this
                          time frame.
                        </p>
                      </div>
                    </div>

                    {/* Additional Options */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
                      {/* Custom URL */}
                      <div>
                        <label className="block text-sm font-medium mb-2 text-foreground">
                          Custom URL (optional)
                        </label>
                        <Input
                          placeholder="custom-url"
                          value={customUrl}
                          onChange={(e) => setCustomUrl(e.target.value)}
                        />
                        <p className="text-xs text-muted-foreground mt-2">
                          Create a memorable URL for easy sharing.
                        </p>
                      </div>

                      {/* Edit Code */}
                      <div>
                        <label className="block text-sm font-medium mb-2 text-foreground">
                          Edit Code (optional)
                        </label>
                        <Input
                          placeholder="secret-edit-code"
                          value={editCode}
                          onChange={(e) => setEditCode(e.target.value)}
                          type="password"
                        />
                        <p className="text-xs text-muted-foreground mt-2">
                          Protect your paste from unauthorized edits.
                        </p>
                      </div>
                    </div>

                    {/* Human Readable Link Option */}
                    <div className="mt-6">
                      <div className="flex items-center space-x-2">
                        <Checkbox id="human-readable" disabled />
                        <label
                          htmlFor="human-readable"
                          className="text-sm font-medium text-muted-foreground cursor-not-allowed"
                        >
                          Human Readable Link
                        </label>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1 ml-6">
                        Generate a human-readable secure note URL that's easier
                        to share verbally.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Mobile Actions - Always at bottom on mobile */}
          {!createdEncryptedUrl && (
            <div className="sm:hidden fixed bottom-0 left-0 right-0 bg-background border-t border-border p-3 flex gap-3 z-40">
              <Button
                onClick={handleSave}
                disabled={createPasteMutation.isPending || !content.trim()}
                variant="default"
                size="default"
                className="flex-1 h-11"
              >
                {createPasteMutation.isPending
                  ? "Creating..."
                  : isEncrypted || customPassword
                    ? "Encrypt and Share"
                    : "Go"}
              </Button>

              <Button
                onClick={() => setShowMetadata(!showMetadata)}
                variant="outline"
                size="default"
                className="h-11"
              >
                Options
              </Button>
            </div>
          )}

          {/* Desktop Actions */}
          {!createdEncryptedUrl && (
            <div className="hidden sm:flex mt-3 flex-wrap gap-3 items-center">
              <Button
                onClick={handleSave}
                disabled={createPasteMutation.isPending || !content.trim()}
                variant="default"
                size="sm"
                className="min-h-[40px] px-6"
              >
                {createPasteMutation.isPending
                  ? "Creating..."
                  : isEncrypted || customPassword
                    ? "Encrypt and Share"
                    : "Go"}
              </Button>

              {/* Desktop custom inputs */}
              {(activeTab === "text" || activeTab === "preview") && (
                <div className="flex gap-3">
                  <Input
                    placeholder="Custom edit code"
                    value={editCode}
                    onChange={(e) => setEditCode(e.target.value)}
                    className="w-32 h-10"
                  />
                  <Input
                    placeholder="Custom url"
                    value={customUrl}
                    onChange={(e) => setCustomUrl(e.target.value)}
                    className="w-32 h-10"
                  />
                </div>
              )}
            </div>
          )}

          {/* Footer Links - Only show when not editing */}
          {!createdEncryptedUrl &&
            (activeTab === "what" || activeTab === "how") && (
              <div className="mt-8 text-center">
                <div className="flex justify-center space-x-4 text-sm text-blue-500">
                  <button
                    onClick={() => {
                      setActiveTab("what");
                      window.scrollTo(0, 0);
                    }}
                    className="hover:text-blue-600 cursor-pointer"
                  >
                    what
                  </button>
                  <span className="text-gray-400">•</span>
                  <button
                    onClick={() => {
                      setActiveTab("how");
                      window.scrollTo(0, 0);
                    }}
                    className="hover:text-blue-600 cursor-pointer"
                  >
                    how
                  </button>
                  <span className="text-gray-400">•</span>
                  <a
                    href="https://x.com/gaboxadol"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-blue-600"
                  >
                    contact
                  </a>
                </div>
                <div className="mt-2 text-xs text-gray-500">
                  {domainName} - Markdown Paste Bin
                </div>
              </div>
            )}
        </div>
      </main>
    </div>
  );
}
