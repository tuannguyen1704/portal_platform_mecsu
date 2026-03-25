/**
 * Side-by-side revenue donut charts: by product line (theo filter chung) và by sale person.
 */

import { useMemo, useState, useCallback } from "react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { useData } from "../../context/DataContext";
import {
  getAvailablePeriods,
  getDataForPeriod,
} from "../../services/dataIndexer";
import {
  buildStandardLineDonutData,
  calculateRevenueBySalePerson,
  STANDARD_PRODUCT_LINES,
} from "../../utils/dataTransform";
import { formatRevenueKpi } from "../../utils/formatters";
import { CHART_COLORS } from "../charts/ChartComponents";

function applySalePersonFilterOnly(rows, filters) {
  if (!rows?.length) return [];
  let data = rows;
  if (filters.salePerson && filters.salePerson !== "all") {
    data = data.filter(
      (r) =>
        r.sale_person === filters.salePerson ||
        r.main_sale_name === filters.salePerson,
    );
  }
  return data;
}

function periodMatchesDashboardYear(periodValue, year) {
  if (year == null || year === "") return true;
  const ys = String(year);
  const s = String(periodValue);
  return s === ys || s.startsWith(`${ys}-`);
}

function seriesHasLineSales(series) {
  return (series || []).some((s) => (s.value || 0) > 0);
}

/**
 * Kỳ đang chọn có doanh số nhưng JSON không có `line` (vd. 2026) → tìm kỳ mới nhất cùng loại có M00…MM.
 */
function findFallbackRowsForLineDonut(indexes, filters) {
  const pt = filters.periodType;
  const periods = getAvailablePeriods(indexes, pt);
  if (!periods.length) return { rows: [], periodValue: null };

  const tryPeriod = (pv) =>
    applySalePersonFilterOnly(getDataForPeriod(indexes, pt, pv), filters);

  const sortedAsc = [...periods].sort((a, b) =>
    String(a).localeCompare(String(b)),
  );
  const newestFirst = sortedAsc.slice().reverse();
  const { year } = filters;

  const check = (rows) => seriesHasLineSales(buildStandardLineDonutData(rows));

  if (year != null && year !== "") {
    for (const pv of newestFirst) {
      if (!periodMatchesDashboardYear(pv, year)) continue;
      const rows = tryPeriod(pv);
      if (check(rows)) return { rows, periodValue: pv };
    }
  }
  for (const pv of newestFirst) {
    const rows = tryPeriod(pv);
    if (check(rows)) return { rows, periodValue: pv };
  }
  return { rows: [], periodValue: null };
}

function DonutCardShell({ title, headerRight, children }) {
  return (
    <div className="chart-card-compact flex flex-col min-h-[380px] sm:min-h-[440px]">
      <div className="chart-header">
        <div className="chart-header__title-row w-full justify-between gap-3">
          <h2>{title}</h2>
          {headerRight}
        </div>
      </div>
      <div className="flex min-h-[320px] w-full flex-1 items-center justify-center py-2">
        {children}
      </div>
    </div>
  );
}

function LineDonutTooltip({ active, payload, totalRevenue }) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  const name = item.name;
  const value = item.value ?? 0;
  const fill = item.payload?.fill ?? "#3b82f6";
  const pct = totalRevenue > 0 ? (value / totalRevenue) * 100 : 0;
  const lineText = `${name}: ${formatRevenueKpi(value)} (${pct.toFixed(1)}%)`;

  return (
    <div className="rounded-lg bg-slate-900 px-3 py-2.5 text-sm text-white shadow-xl ring-1 ring-slate-700/80">
      <div className="mb-1.5 font-bold leading-tight">{name}</div>
      <div className="flex items-center gap-2.5 text-slate-100">
        <span
          className="h-3 w-6 shrink-0 rounded-sm shadow-inner"
          style={{ backgroundColor: fill }}
          aria-hidden
        />
        <span className="leading-snug">{lineText}</span>
      </div>
    </div>
  );
}

