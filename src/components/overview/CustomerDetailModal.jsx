/**
 * Popup chi tiết khách hàng (từ bảng Top 20 KH): KPI, biểu đồ theo thời gian, Top 10 SP & thương hiệu.
 */

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import DataTable from "../tables/DataTable";
import { RechartsCompactTooltipShell } from "../charts/ChartComponents";
import {
  aggregateCustomerSalesByPeriod,
  calculateRevenueByBrand,
  calculateRevenueByProduct,
  getCustomerDetailMetrics,
} from "../../utils/dataTransform";
import { formatNumber, formatRevenueKpi, formatRevenueKpiInteger } from "../../utils/formatters";
import { PERIOD_TYPES } from "../../utils/constants";
import { cn } from "../../utils/cn";

const CHART_GRANULARITY_OPTIONS = [
  { id: PERIOD_TYPES.MONTH, label: "Tháng" },
  { id: PERIOD_TYPES.QUARTER, label: "Quý" },
  { id: PERIOD_TYPES.YEAR, label: "Năm" },
];

const REV_ORANGE = "#f97316";
const ORDER_BLUE = "#2563eb";

/** Minimum bar height (px) so zero-value bars are still visible */
const MIN_BAR_HEIGHT = 6;

/** Lọc dòng theo ngày đặt hàng (inclusive) — dùng cho popup KH từ CR */
function filterRowsByOrderDateRange(rows, range) {
  if (!range?.min || !range?.max || !rows?.length) return rows ?? [];
  const minT = range.min.getTime();
  const maxT = range.max.getTime();
  return rows.filter((row) => {
    if (!row.orderDate) return false;
    const d =
      row.orderDate instanceof Date ? row.orderDate : new Date(row.orderDate);
    if (Number.isNaN(d.getTime())) return false;
    const t = d.getTime();
    return t >= minT && t <= maxT;
  });
}

/** Custom Bar — ensures a visible sliver even when value=0 */
function VisibleBar(props) {
  const { x, y, width, height, fill, opacity = 1 } = props;
  if (!x || !width) return null;
  const BAR_RADIUS = 4;
  const h = Math.max(height ?? 0, MIN_BAR_HEIGHT);
  const bottom = (y ?? 0) + (height ?? 0);
  const top = bottom - h;
  return (
    <rect
      x={x}
      y={top}
      width={width}
      height={h}
      rx={BAR_RADIUS}
      fill={fill}
      opacity={opacity}
      style={{ transition: "opacity 0.35s ease" }}
    />
  );
}

