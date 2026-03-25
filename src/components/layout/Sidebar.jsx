/**
 * Sidebar Navigation Component
 */

import { useData } from '../../context/DataContext';
import { formatDate } from '../../utils/formatters';

export default function Sidebar({ currentSection, onSectionChange }) {
  const { filters, availableYears, updateFilter } = useData();
  
  const navItems = [
    {
      id: 'overview',
      label: 'Tổng Quan',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
            d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z" />
        </svg>
      ),
    },
  ];
  
  return (
    <aside className="sidebar">
      {/* Brand */}
      <div className="sidebar-brand">
        <h1>
          <div className="logo-icon">
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
            </svg>
          </div>
          <span>VARIN</span>
        </h1>
      </div>
      
      {/* Year Filter */}
      <div className="sidebar-year-filter">
        <div className="label">Thời gian báo cáo</div>
        <div className="year-btn-group">
          {availableYears.map(year => (
            <button
              key={year}
              className={`sidebar-year-btn ${filters.year === year ? 'active' : ''}`}
              onClick={() => updateFilter({ year })}
            >
              {year}
            </button>
          ))}
        </div>
      </div>
      
      {/* Navigation */}
      <nav className="sidebar-nav">
        <div className="nav-label">Báo cáo</div>
        
        {navItems.map(item => (
          <div
            key={item.id}
            className={`nav-item ${currentSection === item.id ? 'active' : ''}`}
            onClick={() => onSectionChange(item.id)}
          >
            {item.icon}
            <span>{item.label}</span>
          </div>
        ))}
      </nav>
      
      {/* Footer */}
      <div className="sidebar-footer">
        <div className="footer-content">
          <div>
            Cập nhật: <span className="update-time">
              {formatDate(new Date(), 'short')}
            </span> | v2.0
          </div>
        </div>
      </div>
    </aside>
  );
}
