/**
 * Số Khách Hàng theo thời gian — 2025 = xanh dương, 2026 = xanh lá
 */

import { useMemo, useState, memo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { RechartsCompactTooltipShell } from './ChartComponents';
import { formatNumber } from '../../utils/formatters';
import { BLUE, GREEN, yearColor } from '../../utils/chartColors';
import ChartExpandButton from './ChartExpandButton';
import ChartExpandModal from './ChartExpandModal';

const COMPACT_H = 200;
const MODAL_H = 440;

// Stable per-entry color function — defined outside component.
function makeCustomersBarColor(entry) {
  return yearColor(entry._period ?? entry.name);
}

const CustomersBarBody = memo(function CustomersBarBody({
  chartData,
  height,
  barColor,
  hiddenCustomers,
  setHiddenCustomers,
  totalCustomers,
}) {
  const tickFs = height >= 400 ? 11 : 10;
  const xAxisH = height >= 400 ? 58 : 50;

  return (
    <>
      <p className="text-slate-400 text-[10px] mb-2">
        Tổng KH:{" "}
        <span className="font-semibold text-slate-600">
          {formatNumber(totalCustomers)}
        </span>
      </p>
      <div className="relative w-full" style={{ height }}>
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis
              dataKey="name"
              tick={{ fontSize: tickFs, fill: "#64748b" }}
              axisLine={{ stroke: "#e2e8f0" }}
              tickFormatter={(value) => {
                if (value && value.includes("-")) {
                  const parts = value.split("-");
                  if (parts.length === 3) return `${parts[2]}/${parts[1]}`;
                }
                return value;
              }}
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
                value: "Số Khách Hàng",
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
                        text: `Khách Hàng: ${formatNumber(val)} KH`,
                      },
                    ]}
                  />
                );
              }}
              cursor={{ fill: "rgba(148, 163, 184, 0.12)" }}
            />
            <Bar
              dataKey="customers"
              name="Số Khách Hàng"
              radius={[4, 4, 0, 0]}
              hide={hiddenCustomers}
              isAnimationActive
              animationDuration={800}
              animationEasing="ease-out"
            >
              {chartData.map((entry, index) => (
                <Cell key={`c-${entry.name}-${index}`} fill={barColor(entry)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="flex items-center justify-center gap-6 mt-2 pt-2 border-t border-slate-100">
        <button
          type="button"
          onClick={() => setHiddenCustomers(!hiddenCustomers)}
          className={`flex items-center gap-2 rounded-md px-1 py-0.5 transition-all duration-200 hover:bg-slate-50 active:scale-[0.98] ${hiddenCustomers ? "opacity-40" : "opacity-100"}`}
        >
          <div className="w-4 h-3 bg-blue-500 rounded-sm" />
          <span className="text-xs text-slate-600">Số Khách Hàng</span>
        </button>
      </div>
    </>
  );
});

export default function CustomersOverTimeChart({ data, uniqueCustomersTotal }) {
  const [hiddenCustomers, setHiddenCustomers] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const chartData = useMemo(() => {
    if (!data?.length) return [];
    return data.map((item) => {
      const period = item.name || item.period;
      return {
        name: period,
        customers: item.customers ?? 0,
        _period: period,
      };
    });
  }, [data]);

  const totalCustomers = useMemo(() => {
    if (uniqueCustomersTotal != null) return uniqueCustomersTotal;
    if (!chartData.length) return 0;
    return chartData.reduce((s, d) => s + (d.customers || 0), 0);
  }, [chartData, uniqueCustomersTotal]);

  const barColor = makeCustomersBarColor;

  const title = "Số Khách Hàng theo Thời Gian";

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
        <CustomersBarBody
          chartData={chartData}
          barColor={barColor}
          hiddenCustomers={hiddenCustomers}
          setHiddenCustomers={setHiddenCustomers}
          totalCustomers={totalCustomers}
          height={COMPACT_H}
        />
      </div>
      <ChartExpandModal
        open={expanded}
        onClose={() => setExpanded(false)}
        title={title}
      >
        <CustomersBarBody
          chartData={chartData}
          barColor={barColor}
          hiddenCustomers={hiddenCustomers}
          setHiddenCustomers={setHiddenCustomers}
          totalCustomers={totalCustomers}
          height={MODAL_H}
        />
      </ChartExpandModal>
    </>
  );
}
