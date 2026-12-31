import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { useAuth } from "@/_core/hooks/useAuth";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Home from "./pages/Home";
import ProjectsManagement from "./pages/ProjectsManagement";
import BriefingCreator from "./pages/BriefingCreator";
import ContractsManagement from "./pages/ContractsManagement";
import ClientArea from "./pages/ClientArea";
import BudgetsManagement from "./pages/BudgetsManagement";
import Inicio from "./pages/Inicio";
import NewProject from "@/pages/NewProject";

function Router() {
  const { isAuthenticated, loading } = useAuth();
  const error = null;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-accent"></div>
      </div>
    );
  }
  // Login sempre acessível
  if (!isAuthenticated || error) {
    return (
      <Switch>
        <Route path="/" component={Landing} />
        <Route path="/login" component={Login} />
        <Route component={Login} />
      </Switch>
    );
  }

  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/" component={Inicio} />
      <Route path="/dashboard" component={Home} />
      <Route path="/projects" component={ProjectsManagement} />
      <Route path="/projects/new" component={NewProject} />
      <Route
        path="/briefing"
        component={() => <BriefingCreator projectId={1} />}
      />
      <Route path="/contracts" component={ContractsManagement} />
      <Route path="/client-area" component={ClientArea} />
      <Route path="/budgets" component={BudgetsManagement} />
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

// NOTE: About Theme
// - First choose a default theme according to your design style (dark or light bg), than change color palette in index.css
//   to keep consistent foreground/background color across components
// - If you want to make theme switchable, pass `switchable` ThemeProvider and use `useTheme` hook


function DemoBadge() {
  return (
    <div
      aria-label="Demonstração"
      style={{
        position: "fixed",
        top: 12,
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 9999,
        background: "#fdeed3",
        color: "#8a5a12",
        font: "700 13px/1 Arial, sans-serif",
        letterSpacing: ".14em",
        textTransform: "uppercase",
        padding: "10px 22px",
        borderRadius: 999,
        boxShadow: "0 2px 10px rgba(0,0,0,.18)",
        pointerEvents: "none",
        whiteSpace: "nowrap",
      }}
    >
      Demonstração
    </div>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark" switchable>
        <TooltipProvider>
          <Toaster />
          <DemoBadge />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}


export default App;
