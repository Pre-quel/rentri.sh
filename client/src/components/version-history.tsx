import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { formatDate } from "@/lib/utils";
import { History, RotateCcw, Eye, Clock, GitBranch, FileText } from "lucide-react";

interface PasteVersion {
  id: number;
  versionNumber: number;
  title?: string;
  content: string;
  changeDescription?: string;
  createdAt: string;
  hasEncryption: boolean;
}

interface VersionHistoryProps {
  slug: string;
  editCode: string;
  currentVersion?: number;
  onVersionRollback?: () => void;
}

export default function VersionHistory({ slug, editCode, currentVersion, onVersionRollback }: VersionHistoryProps) {
  const [selectedVersion, setSelectedVersion] = useState<PasteVersion | null>(null);
  const [showRollbackDialog, setShowRollbackDialog] = useState(false);
  const [rollbackDescription, setRollbackDescription] = useState("");
  const [showVersionContent, setShowVersionContent] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch version history
  const { data: versions, isLoading: versionsLoading, error: versionsError } = useQuery({
    queryKey: [`/api/pastes/${slug}/versions`],
    queryFn: async () => {
      const response = await apiRequest("POST", `/api/pastes/${slug}/versions`, { editCode });
      return response.json() as Promise<PasteVersion[]>;
    },
    enabled: !!slug && !!editCode,
  });

  // Fetch specific version content
  const { data: versionContent, isLoading: contentLoading } = useQuery({
    queryKey: [`/api/pastes/${slug}/versions/${selectedVersion?.versionNumber}`],
    queryFn: async () => {
      if (!selectedVersion) return null;
      
      const response = await apiRequest("POST", `/api/pastes/${slug}/versions/${selectedVersion.versionNumber}`, { editCode });
      return response.json() as Promise<PasteVersion>;
    },
    enabled: !!selectedVersion && showVersionContent,
  });

  // Rollback mutation
  const rollbackMutation = useMutation({
    mutationFn: async ({ versionNumber, changeDescription }: { versionNumber: number; changeDescription?: string }) => {
      const response = await apiRequest("POST", `/api/pastes/${slug}/rollback`, {
        editCode,
        versionNumber,
        changeDescription,
      });

      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Rollback Successful",
        description: data.message || `Rolled back to version ${selectedVersion?.versionNumber}`,
      });
      
      // Invalidate cache to refresh data
      queryClient.invalidateQueries({ queryKey: [`/api/pastes/${slug}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/pastes/${slug}/versions`] });
      
      // Close dialog and notify parent
      setShowRollbackDialog(false);
      setRollbackDescription("");
      onVersionRollback?.();
    },
    onError: (error) => {
      toast({
        title: "Rollback Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleRollback = () => {
    if (!selectedVersion) return;
    
    rollbackMutation.mutate({
      versionNumber: selectedVersion.versionNumber,
      changeDescription: rollbackDescription || undefined,
    });
  };

  const handleViewVersion = (version: PasteVersion) => {
    setSelectedVersion(version);
    setShowVersionContent(true);
  };

  if (versionsError) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="text-center text-muted-foreground">
            <History className="h-8 w-8 mx-auto mb-2" />
            <p>Unable to load version history</p>
            <p className="text-sm mt-1">Make sure you have the correct edit code</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GitBranch className="h-5 w-5" />
            Version History
          </CardTitle>
        </CardHeader>
        <CardContent>
          {versionsLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse">
                  <div className="h-4 bg-muted rounded w-3/4 mb-2" />
                  <div className="h-3 bg-muted rounded w-1/2" />
                </div>
              ))}
            </div>
          ) : versions && versions.length > 0 ? (
            <ScrollArea className="h-[400px]">
              <div className="space-y-4">
                {versions.map((version, index) => (
                  <div key={version.id}>
                    <div className="flex items-start justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge variant={version.versionNumber === currentVersion ? "default" : "outline"}>
                            v{version.versionNumber}
                          </Badge>
                          {version.versionNumber === currentVersion && (
                            <Badge variant="secondary">Current</Badge>
                          )}
                          {version.hasEncryption && (
                            <Badge variant="outline" className="text-xs">
                              Encrypted
                            </Badge>
                          )}
                        </div>
                        
                        {version.title && (
                          <p className="font-medium text-sm mb-1 truncate">
                            {version.title}
                          </p>
                        )}
                        
                        {version.changeDescription && (
                          <p className="text-muted-foreground text-sm mb-2">
                            {version.changeDescription}
                          </p>
                        )}
                        
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          {formatDate(version.createdAt)}
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-1 ml-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleViewVersion(version)}
                          className="h-8 w-8 p-0"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        
                        {version.versionNumber !== currentVersion && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setSelectedVersion(version);
                              setShowRollbackDialog(true);
                            }}
                            className="h-8 w-8 p-0"
                          >
                            <RotateCcw className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                    
                    {index < versions.length - 1 && <Separator className="my-2" />}
                  </div>
                ))}
              </div>
            </ScrollArea>
          ) : (
            <div className="text-center text-muted-foreground py-8">
              <History className="h-8 w-8 mx-auto mb-2" />
              <p>No version history available</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Version Content Dialog */}
      <Dialog open={showVersionContent} onOpenChange={setShowVersionContent}>
        <DialogContent className="max-w-4xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Version {selectedVersion?.versionNumber} Content
            </DialogTitle>
            <DialogDescription>
              {selectedVersion?.changeDescription && (
                <span className="block mt-1">{selectedVersion.changeDescription}</span>
              )}
              <span className="text-xs text-muted-foreground">
                Created: {selectedVersion && formatDate(selectedVersion.createdAt)}
              </span>
            </DialogDescription>
          </DialogHeader>
          
          <div className="flex-1 min-h-0">
            {contentLoading ? (
              <div className="flex items-center justify-center h-32">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : versionContent ? (
              <ScrollArea className="h-[400px] border rounded-md p-4">
                <pre className="whitespace-pre-wrap text-sm font-mono">
                  {versionContent.content}
                </pre>
              </ScrollArea>
            ) : (
              <div className="text-center text-muted-foreground py-8">
                <p>Unable to load version content</p>
              </div>
            )}
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowVersionContent(false)}>
              Close
            </Button>
            {selectedVersion && selectedVersion.versionNumber !== currentVersion && (
              <Button
                onClick={() => {
                  setShowVersionContent(false);
                  setShowRollbackDialog(true);
                }}
              >
                <RotateCcw className="h-4 w-4 mr-2" />
                Rollback to This Version
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rollback Confirmation Dialog */}
      <Dialog open={showRollbackDialog} onOpenChange={setShowRollbackDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Version Rollback</DialogTitle>
            <DialogDescription>
              This will restore your paste to version {selectedVersion?.versionNumber} and create a new version with the rolled-back content.
              This action cannot be undone, but you can always rollback to any previous version.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div>
              <Label htmlFor="rollback-description">Change Description (Optional)</Label>
              <Textarea
                id="rollback-description"
                placeholder="Describe why you're rolling back..."
                value={rollbackDescription}
                onChange={(e) => setRollbackDescription(e.target.value)}
                className="mt-1"
                maxLength={500}
              />
              <p className="text-xs text-muted-foreground mt-1">
                {rollbackDescription.length}/500 characters
              </p>
            </div>
          </div>
          
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setShowRollbackDialog(false);
                setRollbackDescription("");
              }}
              disabled={rollbackMutation.isPending}
            >
              Cancel
            </Button>
            <Button 
              onClick={handleRollback}
              disabled={rollbackMutation.isPending}
            >
              {rollbackMutation.isPending ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Rolling Back...
                </>
              ) : (
                <>
                  <RotateCcw className="h-4 w-4 mr-2" />
                  Confirm Rollback
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}