/**
 * Base Chart Component using Recharts
 */

import { useMemo } from "react";
import {
  Bar,
  Line,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ComposedChart,
} from "recharts";
import { formatNumber } from "../../utils/formatters";

// Chart color palette
export const CHART_COLORS = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#06b6d4",
  "#ec4899",
  "#84cc16",
  "#f97316",
  "#14b8a6",
  "#a855f7",
  "#22c55e",
  "#eab308",
  "#0ea5e9",
  "#f43f5e",
  "#6366f1",
];

/**
 * Vỏ tooltip giống "Doanh Thu & Khách Hàng" — dùng cho bar chart tự build (Customers/Orders/SKU theo thời gian).
 * `rows`: { color, text, variant?: "solid" | "outline" } — outline = ô viền (line), solid = ô đặc (bar/cột).
 */
export function RechartsCompactTooltipShell({ label, rows }) {
  if (!rows?.length) return null;

  return (
    <div className="relative z-50 rounded-lg border border-slate-200 bg-white px-3 py-2.5 pr-4 text-sm shadow-md">
      <div
        className="pointer-events-none absolute top-1/2 -right-[7px] h-0 w-0 -translate-y-1/2 border-y-[7px] border-l-[7px] border-y-transparent border-l-slate-200"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute top-1/2 -right-[6px] h-0 w-0 -translate-y-1/2 border-y-[6px] border-l-[6px] border-y-transparent border-l-white"
        aria-hidden
      />
      {label != null && label !== "" && (
        <p className="mb-2 font-bold leading-tight text-slate-900">{label}</p>
      )}
      <div className="flex flex-col gap-2">
        {rows.map((row, i) => (
          <div key={i} className="flex items-center gap-2.5 text-slate-600">
            {row.variant === "outline" ? (
              <span
                className="h-3 w-3 shrink-0 rounded-sm border-2 bg-white"
                style={{ borderColor: row.color }}
                aria-hidden
              />
            ) : (
              <span
                className="h-3 w-3 shrink-0 rounded-sm shadow-sm"
                style={{ backgroundColor: row.color }}
                aria-hidden
              />
            )}
            <span className="leading-snug">{row.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Định dạng doanh thu trong tooltip (vd. 2.2 Tỷ, 645 Tr) — giống mockup */
function formatRevenueTooltipValue(value) {
  if (value == null || value === "" || Number.isNaN(Number(value))) return "0";
  const v = Number(value);
  if (v >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(1)} Tỷ`;
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(0)} Tr`;
  return formatNumber(v);
}

/**
 * Tooltip "Doanh Thu & Khách Hàng": nền trắng, viền nhạt, mũi tên phải,
 * Khách Hàng (ô viền cam) trên, Doanh thu (ô xanh đặc) dưới.
 */
const CombinedTooltip = ({ active, payload, label, customerFormatter }) => {
  if (!active || !payload || !payload.length) return null;

  const order = { customers: 0, revenue: 1 };
  const sorted = [...payload].sort(
    (a, b) => (order[a.dataKey] ?? 99) - (order[b.dataKey] ?? 99),
  );

  const rows = sorted.map((entry) => {
    const isCustomers = entry.dataKey === "customers";
    const isRevenue = entry.dataKey === "revenue";
    const barFill = entry.payload?._barFill;
    const color =
      (isRevenue && barFill) ||
      entry.color ||
      (isCustomers ? "#f59e0b" : "#3b82f6");
    let lineText = "";
    if (isCustomers) {
      const num = customerFormatter
        ? customerFormatter(entry.value)
        : formatNumber(entry.value);
      lineText = `Khách Hàng: ${num} KH`;
    } else if (isRevenue) {
      lineText = `Doanh thu: ${formatRevenueTooltipValue(entry.value)}`;
    } else {
      lineText = `${entry.name}: ${entry.value}`;
    }
    return {
      color,
      text: lineText,
      variant: isCustomers ? "outline" : "solid",
    };
  });

  return <RechartsCompactTooltipShell label={label} rows={rows} />;
};

/**
 * Combined Bar + Line Chart (for dual axis)
 */
export function CombinedChart({
  data,
  bars, // Array of { dataKey, name, color, yAxisId }
  lines, // Array of { dataKey, name, color, yAxisId }
  height = 300,
  revenueFormatter,
  customerFormatter,
  hiddenBars = [],
  hiddenLines = [],
  // Custom axis labels — defaults preserved for backward compatibility
  leftLabel = "Doanh Thu",
  rightLabel = "Số Lượng Khách",
}) {
  const allHiddenBars = new Set(hiddenBars);
  const allHiddenLines = new Set(hiddenLines);

  // Stable boolean — no need to recompute on unrelated data changes.
  const hasBarFill = useMemo(
    () => data.some((d) => d._barFill),
    [data],
  );

  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-slate-600">
        Không có dữ liệu
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis
          dataKey="name"
          tick={{ fontSize: 10, fill: "#64748b" }}
          axisLine={{ stroke: "#e2e8f0" }}
          tickFormatter={(value) => {
            // Show date in "dd/mm" format or just the date
            if (value && value.includes("-")) {
              const parts = value.split("-");
              if (parts.length === 3) {
                return `${parts[2]}/${parts[1]}`;
              }
            }
            return value;
          }}
          interval={0}
          angle={-45}
          textAnchor="end"
          height={50}
          dx={-5}
        />
        <YAxis
          yAxisId="left"
          orientation="left"
          tick={{ fontSize: 10, fill: "#64748b" }}
          axisLine={{ stroke: "#e2e8f0" }}
          tickFormatter={(value) =>
            revenueFormatter ? revenueFormatter(value) : value.toLocaleString()
          }
          label={{
            value: leftLabel,
            angle: -90,
            position: "insideLeft",
            style: { fontSize: 10, fill: "#64748b", textAnchor: "middle" },
            dx: -5,
          }}
        />
        <YAxis
          yAxisId="right"
          orientation="right"
          tick={{ fontSize: 10, fill: "#64748b" }}
          axisLine={{ stroke: "#e2e8f0" }}
          tickFormatter={(value) =>
            customerFormatter
              ? customerFormatter(value)
              : value.toLocaleString()
          }
          label={{
            value: rightLabel,
            angle: 90,
            position: "insideRight",
            style: { fontSize: 10, fill: "#64748b", textAnchor: "middle" },
            dx: 5,
          }}
        />
        <Tooltip
          content={<CombinedTooltip customerFormatter={customerFormatter} />}
        />
        {bars?.map((bar) => (
          <Bar
            key={`bar-${bar.dataKey}-${allHiddenBars.has(bar.dataKey)}`}
            dataKey={bar.dataKey}
            name={bar.name}
            fill={bar.color}
            yAxisId={bar.yAxisId || "left"}
            radius={[4, 4, 0, 0]}
            hide={allHiddenBars.has(bar.dataKey)}
            isAnimationActive
            animationDuration={800}
            animationEasing="ease-out"
          >
            {hasBarFill &&
              data.map((entry, i) => (
                <Cell
                  key={`bar-cell-${bar.dataKey}-${i}`}
                  fill={entry._barFill ?? bar.color}
                />
              ))}
          </Bar>
        ))}
        {lines?.map((line) => (
          <Line
            key={`line-${line.dataKey}-${allHiddenLines.has(line.dataKey)}`}
            type="monotone"
            dataKey={line.dataKey}
            name={line.name}
            stroke={line.color}
            strokeWidth={3}
            yAxisId={line.yAxisId || "right"}
            dot={{ r: 5, fill: "#fff", stroke: line.color, strokeWidth: 2 }}
            activeDot={{
              r: 7,
              fill: line.color,
              stroke: "#fff",
              strokeWidth: 2,
            }}
            strokeLinecap="round"
            strokeLinejoin="round"
            hide={allHiddenLines.has(line.dataKey)}
            isAnimationActive
            animationDuration={800}
            animationEasing="ease-out"
          />
        ))}
      </ComposedChart>
    </ResponsiveContainer>
  );
}

export default {
  CombinedChart,
  RechartsCompactTooltipShell,
  CHART_COLORS,
};
