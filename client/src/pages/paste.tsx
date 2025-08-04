import { useState, useMemo, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Helmet } from "react-helmet-async";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import Header from "@/components/header";
import MDXPreview from "@/components/mdx-preview";
import Editor from "@/components/editor";
import { DecryptDialog } from "@/components/decrypt-dialog";
import { ThemeToggle } from "@/components/theme-toggle";
import { useToast } from "@/hooks/use-toast";
import { Copy, AlertCircle, Edit, Download, Lock, Unlock } from "@/lib/icons";
import { exportToPDF } from "@/lib/pdf-export";
import { detectSingleIframe } from "@/lib/mdx";
import {
  decryptContent,
  getPasswordFromUrl,
  clearPasswordFromUrl,
  setPasswordInUrl,
} from "@/lib/crypto";
import type { Paste } from "@shared/schema";

export default function PastePage() {
  const { slug } = useParams<{ slug: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"text" | "preview" | "how">(
    "preview",
  );

  // Get the current domain name
  const domainName =
    typeof window !== "undefined" ? window.location.hostname : "rentri.sh";

  // Encryption state
  const [password, setPassword] = useState("");
  const [decryptedContent, setDecryptedContent] = useState<string | null>(null);
  const [decryptedTitle, setDecryptedTitle] = useState<string | null>(null);
  const [showPasswordInput, setShowPasswordInput] = useState(false);
  const [encryptionPassword, setEncryptionPassword] = useState<string | null>(
    null,
  );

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
      // Check for password in URL
      const urlPassword = getPasswordFromUrl();
      if (urlPassword) {
        setPassword(urlPassword);
        // Try to decrypt with URL password
        try {
          const decryptedContentResult = decryptContent({
            encryptedContent: paste.content,
            iv: paste.encryptionIv!,
            salt: paste.encryptionSalt!,
            password: urlPassword,
          });

          if (decryptedContentResult) {
            setDecryptedContent(decryptedContentResult);

            // Decrypt title if it exists
            if (paste.title) {
              const decryptedTitleResult = decryptContent({
                encryptedContent: paste.title,
                iv: paste.encryptionIv!,
                salt: paste.encryptionSalt!,
                password: urlPassword,
              });
              setDecryptedTitle(decryptedTitleResult);
            }

            setShowPasswordInput(false);
            setEncryptionPassword(urlPassword); // Store the password for sharing
            // Don't clear password from URL - keep it for easy sharing
          } else {
            setShowPasswordInput(true);
          }
        } catch (error) {
          setShowPasswordInput(true);
        }
      } else {
        setShowPasswordInput(true);
      }
    } else {
      // Not encrypted, use content directly
      setDecryptedContent(paste.content);
      setDecryptedTitle(paste.title || null);
    }
  }, [paste]);

  const displayContent = decryptedContent || paste?.content || "";
  const displayTitle = decryptedTitle || paste?.title || "";

  const isIframeContent = useMemo(() => {
    return displayContent ? detectSingleIframe(displayContent) !== null : false;
  }, [displayContent]);

  const copyToClipboard = async () => {
    try {
      let urlToCopy = window.location.href;

      // If this is an encrypted paste and we have the password, ensure it's in the URL
      if (paste?.isEncrypted && encryptionPassword) {
        const baseUrl = `${window.location.protocol}//${window.location.host}${window.location.pathname}`;
        urlToCopy = `${baseUrl}#${encryptionPassword}`;
      }

      await navigator.clipboard.writeText(urlToCopy);
      toast({
        title: "URL copied to clipboard!",
        description: paste?.isEncrypted
          ? "Share this link to let others view your encrypted paste. The password is included in the URL."
          : "Share this link with others to let them view your paste.",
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
      const previewElement = document.querySelector('.mdx-content') as HTMLElement;

      if (!previewElement) {
        throw new Error("Preview content not found");
      }

      const filename = (decryptedTitle || paste?.title || `paste-${slug}`)
        .replace(/[^a-z0-9]/gi, "-")
        .toLowerCase();

      await exportToPDF({
        element: previewElement,
        filename: filename,
      });

      toast({
        title: "PDF exported successfully!",
        description: "Your styled paste has been downloaded as a PDF.",
      });
    } catch (error) {
      toast({
        title: "Export failed",
        description: "There was an error exporting your paste to PDF.",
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
          <DecryptDialog
            encryptedContent={paste.content}
            encryptedTitle={paste.title || null}
            iv={paste.encryptionIv!}
            salt={paste.encryptionSalt!}
            onSuccess={(decryptedContent, decryptedTitle, decryptPassword) => {
              setDecryptedContent(decryptedContent);
              setDecryptedTitle(decryptedTitle || null);
              setShowPasswordInput(false);
              // Add password to URL for easy sharing
              const passwordToStore = decryptPassword || password;
              if (passwordToStore) {
                setPasswordInUrl(passwordToStore);
                setEncryptionPassword(passwordToStore);
              }
            }}
            onCancel={() => setLocation("/")}
            initialPassword={password}
          />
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
      <Helmet>
        {/* Prevent search engines from indexing paste content */}
        <meta name="robots" content="noindex, nofollow, noarchive, nosnippet, noimageindex" />
        <meta name="googlebot" content="noindex, nofollow, noarchive, nosnippet, noimageindex" />
        
        {/* Prevent caching */}
        <meta http-equiv="cache-control" content="no-cache, no-store, must-revalidate" />
        <meta http-equiv="pragma" content="no-cache" />
        <meta http-equiv="expires" content="0" />
        
        {/* Prevent translation and snippets */}
        <meta name="google" content="notranslate" />
        <meta name="google" content="nopagereadaloud" />
        
        {/* Block specific scrapers */}
        <meta name="jina" content="noindex" />
        <meta name="AhrefsBot" content="noindex" />
        
        {/* Privacy and security headers */}
        <meta name="referrer" content="no-referrer" />
        
        <title>Private Paste - {domainName}</title>
      </Helmet>
      <Header onCreateNew={() => setLocation("/")} />

      <main className="container mx-auto px-4 py-8 max-w-6xl">
        {/* Encryption Status */}
        {paste.isEncrypted && (
          <div className="mb-4 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg flex items-center gap-2">
            <Unlock className="h-4 w-4 text-green-600 dark:text-green-400" />
            <p className="text-sm text-green-800 dark:text-green-200">
              <strong>Encrypted paste:</strong> This content is securely
              encrypted. The password is included in the URL for easy sharing.
            </p>
          </div>
        )}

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
          className={`${isIframeContent ? "w-full" : "bg-card border border-border"}`}
          style={{ height: "60vh" }}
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
          <Button onClick={() => setLocation("/")} variant="outline">
            Go
          </Button>

          <div className="flex space-x-4 items-center">
            <Button variant="outline" size="sm" onClick={copyToClipboard}>
              <Copy className="h-4 w-4 mr-2" />
              Share
            </Button>
            <Button variant="outline" size="sm" onClick={handleExportPDF}>
              <Download className="h-4 w-4 mr-2" />
              Export PDF
            </Button>
            {paste.hasEditCode && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  // Include password in URL for encrypted pastes
                  const editUrl = `/edit/${slug}`;
                  const urlPassword = getPasswordFromUrl() || encryptionPassword;
                  if (paste.isEncrypted && urlPassword) {
                    setLocation(`${editUrl}#${urlPassword}`);
                  } else {
                    setLocation(editUrl);
                  }
                }}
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
