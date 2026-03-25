/**
 * Data Table Component with Virtualization Support
 */

import { useMemo, useState } from "react";
import {
  formatCurrency,
  formatCompact,
  formatNumber,
  formatRevenueKpi,
  truncateText,
} from "../../utils/formatters";

export default function DataTable({
  data = [],
  columns = [],
  title,
  /** Nội dung phụ dưới tiêu đề (vd. nhóm nút Ngày/Tháng/Quý/Năm) */
  titleExtra,
  /** Ví dụ: Filter: Quý (2026-Q1) */
  subtitle,
  /** Nếu không truyền: bảng kéo dài theo nội dung (không có thanh cuộn trong khung). */
  maxHeight,
  pageSize = 20,
  showPagination = true,
  loading = false,
  /** Click tên Khách hàng (Top 20 KH): nhận cả row */
  onCustomerClick,
  /** Khi bật, click vào BẤT KÌ ô nào trong dãy đều mở popup KH, và hover đổi màu nổi bật */
  customerRowClick = false,
}) {
  const [currentPage, setCurrentPage] = useState(1);
  const [sortConfig, setSortConfig] = useState({ key: null, direction: "asc" });

  // Sort data
  const sortedData = useMemo(() => {
    if (!sortConfig.key) return data;

    return [...data].sort((a, b) => {
      const aVal = a[sortConfig.key];
      const bVal = b[sortConfig.key];

      if (typeof aVal === "number" && typeof bVal === "number") {
        return sortConfig.direction === "asc" ? aVal - bVal : bVal - aVal;
      }

      const aStr = String(aVal || "");
      const bStr = String(bVal || "");
      return sortConfig.direction === "asc"
        ? aStr.localeCompare(bStr)
        : bStr.localeCompare(aStr);
    });
  }, [data, sortConfig]);

  // Paginate data
  const paginatedData = useMemo(() => {
    if (!showPagination) return sortedData;

    const startIndex = (currentPage - 1) * pageSize;
    return sortedData.slice(startIndex, startIndex + pageSize);
  }, [sortedData, currentPage, pageSize, showPagination]);

  const totalPages = Math.ceil(data.length / pageSize);

  // Handle sort
  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  };

  // Format cell value
  const formatValue = (value, column, row) => {
    if (value === null || value === undefined) return "-";

    /** brand_name trống thì không hiển thị gì */
    if (column.key === "brand_name" && !value) {
      return "";
    }

    /** Tên khách hàng — có thể click mở popup */
    if (column.key === "customerName" && onCustomerClick) {
      const text = column.maxLength
        ? truncateText(String(value), column.maxLength)
        : String(value);
      return (
        <button
          type="button"
          className="w-full text-left text-slate-900 font-medium tracking-tight leading-snug hover:underline cursor-pointer"
          onClick={(e) => {
            e.stopPropagation();
            onCustomerClick(row);
          }}
        >
          {text}
        </button>
      );
    }

    /** Tên / email Sale Person — xanh đậm, font-medium (mockup) */
    if (column.key === "salePerson") {
      return (
        <span className="text-slate-900 font-medium tracking-tight">
          {column.maxLength
            ? truncateText(String(value), column.maxLength)
            : String(value)}
        </span>
      );
    }

    /** Tên khách hàng (Top 20 KH) — giống salePerson: xanh đậm, font-medium */
    if (column.key === "customerName") {
      return (
        <span className="text-slate-900 font-medium tracking-tight leading-snug">
          {column.maxLength
            ? truncateText(String(value), column.maxLength)
            : String(value)}
        </span>
      );
    }

    /** Cột Đơn hàng (bảng Doanh Thu): xám */
    if (column.format === "ordersGreen") {
      return (
        <span className="font-medium text-slate-500 tabular-nums">
          {formatNumber(value)}
        </span>
      );
    }

    /** Cột Đơn hàng (bảng Số Đơn): xanh lá */
    if (column.format === "ordersPrimaryGreen") {
      return (
        <span className="font-semibold text-emerald-600 tabular-nums">
          {formatNumber(value)}
        </span>
      );
    }

    /** Cột KH (bảng Doanh Thu): xám */
    if (column.format === "khGreen") {
      return (
        <span className="font-medium text-slate-500 tabular-nums">
          {formatNumber(value)}
        </span>
      );
    }

    /** Doanh thu Tr/Tỷ — xanh dương (bảng Sale Person - Doanh Thu) */
    if (column.format === "revenueKpi") {
      return (
        <span className="font-semibold text-blue-600 tabular-nums">
          {formatRevenueKpi(value)}
        </span>
      );
    }

    /** Doanh thu Tr/Tỷ — cùng màu số thường (bảng Sale Person - Số Khách Hàng) */
    if (column.format === "revenueKpiMuted") {
      return (
        <span className="font-semibold text-slate-500 tabular-nums">
          {formatRevenueKpi(value)}
        </span>
      );
    }

    /** Doanh thu Tr/Tỷ — chữ đậm (bảng Top 20 KH - Số Đơn, cột phụ) */
    if (column.format === "revenueKpiDark") {
      return (
        <span className="font-medium text-slate-900 tabular-nums">
          {formatRevenueKpi(value)}
        </span>
      );
    }

    /** Cột KH (bảng Sale Person - Số Khách Hàng): cam đậm */
    if (column.format === "khOrange") {
      return (
        <span className="font-semibold tabular-nums text-orange-600">
          {formatNumber(value)}
        </span>
      );
    }

    /** Đơn hàng phụ (Top 20 KH - Doanh Thu): mỏng, xám nhạt */
    if (column.format === "ordersMuted") {
      return (
        <span className="font-normal text-slate-500/80 tabular-nums">
          {formatNumber(value)}
        </span>
      );
    }

    if (column.format === "revenueKpiThinMuted") {
      return (
        <span className="font-normal text-slate-500/80 tabular-nums">
          {formatRevenueKpi(value)}
        </span>
      );
    }

    if (column.format === "currency") {
      return formatCurrency(value);
    }

    if (column.format === "compact") {
      return formatCompact(value);
    }

    if (column.format === "number") {
      return (
        <span className="text-slate-900 tabular-nums font-normal">
          {value.toLocaleString("vi-VN")}
        </span>
      );
    }

    if (column.maxLength) {
      return truncateText(String(value), column.maxLength);
    }

    return value;
  };

  // Default columns if not provided
  const tableColumns =
    columns.length > 0
      ? columns
      : [
          { key: "name", header: "Name" },
          { key: "value", header: "Value", format: "currency" },
        ];

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
        <div className="p-6 animate-pulse">
          <div className="h-4 bg-slate-200/50 rounded w-32 mb-4"></div>
          <div className="space-y-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-8 bg-slate-200/50 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
      {title && (
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-lg font-bold text-slate-900">{title}</h3>
          {titleExtra ? <div className="mt-3">{titleExtra}</div> : null}
          {subtitle ? (
            <p
              className={`text-xs text-slate-500 ${titleExtra ? "mt-3" : "mt-1.5"}`}
            >
              {subtitle}
            </p>
          ) : null}
        </div>
      )}

      <div
        className={
          maxHeight != null && maxHeight !== ""
            ? "overflow-x-auto overflow-y-auto"
            : "overflow-x-auto"
        }
        style={
          maxHeight != null && maxHeight !== "" ? { maxHeight } : undefined
        }
      >
        <table className="w-full text-sm antialiased">
          <thead className="bg-slate-200/30 sticky top-0">
            <tr>
              <th className="px-4 py-3.5 text-left font-semibold text-slate-500 w-12">
                #
              </th>
              {tableColumns.map((column) => (
                <th
                  key={column.key}
                  className={`px-4 py-3.5 text-left font-semibold text-slate-500 ${
                    column.sortable ? "cursor-pointer hover:bg-slate-200/40" : ""
                  } ${
                    column.align === "right"
                      ? "text-right"
                      : column.align === "center"
                        ? "text-center"
                        : ""
                  }`}
                  onClick={() => column.sortable && handleSort(column.key)}
                >
                  {column.header}
                  {column.sortable && sortConfig.key === column.key && (
                    <span className="ml-1">
                      {sortConfig.direction === "asc" ? "↑" : "↓"}
                    </span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {paginatedData.map((row, index) => (
              <tr
                key={
                  row.id ??
                  row.customerId ??
                  row.salePerson ??
                  row.customerName ??
                  index
                }
                onClick={
                  customerRowClick && onCustomerClick
                    ? () => onCustomerClick(row)
                    : undefined
                }
                className={`border-b border-slate-200/50 ${
                  index % 2 === 1 ? "bg-slate-200/20" : "bg-white"
                } ${
                  customerRowClick && onCustomerClick
                    ? "cursor-pointer hover:bg-slate-200/35 hover:shadow-sm"
                    : "hover:bg-slate-200/25 transition-colors"
                } transition-colors`}
              >
                <td className="px-4 py-3.5 text-slate-500 font-normal tabular-nums align-middle">
                  {(currentPage - 1) * pageSize + index + 1}
                </td>
                {tableColumns.map((column) => (
                  <td
                    key={column.key}
                    className={`px-4 py-3.5 align-middle ${
                      column.align === "right"
                        ? "text-right"
                        : column.align === "center"
                          ? "text-center"
                          : ""
                    } ${column.cellClassName || ""}`}
                  >
                    {column.render
                      ? column.render(row[column.key], row)
                      : formatValue(row[column.key], column, row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        {paginatedData.length === 0 && (
          <div className="text-center py-8 text-slate-500">
            Không có dữ liệu
          </div>
        )}
      </div>

      {showPagination && totalPages > 1 && (
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-200">
          <div className="text-sm text-slate-500">
            Hiển thị {(currentPage - 1) * pageSize + 1} - {Math.min(currentPage * pageSize, data.length)} của {data.length}
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="px-3 py-1 rounded border border-slate-200 text-slate-900 text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-200/40"
            >
              Trước
            </button>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="px-3 py-1 rounded border border-slate-200 text-slate-900 text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-200/40"
            >
              Sau
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
