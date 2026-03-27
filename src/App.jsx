import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

// Layout wrapper
import MainLayout from "./components/layout/MainLayout";
import { ErrorBoundary } from "./components/ui/ErrorBoundary";

// Pages
import Overview from "./pages/Overview";
import Products from "./pages/Products";
import Retention from "./pages/Retention";

// Global Styles
import "./styles/main.scss";

function App() {
  return (
    <Router>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<Navigate to="/overview" replace />} />
          <Route path="/overview" element={<ErrorBoundary><Overview /></ErrorBoundary>} />
          <Route path="/products" element={<ErrorBoundary><Products /></ErrorBoundary>} />
          <Route path="/retention" element={<ErrorBoundary><Retention /></ErrorBoundary>} />
        </Route>
        <Route
          path="*"
          element={<div className="p-10">404 - Page Not Found</div>}
        />
      </Routes>
    </Router>
  );
}

export default App;
