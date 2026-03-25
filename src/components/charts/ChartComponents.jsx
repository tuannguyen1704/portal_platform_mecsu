/**
 * Base Chart Component using Recharts
 */

import { useMemo, useState } from "react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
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
];

/** Định dạng số tooltip: ≥ tỷ → X.X Tỷ, ≥ triệu → X Tr, còn lại locale. */
function fmtTooltipValue(value, formatter) {
  if (
    value == null ||
    String(value).trim() === "" ||
    Number.isNaN(Number(value))
  )
    return "0";
  if (formatter) return formatter(value);
  const v = Number(value);
  if (v >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(1)} Tỷ`;
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(0)} Tr`;
  return formatNumber(v);
}

/**
 * Tooltip chuẩn cho Bar / Line / Area chart — nền trắng, viền nhạt, mũi tên phải,
 * mỗi dòng: ô màu đặc + "Name: Value".
 */
const CustomTooltip = ({ active, payload, label, formatter }) => {
  if (!active || !payload || !payload.length) return null;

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
      <p className="mb-2 font-bold leading-tight text-slate-900">{label}</p>
      <div className="flex flex-col gap-2">
        {payload.map((entry) => {
          const color = entry.color || CHART_COLORS[0];
          const lineText = `${entry.name}: ${fmtTooltipValue(entry.value, formatter)}`;
          return (
            <div
              key={String(entry.dataKey)}
              className="flex items-center gap-2.5 text-slate-600"
            >
              <span
                className="h-3 w-3 shrink-0 rounded-sm shadow-sm"
                style={{ backgroundColor: color }}
                aria-hidden
              />
              <span className="leading-snug">{lineText}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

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

/**
 * Bar Chart Component
 */
export function BarChartComponent({
  data,
  dataKey,
  name,
  title,
  height = 300,
  color = CHART_COLORS[0],
  horizontal = false,
  formatter,
}) {
  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-slate-600">
        Không có dữ liệu
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout={horizontal ? "vertical" : "horizontal"}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis
          dataKey="name"
          tick={{ fontSize: 12, fill: "#64748b" }}
          axisLine={{ stroke: "#e2e8f0" }}
        />
        <YAxis
          tick={{ fontSize: 12, fill: "#64748b" }}
          axisLine={{ stroke: "#e2e8f0" }}
          tickFormatter={(value) =>
            formatter ? formatter(value) : value.toLocaleString()
          }
        />
        <Tooltip content={<CustomTooltip formatter={formatter} />} />
        <Bar
          dataKey={dataKey}
          name={name}
          fill={color}
          radius={[4, 4, 0, 0]}
          isAnimationActive
          animationDuration={750}
          animationEasing="ease-out"
        />
      </BarChart>
    </ResponsiveContainer>
  );
}

/**
 * Line Chart Component
 */
export function LineChartComponent({
  data,
  dataKey,
  name,
  title,
  height = 300,
  color = CHART_COLORS[0],
  formatter,
  showArea = false,
}) {
  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-slate-600">
        Không có dữ liệu
      </div>
    );
  }

  const ChartComponent = showArea ? AreaChart : LineChart;
  const DataComponent = showArea ? Area : Line;

  return (
    <ResponsiveContainer width="100%" height={height}>
      <ChartComponent data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis
          dataKey="name"
          tick={{ fontSize: 12, fill: "#64748b" }}
          axisLine={{ stroke: "#e2e8f0" }}
        />
        <YAxis
          tick={{ fontSize: 12, fill: "#64748b" }}
          axisLine={{ stroke: "#e2e8f0" }}
          tickFormatter={(value) =>
            formatter ? formatter(value) : value.toLocaleString()
          }
        />
        <Tooltip content={<CustomTooltip formatter={formatter} />} />
        <DataComponent
          type="monotone"
          dataKey={dataKey}
          name={name}
          stroke={color}
          fill={color}
          fillOpacity={0.1}
          strokeWidth={2}
          isAnimationActive
          animationDuration={750}
          animationEasing="ease-out"
        />
      </ChartComponent>
    </ResponsiveContainer>
  );
}

/**
 * Multi-Line Chart Component
 */
export function MultiLineChart({
  data,
  lines, // Array of { dataKey, name, color }
  height = 300,
  formatter,
}) {
  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-slate-600">
        Không có dữ liệu
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis
          dataKey="name"
          tick={{ fontSize: 12, fill: "#64748b" }}
          axisLine={{ stroke: "#e2e8f0" }}
        />
        <YAxis
          tick={{ fontSize: 12, fill: "#64748b" }}
          axisLine={{ stroke: "#e2e8f0" }}
          tickFormatter={(value) =>
            formatter ? formatter(value) : value.toLocaleString()
          }
        />
        <Tooltip content={<CustomTooltip formatter={formatter} />} />
        <Legend />
        {lines.map((line, index) => (
          <Line
            key={line.dataKey}
            type="monotone"
            dataKey={line.dataKey}
            name={line.name}
            stroke={line.color || CHART_COLORS[index % CHART_COLORS.length]}
            strokeWidth={2}
            dot={{ r: 3 }}
            isAnimationActive
            animationDuration={750}
            animationEasing="ease-out"
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

/**
 * Pie Chart Component
 */
export function PieChartComponent({
  data,
  dataKey = "value",
  nameKey = "name",
  height = 300,
  colors = CHART_COLORS,
}) {
  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-slate-600">
        Không có dữ liệu
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie
          data={data}
          dataKey={dataKey}
          nameKey={nameKey}
          cx="50%"
          cy="50%"
          outerRadius={80}
          innerRadius={40}
          paddingAngle={2}
          isAnimationActive
          animationDuration={750}
          animationEasing="ease-out"
        >
          {data.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
          ))}
        </Pie>
        <Tooltip />
        <Legend />
      </PieChart>
    </ResponsiveContainer>
  );
}

/**
 * Donut Chart Component
 */
export function DonutChartComponent({
  data,
  dataKey = "value",
  nameKey = "name",
  height = 300,
  colors = CHART_COLORS,
  centerLabel,
  centerValue,
}) {
  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-slate-600">
        Không có dữ liệu
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie
          data={data}
          dataKey={dataKey}
          nameKey={nameKey}
          cx="50%"
          cy="50%"
          innerRadius={60}
          outerRadius={100}
          paddingAngle={2}
          isAnimationActive
          animationDuration={750}
          animationEasing="ease-out"
        >
          {data.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
          ))}
        </Pie>
        <Tooltip />
        <Legend />
        {centerLabel && (
          <text x="50%" y="45%" textAnchor="middle" dominantBaseline="middle">
            <tspan
              x="50%"
              dy="-10"
              className="text-lg font-bold fill-slate-700"
            >
              {centerValue}
            </tspan>
            <tspan x="50%" dy="20" className="text-xs fill-slate-500">
              {centerLabel}
            </tspan>
          </text>
        )}
      </PieChart>
    </ResponsiveContainer>
  );
}

