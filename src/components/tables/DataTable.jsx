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

// ── Pure cell formatter — defined outside component to avoid recreation ─────────

function formatCell(value, column, row, onCustomerClick) {
  if (value === null || value === undefined) return "-";

  if (column.key === "brand_name" && !value) return "";

  if (column.format === "productSku") {
    const text = column.maxLength
      ? truncateText(String(value ?? ""), column.maxLength)
      : String(value ?? "");
    return (
      <span
        className="block truncate font-medium leading-snug text-[#1a1a1a]"
        title={String(value ?? "")}
      >
        {text}
      </span>
    );
  }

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

  if (column.key === "salePerson") {
    return (
      <span className="text-slate-900 font-medium tracking-tight">
        {column.maxLength
          ? truncateText(String(value), column.maxLength)
          : String(value)}
      </span>
    );
  }

  if (column.key === "customerName") {
    return (
      <span className="text-slate-900 font-medium tracking-tight leading-snug">
        {column.maxLength
          ? truncateText(String(value), column.maxLength)
          : String(value)}
      </span>
    );
  }

  if (column.format === "ordersGreen") {
    return (
      <span className="font-medium text-slate-500 tabular-nums">
        {formatNumber(value)}
      </span>
    );
  }
  if (column.format === "ordersPrimaryGreen") {
    return (
      <span className="font-semibold text-emerald-600 tabular-nums">
        {formatNumber(value)}
      </span>
    );
  }
  if (column.format === "khGreen") {
    return (
      <span className="font-medium text-slate-500 tabular-nums">
        {formatNumber(value)}
      </span>
    );
  }
  if (column.format === "revenueKpi") {
    return (
      <span className="font-semibold text-blue-600 tabular-nums">
        {formatRevenueKpi(value)}
      </span>
    );
  }
  /** Top SP cards — màu theo mock (#0066FF) */
  if (column.format === "revenueSkuPrimary") {
    return (
      <span className="font-semibold tabular-nums text-[#0066FF]">
        {formatRevenueKpi(value)}
      </span>
    );
  }
  /** Top SP — số phụ (xám) */
  if (column.format === "numberSkuMuted") {
    const n = Number(value);
    const s = Number.isFinite(n) ? n.toLocaleString("vi-VN") : "—";
    return (
      <span className="text-[13px] font-medium tabular-nums text-[#6b7280]">
        {s}
      </span>
    );
  }
  /** Top SP — cột Đơn nổi bật (#28a745) */
  if (column.format === "ordersSkuPrimary") {
    return (
      <span className="font-semibold tabular-nums text-[#28a745]">
        {formatNumber(value)}
      </span>
    );
  }
  /** Top SP — cột KH nổi bật (#f1592a) */
  if (column.format === "customersSkuPrimary") {
    return (
      <span className="font-semibold tabular-nums text-[#f1592a]">
        {formatNumber(value)}
      </span>
    );
  }
  /** Doanh thu dạng Tr / Tỷ — màu xám (bảng không lấy DT làm trục chính) */
  if (column.format === "revenueSkuMuted") {
    return (
      <span className="text-[13px] font-medium tabular-nums text-[#6b7280]">
        {formatRevenueKpi(value)}
      </span>
    );
  }
  if (column.format === "revenueKpiMuted") {
    return (
      <span className="font-semibold text-slate-500 tabular-nums">
        {formatRevenueKpi(value)}
      </span>
    );
  }
  if (column.format === "revenueKpiDark") {
    return (
      <span className="font-medium text-slate-900 tabular-nums">
        {formatRevenueKpi(value)}
      </span>
    );
  }
  if (column.format === "khOrange") {
    return (
      <span className="font-semibold tabular-nums text-orange-600">
        {formatNumber(value)}
      </span>
    );
  }
  if (column.format === "ordersMuted" || column.format === "revenueKpiThinMuted") {
    return (
      <span className="font-normal text-slate-500/80 tabular-nums">
        {column.format === "ordersMuted"
          ? formatNumber(value)
          : formatRevenueKpi(value)}
      </span>
    );
  }
  if (column.format === "currency") return formatCurrency(value);
  if (column.format === "compact") return formatCompact(value);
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
}

