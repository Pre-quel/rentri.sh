import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import Header from "@/components/header";
import Editor from "@/components/editor";
import MDXPreview from "@/components/mdx-preview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { AlertCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import type { Paste } from "@shared/schema";

export default function EditPage() {
  const { slug } = useParams<{ slug: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"text" | "preview">("text");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [editCode, setEditCode] = useState("");
  const [isAuthorized, setIsAuthorized] = useState(false);

  const { data: paste, isLoading, error } = useQuery<Paste>({
    queryKey: [`/api/pastes/${slug}`],
    enabled: !!slug,
  });

  const updatePasteMutation = useMutation({
    mutationFn: async (data: { title?: string; content: string; editCode: string }) => {
      const response = await apiRequest("PUT", `/api/pastes/${slug}`, data);
      return response.json() as Promise<Paste>;
    },
    onSuccess: (updatedPaste) => {
      toast({
        title: "Paste updated successfully!",
        description: `Your paste has been updated.`,
      });
      queryClient.invalidateQueries({ queryKey: [`/api/pastes/${slug}`] });
      setLocation(`/${updatedPaste.slug}`);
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
    if (paste) {
      setTitle(paste.title || "");
      setContent(paste.content);
    }
  }, [paste]);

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

    updatePasteMutation.mutate({
      title: title.trim() || undefined,
      content: content.trim(),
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
                <h1 className="text-2xl font-bold text-foreground">Paste Not Found</h1>
              </div>
              <p className="mt-4 text-sm text-muted-foreground mb-4">
                The paste you're trying to edit doesn't exist or may have been removed.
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

  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-background">
        <Header onCreateNew={() => setLocation("/")} />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <Card className="max-w-md mx-auto">
            <CardContent className="pt-6">
              <h1 className="text-2xl font-bold text-foreground mb-4">Edit Paste</h1>
              <p className="text-sm text-muted-foreground mb-4">
                This paste requires an edit code to modify. Please enter the edit code below.
              </p>
              <div className="space-y-4">
                <Input
                  placeholder="Enter edit code"
                  value={editCode}
                  onChange={(e) => setEditCode(e.target.value)}
                  type="password"
                  onKeyDown={(e) => e.key === 'Enter' && handleAuth()}
                />
                <div className="flex gap-2">
                  <Button onClick={handleAuth} className="flex-1">
                    Authenticate
                  </Button>
                  <Button onClick={() => setLocation(`/${slug}`)} variant="outline">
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
                Editing: /{slug}
              </span>
              <span className="text-sm text-muted-foreground">
                {content.split('\n').length} lines • {content.length} characters
              </span>
            </div>
            <div className="flex gap-2">
              <Button 
                onClick={() => setLocation(`/${slug}`)}
                variant="outline"
              >
                Cancel
              </Button>
              <Button 
                onClick={handleUpdate}
                disabled={updatePasteMutation.isPending || !content.trim()}
                className="bg-secondary hover:bg-secondary/90"
              >
                {updatePasteMutation.isPending ? "Updating..." : "Update Paste"}
              </Button>
            </div>
          </div>
        </div>

        <div className="bg-card rounded-lg border border-border overflow-hidden">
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
            </nav>
          </div>

          <div className="lg:grid lg:grid-cols-2 lg:divide-x lg:divide-border min-h-[600px]">
            <div className={`${activeTab === "preview" ? 'hidden lg:block' : 'block'}`}>
              <Editor 
                content={content}
                onChange={setContent}
              />
            </div>
            <div className={`${activeTab === "text" ? 'hidden lg:block' : 'block'}`}>
              <MDXPreview content={content} />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}