/**
 * Custom Legend Component for Combined Chart
 */
const CustomLegend = ({ bars, lines }) => {
  return null; // Legend is handled externally in the component
};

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
}) {
  const [internalHiddenBars, setInternalHiddenBars] = useState(new Set());
  const [internalHiddenLines, setInternalHiddenLines] = useState(new Set());

  // Merge internal state with external props
  const allHiddenBars = new Set([...hiddenBars, ...internalHiddenBars]);
  const allHiddenLines = new Set([...hiddenLines, ...internalHiddenLines]);

  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-slate-600">
        Không có dữ liệu
      </div>
    );
  }

  const handleLegendClick = (dataKey, type) => {
    if (type === "bar") {
      setInternalHiddenBars((prev) => {
        const newSet = new Set(prev);
        if (newSet.has(dataKey)) {
          newSet.delete(dataKey);
        } else {
          newSet.add(dataKey);
        }
        return newSet;
      });
    } else {
      setInternalHiddenLines((prev) => {
        const newSet = new Set(prev);
        if (newSet.has(dataKey)) {
          newSet.delete(dataKey);
        } else {
          newSet.add(dataKey);
        }
        return newSet;
      });
    }
  };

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
            value: "Doanh Thu",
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
            value: "Số Lượng Khách",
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
            {data.some((d) => d._barFill) &&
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
  BarChartComponent,
  LineChartComponent,
  MultiLineChart,
  PieChartComponent,
  DonutChartComponent,
  CombinedChart,
  RechartsCompactTooltipShell,
  CHART_COLORS,
};
