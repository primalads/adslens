import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import AppShell from "@/components/AppShell";
import primalLogo from "@/assets/primal-ads-logo.jpg";
import NotFound from "@/pages/NotFound";
import GoogleAdsDetailPage from "@/features/google-ads/GoogleAdsDetailPage";
import GoogleAdsPage from "@/features/google-ads/GoogleAdsPage";
import { GoogleAdsProvider } from "@/features/google-ads/GoogleAdsContext";
import { Route, Router as WouterRouter, Switch } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";

function GoogleAdsRoute() {
  return (
    <AppShell activePath="/" title="Google Ads" brand="Primal Ads Metrik" logoSrc={primalLogo}>
      <GoogleAdsPage />
    </AppShell>
  );
}

function DetailRoute() {
  return <AppShell activePath="/detalhamento" title="Detalhamento"><GoogleAdsDetailPage /></AppShell>;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={GoogleAdsRoute} />
      <Route path="/detalhamento" component={DetailRoute} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <GoogleAdsProvider>
      <ErrorBoundary>
        <ThemeProvider defaultTheme="light">
          <TooltipProvider>
            <Toaster />
            <WouterRouter hook={useHashLocation}>
              <Router />
            </WouterRouter>
          </TooltipProvider>
        </ThemeProvider>
      </ErrorBoundary>
    </GoogleAdsProvider>
  );
}

export default App;
