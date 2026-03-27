/**
 * Header Component
 */

import { useData } from "../../context/DataContext";
import { formatPeriod } from "../../utils/formatters";
import { buildPeriodTypeChangePayload } from "../../utils/periodFilters";

export default function Header({ title, subtitle, section }) {
  const { filters, availablePeriods, updateFilter, indexManager } = useData();

  const sectionTitles = {
    overview: {
      title: "Tổng Quan Kinh Doanh",
      subtitle: "Doanh thu, khách hàng và hiệu suất bán hàng",
    },
    products: {
      title: "Phân Tích Sản Phẩm",
      subtitle: "Danh mục, thương hiệu và sản phẩm bán chạy",
    },
    retention: {
      title: "Phân Tích Retention",
      subtitle: "Cohort analysis - Tỷ lệ giữ chân khách hàng",
    },
    customers: {
      title: "Quản Lý Khách Hàng",
      subtitle: "Danh sách khách hàng và nhiệm vụ",
    },
    ranking: {
      title: "Bảng Xếp Hạng Sale",
      subtitle: "Xếp hạng Sale và Line theo tháng",
    },
  };

  const currentTitle = title || sectionTitles[section]?.title || "Dashboard";
  const currentSubtitle = subtitle || sectionTitles[section]?.subtitle || "";

  return (
    <header className="content-header">
      <div>
        <h2>{currentTitle}</h2>
        <p className="subtitle">
          {currentSubtitle} năm <span>{filters.year}</span>
        </p>
      </div>

      {/* Bộ lọc kỳ / KH: trên Tổng quan & Sản phẩm nằm trong thanh trắng của từng trang */}
      {section !== "overview" &&
        section !== "products" &&
        section !== "retention" && (
        <div className="flex items-center gap-4 flex-wrap">
          <div className="bg-slate-100 p-1 rounded-lg flex text-sm font-medium">
            <button
              type="button"
              className={`global-period-type-btn px-3 py-1.5 rounded-md ${filters.periodType === "month" ? "active" : ""}`}
              onClick={() =>
                updateFilter(
                  buildPeriodTypeChangePayload(indexManager, filters, "month"),
                )
              }
            >
              Tháng
            </button>
            <button
              type="button"
              className={`global-period-type-btn px-3 py-1.5 rounded-md ${filters.periodType === "quarter" ? "active" : ""}`}
              onClick={() =>
                updateFilter(
                  buildPeriodTypeChangePayload(indexManager, filters, "quarter"),
                )
              }
            >
              Quý
            </button>
          </div>

          <select
            value={filters.periodValue || ""}
            onChange={(e) => updateFilter({ periodValue: e.target.value })}
            className="bg-slate-100 border border-slate-300 text-slate-700 text-sm font-medium rounded-lg p-2 px-3 cursor-pointer hover:bg-slate-200 transition-colors min-w-[160px]"
          >
            {availablePeriods.map((period) => (
              <option key={period} value={period}>
                {formatPeriod(period, filters.periodType)}
              </option>
            ))}
          </select>

          <span className="text-sm text-slate-400">Loại KH:</span>
          <select
            value={filters.customerType}
            onChange={(e) => updateFilter({ customerType: e.target.value })}
            className="bg-slate-100 border border-slate-300 text-slate-700 text-sm font-medium rounded-lg p-2 px-3 cursor-pointer hover:bg-slate-200 transition-colors"
          >
            <option value="all">Toàn bộ Khách Hàng</option>
            <option value="new">Khách Hàng Mới</option>
          </select>
        </div>
      )}
    </header>
  );
}
