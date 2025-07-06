import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import Header from "@/components/header";
import Editor from "@/components/editor";
import MDXPreview from "@/components/mdx-preview";
import VersionHistory from "@/components/version-history";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { AlertCircle, History } from "@/lib/icons";
import { Card, CardContent } from "@/components/ui/card";
import { decryptContent, encryptContent, getPasswordFromUrl } from "@/lib/crypto";
import type { Paste } from "@shared/schema";

export default function EditPage() {
  const { slug } = useParams<{ slug: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"text" | "preview" | "history">("text");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [editCode, setEditCode] = useState("");
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [decryptionPassword, setDecryptionPassword] = useState("");
  const [isDecrypted, setIsDecrypted] = useState(false);
  const [needsDecryption, setNeedsDecryption] = useState(false);

  const {
    data: paste,
    isLoading,
    error,
  } = useQuery<Paste>({
    queryKey: [`/api/pastes/${slug}`],
    enabled: !!slug,
  });

  const updatePasteMutation = useMutation({
    mutationFn: async (data: {
      title?: string;
      content: string;
      editCode: string;
    }) => {
      const response = await apiRequest("PUT", `/api/pastes/${slug}`, data);
      return response.json() as Promise<Paste>;
    },
    onSuccess: (updatedPaste) => {
      toast({
        title: "Paste updated successfully!",
        description: `Your paste has been updated.`,
      });
      queryClient.invalidateQueries({ queryKey: [`/api/pastes/${slug}`] });
      
      // Include password in URL for encrypted pastes
      let redirectUrl = `/${updatedPaste.slug}`;
      if (paste?.isEncrypted && paste?.encryptionType === 'client' && decryptionPassword) {
        redirectUrl += `#${decryptionPassword}`;
      }
      setLocation(redirectUrl);
    },
    onError: (error) => {
      toast({
        title: "Error updating paste",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  useEffect(() => {
    if (paste && isAuthorized) {
      if (paste.isEncrypted) {
        // Server-side encrypted pastes are already decrypted by the server
        if (paste.encryptionType === 'server') {
          setTitle(paste.title || "");
          setContent(paste.content);
          setIsDecrypted(true);
          setNeedsDecryption(false);
        } else {
          // Client-side encrypted pastes need password
          setNeedsDecryption(true);
          const urlPassword = getPasswordFromUrl();
          if (urlPassword) {
            setDecryptionPassword(urlPassword);
            handleDecryption(urlPassword);
          }
        }
      } else {
        setTitle(paste.title || "");
        setContent(paste.content);
        setIsDecrypted(true);
      }
    }
  }, [paste, isAuthorized]);

  const handleDecryption = (password?: string) => {
    if (!paste || !paste.isEncrypted) return;
    
    const passwordToUse = password || decryptionPassword;
    if (!passwordToUse) {
      toast({
        title: "Password required",
        description: "Please enter the password to decrypt this paste.",
        variant: "destructive",
      });
      return;
    }

    try {
      const decryptedTitle = paste.title ? decryptContent({
        encryptedContent: paste.title,
        iv: paste.encryptionIv!,
        salt: paste.encryptionSalt!,
        password: passwordToUse,
      }) : "";

      const decryptedContent = decryptContent({
        encryptedContent: paste.content,
        iv: paste.encryptionIv!,
        salt: paste.encryptionSalt!,
        password: passwordToUse,
      });

      if (decryptedContent === null) {
        toast({
          title: "Decryption failed",
          description: "Invalid password or corrupted data.",
          variant: "destructive",
        });
        return;
      }

      setTitle(decryptedTitle || "");
      setContent(decryptedContent);
      setIsDecrypted(true);
      setNeedsDecryption(false);
    } catch (error) {
      toast({
        title: "Decryption error",
        description: "Failed to decrypt the paste content.",
        variant: "destructive",
      });
    }
  };

  const handleAuth = () => {
    if (!editCode.trim()) {
      toast({
        title: "Edit code required",
        description: "Please enter the edit code for this paste.",
        variant: "destructive",
      });
      return;
    }
    setIsAuthorized(true);
  };

  const handleUpdate = () => {
    if (!content.trim()) {
      toast({
        title: "Content required",
        description: "Please enter some content before saving.",
        variant: "destructive",
      });
      return;
    }

    if (!editCode.trim()) {
      toast({
        title: "Edit code required",
        description: "Please enter the edit code to update this paste.",
        variant: "destructive",
      });
      return;
    }

    let finalTitle = title.trim() || undefined;
    let finalContent = content.trim();

    // If this is a client-encrypted paste, re-encrypt the content
    if (paste?.isEncrypted && paste?.encryptionType === 'client' && decryptionPassword) {
      try {
        if (finalTitle) {
          const encryptedTitle = encryptContent(finalTitle, decryptionPassword);
          finalTitle = encryptedTitle.encryptedContent;
        }
        
        const encryptedContent = encryptContent(finalContent, decryptionPassword);
        finalContent = encryptedContent.encryptedContent;
      } catch (error) {
        toast({
          title: "Encryption error",
          description: "Failed to encrypt the updated content.",
          variant: "destructive",
        });
        return;
      }
    }
    // Server-encrypted pastes don't need client-side re-encryption

    updatePasteMutation.mutate({
      title: finalTitle,
      content: finalContent,
      editCode: editCode.trim(),
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header onCreateNew={() => setLocation("/")} />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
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
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <Card className="max-w-md mx-auto">
            <CardContent className="pt-6">
              <div className="flex mb-4 gap-2">
                <AlertCircle className="h-8 w-8 text-destructive" />
                <h1 className="text-2xl font-bold text-foreground">
                  Paste Not Found
                </h1>
              </div>
              <p className="mt-4 text-sm text-muted-foreground mb-4">
                The paste you're trying to edit doesn't exist or may have been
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

  // Show decryption screen for encrypted pastes
  if (needsDecryption && !isDecrypted) {
    return (
      <div className="min-h-screen bg-background">
        <Header onCreateNew={() => setLocation("/")} />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <Card className="max-w-md mx-auto">
            <CardContent className="pt-6">
              <h1 className="text-2xl font-bold text-foreground mb-4">
                🔒 Decrypt Paste
              </h1>
              <p className="text-sm text-muted-foreground mb-4">
                This paste is encrypted. Enter the password to decrypt and edit it.
              </p>
              <div className="space-y-4">
                <Input
                  placeholder="Enter decryption password"
                  value={decryptionPassword}
                  onChange={(e) => setDecryptionPassword(e.target.value)}
                  type="password"
                  onKeyDown={(e) => e.key === "Enter" && handleDecryption()}
                />
                <div className="flex gap-2">
                  <Button onClick={() => handleDecryption()} className="flex-1">
                    Decrypt
                  </Button>
                  <Button
                    onClick={() => setLocation(`/${slug}`)}
                    variant="outline"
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

  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-background">
        <Header onCreateNew={() => setLocation("/")} />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <Card className="max-w-md mx-auto">
            <CardContent className="pt-6">
              <h1 className="text-2xl font-bold text-foreground mb-4">
                Edit Paste
              </h1>
              <p className="text-sm text-muted-foreground mb-4">
                This paste requires an edit code to modify. Please enter the
                edit code below.
              </p>
              <div className="space-y-4">
                <Input
                  placeholder="Enter edit code"
                  value={editCode}
                  onChange={(e) => setEditCode(e.target.value)}
                  type="password"
                  onKeyDown={(e) => e.key === "Enter" && handleAuth()}
                />
                <div className="flex gap-2">
                  <Button onClick={handleAuth} className="flex-1">
                    Authenticate
                  </Button>
                  <Button
                    onClick={() => setLocation(`/${slug}`)}
                    variant="outline"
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

  return (
    <div className="min-h-screen bg-background">
      <Header onCreateNew={() => setLocation("/")} />
      
      <main className="container mx-auto px-4 py-8 max-w-4xl">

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
              className={`py-2 text-sm font-medium border-b-2 transition-colors flex items-center gap-1 ${
                activeTab === "history"
                  ? "border-secondary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
              onClick={() => setActiveTab("history")}
              role="tab"
            >
              <History className="h-4 w-4" />
              History
            </button>
          </nav>
        </div>

        {/* Encryption Status */}
        {paste?.isEncrypted && (
          <div className="mb-4 p-3 bg-primary/10 border border-primary/20 rounded">
            <p className="text-sm text-primary">
              🔒 <strong>Encrypted paste:</strong> Content is decrypted for editing and will be re-encrypted when saved.
            </p>
          </div>
        )}

        {/* Content Area */}
        <div className={`${activeTab === "history" ? "bg-transparent" : "bg-card border border-border"} min-h-[500px]`}>
          {/* Text Tab - Editor */}
          {activeTab === "text" && (
            <Editor content={content} onChange={setContent} />
          )}

          {/* Preview Tab */}
          {activeTab === "preview" && <MDXPreview content={content} />}

          {/* History Tab */}
          {activeTab === "history" && isAuthorized && (
            <VersionHistory
              slug={slug!}
              editCode={editCode}
              currentVersion={paste?.versionCount}
              onVersionRollback={() => {
                // Refresh the paste data after rollback
                queryClient.invalidateQueries({ queryKey: [`/api/pastes/${slug}`] });
                setActiveTab("text"); // Switch back to text tab after rollback
                toast({
                  title: "Paste Updated",
                  description: "The page will reload with the rolled-back content.",
                });
                // Reload the page to show the rolled-back content
                setTimeout(() => window.location.reload(), 1000);
              }}
            />
          )}
        </div>

        {/* Bottom Actions */}
        <div className="mt-6 flex justify-between items-center">
          <Button
            onClick={handleUpdate}
            disabled={updatePasteMutation.isPending || !content.trim()}
            variant="outline"
          >
            {updatePasteMutation.isPending ? "Updating..." : "Go"}
          </Button>

          <div className="flex space-x-4 items-center">
            <span className="text-sm text-muted-foreground py-2">Editing: /{slug}</span>
            <Button
              onClick={() => setLocation(`/${slug}`)}
              variant="outline"
            >
              Cancel
            </Button>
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
            Rentri.sh - Markdown Paste Bin
          </div>
        </div>
      </main>
    </div>
  );
}
