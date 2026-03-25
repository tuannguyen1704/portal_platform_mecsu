/**
 * Số Mã Sản Phẩm theo Thời Gian — 2025 = xanh dương, 2026 = xanh lá
 */

import { useMemo, useState, memo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { RechartsCompactTooltipShell } from "./ChartComponents";
import { formatNumber } from "../../utils/formatters";
import { BLUE, GREEN, yearColor, periodToLabel } from "../../utils/chartColors";
import ChartExpandButton from "./ChartExpandButton";
import ChartExpandModal from "./ChartExpandModal";

const COMPACT_H = 200;
const MODAL_H = 440;

// Stable per-entry color function.
function makeSkusBarColor(entry) {
  return yearColor(entry._period ?? entry.dateLabel);
}

const SkusBarBody = memo(function SkusBarBody({
  chartData,
  height,
  barColor,
  hidden,
  setHidden,
  totalSkus,
}) {
  const tickFs = height >= 400 ? 10 : 9;
  const xAxisH = height >= 400 ? 64 : 56;

  return (
    <>
      <p className="text-slate-400 text-[10px] mb-2">
        Tổng SKU:{" "}
        <span className="font-semibold text-slate-600">
          {formatNumber(totalSkus)}
        </span>
      </p>
      <div className="relative w-full" style={{ height }}>
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis
              dataKey="dateLabel"
              tick={{ fontSize: tickFs, fill: "#64748b" }}
              axisLine={{ stroke: "#e2e8f0" }}
              tickFormatter={(v) => v}
              interval={0}
              angle={-45}
              textAnchor="end"
              height={xAxisH}
              dx={-5}
            />
            <YAxis
              tick={{ fontSize: 12, fill: "#64748b" }}
              axisLine={{ stroke: "#e2e8f0" }}
              tickFormatter={(v) => formatNumber(v)}
              label={{
                value: "Số Mã Sản Phẩm",
                angle: -90,
                position: "insideLeft",
                style: { fontSize: 10, fill: "#64748b", textAnchor: "middle" },
                dx: -5,
              }}
            />
            <Tooltip
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                const row = payload[0].payload;
                const color = barColor(row);
                const val = payload[0].value;
                return (
                  <RechartsCompactTooltipShell
                    label={label}
                    rows={[
                      {
                        color,
                        text: `Số Mã Sản Phẩm: ${formatNumber(val)}`,
                      },
                    ]}
                  />
                );
              }}
              cursor={{ fill: "rgba(148, 163, 184, 0.12)" }}
            />
            <Bar
              dataKey="skus"
              name="Số Mã Sản Phẩm"
              radius={[4, 4, 0, 0]}
              hide={hidden}
              isAnimationActive
              animationDuration={800}
              animationEasing="ease-out"
            >
              {chartData.map((entry, index) => (
                <Cell
                  key={`s-${entry.dateLabel}-${index}`}
                  fill={barColor(entry)}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="flex items-center justify-center gap-6 mt-2 pt-2 border-t border-slate-100">
        <button
          type="button"
          onClick={() => setHidden(!hidden)}
          className={`flex items-center gap-2 rounded-md px-1 py-0.5 transition-all duration-200 hover:bg-slate-50 active:scale-[0.98] ${hidden ? "opacity-40" : "opacity-100"}`}
        >
          <span
            className="w-3 h-3 rounded-full bg-blue-500 shrink-0"
            aria-hidden
          />
          <span className="text-xs text-slate-600">Số Mã Sản Phẩm</span>
        </button>
      </div>
    </>
  );
});

export default function SkusOverTimeChart({ data, uniqueSkusTotal }) {
  const [hidden, setHidden] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const chartData = useMemo(() => {
    if (!data?.length) return [];
    return data.map((item) => {
      const period = item.period || item.name;
      return {
        dateLabel: periodToLabel(period),
        skus: item.skus ?? 0,
        _period: period,
      };
    });
  }, [data]);

  const totalSkus = useMemo(() => {
    if (uniqueSkusTotal != null) return uniqueSkusTotal;
    if (!chartData.length) return 0;
    return chartData.reduce((s, d) => s + (d.skus || 0), 0);
  }, [chartData, uniqueSkusTotal]);

  const barColor = makeSkusBarColor;

  const title = "Số Mã Sản Phẩm theo Thời Gian";

  if (!chartData.length) {
    return (
      <>
        <div className="chart-card-compact">
          <div className="chart-header">
            <div className="chart-header__title-row">
              <h2>{title}</h2>
              <ChartExpandButton onClick={() => setExpanded(true)} />
            </div>
          </div>
          <div className="flex items-center justify-center h-[200px] text-slate-400 text-sm">
            Không có dữ liệu
          </div>
        </div>
        <ChartExpandModal
          open={expanded}
          onClose={() => setExpanded(false)}
          title={title}
        >
          <div className="flex items-center justify-center min-h-[200px] text-slate-400 text-sm">
            Không có dữ liệu
          </div>
        </ChartExpandModal>
      </>
    );
  }

  return (
    <>
      <div className="chart-card-compact">
        <div className="chart-header">
          <div className="chart-header__title-row">
            <h2>{title}</h2>
            <ChartExpandButton onClick={() => setExpanded(true)} />
          </div>
        </div>
        <SkusBarBody
          chartData={chartData}
          barColor={barColor}
          hidden={hidden}
          setHidden={setHidden}
          totalSkus={totalSkus}
          height={COMPACT_H}
        />
      </div>
      <ChartExpandModal
        open={expanded}
        onClose={() => setExpanded(false)}
        title={title}
      >
        <SkusBarBody
          chartData={chartData}
          barColor={barColor}
          hidden={hidden}
          setHidden={setHidden}
          totalSkus={totalSkus}
          height={MODAL_H}
        />
      </ChartExpandModal>
    </>
  );
}
