/**
 * Sidebar Navigation Component
 */

import { useMemo } from 'react';
import { useData } from '../../context/DataContext';
import { formatDate, formatDashboardFilterSubtitle } from '../../utils/formatters';

export default function Sidebar({ currentSection, onSectionChange }) {
  const { filters } = useData();

  // Badge text đồng bộ với bộ lọc header (OverviewSalesBar / Products page)
  const badgeLabel = useMemo(
    () => formatDashboardFilterSubtitle(filters),
    [filters],
  );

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
    {
      id: 'products',
      label: 'Sản Phẩm',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
            d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
        </svg>
      ),
    },
    {
      id: 'retention',
      label: 'Retention',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
            d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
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

      {/* Badge "Thời gian báo cáo" — đồng bộ với bộ lọc header */}
      <div className="sidebar-year-filter">
        <p className="sidebar-year-label">Thời gian báo cáo</p>
        <div className="sidebar-report-badge" title={badgeLabel}>
          {badgeLabel}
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
