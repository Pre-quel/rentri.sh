import { useState } from "react";
import { Lock, Unlock, AlertCircle } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { decryptContent } from "@/lib/crypto";

interface DecryptDialogProps {
  title?: string;
  description?: string;
  encryptedContent: string;
  encryptedTitle?: string | null;
  iv: string;
  salt: string;
  onSuccess: (decryptedContent: string, decryptedTitle?: string | null) => void;
  onCancel: () => void;
  initialPassword?: string;
}

export function DecryptDialog({
  title = "Encrypted Paste",
  description = "This paste is encrypted and requires a password to view.",
  encryptedContent,
  encryptedTitle,
  iv,
  salt,
  onSuccess,
  onCancel,
  initialPassword = "",
}: DecryptDialogProps) {
  const [password, setPassword] = useState(initialPassword);
  const [error, setError] = useState<string | null>(null);
  const [isDecrypting, setIsDecrypting] = useState(false);
  const { toast } = useToast();

  const handleDecrypt = async () => {
    if (!password.trim()) {
      setError("Please enter a password.");
      return;
    }

    setIsDecrypting(true);
    setError(null);

    try {
      // Decrypt content
      const decryptedContent = decryptContent({
        encryptedContent,
        iv,
        salt,
        password: password.trim(),
      });

      if (!decryptedContent) {
        setError("Invalid password. Please check your password and try again.");
        setIsDecrypting(false);
        return;
      }

      // Decrypt title if provided
      let decryptedTitle: string | null = null;
      if (encryptedTitle) {
        decryptedTitle = decryptContent({
          encryptedContent: encryptedTitle,
          iv,
          salt,
          password: password.trim(),
        });
      }

      // Success
      toast({
        title: "Decryption successful",
        description: "The content has been decrypted.",
      });
      
      onSuccess(decryptedContent, decryptedTitle);
    } catch (err) {
      setError("Failed to decrypt. The password may be incorrect.");
    } finally {
      setIsDecrypting(false);
    }
  };

  return (
    <Card className="max-w-md mx-auto">
      <CardContent className="pt-6">
        <div className="flex mb-4 gap-2 items-center">
          <Lock className="h-6 w-6 text-secondary" />
          <h1 className="text-xl font-bold text-foreground">{title}</h1>
        </div>

        <p className="text-sm text-muted-foreground mb-4">{description}</p>

        {error && (
          <Alert variant="destructive" className="mb-4">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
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
              onKeyDown={(e) => e.key === 'Enter' && handleDecrypt()}
              className="bg-background border-border"
              disabled={isDecrypting}
            />
          </div>

          <div className="flex space-x-2">
            <Button
              onClick={handleDecrypt}
              className="flex-1"
              disabled={isDecrypting}
            >
              <Unlock className="h-4 w-4 mr-2" />
              {isDecrypting ? "Decrypting..." : "Decrypt"}
            </Button>
            <Button
              variant="outline"
              onClick={onCancel}
              disabled={isDecrypting}
            >
              Cancel
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}