function formatAxisRevenue(v) {
  if (v >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(1)}B`;
  if (v >= 1_000_000) return `${Math.round(v / 1_000_000)}Tr`;
  if (v >= 1_000) return `${Math.round(v / 1_000)}k`;
  return formatNumber(v);
}

function TrendTooltip({
  active,
  payload,
  label,
  showRevenue = true,
  showOrders = true,
}) {
  if (!active || !payload?.length) return null;
  const filtered = payload.filter((e) => {
    if (e.dataKey === "revenue") return showRevenue;
    if (e.dataKey === "orders") return showOrders;
    return true;
  });
  if (!filtered.length) return null;
  const order = { orders: 0, revenue: 1 };
  const sorted = [...filtered].sort(
    (a, b) => (order[a.dataKey] ?? 99) - (order[b.dataKey] ?? 99),
  );
  const seen = new Set();
  const rows = [];
  for (const entry of sorted) {
    if (seen.has(entry.dataKey)) continue;
    seen.add(entry.dataKey);
    if (entry.dataKey === "revenue") {
      rows.push({
        color: REV_ORANGE,
        text: `Doanh thu: ${formatRevenueKpi(entry.value)}`,
        variant: "solid",
      });
    } else {
      rows.push({
        color: ORDER_BLUE,
        text: `Đơn hàng: ${formatNumber(entry.value)}`,
        variant: "outline",
      });
    }
  }
  return <RechartsCompactTooltipShell label={label} rows={rows} />;
}

const topProductColumns = [
  {
    key: "partDisplay",
    header: "Sản phẩm",
    sortable: false,
    maxLength: 48,
  },
  {
    key: "revenue",
    header: "Doanh thu",
    align: "right",
    format: "revenueKpiDark",
    sortable: false,
  },
  {
    key: "orders",
    header: "Đơn hàng",
    align: "right",
    format: "number",
    sortable: false,
  },
];

const topBrandColumns = [
  { key: "brand", header: "Thương hiệu", sortable: false, maxLength: 36 },
  {
    key: "revenue",
    header: "Doanh thu",
    align: "right",
    format: "revenueKpiDark",
    sortable: false,
  },
  {
    key: "orders",
    header: "Đơn hàng",
    align: "right",
    format: "number",
    sortable: false,
  },
];

function ExternalLinkIcon({ className }) {
  return (
    <svg
      className={className}
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
  );
}

export default function CustomerDetailModal({
  open,
  onClose,
  customer,
  /** KPI rows — follows header date filter */
  filteredData,
  periodType,
  companyMinMax = {},
  /** Full company dataset — used for chart timeline only (bypasses header date filter) */
  combinedData,
  /** Khi mở từ CR: giới hạn KPI + biểu đồ + Top 10 theo T0→T+n */
  orderDateRangeFilter = null,
  /** Dòng phụ dưới tên công ty (vd. "Tháng 4/2025 → Tháng 7/2025") */
  headerSubtitle = null,
}) {
  const [chartGranularity, setChartGranularity] = useState(PERIOD_TYPES.YEAR);
  const [chartVisible, setChartVisible] = useState(true);
  const [showChartOrders, setShowChartOrders] = useState(true);
  const [showChartRevenue, setShowChartRevenue] = useState(true);
  const { min: companyMin, max: companyMax } = companyMinMax;

  const chartBounds = useMemo(() => {
    if (orderDateRangeFilter?.min && orderDateRangeFilter?.max) {
      return {
        min: orderDateRangeFilter.min,
        max: orderDateRangeFilter.max,
      };
    }
    return { min: companyMin, max: companyMax };
  }, [orderDateRangeFilter, companyMin, companyMax]);

  useEffect(() => {
    if (!open) return;
    setChartVisible(true);
    setShowChartOrders(true);
    setShowChartRevenue(true);
    if (
      periodType === PERIOD_TYPES.MONTH ||
      periodType === PERIOD_TYPES.QUARTER ||
      periodType === PERIOD_TYPES.YEAR
    ) {
      setChartGranularity(periodType);
    } else {
      setChartGranularity(PERIOD_TYPES.YEAR);
    }
  }, [open, customer?.customerId, periodType]);

  // KPI + biểu đồ: toàn bộ lịch sử KH, hoặc chỉ trong cửa sổ CR khi có orderDateRangeFilter
  const allCustomerRows = useMemo(() => {
    if (!customer?.customerId || !combinedData?.length) return [];
    const id = String(customer.customerId);
    return combinedData.filter((r) => String(r.organization_id) === id);
  }, [customer, combinedData]);

  const scopedCustomerRows = useMemo(() => {
    if (!orderDateRangeFilter?.min || !orderDateRangeFilter?.max) {
      return allCustomerRows;
    }
    return filterRowsByOrderDateRange(allCustomerRows, orderDateRangeFilter);
  }, [allCustomerRows, orderDateRangeFilter]);

  const series = useMemo(
    () =>
      aggregateCustomerSalesByPeriod(scopedCustomerRows, chartGranularity, {
        companyMin: chartBounds.min,
        companyMax: chartBounds.max,
      }),
    [scopedCustomerRows, chartGranularity, chartBounds.min, chartBounds.max],
  );

  const chartData = useMemo(
    () =>
      (series || []).map((d) => ({
        name: d.name ?? d.period,
        revenue: d.revenue,
        orders: d.orders,
      })),
    [series],
  );

  const metrics = useMemo(
    () => getCustomerDetailMetrics(scopedCustomerRows),
    [scopedCustomerRows],
  );

  const topProducts = useMemo(
    () => calculateRevenueByProduct(scopedCustomerRows, 10),
    [scopedCustomerRows],
  );

  const topBrands = useMemo(
    () => calculateRevenueByBrand(scopedCustomerRows, 10),
    [scopedCustomerRows],
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open || !customer) return null;

  const title =
    customer.customerName ||
    customer.customerId ||
    "Khách hàng";

  return createPortal(
    <div
      className="fixed inset-0 z-[10060] flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-detail-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="my-4 w-full max-w-6xl overflow-hidden rounded-2xl bg-white shadow-xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="flex flex-wrap items-start justify-between gap-3 bg-orange-500 px-4 py-3 text-white sm:px-5 sm:py-4">
          <div className="min-w-0 flex-1">
            <h2
              id="customer-detail-title"
              className="text-base font-bold leading-snug tracking-tight sm:text-lg"
            >
              {title}
            </h2>
            {headerSubtitle ? (
              <p className="mt-1 text-sm font-medium text-white/90">
                {headerSubtitle}
              </p>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              className="inline-flex items-center gap-2 rounded-lg border border-white/90 px-3 py-2 text-sm font-medium text-white transition hover:bg-white/10"
              onClick={() => {
                /* Hook CRM / trang chi tiết tại đây */
              }}
            >
              <ExternalLinkIcon className="opacity-95" />
              Chi Tiết KH
            </button>
            <button
              type="button"
              className="rounded-lg p-2 text-white transition hover:bg-white/15"
              aria-label="Đóng"
              onClick={onClose}
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        </header>

        <div className="max-h-[calc(100vh-8rem)] overflow-y-auto p-4 sm:p-5">
          <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-blue-200 bg-blue-50/90 px-3 py-3 text-center shadow-sm">
              <p className="text-xs font-medium text-blue-600">Doanh Thu</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-blue-900">
                {formatRevenueKpi(metrics.revenue)}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/90 px-3 py-3 text-center shadow-sm">
              <p className="text-xs font-medium text-emerald-600">Đơn Hàng</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-emerald-900">
                {formatNumber(metrics.orders)}
              </p>
            </div>
            <div className="rounded-xl border border-violet-200 bg-violet-50/90 px-3 py-3 text-center shadow-sm">
              <p className="text-xs font-medium text-violet-600">Mã SP</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-violet-900">
                {formatNumber(metrics.skus)}
              </p>
            </div>
            <div className="rounded-xl border border-orange-200 bg-orange-50/90 px-3 py-3 text-center shadow-sm">
              <p className="text-xs font-medium text-orange-600">TB/Đơn</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-orange-950">
                {formatRevenueKpiInteger(metrics.avgPerOrder)}
              </p>
            </div>
          </div>

          <div className="mb-6">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-semibold text-slate-800">
                    Lịch sử Doanh thu &amp; Đơn hàng
                  </h4>
                  <button
                    type="button"
                    aria-label={chartVisible ? "Ẩn biểu đồ" : "Hiện biểu đồ"}
                    className="rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
                    onClick={() => setChartVisible((v) => !v)}
                  >
                    {chartVisible ? (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    ) : (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    )}
                  </button>
                </div>
                <div
                  className="inline-flex shrink-0 flex-wrap items-center gap-0 rounded-lg border border-slate-200 bg-slate-100/90 p-0.5 shadow-sm"
                  role="group"
                  aria-label="Chu kỳ biểu đồ"
                >
                  {CHART_GRANULARITY_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setChartGranularity(opt.id)}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                        chartGranularity === opt.id
                          ? "bg-orange-500 text-white shadow-sm"
                          : "text-slate-600 hover:bg-white hover:text-slate-900"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div
                className="mb-3 flex flex-wrap items-center justify-center gap-6 text-xs"
                role="toolbar"
                aria-label="Chọn hiển thị chuỗi dữ liệu"
              >
                <button
                  type="button"
                  onClick={() => setShowChartOrders((v) => !v)}
                  aria-pressed={showChartOrders}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-md px-2 py-1.5 font-medium outline-none transition-all duration-300 focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-1",
                    showChartOrders
                      ? "text-slate-700"
                      : "text-slate-400 opacity-80",
                  )}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full transition-opacity duration-300"
                    style={{
                      backgroundColor: ORDER_BLUE,
                      opacity: showChartOrders ? 1 : 0.45,
                    }}
                    aria-hidden
                  />
                  Đơn hàng
                </button>
                <button
                  type="button"
                  onClick={() => setShowChartRevenue((v) => !v)}
                  aria-pressed={showChartRevenue}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-md px-2 py-1.5 font-medium outline-none transition-all duration-300 focus-visible:ring-2 focus-visible:ring-orange-400 focus-visible:ring-offset-1",
                    showChartRevenue
                      ? "text-slate-700"
                      : "text-slate-400 opacity-80",
                  )}
                >
                  <span
                    className="h-2.5 w-3 shrink-0 rounded-sm transition-opacity duration-300"
                    style={{
                      backgroundColor: REV_ORANGE,
                      opacity: showChartRevenue ? 1 : 0.45,
                    }}
                    aria-hidden
                  />
                  Doanh thu
                </button>
              </div>

              <div
                style={{ height: chartVisible ? 280 : 0 }}
                className="w-full overflow-hidden transition-[height] duration-300 ease-in-out"
              >
                {chartVisible && (
                  <div style={{ height: 280 }} className="w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis
                          dataKey="name"
                          tick={{ fontSize: 10, fill: "#64748b" }}
                          axisLine={{ stroke: "#e2e8f0" }}
                          tickFormatter={(value) => {
                            if (value && String(value).includes("-")) {
                              const parts = String(value).split("-");
                              if (parts.length === 3) {
                                return `${parts[2]}/${parts[1]}`;
                              }
                              if (parts.length === 2 && parts[1].startsWith("Q")) {
                                return value;
                              }
                              if (parts.length === 2) {
                                return `${parts[1]}/${parts[0]}`;
                              }
                            }
                            return value;
                          }}
                          interval="preserveStartEnd"
                          angle={-35}
                          textAnchor="end"
                          height={56}
                        />
                        <YAxis
                          yAxisId="left"
                          orientation="left"
                          tick={{ fontSize: 10, fill: "#64748b" }}
                          axisLine={{ stroke: "#e2e8f0" }}
                          tickFormatter={formatAxisRevenue}
                          width={52}
                          label={{
                            value: "Doanh thu (VNĐ)",
                            angle: -90,
                            position: "insideLeft",
                            style: { fontSize: 10, fill: "#64748b" },
                            dx: -4,
                          }}
                        />
                        <YAxis
                          yAxisId="right"
                          orientation="right"
                          tick={{ fontSize: 10, fill: "#64748b" }}
                          axisLine={{ stroke: "#e2e8f0" }}
                          allowDecimals={false}
                          width={40}
                          label={{
                            value: "Số đơn",
                            angle: 90,
                            position: "insideRight",
                            style: { fontSize: 10, fill: "#64748b" },
                            dx: 4,
                          }}
                        />
                        <Tooltip
                          content={(props) => (
                            <TrendTooltip
                              {...props}
                              showRevenue={showChartRevenue}
                              showOrders={showChartOrders}
                            />
                          )}
                        />
                        <Bar
                          yAxisId="left"
                          dataKey="revenue"
                          name="Doanh thu"
                          fill={REV_ORANGE}
                          maxBarSize={40}
                          isAnimationActive
                          animationDuration={350}
                          shape={(props) => (
                            <VisibleBar
                              {...props}
                              fill={REV_ORANGE}
                              opacity={showChartRevenue ? 1 : 0}
                            />
                          )}
                        />
                        <Area
                          yAxisId="right"
                          type="monotone"
                          dataKey="orders"
                          name="Đơn hàng (nền)"
                          fill={ORDER_BLUE}
                          fillOpacity={showChartOrders ? 0.15 : 0}
                          stroke="none"
                          baseLine={0}
                          isAnimationActive
                          animationDuration={350}
                          style={{ transition: "fill-opacity 0.35s ease" }}
                        />
                        <Line
                          yAxisId="right"
                          type="monotone"
                          dataKey="orders"
                          name="Đơn hàng"
                          stroke={ORDER_BLUE}
                          strokeWidth={2}
                          opacity={showChartOrders ? 1 : 0}
                          isAnimationActive
                          animationDuration={350}
                          style={{ transition: "opacity 0.35s ease" }}
                          dot={{
                            r: 4,
                            fill: "#fff",
                            stroke: ORDER_BLUE,
                            strokeWidth: 2,
                            opacity: showChartOrders ? 1 : 0,
                            style: { transition: "opacity 0.35s ease" },
                          }}
                          activeDot={{
                            r: 5,
                            fill: ORDER_BLUE,
                            stroke: "#fff",
                            strokeWidth: 2,
                            style: { transition: "opacity 0.35s ease" },
                          }}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <DataTable
              title="Top 10 sản phẩm"
              data={topProducts}
              columns={topProductColumns}
              showPagination={false}
            />
            <DataTable
              title="Top 10 Thương Hiệu"
              data={topBrands}
              columns={topBrandColumns}
              showPagination={false}
            />
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
