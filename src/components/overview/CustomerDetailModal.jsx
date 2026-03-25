/**
 * Popup chi tiết khách hàng: 4 KPI + lịch sử doanh thu & đơn hàng + Top 10 SP / Thương hiệu
 */

import { useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { formatRevenueKpi, formatNumber } from "../../utils/formatters";
import {
  getCustomerDetailMetrics,
  calculateRevenueByProduct,
  calculateRevenueByBrand,
} from "../../utils/dataTransform";
import CustomerSalesHistoryChart from "./CustomerSalesHistoryChart";
import DataTable from "../tables/DataTable";

export default function CustomerDetailModal({
  open,
  onClose,
  customerName,
  rows = [],
}) {
  const metrics = useMemo(() => getCustomerDetailMetrics(rows), [rows]);

  const topProducts = useMemo(
    () => calculateRevenueByProduct(rows, 10),
    [rows],
  );
  const topBrands = useMemo(
    () => calculateRevenueByBrand(rows, 10),
    [rows],
  );

  const productNameCell =
    "whitespace-normal break-words max-w-[min(260px,48vw)] min-w-0";

  const topProductColumns = [
    {
      key: "partDisplay",
      header: "Sản phẩm",
      sortable: true,
      cellClassName: productNameCell,
    },
    {
      key: "revenue",
      header: "Doanh Thu",
      align: "right",
      format: "revenueKpi",
      sortable: true,
    },
    {
      key: "quantity",
      header: "SL",
      align: "right",
      format: "number",
      sortable: true,
    },
  ];

  const topBrandColumns = [
    { key: "brand", header: "Thương hiệu", sortable: true },
    {
      key: "revenue",
      header: "Doanh Thu",
      align: "right",
      format: "revenueKpi",
      sortable: true,
    },
    {
      key: "quantity",
      header: "SL",
      align: "right",
      format: "number",
      sortable: true,
    },
  ];

  useEffect(() => {
    if (!open) return;
    const handle = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/60"
        aria-label="Đóng"
        onClick={onClose}
      />
      <div
        className="relative z-10 flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="customer-detail-title"
      >
        <header className="flex shrink-0 items-start justify-between gap-3 bg-gradient-to-r from-orange-500 to-orange-600 px-5 py-4 text-white">
          <h2
            id="customer-detail-title"
            className="min-w-0 flex-1 text-balance text-lg font-bold uppercase leading-snug tracking-tight"
          >
            {customerName}
          </h2>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              to="/customers"
              className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium transition hover:bg-white/20"
              onClick={onClose}
            >
              Chi tiết KH
              <svg
                className="h-3.5 w-3.5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                />
              </svg>
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-white hover:bg-white/10"
              aria-label="Đóng"
            >
              <svg
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border-2 border-blue-200 bg-blue-50/70 p-4 text-center">
              <div className="text-xs font-medium text-blue-700">Doanh Thu</div>
              <div className="mt-1 text-lg font-bold text-blue-900 tabular-nums">
                {formatRevenueKpi(metrics.revenue)}
              </div>
            </div>
            <div className="rounded-xl border-2 border-emerald-200 bg-emerald-50/70 p-4 text-center">
              <div className="text-xs font-medium text-emerald-700">
                Đơn Hàng
              </div>
              <div className="mt-1 text-lg font-bold text-emerald-900 tabular-nums">
                {formatNumber(metrics.orders)}
              </div>
            </div>
            <div className="rounded-xl border-2 border-violet-200 bg-violet-50/70 p-4 text-center">
              <div className="text-xs font-medium text-violet-700">Mã SP</div>
              <div className="mt-1 text-lg font-bold text-violet-900 tabular-nums">
                {formatNumber(metrics.skus)}
              </div>
            </div>
            <div className="rounded-xl border-2 border-orange-200 bg-orange-50/70 p-4 text-center">
              <div className="text-xs font-medium text-orange-700">TB/Đơn</div>
              <div className="mt-1 text-lg font-bold text-orange-900 tabular-nums">
                {formatRevenueKpi(metrics.avgPerOrder)}
              </div>
            </div>
          </div>

          <CustomerSalesHistoryChart rows={rows} />

          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <DataTable
              title="Top 10 Sản Phẩm"
              data={topProducts}
              columns={topProductColumns}
              pageSize={10}
              showPagination={false}
              maxHeight="min(420px, 55vh)"
            />
            <DataTable
              title="Top 10 Thương Hiệu"
              data={topBrands}
              columns={topBrandColumns}
              pageSize={10}
              showPagination={false}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