/** Donut cố định 5 line M00…MM + legend bên phải (theo filter Overview). */
function StandardLineDonut({ series }) {
  const [hiddenLines, setHiddenLines] = useState(() => new Set());
  const [activeIndex, setActiveIndex] = useState(null);

  const toggleLine = useCallback((code, isOnlyOneVisible) => {
    if (isOnlyOneVisible) return;
    setHiddenLines((prev) => {
      const next = new Set(prev);
      if (next.has(code)) {
        next.delete(code);
      } else {
        next.add(code);
      }
      return next;
    });
  }, []);

  const pieData = useMemo(
    () => (series || []).filter((d) => d.value > 0 && !hiddenLines.has(d.name)),
    [series, hiddenLines],
  );

  const totalRevenue = useMemo(
    () => (series || []).reduce((s, d) => s + (d.value || 0), 0),
    [series],
  );

  const handleMouseEnter = useCallback((_, index) => {
    setActiveIndex(index);
  }, []);

  const handleMouseLeave = useCallback(() => {
    setActiveIndex(null);
  }, []);

  if (!series?.length) {
    return <div className="text-slate-muted text-sm py-12">Không có dữ liệu</div>;
  }

  if (!pieData.length) {
    return (
      <div className="text-slate-muted text-sm py-12">
        Không có doanh số theo line trong kỳ này
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col items-center gap-4 sm:flex-row sm:items-center sm:justify-center">
      <div className="h-[300px] w-full max-w-[320px] sm:h-[320px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
            <Pie
              data={pieData}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius="50%"
              outerRadius="76%"
              paddingAngle={2}
              isAnimationActive={true}
              animationDuration={800}
              animationEasing="ease-out"
              onMouseEnter={handleMouseEnter}
              onMouseLeave={handleMouseLeave}
            >
              {pieData.map((entry, index) => {
                const isActive = activeIndex === index;
                return (
                  <Cell
                    key={entry.name}
                    fill={entry.fill}
                    stroke={isActive ? entry.fill : "transparent"}
                    strokeWidth={isActive ? 3 : 0}
                    style={{
                      filter: isActive ? "brightness(1.15)" : "none",
                      transform: isActive ? "scale(1.03)" : "scale(1)",
                      transformOrigin: "center",
                      transition: "all 0.2s ease",
                    }}
                  />
                );
              })}
            </Pie>
            <Tooltip
              content={(props) => (
                <LineDonutTooltip {...props} totalRevenue={totalRevenue} />
              )}
              cursor={false}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="flex flex-col justify-center gap-3 pl-0 sm:pl-3">
        {STANDARD_PRODUCT_LINES.map((code) => {
          const item = series.find((s) => s.name === code);
          const fill = item?.fill ?? "#94a3b8";
          const isHidden = hiddenLines.has(code);
          const isOnlyOneVisible = pieData.length === 1 && !isHidden;
          return (
            <div
              key={code}
              onClick={() => toggleLine(code, isOnlyOneVisible)}
              className={`flex items-center gap-2.5 text-sm sm:text-base cursor-pointer select-none transition-all duration-300 ${
                isHidden ? "opacity-40" : "opacity-100"
              } ${isOnlyOneVisible ? "cursor-not-allowed" : ""}`}
              title={
                isOnlyOneVisible
                  ? "Phải giữ lại ít nhất 1 line"
                  : isHidden
                    ? "Hiển thị lại"
                    : "Ẩn"
              }
            >
              <span
                className="h-3.5 w-7 shrink-0 rounded-sm shadow-sm transition-all duration-300"
                style={{
                  backgroundColor: fill,
                }}
                aria-hidden
              />
              <span
                className={`font-semibold text-slate-800 transition-all duration-300 ${
                  isHidden ? "line-through" : ""
                }`}
              >
                {code}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Chỉ giữ slice ≥ minShare * tổng doanh thu (vd. 1%). Nếu rỗng thì giữ 1 người cao nhất. */
function filterSalePersonDonutByMinShare(all, minShare = 0.01) {
  if (!all?.length) return [];
  const grandTotal = all.reduce((s, d) => s + (d.value || 0), 0);
  if (grandTotal <= 0) return all;
  const kept = all.filter((d) => (d.value || 0) / grandTotal >= minShare);
  if (kept.length > 0) return kept;
  const top = [...all].sort((a, b) => (b.value || 0) - (a.value || 0))[0];
  return top ? [top] : [];
}

function RevenueDonut({ data, tooltipPercentDenominator }) {
  const [hiddenItems, setHiddenItems] = useState(() => new Set());
  const [activeIndex, setActiveIndex] = useState(null);

  const toggleItem = useCallback((name, isOnlyOneVisible) => {
    if (isOnlyOneVisible) return;
    setHiddenItems((prev) => {
      const next = new Set(prev);
      if (next.has(name)) {
        next.delete(name);
      } else {
        next.add(name);
      }
      return next;
    });
  }, []);

  const visibleData = useMemo(
    () => (data || []).filter((d) => !hiddenItems.has(d.name)),
    [data, hiddenItems],
  );

  /** Gắn màu vào từng slice để tooltip đọc được fill (giống donut Line). */
  const chartData = useMemo(
    () =>
      visibleData.map((entry) => {
        const colorIndex = data.findIndex((d) => d.name === entry.name);
        return {
          ...entry,
          fill: CHART_COLORS[colorIndex % CHART_COLORS.length],
        };
      }),
    [visibleData, data],
  );

  const totalVisibleRevenue = useMemo(
    () => chartData.reduce((s, d) => s + (d.value || 0), 0),
    [chartData],
  );

  const tooltipTotalForPct =
    tooltipPercentDenominator != null && tooltipPercentDenominator > 0
      ? tooltipPercentDenominator
      : totalVisibleRevenue;

  const handleMouseEnter = useCallback((_, index) => {
    setActiveIndex(index);
  }, []);

  const handleMouseLeave = useCallback(() => {
    setActiveIndex(null);
  }, []);

  if (!data?.length) {
    return <div className="text-slate-muted text-sm py-12">Không có dữ liệu</div>;
  }

  return (
    <div className="flex w-full flex-col items-center gap-4 sm:flex-row sm:items-center sm:justify-center">
      <div className="h-[320px] w-full max-w-[320px] shrink-0 sm:h-[340px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
            <Pie
              data={chartData}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius="50%"
              outerRadius="76%"
              paddingAngle={2}
              isAnimationActive={true}
              animationDuration={800}
              animationEasing="ease-out"
              onMouseEnter={handleMouseEnter}
              onMouseLeave={handleMouseLeave}
            >
              {chartData.map((entry, index) => {
                const fill = entry.fill;
                const isActive = activeIndex === index;
                return (
                  <Cell
                    key={`cell-${entry.name}`}
                    fill={fill}
                    stroke={isActive ? fill : "transparent"}
                    strokeWidth={isActive ? 3 : 0}
                    style={{
                      filter: isActive ? "brightness(1.15)" : "none",
                      transform: isActive ? "scale(1.03)" : "scale(1)",
                      transformOrigin: "center",
                      transition: "all 0.2s ease",
                    }}
                  />
                );
              })}
            </Pie>
            <Tooltip
              content={(props) => (
                <LineDonutTooltip
                  {...props}
                  totalRevenue={tooltipTotalForPct}
                />
              )}
              cursor={false}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      {/* Legend tùy chỉnh: luôn hiển thị đủ mục (Recharts Legend chỉ theo data Pie → bị mất khi ẩn) */}
      <div className="flex w-full min-w-0 flex-1 flex-col justify-center gap-2 pl-0 sm:max-w-[min(100%,24rem)] sm:pl-2">
        {data.map((entry, index) => {
          const fill = CHART_COLORS[index % CHART_COLORS.length];
          const isHidden = hiddenItems.has(entry.name);
          const isOnlyOneVisible = visibleData.length === 1 && !isHidden;
          return (
            <div
              key={entry.name}
              role="button"
              tabIndex={0}
              onClick={() => toggleItem(entry.name, isOnlyOneVisible)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  toggleItem(entry.name, isOnlyOneVisible);
                }
              }}
              className={`flex cursor-pointer select-none items-center gap-2.5 text-xs transition-all duration-300 sm:text-sm ${
                isHidden ? "opacity-40" : "opacity-100"
              } ${isOnlyOneVisible ? "cursor-not-allowed" : ""}`}
              title={
                isOnlyOneVisible
                  ? "Phải giữ lại ít nhất 1 sale person"
                  : isHidden
                    ? "Hiển thị lại"
                    : "Ẩn"
              }
            >
              <span
                className="h-3.5 w-7 shrink-0 rounded-full shadow-sm"
                style={{ backgroundColor: fill }}
                aria-hidden
              />
              <span
                className={`min-w-0 break-all font-semibold leading-snug text-slate-800 ${
                  isHidden ? "line-through" : ""
                }`}
              >
                {entry.name}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function OverviewRevenueDonuts() {
  const {
    getFilteredData,
    getFilteredDataIgnoringLine,
    filters,
    indexManager,
    indexBuildId,
  } = useData();

  const primaryLineRows = useMemo(
    () => getFilteredDataIgnoringLine(),
    [getFilteredDataIgnoringLine, filters],
  );

  const { lineDonutSeries } = useMemo(() => {
    const primarySeries = buildStandardLineDonutData(primaryLineRows);
    if (seriesHasLineSales(primarySeries)) {
      return { lineDonutSeries: primarySeries };
    }

    const indexes = indexManager?.getIndexes();
    if (!indexes) {
      return { lineDonutSeries: primarySeries };
    }

    const { rows: fbRows } = findFallbackRowsForLineDonut(indexes, filters);
    if (
      fbRows.length &&
      seriesHasLineSales(buildStandardLineDonutData(fbRows))
    ) {
      return { lineDonutSeries: buildStandardLineDonutData(fbRows) };
    }

    return { lineDonutSeries: primarySeries };
  }, [primaryLineRows, filters, indexManager, indexBuildId]);

  const filteredData = useMemo(
    () => getFilteredData(),
    [getFilteredData, filters],
  );

  const { saleDonutData, saleDonutGrandTotal } = useMemo(() => {
    const all = calculateRevenueBySalePerson(filteredData).map((r) => ({
      name: r.salePerson,
      value: r.revenue,
    }));
    const grandTotal = all.reduce((s, d) => s + (d.value || 0), 0);
    const filtered = filterSalePersonDonutByMinShare(all, 0.01);
    return { saleDonutData: filtered, saleDonutGrandTotal: grandTotal };
  }, [filteredData]);

  const filterSummary = useMemo(() => {
    const typeLabel =
      {
        day: "Ngày",
        month: "Tháng",
        quarter: "Quý",
        year: "Năm",
      }[filters.periodType] || filters.periodType;
    const valueLabel = filters.periodValue ?? "—";
    return `Theo: ${typeLabel} (${valueLabel})`;
  }, [filters.periodType, filters.periodValue]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
      <DonutCardShell
        title="Doanh Số Theo Line"
        headerRight={
          <span className="text-[11px] sm:text-sm text-slate-muted text-right max-w-[min(100%,14rem)] sm:max-w-none leading-snug">
            {filterSummary}
          </span>
        }
      >
        <StandardLineDonut series={lineDonutSeries} />
      </DonutCardShell>
      <DonutCardShell
        title="Doanh Số Theo Sale Person"
        headerRight={
          <span className="text-[11px] sm:text-sm text-slate-muted text-right max-w-[min(100%,14rem)] sm:max-w-none leading-snug">
            {filterSummary}
          </span>
        }
      >
        <RevenueDonut
          data={saleDonutData}
          tooltipPercentDenominator={saleDonutGrandTotal}
        />
      </DonutCardShell>
    </div>
  );
}
