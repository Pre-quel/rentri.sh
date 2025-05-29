import { useParams, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import Header from "@/components/header";
import MDXPreview from "@/components/mdx-preview";
import { useToast } from "@/hooks/use-toast";
import { Copy, AlertCircle, Edit, Download } from "lucide-react";
import { exportToPDF } from "@/lib/pdf-export";
import type { Paste } from "@shared/schema";

export default function PastePage() {
  const { slug } = useParams<{ slug: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const { data: paste, isLoading, error } = useQuery<Paste>({
    queryKey: [`/api/pastes/${slug}`],
    enabled: !!slug,
  });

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
        description: "Please copy the URL manually from your browser's address bar.",
        variant: "destructive",
      });
    }
  };

  const handleExportPDF = async () => {
    try {
      const contentElement = document.getElementById('paste-content');
      if (!contentElement) {
        throw new Error('Content not found');
      }
      
      const filename = paste?.title 
        ? paste.title.replace(/[^a-z0-9]/gi, '-').toLowerCase()
        : `paste-${slug}`;
        
      await exportToPDF(contentElement, filename);
      
      toast({
        title: "PDF exported successfully!",
        description: "Your paste has been downloaded as a PDF file.",
      });
    } catch (error) {
      toast({
        title: "Export failed",
        description: "There was an error exporting your paste to PDF. Please try again.",
        variant: "destructive",
      });
    }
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
                The paste you're looking for doesn't exist or may have been removed.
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

  const formattedDate = new Date(paste.createdAt).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  return (
    <div className="min-h-screen bg-background">
      <Header onCreateNew={() => setLocation("/")} />
      
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Paste Header */}
        <div className="mb-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              {paste.title && (
                <h1 className="text-3xl font-bold text-primary mb-2">{paste.title}</h1>
              )}
              <div className="flex items-center space-x-4 text-sm text-muted-foreground">
                <span>Created {formattedDate}</span>
                <span>•</span>
                <span>{paste.content.split('\n').length} lines</span>
                <span>•</span>
                <span>{paste.content.length} characters</span>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Button 
                variant="outline" 
                size="sm"
                onClick={copyToClipboard}
                className="flex items-center space-x-2"
              >
                <Copy className="h-4 w-4" />
                <span>Share</span>
              </Button>
              <Button 
                variant="outline" 
                size="sm"
                onClick={handleExportPDF}
                className="flex items-center space-x-2"
              >
                <Download className="h-4 w-4" />
                <span>Export PDF</span>
              </Button>
              {paste.editCode && (
                <Button 
                  variant="outline"
                  size="sm"
                  onClick={() => setLocation(`/edit/${slug}`)}
                  className="flex items-center space-x-2"
                >
                  <Edit className="h-4 w-4" />
                  <span>Edit</span>
                </Button>
              )}
              <Button 
                size="sm"
                onClick={() => setLocation("/")}
                className="bg-secondary hover:bg-secondary/90"
              >
                Create New
              </Button>
            </div>
          </div>
        </div>

        {/* Paste Content */}
        <Card>
          <CardContent className="p-0" id="paste-content">
            <MDXPreview content={paste.content} />
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
