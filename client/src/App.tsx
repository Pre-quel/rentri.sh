import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { HelmetProvider } from "react-helmet-async";
import NotFound from "@/pages/not-found";
import Home from "@/pages/home";
import Paste from "@/pages/paste";
import Edit from "@/pages/edit";
import MarkdownTest from "@/pages/markdown-test";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/markdown-test" component={MarkdownTest} />
      <Route path="/edit/:slug" component={Edit} />
      <Route path="/:slug" component={Paste} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <HelmetProvider>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <TooltipProvider>
            <Toaster />
            <Router />
          </TooltipProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </HelmetProvider>
  );
}

export default App;
