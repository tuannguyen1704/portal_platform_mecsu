/**
 * Hai biểu đồ cột ngang: Top 20 thương hiệu theo doanh thu / theo số mã SP (brand_name).
 * Click cột → popup KPI + danh sách khách hàng (dùng chung BrandKpiModal).
 */

import { useMemo, useState, useCallback, useEffect } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useData } from "../../context/DataContext";
import {
  calculateRevenueByBrand,
  calculateSkusByBrand,
} from "../../utils/businessMetrics";
import {
  calculateRevenue,
  countUniqueCustomers,
  countUniqueOrders,
} from "../../utils/aggregations";
import { formatNumber, formatRevenueKpi } from "../../utils/formatters";
import ChartExpandModal from "../charts/ChartExpandModal";
import CustomerDetailModal from "../overview/CustomerDetailModal";
import { getMinMaxOrderDates } from "../../utils/businessMetrics";
import { exportBrandKpiExcel } from "../../utils/exportBrandKpi";

const BAR_BLUE = "#3b82f6";
const BAR_GREEN = "#10b981";

function xAxisRevenueTick(value) {
  if (value >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(value % 1_000_000_000 === 0 ? 0 : 1)}B`;
  }
  if (value >= 1_000_000) {
    return `${Math.round(value / 1_000_000)}M`;
  }
  if (value >= 1_000) {
    return `${Math.round(value / 1_000)}K`;
  }
  return formatNumber(value);
}

function BrandBarCard({ title, children }) {
  return (
    <div className="chart-card-compact flex flex-col min-h-[520px] sm:min-h-[560px]">
      <div className="chart-header">
        <div className="chart-header__title-row w-full">
          <h2>{title}</h2>
        </div>
      </div>
      <div className="flex min-h-[460px] w-full flex-1 flex-col py-2">{children}</div>
    </div>
  );
}

function RevenueTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  const v = row.value ?? 0;
  return (
    <div className="rounded-lg bg-slate-900 px-3 py-2.5 text-sm text-white shadow-xl ring-1 ring-slate-700/80">
      <div className="mb-1 font-bold">{row.name}</div>
      <div className="text-slate-100">
        Doanh thu: {formatRevenueKpi(v)}
      </div>
      <div className="mt-1 text-[11px] text-slate-400">Click để xem chi tiết</div>
    </div>
  );
}

function SkuTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  const v = row.value ?? 0;
  return (
    <div className="rounded-lg bg-slate-900 px-3 py-2.5 text-sm text-white shadow-xl ring-1 ring-slate-700/80">
      <div className="mb-1 font-bold">{row.name}</div>
      <div className="text-slate-100">
        Số mã SP: {formatNumber(v)}
      </div>
      <div className="mt-1 text-[11px] text-slate-400">Click để xem chi tiết</div>
    </div>
  );
}

/** Cùng khóa brand với calculateRevenueByBrand */
function rowBrandKey(row) {
  return row.brand_name || row.brand || row.thuong_hieu || "";
}

function filterRowsByBrand(rows, brandName) {
  if (!brandName || !rows?.length) return [];
  return rows.filter((r) => rowBrandKey(r) === brandName);
}

function countUniqueSkusBrandStyle(rows) {
  const set = new Set();
  for (const r of rows || []) {
    const k = r.part_id || r.part_number;
    if (k) set.add(k);
  }
  return set.size;
}

/** Gom theo organization_id trong dòng đã lọc brand */
function buildCustomerRowsForBrandSubset(rows) {
  const map = new Map();
  for (const row of rows || []) {
    const id = row.organization_id;
    if (!id) continue;
    if (!map.has(id)) {
      map.set(id, {
        orgId: String(id),
        name: row.organization_name?.trim() || String(id),
        revenue: 0,
        orderIds: new Set(),
        skus: new Set(),
      });
    }
    const m = map.get(id);
    m.revenue += Number(row.total) || 0;
    if (row.order_id) m.orderIds.add(row.order_id);
    const sku = row.part_id || row.part_number;
    if (sku) m.skus.add(sku);
  }
  return [...map.values()]
    .map((m) => ({
      orgId: m.orgId,
      name: m.name,
      revenue: m.revenue,
      orders: m.orderIds.size,
      skus: m.skus.size,
    }))
    .sort((a, b) => b.revenue - a.revenue);
}

/** Phần sau dấu — trong title modal */
function periodLabelForModal(filters) {
  const { periodType, periodValue, year } = filters;
  if (periodType === "year") {
    return `Năm: ${year ?? ""}`;
  }
  if (periodType === "month" && periodValue) {
    return `Tháng: ${periodValue}`;
  }
  if (periodType === "quarter" && periodValue) {
    return `Quý: ${periodValue}`;
  }
  if (periodType === "day" && periodValue) {
    return `Ngày: ${periodValue}`;
  }
  return `Năm: ${year ?? ""}`;
}

/** Modal KPI + bảng KH — dùng chung cho cả 2 biểu đồ */
function BrandKpiModal({ brandName, filters, rows, onClose }) {
  const { combinedData } = useData();
  const [detailCustomer, setDetailCustomer] = useState(null);

  useEffect(() => {
    if (!brandName) setDetailCustomer(null);
  }, [brandName]);

  const companyMinMax = useMemo(
    () => getMinMaxOrderDates(combinedData ?? []),
    [combinedData],
  );

  const subset = useMemo(
    () => filterRowsByBrand(rows, brandName),
    [rows, brandName],
  );

  const metrics = useMemo(() => ({
    revenue: calculateRevenue(subset),
    customers: countUniqueCustomers(subset),
    orders: countUniqueOrders(subset),
    skus: countUniqueSkusBrandStyle(subset),
  }), [subset]);

  const customerTableRows = useMemo(
    () => buildCustomerRowsForBrandSubset(subset),
    [subset],
  );

  const title = brandName
    ? `${brandName} — ${periodLabelForModal(filters)}`
    : "";

  return (
    <ChartExpandModal
      open={Boolean(brandName)}
      onClose={onClose}
      title={title}
      closeOnEscape={!detailCustomer}
    >
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-sm">
            <div className="text-xs font-medium text-slate-500">Tổng Doanh Thu</div>
            <div className="mt-2 text-lg font-bold text-blue-600 sm:text-xl">
              {formatRevenueKpi(metrics.revenue)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-sm">
            <div className="text-xs font-medium text-slate-500">Số Khách Hàng</div>
            <div className="mt-2 text-lg font-bold text-amber-500 sm:text-xl">
              {formatNumber(metrics.customers)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-sm">
            <div className="text-xs font-medium text-slate-500">Số Mã SP</div>
            <div className="mt-2 text-lg font-bold text-emerald-600 sm:text-xl">
              {formatNumber(metrics.skus)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-sm">
            <div className="text-xs font-medium text-slate-500">Số Đơn Hàng</div>
            <div className="mt-2 text-lg font-bold text-violet-600 sm:text-xl">
              {formatNumber(metrics.orders)}
            </div>
          </div>
        </div>

        <section className="border border-slate-200 rounded-xl bg-white overflow-hidden shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-4 py-3">
            <h3 className="text-sm font-bold text-slate-800">
              Danh sách khách hàng đã mua
            </h3>
            <button
              type="button"
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-1"
              title="Xuất Excel"
              onClick={() =>
                exportBrandKpiExcel({
                  brandName,
                  filters,
                  metrics,
                  customerRows: customerTableRows,
                  brandRows: subset,
                })
              }
            >
              <svg
                className="h-4 w-4 shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                />
              </svg>
              Xuất Excel
            </button>
          </div>
          <div className="max-h-[min(360px,50vh)] overflow-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="sticky top-0 z-[1] bg-slate-100/95 backdrop-blur-sm">
                <tr>
                  <th className="w-10 px-3 py-2.5 text-xs font-semibold text-slate-600">#</th>
                  <th className="px-3 py-2.5 text-xs font-semibold text-slate-600">Khách hàng</th>
                  <th className="w-28 px-3 py-2.5 text-right text-xs font-semibold text-slate-600">Doanh thu</th>
                  <th className="w-24 px-3 py-2.5 text-right text-xs font-semibold text-slate-600">Số đơn</th>
                  <th className="w-28 px-3 py-2.5 text-right text-xs font-semibold text-slate-600">Số mã SP</th>
                </tr>
              </thead>
              <tbody>
                {customerTableRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      Không có dữ liệu khách hàng
                    </td>
                  </tr>
                ) : (
                  customerTableRows.map((r, i) => (
                    <tr
                      key={r.orgId}
                      role="button"
                      tabIndex={0}
                      className={`cursor-pointer border-l-2 border-transparent transition hover:border-orange-400 hover:bg-orange-50/40 ${i % 2 === 0 ? "bg-white" : "bg-slate-50/80"}`}
                      onClick={() =>
                        setDetailCustomer({
                          customerId: r.orgId,
                          customerName: r.name,
                        })
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setDetailCustomer({
                            customerId: r.orgId,
                            customerName: r.name,
                          });
                        }
                      }}
                    >
                      <td className="px-3 py-2.5 tabular-nums text-slate-500">{i + 1}</td>
                      <td className="max-w-[240px] px-3 py-2.5 font-medium leading-snug text-slate-900 sm:max-w-none">{r.name}</td>
                      <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-blue-600">{formatRevenueKpi(r.revenue)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">{formatNumber(r.orders)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">{formatNumber(r.skus)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <CustomerDetailModal
        open={Boolean(detailCustomer)}
        onClose={() => setDetailCustomer(null)}
        customer={detailCustomer}
        filteredData={rows}
        periodType={filters.periodType}
        companyMinMax={companyMinMax}
        combinedData={combinedData ?? []}
      />
    </ChartExpandModal>
  );
}

export default function ProductsBrandBarCharts() {
  const { getFilteredData, filters, indexBuildId } = useData();
  const [revenueModalBrand, setRevenueModalBrand] = useState(null);
  const [skuModalBrand, setSkuModalBrand] = useState(null);

  const closeRevenueModal = useCallback(() => setRevenueModalBrand(null), []);
  const closeSkuModal = useCallback(() => setSkuModalBrand(null), []);

  const rows = useMemo(
    () => getFilteredData(),
    [
      getFilteredData,
      filters.periodType,
      filters.periodValue,
      filters.year,
      filters.line,
      filters.salePerson,
      filters.customerType,
      indexBuildId,
    ],
  );

  const revenueChartData = useMemo(() => {
    const list = calculateRevenueByBrand(rows, 20);
    return list.map((d) => ({
      name: d.brand,
      value: d.revenue,
    }));
  }, [rows]);

  const skuChartData = useMemo(() => {
    const list = calculateSkusByBrand(rows, 20);
    return list.map((d) => ({
      name: d.brand,
      value: d.skus,
    }));
  }, [rows]);

  const yAxisWidth = 120;

  const handleRevenueBarClick = useCallback((barData, index) => {
    const name =
      barData?.name ??
      barData?.payload?.name ??
      revenueChartData[index]?.name;
    if (name) setRevenueModalBrand(name);
  }, [revenueChartData]);

  const handleSkuBarClick = useCallback((barData, index) => {
    const name =
      barData?.name ??
      barData?.payload?.name ??
      skuChartData[index]?.name;
    if (name) setSkuModalBrand(name);
  }, [skuChartData]);

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      <BrandKpiModal
        brandName={revenueModalBrand}
        filters={filters}
        rows={rows}
        onClose={closeRevenueModal}
      />
      <BrandKpiModal
        brandName={skuModalBrand}
        filters={filters}
        rows={rows}
        onClose={closeSkuModal}
      />

      <BrandBarCard title="Top 20 Thương Hiệu - Doanh Thu">
        {revenueChartData.length === 0 ? (
          <div className="flex flex-1 items-center justify-center text-sm text-slate-500">
            Không có dữ liệu
          </div>
        ) : (
          <div className="h-[480px] w-full min-h-[480px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                layout="vertical"
                data={revenueChartData}
                margin={{ top: 8, right: 16, left: 8, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 10, fill: "#64748b" }}
                  axisLine={{ stroke: "#e2e8f0" }}
                  tickFormatter={xAxisRevenueTick}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={yAxisWidth}
                  tick={{ fontSize: 10, fill: "#334155" }}
                  axisLine={{ stroke: "#e2e8f0" }}
                  interval={0}
                />
                <Tooltip content={<RevenueTooltip />} cursor={{ fill: "rgba(148, 163, 184, 0.12)" }} />
                <Bar
                  dataKey="value"
                  fill={BAR_BLUE}
                  radius={[0, 4, 4, 0]}
                  maxBarSize={22}
                  isAnimationActive
                  animationDuration={600}
                  style={{ cursor: "pointer" }}
                  onClick={handleRevenueBarClick}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </BrandBarCard>

      <BrandBarCard title="Top 20 Thương Hiệu - Số Mã SP">
        {skuChartData.length === 0 ? (
          <div className="flex flex-1 items-center justify-center text-sm text-slate-500">
            Không có dữ liệu
          </div>
        ) : (
          <div className="h-[480px] w-full min-h-[480px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                layout="vertical"
                data={skuChartData}
                margin={{ top: 8, right: 16, left: 8, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 10, fill: "#64748b" }}
                  axisLine={{ stroke: "#e2e8f0" }}
                  tickFormatter={(v) => formatNumber(v)}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={yAxisWidth}
                  tick={{ fontSize: 10, fill: "#334155" }}
                  axisLine={{ stroke: "#e2e8f0" }}
                  interval={0}
                />
                <Tooltip content={<SkuTooltip />} cursor={{ fill: "rgba(148, 163, 184, 0.12)" }} />
                <Bar
                  dataKey="value"
                  fill={BAR_GREEN}
                  radius={[0, 4, 4, 0]}
                  maxBarSize={22}
                  isAnimationActive
                  animationDuration={600}
                  style={{ cursor: "pointer" }}
                  onClick={handleSkuBarClick}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </BrandBarCard>
    </div>
  );
}
