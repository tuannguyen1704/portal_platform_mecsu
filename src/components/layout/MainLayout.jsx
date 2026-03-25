/**
 * Main Layout Component
 */

import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import ErrorBoundary from '../ui/ErrorBoundary';

/**
 * Layout renders Sidebar, Header, and a router Outlet.
 * Active section is derived DIRECTLY from location.pathname on every render —
 * no duplicate state that can go out of sync.
 */
export default function MainLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  // Derive section reactively — always matches current URL.
  const currentSection = location.pathname.split('/')[1] || 'overview';

  const handleSectionChange = (section) => {
    navigate(`/${section}`);
  };

  return (
    <div className="dashboard-container">
      <Sidebar
        currentSection={currentSection}
        onSectionChange={handleSectionChange}
      />

      <div className="main-content">
        <Header section={currentSection} />

        <main className="p-6">
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
