/**
 * Thanh tiêu đề + lọc KH mới / Toàn bộ (trang Retention).
 */

import { useData } from "../../context/DataContext";

function BarChartIcon() {
  return (
    <svg
      className="retention-toolbar__icon-svg"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
      />
    </svg>
  );
}

function FunnelIcon() {
  return (
    <svg
      className="retention-toolbar__funnel"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
      />
    </svg>
  );
}

export default function RetentionToolbar() {
  const { filters, updateFilter } = useData();

  const customerLabel =
    filters.customerType === "new"
      ? "Khách Hàng Mới"
      : "Toàn Bộ Khách Hàng";

  return (
    <div className="retention-toolbar">
      <div className="retention-toolbar__identity">
        <div className="retention-toolbar__icon-wrap" aria-hidden>
          <BarChartIcon />
        </div>
        <div>
          <h2 className="retention-toolbar__title">
            VARIN - Tổng Hợp - {customerLabel}
          </h2>
          <p className="retention-toolbar__subtitle">Nền tảng VARIN</p>
        </div>
      </div>

      <div className="retention-toolbar__filters">
        <div className="retention-toolbar__filter-bar">
          <span className="retention-toolbar__filter-label">
            <FunnelIcon />
            Lọc:
          </span>
          <div
            className="retention-toolbar__segment"
            role="group"
            aria-label="Loại khách hàng"
          >
            <button
              type="button"
              className={`retention-filter-btn ${filters.customerType === "new" ? "retention-filter-btn--active" : ""}`}
              onClick={() => updateFilter({ customerType: "new" })}
            >
              KH mới
            </button>
            <button
              type="button"
              className={`retention-filter-btn ${filters.customerType === "all" ? "retention-filter-btn--active" : ""}`}
              onClick={() => updateFilter({ customerType: "all" })}
            >
              Toàn bộ
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
