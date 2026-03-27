/**
 * Donut doanh thu theo danh sách { name, value } — tái sử dụng pattern OverviewRevenueDonuts/RevenueDonut.
 */

import { useMemo, useState, useCallback } from "react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { formatRevenueKpi } from "../../utils/formatters";
import { CHART_COLORS } from "./ChartComponents";

function CategoryTooltip({ active, payload, totalRevenue }) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  const name = item.name;
  const value = item.value ?? 0;
  const fill = item.payload?.fill ?? "#3b82f6";
  const pct = totalRevenue > 0 ? (value / totalRevenue) * 100 : 0;

  return (
    <div className="rounded-lg bg-slate-900 px-3 py-2.5 text-sm text-white shadow-xl ring-1 ring-slate-700/80">
      <div className="mb-1.5 font-bold leading-tight">{name}</div>
      <div className="flex items-center gap-2.5 text-slate-100">
        <span
          className="h-3 w-6 shrink-0 rounded-sm shadow-inner"
          style={{ backgroundColor: fill }}
          aria-hidden
        />
        <span className="leading-snug">
          {formatRevenueKpi(value)} ({pct.toFixed(1)}%)
        </span>
      </div>
    </div>
  );
}

/**
 * @param {{ data: { name: string, value: number }[], tooltipPercentDenominator?: number }} props
 */
export default function CategoryRevenueDonut({ data, tooltipPercentDenominator }) {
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
    return (
      <div className="text-slate-500 text-sm py-12">Không có dữ liệu</div>
    );
  }

  return (
    <div className="flex w-full flex-col items-center gap-4 sm:flex-row sm:items-center sm:justify-center">
      <div className="h-[360px] w-full max-w-[360px] shrink-0 sm:h-[380px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
            <Pie
              data={chartData}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius="48%"
              outerRadius="88%"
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
                <CategoryTooltip
                  {...props}
                  totalRevenue={tooltipTotalForPct}
                />
              )}
              cursor={false}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="flex w-full min-w-0 flex-1 flex-col justify-center gap-2 pl-0 sm:pl-3">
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
              className={`group flex cursor-pointer select-none items-center gap-2.5 text-xs transition-all duration-300 sm:text-sm ${
                isHidden ? "opacity-40" : "opacity-100"
              } ${isOnlyOneVisible ? "cursor-not-allowed" : ""}`}
              title={
                isOnlyOneVisible
                  ? "Phải giữ lại ít nhất một mục"
                  : isHidden
                    ? "Hiển thị lại"
                    : "Ẩn"
              }
            >
              <span className="min-w-0 flex-1 truncate text-[11px] font-medium leading-snug text-slate-700">
                {entry.name}
              </span>
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full shadow-sm transition-transform duration-200 group-hover:scale-125"
                style={{ backgroundColor: fill }}
                aria-hidden
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
