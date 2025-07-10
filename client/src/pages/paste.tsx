import { useState, useMemo, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import Header from "@/components/header";
import MDXPreview from "@/components/mdx-preview";
import Editor from "@/components/editor";
import { ThemeToggle } from "@/components/theme-toggle";
import { useToast } from "@/hooks/use-toast";
import { Copy, AlertCircle, Edit, Download, Lock, Unlock } from "@/lib/icons";
import { exportToPDF } from "@/lib/pdf-export";
import { detectSingleIframe } from "@/lib/mdx";
import { decryptContent, getPasswordFromUrl, clearPasswordFromUrl } from "@/lib/crypto";
import type { Paste } from "@shared/schema";

export default function PastePage() {
  const { slug } = useParams<{ slug: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"text" | "preview" | "how">(
    "preview",
  );
  
  // Get the current domain name
  const domainName = typeof window !== 'undefined' ? window.location.hostname : 'rentri.sh';
  
  // Encryption state
  const [password, setPassword] = useState("");
  const [decryptedContent, setDecryptedContent] = useState<string | null>(null);
  const [decryptedTitle, setDecryptedTitle] = useState<string | null>(null);
  const [decryptionError, setDecryptionError] = useState<string | null>(null);
  const [showPasswordInput, setShowPasswordInput] = useState(false);

  const {
    data: paste,
    isLoading,
    error,
  } = useQuery<Paste & { hasEditCode?: boolean }>({
    queryKey: [`/api/pastes/${slug}`],
    enabled: !!slug,
  });

  // Handle automatic decryption when password is in URL or when paste is loaded
  useEffect(() => {
    if (!paste) return;

    // Check if paste is encrypted
    if (paste.isEncrypted) {
      // Server-side encrypted pastes are already decrypted by the server
      if (paste.encryptionType === 'server') {
        setDecryptedContent(paste.content);
        setDecryptedTitle(paste.title || null);
      } else {
        // Client-side encrypted pastes need password
        const urlPassword = getPasswordFromUrl();
        if (urlPassword) {
          setPassword(urlPassword);
          attemptDecryption(urlPassword);
          // Clear password from URL for security
          clearPasswordFromUrl();
        } else {
          setShowPasswordInput(true);
        }
      }
    } else {
      // Not encrypted, use content directly
      setDecryptedContent(paste.content);
      setDecryptedTitle(paste.title || null);
    }
  }, [paste]);

  const attemptDecryption = (decryptPassword: string) => {
    if (!paste || !paste.isEncrypted || !paste.encryptionIv || !paste.encryptionSalt) {
      return;
    }

    try {
      // Decrypt content
      const decryptedContentResult = decryptContent({
        encryptedContent: paste.content,
        iv: paste.encryptionIv,
        salt: paste.encryptionSalt,
        password: decryptPassword,
      });

      if (decryptedContentResult) {
        setDecryptedContent(decryptedContentResult);
        setDecryptionError(null);
        setShowPasswordInput(false);

        // Decrypt title if it exists
        if (paste.title) {
          const decryptedTitleResult = decryptContent({
            encryptedContent: paste.title,
            iv: paste.encryptionIv,
            salt: paste.encryptionSalt,
            password: decryptPassword,
          });
          setDecryptedTitle(decryptedTitleResult);
        }

        toast({
          title: "Paste decrypted successfully!",
          description: "The encrypted content has been unlocked.",
        });
      } else {
        setDecryptionError("Invalid password. Please check your password and try again.");
        setShowPasswordInput(true);
      }
    } catch (error) {
      setDecryptionError("Failed to decrypt paste. The password may be incorrect.");
      setShowPasswordInput(true);
    }
  };

  const handlePasswordSubmit = () => {
    if (!password.trim()) {
      setDecryptionError("Please enter a password.");
      return;
    }
    attemptDecryption(password.trim());
  };

  const displayContent = decryptedContent || paste?.content || "";
  const displayTitle = decryptedTitle || paste?.title || "";
  
  const isIframeContent = useMemo(() => {
    return displayContent ? detectSingleIframe(displayContent) !== null : false;
  }, [displayContent]);

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast({
        title: "URL copied to clipboard!",
        description: "Share this link with others to let them view your paste.",
      });
    } catch (error) {
      toast({
        title: "Failed to copy URL",
        description:
          "Please copy the URL manually from your browser's address bar.",
        variant: "destructive",
      });
    }
  };

  const handleExportPDF = async () => {
    try {
      const contentElement = document.getElementById("paste-content");
      if (!contentElement) {
        throw new Error("Content not found");
      }

      const filename = paste?.title
        ? paste.title.replace(/[^a-z0-9]/gi, "-").toLowerCase()
        : `paste-${slug}`;

      await exportToPDF(contentElement, filename);

      toast({
        title: "PDF exported successfully!",
        description: "Your paste has been downloaded as a PDF file.",
      });
    } catch (error) {
      toast({
        title: "Export failed",
        description:
          "There was an error exporting your paste to PDF. Please try again.",
        variant: "destructive",
      });
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header onCreateNew={() => setLocation("/")} />
        <main className="container mx-auto px-4 py-8 max-w-6xl">
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-secondary mx-auto mb-4"></div>
              <p className="text-muted-foreground">Loading paste...</p>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (error || !paste) {
    return (
      <div className="min-h-screen bg-background">
        <Header onCreateNew={() => setLocation("/")} />
        <main className="container mx-auto px-4 py-8 max-w-6xl">
          <Card className="max-w-md mx-auto">
            <CardContent className="pt-6">
              <div className="flex mb-4 gap-2">
                <AlertCircle className="h-8 w-8 text-destructive" />
                <h1 className="text-2xl font-bold text-foreground">
                  Paste Not Found
                </h1>
              </div>
              <p className="mt-4 text-sm text-muted-foreground mb-4">
                The paste you're looking for doesn't exist or may have been
                removed.
              </p>
              <Button onClick={() => setLocation("/")} className="w-full">
                Create New Paste
              </Button>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  // Show password input for encrypted pastes
  if (paste.isEncrypted && showPasswordInput) {
    return (
      <div className="min-h-screen bg-background">
        <Header onCreateNew={() => setLocation("/")} />
        <main className="container mx-auto px-4 py-8 max-w-6xl">
          <Card className="max-w-md mx-auto">
            <CardContent className="pt-6">
              <div className="flex mb-4 gap-2 items-center">
                <Lock className="h-6 w-6 text-secondary" />
                <h1 className="text-xl font-bold text-foreground">
                  Encrypted Paste
                </h1>
              </div>
              
              <p className="text-sm text-muted-foreground mb-4">
                This paste is encrypted and requires a password to view. Enter the password to decrypt the content.
              </p>
              
              {decryptionError && (
                <Alert variant="destructive" className="mb-4">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    {decryptionError}
                  </AlertDescription>
                </Alert>
              )}
              
              <div className="space-y-4">
                <div>
                  <label htmlFor="password" className="block text-sm font-medium mb-2 text-foreground">
                    Password
                  </label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="Enter password to decrypt..."
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handlePasswordSubmit()}
                    className="bg-background border-border"
                  />
                </div>
                
                <div className="flex space-x-2">
                  <Button
                    onClick={handlePasswordSubmit}
                    className="flex-1"
                  >
                    <Unlock className="h-4 w-4 mr-2" />
                    Decrypt
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setLocation("/")}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  const formattedDate = new Date(paste.createdAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="min-h-screen bg-background">
      <Header onCreateNew={() => setLocation("/")} />
      
      <main className="container mx-auto px-4 py-8 max-w-6xl">
        {/* Tab Navigation */}
        <div className="mb-4">
          <nav className="flex space-x-6" role="tablist">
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

        {/* Content Area */}
        <div
          className={`${isIframeContent ? "w-full" : "bg-card border border-border"} min-h-[500px]`}
          id="paste-content"
        >
          {activeTab === "text" && (
            <Editor
              content={displayContent}
              onChange={() => {}}
              readOnly={true}
            />
          )}

          {activeTab === "preview" && <MDXPreview content={displayContent} />}

          {activeTab === "how" && (
            <div className="p-6">
              <div className="prose prose-neutral dark:prose-invert max-w-none">
                <h3>Markdown Support</h3>
                <p>This service supports Markdown formatting. You can use:</p>
                <ul>
                  <li>
                    <strong>Bold text</strong> with **text** or __text__
                  </li>
                  <li>
                    <em>Italic text</em> with *text* or _text_
                  </li>
                  <li>Headers with # ## ### etc.</li>
                  <li>Lists with - or 1.</li>
                  <li>Links with [text](url)</li>
                  <li>Code blocks with ``` or inline code with `code`</li>
                </ul>
                <h3>Iframe Support</h3>
                <p>
                  If your paste contains only a single iframe tag, it will be
                  rendered directly instead of as markdown for better display.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Actions */}
        <div className="mt-6 flex justify-between items-center">
          <Button
            onClick={() => setLocation("/")}
            variant="outline"
          >
            Go
          </Button>

          <div className="flex space-x-4 items-center">
            <Button
              variant="outline"
              size="sm"
              onClick={copyToClipboard}
            >
              <Copy className="h-4 w-4 mr-2" />
              Share
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportPDF}
            >
              <Download className="h-4 w-4 mr-2" />
              Export PDF
            </Button>
            {paste.hasEditCode && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setLocation(`/edit/${slug}`)}
              >
                <Edit className="h-4 w-4 mr-2" />
                Edit
              </Button>
            )}
          </div>
        </div>

        {/* Footer Links */}
        <div className="mt-8 text-center">
          <div className="flex justify-center space-x-4 text-sm text-primary">
            <a href="/" className="hover:text-primary/80">
              what
            </a>
            <span className="text-muted-foreground">•</span>
            <a href="/" className="hover:text-primary/80">
              how
            </a>
            <span className="text-muted-foreground">•</span>
            <a 
              href="https://x.com/gaboxadol" 
              target="_blank" 
              rel="noopener noreferrer" 
              className="hover:text-primary/80"
            >
              contact
            </a>
          </div>
          <div className="mt-2 text-xs text-muted-foreground">
            {domainName} - Markdown Paste Bin
          </div>
        </div>
      </main>
    </div>
  );
}
