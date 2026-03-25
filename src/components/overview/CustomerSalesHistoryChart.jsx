/**
 * Lịch sử Doanh thu (cột cam, trục Y trái VNĐ) & Đơn hàng (đường xanh, trục Y phải)
 */

import { useMemo, useState } from "react";
import {
  ComposedChart,
  Bar,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { formatNumber } from "../../utils/formatters";
import { aggregateCustomerSalesByPeriod } from "../../utils/dataTransform";
import { RechartsCompactTooltipShell } from "../charts/ChartComponents";

function formatAxisVnd(v) {
  if (v == null || Number.isNaN(Number(v))) return "0";
  const n = Number(v);
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `${Math.round(n / 1_000_000)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`;
  return formatNumber(Math.round(n));
}

function HistoryTooltip({ active, payload, label, showRevenue, showOrders }) {
  if (!active || !payload?.length) return null;
  const rows = [];
  for (const p of payload) {
    if (p.dataKey === "_ordersFill") continue;
    if (p.dataKey === "revenue" && showRevenue) {
      rows.push({
        color: "#fb923c",
        text: `Doanh thu: ${formatAxisVnd(p.value)} VNĐ`,
        variant: "solid",
      });
    } else if (p.dataKey === "orders" && showOrders) {
      rows.push({
        color: "#3b82f6",
        text: `Đơn hàng: ${formatNumber(p.value)}`,
        variant: "outline",
      });
    }
  }
  if (!rows.length) return null;
  return <RechartsCompactTooltipShell label={label} rows={rows} />;
}

export default function CustomerSalesHistoryChart({ rows }) {
  const [periodType, setPeriodType] = useState("month");
  /** Bật/tắt hiển thị từng chuỗi trên biểu đồ (legend vẫn hiện — chỉ mờ + gạch ngang) */
  const [showRevenue, setShowRevenue] = useState(true);
  const [showOrders, setShowOrders] = useState(true);
  /** Dùng để reset animation mỗi khi bật/tắt */
  const [revenueAnimKey, setRevenueAnimKey] = useState(0);
  const [ordersAnimKey, setOrdersAnimKey] = useState(0);
  const chartData = useMemo(() => {
    const raw = aggregateCustomerSalesByPeriod(rows, periodType);
    return raw.map((d) => ({ ...d, _ordersFill: d.orders }));
  }, [rows, periodType]);

  const segments = [
    { id: "month", label: "Tháng" },
    { id: "quarter", label: "Quý" },
    { id: "year", label: "Năm" },
  ];

  if (!chartData.length) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 py-12 text-center text-sm text-slate-500">
        Không có dữ liệu lịch sử cho khách hàng này
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h4 className="text-base font-semibold text-slate-800">
          Lịch sử Doanh thu & Đơn hàng
        </h4>
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
          {segments.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setPeriodType(s.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                periodType === s.id
                  ? "bg-orange-500 text-white shadow-sm"
                  : "text-slate-600 hover:bg-white"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>
      <div className="mb-3 flex flex-wrap items-center justify-center gap-6">
        <button
          type="button"
          onClick={() => {
            setShowOrders((v) => !v);
            setOrdersAnimKey((k) => k + 1);
          }}
          className="flex items-center gap-2 rounded-md px-1 py-0.5 text-sm text-slate-600 outline-none transition-opacity duration-300 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-blue-400"
          aria-pressed={showOrders}
          title={showOrders ? "Ẩn Đơn hàng trên biểu đồ" : "Hiện lại Đơn hàng"}
        >
          <span
            className={`h-3 w-3 shrink-0 rounded-full bg-blue-500 transition-opacity duration-300 ${
              !showOrders ? "opacity-40" : "opacity-100"
            }`}
            aria-hidden
          />
          <span
            className={`transition-colors duration-300 ${
              !showOrders ? "text-slate-400 line-through" : ""
            }`}
          >
            Đơn hàng
          </span>
        </button>
        <button
          type="button"
          onClick={() => {
            setShowRevenue((v) => !v);
            setRevenueAnimKey((k) => k + 1);
          }}
          className="flex items-center gap-2 rounded-md px-1 py-0.5 text-sm text-slate-600 outline-none transition-opacity duration-300 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-orange-400"
          aria-pressed={showRevenue}
          title={showRevenue ? "Ẩn Doanh thu trên biểu đồ" : "Hiện lại Doanh thu"}
        >
          <span
            className={`h-3 w-3 shrink-0 rounded-full bg-orange-500 transition-opacity duration-300 ${
              !showRevenue ? "opacity-40" : "opacity-100"
            }`}
            aria-hidden
          />
          <span
            className={`transition-colors duration-300 ${
              !showRevenue ? "text-slate-400 line-through" : ""
            }`}
          >
            Doanh thu
          </span>
        </button>
      </div>
      <div className="h-[320px] w-full min-h-[280px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={chartData}
            margin={{ top: 8, right: 16, left: 8, bottom: 8 }}
          >
            <defs>
              <linearGradient id="customerOrdersArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.22} />
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis
              dataKey="name"
              tick={{ fontSize: 11, fill: "#64748b" }}
              axisLine={{ stroke: "#e2e8f0" }}
              interval={0}
              angle={-38}
              textAnchor="end"
              height={58}
            />
            <YAxis
              yAxisId="left"
              orientation="left"
              tick={{ fontSize: 11, fill: "#64748b" }}
              axisLine={{ stroke: "#e2e8f0" }}
              tickFormatter={formatAxisVnd}
              label={{
                value: "Doanh thu (VNĐ)",
                angle: -90,
                position: "insideLeft",
                style: { fontSize: 11, fill: "#64748b" },
              }}
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              tick={{ fontSize: 11, fill: "#64748b" }}
              axisLine={{ stroke: "#e2e8f0" }}
              allowDecimals={false}
              label={{
                value: "Số đơn",
                angle: 90,
                position: "insideRight",
                style: { fontSize: 11, fill: "#64748b" },
              }}
            />
            <Tooltip
              content={(tooltipProps) => (
                <HistoryTooltip
                  {...tooltipProps}
                  showRevenue={showRevenue}
                  showOrders={showOrders}
                />
              )}
            />
            <Bar
              yAxisId="left"
              dataKey="revenue"
              name="Doanh thu"
              fill="#fb923c"
              radius={[4, 4, 0, 0]}
              fillOpacity={showRevenue ? 1 : 0}
              isAnimationActive
              animationId={`revenue-${revenueAnimKey}`}
              animationDuration={600}
              animationEasing="ease-in-out"
            />
            <Area
              yAxisId="right"
              type="monotone"
              dataKey="_ordersFill"
              stroke="none"
              fill="url(#customerOrdersArea)"
              isAnimationActive
              animationId={`ordersArea-${ordersAnimKey}`}
              animationDuration={600}
              animationEasing="ease-in-out"
              opacity={showOrders ? 1 : 0}
            />
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="orders"
              name="Đơn hàng"
              stroke="#3b82f6"
              strokeWidth={2.5}
              strokeOpacity={showOrders ? 1 : 0}
              dot={
                showOrders
                  ? { r: 4, fill: "#fff", stroke: "#3b82f6", strokeWidth: 2 }
                  : { r: 0 }
              }
              activeDot={showOrders ? { r: 6 } : false}
              isAnimationActive
              animationId={`ordersLine-${ordersAnimKey}`}
              animationDuration={600}
              animationEasing="ease-in-out"
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
