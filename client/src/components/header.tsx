import { Button } from "@/components/ui/button";
import { FileCode, Plus } from "@/lib/icons";
import { ThemeToggle } from "@/components/theme-toggle";

interface HeaderProps {
  onCreateNew: () => void;
}

export default function Header({ onCreateNew }: HeaderProps) {
  // Get the current domain name
  const domainName = typeof window !== 'undefined' ? window.location.hostname : 'rentri.sh';
  
  return (
    <header className="bg-background border-b border-border sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <div className="flex items-center space-x-3">
            <span className="text-xl font-bold text-secondary">{domainName}</span>
          </div>

         
         

          {/* Theme Toggle and Create Button */}
          <div className="flex items-center space-x-3">
            <Button
              onClick={onCreateNew}
              size="sm"
              variant="ghost"
              className="flex items-center gap-2"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">New Paste</span>
            </Button>
            <ThemeToggle />
          </div>
        </div>
      </div>
    </header>
  );
}
