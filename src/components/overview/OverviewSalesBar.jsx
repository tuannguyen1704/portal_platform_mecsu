/**
 * Một hàng: tiêu đề + Tháng/Quý/Năm + datebox (+ Loại KH khi variant overview).
 * variant "products": giống Tổng Quan nhưng có nhãn "Báo cáo theo:" và không có Loại KH.
 */

import { useData } from "../../context/DataContext";
import { formatPeriod } from "../../utils/formatters";
import { buildPeriodTypeChangePayload } from "../../utils/periodFilters";

/**
 * @param {{ variant?: "overview" | "products" }} props
 */
export default function OverviewSalesBar({ variant = "overview" }) {
  const isProducts = variant === "products";
  const { filters, allAvailablePeriods, indexManager, updateFilter } =
    useData();

  const handlePeriodTypeChange = (periodType) => {
    updateFilter(
      buildPeriodTypeChangePayload(indexManager, filters, periodType),
    );
  };

  return (
    <div className="overview-sales-bar">
      <h2 className="overview-sales-bar__title">
        <span className="overview-sales-bar__icon" aria-hidden>
          {isProducts ? "📦" : "📊"}
        </span>
        {isProducts ? "Sản Phẩm & Danh Mục" : "Tổng Quan Doanh Số"}
      </h2>

      <div className="overview-sales-bar__filters">
        {isProducts && (
          <span className="overview-sales-bar__label overview-sales-bar__report-label">
            Báo cáo theo:
          </span>
        )}
        <div className="overview-sales-bar__segment bg-white border border-slate-200 p-1 rounded-lg flex text-sm font-medium shadow-sm">
          <button
            type="button"
            className={`global-period-type-btn overview-period-btn px-3 py-1.5 rounded-md ${
              filters.periodType === "month" ? "active" : ""
            }`}
            onClick={() => handlePeriodTypeChange("month")}
          >
            Tháng
          </button>
          <button
            type="button"
            className={`global-period-type-btn overview-period-btn px-3 py-1.5 rounded-md ${
              filters.periodType === "quarter" ? "active" : ""
            }`}
            onClick={() => handlePeriodTypeChange("quarter")}
          >
            Quý
          </button>
          <button
            type="button"
            className={`global-period-type-btn overview-period-btn px-3 py-1.5 rounded-md ${
              filters.periodType === "year" ? "active" : ""
            }`}
            onClick={() => handlePeriodTypeChange("year")}
          >
            Năm
          </button>
        </div>

        <select
          value={filters.periodValue || ""}
          onChange={(e) => {
            const v = e.target.value;
            const y = /^\d{4}$/.test(v) ? parseInt(v, 10) : null;
            if (
              filters.periodType === "year" &&
              y != null &&
              !Number.isNaN(y)
            ) {
              updateFilter({ periodValue: v, year: y });
            } else {
              updateFilter({ periodValue: v });
            }
          }}
          className="overview-sales-bar__select"
          aria-label="Chọn kỳ báo cáo"
        >
          {allAvailablePeriods.map((period) => (
            <option key={period} value={period}>
              {formatPeriod(period, filters.periodType)}
            </option>
          ))}
        </select>

        {!isProducts && (
          <div className="overview-sales-bar__customer flex items-center gap-2">
            <span className="overview-sales-bar__label">Loại KH:</span>
            <select
              value={filters.customerType}
              onChange={(e) => updateFilter({ customerType: e.target.value })}
              className="overview-sales-bar__select"
              aria-label="Loại khách hàng"
            >
              <option value="all">Toàn bộ Khách Hàng</option>
              <option value="new">Khách Hàng Mới</option>
            </select>
          </div>
        )}
      </div>
    </div>
  );
}
