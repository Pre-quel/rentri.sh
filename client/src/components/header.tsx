import { Button } from "@/components/ui/button";
import { FileCode, Plus } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";

interface HeaderProps {
  onCreateNew: () => void;
}

export default function Header({ onCreateNew }: HeaderProps) {
  return (
    <header className="bg-background border-b border-border sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-gradient-to-br from-secondary to-blue-600 rounded-lg flex items-center justify-center">
              <FileCode className="text-white text-sm" size={16} />
            </div>
            <span className="text-xl font-bold text-secondary">slug.ss</span>
          </div>

          {/* Navigation */}
          <nav className="hidden sm:flex items-center space-x-6">
            <a
              href="https://mdxjs.com/docs/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-foreground hover:text-secondary transition-colors"
            >
              Documentation
            </a>
            <a
              href="https://mdxjs.com/playground/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-foreground hover:text-secondary transition-colors"
            >
              Examples
            </a>
            <a
              href="https://github.com/mdx-js/mdx"
              target="_blank"
              rel="noopener noreferrer"
              className="text-foreground hover:text-secondary transition-colors"
            >
              About
            </a>
          </nav>

          {/* Theme Toggle and Create Button */}
          <div className="flex items-center space-x-3">
            <ThemeToggle />
            <Button
              onClick={onCreateNew}
              className="bg-secondary hover:bg-secondary/90 text-white"
            >
              <Plus className="mr-2 h-4 w-4" />
              New Paste
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}
