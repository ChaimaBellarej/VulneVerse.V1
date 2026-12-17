import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Index from "./pages/Index";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import AppLayout from "./components/app/AppLayout";
import SessionProvider from "./auth/SessionProvider";
import { GraphQLRequestError } from "./lib/graphql/client";
import RequireSession from "./auth/RequireSession";

import Dashboard from "./pages/app/Dashboard";
import Projects from "./pages/app/Projects";
import NewProject from "./pages/app/NewProject";
import ProjectDetail from "./pages/app/ProjectDetail";
import Dependencies from "./pages/app/Dependencies";
import NewDependency from "./pages/app/NewDependency";
import DependencyDetail from "./pages/app/DependencyDetail";
import AppNotFound from "./pages/app/AppNotFound";
import AnalysisCenter from "./pages/app/AnalysisCenter";
import Vulnerabilities from "./pages/app/Vulnerabilities";
import DependencyAnalysis from "./pages/app/DependencyAnalysis";
import ProjectAnalysis from "./pages/app/ProjectAnalysis";
import SmartFix from "./pages/app/SmartFix";
import ImportPom from "./pages/app/ImportPom";
import Profile from "./pages/app/Profile";
import NotFound from "./pages/NotFound";
import ScrollToTop from "./components/ScrollToTop";
import SkipLink from "./components/SkipLink";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Retry only a dropped connection once; refusals (session, not found, validation) are final.
      retry: (failureCount, error) => error instanceof GraphQLRequestError && error.kind === "network" && failureCount < 1,
      staleTime: 30_000,
    },
    mutations: { retry: false },
  },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <SessionProvider>
          <ScrollToTop />
          <SkipLink />
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route element={<RequireSession />}>
              <Route element={<AppLayout />}>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/import-pom" element={<Navigate to="/projects" replace />} />
                <Route path="/import-pom/*" element={<AppNotFound />} />
                <Route path="/projects" element={<Projects />} />
                <Route path="/projects/new" element={<NewProject />} />
                <Route path="/projects/:projectId" element={<ProjectDetail />} />
                <Route path="/projects/:projectId/dependencies/new" element={<NewDependency />} />
                <Route path="/projects/:projectId/dependencies/:dependencyId" element={<DependencyDetail />} />
                <Route path="/projects/:projectId/pom" element={<ImportPom />} />
                <Route path="/projects/:projectId/smartfix" element={<SmartFix />} />
                <Route path="/projects/:projectId/analysis" element={<ProjectAnalysis />} />
                <Route path="/dependencies" element={<Dependencies />} />
                <Route path="/analyses" element={<AnalysisCenter />} />
                <Route path="/analyses/dependency" element={<DependencyAnalysis />} />
                <Route path="/analyses/*" element={<AppNotFound />} />
                <Route path="/vulnerabilities" element={<Vulnerabilities />} />
                <Route path="/vulnerabilities/*" element={<AppNotFound />} />
                <Route path="/smartfix" element={<SmartFix />} />
                <Route path="/smartfix/*" element={<AppNotFound />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/profile/*" element={<AppNotFound />} />
                <Route path="/projects/*" element={<AppNotFound />} />
                <Route path="/dependencies/*" element={<AppNotFound />} />
              </Route>
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </SessionProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
