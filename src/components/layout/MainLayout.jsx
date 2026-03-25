/**
 * Main Layout Component
 */

import { useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import ErrorBoundary from '../ui/ErrorBoundary';

export default function MainLayout() {
  const [currentSection, setCurrentSection] = useState('overview');
  const navigate = useNavigate();
  const location = useLocation();
  
  // Sync section with route
  const handleSectionChange = (section) => {
    setCurrentSection(section);
    navigate(`/${section}`);
  };
  
  // Get section from route
  const getSectionFromRoute = () => {
    const path = location.pathname.split('/')[1];
    return path || 'overview';
  };
  
  return (
    <div className="dashboard-container">
      <Sidebar 
        currentSection={getSectionFromRoute()} 
        onSectionChange={handleSectionChange} 
      />
      
      <div className="main-content">
        <Header section={getSectionFromRoute()} />
        
        <main className="p-6">
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