export default function DataTable({
  data = [],
  columns = [],
  title,
  /** Nội dung phụ dưới tiêu đề (vd. nhóm nút Ngày/Tháng/Quý/Năm) */
  titleExtra,
  /** Chuỗi hoặc node (vd. badge kỳ báo cáo) */
  subtitle,
  /** Nếu không truyền: bảng kéo dài theo nội dung (không có thanh cuộn trong khung). */
  maxHeight,
  /** Bảng nhỏ gọn (Top SP): chữ xs, padding thấp, ít viền */
  compact = false,
  /** Không kẻ ngang từng dòng — giống mock “không border giữa hàng” */
  borderlessRows = false,
  /** false = không overflow-x-auto (dùng với table-fixed trong cột grid) */
  scrollableX = true,
  /** table-fixed + w-full */
  fixedLayout = false,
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

  const headCell = compact
    ? "px-2 py-2 text-left text-[11px] font-semibold tracking-tight text-[#6b7280]"
    : "px-4 py-3.5 text-left font-semibold text-slate-500";

  const bodyCell = compact
    ? "px-2 py-1.5 align-middle text-xs"
    : "px-4 py-3.5 align-middle";

  const idxCell = compact
    ? "px-2 py-1.5 text-[11px] font-medium tabular-nums align-middle text-[#6b7280]"
    : "px-4 py-3.5 text-slate-500 font-normal tabular-nums align-middle";

  const wrapperOverflow =
    maxHeight != null && maxHeight !== ""
      ? "overflow-x-auto overflow-y-auto"
      : scrollableX
        ? "overflow-x-auto"
        : "overflow-x-hidden";

  const tableText = compact ? "text-xs antialiased" : "text-sm antialiased";

  return (
    <div
      className={
        compact
          ? "min-w-0 rounded-2xl border border-slate-100 bg-white shadow-sm"
          : "rounded-xl border border-slate-200 bg-white shadow-sm"
      }
    >
      {title && (
        <div
          className={
            compact
              ? "border-b border-slate-100 px-3 py-2.5"
              : "px-6 py-4 border-b border-slate-200"
          }
        >
          <h3
            className={
              compact
                ? "text-sm font-bold tracking-tight text-[#1a1a1a]"
                : "text-lg font-bold text-slate-900"
            }
          >
            {title}
          </h3>
          {titleExtra ? (
            <div className={compact ? "mt-2" : "mt-3"}>{titleExtra}</div>
          ) : null}
          {subtitle != null &&
          (typeof subtitle !== "string" || subtitle !== "") ? (
            typeof subtitle === "string" ? (
              <p
                className={`text-[11px] text-[#6b7280] ${titleExtra ? "mt-2" : compact ? "mt-1.5" : "mt-1.5"}`}
              >
                {subtitle}
              </p>
            ) : (
              <div
                className={titleExtra ? "mt-2" : compact ? "mt-1.5" : "mt-1.5"}
              >
                {subtitle}
              </div>
            )
          ) : null}
        </div>
      )}

      <div
        className={wrapperOverflow}
        style={
          maxHeight != null && maxHeight !== "" ? { maxHeight } : undefined
        }
      >
        <table
          className={`w-full ${tableText} ${fixedLayout ? "table-fixed" : ""}`}
        >
          <thead
            className={
              compact
                ? "bg-slate-50/90"
                : "bg-slate-200/30 sticky top-0"
            }
          >
            <tr>
              <th
                className={`${headCell} w-8 tabular-nums ${compact ? "" : "w-12"}`}
              >
                #
              </th>
              {tableColumns.map((column) => (
                <th
                  key={column.key}
                  className={`${headCell} ${column.thClassName || ""} ${
                    column.sortable ? "cursor-pointer hover:bg-slate-200/50" : ""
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
                    <span className="ml-0.5 text-[10px]">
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
                  row.partNumber ??
                  row.salePerson ??
                  row.customerName ??
                  index
                }
                onClick={
                  customerRowClick && onCustomerClick
                    ? () => onCustomerClick(row)
                    : undefined
                }
                className={`${
                  borderlessRows
                    ? ""
                    : `border-b border-slate-200/50 ${index % 2 === 1 ? "bg-slate-200/20" : "bg-white"}`
                } ${
                  customerRowClick && onCustomerClick
                    ? "cursor-pointer hover:bg-slate-200/35 hover:shadow-sm"
                    : compact
                      ? "hover:bg-slate-50/80"
                      : "hover:bg-slate-200/25 transition-colors"
                } transition-colors`}
              >
                <td className={idxCell}>
                  {(currentPage - 1) * pageSize + index + 1}
                </td>
                {tableColumns.map((column) => (
                  <td
                    key={column.key}
                    className={`${bodyCell} ${
                      column.align === "right"
                        ? "text-right"
                        : column.align === "center"
                          ? "text-center"
                          : ""
                    } ${column.cellClassName || ""}`}
                  >
                    {column.render
                      ? column.render(row[column.key], row)
                      : formatCell(row[column.key], column, row, onCustomerClick)}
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
